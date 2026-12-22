// Bases de datos MariaDB o MySQL de las que leen los informes. La contraseña no sale nunca por la API.
const mysql = require('mysql2/promise');
const { bd, ahora } = require('../../datos/bd');
const { ErrorUsuario } = require('../../plataforma/errores');
const { cifrar, descifrar } = require('./cifrado');
const { traducir, comprobarLectura } = require('./sql');

const MAX_FILAS = 5000;
const ESPERA_MS = 15000;

const mal = (mensaje, clave) => new ErrorUsuario(mensaje, 400, clave);
const ficha = f => ({
  nombre: f.nombre, tipo: f.tipo, host: f.host, puerto: f.puerto, usuario: f.usuario, base: f.base,
  conClave: !!f.clave, creada: f.creada, actualizada: f.actualizada
});
const fila = nombre => bd.prepare('SELECT * FROM conexion WHERE nombre = ?').get(String(nombre || ''));
const lista = () => bd.prepare('SELECT * FROM conexion ORDER BY nombre').all().map(ficha);

function validar(datos) {
  const texto = v => String(v || '').trim();
  const c = { nombre: texto(datos.nombre), host: texto(datos.host), puerto: Number(datos.puerto || 3306), usuario: texto(datos.usuario).slice(0, 80), base: texto(datos.base).slice(0, 64) };
  if (!/^[a-z0-9][a-z0-9_-]{0,39}$/.test(c.nombre)) throw mal('Nombre: minúsculas, números, guion o guion bajo (erp, soporte-dev…).', 'conexion_nombre');
  if (!/^[A-Za-z0-9.-]{1,253}$/.test(c.host)) throw mal('Servidor: un nombre (bd-erp, incidencias-db) o una IP.', 'conexion_servidor');
  if (!Number.isInteger(c.puerto) || c.puerto < 1 || c.puerto > 65535) throw mal('Puerto no válido.', 'conexion_puerto');
  if (!c.usuario) throw mal('Falta el usuario de la base de datos.', 'conexion_usuario');
  if (!/^[A-Za-z0-9_$-]{1,64}$/.test(c.base)) throw mal('Falta el nombre de la base de datos.', 'conexion_base');
  return c;
}

const abiertas = new Map();
function olvidar(nombre) {
  const g = abiertas.get(nombre);
  if (g) g.end().catch(() => {});
  abiertas.delete(nombre);
}

// Crear o cambiar. Sin contraseña nueva, se queda la que tenía.
function guardar(datos) {
  const c = validar(datos);
  const anterior = fila(c.nombre);
  const clave = datos.clave !== undefined && datos.clave !== '' ? cifrar(datos.clave) : anterior ? anterior.clave : '';
  bd.prepare(`INSERT INTO conexion (nombre, tipo, host, puerto, usuario, clave, base, creada, actualizada)
    VALUES (?, 'mariadb', ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT (nombre) DO UPDATE SET host = excluded.host, puerto = excluded.puerto, usuario = excluded.usuario,
      clave = excluded.clave, base = excluded.base, actualizada = excluded.actualizada`)
    .run(c.nombre, c.host, c.puerto, c.usuario, clave, c.base, ahora(), ahora());
  olvidar(c.nombre);
  return ficha(fila(c.nombre));
}

function borrar(nombre) {
  olvidar(nombre);
  bd.prepare('DELETE FROM conexion WHERE nombre = ?').run(nombre);
}

function abrir(nombre) {
  if (!abiertas.has(nombre)) {
    const f = fila(nombre);
    if (!f) throw new ErrorUsuario('No existe la conexión «' + String(nombre || '').slice(0, 40) + '».', 404, 'conexion_no_encontrada');
    abiertas.set(nombre, mysql.createPool({
      host: String(f.host), port: Number(f.puerto), user: String(f.usuario), password: descifrar(String(f.clave)), database: String(f.base),
      connectionLimit: 3, connectTimeout: 8000, dateStrings: true, decimalNumbers: true,
      supportBigNumbers: true, bigNumberStrings: true, multipleStatements: false, timezone: 'Z'
    }));
  }
  return abiertas.get(nombre);
}

// Un parámetro es un texto o un número, nunca un objeto.
function suelto(nombre, valor) {
  if (valor !== null && typeof valor === 'object') throw mal('El parámetro «' + nombre + '» tiene que ser un texto o un número.', 'parametro_no_valido');
  return valor;
}
const falta = nombre => mal('Falta el parámetro «' + nombre + '».', 'falta_parametro');

// Las filas de una consulta. Las fechas salen como texto y los decimales como números. Va en una
// transacción de solo lectura: aunque se cuele una escritura, la base de datos la rechaza.
async function consultar(nombre, original, parametros) {
  const { sql, nombres } = traducir(String(original || ''));
  comprobarLectura(sql);
  const valores = nombres.map(n => {
    if (!parametros || !Object.hasOwn(parametros, n)) throw falta(n);
    return suelto(n, parametros[n]);
  });
  const con = await abrir(nombre).getConnection().catch(e => {
    throw new ErrorUsuario('No se ha podido conectar a «' + nombre + '»: ' + e.message, 502, 'conexion_no_contesta');
  });
  try {
    await con.query('START TRANSACTION READ ONLY');
    const [filas] = await con.query({ sql, values: valores, timeout: ESPERA_MS });
    if (!Array.isArray(filas)) throw mal('La consulta no ha devuelto filas.', 'consulta_sin_filas');
    if (filas.length > MAX_FILAS) throw mal('La consulta devuelve más de ' + MAX_FILAS + ' filas: filtra más.', 'consulta_grande');
    return filas.map(f => ({ ...f }));
  } catch (e) {
    if (e instanceof ErrorUsuario) throw e;
    throw new ErrorUsuario('La consulta ha fallado: ' + e.message, 422, 'consulta_falla');
  } finally {
    await con.query('ROLLBACK').catch(() => {});
    con.release();
  }
}

const probar = async nombre => (await consultar(nombre, 'SELECT VERSION() AS version, DATABASE() AS base'))[0];

module.exports = { lista, guardar, borrar, consultar, probar, suelto, falta };

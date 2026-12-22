// De dónde saca sus datos un informe: una conexión, los parámetros que recibe (id del pedido…) y las
// consultas que lanza con ellos. Cada consulta deja sus filas en los datos con su nombre: «pedido» (una
// fila) se usa como {pedido.cliente}; «lineas» (varias) rellena la tabla «lineas» del diseño.
const conexiones = require('../conexiones/conexiones');
const { ErrorUsuario } = require('../../plataforma/errores');

const NOMBRE = /^[A-Za-z_][A-Za-z0-9_]{0,39}$/;
const MAX_CONSULTAS = 10;
const MAX_SQL = 20000;

const mal = (mensaje, clave) => new ErrorUsuario(mensaje, 400, clave);
const vacio = () => ({ conexion: '', parametros: [], consultas: [] });
const filas = v => (Array.isArray(v) ? v : []).map(x => x || {});
const repetidos = lista => new Set(lista.map(x => x.nombre)).size !== lista.length;

function leerObjeto(origen) {
  let o = origen;
  if (typeof o === 'string') {
    try { o = JSON.parse(o); } catch (e) { throw mal('Los datos del informe no son JSON válido.', 'origen_ilegible'); }
  }
  if (!o || typeof o !== 'object' || Array.isArray(o)) throw mal('Los datos del informe no se entienden.', 'origen_ilegible');
  return o;
}

function comprobarParametros(parametros) {
  for (const p of parametros) {
    if (!NOMBRE.test(p.nombre)) throw mal('Parámetro «' + p.nombre.slice(0, 40) + '»: letras, números y guion bajo.', 'parametro_nombre');
  }
  if (repetidos(parametros)) throw mal('Hay parámetros repetidos.', 'parametros_repetidos');
}

function comprobarConsultas(consultas) {
  if (consultas.length > MAX_CONSULTAS) throw mal('Como mucho ' + MAX_CONSULTAS + ' consultas por informe.', 'demasiadas_consultas');
  for (const c of consultas) {
    if (!NOMBRE.test(c.nombre)) throw mal('Cada consulta necesita un nombre (pedido, lineas…): letras, números y guion bajo.', 'consulta_nombre');
    if (!c.sql) throw mal('La consulta «' + c.nombre + '» está vacía.', 'consulta_vacia');
    if (c.sql.length > MAX_SQL) throw mal('La consulta «' + c.nombre + '» es demasiado larga.', 'consulta_larga');
    if (c.nombre === 'parametros') throw mal('«parametros» ya lo usa el informe: pon otro nombre a la consulta.', 'consulta_nombre');
  }
  if (repetidos(consultas)) throw mal('Hay consultas con el mismo nombre.', 'consultas_repetidas');
}

function validar(origen) {
  if (origen === undefined || origen === null || origen === '') return vacio();
  const o = leerObjeto(origen);
  const conexion = String(o.conexion || '').trim();
  if (conexion && !/^[a-z0-9][a-z0-9_-]{0,39}$/.test(conexion)) throw mal('Conexión no válida.', 'conexion_nombre');

  const parametros = filas(o.parametros).map(p => ({ nombre: String(p.nombre || '').trim(), prueba: String(p.prueba ?? '').slice(0, 200) })).filter(p => p.nombre);
  comprobarParametros(parametros);
  const consultas = filas(o.consultas).map(c => ({ nombre: String(c.nombre || '').trim(), una: !!c.una, sql: String(c.sql || '').trim() })).filter(c => c.nombre || c.sql);
  comprobarConsultas(consultas);
  if (consultas.length && !conexion) throw mal('Elige la conexión de la que leen las consultas.', 'falta_conexion');
  return { conexion, parametros, consultas };
}

const conDatos = o => !!(o.conexion && o.consultas.length);
const parametrosPrueba = o => Object.fromEntries(o.parametros.map(p => [p.nombre, p.prueba]));

// Solo pasan los parámetros declarados.
function parametrosDe(o, recibidos) {
  const r = recibidos && typeof recibidos === 'object' ? recibidos : {};
  return Object.fromEntries(o.parametros.map(({ nombre }) => {
    const v = r[nombre];
    if (v === undefined || v === null || v === '') throw conexiones.falta(nombre);
    return [nombre, conexiones.suelto(nombre, v)];
  }));
}

async function leer(o, recibidos) {
  const parametros = parametrosDe(o, recibidos);
  const datos = { parametros };
  for (const c of o.consultas) {
    try {
      const salen = await conexiones.consultar(o.conexion, c.sql, parametros);
      datos[c.nombre] = c.una ? salen[0] || {} : salen;
    } catch (e) {
      e.message = 'Consulta «' + c.nombre + '»: ' + e.message;
      throw e;
    }
  }
  return datos;
}

module.exports = { validar, conDatos, leer, parametrosPrueba, vacio };

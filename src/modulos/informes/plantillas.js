// Las plantillas: el diseño de cada documento va en /datos/plantillas/<nombre>.json; su ficha (título,
// grupo, de dónde salen los datos y los de ejemplo), en la base.
const fs = require('fs');
const path = require('path');
const { bd, ahora, PLANTILLAS } = require('../../datos/bd');
const { ErrorUsuario } = require('../../plataforma/errores');
const motor = require('./motor');
const origenes = require('./origen');

const MAX_BYTES = 10 * 1024 * 1024;
const TIPO = 'pdfme';
const mal = (mensaje, clave) => new ErrorUsuario(mensaje, 400, clave);
const deAntes = p => p.extension !== TIPO;

// Una página A4 en blanco con márgenes de 15 mm.
const EN_BLANCO = { basePdf: { width: 210, height: 297, padding: [15, 15, 15, 15] }, schemas: [[]] };

const fichero = p => path.join(PLANTILLAS, p.nombre + '.' + (deAntes(p) ? p.extension : 'json'));

// Las de la primera versión (Word) siguen en la lista para que se vean, pero ya no salen.
const ficha = f => ({ ...f, formatos: deAntes(f) ? [] : ['pdf'], ejemplo: JSON.parse(f.ejemplo || '{}'), origen: { ...origenes.vacio(), ...JSON.parse(f.origen || '{}') } });

const lista = () => bd.prepare("SELECT * FROM plantilla ORDER BY grupo = '', grupo, nombre").all().map(ficha);
function una(nombre) {
  const f = bd.prepare('SELECT * FROM plantilla WHERE nombre = ?').get(String(nombre || ''));
  return f ? ficha(f) : null;
}
const diseno = p => JSON.parse(fs.readFileSync(fichero(p), 'utf8'));

// Una con diseño, o el error que toca.
function conDiseno(nombre, mensaje = 'No existe esa plantilla.') {
  const p = una(nombre);
  if (!p || deAntes(p)) throw new ErrorUsuario(p ? mensaje : 'No existe esa plantilla.', 404, 'plantilla_no_encontrada');
  return p;
}

function ejemploValido(ejemplo) {
  let datos = ejemplo === undefined || ejemplo === '' ? {} : ejemplo;
  if (typeof datos === 'string') {
    try { datos = JSON.parse(datos); } catch (e) { throw mal('Los datos de ejemplo no son JSON válido: ' + e.message, 'ejemplo_ilegible'); }
  }
  if (!datos || typeof datos !== 'object') throw mal('Los datos de ejemplo tienen que ser un objeto o una lista JSON.', 'ejemplo_ilegible');
  return JSON.stringify(datos);
}

async function disenoValido(plantilla) {
  let t = plantilla;
  if (typeof t === 'string') {
    try { t = JSON.parse(t); } catch (e) { throw mal('La plantilla no es JSON válido.', 'plantilla_ilegible'); }
  }
  if (!t || typeof t !== 'object' || !Array.isArray(t.schemas)) throw mal('Eso no es una plantilla de Report Server.', 'plantilla_ilegible');
  await motor.comprobar(t).catch(e => { throw mal('La plantilla no es válida: ' + e.message.slice(0, 300), 'plantilla_no_valida'); });
  const json = JSON.stringify(t);
  if (Buffer.byteLength(json) > MAX_BYTES) throw mal('Como mucho 10 MB (las imágenes ocupan mucho).', 'plantilla_grande');
  return json;
}

function grupoValido(grupo) {
  const g = String(grupo || '').trim().toLowerCase();
  if (g && !/^[a-z0-9][a-z0-9-]{0,39}$/.test(g)) throw mal('Grupo: minúsculas, números y guiones (pedido, factura…).', 'grupo_no_valido');
  return g;
}

// Crear una (en blanco o con su diseño) o cambiar la que hay. Lo que no venga, se queda como estaba.
async function guardar(datos) {
  const nombre = String(datos.nombre || '').trim();
  if (!/^[a-z0-9][a-z0-9-]{0,39}$/.test(nombre)) throw mal('Nombre: minúsculas, números y guiones (resumen, parte-de-horas…).', 'plantilla_nombre');
  const anterior = una(nombre);
  const base = anterior || { titulo: nombre, grupo: '', ejemplo: {}, origen: origenes.vacio() };
  const json = await disenoValido(datos.plantilla !== undefined ? datos.plantilla : anterior && !deAntes(anterior) ? diseno(anterior) : EN_BLANCO);
  const ejemplo = ejemploValido(datos.ejemplo === undefined ? base.ejemplo : datos.ejemplo);
  const titulo = String(datos.titulo || '').trim().slice(0, 80) || base.titulo;
  const grupo = datos.grupo === undefined ? base.grupo : grupoValido(datos.grupo);
  const origen = JSON.stringify(datos.origen === undefined ? base.origen : origenes.validar(datos.origen));

  if (anterior && deAntes(anterior)) fs.rmSync(fichero(anterior), { force: true });
  const destino = fichero({ nombre, extension: TIPO });
  // Primero aparte: si se corta a medias, la que había sigue entera.
  fs.writeFileSync(destino + '.nueva', json);
  fs.renameSync(destino + '.nueva', destino);
  bd.prepare(`INSERT INTO plantilla (nombre, titulo, extension, bytes, ejemplo, grupo, origen, creada, actualizada) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT (nombre) DO UPDATE SET titulo = excluded.titulo, extension = excluded.extension, bytes = excluded.bytes,
      ejemplo = excluded.ejemplo, grupo = excluded.grupo, origen = excluded.origen, actualizada = excluded.actualizada`)
    .run(nombre, titulo, TIPO, Buffer.byteLength(json), ejemplo, grupo, origen, ahora(), ahora());
  return una(nombre);
}

async function crear(datos) {
  if (datos.plantilla === undefined && una(datos.nombre)) throw new ErrorUsuario('Ya hay una plantilla con ese nombre.', 409, 'plantilla_repetida');
  return guardar(datos);
}

async function editar(nombre, cambios) {
  const p = una(nombre);
  if (!p) throw new ErrorUsuario('No existe esa plantilla.', 404, 'plantilla_no_encontrada');
  if (deAntes(p)) throw new ErrorUsuario('Es de la versión anterior (Word): hay que rehacerla en el diseñador.', 422, 'plantilla_antigua');
  return guardar({ ...cambios, nombre: p.nombre });
}

// Una app instala sus plantillas de partida, las que empiezan por su nombre. Lo ya retocado en el
// diseñador se queda, salvo con «sustituir». Las consultas solo se ponen desde la pantalla.
async function instalar(app, datos) {
  const nombre = String(datos.nombre || '').trim();
  if (!nombre.startsWith(app + '-')) throw new ErrorUsuario('Con su llave, una app solo instala plantillas que empiezan por su nombre (' + app + '-…).', 403, 'plantilla_de_otra_app');
  const anterior = una(nombre);
  if (anterior && !datos.sustituir) return { nombre, estado: 'ya estaba' };
  if (datos.plantilla === undefined) throw mal('Falta la plantilla.', 'falta_plantilla');
  await guardar({ nombre, titulo: datos.titulo, grupo: datos.grupo, plantilla: datos.plantilla, ejemplo: datos.ejemplo });
  return { nombre, estado: anterior ? 'sustituida' : 'instalada' };
}

async function importar(plantillas) {
  if (!Array.isArray(plantillas) || !plantillas.length) throw mal('No hay plantillas que importar.', 'nada_que_importar');
  const importadas = [];
  for (const p of plantillas) importadas.push((await guardar(p || {})).nombre);
  return { importadas };
}

// La plantilla entera, para guardarla o llevarla a otro entorno. La conexión va por su nombre, sin contraseña.
const exportar = p => ({ nombre: p.nombre, titulo: p.titulo, grupo: p.grupo, origen: p.origen, ejemplo: p.ejemplo, plantilla: diseno(p) });
const exportarTodas = () => ({ plantillas: lista().filter(p => !deAntes(p)).map(exportar) });

// Las que puede pedir una app. ?grupo=pedido: las de un tipo de documento.
function paraApps(grupo) {
  const g = String(grupo || '').trim().toLowerCase();
  return lista().filter(p => p.formatos.length && (!g || p.grupo === g))
    .map(p => ({ nombre: p.nombre, titulo: p.titulo, grupo: p.grupo, formatos: p.formatos, parametros: p.origen.parametros.map(x => x.nombre) }));
}

function borrar(nombre) {
  const p = una(nombre);
  if (!p) return;
  fs.rmSync(fichero(p), { force: true });
  bd.prepare('DELETE FROM plantilla WHERE nombre = ?').run(p.nombre);
}

module.exports = { lista, una, conDiseno, deAntes, diseno, guardar, crear, editar, instalar, importar, exportar, exportarTodas, paraApps, borrar };

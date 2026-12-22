// Generar un documento: plantilla + datos -> PDF. Cada uno queda en el registro, sin su contenido.
const { bd, ahora } = require('../../datos/bd');
const { ErrorUsuario } = require('../../plataforma/errores');
const registro = require('../../plataforma/registro');
const motor = require('./motor');
const origenes = require('./origen');
const plantillas = require('./plantillas');

// «Resumen de octubre» -> «Resumen de octubre.pdf», sin lo que no va en un nombre de fichero.
function nombreFichero(nombre, porDefecto) {
  const limpio = String(nombre || '').replace(/[\\/:*?"<>|\r\n]+/g, ' ').trim().slice(0, 120) || porDefecto;
  return limpio.toLowerCase().endsWith('.pdf') ? limpio : limpio + '.pdf';
}

function anotar(app, plantilla, estado, motivo, bytes, inicio) {
  bd.prepare("INSERT INTO generado (app, plantilla, formato, estado, motivo, bytes, ms, creado) VALUES (?, ?, 'pdf', ?, ?, ?, ?, ?)")
    .run(app, plantilla, estado, motivo, bytes, Date.now() - inicio, ahora());
}

function comprobarPeticion(peticion) {
  const p = plantillas.una(peticion.plantilla);
  if (!p) throw new ErrorUsuario('No existe la plantilla «' + String(peticion.plantilla || '').slice(0, 40) + '».', 404, 'plantilla_no_encontrada');
  if (plantillas.deAntes(p)) throw new ErrorUsuario('La plantilla «' + p.nombre + '» es de la versión anterior (Word): hay que rehacerla en el diseñador.', 422, 'plantilla_antigua');
  if (String(peticion.formato || 'pdf').toLowerCase() !== 'pdf') throw new ErrorUsuario('Las plantillas salen en PDF.', 400, 'solo_pdf');
  const datos = peticion.datos === undefined ? {} : peticion.datos;
  if (!datos || typeof datos !== 'object') throw new ErrorUsuario('datos tiene que ser un objeto o una lista.', 400, 'datos_no_validos');
  return { p, datos };
}

// Lo que falla al hacer el PDF: un parámetro que falta es de quien llama (400); lo demás, de la
// plantilla (422) o de la base de datos (502).
const estadoDe = e => (e instanceof ErrorUsuario && [400, 502].includes(e.status) ? e.status : 422);

// { plantilla, datos?, parametros?, nombre? } -> { contenido, tipo, fichero }. Lo que mande la app en
// «datos» se suma a lo que sale de las consultas.
async function documento(app, peticion, { p, datos, diseno, origen, parametros, comprobar = false }) {
  const inicio = Date.now();
  try {
    if (comprobar) await motor.comprobar(diseno);
    const todo = origenes.conDatos(origen) ? { ...datos, ...(await origenes.leer(origen, parametros)) } : datos;
    const contenido = await motor.pdf(diseno, todo);
    anotar(app, p.nombre, 'generado', '', contenido.length, inicio);
    return { contenido, tipo: 'application/pdf', fichero: nombreFichero(peticion.nombre, p.nombre) };
  } catch (e) {
    const motivo = String(e.message || e).split('\n')[0].slice(0, 300);
    registro.aviso('documento_fallido', { via: app, plantilla: p.nombre, estado: estadoDe(e) });
    anotar(app, p.nombre, 'fallido', motivo, 0, inicio);
    throw new ErrorUsuario('No se ha podido generar el documento: ' + motivo, estadoDe(e), 'documento_fallido');
  }
}

function generar(app, peticion) {
  const { p, datos } = comprobarPeticion(peticion);
  return documento(app, peticion, { p, datos, diseno: plantillas.diseno(p), origen: p.origen, parametros: peticion.parametros });
}

// La vista previa: puede traer el diseño y las consultas que se están editando, sin guardarlos. Sin
// parámetros, usa los de prueba.
function probar(peticion) {
  const { p, datos } = comprobarPeticion(peticion);
  const origen = peticion.origen === undefined ? p.origen : origenes.validar(peticion.origen);
  return documento('pantalla', peticion, {
    p, datos, origen, diseno: peticion.diseno || plantillas.diseno(p), comprobar: !!peticion.diseno,
    parametros: peticion.parametros === undefined ? origenes.parametrosPrueba(origen) : peticion.parametros
  });
}

function generados(filtro) {
  const app = String(filtro.app || '').trim();
  return bd.prepare("SELECT * FROM generado WHERE (? = '' OR app = ?) ORDER BY id DESC LIMIT 200").all(app, app);
}

module.exports = { generar, probar, generados };

// Un fichero SQLite en /datos, el volumen que da el servidor: la ficha de cada plantilla (su diseño va
// en /datos/plantillas), las llaves, las conexiones, el registro de lo generado y las sesiones.
const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');

const DATOS = process.env.RS_DATOS || '/datos';
const PLANTILLAS = path.join(DATOS, 'plantillas');
fs.mkdirSync(PLANTILLAS, { recursive: true });

const bd = new DatabaseSync(path.join(DATOS, 'report-server.db'));
// Al cambiar de versión puede haber dos copias un momento: la segunda espera su turno.
bd.exec('PRAGMA busy_timeout = 10000; PRAGMA journal_mode = WAL;');

const ahora = () => new Date().toISOString();

module.exports = { bd, ahora, DATOS, PLANTILLAS };

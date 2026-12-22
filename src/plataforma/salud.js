// /api/health: siempre 200; lo que falla va en el cuerpo. Sin direcciones ni llaves.
const { bd } = require('../datos/bd');
const { versionEsquema } = require('../datos/migraciones');
const { VERSION, entorno } = require('../config');
const sso = require('../modulos/cuenta/sso');

function salud(req, res) {
  let base = 'bien';
  let esquema = null;
  try {
    bd.prepare('SELECT 1').get();
    esquema = versionEsquema();
  } catch (e) {
    base = 'error';
  }
  res.set('Cache-Control', 'no-store').json({
    ok: base === 'bien', version: VERSION, entorno: entorno(), auth: sso.activo() ? 'sso' : 'local',
    base_de_datos: base, esquema
  });
}

module.exports = { salud };

// Las llaves de las apps. Se guarda su huella: la llave se ve una sola vez, al crearla.
const crypto = require('crypto');
const { bd, ahora } = require('../../datos/bd');
const { ErrorUsuario } = require('../../plataforma/errores');

const POR_MINUTO = 60;
const huella = llave => crypto.createHash('sha256').update(llave).digest('hex');

function crear(app) {
  app = String(app || '').trim();
  if (!/^[a-z0-9][a-z0-9._-]{0,39}$/.test(app)) {
    throw new ErrorUsuario('Nombre de app: minúsculas, números, punto o guion (como su ruta: soporte, tareas…).', 400, 'app_no_valida');
  }
  const llave = 'rs_' + crypto.randomBytes(24).toString('base64url');
  bd.prepare('INSERT INTO llave (app, hash, creada) VALUES (?, ?, ?)').run(app, huella(llave), ahora());
  return llave;
}

const lista = () => bd.prepare('SELECT id, app, creada, usada, revocada FROM llave ORDER BY revocada IS NOT NULL, app, id').all();

function revocar(id) {
  bd.prepare('UPDATE llave SET revocada = ? WHERE id = ? AND revocada IS NULL').run(ahora(), Number(id));
}

const ventanas = new Map();
function contar(id) {
  const minuto = Math.floor(Date.now() / 60000);
  const v = ventanas.get(id);
  const usados = v && v.minuto === minuto ? v.usados + 1 : 1;
  ventanas.set(id, { minuto, usados });
  if (usados > POR_MINUTO) throw new ErrorUsuario('Demasiados documentos seguidos: espera un minuto.', 429, 'demasiados_documentos');
}

// La app que llama, según la cabecera Authorization: Bearer <llave>.
function appDeLlave(req) {
  const m = String(req.headers.authorization || '').match(/^Bearer\s+(rs_[A-Za-z0-9_-]{20,})$/);
  if (!m) throw new ErrorUsuario('Falta la llave (Authorization: Bearer rs_…).', 401, 'falta_llave');
  const fila = bd.prepare('SELECT id, app FROM llave WHERE hash = ? AND revocada IS NULL').get(huella(m[1]));
  if (!fila) throw new ErrorUsuario('Llave no válida o revocada.', 401, 'llave_no_valida');
  contar(fila.id);
  bd.prepare('UPDATE llave SET usada = ? WHERE id = ?').run(ahora(), fila.id);
  return String(fila.app);
}

module.exports = { crear, lista, revocar, appDeLlave };

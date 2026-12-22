// La sesión de la pantalla (cookie rs_sesion, 12 horas). Sin Keycloak (AUTH_MODO distinto de sso)
// solo se entra fuera de producción: es el modo de probar en local.
const crypto = require('crypto');
const { bd, ahora } = require('../../datos/bd');
const { responder } = require('../../plataforma/errores');
const registro = require('../../plataforma/registro');
const { ruta } = require('../../plataforma/util');
const { cifrar, descifrar } = require('./cifrado');
const sso = require('./sso');

const COOKIE = 'rs_sesion';
const COOKIE_SSO = 'rs_sso';
const HORAS = 12;
// Cada cuánto se vuelve a mirar en Keycloak si la persona sigue teniendo permiso.
const REVISAR_MS = 15 * 60 * 1000;

const huella = t => crypto.createHash('sha256').update(t).digest('hex');
const local = () => !sso.activo() && process.env.NODE_ENV !== 'production';
const hace = ms => new Date(Date.now() - ms).toISOString();

const camino = req => (req.prefijo || '') + '/';
const opciones = (req, maxAge) => ({ httpOnly: true, sameSite: /** @type {const} */ ('lax'), path: camino(req), secure: req.protocol === 'https', maxAge });

function leer(req, nombre) {
  const m = String(req.headers.cookie || '').match(new RegExp('(?:^|;\\s*)' + nombre + '=([A-Za-z0-9_-]+)'));
  return m ? m[1] : '';
}

const borrar = hash => bd.prepare('DELETE FROM sesion WHERE token_hash = ?').run(hash);

// Pasado un rato se pregunta a Keycloak si la persona sigue teniendo permiso. Si dice que no, la
// sesión se cierra; si no contesta, se deja como está y se pregunta en la siguiente.
async function sigueDentro(token, fila) {
  if (!sso.activo() || !fila.refresco || fila.revisada > hace(REVISAR_MS)) return true;
  const hash = huella(token);
  // Solo pregunta una petición: las que lleguen a la vez siguen con lo que hay.
  const turno = bd.prepare('UPDATE sesion SET revisada = ? WHERE token_hash = ? AND revisada = ?').run(ahora(), hash, fila.revisada);
  if (!turno.changes) return true;
  try {
    const p = await sso.refrescar(descifrar(fila.refresco, token));
    if (!p || !p.admin) {
      borrar(hash);
      return false;
    }
    if (p.refresco) bd.prepare('UPDATE sesion SET refresco = ? WHERE token_hash = ?').run(cifrar(p.refresco, token), hash);
  } catch (e) {
    registro.error('keycloak', { motivo: e.message });
    bd.prepare('UPDATE sesion SET revisada = ? WHERE token_hash = ?').run(hace(REVISAR_MS - 60000), hash);
  }
  return true;
}

// Quién ha entrado, o null.
async function usuario(req) {
  if (local()) return 'local';
  const token = leer(req, COOKIE);
  if (!token) return null;
  const fila = bd.prepare('SELECT usuario, refresco, revisada FROM sesion WHERE token_hash = ? AND caduca >= ?').get(huella(token), ahora());
  return fila && (await sigueDentro(token, fila)) ? String(fila.usuario) : null;
}

// Para la pantalla: sin sesión responde 401.
function requiere(req, res, next) {
  usuario(req).then(u => {
    if (!u) return responder(req, res, 401, 'Vuelve a entrar.', 'sin_sesion');
    req.usuario = u;
    next();
  }).catch(next);
}

function abrir(req, res, p) {
  const token = crypto.randomBytes(32).toString('base64url');
  bd.prepare('DELETE FROM sesion WHERE caduca < ?').run(ahora());
  bd.prepare('INSERT INTO sesion (token_hash, usuario, caduca, refresco, revisada) VALUES (?, ?, ?, ?, ?)')
    .run(huella(token), p.usuario, hace(-HORAS * 3600 * 1000), p.refresco ? cifrar(p.refresco, token) : null, ahora());
  res.cookie(COOKIE, token, opciones(req, HORAS * 3600 * 1000));
}

// Cierra la sesión y dice adónde ir: a cerrar también la de Keycloak.
function salir(req, res) {
  const token = leer(req, COOKIE);
  if (token) borrar(huella(token));
  res.clearCookie(COOKIE, { path: camino(req) });
  res.json({ salir: sso.activo() ? sso.urlLogout(req) : 'login' });
}

const esc = v => String(v).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// Lo que se ve cuando no se ha podido entrar: todavía no hay sesión ni pantallas.
function aviso(res, status, titulo, texto, enlace) {
  res.status(status).type('html').send('<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<title>' + esc(titulo) + ' · Report Server</title><style>:root{color-scheme:light dark}body{margin:0;min-height:100vh;display:grid;place-items:center;padding:16px;box-sizing:border-box;' +
    'font:16px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;background:light-dark(#f4f6f8,#111418);color:light-dark(#17202a,#e8ebef)}' +
    'main{width:100%;max-width:420px;box-sizing:border-box;padding:24px;border:1px solid light-dark(#dfe4ea,#2c323b);border-radius:12px;background:light-dark(#fff,#1a1e24)}' +
    'h1{font-size:20px;margin:0 0 8px}p{margin:0 0 16px}a{display:inline-block;min-height:44px;line-height:44px;padding:0 18px;border-radius:8px;background:#2f6fb0;color:#fff;font-weight:600;text-decoration:none}</style>' +
    '</head><body><main><h1>' + esc(titulo) + '</h1><p>' + esc(texto) + '</p>' +
    (enlace ? '<a href="' + esc(enlace.url) + '">' + esc(enlace.texto) + '</a>' : '') + '</main></body></html>');
}

const entrar = ruta(async (req, res) => {
  if (await usuario(req)) return res.redirect('/');
  if (!sso.activo()) return aviso(res, 503, 'Sin entrada', 'Keycloak no está configurado (AUTH_MODO=sso).');
  const estado = crypto.randomBytes(24).toString('hex');
  res.cookie(COOKIE_SSO, estado, opciones(req, 10 * 60 * 1000));
  res.redirect(sso.urlLogin(req, estado));
});

const vuelta = ruta(async (req, res) => {
  const estado = String(req.query.state || '');
  const guardado = leer(req, COOKIE_SSO);
  res.clearCookie(COOKIE_SSO, { path: camino(req) });
  const otra = { url: 'login', texto: 'Volver a entrar' };
  if (!guardado || !req.query.code || estado.length !== guardado.length || !crypto.timingSafeEqual(Buffer.from(estado), Buffer.from(guardado))) {
    return aviso(res, 400, 'No se ha podido entrar', 'La vuelta de Keycloak no es válida o ha caducado.', otra);
  }
  const p = await sso.completar(req, String(req.query.code)).catch(e => {
    registro.error('keycloak', { motivo: e.message });
    return null;
  });
  if (!p) return aviso(res, 502, 'No se ha podido entrar', 'Keycloak no ha confirmado la entrada.', otra);
  if (!p.admin) return aviso(res, 403, 'Sin acceso', p.usuario + ' no administra Report Server.', { url: sso.urlLogout(req), texto: 'Entrar con otro usuario' });
  abrir(req, res, p);
  res.redirect('/');
});

module.exports = { usuario, requiere, salir, entrar, vuelta };

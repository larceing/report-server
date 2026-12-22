// Entrada con Keycloak (Authorization Code): /login manda a Keycloak, que vuelve a /sso con un code;
// Report Server lo cambia por un token y pide /userinfo. El servidor pone en app.env KEYCLOAK_ISSUER,
// KEYCLOAK_CLIENT_ID, KEYCLOAK_CLIENT_SECRET, KEYCLOAK_GRUPO_APP (PRO/ReportServer) y
// KEYCLOAK_GRUPO_ADMIN_GLOBAL (IT).
const { baseDe } = require('../../plataforma/prefijo');

const activo = () => process.env.AUTH_MODO === 'sso' && !!process.env.KEYCLOAK_ISSUER && !!process.env.KEYCLOAK_CLIENT_ID;
const issuer = () => String(process.env.KEYCLOAK_ISSUER || '').replace(/\/+$/, '');
const interno = () => String(process.env.KEYCLOAK_INTERNO || process.env.KEYCLOAK_ISSUER || '').replace(/\/+$/, '');
const sinBarras = g => String(g || '').trim().replace(/^\/+|\/+$/g, '');
const vuelta = req => baseDe(req) + '/sso';

function urlLogin(req, estado) {
  const p = new URLSearchParams({
    client_id: process.env.KEYCLOAK_CLIENT_ID, response_type: 'code', scope: 'openid',
    redirect_uri: vuelta(req), state: estado
  });
  return issuer() + '/protocol/openid-connect/auth?' + p;
}

function urlLogout(req) {
  const p = new URLSearchParams({ client_id: process.env.KEYCLOAK_CLIENT_ID, post_logout_redirect_uri: baseDe(req) + '/' });
  return issuer() + '/protocol/openid-connect/logout?' + p;
}

// La pantalla es de administración: entra IT o <grupo de la app>/Admin.
function esAdmin(grupos) {
  const nombres = new Set((Array.isArray(grupos) ? grupos : []).map(sinBarras));
  const it = sinBarras(process.env.KEYCLOAK_GRUPO_ADMIN_GLOBAL || 'IT');
  const app = sinBarras(process.env.KEYCLOAK_GRUPO_APP);
  return (!!it && nombres.has(it)) || (!!app && nombres.has(app + '/Admin'));
}

const pedirToken = datos => fetch(interno() + '/protocol/openid-connect/token', {
  method: 'POST',
  headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams({ ...datos, client_id: process.env.KEYCLOAK_CLIENT_ID, client_secret: process.env.KEYCLOAK_CLIENT_SECRET || '' }),
  signal: AbortSignal.timeout(8000)
});

// La persona de unos tokens; sus grupos los dice /userinfo. { usuario, admin, refresco } o null.
async function persona(tokens) {
  if (!tokens.access_token) return null;
  const u = await fetch(interno() + '/protocol/openid-connect/userinfo', {
    headers: { Authorization: 'Bearer ' + tokens.access_token }, signal: AbortSignal.timeout(8000)
  });
  if (!u.ok) return null;
  const d = await u.json();
  if (!d.preferred_username) return null;
  return { usuario: String(d.preferred_username).slice(0, 64), admin: esAdmin(d.groups), refresco: tokens.refresh_token || '' };
}

async function completar(req, code) {
  const r = await pedirToken({ grant_type: 'authorization_code', code, redirect_uri: vuelta(req) });
  return r.ok ? persona(await r.json()) : null;
}

// La misma persona un rato después. null: Keycloak ya no la da por buena. Si Keycloak no contesta o
// falla, lanza un error: eso no es un «no».
async function refrescar(refresco) {
  const r = await pedirToken({ grant_type: 'refresh_token', refresh_token: refresco });
  if (r.status === 400) return null;
  if (!r.ok) throw new Error('Keycloak ha respondido ' + r.status);
  const p = await persona(await r.json());
  if (!p) throw new Error('Keycloak no ha dicho quién es');
  return p;
}

module.exports = { activo, urlLogin, urlLogout, completar, refrescar, esAdmin };

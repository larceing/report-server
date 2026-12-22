// Report Server puede vivir bajo una ruta (dev.<dominio>/report-server/) o en la raíz de su propio dominio. El
// servidor quita el prefijo y lo manda en X-Forwarded-Prefix. Las páginas usan direcciones
// relativas: solo hace falta en lo que escribe el servidor (redirecciones, cookie, dirección de vuelta).
const PREFIJO_VALIDO = /^(\/[A-Za-z0-9._-]+)*$/;

function prefijoDe(req) {
  const valor = String(req.headers['x-forwarded-prefix'] || '').trim().replace(/\/+$/, '');
  return PREFIJO_VALIDO.test(valor) ? valor : '';
}

// Antepone el prefijo a una dirección local absoluta ('/login' -> '/report-server/login').
function conPrefijo(prefijo, url) {
  if (!prefijo || typeof url !== 'string') return url;
  if (url.startsWith('/') && !url.startsWith('//') && url !== prefijo && !url.startsWith(prefijo + '/')) {
    return prefijo + url;
  }
  return url;
}

// La lista de aplicaciones: el nivel de arriba. En un dominio propio no la hay.
const portadaDe = prefijo => (prefijo ? prefijo.slice(0, prefijo.lastIndexOf('/') + 1) : '');

// La dirección pública de Report Server, sin barra final.
const baseDe = req => req.protocol + '://' + req.get('host') + (req.prefijo || '');

module.exports = { prefijoDe, portadaDe, conPrefijo, baseDe };

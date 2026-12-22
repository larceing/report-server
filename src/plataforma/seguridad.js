// Cabeceras de seguridad y defensa contra peticiones de otras webs.
const { responder } = require('./errores');

const CSP = [
  "default-src 'self'",
  // El diseñador dibuja las páginas con WebAssembly y trabaja con imágenes y ficheros en memoria.
  "script-src 'self' 'wasm-unsafe-eval'", "worker-src 'self' blob:", "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:",
  "font-src 'self' data:", "connect-src 'self' data: blob:", "frame-src 'self' blob:", "object-src 'none'",
  "frame-ancestors 'self'", "base-uri 'self'", "form-action 'self'"
].join('; ');

function cabeceras(req, res, next) {
  if (req.protocol === 'https') res.set('Strict-Transport-Security', 'max-age=31536000');
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'SAMEORIGIN',
    'Referrer-Policy': 'same-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    'Content-Security-Policy': CSP
  });
  next();
}

// Los cambios solo se aceptan como JSON y desde la propia web: un formulario de otra no puede
// enviarlos, y junto con la cookie SameSite cierra el paso al CSRF.
function soloPropias(req, res, next) {
  res.set('Cache-Control', 'no-store');
  if (req.method === 'GET' || req.method === 'HEAD') return next();
  if (req.method !== 'DELETE' && !req.is('application/json')) return responder(req, res, 415, 'Solo JSON.', 'formato_no_admitido');
  if (req.headers['sec-fetch-site'] === 'cross-site') return responder(req, res, 403, 'Petición de otra web.', 'otra_web');
  next();
}

module.exports = { cabeceras, soloPropias };

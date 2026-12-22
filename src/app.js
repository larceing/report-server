// Report Server como aplicación web: seguridad, ficheros públicos, API y pantallas.
const path = require('path');
const express = require('express');
const { VERSION, entorno } = require('./config');
const { api, partes } = require('./api');
const cuenta = require('./modulos/cuenta/cuenta');
const sso = require('./modulos/cuenta/sso');
const { responder, manejador } = require('./plataforma/errores');
const { openapi } = require('./plataforma/openapi');
const { prefijoDe, portadaDe, conPrefijo } = require('./plataforma/prefijo');
const registro = require('./plataforma/registro');
const { salud } = require('./plataforma/salud');
const { cabeceras, soloPropias } = require('./plataforma/seguridad');
const { ruta } = require('./plataforma/util');

const PUBLICO = path.join(__dirname, '..', 'public');
// La interfaz ya construida (interfaz/ → npm run build).
const WEB = path.join(__dirname, '..', 'web');

function crear() {
  const app = express();
  app.disable('x-powered-by');
  // Delante van el proxy del dominio y la entrada del entorno.
  app.set('trust proxy', Number(process.env.RS_PROXIES) || 2);

  // Las redirecciones salen con el prefijo de la petición.
  app.use((req, res, next) => {
    req.prefijo = prefijoDe(req);
    const redirigir = res.redirect.bind(res);
    res.redirect = /** @type {any} */ ((status, url) => {
      if (url === undefined) { url = status; status = 302; }
      return redirigir(status, conPrefijo(req.prefijo, url));
    });
    next();
  });
  app.use(registro.peticiones);
  app.use(cabeceras);

  // Lo que mira el servidor: la versión y cómo está.
  app.get('/version', (req, res) => res.json({ version: VERSION }));
  app.get('/api/health', salud);

  // Público: el logo de la marca, que usan las plantillas.
  app.use('/marca', express.static(path.join(PUBLICO, 'marca'), { redirect: false, maxAge: '7d' }));

  // Las plantillas llevan dentro sus imágenes: solo esas rutas admiten cuerpos grandes.
  for (const raiz of ['/api', '/api/v1']) {
    app.use(raiz + '/admin/importar', express.json({ limit: '60mb' }));
    app.use([raiz + '/plantillas', raiz + '/admin/plantillas', raiz + '/admin/probar'], express.json({ limit: '14mb' }));
  }
  app.use(express.json({ limit: '2mb' }));
  app.use('/api', soloPropias);

  // Lo que la interfaz necesita antes de saber si hay sesión.
  app.get('/api/sesion', ruta(async (req, res) => {
    const usuario = await cuenta.usuario(req);
    res.json({
      app: 'Report Server', version: VERSION, entorno: entorno(), portada: portadaDe(req.prefijo),
      auth: sso.activo() ? 'sso' : 'local', usuario: usuario ? { usuario, rol: 'admin' } : null
    });
  }));
  app.get('/api/v1/openapi.json', cuenta.requiere, (req, res) => res.json(openapi(partes, VERSION, req.prefijo)));

  // La API, en su dirección de siempre y en /api/v1.
  app.use(['/api/v1', '/api'], api);

  app.get('/login', cuenta.entrar);
  app.get('/sso', cuenta.vuelta);

  // La interfaz: los ficheros con huella en el nombre no cambian; index.html se pide cada vez.
  app.use('/assets', express.static(path.join(WEB, 'assets'), { redirect: false, immutable: true, maxAge: '365d' }));
  app.use('/img', express.static(path.join(WEB, 'img'), { redirect: false, maxAge: '1h' }));
  app.get('/', (req, res) => {
    res.set('Cache-Control', 'no-cache');
    res.sendFile(path.join(WEB, 'index.html'));
  });

  app.use((req, res) => responder(req, res, 404, 'No encontrado.', 'no_encontrado'));
  app.use(manejador(registro));
  return app;
}

module.exports = { crear };

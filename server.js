// Arranque de Report Server: configuración, datos y servidor web.
const config = require('./src/config');
const registro = require('./src/plataforma/registro');

async function arrancar() {
  config.comprobar();
  require('./src/datos/migraciones').migrar();
  await require('./src/modulos/informes/ejemplo').sembrar().catch(e => registro.error('ejemplo', { motivo: e.message }));
  const puerto = Number(process.env.PORT) || 3000;
  const servidor = require('./src/app').crear().listen(puerto, () => registro.info('arrancado', { puerto, version: config.VERSION }));

  // Al parar, se terminan las peticiones en curso.
  process.on('SIGTERM', () => {
    servidor.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 8000).unref();
  });
}

arrancar().catch(e => {
  registro.error('no_arranca', { motivo: e.message, pila: e.stack });
  process.exit(1);
});

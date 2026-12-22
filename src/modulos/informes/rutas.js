const express = require('express');
const { ErrorUsuario } = require('../../plataforma/errores');
const { ruta } = require('../../plataforma/util');
const { appDeLlave } = require('../llaves/llaves');
const { generar, probar, generados } = require('./generar');
const origenes = require('./origen');
const plantillas = require('./plantillas');

function descargar(res, { tipo, fichero, contenido }) {
  res.set({ 'Content-Type': tipo, 'Content-Disposition': "attachment; filename*=UTF-8''" + encodeURIComponent(fichero) });
  res.send(contenido);
}
const enJson = (nombre, datos) => ({ tipo: 'application/json', fichero: nombre + '.json', contenido: JSON.stringify(datos, null, 2) });

// Lo que usan las demás apps, con su llave.
const apps = express.Router();
const conLlave = hacer => ruta(async (req, res) => {
  req.app_llave = appDeLlave(req);
  await hacer(req, res);
});
apps.get('/plantillas', conLlave(async (req, res) => res.json(plantillas.paraApps(req.query.grupo))));
apps.post('/plantillas', conLlave(async (req, res) => res.json(await plantillas.instalar(req.app_llave, req.body || {}))));
apps.post('/generar', conLlave(async (req, res) => descargar(res, await generar(req.app_llave, req.body || {}))));

// La pantalla.
const pantalla = express.Router();
pantalla.get('/plantillas', (req, res) => res.json(plantillas.lista()));
pantalla.post('/plantillas', ruta(async (req, res) => res.json(await plantillas.crear(req.body || {}))));
pantalla.put('/plantillas/:nombre', ruta(async (req, res) => res.json(await plantillas.editar(req.params.nombre, req.body || {}))));
pantalla.delete('/plantillas/:nombre', (req, res) => {
  plantillas.borrar(req.params.nombre);
  res.json({ ok: true });
});
pantalla.get('/plantillas/:nombre/diseno', (req, res) => res.json(plantillas.diseno(plantillas.conDiseno(req.params.nombre))));
pantalla.get('/plantillas/:nombre/fichero', (req, res) => {
  const p = plantillas.conDiseno(req.params.nombre, 'Es de la versión anterior: ya no se descarga.');
  descargar(res, enJson(p.nombre, plantillas.exportar(p)));
});
pantalla.get('/exportar', (req, res) => descargar(res, enJson('informes', plantillas.exportarTodas())));
pantalla.post('/importar', ruta(async (req, res) => res.json(await plantillas.importar((req.body || {}).plantillas))));
pantalla.post('/consultar', ruta(async (req, res) => {
  const b = req.body || {};
  const origen = origenes.validar(b.origen);
  if (!origenes.conDatos(origen)) throw new ErrorUsuario('Elige una conexión y escribe al menos una consulta.', 400, 'falta_consulta');
  res.json(await origenes.leer(origen, b.parametros || origenes.parametrosPrueba(origen)));
}));
pantalla.post('/probar', ruta(async (req, res) => descargar(res, await probar(req.body || {}))));
pantalla.get('/registro', (req, res) => res.json(generados(req.query)));

module.exports = { apps, pantalla };

// Todas las rutas de la API: las de las apps, con su llave, y las de la pantalla, con sesión.
const express = require('express');
const { auditar } = require('./plataforma/auditoria');
const { baseDe } = require('./plataforma/prefijo');
const conexiones = require('./modulos/conexiones/rutas');
const cuenta = require('./modulos/cuenta/cuenta');
const informes = require('./modulos/informes/rutas');
const llaves = require('./modulos/llaves/rutas');

const admin = express.Router();
admin.use(cuenta.requiere, auditar);
admin.get('/yo', (req, res) => res.json({ usuario: req.usuario, base: baseDe(req) }));
admin.post('/salir', cuenta.salir);
admin.use(informes.pantalla, conexiones, llaves);

const api = express.Router();
api.use(informes.apps);
api.use('/admin', admin);

module.exports = { api, partes: [['', informes.apps], ['/admin', admin], ['/admin', informes.pantalla], ['/admin', conexiones], ['/admin', llaves]] };

const express = require('express');
const { ruta } = require('../../plataforma/util');
const conexiones = require('./conexiones');

const router = express.Router();
router.get('/conexiones', (req, res) => res.json(conexiones.lista()));
router.post('/conexiones', (req, res) => res.json(conexiones.guardar(req.body || {})));
router.delete('/conexiones/:nombre', (req, res) => {
  conexiones.borrar(req.params.nombre);
  res.json({ ok: true });
});
router.post('/conexiones/:nombre/probar', ruta(async (req, res) => res.json(await conexiones.probar(req.params.nombre))));

module.exports = router;

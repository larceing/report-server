const express = require('express');
const llaves = require('./llaves');

const router = express.Router();
router.get('/llaves', (req, res) => res.json(llaves.lista()));
router.post('/llaves', (req, res) => res.json({ llave: llaves.crear(req.body.app) }));
router.delete('/llaves/:id', (req, res) => {
  llaves.revocar(req.params.id);
  res.json({ ok: true });
});

module.exports = router;

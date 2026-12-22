// Quién ha hecho cada cambio desde la pantalla y cómo acabó. Nunca se guarda lo que llevaba la
// petición. Lo que generan las apps ya queda en el registro de documentos.
const { bd, ahora } = require('../datos/bd');
const registro = require('./registro');

function auditar(req, res, next) {
  // Ver un PDF o probar unas consultas no cambia nada.
  if (req.method === 'GET' || req.method === 'HEAD' || /^\/(probar|consultar|conexiones\/[^/]+\/probar)$/.test(req.path)) return next();
  const camino = req.path;
  res.on('finish', () => {
    try {
      const [, recurso = '', objeto = ''] = camino.split('/');
      bd.prepare('INSERT INTO auditoria (cuando, usuario, accion, objeto, estado, peticion) VALUES (?, ?, ?, ?, ?, ?)')
        .run(ahora(), req.usuario || '', (req.method + ' /' + recurso).slice(0, 120), objeto.slice(0, 80), res.statusCode, req.id);
    } catch (e) { registro.error('auditoria', { peticion: req.id, motivo: e.message }); }
  });
  next();
}

module.exports = { auditar };

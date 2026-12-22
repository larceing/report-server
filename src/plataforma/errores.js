// El error que ve quien usa Report Server: mensaje en español, código HTTP y una clave fija que la
// pantalla traduce. La clave no cambia aunque cambie el texto.
class ErrorUsuario extends Error {
  /** @param {string} mensaje @param {number} [status] @param {string} [clave] @param {object} [extra] */
  constructor(mensaje, status, clave, extra) {
    super(mensaje);
    this.status = status || 400;
    this.clave = clave || 'no_valido';
    this.extra = extra || {};
  }
}

const CONOCIDOS = {
  'entity.parse.failed': [400, 'El JSON no se entiende.', 'peticion_ilegible'],
  'entity.too.large': [413, 'Demasiado grande.', 'demasiado_grande']
};

// Un solo formato para todos los errores: { ok, error, clave, peticion }.
function responder(req, res, status, mensaje, clave, extra) {
  return res.status(status).json({ ok: false, error: mensaje, clave, peticion: req.id, ...extra });
}

// El manejador común de Express: lo inesperado se registra y no enseña su detalle.
function manejador(registro) {
  return (err, req, res, next) => {
    if (res.headersSent) return next(err);
    const conocido = CONOCIDOS[err.type];
    if (conocido) return responder(req, res, conocido[0], conocido[1], conocido[2]);
    if (err instanceof ErrorUsuario) return responder(req, res, err.status, err.message, err.clave, err.extra);
    if (err.status >= 400 && err.status < 500) return responder(req, res, err.status, 'La petición no es válida.', 'no_valido');
    registro.error('fallo', { peticion: req.id, motivo: err.message, pila: err.stack });
    return responder(req, res, 500, 'Error interno.', 'fallo_interno');
  };
}

module.exports = { ErrorUsuario, responder, manejador };

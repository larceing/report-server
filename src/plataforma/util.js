// Express 4 no recoge los errores de las funciones async: esto los pasa al manejador común.
const ruta = hacer => (req, res, next) => hacer(req, res).catch(next);

module.exports = { ruta };

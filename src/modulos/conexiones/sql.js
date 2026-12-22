// Las consultas de un informe solo leen. Aquí se cambian sus parámetros (:id) por marcadores y se
// rechaza lo que no sea una única lectura.
const { ErrorUsuario } = require('../../plataforma/errores');

// Texto entre comillas, comentarios, «::» y parámetros, en el orden en que se prueban.
const TROZOS = /(['"`])(?:\\[\s\S]|(?!\1)[^\\])*(?:\1|$)|(?:--|#)[^\n]*|\/\*[\s\S]*?(?:\*\/|$)|::|:([A-Za-z_]\w*)/g;

// { sql, nombres }: el SQL sin comentarios y con «?», y qué parámetro va en cada uno.
function traducir(original) {
  const nombres = [];
  const sql = original.replace(TROZOS, (trozo, comilla, nombre) => {
    if (nombre) {
      nombres.push(nombre);
      return '?';
    }
    return comilla || trozo === '::' ? trozo : ' ';
  });
  return { sql: sql.trim().replace(/;\s*$/, '').trim(), nombres };
}

function comprobarLectura(sql) {
  if (!/^(select|with)\b/i.test(sql)) throw new ErrorUsuario('Una consulta tiene que empezar por SELECT o WITH: los informes solo leen.', 400, 'consulta_no_lee');
  if (sql.includes(';')) throw new ErrorUsuario('Una sola sentencia por consulta (sin «;» en medio).', 400, 'consulta_varias');
  if (/\binto\s+(outfile|dumpfile)\b/i.test(sql)) throw new ErrorUsuario('Las consultas no pueden escribir ficheros.', 400, 'consulta_no_lee');
}

module.exports = { traducir, comprobarLectura };

// Pone los datos de la app en los campos de una plantilla, antes de pasar nada a pdfme:
//   - Texto fijo: su contenido puede llevar marcas, «Cliente: {cliente.nombre}» o «{enEuros(total)}».
//   - Tabla: su primera fila lleva las marcas de cada columna y se repite por cada elemento de la lista
//     de los datos que se llama como la tabla.
//   - Campo editable (texto, imagen, QR…): toma el dato que se llama como el campo; si no viene, lo que
//     tenga en el diseñador.
// Lo que manda la app nunca se interpreta como una marca.
const { AYUDAS } = require('./ayudas');

const texto = v => v === undefined || v === null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v);

// pdfme vuelve a evaluar las variables que llevan llaves: un dato «{1+1}» saldría como «2». Las llaves de
// los datos se cambian por dos caracteres de uso privado y se devuelven al final.
const ABRE = '\uE000';
const CIERRA = '\uE001';
function proteger(v) {
  if (typeof v === 'string') return v.replaceAll('{', ABRE).replaceAll('}', CIERRA);
  if (Array.isArray(v)) return v.map(proteger);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, proteger(x)]));
  return v;
}
const restaurar = s => s.replaceAll(ABRE, '{').replaceAll(CIERRA, '}');

function filaModelo(campo) {
  try {
    const filas = JSON.parse(campo.content || '[]');
    return Array.isArray(filas) && Array.isArray(filas[0]) ? filas[0] : [];
  } catch (e) {
    return [];
  }
}

// El diseñador agranda cada tabla hasta que caben sus filas de ejemplo, pero no baja lo que tiene
// debajo. Una tabla que tapa algo que empieza más abajo, en las mismas columnas, se recorta hasta ese
// punto: al generar, pdfme la estira con las filas de verdad y baja lo de debajo.
function ajustarTablas(plantilla) {
  for (const pagina of plantilla.schemas) {
    const campos = Object.values(pagina).filter(c => c.position);
    for (const tabla of campos.filter(c => c.type === 'table')) {
      const { x, y } = tabla.position;
      const tapados = campos.filter(({ position: p, width = 0 }) => p.x < x + tabla.width && p.x + width > x && p.y > y && p.y < y + tabla.height);
      if (tapados.length) tabla.height = Math.max(1, Math.min(...tapados.map(c => c.position.y)) - y);
    }
  }
}

function valorTabla(campo, dato, resolver) {
  // Sin lista en los datos, la tabla sale vacía, no con la fila de marcas.
  if (!Array.isArray(dato)) return '[]';
  const modelo = filaModelo(campo);
  return JSON.stringify(dato.map(fila => (Array.isArray(fila)
    ? fila.map(texto)
    : modelo.map(celda => resolver(celda, fila && typeof fila === 'object' ? fila : { valor: fila })))));
}

// La plantilla con las marcas ya resueltas y los valores de cada campo. La de entrada no se toca.
function rellenar(original, datos, replacePlaceholders) {
  const plantilla = structuredClone(original);
  ajustarTablas(plantilla);
  const base = Array.isArray(datos) ? { lista: datos } : datos;
  const comunes = { ...proteger(base), ...AYUDAS };
  const resolver = (contenido, propias = {}) =>
    restaurar(replacePlaceholders({ content: String(contenido || ''), variables: { ...comunes, ...proteger(propias) }, schemas: [] }));

  const valores = {};
  for (const campo of plantilla.schemas.flat()) {
    const dato = base[campo.name];
    if (campo.type === 'table') {
      valores[campo.name] = valorTabla(campo, dato, resolver);
      campo.readOnly = false;
    } else if (campo.type === 'text' || campo.type === 'multiVariableText') {
      const escrito = campo.type === 'multiVariableText' ? campo.text : campo.content;
      valores[campo.name] = !campo.readOnly && dato !== undefined ? texto(dato) : resolver(escrito);
      campo.type = 'text';
      campo.readOnly = false;
    } else if (!campo.readOnly) {
      valores[campo.name] = texto(dato === undefined ? campo.content : dato);
    }
  }
  return { plantilla, valores };
}

module.exports = { rellenar };

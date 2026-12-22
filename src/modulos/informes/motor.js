// El motor de los PDF: pdfme (MIT). Es un módulo ESM y pesa, así que se carga la primera vez que hace falta.
const { rellenar } = require('./relleno');

const APARTE = ['table', 'image', 'svg', 'line', 'rectangle', 'ellipse', 'multiVariableText', 'list'];

let cargado = null;
function cargar() {
  cargado ??= Promise.all([import('@pdfme/generator'), import('@pdfme/schemas'), import('@pdfme/common')]).then(([{ generate }, esquemas, comun]) => ({
    generate,
    checkTemplate: comun.checkTemplate,
    replacePlaceholders: comun.replacePlaceholders,
    plugins: { ...esquemas.builtInPlugins, ...Object.fromEntries(APARTE.filter(n => esquemas[n]).map(n => [n, esquemas[n]])), ...esquemas.barcodes }
  }));
  return cargado;
}

// pdfme explica qué falla en varias líneas («ERROR POSITION: … ERROR MESSAGE: …»): aquí, en una.
function explicar(e) {
  const partes = [...e.message.matchAll(/ERROR POSITION: (.*)\nERROR MESSAGE: (.*)/g)].map(m => m[1] + ': ' + m[2]);
  return partes.length ? partes.slice(0, 3).join(' · ') : e.message.split('\n')[0];
}

async function comprobar(plantilla) {
  const { checkTemplate } = await cargar();
  try { checkTemplate(plantilla); } catch (e) { throw new Error(explicar(e)); }
}

async function pdf(diseno, datos) {
  const { generate, plugins, replacePlaceholders } = await cargar();
  const { plantilla, valores } = rellenar(diseno, datos, replacePlaceholders);
  return Buffer.from(await generate({ template: plantilla, inputs: [valores], plugins }));
}

module.exports = { pdf, comprobar };

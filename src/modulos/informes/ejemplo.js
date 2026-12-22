// La primera vez, una plantilla de ejemplo para ver cómo funciona. La de la primera versión (Word) se
// cambia por la nueva.
const fs = require('fs');
const path = require('path');
const plantillas = require('./plantillas');

const leer = f => JSON.parse(fs.readFileSync(path.join(__dirname, '../../../ejemplos', f), 'utf8'));

async function sembrar() {
  const hay = plantillas.una('ejemplo');
  if (hay ? !plantillas.deAntes(hay) : plantillas.lista().length) return;
  await plantillas.guardar({ nombre: 'ejemplo', titulo: 'Ejemplo: resumen de servicios', plantilla: leer('plantilla.json'), ejemplo: leer('datos.json') });
}

module.exports = { sembrar };

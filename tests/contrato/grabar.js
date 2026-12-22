// Graba cómo responde una versión de Report Server: node tests/contrato/grabar.js <carpeta de esa versión>.
// esperado.json salió de la versión de antes del framework (a7354dc); no se regraba para que pase.
const fs = require('fs');
const path = require('path');
const { escenario } = require('./escenario');

escenario(process.argv[2]).then(pasos => {
  fs.writeFileSync(path.join(__dirname, 'esperado.json'), JSON.stringify(pasos, null, 1) + '\n');
  console.log(pasos.length + ' pasos grabados');
}).catch(e => { console.error(e); process.exit(1); });

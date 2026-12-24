// Report Server tiene que responder, generar y guardar igual que antes del framework (esperado.json).
const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const esperado = require('./esperado.json');
const { escenario } = require('./escenario');

// Lo único que cambia a propósito: el aspecto de las páginas de aviso de la entrada y el nombre que se ve en ellas.
const comparable = p => (/^text\/html/.test(p.tipo || '')
  ? { ...p, datos: String(p.datos).replace(/^.*<main[^>]*>/s, '').replace(/<\/?p>| class="boton"/g, '').replace('no administra Report Server.', 'no administra Bragi.') }
  : p);

const sinBase = process.env.RS_PRUEBA_BD ? false : 'falta RS_PRUEBA_BD=host:puerto:usuario:clave:base, una MariaDB de pruebas';

test('mismas respuestas, mismos PDF y mismos datos que antes', { timeout: 240000, skip: sinBase }, async () => {
  const pasos = await escenario(path.join(__dirname, '../..'));
  assert.strictEqual(pasos.length, esperado.length);
  pasos.forEach((p, i) => assert.deepStrictEqual(comparable(p), comparable(esperado[i]), 'paso ' + i));
});

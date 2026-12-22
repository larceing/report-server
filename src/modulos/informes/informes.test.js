const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.RS_DATOS = fs.mkdtempSync(path.join(os.tmpdir(), 'rs-informes-'));
const { AYUDAS } = require('./ayudas');
const origen = require('./origen');
const { rellenar } = require('./relleno');

test('las ayudas dan formato en español', () => {
  assert.strictEqual(AYUDAS.enEuros(1234.5), '1.234,50\u00a0€');
  assert.strictEqual(AYUDAS.conDecimales('6.75', 1), '6,8');
  assert.deepStrictEqual([AYUDAS.enEuros(''), AYUDAS.conDecimales('x'), AYUDAS.comoFecha(null)], ['', '', '']);
  assert.strictEqual(AYUDAS.comoFecha('2026-10-12'), '12/10/2026');
  assert.strictEqual(AYUDAS.comoFecha('2026-10-12', 'larga'), '12 de octubre de 2026');
  assert.strictEqual(AYUDAS.comoFecha('2026-10-12T16:30:00Z', 'hora'), '12/10/2026, 18:30');
  assert.strictEqual(AYUDAS.comoFecha('mañana'), 'mañana');
  assert.deepStrictEqual([AYUDAS.siVacio([], 'nada'), AYUDAS.siVacio(0, 'nada')], ['nada', 0]);
});

test('el origen de los datos se limpia y se comprueba', () => {
  assert.deepStrictEqual(origen.validar(undefined), origen.vacio());
  const o = origen.validar(JSON.stringify({ conexion: 'erp', parametros: [{ nombre: 'id', prueba: 1 }, null], consultas: [{ nombre: 'pedido', una: 1, sql: ' SELECT 1 ' }, {}] }));
  assert.deepStrictEqual(o, { conexion: 'erp', parametros: [{ nombre: 'id', prueba: '1' }], consultas: [{ nombre: 'pedido', una: true, sql: 'SELECT 1' }] });
  assert.deepStrictEqual(origen.parametrosPrueba(o), { id: '1' });
  for (const [malo, clave] of /** @type {[any, string][]} */ ([
    ['{mal', 'origen_ilegible'], [[], 'origen_ilegible'], [{ conexion: 'Mal Nombre' }, 'conexion_nombre'],
    [{ consultas: [{ nombre: 'a', sql: 'x' }] }, 'falta_conexion'], [{ conexion: 'erp', consultas: [{ nombre: 'parametros', sql: 'x' }] }, 'consulta_nombre'],
    [{ conexion: 'erp', consultas: [{ nombre: 'a', sql: 'x' }, { nombre: 'a', sql: 'y' }] }, 'consultas_repetidas'], [{ parametros: [{ nombre: 'a' }, { nombre: 'a' }] }, 'parametros_repetidos']
  ])) assert.throws(() => origen.validar(malo), { clave });
});

test('los datos rellenan la plantilla y nunca se leen como marcas', async () => {
  const { replacePlaceholders } = await import('@pdfme/common');
  const pone = (name, content, mas = {}) => ({ name, type: 'text', content, readOnly: true, position: { x: 10, y: 10 }, width: 50, height: 5, ...mas });
  const diseno = { basePdf: { width: 210, height: 297, padding: [0, 0, 0, 0] }, schemas: [[
    pone('titulo', 'Para {cliente} · {enEuros(total)}'),
    pone('nota', 'Sin nota', { readOnly: false }),
    { name: 'lineas', type: 'table', content: '[["{concepto}","{total}"]]', position: { x: 10, y: 20 }, width: 100, height: 80 },
    pone('debajo', 'Fin', { position: { x: 10, y: 40 } })
  ]] };
  const antes = structuredClone(diseno);
  const { plantilla, valores } = rellenar(diseno, { cliente: '{1+1}', total: 5, nota: 'Una {marca}', lineas: [{ concepto: 'A' }, { concepto: 'B', total: 2 }] }, replacePlaceholders);
  assert.deepStrictEqual(diseno, antes);
  assert.strictEqual(valores.titulo, 'Para {1+1} · 5,00\u00a0€');
  assert.strictEqual(valores.nota, 'Una {marca}');
  assert.deepStrictEqual(JSON.parse(valores.lineas), [['A', '5'], ['B', '2']]);
  assert.strictEqual(/** @type {any} */ (plantilla.schemas[0][2]).height, 20);
  assert.strictEqual(rellenar(diseno, {}, replacePlaceholders).valores.lineas, '[]');
});

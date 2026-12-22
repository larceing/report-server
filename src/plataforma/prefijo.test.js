const test = require('node:test');
const assert = require('node:assert');
const { prefijoDe, portadaDe, conPrefijo } = require('./prefijo');

test('el prefijo solo se acepta si es una ruta', () => {
  const de = v => prefijoDe({ headers: { 'x-forwarded-prefix': v } });
  assert.deepStrictEqual(['/report-server/', '/a/b', '//otra.test', '/x"y', undefined].map(de), ['/report-server', '/a/b', '', '', '']);
});

test('las direcciones llevan el prefijo una sola vez', () => {
  assert.deepStrictEqual(['/login', '/report-server/login', 'https://x.test', '//x.test'].map(u => conPrefijo('/report-server', u)), ['/report-server/login', '/report-server/login', 'https://x.test', '//x.test']);
  assert.deepStrictEqual(['/report-server', '/a/report-server', ''].map(portadaDe), ['/', '/a/', '']);
});

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

process.env.RS_DATOS = fs.mkdtempSync(path.join(os.tmpdir(), 'rs-conexiones-'));
const { traducir, comprobarLectura } = require('./sql');
const { cifrar, descifrar } = require('./cifrado');

test('los parámetros se cambian por marcadores, menos en textos y comentarios', () => {
  assert.deepStrictEqual(traducir("SELECT * FROM p WHERE id = :id AND n = ':no' -- y :tampoco\nAND f > :desde /* :ni */;"), {
    sql: "SELECT * FROM p WHERE id = ? AND n = ':no'  \nAND f > ?", nombres: ['id', 'desde']
  });
  assert.deepStrictEqual(traducir('SELECT CAST(x AS TIME), a::b').nombres, []);
  assert.deepStrictEqual(traducir("SELECT 'it''s :a', \"\\\":b\", `:c`, :d").nombres, ['d']);
});

test('solo pasa una lectura', () => {
  for (const sql of ['SELECT 1', 'with x as (select 1) select * from x']) assert.doesNotThrow(() => comprobarLectura(sql));
  for (const sql of ['DELETE FROM p', 'SELECT 1; DROP TABLE p', "SELECT 1 INTO OUTFILE '/x'", 'select 1 into  dumpfile 2', '']) assert.throws(() => comprobarLectura(sql), /solo leen|sola sentencia|escribir ficheros/, sql);
});

test('la contraseña va cifrada y un dato tocado no se abre', () => {
  const c = cifrar('señal');
  assert.ok(!c.includes('señal'));
  assert.notStrictEqual(c, cifrar('señal'));
  assert.strictEqual(descifrar(c), 'señal');
  assert.strictEqual(descifrar(''), '');
  const [iv, etiqueta, cuerpo] = c.split('.');
  assert.throws(() => descifrar([iv, etiqueta, Buffer.from('x' + cuerpo).toString('base64')].join('.')));
  assert.strictEqual(fs.statSync(path.join(process.env.RS_DATOS, '.clave-conexiones')).mode & 0o777, 0o600);
});

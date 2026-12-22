// Migraciones numeradas, solo hacia delante. Cada una se apunta en `esquema` en su misma transacción.
const { bd, ahora } = require('../bd');
const registro = require('../../plataforma/registro');

/** @type {[number, (bd: any) => void][]} */
const MIGRACIONES = [
  [1, require('./001-base')],
  [2, require('./002-framework')]
];

const versionEsquema = () => Number(bd.prepare('SELECT MAX(version) AS v FROM esquema').get().v) || 0;

function migrar() {
  bd.exec('CREATE TABLE IF NOT EXISTS esquema (version INTEGER PRIMARY KEY, aplicada TEXT NOT NULL)');
  for (const [version, aplicar] of MIGRACIONES) {
    // El bloqueo se toma antes de mirar: dos copias a la vez no la aplican dos veces.
    bd.exec('BEGIN IMMEDIATE');
    try {
      if (versionEsquema() < version) {
        aplicar(bd);
        bd.prepare('INSERT INTO esquema (version, aplicada) VALUES (?, ?)').run(version, ahora());
        registro.info('migracion', { version });
      }
      bd.exec('COMMIT');
    } catch (e) {
      bd.exec('ROLLBACK');
      throw e;
    }
  }
}

module.exports = { migrar, versionEsquema };

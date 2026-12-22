// Lo que pide el framework: permisos revisados cada rato y registro de cambios. La versión de antes
// no mira estas columnas ni esta tabla, así que se puede volver a ella.
module.exports = bd => bd.exec(`
  ALTER TABLE sesion ADD COLUMN refresco TEXT;
  ALTER TABLE sesion ADD COLUMN revisada TEXT;
  CREATE TABLE auditoria (
    id INTEGER PRIMARY KEY,
    cuando TEXT NOT NULL,
    usuario TEXT NOT NULL,
    accion TEXT NOT NULL,
    objeto TEXT NOT NULL DEFAULT '',
    estado INTEGER NOT NULL,
    peticion TEXT NOT NULL
  );
  CREATE INDEX idx_auditoria_cuando ON auditoria (cuando);
`);

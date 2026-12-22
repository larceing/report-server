// Las tablas de siempre. En una instalación de antes ya existen y no cambian.
module.exports = bd => {
  bd.exec(`
    CREATE TABLE IF NOT EXISTS plantilla (
      nombre TEXT PRIMARY KEY,
      titulo TEXT NOT NULL,
      extension TEXT NOT NULL,
      bytes INTEGER NOT NULL,
      ejemplo TEXT NOT NULL DEFAULT '{}',
      creada TEXT NOT NULL,
      actualizada TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS llave (
      id INTEGER PRIMARY KEY,
      app TEXT NOT NULL,
      hash TEXT NOT NULL UNIQUE,
      creada TEXT NOT NULL,
      usada TEXT,
      revocada TEXT
    );
    CREATE TABLE IF NOT EXISTS generado (
      id INTEGER PRIMARY KEY,
      app TEXT NOT NULL,
      plantilla TEXT NOT NULL,
      formato TEXT NOT NULL,
      estado TEXT NOT NULL,
      motivo TEXT NOT NULL DEFAULT '',
      bytes INTEGER NOT NULL DEFAULT 0,
      ms INTEGER NOT NULL DEFAULT 0,
      creado TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_generado_creado ON generado (creado);
    CREATE TABLE IF NOT EXISTS sesion (
      token_hash TEXT PRIMARY KEY,
      usuario TEXT NOT NULL,
      caduca TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS conexion (
      nombre TEXT PRIMARY KEY,
      tipo TEXT NOT NULL DEFAULT 'mariadb',
      host TEXT NOT NULL,
      puerto INTEGER NOT NULL DEFAULT 3306,
      usuario TEXT NOT NULL,
      clave TEXT NOT NULL DEFAULT '',
      base TEXT NOT NULL,
      creada TEXT NOT NULL,
      actualizada TEXT NOT NULL
    );
  `);
  // Las primeras instalaciones no tenían grupo ni consultas.
  const columnas = bd.prepare('PRAGMA table_info(plantilla)').all().map(c => c.name);
  if (!columnas.includes('grupo')) bd.exec("ALTER TABLE plantilla ADD COLUMN grupo TEXT NOT NULL DEFAULT ''");
  if (!columnas.includes('origen')) bd.exec("ALTER TABLE plantilla ADD COLUMN origen TEXT NOT NULL DEFAULT '{}'");
};

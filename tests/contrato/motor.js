// Arranca una versión de Report Server con datos vacíos, y normaliza lo que cambia en cada
// pasada (fechas, puertos y llaves al azar).
const { spawn } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const net = require('net');
const os = require('os');
const path = require('path');

const puertoLibre = () => new Promise(r => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = /** @type {any} */ (s.address()).port; s.close(() => r(p)); }); });
const carpetaNueva = () => fs.mkdtempSync(path.join(os.tmpdir(), 'rs-'));

async function arrancar(carpeta, datos, entorno = {}) {
  const puerto = await puertoLibre();
  const limpio = Object.fromEntries(Object.entries(process.env).filter(([k]) => /^(PATH|HOME|LANG|NODE_V8_COVERAGE)$/.test(k)));
  const salida = [];
  const hijo = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'server.js'], {
    cwd: path.resolve(carpeta),
    env: { ...limpio, TZ: 'Europe/Madrid', PORT: String(puerto), APP_VERSION: 'sha-prueba', RS_DATOS: datos, ...entorno }
  });
  hijo.stdout.on('data', d => salida.push(String(d)));
  hijo.stderr.on('data', d => salida.push(String(d)));
  const url = 'http://127.0.0.1:' + puerto;
  for (let i = 0; ; i++) {
    const r = await fetch(url + '/version/').catch(() => null);
    if (r && r.ok) break;
    if (hijo.exitCode !== null || i > 100) throw new Error('Report Server no arranca:\n' + salida.join(''));
    await new Promise(r2 => setTimeout(r2, 100));
  }
  const fin = new Promise(r => hijo.once('exit', r));
  return { url, salida, parar: () => { hijo.kill(); return fin; } };
}

// Un PDF, por lo que pinta en cada página: medidas y una huella de sus instrucciones de dibujo.
async function dibujo(bytes) {
  const { PDFDocument, decodePDFRawStream } = await import('@pdfme/pdf-lib');
  const pdf = await PDFDocument.load(bytes);
  return pdf.getPages().map(p => {
    const c = /** @type {any} */ (p.node.Contents());
    const partes = !c ? [] : c.asArray ? c.asArray().map(r => pdf.context.lookup(r)) : [c];
    const texto = partes.map(x => Buffer.from(x.dict ? decodePDFRawStream(x).decode() : []).toString('latin1')).join('\n');
    return { ancho: Math.round(p.getWidth()), alto: Math.round(p.getHeight()), letras: (texto.match(/T[jJ]\b/g) || []).length, huella: crypto.createHash('sha256').update(texto).digest('hex').slice(0, 16) };
  });
}

// Cliente con su cookie, como un navegador.
function cliente(url, inicial = {}) {
  let galleta = '';
  return async (metodo, ruta, cuerpo, cabeceras = {}) => {
    const r = await fetch(url + ruta, {
      method: metodo, redirect: 'manual',
      headers: { ...(galleta ? { cookie: galleta } : {}), ...(cuerpo !== undefined ? { 'content-type': 'application/json' } : {}), ...inicial, ...cabeceras },
      body: cuerpo !== undefined ? (typeof cuerpo === 'string' ? cuerpo : JSON.stringify(cuerpo)) : undefined
    });
    const cookies = r.headers.getSetCookie();
    for (const c of cookies) {
      const [par] = c.split(';');
      const resto = galleta.split('; ').filter(x => x && !x.startsWith(par.split('=')[0] + '='));
      galleta = [...resto, ...(par.endsWith('=') ? [] : [par])].join('; ');
    }
    const bytes = Buffer.from(await r.arrayBuffer());
    const tipo = r.headers.get('content-type') || '';
    let datos = /^image\//.test(tipo) ? 'bytes:' + bytes.length : tipo === 'application/pdf' ? await dibujo(bytes) : bytes.toString();
    try { datos = JSON.parse(datos); } catch (e) { /* no es JSON */ }
    return { estado: r.status, tipo, fichero: r.headers.get('content-disposition') || '', destino: r.headers.get('location') || '', cache: r.headers.get('cache-control') || '', cookies, datos };
  };
}

function normalizador(direcciones) {
  const deTexto = s => {
    let t = s;
    for (const [nombre, url] of Object.entries(direcciones)) {
      for (const [a, b] of [[url, nombre], [url.replace('http://', ''), nombre + ' sin http']]) t = t.split(a).join('<' + b + '>').split(encodeURIComponent(a)).join('<' + b + '>');
    }
    return t
      .replace(/rs_[A-Za-z0-9_-]{32}/g, '<llave>')
      .replace(/(rs_sesion|rs_sso)=[A-Za-z0-9_-]{40,}/g, '$1=<azar>').replace(/\b[a-f0-9]{48}\b/g, '<azar>')
      .replace(/Expires=[^;]+/g, 'Expires=<fecha>')
      .replace(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z/g, '<ahora>');
  };
  const pasar = v => {
    if (typeof v === 'string') return deTexto(v);
    if (Array.isArray(v)) return v.map(pasar);
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, pasar(x)]));
    return v;
  };
  return pasar;
}

// Lo que queda guardado. Solo las columnas de siempre: las nuevas no las mira nadie más.
const COLUMNAS = {
  plantilla: 'nombre, titulo, extension, bytes, ejemplo, creada, actualizada, grupo, origen',
  llave: 'id, app, creada, usada, revocada, length(hash) AS hash',
  generado: "id, app, plantilla, formato, estado, motivo, bytes > 0 AS bytes, creado",
  sesion: 'usuario, caduca, length(token_hash) AS token_hash',
  conexion: "nombre, tipo, host, puerto, usuario, clave <> '' AS clave, base, creada, actualizada"
};
function volcado(datos) {
  const { DatabaseSync } = require('node:sqlite');
  const bd = new DatabaseSync(path.join(datos, 'report-server.db'));
  try {
    return {
      ficheros: fs.readdirSync(path.join(datos, 'plantillas')).sort(),
      ...Object.fromEntries(Object.entries(COLUMNAS).map(([t, c]) => [t, bd.prepare('SELECT ' + c + ' FROM ' + t + ' ORDER BY rowid').all().map(f => ({ ...f }))]))
    };
  } finally { bd.close(); }
}

module.exports = { carpetaNueva, arrancar, cliente, normalizador, volcado };

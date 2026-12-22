// Las contraseñas de las bases de datos van cifradas (AES-256-GCM). La clave se crea la primera vez en
// /datos/.clave-conexiones, o viene en RS_CLAVE (64 cifras hexadecimales).
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { DATOS } = require('../../datos/bd');

let guardada = null;
function clave() {
  if (guardada) return guardada;
  let hex = process.env.RS_CLAVE;
  if (!hex) {
    const f = path.join(DATOS, '.clave-conexiones');
    if (!fs.existsSync(f)) fs.writeFileSync(f, crypto.randomBytes(32).toString('hex'), { mode: 0o600 });
    hex = fs.readFileSync(f, 'utf8').trim();
  }
  guardada = Buffer.from(hex, 'hex');
  return guardada;
}

function cifrar(texto) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', clave(), iv);
  const cuerpo = Buffer.concat([c.update(String(texto), 'utf8'), c.final()]);
  return [iv, c.getAuthTag(), cuerpo].map(b => b.toString('base64')).join('.');
}

function descifrar(cifrado) {
  if (!cifrado) return '';
  const [iv, etiqueta, cuerpo] = cifrado.split('.').map(p => Buffer.from(p, 'base64'));
  const d = crypto.createDecipheriv('aes-256-gcm', clave(), iv);
  d.setAuthTag(etiqueta);
  return Buffer.concat([d.update(cuerpo), d.final()]).toString('utf8');
}

module.exports = { cifrar, descifrar };

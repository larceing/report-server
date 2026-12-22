// La configuración del entorno, comprobada al arrancar: mejor no arrancar que hacerlo a medias.
const VERSION = process.env.APP_VERSION || 'local';

// dev o pro, según el grupo de Keycloak que pone el servidor (PRO/ReportServer) o APP_ENTORNO.
function entorno() {
  const dicho = String(process.env.APP_ENTORNO || String(process.env.KEYCLOAK_GRUPO_APP || '').replace(/^\/+/, '').split('/')[0]).toLowerCase();
  return ['dev', 'pro'].includes(dicho) ? dicho : 'local';
}

function comprobar(env = process.env) {
  const faltan = env.AUTH_MODO === 'sso' ? ['KEYCLOAK_ISSUER', 'KEYCLOAK_CLIENT_ID'].filter(k => !env[k]) : [];
  const malas = ['PORT', 'RS_PROXIES'].filter(k => env[k] && !/^\d+$/.test(env[k]));
  if (env.RS_CLAVE && !/^[0-9a-f]{64}$/i.test(env.RS_CLAVE)) malas.push('RS_CLAVE (64 cifras hexadecimales)');
  if (faltan.length || malas.length) {
    throw new Error([faltan.length && 'Falta en el entorno: ' + faltan.join(', '), malas.length && 'No es válido: ' + malas.join(', ')].filter(Boolean).join('. '));
  }
}

module.exports = { VERSION, entorno, comprobar };

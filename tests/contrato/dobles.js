// Un Keycloak de mentira. El `code` dice quién entra.
const http = require('http');

const ESTADO = { refresco: 'bien' };
const GRUPOS = { it: ['/IT'], admin: ['/PRO/ReportServer/Admin'], raso: ['/PRO/ReportServer'], dev: ['/DEV/ReportServer/Admin'] };

function contestar(req, cuerpo, responder) {
  if (req.url === '/protocol/openid-connect/token') {
    const p = new URLSearchParams(cuerpo);
    if (p.get('grant_type') === 'refresh_token') {
      if (ESTADO.refresco === 'caido') return responder(503, {});
      if (ESTADO.refresco === 'no') return responder(400, { error: 'invalid_grant' });
      const quien = ESTADO.refresco === 'sin grupo' ? 'raso' : p.get('refresh_token').replace('refresco-', '');
      return responder(200, { access_token: 'token-' + quien, refresh_token: p.get('refresh_token') });
    }
    const code = p.get('code');
    return code === 'malo' ? responder(400, {}) : responder(200, { access_token: 'token-' + code, refresh_token: 'refresco-' + code });
  }
  const quien = String(req.headers.authorization || '').replace('Bearer token-', '');
  if (!GRUPOS[quien]) return responder(401, {});
  responder(200, { preferred_username: quien, groups: GRUPOS[quien] });
}

const keycloak = () => new Promise(listo => {
  const srv = http.createServer((req, res) => {
    const trozos = [];
    req.on('data', d => trozos.push(d));
    req.on('end', () => contestar(req, String(Buffer.concat(trozos)), (estado, datos) => {
      res.writeHead(estado, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(datos));
    }));
  }).listen(0, '127.0.0.1', () => listo({ url: 'http://127.0.0.1:' + /** @type {any} */ (srv.address()).port, cerrar: () => { srv.closeAllConnections(); srv.close(); } }));
});

module.exports = { ESTADO, keycloak };

const test = require('node:test');
const assert = require('node:assert');
const { esAdmin } = require('./sso');

test('entra IT o quien administra Report Server en ese entorno', () => {
  Object.assign(process.env, { KEYCLOAK_GRUPO_APP: 'PRO/ReportServer', KEYCLOAK_GRUPO_ADMIN_GLOBAL: 'IT' });
  assert.deepStrictEqual([['/IT'], ['/PRO/ReportServer/Admin'], ['/PRO/ReportServer'], ['/DEV/ReportServer/Admin'], undefined].map(esAdmin), [true, true, false, false, false]);
});

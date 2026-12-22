// Todo lo que las otras apps y la pantalla le piden a Report Server, en orden, con datos inventados.
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const dobles = require('./dobles');
const { carpetaNueva, arrancar, cliente, normalizador, volcado } = require('./motor');

const ejemplos = f => JSON.parse(fs.readFileSync(path.join(__dirname, '../../ejemplos', f), 'utf8'));
const DISENO = ejemplos('plantilla.json');
const DATOS = ejemplos('datos.json');
const TABLA = DISENO.schemas[0].find(c => c.type === 'table');
const TEXTO = DISENO.schemas[0].find(c => c.type === 'text');
const EN_BLANCO = { basePdf: DISENO.basePdf, schemas: [[]] };
const texto = (name, content, y, mas = {}) => ({ ...TEXTO, name, content, position: { x: 15, y }, width: 180, height: 8, readOnly: true, ...mas });

// Todas las ayudas, marcas que faltan, campos editables, una imagen y una tabla que tapa lo de debajo.
const PIXEL = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const COMPLETO = {
  basePdf: DISENO.basePdf,
  schemas: [[
    texto('ayudas', '{enEuros(total)} · {enEuros(total, 0)} · {conDecimales(horas)} · {conDecimales(horas, 1)} · {enEuros(nada)}', 15),
    texto('fechas', "{comoFecha(fecha)} · {comoFecha(fecha, 'larga')} · {comoFecha(creada, 'hora')} · {comoFecha(rara)}", 25),
    texto('cuentas', "{lineas.length} · {horas * 40} · {total > 100 ? 'Mucho' : 'Poco'} · {siVacio(vacia, 'Sin notas')} · {no.existe}", 35),
    texto('literal', 'Cliente: {cliente}', 45),
    texto('editable', 'Escrito para {cliente}', 55, { readOnly: false }),
    texto('mandado', 'No se ve', 65, { readOnly: false }),
    { name: 'foto', type: 'image', content: PIXEL, position: { x: 150, y: 65 }, width: 20, height: 20, readOnly: false },
    { ...TABLA, name: 'lineas', position: { x: 15, y: 90 }, height: 60 },
    texto('debajo', 'Debajo de la tabla', 110)
  ]]
};
const COSAS = {
  ...DATOS, total: 1234.5, creada: '2026-10-12T16:30:00Z', rara: 'mañana', vacia: '', cliente: '{1+1} y {hoy()} <b>& Cía</b>',
  mandado: 'Otro {x}', lineas: DATOS.lineas.map((l, i) => ({ ...l, concepto: i ? l.concepto : '{1+1}' }))
};

const ORIGEN = {
  conexion: 'erp', parametros: [{ nombre: 'id', prueba: '1' }],
  consultas: [
    { nombre: 'pedido', una: true, sql: "SELECT id, cliente, fecha, total, ':no' AS fijo FROM rs_pedido WHERE id = :id -- :tampoco" },
    { nombre: 'lineas', sql: 'SELECT concepto, cantidad, importe FROM rs_linea WHERE pedido_id = :id ORDER BY id;' }
  ]
};
const PEDIDO = {
  basePdf: DISENO.basePdf,
  schemas: [[
    texto('cabecera', 'Pedido {pedido.id} · {pedido.cliente} · {comoFecha(pedido.fecha)} · {parametros.id}', 15),
    { ...TABLA, position: { x: 15, y: 30 }, head: ['Concepto', 'Cantidad', 'Importe'], headWidthPercentages: [50, 20, 30], content: JSON.stringify([['{concepto}', '{cantidad}', '{enEuros(importe)}']]) }
  ]]
};
const TABLAS = `DROP TABLE IF EXISTS rs_linea, rs_pedido;
  CREATE TABLE rs_pedido (id INT PRIMARY KEY, cliente VARCHAR(80), fecha DATE, total DECIMAL(10,2));
  CREATE TABLE rs_linea (id INT AUTO_INCREMENT PRIMARY KEY, pedido_id INT, concepto VARCHAR(80), cantidad INT, importe DECIMAL(10,2));
  INSERT INTO rs_pedido VALUES (1, 'Talleres Pérez', '2026-10-12', 150.50), (2, 'Ana López', '2026-10-15', 20);
  INSERT INTO rs_linea (pedido_id, concepto, cantidad, importe) VALUES (1, 'Tornillos', 100, 50.50), (1, 'Tuercas', 200, 100), (2, 'Arandelas', 10, 20);`;

// Del error se compara lo que leen las otras apps: el mensaje.
const respuesta = r => ({ ...r, datos: r.estado >= 400 && r.datos && typeof r.datos === 'object' ? { error: r.datos.error } : r.datos });

// Un guion: cada paso queda apuntado con lo que pidió y lo que contestó.
function apuntador(pasos, normal) {
  return (quien, pedir) => async (metodo, ruta, cuerpo, cabeceras) => {
    const r = await pedir(metodo, ruta, cuerpo, cabeceras);
    delete r.cache;
    const pedido = JSON.stringify(cuerpo);
    pasos.push(normal({ quien, pide: metodo + ' ' + ruta, ...(pedido ? { con: pedido.length > 300 ? pedido.slice(0, 100) + '… (' + pedido.length + ')' : pedido } : {}), ...respuesta(r) }));
    return r;
  };
}

// Al arrancar por primera vez pone la plantilla de ejemplo.
async function conEjemplo(rs) {
  for (let i = 0; i < 50 && !(await cliente(rs.url)('GET', '/api/admin/plantillas')).datos.length; i++) await new Promise(r => setTimeout(r, 100));
}

async function escenario(carpeta) {
  const pasos = [];
  const keycloak = await dobles.keycloak();
  dobles.ESTADO.refresco = 'bien';
  let rs;
  const datos = carpetaNueva();
  const levantar = async entorno => {
    rs = await arrancar(carpeta, datos, entorno);
    return apuntador(pasos, normalizador({ rs: rs.url, keycloak: keycloak.url }));
  };
  try {
    // ── en local, con la pantalla abierta ──
    let con = await levantar({});
    await conEjemplo(rs);
    const admin = con('pantalla', cliente(rs.url));
    const nadie = con('nadie', cliente(rs.url));
    for (const r of ['/version', '/version/', '/marca/monograma.png', '/no-existe', '/api/no-existe', '/login']) await nadie('GET', r);
    await admin('GET', '/api/admin/yo');
    await con('pantalla bajo /report-server', cliente(rs.url, { 'x-forwarded-prefix': '/report-server', 'x-forwarded-proto': 'https', 'x-forwarded-host': 'pro.example.test' }))('GET', '/api/admin/yo');
    for (const r of ['plantillas', 'conexiones', 'registro', 'llaves']) await admin('GET', '/api/admin/' + r);

    // Plantillas desde la pantalla.
    for (const c of [
      {}, { nombre: 'Mal Nombre' }, { nombre: 'x', plantilla: '{mal' }, { nombre: 'x', plantilla: { schemas: 'no' } }, { nombre: 'x', plantilla: { basePdf: 'x', schemas: [[{ name: 'a' }]] } },
      { nombre: 'x', plantilla: DISENO, ejemplo: '{mal' }, { nombre: 'x', plantilla: DISENO, ejemplo: 'null' }, { nombre: 'x', grupo: 'con espacio' },
      { nombre: 'x', origen: '{mal' }, { nombre: 'x', origen: [] }, { nombre: 'x', origen: { conexion: 'Mal Nombre' } }, { nombre: 'x', origen: { consultas: [{ nombre: 'a', sql: 'SELECT 1' }] } },
      ...[
        { parametros: [{ nombre: 'a b' }] }, { parametros: [{ nombre: 'a' }, { nombre: 'a' }] }, { consultas: [{ nombre: 'parametros', sql: 'x' }] }, { consultas: [{ nombre: 'a', sql: 'x' }, { nombre: 'a', sql: 'y' }] },
        { consultas: [{ nombre: 'a' }] }, { consultas: [{ sql: 'x' }] }, { consultas: [{ nombre: 'a', sql: 'x'.repeat(20001) }] }, { consultas: Array.from({ length: 11 }, (_, i) => ({ nombre: 'c' + i, sql: 'x' })) }
      ].map(o => ({ nombre: 'x', origen: { conexion: 'erp', ...o } }))
    ]) await admin('POST', '/api/admin/plantillas', c);
    await admin('POST', '/api/admin/plantillas', { nombre: 'resumen', titulo: 'Resumen' });
    await admin('POST', '/api/admin/plantillas', { nombre: 'resumen' });
    await admin('GET', '/api/admin/plantillas/resumen/diseno');
    await admin('PUT', '/api/admin/plantillas/resumen', { ejemplo: DATOS });
    await admin('POST', '/api/admin/plantillas', { nombre: 'resumen', plantilla: DISENO });
    await admin('PUT', '/api/admin/plantillas/resumen', { titulo: 'Resumen de servicios', grupo: 'Partes' });
    await admin('PUT', '/api/admin/plantillas/no-existe', { titulo: 'x' });
    await admin('POST', '/api/admin/plantillas', { nombre: 'completa', plantilla: JSON.stringify(COMPLETO), ejemplo: JSON.stringify(COSAS), grupo: 'partes' });
    for (const n of ['completa', 'no-existe']) for (const r of ['diseno', 'fichero']) await admin('GET', '/api/admin/plantillas/' + n + '/' + r);
    await admin('GET', '/api/admin/plantillas');

    // Llaves.
    for (const c of [{}, { app: 'Soporte!' }, { app: '-x' }, { app: 'x'.repeat(41) }]) await admin('POST', '/api/admin/llaves', c);
    const crear = async app => ({ Authorization: 'Bearer ' + (await admin('POST', '/api/admin/llaves', { app })).datos.llave });
    const soporte = await crear('soporte');
    const erp = await crear('erp');
    for (const cab of [{}, { Authorization: 'Bearer rs_' + 'x'.repeat(32) }, { Authorization: 'Basic x' }]) {
      await nadie('GET', '/api/plantillas', undefined, cab);
      await nadie('POST', '/api/plantillas', { nombre: 'x' }, cab);
      await nadie('POST', '/api/generar', { plantilla: 'resumen' }, cab);
    }
    await nadie('POST', '/api/generar', 'a=1', { ...soporte, 'content-type': 'application/x-www-form-urlencoded' });
    await nadie('POST', '/api/generar', '{mal', soporte);

    // Lo que piden las apps.
    const app = con('soporte', cliente(rs.url, soporte));
    await app('GET', '/api/plantillas');
    await app('GET', '/api/plantillas?grupo=PARTES');
    await app('GET', '/api/plantillas?grupo=otro');
    const propia = { nombre: 'soporte-parte', titulo: 'Parte', grupo: 'parte', plantilla: DISENO, ejemplo: DATOS };
    for (const c of [
      {}, { ...propia, nombre: 'resumen', sustituir: true }, { ...propia, nombre: 'soportes-x' }, { ...propia, plantilla: undefined }, { ...propia, plantilla: { schemas: 'no' } },
      { ...propia, origen: { conexion: 'x', consultas: [{ nombre: 'a', sql: 'select 1' }] } }, propia, { ...propia, titulo: 'Otro', sustituir: true }
    ]) await app('POST', '/api/plantillas', c);
    await admin('GET', '/api/admin/plantillas/soporte-parte/fichero');
    for (const c of [
      {}, { plantilla: 'no-existe' }, { plantilla: 'resumen', formato: 'docx' }, { plantilla: 'resumen', datos: 'texto' }, { plantilla: 'resumen' },
      { plantilla: 'resumen', datos: DATOS, nombre: 'Resumen: octubre' }, { plantilla: 'resumen', datos: DATOS, nombre: 'ya.PDF', formato: 'PDF' }, { plantilla: 'completa', datos: COSAS },
      { plantilla: 'soporte-parte', datos: [{ a: 1 }] }, { plantilla: 'resumen', datos: { ...DATOS, lineas: Array.from({ length: 80 }, (_, i) => ({ ...DATOS.lineas[0], concepto: 'Línea ' + i })) } },
      { plantilla: 'resumen', datos: DATOS, diseno: EN_BLANCO }
    ]) await app('POST', '/api/generar', c);
    await app('POST', '/api/generar', { plantilla: 'resumen', datos: { x: 'x'.repeat(2.1 * 1024 * 1024) } });

    // La vista previa, con lo que se está editando.
    for (const c of [{ plantilla: 'resumen', datos: DATOS }, { plantilla: 'resumen', datos: DATOS, diseno: EN_BLANCO }, { plantilla: 'resumen', diseno: { schemas: 'roto' } }, { plantilla: 'resumen', origen: { conexion: 'MAL' } }]) await admin('POST', '/api/admin/probar', c);

    // Informes con datos de una base de datos.
    const [host, puerto, usuario, clave, base] = String(process.env.RS_PRUEBA_BD).split(':');
    const directa = await mysql.createConnection({ host, port: Number(puerto), user: usuario, password: clave, database: base, multipleStatements: true });
    await directa.query(TABLAS);
    const buena = { nombre: 'erp', host, puerto, usuario, clave, base };
    for (const c of [{}, { ...buena, nombre: 'Mal Nombre' }, { ...buena, host: 'a b' }, { ...buena, puerto: 70000 }, { ...buena, usuario: '' }, { ...buena, base: 'a b' }]) await admin('POST', '/api/admin/conexiones', { ...c, clave: '' });
    pasos.push({ conexion: (await cliente(rs.url)('POST', '/api/admin/conexiones', buena)).datos.conClave });
    await admin('POST', '/api/admin/conexiones', { ...buena, clave: '' });
    await admin('POST', '/api/admin/conexiones', { nombre: 'mala', host: '127.0.0.1', puerto: 1, usuario: 'x', base: 'x' });
    await admin('GET', '/api/admin/conexiones');
    pasos.push({ probar: Object.keys((await cliente(rs.url)('POST', '/api/admin/conexiones/erp/probar', {})).datos) });
    for (const n of ['mala', 'no-existe']) await admin('POST', '/api/admin/conexiones/' + n + '/probar', {});
    const consulta = sql => ({ origen: { conexion: 'erp', parametros: [{ nombre: 'id' }], consultas: [{ nombre: 'q', sql }] }, parametros: { id: 1 } });
    for (const sql of [
      'DELETE FROM rs_pedido', 'SELECT 1; DELETE FROM rs_pedido', "SELECT * FROM rs_pedido INTO OUTFILE '/tmp/x'", 'WITH x AS (SELECT 1 AS a) SELECT a FROM x', 'SELECT * FROM no_existe',
      'SELECT * FROM rs_pedido WHERE id = :otro', '/* :nada */ SELECT CAST(total AS CHAR) AS t, total FROM rs_pedido # :fin', 'SELECT 1 FROM rs_linea a, rs_linea b, rs_linea c, rs_linea d, rs_linea e, rs_linea f, rs_linea g, rs_linea h'
    ]) await admin('POST', '/api/admin/consultar', consulta(sql));
    for (const c of [{}, { origen: ORIGEN }, { origen: ORIGEN, parametros: {} }, { origen: ORIGEN, parametros: { id: { mal: 1 } } }, { origen: { ...ORIGEN, conexion: 'no-existe' } }]) await admin('POST', '/api/admin/consultar', c);
    await admin('POST', '/api/admin/plantillas', { nombre: 'pedido-venta', titulo: 'Pedido de venta', grupo: 'Pedido', plantilla: PEDIDO, origen: ORIGEN });
    const delErp = con('erp', cliente(rs.url, erp));
    await delErp('GET', '/api/plantillas?grupo=pedido');
    for (const c of [{ parametros: { id: 1 } }, { parametros: { id: '2' }, datos: { extra: 1 } }, {}, { parametros: { id: { mal: 1 } } }, { parametros: { id: 99 } }]) await delErp('POST', '/api/generar', { plantilla: 'pedido-venta', ...c });
    await admin('POST', '/api/admin/probar', { plantilla: 'pedido-venta' });
    await admin('POST', '/api/admin/probar', { plantilla: 'pedido-venta', origen: { ...ORIGEN, parametros: [{ nombre: 'id', prueba: '2' }] } });
    await admin('POST', '/api/admin/probar', { plantilla: 'pedido-venta', origen: { ...ORIGEN, conexion: 'mala' } });
    await directa.query('DROP TABLE rs_linea, rs_pedido');
    await directa.end();

    // Llevarlas a otro sitio.
    const todas = (await admin('GET', '/api/admin/exportar')).datos;
    await admin('DELETE', '/api/admin/plantillas/completa');
    await admin('DELETE', '/api/admin/plantillas/completa');
    for (const c of [{}, { plantillas: [] }, { plantillas: [{ nombre: 'MAL' }] }, todas]) await admin('POST', '/api/admin/importar', c);
    await admin('GET', '/api/admin/plantillas');
    await admin('DELETE', '/api/admin/conexiones/mala');
    for (const q of ['', '?app=soporte', '?app=pantalla', '?app=nadie']) {
      const filas = (await cliente(rs.url)('GET', '/api/admin/registro' + q)).datos;
      pasos.push({ registro: q, filas: filas.map(f => [Object.keys(f).join(), f.app, f.plantilla, f.formato, f.estado, f.motivo]) });
    }

    // Llave revocada y límite por minuto.
    await admin('DELETE', '/api/admin/llaves/1');
    await admin('DELETE', '/api/admin/llaves/999');
    await app('POST', '/api/generar', { plantilla: 'resumen' });
    const muchas = await crear('tareas');
    // Si el minuto cambia a mitad, el contador vuelve a empezar: se espera a uno con sitio.
    if (Date.now() % 60000 > 50000) await new Promise(r => setTimeout(r, 60500 - (Date.now() % 60000)));
    const pedir = cliente(rs.url, muchas);
    for (let i = 0; i < 60; i++) await pedir('GET', '/api/plantillas');
    await con('tareas, la 61', pedir)('GET', '/api/plantillas');
    await admin('GET', '/api/admin/llaves');
    await admin('POST', '/api/admin/salir', {});
    await rs.parar();

    // ── en producción, con Keycloak ──
    con = await levantar({
      NODE_ENV: 'production', AUTH_MODO: 'sso', KEYCLOAK_ISSUER: keycloak.url, KEYCLOAK_CLIENT_ID: 'report-server', KEYCLOAK_CLIENT_SECRET: 'x',
      KEYCLOAK_GRUPO_APP: 'PRO/ReportServer', KEYCLOAK_GRUPO_ADMIN_GLOBAL: 'IT'
    });
    const fuera = con('sin entrar', cliente(rs.url));
    for (const r of ['yo', 'plantillas', 'conexiones', 'registro', 'llaves', 'exportar']) await fuera('GET', '/api/admin/' + r);
    await fuera('POST', '/api/admin/probar', { plantilla: 'resumen' });
    await fuera('GET', '/sso?code=x&state=y');
    const PROXY = { 'x-forwarded-prefix': '/report-server', 'x-forwarded-proto': 'https', 'x-forwarded-host': 'pro.example.test' };
    for (const quien of ['it', 'admin', 'raso', 'dev', 'malo', 'nadie']) {
      const c = con(quien, cliente(rs.url, quien === 'it' ? {} : PROXY));
      if (quien === 'it') {
        await c('GET', '/login');
        await c('GET', '/sso?code=it&state=' + 'a'.repeat(48));
      }
      const estado = new URL((await c('GET', '/login')).destino).searchParams.get('state');
      await c('GET', '/sso?code=' + quien + '&state=' + estado);
      await c('GET', '/api/admin/yo');
      if (quien === 'admin') {
        await c('GET', '/login');
        await c('POST', '/api/admin/salir', {});
        await c('GET', '/api/admin/yo');
      }
    }
    // Las llaves y las plantillas de antes siguen valiendo.
    await con('erp', cliente(rs.url, erp))('POST', '/api/generar', { plantilla: 'resumen', datos: DATOS });
    await rs.parar();
    pasos.push(normalizador({})({ guardado: volcado(datos) }));

    // En producción sin Keycloak no hay entrada.
    con = await levantar({ NODE_ENV: 'production' });
    await con('sin Keycloak', cliente(rs.url))('GET', '/login');
    await con('sin Keycloak', cliente(rs.url))('GET', '/api/admin/yo');
    return pasos;
  } finally {
    if (rs) await rs.parar();
    keycloak.cerrar();
  }
}

module.exports = { escenario };

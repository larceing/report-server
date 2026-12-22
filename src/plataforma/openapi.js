// La API descrita en OpenAPI, sacada de las rutas que hay montadas: no se puede quedar atrás.
const ERROR = {
  type: 'object',
  properties: { ok: { type: 'boolean' }, error: { type: 'string' }, clave: { type: 'string' }, peticion: { type: 'string' } }
};
const TEXTO = { type: 'string' };
const LIBRE = { type: 'object' };
const PLANTILLA = { type: 'object', required: ['nombre'], properties: { nombre: TEXTO, titulo: TEXTO, grupo: TEXTO, plantilla: LIBRE, ejemplo: LIBRE } };
const GENERAR = { type: 'object', required: ['plantilla'], properties: { plantilla: TEXTO, nombre: TEXTO, datos: LIBRE, parametros: LIBRE, formato: { enum: ['pdf'] } } };
const CUERPOS = {
  '/generar': GENERAR,
  '/plantillas': { ...PLANTILLA, properties: { ...PLANTILLA.properties, sustituir: { type: 'boolean' } } },
  '/admin/probar': { ...GENERAR, properties: { ...GENERAR.properties, diseno: LIBRE, origen: LIBRE } },
  '/admin/plantillas': { ...PLANTILLA, properties: { ...PLANTILLA.properties, origen: LIBRE } }
};

/** @param {[string, any][]} partes prefijo y router de cada parte de la API */
const rutasDe = partes => partes.flatMap(([prefijo, router]) => router.stack.filter(c => c.route)
  .flatMap(c => Object.keys(c.route.methods).map(metodo => ({ metodo, ruta: prefijo + c.route.path }))));

function openapi(partes, version, prefijo) {
  const paths = {};
  for (const { metodo, ruta } of rutasDe(partes)) {
    const direccion = ruta.replace(/:(\w+)/g, '{$1}');
    paths[direccion] = {
      ...paths[direccion],
      [metodo]: {
        tags: [ruta.startsWith('/admin') ? 'pantalla' : 'apps'],
        security: [ruta.startsWith('/admin') ? { sesion: [] } : { llave: [] }],
        parameters: [...ruta.matchAll(/:(\w+)/g)].map(m => ({ name: m[1], in: 'path', required: true, schema: TEXTO })),
        ...(['post', 'put'].includes(metodo) ? { requestBody: { content: { 'application/json': { schema: CUERPOS[ruta] || { type: 'object' } } } } } : {}),
        responses: {
          200: { description: 'Correcto' },
          default: { description: 'Error', content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } } }
        }
      }
    };
  }
  return {
    openapi: '3.1.0',
    info: { title: 'Report Server', version },
    servers: [{ url: prefijo + '/api/v1' }],
    components: {
      schemas: { Error: ERROR },
      securitySchemes: { sesion: { type: 'apiKey', in: 'cookie', name: 'rs_sesion' }, llave: { type: 'http', scheme: 'bearer' } }
    },
    paths
  };
}

module.exports = { openapi };

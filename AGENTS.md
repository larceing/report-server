# Guía para agentes (larceing/report-server)

Bragi (antes, Report Server): los informes en PDF de todas las apps. Ruta `/report-server/`, grupo `ReportServer`.
Interfaz y documentación en español; las pantallas, también en inglés.

- **La referencia es el framework, nunca otra app.** Lo que falte se añade antes al framework.
- **Las conexiones no se rompen.** Direcciones, llaves, mensajes de error, datos guardados y el dibujo de los PDF son
  los de `tests/contrato/esperado.json`, grabado con la versión de antes del framework. No se vuelve a grabar para que
  pase una prueba.
- El nombre que se ve es Bragi. `ruta`, contenedor, grupo, cliente y `report-server.db` no cambian: si cambia la `ruta`,
  el servidor da de alta otra app, vacía. El mensaje `plantilla_ilegible` conserva el nombre antiguo: es del contrato.
- Las llaves se guardan como huella (sha256) y se ven una sola vez. Las contraseñas de las bases de datos van cifradas
  (AES-256-GCM, `/datos/.clave-conexiones` o `RS_CLAVE`) y no salen nunca. Nada de eso se escribe en registros ni pruebas.
- El servidor va por módulos en `src/modulos/<módulo>/`: `rutas.js` solo recibe y responde. Lo común, en `src/plataforma/`.
- Los errores son `ErrorUsuario(mensaje, estado, clave)`, con una clave estable que se traduce en `interfaz/src/i18n/errores.ts`.
- `src/modulos/informes/relleno.js` resuelve las marcas antes de pasar nada a pdfme: los datos de una app nunca se evalúan.
- Las consultas solo leen: `SELECT` o `WITH`, una sentencia y dentro de una transacción de solo lectura.
- pdfme (MIT) va fijado a la misma versión en el servidor y en `interfaz/`. Es ESM: el servidor lo carga con `import()`.
- El esquema solo cambia con una migración nueva en `src/datos/migraciones/`, compatible con la versión anterior.
- La API vive en `/api/v1/` y, por compatibilidad, en `/api/`. Se describe sola en `/api/v1/openapi.json`.
- Las pantallas usan rutas relativas y a todo el ancho; cada texto va en `i18n/es.ts` y `en.ts`.
- Se miran en 320, 390, 820 y 1366 px, en claro y en oscuro.
- Datos de ejemplo siempre inventados.
- DEV antes que PRO; a PRO, con copia de `/datos` y el sí del responsable.
- Antes de subir: `npm run lint`, `npm run cobertura` con `RS_PRUEBA_BD` y, en `interfaz/`, `npm test` y `npm run build`.

## Excepciones al estándar

- SQLite en `/datos` en vez de Postgres: los datos ya están ahí y una sola copia de la app los usa.
- Puerto 3000 y dirección `/report-server/`: son los de siempre y otras apps los usan.
- El límite por llave se cuenta en memoria: hay una sola copia de la app.
- La política de seguridad del navegador permite `wasm-unsafe-eval` y trabajadores `blob:`: los usa el diseñador.
- El lienzo del diseñador va siempre en claro: es papel.
- Solo entra quien administra: no hay vista de cliente ni campana de avisos.

# Cambios

Formato [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/).

## [Sin publicar]

### Cambiado
- La aplicación se llama Bragi y tiene logo nuevo. Direcciones, llaves, plantillas y datos son los mismos.
- El código se ha rehecho con el framework: servidor por módulos y pantallas en React, en español e inglés,
  en claro y oscuro, para móvil, tableta y ordenador. Mismas direcciones, llaves, plantillas, PDF, datos y funciones.
- Las migraciones de la base tienen número y se aplican una sola vez.
- La API está también en `/api/v1/`, con su descripción en `/api/v1/openapi.json`.
- Con Keycloak, el permiso se vuelve a mirar cada 15 minutos.

### Añadido
- Registro de quién cambia qué (`auditoria`) y `/api/health`.
- Buscador, manual dentro de la aplicación y su logo.

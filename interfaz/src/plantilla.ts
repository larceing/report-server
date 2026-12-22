import type { Template } from "@pdfme/common";
import type { Origen } from "./api";

type Altos = Record<string, { x: number; y: number; w: number; h: number }>;

/** El alto de cada tabla tal como está guardada. */
export function altosDeTablas(t: Template): Altos {
  return Object.fromEntries(t.schemas.flat().filter((c) => c.type === "table").map((c) => [c.name, { x: c.position.x, y: c.position.y, w: c.width, h: c.height }]));
}

/**
 * El diseñador estira cada tabla hasta que caben sus filas de ejemplo y no baja lo de debajo. Si la tabla
 * sigue en su sitio, se guarda con el alto que tenía: al generar, crece con las filas de verdad.
 */
export function sinEstirar(t: Template, altos: Altos): Template {
  return {
    ...t,
    schemas: t.schemas.map((pagina) =>
      pagina.map((c) => {
        const g = altos[c.name];
        const igual = c.type === "table" && g && c.position.x === g.x && c.position.y === g.y && c.width === g.w && c.height > g.h;
        return igual ? { ...c, height: g.h } : c;
      }),
    ),
  };
}

/** Lo que se guarda: sin conexión no hay parámetros ni consultas. */
export const origenEscrito = (o: Origen): Origen => (o.conexion ? o : { conexion: "", parametros: [], consultas: [] });
export const parametrosPrueba = (o: Origen) => Object.fromEntries(o.parametros.filter((p) => p.nombre).map((p) => [p.nombre, p.prueba]));

/** La petición que tiene que hacer otra app para generar este documento. */
export function llamada(base: string, plantilla: string, datos: unknown, parametros: Record<string, string>) {
  const cuerpo = { plantilla, nombre: "Documento", ...(Object.keys(parametros).length ? { parametros } : { datos }) };
  return `POST ${base}/api/generar\nAuthorization: Bearer $REPORT_LLAVE\nContent-Type: application/json\n\n${JSON.stringify(cuerpo, null, 2)}`;
}

type Suelta = { nombre?: string; titulo?: string; grupo?: string; origen?: unknown; ejemplo?: unknown; plantilla?: unknown };

/** Lo que trae un .json: una plantilla descargada, varias, o solo el diseño. */
export function leerFichero(texto: string, fichero: string): Suelta[] {
  const j = JSON.parse(texto);
  if (Array.isArray(j?.plantillas)) return j.plantillas;
  const una: Suelta = j?.schemas ? { plantilla: j } : (j ?? {});
  return [{ ...una, nombre: una.nombre || fichero.replace(/\.json$/i, "").toLowerCase() }];
}

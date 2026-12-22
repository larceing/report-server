import type { Template } from "@pdfme/common";
import { expect, test } from "vitest";
import { altosDeTablas, leerFichero, llamada, origenEscrito, parametrosPrueba, sinEstirar } from "./plantilla";

const tabla = (height: number, y = 20) => ({ basePdf: { width: 210, height: 297, padding: [0, 0, 0, 0] }, schemas: [[{ name: "lineas", type: "table", position: { x: 10, y }, width: 100, height }]] }) as unknown as Template;

test("una tabla que el diseñador ha estirado se guarda con su alto; si se ha movido, no", () => {
  const altos = altosDeTablas(tabla(10));
  expect(sinEstirar(tabla(40), altos).schemas[0]![0]!.height).toBe(10);
  expect(sinEstirar(tabla(40, 30), altos).schemas[0]![0]!.height).toBe(40);
  expect(sinEstirar(tabla(5), altos).schemas[0]![0]!.height).toBe(5);
});

test("la llamada lleva los parámetros o, si no hay, los datos", () => {
  expect(llamada("https://x.test", "pedido", { a: 1 }, {})).toContain('"datos"');
  const o = { conexion: "erp", parametros: [{ nombre: "id", prueba: "1" }, { nombre: "", prueba: "" }], consultas: [] };
  expect(llamada("https://x.test", "pedido", { a: 1 }, parametrosPrueba(o))).toContain('"parametros": {\n    "id": "1"');
  expect(origenEscrito({ ...o, conexion: "" }).parametros).toEqual([]);
});

test("un fichero puede traer una plantilla, varias o solo el diseño", () => {
  expect(leerFichero('{"plantillas":[{"nombre":"a"},{"nombre":"b"}]}', "informes.json").map((p) => p.nombre)).toEqual(["a", "b"]);
  expect(leerFichero('{"nombre":"a","titulo":"A"}', "x.json")).toEqual([{ nombre: "a", titulo: "A" }]);
  expect(leerFichero('{"schemas":[[]]}', "Parte.JSON")).toEqual([{ nombre: "parte", plantilla: { schemas: [[]] } }]);
  expect(() => leerFichero("nada", "x.json")).toThrow();
});

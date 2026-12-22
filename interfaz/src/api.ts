// Cliente de la API. Todas las rutas son relativas para que la app funcione bajo cualquier prefijo.

export type Origen = { conexion: string; parametros: { nombre: string; prueba: string }[]; consultas: { nombre: string; una: boolean; sql: string }[] };
export type Plantilla = { nombre: string; titulo: string; grupo: string; bytes: number; formatos: string[]; ejemplo: unknown; origen: Origen; creada: string; actualizada: string };
export type Conexion = { nombre: string; host: string; puerto: number; usuario: string; base: string; conClave: boolean };
export type Llave = { id: number; app: string; creada: string; usada: string | null; revocada: string | null };
export type Generado = { id: number; app: string; plantilla: string; formato: string; estado: "generado" | "fallido"; motivo: string; bytes: number; ms: number; creado: string };
export type Yo = { usuario: string; base: string };
export type Sesion = {
  app: string;
  version: string;
  entorno: "dev" | "pro" | "local";
  portada: string;
  auth: "sso" | "local";
  usuario: { usuario: string; rol: string } | null;
};

export class ErrorApi extends Error {
  constructor(
    mensaje: string,
    public estado: number,
    public clave = "",
  ) {
    super(mensaje);
  }
}

let alCaducar: () => void = () => undefined;
/** Qué hacer cuando la API dice que ya no hay sesión. */
export function siCaduca(hacer: () => void) {
  alCaducar = hacer;
}

async function llamar(metodo: string, ruta: string, cuerpo?: unknown): Promise<Response> {
  let r: Response;
  try {
    r = await fetch("api/" + ruta, {
      method: metodo,
      credentials: "same-origin",
      headers: cuerpo === undefined ? {} : { "Content-Type": "application/json" },
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
    });
  } catch {
    throw new ErrorApi("No hay conexión con el servidor. Comprueba la red y vuelve a intentarlo.", 0, "sin_conexion");
  }
  if (!r.ok) {
    const datos = await r.json().catch(() => null);
    if (r.status === 401 && datos?.clave === "sin_sesion") alCaducar();
    throw new ErrorApi(datos?.error || `Ha ocurrido un error (${r.status}).`, r.status, datos?.clave);
  }
  return r;
}
const pedir = async <T>(metodo: string, ruta: string, cuerpo?: unknown) => (await (await llamar(metodo, ruta, cuerpo)).json()) as T;

export const api = {
  get: <T>(r: string) => pedir<T>("GET", r),
  post: <T = unknown>(r: string, c: unknown = {}) => pedir<T>("POST", r, c),
  cambiar: <T = unknown>(r: string, c: unknown) => pedir<T>("PUT", r, c),
  fichero: async (r: string, c: unknown) => (await llamar("POST", r, c)).blob(),
  borrar: <T = unknown>(r: string) => pedir<T>("DELETE", r),
};

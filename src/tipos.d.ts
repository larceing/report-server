// Lo que Report Server añade a cada petición de Express.
declare namespace Express {
  interface Request {
    id: string;
    prefijo: string;
    usuario?: string;
    app_llave?: string;
  }
}

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api, siCaduca, type Sesion, type Yo } from "./api";
import { Cargando, Fallo } from "./componentes/comunes";
import { useT } from "./i18n";

type Dentro = Sesion & { usuario: NonNullable<Sesion["usuario"]>; yo: Yo };
const Contexto = createContext<Dentro | null>(null);
const VUELTA = "report-server.vuelta";

/** Quién ha entrado. Sin sesión lleva a la entrada y, al volver, a la pantalla que se había pedido. */
export function ProveedorSesion({ children }: { children: ReactNode }) {
  const { fallo } = useT();
  const [sesion, setSesion] = useState<Sesion | null>(null);
  const [yo, setYo] = useState<Yo | null>(null);
  const [error, setError] = useState("");

  const cargar = useCallback(async () => {
    setError("");
    try {
      const s = await api.get<Sesion>("sesion");
      if (!s.usuario) {
        if (location.hash.length > 2) sessionStorage.setItem(VUELTA, location.hash);
        location.replace("login");
        return;
      }
      const y = await api.get<Yo>("admin/yo");
      const vuelta = sessionStorage.getItem(VUELTA);
      sessionStorage.removeItem(VUELTA);
      if (vuelta && location.hash.length <= 2) location.hash = vuelta;
      setYo(y);
      setSesion(s);
    } catch (e) {
      setError(fallo(e));
    }
  }, [fallo]);

  useEffect(() => {
    void cargar();
    siCaduca(() => {
      sessionStorage.setItem(VUELTA, location.hash);
      location.replace("login");
    });
    // Solo al abrir la app: cambiar de idioma no vuelve a pedir la sesión.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const valor = useMemo(
    () => (sesion?.usuario && yo ? { ...sesion, usuario: sesion.usuario, yo } : null),
    [sesion, yo],
  );
  if (error) return <Fallo texto={error} reintentar={() => void cargar()} />;
  if (!valor) return <Cargando />;
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useSesion() {
  const c = useContext(Contexto);
  if (!c) throw new Error("Falta ProveedorSesion");
  return c;
}

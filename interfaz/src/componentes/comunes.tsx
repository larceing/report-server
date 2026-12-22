import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Alert, Box, Button, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, MenuItem, Paper, Snackbar, Stack, TextField, Typography } from "@mui/material";
import CheckCircleOutline from "@mui/icons-material/CheckCircleOutline";
import InboxOutlined from "@mui/icons-material/InboxOutlined";
import ErrorOutline from "@mui/icons-material/ErrorOutline";
import { useBlocker } from "react-router-dom";
import { useT, type Clave } from "../i18n";

// El logo es azul oscuro: en el tema oscuro va sobre blanco.
export const Logo = ({ tam = 30 }: { tam?: number }) => (
  <Box component="img" src="img/report-server.webp" alt="" sx={(x) => ({ width: tam, height: tam, flex: "none", objectFit: "contain", ...(x.palette.mode === "dark" ? { bgcolor: "#fff", borderRadius: 1, p: "3px" } : {}) })} />
);

export function Cargando() {
  const { t } = useT();
  return (
    <Stack role="status" spacing={1.5} sx={{ alignItems: "center", p: 5 }}>
      <CircularProgress size={28} aria-hidden />
      <Typography color="text.secondary">{t("app.cargando")}</Typography>
    </Stack>
  );
}

export function Vacio({ texto, accion }: { texto: string; accion?: ReactNode }) {
  return (
    <Stack spacing={1.5} sx={{ alignItems: "center", p: 4, textAlign: "center" }}>
      <InboxOutlined color="disabled" sx={{ fontSize: 40 }} />
      <Typography color="text.secondary">{texto}</Typography>
      {accion}
    </Stack>
  );
}

export function Fallo({ texto, reintentar }: { texto: string; reintentar: () => void }) {
  const { t } = useT();
  return (
    <Alert severity="error" sx={{ m: 2 }} action={<Button color="inherit" size="small" onClick={reintentar}>{t("app.reintentar")}</Button>}>
      {texto}
    </Alert>
  );
}

export function Panel({ titulo, accion, children }: { titulo?: string; accion?: ReactNode; children: ReactNode }) {
  return (
    <Paper variant="outlined" component="section" sx={{ p: { xs: 2, md: 2.5 }, minWidth: 0 }}>
      {(titulo || accion) && (
        <Stack direction="row" useFlexGap spacing={1} sx={{ mb: 2, flexWrap: "wrap", alignItems: "center", justifyContent: "space-between" }}>
          {titulo && (
            <Typography variant="subtitle1" component="h2" sx={{ fontWeight: 700 }}>
              {titulo}
            </Typography>
          )}
          {accion}
        </Stack>
      )}
      {children}
    </Paper>
  );
}

/** Campos en columnas que se reparten todo el ancho. */
export const Campos = ({ children, min = 220 }: { children: ReactNode; min?: number }) => (
  <Box sx={{ display: "grid", gap: 2, gridTemplateColumns: `repeat(auto-fit, minmax(min(${min}px, 100%), 1fr))` }}>{children}</Box>
);

/** Botones al pie de un formulario: en el móvil, a todo el ancho. */
export const Acciones = ({ children }: { children: ReactNode }) => (
  <Stack direction={{ xs: "column", sm: "row" }} useFlexGap spacing={1} sx={{ mt: 2, flexWrap: "wrap", "& .MuiButton-root": { minHeight: 40 } }}>
    {children}
  </Stack>
);

export function Elegir({ nombre, valor, cambiar, opciones, ...resto }: { nombre: string; valor: string; cambiar: (v: string) => void; opciones: [string, string][]; disabled?: boolean }) {
  return (
    <TextField select label={nombre} value={valor} onChange={(e) => cambiar(e.target.value)} {...resto} slotProps={{ inputLabel: { shrink: true }, select: { displayEmpty: true } }}>
      {opciones.map(([v, texto]) => (
        <MenuItem key={v} value={v}>
          {texto}
        </MenuItem>
      ))}
    </TextField>
  );
}

/** Cómo acabó un documento. */
export function ChipEstado({ estado }: { estado: string }) {
  const { t } = useT();
  const bien = estado === "generado";
  return <Chip size="small" variant="outlined" color={bien ? "success" : "error"} icon={bien ? <CheckCircleOutline /> : <ErrorOutline />} label={t(bien ? "registro.generado" : "registro.fallido")} />;
}

/** Copia un texto y lo dice. Sin permiso para el portapapeles, lo enseña para copiarlo a mano. */
export function useCopiar() {
  const { t } = useT();
  const { avisar } = useAvisos();
  return async (texto: string) => {
    try {
      await navigator.clipboard.writeText(texto);
      avisar(t("app.copiado"));
    } catch {
      avisar(t("app.noCopiado"), true);
    }
  };
}

/** Pide algo a la API y lleva la cuenta de si carga, falla o está. */
export function useDatos<T>(pedir: () => Promise<T>, claves: unknown[]) {
  const { fallo } = useT();
  const [estado, setEstado] = useState<{ datos?: T; error?: string }>({});
  const turno = useRef(0);
  const recargar = useCallback(async () => {
    const mio = ++turno.current;
    try {
      const datos = await pedir();
      if (mio === turno.current) setEstado({ datos });
    } catch (e) {
      if (mio === turno.current) setEstado((x) => ({ ...x, error: fallo(e) }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, claves);
  useEffect(() => {
    void recargar();
  }, [recargar]);
  const poner = useCallback((datos: T) => {
    turno.current++;
    setEstado({ datos });
  }, []);
  return { ...estado, recargar, poner };
}

// ── Avisos, confirmaciones y cambios sin guardar ────────────────────────────
type Pregunta = { titulo: string; texto: string; si: string; no?: string; peligro?: boolean };
type Ctx = { avisar: (texto: string, error?: boolean) => void; confirmar: (p: Pregunta) => Promise<boolean>; marcar: (id: string, sucio: boolean) => void };
const Contexto = createContext<Ctx | null>(null);
export function useAvisos() {
  const c = useContext(Contexto);
  if (!c) throw new Error("Falta ProveedorAvisos");
  return c;
}

export function ProveedorAvisos({ children }: { children: ReactNode }) {
  const { t } = useT();
  const [aviso, setAviso] = useState<{ texto: string; error: boolean; n: number } | null>(null);
  const [visible, setVisible] = useState(false);
  const [pregunta, setPregunta] = useState<Pregunta | null>(null);
  const [abierta, setAbierta] = useState(false);
  const responder = useRef<(si: boolean) => void>(() => undefined);
  const sucios = useRef(new Set<string>());

  const valor = useMemo<Ctx>(
    () => ({
      avisar: (texto, error = false) => {
        setAviso((a) => ({ texto, error, n: (a?.n ?? 0) + 1 }));
        setVisible(true);
      },
      confirmar: (p) => {
        setPregunta(p);
        setAbierta(true);
        return new Promise((r) => (responder.current = r));
      },
      marcar: (id, sucio) => void (sucio ? sucios.current.add(id) : sucios.current.delete(id)),
    }),
    [],
  );
  const contestar = (si: boolean) => {
    setAbierta(false);
    responder.current(si);
  };

  const bloqueo = useBlocker(({ currentLocation: a, nextLocation: b }) => sucios.current.size > 0 && a.pathname !== b.pathname);
  useEffect(() => {
    if (bloqueo.state !== "blocked") return;
    void valor.confirmar({ titulo: t("app.sinGuardar"), texto: t("app.sinGuardarTexto"), si: t("app.salirSin"), no: t("app.seguir"), peligro: true }).then((si) => {
      if (si) {
        sucios.current.clear();
        bloqueo.proceed();
      } else bloqueo.reset();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bloqueo.state]);
  useEffect(() => {
    const antes = (e: BeforeUnloadEvent) => {
      if (sucios.current.size) e.preventDefault();
    };
    window.addEventListener("beforeunload", antes);
    return () => window.removeEventListener("beforeunload", antes);
  }, []);

  return (
    <Contexto.Provider value={valor}>
      {children}
      <Snackbar key={aviso?.n} open={visible} autoHideDuration={aviso?.error ? 10000 : 5000} onClose={(_, por) => por !== "clickaway" && setVisible(false)} anchorOrigin={{ vertical: "bottom", horizontal: "center" }} sx={{ mb: { xs: 8, md: 0 } }}>
        <Alert severity={aviso?.error ? "error" : "success"} variant="filled" onClose={() => setVisible(false)} sx={{ color: aviso?.error ? "error.contrastText" : "success.contrastText" }}>
          {aviso?.texto}
        </Alert>
      </Snackbar>
      <Dialog open={abierta} onClose={() => contestar(false)} maxWidth="xs" fullWidth>
        <DialogTitle>{pregunta?.titulo}</DialogTitle>
        <DialogContent>
          <DialogContentText>{pregunta?.texto}</DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => contestar(false)}>{pregunta?.no ?? t("app.cancelar")}</Button>
          <Button variant="contained" color={pregunta?.peligro ? "error" : "primary"} onClick={() => contestar(true)}>
            {pregunta?.si}
          </Button>
        </DialogActions>
      </Dialog>
    </Contexto.Provider>
  );
}

/** Mientras `sucio` sea cierto, salir de la pantalla pide confirmación. */
export function useSinGuardar(id: string, sucio: boolean) {
  const { marcar } = useAvisos();
  useEffect(() => {
    marcar(id, sucio);
    return () => marcar(id, false);
  }, [id, sucio, marcar]);
}

/** Ejecuta una acción: avisa de cómo ha ido y dice si está en marcha. */
export function useAccion() {
  const { avisar } = useAvisos();
  const { t, fallo } = useT();
  const [ocupado, setOcupado] = useState(false);
  const hacer = async (accion: () => Promise<unknown>, bien?: Clave) => {
    setOcupado(true);
    try {
      await accion();
      if (bien) avisar(t(bien));
      return true;
    } catch (e) {
      avisar(fallo(e), true);
      return false;
    } finally {
      setOcupado(false);
    }
  };
  return { ocupado, hacer };
}

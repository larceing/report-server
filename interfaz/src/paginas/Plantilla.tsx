import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import { Alert, Box, Button, Chip, IconButton, ListItemIcon, Menu, MenuItem, Stack, Tab, Tabs, TextField, Tooltip, Typography } from "@mui/material";
import ArrowBackOutlined from "@mui/icons-material/ArrowBackOutlined";
import ContentCopyOutlined from "@mui/icons-material/ContentCopyOutlined";
import DeleteOutlineOutlined from "@mui/icons-material/DeleteOutlineOutlined";
import FileDownloadOutlined from "@mui/icons-material/FileDownloadOutlined";
import FullscreenExitOutlined from "@mui/icons-material/FullscreenExitOutlined";
import FullscreenOutlined from "@mui/icons-material/FullscreenOutlined";
import MoreVertOutlined from "@mui/icons-material/MoreVertOutlined";
import PictureAsPdfOutlined from "@mui/icons-material/PictureAsPdfOutlined";
import SaveOutlined from "@mui/icons-material/SaveOutlined";
import type { Template } from "@pdfme/common";
import { Link as EnlaceRuta, useNavigate, useParams } from "react-router-dom";
import { api, type Conexion, type Plantilla as Ficha } from "../api";
import { Cargando, Fallo, Panel, useAccion, useAvisos, useCopiar, useDatos, useSinGuardar } from "../componentes/comunes";
import { Datos } from "../componentes/Datos";
import type { Mando } from "../componentes/Disenador";
import { bytes, LOCAL } from "../formato";
import { useT } from "../i18n";
import { llamada, origenEscrito, parametrosPrueba } from "../plantilla";
import { useSesion } from "../sesion";

const Disenador = lazy(() => import("../componentes/Disenador"));
type Pestana = "diseno" | "datos" | "vista";
type Todo = { ficha: Ficha; diseno: Template | null; conexiones: Conexion[]; grupos: string[] };

export function Plantilla() {
  const { nombre = "" } = useParams();
  const { t } = useT();
  const { datos, error, recargar } = useDatos<Todo>(async () => {
    const [lista, conexiones] = await Promise.all([api.get<Ficha[]>("admin/plantillas"), api.get<Conexion[]>("admin/conexiones")]);
    const ficha = lista.find((p) => p.nombre === nombre);
    if (!ficha) throw new Error(t("plantilla.noExiste", { x: nombre }));
    const diseno = ficha.formatos.length ? await api.get<Template>(`admin/plantillas/${encodeURIComponent(nombre)}/diseno`) : null;
    return { ficha, diseno, conexiones, grupos: [...new Set(lista.map((p) => p.grupo).filter(Boolean))] };
  }, [nombre]);
  return (
    <Stack spacing={2}>
      <Button component={EnlaceRuta} to="/" startIcon={<ArrowBackOutlined />} sx={{ alignSelf: "flex-start", minHeight: 40 }}>
        {t("plantilla.volver")}
      </Button>
      {error ? <Fallo texto={error} reintentar={() => void recargar()} /> : !datos ? <Cargando /> : <Editor key={datos.ficha.nombre} {...datos} />}
    </Stack>
  );
}

function Editor({ ficha, diseno, conexiones, grupos }: Todo) {
  const { t, idioma, fallo } = useT();
  const { yo } = useSesion();
  const ir = useNavigate();
  const { confirmar } = useAvisos();
  const { ocupado, hacer } = useAccion();
  const copiar = useCopiar();
  const mando = useRef<Mando | null>(null);
  const [form, setForm] = useState(() => ({ titulo: ficha.titulo, grupo: ficha.grupo, origen: ficha.origen, ejemplo: JSON.stringify(ficha.ejemplo, null, 2) }));
  const [pestana, setPestana] = useState<Pestana>("diseno");
  const [completa, setCompleta] = useState(false);
  const [sucio, setSucio] = useState(false);
  const [mas, setMas] = useState<HTMLElement | null>(null);
  const [vista, setVista] = useState<{ url?: string; info?: string; error?: string }>({});
  useSinGuardar("plantilla", sucio);
  const cambiar = (c: Partial<typeof form>) => {
    setForm((f) => ({ ...f, ...c }));
    setSucio(true);
  };
  const ruta = `admin/plantillas/${encodeURIComponent(ficha.nombre)}`;

  const ejemplo = () => {
    try {
      return JSON.parse(form.ejemplo || "{}") as unknown;
    } catch (e) {
      throw new Error(t("plantilla.ejemploMal", { x: (e as Error).message }));
    }
  };
  const guardar = async () => {
    if (!mando.current) return;
    const { plantilla, guardada } = mando.current;
    await hacer(async () => {
      await api.cambiar(ruta, { titulo: form.titulo, grupo: form.grupo, origen: origenEscrito(form.origen), ejemplo: ejemplo(), plantilla: plantilla() });
      guardada();
      setSucio(false);
    }, "plantilla.guardada");
  };
  const guardarYa = useRef(guardar);
  guardarYa.current = guardar;
  const salirCompleta = useCallback(() => setCompleta(false), []);

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        void guardarYa.current();
      } else if (e.key === "Escape") salirCompleta();
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [salirCompleta]);
  // El diseñador se recoloca con el tamaño nuevo.
  useEffect(() => {
    window.dispatchEvent(new Event("resize"));
  }, [completa, pestana]);
  useEffect(() => () => void (vista.url && URL.revokeObjectURL(vista.url)), [vista.url]);

  const ver = async () => {
    setCompleta(false);
    setPestana("vista");
    setVista({ info: t("plantilla.generando") });
    const inicio = Date.now();
    try {
      const origen = origenEscrito(form.origen);
      const pdf = await api.fichero("admin/probar", { plantilla: ficha.nombre, datos: ejemplo(), diseno: mando.current?.plantilla(), origen, parametros: parametrosPrueba(origen) });
      const segundos = ((Date.now() - inicio) / 1000).toLocaleString(LOCAL[idioma], { maximumFractionDigits: 1 });
      setVista({ url: URL.createObjectURL(pdf), info: `PDF · ${bytes(pdf.size, idioma)} · ${segundos} s` });
    } catch (e) {
      setVista({ error: fallo(e) });
    }
  };
  const borrar = async () => {
    setMas(null);
    if (!(await confirmar({ titulo: t("plantilla.borrarTitulo", { x: ficha.nombre }), texto: t("plantilla.borrarTexto"), si: t("plantilla.borrar"), peligro: true }))) return;
    setSucio(false);
    if (await hacer(() => api.borrar(ruta), "plantilla.borrada")) ir("/");
  };
  const copiarLlamada = () => {
    setMas(null);
    void hacer(async () => copiar(llamada(yo.base, ficha.nombre, ejemplo(), parametrosPrueba(origenEscrito(form.origen)))));
  };

  if (!diseno)
    return (
      <Panel titulo={ficha.titulo} accion={<Button color="error" variant="outlined" startIcon={<DeleteOutlineOutlined />} disabled={ocupado} onClick={() => void borrar()}>{t("plantilla.borrar")}</Button>}>
        <Alert severity="warning">{t("plantilla.antigua")}</Alert>
      </Panel>
    );
  return (
    <Stack spacing={2} sx={completa ? { position: "fixed", inset: 0, zIndex: 1250, bgcolor: "background.default", p: 1.5 } : undefined}>
      <Stack direction="row" useFlexGap spacing={1} sx={{ flexWrap: "wrap", alignItems: "center", "& .MuiButton-root": { minHeight: 40 } }}>
        <TextField label={t("plantillas.titulo")} value={form.titulo} onChange={(e) => cambiar({ titulo: e.target.value })} sx={{ flex: "1 1 220px", maxWidth: { md: 420 } }} slotProps={{ htmlInput: { maxLength: 80 } }} />
        <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: "anywhere" }}>
          {ficha.nombre}
        </Typography>
        {sucio && <Chip size="small" variant="outlined" color="warning" label={t("plantilla.sinGuardar")} />}
        <Box sx={{ flex: "1 1 0" }} />
        <Button variant="contained" startIcon={<SaveOutlined />} disabled={ocupado} onClick={() => void guardar()}>
          {t("plantilla.guardar")}
        </Button>
        <Button variant="outlined" startIcon={<PictureAsPdfOutlined />} onClick={() => void ver()}>
          {t("plantilla.ver")}
        </Button>
        {(pestana === "diseno" || completa) && (
          <Tooltip title={t(completa ? "plantilla.salirCompleta" : "plantilla.completa")}>
            <IconButton aria-label={t(completa ? "plantilla.salirCompleta" : "plantilla.completa")} onClick={() => setCompleta(!completa)}>
              {completa ? <FullscreenExitOutlined /> : <FullscreenOutlined />}
            </IconButton>
          </Tooltip>
        )}
        <Tooltip title={t("plantilla.mas")}>
          <IconButton aria-label={t("plantilla.mas")} aria-haspopup="menu" onClick={(e) => setMas(e.currentTarget)}>
            <MoreVertOutlined />
          </IconButton>
        </Tooltip>
        <Menu anchorEl={mas} open={!!mas} onClose={() => setMas(null)}>
          <MenuItem onClick={copiarLlamada}>
            <ListItemIcon>
              <ContentCopyOutlined fontSize="small" />
            </ListItemIcon>
            {t("plantilla.copiar")}
          </MenuItem>
          <MenuItem component="a" href={`api/${ruta}/fichero`} onClick={() => setMas(null)}>
            <ListItemIcon>
              <FileDownloadOutlined fontSize="small" />
            </ListItemIcon>
            {t("plantilla.descargar")}
          </MenuItem>
          <MenuItem onClick={() => void borrar()} sx={{ color: "error.main" }}>
            <ListItemIcon>
              <DeleteOutlineOutlined fontSize="small" color="error" />
            </ListItemIcon>
            {t("plantilla.borrar")}
          </MenuItem>
        </Menu>
      </Stack>
      {!completa && (
        <Tabs value={pestana} onChange={(_, p: Pestana) => setPestana(p)} variant="scrollable" allowScrollButtonsMobile sx={{ borderBottom: 1, borderColor: "divider" }}>
          <Tab value="diseno" label={t("plantilla.diseno")} />
          <Tab value="datos" label={t("plantilla.datos")} />
          <Tab value="vista" label={t("plantilla.vista")} />
        </Tabs>
      )}
      {/* Sigue montado al cambiar de pestaña: lo que se está diseñando no se pierde. */}
      <Box sx={{ display: pestana === "diseno" ? "block" : "none", border: 1, borderColor: "divider", borderRadius: 1, overflow: "hidden", ...(completa ? { flex: 1, minHeight: 0 } : { height: { xs: "70vh", md: "calc(100vh - 262px)" }, minHeight: 480 }) }}>
        <Suspense fallback={<Cargando />}>
          <Disenador diseno={diseno} mando={mando} alCambiar={() => setSucio(true)} alGuardar={() => void guardar()} />
        </Suspense>
      </Box>
      {pestana === "datos" && <Datos grupo={form.grupo} origen={form.origen} ejemplo={form.ejemplo} conexiones={conexiones} grupos={grupos} cambiar={cambiar} />}
      {pestana === "vista" && (
        <Panel
          titulo={t("plantilla.vista")}
          accion={
            vista.url && (
              <Stack direction="row" useFlexGap spacing={1} sx={{ flexWrap: "wrap" }}>
                <Button href={vista.url} target="_blank" rel="noopener">
                  {t("plantilla.otraPestana")}
                </Button>
                <Button variant="outlined" startIcon={<FileDownloadOutlined />} href={vista.url} download={`${ficha.nombre}.pdf`}>
                  {t("plantilla.descargarPdf")}
                </Button>
              </Stack>
            )
          }
        >
          {vista.error ? (
            <Alert severity="error">{vista.error}</Alert>
          ) : (
            <Typography color="text.secondary" role="status">
              {vista.info ?? t("plantilla.vistaAyuda")}
            </Typography>
          )}
          {vista.url && <Box component="iframe" title={t("plantilla.vista")} src={vista.url} sx={{ display: "block", width: "100%", height: { xs: 520, md: "calc(100vh - 340px)" }, minHeight: 480, mt: 2, border: 1, borderColor: "divider", borderRadius: 1, bgcolor: "#fff" }} />}
        </Panel>
      )}
    </Stack>
  );
}

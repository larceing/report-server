import { useRef, useState, type FormEvent } from "react";
import { Box, Button, ButtonBase, Chip, Dialog, DialogActions, DialogContent, DialogTitle, Paper, Stack, TextField, Typography, useMediaQuery, type Theme } from "@mui/material";
import AddOutlined from "@mui/icons-material/AddOutlined";
import FileDownloadOutlined from "@mui/icons-material/FileDownloadOutlined";
import FileUploadOutlined from "@mui/icons-material/FileUploadOutlined";
import { Link as EnlaceRuta, useNavigate, useSearchParams } from "react-router-dom";
import { api, type Plantilla } from "../api";
import { Cargando, Fallo, useAccion, useAvisos, useDatos, Vacio } from "../componentes/comunes";
import { bytes, fechaHora, sinTildes } from "../formato";
import { useT } from "../i18n";
import { leerFichero } from "../plantilla";

function Nueva({ cerrar, creada }: { cerrar: () => void; creada: (nombre: string) => void }) {
  const { t } = useT();
  const { ocupado, hacer } = useAccion();
  const movil = useMediaQuery((x: Theme) => x.breakpoints.down("sm"));
  const [nombre, setNombre] = useState("");
  const [titulo, setTitulo] = useState("");
  const crear = (e: FormEvent) => {
    e.preventDefault();
    void hacer(async () => creada((await api.post<Plantilla>("admin/plantillas", { nombre, titulo, ejemplo: {} })).nombre));
  };
  return (
    <Dialog open onClose={cerrar} fullWidth maxWidth="sm" fullScreen={movil}>
      <Box component="form" onSubmit={crear} sx={{ display: "contents" }}>
        <DialogTitle>{t("plantillas.nueva")}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <Typography color="text.secondary">{t("plantillas.nuevaAyuda")}</Typography>
            <TextField autoFocus label={t("plantillas.nombre")} helperText={t("plantillas.nombreAyuda")} value={nombre} onChange={(e) => setNombre(e.target.value)} slotProps={{ htmlInput: { maxLength: 40, autoCapitalize: "none" } }} />
            <TextField label={t("plantillas.titulo")} value={titulo} onChange={(e) => setTitulo(e.target.value)} slotProps={{ htmlInput: { maxLength: 80 } }} />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={cerrar}>{t("app.cancelar")}</Button>
          <Button type="submit" variant="contained" disabled={ocupado}>
            {t("plantillas.crear")}
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
}

export function Plantillas() {
  const { t, idioma } = useT();
  const ir = useNavigate();
  const { confirmar, avisar } = useAvisos();
  const { ocupado, hacer } = useAccion();
  const [filtro, setFiltro] = useSearchParams();
  const q = filtro.get("q") ?? "";
  const [nueva, setNueva] = useState(false);
  const entrada = useRef<HTMLInputElement>(null);
  const { datos, error, recargar } = useDatos(() => api.get<Plantilla[]>("admin/plantillas"), []);

  const palabras = sinTildes(q).split(/\s+/).filter(Boolean);
  const vistas = (datos ?? []).filter((p) => palabras.every((x) => sinTildes(`${p.titulo} ${p.nombre} ${p.grupo}`).includes(x)));
  const grupos = [...new Set(vistas.map((p) => p.grupo))];
  const abrir = (nombre: string) => ir(`/plantillas/${encodeURIComponent(nombre)}`);

  const importar = (f?: File) => {
    if (entrada.current) entrada.current.value = "";
    if (!f) return;
    void hacer(async () => {
      let lista;
      try {
        lista = leerFichero(await f.text(), f.name);
      } catch {
        throw new Error(t("plantillas.noJson"));
      }
      const repetidas = lista.map((p) => p.nombre).filter((n) => datos?.some((p) => p.nombre === n));
      if (repetidas.length && !(await confirmar({ titulo: t("plantillas.sustituir"), texto: t("plantillas.sustituirTexto", { x: repetidas.join(", ") }), si: t("plantillas.importar"), peligro: true }))) return;
      const r = await api.post<{ importadas: string[] }>("admin/importar", { plantillas: lista });
      avisar(t("plantillas.importadas", { x: r.importadas.join(", ") }));
      if (r.importadas.length === 1) abrir(r.importadas[0]!);
      else await recargar();
    });
  };

  return (
    <Stack spacing={2}>
      <Stack direction="row" useFlexGap spacing={1} sx={{ flexWrap: "wrap", alignItems: "center", "& .MuiButton-root": { minHeight: 40 } }}>
        <TextField type="search" label={t("plantillas.buscar")} value={q} onChange={(e) => setFiltro(e.target.value ? { q: e.target.value } : {}, { replace: true })} sx={{ flex: "1 1 240px" }} />
        <Button variant="contained" startIcon={<AddOutlined />} onClick={() => setNueva(true)}>
          {t("plantillas.nueva")}
        </Button>
        <Button variant="outlined" startIcon={<FileUploadOutlined />} disabled={ocupado} onClick={() => entrada.current?.click()}>
          {t("plantillas.importar")}
        </Button>
        <input ref={entrada} type="file" accept=".json,application/json" hidden aria-label={t("plantillas.importar")} onChange={(e) => importar(e.target.files?.[0])} />
        <Button variant="outlined" startIcon={<FileDownloadOutlined />} href="api/admin/exportar">
          {t("plantillas.descargarTodas")}
        </Button>
      </Stack>
      {error ? (
        <Fallo texto={error} reintentar={() => void recargar()} />
      ) : !datos ? (
        <Cargando />
      ) : !vistas.length ? (
        <Vacio texto={t(q ? "plantillas.nada" : "plantillas.vacio")} />
      ) : (
        grupos.map((g) => (
          <Box key={g} component="section">
            {(grupos.length > 1 || g) && (
              <Typography component="h2" variant="subtitle2" color="text.secondary" sx={{ mb: 1, "&::first-letter": { textTransform: "uppercase" } }}>
                {g || t("plantillas.sinGrupo")}
              </Typography>
            )}
            <Box sx={{ display: "grid", gap: 1.5, gridTemplateColumns: "repeat(auto-fill, minmax(min(260px, 100%), 1fr))" }}>
              {vistas
                .filter((p) => p.grupo === g)
                .map((p) => (
                  <Paper key={p.nombre} variant="outlined" sx={{ overflow: "hidden" }}>
                    <ButtonBase component={EnlaceRuta} to={`/plantillas/${encodeURIComponent(p.nombre)}`} sx={{ display: "block", textAlign: "left", width: "100%", height: "100%", p: 2, "&:hover": { bgcolor: "action.hover" } }}>
                      <Typography sx={{ fontWeight: 600, overflowWrap: "anywhere" }}>{p.titulo}</Typography>
                      <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: "anywhere" }}>
                        {p.nombre}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        {p.formatos.length ? bytes(p.bytes, idioma) + " · " : ""}
                        {fechaHora(p.actualizada, idioma)}
                      </Typography>
                      {(!p.formatos.length || p.origen.conexion) && (
                        <Chip size="small" variant="outlined" color={p.formatos.length ? "info" : "warning"} label={p.formatos.length ? t("plantillas.deBase", { x: p.origen.conexion }) : t("plantillas.antigua")} sx={{ mt: 1 }} />
                      )}
                    </ButtonBase>
                  </Paper>
                ))}
            </Box>
          </Box>
        ))
      )}
      {nueva && <Nueva cerrar={() => setNueva(false)} creada={abrir} />}
    </Stack>
  );
}

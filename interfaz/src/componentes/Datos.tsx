import { useState } from "react";
import { Alert, Box, Button, FormControlLabel, IconButton, Paper, Stack, Switch, TextField, Tooltip, Typography } from "@mui/material";
import AddOutlined from "@mui/icons-material/AddOutlined";
import DeleteOutlineOutlined from "@mui/icons-material/DeleteOutlineOutlined";
import PlayArrowOutlined from "@mui/icons-material/PlayArrowOutlined";
import { api, type Conexion, type Origen } from "../api";
import { useT } from "../i18n";
import { origenEscrito, parametrosPrueba } from "../plantilla";
import { Campos, Elegir, Panel } from "./comunes";

const MONO = { fontFamily: "ui-monospace, Consolas, monospace", fontSize: 13 };
export const Codigo = ({ children }: { children: string }) => (
  <Box component="pre" tabIndex={0} sx={{ ...MONO, m: 0, p: 1.5, borderRadius: 1, bgcolor: "action.hover", overflow: "auto", maxHeight: 360 }}>
    {children}
  </Box>
);

const cambiarFila = <T,>(lista: T[], i: number, cambio: Partial<T>) => lista.map((x, n) => (n === i ? { ...x, ...cambio } : x));

/** De dónde salen los datos de un informe: grupo, base de datos, parámetros, consultas y ejemplo. */
export function Datos({ grupo, origen, ejemplo, conexiones, grupos, cambiar }: { grupo: string; origen: Origen; ejemplo: string; conexiones: Conexion[]; grupos: string[]; cambiar: (c: { grupo?: string; origen?: Origen; ejemplo?: string }) => void }) {
  const { t, fallo } = useT();
  const [salida, setSalida] = useState<{ texto?: string; error?: string }>({});
  const [ocupado, setOcupado] = useState(false);
  const poner = (c: Partial<Origen>) => cambiar({ origen: { ...origen, ...c } });
  const { parametros, consultas } = origen;

  const elegir = (conexion: string) =>
    poner(conexion && !consultas.length ? { conexion, parametros: parametros.length ? parametros : [{ nombre: "id", prueba: "1" }], consultas: [{ nombre: "pedido", una: true, sql: "" }] } : { conexion });
  const probar = async () => {
    setOcupado(true);
    try {
      const o = origenEscrito(origen);
      setSalida({ texto: JSON.stringify(await api.post("admin/consultar", { origen: o, parametros: parametrosPrueba(o) }), null, 2) });
    } catch (e) {
      setSalida({ error: fallo(e) });
    }
    setOcupado(false);
  };
  const quitar = (nombre: string, hacer: () => void) => (
    <Tooltip title={t("datos.quitar")}>
      <IconButton color="error" aria-label={`${t("datos.quitar")} ${nombre}`} onClick={hacer}>
        <DeleteOutlineOutlined />
      </IconButton>
    </Tooltip>
  );
  const opciones: [string, string][] = [["", t("datos.ninguna")], ...conexiones.map((c): [string, string] => [c.nombre, `${c.nombre} (${c.host} · ${c.base})`])];
  if (origen.conexion && !conexiones.some((c) => c.nombre === origen.conexion)) opciones.push([origen.conexion, t("datos.noExiste", { x: origen.conexion })]);

  return (
    <Box sx={{ display: "grid", gap: 2, alignItems: "start", gridTemplateColumns: { lg: "minmax(0, 3fr) minmax(0, 2fr)" } }}>
      <Panel titulo={t("datos.deDonde")}>
        <Campos>
          <TextField label={t("datos.grupo")} helperText={t("datos.grupoAyuda")} value={grupo} onChange={(e) => cambiar({ grupo: e.target.value })} slotProps={{ htmlInput: { list: "grupos", autoCapitalize: "none" } }} />
          <Elegir nombre={t("datos.base")} valor={origen.conexion} cambiar={elegir} opciones={opciones} />
        </Campos>
        <datalist id="grupos">
          {grupos.map((g) => (
            <option key={g} value={g} />
          ))}
        </datalist>
        {origen.conexion && (
          <Stack spacing={1.5} sx={{ mt: 2.5 }}>
            <Box>
              <Typography component="h3" sx={{ fontWeight: 600 }}>
                {t("datos.parametros")}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {t("datos.parametrosAyuda")}
              </Typography>
            </Box>
            {parametros.map((p, i) => (
              <Stack key={i} direction="row" spacing={1} sx={{ alignItems: "center" }}>
                <TextField fullWidth label={t("datos.nombre")} value={p.nombre} onChange={(e) => poner({ parametros: cambiarFila(parametros, i, { nombre: e.target.value }) })} slotProps={{ htmlInput: { autoCapitalize: "none" } }} />
                <TextField fullWidth label={t("datos.prueba")} value={p.prueba} onChange={(e) => poner({ parametros: cambiarFila(parametros, i, { prueba: e.target.value }) })} />
                {quitar(p.nombre, () => poner({ parametros: parametros.filter((_, n) => n !== i) }))}
              </Stack>
            ))}
            <Button variant="outlined" color="secondary" startIcon={<AddOutlined />} onClick={() => poner({ parametros: [...parametros, { nombre: "", prueba: "" }] })} sx={{ alignSelf: "flex-start", minHeight: 40 }}>
              {t("datos.masParametro")}
            </Button>
            <Box sx={{ pt: 1 }}>
              <Typography component="h3" sx={{ fontWeight: 600 }}>
                {t("datos.consultas")}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {t("datos.consultasAyuda")}
              </Typography>
            </Box>
            {consultas.map((c, i) => (
              <Paper key={i} variant="outlined" sx={{ p: 1.5, bgcolor: "background.default" }}>
                <Stack direction="row" useFlexGap spacing={1} sx={{ alignItems: "center", flexWrap: "wrap", mb: 1.5 }}>
                  <TextField label={t("datos.nombre")} value={c.nombre} onChange={(e) => poner({ consultas: cambiarFila(consultas, i, { nombre: e.target.value }) })} sx={{ flex: "1 1 160px" }} slotProps={{ htmlInput: { autoCapitalize: "none" } }} />
                  <FormControlLabel control={<Switch checked={c.una} onChange={(e) => poner({ consultas: cambiarFila(consultas, i, { una: e.target.checked }) })} />} label={t("datos.una")} />
                  {quitar(c.nombre, () => poner({ consultas: consultas.filter((_, n) => n !== i) }))}
                </Stack>
                <TextField fullWidth multiline minRows={3} label="SQL" placeholder="SELECT … FROM … WHERE id = :id" value={c.sql} onChange={(e) => poner({ consultas: cambiarFila(consultas, i, { sql: e.target.value }) })} slotProps={{ input: { sx: MONO }, htmlInput: { spellCheck: false, autoCapitalize: "none" } }} />
              </Paper>
            ))}
            <Stack direction="row" useFlexGap spacing={1} sx={{ flexWrap: "wrap", "& .MuiButton-root": { minHeight: 40 } }}>
              <Button variant="outlined" color="secondary" startIcon={<AddOutlined />} onClick={() => poner({ consultas: [...consultas, { nombre: "", una: false, sql: "" }] })}>
                {t("datos.masConsulta")}
              </Button>
              <Button variant="outlined" startIcon={<PlayArrowOutlined />} disabled={ocupado} onClick={() => void probar()}>
                {t("datos.probar")}
              </Button>
            </Stack>
            {salida.error && <Alert severity="error">{salida.error}</Alert>}
            {salida.texto && <Codigo>{salida.texto}</Codigo>}
          </Stack>
        )}
      </Panel>
      <Panel titulo={t("datos.ejemplo")}>
        <Typography color="text.secondary" sx={{ mb: 1.5 }}>
          {t("datos.ejemploAyuda")}
        </Typography>
        <TextField fullWidth multiline minRows={12} maxRows={28} value={ejemplo} onChange={(e) => cambiar({ ejemplo: e.target.value })} slotProps={{ input: { sx: MONO }, htmlInput: { "aria-label": t("datos.ejemplo"), spellCheck: false, autoCapitalize: "none" } }} />
      </Panel>
    </Box>
  );
}

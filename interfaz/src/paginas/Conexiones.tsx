import { useState, type FormEvent } from "react";
import { Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, Stack, TextField, Typography, useMediaQuery, type Theme } from "@mui/material";
import AddOutlined from "@mui/icons-material/AddOutlined";
import { api, type Conexion } from "../api";
import { Campos, Cargando, Fallo, Panel, useAccion, useAvisos, useDatos, Vacio } from "../componentes/comunes";
import { useT } from "../i18n";

function Ficha({ conexion, cerrar, guardada }: { conexion: Conexion | null; cerrar: () => void; guardada: () => void }) {
  const { t } = useT();
  const { ocupado, hacer } = useAccion();
  const movil = useMediaQuery((x: Theme) => x.breakpoints.down("sm"));
  const [form, setForm] = useState({ nombre: conexion?.nombre ?? "", host: conexion?.host ?? "", puerto: String(conexion?.puerto ?? 3306), usuario: conexion?.usuario ?? "", base: conexion?.base ?? "", clave: "" });
  const campo = (c: keyof typeof form, ayuda?: string, mas: object = {}) => (
    <TextField label={t(`conexion.${c}`)} helperText={ayuda} value={form[c]} onChange={(e) => setForm({ ...form, [c]: e.target.value })} {...mas} />
  );
  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    if (await hacer(() => api.post("admin/conexiones", form), "conexion.guardada")) guardada();
  };
  const sinCorregir = { slotProps: { htmlInput: { autoCapitalize: "none", autoComplete: "off" } } };
  return (
    <Dialog open onClose={cerrar} fullWidth maxWidth="sm" fullScreen={movil}>
      <Box component="form" onSubmit={guardar} sx={{ display: "contents" }}>
        <DialogTitle>{conexion ? conexion.nombre : t("conexion.nueva")}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {/* El nombre es lo que usan las plantillas: en una que ya existe no se cambia. */}
            {campo("nombre", conexion ? undefined : t("conexion.nombreAyuda"), { ...sinCorregir, disabled: !!conexion })}
            <Campos>
              {campo("host", t("conexion.hostAyuda"), sinCorregir)}
              {campo("puerto", undefined, { slotProps: { htmlInput: { inputMode: "numeric" } } })}
              {campo("usuario", undefined, sinCorregir)}
              {campo("base", undefined, sinCorregir)}
            </Campos>
            {campo("clave", conexion?.conClave ? t("conexion.claveAyuda") : undefined, { type: "password", slotProps: { htmlInput: { autoComplete: "new-password" } } })}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={cerrar}>{t("app.cancelar")}</Button>
          <Button type="submit" variant="contained" disabled={ocupado}>
            {t("plantilla.guardar")}
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
}

export function Conexiones() {
  const { t } = useT();
  const { confirmar, avisar } = useAvisos();
  const { ocupado, hacer } = useAccion();
  const [abierta, setAbierta] = useState<Conexion | "nueva" | null>(null);
  const { datos, error, recargar } = useDatos(() => api.get<Conexion[]>("admin/conexiones"), []);
  const ruta = (c: Conexion) => `admin/conexiones/${encodeURIComponent(c.nombre)}`;

  const probar = (c: Conexion) =>
    hacer(async () => {
      const r = await api.post<{ version: string; base: string }>(`${ruta(c)}/probar`);
      avisar(t("conexion.responde", { x: c.nombre, v: r.version, b: r.base }));
    });
  const borrar = async (c: Conexion) => {
    if (!(await confirmar({ titulo: t("conexion.borrarTitulo", { x: c.nombre }), texto: t("conexion.borrarTexto"), si: t("plantilla.borrar"), peligro: true }))) return;
    await hacer(async () => {
      await api.borrar(ruta(c));
      await recargar();
    }, "conexion.borrada");
  };

  return (
    <Panel
      titulo={t("conexion.titulo")}
      accion={
        <Button variant="contained" startIcon={<AddOutlined />} onClick={() => setAbierta("nueva")} sx={{ minHeight: 40 }}>
          {t("conexion.nueva")}
        </Button>
      }
    >
      <Typography color="text.secondary" sx={{ mb: 2 }}>
        {t("conexion.intro")}
      </Typography>
      {error ? (
        <Fallo texto={error} reintentar={() => void recargar()} />
      ) : !datos ? (
        <Cargando />
      ) : !datos.length ? (
        <Vacio texto={t("conexion.vacio")} />
      ) : (
        <Box component="ul" sx={{ m: 0, p: 0, listStyle: "none" }}>
          {datos.map((c) => (
            <Box
              key={c.nombre}
              component="li"
              sx={{ display: "grid", gap: { xs: 0.5, md: 2 }, alignItems: "center", py: 1.5, borderTop: 1, borderColor: "divider", "&:first-of-type": { borderTop: 0 }, gridTemplateColumns: { md: "minmax(120px, 1fr) minmax(0, 2fr) minmax(0, 2fr) auto" } }}
            >
              <Typography sx={{ fontWeight: 600, overflowWrap: "anywhere" }}>{c.nombre}</Typography>
              <Typography variant="body2" sx={{ overflowWrap: "anywhere" }}>
                {c.host}:{c.puerto} · {c.base}
              </Typography>
              <Box>
                <Typography variant="body2" color="text.secondary" component="span" sx={{ overflowWrap: "anywhere", mr: 1 }}>
                  {c.usuario}
                </Typography>
                {!c.conClave && <Chip size="small" variant="outlined" color="warning" label={t("conexion.sinClave")} />}
              </Box>
              <Stack direction="row" useFlexGap spacing={1} sx={{ flexWrap: "wrap", mt: { xs: 1, md: 0 }, "& .MuiButton-root": { minHeight: 40 } }}>
                <Button variant="outlined" disabled={ocupado} onClick={() => void probar(c)}>
                  {t("conexion.probar")}
                </Button>
                <Button variant="outlined" color="secondary" onClick={() => setAbierta(c)}>
                  {t("conexion.cambiar")}
                </Button>
                <Button variant="outlined" color="error" disabled={ocupado} onClick={() => void borrar(c)}>
                  {t("plantilla.borrar")}
                </Button>
              </Stack>
            </Box>
          ))}
        </Box>
      )}
      {abierta && (
        <Ficha
          conexion={abierta === "nueva" ? null : abierta}
          cerrar={() => setAbierta(null)}
          guardada={() => {
            setAbierta(null);
            void recargar();
          }}
        />
      )}
    </Panel>
  );
}

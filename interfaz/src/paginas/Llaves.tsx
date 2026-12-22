import { useState, type FormEvent } from "react";
import { Alert, Box, Button, Chip, Stack, TextField, Typography } from "@mui/material";
import ContentCopyOutlined from "@mui/icons-material/ContentCopyOutlined";
import KeyOutlined from "@mui/icons-material/KeyOutlined";
import { api, type Llave } from "../api";
import { Acciones, Campos, Cargando, Fallo, Panel, useAccion, useAvisos, useCopiar, useDatos, Vacio } from "../componentes/comunes";
import { fechaHora } from "../formato";
import { useT } from "../i18n";

export function Llaves() {
  const { t, idioma } = useT();
  const { confirmar } = useAvisos();
  const { ocupado, hacer } = useAccion();
  const copiar = useCopiar();
  const [app, setApp] = useState("");
  const [nueva, setNueva] = useState("");
  const { datos, error, recargar } = useDatos(() => api.get<Llave[]>("admin/llaves"), []);

  const crear = (e: FormEvent) => {
    e.preventDefault();
    void hacer(async () => {
      const r = await api.post<{ llave: string }>("admin/llaves", { app });
      setNueva("REPORT_LLAVE=" + r.llave);
      setApp("");
      await recargar();
    });
  };
  const revocar = async (l: Llave) => {
    if (!(await confirmar({ titulo: t("llaves.revocarTitulo", { x: l.app }), texto: t("llaves.revocarTexto"), si: t("llaves.revocar"), peligro: true }))) return;
    await hacer(async () => {
      await api.borrar(`admin/llaves/${l.id}`);
      await recargar();
    }, "llaves.hecho");
  };

  return (
    <Stack spacing={2}>
      <Panel titulo={t("llaves.crearTitulo")}>
        <Typography color="text.secondary" sx={{ mb: 2 }}>
          {t("llaves.intro")}
        </Typography>
        <Box component="form" onSubmit={crear}>
          <Campos min={280}>
            <TextField label={t("llaves.app")} helperText={t("llaves.appAyuda")} value={app} onChange={(e) => setApp(e.target.value)} slotProps={{ htmlInput: { maxLength: 40, autoCapitalize: "none" } }} />
          </Campos>
          <Acciones>
            <Button type="submit" variant="contained" startIcon={<KeyOutlined />} disabled={ocupado}>
              {t("llaves.crear")}
            </Button>
          </Acciones>
        </Box>
        {nueva && (
          <Alert severity="warning" sx={{ mt: 2, "& .MuiAlert-message": { minWidth: 0, flex: 1 } }} onClose={() => setNueva("")}>
            <Typography sx={{ mb: 1 }}>{t("llaves.unaVez")}</Typography>
            <Typography component="code" sx={{ display: "block", fontFamily: "ui-monospace, Consolas, monospace", overflowWrap: "anywhere", mb: 1.5 }}>
              {nueva}
            </Typography>
            <Button variant="outlined" color="inherit" startIcon={<ContentCopyOutlined />} onClick={() => copiar(nueva)}>
              {t("llaves.copiar")}
            </Button>
          </Alert>
        )}
      </Panel>
      <Panel titulo={t("llaves.titulo")}>
        {error ? (
          <Fallo texto={error} reintentar={() => void recargar()} />
        ) : !datos ? (
          <Cargando />
        ) : !datos.length ? (
          <Vacio texto={t("llaves.vacio")} />
        ) : (
          <Box component="ul" sx={{ m: 0, p: 0, listStyle: "none" }}>
            {datos.map((l) => (
              <Box
                key={l.id}
                component="li"
                sx={{ display: "grid", gap: { xs: 0.5, md: 2 }, alignItems: "center", py: 1.5, borderTop: 1, borderColor: "divider", "&:first-of-type": { borderTop: 0 }, gridTemplateColumns: { md: "minmax(120px, 1fr) minmax(0, 2fr) 220px" } }}
              >
                <Typography sx={{ fontWeight: 600, overflowWrap: "anywhere" }}>{l.app}</Typography>
                <Typography variant="body2" color="text.secondary">
                  {t("llaves.creada", { x: fechaHora(l.creada, idioma) })}
                  <br />
                  {l.usada ? t("llaves.usada", { x: fechaHora(l.usada, idioma) }) : t("llaves.sinUsar")}
                </Typography>
                <Box sx={{ justifySelf: { md: "end" }, mt: { xs: 1, md: 0 } }}>
                  {l.revocada ? (
                    <Chip size="small" variant="outlined" label={t("llaves.revocada", { x: fechaHora(l.revocada, idioma) })} sx={{ maxWidth: "none" }} />
                  ) : (
                    <Button variant="outlined" color="error" disabled={ocupado} onClick={() => revocar(l)} sx={{ minHeight: 40 }}>
                      {t("llaves.revocar")}
                    </Button>
                  )}
                </Box>
              </Box>
            ))}
          </Box>
        )}
      </Panel>
    </Stack>
  );
}

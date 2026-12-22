import { useEffect, useState } from "react";
import { Box, List, ListItem, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography, useMediaQuery, type Theme } from "@mui/material";
import { useSearchParams } from "react-router-dom";
import { api, type Generado } from "../api";
import { Campos, Cargando, ChipEstado, Elegir, Fallo, Panel, useDatos, Vacio } from "../componentes/comunes";
import { bytes, fechaHora, LOCAL } from "../formato";
import { useT } from "../i18n";

export function Registro() {
  const { t, idioma } = useT();
  const ancho = useMediaQuery((x: Theme) => x.breakpoints.up("md"));
  const [filtro, setFiltro] = useSearchParams();
  const app = filtro.get("app") ?? "";
  const [apps, setApps] = useState<string[]>([]);
  const { datos, error, recargar } = useDatos(() => api.get<Generado[]>("admin/registro?" + new URLSearchParams({ app })), [app]);
  // Las apps del filtro son las que van saliendo.
  useEffect(() => {
    if (datos) setApps((a) => [...new Set([...a, ...datos.map((g) => g.app)])].sort());
  }, [datos]);
  const segundos = (ms: number) => (ms / 1000).toLocaleString(LOCAL[idioma], { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + " s";
  const tamano = (g: Generado) => (g.bytes ? bytes(g.bytes, idioma) : "—");
  const motivo = (g: Generado) =>
    g.motivo && (
      <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: "anywhere" }}>
        {g.motivo}
      </Typography>
    );

  return (
    <Stack spacing={2}>
      <Campos>
        <Elegir nombre={t("registro.app")} valor={app} cambiar={(v) => setFiltro(v ? { app: v } : {}, { replace: true })} opciones={[["", t("registro.todas")], ...[...new Set([...apps, ...(app ? [app] : [])])].map((a): [string, string] => [a, a])]} />
      </Campos>
      <Panel>
        {error ? (
          <Fallo texto={error} reintentar={() => void recargar()} />
        ) : !datos ? (
          <Cargando />
        ) : !datos.length ? (
          <Vacio texto={t("registro.vacio")} />
        ) : ancho ? (
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  {(["registro.cuando", "registro.app", "registro.plantilla", "registro.tamano", "registro.tiempo", "registro.estado"] as const).map((c) => (
                    <TableCell key={c}>{t(c)}</TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {datos.map((g) => (
                  <TableRow key={g.id} sx={{ "& td": { py: 1.25 } }}>
                    <TableCell sx={{ whiteSpace: "nowrap" }}>{fechaHora(g.creado, idioma)}</TableCell>
                    <TableCell>{g.app}</TableCell>
                    <TableCell sx={{ fontWeight: 600, overflowWrap: "anywhere" }}>{g.plantilla}</TableCell>
                    <TableCell sx={{ whiteSpace: "nowrap" }}>{tamano(g)}</TableCell>
                    <TableCell sx={{ whiteSpace: "nowrap" }}>{segundos(g.ms)}</TableCell>
                    <TableCell>
                      <ChipEstado estado={g.estado} />
                      {motivo(g)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        ) : (
          <List disablePadding sx={{ m: -1 }}>
            {datos.map((g) => (
              <ListItem key={g.id} divider sx={{ display: "block", px: 1, py: 1.5 }}>
                <Box sx={{ display: "flex", gap: 1, justifyContent: "space-between", alignItems: "flex-start" }}>
                  <Typography sx={{ fontWeight: 600, overflowWrap: "anywhere" }}>{g.plantilla}</Typography>
                  <ChipEstado estado={g.estado} />
                </Box>
                <Typography variant="body2" color="text.secondary">
                  {fechaHora(g.creado, idioma)} · {g.app} · {tamano(g)} · {segundos(g.ms)}
                </Typography>
                {motivo(g)}
              </ListItem>
            ))}
          </List>
        )}
      </Panel>
      {datos?.length === 200 && (
        <Typography variant="body2" color="text.secondary">
          {t("registro.ultimos")}
        </Typography>
      )}
    </Stack>
  );
}

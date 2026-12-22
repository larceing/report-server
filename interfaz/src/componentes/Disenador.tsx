import { useEffect, useRef, type RefObject } from "react";
import { Box } from "@mui/material";
import type { Template } from "@pdfme/common";
import { barcodes, builtInPlugins, ellipse, image, line, list, rectangle, svg, table } from "@pdfme/schemas";
import { Designer } from "@pdfme/ui";
import { useT } from "../i18n";
import { altosDeTablas, sinEstirar } from "../plantilla";

export type Mando = { plantilla: () => Template; guardada: () => void };

/** El diseñador de pdfme. Pesa, así que esta pieza se carga solo al abrir una plantilla. */
export default function Disenador({ diseno, mando, alCambiar, alGuardar }: { diseno: Template; mando: RefObject<Mando | null>; alCambiar: () => void; alGuardar: () => void }) {
  const { t, idioma } = useT();
  const caja = useRef<HTMLDivElement>(null);
  const avisos = useRef({ alCambiar, alGuardar });
  avisos.current = { alCambiar, alGuardar };
  // Al cambiar de idioma se vuelve a montar con lo que se estaba haciendo.
  const enCurso = useRef(diseno);
  const altos = useRef(altosDeTablas(diseno));

  useEffect(() => {
    const plugins = {
      ...builtInPlugins,
      [t("pieza.tabla")]: table,
      [t("pieza.lista")]: list,
      [t("pieza.imagen")]: image,
      SVG: svg,
      [t("pieza.linea")]: line,
      [t("pieza.rectangulo")]: rectangle,
      [t("pieza.elipse")]: ellipse,
      QR: barcodes.qrcode,
      [t("pieza.barras")]: barcodes.code128,
    };
    const d = new Designer({ domContainer: caja.current!, template: structuredClone(enCurso.current), plugins, options: { lang: idioma, theme: { token: { colorPrimary: "#2f6fb0" } } } });
    const plantilla = () => sinEstirar(d.getTemplate() as Template, altos.current);
    mando.current = { plantilla, guardada: () => (altos.current = altosDeTablas(plantilla())) };
    // Al abrirla, el diseñador la completa y avisa de un cambio que no lo es.
    let inicial: string | null = null;
    const espera = setTimeout(() => (inicial = JSON.stringify(d.getTemplate())), 300);
    d.onChangeTemplate((x) => {
      if (inicial !== null && JSON.stringify(x) !== inicial) avisos.current.alCambiar();
    });
    d.onSaveTemplate(() => avisos.current.alGuardar());
    return () => {
      clearTimeout(espera);
      enCurso.current = plantilla();
      mando.current = null;
      d.destroy();
    };
    // `t` cambia solo con el idioma.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idioma]);

  // Las páginas son papel: el diseñador va siempre en claro.
  return <Box ref={caja} sx={{ height: "100%", bgcolor: "#fff", color: "#17202a", colorScheme: "light", overflow: "hidden" }} />;
}

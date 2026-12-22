import { StrictMode, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { CssBaseline, ThemeProvider } from "@mui/material";
import { createHashRouter, RouterProvider } from "react-router-dom";
import { App } from "./App";
import { ProveedorAvisos } from "./componentes/comunes";
import { ProveedorIdioma } from "./i18n";
import { ProveedorSesion } from "./sesion";
import { crearTema, type Modo } from "./tema";

// Los enlaces que ya tienen las otras apps: #editar=<nombre> abre esa plantilla.
const editar = new URLSearchParams(location.hash.slice(1)).get("editar");
if (editar) history.replaceState(null, "", `#/plantillas/${encodeURIComponent(editar)}`);

function Raiz() {
  const [modo, setModo] = useState<Modo>(
    () => (localStorage.getItem("report-server.tema") as Modo) || (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"),
  );
  const rutas = useMemo(
    () =>
      createHashRouter([
        {
          path: "*",
          element: (
            <ProveedorAvisos>
              <ProveedorSesion>
                <App
                  alternarTema={() =>
                    setModo((m) => {
                      const nuevo = m === "light" ? "dark" : "light";
                      localStorage.setItem("report-server.tema", nuevo);
                      return nuevo;
                    })
                  }
                />
              </ProveedorSesion>
            </ProveedorAvisos>
          ),
        },
      ]),
    [],
  );
  const temas = useMemo(() => ({ es: crearTema(modo, "es"), en: crearTema(modo, "en") }), [modo]);
  return (
    <ProveedorIdioma>
      {(idioma) => (
        <ThemeProvider theme={temas[idioma]}>
          <CssBaseline enableColorScheme />
          <RouterProvider router={rutas} />
        </ThemeProvider>
      )}
    </ProveedorIdioma>
  );
}

createRoot(document.getElementById("raiz")!).render(
  <StrictMode>
    <Raiz />
  </StrictMode>,
);

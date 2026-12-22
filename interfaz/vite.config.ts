import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

// La interfaz se sirve bajo cualquier ruta (por ejemplo /report-server/): todo va con rutas relativas.
export default defineConfig({
  base: "./",
  plugins: [react()],
  build: { outDir: "../web", emptyOutDir: true, chunkSizeWarningLimit: 9000 },
  server: { proxy: Object.fromEntries(["/api", "/version", "/sso", "/marca"].map((r) => [r, "http://127.0.0.1:3000"])) },
  test: { environment: "node" },
});

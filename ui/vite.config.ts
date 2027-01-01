import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// La interfaz se construye en `ui/dist` y Tauri la mete en la app
// (`build.frontendDist` de `crates/cdc-app/tauri.conf.json`).
export default defineConfig({
  plugins: [react()],
  build: {
    outDir: "dist",
    emptyOutDir: true,
  },
  server: {
    port: 5173,
    strictPort: true,
  },
});

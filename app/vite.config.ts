import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const aqui = (ruta: string) => fileURLToPath(new URL(ruta, import.meta.url));

// El núcleo (`../core`) es TypeScript de Deno: sus imports `@noble/...` salen del
// `deno.json`. Aquí se resuelven con los paquetes de esta app (las mismas
// versiones), porque Vite los buscaría en `../core/node_modules`, que no existe.
export default defineConfig({
  plugins: [react()],
  define: {
    // La fecha en que se construye la app: el núcleo la usa para saber qué
    // fecha es «imposible» para el dispositivo (C6: la hora del dispositivo
    // puede estar muy mal).
    __BUILD_TIME__: String(Date.now()),
  },
  resolve: {
    alias: [
      { find: "@core", replacement: aqui("../core/mod.ts") },
      { find: /^@noble\/(ciphers|curves|hashes)\/(.*)$/, replacement: aqui("node_modules/@noble/$1/$2") },
    ],
  },
  server: {
    port: 5173,
    strictPort: true,
    fs: { allow: [aqui("..")] },
  },
});

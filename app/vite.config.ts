import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const aqui = (ruta: string) => fileURLToPath(new URL(ruta, import.meta.url));

// El núcleo (`../core`) es TypeScript de Deno: sus imports `@noble/...` salen del
// `deno.json`. Aquí se resuelven con los paquetes de esta app (las mismas
// versiones), porque Vite los buscaría en `../core/node_modules`, que no existe.
export default defineConfig({
  plugins: [react()],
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

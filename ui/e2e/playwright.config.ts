// El recorrido de la app en un navegador de verdad (Chromium), con axe-core
// (WCAG 2.2 AA), en los tres idiomas y en claro y oscuro: seis pasadas.
//
// El backend es el de verdad: el servidor de las pruebas (`servidor.mjs`) pasa
// cada llamada al puente de Rust, que ejecuta los mismos comandos que la app
// de Tauri (con su almacén en disco).
//
// Se corre con `npm run e2e` (construye la app y la sirve desde `ui/dist`).
import { defineConfig } from "@playwright/test";

const IDIOMAS = [
  ["es", "es-ES"],
  ["ca", "ca-ES"],
  ["en", "en-GB"],
] as const;
const MODOS = ["light", "dark"] as const;

export default defineConfig({
  testDir: ".",
  timeout: 120_000,
  expect: { timeout: 15_000 },
  fullyParallel: true,
  workers: 3,
  reporter: [["list"]],
  outputDir: "/tmp/cdc-e2e-ui",
  use: { baseURL: "http://127.0.0.1:4173", trace: "off" },
  projects: IDIOMAS.flatMap(([idioma, locale]) =>
    MODOS.map((modo) => ({
      name: `${idioma}-${modo === "light" ? "claro" : "oscuro"}`,
      use: { browserName: "chromium" as const, locale, colorScheme: modo },
    })),
  ),
  webServer: {
    command: "node servidor.mjs",
    url: "http://127.0.0.1:4173",
    reuseExistingServer: false,
  },
});

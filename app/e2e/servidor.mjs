// Un servidor estático mínimo para `app/dist`, solo para el recorrido en el
// navegador. No usa Vite: los binarios de Vite se instalan en Alpine (musl) y
// el contenedor de Playwright es Ubuntu (glibc).
import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";

const RAIZ = new URL("../dist/", import.meta.url).pathname;
const PUERTO = Number(process.env.PUERTO ?? 4173);
const TIPOS = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8",
  ".woff2": "font/woff2",
  ".wasm": "application/wasm",
};

createServer((pet, res) => {
  const ruta = normalize(decodeURIComponent(new URL(pet.url, "http://x").pathname));
  let fichero = join(RAIZ, ruta);
  if (!fichero.startsWith(RAIZ) || !existsSync(fichero) || statSync(fichero).isDirectory()) {
    fichero = join(RAIZ, "index.html");
  }
  res.writeHead(200, { "content-type": TIPOS[extname(fichero)] ?? "application/octet-stream" });
  createReadStream(fichero).pipe(res);
}).listen(PUERTO, "127.0.0.1");

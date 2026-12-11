// Las licencias de lo que va dentro de la app (las dependencias de producción
// y las suyas), en public/licencias.txt: React, @noble… (MIT) piden conservar su
// aviso. Se genera en cada build.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const raiz = new URL("..", import.meta.url).pathname;
const paquete = (nombre) =>
  JSON.parse(readFileSync(join(raiz, "node_modules", nombre, "package.json"), "utf8"));

// Las dependencias de producción y las suyas, recorridas a lo ancho.
const vistos = new Set();
const cola = Object.keys(JSON.parse(readFileSync(join(raiz, "package.json"), "utf8")).dependencies);
while (cola.length > 0) {
  const nombre = cola.shift();
  if (vistos.has(nombre)) continue;
  vistos.add(nombre);
  cola.push(...Object.keys(paquete(nombre).dependencies ?? {}));
}

const bloques = [...vistos].sort().map((nombre) => {
  const p = paquete(nombre);
  const dir = join(raiz, "node_modules", nombre);
  const fichero = readdirSync(dir).find((f) => /^(licen[cs]e|copying)/i.test(f));
  const texto = fichero ? readFileSync(join(dir, fichero), "utf8").trim() : `Licencia: ${p.license}`;
  return `${"=".repeat(72)}\n${nombre} ${p.version} — ${p.license}\n${"=".repeat(72)}\n\n${texto}\n`;
});

writeFileSync(
  join(raiz, "public", "licencias.txt"),
  `CuentasDeCasa usa estos componentes de terceros, con sus licencias.\n\n${bloques.join("\n")}`,
);
console.log(`licencias: ${vistos.size} paquetes → public/licencias.txt`);

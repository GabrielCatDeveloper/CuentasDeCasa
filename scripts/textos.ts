// Los textos de la app: qué le falta al catalán y al inglés.
//
// El castellano (app/src/i18n/es.ts) es la referencia. Flash y M3 añaden
// textos solo en castellano, copiados del prototipo o de la épica; las
// traducciones las hace el principal por tandas. Esto dice qué falta.
//
// Falla (salida 1) si hay algo que está mal, no solo pendiente:
//   - una clave en ca o en que no está en es (sobra);
//   - una traducción con otras {variables} que el castellano.
// Con --completo, también falla si falta alguna traducción.
import { ca } from "../app/src/i18n/ca.ts";
import { en } from "../app/src/i18n/en.ts";
import { es } from "../app/src/i18n/es.ts";

const completo = Deno.args.includes("--completo");
const variables = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(",");

let mal = 0;
let faltan = 0;
for (const [nombre, idioma] of Object.entries({ ca, en }) as [string, Record<string, string>][]) {
  const falta = Object.keys(es).filter((k) => !(k in idioma));
  const sobra = Object.keys(idioma).filter((k) => !(k in es));
  const distintas = Object.keys(idioma).filter((k) =>
    k in es && variables(idioma[k]) !== variables((es as Record<string, string>)[k])
  );
  faltan += falta.length;
  mal += sobra.length + distintas.length;
  console.log(`${nombre}: ${Object.keys(idioma).length} de ${Object.keys(es).length} traducidas`);
  for (const k of falta) console.log(`  falta    ${k}`);
  for (const k of sobra) console.log(`  ✗ sobra  ${k} (no está en es.ts)`);
  for (const k of distintas) {
    console.log(`  ✗ {…}    ${k}: no tiene las mismas {variables} que el castellano`);
  }
}

if (mal > 0) {
  console.log(`✗ ${mal} problemas`);
  Deno.exit(1);
}
if (completo && faltan > 0) {
  console.log(`✗ faltan ${faltan} traducciones`);
  Deno.exit(1);
}
console.log(faltan > 0 ? `✓ sin problemas (faltan ${faltan} traducciones)` : "✓ todo traducido");

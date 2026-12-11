// La guardia de los textos legales (legal/).
//
// - Los tres idiomas (es, ca, en) de cada documento tienen los mismos apartados.
// - Cuenta los `[[PENDIENTE: …]]` (datos que solo pone la persona responsable) y los
//   `[ABOGADO: …]` (lo que tiene que confirmar un abogado).
// - Con `--publicar` **falla** mientras quede algún `[[PENDIENTE`, también en
//   app/public/.well-known/security.txt.
//
//   deno run --allow-read scripts/legal.ts [--publicar]

const IDIOMAS = ["es", "ca", "en"];
const DOCUMENTOS = ["privacidad", "aviso-legal", "terminos"];
const OTROS = ["legal/registro-de-actividades.md", "app/public/.well-known/security.txt"];
const publicar = Deno.args.includes("--publicar");

let fallos = 0;
let pendientes = 0;
let abogado = 0;

function cuenta(ruta: string, texto: string) {
  const p = texto.match(/\[\[PENDIENTE:[^\]]*\]\]/g) ?? [];
  const a = texto.match(/\[ABOGADO:[^\]]*\]/g) ?? [];
  // Un marcador sin cerrar es un error: no se contaría y se publicaría.
  const abiertos = (texto.match(/\[\[PENDIENTE/g) ?? []).length;
  if (abiertos !== p.length) {
    console.error(`✗ ${ruta}: hay un [[PENDIENTE sin cerrar`);
    fallos++;
  }
  pendientes += p.length;
  abogado += a.length;
}

for (const doc of DOCUMENTOS) {
  const apartados: Record<string, number> = {};
  for (const idioma of IDIOMAS) {
    const ruta = `legal/borradores/${idioma}/${doc}.md`;
    const texto = await Deno.readTextFile(ruta);
    apartados[idioma] = (texto.match(/^## /gm) ?? []).length;
    cuenta(ruta, texto);
  }
  const valores = Object.values(apartados);
  if (new Set(valores).size !== 1) {
    console.error(
      `✗ ${doc}: los idiomas no tienen los mismos apartados: ${JSON.stringify(apartados)}`,
    );
    fallos++;
  }
}
for (const ruta of OTROS) cuenta(ruta, await Deno.readTextFile(ruta));

console.log(`legal: ${pendientes} [[PENDIENTE y ${abogado} [ABOGADO por resolver.`);
if (publicar && pendientes > 0) {
  console.error("✗ No se puede publicar mientras quede algún [[PENDIENTE.");
  fallos++;
}
if (fallos > 0) Deno.exit(1);

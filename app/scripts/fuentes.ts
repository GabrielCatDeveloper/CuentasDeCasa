// Los tamaños de letra: todos salen de un token.
//
// Los tokens viven en app/src/estilos/tokens.css (ahí sí puede haber px: es la
// declaración). En el resto de los CSS, un font-size en px es un tamaño fijo:
// rompe el ajuste de letra, así que falla.
const RAIZ = new URL("../src/estilos/", import.meta.url);
const EXENTO = "tokens.css";

const problema = /font-size\s*:\s*([^;}]+)/gi;

let mal = 0;
for await (const entrada of Deno.readDir(RAIZ)) {
  if (!entrada.isFile) continue;
  if (!entrada.name.endsWith(".css")) continue;
  if (entrada.name === EXENTO) continue;
  const texto = await Deno.readTextFile(new URL(entrada.name, RAIZ));
  for (const coincidencia of texto.matchAll(problema)) {
    const valor = coincidencia[1].trim();
    if (valor.includes("px")) {
      console.log(
        `✗ ${entrada.name}: font-size: ${valor} (tiene que salir de un token)`,
      );
      mal += 1;
    }
  }
}

if (mal > 0) {
  console.log(`✗ ${mal} tamaños de letra fijos`);
  Deno.exit(1);
}
console.log("✓ todos los tamaños de letra salen de un token");

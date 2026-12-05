// Estado del proyecto: progreso por etapa (de ROADMAP.md), la cola de tareas
// (de tasks/*.md), la tarea en curso (de .tasks/fase) y los últimos commits
// (llegan por la entrada estándar, porque git no está en el contenedor).
//
//   make estado            → lo enseña en la terminal
//   make estado-escribir   → además lo guarda en ESTADO.md, entre las marcas
//
// Solo lee ficheros; con --escribir toca únicamente el bloque generado de ESTADO.md.

const INICIO = "<!-- estado:inicio — lo genera `make estado-escribir`; no lo edites a mano -->";
const FIN = "<!-- estado:fin -->";

interface Etapa {
  titulo: string;
  hechas: number;
  total: number;
}

interface Tarea {
  id: string;
  titulo: string;
  estado: string;
  depende: string;
}

function leer(ruta: string): string | null {
  try {
    return Deno.readTextFileSync(ruta);
  } catch {
    return null;
  }
}

/**
 * Las etapas del roadmap con sus casillas hechas y totales. Una casilla cuenta
 * como hecha si está marcada (`- [x]`) o si nombra tareas de la cola (p. ej.
 * «**P1**» o «(G1)») y todas están `hecha`: así el progreso sale solo, sin
 * que nadie tenga que marcar el roadmap a mano.
 */
export function etapasDelRoadmap(roadmap: string, tareas: Tarea[] = []): Etapa[] {
  const estados = new Map(tareas.map((t) => [t.id, t.estado]));
  const hechaPorTareas = (linea: string) => {
    const ids = [...linea.matchAll(/\b([A-Z]\d{1,2})\b/g)].map((m) => m[1])
      .filter((id) => estados.has(id));
    return ids.length > 0 && ids.every((id) => estados.get(id) === "hecha");
  };
  const etapas: Etapa[] = [];
  let actual: Etapa | null = null;
  for (const linea of roadmap.split("\n")) {
    const cabecera = linea.match(/^## (Etapa .+)$/);
    if (cabecera) {
      actual = { titulo: cabecera[1].replace(/\s*✅\s*$/, ""), hechas: 0, total: 0 };
      etapas.push(actual);
      continue;
    }
    if (linea.startsWith("## ")) {
      actual = null;
      continue;
    }
    if (!actual) continue;
    if (/^- \[x\]/i.test(linea) || (/^- \[ \]/.test(linea) && hechaPorTareas(linea))) {
      actual.hechas++;
      actual.total++;
    } else if (/^- \[ \]/.test(linea)) {
      actual.total++;
    }
  }
  return etapas;
}

/** Un campo de la cabecera YAML de una tarea. */
function campo(texto: string, nombre: string): string {
  const cabecera = texto.split(/^---\s*$/m)[1] ?? "";
  const m = cabecera.match(new RegExp(`^${nombre}:[ \\t]*(.*)$`, "m"));
  return m ? m[1].trim() : "";
}

export function tareasDe(textos: string[]): Tarea[] {
  return textos
    .map((t) => ({
      id: campo(t, "id"),
      titulo: campo(t, "titulo"),
      estado: campo(t, "estado"),
      depende: campo(t, "depende"),
    }))
    .filter((t) => t.id)
    .sort((a, b) => a.id.localeCompare(b.id, "es", { numeric: true }));
}

function barra(hechas: number, total: number): string {
  if (total === 0) return "·".repeat(10);
  const llenas = Math.round((hechas / total) * 10);
  return "█".repeat(llenas) + "░".repeat(10 - llenas);
}

export function informe(
  etapas: Etapa[],
  tareas: Tarea[],
  fase: Record<string, string>,
  commits: string[],
  ahora: Date,
): string {
  const hechas = tareas.filter((t) => t.estado === "hecha").length;
  const vivas = tareas.filter((t) => !["descartada", "aplazada"].includes(t.estado));
  const pct = vivas.length ? Math.round((hechas / vivas.length) * 100) : 0;
  const enCurso = tareas.find((t) => t.id === fase.id) ??
    tareas.find((t) => ["en_curso", "revision"].includes(t.estado));
  const fecha = ahora.toLocaleString("es-ES", {
    timeZone: "Europe/Madrid",
    dateStyle: "short",
    timeStyle: "short",
  });

  const l: string[] = [];
  l.push(`_Actualizado: ${fecha}_`, "");
  l.push(`**Tareas:** ${hechas} de ${vivas.length} hechas (${pct} %).`);
  if (enCurso) {
    const paso = fase.id === enCurso.id && fase.paso ? `, paso ${fase.paso}` : "";
    l.push(`**Ahora:** ${enCurso.id} — ${enCurso.titulo} (${enCurso.estado}${paso}).`);
  } else {
    l.push("**Ahora:** ninguna tarea en curso.");
  }
  l.push("", "### Etapas", "", "| Etapa | Progreso | |", "|---|---|---|");
  for (const e of etapas) {
    const marca = e.total > 0 && e.hechas === e.total ? "✅" : `${e.hechas}/${e.total}`;
    l.push(`| ${e.titulo} | \`${barra(e.hechas, e.total)}\` | ${marca} |`);
  }
  const cola = tareas.filter((t) => t.estado === "pendiente");
  l.push("", "### Cola", "");
  if (cola.length === 0) l.push("Vacía: el bucle espera tareas nuevas.");
  for (const t of cola) {
    l.push(`- ${t.id} — ${t.titulo}${t.depende ? ` _(depende de ${t.depende})_` : ""}`);
  }
  const paradas = tareas.filter((t) => ["bloqueada", "aplazada"].includes(t.estado));
  if (paradas.length) {
    l.push("", "### Paradas", "");
    for (const t of paradas) l.push(`- ${t.id} (${t.estado}) — ${t.titulo}`);
  }
  if (commits.length) {
    l.push("", "### Últimos commits", "");
    for (const c of commits) l.push(`- \`${c.slice(0, 7)}\` ${c.slice(8)}`);
  }
  return l.join("\n");
}

/** Sustituye el bloque generado de ESTADO.md (o lo añade tras el título). */
export function conBloque(estado: string, bloque: string): string {
  const nuevo = `${INICIO}\n\n${bloque}\n\n${FIN}`;
  const i = estado.indexOf(INICIO);
  const j = estado.indexOf(FIN);
  if (i >= 0 && j > i) return estado.slice(0, i) + nuevo + estado.slice(j + FIN.length);
  const salto = estado.indexOf("\n");
  return salto < 0
    ? `${estado}\n\n${nuevo}\n`
    : `${estado.slice(0, salto + 1)}\n${nuevo}\n${estado.slice(salto + 1)}`;
}

async function leerEntrada(): Promise<string[]> {
  if (Deno.stdin.isTerminal()) return [];
  const texto = await new Response(Deno.stdin.readable).text();
  return texto.split("\n").map((s) => s.trim()).filter(Boolean);
}

if (import.meta.main) {
  const textos: string[] = [];
  for (const f of Deno.readDirSync("tasks")) {
    if (f.isFile && f.name.endsWith(".md")) textos.push(leer(`tasks/${f.name}`) ?? "");
  }
  const tareas = tareasDe(textos);
  const etapas = etapasDelRoadmap(leer("ROADMAP.md") ?? "", tareas);
  const fase: Record<string, string> = {};
  for (const linea of (leer(".tasks/fase") ?? "").split("\n")) {
    const [k, ...v] = linea.split("=");
    if (k) fase[k.trim()] = v.join("=").trim();
  }
  const bloque = informe(etapas, tareas, fase, await leerEntrada(), new Date());
  console.log(bloque);
  if (Deno.args.includes("--escribir")) {
    const actual = leer("ESTADO.md") ?? "# Estado de CuentasDeCasa (WebApp)\n";
    Deno.writeTextFileSync("ESTADO.md", conBloque(actual, bloque));
    console.log("\nESTADO.md actualizado.");
  }
}

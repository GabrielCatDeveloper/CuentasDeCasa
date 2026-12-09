#!/usr/bin/env python3
"""Miniaturas de cada pantalla y el recorrido pantalla a pantalla.

Exporta cada «Pantalla · …» de las páginas «03 · Pantallas» y «05 · Descartado»
de design/ui.fig:
  design/vistas/miniaturas/<pantalla>.png   (a la mitad: 195 × 422)
  design/vistas/pantallas/<pantalla>.png    (a tamaño real: 390 × 844)
y, con los recorridos de design/flujos.json, escribe:
  design/FLUJO.md     el recorrido con miniaturas (se ve en GitHub)
  design/flujo.html   un visor: elige un recorrido y avanza con las flechas

Un recorrido que nombra una pantalla que aún no existe se apunta como pendiente; con
--estricto (cuando ya deberían estar todas) eso es un fallo. Un recorrido con "tarea": "D7"
es de una épica que viene después: --estricto solo lo exige si se nombra
(--estricto D7). Un recorrido con "descartado": true (lo que se ha dejado fuera de momento)
sale al final, bajo el título «Descartado de momento» y sin número. Uso: make diseno-vistas
"""
import json, os, re, shutil, subprocess, sys, tempfile, unicodedata

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
FIG = os.path.join(ROOT, "design", "ui.fig")
VISTAS = os.path.join(ROOT, "design", "vistas")
PREFIJO = "Pantalla · "
PAGINAS = ("03 · Pantallas", "05 · Descartado")


def slug(nombre):
    s = unicodedata.normalize("NFKD", nombre).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")


def pantallas():
    """Las pantallas de las dos páginas del prototipo.

    Devuelve el mapa de las pantallas (nombre → id) y los nombres de las que están en
    la página «05 · Descartado»: esas no se listan como sueltas, porque lo que se ha
    dejado fuera de momento no va en ningún recorrido."""
    nodos, descartadas = {}, set()
    for pagina in PAGINAS:
        out = subprocess.run(
            # Sin --limit, find se queda en 100 resultados, y cuenta también las instancias de dentro
            # de cada pantalla: con más de una docena de pantallas se perdían.
            ["openpencil", "find", FIG, "--page", pagina, "--type", "INSTANCE", "--json",
             "--limit", "1000000"],
            check=True, capture_output=True, text=True).stdout
        encontrados = json.loads(out[out.index("["):]) if "[" in out else []
        for n in encontrados:
            if not n["name"].startswith(PREFIJO):
                continue
            nombre = n["name"][len(PREFIJO):]
            nodos[nombre] = n["id"]
            if pagina == "05 · Descartado":
                descartadas.add(nombre)
    return nodos, descartadas


def exportar(nodos):
    """Las imágenes de cada pantalla (miniatura a 0,5 y pantalla a 1).

    Se cargan todas de una vez con vistas_de_una_vez.mjs (el .fig se lee una sola vez y sin
    ventana); `openpencil export --node` por pantalla tarda unas 15 veces más, porque cada llamada
    vuelve a cargar el .fig. Si el rápido falla, se usa el lento."""
    for sub in ("miniaturas", "pantallas"):
        shutil.rmtree(os.path.join(VISTAS, sub), ignore_errors=True)
        os.makedirs(os.path.join(VISTAS, sub))
    lista = [{"id": nodo,
              "miniatura": os.path.join(VISTAS, "miniaturas", slug(nombre) + ".png"),
              "pantalla": os.path.join(VISTAS, "pantallas", slug(nombre) + ".png")}
             for nombre, nodo in nodos.items()]
    if exportar_de_una_vez(lista):
        return
    for it in lista:
        for clave, escala in (("miniatura", "0.5"), ("pantalla", "1")):
            subprocess.run(["openpencil", "export", FIG, "--node", it["id"], "-s", escala, "-o", it[clave]],
                           check=True, capture_output=True)


def exportar_de_una_vez(lista):
    """True si vistas_de_una_vez.mjs ha sacado todas las imágenes."""
    cli = shutil.which("openpencil")
    if not cli:
        return False
    modulos = os.path.join(os.path.dirname(os.path.dirname(os.path.realpath(cli))), "node_modules")
    with tempfile.TemporaryDirectory() as tmp:
        os.symlink(modulos, os.path.join(tmp, "node_modules"))
        shutil.copy(os.path.join(os.path.dirname(__file__), "vistas_de_una_vez.mjs"), tmp)
        ruta = os.path.join(tmp, "lista.json")
        json.dump(lista, open(ruta, "w"))
        r = subprocess.run(["nice", "-n", "10", "node", "vistas_de_una_vez.mjs", FIG, ruta],
                           cwd=tmp, capture_output=True, text=True, timeout=1800)
    if r.returncode != 0:
        print("aviso: el exportador rápido ha fallado; vuelvo a una pantalla por llamada\n"
              + r.stderr[-500:], file=sys.stderr)
    return r.returncode == 0


def markdown(flujos, nodos, sueltas, pendientes):
    l = ["# El prototipo pantalla a pantalla", "",
         "Lo genera `make diseno-vistas` desde `design/ui.fig` y `design/flujos.json`; no lo edites a",
         "mano. Para recorrerlo con las flechas, abre [`flujo.html`](flujo.html) en el navegador.", ""]
    for f in flujos:
        l.append(f"- [{f['titulo']}](#{slug(f['titulo'])})")
    descartado_abierto = False
    for f in flujos:
        # Lo que se ha dejado fuera de momento va al final, bajo su propio título y sin número.
        if f.get("descartado"):
            if not descartado_abierto:
                l += ["", "## Descartado de momento"]
                descartado_abierto = True
            titulo = "### "
        else:
            titulo = "## "
        l += ["", titulo + f["titulo"], ""]
        if f.get("descripcion"):
            l += [f["descripcion"], ""]
        for i, p in enumerate(f["pasos"], 1):
            img = f"vistas/miniaturas/{slug(p['pantalla'])}.png"
            grande = f"vistas/pantallas/{slug(p['pantalla'])}.png"
            l += [f"**{i}. {p['pantalla']}** — {p['accion']}", "",
                  f"[![{p['pantalla']}]({img})]({grande})", ""]
    if pendientes:
        l += ["", "## Recorridos pendientes", ""]
        for f, faltan in pendientes:
            l.append(f"- **{f['titulo']}**: faltan {', '.join(faltan)}")
    if sueltas:
        l += ["", "## Pantallas que no están en ningún recorrido", ""]
        for n in sueltas:
            l += [f"**{n}**", "", f"[![{n}](vistas/miniaturas/{slug(n)}.png)](vistas/pantallas/{slug(n)}.png)", ""]
    return "\n".join(l).rstrip() + "\n"


def visor(flujos, nodos, sueltas):
    datos = {
        "flujos": [{"titulo": f["titulo"], "descripcion": f.get("descripcion", ""),
                    "pasos": [{"pantalla": p["pantalla"], "accion": p["accion"], "img": slug(p["pantalla"])}
                              for p in f["pasos"]]} for f in flujos],
        "todas": [{"pantalla": n, "img": slug(n)} for n in sorted(nodos)],
    }
    return PLANTILLA.replace("__DATOS__", json.dumps(datos, ensure_ascii=False).replace("</", "<\\/"))


PLANTILLA = """<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>CuentasDeCasa · El prototipo pantalla a pantalla</title>
<!-- Lo genera make diseno-vistas: no lo edites a mano. -->
<style>
  :root { color-scheme: light dark; --acento: #0F766E; --borde: #8A979255; font-family: Inter, system-ui, sans-serif; }
  body { margin: 0; display: grid; grid-template-columns: 280px 1fr; min-height: 100vh; }
  nav { border-right: 1px solid var(--borde); padding: 16px; overflow: auto; }
  nav h1 { font-size: 16px; margin: 0 0 12px; }
  nav button { display: block; width: 100%; text-align: left; padding: 10px 12px; margin-bottom: 4px;
    border: 1px solid transparent; border-radius: 8px; background: none; font: inherit; color: inherit; cursor: pointer; }
  nav button[aria-current="true"] { border-color: var(--acento); font-weight: 600; }
  main { padding: 24px; display: flex; flex-direction: column; gap: 16px; min-width: 0; }
  .paso { display: flex; gap: 24px; align-items: flex-start; flex-wrap: wrap; }
  .paso img { width: 390px; max-width: 100%; border: 1px solid var(--borde); border-radius: 16px; }
  .texto h2 { margin: 0 0 4px; font-size: 22px; }
  .texto p { margin: 0 0 16px; max-width: 40ch; line-height: 1.5; }
  .controles button { padding: 10px 16px; border-radius: 8px; border: 1px solid var(--acento); background: none;
    color: inherit; font: inherit; cursor: pointer; margin-right: 8px; }
  .controles button:disabled { opacity: .4; cursor: default; }
  .tira { display: flex; gap: 8px; overflow-x: auto; padding-bottom: 8px; }
  .tira button { border: 2px solid transparent; border-radius: 10px; padding: 0; background: none; cursor: pointer; }
  .tira button[aria-current="true"] { border-color: var(--acento); }
  .tira img { width: 98px; display: block; border-radius: 8px; }
  .rejilla { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 16px; }
  .rejilla figure { margin: 0; } .rejilla img { width: 100%; border: 1px solid var(--borde); border-radius: 12px; }
  .rejilla figcaption { font-size: 14px; margin-top: 4px; }
  :focus-visible { outline: 2px solid var(--acento); outline-offset: 2px; }
</style>
</head>
<body>
<nav aria-label="Recorridos"><h1>El prototipo pantalla a pantalla</h1><div id="lista"></div></nav>
<main id="principal"></main>
<script>
const DATOS = __DATOS__;
let flujo = 0, paso = 0;
const lista = document.getElementById("lista"), principal = document.getElementById("principal");
const img = (n, sub) => `vistas/${sub}/${n}.png`;
function pintarLista() {
  lista.innerHTML = "";
  DATOS.flujos.forEach((f, i) => lista.append(boton(f.titulo, flujo === i, () => { flujo = i; paso = 0; pintar(); })));
  lista.append(boton("Todas las pantallas", flujo === -1, () => { flujo = -1; pintar(); }));
}
function boton(texto, actual, alPulsar) {
  const b = document.createElement("button"); b.textContent = texto;
  b.setAttribute("aria-current", actual ? "true" : "false"); b.onclick = alPulsar; return b;
}
function pintar() {
  pintarLista();
  if (flujo === -1) {
    principal.innerHTML = `<h2>Todas las pantallas</h2><div class="rejilla">${DATOS.todas.map((p) =>
      `<figure><a href="${img(p.img, "pantallas")}"><img src="${img(p.img, "miniaturas")}" alt="${p.pantalla}"></a><figcaption>${p.pantalla}</figcaption></figure>`).join("")}</div>`;
    return;
  }
  const f = DATOS.flujos[flujo], p = f.pasos[paso];
  principal.innerHTML = `
    <div class="paso">
      <img src="${img(p.img, "pantallas")}" alt="${p.pantalla}">
      <div class="texto">
        <p>${f.titulo} · paso ${paso + 1} de ${f.pasos.length}</p>
        <h2>${p.pantalla}</h2><p>${p.accion}</p>
        <div class="controles">
          <button id="ant" ${paso === 0 ? "disabled" : ""}>← Anterior</button>
          <button id="sig" ${paso === f.pasos.length - 1 ? "disabled" : ""}>Siguiente →</button>
        </div>
      </div>
    </div>
    <div class="tira" aria-label="Pasos">${f.pasos.map((q, i) =>
      `<button data-i="${i}" aria-current="${i === paso}" title="${q.pantalla}"><img src="${img(q.img, "miniaturas")}" alt="${i + 1}. ${q.pantalla}"></button>`).join("")}</div>`;
  document.getElementById("ant").onclick = () => mover(-1);
  document.getElementById("sig").onclick = () => mover(1);
  principal.querySelectorAll(".tira button").forEach((b) => b.onclick = () => { paso = +b.dataset.i; pintar(); });
}
function mover(d) {
  if (flujo < 0) return;
  const n = DATOS.flujos[flujo].pasos.length;
  paso = Math.min(n - 1, Math.max(0, paso + d)); pintar();
}
document.addEventListener("keydown", (e) => { if (e.key === "ArrowRight") mover(1); if (e.key === "ArrowLeft") mover(-1); });
pintar();
</script>
</body>
</html>
"""


def main():
    flujos = json.load(open(os.path.join(ROOT, "design", "flujos.json")))["flujos"]
    nodos, descartadas = pantallas()
    estricto = "--estricto" in sys.argv
    tareas = set(sys.argv[sys.argv.index("--estricto") + 1:]) if estricto else set()
    completos, pendientes = [], []
    for f in flujos:
        faltan = sorted({p["pantalla"] for p in f["pasos"]} - set(nodos))
        (pendientes.append((f, faltan)) if faltan else completos.append(f))
    exigidos = [(f, x) for f, x in pendientes if "tarea" not in f or f["tarea"] in tareas]
    if exigidos and estricto:
        print("✗ los recorridos nombran pantallas que no existen: "
              + "; ".join(f"{f['titulo']}: {', '.join(x)}" for f, x in exigidos))
        return 1
    # Lo que se ha dejado fuera de momento va al final y sin número.
    flujos = ([f for f in completos if not f.get("descartado")]
              + [f for f in completos if f.get("descartado")])
    usadas = {p["pantalla"] for f in flujos for p in f["pasos"]}
    # Las pantallas de «05 · Descartado» no se listan como sueltas: lo que se ha dejado
    # fuera de momento no va en ningún recorrido, pero tampoco es una pantalla perdida.
    sueltas = sorted(n for n in nodos
                     if n not in usadas and not n.startswith("Muestra de ") and n not in descartadas)
    exportar(nodos)
    open(os.path.join(ROOT, "design", "FLUJO.md"), "w").write(markdown(flujos, nodos, sueltas, pendientes))
    open(os.path.join(ROOT, "design", "flujo.html"), "w").write(visor(flujos, nodos, sueltas))
    print(f"✓ {len(nodos)} pantallas, {len(flujos)} recorridos"
          + (f" · {len(pendientes)} pendientes" if pendientes else "")
          + (f" · sin recorrido: {', '.join(sueltas)}" if sueltas else ""))
    return 0


if __name__ == "__main__":
    sys.exit(main())

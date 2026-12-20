#!/usr/bin/env python3
"""Vuelca a React las pantallas que OpenDesign ha regenerado.

Por cada **flujo** del prototipo llama a la CLI de OpenCode en el repo —que
tiene el MCP de OpenDesign configurado— y le pide que ajuste el componente
React que implementa esas pantallas para que coincidan con el diseño.

La unidad es el flujo y no la pantalla porque el agente tiene que leer el repo
entero de todas formas: agrupar ahorra horas.

    python3 design/opendesign/scripts/volcar-a-react.py --dry-run
    python3 design/opendesign/scripts/volcar-a-react.py --flujo "1 · Registro"
    python3 design/opendesign/scripts/volcar-a-react.py            # todos

Trabaja en la rama `od/regeneracion` y deja un commit por flujo, para que se
pueda revisar flujo a flujo.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import subprocess
import sys
import time
import unicodedata
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
DASHBOARD = "http://127.0.0.1:7456"
PROJECT = "cuentas-de-casa-cff0"
RAMA = "od/regeneracion"
LOG = ROOT / "design" / "opendesign" / "logs" / "volcar.log"
CLI = str(Path.home() / ".opencode" / "bin" / "opencode")
TIMEOUT = 60 * 50


def slug(texto: str) -> str:
    texto = unicodedata.normalize("NFKD", texto).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", texto.lower()).strip("-")


def log(registro: dict) -> None:
    registro["ts"] = time.strftime("%Y-%m-%d %H:%M:%S")
    with LOG.open("a", encoding="utf-8") as fh:
        fh.write(json.dumps(registro, ensure_ascii=False) + "\n")
    print(f"[{registro['ts']}] {registro.get('event')} {registro.get('detalle', '')}", flush=True)


def git(*args: str) -> str:
    return subprocess.run(["git", *args], cwd=ROOT, capture_output=True, text=True,
                          check=False).stdout.strip()


def existe_artefacto(sl: str) -> bool:
    try:
        with urllib.request.urlopen(
            f"{DASHBOARD}/api/projects/{PROJECT}/files/{sl}.html", timeout=20
        ) as r:
            return r.status == 200
    except Exception:
        return False


def tiene_variantes(sl: str) -> bool:
    """¿El artefacto tiene ya las variantes de tablet y escritorio?

    Exportar a React antes de que el diseño sepa cómo es en ancho grande sale
    corto, así que una pantalla sin variantes no se porta todavía.
    """
    try:
        with urllib.request.urlopen(
            f"{DASHBOARD}/api/projects/{PROJECT}/files/{sl}.html", timeout=30
        ) as r:
            html = r.read().decode("utf-8", "replace")
    except Exception:
        return False
    return 'data-od-ancho="768"' in html and 'data-od-ancho="1440"' in html


def flujos() -> list[tuple[str, list[str]]]:
    datos = json.loads((ROOT / "design" / "opendesign" / "recorridos.json").read_text(encoding="utf-8"))
    pngs = {p[:-4] for p in os.listdir(ROOT / "design" / "opendesign" / "referencia")}
    salida: list[tuple[str, list[str]]] = []
    vistos: set[str] = set()
    for flujo in datos["flujos"]:
        pantallas = []
        for paso in flujo["pasos"]:
            sl = slug(paso["pantalla"])
            if sl in pngs and sl not in vistos:
                vistos.add(sl)
                pantallas.append(sl)
        if pantallas:
            salida.append((flujo["titulo"], pantallas))
    sueltas = sorted(pngs - vistos - {p for p in pngs if p.startswith("muestra-de-")})
    if sueltas:
        salida.append(("Pantallas sueltas", sueltas))
    return salida


def prompt_de(titulo: str, pantallas: list[str]) -> str:
    lista = "\n".join(f"  - `{sl}.html`" for sl in pantallas)
    return f"""Ajusta al diseño de OpenDesign las pantallas del flujo «{titulo}» de Cuentas de Casa.

Pasos:
1. Lee estos artefactos del proyecto OpenDesign «Cuentas de Casa» con las herramientas MCP `open-design`
   (`get_artifact` con project "cuentas-de-casa-cff0" y entry "<archivo>.html"; `get_file` si necesitas más):
{lista}
   Son el diseño de referencia, ya con los tokens de la app.
2. Localiza el componente React que implementa esas pantallas en `app/src/pantallas/` (busca por lo que
   se ve: la cabecera, el título, los botones). Si alguna pantalla aún no existe en la app, no la crees:
   dilo y sigue con las que sí.
3. Ajusta esos componentes para que coincidan con el diseño: misma jerarquía, mismos textos, mismos
   estados, mismos tokens. Si ya coinciden, no los toques.

Reglas del repo (manda `.opencode/skills/cdc-frontend/SKILL.md`):
- Los cuatro estados siempre: cargando, vacío, error y listo.
- Colores, espacios, radios y tipografía: los tokens de `app/src/estilos/tokens.css`, con su nombre
  (`--bg-base`, `--accent`…). Nada de valores a mano.
- Los componentes con el mismo nombre y las mismas variantes que en el prototipo.
- Textos literales del prototipo; los errores, del núcleo.
- Nada de `fetch` en el componente: la interfaz solo habla con `core/`.
- Nada de HTML de datos (`innerHTML` y similares).
- Accesibilidad: `.opencode/skills/cdc-accesibilidad/SKILL.md`.

Límites (importantes):
- Los artefactos llevan al final una barra de navegación del prototipo (índice · anterior ·
  siguiente): es andamiaje para recorrer el prototipo, **no reproduzcas esa barra** en el componente.
- NO cambies `app/src/estilos/tokens.css` ni `app/src/i18n/`: si un token o un texto no cuadran, ajusta
  el componente y anótalo en tu respuesta final en vez de tocar los tokens o los textos globales.
- NO toques el núcleo (`core/`), las pruebas, la configuración ni el diseño del prototipo.
- Trabaja solo en los componentes de las pantallas de este flujo."""


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--flujo", default="", help="solo un flujo (por título)")
    ap.add_argument("--modelo", default="minimax/MiniMax-M3.1-Flash")
    args = ap.parse_args()

    lista = flujos()
    if args.flujo:
        lista = [(t, p) for t, p in lista if args.flujo in t]
    print(f"{len(lista)} flujos · rama {RAMA} · modelo {args.modelo}")

    if git("branch", "--show-current") != RAMA:
        git("checkout", "-b", RAMA)
        log({"event": "rama", "detalle": RAMA})

    for titulo, pantallas in lista:
        # El agente a veces junta varios estados en un solo archivo: se usa lo
        # que haya y se sigue. Solo se salta el flujo si no hay nada.
        disponibles = [sl for sl in pantallas if existe_artefacto(sl)]
        faltan = [sl for sl in pantallas if sl not in disponibles]
        if not disponibles:
            log({"event": "sin_artefacto", "detalle": f"{titulo}: {faltan}"})
            continue
        if faltan:
            log({"event": "artefactos_parciales", "detalle": f"{titulo}: faltan {faltan}"})
        # Solo se portan las pantallas que ya tienen el diseño responsive.
        listas = [sl for sl in disponibles if tiene_variantes(sl)]
        sin_variantes = [sl for sl in disponibles if sl not in listas]
        if sin_variantes:
            log({"event": "sin_variantes", "detalle": f"{titulo}: {sin_variantes}"})
        if not listas:
            continue
        if args.dry_run:
            log({"event": "dry-run", "detalle": f"{titulo} -> {listas}"})
            continue
        antes = git("status", "--porcelain")
        comando = [CLI, "run", "--auto", "--model", args.modelo, prompt_de(titulo, listas)]
        inicio = time.time()
        try:
            proc = subprocess.run(comando, cwd=ROOT, capture_output=True, text=True,
                                  timeout=TIMEOUT)
        except subprocess.TimeoutExpired:
            log({"event": "timeout", "detalle": titulo})
            continue
        duracion = int(time.time() - inicio)
        if proc.returncode != 0:
            log({"event": "error", "detalle": f"{titulo}: {proc.stderr[-300:]}"})
            continue
        if git("status", "--porcelain") == antes:
            log({"event": "sin_cambios", "detalle": f"{titulo} ({duracion}s)"})
            continue
        git("add", "-A")
        git("commit", "-m", f"od: flujo «{titulo}» ajustado al diseño de OpenDesign")
        log({"event": "commiteado", "detalle": f"{titulo} ({duracion}s)"})

    return 0


if __name__ == "__main__":
    sys.exit(main())

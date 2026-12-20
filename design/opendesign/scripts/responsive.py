#!/usr/bin/env python3
"""Genera en OpenDesign las variantes de tablet y escritorio de las pantallas.

Por cada pantalla pide un artefacto con **las tres variantes** (390, 768 y 1440),
marcadas con `data-od-ancho`. La de 390 es la que ya hay; la de tablet y la de
escritorio son las nuevas.

    python3 design/opendesign/scripts/responsive.py --dry-run
    python3 design/opendesign/scripts/responsive.py --limite 2
    python3 design/opendesign/scripts/responsive.py --pantalla este-mes

Lo usa la épica RD (el diseño en tablet y escritorio) y su comprobación es
`bash design/opendesign/scripts/ancho.sh <slug>…`.
"""

from __future__ import annotations

import argparse
import importlib.util
import json
import sys
import time
import uuid
from pathlib import Path

# El módulo del generador tiene guiones en el nombre: se carga por su ruta.
_ESPEC = importlib.util.spec_from_file_location(
    "regenerar_pantallas", Path(__file__).resolve().parent / "regenerar-pantallas.py"
)
_mod = importlib.util.module_from_spec(_ESPEC)
sys.modules["regenerar_pantallas"] = _mod
_ESPEC.loader.exec_module(_mod)
Mcp, log, ROOT = _mod.Mcp, _mod.log, _mod.ROOT

PROYECTO = "cuentas-de-casa-cff0"
LOG = ROOT / "design" / "opendesign" / "logs" / "responsive.log"

REGLAS = """Reglas (manda DECISIONES.md y DESIGN.md sobre cualquier otro criterio):

**El archivo es solo el diseño.** Nada de texto que describa las variantes (nada de «Variante de
390 px (móvil)» ni explicaciones): solo el diseño, como en la variante de 390.

**La variante de 390 px no se toca**: es la referencia y se queda como está.

**La de 768 px (tablet)**:
- La columna mide `--ancho-columna-tablet` (720px), **centrada**, con 24px de margen lateral.
- Las **listas largas** (más de seis filas) van en **dos columnas**; las cortas, en una.
- El diálogo mide 420px y va centrado.
- La barra de pestañas **sigue abajo** (es lo que se usa con el pulgar).

**La de 1440 px (escritorio)**:
- La columna mide `--ancho-columna-escritorio` (960px).
- **La barra de pestañas pasa a barra lateral a la izquierda** (`--ancho-barra-lateral`: 240px), con
  las pestañas **en vertical** y el mismo orden y las mismas etiquetas; el contenido se queda a su
  derecha. El botón flotante «+» sube arriba a la derecha de la barra lateral.
- Las listas van en dos columnas.
- El diálogo mide 480px y va centrado.

**En los tres anchos**:
- Todo con los tokens de `tokens.css` (pega su bloque `:root` tal cual). Si hace falta una medida
  nueva, **token nuevo** en `tokens.css`, nunca un valor suelto.
- Sin JS, sin fuentes externas; un solo archivo por pantalla.
- Los cuatro estados en cada variante; foco visible; nada solo por color; 44 px de área pulsable.
- Nada se desborda a 320 px, ni con la letra al 200 %: lo que no cabe baja de línea o se esconde.
- El dinero como `1.234,56 €`; en español.
- **La columna se estira; el contenido no**: las filas de lista siguen con su alto (`--alto-fila`) y
  los textos con su medida.
"""


def pantallas() -> list[tuple[str, str]]:
    recorridos = json.loads((ROOT / "design" / "opendesign" / "recorridos.json").read_text(encoding="utf-8"))
    referencia = {p[:-4] for p in __import__("os").listdir(ROOT / "design" / "opendesign" / "referencia" / "pantallas")}
    vistos: set[str] = set()
    salida: list[tuple[str, str]] = []
    for recorrido in recorridos["flujos"]:
        for paso in recorrido["pasos"]:
            import re
            import unicodedata

            texto = unicodedata.normalize("NFKD", paso["pantalla"]).encode("ascii", "ignore").decode()
            slug = re.sub(r"[^a-z0-9]+", "-", texto.lower()).strip("-")
            if slug in referencia and slug not in vistos:
                vistos.add(slug)
                salida.append((paso["pantalla"], slug))
    return salida


def prompt_de(nombre: str, sl: str) -> str:
    return f"""Añade a esta pantalla las variantes de tablet y de escritorio.

Esta pantalla es «{nombre}». Su artefacto está en la raíz del proyecto: `{sl}.html`.

Contexto (léelo antes):
- `pantallas/{sl}.png`: la referencia de cómo se ve hoy (390 px).
- `tokens.css`: los tokens. `DESIGN.md`: la marca y sus reglas (incluida la sección de anchos, si ya
  está escrita). `DECISIONES.md`: las decisiones.
- `catalogo.html`: las otras pantallas, para que el ancho grande sea coherente en todas.

{REGLAS}"""


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--limite", type=int, default=0)
    ap.add_argument("--pantalla", default="")
    args = ap.parse_args()

    lista = pantallas()
    if args.pantalla:
        lista = [(n, s) for n, s in lista if s == args.pantalla]
    if args.limite:
        lista = lista[:args.limite]
    print(f"{len(lista)} pantallas · proyecto {PROYECTO}")

    mcp = Mcp()
    try:
        for nombre, sl in lista:
            if args.dry_run:
                log({"event": "dry-run", "detalle": f"{nombre} ({sl})"})
                continue
            res = mcp.tool("start_run", {
                "project": PROYECTO,
                "prompt": prompt_de(nombre, sl),
                "requestId": str(uuid.uuid4()),
                "skill": "web-artifacts-builder",
            })
            run_id = res.get("runId")
            log({"event": "lanzado", "detalle": f"{sl}", "runId": run_id})
            if not run_id:
                continue
            while True:
                time.sleep(45)
                r = mcp.tool("get_run", {"runId": run_id})
                estado = r.get("status")
                if estado in ("succeeded", "failed", "canceled"):
                    log({"event": estado, "detalle": sl, "error": r.get("error")})
                    break
    finally:
        mcp.close()
    return 0


if __name__ == "__main__":
    sys.exit(main())

#!/usr/bin/env python3
"""El pipeline completo, flujo a flujo.

Por cada recorrido del prototipo:

1. **El diseño responsive**: una generación en OpenDesign que añade las
   variantes de tablet (768) y escritorio (1440) a las pantallas del recorrido.
2. **El volcado a React**: la CLI de OpenCode ajusta los componentes de React
   de ese recorrido con ese diseño (un commit por flujo).

Se hace en ese orden porque exportar una interfaz antes de que el diseño sepa
cómo es en ancho grande sale corto.

    python3 design/opendesign/scripts/pipeline.py --dry-run
    python3 design/opendesign/scripts/pipeline.py --limite 2
    python3 design/opendesign/scripts/pipeline.py --desde "5 · Crear una casa"
"""

from __future__ import annotations

import argparse
import importlib.util
import json
import os
import re
import subprocess
import sys
import time
import unicodedata
import uuid
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[3]
LOG = RAIZ / "design" / "opendesign" / "logs" / "pipeline.log"

# El módulo del generador tiene guiones en el nombre: se carga por su ruta.
_ESPEC = importlib.util.spec_from_file_location(
    "regenerar_pantallas", Path(__file__).resolve().parent / "regenerar-pantallas.py"
)
_mod = importlib.util.module_from_spec(_ESPEC)
sys.modules["regenerar_pantallas"] = _mod
_ESPEC.loader.exec_module(_mod)
Mcp, log = _mod.Mcp, _mod.log

PROYECTO = "cuentas-de-casa-cff0"


def slug(texto: str) -> str:
    texto = unicodedata.normalize("NFKD", texto).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", texto.lower()).strip("-")


def flujos() -> list[tuple[str, list[tuple[str, str]]]]:
    datos = json.loads((RAIZ / "design" / "opendesign" / "recorridos.json").read_text(encoding="utf-8"))
    referencia = {p[:-4] for p in os.listdir(RAIZ / "design" / "opendesign" / "referencia" / "pantallas")}
    vistos: set[str] = set()
    salida: list[tuple[str, list[tuple[str, str]]]] = []
    for flujo in datos["flujos"]:
        pantallas = []
        for paso in flujo["pasos"]:
            sl = slug(paso["pantalla"])
            if sl in referencia and sl not in vistos:
                vistos.add(sl)
                pantallas.append((paso["pantalla"], sl))
        if pantallas:
            salida.append((flujo["titulo"], pantallas))
    return salida


REGLAS = """Reglas (manda DECISIONES.md y DESIGN.md sobre cualquier otro criterio):

**El archivo es solo el diseño.** Nada de texto que describa las variantes (nada de «Variante de
390 px (móvil)» ni explicaciones): solo el diseño.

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


def prompt_de(titulo: str, pantallas: list[tuple[str, str]]) -> str:
    lineas = "\n".join(f"  - `{sl}.html`" for _, sl in pantallas)
    return f"""Añade a estas pantallas del recorrido «{titulo}» las variantes de tablet y de escritorio.

{lineas}

Contexto (léelo antes):
- Cada `<archivo>.html` es una pantalla con su variante de 390 px, sus estados y sus tokens.
- `pantallas/<slug>.png`: la referencia de cómo se ve hoy (390 px).
- `tokens.css`: los tokens. `DESIGN.md`: la marca y sus reglas (incluida la sección «Anchos tablet y
  escritorio», que es la que manda aquí). `DECISIONES.md`: las decisiones.
- `catalogo.html`: las otras pantallas, para que el ancho grande sea coherente en todas.

RELLENA

{REGLAS}"""


def sincronizar() -> None:
    """Saca la instancia viva de OpenDesign al repositorio."""
    subprocess.run(
        ["bash", str(RAIZ / "design" / "opendesign" / "scripts" / "sincronizar.sh")],
        cwd=RAIZ, capture_output=True, text=True,
    )


def responsive(mcp: Mcp, titulo: str, pantallas: list[tuple[str, str]]) -> bool:
    res = mcp.tool("start_run", {
        "project": PROYECTO,
        "prompt": prompt_de(titulo, pantallas),
        "requestId": str(uuid.uuid4()),
        "skill": "web-artifacts-builder",
    })
    run_id = res.get("runId")
    log({"event": "responsive_lanzado", "detalle": f"{titulo}", "runId": run_id,
         "pantallas": [s for _, s in pantallas]})
    if not run_id:
        return False
    while True:
        time.sleep(45)
        r = mcp.tool("get_run", {"runId": run_id})
        estado = r.get("status")
        if estado in ("succeeded", "failed", "canceled"):
            log({"event": f"responsive_{estado}", "detalle": titulo, "error": r.get("error")})
            return estado == "succeeded"
        log({"event": "responsive_corriendo", "detalle": f"{titulo} · {estado}"})


def react(titulo: str) -> bool:
    antes = subprocess.run(["git", "status", "--porcelain"], cwd=RAIZ, capture_output=True, text=True).stdout
    proc = subprocess.run(
        [sys.executable, str(RAIZ / "design" / "opendesign" / "scripts" / "volcar-a-react.py"),
         "--flujo", titulo],
        cwd=RAIZ, capture_output=True, text=True, timeout=60 * 60,
    )
    despues = subprocess.run(["git", "status", "--porcelain"], cwd=RAIZ, capture_output=True, text=True).stdout
    if proc.returncode != 0:
        log({"event": "react_error", "detalle": f"{titulo}: {proc.stderr[-200:]}"})
        return False
    if despues == antes:
        log({"event": "react_sin_cambios", "detalle": titulo})
        return True
    log({"event": "react_cambios", "detalle": titulo})
    return True


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--limite", type=int, default=0)
    ap.add_argument("--desde", default="")
    ap.add_argument("--sin-react", action="store_true", help="solo el diseño responsive")
    args = ap.parse_args()

    lista = flujos()
    if args.desde:
        i = next((n for n, (t, _) in enumerate(lista) if args.desde in t), 0)
        lista = lista[i:]
    if args.limite:
        lista = lista[:args.limite]
    print(f"{len(lista)} flujos · proyecto {PROYECTO}")

    mcp = Mcp()
    try:
        for titulo, pantallas in lista:
            log({"event": "flujo", "detalle": f"{titulo} → {[s for _, s in pantallas]}"})
            if not args.dry_run:
                if not responsive(mcp, titulo, pantallas):
                    log({"event": "flujo_saltado", "detalle": titulo})
                    continue
                sincronizar()
            if args.dry_run or args.sin_react:
                continue
            react(titulo)
    finally:
        mcp.close()
    return 0


if __name__ == "__main__":
    sys.exit(main())

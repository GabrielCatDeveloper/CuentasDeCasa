#!/usr/bin/env python3
"""Hace navegable el prototipo de OpenDesign: índice + enlaces entre pantallas.

Por cada pantalla generada añade al final una barra de navegación (anterior ·
índice · siguiente, con el nombre de cada una) y crea `indice.html` con la
rejilla de todas las pantallas: la miniatura del prototipo original y un enlace
al artefacto generado.

Es HTML puro (enlaces `<a href>`), sin JavaScript: el prototipo se recorre con
los clics, como en Figma.

    python3 design/opendesign/scripts/navegacion.py --dry-run
    python3 design/opendesign/scripts/navegacion.py
"""

from __future__ import annotations

import argparse
import json
import os
import re
import subprocess
import sys
import threading
import time
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
PROJECT = "cuentas-de-casa-cff0"
LOG = ROOT / "design" / "opendesign" / "logs" / "navegacion.log"

ESTILO = """
<style data-od-nav>
  .od-nav { margin: 24px auto 48px; max-width: 390px; display: flex; gap: 8px;
            align-items: center; justify-content: space-between; font-family: Inter, system-ui, sans-serif; }
  .od-nav a { font-size: 12px; font-weight: 500; color: var(--text-secondary, #4A5652);
              text-decoration: none; border: 1px solid var(--border-subtle, #DDE3E0);
              border-radius: 9999px; padding: 6px 10px; background: var(--bg-surface, #fff); }
  .od-nav a:hover { border-color: var(--accent, #0F766E); color: var(--accent, #0F766E); }
  .od-nav .od-nav__indice { color: var(--accent, #0F766E); border-color: var(--accent, #0F766E); }
  .od-nav .od-nav__hueco { flex: 1; text-align: center; font-size: 11px; color: var(--text-secondary, #4A5652); }
</style>
"""


def slug(texto: str) -> str:
    texto = unicodedata.normalize("NFKD", texto).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", texto.lower()).strip("-")


def log(registro: dict) -> None:
    registro["ts"] = time.strftime("%Y-%m-%d %H:%M:%S")
    with LOG.open("a", encoding="utf-8") as fh:
        fh.write(json.dumps(registro, ensure_ascii=False) + "\n")
    print(f"[{registro['ts']}] {registro.get('event')} {registro.get('detalle', '')}", flush=True)


def pantalla_existe(sl: str) -> bool:
    return (ROOT / "design" / "opendesign" / "referencia" / "pantallas" / f"{sl}.png").exists()


def quitar_barra(contenido: str) -> str:
    return re.sub(r'<div data-od-nav>.*?</div>\s*', "", contenido, flags=re.S)


def insertar_barra(contenido: str, nombre: str, anterior: str | None, siguiente: str | None) -> str:
    contenido = quitar_barra(contenido)
    izq = (f'<a href="{anterior}.html">← {anterior.replace("-", " ")}</a>' if anterior
           else '<span class="od-nav__hueco"></span>')
    der = (f'<a href="{siguiente}.html">{siguiente.replace("-", " ")} →</a>' if siguiente
           else '<span class="od-nav__hueco"></span>')
    barra = (
        f'{ESTILO}<div data-od-nav>{izq}'
        f'<a class="od-nav__indice" href="indice.html">Índice</a>'
        f'<span class="od-nav__hueco">{nombre}</span>{der}</div>'
    )
    if "</body>" in contenido:
        return contenido.replace("</body>", barra + "</body>", 1)
    return contenido + barra


def indice_html(pantallas: list[tuple[str, str]]) -> str:
    tarjetas = []
    for nombre, sl in pantallas:
        miniatura = (f'<img src="pantallas/{sl}.png" alt="{nombre}" loading="lazy">'
                     if pantalla_existe(sl) else
                     f'<div class="od-sin-miniatura">{nombre}</div>')
        tarjetas.append(
            f'    <a class="tarjeta" href="{sl}.html">\n'
            f'      <div class="marco">{miniatura}</div>\n'
            f'      <span class="nombre">{nombre}</span>\n'
            f'      <span class="slug">{sl}.html</span>\n'
            f'    </a>'
        )
    cuerpo = "\n".join(tarjetas)
    return f"""<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Cuentas de Casa — índice de pantallas</title>
<style>
  body {{ margin:0; padding:24px 16px 64px; background:var(--bg-base,#F7F8F7);
         color:var(--text-primary,#121816); font-family:Inter, system-ui, sans-serif; }}
  h1 {{ font-size:24px; margin:0 0 4px; }}
  p {{ color:var(--text-secondary,#4A5652); font-size:14px; margin:0 0 24px; }}
  .rejilla {{ display:grid; grid-template-columns:repeat(auto-fill,minmax(190px,1fr)); gap:16px; }}
  .tarjeta {{ display:block; text-decoration:none; color:inherit; background:var(--bg-surface,#fff);
              border:1px solid var(--border-subtle,#DDE3E0); border-radius:16px; overflow:hidden; }}
  .tarjeta:hover {{ border-color:var(--accent,#0F766E); }}
  .marco {{ background:var(--bg-inset,#EEF1EF); padding:10px; }}
  .marco img {{ width:100%; display:block; border-radius:10px; }}
  .od-sin-miniatura {{ padding:24px 8px; text-align:center; font-size:12px; color:#4A5652; }}
  .nombre {{ display:block; padding:8px 10px 0; font-size:13px; font-weight:600; }}
  .slug {{ display:block; padding:2px 10px 10px; font-size:11px; color:#8A9792; }}
</style>
</head>
<body>
  <h1>Cuentas de Casa · índice de pantallas</h1>
  <p>{len(pantallas)} pantallas. La miniatura es el prototipo original; el enlace abre la pantalla
     regenerada en OpenDesign. Pincha para recorrerla.</p>
  <div class="rejilla">
{cuerpo}
  </div>
</body>
</html>
"""


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()

    flujos = json.loads((ROOT / "design" / "opendesign" / "recorridos.json").read_text(encoding="utf-8"))
    pngs = {p[:-4] for p in os.listdir(ROOT / "design" / "opendesign" / "referencia" / "pantallas")}

    orden: list[tuple[str, str]] = []          # (nombre, slug) en orden de lectura
    vecinos: dict[str, tuple[str | None, str | None]] = {}
    for flujo in flujos["flujos"]:
        pantallas = []
        for paso in flujo["pasos"]:
            sl = slug(paso["pantalla"])
            if sl in pngs and sl not in {s for _, s in orden}:
                pantallas.append((paso["pantalla"], sl))
        for i, (nombre, sl) in enumerate(pantallas):
            orden.append((nombre, sl))
            vecinos[sl] = (
                pantallas[i - 1][1] if i > 0 else None,
                pantallas[i + 1][1] if i + 1 < len(pantallas) else None,
            )
    sueltas = sorted(pngs - {s for _, s in orden} - {p for p in pngs if p.startswith("muestra-de-")})
    for sl in sueltas:
        nombre = sl.replace("-", " ").capitalize()
        orden.append((nombre, sl))
        vecinos[sl] = (None, None)

    # Escribe con la CLI del contenedor: los archivos van al directorio del
    # proyecto, que es donde el daemon los indexa.
    def escribir(ruta: str, contenido: str) -> None:
        subprocess.run(
            ["docker", "exec", "-i", "-u", "1001", "open-design",
             "sh", "-c", f"cat > /app/.od/projects/{PROJECT}/{ruta}"],
            input=contenido, text=True, check=True,
        )

    cambios = 0
    for nombre, sl in orden:
        ruta = f"/app/.od/projects/{PROJECT}/{sl}.html"
        try:
            actual = subprocess.run(
                ["docker", "exec", "open-design", "cat", ruta],
                capture_output=True, text=True, check=True,
            ).stdout
        except subprocess.CalledProcessError:
            log({"event": "sin_artefacto", "detalle": sl})
            continue
        anterior, siguiente = vecinos.get(sl, (None, None))
        nuevo = insertar_barra(actual, nombre, anterior, siguiente)
        if nuevo != actual:
            if args.dry_run:
                log({"event": "dry-run", "detalle": f"{sl} (← {anterior or '—'} · → {siguiente or '—'})"})
                continue
            escribir(f"{sl}.html", nuevo)
            cambios += 1
            log({"event": "barra", "detalle": f"{sl} (← {anterior or '—'} · → {siguiente or '—'})"})

    if args.dry_run:
        log({"event": "dry-run", "detalle": f"indice.html con {len(orden)} pantallas"})
        return 0

    escribir("indice.html", indice_html(orden))
    log({"event": "indice", "detalle": f"{len(orden)} pantallas · {cambios} con barra"})
    return 0


if __name__ == "__main__":
    sys.exit(main())

#!/usr/bin/env python3
"""Regenera las pantallas del prototipo de Cuentas de Casa dentro de OpenDesign.

Habla MCP con el daemon de OpenDesign por stdio (el mismo servidor que usa
OpenCode), pide una generación por grupo de pantallas y espera a que termine.

    python3 design/opendesign/scripts/regenerar-pantallas.py --dry-run
    python3 design/opendesign/scripts/regenerar-pantallas.py --limite 2
    python3 design/opendesign/scripts/regenerar-pantallas.py --paralelo 2

Es idempotente: si la pantalla ya tiene su HTML en el proyecto, se salta.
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
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
DASHBOARD = "http://127.0.0.1:7456"
PROJECT = "cuentas-de-casa-cff0"
LOG = ROOT / "design" / "opendesign" / "logs" / "regenerar.log"

REGLAS = """Reglas (manda DECISIONES.md y tokens.css sobre cualquier otro criterio):
- Pega el bloque `:root` de `tokens.css` tal cual en el primer `<style>` y resuelve todo con `var(--*)`.
- Un archivo por pantalla, autocontenido (HTML + CSS en línea), sin JS, sin fuentes externas.
- 390 px de ancho, en español, con los estados que tenga la pantalla (vacío, cargando, error, deshabilitado) y el foco visible.
- El dinero con el formato de la app: `1.234,56 €`.
- Los estados del dinero con icono + texto + color; nada se distingue solo por color.
- Móvil primero, separación por línea o superficie (nada de sombras como separador).
- Lee `DECISIONES.md` antes de empezar: esas decisiones son la ley.
- Mira `catalogo.html` y `pantallas/` para el estilo del resto de pantallas.

Cómo trabajar (para no perder el tiempo):
- No leas `figma/tree.json` entero: es enorme. Usa `figma/DESIGN-context.md` (el resumen) y el PNG de referencia.
- Mira el PNG de cada pantalla, copia su estructura y sus textos, y escribe el archivo.
- Si una pantalla ya existe, reescríbela entera; no parches.
"""


def slug(texto: str) -> str:
    texto = unicodedata.normalize("NFKD", texto).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", texto.lower()).strip("-")


class Mcp:
    """Cliente MCP mínimo sobre stdio (JSON delimitado por líneas)."""

    def __init__(self) -> None:
        self.proc = subprocess.Popen(
            [
                "docker", "exec", "-i", "open-design",
                "node", "/app/apps/daemon/dist/cli.js", "mcp",
                "--daemon-url", f"{DASHBOARD}",
            ],
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=subprocess.DEVNULL,
            text=True,
            bufsize=1,
        )
        self._id = 0
        self._lock = threading.Lock()
        self.call("initialize", {
            "protocolVersion": "2024-11-05",
            "capabilities": {},
            "clientInfo": {"name": "regenerar-pantallas", "version": "1"},
        })
        self.notify("notifications/initialized")

    def _next_id(self) -> int:
        with self._lock:
            self._id += 1
            return self._id

    def notify(self, method: str, params: dict | None = None) -> None:
        msg = {"jsonrpc": "2.0", "method": method}
        if params is not None:
            msg["params"] = params
        assert self.proc.stdin is not None
        self.proc.stdin.write(json.dumps(msg) + "\n")
        self.proc.stdin.flush()

    def call(self, method: str, params: dict | None = None) -> dict:
        msg_id = self._next_id()
        msg = {"jsonrpc": "2.0", "id": msg_id, "method": method}
        if params is not None:
            msg["params"] = params
        assert self.proc.stdin is not None and self.proc.stdout is not None
        self.proc.stdin.write(json.dumps(msg) + "\n")
        self.proc.stdin.flush()
        while True:
            line = self.proc.stdout.readline()
            if not line:
                raise RuntimeError("el servidor MCP cerró la conexión")
            line = line.strip()
            if not line:
                continue
            try:
                data = json.loads(line)
            except json.JSONDecodeError:
                continue
            if data.get("id") != msg_id:
                continue
            if "error" in data:
                raise RuntimeError(str(data["error"]))
            return data.get("result", {})

    def tool(self, name: str, args: dict) -> dict:
        res = self.call("tools/call", {"name": name, "arguments": args})
        structured = res.get("structuredContent")
        if isinstance(structured, dict):
            return structured
        for item in res.get("content", []):
            if item.get("type") == "text":
                try:
                    return json.loads(item["text"])
                except json.JSONDecodeError:
                    return {"text": item["text"]}
        return res

    def close(self) -> None:
        try:
            if self.proc.stdin:
                self.proc.stdin.close()
            self.proc.terminate()
        except Exception:
            pass


def log(registro: dict) -> None:
    registro["ts"] = time.strftime("%Y-%m-%d %H:%M:%S")
    with LOG.open("a", encoding="utf-8") as fh:
        fh.write(json.dumps(registro, ensure_ascii=False) + "\n")
    print(f"[{registro['ts']}] {registro.get('event')} {registro.get('detalle', '')}", flush=True)


def ya_hecha(pantalla_slug: str) -> bool:
    url = f"{DASHBOARD}/api/projects/{PROJECT}/files/{pantalla_slug}.html"
    try:
        with urllib.request.urlopen(url, timeout=20) as r:
            return r.status == 200
    except urllib.error.HTTPError:
        return False
    except Exception:
        return False


def grupos(limite_pantallas: int, solo_faltantes: bool = False) -> list[tuple[str, list[tuple[str, str]]]]:
    flujos = json.loads((ROOT / "design" / "opendesign" / "recorridos.json").read_text(encoding="utf-8"))
    pngs = {p[:-4] for p in os.listdir(ROOT / "design" / "opendesign" / "referencia" / "pantallas")}
    vistos: set[str] = set()
    lista: list[tuple[str, list[tuple[str, str]]]] = []
    for flujo in flujos["flujos"]:
        pantallas = []
        for paso in flujo["pasos"]:
            sl = slug(paso["pantalla"])
            if sl in pngs and sl not in vistos:
                vistos.add(sl)
                pantallas.append((paso["pantalla"], sl))
        if solo_faltantes:
            # Una pantalla por grupo: así el agente escribe un archivo por
            # pantalla y no los junta en uno.
            pantallas = [(n, s) for n, s in pantallas if not ya_hecha(s)]
            if pantallas:
                lista.append((f"Repaso · {flujo['titulo']}", pantallas))
            continue
        for i in range(0, len(pantallas), limite_pantallas):
            trozo = pantallas[i:i + limite_pantallas]
            titulo = flujo["titulo"] if len(pantallas) <= limite_pantallas else \
                f"{flujo['titulo']} (parte {i // limite_pantallas + 1})"
            lista.append((titulo, trozo))
    sueltas = sorted(pngs - vistos - {g for g in pngs if g.startswith("muestra-de-")})
    if sueltas:
        for i in range(0, len(sueltas), limite_pantallas):
            lista.append((f"Pantallas sueltas (parte {i // limite_pantallas + 1})",
                          [(s.replace("-", " ").capitalize(), s) for s in sueltas[i:i + limite_pantallas]]))
    return lista


def prompt_de_grupo(titulo: str, pantallas: list[tuple[str, str]]) -> str:
    lineas = "\n".join(
        f"{i}. «{nombre}» → referencia `pantallas/{sl}.png` → archivo `{sl}.html`"
        for i, (nombre, sl) in enumerate(pantallas, 1)
    )
    return f"""Regenera estas {len(pantallas)} pantallas del prototipo de Cuentas de Casa, cada una en su propio archivo HTML.

{lineas}

Contexto del proyecto (léelo antes de dibujar):
- `pantallas/<archivo>.png` es la referencia visual de cada pantalla: reproduce su estructura, sus textos y sus datos.
- `catalogo.html` tiene las 101 pantallas actuales, para respetar el estilo de las demás.
- `DECISIONES.md` tiene las decisiones de diseño: manda sobre cualquier otro criterio.
- `tokens.css` tiene los tokens.

{REGLAS}"""


def esperar(mcp: Mcp, run_id: str, etiqueta: str, cada: int = 45, tope: int = 60 * 90) -> bool:
    inicio = time.time()
    while time.time() - inicio < tope:
        time.sleep(cada)
        try:
            r = mcp.tool("get_run", {"runId": run_id})
        except Exception as exc:  # noqa: BLE001
            log({"event": "poll_error", "detalle": f"{etiqueta}: {exc}"})
            continue
        estado = r.get("status")
        if estado in ("succeeded", "failed", "canceled"):
            log({"event": estado, "detalle": etiqueta,
                 "error": r.get("error"), "runId": run_id})
            return estado == "succeeded"
        log({"event": "corriendo", "detalle": f"{etiqueta} · {estado}"})
    log({"event": "timeout", "detalle": etiqueta, "runId": run_id})
    return False


def trabajar(mcp: Mcp, indice: int, titulo: str, pantallas: list[tuple[str, str]], dry: bool) -> None:
    pendientes = [(n, s) for n, s in pantallas if not ya_hecha(s)]
    if not pendientes:
        log({"event": "omitido", "detalle": f"[{indice}] {titulo} (ya estaba)"})
        return
    if dry:
        log({"event": "dry-run", "detalle": f"[{indice}] {titulo} -> {[s for _, s in pendientes]}"})
        return
    request_id = str(__import__("uuid").uuid4())
    res = mcp.tool("start_run", {
        "project": PROJECT,
        "prompt": prompt_de_grupo(titulo, pendientes),
        "requestId": request_id,
        "skill": "web-artifacts-builder",
    })
    run_id = res.get("runId")
    log({"event": "lanzado", "detalle": f"[{indice}] {titulo}", "runId": run_id,
         "pantallas": [s for _, s in pendientes]})
    if not run_id:
        log({"event": "error_lanzamiento", "detalle": str(res)[:300]})
        return
    esperar(mcp, run_id, f"[{indice}] {titulo}")


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--limite", type=int, default=0, help="máximo de grupos a lanzar")
    ap.add_argument("--por-grupo", type=int, default=3, help="pantallas por grupo")
    ap.add_argument("--paralelo", type=int, default=1, help="runs simultáneos")
    ap.add_argument("--reparar", action="store_true",
                    help="solo las pantallas cuyo HTML no existe, una por run")
    args = ap.parse_args()

    lista = grupos(args.por_grupo, solo_faltantes=args.reparar)
    if args.limite:
        lista = lista[:args.limite]
    print(f"{len(lista)} grupos · {sum(len(p) for _, p in lista)} pantallas · "
          f"paralelo={args.paralelo} · dry={args.dry_run}")

    mcp = Mcp()
    try:
        if args.paralelo <= 1:
            for i, (titulo, pantallas) in enumerate(lista, 1):
                trabajar(mcp, i, titulo, pantallas, args.dry_run)
        else:
            with ThreadPoolExecutor(max_workers=args.paralelo) as pool:
                pool.map(
                    lambda par: trabajar(mcp, par[0], par[1][0], par[1][1], args.dry_run),
                    list(enumerate(lista, 1)),
                )
    finally:
        mcp.close()
    return 0


if __name__ == "__main__":
    sys.exit(main())

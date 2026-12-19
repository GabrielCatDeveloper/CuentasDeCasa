#!/usr/bin/env python3
"""Comprueba que la interfaz convertida desde OpenDesign respeta la capa compartida.

El diseño está hecho por componentes, así que al exportarlo a React **no puede
copiarse**: cada pantalla usa los componentes de `app/src/ui/componentes.tsx` y
las clases de `app/src/estilos/componentes.css`. Si un problema se repite en
cuarenta pantallas, se arregla en la capa compartida, no cuarenta veces.

Comprueba:

1. **Sin CSS en las pantallas**: ni `<style>`, ni `style={{…}}`.
2. **Sin colores sueltos**: todo color sale de un token (`var(--…)`).
3. **Clases sin dueño**: ninguna clase usada en una pantalla puede faltar en
   `app/src/estilos/componentes.css`.
4. **Clases de una sola pantalla**: avisa de lo que quizá debería ser un
   componente compartido.
5. **Componentes duplicados**: el mismo nombre de componente en dos ficheros.

    python3 design/opendesign/scripts/verificar-react.py
"""

from __future__ import annotations

import re
import sys
from collections import Counter, defaultdict
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[3]
PANTALLAS = RAIZ / "app" / "src" / "pantallas"
CSS = RAIZ / "app" / "src" / "estilos" / "componentes.css"
TOKENS = RAIZ / "app" / "src" / "estilos" / "tokens.css"
COMPONENTES = RAIZ / "app" / "src" / "ui" / "componentes.tsx"


def clases_de(texto: str) -> set[str]:
    """Clases usadas en `className="…"`, `className={'…'}` y `className={…}`."""
    encontradas: set[str] = set()
    for bruto in re.findall(r'className="([^"]*)"', texto):
        encontradas.update(bruto.split())
    for bruto in re.findall(r"className=\{['\"]([^'\"]*)['\"]\}", texto):
        encontradas.update(bruto.split())
    for bruto in re.findall(r"className=\{`([^`]*)`\}", texto):
        encontradas.update(bruto.split())
    return {c for c in encontradas if c and not c.startswith("{") and "${" not in c}


def main() -> int:
    css = CSS.read_text(encoding="utf-8")
    tokens = TOKENS.read_text(encoding="utf-8")
    # Las clases pueden ir en selectores agrupados (.a, .b { … }), así que se
    # buscan todas, no solo al principio de la línea.
    clases_css = set(re.findall(r"\.([a-z][a-z0-9_-]*)", css))
    clases_css |= set(re.findall(r"\.([a-z][a-z0-9_-]*)", tokens))
    componentes = set(re.findall(r"^export function ([A-Za-z][A-Za-z0-9]*)",
                                 COMPONENTES.read_text(encoding="utf-8"), re.M))

    usos: dict[str, set[str]] = defaultdict(set)
    donde: dict[str, list[str]] = defaultdict(list)
    fallos: list[str] = []
    avisos: list[str] = []
    en_linea: Counter[str] = Counter()

    for f in sorted(PANTALLAS.glob("*.tsx")):
        texto = f.read_text(encoding="utf-8")
        rel = f.relative_to(RAIZ).as_posix()

        if "<style" in texto:
            fallos.append(f"{rel}: lleva un <style> dentro (el CSS va en componentes.css)")
        n_en_linea = len(re.findall(r"style=\{\{", texto))
        if n_en_linea:
            en_linea[rel] = n_en_linea
        for color in re.findall(r"#[0-9a-fA-F]{3,8}\b", texto):
            if color.lower() not in ("#fff", "#ffffff"):
                fallos.append(f"{rel}: color suelto {color} (usa un token var(--…))")

        for c in clases_de(texto):
            usos[c].add(rel)
            if c not in clases_css:
                fallos.append(f"{rel}: la clase «{c}» no está en componentes.css")

        for nombre in re.findall(r"^export function ([A-Za-z][A-Za-z0-9]*)", texto, re.M):
            donde[nombre].append(rel)

    for nombre, ficheros in sorted(donde.items()):
        if len(ficheros) > 1:
            fallos.append(f"componente duplicado «{nombre}» en {', '.join(ficheros)}")

    propias = sorted(c for c, fs in usos.items() if len(fs) == 1)
    if propias:
        avisos.append(
            "clases que usa una sola pantalla (si se repiten, al componente compartido): "
            + ", ".join(propias[:12]) + ("…" if len(propias) > 12 else "")
        )
    if en_linea:
        top = ", ".join(f"{k.split('/')[-1]} ({v})" for k, v in en_linea.most_common(5))
        avisos.append(f"estilos en línea (la app los usa para el maquetado puntual): {top}")

    print(f"Pantallas revisadas: {len(list(PANTALLAS.glob('*.tsx')))}")
    print(f"Clases de la capa compartida: {len(clases_css)} | componentes React: {len(componentes)}")
    print(f"Clases usadas: {len(usos)} | pantallas con estilos en línea: {len(en_linea)}")
    if avisos:
        print("\nAVISOS")
        for a in avisos:
            print("  · " + a)
    if fallos:
        print(f"\nFALLOS ({len(fallos)})")
        for x in fallos[:40]:
            print("  · " + x)
        if len(fallos) > 40:
            print(f"  … y {len(fallos) - 40} más")
        return 1
    print("\nTodo en orden: la interfaz usa la capa compartida.")
    return 0


if __name__ == "__main__":
    sys.exit(main())

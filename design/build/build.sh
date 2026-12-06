#!/usr/bin/env bash
# Construye design/ui.fig desde design/build/*.js con el runner de OpenPencil
# (API de plugins de Figma). Uso: make diseno
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
BUILD="$ROOT/design/build"
WORK="$ROOT/design/.build"
mkdir -p "$WORK"

# Los módulos se concatenan en orden numérico: 00-lib, 10-tokens, 20-…, 99-main.
# Solo los numerados: estructura.js es el comprobador que corre aparte (lint.sh)
# y su «return» cortaría el generador antes de que acabara de construir el .fig.
# Los recorridos de flujos.json, para agrupar las pantallas por recorrido (95-recorridos.js).
{ printf 'const FLUJOS = '; node -e 'process.stdout.write(JSON.stringify(require(process.argv[1]).flujos))' "$ROOT/design/flujos.json"; printf ';\n'; cat "$BUILD"/[0-9][0-9]-*.js; } > "$WORK/generator.js"

# Documento semilla (una página vacía) sobre el que corre el generador.
cat > "$WORK/seed.pen" <<'SEED'
{ "version": "1.0", "children": [ { "id": "p0", "type": "page", "name": "semilla", "children": [] } ] }
SEED

echo "→ generador de $(wc -l < "$WORK/generator.js") líneas"
node --check "$WORK/generator.js" || { echo "✗ error de sintaxis en el generador"; exit 1; }

openpencil eval "$WORK/seed.pen" --stdin -o "$ROOT/design/ui.fig" --json \
  < "$WORK/generator.js" > "$WORK/result.json" 2> "$WORK/stderr.txt" || {
  echo "✗ el generador ha fallado"; cat "$WORK/stderr.txt"; exit 1
}

# openpencil eval sale con 0 aunque el generador falle: el error va en el JSON.
if grep -qE '("ERROR"|^ERROR)' "$WORK/result.json"; then
  echo "✗ el generador ha dado un error:"; cat "$WORK/result.json"; exit 1
fi
echo "✓ design/ui.fig escrito"

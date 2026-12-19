#!/usr/bin/env bash
# ¿Están las variantes de tablet y escritorio de estas pantallas?
#
# Es el criterio de aceptación de las tareas RD (épica «El diseño en tablet y
# escritorio»). Sale con 0 si cada artefacto existe **y** trae las tres
# variantes: 390 (móvil), 768 (tablet) y 1440 (escritorio), marcadas con
# `data-od-ancho`.
#
#   bash design/opendesign/scripts/ancho.sh este-mes casa
set -uo pipefail

DAEMON="${OD_DAEMON_URL:-http://127.0.0.1:7456}"
PROYECTO="${OD_PROYECTO:-cuentas-de-casa-cff0}"

if [ "$#" -eq 0 ]; then
  echo "uso: bash design/opendesign/scripts/ancho.sh <slug> [<slug>…]" >&2
  exit 2
fi

if ! curl -fsS -m 5 "$DAEMON/api/health" > /dev/null 2>&1; then
  echo "El daemon de OpenDesign no responde en $DAEMON (¿está el contenedor en pie?)" >&2
  exit 1
fi

fallos=0
for slug in "$@"; do
  fichero="$(mktemp)"
  if ! curl -fsS -m 20 "$DAEMON/api/projects/$PROYECTO/files/$slug.html" -o "$fichero" 2>/dev/null; then
    echo "  FALTA $slug.html (no está en OpenDesign)"
    fallos=$((fallos + 1))
    rm -f "$fichero"
    continue
  fi
  faltan=""
  for ancho in 390 768 1440; do
    grep -q "data-od-ancho=\"$ancho\"" "$fichero" || faltan="$faltan $ancho"
  done
  if [ -n "$faltan" ]; then
    echo "  INCOMPLETO $slug.html (sin la variante de:$faltan)"
    fallos=$((fallos + 1))
  else
    echo "  ok   $slug.html (390 · 768 · 1440)"
  fi
  rm -f "$fichero"
done

if [ "$fallos" -ne 0 ]; then
  echo "Faltan $fallos pantallas (o variantes) para cerrar el diseño en tablet y escritorio." >&2
  echo "Se generan con: python3 design/opendesign/responsive.py" >&2
  exit 1
fi

echo "Las $# pantallas tienen las tres variantes."

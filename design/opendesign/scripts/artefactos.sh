#!/usr/bin/env bash
# ¿Están los artefactos de OpenDesign de estas pantallas?
#
# Es el criterio de aceptación de las tareas OD (épica «El diseño en
# OpenDesign»). Sale con 0 si todos los artefactos existen en el proyecto del
# daemon; con 1 si falta alguno.
#
#   bash design/opendesign/scripts/artefactos.sh contactos nuevo-contacto
set -uo pipefail

DAEMON="${OD_DAEMON_URL:-http://127.0.0.1:7456}"
PROYECTO="${OD_PROYECTO:-cuentas-de-casa-cff0}"
CONT="$HOME/open-design/deploy"

if [ "$#" -eq 0 ]; then
  echo "uso: bash design/opendesign/scripts/artefactos.sh <slug> [<slug>…]" >&2
  exit 2
fi

# El daemon escucha en el contenedor; desde el host, por su puerto publicado.
if ! curl -fsS -m 5 "$DAEMON/api/health" > /dev/null 2>&1; then
  echo "El daemon de OpenDesign no responde en $DAEMON (¿está el contenedor en pie?)" >&2
  exit 1
fi

faltan=0
for slug in "$@"; do
  if curl -fsS -m 10 -o /dev/null "$DAEMON/api/projects/$PROYECTO/files/$slug.html" 2>/dev/null; then
    echo "  ok   $slug.html"
  else
    echo "  FALTA $slug.html"
    faltan=$((faltan + 1))
  fi
done

if [ "$faltan" -ne 0 ]; then
  echo "Faltan $faltan de $# artefactos en el proyecto $PROYECTO de OpenDesign." >&2
  echo "Se generan con: python3 design/opendesign/scripts/regenerar-pantallas.py --reparar" >&2
  exit 1
fi

echo "Los $# artefactos están en OpenDesign."

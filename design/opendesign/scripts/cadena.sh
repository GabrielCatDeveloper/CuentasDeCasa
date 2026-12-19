#!/usr/bin/env bash
# Encadena las cuatro fases:
#   1. Regenerar las pantallas en OpenDesign (grupos de tres).
#   2. Repaso: las pantallas cuyo HTML no quedó (el agente a veces junta
#      varios estados en un archivo), una por run, para que exista el archivo.
#   3. Navegación: índice + enlaces entre pantallas (prototipo navegable).
#   4. Volcar el diseño al frontend React.
set -euo pipefail
cd "$(dirname "$0")/../.."

if [ "${1:-}" != "--ya" ]; then
  echo "Fase 1: esperando a que termine la regeneración…"
  while pgrep -f "regenerar-pantallas.py --paralelo 1" > /dev/null; do
    sleep 60
  done
  echo "Fase 2: repasando las pantallas que falten…"
  python3 design/opendesign/scripts/regenerar-pantallas.py --reparar --paralelo 1
  echo "Fase 3: haciendo el prototipo navegable…"
  python3 design/opendesign/scripts/navegacion.py
  echo "Fase 4: volcando a React…"
fi

python3 design/opendesign/scripts/volcar-a-react.py "$@"

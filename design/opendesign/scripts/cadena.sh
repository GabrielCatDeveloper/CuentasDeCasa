#!/usr/bin/env bash
# Encadena las fases de la migración del diseño a OpenDesign.
#
#   1 · Regenerar las pantallas en OpenDesign (grupos de tres).
#   2 · Repasar: las pantallas cuyo HTML no quedó, una por run.
#   3 · Navegación: índice y enlaces entre pantallas.
#   4 · DISEÑO RESPONSIVE (épica RD): tablet y escritorio. **Aquí se para.**
#   5 · Volcar el diseño al frontend React (solo con --ya).
#
# El diseño responsive va antes del React a propósito: si la interfaz se
# exporta antes de que el diseño sepa cómo es en ancho grande, la exportación
# se queda corta y hay que rehacerla.
set -euo pipefail
cd "$(dirname "$0")/../../.."

if [ "${1:-}" != "--ya" ]; then
  echo "Fase 1: esperando a que termine la regeneración…"
  while pgrep -f "regenerar-pantallas.py --paralelo 1" > /dev/null; do
    sleep 60
  done
  echo "Fase 2: repasando las pantallas que falten…"
  python3 design/opendesign/scripts/regenerar-pantallas.py --reparar --paralelo 1
  echo "Fase 3: haciendo el prototipo navegable…"
  python3 design/opendesign/scripts/navegacion.py
  echo "Fase 3: sincronizando al repositorio…"
  bash design/opendesign/scripts/sincronizar.sh
  cat <<'AVISO'

Fase 4 · DISEÑO RESPONSIVE: aquí se para.

Lo que falta es el diseño en tablet y escritorio (épica RD de tasks/):
  · RD1  los tokens del ancho grande (breakpoints y medidas) en DESIGN.md
  · RD2  la navegación en escritorio
  · RD3  las pantallas que cambian de forma
  · RD4  los artefactos con las tres variantes (390 · 768 · 1440)
  · RD5  la accesibilidad en todos los anchos (320 px, letra al 200 %)

Para generarlo:  python3 design/opendesign/scripts/responsive.py
Para comprobarlo: bash design/opendesign/scripts/ancho.sh <slug>…

Cuando el diseño responsive esté hecho, la fase 5 (volcar a React) sigue con:
  bash design/opendesign/scripts/cadena.sh --ya
AVISO
  exit 0
fi

python3 design/opendesign/scripts/volcar-a-react.py "$@"

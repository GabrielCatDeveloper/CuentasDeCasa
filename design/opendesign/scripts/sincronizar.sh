#!/usr/bin/env bash
# Sincroniza el proyecto de OpenDesign al repositorio.
#
# El repositorio es la fuente de verdad (versionada con git); el volumen del
# contenedor es la instancia viva. Este script saca la instancia viva al
# repositorio, sin perder nada:
#
#   design/opendesign/pantallas/   los artefactos (HTML) de cada pantalla
#   design/opendesign/figma/       la importación del .fig (árbol, tokens, contexto)
#   design/opendesign/indice.html  el índice navegable
#
#   bash design/opendesign/scripts/sincronizar.sh          # exportar
#   bash design/opendesign/scripts/sincronizar.sh --check  # solo comprobar
set -euo pipefail

RAIZ="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
DESTINO="$RAIZ/design/opendesign"
PROYECTO="${OD_PROYECTO:-cuentas-de-casa-cff0}"
CONTENEDOR="${OD_CONTENEDOR:-open-design}"
ORIGEN="/app/.od/projects/$PROYECTO"

if ! docker inspect "$CONTENEDOR" > /dev/null 2>&1; then
  echo "El contenedor $CONTENEDOR no está en pie." >&2
  exit 1
fi
if ! docker exec "$CONTENEDOR" test -d "$ORIGEN"; then
  echo "El proyecto $PROYECTO no existe en el contenedor." >&2
  exit 1
fi

exportar() {
  # Los artefactos y sus manifiestos.
  docker exec "$CONTENEDOR" sh -c "ls -1 $ORIGEN/*.html $ORIGEN/*.artifact.json 2>/dev/null" \
    | while read -r fichero; do
        [ -n "$fichero" ] || continue
        docker exec "$CONTENEDOR" cat "$fichero" > "$DESTINO/pantallas/$(basename "$fichero")"
      done
  # La importación del diseño (árbol de nodos, tokens levantados, contexto).
  for fichero in tree.json tokens.json DESIGN-context.md meta.json thumbnail.png; do
    if docker exec "$CONTENEDOR" test -f "$ORIGEN/figma/$fichero"; then
      docker exec "$CONTENEDOR" cat "$ORIGEN/figma/$fichero" > "$DESTINO/figma/$fichero"
    fi
  done
  # El índice navegable. En el contenedor, el índice y los artefactos están en la
  # misma carpeta (`href="<slug>.html"`) y las miniaturas en `pantallas/`. En el
  # repositorio, el índice vive un nivel arriba: se ajustan los enlaces.
  docker exec "$CONTENEDOR" cat "$ORIGEN/indice.html" > "$DESTINO/indice.html"
  sed -i 's|href="\([a-z0-9-]*\)\.html"|href="pantallas/\1.html"|g; s|src="pantallas/\([a-z0-9-]*\)\.png"|src="referencia/pantallas/\1.png"|g' \
    "$DESTINO/indice.html"
  # Una copia dentro de `pantallas/`, donde los enlaces van sin carpeta: desde
  # cualquier artefacto, el botón «Índice» la encuentra.
  sed 's|src="referencia/pantallas/\([a-z0-9-]*\)\.png"|src="../referencia/pantallas/\1.png"|g' \
    "$DESTINO/indice.html" > "$DESTINO/pantallas/indice.html"
}

contar() {
  find "$DESTINO/pantallas" -name '*.html' 2>/dev/null | wc -l | tr -d ' '
}

mkdir -p "$DESTINO/pantallas" "$DESTINO/figma"
ANTES="$(contar)"
if [ "${1:-}" = "--check" ]; then
  EN_VIVO="$(docker exec "$CONTENEDOR" sh -c "ls -1 $ORIGEN/*.html 2>/dev/null | wc -l")"
  echo "En el repositorio: $ANTES pantallas | en OpenDesign: $EN_VIVO"
  [ "$ANTES" = "$EN_VIVO" ] || { echo "No están sincronizados." >&2; exit 1; }
  echo "Sincronizados."
  exit 0
fi

exportar
DESPUES="$(contar)"
echo "Sincronizado: $DESPUES pantallas en design/opendesign/pantallas/ (antes $ANTES)."
if [ "$ANTES" != "$DESPUES" ]; then
  echo "Ha cambiado: revisa el diff antes de commitear."
fi

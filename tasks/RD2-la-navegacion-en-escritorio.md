---
id: RD2
titulo: La navegación en escritorio: pestañas, cabecera y diálogo
estado: pendiente
quien: m3
padre: RD
depende: ninguna
intentos: 0
reintentos: 2
criterio: bash design/opendesign/scripts/ancho.sh este-mes
---

# La navegación en escritorio: pestañas, cabecera y diálogo

Cómo cambia la navegación cuando hay sitio de sobra: la barra de pestañas, la cabecera y el diálogo.

## Qué hay que decidir

- **La barra de pestañas** (abajo en el móvil): ¿barra lateral en escritorio, o se queda abajo?
  Decidido, se dibuja.
- **La cabecera** (fija arriba): qué pasa cuando la navegación está en un lado.
- **El diálogo**: centrado en el escritorio, y con su velo.
- **El botón flotante** («+»): dónde va cuando hay navegación lateral.

## Cómo se hace

En OpenDesign, con el MCP `open-design` (`start_run` + `get_run`), o con el script de la generación
(`design/opendesign/scripts/responsive.py`), sobre la pantalla de referencia. El resultado es el
artefacto con las tres variantes, marcadas con `data-od-ancho`.

## Criterio

```sh
bash design/opendesign/scripts/ancho.sh <slug>…
```

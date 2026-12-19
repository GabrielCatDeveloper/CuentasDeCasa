---
id: RD4
titulo: Los artefactos en los tres anchos
estado: pendiente
quien: m3
padre: RD
depende: ninguna
intentos: 0
reintentos: 2
criterio: bash design/opendesign/scripts/ancho.sh este-mes
---

# Los artefactos en los tres anchos

Generar en OpenDesign la variante de tablet y de escritorio de cada pantalla.

## Qué hay que hacer

Para cada pantalla del prototipo, un artefacto con **las tres variantes** (390, 768 y 1440),
marcadas con `data-od-ancho`. El generador:

```sh
python3 design/opendesign/scripts/responsive.py
```

y para comprobar:

```sh
bash design/opendesign/scripts/ancho.sh <slug>…
```

## Criterio

Todas las pantallas del recorrido tienen sus tres variantes:

```sh
bash design/opendesign/scripts/ancho.sh <slug>…
```

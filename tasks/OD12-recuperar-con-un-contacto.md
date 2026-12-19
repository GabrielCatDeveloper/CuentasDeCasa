---
id: OD12
titulo: Diseño en OpenDesign · 12 · Recuperar la cuenta con un contacto de confianza
estado: pendiente
quien: m3
padre: OD
depende: ninguna
intentos: 0
reintentos: 2
criterio: bash design/opendesign/scripts/artefactos.sh contacto-de-confianza sin-casas recuperar-con-un-contacto ayudar-a-recuperar mis-casas
---

# Diseño en OpenDesign · 12 · Recuperar la cuenta con un contacto de confianza

## Qué hay que tener

Los artefactos de las pantallas de este recorrido, en el proyecto de OpenDesign
`cuentas-de-casa-cff0`:

- `contacto-de-confianza.html`
- `sin-casas.html`
- `recuperar-con-un-contacto.html`
- `ayudar-a-recuperar.html`
- `mis-casas.html`
  - **falta**: `mis-casas.html`


## Qué es

El contacto de confianza, la recuperación con su ayuda y el camino de vuelta a las casas.

## Cómo se comprueba

```sh
bash design/opendesign/scripts/artefactos.sh contacto-de-confianza sin-casas recuperar-con-un-contacto ayudar-a-recuperar mis-casas
```

Sale con 0 si están todos. Si falta alguno, se genera con:

```sh
python3 design/opendesign/scripts/regenerar-pantallas.py --reparar
```

y se vuelve a comprobar.

## Después

Cuando esta tarea está hecha, las tareas de interfaz que dependen de ella (UI4) pueden
empezar: **el artefacto es el plano**, se exporta a React y se adapta al backend (`core/`,
`useSesion()` y el `LocalClient`), sin tocar el núcleo.

## Nota

El diseño system es `user:cuentas-de-casa`: el contrato de marca está en
`design/opendesign/DESIGN.md` y los tokens en `design/opendesign/tokens.css` (los mismos que los
de `app/src/estilos/tokens.css`). El prototipo de OpenPencil (`design/opendesign/figma/`) queda como
referencia, no como plano.

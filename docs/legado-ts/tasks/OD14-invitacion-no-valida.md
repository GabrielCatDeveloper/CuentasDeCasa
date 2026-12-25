---
id: OD14
titulo: Diseño en OpenDesign · 14 · Una invitación que ya no vale
estado: hecha
quien: m3
padre: OD
depende: ninguna
intentos: 0
reintentos: 2
criterio: bash design/opendesign/scripts/artefactos.sh invitacion-no-valida
---

# Diseño en OpenDesign · 14 · Una invitación que ya no vale

## Qué hay que tener

Los artefactos de las pantallas de este recorrido, en el proyecto de OpenDesign
`cuentas-de-casa-cff0`:

- `invitacion-no-valida.html`


## Qué es

La pantalla que avisa de que la invitación ya no sirve.

## Cómo se comprueba

```sh
bash design/opendesign/scripts/artefactos.sh invitacion-no-valida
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

---
id: OD3
titulo: Diseño en OpenDesign · 3 · Cambiar la contraseña
estado: pendiente
quien: m3
padre: OD
depende: ninguna
intentos: 0
reintentos: 2
criterio: bash design/opendesign/scripts/artefactos.sh perfil cambiar-la-contrasena guarda-tu-archivo
---

# Diseño en OpenDesign · 3 · Cambiar la contraseña

## Qué hay que tener

Los artefactos de las pantallas de este recorrido, en el proyecto de OpenDesign
`cuentas-de-casa-cff0`:

- `perfil.html`
- `cambiar-la-contrasena.html`
- `guarda-tu-archivo.html`
  - **falta**: `cambiar-la-contrasena.html`
  - **falta**: `guarda-tu-archivo.html`


## Qué es

El perfil, el formulario de cambiar la contraseña (se repite al ponerla nueva, se ve con un ojo y no se borra al fallar) y la pantalla de guardar el archivo de recuperación.

## Cómo se comprueba

```sh
bash design/opendesign/scripts/artefactos.sh perfil cambiar-la-contrasena guarda-tu-archivo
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

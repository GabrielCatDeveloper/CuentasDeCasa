---
id: OD4
titulo: Diseño en OpenDesign · 4 · Entrar en otro dispositivo con el archivo
estado: pendiente
quien: m3
padre: OD
depende: ninguna
intentos: 0
reintentos: 2
criterio: bash design/opendesign/scripts/artefactos.sh entrar-con-el-archivo archivo-no-valido archivo-con-la-contrasena-mala archivo-elegido trayendo-tus-casas
---

# Diseño en OpenDesign · 4 · Entrar en otro dispositivo con el archivo

## Qué hay que tener

Los artefactos de las pantallas de este recorrido, en el proyecto de OpenDesign
`cuentas-de-casa-cff0`:

- `entrar-con-el-archivo.html`
- `archivo-no-valido.html`
- `archivo-con-la-contrasena-mala.html`
- `archivo-elegido.html`
- `trayendo-tus-casas.html`
  - **falta**: `archivo-no-valido.html`
  - **falta**: `archivo-con-la-contrasena-mala.html`


## Qué es

Entrar con el archivo de recuperación: se elige el archivo, la app lee del él el usuario y el código, y los errores (archivo no válido, contraseña mala) se muestran tal cual.

## Cómo se comprueba

```sh
bash design/opendesign/scripts/artefactos.sh entrar-con-el-archivo archivo-no-valido archivo-con-la-contrasena-mala archivo-elegido trayendo-tus-casas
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

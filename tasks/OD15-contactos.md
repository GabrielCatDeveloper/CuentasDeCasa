---
id: OD15
titulo: Diseño en OpenDesign · 15 · Le presto dinero a alguien que no usa la app
estado: hecha
quien: m3
padre: OD
depende: ninguna
intentos: 0
reintentos: 2
criterio: bash design/opendesign/scripts/artefactos.sh sin-deudas contactos nuevo-contacto apuntar-una-deuda deuda no-se-puede-borrar-el-contacto
---

# Diseño en OpenDesign · 15 · Le presto dinero a alguien que no usa la app

## Qué hay que tener

Los artefactos de las pantallas de este recorrido, en el proyecto de OpenDesign
`cuentas-de-casa-cff0`:

- `sin-deudas.html`
- `contactos.html`
- `nuevo-contacto.html`
- `apuntar-una-deuda.html`
- `deuda.html`
- `no-se-puede-borrar-el-contacto.html`


## Qué es

Los contactos de la cuenta personal: la lista, el alta, la deuda y el diálogo de que no se puede borrar a quien tiene deudas.

## Cómo se comprueba

```sh
bash design/opendesign/scripts/artefactos.sh sin-deudas contactos nuevo-contacto apuntar-una-deuda deuda no-se-puede-borrar-el-contacto
```

Sale con 0 si están todos. Si falta alguno, se genera con:

```sh
python3 design/opendesign/scripts/regenerar-pantallas.py --reparar
```

y se vuelve a comprobar.

## Después

Cuando esta tarea está hecha, las tareas de interfaz que dependen de ella (UI3.8 UI3.9) pueden
empezar: **el artefacto es el plano**, se exporta a React y se adapta al backend (`core/`,
`useSesion()` y el `LocalClient`), sin tocar el núcleo.

## Nota

El diseño system es `user:cuentas-de-casa`: el contrato de marca está en
`design/opendesign/DESIGN.md` y los tokens en `design/opendesign/tokens.css` (los mismos que los
de `app/src/estilos/tokens.css`). El prototipo de OpenPencil (`design/opendesign/figma/`) queda como
referencia, no como plano.

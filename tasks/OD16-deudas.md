---
id: OD16
titulo: Diseño en OpenDesign · 16 · Una deuda con alguien de casa
estado: hecha
quien: m3
padre: OD
depende: ninguna
intentos: 0
reintentos: 2
criterio: bash design/opendesign/scripts/artefactos.sh apuntar-una-deuda-lo-ve-bea mis-deudas deuda-por-aceptar apuntar-una-devolucion devolucion-demasiado-grande devolucion-por-confirmar
---

# Diseño en OpenDesign · 16 · Una deuda con alguien de casa

## Qué hay que tener

Los artefactos de las pantallas de este recorrido, en el proyecto de OpenDesign
`cuentas-de-casa-cff0`:

- `apuntar-una-deuda-lo-ve-bea.html`
- `mis-deudas.html`
- `deuda-por-aceptar.html`
- `apuntar-una-devolucion.html`
- `devolucion-demasiado-grande.html`
- `devolucion-por-confirmar.html`


## Qué es

Las deudas con alguien de casa: las que esperan a que se acepte, las devoluciones y la que es demasiado grande.

## Cómo se comprueba

```sh
bash design/opendesign/scripts/artefactos.sh apuntar-una-deuda-lo-ve-bea mis-deudas deuda-por-aceptar apuntar-una-devolucion devolucion-demasiado-grande devolucion-por-confirmar
```

Sale con 0 si están todos. Si falta alguno, se genera con:

```sh
python3 design/opendesign/scripts/regenerar-pantallas.py --reparar
```

y se vuelve a comprobar.

## Después

Cuando esta tarea está hecha, las tareas de interfaz que dependen de ella (UI3.9 UI3.10 UI3.11) pueden
empezar: **el artefacto es el plano**, se exporta a React y se adapta al backend (`core/`,
`useSesion()` y el `LocalClient`), sin tocar el núcleo.

## Nota

El diseño system es `user:cuentas-de-casa`: el contrato de marca está en
`design/opendesign/DESIGN.md` y los tokens en `design/opendesign/tokens.css` (los mismos que los
de `app/src/estilos/tokens.css`). El prototipo de OpenPencil (`design/opendesign/figma/`) queda como
referencia, no como plano.

---
id: F1
titulo: Prototipo: el contenido de un formulario deja sitio a la barra de acciones
estado: hecha
quien: flash
depende: D4
intentos: 0
reintentos: 3
criterio: make diseno && make diseno-lint && grep -q 'MARGEN_FORMULARIO' design/opendesign/components.html && openpencil eval design/opendesign/figma/ --code "const c = figma.root.findAll(n => n.type === 'COMPONENT' && n.name === 'Contenido · Cambiar la contraseña')[0]; if (!c || c.paddingBottom < 88) throw new Error('paddingBottom ' + (c && c.paddingBottom));" >/dev/null
---

# El contenido de un formulario deja sitio a la barra de acciones

## Objetivo

En `Ventana · Formulario` la «Barra de acciones» va fija encima de las pestañas (y = 708 a 780,
72 px de alto) y tapa los últimos 72 px del hueco de contenido. Decisión del principal
(`design/opendesign/DECISIONES.md`, 05/12/2026): el contenido de toda pantalla que use
`Ventana · Formulario` lleva un margen inferior de **72 + 16 = 88 px** como mínimo, para que su
final nunca quede debajo de la barra. La barra no cambia.

Lee `.opencode/skills/cdc-ejecutar/SKILL.md` y `.opencode/skills/cdc-prototipo/SKILL.md`.

## Contexto

- `design/opendesign/components.html`: `crearFormulario()` (la barra, `height: 72`) y `pantalla(page,
  ventana, nombre, contenido, textos)`, que cambia el hueco por `contenido` (un componente
  «Contenido · …») con `swapComponent`.
- `ESPACIO_4` (16) y los demás espacios están en `design/opendesign/components.html`.
- Hoy la única pantalla con formulario es «Cambiar la contraseña» (D4); D5 y D6 añadirán más, y
  todas tienen que salir bien sin hacer nada.

## Ficheros

`design/opendesign/components.html`, `design/opendesign/figma/`, `ESTADO.md` (la nota).

## Contrato

```js
/** Lo que tiene que dejar libre abajo el contenido de un formulario: la barra de acciones y aire. */
const MARGEN_FORMULARIO = 72 + ESPACIO_4; // 88
```

## Requisitos

1. `MARGEN_FORMULARIO` en `30-ventanas.js`, junto a `crearFormulario()`, con su comentario.
2. En `pantalla(...)`, **antes** del `swapComponent`, si `ventana === 'Ventana · Formulario'`:
   `contenido.paddingBottom = Math.max(contenido.paddingBottom, MARGEN_FORMULARIO)`. Se cambia el
   componente de contenido (es propio de esa pantalla), no la instancia.
3. La altura `72` de la barra se escribe una sola vez: `crearFormulario()` usa una constante
   `ALTO_BARRA_ACCIONES = 72` que también usa `MARGEN_FORMULARIO` (y su `acciones.y`).
4. Nada más cambia: ni la barra, ni las otras ventanas, ni las pantallas de D4.

## Verificación

- El criterio: `make diseno && make diseno-lint` sin errores ni avisos, y el componente
  «Contenido · Cambiar la contraseña» con `paddingBottom >= 88`.
- `make diseno-vistas` y mira `design/opendesign/referencia/cambiar-la-contrasena.png` (o el nombre que
  le dé `vistas.py`): el último elemento del contenido queda por encima de la barra.

## Fuera de alcance

- Otras ventanas, componentes de D2, `flujos.json`, `vistas.py`, `estructura.js`, `build.sh`.

## Informe

Ficheros tocados y la salida de `make diseno` y `make diseno-lint`.

## Revisión (MiniMax‑M3)

- [ ] `MARGEN_FORMULARIO` y `ALTO_BARRA_ACCIONES` existen y el 72 no se repite a mano.
- [ ] `pantalla()` aplica el margen solo con `Ventana · Formulario`, antes del cambio de hueco.
- [ ] La imagen de «Cambiar la contraseña» no tiene nada debajo de la barra de acciones.
- [ ] Nada fuera de `30-ventanas.js` (salvo el `.fig` y `ESTADO.md`).

---
id: F5
titulo: Prototipo: corregir el nombre de algo ya pagado, con la aprobación de otra persona de la casa
estado: hecha
quien: flash
depende: F6
intentos: 0
reintentos: 3
criterio: make diseno && make diseno-lint && test -f design/opendesign/pantallas/ && grep -q "buildCorregirNombre" design/opendesign/scripts/regenerar-pantallas.py && for p in 'Corregir el nombre' 'Corrección pendiente' 'Corrección por aprobar'; do openpencil find design/opendesign/figma/ --page '03 · Pantallas' --name "Pantalla · $p" --type INSTANCE | grep -q "Found" || { echo "falta $p"; exit 1; }; done && python3 design/opendesign/scripts/navegacion.py --estricto F5
---

# Corregir el nombre de lo pagado

## Objetivo

La persona responsable (06/12/2026): «lo ya pagado se queda ya pagado y no se puede cambiar… como
mucho editar el nombre si es una falta de ortografía o así, pero debe de aprobarse por otro usuario
(a no ser que sea el único)». En el servidor lo hace la épica E13 de `../Server` (corrección de
nombre pendiente, `approve` / `reject`, 403 `own_correction`).

En el prototipo: Ana corrige «Jabon» → «Jabón de manos». Desde ya se llama así en el gasto y en lo
previsto; en los 3 meses pagados, solo cuando **otra** persona de la casa lo apruebe. Bea lo aprueba.

Lee `.opencode/skills/cdc-ejecutar/SKILL.md`, `cdc-prototipo`, `cdc-accesibilidad` y `cdc-textos`.

## Contexto

- Las pantallas de un gasto (`Gasto`, `Editar gasto`, …) están en `design/opendesign/pantallas/`
  (D6.5): es el modelo a seguir (contenido en `04 · Contenidos`, pantalla con `pantalla(...)`).
- El recorrido ya está en `design/opendesign/recorridos.json`: «10b · Corregir el nombre de algo pagado», con
  `"tarea": "F5"`. `flujos.json` no se toca.
- Las tres pantallas van en la pestaña `Gastos`: `pantalla(..., { pestana: 'Gastos' })` (F6).
- Solo instancias de los componentes que ya hay (D2 y D6); nada redibujado. Si falta algo, a
  `tasks/F5-notas.md` y se para; no se inventa.
- **Los textos son literales** (tabla de abajo). Si falta uno, va a las notas.

## Ficheros

- `design/opendesign/pantallas/` (nuevo): `buildCorregirNombre(page)` con los contenidos y
  las tres pantallas.
- `design/opendesign/scripts/regenerar-pantallas.py`: llama a `buildCorregirNombre(pPantallas)` después de las demás
  pantallas y **antes** de `ordenarPorRecorridos`.
- `design/opendesign/figma/` (`make diseno`) y `ESTADO.md` (la nota).

## Pantallas (textos literales)

| Pantalla | Ventana | Qué lleva |
|---|---|---|
| `Corregir el nombre` | `Ventana · Formulario` (título «Editar «Jabón»») | `Campo` «Nombre» con «Jabón de manos»; `Aviso` Información «Hay 3 meses ya pagados como «Jabon». Para corregirlo también ahí, otra persona de la casa tiene que aprobarlo.»; `Fila de lista` `Con interruptor` «Corregirlo también en lo pagado» (interruptor en Sí); botón Primario «Guardar» |
| `Corrección pendiente` | `Ventana · Detalle` (título «Jabón de manos») | `Distintivo de estado` Pendiente con el texto «Cambio de nombre por aprobar»; texto «Los meses pagados siguen como «Jabon» hasta que otra persona lo apruebe.»; sección «Meses»: `Fila de mes` Pendiente «diciembre de 2026» «4,50 €» y `Fila de mes` Pagado «noviembre de 2026» «3,00 €» |
| `Corrección por aprobar` | `Ventana · Detalle` (título «Cambio de nombre») | Lo que ve Bea: avatar de Ana; texto «Ana quiere cambiar «Jabon» por «Jabón de manos» en 3 meses ya pagados.»; botones Primario «Aprobar» y Peligro «Rechazar» |

## Cómo se comprueba

El criterio: `make diseno && make diseno-lint`, que existan las tres pantallas y
`python3 design/opendesign/scripts/navegacion.py --estricto F5` (el recorrido 10b sale entero, en su sección).

## Al terminar

Ficheros tocados, los nombres de las pantallas y de sus contenidos, y la salida del criterio.

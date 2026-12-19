---
id: UIX.1
titulo: Los componentes nuevos: el control segmentado, el botón de peligro secundario, el velo del diálogo y el importe en el color del texto
estado: hecha
quien: flash
padre: UIX
depende:
intentos: 3
reintentos: 3
criterio: make check && make app-check && test -f app/src/ui/componentes.tsx && grep -qF 'export function ControlSegmentado' app/src/ui/componentes.tsx && grep -qF '"peligro-secundario"' app/src/ui/componentes.tsx && grep -qF 'role="radiogroup"' app/src/ui/componentes.tsx && grep -qF 'campo__importe' app/src/ui/componentes.tsx && grep -qF -- '--overlay-scrim' app/src/estilos/tokens.css && grep -qF 'var(--overlay-scrim)' app/src/estilos/componentes.css && grep -qF '.control-segmentado' app/src/estilos/componentes.css && grep -qF '.boton--peligro-secundario' app/src/estilos/componentes.css && grep -qF 'campo--importe' app/src/estilos/componentes.css
---

# Los componentes nuevos de la pasada de UX

## Objetivo

Añadir a `app/src/ui/componentes.tsx` (y a `app/src/estilos/componentes.css` y
`app/src/estilos/tokens.css`) **cuatro cosas** que la pasada de UX del prototipo (D13) pide y que
la app **todavía no tiene**:

1. **`ControlSegmentado`**: un grupo de radios **accesible** (un `role="radiogroup"`, con las
   **flechas** para moverse y **un único `tabindex=0`**), en vez del desplegable abierto.
2. **La variante de botón `peligro-secundario`**: fondo transparente, borde y texto en `danger`
   (para «decir que no», que no destruye nada).
3. **El velo de los diálogos**: el token `--overlay-scrim` (en claro y en oscuro) y el `::backdrop`
   del `<dialog>` nativo con ese token.
4. **El valor del campo de importe** en el color del texto principal (hoy parece un texto de
   ejemplo en gris).

**No se toca ninguna pantalla**: las pantallas que usan estos componentes son de **UIX.2** (el
control segmentado), **UIX.3** (el velo y los diálogos), **UIX.4** (el botón de peligro
secundario) y **UIX.5** (el campo de importe del registro). Esta subtarea solo deja los
componentes **listos**.

## Contexto

- **Skills que hay que leer antes de tocar nada**:
  - `.opencode/skills/cdc-frontend/SKILL.md` — cómo se construye la interfaz: los componentes del
    prototipo, los tokens, la accesibilidad.
  - `.opencode/skills/cdc-accesibilidad/SKILL.md` — **obligatoria**: el grupo de radios con
    `role="radiogroup"`, un solo tabulador, foco visible, 44 px de alto.
  - `.opencode/skills/cdc-textos/SKILL.md` — **ningún texto escrito dentro de un componente** (salvo
    el de sus propias claves).
  - `.opencode/skills/cdc-ux/SKILL.md` — «Un solo control para elegir entre pocas opciones» y
    «el rojo, solo para el error».
- **Lo que hay hoy** (léelo entero antes de escribir; es el modelo):
  - `app/src/ui/componentes.tsx`:
    - **`Boton`** (línea 34): `type TipoBoton = "primario" | "secundario" | "peligro" | "fantasma"`;
      hace `className={`boton boton--${tipo}`}`. La variante nueva se añade a ese `TipoBoton` y al
      `BotonEnlace` (que tiene el mismo `TipoBoton`).
    - **`Segmentos`** (línea 313): el control de radios que ya hay. **Es un `<fieldset>` con un
      `<legend>`** y un `<input type="radio">` por opción, **cada uno con su `input` encima**
      (`position: absolute; opacity: 0; inset: 0`). **Este NO se toca**: es el control de los
      formularios de editar (el rol de un miembro, el reparto, el idioma) y sigue siendo un
      `fieldset`.
    - **`Campo`** (línea 65): el campo con su `<label>`, su ayuda y su error. **Se toca** para el
      campo de importe.
    - **`Dialogo`** (línea 371): el `<dialog className="dialogo">` nativo, con `showModal()` /
      `close()`, `onCancel` (Escape) y dos botones («Cancelar» y el de confirmar).
  - `app/src/estilos/componentes.css`:
    - `.segmentos`, `.segmentos__opciones`, `.segmentos__opcion` (líneas 298–311): el CSS de
      `Segmentos`.
    - `.boton--primario`, `.boton--secundario`, `.boton--peligro`, `.boton--fantasma` (líneas
      173–176): las variantes de botón.
    - `.dialogo` y `.dialogo::backdrop` (líneas 329–337): el velo es hoy `rgb(0 0 0 / 0.4)`.
    - `.campo`, `.campo__entrada`, `.campo--error`, `.campo__ayuda`, `.campo__error` (líneas
      199–211).
  - `app/src/estilos/tokens.css`: los tokens (líneas 5–52 en `:root`, 54–78 en el modo oscuro) y
    los estilos de texto `.t-*` (líneas 80–89).
- **El plano es el prototipo** (D13, ya hecho):
  - **Control segmentado** (`design/opendesign/components.html`, `crearControlSegmentado`, línea
    1671): una fila de **2 a 4** opciones de **igual ancho** que ocupa todo el ancho, con **una**
    elegida. El marco: fondo `bg/inset`, borde `border/subtle`, radio `radius/sm`. Cada segmento:
    alto `ALTO_BOTON` (44), radio `radius/sm`, fondo `bg/raised` si está elegido y `bg/inset` si
    no; el texto, en `text/primary` (semibold) si está elegido y en `text/secondary` si no. Los
    textos **no** saltan de línea.
  - **Botón `Peligro secundario`** (`design/opendesign/components.html`, `TIPOS_BOTON`, línea 348):
    fondo **transparente** (sin relleno), borde de 1 px en `danger`, texto en `danger`, 44 px de
    alto, radio `radius/md`. Los estados: `Normal`, `Foco`, `Deshabilitado` (gris, con borde a
    trazos) y `Cargando`.
  - **El velo** (`design/opendesign/tokens.css`, líneas 36 y 60): el token `overlay/scrim` vale
    `#0000007A` (48 %) en claro y `#000000A3` (64 %) en oscuro (ver `tasks/UIX-notas.md`, punto 1).
  - **El campo de importe** (D13, punto 10): «En todos los `Campo de importe`, el valor escrito va
    en `text/primary` (hoy parece un texto de ejemplo en gris); el gris queda para cuando está
    vacío».
- **La decisión de la épica** (`tasks/UIX-la-app-con-la-pasada-de-ux.md`, punto 1) y de
  `tasks/UIX-notas.md`, puntos 6 y 7.

## Ficheros

- `app/src/ui/componentes.tsx` — **se toca**: `ControlSegmentado` (nuevo), `TipoBoton` (variante
  nueva), `Campo` (el campo de importe).
- `app/src/estilos/componentes.css` — **se toca**: el CSS de los tres.
- `app/src/estilos/tokens.css` — **se toca**: el token `--overlay-scrim` (en claro y en oscuro).

**No** se tocan: `app/src/pantallas/*`, `app/src/App.tsx`, `app/src/i18n/*`, `app/src/rutas.tsx`,
`app/src/sesion.tsx`, `app/e2e/*`, ni nada de `core/` o `design/`.

## Contrato

### 1 · `ControlSegmentado` (en `app/src/ui/componentes.tsx`, **nuevo**)

```tsx
/**
 * El control segmentado: una fila de 2 a 4 opciones de igual ancho, con una
 * elegida. Es un grupo de radios: se maneja con las flechas.
 */
export function ControlSegmentado<T extends string>(
  { etiqueta, valor, opciones, onCambio }: {
    /** El nombre accesible del control (la etiqueta que lo describe). */
    etiqueta: string;
    /** El valor de la opción elegida. */
    valor: T;
    /** Las opciones, en orden: 2, 3 o 4. */
    opciones: { valor: T; texto: string }[];
    /** Qué hacer al elegir otra opción. */
    onCambio: (valor: T) => void;
  },
): JSX.Element;
```

**Cómo se pinta** (obligatorio, se comprueba en el e2e):

- El contenedor es un `<div className="control-segmentado" role="radiogroup" aria-label={etiqueta}>`.
  **No** es un `<fieldset>`: a diferencia de `Segmentos`, este control **no lleva `<legend>`**
  (la etiqueta es el nombre accesible del grupo, con `aria-label`).
- **Un `<input type="radio">` por opción**, cada uno con:
  - `name` **común** a todas las opciones del grupo (un `useId()` del componente),
  - `value={o.valor}`,
  - `checked={o.valor === valor}`,
  - `onChange={() => onCambio(o.valor)}`,
  - `tabIndex`: **solo el elegido** tiene `tabIndex={0}`; los demás, `tabIndex={-1}`.
- Los `<input>` van **dentro** de un `<label className="control-segmentado__opcion">`, con el texto
  de la opción en un `<span className="control-segmentado__texto">`. Los `<input>` van **ocultos**
  (como los de `Segmentos`: `position: absolute; opacity: 0; inset: 0`), pero **no** con
  `display: none` (si no, no se pueden pulsar con el ratón ni enfocar).
- **El texto de la opción** va en el `<span>`: el `<input>` no lleva texto (así el nombre accesible
  del radio es el de su `<label>`).
- **El grupo se maneja con las flechas** (en el `<div role="radiogroup">`, con `onKeyDown`):
  - `ArrowRight` y `ArrowDown`: la opción **siguiente** (envuelve: de la última a la primera).
  - `ArrowLeft` y `ArrowUp`: la opción **anterior** (envuelve: de la primera a la última).
  - `Home`: la primera. `End`: la última.
  - Al mover con una flecha, **la opción nueva queda elegida** (`onCambio`) y **el foco va a ella**
    (su `<input>` recibe el foco con `.focus()`).
  - `Space` y `Enter`: **eligen** la opción que tiene el foco. (Con un
    `<input type="radio">` nativo, el navegador ya hace esto: **no** hay que impedirlo, pero el
    `onKeyDown` del grupo **no** debe** `preventDefault()` en esas teclas.)
- **El grupo** tiene `tabIndex={-1}` (no es un control tabulable: lo tabulable es el radio elegido,
    que es el único con `tabIndex={0}`).
- **Ojo**: como el `onKeyDown` está en el `<div>` del grupo, **hereda** el evento de los `<input>`
  (que son sus hijos): por eso las flechas se capturan una sola vez.

**El CSS** (en `app/src/estilos/componentes.css`), con los **tokens** (nunca colores sueltos):

- `.control-segmentado`: `display: grid; grid-auto-flow: column; grid-auto-columns: 1fr;` (las
  opciones **de igual ancho**, repartidas todo el ancho), `gap: 2px`, `padding: 2px`,
  `background: var(--bg-inset)`, `border: 1px solid var(--border-subtle)`,
  `border-radius: var(--radius-sm)`.
- `.control-segmentado__opcion`: `position: relative; display: grid; place-items: center;`
  `min-height: var(--alto-boton)` (44 px), `padding: 0 var(--space-2)`,
  `border-radius: calc(var(--radius-sm) - 2px)`, `background: var(--bg-inset)`,
  `color: var(--text-secondary)`, `font-weight: 500`, `text-align: center`, `cursor: pointer`.
- `.control-segmentado__opcion:has(input:checked)`: `background: var(--bg-raised);`
  `color: var(--text-primary); font-weight: 600;` (la elegida sobresale).
  - **Ojo**: `:has()` es compatible con los navegadores actuales (Chromium 105+); si el
    `make app-check` protestara por el CSS (no lo hace: `tsc` no mira el CSS), usa también la
    clase `control-segmentado__opcion--elegida` que pone el componente.
- `.control-segmentado__opcion input:checked`: lo que marca la elegida.
- `.control-segmentado__opcion:focus-within`: el anillo de foco (`:focus-visible` con
  `--focus-ring-outer` y `--focus-ring-inner`, como el resto de la app).
- `.control-segmentado__texto`: `white-space: nowrap; overflow: hidden; text-overflow: ellipsis;`
  (el texto **no** salta de línea; si no cabe, se recorta con puntos suspensivos).

**El texto de la opción no se corta nunca**: el `<span>` tiene `white-space: nowrap` y el
`<label>` `overflow: hidden`, así que un texto largo se recorta **dentro** de su segmento (el
segmento no crece).

### 2 · La variante `peligro-secundario` del botón

- **El tipo**, en `app/src/ui/componentes.tsx`:
  ```tsx
  type TipoBoton = "primario" | "secundario" | "peligro" | "peligro-secundario" | "fantasma";
  ```
  (el valor es **`"peligro-secundario"`**, en minúsculas y con guion: es el que se usa como clase
  CSS `boton--peligro-secundario`).
- **`Boton`** y **`BotonEnlace`** la admiten (los dos usan `TipoBoton`). **No hay que cambiar nada
  más** en ellos: la clase sale sola del `tipo`.
- **El CSS** (en `app/src/estilos/componentes.css`):
  ```css
  .boton--peligro-secundario { background: none; color: var(--danger); border-color: var(--danger); }
  ```
  (fondo transparente, borde y texto en `danger`; los estados `:active`, `:disabled` y el foco son
  los que ya tienen todos los botones).

### 3 · El velo de los diálogos

- **El token**, en `app/src/estilos/tokens.css`, en `:root` (junto a los demás colores) y en el
  `@media (prefers-color-scheme: dark)`:
  ```css
  --overlay-scrim: #0000007A;   /* en :root (claro): negro al 48 % */
  --overlay-scrim: #000000A3;   /* en el modo oscuro: negro al 64 % */
  ```
- **El velo**, en `app/src/estilos/componentes.css`: la regla `.dialogo::backdrop` **deja** de
  tener el color a mano y usa el token:
  ```css
  .dialogo::backdrop { background: var(--overlay-scrim); }
  ```
  (Hoy vale `rgb(0 0 0 / 0.4)`: **se cambia**.)
- **El resto del `Dialogo` no se toca**: el `<dialog>` nativo ya es modal (el velo no recibe el
  clic) y ya se cierra con Escape (`onCancel`).

### 4 · El campo de importe

- **`Campo`** gana una prop nueva:
  ```tsx
  export function Campo(
    { etiqueta, ayuda, error, importe = false, ...resto }:
      & { etiqueta: string; ayuda?: string; error?: string | null; /** Si el campo es de un importe: el valor va en el color del texto. */ importe?: boolean }
      & InputHTMLAttributes<HTMLInputElement>,
  ): JSX.Element;
  ```
- Cuando `importe` es `true`:
  - el `<input>` lleva **además** la clase `campo__entrada campo__entrada--importe`,
  - y el `<div>` que lo envuelve lleva **además** la clase `campo--importe`.
- **El CSS** (en `app/src/estilos/componentes.css`):
  ```css
  .campo__entrada--importe { color: var(--text-primary); }
  ```
  (El valor escrito va en `--text-primary`; el gris del placeholder se queda para cuando está
  vacío.)
- **El `Campo` que ya existe no cambia de aspecto**: sin `importe`, el color del texto es el de
  antes.

## Requisitos

1. `ControlSegmentado` está **exportado** en `app/src/ui/componentes.tsx`, con la firma del
   contrato, y **no** pinta ningún texto escrito (solo lo que le pasan).
2. El control segmentado tiene **`role="radiogroup"`** y **`aria-label`** con la etiqueta que le
   pasan.
3. Cada opción es un **`<input type="radio">`** con su `<label>`, y **solo el elegido** tiene
   `tabIndex={0}` (los demás, `-1`).
4. Las **flechas** (y `Home`/`End`) **mueven** la elección y **mueven el foco**: con `ArrowRight` se
   elige la siguiente (envuelve) y el foco va a ella.
5. `Space` y `Enter` **eligen** la opción enfocada (el `onKeyDown` del grupo **no** los
   `preventDefault()`).
6. El CSS de `.control-segmentado` (y sus partes) está en `app/src/estilos/componentes.css`, **con
   tokens** (ningún color ni medida a mano), y los segmentos son **de igual ancho** (`1fr` cada uno)
   y de **44 px** de alto (`--alto-boton`).
7. El texto de una opción **no salta de línea** (`white-space: nowrap`) y el segmento **no crece**.
8. `TipoBoton` tiene el valor **`"peligro-secundario"`**, y `Boton` y `BotonEnlace` lo admiten.
9. El CSS `.boton--peligro-secundario` está, con `--danger` para el texto y el borde, y **sin**
   fondo.
10. El token `--overlay-scrim` está en `app/src/estilos/tokens.css`, en `:root` **y** en el modo
    oscuro, con los valores `#0000007A` y `#000000A3`.
11. `.dialogo::backdrop` usa `var(--overlay-scrim)` (ya **no** tiene un color a mano).
12. `Campo` tiene la prop `importe`; con ella, el `<input>` lleva `campo__entrada--importe` y el
    `<div>` `campo--importe`, y el CSS pone el color del texto en `--text-primary`.
13. **`Segmentos` no se toca** (sigue siendo el `<fieldset>` de los formularios de editar).
14. **Ningún texto visible está escrito en el componente**: todo sale de `t("clave")` o de lo que le
    pasan.
15. `make app-check` pasa y `make app-e2e E2E=acceso-y-casas` **sigue pasando** (los componentes
    nuevos no rompen nada: aún no los usa ninguna pantalla).
16. Los comentarios del código están en **castellano** y explican el porqué.

## Verificación

`make check && make app-check && make app-textos && make app-e2e E2E=acceso-y-casas`.

- `make check` (formato, lint y tipos del núcleo y del repositorio) sale con **0**.
- `make app-check` (los tipos de la app) sale con **0**.
- `make app-textos` **no falla** (esta subtarea **no añade ni quita claves**).
- `make app-e2e E2E=acceso-y-casas` **pasa** (el recorrido de UI1, con axe): 0 fallos de axe y
  ningún error en la consola.
- A mano (con `make app-dev`): nada cambia todavía en las pantallas (los componentes nuevos no las
  usan).

## Fuera de alcance

- **Usar** el control segmentado en las pantallas (el filtro de «Gastos», el tipo de «Nuevo
  gasto», el rol de «Añadir a alguien», el origen del dinero del pago): es de **UIX.2**.
- **Usar** el botón `peligro-secundario` y los diálogos con «Entendido»: es de **UIX.4**.
- **Usar** el campo de importe en el registro: es de **UIX.5**.
- **El velo de los diálogos** como una capa propia (el velo es el `::backdrop` del `<dialog>`
  nativo): **ya está** con esta subtarea.
- **Los tokens de texto y las escalas** (`--text-*`, `--escala-*`): son de **UIX.6**.
- **La red de seguridad** (el `LimiteDeError`): es de **UIX.8**.

## Informe

Los ficheros tocados, las firmas nuevas (`ControlSegmentado`, `Campo` con `importe`, `TipoBoton`),
el CSS añadido, y la salida de `make check`, `make app-check`, `make app-textos` y
`make app-e2e E2E=acceso-y-casas`.

## Revisión (MiniMax‑M3)

- [ ] `ControlSegmentado` está, exportado, con la firma del contrato.
- [ ] El grupo tiene `role="radiogroup"` y `aria-label` con la etiqueta que le pasan.
- [ ] **Un solo `tabIndex={0}`**: el del radio elegido (los demás, `-1`).
- [ ] Las **flechas** mueven la elección y el foco (envuelven), y `Home`/`End` van al primer y al
      último.
- [ ] `Space` y `Enter` eligen la opción enfocada (no están `preventDefault`).
- [ ] Los segmentos son **de igual ancho** (`grid-auto-columns: 1fr`) y de **44 px** (`--alto-boton`).
- [ ] El texto de una opción **no salta de línea**.
- [ ] `TipoBoton` tiene `"peligro-secundario"` y `.boton--peligro-secundario` usa `--danger` para el
      texto y el borde, **sin fondo**.
- [ ] `--overlay-scrim` está en `tokens.css` en claro (`#0000007A`) y en oscuro (`#000000A3`), y
      `.dialogo::backdrop` lo usa (ya **no** hay un `rgb(` a mano).
- [ ] `Campo` tiene la prop `importe` y el CSS pone el color del texto en `--text-primary`.
- [ ] **`Segmentos` no se ha tocado**.
- [ ] `grep -nE '#[0-9A-Fa-f]{3,8}|rgb\(' app/src/estilos/componentes.css` no da **ningún** color
      suelto nuevo (el `#0000007A` y el `#000000A3` solo en `tokens.css`).
- [ ] `make check`, `make app-check` y `make app-e2e E2E=acceso-y-casas` pasan.

---
id: UI2.3
titulo: Los componentes del prototipo que faltan para los gastos y el mes, con su CSS
estado: hecha
quien: flash
padre: UI2
depende:
intentos: 0
reintentos: 3
criterio: make check && make app-check && test -f app/src/ui/componentes.tsx && grep -qF 'export function FilaGasto' app/src/ui/componentes.tsx && grep -qF 'export function SelectorOpciones' app/src/ui/componentes.tsx && grep -qF 'export function Contador' app/src/ui/componentes.tsx && grep -qF 'export function DistintivoEstado' app/src/ui/componentes.tsx && grep -qF 'export function FilaPersona' app/src/ui/componentes.tsx && grep -qF 'export function FilaMes' app/src/ui/componentes.tsx && grep -qF 'export function TarjetaImporte' app/src/ui/componentes.tsx && grep -qF 'export function Casilla' app/src/ui/componentes.tsx && grep -qF '.fila-gasto' app/src/estilos/componentes.css && grep -qF '.contador' app/src/estilos/componentes.css && grep -qF '.selector-opciones' app/src/estilos/componentes.css && grep -qF '.tarjeta-importe' app/src/estilos/componentes.css
---

# Los componentes que faltan para los gastos y el mes

## Objetivo

Añadir a `app/src/ui/componentes.tsx` los **componentes del prototipo** que las pantallas de
UI2 necesitan y que **aún no están** en la app, con su CSS en
`app/src/estilos/componentes.css` (con los **tokens** de `app/src/estilos/tokens.css`, nunca
colores sueltos).

Los que faltan son estos **siete**:

| Componente del prototipo | Para qué | Variantes |
|---|---|---|
| **Fila de gasto** | La fila de un gasto en la lista de gastos y en el mes | `Normal`, `Con estado` |
| **Selector de opciones** | El desplegable (el tipo de gasto, cada cuánto se repite, el filtro de la lista) | `Cantidad` (4 o 5), `Estado` (`Cerrado`, `Abierto`) |
| **Contador** | El número con «−» y «+» de la pantalla de porcentajes | `Tipo=Número` |
| **Distintivo de estado** | El estado de un cargo, un mes o un pago | `Pagado`, `Parcial`, `Pendiente`, `Aplazado`, `No se paga` |
| **Fila de persona** | La fila de una persona (responsables, partes del gasto) | `Sin casilla`, `Marcada`, `Sin marcar` |
| **Fila de mes** | La fila de un mes de un gasto | `Pendiente`, `Pagado` |
| **Tarjeta de importe** | Las tarjetas con un importe (previsto, pagado, falta, en el bote) | `Tono` (`Neutro`, `A favor`, `Debe`), `Tamaño` (`Normal`, `Pequeño`) |

Y además la **casilla** (la del «Fila de persona», con su casilla), que sale de `Casilla` del
prototipo (`Estado=Marcada`, `Estado=Sin marcar`).

**Ojo**: `Fila` (la de lista), `Campo`, `Boton`, `Avatar`, `Aviso`, `Segmentos`, `Interruptor`,
`Dialogo`, `DistintivoRol`, `Ventana`, `VentanaFormulario`, `BarraConVolver` y `BarraPrincipal`
**ya existen** y **no se tocan**.

## Contexto

- **Skills que hay que leer antes de tocar nada**:
  - `.opencode/skills/cdc-frontend/SKILL.md` — cómo se construye la interfaz: los cuatro estados,
    los formularios, el dinero y los nombres.
  - `.opencode/skills/cdc-accesibilidad/SKILL.md` — **obligatoria**: foco visible, zona pulsable de
    **44 px**, cada control con nombre accesible, nada que dependa solo del color.
  - `.opencode/skills/cdc-textos/SKILL.md` — los textos salen de `t("clave")`; **ningún texto
    escrito en el componente**.
  - `.opencode/skills/cdc-dinero/SKILL.md` — el dinero se enseña con `euros(centimos)`.
- **El plano es el prototipo**: `design/opendesign/components.html`. Los **nombres** y las **variantes**
  son los de ahí:
  - **Fila de gasto** (`crearFilaGasto`, línea 1248): el nombre, el detalle (cada cuánto se paga) a
    la izquierda y el importe a la derecha; en la variante `Con estado`, el **distintivo debajo del
    importe**. Alto: `ALTO_FILA`; el importe va con el estilo `Importe` (16 px, semibold).
  - **Selector de opciones** (`crearSelectorOpciones`, línea 1476): una caja con el **valor elegido**
    a la izquierda y el **chevron** a la derecha; en la variante `Abierto`, debajo, los segmentos
    (uno por opción) en un marco con fondo `bg/inset`, y el **elegido** con fondo `bg/surface` y
    borde `border/subtle`. Los segmentos se llaman por su número: `Segmento · 1` … `Segmento · N`.
  - **Contador** (`crearContador`, línea 1421): un botón «−», el número (ancho fijo de 32 px) y un
    botón «+». Los dos botones son de 44 × 44.
  - **Distintivo de estado** (`crearDistintivoEstado`, línea 828): los cinco estados, cada uno con
    su color, su **icono** y su **texto** (para que el estado no se diga solo con el color):
    - `Pagado`: fondo `paid/soft`, color `paid`, icono de check, texto «Pagado».
    - `Parcial`: fondo `partial/soft`, color `partial`, icono de medio disco, texto «Parcial».
    - `Pendiente`: fondo `pending/soft`, color `pending`, icono de reloj, texto «Pendiente».
    - `Aplazado`: fondo `pending/soft`, color `pending`, icono de chevron a la derecha, texto
      «Aplazado».
    - `No se paga`: fondo `bg/inset`, color `text/secondary`, icono de cruz, texto «No se paga».
  - **Fila de persona** (`crearFilaPersona`, línea 1140): el avatar (32 px), el nombre y, a la
    derecha, el estado (un texto, como «Tú») y la **casilla** (en las variantes con casilla) o el
    **distintivo** (en la variante `Sin casilla`).
  - **Fila de mes** (`crearFilaMes`, línea 1316): el mes y, debajo, el importe; a la derecha, el
    **distintivo** de estado.
  - **Tarjeta de importe** (`crearTarjetaImporte`, línea 1631): la etiqueta (pequeña, gris), el
    importe (32 px en `Normal`, 16 px en `Pequeño`) y el apoyo (pequeño, gris). Los tonos:
    `Neutro` (importe en `text/primary`), `A favor` (en `paid`), `Debe` (en `danger`).
  - **Casilla** (`crearCasilla`, en el mismo fichero): un cuadrado de 24 px con el check cuando está
    marcada.
- **La app hoy**:
  - `app/src/ui/componentes.tsx`: los componentes que ya hay (léelo **entero** antes de escribir:
    es el modelo de cómo se escribe un componente aquí).
  - `app/src/estilos/componentes.css`: el CSS de esos componentes, con los **tokens** (nunca
    colores sueltos).
  - `app/src/estilos/tokens.css`: los tokens (`--bg-surface`, `--text-primary`, `--text-secondary`,
    `--border-subtle`, `--border-strong`, `--bg-inset`, `--accent`, `--accent-soft`, `--paid`,
    `--paid-soft`, `--partial`, `--partial-soft`, `--pending`, `--pending-soft`, `--danger`,
    `--danger-soft`, `--space-*`, `--radius-*`, `--alto-boton`, `--alto-fila`).
  - `app/src/ui/iconos.tsx`: los iconos que ya hay (`IconoCheck`, `IconoError`, `IconoChevron`,
    `IconoVolver`, `IconoMas`, `IconoLapiz`, `IconoAbajo`, `IconoCasa`, `IconoGastos`,
    `IconoReloj`, `IconoCuenta`). **Faltan** el de **reloj** (el de «Pendiente») y el de **cruz**
    (el de «No se paga»): hay que **añadirlos** en ese fichero, con el mismo estilo (SVG de 24 × 24,
    `currentColor`, `aria-hidden`).
  - `app/src/i18n/index.tsx`: `useT()` da `t`, `tn`, `euros` y `error`.
- **Los cuatro estados de una pantalla** no van aquí: son de cada pantalla (de **UI2.5** en adelante).

## Ficheros

- `app/src/ui/componentes.tsx` — **se toca**: los ocho componentes nuevos.
- `app/src/ui/iconos.tsx` — **se toca**: el icono del reloj y el de la cruz.
- `app/src/estilos/componentes.css` — **se toca**: el CSS de los componentes nuevos.

**No** se tocan: `app/src/estilos/tokens.css` (los tokens ya están), `app/src/pantallas/*`,
`app/src/i18n/*`, `app/src/reparto/*`, ni nada de `core/` o `design/`.

## Contrato

### En `app/src/ui/iconos.tsx` (se toca)

Dos iconos nuevos, con **el mismo estilo** que los que ya hay (SVG de 24 × 24, `currentColor`,
`aria-hidden="true"`, `focusable="false"`):

```tsx
/** El reloj: el icono del estado «Pendiente». */
export const IconoReloj = () => ...
/** La cruz: el icono del estado «No se paga». */
export const IconoCerrar = () => ...
```

**Ojo**: `IconoReloj` **ya existe** (línea 39): es el icono de la **pestaña «Pagos»**. **No lo
cambies**: añade **otro** icono para el reloj (el del distintivo) con otro nombre, por ejemplo
`IconoPendiente`. Los dos nombres que se usan en el contrato de abajo son `IconoPendiente` (el
reloj) y `IconoCerrar` (la cruz).

### En `app/src/ui/componentes.tsx` (se toca)

**Todos** los componentes nuevos se exportan con estos nombres y estas firmas:

```tsx
/** El estado de un cargo, un mes o un pago: con su icono y su texto. */
export function DistintivoEstado({ estado }: { estado: "pagado" | "parcial" | "pendiente" | "aplazado" | "noSePaga" }): JSX.Element;

/** La fila de un gasto: su nombre, cada cuánto se paga y su importe. */
export function FilaGasto(
  { titulo, detalle, importe, estado }: {
    titulo: string;
    detalle?: string;
    importe: string;
    /** El estado (con su distintivo debajo del importe); si no, la fila no lo lleva. */
    estado?: ReactNode;
  },
): JSX.Element;

/** La fila de un mes de un gasto: el mes, lo que se prevé y su estado. */
export function FilaMes(
  { mes, importe, estado }: {
    mes: string;
    importe: string;
    /** El estado (con su distintivo). */
    estado: ReactNode;
  },
): JSX.Element;

/** La fila de una persona: su avatar, su nombre y lo que lleva a la derecha. */
export function FilaPersona(
  { nombre, estado, casilla, marcada, onCambio }: {
    nombre: string;
    /** El texto de la derecha (como «Tú»); si no, no se ve. */
    estado?: string;
    /** Si lleva casilla (para marcar responsables). */
    casilla?: boolean;
    /** Si la casilla está marcada. */
    marcada?: boolean;
    /** Qué hacer al cambiar la casilla (solo si lleva casilla). */
    onCambio?: (marcada: boolean) => void;
  },
): JSX.Element;

/** La casilla de la fila de persona. */
export function Casilla(
  { marcada, onCambio, etiqueta }: {
    marcada: boolean;
    onCambio: (marcada: boolean) => void;
    /** El nombre accesible (la etiqueta). */
    etiqueta: string;
  },
): JSX.Element;

/** El desplegable: el valor elegido y, si está abierto, las opciones. */
export function SelectorOpciones(
  { valor, opciones, abierto, onCambio, etiqueta }: {
    /** El valor elegido (el texto que se ve). */
    valor: string;
    /** Las opciones: cada una, su texto y su valor. */
    opciones: { valor: string; texto: string }[];
    /** Si el desplegable está abierto (se ven las opciones). */
    abierto?: boolean;
    /** Qué hacer al elegir una opción. */
    onCambio?: (valor: string) => void;
    /** El nombre accesible del control. */
    etiqueta: string;
  },
): JSX.Element;

/** El contador: el «−», el número y el «+». */
export function Contador(
  { valor, onCambio, etiqueta, min = 0, max = 100 }: {
    valor: number;
    /** Qué hacer al cambiar el número. */
    onCambio: (valor: number) => void;
    /** El nombre accesible del control (el nombre de la persona). */
    etiqueta: string;
    min?: number;
    max?: number;
  },
): JSX.Element;

/** La tarjeta con un importe: la etiqueta, el importe y el apoyo. */
export function TarjetaImporte(
  { etiqueta, importe, apoyo, tono = "neutro", tamano = "normal" }: {
    etiqueta: string;
    importe: string;
    /** El texto de apoyo (pequeño, gris); si no, no se ve. */
    apoyo?: string;
    /** El tono: `neutro`, `aFavor` o `debe`. */
    tono?: "neutro" | "aFavor" | "debe";
    /** El tamaño: `normal` (importe grande) o `pequeno` (importe pequeño). */
    tamano?: "normal" | "pequeno";
  },
): JSX.Element;
```

**Reglas de todos ellos** (de `tasks/UI-diseno.md` y `cdc-accesibilidad`):

- **Ningún texto escrito dentro del componente**: lo que se pinta es lo que le pasan (o `t("clave")`
  para lo del propio componente, como el texto del distintivo).
- El **distintivo de estado** pinta **su** texto, y sale de `t("estado.pagado")`, `t("estado.parcial")`,
  `t("estado.pendiente")`, `t("estado.aplazado")` y `t("estado.noSePaga")`. **Esas cinco claves hay que
  añadirlas a `app/src/i18n/es.ts`** con **estos textos, letra por letra**:
  - `estado.pagado`: `Pagado`
  - `estado.parcial`: `Parcial`
  - `estado.pendiente`: `Pendiente`
  - `estado.aplazado`: `Aplazado`
  - `estado.noSePaga`: `No se paga`
  (Los **textos del prototipo**, de `ESTADOS_DISTINTIVO` en `design/opendesign/components.html`, línea 816.)
  **Las cinco claves se añaden solo a `es.ts`**: `ca.ts` y `en.ts` **no se tocan** (las traducciones
  las hace el principal por tandas; `make app-textos` dice qué falta y **no falla** por eso).
- El **icono** del distintivo va **con su texto**: el estado **no** se dice solo con el color.
- Los **botones del `Contador`** («−» y «+») miden **44 × 44** (`--alto-boton`) y tienen nombre
  accesible: el «−» es «Quitar» y el «+» es «Añadir» (**con el nombre de la persona**:
  «Quitar a Ana», «Añadir a Ana»), con la clave `contador.quitar` (`Quitar`) y `contador.añadir`
  (`Añadir`), y el nombre completo se arma con `t("contador.quitar", { nombre: etiqueta })` /
  `t("contador.añadir", { nombre: etiqueta })`. Las dos claves, en `es.ts`:
  - `contador.quitar`: `Quitar a {nombre}`
  - `contador.añadir`: `Añadir a {nombre}`
  Y el **número** del contador es un `<input type="number">` con su `<label>` (el nombre de la
  persona, que le pasa quien lo usa) y con `aria-valuemin`/`aria-valuemax` (los de `min` y `max`).
- El **`SelectorOpciones`** es un `<button>` con `aria-haspopup="listbox"` y `aria-expanded`, y las
  opciones son un `role="listbox"` con `role="option"` (la elegida, con `aria-selected="true"`). Se
  elige **con el teclado**: con las flechas y con Intro.
- La **`Casilla`** es un `<input type="checkbox">` con su `<label>` (el `etiqueta` que le pasan) y
  con el check del prototipo (un check dibujado, no el del navegador).
- El **`FilaGasto`**, el **`FilaMes`** y la **`FilaPersona`** usan las clases nuevas
  (`fila-gasto`, `fila-mes`, `fila-persona`) con **el mismo aspecto** que las filas que ya hay
  (`.fila`): fondo `bg-surface`, borde `border-subtle`, radio `radius-md`, alto mínimo `alto-fila`.
- La **`TarjetaImporte`** usa la clase `tarjeta-importe` (y `tarjeta-importe--pequeno` para el
  tamaño pequeño, `tarjeta-importe--debe` y `tarjeta-importe--a-favor` para los tonos).

### En `app/src/estilos/componentes.css` (se toca)

Las clases nuevas, **con los tokens** (nunca un color suelto):

- `.fila-gasto`, `.fila-mes`, `.fila-persona`: como `.fila`, pero con el importe a la derecha y
  el detalle debajo del título.
- `.fila-gasto__importe`, `.fila-mes__importe`: el importe (16 px, semibold, `text-primary`).
- `.fila-persona__estado`: el texto de la derecha (14 px, `text-secondary`).
- `.contador`: el contador (los dos botones, el número en el medio con **ancho fijo de 32 px**).
- `.contador__valor`: el `<input type="number">` (sin bordes ni fondo: se ve como el texto).
- `.selector-opciones`, `.selector-opciones__valor`, `.selector-opciones__opciones`,
  `.selector-opciones__opcion`: el desplegable (el valor a la izquierda, el chevron a la derecha;
  las opciones en un marco con fondo `bg-inset`, la elegida con `bg-surface`).
- `.casilla`: la casilla (24 × 24, borde `border-strong`, marcada con el check de `accent`).
- `.tarjeta-importe`, `.tarjeta-importe--pequeno`, `.tarjeta-importe--debe`,
  `.tarjeta-importe--a-favor`: la tarjeta con el importe.
- `.distintivo--pagado`, `.distintivo--parcial`, `.distintivo--pendiente`,
  `.distintivo--aplazado`, `.distintivo--no-se-paga`: los cinco estados del distintivo.

Los colores de los estados: `paid`/`paid-soft`, `partial`/`partial-soft`, `pending`/`pending-soft`,
`bg-inset` y `text-secondary`.

## Requisitos

1. Los **ocho** componentes nuevos están en `app/src/ui/componentes.tsx`, **exportados**, con las
   firmas del contrato.
2. El CSS de los ocho está en `app/src/estilos/componentes.css`, **con los tokens** de
   `app/src/estilos/tokens.css`: **ningún color ni tamaño escrito a mano**.
3. El **distintivo de estado** tiene los **cinco** estados, cada uno con su **icono** y su **texto**
   (el estado no se dice solo con el color).
4. Las **cinco** claves `estado.*` y las **dos** `contador.*` están en `app/src/i18n/es.ts` con los
   textos **exactos** del contrato.
5. `ca.ts` y `en.ts` **no se tocan**.
6. **Ningún texto escrito dentro de un componente** (salvo el del distintivo, que sale de `t(...)`).
7. Los botones del `Contador` miden **44 × 44** (`--alto-boton`) y tienen **nombre accesible** con el
   nombre de la persona.
8. El `SelectorOpciones` se usa **con el teclado** (flechas e Intro) y dice si está abierto
   (`aria-expanded`).
9. La `Casilla` es un `<input type="checkbox">` con su `<label>`.
10. El `Contador` **también** se puede escribir (es un `<input type="number">` con su `<label>`), y
    su número está entre `min` y `max`.
11. Los iconos del reloj y de la cruz están en `app/src/ui/iconos.tsx`, con el **mismo estilo** que
    los que ya hay, y `IconoReloj` (el de la pestaña «Pagos») **no se ha tocado**.
12. El foco es **visible** en todos los controles nuevos (`:focus-visible` con
    `--focus-ring-outer`, como el resto de la app).
13. Los componentes nuevos **no rompen** los que ya hay: `make app-check` pasa y
    `make app-e2e E2E=acceso-y-casas` sigue pasando (el recorrido de UI1).
14. Los comentarios del código están en **castellano** y explican el porqué.

## Verificación

Esta subtarea **no tiene tests** (son componentes): se comprueba con los tipos, el CSS y el
recorrido que ya existe.

- `make check` (formato, lint y tipos del núcleo y del repositorio) sale con **0**.
- `make app-check` (los tipos de la app) sale con **0**.
- `make app-textos` **no falla**: dice que faltan las siete claves nuevas en `ca` y en `en`, y
  **no** dice que sobra ninguna.
- `make app-e2e E2E=acceso-y-casas` **pasa** (el recorrido de UI1, con axe): los componentes nuevos
  no han roto nada.
- A mano, con `make app-dev` (http://localhost:5173): no se ve nada raro en las pantallas que ya
  hay.

## Fuera de alcance

- **Las pantallas** de gastos, mes, reservas, precio sugerido y plan de pagos: son de **UI2.5** en
  adelante.
- **La pantalla de porcentajes** (que usa el `Contador`): es de **UI2.4**.
- **El filtro por tipo de gasto de la lista**: es de **UI2.5**.
- **Los textos en `ca.ts` y `en.ts`**: los traduce el principal por tandas.
- **El `README` de la app**: es de **UI2.14**.

## Informe

Los componentes añadidos (con su firma), las clases de CSS nuevas, las claves de `es.ts` añadidas y
la salida de `make check`, `make app-check`, `make app-textos` y `make app-e2e E2E=acceso-y-casas`.

## Revisión (MiniMax‑M3)

- [ ] Los **ocho** componentes están, con las firmas del contrato, y **exportados**.
- [ ] El CSS de los ocho está, **con tokens**: `grep -nE '#[0-9A-Fa-f]{3,8}|rgb\('
      app/src/estilos/componentes.css` no da **ningún** color suelto nuevo.
- [ ] El distintivo de estado tiene los **cinco** estados, con **icono y texto** (no solo color).
- [ ] Las **siete** claves nuevas están en `es.ts` con los textos exactos, y `ca.ts` y `en.ts` **no se
      han tocado**.
- [ ] El `Contador` se puede **escribir** y tiene `<label>`; los botones «−» y «+» son de 44 × 44 y
      su nombre accesible lleva el nombre de la persona.
- [ ] El `SelectorOpciones` se usa con el teclado y dice si está abierto.
- [ ] La `Casilla` es un `checkbox` con su `<label>`.
- [ ] `IconoReloj` (el de la pestaña «Pagos») **no se ha tocado**.
- [ ] `make check`, `make app-check` y `make app-e2e E2E=acceso-y-casas` pasan.

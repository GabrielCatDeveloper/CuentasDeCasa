---
id: UI3.1
titulo: Los componentes del prototipo que faltan para los saldos, la cuota y la cuenta personal, con su CSS
estado: pendiente
quien: flash
padre: UI3
depende:
intentos: 0
reintentos: 3
criterio: make check && make app-check && make app-textos && test -f app/src/ui/componentes.tsx && grep -qF 'export function Opcion' app/src/ui/componentes.tsx && grep -qF 'export function BotonPequeno' app/src/ui/componentes.tsx && grep -qF 'export function EstadoVacio' app/src/ui/componentes.tsx && grep -qF 'export function FilaSaldo' app/src/ui/componentes.tsx && grep -qF '.opcion' app/src/estilos/componentes.css && grep -qF '.boton--pequeno' app/src/estilos/componentes.css && grep -qF '.estado-vacio' app/src/estilos/componentes.css && grep -qF '.fila-saldo' app/src/estilos/componentes.css
---

# Los componentes que faltan para los saldos, la cuota y la cuenta personal

## Objetivo

Añadir a `app/src/ui/componentes.tsx` los **componentes del prototipo** que las pantallas de
UI3 necesitan y que **aún no están** en la app, con su CSS en
`app/src/estilos/componentes.css` (con los **tokens** de `app/src/estilos/tokens.css`, nunca
colores sueltos).

Los que faltan son estos **cuatro**:

| Componente del prototipo | Para qué | Variantes |
|---|---|---|
| **Opción** | La opción única (el radio) de «Lo que me sobre» y de «Apuntar una deuda» | `Estado` (`Marcada`, `Sin marcar`) |
| **Botón pequeño** | Los botones «Aceptar» y «Rechazar» de «Mis deudas» y de «Deuda por aceptar» | `Tipo` (`Primario`, `Peligro`, `Peligro secundario`) |
| **Estado vacío** | El estado vacío de «Sin deudas» (y el de «Contactos» sin ninguno) | `Icono` (`Gastos`, `Deudas`, `Casa`, `Aviso`, `Hecho`) |
| **Fila de saldo** | La fila de una persona en «Saldos»: su avatar, su nombre y su saldo **con signo** | — |

**Ojo**: `Fila`, `Campo`, `Boton`, `Avatar`, `Aviso`, `Segmentos`, `Interruptor`, `Dialogo`,
`DistintivoRol`, `DistintivoEstado`, `FilaGasto`, `FilaMes`, `FilaPersona`, `Casilla`,
`TarjetaImporte`, `SelectorOpciones`, `Contador`, `ControlSegmentado`, `Ventana`,
`VentanaFormulario`, `BarraConVolver` y `BarraPrincipal` **ya existen** y **no se tocan**.

## Contexto

- **Skills que hay que leer antes de tocar nada**:
  - `.opencode/skills/cdc-frontend/SKILL.md` — cómo se construye la interfaz: los cuatro estados,
    los formularios, el dinero y los nombres.
  - `.opencode/skills/cdc-accesibilidad/SKILL.md` — **obligatoria**: foco visible, zona pulsable de
    **44 px**, cada control con nombre accesible, nada que dependa solo del color.
  - `.opencode/skills/cdc-textos/SKILL.md` — los textos salen de `t("clave")`; **ningún texto
    escrito en el componente**.
  - `.opencode/skills/cdc-dinero/SKILL.md` — el dinero se enseña con `euros(centimos)` y el saldo
    **con signo**: `+` o `−` (signo menos **U+2212**, no un guion).
- **El plano es el prototipo**: `design/build/20-componentes.js`. Los **nombres** y las **variantes**
  son los de ahí:
  - **Opción** (`crearOpcion`, línea 1173): el círculo (24 × 24) con el punto dentro cuando está
    marcada, y el texto **al lado** (no debajo: las frases de UI3 son largas y apiladas se saldrían
    del ancho). Sin fondo ni borde propios: los lleva la tarjeta donde se ponga. El círculo marcado
    lleva el borde de `accent` y el punto de `text/on-accent`; el sin marcar, el fondo de `bg/surface`
    y el borde de `border/strong`.
  - **Botón pequeño** (`crearBotonPequeno`, línea 436): alto `--alto-boton`, texto de etiqueta
    (14 px), `Primario` con fondo `accent` y texto `text/on-accent`, `Peligro` con fondo `danger` y
    texto `text/on-accent`, `Peligro secundario` **sin fondo**, con el borde y el texto en `danger`.
  - **Estado vacío** (`crearEstadoVacio`, línea 2026): una tarjeta con el icono (36 × 36, en
    `text/secondary`), el título (18 px, semibold), el texto (16 px, `text/secondary`) y un botón
    primario. Los cinco iconos: `report` (las barras, de los gastos), `scale` (la balanza, de las
    deudas), `home` (la casa), `cruz` (el aviso) y `check` (el hecho).
  - **Fila de saldo**: la **«Fila de persona»** del prototipo (`crearFilaPersona`, línea 1140) con
    el **importe con signo** en la esquina superior derecha (donde la «Fila de persona» lleva el
    estado) y, debajo del nombre, un detalle opcional (el prototipo pone ahí «Quiere que se lo
    devuelvan» o «Tú»). En la app, la «Fila de persona» ya existe (`FilaPersona`): esta variante
    añade el **importe** y el **detalle**.
- **La app hoy**:
  - `app/src/ui/componentes.tsx`: los componentes que ya hay (**léelo entero antes de escribir**:
    es el modelo de cómo se escribe un componente aquí).
  - `app/src/estilos/componentes.css`: el CSS de esos componentes, con los **tokens** (nunca
    colores sueltos).
  - `app/src/estilos/tokens.css`: los tokens (`--bg-surface`, `--bg-inset`, `--text-primary`,
    `--text-secondary`, `--text-on-accent`, `--border-subtle`, `--border-strong`, `--accent`,
    `--danger`, `--space-*`, `--radius-*`, `--alto-boton`, `--alto-fila`).
  - `app/src/ui/iconos.tsx`: los iconos que ya hay (`IconoCheck`, `IconoError`, `IconoChevron`,
    `IconoVolver`, `IconoMas`, `IconoLapiz`, `IconoAbajo`, `IconoCasa`, `IconoGastos`,
    `IconoReloj`, `IconoCuenta`, `IconoPendiente`, `IconoCerrar`, `IconoParcial`).
    **Faltan** los de la balanza (`scale`), las barras (`report`) y el aviso (`cruz`): hay que
    **añadirlos** en ese fichero, con el mismo estilo (SVG de 24 × 24, `currentColor`,
    `aria-hidden`, `focusable="false"`). El de la casa **ya existe** (`IconoCasa`): no lo cambies.
  - `app/src/i18n/index.tsx`: `useT()` da `t`, `tn`, `euros` y `error`.
- **Los cuatro estados de una pantalla** no van aquí: son de cada pantalla (de **UI3.2** en adelante).

## Ficheros

- `app/src/ui/componentes.tsx` — **se toca**: los cuatro componentes nuevos.
- `app/src/ui/iconos.tsx` — **se toca**: el icono de la balanza, el de las barras y el del aviso.
- `app/src/estilos/componentes.css` — **se toca**: el CSS de los componentes nuevos.

**No** se tocan: `app/src/estilos/tokens.css` (los tokens ya están), `app/src/pantallas/*`,
`app/src/i18n/*`, `app/src/reparto/*`, ni nada de `core/` o `design/`.

## Contrato

### En `app/src/ui/iconos.tsx` (se toca)

Tres iconos nuevos, con **el mismo estilo** que los que ya hay (SVG de 24 × 24, `currentColor`,
`aria-hidden="true"`, `focusable="false"`, y el `tam` opcional como `IconoCheck`):

```tsx
/** La balanza: el icono del estado vacío de las deudas. */
export const IconoBalanza = () => ...
/** Las barras: el icono del estado vacío de los gastos. */
export const IconoBarras = () => ...
/** El aviso: el icono del estado vacío de un error. */
export const IconoAviso = () => ...
```

**Ojo**: `IconoCasa` **ya existe**: no lo cambies. Los tres nombres que usa el contrato son
`IconoBalanza`, `IconoBarras` e `IconoAviso`.

### En `app/src/ui/componentes.tsx` (se toca)

**Todos** los componentes nuevos se exportan con estos nombres y estas firmas:

```tsx
/** La opción única (el radio): el círculo y, al lado, su texto. */
export function Opcion(
  { marcada, onCambio, etiqueta, children }: {
    /** Si la opción está marcada. */
    marcada: boolean;
    /** Qué hacer al marcarla (solo si es la elegida). */
    onCambio?: (marcada: boolean) => void;
    /** El nombre accesible de la opción (el texto que se ve, si no se pasa por children). */
    etiqueta: string;
    /** El texto de la opción. */
    children: ReactNode;
  },
): JSX.Element;

/** El botón pequeño: el de «Aceptar» y «Rechazar». */
export function BotonPequeno(
  { tipo = "primario", ...resto }:
    & { tipo?: "primario" | "peligro" | "peligro-secundario" }
    & ButtonHTMLAttributes<HTMLButtonElement>,
): JSX.Element;

/** El estado vacío: su icono, su título, su texto y un botón. */
export function EstadoVacio(
  { icono = "hecho", titulo, texto, accion }: {
    /** El icono: `gastos`, `deudas`, `casa`, `aviso` o `hecho`. */
    icono?: "gastos" | "deudas" | "casa" | "aviso" | "hecho";
    /** El título. */
    titulo: string;
    /** El texto de debajo. */
    texto?: string;
    /** El botón de abajo: su texto y qué hace al pulsarlo. */
    accion?: { texto: string; onClick: () => void };
  },
): JSX.Element;

/** La fila de un saldo: la persona y su saldo, con signo. */
export function FilaSaldo(
  { nombre, saldo, detalle, a }: {
    /** El nombre de la persona. */
    nombre: string;
    /** El saldo, **con el signo delante** (lo pone quien lo usa). */
    saldo: string;
    /** El texto de debajo del nombre (como «Tú»); si no, no se ve. */
    detalle?: string;
    /** Si la fila lleva a otra pantalla. */
    a?: string;
  },
): JSX.Element;
```

**Reglas de todos ellos** (de `tasks/UI-diseno.md` y `cdc-accesibilidad`):

- **Ningún texto escrito dentro del componente**: lo que se pinta es lo que le pasan (o `t("clave")`
  para lo del propio componente).
- La **`Opcion`** es un `<input type="radio">` **real**, con su `<label>` (el texto que se ve) y
  el círculo del prototipo **dibujado** (no el del navegador): el círculo lleva el punto cuando está
  marcada, así el estado **no se dice solo con el color**. Es un grupo de radios: se maneja con las
  flechas. El `input` es **invisible** (como el de `.segmentos__opcion`): el que se ve es el
  círculo. El **`etiqueta`** es el nombre accesible del radio.
- El **`BotonPequeno`** mide `--alto-boton` de alto (44 px) y **no** se estira (el texto manda: es
  un botón de «Aceptar» al lado de «Rechazar»).
- El **`EstadoVacio`** usa la clase `estado-vacio` y su icono, según la variante.
- La **`FilaSaldo`**:
  - el **avatar** con la inicial del nombre (como `FilaPersona`),
  - el nombre,
  - el **detalle** debajo del nombre (si lo hay),
  - el **saldo con signo** a la derecha (la esquina superior derecha, como el estado de la «Fila de
    persona» del prototipo),
  - y el **chevron** si lleva a otra pantalla (`a`).

### En `app/src/estilos/componentes.css` (se toca)

Las clases nuevas, **con los tokens** (nunca un color suelto):

- `.opcion`, `.opcion__marco`, `.opcion__punto`: la opción única. El `.opcion__marco` es el
  círculo de 24 × 24 (con `border-radius` de píldora); marcado, con el fondo `accent` y el borde
  `accent`; sin marcar, con el fondo `bg-surface` y el borde `border-strong`. El `.opcion__punto` es
  el punto de 10 × 10 dentro, con el color `text-on-accent`.
- `.opcion__entrada`: el `<input type="radio">` invisible (como el de `.segmentos__opcion input`).
- `.boton--pequeno`: el botón pequeño (alto `--alto-boton`, texto de etiqueta, `Primario` con
  `accent`, `Peligro` con `danger`, `Peligro secundario` sin fondo con el borde y el texto en
  `danger`).
- `.estado-vacio`, `.estado-vacio__icono`, `.estado-vacio__titulo`, `.estado-vacio__texto`: la
  tarjeta del estado vacío (fondo `bg-surface`, borde `border-subtle`, radio `radius-md`,
  centrado).
- `.fila-saldo`, `.fila-saldo__texto`, `.fila-saldo__nombre`, `.fila-saldo__detalle`,
  `.fila-saldo__saldo`: la fila del saldo (como `.fila-persona`, con el saldo a la derecha).

Los colores del botón pequeño: `accent`, `danger` y `text-on-accent`; los del estado vacío:
`bg-surface`, `border-subtle` y `text-secondary`.

## Requisitos

1. Los **cuatro** componentes nuevos están en `app/src/ui/componentes.tsx`, **exportados**, con las
   firmas del contrato.
2. El CSS de los cuatro está en `app/src/estilos/componentes.css`, **con los tokens** de
   `app/src/estilos/tokens.css`: **ningún color ni tamaño escrito a mano**.
3. La **`Opcion`** es un `<input type="radio">` con su `<label>`, con el círculo **dibujado** (el
   del prototipo) y con el **punto** cuando está marcada: el estado no se dice solo con el color.
4. Los **tres** iconos nuevos están en `app/src/ui/iconos.tsx`, con el **mismo estilo** que los que
   ya hay, y `IconoCasa` **no se ha tocado**.
5. El **`BotonPequeno`** mide **44 px** de alto (`--alto-boton`) y **no** se estira.
6. El **`EstadoVacio`** tiene los **cinco** iconos y su botón.
7. La **`FilaSaldo`** lleva el avatar, el nombre, el detalle (si lo hay), el saldo con signo y el
   chevron (si lleva a otro sitio).
8. `ca.ts` y `en.ts` **no se tocan**; `make app-textos` **no falla**.
9. **Ningún texto escrito dentro de un componente**.
10. El foco es **visible** en todos los controles nuevos (`:focus-visible` con
    `--focus-ring-outer`, como el resto de la app).
11. Los componentes nuevos **no rompen** los que ya hay: `make app-check` pasa y
    `make app-e2e E2E=acceso-y-casas` sigue pasando (el recorrido de UI1).
12. Los comentarios del código están en **castellano** y explican el porqué.

## Verificación

Esta subtarea **no tiene tests** (son componentes): se comprueba con los tipos, el CSS y el
recorrido que ya existe.

- `make check` (formato, lint y tipos del núcleo y del repositorio) sale con **0**.
- `make app-check` (los tipos de la app) sale con **0**.
- `make app-textos` **no falla**: dice que faltan las claves nuevas en `ca` y en `en` (si hay
  alguna), y **no** dice que sobra ninguna.
- `make app-e2e E2E=acceso-y-casas` **pasa** (el recorrido de UI1, con axe): los componentes nuevos
  no han roto nada.
- A mano, con `make app-dev` (http://localhost:5173): no se ve nada raro en las pantallas que ya
  hay.

## Fuera de alcance

- **Las pantallas** de la cuota, los saldos, la casa, las devoluciones y la cuenta personal: son de
  **UI3.2** en adelante.
- **Las rutas** de esas pantallas: son de **UI3.2** en adelante.
- Los textos en `ca.ts` y `en.ts`: los traduce el principal por tandas.
- El `README` de la app: es de **UI3.12**.

## Informe

Los componentes añadidos (con su firma), las clases de CSS nuevas, los iconos añadidos y la salida
de `make check`, `make app-check`, `make app-textos` y `make app-e2e E2E=acceso-y-casas`.

## Revisión (MiniMax‑M3)

- [ ] Los **cuatro** componentes están, con las firmas del contrato, y **exportados**.
- [ ] El CSS de los cuatro está, **con tokens**: `grep -nE '#[0-9A-Fa-f]{3,8}|rgb\('
      app/src/estilos/componentes.css` no da **ningún** color suelto nuevo.
- [ ] La `Opcion` es un `radio` con su `<label>`, con el círculo dibujado y con el punto cuando está
      marcada.
- [ ] El `BotonPequeno` mide 44 px de alto y no se estira.
- [ ] El `EstadoVacio` tiene los cinco iconos.
- [ ] La `FilaSaldo` lleva el avatar, el nombre, el detalle, el saldo con signo y el chevron.
- [ ] Los tres iconos nuevos están en `iconos.tsx` y `IconoCasa` **no se ha tocado**.
- [ ] `ca.ts` y `en.ts` **no se han tocado**.
- [ ] `make check`, `make app-check` y `make app-e2e E2E=acceso-y-casas` pasan.

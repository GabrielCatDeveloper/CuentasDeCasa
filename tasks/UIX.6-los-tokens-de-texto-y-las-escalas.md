---
id: UIX.6
titulo: Los tokens de texto y las escalas por parte, todo font-size desde un token y nada con texto de alto fijo
estado: pendiente
quien: flash
padre: UIX
depende: UIX.1
intentos: 0
reintentos: 3
criterio: make check && make app-check && make app-test && make app-textos && test -f app/scripts/fuentes.ts && grep -qF -- '--text-xs' app/src/estilos/tokens.css && grep -qF -- '--text-2xl' app/src/estilos/tokens.css && grep -qF -- '--escala-texto' app/src/estilos/tokens.css && grep -qF -- '--escala-titulos' app/src/estilos/tokens.css && grep -qF -- '--escala-importes' app/src/estilos/tokens.css && grep -qF -- '--escala-cuerpo' app/src/estilos/tokens.css && grep -qF 'font-size' app/scripts/fuentes.ts && ! grep -rn 'font-size: *[0-9]' app/src/estilos/componentes.css
---

# Los tokens de texto y las escalas por parte

## Objetivo

Preparar la base para que, más adelante, haya **ajustes de accesibilidad** (el tamaño de letra de
cada parte, más contraste…) y **ningún ajuste visual pueda romper la app**.

**Hoy, sin cambiar cómo se ve la app** (a escala 1, el mismo tamaño en píxeles):

1. **Tokens de texto** en `app/src/estilos/tokens.css`, en `rem`: `--text-xs`, `--text-sm`,
   `--text-md`, `--text-lg`, `--text-xl` y `--text-2xl`, con los tamaños de hoy (12, 14, 16, 18, 24
   y 32 px).
2. **Escalas por parte**, multiplicadas en el token: `--escala-texto` (todo), `--escala-titulos`,
   `--escala-importes` y `--escala-cuerpo`. **Todas valen 1**. **Aún no hay pantalla para
   cambiarlas.**
3. **Todo `font-size` sale de un token**: un test (`app/scripts/fuentes.ts`) **falla** si hay un
   `font-size` en `px` fuera de `tokens.css`.
4. **Nada con texto tiene alto fijo**: `min-height` en vez de `height`, y **nada** de
   `overflow: hidden` que corte texto. Los iconos sí pueden tener tamaño fijo, o en `em` para
   crecer con su texto.

## Contexto

- **Skills que hay que leer antes de tocar nada**:
  - `.opencode/skills/cdc-frontend/SKILL.md` — los tokens son del prototipo (`design/build/
    10-tokens.js`); en la app, variables CSS con el mismo nombre.
  - `.opencode/skills/cdc-accesibilidad/SKILL.md` — **obligatoria**: zona pulsable de 44 px, foco
    visible, nada que dependa solo del color.
  - `.opencode/skills/cdc-ux/SKILL.md` — «Aguanta: la letra al 200 %, 320 px de ancho…».
- **Lo que hay hoy**:
  - `app/src/estilos/tokens.css`:
    - `:root` (líneas 5–52): los tokens de color, espacio, radio y alto; `--fuente`.
    - `@media (prefers-color-scheme: dark)` (líneas 54–78): los mismos tokens de color, en oscuro.
    - **Los estilos de texto** (líneas 80–89), que hoy llevan el tamaño **en px**:
      ```css
      .t-titulo-pantalla { font-size: 24px; line-height: 32px; font-weight: 700; }
      .t-titulo-seccion { font-size: 18px; line-height: 24px; font-weight: 600; }
      .t-cuerpo { font-size: 16px; line-height: 24px; font-weight: 400; }
      .t-cuerpo-fuerte { font-size: 16px; line-height: 24px; font-weight: 600; }
      .t-pequeno { font-size: 14px; line-height: 20px; font-weight: 400; }
      .t-etiqueta { font-size: 14px; line-height: 20px; font-weight: 500; }
      .t-importe-grande { font-size: 32px; line-height: 40px; font-weight: 700; font-variant-numeric: tabular-nums; }
      .t-importe { font-size: 16px; line-height: 24px; font-weight: 600; font-variant-numeric: tabular-nums; }
      ```
  - `app/src/estilos/componentes.css`: los **únicos** `font-size` en `px` que hay **fuera** de
    `tokens.css`:
    - línea 12: `html, body { font-size: 16px; }` (la raíz),
    - línea 132: `.pestana { … font-size: 14px; }`,
    - línea 239: `.fila__detalle { … font-size: 14px; }`,
    - línea 246: `.avatar { … font-size: 14px; }`,
    - línea 266: `.distintivo { … font-size: 14px; }`,
    - línea 280: `.aviso { … font-size: 14px; }`,
    - línea 307-308: `.segmentos__opcion span { … font-size: 14px; }`,
    - línea 339: `.codigo { … font-size: 14px; }`,
    - línea 363: `.fila-gasto__detalle { … font-size: 14px; }`,
    - línea 371: `.fila-gasto__importe, .fila-mes__importe { font-size: 16px; }`,
    - línea 376: `.fila-persona__estado { … font-size: 14px; }`,
    - línea 467: `.selector-opciones__opcion { … font-size: 14px; }`,
    - línea 511: `.tarjeta-importe__etiqueta { … font-size: 14px; }`,
    - línea 512: `.tarjeta-importe__importe { font-size: 32px; }`,
    - línea 513: `.tarjeta-importe__apoyo { … font-size: 14px; }`,
    - línea 515: `.tarjeta-importe--pequeno .tarjeta-importe__importe { font-size: 16px; }`.
  - **Los `height` fijos** que hay y que hay que revisar (los que llevan texto):
    - `.barra-superior { height: var(--alto-barra); }` (línea 82): lleva el `<h1>` del título.
    - `.pestanas { height: calc(var(--alto-pestanas) + env(safe-area-inset-bottom)); }` (línea
      117): lleva el texto de las pestañas.
    - `.acciones { height: 72px; }` (línea 148): **ya lo cambia UIX.3** a `min-height`.
    - `.campo__entrada { height: var(--alto-boton); }` (línea 201): un `<input>` (el texto de dentro
      **no** se corta: el input es de una línea, y su valor **no** se corta nunca).
    - `.contador__boton { width: …; height: …; }` (línea 484): un botón con «−» y «+» (un glifo, no
      un texto largo): **se queda**.
    - `.contador__valor { height: var(--alto-boton); }` (línea 488): un `<input type="number">`: se
      queda.
    - `.casilla { width: var(--space-6); height: var(--space-6); }` (línea 402): un cuadrado con un
      check: **se queda** (es un icono, no texto).
    - `.barra-superior__accion { width: …; height: …; }` (línea 93): un botón con un icono:
      **se queda**.
    - `.interruptor { width: 52px; height: 32px; }` (línea 313): un interruptor: **se queda**.
    - `.boton-flotante { width: …; height: …; }` (línea 186): un icono: **se queda**.
    - `.distintivo svg { width: …; height: …; }` (línea 381): un icono: **se queda**.
    - `.solo-lector { … height: 1px; overflow: hidden; … }` (línea 28): el texto **solo para
      lectores de pantalla**: **se queda** (es por definición texto que no se ve).
  - **Los `overflow: hidden` que hay**:
    - `.barra-superior h1 { … overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }`
      (línea 90): el **título** de la barra. Con elipsis, el texto **no se corta**: se recorta con
      puntos. **La épica dice «nada de `overflow: hidden` que corte texto»**: el `ellipsis` **no**
      corta (enseña «…»), **así que se puede dejar**. **Ojo**: el e2e de estrés de **UIX.7**
      comprueba que ningún texto queda cortado (`scrollHeight > clientHeight`): con `ellipsis` el
      `scrollHeight` **no** es mayor que el `clientHeight` (el texto se recorta, no se desborda),
      así que **pasa**.
    - `.fila__titulo { … overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }` (línea
      238): el título de una fila. **Igual**: con `ellipsis` no se corta.
    - `.fila-gasto__titulo, .fila-mes__titulo, .fila-persona__nombre { … overflow: hidden;
      text-overflow: ellipsis; white-space: nowrap; }` (líneas 360–361): **igual**.
    - `.selector-opciones__valor { … overflow: hidden; text-overflow: ellipsis; white-space:
      nowrap; }` (línea 449): **igual**.
    - `.solo-lector { … overflow: hidden; … }` (línea 28): texto para lectores: **se queda**.
- **La decisión de la épica** (`tasks/UIX-la-app-con-la-pasada-de-ux.md`, punto 8) y de
  `tasks/UIX-notas.md`, puntos 4 y 5.

## Ficheros

- `app/src/estilos/tokens.css` — **se toca**: los tokens de texto, las escalas y los estilos `.t-*`.
- `app/src/estilos/componentes.css` — **se toca**: todos los `font-size` en `px` pasan a token, y
  los `height` con texto pasan a `min-height`.
- `app/scripts/fuentes.ts` — **nuevo**: el test que falla si queda un `font-size` en `px` fuera de
  `tokens.css`.

**No** se tocan: `app/src/ui/*`, `app/src/pantallas/*`, `app/src/i18n/*`, `app/src/App.tsx`,
`app/e2e/*`, ni nada de `core/` o `design/`.

## Contrato

### 1 · Los tokens de texto (en `app/src/estilos/tokens.css`, dentro de `:root`)

```css
  /* Los tamaños de texto: los de hoy, en rem (16 px = 1 rem). */
  --text-xs: 0.75rem;    /* 12 px */
  --text-sm: 0.875rem;   /* 14 px */
  --text-md: 1rem;       /* 16 px */
  --text-lg: 1.125rem;   /* 18 px */
  --text-xl: 1.5rem;     /* 24 px */
  --text-2xl: 2rem;      /* 32 px */
```

**Van dentro de `:root`** (no en el modo oscuro): el tamaño del texto **no** depende del modo.

### 2 · Las escalas (en `app/src/estilos/tokens.css`, dentro de `:root`)

```css
  /* Las escalas: 1 es el tamaño de hoy. Multiplican el token de tamaño. */
  --escala-texto: 1;
  --escala-titulos: 1;
  --escala-importes: 1;
  --escala-cuerpo: 1;
```

**Van dentro de `:root`** (no en el modo oscuro): son del tema, no del modo.

### 3 · Los tokens de tamaño final (en `app/src/estilos/tokens.css`, en `:root`)

Cada token multiplica el tamaño base por la escala de su parte:

```css
  --titulo-size: calc(var(--text-xl) * var(--escala-titulos));
  --titulo-seccion-size: calc(var(--text-lg) * var(--escala-titulos));
  --importe-size: calc(var(--text-2xl) * var(--escala-importes));
  --importe-pequeno-size: calc(var(--text-md) * var(--escala-importes));
  --cuerpo-size: calc(var(--text-md) * var(--escala-cuerpo));
  --pequeno-size: calc(var(--text-sm) * var(--escala-texto));
```

- **`--escala-texto` va dentro de `--pequeno-size`** (lo pequeño: etiquetas, detalles, avisos) y
  **no** en los demás: así, poner `--escala-texto: 1.5` hace crecer **todo lo que no tenga escala
  propia**… **no**: `--pequeno-size` solo crece lo pequeño.
  - **La épica dice**: «`--escala-texto` (todo)». **Decisión de esta subtarea**: `--escala-texto`
  multiplica **todos** los tokens de tamaño, y las escalas por parte se multiplican **además**.
    Es decir:
    ```css
    --titulo-size: calc(var(--text-xl) * var(--escala-texto) * var(--escala-titulos));
    --titulo-seccion-size: calc(var(--text-lg) * var(--escala-texto) * var(--escala-titulos));
    --importe-size: calc(var(--text-2xl) * var(--escala-texto) * var(--escala-importes));
    --importe-pequeno-size: calc(var(--text-md) * var(--escala-texto) * var(--escala-importes));
    --cuerpo-size: calc(var(--text-md) * var(--escala-texto) * var(--escala-cuerpo));
    --pequeno-size: calc(var(--text-sm) * var(--escala-texto));
    ```
    Así, `--escala-texto: 1.5` **hace crecer todo** (como dice la épica), y `--escala-titulos: 1.5`
    hace crecer **solo** los títulos. Con todas a 1, el resultado es **el tamaño de hoy**.
  - El ejemplo de la épica (`--titulo-size: calc(var(--text-xl) * var(--escala-titulos))`) es el
    **mismo** con `--escala-texto` añadido: **a escala 1 da exactamente lo mismo**.

### 4 · Los estilos `.t-*` (en `app/src/estilos/tokens.css`)

Cada clase usa **su token** (y **no** un `px`):

```css
.t-titulo-pantalla { font-size: var(--titulo-size); line-height: 1.3333; font-weight: 700; }
.t-titulo-seccion { font-size: var(--titulo-seccion-size); line-height: 1.3333; font-weight: 600; }
.t-cuerpo { font-size: var(--cuerpo-size); line-height: 1.5; font-weight: 400; }
.t-cuerpo-fuerte { font-size: var(--cuerpo-size); line-height: 1.5; font-weight: 600; }
.t-pequeno { font-size: var(--pequeno-size); line-height: 1.4286; font-weight: 400; }
.t-etiqueta { font-size: var(--pequeno-size); line-height: 1.4286; font-weight: 500; }
.t-importe-grande { font-size: var(--importe-size); line-height: 1.25; font-weight: 700; font-variant-numeric: tabular-nums; }
.t-importe { font-size: var(--importe-pequeno-size); line-height: 1.5; font-weight: 600; font-variant-numeric: tabular-nums; }
```

**El `line-height`**: hoy está en `px` (32, 24, 20, 40). **Se puede dejar en `px`** (no es un
tamaño de letra y el test **no** lo mira), **pero** es mejor ponerlo en **unidades** (sin unidad:
`1.3333`, `1.5`, `1.4286`, `1.25`), para que **con la letra al 200 %** el interlineado crezca con
ella. **Los valores** (sin unidad) son los de hoy:
- 32/24 = **1.3333** (`.t-titulo-pantalla`),
- 24/18 = **1.3333** (`.t-titulo-seccion`),
- 24/16 = **1.5** (`.t-cuerpo`, `.t-cuerpo-fuerte`, `.t-importe`),
- 20/14 = **1.4286** (`.t-pequeno`, `.t-etiqueta`),
- 40/32 = **1.25** (`.t-importe-grande`).

**Ojo**: con el `line-height` sin unidad, **a escala 1 la app se ve igual** (24 px sobre 16 px = 1.5).

### 5 · Los `font-size` de `app/src/estilos/componentes.css`

Cada uno pasa a su token:

| Regla | Hoy | Token |
|---|---|---|
| `html, body` | `font-size: 16px` | `font-size: var(--text-md)` |
| `.pestana` | `font-size: 14px` | `var(--pequeno-size)` |
| `.fila__detalle` | `font-size: 14px` | `var(--pequeno-size)` |
| `.avatar` | `font-size: 14px` | `var(--pequeno-size)` |
| `.distintivo` | `font-size: 14px` | `var(--pequeno-size)` |
| `.aviso` | `font-size: 14px` | `var(--pequeno-size)` |
| `.segmentos__opcion span` | `font-size: 14px` | `var(--pequeno-size)` |
| `.codigo` | `font-size: 14px` | `var(--pequeno-size)` |
| `.fila-gasto__detalle` | `font-size: 14px` | `var(--pequeno-size)` |
| `.fila-gasto__importe, .fila-mes__importe` | `font-size: 16px` | `var(--importe-pequeno-size)` |
| `.fila-persona__estado` | `font-size: 14px` | `var(--pequeno-size)` |
| `.selector-opciones__opcion` | `font-size: 14px` | `var(--pequeno-size)` |
| `.tarjeta-importe__etiqueta` | `font-size: 14px` | `var(--pequeno-size)` |
| `.tarjeta-importe__importe` | `font-size: 32px` | `var(--importe-size)` |
| `.tarjeta-importe__apoyo` | `font-size: 14px` | `var(--pequeno-size)` |
| `.tarjeta-importe--pequeno .tarjeta-importe__importe` | `font-size: 16px` | `var(--importe-pequeno-size)` |

**Y el `line-height` de los que lo tienen** (`.pestana`, `.fila__detalle`, `.distintivo`, `.aviso`,
`.segmentos__opcion span`, `.fila-gasto__detalle`, `.fila-gasto__importe`,
`.fila-persona__estado`, `.selector-opciones__opcion`, `.tarjeta-importe__etiqueta`,
`.tarjeta-importe__importe`, `.tarjeta-importe__apoyo`) pasa a **unidades**, con los mismos valores
que hoy (1.4286 para 20/14, 1.5 para 24/16, 1.25 para 40/32).

**Ojo**: `.tarjeta-importe__importe` (32 px) **no** lleva `line-height` hoy: se le pone
`line-height: 1.25` (el de 40/32, que es lo que trae `.t-importe-grande`).

**Ojo**: `.codigo` **no** lleva `line-height`: se le deja sin él.

### 6 · Los `height` con texto → `min-height`

- `.barra-superior { height: var(--alto-barra); }` → **`min-height: var(--alto-barra);`**
  (lleva el `<h1>` del título; con la letra grande, la barra **crece**).
- `.pestanas { height: calc(var(--alto-pestanas) + env(safe-area-inset-bottom)); }` →
  **`min-height: calc(var(--alto-pestanas) + env(safe-area-inset-bottom));`**
  (llevan el texto de las pestañas).
- **Los `height` que se quedan** (no llevan texto, o el texto no se corta): `.acciones` (ya lo
  cambia **UIX.3** a `min-height`), `.campo__entrada`, `.contador__boton`, `.contador__valor`,
  `.casilla`, `.barra-superior__accion`, `.interruptor`, `.boton-flotante`, `.distintivo svg`,
  `.solo-lector`.
- **El `.campo__entrada`** (`height: var(--alto-boton)`): es un `<input>` de **una línea**: su
  valor **nunca** se corta (los inputs no tienen `overflow: hidden` por defecto: el texto se
  desplaza dentro). **Se queda**.

### 7 · El test `app/scripts/fuentes.ts` (nuevo)

- **Qué hace**: recorre los ficheros CSS de `app/src/estilos/` (y **solo** ellos: `*.css`) y
  **falla** (salida 1) si encuentra un `font-size` **con `px`** en un fichero que **no** sea
  `app/src/estilos/tokens.css`.
- **Cómo se ejecuta**: `deno run --allow-read --no-config app/scripts/fuentes.ts`.
- **Lo que acepta**: `font-size: var(--…)`, `font-size: calc(…)`, `font-size: 1.5rem`,
  `font-size: 100%`, `font-size: inherit`, `font-size: smaller`.
- **Lo que NO mira**:
  - los `font-size` de `tokens.css` (es donde se declaran los tokens),
  - los `line-height` (es una medida, no un tamaño de letra),
  - los ficheros que no sean `.css`.
- **Cómo lo escribe** (un script de Deno, sin dependencias):

  ```ts
  // Los tamaños de letra: todos salen de un token.
  //
  // Los tokens viven en app/src/estilos/tokens.css (ahí sí puede haber px: es la
  // declaración). En el resto de los CSS, un font-size en px es un tamaño fijo:
  // rompe el ajuste de letra, así que falla.
  const RAIZ = new URL("../src/estilos/", import.meta.url);
  const EXENTO = "tokens.css";

  const problema = /font-size\s*:\s*([^;}]+)/gi;

  let mal = 0;
  for (const nombre of ["componentes.css", "tokens.css"]) {
    const texto = await Deno.readTextFile(new URL(nombre, RAIZ));
    if (nombre === EXENTO) continue;
    for (const coincidencia of texto.matchAll(problema)) {
      const valor = coincidencia[1].trim();
      if (valor.includes("px")) {
        console.log(`✗ ${nombre}: font-size: ${valor} (tiene que salir de un token)`);
        mal += 1;
      }
    }
  }

  if (mal > 0) {
    console.log(`✗ ${mal} tamaños de letra fijos`);
    Deno.exit(1);
  }
  console.log("✓ todos los tamaños de letra salen de un token");
  ```

  - **El recorrido puede ser más general** (leer el directorio con `Deno.readDir`), **pero** la
    lista explícita **vale** y es más simple.
  - **Ojo**: el script **no** puede usar `Deno.readTextFile` sobre ficheros que no existen: la lista
    es explícita y los dos existen.

## Requisitos

1. Los **seis** tokens de texto (`--text-xs`, `--text-sm`, `--text-md`, `--text-lg`, `--text-xl`,
   `--text-2xl`) están en `app/src/estilos/tokens.css`, en `:root`, **en `rem`**, con los valores
   de la tabla (0.75, 0.875, 1, 1.125, 1.5 y 2 rem).
2. Las **cuatro** escalas (`--escala-texto`, `--escala-titulos`, `--escala-importes`,
   `--escala-cuerpo`) están en `:root` y **valen 1**.
3. Los tokens de tamaño final (`--titulo-size`, `--titulo-seccion-size`, `--importe-size`,
   `--importe-pequeno-size`, `--cuerpo-size`, `--pequeno-size`) multiplican el token de texto por
   `--escala-texto` **y** por la escala de su parte.
4. Las **ocho** clases `.t-*` usan **su token** y **ningún** `px`.
5. `app/src/estilos/componentes.css` **no tiene ningún `font-size` con `px`**: los **quince** de
   la tabla usan su token.
6. **A escala 1, la app se ve EXACTAMENTE igual**: los tokens valen los píxeles de hoy (12, 14,
   16, 18, 24 y 32).
7. El `line-height` de los estilos de texto es **sin unidad** (1.3333, 1.4286, 1.5, 1.25) y el de
   `componentes.css` también.
8. `.barra-superior` y `.pestanas` usan **`min-height`** en vez de `height`.
9. **Ningún** `height` fijo se queda en un elemento que lleva texto (salvo los que el contrato
   dice que se quedan, que no llevan texto).
10. **Ningún** `overflow: hidden` **sin** `text-overflow: ellipsis` **corta** texto (los que hay,
    lo tienen con `ellipsis`; el de `.solo-lector` se queda).
11. `app/scripts/fuentes.ts` existe, **falla** (salida 1) si hay un `font-size` en `px` fuera de
    `tokens.css`, y **pasa** con el código de ahora.
12. **Ninguna pantalla** cambia: **ningún** `app/src/pantallas/*` se toca.
13. `make app-e2e` (los tres e2e) **pasa**: la app **se ve igual**.
14. Los comentarios del código están en **castellano** y explican el porqué.

## Verificación

`make check && make app-check && make app-test && make app-textos && make app-e2e`.

- `make check` sale con **0**.
- `make app-check` sale con **0**.
- `make app-test` sale con **0** fallos.
- `make app-textos` **no falla** (no hay claves nuevas).
- **`deno run --allow-read --no-config app/scripts/fuentes.ts`** sale con **0** y dice
  `✓ todos los tamaños de letra salen de un token`.
- `make app-e2e` **pasa** (los tres e2e, con axe, 0 fallos): la app **no ha cambiado** de aspecto.

**A mano** (con `make app-dev`): la app se ve **exactamente igual** que antes (mismos tamaños). En
las herramientas del navegador, `getComputedStyle(document.body).fontSize` da `16px`, y el `<h1>` de
una pantalla da `24px`.

## Fuera de alcance

- **El e2e de estrés visual** (la letra al 200 %, las escalas a 1,5, 320 px, claro y oscuro): es de
  **UIX.7**.
- **El e2e de alcance**: es de **UIX.10**.
- **La red de seguridad** y el resto de la épica de usabilidad: es de **UIX.8**.
- **Una pantalla para cambiar las escalas**: **no** hay (la épica lo dice). No se añade ningún
  `localStorage`, ningún `<select>` ni ningún botón.
- **Los contrastes**: no se tocan (solo el tamaño de letra).

## Informe

Los ficheros tocados, los tokens añadidos (con sus valores), la tabla de los `font-size` cambiados,
los `height` convertidos en `min-height`, el script `app/scripts/fuentes.ts` (con su salida), y la
salida de `make check`, `make app-check`, `make app-test`, `make app-textos` y `make app-e2e`.

## Revisión (MiniMax‑M3)

- [ ] Los **seis** tokens de texto están, en `rem`, con los valores de la tabla.
- [ ] Las **cuatro** escalas están y **valen 1**.
- [ ] Los tokens de tamaño final multiplican `--escala-texto` **y** la escala de su parte.
- [ ] **A escala 1, la app se ve igual** (los tokens valen 12, 14, 16, 18, 24 y 32 px).
- [ ] `app/src/estilos/componentes.css` **no tiene ningún `font-size` con `px`**
      (`grep -nE 'font-size: *[0-9.]+px' app/src/estilos/componentes.css` no da **ninguno**).
- [ ] Los `line-height` son **sin unidad**.
- [ ] `.barra-superior` y `.pestanas` usan **`min-height`**.
- [ ] No queda ningún `height` fijo en un elemento con texto.
- [ ] No queda ningún `overflow: hidden` **sin** `ellipsis` que corte texto.
- [ ] `app/scripts/fuentes.ts` existe y **falla** si alguien mete un `font-size` en `px` fuera de
      `tokens.css` (pruébalo: **mete uno**, a ver si falla, y **quítalo**).
- [ ] **Ninguna pantalla** ha cambiado.
- [ ] `make check`, `make app-check`, `make app-test`, `make app-textos` y `make app-e2e` pasan.

# Notas de UIX · Decisiones que la épica no da

Lo que la épica **sí** da se copia letra por letra en las subtareas. Aquí están las cosas que
**no** da y que son del principal.

## 1 · El botón «Poner dinero» de la casa: todavía no hay pantalla

La épica dice: «el botón «Poner dinero» en la tarjeta (lleva a la pantalla de poner dinero si ya
existe; si no, el botón no sale todavía y se apunta en las notas)».

**Decisión de las subtareas**: **la pantalla de «Poner dinero» no existe en la app**. La casa solo
tiene estas pantallas de dinero: «Reservas del bote» (`app/src/pantallas/reservas.tsx`), «¿De
dónde ha salido el dinero?» y «Pagado entre varios» (`app/src/pantallas/origen-pago.tsx»). La
pantalla de **aportar dinero al bote** (la del prototipo `Poner dinero`, en
`design/build/51-aportar-dinero.js`) es de **UI3** (la cuenta personal, los saldos y la cuota).

**Lo que se hace, entonces**: en la pantalla de la casa **no sale ningún botón «Poner dinero»**, y
**no se apunta a ninguna ruta** (una ruta a la que no se llega es un callejón sin salida).

**Lo que hay que decidir** (para cuando llegue **UI3**): el botón «Poner dinero» va **debajo de la
tarjeta** (como en el prototipo, `tasks/D13.7-el-inicio-de-la-casa-y-las-listas.md`: el botón es
un hijo del contenido, después de la tarjeta y antes de la fila «Este mes»), es un `Botón`
**Primario** y **ancho**, y lleva a la pantalla de aportar dinero de esa casa.

## 2 · El texto del detalle de la fila «Este mes»

La épica dice: «con la fila «Este mes» y su detalle (de los mismos datos que la pantalla del mes)», y
el prototipo dice **«Falta por pagar 142,49 € de 172,49 €»**.

**Decisión de las subtareas**: el detalle se compone con una clave nueva de `es.ts`:

| Clave | Texto |
|---|---|
| `casa.esteMes` | `Este mes` |
| `casa.esteMes.detalle` | `Falta por pagar {falta} de {total}` |
| `casa.esteMes.todoPagado` | `Todo pagado` |

- `{falta}` es `unpaidChargesCents` del mes en curso y `{total}` es `chargedCents` del mes en
  curso (los **mismos** datos que la pantalla «Este mes», `app/src/pantallas/mes.tsx`, que pide
  `cliente.balances.month(casaId, mes)`).
- Si `unpaidChargesCents` es `0`, el detalle es **`Todo pagado`** (`casa.esteMes.todoPagado`).
- Los importes salen con `euros()` del idioma de la pasada.

**Lo que hay que decidir**: si la fila debe llevar la fecha del mes («Este mes · diciembre de
2026») cuando no es el mes en curso. Hoy la fila de la casa solo muestra el mes en curso.

## 3 · La etiqueta «Tú» en «Miembros»: el título de la fila

La épica dice: ««Tú» en las listas de personas que ya existen (miembros, responsables)». El
prototipo (y `tasks/D13-notas.md`, punto 2) lo pone en el **detalle** de la fila (la línea de
abajo, debajo del nombre), y el detalle de ejemplo («@ana») desaparece de esa fila.

**Decisión de las subtareas**:

- En **«Miembros»** (`app/src/pantallas/miembros.tsx`), la fila de quien mira:
  - el **título** se queda como está: `t("miembros.tu", { nombre })` → «Ana (tú)»,
  - el **detalle** pasa a decir **`Tú`** (la clave `responsables.tu`, que ya existe en `es.ts`
    con el texto `Tú`), y el «@ana» desaparece (hoy no sale: el detalle solo lleva el rol de
    tesorero y la baja de admin).
- En **«Responsables y reparto»** (`app/src/pantallas/responsables.tsx`) **no cambia nada**: ya
  lleva la etiqueta «Tú» en `FilaPersona` (`estado={... t("responsables.tu") ...}`).

**Lo que hay que decidir**: si en «Miembros» el título debe decir solo «Ana» y el «(tú)» del
título debe desaparecer (para que la etiqueta «Tú» esté **solo** en el detalle, como en el
prototipo).

## 4 · Las escalas de texto: dónde viven

La épica dice: «Tokens de texto en `tokens.css`, en `rem`: `--text-xs`, `--text-sm`, `--text-md`,
`--text-lg`, `--text-xl` y `--text-2xl`, con los tamaños de hoy (12, 14, 16, 18, 24 y 32 px)» y
«Escalas por parte, multiplicadas en el token: `--escala-texto` (todo), `--escala-titulos`,
`--escala-importes` y `--escala-cuerpo`. Todas valen 1».

**Decisión de las subtareas**:

- Los tokens de tamaño base (`--text-xs`…`--text-2xl`) son **los tamaños de hoy** (12, 14, 16,
  18, 24 y 32 px), escritos en `rem` (0.75rem, 0.875rem, 1rem, 1.125rem, 1.5rem y 2rem), porque
  **16 px = 1 rem** es la raíz que ya tiene la app (`html, body { font-size: 16px; }`).
- Los **tokens de estilo** (`.t-titulo-pantalla`, `.t-cuerpo`, etc., que están al final de
  `app/src/estilos/tokens.css`) **multiplican** el token de tamaño por la escala de su parte:
  - `--titulo-size: calc(var(--text-xl) * var(--escala-titulos))` (títulos de pantalla y de
    sección),
  - `--importe-size: calc(var(--text-2xl) * var(--escala-importes))` (los importes grandes y los
    pequeños),
  - `--cuerpo-size: calc(var(--text-md) * var(--escala-cuerpo))` (el cuerpo),
  - `--etiqueta-size: calc(var(--text-sm) * var(--escala-texto))` (lo pequeño: etiquetas, detalles
    y avisos),
  - `--escala-texto` multiplica **todo** lo que no tenga escala propia (lo pequeño).
- **El orden de las multiplicaciones**: `--escala-texto` va **dentro** de los tokens de tamaño, de
  modo que poner `--escala-texto: 1.5` hace crecer **todo** (y las escalas por parte, si no son
  1, se multiplican además).
- **A escala 1, la app se ve EXACTAMENTE igual que hoy**: los tokens valen los píxeles de hoy.
- **Las escalas se declaran en `:root`** (no en `@media (prefers-color-scheme: dark)`): son del
  tema, no del modo.
- **Todavía no hay pantalla para cambiarlas** (la épica lo dice): ningún `<select>`, ningún
  `localStorage`, ningún botón. Solo las variables.

## 5 · El test de «ningún `font-size` en `px`»

La épica dice: «Un test (`app/scripts/` o e2e) falla si hay un `font-size` en `px` fuera de
`tokens.css`».

**Decisión de las subtareas**: el test es un **script de Deno** en `app/scripts/`, no un e2e
(rápido, y no necesita navegador). Se ejecuta con `deno run --allow-read --no-config
app/scripts/fuentes.ts` y **falla (salida 1)** si encuentra un `font-size` con `px` fuera de
`app/src/estilos/tokens.css`.

- Recorre `app/src/estilos/*.css` (y solo esos: `app/src/**/*.css`).
- Admite `font-size: var(--…)` y `font-size: calc(…)` (con tokens).
- **No** mira `line-height` (puede estar en `px`: es una medida, no un tamaño de letra) ni los
  `font-size` de `tokens.css` (que es donde se declaran los tokens).
- El criterio de la subtarea incluye `test -f app/scripts/fuentes.ts` y
  `grep -qF 'font-size' app/scripts/fuentes.ts`.

## 6 · El velo de los diálogos: dónde vive

La épica dice: «el velo de los diálogos (`overlay/scrim` como variable CSS en claro y oscuro; el
diálogo nativo `<dialog>` con `::backdrop`)».

**Decisión de las subtareas**:

- El token se llama **`--overlay-scrim`** (en el CSS, los guiones) y vale **`#0000007A`** (48 %)
  en claro y **`#000000A3`** (64 %) en oscuro (los valores de `design/build/10-tokens.js`, línea
  36 y 60, y de `tasks/D13-notas.md`, punto 1).
- El velo es el **`::backdrop`** del `<dialog>` nativo (que es lo que ya hay en
  `app/src/estilos/componentes.css`, en `.dialogo::backdrop`, con `rgb(0 0 0 / 0.4)`): se cambia
  ese valor por `var(--overlay-scrim)`.
- **El velo no lleva texto ni se puede pulsar**: el `<dialog>` nativo ya lo hace (es modal, el
  fondo no recibe el clic).

## 7 · La red de seguridad: dónde va

La épica dice: «una alrededor de **cada pantalla** y otra alrededor de **toda la app**», con los
textos literales que da.

**Decisión de las subtareas**:

- El componente se llama **`LimiteDeError`** y vive en **`app/src/ui/limite-error.tsx`** (un
  fichero nuevo; `app/src/ui/componentes.tsx` es de los componentes del prototipo).
- Se usa dos veces:
  - **alrededor de cada pantalla**: en `app/src/App.tsx`, la función `Dentro()` envuelve **cada**
    pantalla que devuelve (las 26 ramas de rutas de `Dentro()`) con un `LimiteDeError`.
  - **alrededor de toda la app**: en `app/src/main.tsx`, entre `ProveedorIdioma` y `ProveedorSesion`
    (o dentro de `ProveedorSesion`), un `LimiteDeError` que envuelve `<App />`.
- El aviso del error dice (textos **literales** de la épica):
  - es: `Algo ha fallado al mostrar esta pantalla. Tus datos están bien.` y el botón
    `Volver al inicio`,
  - ca: `Alguna cosa ha fallat en mostrar aquesta pantalla. Les teves dades estan bé.` y
    `Tornar a l'inici`,
  - en: `Something went wrong showing this screen. Your data is safe.` y `Back to home`.
  - Si falla **el inicio mismo**, el botón es `Recargar` (ca `Tornar a carregar`, en `Reload`).
- **Cómo se sabe si falla el inicio**: el `LimiteDeError` de la app **no** sabe qué pantalla ha
  fallado. La decisión: **el `LimiteDeError` de `main.tsx` (el de toda la app) muestra el botón
  `Recargar`** (porque si falla la app entera, lo que se puede ofrecer es recargar), y el de cada
  pantalla muestra **`Volver al inicio`** (que va a `/#/`).
- **El error se apunta en la consola**: `console.error(error)` dentro del `componentDidCatch` (o
  del `catch` del hook que lo implemente).

## 8 · La espera de 15 s

La épica dice: «Ningún estado de carga se queda para siempre: a los 15 s sale un aviso con
«Reintentar»».

**Decisión de las subtareas**:

- Es un **componente** nuevo: `Espera` (en `app/src/ui/componentes.tsx`, junto a `Cargando`), o
  mejor en `app/src/pantallas/estados.tsx` (donde ya está `Cargando` y `ErrorDeCarga`).
- **Dónde se aplica**: en el componente **`Cargando`** de `app/src/pantallas/estados.tsx`: al
  cabo de **15 000 ms** (`setTimeout`), en vez de «Cargando…» sale un aviso con el texto de
  `comun.error` (o uno nuevo) y un botón **`Reintentar`** (`comun.reintentar`).
- **El aviso tiene salida**: el botón «Reintentar» es el que ya usa `ErrorDeCarga`. Para que el
  «Reintentar» sirva de verdad, `Cargando` necesita saber **cómo reintentar**: la firma pasa a
  `Cargando({ onReintentar }: { onReintentar?: () => void })`. Si no se le pasa, el aviso sale con
  el botón pero llama a `window.location.reload()`.
- **El temporizador se limpia** al desmontar el componente (para no avisar de una pantalla que ya
  no está).

## 9 · El e2e de alcance: la lista de pantallas sale de `rutas.tsx`

La épica dice: «La lista de pantallas sale de `rutas.tsx`: **una pantalla nueva sin recorrido hace
fallar el test**».

**Decisión de las subtareas**:

- El test recorre la app **pulsando** (sin escribir URLs), desde el inicio, y llega a **cada
  pantalla** de `app/src/App.tsx` (`Dentro()`) y a **cada diálogo**.
- Para que «una pantalla nueva sin recorrido haga fallar el test», el e2e **compara** la lista de
  pantallas que recorre con la **lista de rutas de `Dentro()`**: si hay una rama de `Dentro()` que
  el recorrido no ha visitado, el test **falla**.
- La comparación se hace **contando las ramas** de `Dentro()`: el test mira las pantallas por su
  título (el `<h1>`) y por un **marcador** que cada pantalla pone (`data-pantalla="..."`), y la
  lista de marcadores esperados está **en el test**, escrita **a mano**, con **un comentario** que
  dice que hay que actualizarla cuando se añada una pantalla.
- **Los diálogos**: los que hay son los de `Dialogo` (confirmar): «Aplazar el pago», «Eliminar el
  pago», «Dejar el gasto», «Rechazar el gasto», «Quitar de la casa» y «Borrar todo de este
  dispositivo».

## 10 · Los e2e de estrés y de alcance: cómo se fuerzan las condiciones

La épica dice: el de estrés con «la letra del sistema al 200 % (`html { font-size: 200% }`)»,
«cada escala a 1,5», «a 320 px de ancho», «en claro y en oscuro»; y el de alcance, lo mismo
«y, además, **640×360 en horizontal**».

**Decisión de las subtareas**:

- Las condiciones se fuerzan **con `page.addStyleTag`** (un `<style>` en la página), **no** con
  `page.setViewportSize` solo:
  - la letra del sistema al 200 %: `html { font-size: 200%; }`,
  - cada escala a 1,5: `:root { --escala-texto: 1.5; --escala-titulos: 1.5;
    --escala-importes: 1.5; --escala-cuerpo: 1.5; }`,
  - el ancho de 320 px: `await page.setViewportSize({ width: 320, height: 720 })`,
  - el 640 × 360 en horizontal: `await page.setViewportSize({ width: 640, height: 360 })`,
  - el modo claro y oscuro: el `colorScheme` del proyecto de Playwright (ya hay 6 proyectos: es,
    ca y en, en claro y oscuro). **Los dos e2e nuevos usan los mismos seis proyectos.**
- **Las comprobaciones** (en cada pantalla):
  - **no hay desplazamiento horizontal**: `document.documentElement.scrollWidth <=
    document.documentElement.clientWidth`,
  - **ningún texto queda cortado**: ningún elemento con texto y `overflow` distinto de `visible`
    tiene `scrollHeight > clientHeight`,
  - **los botones se pueden pulsar**: el `elementFromPoint` en el centro del botón es el propio
    botón (no un pie ni una barra que lo tape).
- **Los dos e2e son **nuevos**: `app/e2e/estres-visual.spec.ts` y `app/e2e/alcance.spec.ts`. No
  tocan los que ya hay.

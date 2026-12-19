---
id: UI3.10
titulo: El detalle de una deuda: la que ya está aceptada y la que está por aceptar
estado: pendiente
quien: flash
padre: UI3
depende: UI3.9 OD16 RD
intentos: 0
reintentos: 3
criterio: make check && make app-check && make app-textos && test -f app/src/pantallas/deuda.tsx && grep -qF 'export function Deuda' app/src/pantallas/deuda.tsx && grep -qF 'export function DeudaPorAceptar' app/src/pantallas/deuda.tsx && grep -qF 'deuda.detalle.titulo' app/src/i18n/es.ts && grep -qF 'deuda.porAceptar.titulo' app/src/i18n/es.ts && grep -q 'una deuda por aceptar' app/e2e/cuenta-personal.spec.ts
---

# El detalle de una deuda

## Objetivo

Las dos pantallas del detalle de una deuda (el recorrido **16 · Una deuda con alguien de casa**):

1. **«Deuda»**: lo que te debe alguien, lo que queda de la deuda original y las devoluciones que ya
   ha hecho.
2. **«Deuda por aceptar»**: la deuda que alguien apunta y que todavía no has aceptado (con los
   botones de aceptar y rechazar).

## El plano (OpenDesign)

El diseño de estas pantallas vive en **OpenDesign** (proyecto `cuentas-de-casa-cff0`, design system
`user:cuentas-de-casa`):
  - `apuntar-una-deuda-lo-ve-bea.html`
  - `mis-deudas.html`
  - `deuda-por-aceptar.html`
  - `apuntar-una-devolucion.html`
  - `devolucion-demasiado-grande.html`
  - `devolucion-por-confirmar.html`

- **El artefacto es el plano.** Se exporta a React y se adapta al backend: la pantalla habla con
  `core/` por `useSesion()` y el `LocalClient`; **nada de `fetch` directo** y **nada de lógica de
  dinero en la interfaz**.
- **La marca y los tokens** están en `design/opendesign/DESIGN.md` y `design/opendesign/tokens.css`
  (los mismos nombres y valores que los de `app/src/estilos/tokens.css`).
- **El prototipo de OpenPencil** (`design/build/*.js` y `design/opendesign/referencia/*.png`) queda como
  la memoria de cómo se inventó y como referencia de detalle: **el diseño que manda es el de
  OpenDesign**.
- **Esta tarea no empieza hasta que su tarea `OD` está hecha** (el artefacto existe en
  OpenDesign). Se comprueba con `bash design/opendesign/scripts/artefactos.sh <slug>…`.

## Contexto

- **Skills que hay que leer antes de tocar nada**:
  - `.opencode/skills/cdc-frontend/SKILL.md` — la interfaz solo llama a `core/`; los **cuatro
    estados**; el dinero.
  - `.opencode/skills/cdc-accesibilidad/SKILL.md` — **obligatoria**: 44 px; foco visible; el estado
    no se dice solo con el color (el distintivo lleva icono y texto).
  - `.opencode/skills/cdc-dinero/SKILL.md` — **céntimos enteros**; los importes con `euros()`.
  - `.opencode/skills/cdc-textos/SKILL.md` — los textos salen de `t("clave")`, **letra por letra** del
    prototipo.
  - `.opencode/skills/cdc-seguridad/SKILL.md` — la **cuenta personal es privada**: solo la ven las dos
    partes.
- **Lo que ya existe** (míralo antes de escribir):
  - `app/src/ui/componentes.tsx`: **`FilaGasto`**, **`Fila`**, **`DistintivoEstado`**, **`Boton`**,
    **`BotonPequeno`** (de **UI3.1**), **`Aviso`**, **`Ventana`**, **`BarraConVolver`**.
  - `app/src/pantallas/cuenta-personal.tsx`: **`MisDeudas`**, **`SinDeudas`** (de **UI3.7**).
  - `app/src/pantallas/estados.tsx`: **`Cargando`**, **`ErrorDeCarga`**.
  - `app/src/carga.ts`: **`useCarga(cargar, deps)`**.
  - `app/src/App.tsx`: **`Dentro()`** (la función `pantallaDe(ruta)`).
  - `app/src/rutas.tsx`: **`volver(alternativa)`** e **`ir(ruta)`**.
  - `app/src/i18n/index.tsx`: **`useT()`** con `t`, `tn`, `euros` y `error`.
  - `app/src/pantallas/mes.tsx`: su `LOCALE` (el `locale` de cada idioma) y su `textoDelMes`.
- **El núcleo** (`core/src/local/client.ts`):
  - **`debts.get(debtId)`**: una deuda (la que **no** es de quien pregunta no existe para ella: el
    núcleo responde con el error `debt_not_found`). La `Debt` trae:
    - `id`,
    - **`direction`**: `"i_owe"` (debes tú) o `"owes_me"` (te deben a ti),
    - **`counterparty`**: la otra parte (`Party`: `kind` —`"user"` o `"contact"`—, `id`, `name`,
      `username`),
    - `amountCents` (el importe original),
    - `repaidCents` (lo ya devuelto **confirmado**),
    - **`remainingCents`** (lo que queda por pagar),
    - `note`,
    - **`status`**: `"pending_acceptance"`, `"open"`, `"settled"` o `"rejected"`,
    - `createdById`, `createdAt` (cadena ISO), `decidedAt`,
    - `origin` (`{ kind, houseId, houseName }` o `null`),
    - y **`repayments`**: las devoluciones (de más antigua a más reciente), cada una con `id`,
      **`amountCents`**, **`paidAt`** (el día: `"YYYY-MM-DD"`), `note`, **`status`** (`"pending"`,
      `"confirmed"` o `"rejected"`) y `createdById`.
  - **`debts.accept(debtId)`** y **`debts.reject(debtId)`**: acepta o rechaza la deuda (la **otra**
    parte).
  - **`debts.repay(debtId, input)`**: registra una devolución (lo que se va pagando de la deuda). El
    input es `{ amountCents: number; paidAt: string; note?: string }` (la fecha, `"YYYY-MM-DD"`).
    - **Quién la registra decide en qué estado nace**: la registra el **acreedor** → **cuenta**
      al momento; la registra el **deudor** → queda **pendiente** hasta que el acreedor la confirme.
  - **`debts.confirmRepayment(debtId, repaymentId)`** y **`debts.rejectRepayment(debtId,
    repaymentId)`**: el acreedor confirma o rechaza una devolución pendiente.
- **El plano: OpenDesign** (artefactos de este recorrido en el proyecto
  `cuentas-de-casa-cff0`): el de arriba. **El diseño que manda es el de OpenDesign.**
- **El prototipo de OpenPencil** (`design/opendesign/pantallas/`):
  - **`contenidoDeuda()`** (línea 25): el **importe** arriba, en grande (`25,00 €`); el apoyo
    `Quedan de 45,00 €` (pequeño, en `text/secondary`); la nota (`Cena de cumpleaños`, pequeña); la
    sección `Devoluciones` y la fila de cada devolución (con su fecha `3 de diciembre` y su importe
    `20,00 €`, y su **distintivo**: el de «Pagado» con su icono y su texto); y el botón
    `Apuntar una devolución` (primario, ancho). Es una «Ventana · Detalle» con el título
    `Marta te debe`.
  - **`contenidoDeudaPorAceptar()`** (línea 86): el **importe** arriba, en grande (`20,00 €`); la
    nota (`Entradas del concierto`, pequeña); la fecha (`hoy`, pequeña); los **dos botones** en la
    misma fila (`Aceptar` primario y `Rechazar` peligro secundario, ambos anchos); y el texto de
    abajo `Si la aceptas, aparecerá en tus deudas.` (pequeño, en `text/secondary`). Es una
    «Ventana · Detalle» con el título `Bea dice que le debes`.
- **La épica UI3**: «Lo que necesita a otra persona (aceptar una deuda, confirmar una aportación)
  se comprueba con lo que ve quien lo crea; sincronizar es de UI4.»
- **El recorrido**: `app/e2e/cuenta-personal.spec.ts` (lo crea **UI3.7**: **añade** tu parte).

## Ficheros

- `app/src/pantallas/deuda.tsx` — **nuevo**: `Deuda` y `DeudaPorAceptar`.
- `app/src/pantallas/cuenta-personal.tsx` — **se toca**: la fila de una deuda abierta lleva a su
  detalle; y la fila de «Por aceptar» lleva a «Deuda por aceptar».
- `app/src/App.tsx` — **se toca**: se enrutan las dos pantallas.
- `app/src/i18n/es.ts` — **se toca**: las claves nuevas del contrato.
- `app/e2e/cuenta-personal.spec.ts` — **se toca**: se **añade** la parte del recorrido de esta
  subtarea.
- `app/e2e/alcance.spec.ts` — **se toca**: las pantallas nuevas de esta subtarea (`deuda` y
  `deuda-por-aceptar`) salen en su lista `PANTALLAS` y en su recorrido `RECORRIDO`.

**No** se tocan: `app/src/ui/*`, `app/src/estilos/*`, `app/src/i18n/ca.ts`, `app/src/i18n/en.ts`, ni
nada de `core/` o `design/`.

## Contrato

### Las rutas

| Ruta | Pantalla |
|---|---|
| `/cuenta/deudas/:debtId` | **Deuda** |
| `/cuenta/deudas/:debtId/aceptar` | **Deuda por aceptar** |

**Ojo**: la ruta `/cuenta/deudas/:debtId` y `/cuenta/deudas/:debtId/aceptar` tienen el **mismo**
número de partes que `/cuerta/deudas/nueva`: en `app/src/App.tsx`, la de «nueva» **se enruta antes**
que la de `:debtId` (como ya hace la de `/casa/:id/gasto/nuevo` con `/casa/:id/gasto/:expenseId`, en
`app/src/App.tsx`).

### En `app/src/pantallas/deuda.tsx` (nuevo)

**1. `Deuda({ debtId }: { debtId: string })`**:

- `Ventana` con `BarraConVolver` (título: **`{nombre} te debe`** o **`Debes a {nombre}`**, según
  la `direction`; `atras` = `/cuenta/deudas`) y `pantalla="deuda"`.
  - El título:
    - si `direction === "owes_me"` (te deben): **`{nombre} te debe`** (la clave
      `deuda.detalle.titulo`, con `{nombre}` = el `counterparty.name`),
    - si `direction === "i_owe"` (debes): **`Debes a {nombre}`** (la clave
      `deuda.detalle.titulo.debes`).
  - Si el `counterparty.name` está vacío, se usa `comun.sinNombre`.
- Carga: `cliente.debts.get(debtId)`.
  - Si el estado es **`"pending_acceptance"`**: esta pantalla **no** se pinta; se pinta
    **`DeudaPorAceptar`** (la de abajo).
  - Si el estado es **`"rejected"`**: se pinta el contenido (el importe y la nota) y **no** hay
    botón de «Apuntar una devolución» (una deuda rechazada no se devuelve).
- **El importe**: `euros(deuda.remainingCents)` (lo que queda), en grande (un `p` con la clase
  `t-importe-grande`).
- **El apoyo**: **`Quedan de {importe}`** (la clave `deuda.detalle.apoyo`), con `importe` =
  `euros(deuda.amountCents)` (el importe **original**). **Solo si** `deuda.amountCents` es
  **mayor** que `deuda.remainingCents` (es decir: si ya se ha devuelto algo).
- **La nota**: `deuda.note` (si la hay; si no, **no** se pinta). Un `p` con las clases
  `t-pequeno t-secundario`.
- **La sección «Devoluciones»** (un `h2` con la clase `t-titulo-seccion`): **solo si** hay
  devoluciones (`deuda.repayments.length > 0`).
  - Una `FilaGasto` por devolución (**en el orden del núcleo**, de más antigua a más reciente), con:
    - el título: la **fecha** de la devolución (`paidAt`, que es `"YYYY-MM-DD"`), en el formato
      `3 de diciembre` (día, «de», mes; con el año si no es este año), con `Intl.DateTimeFormat` y
      el `locale` del idioma de la pasada (el `LOCALE` de `app/src/pantallas/mes.tsx`) y las
      opciones `{ day: "numeric", month: "long" }` (y `year: "numeric"` si no es el año actual),
    - **sin** detalle,
    - el importe: `euros(devolucion.amountCents)`,
    - y el **distintivo**: `DistintivoEstado` con el estado según `devolucion.status`:
      - `"confirmed"` → `estado="pagado"`,
      - `"pending"` → `estado="pendiente"`,
      - `"rejected"` → `estado="noSePaga"` (el prototipo no tiene un «Rechazada»: usa el estado
        que **no** es un color solo).
- **El botón «Apuntar una devolución»** (primario, ancho): lleva a
  `/cuenta/deudas/<debtId>/devolver` (la pantalla es de **UI3.11**: la ruta **se crea** aquí).
  - **Solo si** el estado de la deuda es `"open"`.
- Los **cuatro** estados: cargando (`Cargando`), error (`ErrorDeCarga`), listo.

**2. `DeudaPorAceptar({ debtId }: { debtId: string })`**:

- `Ventana` con `BarraConVolver` (título: **`{nombre} dice que le debes`** o **`{nombre} dice que
  te debe`**, según la `direction`; `atras` = `/cuenta/deudas`) y `pantalla="deuda-por-aceptar"`.
  - El título:
    - si `direction === "i_owe"` (debes tú): **`{nombre} dice que le debes`** (la clave
      `deuda.porAceptar.titulo`),
    - si `direction === "owes_me"` (te deben a ti): **`{nombre} dice que te debe`** (la clave
      `deuda.porAceptar.titulo.teDebe`).
- Carga: `cliente.debts.get(debtId)`.
- El **contenido**, en este orden:
  1. El **importe**: `euros(deuda.amountCents)` (una deuda por aceptar todavía no tiene
     devoluciones: es el importe entero), en grande.
  2. La **nota**: `deuda.note` (si la hay).
  3. La **fecha**: **`hoy`** (la clave `deuda.porAceptar.hoy`) si la deuda se creó **hoy**;
     si no, la **fecha** de `createdAt` en el mismo formato que las devoluciones (`3 de diciembre`).
  4. Los **dos botones**, en una fila (el `div` con la clase `fila-reparto`):
     - **`Aceptar`** (primario, ancho): `await cliente.debts.accept(debtId)` y se vuelve a
       `/cuenta/deudas`.
     - **`Rechazar`** (peligro secundario, ancho): `await cliente.debts.reject(debtId)` y se vuelve
       a `/cuenta/deudas`.
     - Los dos están **deshabilitados** mientras se guarda.
  5. El **texto de abajo**: `Si la aceptas, aparecerá en tus deudas.` (un `p` con las clases
     `t-pequeno t-secundario`).
- Los **cuatro** estados: cargando, error, listo.

### En `app/src/pantallas/cuenta-personal.tsx` (se toca)

- La **fila de una deuda abierta** (la sección «Abiertas» de «Mis deudas») pasa a ser un **enlace**
  a `/cuenta/deudas/<deuda.id>`:
  - la `Fila` de esa sección pasa a llevar `a={...}` (la `Fila` de la app, cuando tiene `a`, pinta
    el chevron y es un enlace).
- La **fila de una deuda por aceptar** (la sección «Por aceptar» de «Mis deudas») pasa a ser un
  **enlace** a `/cuenta/deudas/<deuda.id>/aceptar`.
  - **Ojo**: la fila de «Por aceptar» está **dentro de una tarjeta** con los dos botones
    («Aceptar» y «Rechazar»). Si la fila es un enlace, los botones **siguen** dentro de la tarjeta
    (al lado de la fila). **Ojo**: un enlace dentro de un `<button>` (o al revés) **no** es válido:
    la fila es un `<a>` y los botones son `<button>`: **no** anides uno dentro del otro. Pon la fila
    y los botones **hermanados** dentro de la tarjeta.

### Las claves de `app/src/i18n/es.ts`

**Se añaden** (estos textos, **letra por letra** del prototipo):

| Clave | Texto |
|---|---|
| `deuda.detalle.titulo` | `{nombre} te debe` |
| `deuda.detalle.titulo.debes` | `Debes a {nombre}` |
| `deuda.detalle.apoyo` | `Quedan de {importe}` |
| `deuda.detalle.devoluciones` | `Devoluciones` |
| `deuda.detalle.apuntarDevolucion` | `Apuntar una devolución` |
| `deuda.porAceptar.titulo` | `{nombre} dice que le debes` |
| `deuda.porAceptar.titulo.teDebe` | `{nombre} dice que te debe` |
| `deuda.porAceptar.hoy` | `hoy` |
| `deuda.porAceptar.aceptar` | `Aceptar` |
| `deuda.porAceptar.rechazar` | `Rechazar` |
| `deuda.porAceptar.aviso` | `Si la aceptas, aparecerá en tus deudas.` |

**Las claves nuevas van **solo** en `es.ts`**: `ca.ts` y `en.ts` **no se tocan**.

## Requisitos

1. `Deuda` y `DeudaPorAceptar` están en `app/src/pantallas/deuda.tsx` y se enrutan con las rutas del
   contrato (la de «nueva» se enruta **antes** que la de `:debtId`).
2. «Deuda» con un estado `pending_acceptance` **no** se pinta: se pinta «Deuda por aceptar».
3. El importe de «Deuda» es el **que queda** (`remainingCents`) y el apoyo solo sale si ya se ha
   devuelto algo.
4. Las devoluciones se listan con su fecha, su importe y su distintivo (con icono y texto).
5. «Deuda por aceptar» tiene los dos botones (`Aceptar` y `Rechazar`), que llaman a `debts.accept` /
   `debts.reject` y vuelven a `/cuenta/deudas`.
6. Las filas de «Mis deudas» (las de «Por aceptar» y las de «Abiertas») son enlaces a sus
   pantallas.
7. Los **cuatro** estados están en las dos pantallas.
8. Las claves nuevas están **solo** en `es.ts`, con los textos **exactos** del contrato.
9. `ca.ts` y `en.ts` **no se tocan**; `make app-textos` **no falla**.
10. Los comentarios del código están en **castellano** y explican el porqué.

11. Las pantallas nuevas de esta subtarea (`deuda` y `deuda-por-aceptar`) están en `app/e2e/alcance.spec.ts`: su `data-pantalla` sale en la lista `PANTALLAS` y en el
    recorrido `RECORRIDO` (si no, el recorrido de alcance **falla** con «pantallas de la
    app sin recorrer»).
## Verificación

`make check && make app-check && make app-textos && make app-e2e E2E=cuenta-personal`.

**El recorrido** (`app/e2e/cuenta-personal.spec.ts`), con el **nombre literal**: `una deuda por
aceptar`.

Lo que esta subtarea comprueba (al final del fichero, **añadido** a lo que haya):

- Se crea la cuenta (`crearCuenta`) y la casa (`crearCasa`).
- Se crea un contacto y se le apunta una deuda (como en **UI3.9**): se llega a
  `/#/cuenta/deudas/nueva`, se marca el contacto (`Marta`), se rellena el importe (`45`) y se
  guarda (con el botón `Apuntar la deuda`).
- Se vuelve a `/cuenta/deudas`: sale la fila `Marta te debe` con `45,00 €`. Se pulsa la fila: se
  llega a `/#/cuenta/deudas/<id>`; se ve el importe `45,00 €` y el botón `Apuntar una devolución`.
  `revisar(page, "Deuda")`.
- El **id de la deuda** sale del almacén del dispositivo (como hace `idDeCorreccion` en
  `app/e2e/alcance.spec.ts`: se abre la base de datos `cuentasdecasa` y se lee el almacén
  `eventos`; la deuda se crea en el libro **propio** (`me:<personId>`), así que el evento
  `debt_created` está en el libro `me:<id-de-la-persona>`: el `personId` sale del almacén
  `identidad`). **Ojo**: si no consigues sacar el id del almacén, el recorrido puede **volver** a
  «Mis deudas» y pulsar la fila `Marta te debe` (que ya es un enlace): el id sale de la URL.
- `sinErrores(errores)` al final.

## Fuera de alcance

- **«Apuntar una devolución»**, **«Devolución demasiado grande»** y **«Devolución por
  confirmar»**: son de **UI3.11**.
- **Aceptar o rechazar una deuda** por la otra parte: lo comprueba lo que ve quien la crea;
  sincronizar es de **UI4**.
- Los textos en `ca.ts` y `en.ts`: los traduce el principal por tandas.
- El `README` de la app: es de **UI3.12**.

## Informe

Los ficheros tocados, las claves añadidas, y la salida de `make check`, `make app-check`,
`make app-textos` y `make app-e2e E2E=cuenta-personal`.

## Revisión (MiniMax‑M3)

- [ ] `Deuda` y `DeudaPorAceptar` están en `app/src/pantallas/deuda.tsx` y se enrutan bien (la de
      «nueva» antes que la de `:debtId`).
- [ ] Con el estado `pending_acceptance` se pinta «Deuda por_acceptar», no «Deuda».
- [ ] El importe es el que queda y el apoyo sale solo si ya se ha devuelto algo.
- [ ] Las devoluciones se listan con fecha, importe y distintivo (icono y texto).
- [ ] «Deuda por aceptar» tiene los dos botones, que llaman al núcleo y vuelven a `/cuenta/deudas`.
- [ ] Las filas de «Mis deudas» son enlaces y los botones no están **dentro** del enlace.
- [ ] Las claves nuevas están **solo** en `es.ts`, con los textos exactos; `ca.ts` y `en.ts` **no se
      han tocado**.
- [ ] El recorrido tiene el nombre literal del brief y pasa con axe (0 fallos) y sin errores en la
      consola.

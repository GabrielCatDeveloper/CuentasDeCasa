---
id: UI3.11
titulo: Las devoluciones de una deuda: la que se apunta, la que es demasiado grande y la que espera que se confirme
estado: pendiente
quien: flash
padre: UI3
depende: UI3.10 OD16 RD
intentos: 0
reintentos: 3
criterio: make check && make app-check && make app-textos && test -f app/src/pantallas/devolucion.tsx && grep -qF 'export function ApuntarUnaDevolucion' app/src/pantallas/devolucion.tsx && grep -qF 'export function DevolucionPorConfirmar' app/src/pantallas/devolucion.tsx && grep -qF 'devolucion.nueva.titulo' app/src/i18n/es.ts && grep -qF 'devolucion.nueva.aviso' app/src/i18n/es.ts && grep -q 'una devolución por confirmar' app/e2e/cuenta-personal.spec.ts
---

# Las devoluciones de una deuda

## Objetivo

Las tres pantallas de las **devoluciones** de una deuda (el recorrido **16 · Una deuda con alguien de
casa**):

1. **«Apuntar una devolución»**: cuánto se le devuelve a alguien y cuándo.
2. **«Devolución demasiado grande»**: el mismo formulario, con el importe **en error** (no se puede
   devolver más de lo que queda).
3. **«Devolución por confirmar»**: lo que alguien ha devuelto y espera que se confirme.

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
    estados**; los formularios; los errores del núcleo en su campo.
  - `.opencode/skills/cdc-accesibilidad/SKILL.md` — **obligatoria**: cada campo con su `<label>`
    visible; los errores **debajo** de su campo y unidos a él (`aria-describedby`, lo hace el
    `Campo`); foco visible; 44 px.
  - `.opencode/skills/cdc-dinero/SKILL.md` — **céntimos enteros**; los importes se escriben en
    euros («12,5», «1.234,56») y van al núcleo en **céntimos enteros**.
  - `.opencode/skills/cdc-textos/SKILL.md` — los textos salen de `t("clave")`, **letra por letra** del
    prototipo.
  - `.opencode/skills/cdc-seguridad/SKILL.md` — la **cuenta personal es privada**.
- **Lo que ya existe** (míralo antes de escribir):
  - `app/src/ui/componentes.tsx`: **`Campo`** (con `importe`, `ayuda` y `error`), **`FilaGasto`**,
    **`DistintivoEstado`**, **`Boton`**, **`Aviso`**, **`Ventana`**, **`VentanaFormulario`**,
    **`BarraConVolver`**.
  - `app/src/pantallas/deuda.tsx`: **`Deuda`**, **`DeudaPorAceptar`** (de **UI3.10**).
  - `app/src/pantallas/reservas.tsx`: **`ApartarDinero`**, el modelo de un formulario con un `Campo`
    de importe (`importe`) y un `Aviso`.
  - `app/src/pantallas/estados.tsx`: **`Cargando`**, **`ErrorDeCarga`**.
  - `app/src/carga.ts`: **`useCarga(cargar, deps)`**.
  - `app/src/App.tsx`: **`Dentro()`** (la función `pantallaDe(ruta)`).
  - `app/src/rutas.tsx`: **`volver(alternativa)`** e **`ir(ruta)`**.
  - `app/src/i18n/index.tsx`: **`useT()`** con `t`, `tn`, `euros` y `error`.
  - `app/src/pantallas/mes.tsx`: su `LOCALE` (el `locale` de cada idioma).
- **El núcleo** (`core/src/local/client.ts`):
  - **`debts.get(debtId)`**: una deuda (con su `remainingCents`, su `direction` y su
    `counterparty`).
  - **`debts.repay(debtId, input)`**: registra una devolución. El input es
    `{ amountCents: number; paidAt: string; note?: string }` (la fecha, `"YYYY-MM-DD"`).
    - El importe tiene que ser un entero de **un céntimo o más** (`validation` si no).
    - La fecha tiene que ser `"YYYY-MM-DD"` (`validation` si no).
    - **Nunca** más de lo que queda por pagar: si no, el error **`repayment_too_big`** («La
      devolución es mayor que lo que queda por pagar»).
    - Solo en una deuda **abierta** (`debt_not_open` si no).
    - **Quién la registra decide en qué estado nace**: la registra el **acreedor** (quien **te
      debe** a ti) → **cuenta al momento** (la `Debt.repayments` sale con `status: "confirmed"`);
      la registra el **deudor** (quien **debes** tú) → queda **`"pending"`** hasta que el acreedor la
      confirme.
  - **`debts.confirmRepayment(debtId, repaymentId)`** y **`debts.rejectRepayment(debtId,
    repaymentId)`**: el acreedor confirma o rechaza una devolución pendiente.
- **El plano: OpenDesign** (artefactos de este recorrido en el proyecto
  `cuentas-de-casa-cff0`): el de arriba. **El diseño que manda es el de OpenDesign.**
- **El prototipo de OpenPencil** (`design/opendesign/pantallas/`):
  - **`contenidoApuntarUnaDevolucion()`** (línea 25): el campo de importe **`¿Cuánto le
    devuelves?`** (con `20,00 €`); el texto de ayuda **`Quedan 20,00 €`** (pequeño, en
    `text/secondary`); el campo **`Fecha`** (con `5 de diciembre de 2026`); y el aviso de tipo
    **Información** `Carlos tiene que confirmar que lo ha recibido.` Es una «Ventana · Formulario»
    con el título `Devolver a Carlos` y el botón de la barra de acciones que dice `Apuntar la
    devolución`.
  - **`contenidoDevolucionDemasiadoGrande()`** (línea 50): el mismo formulario, con el campo de
    importe **en error** (`30,00 €` y el error `La devolución es mayor que lo que queda por pagar`).
    El error **sustituye** a la ayuda: en error no se ve `Quedan 20,00 €`. El campo de fecha y el
    aviso siguen igual.
  - **`contenidoDevolucionPorConfirmar()`** (línea 76): el **importe** arriba, en grande
    (`20,00 €`); la **fecha** (`hoy`, pequeña); el **distintivo de estado** `Pendiente` (con su reloj
    y su texto); y los **dos botones** `Confirmar` (primario) y `No lo he recibido` (peligro
    secundario). Es una «Ventana · Detalle» con el título `Carlos te ha devuelto`.
- **La épica UI3**: «Lo que necesita a otra persona (aceptar una deuda, confirmar una aportación)
  se comprueba con lo que ve quien lo crea; sincronizar es de UI4.»
- **El recorrido**: `app/e2e/cuenta-personal.spec.ts` (lo crea **UI3.7**: **añade** tu parte).

## Ficheros

- `app/src/pantallas/devolucion.tsx` — **nuevo**: `ApuntarUnaDevolucion` y
  `DevolucionPorConfirmar`.
- `app/src/pantallas/deuda.tsx` — **se toca**: la fila de una devolución pendiente lleva a «Devolución
  por confirmar».
- `app/src/App.tsx` — **se toca**: se enrutan las dos pantallas.
- `app/src/i18n/es.ts` — **se toca**: las claves nuevas del contrato.
- `app/e2e/cuenta-personal.spec.ts` — **se toca**: se **añade** la parte del recorrido de esta
  subtarea.

**No** se tocan: `app/src/ui/*`, `app/src/estilos/*`, `app/src/i18n/ca.ts`, `app/src/i18n/en.ts`, ni
- `app/e2e/alcance.spec.ts` — **se toca**: las pantallas nuevas de esta subtarea (`apuntar-devolucion` y `devolucion-por-confirmar`) salen en su
  lista `PANTALLAS` y en su recorrido `RECORRIDO`.
nada de `core/` o `design/`.

## Contrato

### Las rutas

| Ruta | Pantalla |
|---|---|
| `/cuenta/deudas/:debtId/devolver` | **Apuntar una devolución** |
| `/cuenta/deudas/:debtId/devoluciones/:repaymentId` | **Devolución por confirmar** |

### En `app/src/pantallas/devolucion.tsx` (nuevo)

**1. `ApuntarUnaDevolucion({ debtId }: { debtId: string })`**:

- `VentanaFormulario` con el título **`Devolver a {nombre}`** (el nombre de la **otra parte**:
  `deuda.counterparty.name`; si está vacío, `comun.sinNombre`), `atras` =
  `/cuenta/deudas/<debtId>` y `pantalla="apuntar-devolucion"`.
- El botón de la barra de acciones dice **`Apuntar la devolución`** (la clave
  `devolucion.nueva.apuntar`): lo que se hace es apuntar una devolución, no «Guardar».
- Carga: `cliente.debts.get(debtId)`.
- El **campo del importe**: un `Campo` con `importe`, la etiqueta **`¿Cuánto le devuelves?`** (la
  clave `devolucion.nueva.importe`) y el valor inicial:
  - lo que queda (`deuda.remainingCents`), escrito en euros (con **coma** decimal y **sin** `€`).
  - Si lo que queda es `0`, el campo sale **vacío**.
- El **texto de ayuda** (debajo del campo): **`Quedan {importe}`** (la clave
  `devolucion.nueva.quedan`), con `importe` = `euros(deuda.remainingCents)`.
  - **Ojo**: en el estado de **error**, el `Campo` **no** pinta la ayuda (pinta el error): el
    prototipo hace lo mismo («Quedan 20,00 €» no sale cuando el campo está en error). El `Campo` de
    la app ya lo hace así: **no** tienes que hacer nada.
- El **campo de la fecha**: un `Campo` con la etiqueta **`Fecha`** (la clave `devolucion.nueva.fecha`)
  y el valor inicial:
  - **hoy**, en el formato `5 de diciembre de 2026` (día, «de», mes y **año**), con
    `Intl.DateTimeFormat` y el `locale` del idioma de la pasada (el `LOCALE` de
    `app/src/pantallas/mes.tsx`) y las opciones `{ day: "numeric", month: "long", year: "numeric" }`.
  - El valor **es el texto que se ve** (no un `<input type="date">`): es un campo de texto normal.
- El **aviso** (tipo `info`): **`{nombre} tiene que confirmar que lo ha recibido.`** (la clave
  `devolucion.nueva.aviso`), donde `{nombre}` es el de la otra parte.
  - **El aviso sale siempre**: quien registra la devolución puede ser el acreedor o el deudor, y el
    prototipo **no** distingue los dos casos. Si quien registra es el **acreedor**, la devolución
    **cuenta al momento** (el aviso sobra, pero el prototipo lo enseña siempre).
- **Guardar**: `await cliente.debts.repay(debtId, { amountCents, paidAt, note })`:
  - el importe, en **céntimos enteros** (`parseEuros` del texto del campo),
  - la fecha, en **`"YYYY-MM-DD"`**: el texto del campo es «5 de diciembre de 2026»: conviértelo con
    `new Date(texto)` y saca el día con `toISOString().slice(0, 10)` — **ojo**: `toISOString()` usa
    el huso **UTC**, así que el día puede cambiar de día. Convierte con el **huso local**:
    `new Date(anio, mes - 1, dia)` a partir de las partes del texto, y saca el día con
    `getFullYear()`, `getMonth() + 1` y `getDate()` (rellenando con ceros).
    - **Si el texto de la fecha no se entiende**: el error del campo es **`Pon la fecha`** (la clave
      `devolucion.nueva.fecha.falta`) y el botón está **deshabilitado**.
  - y se vuelve a `/cuenta/deudas/<debtId>`.
  - El botón está **deshabilitado** si el importe no es válido (`parseEuros` devuelve `null`) o es
    `<= 0`, o si la fecha no se entiende.
- **El error «demasiado grande»** (la pantalla «Devolución demasiado grande» del prototipo):
  - si el importe escrito es **mayor** que lo que queda (`deuda.remainingCents`), el error del campo
    del importe es **`La devolución es mayor que lo que queda por pagar`** (la clave
    `devolucion.nueva.demasiado`) y el botón está **deshabilitado**.
  - **Ojo**: ese texto es **exactamente** el del error del núcleo `repayment_too_big`. **Añádelo
    como clave nueva** en `es.ts` (`devolucion.nueva.demasiado`) con ese texto literal.
  - El error se enseña **en el campo** (no en un `Aviso`): es el estado de error del prototipo.
  - **Este es el estado «Devolución demasiado grande»**: **no** es una pantalla aparte, es el mismo
    formulario con el campo en error.
- Los **cuatro** estados: cargando (`Cargando`), error (`ErrorDeCarga`), listo.
- El **vacío** no se da (siempre hay un campo).

**2. `DevolucionPorConfirmar({ debtId, repaymentId }: { debtId: string; repaymentId: string })`**:

- `Ventana` con `BarraConVolver` (título: **`{nombre} te ha devuelto`**, `atras` =
  `/cuenta/deudas/<debtId>`) y `pantalla="devolucion-por-confirmar"`.
- Carga: `cliente.debts.get(debtId)`.
  - La devolución es la de `debt.repayments` con ese `repaymentId`.
  - Si **no** está (o su estado **no** es `"pending"`): la pantalla se pinta con el **estado de
    error** (`ErrorDeCarga`).
- El **contenido**, en este orden:
  1. El **importe**: `euros(devolucion.amountCents)`, en grande (un `p` con la clase
     `t-importe-grande`).
  2. La **fecha**: **`hoy`** (la clave `devolucion.hoy`) si `devolucion.paidAt` es **hoy**;
     si no, la fecha en el formato `5 de diciembre de 2026`.
  3. El **distintivo**: `DistintivoEstado estado="pendiente"`.
  4. Los **dos botones**, en una fila (el `div` con la clase `fila-reparto`):
     - **`Confirmar`** (primario, ancho): `await cliente.debts.confirmRepayment(debtId, repaymentId)`
       y se vuelve a `/cuenta/deudas/<debtId>`.
     - **`No lo he recibido`** (peligro secundario, ancho): `await
       cliente.debts.rejectRepayment(debtId, repaymentId)` y se vuelve a
       `/cuenta/deudas/<debtId>`.
     - Los dos están **deshabilitados** mientras se guarda.
- Los **cuatro** estados: cargando, error, listo.

### En `app/src/pantallas/deuda.tsx` (se toca)

- La **fila de una devolución pendiente** (la de las devoluciones de «Deuda», con
  `status === "pending"`) pasa a ser un **enlace** a
  `/cuenta/deudas/<debtId>/devoluciones/<repaymentId>`.
  - La `FilaGasto` **no** admite un `a`: envuélvela en un `<a>` (como hace la lista de gastos en
    `app/src/pantallas/mes.tsx`: un `<Enlace>` con `style={{ display: "block", color: "inherit",
    textDecoration: "none" }}`).
  - **Ojo**: **solo** las devoluciones **pendientes** son un enlace: las confirmadas y las
    rechazadas no llevan a ninguna parte.

### Las claves de `app/src/i18n/es.ts`

**Se añaden** (estos textos, **letra por letra** del prototipo):

| Clave | Texto |
|---|---|
| `devolucion.nueva.titulo` | `Devolver a {nombre}` |
| `devolucion.nueva.apuntar` | `Apuntar la devolución` |
| `devolucion.nueva.importe` | `¿Cuánto le devuelves?` |
| `devolucion.nueva.quedan` | `Quedan {importe}` |
| `devolucion.nueva.fecha` | `Fecha` |
| `devolucion.nueva.fecha.falta` | `Pon la fecha` |
| `devolucion.nueva.aviso` | `{nombre} tiene que confirmar que lo ha recibido.` |
| `devolucion.nueva.demasiado` | `La devolución es mayor que lo que queda por pagar` |
| `devolucion.porConfirmar.titulo` | `{nombre} te ha devuelto` |
| `devolucion.hoy` | `hoy` |
| `devolucion.confirmar` | `Confirmar` |
| `devolucion.noLoHeRecibido` | `No lo he recibido` |

**Las claves nuevas van **solo** en `es.ts`**: `ca.ts` y `en.ts` **no se tocan**.

## Requisitos

1. `ApuntarUnaDevolucion` y `DevolucionPorConfirmar` están en `app/src/pantallas/devolucion.tsx` y
   se enrutan con las rutas del contrato.
2. El importe va al núcleo en **céntimos enteros** y la fecha en **`"YYYY-MM-DD"`** (con el día
   local, no el de UTC).
3. El texto de ayuda `Quedan {importe}` sale **debajo** del campo y **desaparece** cuando el campo
   está en error (lo hace el `Campo`).
4. El error «La devolución es mayor que lo que queda por pagar» sale **en el campo del importe** y
   deshabilita el botón: ese es el estado «Devolución demasiado grande».
5. «Devolución por confirmar» tiene los dos botones (`Confirmar` y `No lo he recibido`), que llaman
   a `debts.confirmRepayment` / `debts.rejectRepayment`.
6. La fila de una devolución pendiente en «Deuda» es un enlace a su pantalla.
7. Los **cuatro** estados están en las dos pantallas.
8. Las claves nuevas están **solo** en `es.ts`, con los textos **exactos** del contrato.
9. `ca.ts` y `en.ts` **no se tocan**; `make app-textos` **no falla**.
10. Los comentarios del código están en **castellano** y explican el porqué.

11. Las pantallas nuevas de esta subtarea (`apuntar-devolucion` y `devolucion-por-confirmar`) están en `app/e2e/alcance.spec.ts`: su `data-pantalla` sale en la lista `PANTALLAS` y en el
    recorrido `RECORRIDO` (si no, el recorrido de alcance **falla** con «pantallas de la
    app sin recorrer»).
## Verificación

`make check && make app-check && make app-textos && make app-e2e E2E=cuenta-personal`.

**El recorrido** (`app/e2e/cuenta-personal.spec.ts`), con el **nombre literal**: `una devolución por
confirmar`.

Lo que esta subtarea comprueba (al final del fichero, **añadido** a lo que haya):

- Se crea la cuenta (`crearCuenta`) y la casa (`crearCasa`).
- Se apunta una deuda a un contacto (como en **UI3.10**: `Marta`, `45`) y se llega a su detalle
  (`/#/cuenta/deudas/<id>`).
- Se pulsa `Apuntar una devolución`: se llega a `/#/cuenta/deudas/<id>/devolver`; se ven el campo
  `¿Cuánto le devuelves?`, el texto `Quedan 45,00 €`, el campo `Fecha` y el aviso.
  `revisar(page, "Apuntar una devolución")`.
- Se escribe un importe **mayor** que lo que queda (`50`): el campo sale en error con el texto
  `La devolución es mayor que lo que queda por pagar` y el botón `Apuntar la devolución` está
  **deshabilitado**.
- Se escribe el importe correcto (`20`) y se guarda: se vuelve al detalle de la deuda.
- **Como la deuda es con un contacto** (Marta), la devolución **nace confirmada** (un contacto no
  puede confirmarla): en el detalle sale la fila de la devolución con el distintivo `Pagado`. Se
  comprueba que **no** hay ninguna devolución pendiente.
- `sinErrores(errores)` al final.

**Ojo**: el recorrido de esta subtarea **no** puede comprobar «Devolución por confirmar» con un
contacto (un contacto no confirma nada). Se comprueba **con lo que ve quien la crea**: si la deuda
es **con una persona de casa** (que sí puede confirmar), la devolución queda **pendiente** y sale la
pantalla «Devolución por confirmar». **Si el recorrido de tu subtarea no llega a esa situación**, no
la fuerces: **di en el informe** que la pantalla no se ha recorrido (y por qué).

## Fuera de alcance

- **La sincronización** (que el otro dispositivo se entere de la devolución): es de **UI4**.
- Los textos en `ca.ts` y `en.ts`: los traduce el principal por tandas.
- El `README` de la app: es de **UI3.12**.

## Informe

Los ficheros tocados, las claves añadidas, y la salida de `make check`, `make app-check`,
`make app-textos` y `make app-e2e E2E=cuenta-personal`. **Di también** si el recorrido ha llegado a
comprobar «Devolución por confirmar» (y por qué, si no).

## Revisión (MiniMax‑M3)

- [ ] Las dos pantallas están en `app/src/pantallas/devolucion.tsx` y se enrutan bien.
- [ ] El importe va en céntimos enteros y la fecha en `"YYYY-MM-DD"` (con el día **local**).
- [ ] El texto `Quedan {importe}` sale debajo del campo y desaparece cuando el campo está en error.
- [ ] El error «La devolución es mayor que lo que queda por pagar» sale en el campo y deshabilita el
      botón.
- [ ] «Devolución por confirmar» tiene los dos botones, que llaman al núcleo.
- [ ] La fila de una devolución pendiente en «Deuda» es un enlace.
- [ ] Las claves nuevas están **solo** en `es.ts`, con los textos exactos; `ca.ts` y `en.ts` **no se
      han tocado**.
- [ ] El recorrido tiene el nombre literal del brief y pasa con axe (0 fallos) y sin errores en la
      consola.

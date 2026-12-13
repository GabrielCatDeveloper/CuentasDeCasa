---
id: UI2.11
titulo: El mes: de dónde sale el dinero de un pago, el pago entre varios y lo que sobra
estado: pendiente
quien: flash
padre: UI2
depende: UI2.3 UI2.6 UI2.10
intentos: 0
reintentos: 3
criterio: make check && make app-check && make app-test && make app-textos && test -f app/src/pantallas/origen-pago.tsx && grep -qF 'export function DeDondeHaSalidoElDinero' app/src/pantallas/origen-pago.tsx && grep -qF 'export function PagadoEntreVarios' app/src/pantallas/origen-pago.tsx && grep -qF 'export function HaSobrado' app/src/pantallas/origen-pago.tsx && grep -qF 'pago.origen.bote' app/src/i18n/es.ts && grep -q 'un pago entre varios' app/e2e/mes.spec.ts
---

# De dónde sale el dinero de un pago

## Objetivo

Las pantallas del recorrido **9 · El mes** que son de **la forma del pago**:

1. **«¿De dónde ha salido el dinero?»**: del bote o de alguien.
2. **«Pagado entre varios»**: lo que ha puesto cada quien de su bolsillo.
3. **«Ha sobrado»**: lo que ha sobrado de lo previsto, a favor de cada quien.
4. **«Pagar desde el bote sin ser tesorero»**: lo que ve quien **no** es tesorero.

## Contexto

- **Skills que hay que leer antes de tocar nada**:
  - `.opencode/skills/cdc-frontend/SKILL.md` — la interfaz solo llama a `core/`; los **cuatro
    estados**; los formularios; el dinero.
  - `.opencode/skills/cdc-accesibilidad/SKILL.md` — **obligatoria**: cada campo con su `<label>`
    visible; el foco visible; 44 px; el estado no se dice solo con el color.
  - `.opencode/skills/cdc-dinero/SKILL.md` — **céntimos enteros**; la interfaz **no** reparte ni suma
    dinero: las partes de cada uno las dice el núcleo.
  - `.opencode/skills/cdc-textos/SKILL.md` — los textos salen de `t("clave")`, **letra por letra** del
    prototipo.
- **Lo que ya existe** (míralo antes de escribir):
  - `app/src/ui/componentes.tsx`: **`Campo`**, **`Fila`**, **`FilaPersona`** (de **UI2.3**),
    **`TarjetaImporte`** (de **UI2.3**), **`Segmentos`**, **`Boton`**, **`Aviso`**, **`Ventana`**,
    **`VentanaFormulario`**, **`BarraConVolver`**.
  - `app/src/pantallas/pago.tsx`: **`MarcarComoPagado`** (de **UI2.10**), de donde se entra a esta
    pantalla.
  - `app/src/pantallas/estados.tsx`: **`Cargando`**, **`ErrorDeCarga`**.
  - `app/src/carga.ts`: **`useCarga(cargar, deps)`**.
  - `app/src/App.tsx`: **`Dentro()`** (línea 42), donde se enrutan las pantallas.
  - `app/src/rutas.tsx`: **`volver(alternativa)`**.
  - `app/src/i18n/index.tsx`: **`useT()`** con `t`, `tn`, `euros` y `error`.
- **El núcleo** (`core/src/local/client.ts`):
  - **`balances.house(houseId)`**: el saldo de la casa y la caja del bote: `potCents` (lo que hay),
    `potReservedCents` (lo apartado) y **`potFreeCents`** (lo libre: `potCents −
    potReservedCents`).
  - **`members.list(houseId)`**: los miembros (para las filas de «Pagado entre varios»).
  - **`charges.get(houseId, chargeId)`**: el cargo, con su `amountCents` y sus `shares` (cada parte con
    `userId`, `name` y `amountCents`).
  - **`payments.list(houseId, { expenseId })`** y **`payments.get(houseId, paymentId)`**: los pagos, con
    sus `payers` (cada uno con `userId` — **`null` es el bote** —, `name` y `amountCents`), su
    `amountCents` (el total pagado), su `plannedCents` (lo previsto) y su `differenceCents` (la
    diferencia, **con signo**).
  - **`payments.create(houseId, input)`** (como en **UI2.10**).
- **El prototipo** (`design/build/48-de-donde-sale-el-dinero.js`):
  - **`contenidoDeDondeHaSalidoElDinero()`** (línea 107): el título `¿De dónde ha salido el dinero?`,
    el selector de dos opciones (`Del bote` / `De alguien`), la tarjeta `En el bote` (el importe y el
    apoyo `Libre: {importe}`) y el aviso `Solo un tesorero puede pagar desde el bote.`
  - **`contenidoPagadoEntreVarios()`** (línea 137): el selector en `De alguien`, una fila por persona
    (su avatar y un campo de importe **con su nombre como etiqueta**), el botón `A partes iguales` y el
    texto `Tiene que sumar {importe}.`
  - **`contenidoHaSobrado()`** (línea 185): el aviso `Pagado: {importe}.`, el texto
    `Se previeron {previsto} y han sido {pagado}: sobran {sobra}.`, una fila por persona con lo que
    le sobra (`+2,57 €`) y el texto `Queda a favor de cada uno: se descuenta el mes que viene o se
    devuelve del bote, como prefiera cada cual.`
  - **`contenidoPagarDesdeElBoteSinSerTesorero()`** (línea 217): el selector en `Del bote` y el aviso
    de error `Solo un tesorero puede pagar desde el bote`.
- **La épica UI2** (`tasks/UI2-gastos-y-el-mes.md`): «…y «Pagar desde el bote sin ser tesorero» (de
  «Pantallas que no están en ningún recorrido»).»

## Ficheros

- `app/src/pantallas/origen-pago.tsx` — **nuevo**: `DeDondeHaSalidoElDinero`,
  `PagadoEntreVarios` y `HaSobrado`.
- `app/src/pantallas/pago.tsx` — **se toca**: «Marcar como pagado» **entra** a «¿De dónde ha salido
  el dinero?» (en vez de pagar **siempre** desde el bote).
- `app/src/App.tsx` — **se toca**: se enrutan las pantallas.
- `app/src/i18n/es.ts` — **se toca**: las claves nuevas del contrato.
- `app/e2e/mes.spec.ts` — **se toca**: se **añade** la parte del recorrido de esta subtarea (el
  fichero es de varias subtareas de UI2: **no** reescribas lo que haya).

**No** se tocan: `app/src/ui/*`, `app/src/estilos/*`, `app/src/i18n/ca.ts`, `app/src/i18n/en.ts`,
ni nada de `core/` o `design/`.

## Contrato

### Las rutas

| Ruta | Pantalla |
|---|---|
| `/casa/:id/cargo/:chargeId/pagar/origen` | **¿De dónde ha salido el dinero?** |
| `/casa/:id/cargo/:chargeId/pagar/entre-varios` | **Pagado entre varios** |
| `/casa/:id/cargo/:chargeId/pagar/sobra` | **Ha sobrado** |

### En `app/src/pantallas/origen-pago.tsx` (nuevo)

**1. `DeDondeHaSalidoElDinero({ id, chargeId }: { id: string; chargeId: string })`**:

- `VentanaFormulario` con el título **`Pagar {nombre}`** y `atras` =
  `/casa/<id>/cargo/<chargeId>/pagar`.
- Carga: `cliente.charges.get(id, chargeId)`, `cliente.balances.house(id)` y `cliente.houses.get(id)`
  (para saber si quien mira es tesorero).
- El **selector de dos opciones**: un `Segmentos` con la etiqueta **`¿De dónde ha salido el
  dinero?`** y las dos opciones:
  - **`Del bote`** (`pago.origen.bote`),
  - **`De alguien`** (`pago.origen.alguien`).
- **Si la opción es «Del bote»**:
  - La tarjeta **`En el bote`**: un `TarjetaImporte` con la etiqueta `En el bote`, el importe
    (`euros(potCents)`) y el apoyo **`Libre: {importe}`** (`euros(potFreeCents)`).
  - El aviso: `Solo un tesorero puede pagar desde el bote.`
  - Si quien mira **no** es tesorero: el aviso es el de **error** del prototipo
    (`Solo un tesorero puede pagar desde el bote`, **sin** punto final) y **no** hay botón «Guardar».
  - Si **sí** es tesorero: el botón «Guardar» manda
    `payments.create(id, { chargeIds: [chargeId], payers: [{ userId: null, amountCents }], paidAt })`
    con el importe del cargo y la fecha de hoy (como en **UI2.10**).
- **Si la opción es «De alguien»**: el botón «Guardar» **lleva** a
  `/casa/<id>/cargo/<chargeId>/pagar/entre-varios` (no se guarda desde aquí).

**2. `PagadoEntreVarios({ id, chargeId }: { id: string; chargeId: string })`**:

- `VentanaFormulario` con el título **`Pagar {nombre}`** y `atras` =
  `/casa/<id>/cargo/<chargeId>/pagar/origen`.
- Carga: `cliente.charges.get(id, chargeId)` y `cliente.members.list(id)`.
- **Una fila por persona** que tiene **parte** en el cargo (los `Charge.shares` del núcleo):
  - el **avatar**,
  - un campo de importe **con el nombre de la persona como etiqueta** (el `Campo` con `etiqueta` = el
    nombre).
- El botón **`A partes iguales`**: pone en cada campo la parte que le toca **según el núcleo** (el
  `Charge.shares` de esa persona), **no** un cálculo de la interfaz.
- El texto de abajo: `Tiene que sumar {importe}.` (el importe previsto del cargo, con `euros()`).
  - Si la suma de lo escrito **no** es el importe previsto, ese texto se pinta en **rojo** (la clase
    `pendiente`… **no**: con el color de `danger`, `var(--danger)`) y el botón «Guardar» queda
    **deshabilitado**.
- **Guardar**: `await cliente.payments.create(id, { chargeIds: [chargeId], payers, paidAt })`, con un
  pagador por persona (su `userId` y su `amountCents`) y **la fecha de hoy**.
  - Como hay pagadores que son personas, el pago **nace pendiente** (lo confirma el tesorero): no se
    avisa de nada más.
  - Al terminar, se vuelve a `/pagos`.

**3. `HaSobrado({ id, chargeId }: { id: string; chargeId: string })`**:

- `Ventana` con `BarraConVolver` (título: **`{nombre} · {mes}`**) y `atras` = `/pagos`.
- Carga: `cliente.charges.get(id, chargeId)` y `cliente.payments.list(id, { expenseId })`, y el pago
  que cubre ese cargo (el que tiene su `id` en `charge.paymentId`).
- El aviso de éxito: `Pagado: {importe}.` (el `amountCents` del pago, con `euros()`).
- El texto: `Se previeron {previsto} y han sido {pagado}: sobran {sobra}.`
  - `{previsto}`: el `plannedAmountCents` del cargo (si es `null`, el `amountCents` del cargo).
  - `{pagado}`: el `amountCents` del pago.
  - `{sobra}`: `previsto − pagado` (con `euros()`; si es negativo o cero, **no** se pinta el texto).
- **Una fila por persona** con lo que le sobra: la parte de esa persona en el cargo
  (`Charge.shares`) **más** su parte de la diferencia.
  - **La diferencia la reparte el núcleo**: el `Charge.shares` **ya** trae la parte de cada uno del
    cargo, y el pago con `differenceCents` es la diferencia. **Como la interfaz no reparte dinero**,
    lo que sobra de cada uno se calcula con las partes del **núcleo**:
    - Si el cargo tiene las partes (`shares`) y el pago cubre **exactamente** ese cargo, la parte de
      cada uno **ya** incluye lo que sobra: se enseña **`shares[i].amountCents`** de cada uno.
    - El texto del prototipo (`+2,57 €`) es la parte de cada uno **con el signo `+`** delante.
  - **Ojo**: el `Charge.shares` da lo que le toca **de lo previsto**, no lo que le sobra. Para el
    texto del prototipo, la parte de cada uno del sobrante sale de **`balances.house(id)`**: la línea
    de cada persona (`PersonLine.chargedCents`, `contributedCents`, `paidOutOfPocketCents`,
    `refundedCents`, `pendingCents` y `balanceCents`).
  - **Decisión de esta subtarea** (para que no haya cálculos de dinero en la interfaz): la parte del
    sobrante de cada persona se calcula con **la parte del cargo (`shares`) más la diferencia
    repartida a partes iguales entre los que tienen parte**, con el **resto mayor** (la misma regla
    del núcleo, en `core/src/local/domain/split.ts`). El reparto se hace con una **función pura
    local** en `app/src/reparto/sobra.ts`, **con sus tests** (`app/src/reparto/sobra_test.ts`):
    ```ts
    /** Reparte `sobraCents` entre `pesos` (resto mayor; a igualdad, el primero). */
    export function reparteSobra(sobraCents: number, pesos: number[]): number[];
    ```
    - Con `sobraCents` **770** y los pesos `[1, 1, 1]`: sale **`[257, 257, 256]`** (el céntimo que
      sobra va al último, por el resto mayor: 770/3 = 256,67, así que los dos primeros se llevan el
      céntimo).
    - Y las partes del cargo se **suman** con las del sobrante: el total de cada uno es su parte
      **más** su trozo del sobrante.
    - **Ojo**: el peso de cada uno es **el de su parte en el cargo** (`share.amountCents`): quien
      tiene más parte, tiene más peso.
    - Si `sobraCents` es **0** o **negativo**: sale **`[0, 0, 0]`** (no hay sobrante).
  - Cada fila lleva el **signo `+`** delante del importe (el signo menos es **U+2212**, no un guion).
- El texto de abajo: `Queda a favor de cada uno: se descuenta el mes que viene o se devuelve del
  bote, como prefiera cada cual.`

### Las claves de `app/src/i18n/es.ts`

**Se añaden** (estos textos, **letra por letra** del prototipo):

| Clave | Texto |
|---|---|
| `pago.origen.titulo` | `¿De dónde ha salido el dinero?` |
| `pago.origen.bote` | `Del bote` |
| `pago.origen.alguien` | `De alguien` |
| `pago.origen.enElBote` | `En el bote` |
| `pago.origen.libre` | `Libre: {importe}` |
| `pago.origen.aviso` | `Solo un tesorero puede pagar desde el bote.` |
| `pago.origen.avisoError` | `Solo un tesorero puede pagar desde el bote` |
| `pago.varios.aPartesIguales` | `A partes iguales` |
| `pago.varios.sumando` | `Tiene que sumar {importe}.` |
| `pago.sobra.aviso` | `Pagado: {importe}.` |
| `pago.sobra.texto` | `Se previeron {previsto} y han sido {pagado}: sobran {sobra}.` |
| `pago.sobra.final` | `Queda a favor de cada uno: se descuenta el mes que viene o se devuelve del bote, como prefiera cada cual.` |

**Las claves nuevas van **solo** en `es.ts`**: `ca.ts` y `en.ts` **no se tocan**.

### El fichero nuevo de la lógica pura

- `app/src/reparto/sobra.ts` — **nuevo**: `reparteSobra(sobraCents, pesos)`.
- `app/src/reparto/sobra_test.ts` — **nuevo**: sus tests (con `deno test`, los corre `make
  app-test`).

## Requisitos

1. Las tres pantallas están en `app/src/pantallas/origen-pago.tsx` y se enrutan con las rutas del
   contrato.
2. `reparteSobra` está en `app/src/reparto/sobra.ts` **con sus tests**, y la pantalla **la usa**
   (no reimplementa el reparto).
3. La pantalla «¿De dónde ha salido el dinero?» tiene las **dos** opciones (del bote / de alguien), la
   tarjeta «En el bote» con el importe **libre** y el aviso del tesorero.
4. Quien **no** es tesorero ve el aviso de **error** y **no** puede pagar desde el bote.
5. «Pagado entre varios» tiene una fila por persona **con parte en el cargo** (del núcleo), con el
   nombre como etiqueta del campo, el botón «A partes iguales» (que pone las partes **del núcleo**) y
   el texto «Tiene que sumar {importe}.».
6. El botón «Guardar» de «Pagado entre varios» está **deshabilitado** mientras la suma no cuadre.
7. «Ha sobrado» calcula el sobrante con `reparteSobra` (la **lógica pura**), con el signo `+` delante
   y el texto del prototipo.
8. Los **cuatro** estados están.
9. Las claves nuevas están **solo** en `es.ts`, con los textos **exactos** del contrato.
10. `ca.ts` y `en.ts` **no se tocan**; `make app-textos` **no falla**.
11. Los comentarios del código están en **castellano** y explican el porqué.

## Verificación

`make check && make app-check && make app-test && make app-textos && make app-e2e E2E=mes`.

**El test** (`app/src/reparto/sobra_test.ts`), con el nombre literal: `el sobrante se reparte con el
resto mayor`:

- `reparteSobra(770, [1, 1, 1])` → **`[257, 257, 256]`**.
- `reparteSobra(0, [1, 1, 1])` → **`[0, 0, 0]`**.
- `reparteSobra(-100, [1, 1])` → **`[0, 0]`**.
- `reparteSobra(100, [3, 1])` → **`[75, 25]`**.
- La suma de las partes es **exactamente** `sobraCents` (para `770` y `100`).

**El recorrido** (`app/e2e/mes.spec.ts`), con el **nombre literal**: `un pago entre varios`.

Lo que esta subtarea comprueba (al final del fichero, **añadido** a lo que haya):

- Se crea la cuenta (`crearCuenta`) y la casa (`crearCasa`).
- Se llega al mes («Pagos») y se pulsa un cargo previsto; se pulsa «Pagado» y se llega a «¿De
  dónde ha salido el dinero?»: se ven las dos opciones y la tarjeta «En el bote» con el importe
  libre; `revisar(page, "¿De dónde ha salido el dinero?")`.
- Se elige «De alguien»: se llega a «Pagado entre varios», con una fila por persona y el texto
  «Tiene que sumar …»; `revisar(page, "Pagado entre varios")`.
- Se rellena un importe que **no** cuadra: el botón «Guardar» está **deshabilitado**.
- Se pulsa «A partes iguales»: los campos se rellenan con las partes **del núcleo** y el botón «Guardar»
  se **habilita**.
- `sinErrores(errores)` al final.

## Fuera de alcance

- **Las reservas del bote**: son de **UI2.12**.
- **La corrección del nombre de lo pagado**: es de **UI2.13**.
- **Los textos en `ca.ts` y `en.ts`**: los traduce el principal por tandas.
- **El `README` de la app**: es de **UI2.14**.

## Informe

Los ficheros tocados, las claves añadidas, y la salida de `make check`, `make app-check`,
`make app-test`, `make app-textos` y `make app-e2e E2E=mes`.

## Revisión (MiniMax‑M3)

- [ ] Las tres pantallas están en `app/src/pantallas/origen-pago.tsx` y se enrutan bien.
- [ ] `reparteSobra` está en `app/src/reparto/sobra.ts` **con sus tests** (770 → `[257, 257, 256]`),
      y la pantalla **la usa**.
- [ ] «¿De dónde ha salido el dinero?» tiene las dos opciones, la tarjeta con el importe **libre** y
      el aviso del tesorero; quien **no** es tesorero ve el aviso de **error** y no puede pagar desde
      el bote.
- [ ] «Pagado entre varios» tiene una fila por persona **con parte en el cargo**, con el nombre como
      etiqueta, el botón «A partes iguales» (con las partes **del núcleo**) y el texto «Tiene que
      sumar …».
- [ ] El botón «Guardar» está **deshabilitado** mientras la suma no cuadre.
- [ ] «Ha sobrado» usa `reparteSobra`, con el signo `+` delante y el texto del prototipo.
- [ ] Las claves nuevas están **solo** en `es.ts`, con los textos exactos; `ca.ts` y `en.ts` **no se
      han tocado**.
- [ ] El recorrido tiene el nombre literal del brief y pasa con axe (0 fallos) y sin errores en la
      consola.

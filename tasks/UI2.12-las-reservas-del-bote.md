---
id: UI2.12
titulo: Las reservas del bote: la lista, «Apartar dinero» y «Usar en una emergencia»
estado: pendiente
quien: flash
padre: UI2
depende: UI2.3 UI2.6
intentos: 0
reintentos: 3
criterio: make check && make app-check && make app-test && make app-textos && test -f app/src/pantallas/reservas.tsx && grep -qF 'export function Reservas' app/src/pantallas/reservas.tsx && grep -qF 'export function ApartarDinero' app/src/pantallas/reservas.tsx && grep -qF 'export function UsarEnUnaEmergencia' app/src/pantallas/reservas.tsx && grep -qF 'reservas.titulo' app/src/i18n/es.ts && grep -q 'las reservas del bote' app/e2e/mes.spec.ts
---

# Las reservas del bote

## Objetivo

Las tres pantallas del recorrido **9 · El mes** de las **reservas**:

1. **«Reservas»**: la lista de las reservas del bote (cuánto hay apartado de cada una y cuánto
   falta), con el botón «Nueva reserva».
2. **«Apartar dinero»**: cuánto se aparta del bote para una reserva.
3. **«Usar en una emergencia»**: cuánto se usa de una reserva y para qué.

## Contexto

- **Skills que hay que leer antes de tocar nada**:
  - `.opencode/skills/cdc-frontend/SKILL.md` — la interfaz solo llama a `core/`; los **cuatro
    estados**; los formularios; el dinero.
  - `.opencode/skills/cdc-accesibilidad/SKILL.md` — **obligatoria**: cada campo con su `<label>`
    visible; el foco visible; 44 px.
  - `.opencode/skills/cdc-dinero/SKILL.md` — **céntimos enteros**; los importes se escriben en euros y
    van al núcleo en enteros.
  - `.opencode/skills/cdc-textos/SKILL.md` — los textos salen de `t("clave")`, **letra por letra** del
    prototipo.
- **Lo que ya existe** (míralo antes de escribir):
  - `app/src/ui/componentes.tsx`: **`Campo`**, **`Fila`**, **`FilaGasto`** (de **UI2.3**),
    **`TarjetaImporte`** (de **UI2.3**), **`Boton`**, **`Aviso`**, **`Ventana`**, **`VentanaFormulario`**,
    **`BarraConVolver`**.
  - `app/src/pantallas/mes.tsx`: la pantalla de «Este mes» (de **UI2.6**), de donde se entra a las
    reservas (un botón «Reservas»).
  - `app/src/pantallas/estados.tsx`: **`Cargando`**, **`ErrorDeCarga`**.
  - `app/src/carga.ts`: **`useCarga(cargar, deps)`**.
  - `app/src/App.tsx`: **`Dentro()`** (línea 42), donde se enrutan las pantallas.
  - `app/src/rutas.tsx`: **`volver(alternativa)`**.
  - `app/src/i18n/index.tsx`: **`useT()`** con `t`, `tn`, `euros` y `error`.
- **El núcleo** (`core/src/local/client.ts`):
  - **`reserves.list(houseId)`**: las reservas del bote. Cada una es un `Reserve` con `id`,
    `expenseId` (el gasto del que sale; `null` si es libre), `name`, **`targetCents`** (el objetivo),
    **`reservedCents`** (lo apartado), **`toReplenishCents`** (lo que hay que reponer) y
    **`missingCents`** (lo que falta para llegar al objetivo), y sus `movements`.
  - **`reserves.create(houseId, input)`**: crea una reserva. El `input` es
    `{ name: string; targetCents: number; expenseId?: string }`.
  - **`reserves.deposit(houseId, reserveId, input)`**: aparta dinero del bote. El `input` es
    `{ amountCents: number; note?: string }`.
  - **`reserves.emergency(houseId, reserveId, input)`**: saca dinero de una reserva para una
    emergencia. El `input` es `{ amountCents: number; note?: string }`.
  - **`balances.house(houseId)`**: la caja del bote (`potCents`, `potReservedCents`, `potFreeCents`).
- **El prototipo** (`design/build/49-reservas.js`):
  - **`contenidoReservas()`** (línea 23): el texto `Dinero del bote apartado para los gastos grandes.
    Lo aparta el tesorero.`, la tarjeta `Apartado` (el importe y el apoyo `De {importe} en el bote`), las
    filas de las reservas (el nombre, el detalle `{apartado} de {objetivo}` y el importe `{faltan}`),
    el texto `Por reponer: {importe}` (en el color de lo pendiente) **debajo** de la fila de la
    reserva que hay que reponer, y el botón `Nueva reserva`.
  - **`contenidoApartarDinero()`** (línea 86): el campo de importe `¿Cuánto apartas?`, el texto
    `Libre en el bote: {importe}`, el campo `Nota (opcional)` y el aviso `Primero se repone lo que se
    usó en emergencias.`
  - **`contenidoUsarEnUnaEmergencia()`** (línea 111): el campo de importe `¿Cuánto usas?`, el campo
    `¿Para qué?` y el aviso `Habrá que reponerlo antes de pagar el IBI.`
- **La épica UI2** (`tasks/UI2-gastos-y-el-mes.md`): «…Reservas, Apartar dinero, Usar en una
  emergencia (`46`, `47`, `48`, `49`)».

## Ficheros

- `app/src/pantallas/reservas.tsx` — **nuevo**: `Reservas`, `ApartarDinero` y
  `UsarEnUnaEmergencia`.
- `app/src/pantallas/mes.tsx` — **se toca**: la pantalla de «Este mes» tiene un botón **«Reservas»**
  que lleva a la lista.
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
| `/casa/:id/reservas` | **Reservas** |
| `/casa/:id/reservas/nueva` | **Apartar dinero** (crear la reserva y apartar) |
| `/casa/:id/reservas/:reserveId/apartar` | **Apartar dinero** (apartar en una reserva) |
| `/casa/:id/reservas/:reserveId/emergencia` | **Usar en una emergencia** |

### En `app/src/pantallas/reservas.tsx` (nuevo)

**1. `Reservas({ id }: { id: string })`** — la lista:

- `Ventana` con `BarraConVolver` (título: **`Reservas del bote`**) y `atras` = `/pagos`.
- Carga: `cliente.reserves.list(id)` y `cliente.balances.house(id)`.
- Los **cuatro** estados.
- El texto de arriba: `Dinero del bote apartado para los gastos grandes. Lo aparta el tesorero.`
- La tarjeta **`Apartado`**: un `TarjetaImporte` con la etiqueta `Apartado`, el importe
  (`euros(potReservedCents)`) y el apoyo **`De {importe} en el bote`** (`euros(potCents)`).
- **Una fila por reserva** (un `FilaGasto`):
  - el título: el `name` de la reserva,
  - el detalle: `{apartado} de {objetivo}` (con `euros()`),
  - el importe: **`Faltan {importe}`** (con `euros()`, el `missingCents`).
  - La fila **lleva** a `/casa/<id>/reservas/<reserveId>/apartar`.
- El texto **`Por reponer: {importe}`**, **debajo** de la fila de la reserva que tenga
  `toReplenishCents > 0`, en el color de lo pendiente.
- El botón **`Nueva reserva`**: un `Boton` que lleva a `/casa/<id>/reservas/nueva`.

**2. `ApartarDinero({ id, reserveId }: { id: string; reserveId?: string })`**:

- `VentanaFormulario` con el título:
  - si hay `reserveId`: **`Apartar para {nombre de la reserva}`**,
  - si no: **`Apartar dinero`**,
  y `atras` = `/casa/<id>/reservas`.
- Carga: `cliente.reserves.list(id)` (para saber el nombre de la reserva, si la hay) y
  `cliente.balances.house(id)` (para el importe libre).
- **Si no hay `reserveId`** (una reserva nueva): primero se pide **el nombre** y **el objetivo**:
  - el campo `Nombre` (un `Campo`): el nombre de la reserva,
  - el campo `Objetivo` (un `Campo` de importe): cuánto se quiere llegar a apartar.
  - El botón «Guardar» crea la reserva (`reserves.create(id, { name, targetCents })`) y **después**
    pasa a la pantalla de apartar (con el `reserveId` nuevo).
- **El campo de importe `¿Cuánto apartas?`**:
  - El valor inicial es **`0,00 €`** (o el importe que falta, si la reserva ya existe:
    `missingCents`).
  - Si `parseEuros` devuelve `null`: el error es el de `reservas.importe.falta` (`Pon un importe`),
    debajo de su campo.
- El texto de abajo: `Libre en el bote: {importe}` (`euros(potFreeCents)`).
- El campo **`Nota (opcional)`**: un `Campo` (de texto) cuya etiqueta es `Nota (opcional)`.
- El aviso: `Primero se repone lo que se usó en emergencias.` (si alguna reserva tiene
  `toReplenishCents > 0`).
- **Guardar**: `await cliente.reserves.deposit(id, reserveId, { amountCents, note? })` y se vuelve
  a `/casa/<id>/reservas`.

**3. `UsarEnUnaEmergencia({ id, reserveId }: { id: string; reserveId: string })`**:

- `VentanaFormulario` con el título **`Usar la reserva de {nombre}`** y `atras` =
  `/casa/<id>/reservas`.
- Carga: `cliente.reserves.list(id)`.
- El campo de importe `¿Cuánto usas?`:
  - El valor inicial es **`0,00 €`**.
  - Si `parseEuros` devuelve `null`: el error es el de `reservas.importe.falta`.
  - Si el importe es **mayor** que lo apartado (`reservedCents`): el error es el de
    `reservas.importe.excede` (`En la reserva no hay tanto dinero`), debajo de su campo, y el botón
    «Guardar» queda **deshabilitado**.
- El campo `¿Para qué?`: un `Campo` (de texto). Si está vacío al guardar: el error es el de
  `reservas.paraQue.falta` (`Pon para qué es`), debajo de su campo.
- El aviso: `Habrá que reponerlo antes de pagar el IBI.` (el texto del prototipo; el nombre del gasto
  es el del ejemplo, **así**: es el texto **fijo**, no se cambia por el de la casa).
- **Guardar**: `await cliente.reserves.emergency(id, reserveId, { amountCents, note })` y se vuelve
  a `/casa/<id>/reservas`.

### Las claves de `app/src/i18n/es.ts`

**Se añaden** (estos textos, **letra por letra** del prototipo):

| Clave | Texto |
|---|---|
| `reservas.titulo` | `Reservas del bote` |
| `reservas.explicacion` | `Dinero del bote apartado para los gastos grandes. Lo aparta el tesorero.` |
| `reservas.apartado` | `Apartado` |
| `reservas.apartado.de` | `De {importe} en el bote` |
| `reservas.faltan` | `Faltan {importe}` |
| `reservas.porReponer` | `Por reponer: {importe}` |
| `reservas.nueva` | `Nueva reserva` |
| `reservas.apartar.titulo` | `Apartar para {nombre}` |
| `reservas.apartar.nueva` | `Apartar dinero` |
| `reservas.importe` | `¿Cuánto apartas?` |
| `reservas.importe.falta` | `Pon un importe` |
| `reservas.importe.excede` | `En la reserva no hay tanto dinero` |
| `reservas.libre` | `Libre en el bote: {importe}` |
| `reservas.nota` | `Nota (opcional)` |
| `reservas.reponerPrimero` | `Primero se repone lo que se usó en emergencias.` |
| `reservas.nombre` | `Nombre` |
| `reservas.objetivo` | `Objetivo` |
| `reservas.emergencia.titulo` | `Usar la reserva de {nombre}` |
| `reservas.emergencia.importe` | `¿Cuánto usas?` |
| `reservas.emergencia.paraQue` | `¿Para qué?` |
| `reservas.emergencia.paraQue.falta` | `Pon para qué es` |
| `reservas.emergencia.aviso` | `Habrá que reponerlo antes de pagar el IBI.` |

**Las claves nuevas van **solo** en `es.ts`**: `ca.ts` y `en.ts` **no se tocan**.

## Requisitos

1. Las tres pantallas están en `app/src/pantallas/reservas.tsx` y se enrutan con las rutas del
   contrato.
2. La pantalla «Este mes» tiene un botón **«Reservas»** que lleva a la lista.
3. La lista pinta la tarjeta «Apartado» (con lo apartado y lo que hay en el bote), una fila por
   reserva con su detalle y su «Faltan …», y el texto «Por reponer: …» **debajo** de la fila
   correspondiente.
4. «Apartar dinero» pide el importe (y el nombre y el objetivo si la reserva es **nueva**) y manda
   `reserves.deposit`.
5. «Usar en una emergencia» pide el importe y el motivo, avisa si el importe **no cabe** en la
   reserva (y el botón «Guardar» queda **deshabilitado**) y manda `reserves.emergency`.
6. Los importes van al núcleo en **céntimos enteros** (`parseEuros`).
7. Los **cuatro** estados están.
8. Las claves nuevas están **solo** en `es.ts`, con los textos **exactos** del contrato.
9. `ca.ts` y `en.ts` **no se tocan**; `make app-textos` **no falla**.
10. Los comentarios del código están en **castellano** y explican el porqué.

## Verificación

`make check && make app-check && make app-test && make app-textos && make app-e2e E2E=mes`.

**El recorrido** (`app/e2e/mes.spec.ts`), con el **nombre literal**: `las reservas del bote`.

Lo que esta subtarea comprueba (al final del fichero, **añadido** a lo que haya):

- Se crea la cuenta (`crearCuenta`) y la casa (`crearCasa`).
- Se llega al mes («Pagos») y se pulsa «Reservas»: se ve la lista (con la tarjeta «Apartado»);
  `revisar(page, "Reservas")`.
- Se pulsa «Nueva reserva»: se ven los campos del nombre y del objetivo, y el de «¿Cuánto
  apartas?»; `revisar(page, "Apartar dinero")`.
- Se rellena el nombre, el objetivo y el importe, se guarda, y se vuelve a la lista: **sale** una
  reserva nueva.
- `sinErrores(errores)` al final.

## Fuera de alcance

- **La corrección del nombre de lo pagado**: es de **UI2.13**.
- **El precio sugerido**: es de **UI2.14**.
- **El plan de pagos**: es de **UI2.15**.
- **Los textos en `ca.ts` y `en.ts`**: los traduce el principal por tandas.
- **El `README` de la app**: es de **UI2.16**.

## Informe

Los ficheros tocados, las claves añadidas, y la salida de `make check`, `make app-check`,
`make app-test`, `make app-textos` y `make app-e2e E2E=mes`.

## Revisión (MiniMax‑M3)

- [ ] Las tres pantallas están en `app/src/pantallas/reservas.tsx` y se enrutan bien, y «Este mes»
      tiene el botón «Reservas».
- [ ] La lista tiene la tarjeta «Apartado», una fila por reserva con su detalle y su «Faltan …», y el
      «Por reponer: …» **debajo** de la fila correcta.
- [ ] «Apartar dinero» pide nombre y objetivo si la reserva es nueva, y manda `reserves.deposit`.
- [ ] «Usar en una emergencia» avisa si el importe **no cabe** y deshabilita «Guardar», y manda
      `reserves.emergency`.
- [ ] Los importes van en **céntimos enteros**.
- [ ] Las claves nuevas están **solo** en `es.ts`, con los textos exactos; `ca.ts` y `en.ts` **no se
      han tocado**.
- [ ] El recorrido tiene el nombre literal del brief y pasa con axe (0 fallos) y sin errores en la
      consola.

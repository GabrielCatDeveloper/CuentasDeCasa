---
id: UI2.10
titulo: El mes: qué hacemos con un cargo, marcarlo pagado, aplazarlo y eliminarlo
estado: pendiente
quien: flash
padre: UI2
depende: UI2.3 UI2.6
intentos: 0
reintentos: 3
criterio: make check && make app-check && make app-test && make app-textos && test -f app/src/pantallas/pago.tsx && grep -qF 'export function QueHacemosConElPago' app/src/pantallas/pago.tsx && grep -qF 'export function MarcarComoPagado' app/src/pantallas/pago.tsx && grep -qF 'export function AplazarElPago' app/src/pantallas/pago.tsx && grep -qF 'export function EliminarElPago' app/src/pantallas/pago.tsx && grep -qF 'pago.previsto' app/src/i18n/es.ts && grep -q 'se marca un cargo como pagado' app/e2e/mes.spec.ts
---

# Qué hacemos con un cargo del mes

## Objetivo

Las pantallas del recorrido **9 · El mes** que son de **un cargo**:

1. **«Qué hacemos con este pago»**: las tres opciones (pagado, aplazar, eliminar).
2. **«Marcar como pagado»**: lo que ha costado de verdad y cuándo se ha pagado.
3. **«Aplazar el pago»**: el diálogo de confirmación (al mes siguiente).
4. **«Eliminar el pago»**: el diálogo (solo este mes, o este y los siguientes).

## Contexto

- **Skills que hay que leer antes de tocar nada**:
  - `.opencode/skills/cdc-frontend/SKILL.md` — la interfaz solo llama a `core/`; los **cuatro
    estados**; los formularios; el dinero.
  - `.opencode/skills/cdc-accesibilidad/SKILL.md` — **obligatoria**: el diálogo atrapa el foco y
    **Escape** lo cierra; el foco visible; 44 px.
  - `.opencode/skills/cdc-dinero/SKILL.md` — **céntimos enteros**; los importes se escriben en euros y
    van al núcleo en enteros; la interfaz **no** suma ni reparte dinero.
  - `.opencode/skills/cdc-textos/SKILL.md` — los textos salen de `t("clave")`, **letra por letra** del
    prototipo.
- **Lo que ya existe** (míralo antes de escribir):
  - `app/src/ui/componentes.tsx`: **`Campo`**, **`Fila`**, **`Dialogo`**, **`Boton`**, **`Aviso`**,
    **`Ventana`**, **`VentanaFormulario`**, **`BarraConVolver`**, **`Segmentos`**.
  - `app/src/pantallas/mes.tsx`: la pantalla de «Este mes» (de **UI2.6**), de donde se entra a un
    cargo (pulsando su fila).
  - `app/src/pantallas/estados.tsx`: **`Cargando`**, **`ErrorDeCarga`**.
  - `app/src/carga.ts`: **`useCarga(cargar, deps)`**.
  - `app/src/App.tsx`: **`Dentro()`** (línea 42), donde se enrutan las pantallas.
  - `app/src/rutas.tsx`: **`volver(alternativa)`**.
  - `app/src/i18n/index.tsx`: **`useT()`** con `t`, `tn`, `euros` y `error`.
- **El núcleo** (`core/src/local/client.ts`):
  - **`charges.list(houseId, { period })`** y **`charges.get(houseId, chargeId)`**: el cargo, con su
    `name`, su `amountCents`, su `period`, su `postponedTo` y su `status`.
  - **`charges.postpone(houseId, chargeId, toPeriod)`**: aplaza el cargo a otro mes (`"YYYY-MM"`).
  - **`charges.unpostpone(houseId, chargeId)`**: le quita el aplazamiento.
  - **`charges.skip(houseId, chargeId, scope)`**: no pagar el cargo, con `scope` `"this_month"` (solo
    este mes) o `"cancel_recurring"` (este y los siguientes: el gasto queda inactivo).
  - **`charges.unskip(houseId, chargeId)`**: volver a prever el cargo.
  - **`payments.create(houseId, input)`** con `input`:
    ```ts
    {
      chargeIds: string[];
      payers: { userId: string | null; amountCents: number }[];
      paidAt: string;              // "YYYY-MM-DD"
      note?: string;
    }
    ```
    - Un pagador con `userId: null` es **el bote** (solo un tesorero puede pagar desde el bote: si no
      lo es, el núcleo lanza `ApiError` con `code` `pot_needs_treasurer`).
    - Un pago que paga **solo** el bote **nace confirmado**; si hay pagadores que son personas,
      **nace pendiente** (lo confirma el tesorero).
  - **`addMonths(periodo, n)`** de `core/src/period.ts`.
- **El prototipo** (`design/build/47-que-hacemos-con-el-pago.js`):
  - **`contenidoQueHacemosConElPago()`** (línea 21): el texto `Se previeron 90,00 €.` y las tres
    filas: `Pagado` (detalle `Ya se ha pagado`), `Aplazar` (detalle `Se paga el mes que viene`) y
    `Eliminar` (detalle `Este mes no se paga`).
  - **`contenidoMarcarComoPagado()`** (línea 44): el resumen
    `Luz · diciembre de 2026 · se previeron 90,00 €`, el campo de importe `¿Cuánto ha sido?`
    («82,30 €») y el campo `Fecha` («5 de diciembre de 2026»).
  - **`contenidoAplazarElPago()`** (línea 66): el mensaje del diálogo `Seguirá pendiente y saldrá en
    enero junto a lo de ese mes.`
  - **`contenidoEliminarElPago()`** (línea 85): el mensaje del diálogo `¿Solo este mes o también los
    siguientes? Lo ya pagado no cambia.` y, dentro del diálogo, un botón extra `Solo este mes`.
- **La épica UI2** (`tasks/UI2-gastos-y-el-mes.md`): «**9 · El mes**: Este mes, Qué hacemos con este
  pago, Marcar como pagado, ¿De dónde ha salido el dinero?, Pagado entre varios, Ha sobrado, Aplazar
  el pago, Eliminar el pago, Reservas, Apartar dinero, Usar en una emergencia (`46`, `47`, `48`,
  `49`)».

## Ficheros

- `app/src/pantallas/pago.tsx` — **nuevo**: `QueHacemosConElPago`, `MarcarComoPagado`,
  `AplazarElPago` y `EliminarElPago`.
- `app/src/pantallas/mes.tsx` — **se toca**: las filas de «Por pagar» **llevan** a la pantalla de
  «Qué hacemos con este pago».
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
| `/casa/:id/cargo/:chargeId` | **Qué hacemos con este pago** |
| `/casa/:id/cargo/:chargeId/pagar` | **Marcar como pagado** |

### En `app/src/pantallas/pago.tsx` (nuevo)

**1. `QueHacemosConElPago({ id, chargeId }: { id: string; chargeId: string })`**:

- `Ventana` con `BarraConVolver` (título: **`{nombre} · {mes}`**, por ejemplo `Luz · diciembre de
  2026`) y `atras` = `/pagos`.
- Carga: `cliente.charges.get(id, chargeId)`.
- Los **cuatro** estados.
- El texto de arriba: `Se previeron {importe}.` (con `euros()`).
- Las **tres filas** (un `Fila` cada una, sin avatar):
  - **`Pagado`** (detalle `Ya se ha pagado`): lleva a `/casa/<id>/cargo/<chargeId>/pagar`.
  - **`Aplazar`** (detalle `Se paga el mes que viene`): abre el diálogo de **«Aplazar el pago»**.
  - **`Eliminar`** (detalle `Este mes no se paga`): abre el diálogo de **«Eliminar el pago»**.
- Los diálogos:
  - **«Aplazar el pago»**: un `Dialogo` con el título **`¿Aplazar «{nombre}» a {mes}?»** (el mes es
    el **siguiente** al del cargo, en minúscula con «de» y el año: `enero de 2027`), el mensaje
    `Seguirá pendiente y saldrá en {mes} junto a lo de ese mes.` y los botones `Aplazar` y
    `Cancelar`.
    - Al confirmar: `await cliente.charges.postpone(id, chargeId, addMonths(cargo.period, 1))` y se
      vuelve a `/pagos`.
  - **«Eliminar el pago»**: un `Dialogo` con el título **`¿Eliminar «{nombre}» de {mes}?»**, el
    mensaje `¿Solo este mes o también los siguientes? Lo ya pagado no cambia.` y **dos** ways de
    confirmar:
    - el botón **`Solo este mes`** (un `Boton` tipo `secundario`, **debajo** del mensaje): confirma
      con `charges.skip(id, chargeId, "this_month")`.
    - el botón de confirmar del diálogo (**`Este y los siguientes`**, tipo `peligro`): confirma con
      `charges.skip(id, chargeId, "cancel_recurring")`.
    - Los dos vuelven a `/pagos`.

**2. `MarcarComoPagado({ id, chargeId }: { id: string; chargeId: string })`**:

- `VentanaFormulario` con el título **`Pagar {nombre}`** (por ejemplo `Pagar la luz`) y `atras` =
  `/casa/<id>/cargo/<chargeId>`.
- Carga: `cliente.charges.get(id, chargeId)`.
- El **resumen** (arriba): `{nombre} · {mes} · se previeron {importe}`.
- El campo de importe **`¿Cuánto ha sido?`**: un `Campo` con `inputMode="decimal"`.
  - El valor inicial es el importe previsto del cargo (con `euros()`).
  - Si `parseEuros` devuelve `null`: el error es el de `pago.importe.falta` (`Pon un importe`),
    debajo de su campo.
  - Al núcleo va `amountCents` (entero).
- El campo **`Fecha`**: un `Campo` con un `<input type="date">` (`"YYYY-MM-DD"`).
  - El valor inicial es **hoy** (la fecha del navegador).
  - Si está vacío: el error es el de `pago.fecha.falta` (`Pon la fecha`), debajo de su campo.
- **Guardar**:
  - `await cliente.payments.create(id, { chargeIds: [chargeId], payers: [{ userId: null,
    amountCents }], paidAt: fecha })`.
  - **Ojo**: el pagador con `userId: null` es **el bote**, y **solo un tesorero** puede pagar desde
    el bote. Esta subtarea **solo** pinta el botón «Guardar» del pagador **por el bote**:
    - Si quien mira la pantalla **es tesorero** (`casa.isTreasurer`), el formulario guarda el pago
      **desde el bote**.
    - Si **no** es tesorero, el formulario **no** se pinta (la pantalla «¿De dónde ha salido el
        dinero?» es de **UI2.11** y es la que pregunta de dónde sale el dinero).
  - El botón va **deshabilitado** mientras se envía; si el núcleo lanza, el mensaje se enseña con
    `error(e)` (un `Aviso` arriba).

### Las claves de `app/src/i18n/es.ts`

**Se añaden** (estos textos, **letra por letra** del prototipo):

| Clave | Texto |
|---|---|
| `pago.titulo` | `Qué hacemos con este pago` |
| `pago.previsto` | `Se previeron {importe}.` |
| `pago.pagado` | `Pagado` |
| `pago.pagado.detalle` | `Ya se ha pagado` |
| `pago.aplazar` | `Aplazar` |
| `pago.aplazar.detalle` | `Se paga el mes que viene` |
| `pago.eliminar` | `Eliminar` |
| `pago.eliminar.detalle` | `Este mes no se paga` |
| `pago.aplazar.titulo` | `¿Aplazar «{nombre}» a {mes}?» |
| `pago.aplazar.mensaje` | `Seguirá pendiente y saldrá en {mes} junto a lo de ese mes.` |
| `pago.aplazar.confirmar` | `Aplazar` |
| `pago.eliminar.titulo` | `¿Eliminar «{nombre}» de {mes}?» |
| `pago.eliminar.mensaje` | `¿Solo este mes o también los siguientes? Lo ya pagado no cambia.` |
| `pago.eliminar.soloEsteMes` | `Solo este mes` |
| `pago.eliminar.confirmar` | `Este y los siguientes` |
| `pago.marcar.titulo` | `Pagar {nombre}` |
| `pago.marcar.resumen` | `{nombre} · {mes} · se previeron {importe}` |
| `pago.marcar.importe` | `¿Cuánto ha sido?` |
| `pago.importe.falta` | `Pon un importe` |
| `pago.marcar.fecha` | `Fecha` |
| `pago.fecha.falta` | `Pon la fecha` |

**Las claves nuevas van **solo** en `es.ts`**: `ca.ts` y `en.ts` **no se tocan**.

## Requisitos

1. Las cuatro pantallas están en `app/src/pantallas/pago.tsx` y se enrutan con las rutas del
   contrato.
2. «Qué hacemos con este pago» tiene las **tres** filas con sus detalles exactos, y cada una hace
   lo que toca.
3. El diálogo de **aplazar** manda `charges.postpone(id, chargeId, addMonths(period, 1))`.
4. El diálogo de **eliminar** tiene **dos** ways de confirmar: `Solo este mes`
   (`charges.skip(..., "this_month")`) y `Este y los siguientes`
   (`charges.skip(..., "cancel_recurring")`).
5. «Marcar como pagado» pide el importe y la fecha, y manda `payments.create` con **un solo pagador**
   (`userId: null`: el bote).
6. La fecha va en `"YYYY-MM-DD"` y el importe en **céntimos enteros** (`parseEuros`).
7. Si quien mira la pantalla **no** es tesorero, el formulario de «Marcar como pagado» **no** se
   pinta (el pago desde el bote es solo del tesorero).
8. Los **cuatro** estados están.
9. Las claves nuevas están **solo** en `es.ts`, con los textos **exactos** del contrato.
10. `ca.ts` y `en.ts` **no se tocan**; `make app-textos` **no falla**.
11. Los comentarios del código están en **castellano** y explican el porqué.

## Verificación

`make check && make app-check && make app-test && make app-textos && make app-e2e E2E=mes`.

**El recorrido** (`app/e2e/mes.spec.ts`), con el **nombre literal**: `se marca un cargo como pagado`.

Lo que esta subtarea comprueba (al final del fichero, **añadido** a lo que haya):

- Se crea la cuenta (`crearCuenta`) y la casa (`crearCasa`).
- Se crea un gasto (como en **UI2.7**) y se llega al mes («Pagos»): se ve la sección «Por pagar»
  con el cargo; `revisar(page, "Este mes")`.
- Se pulsa el cargo: se ve «Qué hacemos con este pago» con las tres filas; `revisar(page, "Qué
  hacemos con este pago")`.
- Se pulsa «Pagado»: sale el formulario con el importe y la fecha; se cambia el importe a `82,30` y
  se guarda.
- Se vuelve al mes: el cargo sale en la sección «Pagado» (con su distintivo).
- Se crea **otro** gasto y se comprueba que **aplazar** lo mueve de mes (el mes siguiente lo trae) y
  que **eliminar** lo quita.
- `sinErrores(errores)` al final.

## Fuera de alcance

- **«¿De dónde ha salido el dinero?», «Pagado entre varios» y «Ha sobrado»**: son de **UI2.11**.
- **Las reservas del bote**: son de **UI2.12**.
- **Los textos en `ca.ts` y `en.ts`**: los traduce el principal por tandas.
- **El `README` de la app**: es de **UI2.14**.

## Informe

Los ficheros tocados, las claves añadidas, y la salida de `make check`, `make app-check`,
`make app-test`, `make app-textos` y `make app-e2e E2E=mes`.

## Revisión (MiniMax‑M3)

- [ ] Las cuatro pantallas están en `app/src/pantallas/pago.tsx` y se enrutan bien.
- [ ] Las tres filas tienen los detalles exactos del prototipo.
- [ ] Aplazar manda `charges.postpone` con el mes siguiente; eliminar tiene los **dos** botones
      (`Solo este mes` y `Este y los siguientes`) con sus dos `scope`.
- [ ] «Marcar como pagado» pide importe y fecha, y manda `payments.create` con **un** pagador
      (`userId: null`).
- [ ] El importe va en **céntimos enteros** y la fecha en `"YYYY-MM-DD"`.
- [ ] Quien **no** es tesorero **no** ve el formulario de pagar desde el bote.
- [ ] Las claves nuevas están **solo** en `es.ts`, con los textos exactos; `ca.ts` y `en.ts` **no se
      han tocado**.
- [ ] El recorrido tiene el nombre literal del brief y pasa con axe (0 fallos) y sin errores en la
      consola.

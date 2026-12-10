# Notas de L4 · Decisiones que la épica no da

Lo que la épica **sí** da se copia letra por letra en las subtareas. Aquí están las cosas que **no** da
y que son del principal (o que he decidido para que Flash no se atasque, y que el principal puede
cambiar).

## 1 · Los `kind` de los eventos del dinero

La épica dice que «lo que el servidor guardaba de un cargo (pagado, aplazado, no pagar…) son eventos
sobre ese id» y que «cada acción es un evento», pero **no** da la lista de los `kind`.

**Decisión de las subtareas (L4.2, L4.3, L4.4, L4.5)**: los `kind` **del servidor que ya existían** se
conservan tal cual (`charge_created`, `charge_skipped`, `charge_unskipped`, `charge_postponed`,
`charge_unpostponed`, `contribution_created`, `contribution_updated`, `contribution_deleted`,
`contribution_confirmed`, `contribution_rejected`, `payment_created`, `payment_deleted`,
`payment_confirmed`, `payment_rejected`, `purchase_created`). Los **nuevos** de esta épica:

| `kind` | Para qué |
|---|---|
| `charge_created` | El **cargo suelto** de una compra (el servidor lo creaba por una ruta aparte). |

**Para confirmar**: que `charge_created` sea el mismo `kind` que el del servidor (que lo crea
`POST /houses/:houseId/charges`) o que sea uno nuevo (`loose_charge_created`). **Aviso**: el `kind` del
**historial** que usaba el servidor para un cargo suelto era `charge_created` (en
`charges/routes.ts`), así que **no** se ha inventado nada.

## 2 · Los cargos se calculan al plegar: ¿con qué `now`?

La épica dice: «los cargos no se crean: se calculan al plegar, mes a mes, desde que existe el gasto
hasta el mes de `now`».

**Decisión de las subtareas (L4.2)**: el `now` es **el de la consulta** (el `reloj()` del
`LocalClient`), como el de las bajas de admin (L3.2). Es decir: `foldCharges(book, houseState,
expenseState, now)` y `now` lo pasa quien consulta. El plegado **no** mira el reloj (el reductor es
puro).

**Para confirmar**: que el `now` de la consulta sea el correcto (el del servidor genera los cargos del
mes en curso al vuelo en cada petición de saldos y de cargos: es lo mismo).

## 3 · El id del cargo suelto

La épica da el id de los cargos calculados (`<expenseId>:<YYYY-MM>`), pero **no** el del **cargo
suelto** (el de una compra).

**Decisión de las subtareas (L4.2 y L4.5)**: **`"suelto:<YYYY-MM>"`** (con el `looseChargeIdOf`).

**Para confirmar**: que el cargo suelto tenga un id por periodo (y no uno por compra). La razón: el
cargo suelto **no** se calcula (no viene de un gasto), así que su id **lo pone** quien crea la compra;
pero como la compra se registra **en un paso** (el cargo y su pago), y la compra es de un mes, el id
**determinista** evita que dos dispositivos creen el mismo cargo suelto dos veces. **Aviso**: con este
id, **dos compras del mismo mes** chocarían (la segunda tendría el mismo `chargeId`). Si eso molesta,
hace falta un id con el id de la compra (y entonces **no** es determinista y dos dispositivos que
compran a la vez crean dos cargos sueltos).

## 4 · En local no hay ingresos de los miembros

**Esto es lo más importante que decide esta nota.** En el servidor, el reparto por ingresos usa
`works` y `monthlyIncomeCents` del **usuario** (los de la cuenta). En local, los ingresos son **de la
cuenta del dispositivo** (L2.5), **no** de la casa, y el `Member` local **no** los trae (lo decidió
L3, nota 11 de `tasks/L3-notas.md`).

**Decisión de las subtareas (L4.2, L4.5)**: el `MemberForSplit` que se le pasa a `chargeWeights` lleva
**`works: false`** y **`monthlyIncomeCents: null`** para todo el mundo. Así, el modo `"income"` de la
casa **cae a partes iguales** (que es lo que ya hace `chargeWeights`: «si nadie de los que participan
tiene ingresos, se reparte a partes iguales»).

**Consecuencia**: el cargo de "Internet" del escenario de aceptación sale **1334 / 1333 / 1333** en
local (no 2000 / 1000 / 1000). Los **saldos no cambian** (ese cargo no lo cubre ningún pago: solo
cuenta lo pagado).

**Para confirmar**: de dónde sacar los ingresos de cada miembro en la casa en local (el libro `me` de
cada persona es privado: solo su dueño lo ve, así que **no** se puede leer de ahí). Si los ingresos
tienen que entrar en la casa, hay que decidirlo (y es una regla del dominio, no una cosa de la
épica).

## 5 · El `username` vacío y el orden de las listas

La lista de personas del saldo, en el servidor, sale **ordenada por nombre de usuario**. En local no
hay nombre de usuario (decisión de L3, nota 12 de `tasks/L3-notas.md`).

**Decisión de las subtareas (L4.6)**: las `people` salen **ordenadas por `personId`** (orden de texto),
y el `username` de las líneas es la **cadena vacía**.

**Para confirmar**: que ordenar por `personId` dé el mismo orden que el `userId` del servidor (en el
servidor el `userId` **es** el `personId`: es lo mismo).

## 6 · Las partes de cargo: `coveredCents` y `status`

La épica dice que las funciones de lógica pura del núcleo (`balanceOf`, `pendingOf`, …) «siguen y dan
lo mismo que el plegado». Pero `balanceOf` y `pendingOf` (de `core/src/balances.ts`) solo dan el
saldo y lo pendiente: **no** dan las partes con su `coveredCents` y su `status`.

**Decisión de las subtareas (L4.1 y L4.6)**: el `repartirPartes` del servidor se porta tal cual
(`core/src/local/domain/balance.ts`): lo que una persona ha puesto se aplica a sus partes **de la más
antigua a la más nueva**, y cada parte queda `paid`, `partial` o `pending`. El `disponible` es
`contributedCents + paidOutOfPocketCents` (como en el servidor).

**Para confirmar**: que el `balanceOf` y el `pendingOf` del núcleo sigan dando lo mismo (no se tocan:
están en `core/src/balances.ts` y no se cambian en esta épica).

## 7 · El gancho de «no se puede salir con saldo pendiente»

La épica lo pide («se cierra el gancho de L3»). En `tasks/L3-notas.md` (nota 13) está el **test
pendiente** para L4: «nadie se va de la casa con saldo pendiente»: quitar a un miembro con saldo
distinto de cero → `ApiError` `409` `member_has_balance`; y una baja programada de un admin que tiene
saldo se **cancela** al aplicarse.

**Decisión de las subtareas (L4.7)**: la comprobación va en **`members.remove`** y **`members.leave`**,
**antes** de escribir el evento. El `code` es **`member_has_balance`** (409) con el mensaje del
servidor (`No se puede salir de la casa con saldo pendiente`).

**Lo que NO se ha hecho** (y hay que decidir): la **baja programada** que se cancela al aplicarse
(la del servidor, en `demotions.ts`: si la persona tiene saldo, la baja se cancela y se queda en la
casa). En local, `applyDueDemotions` (L3.2) **no** mira el saldo: aplicaría la baja y la persona se
iría con dinero pendiente. **Esto es un hueco de L4**: o se le pasa el estado de los saldos a
`applyDueDemotions`, o se deja para L5 (que es donde están las bajas y el saldo). **Apuntado aquí
para que lo decida el principal.**

**Para confirmar**: si la baja programada con saldo pendiente se cancela ya (L4) o en L5.

## 8 · `refundedCents`, `refundsDue` y `potReservedCents`: a cero

La épica no habla de las devoluciones ni de las reservas (son de L5).

**Decisión de las subtareas (L4.6)**: `refundedCents` sale **`0`**, `refundsDue` sale **`[]`** y
`potReservedCents` sale **`0`** (y `potFreeCents` = `potCents − potReservedCents` = `potCents`).

**Para confirmar**: que sea así (es lo que hace el servidor cuando no hay ninguna devolución ni
reserva: sus cifras son las mismas).

## 9 · El `paidBy` y la deuda que nace en la casa

La épica dice: «Las deudas que nacen en la casa (alguien paga la parte de otro) quedan apuntadas en el
estado de la casa, para que L6 las enseñe en la cuenta personal».

**Decisión de las subtareas (L4.3, L4.4, L4.5)**: en esta épica **no** hay `paidBy`: ni en el estado
de la aportación, ni en el del pago, ni en los eventos. Lo que **sí** se guarda en el estado de la casa
es **quién** pagó (los `payers` del pago, con su `userId`): con eso, L6 puede **calcular** las deudas
(«Ana pagó 2000 de la parte de Carlos» → Carlos debe 2000 a Ana).

**Para confirmar**: que a L6 le sirva el estado de la casa tal y como está (los `payers` de los pagos
y el `userId` de las aportaciones) para calcular las deudas, o que haga falta guardar **más** (por
ejemplo, el `contactId` de quien pagó, que el servidor sí guarda y que en local **no** existe: los
contactos son de L6).

## 10 · Los mensajes de los errores

La épica no da los `status` ni los `message` de los errores nuevos (los `code` sí se copian del
servidor).

**Decisión de las subtareas (L4.7)**: los `status` son los del servidor de Deno (`404` para lo que no
existe, `403` para lo que no tiene permiso, `409` para los conflictos, `422` para la validación) y los
`message` son **los del servidor de Deno**, **letra por letra**.

**Para confirmar**: que el `message` importa (la interfaz los enseña) y que hay que copiarlos del
servidor, no inventarlos.

## 11 · Lo que **no** tiene sentido en local (para el dinero)

La épica lo pide (como en L3): «las que ya no tienen sentido se quitan, y se dice en el README».

**Decisión de las subtareas (L4.7 y L4.9)**: en el `LocalClient` **no** existen:

| Función | Por qué |
|---|---|
| `charges.generate(houseId, period)` | Los cargos **se calculan** al plegar: nadie los genera. |
| `charges.create(houseId, input)` | Un cargo **suelto** solo lo crea una **compra**. |
| `charges.update`, `charges.remove` | Lo pagado no se deshace, y lo previsto sigue al gasto: es de **L5**. |
| `charges.skip`, `charges.unskip`, `charges.postpone`, `charges.unpostpone` | No pagar y aplazar un cargo: son de **L5**. |
| `payments.create(houseId, input)` con `reserveId` | Las reservas del bote: son de **L5**. |
| `payments.create(houseId, input)` con `paidBy` | Las deudas de la cuenta personal: son de **L6**. |
| `contributions.create(houseId, input)` con `paidBy` | Ídem. |

**Para confirmar**: que en L5 no se metan de golpe (o que se metan, y entonces L4.7 se toca).

## 12 · El texto de los sucesos nuevos del dinero

La épica no da los textos del historial de los sucesos del dinero (los que ya tenían texto en el
servidor: `contribution_created`, `contribution_confirmed`, `contribution_rejected`,
`contribution_deleted`, `payment_created`, `payment_confirmed`, `payment_rejected`, `payment_deleted`,
`purchase_created`, `charge_created`, `charge_updated`, `charge_deleted`, `charges_generated`, …).

**Decisión de las subtareas**: los que el servidor **ya tenía** texto, **se usan tal cual** (los da
`describeEvent` de `core/src/events.ts`). Los **nuevos** (`charge_created` si fuera nuevo, y los de
L5) saldrán **vacíos**, como los de L3.

**Para confirmar**: que los textos del servidor valen para los sucesos del dinero en local.

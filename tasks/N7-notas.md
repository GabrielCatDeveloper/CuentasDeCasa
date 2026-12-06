# Notas de N7 · Núcleo de la cuenta personal

Decisiones que la épica **no** da y que son del principal. Lo que sí da, se copia letra por letra.

## 1 · `summary(debts, myUserId)` o `summary(debts)`: la firma

La épica dice: «Lógica pura en `core/src/debts.ts`: `remaining(debt)` (lo que queda, con las
devoluciones confirmadas) y `summary(debts, myUserId) → { owedToMe, iOwe }` (solo las `open`)».

Pero la **dirección de cada deuda ya viene calculada** en la deuda: el servidor manda
`debt.direction` como `"i_owe"` o `"owes_me"` **según quién pregunta**
(`../Server/src/modules/account/debts.ts`, función `debtOut(row, userId)`). Como el núcleo solo
trabaja con **la cuenta de quien pregunta**, ese `myUserId` **sobra**: no hay a quién mirar.

N7.1 lo deja como `summary(debts: Debt[]): { owedToMe: number; iOwe: number }`, contando una deuda
`open` con `direction: "owes_me"` en `owedToMe` y una con `direction: "i_owe"` en `iOwe`.

**Lo que hay que decidir**: si el principal quiere la firma de la épica tal cual
(`summary(debts, myUserId)`), habría que **recalcular** la dirección dentro del núcleo a partir del
`counterparty` (comparando el `id` de la contraparte con el `myUserId`), lo que **duplicaría** la
regla del servidor (contra `cdc-nucleo`: «Nada de lógica del servidor duplicada»). Si se quiere, que
se diga y se cambia N7.1 (y el criterio de N7.1, que busca `export function summary`).

## 2 · `remaining(debt)`: con el `remainingCents` que ya manda el servidor

El servidor **ya manda** `remainingCents` en cada deuda (`amountCents − repaidCents`, con solo las
devoluciones confirmadas). `remaining(debt)` lo **recalcula** en el núcleo, para que la interfaz
pueda contar con una función pura cuando tiene la deuda a mano (y para poder **comprobar** que lo que
manda el servidor y lo que calcula el núcleo **son lo mismo**).

Se ha hecho así a propósito: si `remaining` devolviera `debt.remainingCents` sin calcular nada, no
sería una función pura con comportamiento propio y el test no probaría nada.

**Lo que hay que decidir**: nada, si se lee como N7.1. Si el principal prefiere que `remaining`
sea solo «lo que dice el servidor», se cambia (y se avisa en el informe).

## 3 · El `paidBy` llega a los tipos de N6, pero **solo** a los de **entrada**

La épica dice: «`paidBy` (lo que E7 añade a aportaciones y pagadores) llega a los tipos de N6, solo
añadiendo».

En el servidor, `paidBy` está en el **cuerpo** de tres sitios (`../Server/src/modules/`):

- `POST /houses/:houseId/contributions` → en el cuerpo, a nivel de la aportación.
- `POST /houses/:houseId/expense-payments` → **dentro** de cada elemento `payer`.
- `POST /houses/:houseId/purchases` → **dentro** de cada elemento `payer`.

Así que en el núcleo:

| Tipo de N6 | Campo que gana | Por qué |
|---|---|---|
| `ContributionInput` | `paidBy?: PaidBy` | es el cuerpo de la aportación |
| `Payer` | `paidBy?: PaidBy` | es el elemento `payer` de los pagos y de las compras |

**Y nada más**: `Contribution` y `ExpensePayment` **no** lo ganan, porque el servidor **no lo manda**
en ninguna respuesta de la casa (`../Server/README.md`: «En la casa, la aportación cuenta como
**pagada** y **no se ve quién la pagó**»; y en E7.6: «`paidBy` **no sale** en ninguna respuesta de la
casa»).

**Lo que hay que decidir**: nada, si se lee como N7.1. El tipo `PaidBy` es
`{ userId: string } | { contactId: string }` (exactamente uno de los dos), como el `paidBySchema` del
servidor.

## 4 · `DebtInput` es una unión con `never`

La épica lo dice: «`DebtInput` es una unión: `{ direction; userId: string; contactId?: never;
amountCents; note? }` o `{ direction; contactId: string; userId?: never; … }`, para que el compilador
no deje mandar los dos».

En `core/src/types.ts` queda como un `type` (no una `interface`), con los dos campos opuestos en
`never`. Es lo que hace que `debts.create({ direction, userId, contactId, amountCents })` **no
compile**.

**Lo que hay que decidir**: nada.

## 5 · El `origin` de la deuda

`DebtOut` del servidor trae `origin: null | { kind: "contribution" | "expense_payment"; houseId,
houseName }` (la casa de la que viene la deuda). **N7.1 lo copia tal cual** (es un campo más del
`debtOutSchema`, no inventado). Las deudas que vienen de la casa **no** se pueden borrar
(409 `cannot_delete_debt`), y eso está en el brief de N7.3.

**Lo que hay que decidir**: nada.

## 6 · El test de «un contacto con deudas no se puede borrar» (N7.2) y el `debts.create`

El test de N7.2 necesita **una deuda con un contacto** para comprobar que ese contacto no se puede
borrar (409 `contact_has_debts`). La API de deudas es de **N7.3**, o sea, que cuando N7.2 se ejecuta
todavía puede que `client.debts` **no exista**.

Por eso el brief de N7.2 da **dos caminos** y dice que se elija **uno** y se cuente en el informe:
`client.debts.create(…)` (si ya existe) o una llamada directa con `fetch` a `POST /me/debts`.

**Lo que hay que decidir**: nada; pero si al principal le parece mejor, se puede **reordenar** la
épica para que N7.3 vaya **antes** que N7.2 (y el `depende:` de N7.2 sería `N7.1 N7.3`). Con la
ordenación actual (N7.2 antes que N7.3) el camino del `fetch` es el que funciona siempre.

## 7 · Los errores, comprobados contra el servidor real

Están todos en los briefs, con su `status` y su `code` (salen de
`../Server/src/modules/account/contacts.ts`, `debts.ts`, `repayments.ts` y del `README.md` del
servidor):

| Caso | status | `code` |
|---|---|---|
| El contacto no existe (o el id está mal formado) | 404 | `contact_not_found` |
| Ya tienes un contacto con ese nombre | 409 | `contact_exists` |
| El contacto tiene deudas | 409 | `contact_has_debts` |
| Nombre vacío o de más de 80 caracteres | 422 | `validation` |
| La deuda no existe o no es tuya | 404 | `debt_not_found` |
| La devolución no existe | 404 | `repayment_not_found` |
| La deuda es contigo mismo, o el `userId` no existe | 409 | `invalid_counterparty` |
| Aceptar o rechazar lo que no te toca | 409 | `cannot_decide` |
| Borrar una deuda que no se puede borrar | 409 | `cannot_delete_debt` |
| Devolver en una deuda que no está abierta | 409 | `debt_not_open` |
| Devolver más que lo que queda | 409 | `repayment_too_big` |

Ojo con dos: un id **mal formado** da **el mismo 404** que uno inexistente (el servidor lo trata
como «no existe»), y un id de **devolución** mal formado da **404 `repayment_not_found`**, no
`debt_not_found`.

## 8 · El nombre de la sección del README

La sección nueva de `core/README.md` se titula **«Cuenta personal»** (lo mismo que la del servidor:
`../Server/README.md`, «## Cuenta personal», con las subsecciones «Contactos», «Deudas» y
«Devoluciones»). Las de N7.5 se llaman «El resumen» y «La lógica pura».

**Lo que hay que decidir**: nada, si se lee como N7.5. Si el principal prefiere otro título (por
ejemplo «Cuenta personal, deudas y devoluciones»), se dice y se cambia N7.5 (su criterio busca
`^## Cuenta personal$`).

## 9 · Lo que **no** entra en N7 (es de otras épicas)

- `reserveId` en el pago: es de la épica N10.
- Los saldos, el estado de los gastos, la cuota del mes y el escenario completo: N8.
- Las correcciones de nombre, los responsables, las variables con margen, las devoluciones **de la
  casa** (`refunds`) y las reservas: N10.
- El historial, los avisos y las invitaciones: N9.

## 10 · `DebtsApi` y `ContactsApi` van en ficheros distintos

La épica no dice en qué fichero va cada cosa. Se ha puesto:

- `core/src/contacts.ts` → `ContactsApi` y `contactsApi(http)`.
- `core/src/debts.ts` → `DebtsApi`, `debtsApi(http)` **y** las dos funciones puras (`remaining` y
  `summary`).

Es decir: la API de las deudas y su lógica pura están **en el mismo fichero**, como pasa con
`core/src/charges.ts` (`ChargesApi` + `myShare` + `totalsByPeriod`) y con
`core/src/payments.ts` (`ContributionsApi` + las tres puras). Los contactos van aparte porque no
tienen nada que ver con las deudas.

**Lo que hay que decidir**: nada, si se lee como N7.2 y N7.3.

## Respuestas del principal (06/12/2026)

- **1–10**: aceptadas tal como están. `summary(debts)` sin `myUserId` (la dirección ya viene del
  servidor); `remaining(debt)` calcula con las devoluciones confirmadas; `paidBy` solo en los tipos
  de entrada; y **no** se reordena N7.2 con N7.3: N7.3 necesita los contactos en sus tests, así que
  el `fetch` directo de N7.2 para crear la deuda es lo correcto.

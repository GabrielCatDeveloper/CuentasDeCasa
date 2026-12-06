# El núcleo (core/)

El núcleo de la WebApp: TypeScript puro, sin DOM ni framework, que habla con la API del servidor y
sabe lo de la sesión, los errores, el dinero y los periodos.

## Cómo se usa

Se crea un cliente con `createClient({ baseUrl })` y se llama a lo que tiene: `client.auth`,
`client.me`, `client.contacts`, `client.debts`, `client.recovery`, `client.houses`,
`client.members`, `client.expenses`, `client.charges`, `client.contributions`, `client.payments` y
`client.purchases`. La interfaz solo usa estas funciones; el núcleo no sabe de pantallas.

## Cargos

Los cargos son lo que se debe cada mes en una casa: qué gasto los genera, cuánto es y qué parte le
toca a cada persona.

| Función                                    | Qué hace                                                |
| ------------------------------------------ | ------------------------------------------------------- |
| `charges.list(houseId, filter?)`           | Los cargos de la casa. Filtros: `period` y `expenseId`. |
| `charges.get(houseId, chargeId)`           | Un cargo.                                               |
| `charges.generate(houseId, period)`        | Genera los cargos que tocan en ese periodo.             |
| `charges.create(houseId, input)`           | Crea un cargo suelto.                                   |
| `charges.update(houseId, chargeId, patch)` | Cambia el nombre o el importe de un cargo.              |
| `charges.remove(houseId, chargeId)`        | Borra un cargo.                                         |

Y la lógica pura, que no toca la red:

| Función                   | Qué hace                                                    |
| ------------------------- | ----------------------------------------------------------- |
| `myShare(charge, userId)` | Los céntimos que le tocan a esa persona en el cargo.        |
| `totalsByPeriod(charges)` | Lo que se debe en cada periodo, del más nuevo al más viejo. |

Ver los cargos puede cualquiera de la casa; generarlos, crearlos, cambiarlos y borrarlos es de los
`editor` y los `admin`.

Los tipos de los cargos son `Charge`, `ChargeShare`, `ChargeInput` y `GenerateResult`, y están en
`core/src/types.ts`.

Toda respuesta no 2xx llega como `ApiError`, con el `status`, el `code` y el `message` del servidor:
el núcleo no los traduce.

## Bote, pagos y compras

El bote es el dinero común de la casa: lo que cada persona aporta y lo que se paga de verdad por los
cargos. Las **aportaciones** son lo que cada persona echa en el bote, los **pagos de gastos** son lo
que se pagó de verdad por unos cargos, y las **compras** son las compras puntuales de la casa, que
crean su cargo y su pago en un paso.

Quien pone dinero en un pago es un **pagador**: una persona de la casa o el bote, que es el pagador
con `userId: null` (el dinero recogido de todos).

Ver las aportaciones y los pagos puede cualquiera de la casa; registrarlos es de cualquiera;
cambiarlos y borrarlos es de quien los registró; confirmarlos y rechazarlos es de un tesorero.

Los tipos que salen son `PaymentStatus`, `Contribution`, `ContributionInput`, `Payer`,
`ExpensePayment`, `ExpensePaymentInput`, `Purchase` y `PurchaseInput`, y están en
`core/src/types.ts`.

### Aportaciones

| Función                                                | Qué hace                                                   |
| ------------------------------------------------------ | ---------------------------------------------------------- |
| `contributions.create(houseId, input)`                 | Registra una aportación al bote.                           |
| `contributions.list(houseId, filter?)`                 | Las aportaciones de la casa. Filtros: `userId` y `status`. |
| `contributions.get(houseId, contributionId)`           | Una aportación.                                            |
| `contributions.update(houseId, contributionId, patch)` | Cambia el importe o la nota de una aportación.             |
| `contributions.remove(houseId, contributionId)`        | Borra una aportación.                                      |
| `contributions.confirm(houseId, contributionId)`       | Confirma una aportación (tesorero).                        |
| `contributions.reject(houseId, contributionId)`        | Rechaza una aportación (tesorero).                         |

### Pagos de gastos

| Función                                | Qué hace                                                    |
| -------------------------------------- | ----------------------------------------------------------- |
| `payments.create(houseId, input)`      | Registra un pago: lo que se pagó de verdad por unos cargos. |
| `payments.list(houseId, filter?)`      | Los pagos de la casa. Filtros: `expenseId` y `status`.      |
| `payments.get(houseId, paymentId)`     | Un pago.                                                    |
| `payments.remove(houseId, paymentId)`  | Borra un pago.                                              |
| `payments.confirm(houseId, paymentId)` | Confirma un pago (tesorero).                                |
| `payments.reject(houseId, paymentId)`  | Rechaza un pago (tesorero).                                 |

### Compras

| Función                            | Qué hace                                                 |
| ---------------------------------- | -------------------------------------------------------- |
| `purchases.create(houseId, input)` | Registra una compra: crea el cargo y su pago en un paso. |

### La lógica pura

| Función                             | Qué hace                                                   |
| ----------------------------------- | ---------------------------------------------------------- |
| `payersTotal(payers)`               | Los céntimos que ponen los pagadores, sumados.             |
| `splitEvenly(amountCents, userIds)` | Reparte un importe a partes iguales entre varias personas. |
| `unpaidCharges(charges)`            | Los cargos que ningún pago cubre.                          |

## Cuenta personal

La cuenta personal es lo que una persona debe o le deben **por fuera de la casa**: lo que se debe
con otras personas y con los contactos.

Es **privada**: cada persona ve la suya y nadie más ve la de otra.

Un **contacto** es alguien **sin cuenta** («Mamá») que solo existe en la cuenta personal de quien lo
crea.

Una deuda **con otra persona** nace **pendiente de que la acepte**, y solo la otra parte puede
aceptarla o rechazarla. Una deuda **con un contacto** nace **abierta**: un contacto no puede
aceptarla.

Las **devoluciones** van por partes: si las registra el acreedor cuentan al momento, y si las
registra el deudor quedan **pendientes** hasta que el acreedor las confirme. Cuando lo que queda
llega a cero, la deuda queda **saldada**.

### Contactos

| Función                            | Qué hace                                |
| ---------------------------------- | --------------------------------------- |
| `contacts.list()`                  | Los contactos de la cuenta personal.    |
| `contacts.create(name)`            | Crea un contacto (la gente sin cuenta). |
| `contacts.rename(contactId, name)` | Le cambia el nombre a un contacto.      |
| `contacts.remove(contactId)`       | Borra un contacto.                      |

### Deudas

| Función                | Qué hace                                                                     |
| ---------------------- | ---------------------------------------------------------------------------- |
| `debts.list(filter?)`  | Las deudas de la cuenta personal. Filtros: `status`, `contactId` y `userId`. |
| `debts.get(debtId)`    | Una deuda.                                                                   |
| `debts.create(input)`  | Apunta una deuda: con una persona o con un contacto.                         |
| `debts.accept(debtId)` | Acepta la deuda (la otra parte).                                             |
| `debts.reject(debtId)` | Rechaza la deuda (la otra parte).                                            |
| `debts.remove(debtId)` | Borra la deuda.                                                              |

### Devoluciones

| Función                                       | Qué hace                                                   |
| --------------------------------------------- | ---------------------------------------------------------- |
| `debts.repay(debtId, input)`                  | Registra una devolución: lo que se va pagando de la deuda. |
| `debts.confirmRepayment(debtId, repaymentId)` | Confirma una devolución pendiente (el acreedor).           |
| `debts.rejectRepayment(debtId, repaymentId)`  | Rechaza una devolución pendiente (el acreedor).            |

### El resumen

| Función        | Qué hace                                                          |
| -------------- | ----------------------------------------------------------------- |
| `me.account()` | El resumen de la cuenta personal: lo que te deben y lo que debes. |

### La lógica pura

| Función           | Qué hace                                                 |
| ----------------- | -------------------------------------------------------- |
| `remaining(debt)` | Lo que queda por pagar de una deuda.                     |
| `summary(debts)`  | Lo que te deben y lo que debes, con las deudas abiertas. |

Los tipos que salen son `DebtStatus`, `RepaymentStatus`, `Party`, `Contact`, `Debt`, `DebtInput`,
`Repayment`, `Account`, `AccountParty` y `PaidBy`, y están en `core/src/types.ts`.

## Los tipos

Los tipos que devuelve la API están en `core/src/types.ts`, copiados campo por campo de las formas
del servidor: `Charge`, `ChargeShare`, `ChargeInput` y `GenerateResult` son los de los cargos.

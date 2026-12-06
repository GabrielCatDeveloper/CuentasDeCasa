# El núcleo (core/)

El núcleo de la WebApp: TypeScript puro, sin DOM ni framework, que habla con la API del servidor y
sabe lo de la sesión, los errores, el dinero y los periodos.

## Cómo se usa

Se crea un cliente con `createClient({ baseUrl })` y se llama a lo que tiene: `client.auth`,
`client.me`, `client.contacts`, `client.debts`, `client.recovery`, `client.houses`,
`client.members`, `client.expenses`, `client.charges`, `client.contributions`, `client.payments`,
`client.purchases` y `client.balances`. La interfaz solo usa estas funciones; el núcleo no sabe de
pantallas.

## Las funciones del cliente

Todas las funciones del cliente, agrupadas como en la app, con la ruta del servidor de cada una.

### La cuenta

El registro, las invitaciones, la entrada y la cuenta propia: `client.auth` y `client.me`.

| Función                                           | Qué hace                                                        | Ruta del servidor          |
| ------------------------------------------------- | --------------------------------------------------------------- | -------------------------- |
| `auth.registration()`                             | Cómo se registra la cuenta: con invitación o abierto.           | `GET /auth/registration`   |
| `auth.checkInvite(token)`                         | Si una invitación vale, y si no, por qué no.                    | `GET /auth/invites/:token` |
| `auth.register(input)`                            | Crea la cuenta y deja la sesión hecha.                          | `POST /auth/register`      |
| `auth.login(username, password)`                  | Entra y deja la sesión hecha.                                   | `POST /auth/login`         |
| `me.get()`                                        | La cuenta propia.                                               | `GET /me`                  |
| `me.update(patch)`                                | Cambia el perfil y devuelve la cuenta con los cambios.          | `PATCH /me`                |
| `me.changePassword(currentPassword, newPassword)` | Cambia la contraseña y deja la sesión hecha con el token nuevo. | `PATCH /me/password`       |
| `me.logoutAll()`                                  | Cierra las sesiones de todos los dispositivos.                  | `POST /me/logout-all`      |

### Recuperar la cuenta

Con un contacto de confianza o con el archivo de recuperación: `client.recovery`.

| Función                                                 | Qué hace                                                               | Ruta del servidor                    |
| ------------------------------------------------------- | ---------------------------------------------------------------------- | ------------------------------------ |
| `recovery.housemates()`                                 | La gente con la que se comparte casa.                                  | `GET /me/housemates`                 |
| `recovery.setTrustedContact(userId)`                    | Elige el contacto de confianza.                                        | `PUT /me/trusted-contact`            |
| `recovery.clearTrustedContact()`                        | Quita el contacto de confianza.                                        | `DELETE /me/trusted-contact`         |
| `recovery.trustedBy()`                                  | Quién te ha elegido como contacto de confianza.                        | `GET /me/trusted-by`                 |
| `recovery.createResetLink(userId)`                      | El enlace de un solo uso para restablecer la contraseña de esa cuenta. | `POST /users/:userId/password-reset` |
| `recovery.checkResetToken(token)`                       | Si el enlace de restablecimiento vale.                                 | `GET /auth/password-reset/:token`    |
| `recovery.resetPassword(token, password)`               | Contraseña nueva con el enlace, y deja la sesión hecha.                | `POST /auth/password-reset`          |
| `recovery.downloadKit(password)`                        | Descarga el archivo de recuperación.                                   | `POST /me/recovery-kit`              |
| `recovery.recover(username, recoveryCode, newPassword)` | Contraseña nueva con el código del archivo, y deja la sesión hecha.    | `POST /auth/recover`                 |

### Las casas

Crearlas, verlas, cambiarlas y borrarlas: `client.houses`.

| Función                         | Qué hace                                   | Ruta del servidor         |
| ------------------------------- | ------------------------------------------ | ------------------------- |
| `houses.list()`                 | Las casas de las que soy miembro.          | `GET /houses`             |
| `houses.create(name)`           | Crea la casa; quien la crea queda `admin`. | `POST /houses`            |
| `houses.get(houseId)`           | La casa.                                   | `GET /houses/:houseId`    |
| `houses.update(houseId, patch)` | Cambia el nombre o el modo de reparto.     | `PATCH /houses/:houseId`  |
| `houses.remove(houseId)`        | Borra la casa.                             | `DELETE /houses/:houseId` |

### Los miembros

Quién está en la casa, con qué rol y quién es tesorero: `client.members`.

| Función                                   | Qué hace                                                         | Ruta del servidor                                          |
| ----------------------------------------- | ---------------------------------------------------------------- | ---------------------------------------------------------- |
| `members.list(houseId)`                   | Los miembros de la casa.                                         | `GET /houses/:houseId/members`                             |
| `members.add(houseId, userId, role?)`     | Añade a alguien ya registrado.                                   | `POST /houses/:houseId/members`                            |
| `members.update(houseId, userId, patch)`  | Cambia el rol, el cargo de tesorero o si participa.              | `PATCH /houses/:houseId/members/:userId`                   |
| `members.remove(houseId, userId)`         | Quita a alguien de la casa (si es `admin`, la baja se programa). | `DELETE /houses/:houseId/members/:userId`                  |
| `members.leave(houseId)`                  | Sale de la casa.                                                 | `POST /houses/:houseId/leave`                              |
| `members.cancelDemotion(houseId, userId)` | Cancela la baja de `admin` pendiente.                            | `DELETE /houses/:houseId/members/:userId/pending-demotion` |

### Los gastos

El catálogo de gastos de la casa y el reparto de los asignados: `client.expenses`.

| Función                                                    | Qué hace                                               | Ruta del servidor                                      |
| ---------------------------------------------------------- | ------------------------------------------------------ | ------------------------------------------------------ |
| `expenses.list(houseId, filter?)`                          | Los gastos de la casa. Filtros: `category` y `active`. | `GET /houses/:houseId/expenses`                        |
| `expenses.get(houseId, expenseId)`                         | Un gasto.                                              | `GET /houses/:houseId/expenses/:expenseId`             |
| `expenses.create(houseId, input)`                          | Crea un gasto.                                         | `POST /houses/:houseId/expenses`                       |
| `expenses.update(houseId, expenseId, patch)`               | Cambia un gasto.                                       | `PATCH /houses/:houseId/expenses/:expenseId`           |
| `expenses.remove(houseId, expenseId)`                      | Borra un gasto.                                        | `DELETE /houses/:houseId/expenses/:expenseId`          |
| `expenses.setAllocations(houseId, expenseId, allocations)` | Cambia el reparto del gasto.                           | `PUT /houses/:houseId/expenses/:expenseId/allocations` |

### Los cargos

Lo que se debe cada mes en una casa: `client.charges`.

| Función                                    | Qué hace                                                          | Ruta del servidor                           |
| ------------------------------------------ | ----------------------------------------------------------------- | ------------------------------------------- |
| `charges.list(houseId, filter?)`           | Los cargos de la casa. Filtros: `period`, `expenseId` y `status`. | `GET /houses/:houseId/charges`              |
| `charges.get(houseId, chargeId)`           | Un cargo.                                                         | `GET /houses/:houseId/charges/:chargeId`    |
| `charges.generate(houseId, period)`        | Genera los cargos que tocan en ese periodo.                       | `POST /houses/:houseId/charges/generate`    |
| `charges.create(houseId, input)`           | Crea un cargo suelto.                                             | `POST /houses/:houseId/charges`             |
| `charges.update(houseId, chargeId, patch)` | Cambia el nombre o el importe de un cargo.                        | `PATCH /houses/:houseId/charges/:chargeId`  |
| `charges.remove(houseId, chargeId)`        | Borra un cargo.                                                   | `DELETE /houses/:houseId/charges/:chargeId` |

### El bote, los pagos y las compras

El dinero común de la casa: `client.contributions`, `client.payments` y `client.purchases`.

| Función                                                | Qué hace                                                    | Ruta del servidor                                             |
| ------------------------------------------------------ | ----------------------------------------------------------- | ------------------------------------------------------------- |
| `contributions.create(houseId, input)`                 | Registra una aportación al bote.                            | `POST /houses/:houseId/contributions`                         |
| `contributions.list(houseId, filter?)`                 | Las aportaciones de la casa. Filtros: `userId` y `status`.  | `GET /houses/:houseId/contributions`                          |
| `contributions.get(houseId, contributionId)`           | Una aportación.                                             | `GET /houses/:houseId/contributions/:contributionId`          |
| `contributions.update(houseId, contributionId, patch)` | Cambia el importe o la nota de una aportación.              | `PATCH /houses/:houseId/contributions/:contributionId`        |
| `contributions.remove(houseId, contributionId)`        | Borra una aportación.                                       | `DELETE /houses/:houseId/contributions/:contributionId`       |
| `contributions.confirm(houseId, contributionId)`       | Confirma una aportación (tesorero).                         | `POST /houses/:houseId/contributions/:contributionId/confirm` |
| `contributions.reject(houseId, contributionId)`        | Rechaza una aportación (tesorero).                          | `POST /houses/:houseId/contributions/:contributionId/reject`  |
| `payments.create(houseId, input)`                      | Registra un pago: lo que se pagó de verdad por unos cargos. | `POST /houses/:houseId/expense-payments`                      |
| `payments.list(houseId, filter?)`                      | Los pagos de la casa. Filtros: `expenseId` y `status`.      | `GET /houses/:houseId/expense-payments`                       |
| `payments.get(houseId, paymentId)`                     | Un pago.                                                    | `GET /houses/:houseId/expense-payments/:paymentId`            |
| `payments.remove(houseId, paymentId)`                  | Borra un pago.                                              | `DELETE /houses/:houseId/expense-payments/:paymentId`         |
| `payments.confirm(houseId, paymentId)`                 | Confirma un pago (tesorero).                                | `POST /houses/:houseId/expense-payments/:paymentId/confirm`   |
| `payments.reject(houseId, paymentId)`                  | Rechaza un pago (tesorero).                                 | `POST /houses/:houseId/expense-payments/:paymentId/reject`    |
| `purchases.create(houseId, input)`                     | Registra una compra: crea el cargo y su pago en un paso.    | `POST /houses/:houseId/purchases`                             |

### La cuenta personal

Lo que se debe por fuera de la casa: `client.contacts` y `client.debts`.

| Función                                       | Qué hace                                                                     | Ruta del servidor                                        |
| --------------------------------------------- | ---------------------------------------------------------------------------- | -------------------------------------------------------- |
| `contacts.list()`                             | Los contactos de la cuenta personal (gente sin cuenta).                      | `GET /me/contacts`                                       |
| `contacts.create(name)`                       | Crea un contacto.                                                            | `POST /me/contacts`                                      |
| `contacts.rename(contactId, name)`            | Le cambia el nombre a un contacto.                                           | `PATCH /me/contacts/:contactId`                          |
| `contacts.remove(contactId)`                  | Borra un contacto.                                                           | `DELETE /me/contacts/:contactId`                         |
| `debts.list(filter?)`                         | Las deudas de la cuenta personal. Filtros: `status`, `contactId` y `userId`. | `GET /me/debts`                                          |
| `debts.get(debtId)`                           | Una deuda.                                                                   | `GET /me/debts/:debtId`                                  |
| `debts.create(input)`                         | Apunta una deuda: con una persona o con un contacto.                         | `POST /me/debts`                                         |
| `debts.accept(debtId)`                        | Acepta la deuda (la otra parte).                                             | `POST /me/debts/:debtId/accept`                          |
| `debts.reject(debtId)`                        | Rechaza la deuda (la otra parte).                                            | `POST /me/debts/:debtId/reject`                          |
| `debts.remove(debtId)`                        | Borra la deuda.                                                              | `DELETE /me/debts/:debtId`                               |
| `debts.repay(debtId, input)`                  | Registra una devolución: lo que se va pagando de la deuda.                   | `POST /me/debts/:debtId/repayments`                      |
| `debts.confirmRepayment(debtId, repaymentId)` | Confirma una devolución pendiente (el acreedor).                             | `POST /me/debts/:debtId/repayments/:repaymentId/confirm` |
| `debts.rejectRepayment(debtId, repaymentId)`  | Rechaza una devolución pendiente (el acreedor).                              | `POST /me/debts/:debtId/repayments/:repaymentId/reject`  |
| `me.account()`                                | El resumen de la cuenta personal: lo que te deben y lo que debes.            | `GET /me/account`                                        |

### Los saldos

Lo que debe cada persona de la casa, lo que hay en el bote y el estado de los gastos:
`client.balances`.

| Función                                     | Qué hace                                              | Ruta del servidor                      |
| ------------------------------------------- | ----------------------------------------------------- | -------------------------------------- |
| `balances.house(houseId)`                   | El saldo de toda la casa y la caja del bote.          | `GET /houses/:houseId/balance`         |
| `balances.person(houseId, userId)`          | El detalle del saldo de una persona.                  | `GET /houses/:houseId/balance/:userId` |
| `balances.expensesStatus(houseId, period?)` | El estado de los gastos de la casa. Filtro: `period`. | `GET /houses/:houseId/expenses-status` |
| `balances.month(houseId, period)`           | El resumen de la casa en un mes.                      | `GET /houses/:houseId/months/:period`  |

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

## Saldos

Los saldos son lo que debe cada persona de la casa, lo que ha puesto cada una y cuánto hay en el
bote.

**No se guardan**: se calculan a partir de los cargos, las aportaciones y los pagos de la casa.

El saldo es **sobre lo pagado**: lo previsto y lo saltado no son deuda de nadie.

El saldo de una persona son **seis cifras**:

- `chargedCents`: lo que se le ha cargado (sus partes de los cargos pagados).
- `contributedCents`: lo que ha aportado al bote (sus aportaciones confirmadas).
- `paidOutOfPocketCents`: lo que ha pagado de su bolsillo (en pagos confirmados).
- `refundedCents`: lo que la casa le ha devuelto del bote.
- `pendingCents`: lo que tiene pendiente de confirmar (sus aportaciones y sus pagos sin confirmar).
- `balanceCents`: el saldo. **Positivo = debe**, **negativo = está a favor**.

La **caja del bote** (`potCents`) es lo que hay en el dinero común: puede ser **negativa** y se
enseña tal cual. Trae también `potReservedCents` (lo apartado en las reservas) y `potFreeCents` (lo
libre).

Ver los saldos puede cualquiera de la casa: todos ven los saldos de todos. Los **ingresos** de cada
uno siguen siendo **privados**.

El **estado de los gastos** dice, de cada gasto, lo previsto (`plannedCents`), lo real (`paidCents`)
y lo que queda por comprar (`pendingChargesCents`). Los cargos sueltos van en su propio grupo, con
su `expenseId` a `null`.

El **resumen de un mes** dice lo cargado, lo aportado, lo pagado y lo que falta, y a quién hay que
devolverle dinero (`refundsDue`).

Los tipos que salen son `ShareStatus`, `PersonLine`, `Balance`, `ShareOut`, `PersonPayment`,
`PersonBalance`, `ChargeStatusOut`, `ExpenseStatusOut` y `Month`, y están en `core/src/types.ts`.

### El saldo de la casa y el de una persona

| Función                            | Qué hace                                     |
| ---------------------------------- | -------------------------------------------- |
| `balances.house(houseId)`          | El saldo de toda la casa y la caja del bote. |
| `balances.person(houseId, userId)` | El detalle del saldo de una persona.         |

Cada parte de cargo de una persona lleva su estado (`ShareStatus`): `paid`, `partial` o `pending`.

### El estado de los gastos y el resumen del mes

| Función                                     | Qué hace                                              |
| ------------------------------------------- | ----------------------------------------------------- |
| `balances.expensesStatus(houseId, period?)` | El estado de los gastos de la casa. Filtro: `period`. |
| `balances.month(houseId, period)`           | El resumen de la casa en un mes.                      |

### La lógica pura

| Función              | Qué hace                                         |
| -------------------- | ------------------------------------------------ |
| `balanceOf(persona)` | El saldo de una persona.                         |
| `pendingOf(persona)` | Lo que una persona tiene pendiente de confirmar. |

## Los tipos

Los tipos que devuelve la API están en `core/src/types.ts`, copiados campo por campo de las formas
del servidor: `Charge`, `ChargeShare`, `ChargeInput` y `GenerateResult` son los de los cargos.

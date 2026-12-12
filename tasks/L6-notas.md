# Notas de L6 (para el principal)

Decisiones que la épica L6 deja abiertas y que **quien la parte** ha tenido que fijar (11/12/2026).
Cada una está en la subtarea correspondiente.

## 1 · El `paidBy` en la casa, que faltaba (L6.5)

La épica L6 dice: «Las deudas que vienen de la casa salen del estado de la casa (L4): no se copian, se
calculan».

Pero en local **no había `paidBy`** (lo dejó L4 pendiente: `tasks/L4-notas.md`, punto 9, y el punto 11
de la tabla de «lo que no tiene sentido en local»). Sin él, el estado de la casa **no sabe** quién puso
el dinero de verdad: solo sabe quién es el pagador (`payers`), no de quién es la parte que pagó.

**Decisión de las subtareas (L6.5)**:

- El **`paidBy`** entra en la casa: en la **aportación** (`HouseContribution`) y en cada **pagador** de
  un pago (`HousePayer`).
- El tipo local es **`HousePaidBy`** (en `core/src/local/payments.ts`): `{ userId: string }`. **No** es
  el `PaidBy` de `core/src/types.ts` (`{ userId } | { contactId }`), porque en la casa **solo** se
  guardan **personas**: un `contactId` **no** se guarda (los contactos son de L6.2 y no tienen
  `personId`).
- **Reglas** (las del servidor de Deno): el `paidBy` de un pagador **solo** lo puede poner ese pagador; el
  de una aportación **solo** quien aporta; y siempre tiene que ser **una persona de la casa**.
- Las **deudas de la casa se calculan**: por cada aportación **confirmada** con `paidBy` y por cada
  pagador con `paidBy`, nace una deuda de quien debia la parte a quien puso el dinero. Si el `paidBy` es
  la **misma** persona que debia la parte, **no** nace ninguna deuda (el `paidBy` no aporta nada).
- El `debtId` es **determinista** (`"c:" + contributionId` / `"p:" + paymentId + ":" + userId`), para
  que los dos dispositivos digan **lo mismo**.

**Pregunta para el principal**: el `paidBy` de un pago **guarda el pagador** (el que pone el dinero) y
**la parte** (la persona a la que pertenece lo que se paga). En el servidor, la deuda nace **para el
pagador** (el deudor) y **a nombre de quien pagó** (el acreedor), y el `paidBy` es del **pagador**. ¿Es
correcto que en local el `paidBy` lo ponga **el pagador** (y no quien registra el pago)?

## 2 · La deuda de la casa, que es **calculada** y no un suceso (L6.5)

La deuda que nace en la casa **no se escribe** en ningún libro: se **calcula** del estado de la casa (por
eso su `debtId` es determinista). Pero **aceptarla** (o rechazarla) **sí** es un suceso del libro
`pair` de las dos (lo escribe **la otra parte**, que es la que tiene que decidirlo).

**Decisión de las subtareas (L6.5)**: el `LocalClient` **aplica** esa decisión: al calcular la lista y
el resumen, mira en los libros `pair` que conoce si hay un `debt_accepted` o un `debt_rejected` con el
`debtId` de esa deuda de la casa, y le pone el estado que corresponda (`open` o `rejected`).

**Consecuencia**: para que la otra parte pueda aceptar una deuda de la casa, **tiene que conocer su
`debtId`**, que es determinista y se puede calcular (con `debtsOfHouse`).

**Pregunta para el principal**: ¿está bien que la deuda de la casa **no** sea un suceso del libro `pair`
(es decir: que su estado dependa de un suceso aparte, `debt_accepted`, que va en ese libro)? La
alternativa sería escribir la deuda de la casa **como** un suceso en el `pair` (y entonces los dos
lados la tendrían, sin calcularla).

## 3 · Los nombres de las personas en la cuenta personal (L6.4)

El `Party` de la API (N7) lleva `name` y `username`. En local **no hay nombre de usuario** (`username` es
`null`, como en toda la casa local), y el `name` sale de donde se pueda:

- La otra parte de una deuda con una **persona**: su nombre en la **casa** (si es housemate) o `""`.
- La otra parte de una deuda con un **contacto**: el nombre del **contacto**.
- Quien pregunta: el nombre de su cuenta (`accountName`), o `""`.

**Decisión de las subtareas (L6.4)**: el `Party` de la cuenta personal **no** lleva el `member_profile`
(el nombre que cada persona firma en cada casa, de L5.16), porque **el libro `pair` no es una casa** y no
hay ningún reductor de nombres ahí.

**Duda para el principal**: en el libro `pair` **no hay nombre** de la otra parte (salvo que sea
housemate). ¿Debería el libro `pair` llevar su propio `member_profile` (cada persona firma **su** nombre
en cada libro de pareja), como ya venció en `tasks/L5-notas.md`? Si sí, es una subtarea más (y el
`Party` de la cuenta personal llevaría el nombre de ese `member_profile`).

## 4 · El `contactId` del `paidBy`, que no se guarda (L6.5)

En el servidor, el `paidBy` puede ser un **contacto**: si Ana paga la aportación de Carlos y lo hace
**por su contacto** (un contacto suyo), nace una deuda de Carlos con el **contacto** de Ana (que no puede
aceptarla: nace `open`).

En local **no se puede**: los contactos viven en el libro `me` de su dueño y **no** tienen `personId`
(la clave del libro `pair` sale del secreto compartido X25519 de las dos personas: un contacto no tiene
clave privada de persona).

**Decisión de las subtareas (L6.5)**: en local, el `paidBy` **solo** puede ser una **persona**. La deuda
que nacería con un contacto **no** nace (y el `paidBy` con un `contactId` **no** se acepta).

**Pregunta para el principal**: ¿es aceptable que en local no exista el «pago por un contacto», o hay
que buscarle una vuelta (por ejemplo: que la deuda con el contacto se apunte **en el libro `me`** del
dueño del contacto, que es donde viven sus contactos)?

## 5 · El `origin` de la deuda de la casa (L6.5)

La API (N7) tiene el campo `origin`: la casa de la que viene la deuda (`{ kind, houseId, houseName }`) o
`null` si es suelta.

**Decisión de las subtareas (L6.5)**: las deudas de la casa salen con su `origin` (`"contribution"` o
`"expense_payment"`), y las de los libros `me` y `pair` salen con **`null`**.

## 6 · Lo que la épica no dice del `LocalClient` (L6.4)

La épica dice: «La API: mismos nombres y tipos que ahora en `contacts.ts` y `debts.ts`, sobre el
`LocalClient`». Los **nombres** y los **tipos** están en `core/src/contacts.ts` y `core/src/debts.ts`, pero
el `LocalClient` **no** los tenía (es un API de las casas).

**Decisión de las subtareas (L6.4)**: el `LocalClient` gana tres APIs nuevas, con los nombres de las de
N7 y sus firmas:

- `contacts`: `list()`, `create(name)`, `rename(contactId, name)`, `remove(contactId)`.
- `debts`: `list(filter?)`, `get(debtId)`, `create(input)`, `accept(debtId)`, `reject(debtId)`,
  `remove(debtId)`, `repay(debtId, input)`, `confirmRepayment(debtId, repaymentId)`,
  `rejectRepayment(debtId, repaymentId)`.
- `account`: `summary()` (la épica dice «`GET /me/account` pasa a `account.summary()`»).

**Ojo**: `debts.list` en el servidor acepta el filtro `{ status, contactId, userId }`; en local, el filtro
por `userId` filtra por la **persona** de la otra parte (no por el `userId` de la API, que en el
servidor es el de la persona que pregunta).

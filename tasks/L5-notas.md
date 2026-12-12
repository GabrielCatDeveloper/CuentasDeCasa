# Notas de L5 (para el principal)

Decisiones que la épica L5 deja abiertas y que **quien la parte** ha tenido que fijar (11/12/2026).
Cada una está en la subtarea correspondiente.

## 1. El valor de `ownOnly` por defecto (L5.5)

La épica dice: «Por defecto: **encendida** si algún reparto de la casa es por ingresos, **apagada**
si todo es a partes iguales; se puede cambiar».

- **Al crear la casa**: `ownOnly` sale **`false`** (una casa nueva no tiene ningún gasto: todo es a
  partes iguales).
- **Al cambiar el reparto de la casa** (`houses.update` con `fixedSplit` o `variableSplit` en
  `"income"`): si el `patch` **no** trae `ownOnly`, la casa se queda con `ownOnly` en **`true`**.
- Si el `patch` trae `ownOnly`, **manda** ese valor (se puede apagar a propósito).
- Con el resto de cambios, `ownOnly` **no se toca**.

**Pregunta para el principal**: ¿debería `ownOnly` encenderse también cuando **un gasto** (y no la
casa) pasa a reparto por ingresos? Ahora solo se enciende al cambiar el **modo de la casa**.

## 2. El mínimo de lo que se ve con `ownOnly` (L5.5 y L5.14)

La épica remite: «Lo que alguien tiene que confirmar (un pago, una aportación al bote) sí lo ve quien
lo confirma, y nada más: **quien parte la épica decide el mínimo y lo apunta**».

El mínimo decidido:

- Con `ownOnly` **encendido**, el `LocalClient` filtra: los **cargos** (solo los que tienen parte de
  quien pregunta, y con `shares` solo con su parte), los **pagos** (solo en los que es pagador, y con
  `payers` solo con su línea), las **aportaciones** (solo las suyas), el **saldo** (solo su línea) y
  el `refundsDue` del mes (solo su entrada).
- Con `ownOnly` **encendido**, **no** se filtran: la **caja del bote**, la **lista de miembros**, el
  **catálogo de gastos**, el **estado de los gastos** y el **historial**.
- Un **tesorero** ve las aportaciones y los pagos **pendientes** (los que tiene que decidir), pero **no**
  los ya decididos de otra persona.

**Pregunta para el principal**: ¿el tesorero debería ver las aportaciones pendientes de **los demás**
con su importe (que es lo que se ha decidido, porque tiene que decidirlas), o solo un aviso sin
importe?

## 3. La API para poner los ingresos (L5.14)

La épica no nombra la API para que una persona ponga sus ingresos en la casa. Se ha añadido:

- `members.setIncome(houseId, income)` — pone **los suyos** (cifrados con la clave de la casa).
- `members.myIncome(houseId)` — los ingresos **de quien llama** (descifrados), o `null`.

**El `Member` del núcleo no lleva ya los ingresos** (`works` y `monthlyIncomeCents` **no** salen en
ninguna respuesta del `LocalClient`, ni de la propia persona): se piden con `myIncome`.

## 4. El texto del suceso `member_surplus_changed` (L5.8)

El suceso se pliega en el libro, pero **no** sale en el historial: su `kind` **no** está en
`HouseEventKind` (la lista de L5.1 es la del servidor más los `kind` locales que la épica nombra, y
este no lo nombra).

**Hace falta un texto** (o la permiso de meter el `kind` en `HouseEventKind` con el texto vacío).
El `kind` que falta es `member_surplus_changed`: si quieres que salga en el historial, dime el texto
(o lo apruebas con el texto vacío, como `key_rotated`).

## 5. El `House` del núcleo y `ownOnly` (L5.13 y L5.14)

El `House` del núcleo (`core/src/types.ts`) **no** ha ganado el campo `ownOnly` ni los porcentajes:
el `HouseOut` del servidor no los tiene y ese tipo lo comparte con el cliente HTTP (que desaparece en
L7).

- El estado de la casa **sí** tiene `ownOnly` (`HouseState.ownOnly`) y los porcentajes
  (`HouseState.shares`).
- La app necesita verlos: lo puede sacar de `houses.get`… **que no los devuelve**. **Ojo**: para que
  la app pueda enseñar el interruptor de «cada uno ve solo lo suyo» y los porcentajes, hace falta que
  **`House` los lleve** (o que haya un `LocalClient` que los devuelva).

**Decisión pendiente**: si `House` gana `ownOnly: boolean` y `shares: { userId, percent }[] | null`
(cuando el `House` del servidor no los tiene, `deno check` sigue pasando porque el cliente HTTP
devuelve el JSON tal cual), o si se sacan de otro sitio.

## 6. El texto de la UI que avisa al admin (L5.14)

La épica lo da literal: «Si se ve lo que paga cada uno, se pueden deducir los ingresos». Es un texto
de la **app** (rama `ui`), **no** del núcleo: no hay nada que hacer en L5.

## 7. El reparto por porcentajes y el gasto `assigned` (L5.3)

El `ExpenseSplit` de un gasto `assigned` se guarda como **`"shares"`** (su reparto son sus propias
partes, que **son** porcentajes). El gasto `assigned` **no** usa el modo de la casa.

## 8. El `SplitMode` del servidor (L5.1 y L5.3)

El tipo `SplitMode` del núcleo pasa a ser **`"income" | "shares"`**: el valor `"equal"` del servidor
**desaparece** (lo sustituye `"shares"`, que empieza a partes iguales).

**Aviso**: el cliente HTTP (`core/src/houses.ts`) manda `fixedSplit`/`variableSplit` al servidor de
Deno, que solo entiende `"equal"` e `"income"`. Con el cambio, mandar `"shares"` al servidor **no
funciona** (el servidor lo rechaza). Como el servidor **se archiva en L7** y **la app ya no lo usa**,
se ha aceptado el cambio de tipo; pero los tests del cliente HTTP (`core/tests/houses_test.ts`) que
usaban `"equal"` hay que **actualizarlos** (a `"shares"`), y **no** se pueden probar contra el
servidor los cambios de reparto.

## 9. El nombre del módulo de la lógica pura (L5.2)

El fichero nuevo es `core/src/local/domain/plan-pago.ts` (con guion, como los demás del dominio local:
`charge-weights.ts`, `name-corrections.ts`). Lo de `payment-plan.ts` (del servidor) se presta a
confusión con `core/src/local/payment-plans.ts` (el reductor del plan de pagos).

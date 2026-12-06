# Notas de N6 · Núcleo del bote, los pagos de gastos y las compras

Decisiones que la épica **no** da y que son del principal. Lo que sí da, se copia letra por letra.

## 1 · El filtro `status` de los cargos lo pide N6, pero el tipo ya lo tenía (como en N5)

La épica N6 dice: «`Charge` **gana** los campos que E6 añade a `ChargeOut` (`paymentId`,
`paymentStatus`) y `charges.list` el filtro `status?: "paid" | "unpaid"`. Solo se añade (los tests
de N5 siguen igual)».

El `ChargeOut` del servidor **ya tiene** los 14 campos, con `paymentId` y `paymentStatus` incluidos
(están en `chargeOutSchema`, en `../Server/src/modules/charges/routes.ts`, y en
`../Server/openapi.json`, que es lo que manda por orden). Por eso **N5.1 los copió todos** (ver las
notas de N5, punto 1, y la respuesta del principal: «los "gana" de N6 y N10 se leen como "añade lo que
falte"»).

Lo que sí faltaba era **el filtro**, y eso lo añade N6.1 a `ChargesApi.list`:
`filter?: { period?: string; expenseId?: string; status?: "paid" | "unpaid" }`. Los tres filtros van
en la misma query y el que no viene no se manda. `Charge` **no se toca** en N6.

**Lo que hay que decidir**: nada, si se lee como N5. Si el principal prefiera que el filtro lo añadiera
la propia N5 (o que N6 lo añadiera en N6.2 y no en N6.1), se dice.

## 2 · `PaymentStatus` es un tipo nuevo del núcleo

La épica N6 usa `PaymentStatus` en las firmas (`filter?: { userId?: string; status?: PaymentStatus }`)
pero **no** lo define, y el núcleo **no lo tenía**: en `core/src/types.ts` solo estaba el literal
suelto `"pending" | "confirmed"` en `Charge.paymentStatus`.

Se ha añadido en N6.1 como `export type PaymentStatus = "pending" | "confirmed" | "rejected";`, que es
el enum `PaymentStatus` de Prisma (`../Server/prisma/schema.prisma`, líneas 335–339) y lo que usan
`ContributionOut.status` y `ExpensePaymentOut.status`.

## 3 · El reparto a medias: los céntimos sobrantes van a los primeros

La épica dice: «`splitEvenly(amountCents, userIds)` (para rellenar «pagamos a medias»; reparto de
restos como el servidor, los primeros céntimos a los primeros)».

El servidor reparte por el **resto mayor** (`../Server/src/domain/split.ts`): los céntimos que sobran
van a quien tenga **mayor resto**, y a igual resto, al que va antes en la lista. Con **pesos iguales**
(que es lo único que hace `splitEvenly`) todos los restos son iguales, así que los céntimos sobrantes
van a los **primeros** de la lista: **las dos reglas coinciden**.

Comprobado con el servidor real: `1000` entre tres → `334, 333, 333`; `100` entre tres → `34, 33, 33`;
`9000` entre tres → `3000, 3000, 3000`.

**Lo que hay que decidir**: nada. Si el principal quiere que `splitEvenly` reparta con **pesos**
distintos (como `split` del servidor), es otra función y habría que abrir otra subtarea.

## 4 · Lo que **no** entra en N6 (es de otras épicas)

- **`paidBy`** (quién puso el dinero de verdad): la épica N7 lo dice —«`paidBy` (lo que E7 añade a
  aportaciones y pagadores) llega a los tipos de N6, solo añadiendo»—, así que **N6 no lo añade**.
  El servidor tampoco lo manda en ninguna respuesta de la casa (`../Server/README.md`: «En la casa, la
  aportación cuenta como **pagada** y **no se ve quién la pagó**»).
- **`reserveId`** en el pago: la épica N10 dice «`payments.create` gana `reserveId?`». N6 deja el
  `ExpensePaymentInput` sin ese campo; N10 lo añadirá (regla 19: solo añadir).
- Los tipos de los pagos, las compras, los contactos y las correcciones de nombre: N7, N9 y N10.

## 5 · La compra reparte el cargo entre **toda la casa**, no entre los pagadores

La épica N6 dice: «Una compra de 48,00 € a medias entre Ana y Bea crea el cargo y el pago». Da la
compra, pero no dice **cómo se reparte el cargo**.

Comprobado contra el servidor real (`../Server/src/modules/charges/loose.ts` y
`../Server/src/modules/purchases/routes.ts`): el cargo de una compra se reparte **como un gasto de su
categoría**, o sea, entre **quien participa en la casa** con el modo de reparto de la casa. Los
`payers` solo dicen **quién puso el dinero**: no son el reparto.

En una casa de tres personas, una compra `variable` de 4800 céntimos sale con **tres** partes de
**1600**, aunque los pagadores sean solo Ana y Bea.

N6.4 lo deja escrito en el brief (que lo compruebe el revisor), para que ningún test lo lea al revés.

## 6 · Cambiar un cargo pagado: 409 `charge_paid`, pero **cambiar solo el nombre** es de N10

La épica N6 dice: «Cambiar un cargo pagado → 409 `charge_paid`». El servidor (E13.7) tiene una
excepción: cambiar **solo el nombre** de un cargo pagado **no** da 409, da **202** con la
`NameCorrection` para que la apruebe otra persona. Comprobado contra el servidor real:

- `PATCH` con `{ amountCents }` (con o sin `name`) sobre un cargo pagado → **409** `charge_paid`.
- `PATCH` con `{ name }` sobre un cargo pagado → **202** con la corrección de nombre (o **200** si la
  casa tiene una sola persona, que la aprueba sola).
- `DELETE` de un cargo pagado → **409** `charge_paid`.

N6.4 (que es donde se toca esto, por el filtro `unpaid`) **no** prueba el 202: es de N10. El 409 se
comprueba en el test del filtro de cargos, con el `PATCH` del **importe**.

## 7 · Los errores comprobados contra el servidor real

Están todos en los briefs de N6.2, N6.3 y N6.4, con su `status` y su `code`:

| Caso | status | `code` |
|---|---|---|
| Aportación que no existe | 404 | `contribution_not_found` |
| Aportación ya decidida (confirmar, cambiar o borrar) | 409 | `not_pending` |
| Cambiar o borrar la aportación de otro | 403 | `not_creator` |
| El tesorero decide lo suyo con otro tesorero en la casa | 403 | `own_needs_other_treasurer` |
| Quien no es tesorero | 403 | `forbidden` |
| Quien no está en la casa | 404 | `not_found` |
| Pago que no existe | 404 | `payment_not_found` |
| Cargo del pago que no existe | 404 | `charge_not_found` |
| Cargos de gastos distintos en un pago | 409 | `charges_mixed` |
| Cargo ya cubierto por otro pago | 409 | `charge_already_paid` |
| Quien paga no está en la casa | 409 | `payer_not_member` |
| Pagar desde el bote sin ser tesorero | 403 | `pot_needs_treasurer` |
| Cargo pagado que se quiere cambiar o borrar | 409 | `charge_paid` |
| Los pagadores no suman el importe (compra) | 422 | `validation` (detalle en `payers`) |

Ojo con uno: **no ser tesorero** da `forbidden` (no `own_needs_other_treasurer`): el segundo es
solo para cuando **la aportación o el pago es del tesorero que decide** y hay **otro** tesorero.

## 8 · Los tipos del servidor que ya traían `paymentId` y `paymentStatus`

`Charge` (N5.1) tiene **ya** `paymentId` y `paymentStatus`, así que el «solo se añade» de la épica
N6 se cumple sin tocar nada: al confirmar un pago, los cargos que cubre salen con su `paymentId` y
su `paymentStatus` (`"confirmed"`), y con `status: "paid"`. Eso está en el brief de N6.3.

## 9 · El título de la sección del README

Está decidido en las notas de N5 (respuesta del principal): **«Bote, pagos y compras»**. N6.5 lo pone
tal cual.

## 10 · Un detalle del `POST` de las compras

El `period` es **opcional** en el servidor: si no viene, la compra es **del mes en curso**. N6.4 lo
comprueba con `periodOf(new Date())`.

## Respuestas del principal (06/12/2026)

- **1–10**: aceptadas tal como están. El filtro `status` va en N6.1; `PaymentStatus` incluye
  `rejected`; `splitEvenly` es solo a partes iguales; `paidBy` y `reserveId` quedan para N7 y N10;
  la compra se reparte entre quien participa en la casa (los pagadores solo dicen quién puso el
  dinero); y el 202 de cambiar solo el nombre de un cargo pagado es de N10.

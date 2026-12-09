---
id: N12
titulo: Épica · Núcleo del plan de pagos y de los precios por temporada de los gastos variables
estado: descartada
quien: m3
depende: E15 N11
intentos: 0
reintentos: 2
criterio: bash ~/.local/share/catdev-bucle/tools/cola.sh hijas N12
---

> **Descartada (09/12/2026)**: la app pasa a vivir en los dispositivos (`tasks/L-diseno.md`). El plan de pagos y las temporadas los hace **L5**, en local; este fichero queda como referencia de tipos, API y textos.

# Épica N12 · Núcleo del plan de pagos y de las temporadas

## Reglas comunes de las épicas del núcleo

- **Contrato**: el del servidor (`../Server`), que ya está hecho cuando esta épica empieza (depende
  de su épica **E15**). Se copia de sus esquemas (`src/modules/**`), de su `README.md` y de su
  `openapi.json`: nombres de campos, códigos de error y textos, **letra por letra**.
- Como en N5–N10: los tipos en `core/src/types.ts`, la API en su módulo (`core/src/*.ts`) y en
  `core/mod.ts`, los tests contra el servidor de verdad (`core/tests/*_test.ts`) y la lógica pura
  con sus tests sin servidor (`*_logica_test.ts`). Sin DOM, sin dependencias nuevas.
- Los textos que enseña la app (los de `describeEvent`) los da esta épica: no inventes otros. Si
  falta uno, va a `tasks/N12-notas.md`.
- La **última** subtarea pone al día `core/README.md` (sección **«Plan de pagos y temporadas»**) y
  `ESTADO.md`.

## Lo que el servidor da (E15)

- **Plan de pagos**: `POST`, `GET` y `DELETE /houses/:houseId/members/:userId/payment-plan` y `GET
  /houses/:houseId/payment-plans`, con `PaymentPlanOut` (plazos con `status` `paid` | `pending` |
  `late` y el plan `active` | `completed`). Los errores `nothing_due`, `payment_plan_exists`,
  `installments_total` y `payment_plan_not_found`.
- **Temporadas**: `Expense` gana `seasons` (`fromMonth`, `toMonth`, `amountCents`,
  `estimateMinCents`, `estimateMaxCents`); crear y cambiar un gasto aceptan `seasons` (sustituye la
  lista). El error `seasons_only_variable`.
- **Historial**: dos `kind` nuevos, `payment_plan_created` y `payment_plan_cancelled`.

## Lo que gana el núcleo

- Los tipos: `PaymentPlan`, `PaymentPlanInstallment`, `ExpenseSeason` (y `Expense.seasons`,
  `ExpenseInput.seasons`), y los dos `kind` nuevos en `HouseEventKind`.
- La API: `members.paymentPlan(houseId, userId)` (`null` si da 404 `payment_plan_not_found`),
  `members.setPaymentPlan(houseId, userId, installments)`, `members.cancelPaymentPlan(houseId,
  userId)` y `houses.paymentPlans(houseId)`. Las temporadas van por `expenses.create` y
  `expenses.update`, que ya existen.
- Lógica pura:
  - `plannedAmountFor(expense, period)`: el previsto de un gasto en un mes (`"YYYY-MM"`), con la
    misma regla que el servidor (la temporada en la que cae el mes, o el del gasto). Las temporadas
    que pasan por enero (`toMonth < fromMonth`) también.
  - `seasonsOverlap(seasons)`: si dos temporadas comparten un mes (para avisar antes de mandarlo).
  - `installmentsTotal(installments)`: la suma de los plazos (para el «Los plazos tienen que sumar
    …» de la pantalla `Plan de pagos`).
- `describeEvent` (N9.1) con los dos `kind` nuevos, **literales**:

  | `kind` | Texto |
  |---|---|
  | `payment_plan_created` | `{actor} puso un plan de pagos a {persona}` |
  | `payment_plan_cancelled` | `{actor} quitó el plan de pagos de {persona}` |

  `{persona}` es el `name` del `data`, como en los demás. Los tests de `describeEvent` ganan un caso
  por cada uno (con actor Ana y `data` `{ name: "Bea", … }`: «Ana puso un plan de pagos a Bea» y
  «Ana quitó el plan de pagos de Bea»).

## Cómo probarlo (contra el servidor)

- El escenario de E15: Ana pone a Bea dos plazos que suman su `dueCents`; Bea pone una parte y Ana
  la confirma → el primer plazo sale `paid`. Otro plan → `ApiError` con `payment_plan_exists`. Bea ve
  el suyo; Carlos no puede ver el de Bea. Ana lo quita → `paymentPlan` da `null`.
- «Luz» con una temporada de mayo a septiembre → `expenses.get` la devuelve, y `plannedAmountFor`
  da lo mismo que el previsto del cargo que genera el servidor para julio y para noviembre.

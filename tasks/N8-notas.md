# Notas de N8 · Núcleo de saldos

Decisiones que la épica **no** da y que son del principal. Lo que sí da, se copia letra por letra.

## 1 · `BalanceOut`, `PersonBalanceOut` y `MonthOut`: los nombres de los tipos del núcleo

La épica dice: «Tipos como `BalanceOut`, `PersonBalanceOut`, `ExpenseStatusOut` y `MonthOut`».

Esos cuatro nombres son los de las **interfaces del servidor** (`../Server/src/modules/balance/`). En
el núcleo los tipos llevan **otro** nombre, como ya pasa con los de las casas, los gastos y los
cargos:

| Servidor | Núcleo | Por qué |
|---|---|---|
| `BalanceOut` | **`Balance`** | el núcleo llama `House` a lo que el servidor llama `HouseOut`, y `Charge` a `ChargeOut` |
| `PersonBalanceOut` | **`PersonBalance`** | ídem |
| `ExpenseStatusOut` | **`ExpenseStatusOut`** | el servidor **no** tiene otro nombre para este (su `interface` es `ExpenseStatusOut`) |
| `MonthOut` | **`Month`** | el servidor llama `MonthOut` a lo que el núcleo llama `Month` |

El tipo `PersonLine` (la línea de saldo de una persona, que el servidor usa para `people` y para el
detalle) se llama así en el núcleo también.

**Lo que hay que decidir**: si el principal quiere los nombres de la épica tal cual
(`BalanceOut`, `PersonBalanceOut`, `MonthOut`), se cambia N8.1 (y su criterio). Con los nombres
actuales, `grep -q 'export interface Balance '` y `grep -q 'export interface Month '` en `core/src/types.ts`
siguen funcionando (son prefijos distintos, así que **no** hay colisión con `BalanceOut`).

## 2 · `PersonPayment`: un tipo **propio**, no `ExpensePayment`

En el detalle de una persona, el servidor devuelve `PaymentOut`, que tiene **6 campos**
(`paymentId`, `expenseId`, `name`, `paidAt`, `amountCents`, `status`) y **no** es el `ExpensePayment`
del núcleo, que tiene **16** (`note`, `isPurchase`, `plannedCents`, `differenceCents`, `payers`,
`charges`, `createdById`, `decidedAt`…).

Así que hay un tipo nuevo: **`PersonPayment`**, con los 6 campos del servidor. La **aportación**, en
cambio, **sí** es la misma: el `ContributionOut` del servidor tiene los **mismos 11 campos** que el
`Contribution` del núcleo, con los mismos nombres y los mismos tipos, así que
`PersonBalance.contributions` es `Contribution[]` y **no** hace falta un `ContributionOut` nuevo.

**Lo que hay que decidir**: nada, si se lee como N8.1.

## 3 · `potReservedCents`, `potFreeCents` y `refundsDue`: el servidor ya los manda

La épica N10 dice que «`Balance` gana `potReservedCents` y `potFreeCents`» y que «`Month` gana
`refundsDue`». Pero el **servidor ya está hecho** (las épicas E12–E14) y **ya manda** esos tres
campos:

- `BalanceOut` tiene `potCents`, `potReservedCents` y `potFreeCents`
  (`../Server/src/modules/balance/service.ts`, líneas 57–72).
- `MonthOut` tiene `refundsDue` (líneas 217–244).

La regla de la épica N8 («tipos campo por campo como el servidor; nada inventado») manda sobre la
lista de N10: si el núcleo los **no** copiase, los tipos del núcleo serían **menos** que los del
servidor, y N8.2/N8.3 no podrían tipar bien las respuestas.

Por eso N8.1 los **copia** (van en `Balance` y en `Month`), y N10 **no** los vuelve a añadir: los
amplía con las rutas de las reservas (`reserves.list`, etc.) y con `members.setSurplus`.

**Ojo**: `refundsDue` sale **vacío** (`[]`) mientras nadie tenga `surplus: "refund"` en la casa, y eso
lo decide `members.setSurplus(houseId, mode)`, que es de **N10**. Por eso los tests de N8.3 y N8.4 lo
comprueban **vacío**.

**Lo que hay que decidir**: nada, si se lee como N8.1. Si el principal prefiere que N8 **no** los
copie (y que los añada N10), hay que avisar a N10 de que los añada también (su brief dice que los
añade).

## 4 · La lógica pura: `balanceOf` y `pendingOf`

La épica N8 **no nombra ninguna** función pura (a diferencia de N5, N6 y N7). Lo que sí dice es que
`cdc-nucleo` pide la lógica pura en su propio fichero, con sus tests, sin red.

Se han puesto **dos**, en `core/src/balances.ts`:

- `balanceOf(persona)` → `chargedCents − contributedCents − paidOutOfPocketCents + refundedCents` (la
  cuenta del servidor, regla 8). **Positivo = debe**, **negativo = está a favor**.
- `pendingOf(persona)` → `persona.pendingCents` tal cual (lo pendiente ya viene en la respuesta).

**Lo que hay que decidir**: si el principal quiere **más** lógica pura en N8 (por ejemplo, una función
que reparta lo que ha puesto una persona entre sus partes, como el `repartirPartes` del servidor), hay
que **nombrarla** en las notas: sería una subtarea más.

## 5 · El escenario: los gastos se **desactivan** y por qué

La decisión la tomó el servidor (el punto 9 de `../Server/tasks/E8-notas.md`) y **manda**: con los
gastos activos, las rutas de saldos generan también los cargos del mes en curso y las cifras del
escenario cambiarían según el día que se corra el test. Por eso, en el paso 4, los tres gastos se
**desactivan** (`expenses.update(houseId, id, { active: false })`).

Los cargos ya creados **no se mueven** al desactivar el gasto (regla 5 del servidor).

**Lo que hay que decidir**: nada.

## 6 · El escenario: la limpieza es `assigned`, no `variable`

También del servidor (el punto 2 de `../Server/tasks/E8-notas.md`): el `ROADMAP.md` dice «Bea compra
limpieza por 30 € (**variable, partes iguales**)», pero en «Piso Gràcia» los variables se reparten
**por ingresos**, así que una compra `variable` de 3000 saldría **1500 / 750 / 750**, y el «20 € a
favor» del `ROADMAP.md` solo sale con un reparto **a partes iguales** (**1000 / 1000 / 1000**).

La API **no** permite repartir a partes iguales un gasto `variable` en una casa con
`variableSplit: "income"`. Así que la compra va como `category: "assigned"` con pesos 1:1:1.

**Lo que hay que decidir**: nada.

## 7 · El escenario: las cifras del resumen del mes

En el escenario, `contributedCents` sale **0** en los dos meses, y eso es lo correcto: el resumen cuenta
las aportaciones confirmadas **creadas** ese mes, y las del escenario se crean **hoy** (la API no deja
poner la fecha de creación). El servidor tampoco puede hacerlo (su test adjusts las fechas en la base
de datos, algo que el núcleo **no** puede hacer).

Las cifras que sí dependen del mes son `chargedCents` (los cargos del mes), `paidCents` (los pagos
**confirmados** con `paidAt` en ese mes) y `unpaidChargesCents` (los cargos del mes sin cubrir):

| Mes | `chargedCents` | `contributedCents` | `paidCents` | `unpaidChargesCents` |
|---|---|---|---|---|
| `"2026-01"` | 65600 | 0 | 60000 | 4000 |
| `"2026-03"` | 8600 | 0 | 7800 | 4000 |

El desglose (para que se vea de dónde sale cada número):

| Mes | `chargedCents` |
|---|---|
| `"2026-01"` | el IBI (**60000**) + el Internet de enero (**4000**) + los gatos de enero (**1600**) |
| `"2026-03"` | el Internet de marzo (**4000**) + los gatos de marzo (**1600**) + la limpieza (**3000**) |

**Los cargos de los gatos valen 1600, no 1500**: cuando el pago del saco (4800) los cubre, cada cargo
pasa a `paid` con el importe **real** que le toca del pago (4800 repartidos entre tres cargos de 1500
previstos), y el previsto se guarda aparte en `plannedAmountCents`. Por eso el estado de los gastos
dice `plannedCents` **4500** (los 1500 previstos de los tres meses) y `paidCents` **4800** (el saco).

**Lo que falta** (`unpaidChargesCents`) son los cargos **de ese mes** que no cubre ningún pago: en
enero y en marzo, el cargo de Internet (**4000**). El de los gatos no falta en ninguno de los dos: lo
cubre el saco.

**Lo que hay que decidir**: nada, si se lee como N8.4. Si el principal quiere comprobar el
`contributedCents` con un importe **dentro** de marzo, no se puede desde el núcleo (la fecha de
creación la pone el servidor).

## 8 · Un cargo pagado cambia de importe y de reparto

Cuando un cargo se paga, el servidor lo pasa a `paid` con el **importe real** (lo que se pagó de
verdad, no lo previsto) y **vuelve a repartir sus partes con ese importe**. En el escenario, el saco
paga **4800** por tres cargos de **1500** (4500 previstos): las partes quedan congeladas con los
pesos que tenía (Ana 1, Carlos 2) sobre el importe real.

Por eso en el detalle de Ana su parte del IBI es **20000** (no 22500) y el total cargado de Ana es
**22599** y no una cifra redonda. **Lo que hay que decidir**: nada; es lo que hace el servidor y lo
que comprueba su test.

## 9 · El README: `## Las funciones del cliente`

La épica N8 dice: «`core/README.md` con la lista de **todas** las funciones del cliente agrupadas como
en la app (cuenta, casas, gastos, cargos, bote y pagos, cuenta personal, saldos), cada una con su
ruta del servidor: es lo que usará el frontend».

La lista de la épica no menciona ni la **recuperación de la cuenta** ni los **miembros**, que también
son funciones del cliente. N8.5 las incluye, en **nueve** grupos:

1. La cuenta (`auth` y `me`)
2. Recuperar la cuenta (`recovery`)
3. Las casas (`houses`)
4. Los miembros (`members`)
5. Los gastos (`expenses`)
6. Los cargos (`charges`)
7. El bote, los pagos y las compras (`contributions`, `payments`, `purchases`)
8. La cuenta personal (`contacts` y `debts`)
9. Los saldos (`balances`)

**Lo que hay que decidir**: si el principal prefiere **exactamente** los siete grupos de la épica (y
que «recuperar la cuenta» y «los miembros» se metan en otros), se dice y se cambia N8.5 (su criterio
comprueba el título `^## Las funciones del cliente$` y los nombres, no el número de grupos).

## 10 · Lo que **no** entra en N8 (es de otras épicas)

- La **cuota** del mes (`GET /houses/:houseId/quota`) y `houses.quota(...)`: **N10**.
- `members.setSurplus(houseId, mode)` y `Member.surplus` («Quiere que se lo devuelvan»): **N10**.
- Las **devoluciones de la casa** (`GET/POST /houses/:houseId/refunds`): **N10**.
- Las **reservas** del bote (`reserves.*`): **N10**.
- No pagar un cargo (`skip`/`unskip`), aplazarlo (`postpone`/`unpostpone`) y corregir el nombre de lo
  pagado: **N10**.
- Los **responsables** de un gasto y las **variables con margen**: **N10**.
- El **historial**, los avisos por Telegram y las invitaciones con código: **N9**.

## Respuestas del principal

- **1–10**: aceptadas tal como están (06/12/2026). Los nombres del núcleo (`Balance`,
  `PersonBalance`, `Month`) siguen la costumbre de `House` y `Charge`; N8.1 copia ya
  `potReservedCents`, `potFreeCents` y `refundsDue` y N10 no los vuelve a añadir; y las cifras del
  escenario son las de `../Server/tests/escenario_test.ts` (si alguna no cuadra con el servidor
  real, manda el servidor y se cuenta en el informe). El README va en nueve grupos.

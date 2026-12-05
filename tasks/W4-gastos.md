---
id: W4
titulo: Núcleo de gastos: catálogo de la casa y reparto asignado
estado: pendiente
quien: flash
depende: W3
intentos: 0
reintentos: 3
criterio: make check && make test && grep -q 'export interface Expense ' core/src/types.ts && grep -q 'setAllocations' core/src/expenses.ts && grep -q 'el reparto asignado da los porcentajes' core/tests/expenses_test.ts && grep -q 'un member no puede crear gastos' core/tests/expenses_test.ts
---

# Núcleo de gastos

## Objetivo

Las peticiones del catálogo de gastos de una casa en el núcleo, probadas contra el servidor real.

## Contexto

- Servidor: `../Server/src/modules/expenses/routes.ts` (forma en `expenseOut`, esquemas Zod de
  crear, cambiar y repartir), reglas en `../Server/README.md` («Gastos»).
- Ver los gastos puede cualquiera de la casa; crear, cambiar, borrar y repartir, `editor` o
  `admin`. Solo los `assigned` llevan reparto.

## Ficheros

`core/src/types.ts`, `core/src/expenses.ts` (nuevo), `core/src/client.ts`, `core/mod.ts`,
`core/tests/expenses_test.ts` (nuevo).

## Contrato

```ts
// Client gana:
readonly expenses: ExpensesApi;

export interface ExpenseInput {
  category: Category; name: string; amountCents: number; frequency: Frequency; startPeriod: string;
  allocations?: { userId: string; weight: number }[];
}
export interface ExpensesApi {
  list(houseId: string, filter?: { category?: Category; active?: boolean }): Promise<Expense[]>; // GET (query ?category= y ?active=)
  get(houseId: string, expenseId: string): Promise<Expense>;
  create(houseId: string, input: ExpenseInput): Promise<Expense>;
  update(houseId: string, expenseId: string, patch: { name?: string; amountCents?: number; frequency?: Frequency; startPeriod?: string; active?: boolean }): Promise<Expense>;
  remove(houseId: string, expenseId: string): Promise<void>;
  setAllocations(houseId: string, expenseId: string, allocations: { userId: string; weight: number }[]): Promise<Expense>; // PUT .../allocations
}
```

`Expense`, `Allocation`, `Category` (`"fixed" | "variable" | "assigned"`) y `Frequency` en
`core/src/types.ts`, campo por campo como el servidor (`expenseOut`).

## Requisitos

1. El filtro `active` va en la query como `"true"`/`"false"`; lo que no viene no se manda.
2. Ids en la URL con `encodeURIComponent`.

## Verificación

Tests (`expenses_test.ts`), con Ana (admin), Bea (editor) y Carlos (member):

- `crear, cambiar y borrar un gasto`: Bea crea un `fixed` (IBI, 60000, `yearly`, el periodo de
  hoy con `periodOf`); `update` del importe; `remove` → `get` da 404 `expense_not_found`.
- `filtrar la lista`: un `fixed` y un `variable` desactivado → `list(casa, { category: "fixed" })`
  solo trae el fijo; `list(casa, { active: false })` solo el desactivado.
- `el reparto asignado da los porcentajes`: arena de gato `assigned` con Ana peso 1 y Bea peso 2 →
  porcentajes 33,33 y 66,67; `setAllocations` solo con Carlos → un único reparto al 100 %.
- `un member no puede crear gastos`: Carlos → 403 `forbidden`.
- `en el reparto solo gente de la casa`: con el id de alguien de fuera → 409
  `allocation_not_member`.

## Fuera de alcance

- Cargos, pagos y saldos (llegan con las etapas 5–7 del servidor).

## Informe

Ficheros tocados, los tipos nuevos con la función del servidor de la que sale cada uno, y la salida
final de `make test`.

## Revisión (MiniMax‑M3)

- [ ] Cada función usa el método, la ruta, la query y los nombres de campo del servidor.
- [ ] `Expense` coincide campo por campo con `expenseOut`.
- [ ] Los tests van contra el servidor real y cubren permisos y reparto.

---
id: UI2.2
titulo: Núcleo: cada gasto guarda cómo se reparte y el reparto lo respeta
estado: pendiente
quien: flash
padre: UI2
depende: UI2.1
intentos: 0
reintentos: 3
criterio: make check && make test && test -f core/tests/local_gasto_split_test.ts && grep -qF 'split: ExpenseSplit;' core/src/types.ts && grep -qF 'split: ExpenseSplit;' core/src/local/expenses.ts && grep -q 'cada gasto guarda como se reparte' core/tests/local_gasto_split_test.ts && grep -q 'el reparto del gasto manda sobre el de la casa' core/tests/local_gasto_split_test.ts && grep -q 'los gastos asignados siempre se reparten por porcentajes' core/tests/local_gasto_split_test.ts
---

# El reparto de cada gasto

## Objetivo

Que cada gasto **guarde cómo se reparte** (`split`) y que el reparto de sus cargos lo **respete**:

- `Expense` (en `core/src/types.ts`) gana **`split: ExpenseSplit`**: `"income"` o `"shares"`.
- `HouseExpense` (en `core/src/local/expenses.ts`) gana **`split: ExpenseSplit`** y `expenseOut` lo
  devuelve.
- Los **ingresos** (los `assigned`) **siempre** se reparten por **porcentajes** (`"shares"`): llevan
  sus propios pesos.
- El reparto de los cargos de un gasto usa **el `split` del gasto**, no el de la casa.

## Contexto

- **Skills que hay que leer antes de tocar nada**:
  - `.opencode/skills/cdc-nucleo/SKILL.md` — las reglas del núcleo (TypeScript puro, sin DOM, sin
    `console`; nada de dependencias nuevas).
  - `.opencode/skills/cdc-nucleo-tests/SKILL.md` — cómo se escriben los tests del núcleo.
  - `.opencode/skills/cdc-dinero/SKILL.md` — el dinero: **céntimos enteros** y las cifras de los
    tests **escritas a mano**.
- **La épica UI2** (`tasks/UI2-gastos-y-el-mes.md`), sección «El reparto de cada gasto (decisión del
  principal, 11/12/2026)»:
  - «Cada gasto nuevo viene con el reparto de la casa para su tipo (`fixedSplit` o `variableSplit`) y
    se puede cambiar en el propio gasto».
  - «Va al núcleo como `split` de `expenses.create`/`update`».
- **Lo que ya existe** (míralo antes de escribir):
  - `core/src/types.ts`: el tipo **`ExpenseSplit`** (líneas 143–146: `"income" | "shares"`) y la
    interfaz **`Expense`** (líneas 107–141). `ExpenseSplit` **ya existe**: **no se toca**.
  - `core/src/local/expenses.ts`: la interfaz **`HouseExpense`** (líneas 69–98), la función
    **`expenseOut(expense, houseState, correctionState?)`** (línea 164), la función
    **`creaGasto(estado, evento, houseState)`** (línea 273) y la función
    **`cambiaGasto(estado, evento, houseState)`** (línea 357).
  - `core/src/local/client.ts`: **`LocalExpensesApi`** (líneas 494–543): `create` **ya** acepta
    `split?: ExpenseSplit` y `update` **ya** acepta `split?: ExpenseSplit`. La función privada
    **`splitDe(casa, category, split?)`** (línea 3727) ya devuelve el reparto por defecto de la casa
    si no viene otro (`"shares"` para los `assigned`).
  - `core/src/local/charges.ts`: la función privada **`modoDe(houseState, categoria)`** (línea 523) y
    la función privada **`pesosDe(gasto, houseState, ingresos)`** (línea 499).
  - `core/src/local/domain/charge-weights.ts`: **`chargeWeights(category, mode, members,
    allocations, responsibles?, shares?)`** (línea 80).
  - `core/tests/local_previsto_test.ts`: **el modelo** de los tests del `LocalClient` (con
    `createMemoryStore`, `createPerson`, `guardaLaIdentidad`, `pasaElLibro` y el reloj fijo
    `AHORA = new Date("2026-03-15T12:00:00Z").getTime()`).
- **Lo que hizo UI2.1** (de lo que esta subtarea **depende**): `HouseState` ya tiene
  `shares: HouseShare[] | null` y `pesosDe` **ya** le pasa `houseState.shares` a `chargeWeights`.
- **Ojo**: `core/src/local/client.ts` es **un solo fichero grande**: todo va en el mismo fichero.

## Ficheros

- `core/src/types.ts` — **se toca**: `Expense` gana `split`.
- `core/src/local/expenses.ts` — **se toca**: `HouseExpense` gana `split`, `expenseOut` lo devuelve,
  y `creaGasto` / `cambiaGasto` lo leen del suceso.
- `core/src/local/charges.ts` — **se toca**: el reparto de los cargos usa el `split` del gasto.
- `core/tests/local_gasto_split_test.ts` — **nuevo**: los tests.

**No** se tocan: `core/src/local/client.ts` (el `split` ya se manda en `create` y en `update`),
`core/src/local/domain/*`, `core/README.md` (es de **UI2.14**), ni nada de `app/`.

## Contrato

### En `core/src/types.ts` (se toca)

La interfaz `Expense` **gana un campo**, después de `allocations`:

```ts
  /**
   * Cómo se reparte este gasto: por ingresos (`"income"`) o por porcentajes
   * (`"shares"`).
   *
   * Los gastos `assigned` llevan su propio reparto (sus pesos), así que el
   * suyo sale siempre `"shares"`.
   */
  split: ExpenseSplit;
```

**`ExpenseSplit`** **no se toca** (ya está, líneas 143–146).

### En `core/src/local/expenses.ts` (se toca)

**1. `HouseExpense` gana un campo** (después de `allocations`):

```ts
  /**
   * Cómo se reparte este gasto: por ingresos (`"income"`) o por porcentajes
   * (`"shares"`).
   */
  split: ExpenseSplit;
```

- Hay que **importar** `ExpenseSplit` de `"../types.ts"` (hoy el fichero importa `ExpenseCategory`,
  `ExpenseFrequency` y otros **propios**; `ExpenseSplit` **no** está).

**2. `creaGasto` lee el `split` del suceso** (`expense_created`, `data.split`):

- Si `data.split` es **`"income"`** o **`"shares"`**: ese es el `split` del gasto.
- Si `data.split` **no** viene (un libro viejo, o un gasto creado antes de esto): el `split` es el
  **de la casa** para su categoría: el de `fixedSplit` si el gasto es `fixed`, el de `variableSplit`
  si es `variable` y `"shares"` si es `assigned`. (Es lo mismo que hace `splitDe` en el cliente, pero
  **en el reductor**, que es donde no se puede perder.)
- Si `data.split` viene y **no** vale (`"income"` ni `"shares"`): un rechazo con el `code`
  **`validation`**.

**3. `cambiaGasto` lee el `split` del suceso** (`expense_updated`, `data.split`):

- Si `data.split` **no** viene: el gasto **se queda** con el que tenía (`actual.split`).
- Si viene y **no** vale: un rechazo con el `code` **`validation`**.

**4. `expenseOut` devuelve el `split`** del gasto, junto a los otros campos:

```ts
    split: expense.split,
```

### En `core/src/local/charges.ts` (se toca)

**El reparto de los cargos de un gasto usa el `split` del gasto**, no el modo de la casa:

- La función privada **`modoDe(houseState, categoria)`** **cambia de firma** para que use el gasto:
  pasa a ser **`modoDe(gasto: HouseExpense, houseState: HouseState)`** y devuelve:

  ```ts
  function modoDe(gasto: HouseExpense, houseState: HouseState): "income" | "shares" {
    // Los gastos asignados llevan su propio reparto (sus pesos): por
    // porcentajes, siempre.
    if (gasto.category === "assigned") return "shares";
    // El reparto del gasto manda sobre el de la casa.
    if (gasto.split === "income") return "income";
    if (gasto.split === "shares") return "shares";
    // Un gasto sin `split` (un libro viejo) usa el de la casa para su categoría.
    return gasto.category === "fixed" ? houseState.fixedSplit : houseState.variableSplit;
  }
  ```

- Y `pesosDe` la llama así: `modoDe(gasto, houseState)`.
- **`HouseExpense`** hay que importarlo en `core/src/local/charges.ts` (ya se importa, línea 28:
  `import { type ExpenseState, type HouseExpense } from "./expenses.ts";`).
- **Nada más** de este fichero se toca (los porcentajes de la casa **ya** los pasa `UI2.1`).

### Los `code` de error (los **nuevos** de esta subtarea)

| `code` | `status` | Mensaje |
|---|---|---|
| `validation` | 422 | `Datos no válidos` |

(El `validation` **ya existe** en las tablas `ERRORES` y `RECHAZOS` de
`core/src/local/client.ts`: **no se añade nada**.)

## Requisitos

1. `Expense` (en `core/src/types.ts`) tiene **`split: ExpenseSplit`** (obligatorio, no opcional).
2. `HouseExpense` (en `core/src/local/expenses.ts`) tiene **`split: ExpenseSplit`**, y `expenseOut`
   lo devuelve.
3. `creaGasto` lee `data.split`: `"income"` o `"shares"`; si no viene, el de la casa para su
   categoría; si viene y no vale, un rechazo con `validation`.
4. `cambiaGasto` lee `data.split`: si no viene, el gasto se queda con el que tenía; si viene y no
   vale, un rechazo con `validation`.
5. El reparto de los cargos de un gasto usa **el `split` del gasto**: con `split: "income"` el cargo
   se reparte **por ingresos** aunque la casa esté en `"shares"`, y al revés.
6. Los gastos **`assigned`** se reparten **siempre por porcentajes** (`"shares"`), aunque su `split`
   diga otra cosa (su `split` **siempre** sale `"shares"`).
7. `expenses.create` y `expenses.update` del `LocalClient` **no cambian de firma** (ya aceptan
   `split`): **no se tocan**.
8. **Solo se añade**: no se quita nada de los tipos ni se cambia ninguna función pública del núcleo.
9. Sin dependencias nuevas: `deno.json` y `deno.lock` **no se tocan**.
10. Los comentarios del código están en **castellano** y explican el porqué.

## Verificación

Tests (`core/tests/local_gasto_split_test.ts`), **sin servidor** y **sin red** (solo el libro en
memoria), con los **nombres literales** (sin tildes ni eñes).

**El reloj**: `AHORA = new Date("2026-03-15T12:00:00Z").getTime()`.

**El patrón**: copia el de `core/tests/local_previsto_test.ts`: `createMemoryStore()`,
`createPerson()`, `guardaLaIdentidad(store, persona)`, `pasaElLibro(desde, hacia, houseId)` y
`createLocalClient({ store, now: () => AHORA })`. **Cada test monta su propia casa**.

### `cada gasto guarda como se reparte`

- Ana (admin y tesorera) y Bea (editor) en la casa «Piso».
- **Un gasto fijo** (el reparto por defecto de la casa es `"shares"`):
  `await clientAna.expenses.create(house.id, { category: "fixed", name: "Luz", amountCents: 9000,
  frequency: "monthly", startPeriod: "2026-03" })` sale con **`split`** **`"shares"`**.
- **Un gasto variable**: sale con **`split`** **`"shares"`** también.
- **Un gasto con el reparto cambiado**:
  `await clientAna.expenses.create(house.id, { category: "fixed", name: "Agua", amountCents: 3000,
  frequency: "monthly", startPeriod: "2026-03", split: "income" })` sale con **`split`** **`"income"`**.
- **Cambiar el reparto de un gasto**:
  `await clientAna.expenses.update(house.id, agua.id, { split: "shares" })` sale con **`split`**
  **`"shares"`**.
- Y `await clientAna.expenses.get(house.id, agua.id)` sale con el **mismo** `split` (**"shares"**):
  está en el libro, no solo en la respuesta.
- Y el **otro dispositivo** (Bea, con el libro pasado con `pasaElLibro`) ve el mismo `split`:
  `await clientBea.expenses.get(house.id, agua.id)` sale con **`split`** **`"shares"`**.

### `el reparto del gasto manda sobre el de la casa`

- Ana y Bea en la casa, con la casa en reparto **por porcentajes** (el de por defecto) y **con los
  ingresos de Ana** (`await clientAna.members.setIncome(house.id, { works: true, monthlyIncomeCents:
  120000 })`).
- Ana crea un gasto `fixed` «Luz» de **`9000`**, `monthly`, `startPeriod: "2026-03"`, con
  **`split: "income"`**.
- El cargo de `"2026-03"` sale con `amountCents` **`9000`** y sus partes: Ana **`9000`** y Bea
  **`0`** (solo Ana tiene ingresos: ella se lleva todo).
- Y **el mismo gasto con el reparto de la casa** (sin `split`, o con `split: "shares"`): el cargo sale
  repartido a partes iguales: Ana **`4500`** y Bea **`4500`**.
- **Un gasto variable con `split: "income"` en una casa en `"shares"`**: también sale por ingresos.

### `los gastos asignados siempre se reparten por porcentajes`

- Ana crea un gasto `assigned` «Reparto» de **`9000`**, con `allocations: [{ userId:
  ana.personId, weight: 1 }, { userId: bea.personId, weight: 1 }]`, `frequency: "monthly"`,
  `startPeriod: "2026-03"`.
- El gasto sale con **`split`** **`"shares"`** (aunque se le mande `split: "income"`: los
  `assigned` **siempre** por porcentajes).
- Y el cargo de `"2026-03"` sale con `amountCents` **`9000`** y sus partes: Ana **`4500`** y Bea
  **`4500`** (9000 entre dos con peso 1 y 1: son exactos, así que no hay resto que repartir).

**El criterio entero** (`make check && make test && test -f … && …`) tiene que salir con **0**.

## Fuera de alcance

- **La pantalla de porcentajes y la de «Editar la casa»**: son de **UI2.4**.
- **La fila «Responsables y reparto» de los gastos**: es parte de **UI2.5** (la pantalla de «Nuevo
  gasto»).
- **`core/README.md`**: lo actualiza **UI2.14**.
- **Los tipos de la casa** (`ownOnly`, `shares`): son de **UI2.1**.

## Informe

Los ficheros tocados, la salida final de `make check` y de `make test` (tests y resumen), y si
`deno fmt` ha tocado algo.

## Revisión (MiniMax‑M3)

- [ ] `Expense` y `HouseExpense` tienen **`split: ExpenseSplit`** (obligatorio), y `expenseOut` lo
      devuelve.
- [ ] `creaGasto` y `cambiaGasto` leen el `split` del suceso, con el **de la casa** de defecto y un
      rechazo `validation` si el valor no vale.
- [ ] El reparto de los cargos usa **el `split` del gasto**, no el de la casa (9000 / 0 en el caso
      por ingresos del brief, 4500 / 4500 a partes iguales en el otro).
- [ ] Los `assigned` **siempre** salen con `split` **`"shares"`** y se reparten por sus pesos.
- [ ] `core/src/local/client.ts` **no se ha tocado**: `create` y `update` ya mandaban el `split`.
- [ ] El test tiene los **tres** nombres literales del brief y las cifras están **escritas a mano**.
- [ ] No se ha quitado nada: ni tipos, ni firmas de funciones públicas.

# Notas de la épica UI2 · Los gastos y el mes

Para el principal. No son decisiones: son huecos que la épica deja abiertos y que **no se
inventan** en las subtareas.

## Lo que el núcleo hace y la épica no cuenta (lo tiene que decidir el principal)

1. **El precio sugerido** (`64-precio-sugerido.js`) dice «La última vez costó 16,00 € por mes.
   ¿Lo cambias?». El `LocalClient` **no tiene** ninguna función que diga «lo que costó la última
   vez»: `Expense.suggestedAmountCents` existe en `core/src/types.ts`, pero `expenseOut` (en
   `core/src/local/expenses.ts`) **siempre devuelve `null`** (la línea 215). El aviso de la pantalla
   sale de ahí, así que hace falta una función del núcleo (o un dato más) para que el aviso sea
   verdad. **Mientras tanto, la pantalla se hace con el dato del núcleo tal y como sale**: si
   `suggestedAmountCents` es `null`, no se pinta el aviso ni el botón «Poner 16,00 €».
   - La subtarea **UI2.11** (el precio sugerido) **no inventa** el cálculo de «lo que costó la última
     vez»: pinta el aviso solo si el núcleo da `suggestedAmountCents`, y el botón pone ese importe.
   - Lo que falta de verdad (el cálculo) va **al notes**: es una subtarea de núcleo que el
     principal tiene que decidir.

2. **El plan de pagos** (`65-plan-de-pagos.js`): la pantalla «Plan de pagos» la pone **un admin**
   para **otra persona** de la casa. El núcleo tiene `members.setPaymentPlan(houseId, userId,
   installments)` y `members.paymentPlan(houseId, userId)`: eso da. Lo que **no** da el núcleo es
   **el importe que tiene que poner esa persona** («Bea tiene 90,00 € por poner en el bote»): sale
   de `quota.get(houseId, period)` (la cuota del mes) o de `balances.person(...)`. La subtarea
   **UI2.12** usa `quota.get` y **no** recalcula nada.
   - El texto del prototipo es «Bea tiene 90,00 € por poner en el bote.»: sale de la cuota de esa
     persona (`dueCents`). Con `dueCents` a **0** la pantalla **no** se pinta (no hay nada que
     repartir en plazos) y se dice en el informe.

3. **«Te han añadido»** (`42-lista-de-gastos.js`): el aviso dice «Ana te ha añadido a «Piso Gràcia».».
   En local, quien añade a alguien (`members.addByPersonCode`) es quien **está en el otro
   dispositivo**: el otro dispositivo **no se entera** hasta que sincroniza (es de **UI4**). La
   subtarea **UI2.13** **no puede** detectar el momento en que te han añadido (no hay evento de
   «te han añadido» en local). Lo que sí puede hacer: cuando la app entra y la casa en la que está
   **no** era la que tenía guardada, enseñar el aviso con el nombre de quien la creó (el admin) y
   el nombre de la casa. El texto literal del aviso es el del prototipo.

4. **La lista de gastos y el filtro por tipo** (`42-lista-de-gastos.js`): el selector de arriba
   («Todos · Fijos · Variables · Puntuales») filtra la lista. El núcleo tiene `expenses.list(houseId,
   { category, active })`: `category` filtra por **uno**, no por «todos». La pantalla usa
   `expenses.list(houseId)` y filtra **en la interfaz** por la categoría (es un filtro de **vista**,
   no un cálculo de dinero: permitido por `tasks/UI-diseno.md`).

5. **«Cada uno ve solo lo suyo» y el reparto por ingresos**: la opción `ownOnly` **ya está** en el
   núcleo (L5.14) y filtra los cargos, los pagos, las aportaciones y los saldos. Lo que **no**
   hace el filtro es los **gastos** (`expenses.list` / `expenses.get`): el catálogo de gastos de la
   casa se ve siempre. La épica dice «cada pantalla enseña lo que le da el núcleo (que ya
   filtra)»: como el catálogo no se filtra, la lista de gastos **se ve entera** con `ownOnly`
   encendido. Si el principal quiere que con `ownOnly` solo se vean los gastos de uno, hace falta
   otra subtarea de núcleo.

6. **El texto de `reparto.shares.opcion` («Por porcentajes») y `reparto.income.opcion`
   («Equitativo (por ingresos)»)** ya están en `app/src/i18n/es.ts` (y en `ca.ts` y `en.ts`): la
   fila «Responsables y reparto» de los gastos los usa tal cual.

7. **Los errores de la interfaz**: `error(e)` (de `app/src/i18n/index.tsx`) busca `error.<code>` en
   `es.ts`; si no está, enseña el mensaje del núcleo. **Las subtareas no añaden claves `error.*`
   nuevas**: si el `code` del núcleo no tiene texto, se enseña su mensaje (que es lo que manda
   `tasks/UI-diseno.md`).

8. **Los meses y las fechas**: el núcleo tiene `periodOf`, `addMonths` y `parsePeriod` en
   `core/src/period.ts`, y `formatCents`/`parseEuros` en `core/src/money.ts`. **Los importes se
   escriben en euros** («12,5», «1.234,56») y **van al núcleo en céntimos enteros**
   (`parseEuros` → `amountCents`). Los meses se teach **en minúscula con «de» y el año**
   («diciembre de 2026»): el núcleo **no** tiene un formateador de meses en castellano, así que la
   interfaz lo hace con `Intl.DateTimeFormat` en el idioma de la pasada.

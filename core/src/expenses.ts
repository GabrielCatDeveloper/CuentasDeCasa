import type { Http } from "./http.ts";
import type { Category, Expense, Frequency } from "./types.ts";

/** Los datos con los que se crea un gasto. */
export interface ExpenseInput {
  category: Category;
  name: string;
  amountCents: number;
  frequency: Frequency;
  startPeriod: string;
  /** El reparto: solo lo llevan los gastos `assigned` y lo necesitan. */
  allocations?: { userId: string; weight: number }[];
}

export interface ExpensesApi {
  /** GET /houses/:houseId/expenses — los gastos de la casa (con filtro). */
  list(houseId: string, filter?: { category?: Category; active?: boolean }): Promise<Expense[]>;
  /** GET /houses/:houseId/expenses/:expenseId — un gasto. */
  get(houseId: string, expenseId: string): Promise<Expense>;
  /** POST /houses/:houseId/expenses — crea un gasto (201). */
  create(houseId: string, input: ExpenseInput): Promise<Expense>;
  /** PATCH /houses/:houseId/expenses/:expenseId — cambia un gasto. */
  update(
    houseId: string,
    expenseId: string,
    patch: {
      name?: string;
      amountCents?: number;
      frequency?: Frequency;
      startPeriod?: string;
      active?: boolean;
    },
  ): Promise<Expense>;
  /** DELETE /houses/:houseId/expenses/:expenseId — borra un gasto (204). */
  remove(houseId: string, expenseId: string): Promise<void>;
  /** PUT /houses/:houseId/expenses/:expenseId/allocations — cambia el reparto. */
  setAllocations(
    houseId: string,
    expenseId: string,
    allocations: { userId: string; weight: number }[],
  ): Promise<Expense>;
}

/**
 * El catálogo de gastos de una casa: los conceptos que se gastan y, en los
 * `assigned`, quién paga qué parte.
 *
 * Ver los gastos puede cualquiera de la casa; crearlos, cambiarlos, borrarlos
 * y repartir los es de los `editor` y los `admin`.
 */
export function expensesApi(http: Http): ExpensesApi {
  const base = (houseId: string) => `/houses/${encodeURIComponent(houseId)}/expenses`;
  const gasto = (houseId: string, expenseId: string) =>
    `${base(houseId)}/${encodeURIComponent(expenseId)}`;
  return {
    // El filtro que no viene no se manda: el servidor lo toma como "todos".
    list: (houseId, filter = {}) =>
      http.request<Expense[]>("GET", base(houseId), {
        query: { category: filter.category, active: filter.active },
      }),
    get: (houseId, expenseId) => http.request<Expense>("GET", gasto(houseId, expenseId)),
    create: (houseId, input) => http.request<Expense>("POST", base(houseId), { body: input }),
    update: (houseId, expenseId, patch) =>
      http.request<Expense>("PATCH", gasto(houseId, expenseId), { body: patch }),
    remove: async (houseId, expenseId) => {
      // El 204 no tiene cuerpo: `Http` devuelve undefined.
      await http.request<void>("DELETE", gasto(houseId, expenseId));
    },
    // El reparto se sustituye entero: el servidor guarda la lista que va.
    setAllocations: (houseId, expenseId, allocations) =>
      http.request<Expense>("PUT", `${gasto(houseId, expenseId)}/allocations`, {
        body: { allocations },
      }),
  };
}

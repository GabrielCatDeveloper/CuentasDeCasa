import type { Http } from "./http.ts";
import type { Debt, DebtInput, DebtStatus } from "./types.ts";

/**
 * Lo que queda por pagar de una deuda: el importe menos la suma de sus
 * devoluciones **confirmadas**. Las devoluciones `pending` y `rejected` no
 * descuentan (todavía se pueden rechazar).
 */
export function remaining(debt: Debt): number {
  let repaid = 0;
  // Solo lo confirmado descuenta: lo pendiente todavía se puede rechazar.
  for (const devolucion of debt.repayments) {
    if (devolucion.status === "confirmed") repaid += devolucion.amountCents;
  }
  return debt.amountCents - repaid;
}

/**
 * El resumen de un conjunto de deudas: lo que te deben y lo que debes en
 * total. Solo cuentan las deudas **abiertas** (`status: "open"`): ni las
 * pendientes de aceptar, ni las saldadas, ni las rechazadas.
 *
 * La dirección de cada deuda es la de `debt.direction`: `"owes_me"` suma a
 * `owedToMe` y `"i_owe"` suma a `iOwe`.
 */
export function summary(
  debts: Debt[],
): { owedToMe: number; iOwe: number } {
  // Se trabaja sobre una copia: las deudas que llegan no se tocan.
  const copia = [...debts];
  let owedToMe = 0;
  let iOwe = 0;
  for (const deuda of copia) {
    // Las que no están abiertas no cuentan para nada.
    if (deuda.status !== "open") continue;
    // De cada deuda cuenta lo que queda, no el importe entero.
    const queda = remaining(deuda);
    if (deuda.direction === "owes_me") owedToMe += queda;
    else iOwe += queda;
  }
  return { owedToMe, iOwe };
}

export interface DebtsApi {
  /** GET /me/debts — las deudas de la cuenta personal (con filtro). */
  list(
    filter?: { status?: DebtStatus; contactId?: string; userId?: string },
  ): Promise<Debt[]>;
  /** GET /me/debts/:debtId — una deuda. */
  get(debtId: string): Promise<Debt>;
  /** POST /me/debts — apunta una deuda (201). */
  create(input: DebtInput): Promise<Debt>;
  /** POST /me/debts/:debtId/accept — la acepta la otra parte (200). */
  accept(debtId: string): Promise<Debt>;
  /** POST /me/debts/:debtId/reject — la rechaza la otra parte (200). */
  reject(debtId: string): Promise<Debt>;
  /** DELETE /me/debts/:debtId — borra la deuda (204). */
  remove(debtId: string): Promise<void>;
  /** POST /me/debts/:debtId/repayments — registra una devolución (201). */
  repay(
    debtId: string,
    input: { amountCents: number; paidAt: string; note?: string },
  ): Promise<Debt>;
  /** POST /me/debts/:debtId/repayments/:repaymentId/confirm — la confirma el acreedor (200). */
  confirmRepayment(debtId: string, repaymentId: string): Promise<Debt>;
  /** POST /me/debts/:debtId/repayments/:repaymentId/reject — la rechaza el acreedor (200). */
  rejectRepayment(debtId: string, repaymentId: string): Promise<Debt>;
}

/**
 * Las deudas de la cuenta personal: lo que una persona debe o le deben.
 *
 * Son privadas: solo las ven las dos partes de la deuda. Con otra persona la
 * deuda nace pendiente de que la acepte; con un contacto, que no puede
 * aceptarla, nace abierta.
 */
export function debtsApi(http: Http): DebtsApi {
  const base = "/me/debts";
  // El id va en la URL, así que va escapado: un id con caracteres raros no
  // puede romper la ruta.
  const deuda = (debtId: string) => `${base}/${encodeURIComponent(debtId)}`;
  // Una devolución cuelga de su deuda: los dos ids van escapados.
  const devolucion = (debtId: string, repaymentId: string) =>
    `${deuda(debtId)}/repayments/${encodeURIComponent(repaymentId)}`;
  return {
    // El filtro que no viene no se manda: el servidor lo toma como "todos".
    list: (filter = {}) =>
      http.request<Debt[]>("GET", base, {
        query: { status: filter.status, contactId: filter.contactId, userId: filter.userId },
      }),
    get: (debtId) => http.request<Debt>("GET", deuda(debtId)),
    // El cuerpo va entero: el servidor lo valida (él sabe si la otra parte es
    // una persona o un contacto).
    create: (input) => http.request<Debt>("POST", base, { body: input }),
    // Sin cuerpo: la deuda que se decide ya está en la URL.
    accept: (debtId) => http.request<Debt>("POST", `${deuda(debtId)}/accept`),
    reject: (debtId) => http.request<Debt>("POST", `${deuda(debtId)}/reject`),
    remove: async (debtId) => {
      // El 204 no tiene cuerpo: `Http` devuelve undefined.
      await http.request<void>("DELETE", deuda(debtId));
    },
    // El cuerpo va entero: el servidor lo valida (él sabe si la otra parte es
    // una persona o un contacto).
    repay: (debtId, input) =>
      http.request<Debt>("POST", `${deuda(debtId)}/repayments`, { body: input }),
    // Sin cuerpo: la devolución que se decide ya está en la URL. Las tres
    // rutas de devoluciones devuelven la deuda, no la devolución.
    confirmRepayment: (debtId, repaymentId) =>
      http.request<Debt>("POST", `${devolucion(debtId, repaymentId)}/confirm`),
    rejectRepayment: (debtId, repaymentId) =>
      http.request<Debt>("POST", `${devolucion(debtId, repaymentId)}/reject`),
  };
}

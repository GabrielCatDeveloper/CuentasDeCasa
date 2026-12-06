import type { Http } from "./http.ts";
import type {
  Charge,
  Contribution,
  ContributionInput,
  ExpensePayment,
  ExpensePaymentInput,
  Payer,
  PaymentStatus,
  Purchase,
  PurchaseInput,
} from "./types.ts";

/**
 * Los céntimos que ponen los pagadores, sumados. Es el importe real del
 * pago: el bote (`userId: null`) cuenta igual que una persona.
 */
export function payersTotal(payers: Payer[]): number {
  let total = 0;
  for (const pagador of payers) {
    total += pagador.amountCents;
  }
  return total;
}

/**
 * Reparte `amountCents` a partes iguales entre `userIds`, en el orden en que
 * se dan. Los céntimos que sobran van a los **primeros** de la lista, uno a
 * uno (como el reparto del servidor con pesos iguales). Las partes suman
 * exactamente `amountCents`.
 *
 * Si `userIds` está vacío, devuelve `[]` (no lanza).
 */
export function splitEvenly(
  amountCents: number,
  userIds: string[],
): { userId: string; amountCents: number }[] {
  const cuantos = userIds.length;
  if (cuantos === 0) return [];
  // La parte de cada uno es el importe entre el número de partes; lo que
  // sobre se reparte de uno en uno entre los primeros, como hace el servidor
  // con el resto mayor y pesos iguales.
  const base = Math.floor(amountCents / cuantos);
  const sobran = amountCents - base * cuantos;
  // `map` no toca la lista que llega: sale una parte nueva por cada id.
  return userIds.map((userId, i) => ({
    userId,
    amountCents: base + (i < sobran ? 1 : 0),
  }));
}

/**
 * Los cargos que **no** cubre ningún pago: los que aún se deben. Un cargo
 * está pagado si tiene `paymentId` (el pago que lo cubre).
 */
export function unpaidCharges(charges: Charge[]): Charge[] {
  // Se trabaja sobre una copia: los cargos que llegan no se tocan, y el
  // orden en que vienen es el que se devuelve.
  return [...charges].filter((cargo) => cargo.paymentId === null);
}

export interface ContributionsApi {
  /** POST /houses/:houseId/contributions — registra una aportación (201). */
  create(houseId: string, input: ContributionInput): Promise<Contribution>;
  /** GET /houses/:houseId/contributions — las aportaciones de la casa (con filtro). */
  list(
    houseId: string,
    filter?: { userId?: string; status?: PaymentStatus },
  ): Promise<Contribution[]>;
  /** GET /houses/:houseId/contributions/:contributionId — una aportación. */
  get(houseId: string, contributionId: string): Promise<Contribution>;
  /** PATCH /houses/:houseId/contributions/:contributionId — cambia el importe o la nota. */
  update(
    houseId: string,
    contributionId: string,
    patch: { amountCents?: number; note?: string | null },
  ): Promise<Contribution>;
  /** DELETE /houses/:houseId/contributions/:contributionId — borra la aportación (204). */
  remove(houseId: string, contributionId: string): Promise<void>;
  /** POST /houses/:houseId/contributions/:contributionId/confirm — la confirma (200). */
  confirm(houseId: string, contributionId: string): Promise<Contribution>;
  /** POST /houses/:houseId/contributions/:contributionId/reject — la rechaza (200). */
  reject(houseId: string, contributionId: string): Promise<Contribution>;
}

/**
 * Las aportaciones al bote: lo que cada persona pone en el dinero común.
 *
 * Verlas puede cualquiera de la casa; registrarlas, cambiarlas y borrarlas es
 * de quien las registra; confirmarlas y rechazarlas, de un tesorero.
 */
export function contributionsApi(http: Http): ContributionsApi {
  const base = (houseId: string) => `/houses/${encodeURIComponent(houseId)}/contributions`;
  const aportacion = (houseId: string, contributionId: string) =>
    `${base(houseId)}/${encodeURIComponent(contributionId)}`;
  return {
    // El cuerpo va entero: el servidor lo valida.
    create: (houseId, input) => http.request<Contribution>("POST", base(houseId), { body: input }),
    // El filtro que no viene no se manda: el servidor lo toma como "todos".
    list: (houseId, filter = {}) =>
      http.request<Contribution[]>("GET", base(houseId), {
        query: { userId: filter.userId, status: filter.status },
      }),
    get: (houseId, contributionId) =>
      http.request<Contribution>("GET", aportacion(houseId, contributionId)),
    update: (houseId, contributionId, patch) =>
      http.request<Contribution>("PATCH", aportacion(houseId, contributionId), { body: patch }),
    remove: async (houseId, contributionId) => {
      // El 204 no tiene cuerpo: `Http` devuelve undefined.
      await http.request<void>("DELETE", aportacion(houseId, contributionId));
    },
    // Sin cuerpo: la aportación que se decide ya está en la URL.
    confirm: (houseId, contributionId) =>
      http.request<Contribution>("POST", `${aportacion(houseId, contributionId)}/confirm`),
    reject: (houseId, contributionId) =>
      http.request<Contribution>("POST", `${aportacion(houseId, contributionId)}/reject`),
  };
}

export interface ExpensePaymentsApi {
  /** POST /houses/:houseId/expense-payments — registra un pago (201). */
  create(houseId: string, input: ExpensePaymentInput): Promise<ExpensePayment>;
  /** GET /houses/:houseId/expense-payments — los pagos de la casa (con filtro). */
  list(
    houseId: string,
    filter?: { expenseId?: string; status?: PaymentStatus },
  ): Promise<ExpensePayment[]>;
  /** GET /houses/:houseId/expense-payments/:paymentId — un pago. */
  get(houseId: string, paymentId: string): Promise<ExpensePayment>;
  /** DELETE /houses/:houseId/expense-payments/:paymentId — borra el pago (204). */
  remove(houseId: string, paymentId: string): Promise<void>;
  /** POST /houses/:houseId/expense-payments/:paymentId/confirm — lo confirma (200). */
  confirm(houseId: string, paymentId: string): Promise<ExpensePayment>;
  /** POST /houses/:houseId/expense-payments/:paymentId/reject — lo rechaza (200). */
  reject(houseId: string, paymentId: string): Promise<ExpensePayment>;
}

/**
 * Los pagos de gastos: lo que se pagó de verdad por una factura o por el saco
 * de la compra, y quién lo puso.
 *
 * Verlos puede cualquiera de la casa; registrarlos es de cualquiera; borrarlos
 * es de quien los registró; confirmarlos y rechazarlos, de un tesorero.
 */
export function expensePaymentsApi(http: Http): ExpensePaymentsApi {
  const base = (houseId: string) => `/houses/${encodeURIComponent(houseId)}/expense-payments`;
  const pago = (houseId: string, paymentId: string) =>
    `${base(houseId)}/${encodeURIComponent(paymentId)}`;
  return {
    // El cuerpo va entero: el servidor lo valida (el día que se pagó lo pone
    // quien llama, el núcleo no lo calcula).
    create: (houseId, input) =>
      http.request<ExpensePayment>("POST", base(houseId), { body: input }),
    // El filtro que no viene no se manda: el servidor lo toma como "todos".
    list: (houseId, filter = {}) =>
      http.request<ExpensePayment[]>("GET", base(houseId), {
        query: { expenseId: filter.expenseId, status: filter.status },
      }),
    get: (houseId, paymentId) => http.request<ExpensePayment>("GET", pago(houseId, paymentId)),
    remove: async (houseId, paymentId) => {
      // El 204 no tiene cuerpo: `Http` devuelve undefined.
      await http.request<void>("DELETE", pago(houseId, paymentId));
    },
    // Sin cuerpo: el pago que se decide ya está en la URL.
    confirm: (houseId, paymentId) =>
      http.request<ExpensePayment>("POST", `${pago(houseId, paymentId)}/confirm`),
    reject: (houseId, paymentId) =>
      http.request<ExpensePayment>("POST", `${pago(houseId, paymentId)}/reject`),
  };
}

export interface PurchasesApi {
  /**
   * POST /houses/:houseId/purchases — registra una compra (201): crea el
   * cargo suelto y su pago en un paso.
   */
  create(houseId: string, input: PurchaseInput): Promise<Purchase>;
}

/**
 * Las compras puntuales de la casa: en un solo paso se crea el cargo suelto
 * y el pago que lo cubre.
 *
 * Registrarlas puede cualquiera de la casa, incluidos los `member`.
 */
export function purchasesApi(http: Http): PurchasesApi {
  const base = (houseId: string) => `/houses/${encodeURIComponent(houseId)}/purchases`;
  return {
    // El cuerpo va entero: el servidor lo valida (el día que se pagó lo pone
    // quien llama, el núcleo no lo calcula).
    create: (houseId, input) => http.request<Purchase>("POST", base(houseId), { body: input }),
  };
}

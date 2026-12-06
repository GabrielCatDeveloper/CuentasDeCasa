import type { Http } from "./http.ts";
import type { Charge, ChargeInput, GenerateResult, NameCorrection } from "./types.ts";

/** Lo que decide la casa al saltarse un cargo: solo este mes o este y los siguientes. */
export type SkipScope = "this_month" | "cancel_recurring";

/**
 * El cambio de un cargo. Con `name` sobre un cargo **pagado** el servidor no
 * devuelve el cargo: devuelve la **corrección de nombre** pendiente (202), o la
 * corrección ya aprobada (200) si la casa tiene un solo miembro.
 *
 * El cuerpo del servidor solo admite `name` y `amountCents`: `correctPaid` **no**
 * va aquí (es del `PATCH` del **gasto**).
 */
export interface ChargeNameUpdate {
  name?: string;
  amountCents?: number;
}

export interface ChargesApi {
  /** GET /houses/:houseId/charges — los cargos de la casa (con filtro). */
  list(
    houseId: string,
    filter?: { period?: string; expenseId?: string; status?: "paid" | "unpaid" },
  ): Promise<Charge[]>;
  /** GET /houses/:houseId/charges/:chargeId — un cargo. */
  get(houseId: string, chargeId: string): Promise<Charge>;
  /** POST /houses/:houseId/charges/generate — genera los cargos que tocan (200). */
  generate(houseId: string, period: string): Promise<GenerateResult>;
  /** POST /houses/:houseId/charges — crea un cargo suelto (201). */
  create(houseId: string, input: ChargeInput): Promise<Charge>;
  /**
   * PATCH /houses/:houseId/charges/:chargeId — cambia el nombre o el importe.
   * Con **solo** `name` sobre un cargo pagado devuelve la corrección de nombre
   * (202 pendiente, 200 ya aprobada), no el cargo.
   */
  update(
    houseId: string,
    chargeId: string,
    patch: ChargeNameUpdate,
  ): Promise<Charge | NameCorrection>;
  /** DELETE /houses/:houseId/charges/:chargeId — borra el cargo (204). */
  remove(houseId: string, chargeId: string): Promise<void>;
  /** POST /houses/:houseId/charges/:chargeId/skip — no pagar el cargo (200). */
  skip(houseId: string, chargeId: string, scope: SkipScope): Promise<Charge>;
  /** POST /houses/:houseId/charges/:chargeId/unskip — volver a prever el cargo (200). */
  unskip(houseId: string, chargeId: string): Promise<Charge>;
  /** POST /houses/:houseId/charges/:chargeId/postpone — aplazar el cargo al mes siguiente (200). */
  postpone(houseId: string, chargeId: string): Promise<Charge>;
  /** POST /houses/:houseId/charges/:chargeId/unpostpone — devolver el cargo a su mes (200). */
  unpostpone(houseId: string, chargeId: string): Promise<Charge>;
}

/**
 * Los cargos de una casa: lo que se debe cada mes y qué parte le toca a
 * cada uno.
 *
 * Ver los cargos puede cualquiera de la casa; generarlos es de los `editor` y
 * los `admin`.
 */
export function chargesApi(http: Http): ChargesApi {
  const base = (houseId: string) => `/houses/${encodeURIComponent(houseId)}/charges`;
  const cargo = (houseId: string, chargeId: string) =>
    `${base(houseId)}/${encodeURIComponent(chargeId)}`;
  return {
    // El filtro que no viene no se manda: el servidor lo toma como "todos".
    list: (houseId, filter = {}) =>
      http.request<Charge[]>("GET", base(houseId), {
        query: {
          period: filter.period,
          expenseId: filter.expenseId,
          status: filter.status,
        },
      }),
    get: (houseId, chargeId) => http.request<Charge>("GET", cargo(houseId, chargeId)),
    // El periodo lo decide quien llama: el núcleo no lo calcula ni lo valida.
    generate: (houseId, period) =>
      http.request<GenerateResult>("POST", `${base(houseId)}/generate`, { body: { period } }),
    // El cuerpo va entero: el servidor lo valida y reparte el cargo con los
    // pesos que se le dan.
    create: (houseId, input) => http.request<Charge>("POST", base(houseId), { body: input }),
    // El `update` puede devolver el cargo o la corrección de su nombre: el
    // servidor decide cuál (202 o 200), así que aquí se devuelve tal cual.
    update: (houseId, chargeId, patch) =>
      http.request<Charge | NameCorrection>("PATCH", cargo(houseId, chargeId), { body: patch }),
    remove: async (houseId, chargeId) => {
      // El 204 no tiene cuerpo: `Http` devuelve undefined.
      await http.request<void>("DELETE", cargo(houseId, chargeId));
    },
    // El alcance va en el cuerpo; el resto de las cuatro no lleva cuerpo.
    skip: (houseId, chargeId, scope) =>
      http.request<Charge>("POST", `${cargo(houseId, chargeId)}/skip`, { body: { scope } }),
    unskip: (houseId, chargeId) =>
      http.request<Charge>("POST", `${cargo(houseId, chargeId)}/unskip`),
    postpone: (houseId, chargeId) =>
      http.request<Charge>("POST", `${cargo(houseId, chargeId)}/postpone`),
    unpostpone: (houseId, chargeId) =>
      http.request<Charge>("POST", `${cargo(houseId, chargeId)}/unpostpone`),
  };
}

/**
 * Los céntimos que le tocan a `userId` en este cargo. 0 si esa persona no
 * tiene parte en él.
 */
export function myShare(charge: Charge, userId: string): number {
  let total = 0;
  // Se busca por id y no por nombre: dos personas de la casa pueden llamarse
  // igual. Si alguien tiene más de una parte, se suman todas.
  for (const parte of charge.shares) {
    if (parte.userId === userId) total += parte.amountCents;
  }
  return total;
}

/**
 * Lo que se debe en cada periodo, del más nuevo al más viejo.
 * Un cargo cuenta por su `period`.
 */
export function totalsByPeriod(
  charges: Charge[],
): { period: string; amountCents: number }[] {
  // Se trabaja sobre una copia: los cargos que llegan no se tocan.
  const copia = [...charges];
  const porPeriodo = new Map<string, number>();
  for (const cargo of copia) {
    const total = porPeriodo.get(cargo.period) ?? 0;
    porPeriodo.set(cargo.period, total + cargo.amountCents);
  }
  return [...porPeriodo.entries()]
    .map(([period, amountCents]) => ({ period, amountCents }))
    // De más nuevo a más viejo: los periodos son "YYYY-MM", así que el orden
    // del calendario es el lexicográfico.
    .sort((a, b) => {
      if (a.period === b.period) return 0;
      return a.period < b.period ? 1 : -1;
    });
}

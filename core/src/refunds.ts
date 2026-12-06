import type { Http } from "./http.ts";
import type { Refund } from "./types.ts";

/** Los datos con los que se registra una devolución. */
export interface RefundInput {
  /** Quién recibe la devolución. */
  userId: string;
  amountCents: number;
  /** Una nota sobre por qué se devuelve. */
  note?: string;
}

export interface RefundsApi {
  /** POST /houses/:houseId/refunds — registra una devolución (201). */
  create(houseId: string, input: RefundInput): Promise<Refund>;
  /** GET /houses/:houseId/refunds — las devoluciones de la casa. */
  list(houseId: string): Promise<Refund[]>;
}

/**
 * Las devoluciones de la casa: lo que el bote le devuelve a alguien porque ha
 * puesto de más.
 *
 * Registrarlas es del **tesorero**; verlas, de cualquiera de la casa.
 */
export function refundsApi(http: Http): RefundsApi {
  const base = (houseId: string) => `/houses/${encodeURIComponent(houseId)}/refunds`;
  return {
    // El cuerpo va entero: el servidor lo valida.
    create: (houseId, input) => http.request<Refund>("POST", base(houseId), { body: input }),
    list: (houseId) => http.request<Refund[]>("GET", base(houseId)),
  };
}

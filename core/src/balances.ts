import type { Http } from "./http.ts";
import type { Balance, PersonBalance, PersonLine } from "./types.ts";

/**
 * El saldo de una persona: `chargedCents − contributedCents − paidOutOfPocketCents +
 * refundedCents`. **Positivo = debe**; **negativo = está a favor**.
 *
 * Es la cuenta del servidor (regla 8), hecha sin red: la interfaz la usa para
 * enseñar el saldo sin volver a pedirlo.
 */
export function balanceOf(persona: PersonLine): number {
  return persona.chargedCents - persona.contributedCents - persona.paidOutOfPocketCents +
    persona.refundedCents;
}

/**
 * Lo que una persona tiene **pendiente**: sus aportaciones y sus pagos que
 * esperan que un tesorero confirme. No baja el saldo (eso es `balanceOf`), pero
 * impide salir de la casa.
 */
export function pendingOf(persona: PersonLine): number {
  return persona.pendingCents;
}

export interface BalancesApi {
  /** GET /houses/:houseId/balance — el saldo de la casa y la caja del bote. */
  house(houseId: string): Promise<Balance>;
  /** GET /houses/:houseId/balance/:userId — el detalle del saldo de una persona. */
  person(houseId: string, userId: string): Promise<PersonBalance>;
}

/**
 * Los saldos de una casa: lo que debe cada persona, cuánto hay en el bote y
 * el detalle de una persona.
 *
 * Verlos puede cualquiera de la casa (regla 15 del servidor).
 */
export function balancesApi(http: Http): BalancesApi {
  const base = (houseId: string) => `/houses/${encodeURIComponent(houseId)}/balance`;
  return {
    house: (houseId) => http.request<Balance>("GET", base(houseId)),
    person: (houseId, userId) =>
      http.request<PersonBalance>("GET", `${base(houseId)}/${encodeURIComponent(userId)}`),
  };
}

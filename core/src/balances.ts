import type { PersonLine } from "./types.ts";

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

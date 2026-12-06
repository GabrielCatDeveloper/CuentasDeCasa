import type { Charge } from "./types.ts";

/**
 * Lo previsto, lo pagado y lo saltado de un mes, según el estado de cada
 * cargo. Es lo que enseña «Este mes».
 */
export function monthTotals(charges: Charge[]): {
  plannedCents: number;
  paidCents: number;
  skippedCents: number;
} {
  let plannedCents = 0;
  let paidCents = 0;
  let skippedCents = 0;
  // Los cargos que llegan solo se leen: no se reordenan ni se tocan, y el mes
  // no se mira (quien quiera solo un mes filtra antes).
  for (const cargo of charges) {
    // Cada cargo va a su cajón según su estado; los que no sean de ninguno de
    // estos tres (hoy no hay) no cuentan en ninguno.
    if (cargo.status === "planned") plannedCents += cargo.amountCents;
    else if (cargo.status === "paid") paidCents += cargo.amountCents;
    else if (cargo.status === "skipped") skippedCents += cargo.amountCents;
  }
  return { plannedCents, paidCents, skippedCents };
}

/**
 * Lo que le sobra a un gasto variable: lo previsto menos lo pagado. Nunca
 * sale negativo (si se pagó de más, sobra 0).
 */
export function surplusOf(plannedCents: number, paidCents: number): number {
  return Math.max(0, plannedCents - paidCents);
}

import type { Debt } from "./types.ts";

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

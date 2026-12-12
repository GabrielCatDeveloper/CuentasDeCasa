import type { Charge, Payer } from "./types.ts";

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

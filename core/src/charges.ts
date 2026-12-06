import type { Charge } from "./types.ts";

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

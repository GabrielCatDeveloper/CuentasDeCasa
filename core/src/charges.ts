import type { Charge } from "./types.ts";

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

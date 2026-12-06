import type { Http } from "./http.ts";
import type { Charge, GenerateResult } from "./types.ts";

export interface ChargesApi {
  /** GET /houses/:houseId/charges — los cargos de la casa (con filtro). */
  list(houseId: string, filter?: { period?: string; expenseId?: string }): Promise<Charge[]>;
  /** GET /houses/:houseId/charges/:chargeId — un cargo. */
  get(houseId: string, chargeId: string): Promise<Charge>;
  /** POST /houses/:houseId/charges/generate — genera los cargos que tocan (200). */
  generate(houseId: string, period: string): Promise<GenerateResult>;
  // (crear, cambiar y borrar llegan en N5.3: no los añadas todavía)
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
        query: { period: filter.period, expenseId: filter.expenseId },
      }),
    get: (houseId, chargeId) => http.request<Charge>("GET", cargo(houseId, chargeId)),
    // El periodo lo decide quien llama: el núcleo no lo calcula ni lo valida.
    generate: (houseId, period) =>
      http.request<GenerateResult>("POST", `${base(houseId)}/generate`, { body: { period } }),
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

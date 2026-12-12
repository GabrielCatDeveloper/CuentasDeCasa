import type { Category, Frequency } from "./types.ts";

/** Los datos con los que se crea un gasto. */
export interface ExpenseInput {
  category: Category;
  name: string;
  amountCents: number;
  frequency: Frequency;
  startPeriod: string;
  /** El reparto: solo lo llevan los gastos `assigned` y lo necesitan. */
  allocations?: { userId: string; weight: number }[];
  /**
   * Los responsables: una lista de ids de personas de la casa. Solo lo admiten
   * los gastos `fixed` y `variable` (en un `assigned` son los de su reparto).
   */
  responsibles?: string[];
  /** El margen orientativo de un variable: el mínimo (los dos o ninguno). */
  estimateMinCents?: number;
  /** El margen orientativo de un variable: el máximo (los dos o ninguno). */
  estimateMaxCents?: number;
}

/**
 * Periodos mensuales (`YYYY-MM`) y cuándo toca cargar un gasto.
 *
 * Lógica pura: no sabe nada de la base de datos ni de HTTP.
 */

export interface Period {
  year: number;
  /** 1-12 */
  month: number;
}

export type Frequency =
  | "monthly"
  | "bimonthly"
  | "quarterly"
  | "semiannual"
  | "yearly"
  | "once";

const PERIOD_PATTERN = /^(\d{4})-(\d{2})$/;
const MIN_YEAR = 2000;
const MAX_YEAR = 2999;

/** Cada cuántos meses toca una frecuencia que no es mensual ni única. */
const STEP_MONTHS: Record<Exclude<Frequency, "monthly" | "once">, number> = {
  bimonthly: 2,
  quarterly: 3,
  semiannual: 6,
  yearly: 12,
};

/** 'YYYY-MM' → Period. null si el formato no es exacto, el mes no es 1-12 o el año no es 2000-2999. */
export function parsePeriod(text: string): Period | null {
  const match = PERIOD_PATTERN.exec(text);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (month < 1 || month > 12) return null;
  if (year < MIN_YEAR || year > MAX_YEAR) return null;
  return { year, month };
}

/** Period → 'YYYY-MM' (con ceros: 2026-03). */
export function formatPeriod(p: Period): string {
  const year = String(p.year).padStart(4, "0");
  const month = String(p.month).padStart(2, "0");
  return `${year}-${month}`;
}

/**
 * El periodo (`"YYYY-MM"`) de los datos de un suceso, o `null` si no lo trae o
 * si no tiene esa forma.
 *
 * Un `period` que no vale se **ignora** (como si no estuviera): es un campo
 * nuevo opcional, y un suceso con un `period` mal formado no puede romper el
 * plegado (ni las cuentas).
 */
export function periodoDeSuceso(data: Record<string, unknown>): string | null {
  const valor: unknown = Reflect.get(data, "period");
  if (typeof valor !== "string") return null;
  const periodo = parsePeriod(valor);
  if (periodo === null) return null;
  return formatPeriod(periodo);
}

/** Meses desde `from` hasta `p`; negativo si `p` es anterior. */
export function monthsSince(p: Period, from: Period): number {
  return (p.year - from.year) * 12 + (p.month - from.month);
}

/**
 * ¿Toca cargar en `period` un gasto con esta frecuencia que empezó en `start`?
 * Nunca antes de `start`. once: solo en `start`. monthly: todos los meses.
 * bimonthly/quarterly/semiannual/yearly: cada 2/3/6/12 meses contando desde `start`.
 */
export function isDue(frequency: Frequency, start: Period, period: Period): boolean {
  const diff = monthsSince(period, start);
  if (diff < 0) return false;
  switch (frequency) {
    case "once":
      return diff === 0;
    case "monthly":
      return true;
    default:
      return diff % STEP_MONTHS[frequency] === 0;
  }
}

/**
 * Un periodo `Period` más `months` meses.
 *
 * Es la función que usa el servidor en `charges/generate.ts` (`addMonths`), pero
 * aquí se llama `addMonthsToPeriod` porque `core/src/period.ts` **ya** tiene un
 * `addMonths(period: string, months: number)` (con cadenas) y en `core/mod.ts` los
 * dos no pueden llamarse igual.
 */
export function addMonthsToPeriod(period: Period, months: number): Period {
  const total = period.month - 1 + months;
  const year = period.year + Math.floor(total / 12);
  const month = ((total % 12) + 12) % 12 + 1;
  return { year, month };
}

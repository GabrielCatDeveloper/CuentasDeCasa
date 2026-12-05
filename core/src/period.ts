/** El periodo (YYYY-MM) de una fecha, en Europe/Madrid. */
const FORMATO_PERIODO = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Madrid",
  year: "numeric",
  month: "2-digit",
});

/** El nombre del mes en español. */
const FORMATO_MES = new Intl.DateTimeFormat("es-ES", {
  month: "long",
  // La fecha se construye en UTC para que el mes no dependa del huso del equipo.
  timeZone: "UTC",
});

const PATRON_PERIODO = /^(\d{4})-(\d{2})$/;

/** El periodo (YYYY-MM) de una fecha, en Europe/Madrid. */
export function periodOf(date: Date): string {
  const partes = FORMATO_PERIODO.formatToParts(date);
  const anyo = Number(partes.find((parte) => parte.type === "year")?.value);
  const mes = Number(partes.find((parte) => parte.type === "month")?.value);
  return `${String(anyo).padStart(4, "0")}-${String(mes).padStart(2, "0")}`;
}

/** "2026-03" → "marzo de 2026". null si no es un periodo válido. */
export function formatPeriodLong(period: string): string | null {
  const partes = partesDe(period);
  if (!partes) return null;
  const mes = FORMATO_MES.format(new Date(Date.UTC(partes.anyo, partes.mes - 1, 1)));
  return `${mes} de ${partes.anyo}`;
}

/** "2026-12", 1 → "2027-01". Admite negativos. null si no es un periodo válido. */
export function addMonths(period: string, months: number): string | null {
  const partes = partesDe(period);
  if (!partes) return null;
  if (!Number.isInteger(months)) return null;
  // Todo son meses desde el año 0: con negativos también sale bien.
  const total = partes.anyo * 12 + (partes.mes - 1) + months;
  const anyo = Math.floor(total / 12);
  const mes = total - anyo * 12 + 1;
  if (anyo < 0 || anyo > 9999) return null;
  return `${String(anyo).padStart(4, "0")}-${String(mes).padStart(2, "0")}`;
}

/** "YYYY-MM" → año y mes. null si el periodo no tiene esa forma o el mes no existe. */
function partesDe(period: string): { anyo: number; mes: number } | null {
  const coincidencia = PATRON_PERIODO.exec(period);
  if (!coincidencia) return null;
  const anyo = Number(coincidencia[1]);
  const mes = Number(coincidencia[2]);
  if (mes < 1 || mes > 12) return null;
  return { anyo, mes };
}

const FORMATO_EUROS = new Intl.NumberFormat("es-ES", {
  style: "currency",
  currency: "EUR",
  // En es-ES los millares de cuatro cifras no se agrupan por defecto.
  useGrouping: "always",
});

/** 123456 → "1.234,56 €". Negativos con signo: -500 → "-5,00 €". */
export function formatCents(cents: number): string {
  // Intl separa el número y el símbolo con un espacio duro; aquí va normal.
  return FORMATO_EUROS.format(cents / 100).replace(/[\u00A0\u202F]/g, " ");
}

/**
 * Lo que escribe una persona → céntimos. Acepta "12", "12,5", "12,50", "12.50", "1.234" (mil
 * doscientos treinta y cuatro: el punto en grupos de tres son millares), "1.234,56",
 * "1234.56" y espacios o "€" alrededor. null si no es un importe válido, es negativo o tiene más
 * de dos decimales.
 */
export function parseEuros(text: string): number | null {
  // Se quitan los espacios y el símbolo: el importe es el que queda.
  const limpio = text.replace(/[\s\u00A0\u202F€]/g, "");
  // Solo se admiten dígitos y separadores: un signo menos es un importe negativo, no un importe.
  if (!/^\d+(?:[.,]\d+)*$/.test(limpio)) return null;

  const partes = partesDe(limpio);
  if (!partes) return null;

  const { entera, decimales } = partes;
  // Los céntimos se calculan con enteros: nada de coma flotante para el importe final.
  return entera * 100 + decimales;
}

/** Separa el importe en parte entera y céntimos. null si el formato no se entiende. */
function partesDe(limpio: string): { entera: number; decimales: number } | null {
  const primeraComa = limpio.indexOf(",");
  const ultimaComa = limpio.lastIndexOf(",");
  const primeraPunto = limpio.indexOf(".");
  const ultimoPunto = limpio.lastIndexOf(".");

  let decimal: "," | "." | null = null;
  let millares: "," | "." | null = null;

  if (ultimaComa !== -1 && ultimoPunto !== -1) {
    // Con los dos separadores, el último es el de decimales y el otro el de millares.
    if (ultimaComa > ultimoPunto) {
      decimal = ",";
      millares = ".";
    } else {
      decimal = ".";
      millares = ",";
    }
  } else if (ultimaComa !== -1) {
    // Con un solo tipo de separador, si aparece más de una vez no se sabe si es de millares o
    // de decimales: es un formato ambiguo y se rechaza en vez de adivinar un importe.
    if (primeraComa !== ultimaComa) return null;
    decimal = ",";
  } else if (ultimoPunto !== -1) {
    // Solo puntos: en España el punto separa los millares («1.234» son mil doscientos treinta y
    // cuatro euros), así que si va en grupos de tres tras un primer grupo sin cero delante, son
    // millares. Si no, es el punto decimal de quien escribe «12.50».
    if (/^[1-9]\d{0,2}(?:\.\d{3})+$/.test(limpio)) {
      millares = ".";
    } else {
      if (primeraPunto !== ultimoPunto) return null;
      decimal = ".";
    }
  }

  let enteraTexto: string;
  let decimalesTexto: string;
  if (decimal === null) {
    enteraTexto = limpio;
    decimalesTexto = "";
  } else {
    const corte = limpio.lastIndexOf(decimal);
    enteraTexto = limpio.slice(0, corte);
    decimalesTexto = limpio.slice(corte + 1);
  }

  if (millares !== null) {
    // La parte entera va en grupos de tres: "1.234" vale, "1.23.4" no.
    const grupos = enteraTexto.split(millares);
    if (grupos.length < 2) return null;
    if (!/^\d{1,3}$/.test(grupos[0])) return null;
    if (!grupos.slice(1).every((grupo) => /^\d{3}$/.test(grupo))) return null;
    enteraTexto = grupos.join("");
  }

  if (enteraTexto === "" || !/^\d+$/.test(enteraTexto)) return null;
  if (decimalesTexto !== "" && !/^\d+$/.test(decimalesTexto)) return null;
  // Más de dos decimales no es un importe: se perderían céntimos.
  if (decimalesTexto.length > 2) return null;

  const entera = Number(enteraTexto);
  const decimales = decimalesTexto === "" ? 0 : Number(decimalesTexto.padEnd(2, "0"));
  if (!Number.isSafeInteger(entera)) return null;
  return { entera, decimales };
}

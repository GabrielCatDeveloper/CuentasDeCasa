/**
 * Los porcentajes de la casa: los pesos del reparto por porcentajes.
 *
 * Lógica pura: no sabe nada del libro, de HTTP ni de la base de datos. Solo de
 * los porcentajes que pone un admin y de las personas que participan en el
 * reparto de la casa.
 *
 * Mientras nadie los cambie, la casa está «**por igual**» (`null`): el reparto
 * es exacto a partes iguales (pesos 1 · 1 · 1, al céntimo) y no 34 · 33 · 33.
 */

import type { HouseShare } from "../../types.ts";

/**
 * Los porcentajes de la casa: una fila por persona (los que participan).
 *
 * `null` significa «**por igual**»: nadie los ha cambiado todavía.
 */
export type SharesDeLaCasa = HouseShare[] | null;

/** Orden estable: el mismo estado da siempre el mismo reparto. */
function porUserId(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/**
 * Los pesos con que se reparte un cargo con el modo "shares".
 *
 * - Si los porcentajes son `null` (nadie los ha cambiado): **todos pesan 1**
 *   (el reparto es exacto a partes iguales, al céntimo).
 * - Si hay porcentajes: cada persona pesa **su porcentaje**.
 *
 * Solo pesan las personas de `participantes` (las que participan en el reparto
 * de la casa). La lista sale **ordenada por `userId`** (el mismo orden en
 * todos los dispositivos).
 */
export function sharesWeights(
  shares: SharesDeLaCasa,
  participantes: string[],
): { userId: string; weight: number }[] {
  // Los participantes van sin repetir: el que venga repetido cuenta una vez.
  const unicos = [...new Set(participantes)].sort(porUserId);

  // Nadie los ha cambiado: a partes iguales, un peso 1 para cada uno.
  if (shares === null) {
    return unicos.map((userId) => ({ userId, weight: 1 }));
  }

  // Con porcentajes: cada persona pesa el suyo. Quien no tiene porcentaje
  // (no estaba cuando se pusieron) pesa 0: hasta que un admin los cambie, no
  // se lleva nada de ese reparto.
  const porcentajes = new Map<string, number>();
  for (const fila of shares) porcentajes.set(fila.userId, fila.percent);

  return unicos.map((userId) => ({
    userId,
    weight: porcentajes.get(userId) ?? 0,
  }));
}

/**
 * Comprueba los porcentajes que pone un admin.
 *
 * Devuelve `true` si valen, o el **motivo** por el que no:
 * - `"not_integers"`: alguno no es un entero entre 0 y 100.
 * - `"not_hundred"`: no suman 100 entre los que participan.
 *
 * `participantes` son las personas que participan en el reparto de la casa: los
 * porcentajes suman 100 **entre ellas** (los que no participan no cuentan).
 */
export function validateShares(
  shares: { userId: string; percent: number }[],
  participantes: string[],
): true | "not_integers" | "not_hundred" {
  // Cada porcentaje tiene que ser un entero entre 0 y 100.
  for (const fila of shares) {
    if (!Number.isInteger(fila.percent) || fila.percent < 0 || fila.percent > 100) {
      return "not_integers";
    }
  }

  // Los que no participan no cuentan para la suma: el admin puede mandar la
  // lista entera. Con nadie que participe no puede haber 100 % entre nadie.
  const participan = new Set(participantes);
  let suma = 0;
  for (const fila of shares) {
    if (participan.has(fila.userId)) suma += fila.percent;
  }

  return suma === 100 ? true : "not_hundred";
}

/**
 * Los porcentajes de la casa **tal y como están hoy**: si el conjunto de los
 * que participan ha cambiado desde que se pusieron, **vuelven a ser iguales**
 * (`null`).
 *
 * `previos` son los porcentajes que había (con las personas a las que se
 * pusieron), y `participantes` son las que participan ahora.
 */
export function sharesOfMembers(
  previos: SharesDeLaCasa,
  participantes: string[],
): SharesDeLaCasa {
  // Ya era «por igual»: sigue igual.
  if (previos === null) return null;

  // Solo quiénes son, no el orden: si el grupo es el mismo, los porcentajes
  // siguen siendo los que puso el admin.
  const conPorcentaje = new Set(previos.map((fila) => fila.userId));
  const ahora = new Set(participantes);
  if (conPorcentaje.size !== ahora.size) return null;
  for (const userId of conPorcentaje) {
    if (!ahora.has(userId)) return null;
  }

  return previos;
}

/**
 * Los pesos con que se reparte un cargo.
 *
 * Lógica pura: no sabe nada de la base de datos ni de HTTP.
 */

import { type SharesDeLaCasa, sharesWeights } from "./shares.ts";
import type { Weighted } from "./split.ts";

/** El estado de una persona respecto de ser responsable de un gasto. */
export type ResponsibilityStatusForSplit = "pending" | "accepted" | "rejected";

/** Una persona de la casa, para el reparto. */
export interface MemberForSplit {
  userId: string;
  participates: boolean;
  works: boolean;
  monthlyIncomeCents: number | null;
}

/**
 * Quién responde de un gasto y qué ha dicho:
 * - `all`: todos los que participan (los que entren después también).
 * - `chosen`: solo las personas elegidas.
 */
export interface ResponsiblesForSplit {
  mode: "all" | "chosen";
  /** Los responsables y su estado. Un `rejected` sale del reparto. */
  responsibles: { userId: string; status: ResponsibilityStatusForSplit }[];
}

/** Orden estable: el mismo estado da siempre el mismo reparto. */
function byUserId(a: { key: string }, b: { key: string }): number {
  return a.key < b.key ? -1 : a.key > b.key ? 1 : 0;
}

/**
 * Los pesos por el modo de la casa entre las personas que reparten de verdad.
 * Por ingresos: quien no trabaja pesa 0 (regla 16).
 * Por porcentajes: cada uno pesa su porcentaje de la casa (y, si nadie los ha
 * cambiado, todos pesan 1: el reparto exacto a partes iguales).
 */
function pesosDeLaCasa(
  members: MemberForSplit[],
  mode: "income" | "shares",
  shares: SharesDeLaCasa,
): Weighted<string>[] {
  if (mode === "shares") {
    return sharesWeights(shares, members.map((m) => m.userId))
      .map((peso) => ({ key: peso.userId, weight: peso.weight }));
  }

  const pesos = members
    .map((m) => ({
      key: m.userId,
      weight: m.works && m.monthlyIncomeCents !== null && m.monthlyIncomeCents > 0
        ? m.monthlyIncomeCents
        : 0,
    }))
    .sort(byUserId);

  // Si nadie de los que participan tiene ingresos, a partes iguales.
  if (pesos.every((p) => p.weight === 0)) {
    return pesos.map((p) => ({ key: p.key, weight: 1 }));
  }
  return pesos;
}

/**
 * Los pesos con que se reparte un cargo, ordenados por userId. [] si no hay
 * nadie entre quien repartir (quien llama decide qué hacer).
 *
 * `responsibles` es opcional: si no se pasa, el reparto es el de siempre (los
 * que participan, o los pesos del reparto en los 'assigned').
 *
 * `shares` son los porcentajes de la casa: solo se usan en el modo "shares"
 * (y para los 'assigned' no se usan, llevan sus propios pesos). Si no vienen,
 * la casa está «por igual» y el reparto es exacto a partes iguales.
 */
export function chargeWeights(
  category: "fixed" | "variable" | "assigned",
  mode: "income" | "shares",
  members: MemberForSplit[],
  allocations: { userId: string; weight: number }[],
  responsibles?: ResponsiblesForSplit,
  shares?: SharesDeLaCasa,
): Weighted<string>[] {
  // Quien ha rechazado sale del reparto: su peso cuenta como 0.
  const rechazados = new Set(
    (responsibles?.responsibles ?? [])
      .filter((r) => r.status === "rejected")
      .map((r) => r.userId),
  );
  // En modo 'chosen' solo reparten las personas elegidas.
  const elegidos = responsibles?.mode === "chosen"
    ? new Set(responsibles.responsibles.map((r) => r.userId))
    : null;

  // Los 'assigned' llevan sus propios pesos: solo cuenta quien sigue en la
  // casa, aunque no participe en el reparto de fijos y variables.
  if (category === "assigned") {
    const enLaCasa = new Set(members.map((m) => m.userId));
    return allocations
      .filter((a) => enLaCasa.has(a.userId) && a.weight > 0)
      .filter((a) => elegidos === null || elegidos.has(a.userId))
      .map((a) => ({ key: a.userId, weight: rechazados.has(a.userId) ? 0 : a.weight }))
      .sort(byUserId);
  }

  const participantes = members.filter((m) => m.participates);
  const base = elegidos === null
    ? participantes
    : participantes.filter((m) => elegidos.has(m.userId));
  if (base.length === 0) return [];

  // Mientras no aceptan ya cuentan: solo quien rechaza sale del reparto.
  const reparten = base.filter((m) => !rechazados.has(m.userId));
  const pesos = pesosDeLaCasa(reparten, mode, shares ?? null);
  // Quien rechaza sigue en la lista, pero con peso 0: su parte sale a 0.
  const rechazan = base
    .filter((m) => rechazados.has(m.userId))
    .map((m) => ({ key: m.userId, weight: 0 }));

  return [...pesos, ...rechazan].sort(byUserId);
}

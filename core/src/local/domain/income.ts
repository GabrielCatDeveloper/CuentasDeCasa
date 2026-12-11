/**
 * Los ingresos de la casa: los de cada persona, **cifrados con la clave de la
 * casa**, y los pesos del reparto por ingresos que los usa.
 *
 * Lógica pura: no sabe nada del libro, de HTTP ni de la base de datos. Solo de
 * la clave de la casa y de los ingresos de cada persona.
 */

import type { MemberIncome } from "../../types.ts";
import { canonicalJson, open, seal } from "../crypto.ts";

/**
 * El AAD con el que se cifran los ingresos de un miembro de una casa.
 *
 * Lleva el id de la casa y el de la persona: un sobre de ingresos de Ana **no**
 * se puede abrir como si fuera de Bea, ni en otra casa.
 */
export const INCOME_AAD_PREFIX = "cdc-income-v1";

/**
 * El AAD de los ingresos de una persona en una casa:
 * `cdc-income-v1|<houseId>|<personId>`.
 */
export function incomeAad(houseId: string, personId: string): string {
  return `${INCOME_AAD_PREFIX}|${houseId}|${personId}`;
}

/**
 * Cifra los ingresos de una persona con la **clave de la casa**.
 *
 * `key` es la clave de la casa (32 bytes) y `houseId`/`personId` son los de la
 * casa y de la persona. El resultado es el sobre, en **base64url sin relleno**.
 *
 * El texto cifrado es el JSON canónico de `{ "works": …, "monthlyIncomeCents": … }`
 * (con `canonicalJson`, de `core/src/local/crypto.ts`).
 */
export function sealIncome(
  key: Uint8Array,
  houseId: string,
  personId: string,
  income: MemberIncome,
): string {
  // El JSON canónico deja el texto siempre igual para el mismo ingreso: lo
  // que cambia de un sellado a otro es el sobre (el nonce es al azar).
  const texto = canonicalJson({
    works: income.works,
    monthlyIncomeCents: income.monthlyIncomeCents,
  });
  const sobre = seal(key, new TextEncoder().encode(texto), aadDe(incomeAad(houseId, personId)));
  return aBase64Url(sobre);
}

/**
 * Abre los ingresos de una persona con la **clave de la casa**.
 *
 * Devuelve `null` si el sobre **no** se puede abrir (la clave no es la misma,
 * el sobre está tocado, o el AAD no es el mismo): **nunca** lanza y **nunca**
 * devuelve basura.
 *
 * Si el sobre abre pero el contenido **no** son unos ingresos válidos (faltan
 * los campos, o los tipos no son los que deben), devuelve **`null`** también.
 */
export function openIncome(
  key: Uint8Array,
  houseId: string,
  personId: string,
  sealed: string,
): MemberIncome | null {
  const sobre = deBase64Url(sealed);
  if (sobre === null) return null;
  let texto: string;
  try {
    texto = new TextDecoder().decode(
      open(key, sobre, aadDe(incomeAad(houseId, personId))),
    );
  } catch {
    // Da igual por qué no se abre (la clave no es la misma, el AAD no es el
    // mismo o el sobre está tocado): para quien lo tiene en la mano es lo
    // mismo, y no se dice más de lo que se puede saber.
    return null;
  }
  let datos: unknown;
  try {
    datos = JSON.parse(texto);
  } catch {
    // El texto que abre no es un JSON: no son ingresos.
    return null;
  }
  return ingresosValidos(datos);
}

/**
 * Los pesos del reparto por ingresos: el ingreso mensual de cada persona.
 *
 * - Quien **no trabaja** pesa **0**.
 * - Quien trabaja pero **no tiene** ingresos (`monthlyIncomeCents` es `null`)
 *   pesa **0**.
 * - Si **nadie** de los que participan tiene ingresos, **todos pesan 1** (a
 *   partes iguales: es la regla del servidor, la 16).
 *
 * La lista sale **ordenada por `userId`**.
 */
export function incomesToWeights(
  members: { userId: string; participates: boolean; income: MemberIncome | null }[],
): { userId: string; weight: number }[] {
  // Solo pesan las personas que participan: quien no participa no sale de la
  // lista (no reparte nada).
  const pesos = members
    .filter((m) => m.participates)
    .map((m) => ({
      userId: m.userId,
      // Quien no trabaja o no tiene ingresos pesa 0: su parte sale a 0, pero
      // sigue en la lista (así se sabe que no le toca nada de este reparto).
      weight: m.income !== null && m.income.works && m.income.monthlyIncomeCents !== null &&
          m.income.monthlyIncomeCents > 0
        ? m.income.monthlyIncomeCents
        : 0,
    }))
    .sort(porUserId);

  // Si nadie de los que participan tiene ingresos, a partes iguales (la regla
  // 16 del servidor: el reparto nunca se queda sin pesos).
  if (pesos.every((p) => p.weight === 0)) {
    return pesos.map((p) => ({ userId: p.userId, weight: 1 }));
  }
  return pesos;
}

/**
 * Los ingresos de un texto ya abierto, o `null` si no son unos ingresos
 * válidos: `works` tiene que ser booleano y `monthlyIncomeCents` un entero
 * de cero en adelante (o `null`).
 */
function ingresosValidos(datos: unknown): MemberIncome | null {
  if (typeof datos !== "object" || datos === null || Array.isArray(datos)) return null;
  const works: unknown = Reflect.get(datos, "works");
  const importe: unknown = Reflect.get(datos, "monthlyIncomeCents");
  if (typeof works !== "boolean") return null;
  if (importe === null) return { works, monthlyIncomeCents: null };
  // El importe es dinero: céntimos enteros de cero en adelante (nunca
  // decimales ni negativos).
  if (typeof importe !== "number" || !Number.isInteger(importe) || importe < 0) return null;
  return { works, monthlyIncomeCents: importe };
}

/** Orden estable: el mismo estado da siempre el mismo reparto. */
function porUserId(a: { userId: string }, b: { userId: string }): number {
  return a.userId < b.userId ? -1 : a.userId > b.userId ? 1 : 0;
}

/** El AAD en bytes: el que se ata al sobre. */
function aadDe(aad: string): Uint8Array {
  return new TextEncoder().encode(aad);
}

/** Los bytes en base64url: el alfabeto de la URL (`-` y `_`) y sin relleno. */
function aBase64Url(bytes: Uint8Array): string {
  let binario = "";
  for (const byte of bytes) binario += String.fromCharCode(byte);
  return btoa(binario).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/**
 * Los bytes de un texto en base64url, o `null` si el texto no lo es.
 *
 * El relleno (`=`) no vale: lo que viaja va sin él (para que no se parta al
 * pegarlo en una URL o en un QR).
 */
function deBase64Url(texto: string): Uint8Array | null {
  if (texto.length === 0 || texto.length % 4 === 1) return null;
  if (!/^[A-Za-z0-9_-]+$/.test(texto)) return null;
  const conRelleno = texto.replace(/-/g, "+").replace(/_/g, "/");
  const relleno = (4 - (conRelleno.length % 4)) % 4;
  try {
    const binario = atob(conRelleno + "=".repeat(relleno));
    const bytes = new Uint8Array(binario.length);
    for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i);
    return bytes;
  } catch {
    return null;
  }
}

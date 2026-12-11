/**
 * La opción de la casa «**Cada uno ve solo lo suyo**» (`ownOnly`): cuándo se
 * enciende por defecto, qué se sigue viendo y qué no.
 *
 * Lógica pura: no sabe nada del libro, de HTTP ni de la base de datos. Solo de
 * la opción de la casa, de quién mira y de de quién son los datos.
 *
 * Lo que `ownOnly` **NO** oculta (con la opción encendida o sin ella):
 * - La **caja del bote** (`potCents`, `potReservedCents`, `potFreeCents`): la ve
 *   todo el mundo.
 * - La **lista de miembros** de la casa (quién está, su rol, si es tesorera): la
 *   ve todo el mundo. Lo que `ownOnly` oculta de los miembros son sus
 *   **ingresos**, que ya nunca se veían de nadie más.
 * - El **nombre** de un gasto y su **importe previsto**: los ve todo el mundo
 *   (con `ownOnly`, cada uno ve la lista de los gastos de la casa, pero de cada
 *   cargo solo el suyo).
 */

import type { SplitMode } from "../../types.ts";

/**
 * Si la casa está en modo «cada uno ve solo lo suyo».
 *
 * Con él, el `LocalClient` de cada persona devuelve **solo lo suyo** (sus
 * cargos, sus pagos y su saldo) y la caja del bote, **también a los admins**.
 */
export type OwnOnly = boolean;

/**
 * El valor **por defecto** de `ownOnly` de una casa recién creada.
 *
 * Una casa nueva no tiene ningún gasto: todo es a partes iguales, así que la
 * opción sale **apagada** (`false`).
 */
export function defaultOwnOnly(): OwnOnly {
  // Una casa nueva reparte a partes iguales: no hay ingresos que esconder.
  return false;
}

/**
 * El valor de `ownOnly` **después** de que un admin cambie el reparto de la
 * casa.
 *
 * - Si el reparto nuevo **es por ingresos** (`"income"`): la opción se
 *   **enciende** (`true`), salvo que el admin la haya puesto explícitamente en
 *   el mismo cambio.
 * - Si el reparto nuevo **no** es por ingresos (`"shares"`): la opción **no se
 *   toca** (se queda como estaba): el admin puede haberla apagado a propósito.
 *
 * `explicito` es lo que el admin puso en el mismo cambio (`true`, `false` o
 * `undefined` si no dijo nada).
 */
export function ownOnlyAfterSplitChange(
  current: OwnOnly,
  nextSplit: SplitMode,
  explicito: OwnOnly | undefined,
): OwnOnly {
  // Lo que el admin dijo en el mismo cambio manda: puede apagar la opción a
  // propósito aunque el reparto nuevo sea por ingresos.
  if (explicito !== undefined) return explicito;

  // Reparto por ingresos: la opción se enciende. Si se vieran los pagos de
  // cada uno, con una regla de tres saldrían los ingresos de los demás.
  if (nextSplit === "income") return true;

  // A partes iguales: no se toca (el admin puede haberla apagado a propósito).
  return current;
}

/**
 * Si `personId` puede ver los datos de `ownerId` con la opción de la casa.
 *
 * - Sin `ownOnly` (`false`): **todo el mundo** ve lo de todos.
 * - Con `ownOnly` (`true`): cada uno ve **solo lo suyo**. **Los admins
 *   tampoco** ven lo de los demás: si se viera lo que paga cada uno, con una
 *   regla de tres saldrían los ingresos de los demás.
 */
export function visibleTo(ownOnly: OwnOnly, viewerId: string, ownerId: string): boolean {
  // Sin la opción encendida: todo el mundo ve lo de todos.
  if (!ownOnly) return true;

  // Con la opción: solo lo suyo. Los admins no son una excepción.
  return viewerId === ownerId;
}

/**
 * Lo mínimo que ve quien **confirma**: lo que tiene que confirmar sí lo ve quien
 * lo confirma, y nada más.
 *
 * `status` es el estado del pendiente: `"pending"` (lo que hay que decidir) o
 * cualquier otro (lo que ya está decidido).
 *
 * - Sin `ownOnly`: se ve **todo** (también lo ya decidido).
 * - Con `ownOnly`: se ve lo pendiente (`status === "pending"`) **y** lo suyo.
 */
export function visibleToDecider(
  ownOnly: OwnOnly,
  viewerId: string,
  ownerId: string,
  status: string,
): boolean {
  // Sin la opción encendida: se ve todo, también lo ya decidido.
  if (!ownOnly) return true;

  // Lo suyo: siempre, esté pendiente o decidido.
  if (ownerId === viewerId) return true;

  // Lo que alguien tiene que confirmar sí lo ve quien lo confirma.
  return status === "pending";
}

// La cuenta personal en local: los contactos, las deudas y las devoluciones,
// tal y como los ve el estado plegado, y la lógica pura de la cuenta.
//
// Los contactos y las deudas con un contacto viven en el libro `me` de la
// persona (son privados: solo los ven sus dispositivos); las deudas con otra
// persona y sus devoluciones, en el libro `pair` de las dos. Aquí solo están
// los **tipos** y la cuenta: el plegado de esos libros es de L6.2 y L6.3.
//
// La lógica pura es la misma que la del servidor (`core/src/debts.ts`): de cada
// deuda abierta cuenta solo lo que **queda** por pagar (lo confirmado descuenta
// y lo pendiente todavía se puede rechazar), y las deudas en las dos
// direcciones con la misma contraparte suman en la misma fila del desglose.
//
// El dinero va en **céntimos enteros** (nunca decimales).
import type { Account, AccountParty, DebtStatus, RepaymentStatus } from "../types.ts";

/** Un contacto de la cuenta personal, tal y como lo ve el estado plegado. */
export interface PersonalContact {
  /** El id del contacto. */
  contactId: string;
  /** Su nombre. */
  name: string;
  /** Cuándo se creó (el `at` del evento), en milisegundos desde 1970. */
  createdAt: number;
  /** Si está **borrado** (y cuándo se borró, en milisegundos desde 1970). */
  deletedAt: number | null;
}

/** Una devolución de una deuda, tal y como la ve el estado plegado. */
export interface PersonalRepayment {
  /** El id de la devolución. */
  repaymentId: string;
  /** El id de la deuda a la que pertenece. */
  debtId: string;
  /** Su importe, en céntimos. */
  amountCents: number;
  /** El día que se devolvió ("YYYY-MM-DD"). */
  paidAt: string;
  /** Su nota, o `null`. */
  note: string | null;
  /** Su estado. */
  status: RepaymentStatus;
  /** Quién la registró (su `personId`). */
  createdById: string;
  /** Cuándo se creó (el `at` del evento), en milisegundos desde 1970. */
  createdAt: number;
  /** Quién la decidió (su `personId`), o `null` si nadie la ha decidido. */
  decidedById: string | null;
  /** Cuándo se decidió (el `at` del evento), en milisegundos desde 1970, o `null`. */
  decidedAt: number | null;
}

/** Una deuda de la cuenta personal, tal y como la ve el estado plegado. */
export interface PersonalDebt {
  /** El id de la deuda. */
  debtId: string;
  /**
   * La dirección **desde quien pregunta**: si debe el dinero o si se lo deben.
   *
   * El estado de un libro `pair` lo ven **las dos** partes: la dirección es la
   * del **autor** del suceso (la parte que escribió), y el `LocalClient` la
   * invierte para el otro (eso es de L6.4).
   */
  direction: "i_owe" | "owes_me";
  /** La otra parte de la deuda: su id (el `personId` o el `contactId`). */
  counterpartyId: string;
  /**
   * Si la otra parte es un **contacto** (la gente sin cuenta, «Mamá») o una
   * **persona**.
   *
   * En el libro `me` la otra parte es **siempre** un contacto; en el `pair`,
   * **siempre** una persona.
   */
  counterpartyKind: "user" | "contact";
  /** Su importe, en céntimos. */
  amountCents: number;
  /** Su nota, o `null`. */
  note: string | null;
  /** Su estado. */
  status: DebtStatus;
  /** Quién la creó (su `personId`). */
  createdById: string;
  /** Cuándo se creó (el `at` del evento), en milisegundos desde 1970. */
  createdAt: number;
  /** Quién la aceptó o rechazó (su `personId`), o `null` si nadie la ha decidido. */
  decidedById: string | null;
  /** Cuándo se decidió (el `at` del evento), en milisegundos desde 1970, o `null`. */
  decidedAt: number | null;
  /** Sus devoluciones, por id. */
  repayments: Record<string, PersonalRepayment>;
  /** Si está **borrada** (y cuándo se borró, en milisegundos desde 1970). */
  deletedAt: number | null;
}

/** El estado de la cuenta personal de una persona, tal y como sale de plegar su libro. */
export interface PersonalState {
  /** Los contactos, por id. */
  contacts: Record<string, PersonalContact>;
  /** Las deudas, por id. */
  debts: Record<string, PersonalDebt>;
}

/**
 * Lo que queda por pagar de una deuda: el importe menos la suma de sus
 * devoluciones **confirmadas**.
 *
 * Las devoluciones `pending` y `rejected` **no** descuentan (todavía se pueden
 * rechazar).
 */
export function remainingOf(debt: PersonalDebt): number {
  let repaid = 0;
  // Solo lo confirmado descuenta: lo pendiente todavía se puede rechazar.
  for (const devolucion of Object.values(debt.repayments)) {
    if (devolucion.status === "confirmed") repaid += devolucion.amountCents;
  }
  return debt.amountCents - repaid;
}

/**
 * El resumen de un conjunto de deudas: lo que te deben y lo que debes en
 * total.
 *
 * Solo cuentan las deudas **abiertas** (`status: "open"`): ni las pendientes de
 * aceptar, ni las saldadas, ni las rechazadas. De cada una cuenta **lo que
 * queda** (`remainingOf`), no el importe entero.
 *
 * `direction` es la dirección **desde quien pregunta**: `"owes_me"` suma a
 * `owedToMe` y `"i_owe"` suma a `iOwe`.
 */
export function summaryOf(
  debts: PersonalDebt[],
): { owedToMe: number; iOwe: number } {
  // Se trabaja sobre una copia: las deudas que llegan no se tocan.
  const copia = [...debts];
  let owedToMe = 0;
  let iOwe = 0;
  for (const deuda of copia) {
    // Las que no están abiertas no cuentan para nada.
    if (deuda.status !== "open") continue;
    // De cada deuda cuenta lo que queda, no el importe entero.
    const queda = remainingOf(deuda);
    if (deuda.direction === "owes_me") owedToMe += queda;
    else iOwe += queda;
  }
  return { owedToMe, iOwe };
}

/**
 * El resumen de la cuenta personal: los totales y el desglose por contraparte.
 *
 * Es el `Account` del servidor (`core/src/types.ts`), con la misma forma:
 * `owedToMeCents`, `iOweCents`, `netCents` y `people`.
 *
 * - Solo cuentan las deudas **abiertas** (`status: "open"`).
 * - De cada una cuenta **lo que queda** (`remainingOf`).
 * - Las deudas en las **dos direcciones** con la misma contraparte suman en la
 *   **misma fila**.
 * - Las filas van **por nombre** de la contraparte (el `name` del `Party`).
 * - `netCents` es `owedToMeCents − iOweCents`; y en cada fila,
 *   `netCents` es `owesMeCents − iOweCents`.
 *
 * `names` son los **nombres** de las contrapartes, por su id: los que no están,
 * son `""`.
 */
export function accountOf(
  debts: PersonalDebt[],
  names: Record<string, string>,
): Account {
  // Los totales son los del resumen: las mismas reglas (solo las abiertas y
  // solo lo que queda).
  const { owedToMe, iOwe } = summaryOf(debts);
  // Una fila por contraparte: las deudas en las dos direcciones suman en la
  // misma fila.
  const filas = new Map<string, Fila>();
  for (const deuda of [...debts]) {
    // Las que no están abiertas no cuentan (como en el servidor).
    if (deuda.status !== "open") continue;
    const queda = remainingOf(deuda);
    const fila = filas.get(deuda.counterpartyId) ?? {
      kind: deuda.counterpartyKind,
      owesMeCents: 0,
      iOweCents: 0,
    };
    if (deuda.direction === "owes_me") fila.owesMeCents += queda;
    else fila.iOweCents += queda;
    filas.set(deuda.counterpartyId, fila);
  }
  const people: AccountParty[] = [...filas.entries()].map(([id, fila]) => ({
    party: {
      kind: fila.kind,
      id,
      // El nombre es el que se sabe de la contraparte; si no se sabe, vacío.
      name: names[id] ?? "",
      // En local no hay nombre de usuario: la persona es su id.
      username: null,
    },
    owesMeCents: fila.owesMeCents,
    iOweCents: fila.iOweCents,
    netCents: fila.owesMeCents - fila.iOweCents,
  }));
  // El desglose va por nombre (orden de texto: el mismo en todos los
  // dispositivos) y, a igualdad de nombre, por id.
  people.sort(porNombreEId);
  return {
    owedToMeCents: owedToMe,
    iOweCents: iOwe,
    netCents: owedToMe - iOwe,
    people,
  };
}

/** Una fila del desglose por contraparte, mientras se calcula. */
interface Fila {
  /** Si la contraparte es una persona o un contacto. */
  kind: "user" | "contact";
  /** Lo que le debe a quien pregunta. */
  owesMeCents: number;
  /** Lo que le debe quien pregunta a la contraparte. */
  iOweCents: number;
}

/** Ordena las filas por nombre (orden de texto) y, a igualdad, por id. */
function porNombreEId(a: AccountParty, b: AccountParty): number {
  if (a.party.name !== b.party.name) return a.party.name < b.party.name ? -1 : 1;
  return a.party.id < b.party.id ? -1 : a.party.id > b.party.id ? 1 : 0;
}

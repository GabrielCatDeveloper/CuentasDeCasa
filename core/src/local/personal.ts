// La cuenta personal en local: los contactos, las deudas y las devoluciones,
// tal y como los ve el estado plegado, y la lógica pura de la cuenta.
//
// Los contactos y las deudas con un contacto viven en el libro `me` de la
// persona (son privados: solo los ven sus dispositivos); las deudas con otra
// persona y sus devoluciones, en el libro `pair` de las dos. Aquí están los
// **tipos**, el plegado del libro propio (`me`), el plegado del libro de
// pareja (`pair`) y la cuenta.
//
// El plegado de los dos libros: cada suceso es una regla del servidor de Deno
// comprobada en el reductor, con el mismo `code` de error. Un evento que no
// vale **no cuenta**: se queda en el libro y `Book.fold` lo apunta en
// `book.rejected` con su `code` (para depurar). Un suceso que no tiene efecto
// (lo mismo hecho dos veces) va aparte, en `book.noops`.
//
// En el libro `pair` (el de las dos personas) **decide la otra parte**: la
// deuda nace pendiente de que la acepte, y las devoluciones del deudor quedan
// pendientes hasta que las confirme el acreedor (como en el servidor).
//
// La lógica pura es la misma que la del servidor (`core/src/debts.ts`): de cada
// deuda abierta cuenta solo lo que **queda** por pagar (lo confirmado descuenta
// y lo pendiente todavía se puede rechazar), y las deudas en las dos
// direcciones con la misma contraparte suman en la misma fila del desglose.
//
// El dinero va en **céntimos enteros** (nunca decimales).
import type {
  Account,
  AccountParty,
  Contact,
  Debt,
  DebtStatus,
  Repayment,
  RepaymentStatus,
} from "../types.ts";
import { type Book, NOOP, Rejected } from "./book.ts";
import { type ContributionState } from "./contributions.ts";
import { type Event } from "./events.ts";
import { type HouseState } from "./house.ts";
import { type PaymentState } from "./payments.ts";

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
 * Una deuda que nace en la casa.
 */
export interface HouseDebt {
  /** El id de la deuda (un id determinista: el del origen). */
  debtId: string;
  /**
   * La dirección **desde el deudor**: `"i_owe"` (debe el dinero).
   *
   * El `LocalClient` la invierte para el acreedor (eso es de L6.4).
   */
  direction: "i_owe" | "owes_me";
  /** La otra parte de la deuda: su `personId`. */
  counterpartyId: string;
  /**
   * El **deudor**: la persona a la que la parte se le estaba pagando (quien
   * puso el dinero es el acreedor).
   *
   * El `LocalClient` lo necesita para saber **quién** pregunta y **invertir**
   * la dirección (eso es de L6.4).
   */
  debtorId: string;
  /**
   * Si la otra parte es un **contacto** o una **persona**.
   *
   * En local, la deuda de la casa **siempre** es con una **persona** (el
   * `paidBy` de un contacto no se guarda: es el punto 4 de las notas).
   */
  counterpartyKind: "user" | "contact";
  /** Su importe, en céntimos. */
  amountCents: number;
  /** Su estado. */
  status: DebtStatus;
  /** Cuándo se creó (el `at` del evento del origen), en milisegundos desde 1970. */
  createdAt: number;
  /** La casa de la que viene. */
  origin: { kind: "contribution" | "expense_payment"; houseId: string; houseName: string };
}

/**
 * El estado inicial de la cuenta personal (antes de plegar nada).
 *
 * Cada llamada da un estado **nuevo**: el de antes no se toca nunca.
 */
export function emptyPersonalState(): PersonalState {
  return { contacts: {}, debts: {} };
}

/**
 * Pliega el libro propio de una persona (el libro `me`) y devuelve su estado.
 *
 * Un evento que no vale **no cuenta**: se queda en el libro y se apunta en
 * `book.rejected` con su `code` (lo hace `Book.fold`).
 */
export function foldMe(book: Book): PersonalState {
  const reductor = (estado: PersonalState, evento: Event): PersonalState => {
    switch (evento.kind) {
      case "contact_created": {
        // Las reglas las comprueba `canEmitPersonal` con el estado de este
        // momento (el de los contactos que ya hay en el libro).
        const permiso = canEmitPersonal(estado, evento.kind, evento.author, evento.data);
        if (permiso !== true) throw new Rejected(permiso);
        const contacto = contactoDe(evento);
        return {
          ...estado,
          contacts: { ...estado.contacts, [contacto.contactId]: contacto },
        };
      }
      case "contact_renamed": {
        const permiso = canEmitPersonal(estado, evento.kind, evento.author, evento.data);
        if (permiso !== true) throw new Rejected(permiso);
        const contactId = textoDe(evento.data, "contactId");
        const actual = contactId === null ? undefined : estado.contacts[contactId];
        if (actual === undefined) throw new Rejected("contact_not_found");
        const nombre = textoDe(evento.data, "name");
        if (nombre === null) throw new Rejected("validation");
        const renombrado: PersonalContact = { ...actual, name: nombre };
        return {
          ...estado,
          contacts: { ...estado.contacts, [renombrado.contactId]: renombrado },
        };
      }
      case "contact_deleted": {
        const permiso = canEmitPersonal(estado, evento.kind, evento.author, evento.data);
        if (permiso !== true) throw new Rejected(permiso);
        const contactId = textoDe(evento.data, "contactId");
        const actual = contactId === null ? undefined : estado.contacts[contactId];
        if (actual === undefined) throw new Rejected("contact_not_found");
        // El contacto se queda en el estado, pero **borrado** (y cuándo).
        const borrado: PersonalContact = { ...actual, deletedAt: evento.at };
        return {
          ...estado,
          contacts: { ...estado.contacts, [borrado.contactId]: borrado },
        };
      }
      case "debt_created": {
        const permiso = canEmitPersonal(estado, evento.kind, evento.author, evento.data);
        if (permiso !== true) throw new Rejected(permiso);
        const deuda = deudaDe(evento);
        return { ...estado, debts: { ...estado.debts, [deuda.debtId]: deuda } };
      }
      default:
        // Un evento de un tipo que el libro propio no conoce: no cuenta (qué
        // tipos de evento hay lo decide otra cosa, aquí no se decide).
        throw new Rejected("unknown_kind");
    }
  };
  return book.fold(reductor, emptyPersonalState());
}

/**
 * Pliega el libro de pareja de dos personas (el libro `pair:<a>:<b>`) y
 * devuelve su estado.
 *
 * Un evento que no vale **no cuenta**: se queda en el libro y se apunta en
 * `book.rejected` con su `code` (lo hace `Book.fold`).
 */
export function foldPair(book: Book): PersonalState {
  const reductor = (estado: PersonalState, evento: Event): PersonalState => {
    switch (evento.kind) {
      case "debt_created": {
        // Las reglas las comprueba `canEmitPair` con el estado de este momento
        // (el de las deudas que ya hay en el libro).
        const permiso = canEmitPair(estado, evento.kind, evento.author, evento.data);
        if (permiso !== true) throw new Rejected(permiso);
        const deuda = deudaDePareja(evento);
        return conDeuda(estado, deuda);
      }
      case "debt_accepted":
      case "debt_rejected": {
        const permiso = canEmitPair(estado, evento.kind, evento.author, evento.data);
        if (permiso !== true) throw new Rejected(permiso);
        const deuda = deudaDeLosDatos(evento.data, estado);
        if (deuda === undefined) throw new Rejected("cannot_decide");
        // La otra parte decide: la deuda pasa a abierta o a rechazada, y queda
        // anotado quién la decidió y cuándo (el `at` del suceso).
        const decidida: PersonalDebt = {
          ...deuda,
          status: evento.kind === "debt_accepted" ? "open" : "rejected",
          decidedById: evento.author,
          decidedAt: evento.at,
        };
        return conDeuda(estado, decidida);
      }
      case "repayment_created": {
        const permiso = canEmitPair(estado, evento.kind, evento.author, evento.data);
        if (permiso !== true) throw new Rejected(permiso);
        const deuda = deudaDeLosDatos(evento.data, estado);
        if (deuda === undefined) throw new Rejected("debt_not_open");
        const devolucion = devolucionDe(evento, deuda);
        return conDeuda(estado, {
          ...deuda,
          repayments: { ...deuda.repayments, [devolucion.repaymentId]: devolucion },
        });
      }
      case "repayment_confirmed":
      case "repayment_rejected": {
        const permiso = canEmitPair(estado, evento.kind, evento.author, evento.data);
        if (permiso !== true) throw new Rejected(permiso);
        const deuda = deudaDeLosDatos(evento.data, estado);
        if (deuda === undefined) throw new Rejected("cannot_decide");
        const repaymentId = textoDe(evento.data, "repaymentId");
        const devolucion = repaymentId === null ? undefined : deuda.repayments[repaymentId];
        if (devolucion === undefined) throw new Rejected("cannot_decide");
        // Al confirmar, la devolución pasa a contar: la deuda puede quedar
        // saldada. Al rechazar, no: lo que queda sigue igual.
        const decidida: PersonalRepayment = {
          ...devolucion,
          status: evento.kind === "repayment_confirmed" ? "confirmed" : "rejected",
          decidedById: evento.author,
          decidedAt: evento.at,
        };
        return conDeuda(estado, {
          ...deuda,
          repayments: { ...deuda.repayments, [decidida.repaymentId]: decidida },
        });
      }
      default:
        // Un evento de un tipo que el libro de pareja no conoce: no cuenta (qué
        // tipos de evento hay lo decide otra cosa, aquí no se decide).
        throw new Rejected("unknown_kind");
    }
  };
  return book.fold(reductor, emptyPersonalState());
}

/**
 * Dice si quien firma el evento puede emitirlo en ese estado.
 *
 * Devuelve `true` o el **`code`** del error: `"contact_not_found"`,
 * `"contact_exists"`, `"contact_has_debts"` o `"validation"`.
 *
 * El libro `me` solo lo escribe su dueño, así que el `author` no se mira aquí:
 * eso lo comprueba el `LocalClient` (de L6.4).
 *
 * **Nunca** lanza: devuelve `true` o el `code`.
 */
export function canEmitPersonal(
  state: PersonalState,
  kind: string,
  _author: string,
  data: Record<string, unknown>,
): true | string {
  switch (kind) {
    case "contact_created": {
      // El id del contacto: un texto, y no uno que ya exista.
      const contactId = textoDe(data, "contactId");
      if (contactId === null) return "validation";
      if (Object.hasOwn(state.contacts, contactId)) return "validation";
      // El nombre: de 1 a 80 caracteres y sin espacios de sobra.
      const name = textoDe(data, "name");
      if (name === null || !nombreValido(name)) return "validation";
      // El nombre es único por dueño: otro contacto tuyo no puede llamarse así.
      if (nombreEnUso(state, name, null)) return "contact_exists";
      return true;
    }
    case "contact_renamed": {
      const contactId = textoDe(data, "contactId");
      const contacto = contactId === null ? undefined : state.contacts[contactId];
      // El contacto tiene que existir (y no estar borrado).
      if (contacto === undefined || contacto.deletedAt !== null) return "contact_not_found";
      // El nombre: de 1 a 80 caracteres y sin espacios de sobra.
      const name = textoDe(data, "name");
      if (name === null || !nombreValido(name)) return "validation";
      // Otro contacto tuyo ya usa ese nombre.
      if (nombreEnUso(state, name, contacto.contactId)) return "contact_exists";
      // El nombre ya es ese: no tiene efecto (lo mismo hecho dos veces).
      if (contacto.name === name) return NOOP;
      return true;
    }
    case "contact_deleted": {
      const contactId = textoDe(data, "contactId");
      const contacto = contactId === null ? undefined : state.contacts[contactId];
      // El contacto tiene que existir.
      if (contacto === undefined) return "contact_not_found";
      // Lo que ya está borrado: no tiene efecto (lo mismo hecho dos veces).
      if (contacto.deletedAt !== null) return NOOP;
      // Con deudas no se borra: las deudas se quedan sin su parte.
      if (tieneDeudas(state, contacto.contactId)) return "contact_has_debts";
      return true;
    }
    case "debt_created": {
      // El id de la deuda: un texto, y no uno que ya exista.
      const debtId = textoDe(data, "debtId");
      if (debtId === null) return "validation";
      if (Object.hasOwn(state.debts, debtId)) return "validation";
      // La otra parte: un contacto que exista (y no esté borrado).
      const counterpartyId = textoDe(data, "counterpartyId");
      if (counterpartyId === null) return "contact_not_found";
      const contacto = state.contacts[counterpartyId];
      if (contacto === undefined || contacto.deletedAt !== null) return "contact_not_found";
      // El importe: un entero de un céntimo o más (el dinero va en céntimos).
      const amountCents = numeroDe(data, "amountCents");
      if (amountCents === null || !Number.isInteger(amountCents) || amountCents < 1) {
        return "validation";
      }
      // La dirección: una de las dos.
      const direction = textoDe(data, "direction");
      if (direction !== "i_owe" && direction !== "owes_me") return "validation";
      // La nota, si viene, es un texto.
      if (trae(data, "note") && textoDe(data, "note") === null) return "validation";
      return true;
    }
    default:
      // Un tipo de evento que este reductor no conoce: que lo valide otro.
      return true;
  }
}

/**
 * Dice si quien firma el evento puede emitirlo en ese estado.
 *
 * Devuelve `true` o el **`code`** del error: `"cannot_decide"`,
 * `"debt_not_open"`, `"repayment_too_big"`, `"debt_not_found"`,
 * `"repayment_not_found"` o `"validation"`.
 *
 * **Nunca** lanza: devuelve `true` o el `code`.
 */
export function canEmitPair(
  state: PersonalState,
  kind: string,
  author: string,
  data: Record<string, unknown>,
): true | string {
  switch (kind) {
    case "debt_created": {
      // El id de la deuda: un texto, y no uno que ya exista.
      const debtId = textoDe(data, "debtId");
      if (debtId === null) return "validation";
      if (Object.hasOwn(state.debts, debtId)) return "validation";
      // La otra parte: un texto, y no quien firma (una deuda contigo mismo no
      // vale).
      const counterpartyId = textoDe(data, "counterpartyId");
      if (counterpartyId === null) return "validation";
      if (counterpartyId === author) return "validation";
      // El importe: un entero de un céntimo o más (el dinero va en céntimos).
      const amountCents = numeroDe(data, "amountCents");
      if (amountCents === null || !Number.isInteger(amountCents) || amountCents < 1) {
        return "validation";
      }
      // La dirección: una de las dos.
      const direction = textoDe(data, "direction");
      if (direction !== "i_owe" && direction !== "owes_me") return "validation";
      return true;
    }
    case "debt_accepted":
    case "debt_rejected": {
      const deuda = deudaDeLosDatos(data, state);
      // La deuda tiene que existir y seguir pendiente de aceptación.
      if (deuda === undefined) return "cannot_decide";
      if (deuda.status !== "pending_acceptance") return "cannot_decide";
      // Y solo decide la **otra** parte: quien la creó no.
      if (deuda.createdById === author) return "cannot_decide";
      return true;
    }
    case "repayment_created": {
      const deuda = deudaDeLosDatos(data, state);
      // Solo se devuelve en una deuda **abierta**.
      if (deuda === undefined || deuda.status !== "open") return "debt_not_open";
      // El id de la devolución: un texto, y no uno que ya exista.
      const repaymentId = textoDe(data, "repaymentId");
      if (repaymentId === null) return "validation";
      if (Object.hasOwn(deuda.repayments, repaymentId)) return "validation";
      // El importe: un entero de un céntimo o más (el dinero va en céntimos).
      const amountCents = numeroDe(data, "amountCents");
      if (amountCents === null || !Number.isInteger(amountCents) || amountCents < 1) {
        return "validation";
      }
      // El día que se devolvió: "YYYY-MM-DD".
      if (!esFechaDePago(textoDe(data, "paidAt"))) return "validation";
      // Y nunca más de lo que queda por pagar.
      if (amountCents > remainingOf(deuda)) return "repayment_too_big";
      return true;
    }
    case "repayment_confirmed":
    case "repayment_rejected": {
      const deuda = deudaDeLosDatos(data, state);
      if (deuda === undefined) return "cannot_decide";
      const repaymentId = textoDe(data, "repaymentId");
      const devolucion = repaymentId === null ? undefined : deuda.repayments[repaymentId];
      // La devolución tiene que existir y seguir pendiente.
      if (devolucion === undefined) return "cannot_decide";
      if (devolucion.status !== "pending") return "cannot_decide";
      // Y solo decide la **otra** parte: quien la registró no.
      if (devolucion.createdById === author) return "cannot_decide";
      // Al confirmar, la deuda tiene que seguir abierta.
      if (kind === "repayment_confirmed" && deuda.status !== "open") return "cannot_decide";
      return true;
    }
    default:
      // Un tipo de evento que este reductor no conoce: que lo valide otro.
      return true;
  }
}

/**
 * Un contacto tal y como lo ve la API (el `Contact` de `core/src/types.ts`).
 *
 * Los contactos **borrados no salen**: los borra el autor del suceso.
 */
export function contactOut(contact: PersonalContact): Contact {
  return {
    id: contact.contactId,
    name: contact.name,
    // La hora del suceso, en ISO (como en el servidor).
    createdAt: new Date(contact.createdAt).toISOString(),
  };
}

/**
 * Una deuda tal y como la ve la API (el `Debt` de `core/src/types.ts`).
 *
 * `viewerId` es **quien pregunta**: la dirección y la `counterparty` salen
 * **según quién pregunta** (la misma deuda es «me deben» para uno y «debo»
 * para el otro).
 *
 * `names` son los nombres de las personas, por `personId`: los que no están,
 * son `""`.
 *
 * `origin` es la casa de la que viene la deuda (la que nace en la casa): si no
 * viene, la deuda sale con su `origin` en `null` (las de los libros `me` y
 * `pair`).
 */
export function debtOut(
  debt: PersonalDebt,
  viewerId: string,
  names: Record<string, string>,
  origin?: { kind: "contribution" | "expense_payment"; houseId: string; houseName: string } | null,
): Debt {
  // La dirección depende de **quién pregunta**: la del suceso es la de quien la
  // creó; la del otro es la contraria.
  const esElCreador = viewerId === debt.createdById;
  const direccion = esElCreador
    ? debt.direction
    : (debt.direction === "i_owe" ? "owes_me" : "i_owe");
  // La otra parte es siempre la que **no** pregunta.
  const otraParte = esElCreador ? debt.counterpartyId : debt.createdById;
  // Solo cuenta lo confirmado: lo pendiente todavía se puede rechazar.
  let repaidCents = 0;
  for (const devolucion of Object.values(debt.repayments)) {
    if (devolucion.status === "confirmed") repaidCents += devolucion.amountCents;
  }
  return {
    id: debt.debtId,
    direction: direccion,
    counterparty: {
      // En el libro de pareja la otra parte es una persona; en el libro propio
      // es un contacto (y sale con su `kind`).
      kind: debt.counterpartyKind,
      id: otraParte,
      // El nombre es el que se sabe de la otra parte; si no se sabe, vacío.
      name: names[otraParte] ?? "",
      // En local no hay nombre de usuario: la persona es su id.
      username: null,
    },
    amountCents: debt.amountCents,
    repaidCents,
    remainingCents: debt.amountCents - repaidCents,
    note: debt.note,
    status: debt.status,
    createdById: debt.createdById,
    createdAt: new Date(debt.createdAt).toISOString(),
    decidedAt: debt.decidedAt === null ? null : new Date(debt.decidedAt).toISOString(),
    // La casa de la que viene la deuda (si viene de alguna): las de los libros
    // `me` y `pair` no vienen de ninguna (eso es de L6.5).
    origin: origin ?? null,
    // Las devoluciones, de más antigua a más reciente.
    repayments: Object.values(debt.repayments).sort(porFechaDeDevolucion).map(repaymentOut),
  };
}

/**
 * Una devolución tal y como la ve la API (el `Repayment` de
 * `core/src/types.ts`).
 */
export function repaymentOut(repayment: PersonalRepayment): Repayment {
  return {
    id: repayment.repaymentId,
    amountCents: repayment.amountCents,
    paidAt: repayment.paidAt,
    note: repayment.note,
    status: repayment.status,
    createdById: repayment.createdById,
  };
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

/**
 * Las deudas que **nacen en la casa**: alguien pagó la parte de otro.
 *
 * Se **calculan** del estado de la casa (no se copian): por cada aportación y
 * por cada pago con `paidBy`, nace una deuda de quien debe la parte a quien
 * puso el dinero.
 *
 * - Con un `paidBy` de **persona**: la deuda nace **`pending_acceptance`** (la
 *   otra parte la tiene que aceptar).
 * - Si en la casa se **rechaza** el pago (o la aportación), la deuda sale
 *   **`rejected`**.
 * - Una aportación **sin decidir** todavía no es deuda: solo las
 *   **confirmadas** (y las rechazadas, que salen rechazadas) lo son.
 * - Si el `paidBy` es **la misma persona** que debía la parte: **no** nace
 *   ninguna deuda (el `paidBy` no aporta nada).
 *
 * La `direction` de cada deuda es **desde el deudor**: `"i_owe"` (debe el
 * dinero). El `LocalClient` la **invierte** para el acreedor (eso es de L6.4).
 *
 * `houseState` es el estado de la casa (para los nombres) y `contributions` y
 * `payments` los estados ya plegados.
 */
export function debtsOfHouse(
  houseState: HouseState,
  contributions: ContributionState,
  payments: PaymentState,
): HouseDebt[] {
  const houseId = houseState.houseId;
  const houseName = houseState.name ?? "";
  const deudas: HouseDebt[] = [];
  // Las aportaciones: por cada una con `paidBy`, una deuda de quien aporta a
  // quien puso el dinero de verdad.
  for (const aportacion of Object.values(contributions.contributions)) {
    const paidBy = aportacion.paidBy;
    // Sin `paidBy` no hay deuda: cada uno puso su propio dinero.
    if (paidBy === null) continue;
    // Si quien puso el dinero es quien debía la parte, el `paidBy` no aporta
    // nada: no hay deuda.
    if (paidBy.userId === aportacion.userId) continue;
    // Una aportación sin decidir todavía no es deuda; una rechazada, sí (lo
    // que se rechaza en la casa es una deuda rechazada).
    if (aportacion.status === "pending") continue;
    deudas.push({
      debtId: `c:${aportacion.contributionId}`,
      direction: "i_owe",
      counterpartyId: paidBy.userId,
      debtorId: aportacion.userId,
      counterpartyKind: "user",
      amountCents: aportacion.amountCents,
      status: aportacion.status === "rejected" ? "rejected" : "pending_acceptance",
      createdAt: aportacion.createdAt,
      origin: { kind: "contribution", houseId, houseName },
    });
  }
  // Los pagos: por cada pagador con `paidBy`, una deuda de ese pagador a quien
  // puso el dinero de verdad.
  for (const pago of Object.values(payments.payments)) {
    for (const pagador of pago.payers) {
      const paidBy = pagador.paidBy;
      if (paidBy === null) continue;
      // El bote no es una persona: no puede tener `paidBy`.
      if (pagador.userId === null) continue;
      // Si quien puso el dinero es quien debía la parte: no hay deuda.
      if (paidBy.userId === pagador.userId) continue;
      deudas.push({
        debtId: `p:${pago.paymentId}:${pagador.userId}`,
        direction: "i_owe",
        counterpartyId: paidBy.userId,
        debtorId: pagador.userId,
        counterpartyKind: "user",
        amountCents: pagador.amountCents,
        // Un pago rechazado se lleva su deuda; los demás la tienen pendiente de
        // que la acepte la otra parte.
        status: pago.status === "rejected" ? "rejected" : "pending_acceptance",
        createdAt: pago.createdAt,
        origin: { kind: "expense_payment", houseId, houseName },
      });
    }
  }
  return deudas;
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

/**
 * El contacto que crea un `contact_created`.
 *
 * Lanza `Rejected` si el evento no vale: eso ya lo ha comprobado
 * `canEmitPersonal`, pero aquí no se fía nadie.
 */
function contactoDe(evento: Event): PersonalContact {
  const contactId = textoDe(evento.data, "contactId");
  if (contactId === null) throw new Rejected("validation");
  const nombre = textoDe(evento.data, "name");
  if (nombre === null) throw new Rejected("validation");
  return {
    contactId,
    name: nombre,
    // La hora del suceso, no la del equipo.
    createdAt: evento.at,
    deletedAt: null,
  };
}

/**
 * La deuda que crea un `debt_created`.
 *
 * Lanza `Rejected` si el evento no vale: eso ya lo ha comprobado
 * `canEmitPersonal`, pero aquí no se fía nadie.
 */
function deudaDe(evento: Event): PersonalDebt {
  const debtId = textoDe(evento.data, "debtId");
  if (debtId === null) throw new Rejected("validation");
  const counterpartyId = textoDe(evento.data, "counterpartyId");
  if (counterpartyId === null) throw new Rejected("contact_not_found");
  const amountCents = numeroDe(evento.data, "amountCents");
  if (amountCents === null || !Number.isInteger(amountCents) || amountCents < 1) {
    throw new Rejected("validation");
  }
  const direction = textoDe(evento.data, "direction");
  if (direction !== "i_owe" && direction !== "owes_me") throw new Rejected("validation");
  return {
    debtId,
    direction,
    counterpartyId,
    // En el libro propio la otra parte es **siempre** un contacto.
    counterpartyKind: "contact",
    amountCents,
    note: textoDe(evento.data, "note"),
    // La deuda con un contacto nace **abierta**: no hay a quién que la acepte.
    status: "open",
    createdById: evento.author,
    createdAt: evento.at,
    decidedById: null,
    decidedAt: null,
    repayments: {},
    deletedAt: null,
  };
}

/**
 * La deuda que crea un `debt_created` **en el libro de pareja**.
 *
 * Lanza `Rejected` si el evento no vale: eso ya lo ha comprobado
 * `canEmitPair`, pero aquí no se fía nadie.
 */
function deudaDePareja(evento: Event): PersonalDebt {
  const debtId = textoDe(evento.data, "debtId");
  if (debtId === null) throw new Rejected("validation");
  const counterpartyId = textoDe(evento.data, "counterpartyId");
  if (counterpartyId === null) throw new Rejected("validation");
  const amountCents = numeroDe(evento.data, "amountCents");
  if (amountCents === null || !Number.isInteger(amountCents) || amountCents < 1) {
    throw new Rejected("validation");
  }
  const direction = textoDe(evento.data, "direction");
  if (direction !== "i_owe" && direction !== "owes_me") throw new Rejected("validation");
  return {
    debtId,
    // La dirección es la del **autor** del suceso (la parte que lo escribió).
    direction,
    counterpartyId,
    // En el libro de pareja la otra parte es **siempre** una persona.
    counterpartyKind: "user",
    amountCents,
    note: textoDe(evento.data, "note"),
    // La deuda con otra persona nace **pendiente de que la acepte**: la otra
    // parte tiene que decir que sí (o que no).
    status: "pending_acceptance",
    createdById: evento.author,
    createdAt: evento.at,
    decidedById: null,
    decidedAt: null,
    repayments: {},
    deletedAt: null,
  };
}

/**
 * La devolución que crea un `repayment_created`.
 *
 * Lanza `Rejected` si el evento no vale: eso ya lo ha comprobado
 * `canEmitPair`, pero aquí no se fía nadie.
 */
function devolucionDe(evento: Event, deuda: PersonalDebt): PersonalRepayment {
  const repaymentId = textoDe(evento.data, "repaymentId");
  if (repaymentId === null) throw new Rejected("validation");
  const amountCents = numeroDe(evento.data, "amountCents");
  if (amountCents === null || !Number.isInteger(amountCents) || amountCents < 1) {
    throw new Rejected("validation");
  }
  const paidAt = textoDe(evento.data, "paidAt");
  if (paidAt === null) throw new Rejected("validation");
  // La del deudor queda pendiente hasta que la confirme el acreedor; la del
  // acreedor cuenta al momento (en el libro de pareja siempre hay un acreedor
  // persona: con un contacto esto no pasa).
  const delDeudor = evento.author === deudorDe(deuda);
  return {
    repaymentId,
    debtId: deuda.debtId,
    amountCents,
    paidAt,
    note: textoDe(evento.data, "note"),
    status: delDeudor ? "pending" : "confirmed",
    createdById: evento.author,
    createdAt: evento.at,
    decidedById: delDeudor ? null : evento.author,
    decidedAt: delDeudor ? null : evento.at,
  };
}

/**
 * Quién debe la deuda: quien la creó si la creó con `"i_owe"` (debo); si la
 * creó con `"owes_me"`, la otra parte.
 */
function deudorDe(deuda: PersonalDebt): string {
  return deuda.direction === "i_owe" ? deuda.createdById : deuda.counterpartyId;
}

/** La deuda de los datos de un suceso, o `undefined` si no hay ninguna. */
function deudaDeLosDatos(
  data: Record<string, unknown>,
  estado: PersonalState,
): PersonalDebt | undefined {
  const debtId = textoDe(data, "debtId");
  if (debtId === null) return undefined;
  return estado.debts[debtId];
}

/**
 * El estado nuevo con la deuda puesta.
 *
 * La deuda se **salda** si ya no queda nada por pagar (como en el servidor):
 * se comprueba al plegar, después de cada suceso.
 */
function conDeuda(estado: PersonalState, deuda: PersonalDebt): PersonalState {
  const puesta = saldadaSiCabe(deuda);
  return { ...estado, debts: { ...estado.debts, [puesta.debtId]: puesta } };
}

/**
 * La deuda **saldada** si ya no queda nada por pagar (si no, la misma deuda).
 *
 * Solo se salda una deuda **abierta**: ni la pendiente de aceptación ni la
 * rechazada.
 */
function saldadaSiCabe(deuda: PersonalDebt): PersonalDebt {
  if (deuda.status !== "open") return deuda;
  if (remainingOf(deuda) !== 0) return deuda;
  return { ...deuda, status: "settled" };
}

/** Ordena las devoluciones por `createdAt` y, a igualdad, por id. */
function porFechaDeDevolucion(a: PersonalRepayment, b: PersonalRepayment): number {
  if (a.createdAt !== b.createdAt) return a.createdAt - b.createdAt;
  return a.repaymentId < b.repaymentId ? -1 : a.repaymentId > b.repaymentId ? 1 : 0;
}

/**
 * Si el día que se devolvió es una fecha ("YYYY-MM-DD").
 *
 * Es el mismo patrón que usa `esFechaDePago` de `core/src/local/payments.ts`:
 * cuatro dígitos, un guion, dos dígitos, un guion, dos dígitos. Que el día
 * exista lo comprueba el servidor; aquí solo el formato.
 */
function esFechaDePago(fecha: string | null): boolean {
  if (fecha === null) return false;
  return /^(\d{4})-(\d{2})-(\d{2})$/.exec(fecha) !== null;
}

/**
 * Si un **nombre de contacto** vale: de 1 a 80 caracteres y sin espacios de
 * sobra al principio ni al final.
 *
 * Es la misma regla que el `name` del servidor (`z.string().trim().min(1).max(80)`).
 */
function nombreValido(nombre: string): boolean {
  return nombre.length >= 1 && nombre.length <= 80 && nombre.trim() === nombre;
}

/**
 * Si otro contacto (distinto del que se renombra) ya usa ese nombre.
 *
 * Los contactos **borrados** no cuentan: su nombre vuelve a estar libre (como
 * en el servidor, donde el contacto se borra de verdad).
 */
function nombreEnUso(state: PersonalState, nombre: string, excepto: string | null): boolean {
  for (const contacto of Object.values(state.contacts)) {
    if (contacto.deletedAt !== null) continue;
    if (excepto !== null && contacto.contactId === excepto) continue;
    if (contacto.name === nombre) return true;
  }
  return false;
}

/**
 * Si el contacto aparece en alguna deuda (da igual el estado de la deuda):
 * con deudas no se puede borrar (las deudas se quedan sin su parte).
 */
function tieneDeudas(state: PersonalState, contactId: string): boolean {
  for (const deuda of Object.values(state.debts)) {
    if (deuda.counterpartyId === contactId) return true;
  }
  return false;
}

/** Un texto de los datos de un evento, o `null` si no es una cadena. */
function textoDe(data: Record<string, unknown>, campo: string): string | null {
  const valor: unknown = Reflect.get(data, campo);
  return typeof valor === "string" ? valor : null;
}

/** Un número de los datos de un evento, o `null` si no es un número. */
function numeroDe(data: Record<string, unknown>, campo: string): number | null {
  const valor: unknown = Reflect.get(data, campo);
  return typeof valor === "number" && Number.isFinite(valor) ? valor : null;
}

/** Si los datos del evento traen ese campo (aunque valga `null`). */
function trae(data: Record<string, unknown>, campo: string): boolean {
  return Object.hasOwn(data, campo);
}

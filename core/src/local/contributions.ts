// Las aportaciones al bote: lo que cada persona pone en el dinero común.
// Cada acción es un **evento** en el libro de la casa (`contribution_created`,
// `contribution_updated`, `contribution_deleted`, `contribution_confirmed` y
// `contribution_rejected`) y cada regla del servidor de Deno es una
// **validación del reductor**, con el mismo `code` de error.
// Un evento que no vale **no cuenta**: se queda en el libro y `Book.fold` lo
// apunta en `book.rejected` con su `code` (para depurar).
// El dinero va en **céntimos enteros** (nunca decimales).
import { type Contribution, type PaymentStatus } from "../types.ts";
import { type Book, NOOP, Rejected } from "./book.ts";
import { periodoDeSuceso } from "./domain/period.ts";
import { type Event } from "./events.ts";
import { type HouseState } from "./house.ts";
import { type HousePaidBy } from "./payments.ts";

/** Una aportación de la casa, tal y como lo ve el estado plegado. */
export interface HouseContribution {
  /** El id de la aportación (un UUID v4). */
  contributionId: string;
  /** El `personId` de **quien aporta** (no de quien la registró). */
  userId: string;
  /** Su importe, en céntimos. */
  amountCents: number;
  /** Su nota, o `null`. */
  note: string | null;
  /** Su estado. */
  status: PaymentStatus;
  /**
   * Quién puso el dinero **de verdad**, si no fue quien aporta.
   *
   * Es lo que hace nacer una deuda en la cuenta personal. `null` si quien
   * aporta puso su propio dinero.
   *
   * Es **una persona** de la casa (un `contactId` no se guarda).
   */
  paidBy: HousePaidBy | null;
  /** El `personId` de **quien la registró**. */
  createdById: string;
  /** Cuándo se creó (el `at` del evento), en milisegundos desde 1970. */
  createdAt: number;
  /**
   * El **mes** de la aportación (`"YYYY-MM"`), si el suceso lo trae.
   *
   * Es un campo **nuevo y opcional**: los sucesos viejos no lo tienen y su mes
   * sale de su `createdAt` (como siempre). Con él, el mes no depende de la hora
   * del dispositivo que lo escribió (que puede estar muy mal).
   */
  period: string | null;
  /** El `personId` de quien la decidió (el tesorero), o `null` si nadie la ha decidido. */
  decidedById: string | null;
  /** Cuándo se decidió (el `at` del evento), en milisegundos desde 1970, o `null`. */
  decidedAt: number | null;
}

/** El estado de las aportaciones de una casa. */
export interface ContributionState {
  /** Las aportaciones, por id. */
  contributions: Record<string, HouseContribution>;
  /**
   * Las aportaciones **borradas**: por id (y cuándo se borraron).
   *
   * Hace falta para saber si un borrado es lo mismo hecho dos veces (que no
   * tiene efecto) o una aportación que nunca existió (que es un rechazo).
   */
  deleted: Record<string, number>;
}

/**
 * El estado inicial de las aportaciones (antes de plegar nada).
 *
 * Cada llamada da un estado **nuevo**: el de antes no se toca nunca.
 */
export function emptyContributionState(): ContributionState {
  return { contributions: {}, deleted: {} };
}

/**
 * Pliega las aportaciones de una casa y devuelve su estado.
 *
 * `houseState` es el estado **de la casa** (el que da `foldHouse`): hace falta
 * para saber quién es tesorero y quién es de la casa.
 *
 * Un evento que no vale **no cuenta**: se queda en el libro y se apunta en
 * `book.rejected` con su `code` (lo hace `Book.fold`).
 */
export function foldContributions(book: Book, houseState: HouseState): ContributionState {
  const reductor = (estado: ContributionState, evento: Event): ContributionState => {
    switch (evento.kind) {
      case "contribution_created": {
        // Cualquiera de la casa registra una aportación.
        const permiso = canEmitContribution(
          houseState,
          evento.kind,
          evento.author,
          evento.data,
          estado,
        );
        if (permiso !== true) throw new Rejected(permiso);
        const aportacion = creacionDe(evento, houseState, estado);
        return {
          ...estado,
          contributions: { ...estado.contributions, [aportacion.contributionId]: aportacion },
        };
      }
      case "contribution_updated": {
        // Solo quien la registró puede cambiarla, y solo mientras esté pendiente.
        const permiso = canEmitContribution(
          houseState,
          evento.kind,
          evento.author,
          evento.data,
          estado,
        );
        if (permiso !== true) throw new Rejected(permiso);
        const actual = aportacionDe(estado, evento.data);
        const actualizada: HouseContribution = {
          ...actual,
          amountCents: importeDelEvento(evento.data, actual.amountCents),
          note: notaDelEvento(evento.data, actual.note),
        };
        return {
          ...estado,
          contributions: { ...estado.contributions, [actualizada.contributionId]: actualizada },
        };
      }
      case "contribution_deleted": {
        // Solo quien la registró puede borrarla, y solo mientras esté pendiente.
        const permiso = canEmitContribution(
          houseState,
          evento.kind,
          evento.author,
          evento.data,
          estado,
        );
        if (permiso !== true) throw new Rejected(permiso);
        const borrada = aportacionDe(estado, evento.data);
        const contribuciones = { ...estado.contributions };
        delete contribuciones[borrada.contributionId];
        return {
          ...estado,
          contributions: contribuciones,
          deleted: { ...estado.deleted, [borrada.contributionId]: evento.at },
        };
      }
      case "contribution_confirmed":
      case "contribution_rejected": {
        // Solo un tesorero decide, y solo mientras esté pendiente (regla 13).
        const permiso = canEmitContribution(
          houseState,
          evento.kind,
          evento.author,
          evento.data,
          estado,
        );
        if (permiso !== true) throw new Rejected(permiso);
        const decidible = aportacionDe(estado, evento.data);
        const decidida: HouseContribution = {
          ...decidible,
          status: evento.kind === "contribution_confirmed" ? "confirmed" : "rejected",
          decidedById: evento.author,
          decidedAt: evento.at,
        };
        return {
          ...estado,
          contributions: { ...estado.contributions, [decidida.contributionId]: decidida },
        };
      }
      default:
        // Un evento de un tipo que las aportaciones no conocen: no cuenta (qué
        // tipos de evento hay lo decide otra cosa, aquí no se decide).
        throw new Rejected("unknown_kind");
    }
  };
  return book.fold(reductor, emptyContributionState());
}

/**
 * Una aportación tal y como lo ve quien pregunta (el `Contribution` de
 * `core/src/types.ts`).
 *
 * `houseState` es el estado de la casa (para los nombres).
 */
export function contributionOut(
  contribution: HouseContribution,
  houseState: HouseState,
): Contribution {
  return {
    id: contribution.contributionId,
    // Quién aporta: el `userId` es el de quien aporta, no el de quien la registró.
    userId: contribution.userId,
    // En local no hay nombre de usuario: la persona es su id.
    username: "",
    name: nombreDe(houseState, contribution.userId),
    amountCents: contribution.amountCents,
    note: contribution.note,
    status: contribution.status,
    createdById: contribution.createdById,
    createdAt: new Date(contribution.createdAt).toISOString(),
    decidedById: contribution.decidedById,
    decidedAt: contribution.decidedAt === null
      ? null
      : new Date(contribution.decidedAt).toISOString(),
  };
}

/**
 * Dice si quien firma puede emitir ese evento sobre las aportaciones.
 *
 * Devuelve `true` o el **`code`** del error: `"not_member"`, `"not_creator"`,
 * `"not_pending"`, `"not_treasurer"`, `"own_needs_other_treasurer"` o
 * `"contribution_not_found"`.
 *
 * `contributionState` es el estado de las aportaciones: hace falta para las
 * reglas que son de la aportación (quién la registró, si sigue pendiente y la
 * regla 13), que el estado de la casa no trae. Es **opcional** para que la
 * llamada se pueda hacer tal cual (con los cuatro argumentos): sin él, de esas
 * reglas solo se puede decir que la aportación no se conoce
 * (`"contribution_not_found"`).
 *
 * **Nunca** lanza: devuelve `true` o el `code`.
 */
export function canEmitContribution(
  houseState: HouseState,
  kind: string,
  author: string,
  data: Record<string, unknown>,
  contributionState?: ContributionState,
): true | string {
  switch (kind) {
    case "contribution_created": {
      // Cualquiera de la casa registra una aportación (un `member`, un `editor`
      // o un `admin`).
      if (!esMiembro(houseState, author)) return "not_member";
      // El `paidBy` (quién puso el dinero de verdad) es cosa de **quien
      // aporta**: ni el tesorero que registra la aportación de otra persona
      // puede ponerlo en su lugar.
      if (!paidByValido(houseState, author, data)) return "validation";
      return true;
    }
    case "contribution_updated":
    case "contribution_deleted": {
      if (!esMiembro(houseState, author)) return "not_member";
      const aportacion = buscaAportacion(data, contributionState);
      if (aportacion === null) {
        // Borrar lo que ya está borrado no tiene efecto (lo mismo hecho dos
        // veces). Cambiar lo que no existe, sí es un rechazo.
        if (kind === "contribution_deleted" && estaBorrada(contributionState, data)) return NOOP;
        return "contribution_not_found";
      }
      // Solo quien la registró puede cambiarla o borrarla.
      if (aportacion.createdById !== author) return "not_creator";
      // Y solo mientras está pendiente: una ya decidida no se toca (regla 12).
      if (aportacion.status !== "pending") return "not_pending";
      return true;
    }
    case "contribution_confirmed":
    case "contribution_rejected": {
      if (!esMiembro(houseState, author)) return "not_member";
      // Solo un tesorero decide (como en el servidor).
      if (!esTesorero(houseState, author)) return "not_treasurer";
      const aportacion = buscaAportacion(data, contributionState);
      if (aportacion === null) return "contribution_not_found";
      // El estado ya es el que quiere el evento: no tiene efecto (lo mismo
      // hecho dos veces).
      const quiere = kind === "contribution_confirmed" ? "confirmed" : "rejected";
      if (aportacion.status === quiere) return NOOP;
      // Lo decidido en el otro sentido choca: es un rechazo (con el mismo
      // `code` de antes).
      if (aportacion.status !== "pending") return "not_pending";
      // Regla 13: lo tuyo lo tiene que decidir otro tesorero.
      if (aportacion.userId === author && hayOtroTesorero(houseState, author)) {
        return "own_needs_other_treasurer";
      }
      return true;
    }
    default:
      // Un tipo de evento que las aportaciones no conocen: que lo valide otra
      // cosa.
      return true;
  }
}

/**
 * La aportación que crea un `contribution_created`.
 *
 * Lanza `Rejected` si el evento no vale: un `contributionId` que no es una
 * cadena (o que ya existe), una aportación de alguien que no es de la casa, un
 * importe que no es un entero de un céntimo o más, o una nota que no es un
 * texto.
 */
function creacionDe(
  evento: Event,
  houseState: HouseState,
  estado: ContributionState,
): HouseContribution {
  const contributionId = textoDe(evento.data, "contributionId");
  if (contributionId === null) throw new Rejected("contribution_not_found");
  // Una aportación con ese id ya está: no hay dos.
  if (Object.hasOwn(estado.contributions, contributionId)) {
    throw new Rejected("contribution_not_found");
  }

  // Quién aporta: si no viene, es quien registra.
  let userId = evento.author;
  if (trae(evento.data, "userId")) {
    const valor: unknown = Reflect.get(evento.data, "userId");
    if (typeof valor !== "string") throw new Rejected("contribution_not_found");
    userId = valor;
  }
  // La aportación es de alguien de la casa: si esa persona no está, la
  // aportación no existe.
  if (!Object.hasOwn(houseState.members, userId)) {
    throw new Rejected("contribution_not_found");
  }

  const amountCents = numeroDe(evento.data, "amountCents");
  if (amountCents === null || !Number.isInteger(amountCents) || amountCents < 1) {
    throw new Rejected("contribution_not_found");
  }

  // La nota: si viene, es un texto.
  let note: string | null = null;
  if (trae(evento.data, "note")) {
    const valor: unknown = Reflect.get(evento.data, "note");
    if (typeof valor !== "string") throw new Rejected("contribution_not_found");
    note = valor;
  }

  // El `paidBy`: quién puso el dinero de verdad (si no fue quien aporta). Eso
  // ya lo ha comprobado `canEmitContribution`, pero aquí no se fía nadie.
  if (!paidByValido(houseState, evento.author, evento.data)) throw new Rejected("validation");
  const paidBy = paidByDe(evento.data) ?? null;

  // El estado con el que nace: la aportación de **otra** persona la da por
  // buena quien la registra (como en el servidor: el tesorero que registra la
  // aportación de otro la da por buena).
  const esPropia = userId === evento.author;
  return {
    contributionId,
    userId,
    amountCents,
    note,
    paidBy,
    status: esPropia ? "pending" : "confirmed",
    createdById: evento.author,
    createdAt: evento.at,
    // El mes de la aportación: el que trae el suceso (si lo trae y vale).
    period: periodoDeSuceso(evento.data),
    decidedById: esPropia ? null : evento.author,
    decidedAt: esPropia ? null : evento.at,
  };
}

/**
 * El `paidBy` de una aportación: quién puso el dinero de verdad.
 *
 * `null` si no viene; `undefined` si no vale (no es un objeto con un `userId`
 * que sea un texto).
 */
function paidByDe(data: Record<string, unknown>): HousePaidBy | null | undefined {
  if (!trae(data, "paidBy")) return null;
  const valor: unknown = Reflect.get(data, "paidBy");
  if (typeof valor !== "object" || valor === null) return undefined;
  const userId: unknown = Reflect.get(valor, "userId");
  if (typeof userId !== "string") return undefined;
  return { userId };
}

/**
 * Si el `paidBy` de una aportación vale.
 *
 * - Tiene que ser un objeto con un `userId` (un texto).
 * - Solo **quien aporta** puede ponerlo: ni el tesorero que registra la
 *   aportación de otra persona puede ponerlo en su lugar.
 * - El que puso el dinero de verdad tiene que ser una **persona de la casa**.
 */
function paidByValido(
  houseState: HouseState,
  author: string,
  data: Record<string, unknown>,
): boolean {
  const paidBy = paidByDe(data);
  // `undefined` es que el `paidBy` no vale (no es un objeto con un `userId`).
  if (paidBy === undefined) return false;
  if (paidBy === null) return true;
  // Quién aporta: la que dice el evento o, si no dice ninguna, quien registra.
  const aporta = textoDe(data, "userId") ?? author;
  if (aporta !== author) return false;
  // Y el que puso el dinero de verdad tiene que ser de la casa.
  return Object.hasOwn(houseState.members, paidBy.userId);
}

/**
 * La aportación del evento, o un error si no está.
 *
 * Que esté o no es cosa de `canEmitContribution`, que ya lo ha comprobado.
 */
function aportacionDe(estado: ContributionState, data: Record<string, unknown>): HouseContribution {
  const contributionId = textoDe(data, "contributionId");
  if (contributionId === null) throw new Rejected("contribution_not_found");
  const aportacion: HouseContribution | undefined = estado.contributions[contributionId];
  if (aportacion === undefined) throw new Rejected("contribution_not_found");
  return aportacion;
}

/**
 * Si la aportación del evento **ya estaba borrada**.
 *
 * Sin el estado de las aportaciones no se puede saber: entonces no se sabe
 * ninguna.
 */
function estaBorrada(
  contributionState: ContributionState | undefined,
  data: Record<string, unknown>,
): boolean {
  const contributionId = textoDe(data, "contributionId");
  if (contributionId === null) return false;
  if (contributionState === undefined) return false;
  return Object.hasOwn(contributionState.deleted, contributionId);
}

/**
 * La aportación que busca el evento, o `null` si no se sabe de ella.
 *
 * Sin el estado de las aportaciones no se puede saber cuál es: entonces no
 * se sabe ninguna.
 */
function buscaAportacion(
  data: Record<string, unknown>,
  contributionState?: ContributionState,
): HouseContribution | null {
  const contributionId = textoDe(data, "contributionId");
  if (contributionId === null) return null;
  if (contributionState === undefined) return null;
  const aportacion: HouseContribution | undefined = contributionState.contributions[contributionId];
  return aportacion ?? null;
}

/**
 * El importe del evento, o el que ya tenía si el evento no lo trae.
 *
 * El importe tiene que ser un entero de un céntimo o más: en céntimos
 * enteros, como todo el dinero.
 */
function importeDelEvento(data: Record<string, unknown>, actual: number): number {
  if (!trae(data, "amountCents")) return actual;
  const valor: unknown = Reflect.get(data, "amountCents");
  if (typeof valor !== "number" || !Number.isInteger(valor) || valor < 1) {
    throw new Rejected("contribution_not_found");
  }
  return valor;
}

/**
 * La nota del evento, o la que ya tenía si el evento no la trae.
 *
 * `null` quita la nota.
 */
function notaDelEvento(data: Record<string, unknown>, actual: string | null): string | null {
  if (!trae(data, "note")) return actual;
  const valor: unknown = Reflect.get(data, "note");
  if (valor === null) return null;
  if (typeof valor !== "string") throw new Rejected("contribution_not_found");
  return valor;
}

/** Si la persona es miembro de la casa. */
function esMiembro(houseState: HouseState, personId: string): boolean {
  return Object.hasOwn(houseState.members, personId);
}

/** Si la persona es la **tesorera** de la casa. */
function esTesorero(houseState: HouseState, personId: string): boolean {
  const miembro = houseState.members[personId];
  if (miembro === undefined) return false;
  return miembro.isTreasurer;
}

/** Si en la casa hay alguna tesorera **distinta** de la que se dice. */
function hayOtroTesorero(houseState: HouseState, personId: string): boolean {
  for (const persona of Object.keys(houseState.members)) {
    if (persona === personId) continue;
    const otro = houseState.members[persona];
    if (otro === undefined) continue;
    if (otro.isTreasurer) return true;
  }
  return false;
}

/** El nombre del miembro de la casa, o `""` si no se sabe. */
function nombreDe(houseState: HouseState, personId: string): string {
  const miembro = houseState.members[personId];
  if (miembro === undefined) return "";
  return miembro.name ?? "";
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

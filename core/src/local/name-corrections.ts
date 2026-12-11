// Las correcciones de nombre de lo pagado: alguien pide corregir el nombre de
// un gasto o de un cargo (que ya está pagado) y **otra persona de la casa** lo
// aprueba o lo rechaza.
// Lo ya pagado no se cambia (regla 12), pero **el nombre sí**: por eso la
// corrección nace pendiente y alguien tiene que decidir sobre ella.
// Las reglas son las del servidor de Deno (ver
// `../Server/src/modules/expenses/name-corrections.ts` y
// `../Server/src/modules/expenses/name-correction-routes.ts`): quien pidió la
// corrección no puede **aprobar** la (sí puede **rechazarla**: así la retira),
// solo hay **una** corrección pendiente a la vez por gasto o por cargo, y una
// corrección lleva un gasto o un cargo, nunca los dos ni ninguno.
// Un evento que no vale **no cuenta**: se queda en el libro y `Book.fold` lo
// apunta en `book.rejected` con su `code` (para depurar).
import { type NameCorrection } from "../types.ts";
import { type Book, Rejected } from "./book.ts";
import { type ChargeState } from "./charges.ts";
import { type Event } from "./events.ts";
import { type ExpenseState } from "./expenses.ts";
import { type HouseState } from "./house.ts";

/** El estado de las correcciones de nombre de una casa. */
export interface NameCorrectionState {
  /** Las correcciones, por id. */
  corrections: Record<string, HouseNameCorrection>;
}

/** Una corrección de nombre, tal y como la ve el estado plegado. */
export interface HouseNameCorrection {
  /** El id de la corrección. */
  correctionId: string;
  /** "expense" si corrige un gasto, "charge" si corrige un cargo. */
  target: "expense" | "charge";
  /** El gasto que se corrige; null si lo que se corrige es un cargo. */
  expenseId: string | null;
  /** El cargo que se corrige; null si lo que se corrige es un gasto. */
  chargeId: string | null;
  /** El nombre que tenía antes. */
  oldName: string;
  /** El nombre que se quiere poner. */
  newName: string;
  /** Su estado: pendiente, aprobada o rechazada. */
  status: "pending" | "approved" | "rejected";
  /** Quién pidió la corrección. */
  requestedById: string;
  /** Quién la decidió; null si sigue pendiente. */
  decidedById: string | null;
  /** Cuándo se pidió (el `at` del evento), en milisegundos desde 1970. */
  createdAt: number;
  /** Cuándo se decidió (el `at` del evento que la decide), en milisegundos; null si sigue pendiente. */
  decidedAt: number | null;
}

/** El estado inicial (antes de plegar nada). */
export function emptyNameCorrectionState(): NameCorrectionState {
  return { corrections: {} };
}

/**
 * Pliega las correcciones de nombre de una casa.
 *
 * `houseState` es el estado de la casa (para saber quién es miembro y cuántos
 * hay) y `expenseState` el del catálogo de gastos (para saber el nombre viejo
 * de un gasto).
 */
export function foldNameCorrections(
  book: Book,
  houseState: HouseState,
  expenseState: ExpenseState,
): NameCorrectionState {
  const reductor = (estado: NameCorrectionState, evento: Event): NameCorrectionState => {
    switch (evento.kind) {
      case "name_correction_requested":
        return pideCorreccion(estado, evento, houseState, expenseState);
      case "name_correction_approved":
        return decideCorreccion(estado, evento, houseState, "approved");
      case "name_correction_rejected":
        return decideCorreccion(estado, evento, houseState, "rejected");
      default:
        // Un tipo de evento que las correcciones no conocen: no cuenta (qué
        // tipos de evento hay lo decide otra cosa, aquí no se decide).
        throw new Rejected("unknown_kind");
    }
  };
  return book.fold(reductor, emptyNameCorrectionState());
}

/**
 * Una corrección de nombre, tal y como lo ve quien pregunta: el `NameCorrection`
 * de `core/src/types.ts`.
 *
 * `chargesCount` es a cuántos cargos pagados afecta: en una corrección de
 * **gasto**, los cargos **pagados** que tiene el gasto ahora; en una de
 * **cargo**, **1**.
 */
export function nameCorrectionOut(
  correction: HouseNameCorrection,
  houseState: HouseState,
  chargeState: ChargeState,
): NameCorrection {
  return {
    id: correction.correctionId,
    target: correction.target,
    expenseId: correction.expenseId,
    chargeId: correction.chargeId,
    oldName: correction.oldName,
    newName: correction.newName,
    chargesCount: correction.target === "expense"
      ? cargosPagadosDelGasto(correction, chargeState)
      : 1,
    status: correction.status,
    requestedBy: personaDe(correction.requestedById, houseState),
    decidedBy: correction.decidedById === null
      ? null
      : personaDe(correction.decidedById, houseState),
    createdAt: new Date(correction.createdAt).toISOString(),
    decidedAt: correction.decidedAt === null ? null : new Date(correction.decidedAt).toISOString(),
  };
}

/**
 * Pide una corrección de nombre (el `name_correction_requested`): la deja
 * pendiente de que la apruebe otra persona de la casa.
 *
 * Solo la casa pide correcciones (y cualquiera de la casa: también los
 * `member`).
 */
function pideCorreccion(
  estado: NameCorrectionState,
  evento: Event,
  houseState: HouseState,
  expenseState: ExpenseState,
): NameCorrectionState {
  if (!Object.hasOwn(houseState.members, evento.author)) throw new Rejected("not_member");

  const correctionId = textoDe(evento.data, "correctionId");
  const target = textoDe(evento.data, "target");
  const expenseId = textoDe(evento.data, "expenseId");
  const chargeId = textoDe(evento.data, "chargeId");
  const oldName = textoDe(evento.data, "oldName");
  const newName = textoDe(evento.data, "newName");
  if (
    correctionId === null || correctionId.length === 0 || oldName === null ||
    oldName.length === 0 || newName === null || newName.length === 0
  ) {
    throw new Rejected("validation");
  }
  // Una corrección lleva un gasto o un cargo, nunca los dos ni ninguno.
  if (target !== "expense" && target !== "charge") throw new Rejected("validation");
  if (target === "expense") {
    if (expenseId === null || chargeId !== null) throw new Rejected("validation");
    // El gasto corregido tiene que estar en el catálogo: la corrección es de
    // un gasto de la casa.
    if (!Object.hasOwn(expenseState.expenses, expenseId)) {
      throw new Rejected("expense_not_found");
    }
  } else if (chargeId === null || expenseId !== null) {
    throw new Rejected("validation");
  }
  // Ese id de corrección no lo tiene ya otra.
  if (Object.hasOwn(estado.corrections, correctionId)) throw new Rejected("validation");
  // Solo hay **una** corrección pendiente a la vez por gasto o por cargo: con
  // dos cambios de nombre esperando no se sabe cuál se aprueba.
  if (hayPendiente(estado, expenseId, chargeId)) throw new Rejected("correction_pending");

  const correccion: HouseNameCorrection = {
    correctionId,
    target,
    expenseId: target === "expense" ? expenseId : null,
    chargeId: target === "charge" ? chargeId : null,
    oldName,
    newName,
    // La corrección nace pendiente: la aprueba otra persona de la casa.
    status: "pending",
    requestedById: evento.author,
    decidedById: null,
    decidedAt: null,
    createdAt: evento.at,
  };
  return { ...estado, corrections: { ...estado.corrections, [correctionId]: correccion } };
}

/**
 * Decide una corrección (el `name_correction_approved` y el
 * `name_correction_rejected`).
 *
 * La tiene que decidir cualquiera de la casa, menos quien la pidió **para
 * aprobarla**: quien la pidió sí puede rechazarla (así la retira).
 */
function decideCorreccion(
  estado: NameCorrectionState,
  evento: Event,
  houseState: HouseState,
  decision: "approved" | "rejected",
): NameCorrectionState {
  if (!Object.hasOwn(houseState.members, evento.author)) throw new Rejected("not_member");

  const correctionId = textoDe(evento.data, "correctionId");
  if (correctionId === null) throw new Rejected("correction_not_found");
  const correccion = estado.corrections[correctionId];
  // La corrección tiene que existir.
  if (correccion === undefined) throw new Rejected("correction_not_found");
  // Y tiene que estar pendiente: una corrección ya decidida no se decide otra
  // vez.
  if (correccion.status !== "pending") throw new Rejected("correction_not_pending");
  // Quien la pidió no puede aprobarla: tiene que hacerlo otra persona de la
  // casa.
  if (decision === "approved" && correccion.requestedById === evento.author) {
    throw new Rejected("own_correction");
  }

  const decidida: HouseNameCorrection = {
    ...correccion,
    status: decision,
    decidedById: evento.author,
    decidedAt: evento.at,
  };
  return { ...estado, corrections: { ...estado.corrections, [correctionId]: decidida } };
}

/** Si ya hay una corrección **pendiente** de ese gasto (o de ese cargo). */
function hayPendiente(
  estado: NameCorrectionState,
  expenseId: string | null,
  chargeId: string | null,
): boolean {
  for (const correccion of Object.values(estado.corrections)) {
    if (correccion.status !== "pending") continue;
    if (expenseId !== null && correccion.expenseId === expenseId) return true;
    if (chargeId !== null && correccion.chargeId === chargeId) return true;
  }
  return false;
}

/** Los cargos **pagados** que tiene ahora el gasto corregido. */
function cargosPagadosDelGasto(
  correction: HouseNameCorrection,
  chargeState: ChargeState,
): number {
  if (correction.expenseId === null) return 0;
  let cuantos = 0;
  for (const cargo of Object.values(chargeState.charges)) {
    if (cargo.expenseId !== correction.expenseId) continue;
    if (cargo.status !== "paid") continue;
    cuantos++;
  }
  return cuantos;
}

/** La persona de la casa, tal y como la ve quien pregunta. */
function personaDe(personId: string, houseState: HouseState): NameCorrection["requestedBy"] {
  const miembro = houseState.members[personId];
  return {
    userId: personId,
    // En local no hay nombre de usuario: la persona es su id.
    username: "",
    name: miembro?.name ?? "",
  };
}

/** Un texto de los datos de un evento, o `null` si no es una cadena. */
function textoDe(datos: unknown, campo: string): string | null {
  if (typeof datos !== "object" || datos === null) return null;
  const valor: unknown = Reflect.get(datos, campo);
  return typeof valor === "string" ? valor : null;
}

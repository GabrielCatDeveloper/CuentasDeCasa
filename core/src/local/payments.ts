// Los pagos de gastos de la casa: lo que se pagó de verdad por una factura o
// por el saco de la compra.
// Cada acción es un **evento** en el libro de la casa (`payment_created`,
// `payment_deleted`, `payment_confirmed` y `payment_rejected`) y cada regla del
// servidor de Deno es una **validación del reductor**, con el mismo `code` de
// error.
// Un evento que no vale **no cuenta**: se queda en el libro y `Book.fold` lo
// apunta en `book.rejected` con su `code` (para depurar).
// Lo que un pago le hace a sus cargos (pasarlos a `paid` con el importe real o
// dejarlos en `planned`) **no lo calcula este módulo**: lo calcula el reductor
// de los cargos (L4.2), que **lee** estos mismos eventos del libro. Aquí solo
// se validan y se guardan los pagos.
// El dinero va en **céntimos enteros** (nunca decimales).
import { type ExpensePayment, type PaymentStatus } from "../types.ts";
import { type Book, NOOP, Rejected } from "./book.ts";
import { type ChargeState, type HouseCharge } from "./charges.ts";
import { type Event } from "./events.ts";
import { type HouseState } from "./house.ts";

/**
 * Quién puso el dinero de verdad: una persona de la casa o un **contacto** de
 * quien paga.
 *
 * Es el `PaidBy` de `core/src/types.ts` (`{ userId } | { contactId }`), pero
 * **sin** el `contactId`: en la casa solo se guardan las **personas**.
 */
export interface HousePaidBy {
  /** El `personId` de quien puso el dinero de verdad. */
  userId: string;
}

/** Quién pone qué en un pago: una persona de la casa, o el bote (`userId: null`). */
export interface HousePayer {
  /** El `personId` del pagador, o `null` si es **el bote**. */
  userId: string | null;
  /** Lo que pone. */
  amountCents: number;
  /**
   * Quién puso el dinero **de verdad**, si no fue el pagador.
   *
   * Es lo que hace nacer una deuda en la cuenta personal («Ana pagó 2000 de
   * la parte de Carlos» → Carlos debe 2000 a Ana). `null` si el pagador puso
   * su propio dinero.
   *
   * Es **una persona** de la casa (un `contactId` no se guarda: los contactos
   * son de L6.2 y no tienen `personId`).
   */
  paidBy: HousePaidBy | null;
}

/** Un pago de gastos, tal y como lo ve el estado plegado. */
export interface HousePayment {
  /** El id del pago (un UUID v4). */
  paymentId: string;
  /** El gasto al que pertenece el pago; `null` si es una compra o un cargo suelto. */
  expenseId: string | null;
  /** Si el pago es el de una compra. */
  isPurchase: boolean;
  /** El día que se pagó ("YYYY-MM-DD"). */
  paidAt: string;
  /** Su nota, o `null`. */
  note: string | null;
  /** Su estado. */
  status: PaymentStatus;
  /** Sus pagadores. */
  payers: HousePayer[];
  /** Los ids de los cargos que cubre (los `chargeId` de L4.2). */
  chargeIds: string[];
  /** El `personId` de quien lo registró. */
  createdById: string;
  /** Cuándo se creó (el `at` del evento), en milisegundos desde 1970. */
  createdAt: number;
  /** El `personId` de quien lo decidió (el tesorero), o `null`. */
  decidedById: string | null;
  /** Cuándo se decidió (el `at` del evento), en milisegundos desde 1970, o `null`. */
  decidedAt: number | null;
}

/** El estado de los pagos de una casa. */
export interface PaymentState {
  /** Los pagos, por id. */
  payments: Record<string, HousePayment>;
  /**
   * Los pagos **borrados**: por id (y cuándo se borraron).
   *
   * Hace falta para saber si un borrado es lo mismo hecho dos veces (que no
   * tiene efecto) o un pago que nunca existió (que es un rechazo).
   */
  deleted: Record<string, number>;
}

/**
 * El estado inicial de los pagos (antes de plegar nada).
 *
 * Cada llamada da un estado **nuevo**: el de antes no se toca nunca.
 */
export function emptyPaymentState(): PaymentState {
  return { payments: {}, deleted: {} };
}

/**
 * Pliega los pagos de una casa y devuelve su estado.
 *
 * `houseState` es el estado **de la casa** (el que da `foldHouse`) y `chargeState`
 * el de los **cargos** (el que da `foldCharges`): los pagos se comprueban contra
 * los cargos que cubren.
 *
 * Un evento que no vale **no cuenta**: se queda en el libro y se apunta en
 * `book.rejected` con su `code` (lo hace `Book.fold`).
 */
export function foldPayments(
  book: Book,
  houseState: HouseState,
  chargeState: ChargeState,
): PaymentState {
  const reductor = (estado: PaymentState, evento: Event): PaymentState => {
    switch (evento.kind) {
      case "payment_created": {
        // Las reglas las comprueba `canEmitPayment` con el estado de este
        // momento (el de los pagos que ya hay en el libro).
        const permiso = canEmitPayment(
          houseState,
          chargeState,
          evento.kind,
          evento.author,
          evento.data,
          estado,
        );
        if (permiso !== true) throw new Rejected(permiso);
        const pago = pagoDe(evento, houseState, chargeState);
        return { ...estado, payments: { ...estado.payments, [pago.paymentId]: pago } };
      }
      case "payment_deleted": {
        const permiso = canEmitPayment(
          houseState,
          chargeState,
          evento.kind,
          evento.author,
          evento.data,
          estado,
        );
        if (permiso !== true) throw new Rejected(permiso);
        const paymentId = textoDe(evento.data, "paymentId");
        const pagos = { ...estado.payments };
        // El pago existe (eso lo ha comprobado `canEmitPayment`).
        if (paymentId !== null) delete pagos[paymentId];
        return {
          ...estado,
          payments: pagos,
          deleted: paymentId === null ? estado.deleted : {
            ...estado.deleted,
            [paymentId]: evento.at,
          },
        };
      }
      case "payment_confirmed":
      case "payment_rejected": {
        const permiso = canEmitPayment(
          houseState,
          chargeState,
          evento.kind,
          evento.author,
          evento.data,
          estado,
        );
        if (permiso !== true) throw new Rejected(permiso);
        const paymentId = textoDe(evento.data, "paymentId");
        const actual = paymentId === null ? undefined : estado.payments[paymentId];
        if (actual === undefined) throw new Rejected("payment_not_found");
        const decidido: HousePayment = {
          ...actual,
          status: evento.kind === "payment_confirmed" ? "confirmed" : "rejected",
          decidedById: evento.author,
          decidedAt: evento.at,
        };
        return {
          ...estado,
          payments: { ...estado.payments, [decidido.paymentId]: decidido },
        };
      }
      default:
        // Un evento de un tipo que los pagos no conocen: no cuenta (qué tipos
        // de evento hay lo decide otra cosa, aquí no se decide).
        throw new Rejected("unknown_kind");
    }
  };
  return book.fold(reductor, emptyPaymentState());
}

/**
 * Un pago tal y como lo ve quien pregunta (el `ExpensePayment` de
 * `core/src/types.ts`).
 *
 * `houseState` es el estado de la casa (para los nombres) y `chargeState` el de
 * los cargos (para los nombres y los importes de los cargos que cubre).
 */
export function paymentOut(
  payment: HousePayment,
  houseState: HouseState,
  chargeState: ChargeState,
): ExpensePayment {
  // El bote va primero y los demás por persona (el mismo orden en todos los
  // dispositivos).
  const payers: ExpensePayment["payers"] = [...payment.payers].sort(porPagador).map((pagador) => ({
    userId: pagador.userId,
    // En local no hay nombre de usuario: la persona es su id. El bote no tiene
    // persona ni nombre de usuario.
    username: pagador.userId === null ? null : "",
    name: pagador.userId === null ? null : nombreDe(houseState, pagador.userId),
    amountCents: pagador.amountCents,
  }));
  // Los cargos que cubre, por periodo.
  const charges: ExpensePayment["charges"] = payment.chargeIds
    .map((chargeId) => chargeState.charges[chargeId])
    .filter((cargo): cargo is HouseCharge => cargo !== undefined)
    .sort(porPeriodo)
    .map((cargo) => ({
      id: cargo.chargeId,
      period: cargo.period,
      name: cargo.name,
      // Lo **previsto** del cargo: lo que se esperaba pagar (si el cargo ya
      // está pagado, lo previsto se guarda aparte).
      amountCents: previstoDe(cargo),
    }));
  // Lo pagado de verdad es lo que puso cada uno; lo previsto, lo que cubren
  // los cargos. La diferencia se ve tal cual (con su signo).
  const amountCents = payment.payers.reduce((total, pagador) => total + pagador.amountCents, 0);
  const plannedCents = charges.reduce((total, cargo) => total + cargo.amountCents, 0);
  return {
    id: payment.paymentId,
    expenseId: payment.expenseId,
    isPurchase: payment.isPurchase,
    paidAt: payment.paidAt,
    note: payment.note,
    status: payment.status,
    amountCents,
    plannedCents,
    differenceCents: amountCents - plannedCents,
    payers,
    charges,
    createdById: payment.createdById,
    createdAt: new Date(payment.createdAt).toISOString(),
    decidedById: payment.decidedById,
    decidedAt: payment.decidedAt === null ? null : new Date(payment.decidedAt).toISOString(),
  };
}

/**
 * Dice si quien firma puede emitir ese evento sobre los pagos.
 *
 * Devuelve `true` o el **`code`** del error: `"not_member"`, `"not_creator"`,
 * `"not_pending"`, `"not_treasurer"`, `"own_needs_other_treasurer"`,
 * `"payment_not_found"`, `"charge_not_found"`, `"charges_mixed"`,
 * `"charge_already_paid"`, `"payer_not_member"` o `"pot_needs_treasurer"`.
 *
 * `paymentState` es el estado de los pagos: hace falta para las reglas que son
 * del pago (quién lo registró, si sigue pendiente, si lo cubre ya otro pago y
 * la regla 13), que el estado de la casa no trae. Es **opcional** para que la
 * llamada se pueda hacer tal cual (con los cinco argumentos): sin él, de esas
 * reglas solo se puede decir que el pago no se conoce (`"payment_not_found"`).
 *
 * **Nunca** lanza: devuelve `true` o el `code`.
 */
export function canEmitPayment(
  houseState: HouseState,
  chargeState: ChargeState,
  kind: string,
  author: string,
  data: Record<string, unknown>,
  paymentState?: PaymentState,
): true | string {
  switch (kind) {
    case "payment_created": {
      // Cualquiera de la casa registra un pago (un `member`, un `editor` o un
      // `admin`).
      if (!esMiembro(houseState, author)) return "not_member";
      // El id del pago: un texto, y no uno que ya exista.
      const paymentId = textoDe(data, "paymentId");
      if (paymentId === null) return "payment_not_found";
      if (paymentState !== undefined && Object.hasOwn(paymentState.payments, paymentId)) {
        return "payment_not_found";
      }
      // Los cargos que cubre: tienen que existir.
      const cargos = cargosDe(chargeState, data);
      if (cargos === null) return "charge_not_found";
      // Y ser todos del mismo gasto (o uno suelto).
      if (!sonDelMismoGasto(cargos)) return "charges_mixed";
      // El `paidBy` de cada pagador (quién puso el dinero de verdad): solo ese
      // pagador puede ponerlo, y el que lo puso tiene que ser de la casa. Se
      // mira **antes** que los pagadores: lo que no tiene forma no vale (como
      // en el servidor, donde el cuerpo se valida antes que el permiso).
      if (!paidByesValidos(houseState, author, data)) return "validation";
      // Los pagadores: una lista con al menos uno, cada uno de la casa (o el
      // bote) con un importe entero de un céntimo o más, y sin repetirse.
      const pagadores = pagadoresDe(houseState, data);
      if (pagadores === null) return "payer_not_member";
      // Pagar desde el bote es cosa del tesorero.
      if (pagadores.some((pagador) => pagador.userId === null) && !esTesorero(houseState, author)) {
        return "pot_needs_treasurer";
      }
      // Un cargo no puede estar en dos pagos: un pago rechazado no cuenta, así
      // que su cargo se puede volver a cubrir.
      if (paymentState !== undefined && cubreOtroPago(paymentState, cargos)) {
        return "charge_already_paid";
      }
      // El día que se pagó.
      if (!esFechaDePago(textoDe(data, "paidAt"))) return "payment_not_found";
      // La nota, si viene, es un texto.
      if (trae(data, "note") && textoDe(data, "note") === null) return "payment_not_found";
      // El gasto, si viene, es un texto.
      if (trae(data, "expenseId") && textoDe(data, "expenseId") === null) {
        return "payment_not_found";
      }
      return true;
    }
    case "payment_deleted": {
      if (!esMiembro(houseState, author)) return "not_member";
      const pago = pagoDeLosDatos(data, paymentState);
      if (pago === null) {
        // Borrar lo que ya está borrado no tiene efecto (lo mismo hecho dos
        // veces). Lo que no existe, sí es un rechazo.
        if (kind === "payment_deleted" && estaBorrado(paymentState, data)) return NOOP;
        return "payment_not_found";
      }
      // Solo quien lo registró puede borrarlo.
      if (pago.createdById !== author) return "not_creator";
      // Y solo mientras está pendiente (regla 12: lo decidido no se toca).
      if (pago.status !== "pending") return "not_pending";
      return true;
    }
    case "payment_confirmed":
    case "payment_rejected": {
      if (!esMiembro(houseState, author)) return "not_member";
      // Solo un tesorero decide (como en el servidor).
      if (!esTesorero(houseState, author)) return "not_treasurer";
      const pago = pagoDeLosDatos(data, paymentState);
      if (pago === null) return "payment_not_found";
      // El estado ya es el que quiere el evento: no tiene efecto (lo mismo
      // hecho dos veces).
      const quiere = kind === "payment_confirmed" ? "confirmed" : "rejected";
      if (pago.status === quiere) return NOOP;
      // Lo decidido en el otro sentido choca: es un rechazo (con el mismo
      // `code` de antes).
      if (pago.status !== "pending") return "not_pending";
      // Regla 13: lo tuyo lo tiene que decidir otro tesorero.
      if (
        pago.payers.some((pagador) => pagador.userId === author) &&
        hayOtroTesorero(houseState, author)
      ) {
        return "own_needs_other_treasurer";
      }
      return true;
    }
    default:
      // Un tipo de evento que los pagos no conocen: que lo valide otra cosa.
      return true;
  }
}

/**
 * El pago que crea un `payment_created`.
 *
 * Lanza `Rejected` si el evento no vale: eso ya lo ha comprobado
 * `canEmitPayment`, pero aquí no se fía nadie.
 */
function pagoDe(evento: Event, houseState: HouseState, chargeState: ChargeState): HousePayment {
  const paymentId = textoDe(evento.data, "paymentId");
  if (paymentId === null) throw new Rejected("payment_not_found");
  const paidAt = textoDe(evento.data, "paidAt");
  if (paidAt === null) throw new Rejected("payment_not_found");
  const cargos = cargosDe(chargeState, evento.data);
  if (cargos === null) throw new Rejected("charge_not_found");
  // El `paidBy` de los pagadores (quién puso el dinero de verdad): eso ya lo
  // ha comprobado `canEmitPayment`, pero aquí no se fía nadie.
  if (!paidByesValidos(houseState, evento.author, evento.data)) throw new Rejected("validation");
  const pagadores = pagadoresDe(houseState, evento.data);
  if (pagadores === null) throw new Rejected("payer_not_member");
  // El gasto del pago: el que dice el evento o, si no dice ninguno, el de sus
  // cargos (el de un cargo suelto es `null`).
  const expenseId = textoDe(evento.data, "expenseId") ?? cargos[0].expenseId;
  // Si paga **solo** el bote, el tesorero que lo registra lo da por bueno: el
  // pago nace confirmado (como en el servidor).
  const soloElBote = pagadores.every((pagador) => pagador.userId === null);
  return {
    paymentId,
    expenseId,
    // El pago de una compra (L4.5) se guarda tal cual.
    isPurchase: evento.data.isPurchase === true,
    paidAt,
    note: textoDe(evento.data, "note"),
    status: soloElBote ? "confirmed" : "pending",
    payers: pagadores,
    chargeIds: cargos.map((cargo) => cargo.chargeId),
    createdById: evento.author,
    createdAt: evento.at,
    decidedById: soloElBote ? evento.author : null,
    decidedAt: soloElBote ? evento.at : null,
  };
}

/**
 * Si el pago del evento **ya estaba borrado**.
 *
 * Sin el estado de los pagos no se puede saber: entonces no se sabe ninguno.
 */
function estaBorrado(
  paymentState: PaymentState | undefined,
  data: Record<string, unknown>,
): boolean {
  const paymentId = textoDe(data, "paymentId");
  if (paymentId === null) return false;
  if (paymentState === undefined) return false;
  return Object.hasOwn(paymentState.deleted, paymentId);
}

/**
 * El pago que busca el evento, o `null` si no se sabe de él.
 *
 * Sin el estado de los pagos no se puede saber cuál es: entonces no se sabe
 * ninguno.
 */
function pagoDeLosDatos(
  data: Record<string, unknown>,
  paymentState?: PaymentState,
): HousePayment | null {
  const paymentId = textoDe(data, "paymentId");
  if (paymentId === null) return null;
  if (paymentState === undefined) return null;
  return paymentState.payments[paymentId] ?? null;
}

/**
 * Los cargos que cubre el pago, o `null` si no vale la lista.
 *
 * Los cargos tienen que **existir** en el estado de los cargos: un cargo que
 * no existe no cubre nada.
 */
function cargosDe(chargeState: ChargeState, data: Record<string, unknown>): HouseCharge[] | null {
  const ids = listaDe(data, "chargeIds");
  if (ids === null || ids.length === 0) return null;
  const cargos: HouseCharge[] = [];
  for (const id of ids) {
    if (typeof id !== "string") return null;
    const cargo = chargeState.charges[id];
    if (cargo === undefined) return null;
    cargos.push(cargo);
  }
  return cargos;
}

/**
 * Si los cargos de un pago son del mismo gasto (o uno suelto).
 *
 * Como en el servidor: un cargo suelto solo puede ir solo, y los de un gasto
 * tienen que ser **todos** del mismo.
 */
function sonDelMismoGasto(cargos: HouseCharge[]): boolean {
  const conGasto = cargos.filter((cargo) => cargo.expenseId !== null);
  const sueltos = cargos.length - conGasto.length;
  if (sueltos > 0) return sueltos === 1 && conGasto.length === 0;
  const gastos = new Set(conGasto.map((cargo) => cargo.expenseId));
  return gastos.size <= 1;
}

/**
 * Si alguno de los cargos lo cubre ya un pago que **no** está rechazado.
 *
 * Un pago rechazado no cuenta: su cargo se puede volver a cubrir.
 */
function cubreOtroPago(paymentState: PaymentState, cargos: HouseCharge[]): boolean {
  for (const pago of Object.values(paymentState.payments)) {
    if (pago.status === "rejected") continue;
    for (const cargo of cargos) {
      if (pago.chargeIds.includes(cargo.chargeId)) return true;
    }
  }
  return false;
}

/**
 * Los pagadores del pago, o `null` si no valen.
 *
 * Cada pagador es una persona de la casa (o el bote, que es el `userId: null`)
 * con un importe entero de un céntimo o más. Nadie paga dos veces en el mismo
 * pago (el bote tampoco).
 */
function pagadoresDe(houseState: HouseState, data: Record<string, unknown>): HousePayer[] | null {
  const lista = listaDe(data, "payers");
  if (lista === null || lista.length === 0) return null;
  const pagadores: HousePayer[] = [];
  const vistos = new Set<string | null>();
  for (const entrada of lista) {
    const userId = userIdDe(entrada);
    if (userId === undefined) return null;
    const amountCents = numeroDe(entrada, "amountCents");
    if (amountCents === null || !Number.isInteger(amountCents) || amountCents < 1) return null;
    // El bote (`null`) también cuenta: dos nulos son el mismo pagador.
    if (vistos.has(userId)) return null;
    vistos.add(userId);
    // Quien paga tiene que estar en la casa.
    if (userId !== null && !Object.hasOwn(houseState.members, userId)) return null;
    // El `paidBy` del pagador: quién puso el dinero de verdad (si no fue él).
    const paidBy = paidByDe(entrada);
    if (paidBy === undefined) return null;
    pagadores.push({ userId, amountCents, paidBy });
  }
  return pagadores;
}

/**
 * El `paidBy` de un pagador: `null` si no lo trae, y `undefined` si no vale.
 *
 * Lo que vale es un objeto con un `userId` (un texto): el `contactId` no se
 * guarda (los contactos son de L6.2 y no tienen `personId`).
 */
function paidByDe(entrada: unknown): HousePaidBy | null | undefined {
  if (typeof entrada !== "object" || entrada === null) return undefined;
  if (!Object.hasOwn(entrada, "paidBy")) return null;
  const valor: unknown = Reflect.get(entrada, "paidBy");
  if (typeof valor !== "object" || valor === null) return undefined;
  const userId: unknown = Reflect.get(valor, "userId");
  if (typeof userId !== "string") return undefined;
  return { userId };
}

/**
 * Si los `paidBy` de los pagadores del evento valen.
 *
 * - El `paidBy` tiene que ser un objeto con un `userId` (un texto).
 * - Solo **ese pagador** puede ponerlo: ni el tesorero que registra el pago
 *   puede ponerlo en su lugar.
 * - El que puso el dinero de verdad tiene que ser una **persona de la casa**.
 * - El **bote** no puede tener `paidBy`: no es una persona.
 */
function paidByesValidos(
  houseState: HouseState,
  author: string,
  data: Record<string, unknown>,
): boolean {
  const lista = listaDe(data, "payers");
  if (lista === null) return false;
  for (const entrada of lista) {
    const paidBy = paidByDe(entrada);
    // `undefined` es que el `paidBy` no vale (no es un objeto con un `userId`).
    if (paidBy === undefined) return false;
    if (paidBy === null) continue;
    const userId = userIdDe(entrada);
    // El bote no es una persona: no puede tener `paidBy`.
    if (userId === null || userId === undefined) return false;
    // Solo ese pagador puede ponerlo.
    if (userId !== author) return false;
    // Y el que puso el dinero de verdad tiene que ser de la casa.
    if (!Object.hasOwn(houseState.members, paidBy.userId)) return false;
  }
  return true;
}

/** El `userId` de un pagador: un texto, `null` (el bote) o `undefined` si no vale. */
function userIdDe(entrada: unknown): string | null | undefined {
  if (typeof entrada !== "object" || entrada === null) return undefined;
  const valor: unknown = Reflect.get(entrada, "userId");
  if (valor === null) return null;
  return typeof valor === "string" ? valor : undefined;
}

/** Si el día que se pagó es una fecha ("YYYY-MM-DD", con un día de 1 a 31). */
function esFechaDePago(fecha: string | null): boolean {
  if (fecha === null) return false;
  const coincidencia = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fecha);
  if (coincidencia === null) return false;
  const dia = Number(coincidencia[3]);
  return dia >= 1 && dia <= 31;
}

/** Lo previsto de un cargo: lo que se esperaba pagar. */
function previstoDe(cargo: HouseCharge): number {
  return cargo.plannedAmountCents ?? cargo.amountCents;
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

/** Ordena por pagador: el bote primero y los demás por persona. */
function porPagador(a: HousePayer, b: HousePayer): number {
  if (a.userId === null && b.userId === null) return 0;
  if (a.userId === null) return -1;
  if (b.userId === null) return 1;
  return a.userId < b.userId ? -1 : a.userId > b.userId ? 1 : 0;
}

/** Ordena por periodo (orden de texto): el mismo en todos los dispositivos. */
function porPeriodo(a: HouseCharge, b: HouseCharge): number {
  return a.period < b.period ? -1 : a.period > b.period ? 1 : 0;
}

/** Un texto de los datos de un evento, o `null` si no es una cadena. */
function textoDe(data: Record<string, unknown>, campo: string): string | null {
  const valor: unknown = Reflect.get(data, campo);
  return typeof valor === "string" ? valor : null;
}

/** Un número de los datos de un evento, o `null` si no es un número. */
function numeroDe(datos: unknown, campo: string): number | null {
  if (typeof datos !== "object" || datos === null) return null;
  const valor: unknown = Reflect.get(datos, campo);
  return typeof valor === "number" && Number.isFinite(valor) ? valor : null;
}

/** La lista de los datos de un evento, o `null` si no hay lista. */
function listaDe(datos: unknown, campo: string): unknown[] | null {
  if (typeof datos !== "object" || datos === null) return null;
  const valor: unknown = Reflect.get(datos, campo);
  return Array.isArray(valor) ? valor : null;
}

/** Si los datos del evento traen ese campo (aunque valga `null`). */
function trae(data: Record<string, unknown>, campo: string): boolean {
  return Object.hasOwn(data, campo);
}

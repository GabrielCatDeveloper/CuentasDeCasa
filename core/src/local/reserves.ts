// Las reservas del bote: lo que se **aparta** para los gastos anuales (el IBI,
// etc.). Las hace **a mano el tesorero** y cada una tiene sus movimientos (apartar
// dinero, usarlo para pagar y sacarlo para una emergencia).
// Las reglas son las del servidor de Deno (ver
// `../Server/src/modules/reserves/routes.ts` y `movements.ts`): solo el tesorero
// hace nada de esto, apartar dinero **no baja la caja del bote** (el dinero sigue
// en el bote, pero deja de estar libre), una emergencia saca lo que hay apartado y
// lo que sale queda **por reponer**, y una reserva con dinero o algo por reponer no
// se puede borrar.
// Un evento que no vale **no cuenta**: se queda en el libro y `Book.fold` lo
// apunta en `book.rejected` con su `code` (para depurar).
// El dinero va en **céntimos enteros** (nunca decimales).
import type { MemberIncome, Reserve } from "../types.ts";
import { type Book, Rejected } from "./book.ts";
import { foldCharges } from "./charges.ts";
import { type ContributionState, foldContributions } from "./contributions.ts";
import { type ReserveMovementInput, reserveTotals } from "./domain/reserve-totals.ts";
import { type Event } from "./events.ts";
import { type ExpenseState } from "./expenses.ts";
import { type HouseState } from "./house.ts";
import { foldPayments, type PaymentState } from "./payments.ts";
import { foldRefunds, type RefundState } from "./refunds.ts";

/** Un movimiento de una reserva, tal y como lo ve el estado plegado. */
export interface HouseReserveMovement {
  /** El id del movimiento. */
  movementId: string;
  /** Qué pasó con el dinero. */
  kind: "deposit" | "use" | "emergency";
  /** El importe, en céntimos. */
  amountCents: number;
  /** Una nota; null si no la hay. */
  note: string | null;
  /** Quién lo hizo. */
  createdById: string;
  /** Cuándo se hizo (el `at` del evento), en milisegundos desde 1970. */
  createdAt: number;
}

/** Una reserva del bote, tal y como la ve el estado plegado. */
export interface HouseReserve {
  /** El id de la reserva. */
  reserveId: string;
  /** El gasto del que sale la reserva; null si la reserva es libre. */
  expenseId: string | null;
  /** El nombre de la reserva. */
  name: string;
  /** El objetivo: lo que se quiere llegar a apartar. */
  targetCents: number;
  /** Sus movimientos. */
  movements: HouseReserveMovement[];
}

/** El estado de las reservas de una casa. */
export interface ReserveState {
  /** Las reservas, por id. */
  reserves: Record<string, HouseReserve>;
  /** Las reservas borradas, por id (y cuándo se borraron). */
  deleted: Record<string, number>;
}

/**
 * Un cambio de la caja del bote: cuánto dinero hay en él desde un instante.
 *
 * La caja no se guarda: se guarda **lo que le pasa**, con el instante en que
 * pasa (como en el servidor, que la lee en la base de datos en el momento de
 * apartar el dinero).
 */
interface CambioDeCaja {
  /** El instante en el que cuenta (el `at` del suceso que lo provoca). */
  at: number;
  /** Cuánto cambia la caja: positivo si entra dinero, negativo si sale. */
  delta: number;
}

/**
 * El estado inicial (antes de plegar nada).
 *
 * Cada llamada da un estado **nuevo**: el de antes no se toca nunca.
 */
export function emptyReserveState(): ReserveState {
  return { reserves: {}, deleted: {} };
}

/**
 * Pliega las reservas de una casa.
 *
 * `houseState` es el estado de la casa (para saber quién es tesorera) y
 * `expenseState` el del catálogo de gastos (para saber el nombre y el importe
 * de un gasto).
 *
 * `ingresos` son los ingresos **descifrados** de cada persona: los cargos se
 * pliegan con ellos (como en el cliente), para que los tres caminos den los
 * mismos cargos.
 *
 * Para saber cuánto dinero **libre** hay en el bote (lo único que se puede
 * apartar) hace falta la caja: sale de las aportaciones confirmadas, de lo que
 * ha salido de ella y de lo que se ha devuelto, y eso se calcula con los mismos
 * estados que el saldo (L4.6 y L5.9), plegados del **mismo** libro.
 *
 * La caja se mira **en el momento de cada suceso** (como en el servidor, que la
 * lee dentro de la transacción): apartar dinero antes de que haya dinero en el
 * bote no vale, aunque más tarde haya.
 *
 * Un evento que no vale **no cuenta**: se queda en el libro y se apunta en
 * `book.rejected` con su `code` (lo hace `Book.fold`).
 */
export function foldReserves(
  book: Book,
  houseState: HouseState,
  expenseState: ExpenseState,
  ingresos: Record<string, MemberIncome>,
): ReserveState {
  // La caja del bote: lo que hay para apartar (o para lo que sea). Los estados
  // que la hacen salen del mismo libro (los pliega este módulo, porque el
  // reductor solo recibe el libro y la casa). Plegarlos vuelve a llenar
  // `book.rejected`, así que al final solo quedan los rechazos de las reservas.
  const cargos = foldCharges(book, houseState, expenseState, relojDelLibro(book), ingresos);
  const aportaciones = foldContributions(book, houseState);
  const pagos = foldPayments(book, houseState, cargos);
  const devoluciones = foldRefunds(book, houseState, ingresos);
  // La línea del tiempo de la caja: lo que hay en el bote en cada instante.
  const caja = lineaDeCaja(aportaciones, pagos, devoluciones);

  const reductor = (estado: ReserveState, evento: Event): ReserveState => {
    switch (evento.kind) {
      case "reserve_created":
        return creaReserva(estado, evento, houseState, expenseState);
      case "reserve_updated":
        return cambiaReserva(estado, evento, houseState);
      case "reserve_deleted":
        return borraReserva(estado, evento, houseState);
      case "reserve_deposit":
        return apartaDinero(estado, evento, houseState, caja);
      case "reserve_emergency":
        return sacaDinero(estado, evento, houseState, "emergency");
      case "reserve_use":
        return sacaDinero(estado, evento, houseState, "use");
      default:
        // Un evento de un tipo que las reservas no conocen: no cuenta (qué tipos
        // de evento hay lo decide otra cosa, aquí no se decide).
        throw new Rejected("unknown_kind");
    }
  };
  return book.fold(reductor, emptyReserveState());
}

/**
 * Una reserva, tal y como la ve quien pregunta: el `Reserve` de
 * `core/src/types.ts`, con sus tres cifras y sus movimientos (del más nuevo al
 * más viejo).
 *
 * `houseState` es el estado de la casa (para los nombres de los miembros).
 */
export function reserveOut(reserve: HouseReserve, houseState: HouseState): Reserve {
  const totales = reserveTotals(movimientosDeCuenta(reserve), reserve.targetCents);
  return {
    id: reserve.reserveId,
    expenseId: reserve.expenseId,
    name: reserve.name,
    targetCents: reserve.targetCents,
    reservedCents: totales.reservedCents,
    toReplenishCents: totales.toReplenishCents,
    missingCents: totales.missingCents,
    // Los movimientos, del más nuevo al más viejo (como en el servidor).
    movements: [...reserve.movements].sort(porMovimientoMasNuevo).map((movimiento) => ({
      id: movimiento.movementId,
      kind: movimiento.kind,
      amountCents: movimiento.amountCents,
      note: movimiento.note,
      // Quién hizo el movimiento: su persona de la casa.
      createdBy: {
        userId: movimiento.createdById,
        // En local no hay nombre de usuario: la persona es su id.
        username: "",
        name: nombreDe(houseState, movimiento.createdById),
      },
      createdAt: new Date(movimiento.createdAt).toISOString(),
    })),
  };
}

/**
 * Lo que hay **apartado** en todas las reservas de la casa (la suma de sus
 * `reservedCents`).
 *
 * Es lo que el saldo del bote enseña como `potReservedCents`.
 */
export function reservadoDeLaCasa(reserveState: ReserveState): number {
  let apartado = 0;
  for (const reserva of Object.values(reserveState.reserves)) {
    apartado += reserveTotals(movimientosDeCuenta(reserva), reserva.targetCents).reservedCents;
  }
  return apartado;
}

/**
 * La línea del tiempo de la caja del bote: lo que hay en el bote en cada
 * instante.
 *
 * Solo se guardan los **cambios**, con el instante en el que cuentan: una
 * aportación o un pago solo valen a partir de que se **confirman** (hasta
 * entonces el dinero no es de la casa), y una devolución sale del bote en
 * cuanto se registra.
 */
function lineaDeCaja(
  contributionState: ContributionState,
  paymentState: PaymentState,
  refundState: RefundState,
): CambioDeCaja[] {
  const cambios: CambioDeCaja[] = [];

  // Lo recogido: las aportaciones **confirmadas**.
  for (const aportacion of Object.values(contributionState.contributions)) {
    if (aportacion.status !== "confirmed") continue;
    cambios.push({
      at: aportacion.decidedAt ?? aportacion.createdAt,
      delta: aportacion.amountCents,
    });
  }

  // Lo que salió del bote: los pagos **confirmados** en los que el bote puso
  // algo (un pagador sin persona es el bote).
  for (const pago of Object.values(paymentState.payments)) {
    if (pago.status !== "confirmed") continue;
    let delBote = 0;
    for (const pagador of pago.payers) {
      if (pagador.userId !== null) continue;
      delBote += pagador.amountCents;
    }
    if (delBote === 0) continue;
    cambios.push({ at: pago.decidedAt ?? pago.createdAt, delta: -delBote });
  }

  // Lo que se le devolvió a alguien: también sale del bote.
  for (const devolucion of Object.values(refundState.refunds)) {
    cambios.push({ at: devolucion.createdAt, delta: -devolucion.amountCents });
  }

  return cambios;
}

/** La caja del bote en un instante: lo que había hasta entonces. */
function cajaEn(cambios: CambioDeCaja[], at: number): number {
  let caja = 0;
  for (const cambio of cambios) {
    // Un cambio que pasa más tarde que el instante que se mira todavía no ha
    // pasado.
    if (cambio.at > at) continue;
    caja += cambio.delta;
  }
  return caja;
}

/**
 * Crea una reserva (el `reserve_created`).
 *
 * El nombre y el objetivo salen del **gasto** de la reserva; si la reserva es
 * libre (sin gasto), tienen que venir en el suceso.
 */
function creaReserva(
  estado: ReserveState,
  evento: Event,
  houseState: HouseState,
  expenseState: ExpenseState,
): ReserveState {
  exigeTesorera(houseState, evento);
  const reserveId = textoDe(evento.data, "reserveId");
  // El id de la reserva: no puede haber dos con el mismo (como con los gastos).
  if (reserveId === null || Object.hasOwn(estado.reserves, reserveId)) {
    throw new Rejected("reserve_not_found");
  }

  // El gasto del que sale la reserva (o `null` si la reserva es libre).
  const expenseId = expenseIdDe(evento.data);

  let name: string;
  let targetCents: number;
  if (expenseId === null) {
    // Una reserva **libre**: el nombre y el objetivo vienen en el suceso.
    const nombre = textoDe(evento.data, "name");
    const objetivo = numeroDe(evento.data, "targetCents");
    if (nombre === null || nombre.length === 0 || objetivo === null) {
      throw new Rejected("validation");
    }
    name = nombre;
    targetCents = objetivo;
  } else {
    // Una reserva **de un gasto**: el gasto tiene que estar en la casa.
    const gasto = expenseState.expenses[expenseId];
    if (gasto === undefined) throw new Rejected("expense_not_found");
    // Del gasto salen el nombre y el objetivo (su importe).
    name = gasto.name;
    targetCents = gasto.amountCents;
  }

  // El objetivo: un entero mayor que cero.
  if (!Number.isInteger(targetCents) || targetCents < 1) throw new Rejected("validation");

  const reserva: HouseReserve = {
    reserveId,
    expenseId,
    name,
    targetCents,
    movements: [],
  };
  return { ...estado, reserves: { ...estado.reserves, [reserveId]: reserva } };
}

/**
 * Cambia una reserva (el `reserve_updated`): su nombre o su objetivo.
 *
 * El gasto de la reserva no se toca.
 */
function cambiaReserva(
  estado: ReserveState,
  evento: Event,
  houseState: HouseState,
): ReserveState {
  exigeTesorera(houseState, evento);
  const reserveId = textoDe(evento.data, "reserveId");
  if (reserveId === null) throw new Rejected("reserve_not_found");
  const actual = estado.reserves[reserveId];
  if (actual === undefined) throw new Rejected("reserve_not_found");

  // Algo tiene que cambiar (como en el servidor).
  const traeNombre = trae(evento.data, "name");
  const traeObjetivo = trae(evento.data, "targetCents");
  if (!traeNombre && !traeObjetivo) throw new Rejected("validation");

  let name = actual.name;
  if (traeNombre) {
    const nuevo = textoDe(evento.data, "name");
    if (nuevo === null || nuevo.length === 0) throw new Rejected("validation");
    name = nuevo;
  }

  let targetCents = actual.targetCents;
  if (traeObjetivo) {
    const nuevo = numeroDe(evento.data, "targetCents");
    if (nuevo === null || !Number.isInteger(nuevo) || nuevo < 1) {
      throw new Rejected("validation");
    }
    targetCents = nuevo;
  }

  const actualizada: HouseReserve = { ...actual, name, targetCents };
  return { ...estado, reserves: { ...estado.reserves, [reserveId]: actualizada } };
}

/**
 * Borra una reserva (el `reserve_deleted`).
 *
 * Una reserva **con dinero o por reponer** no se puede borrar: el dinero que
 * tiene apartado se quedaría sin destino.
 */
function borraReserva(
  estado: ReserveState,
  evento: Event,
  houseState: HouseState,
): ReserveState {
  exigeTesorera(houseState, evento);
  const reserveId = textoDe(evento.data, "reserveId");
  if (reserveId === null) throw new Rejected("reserve_not_found");
  const actual = estado.reserves[reserveId];
  // La reserva no existe (o ya se borró): no hay nada que borrar.
  if (actual === undefined) throw new Rejected("reserve_not_found");

  // Con dinero o con algo por reponer, la reserva se queda.
  const totales = reserveTotals(movimientosDeCuenta(actual), actual.targetCents);
  if (totales.reservedCents !== 0 || totales.toReplenishCents !== 0) {
    throw new Rejected("reserve_not_empty");
  }

  const reserves = { ...estado.reserves };
  delete reserves[reserveId];
  return {
    ...estado,
    reserves,
    deleted: { ...estado.deleted, [reserveId]: evento.at },
  };
}

/**
 * Aparta dinero del bote para una reserva (el `reserve_deposit`).
 *
 * Apartar **no baja la caja del bote**: el dinero sigue en el bote, pero deja de
 * estar libre. Solo se puede apartar lo que hay **libre** (la caja menos lo que
 * ya está apartado en las reservas de la casa).
 *
 * La caja es la de **ese momento**: como en el servidor, que la lee dentro de la
 * transacción, apartar dinero antes de que haya dinero en el bote no vale.
 */
function apartaDinero(
  estado: ReserveState,
  evento: Event,
  houseState: HouseState,
  caja: CambioDeCaja[],
): ReserveState {
  exigeTesorera(houseState, evento);
  const reserva = reservaDe(estado, evento);
  const amountCents = importeDe(evento.data);

  // Lo libre del bote: la caja de ese momento menos lo que ya está apartado (en
  // esta casa).
  const libre = cajaEn(caja, evento.at) - reservadoDeLaCasa(estado);
  if (amountCents > libre) throw new Rejected("pot_insufficient");

  return anotaMovimiento(estado, reserva, evento, "deposit", amountCents);
}

/**
 * Saca dinero de una reserva (el `reserve_emergency` y el `reserve_use`).
 *
 * Solo se puede sacar lo que hay **apartado** en la reserva. Lo que sale para
 * una emergencia queda **por reponer**: la siguiente reserva de dinero repone
 * primero lo que se debe.
 */
function sacaDinero(
  estado: ReserveState,
  evento: Event,
  houseState: HouseState,
  kind: "emergency" | "use",
): ReserveState {
  exigeTesorera(houseState, evento);
  const reserva = reservaDe(estado, evento);
  const amountCents = importeDe(evento.data);

  // Solo se puede sacar lo que hay apartado en la reserva.
  const { reservedCents } = reserveTotals(movimientosDeCuenta(reserva), reserva.targetCents);
  if (amountCents > reservedCents) throw new Rejected("reserve_insufficient");

  return anotaMovimiento(estado, reserva, evento, kind, amountCents);
}

/**
 * Anota un movimiento en su reserva.
 *
 * El movimiento lo hizo quien firmó el suceso (el tesorero).
 */
function anotaMovimiento(
  estado: ReserveState,
  reserva: HouseReserve,
  evento: Event,
  kind: "deposit" | "use" | "emergency",
  amountCents: number,
): ReserveState {
  const movimiento: HouseReserveMovement = {
    movementId: movimientoIdDe(evento.data),
    kind,
    amountCents,
    note: notaDe(evento.data),
    createdById: evento.author,
    createdAt: evento.at,
  };
  const actualizada: HouseReserve = {
    ...reserva,
    movements: [...reserva.movements, movimiento],
  };
  return { ...estado, reserves: { ...estado.reserves, [reserva.reserveId]: actualizada } };
}

/** La reserva de un suceso, o un rechazo: si no existe, no hay nada que mover. */
function reservaDe(estado: ReserveState, evento: Event): HouseReserve {
  const reserveId = textoDe(evento.data, "reserveId");
  if (reserveId === null) throw new Rejected("reserve_not_found");
  const reserva = estado.reserves[reserveId];
  if (reserva === undefined) throw new Rejected("reserve_not_found");
  return reserva;
}

/** El importe de un suceso: un entero mayor que cero. */
function importeDe(datos: Record<string, unknown>): number {
  const amountCents = numeroDe(datos, "amountCents");
  if (amountCents === null || !Number.isInteger(amountCents) || amountCents < 1) {
    throw new Rejected("validation");
  }
  return amountCents;
}

/** El id del movimiento de un suceso. */
function movimientoIdDe(datos: Record<string, unknown>): string {
  const movementId = textoDe(datos, "movementId");
  if (movementId === null || movementId.length === 0) throw new Rejected("validation");
  return movementId;
}

/** El gasto de una reserva: su id, o `null` si la reserva es libre. */
function expenseIdDe(datos: Record<string, unknown>): string | null {
  const valor: unknown = Reflect.get(datos, "expenseId");
  if (valor === undefined || valor === null) return null;
  if (typeof valor !== "string") throw new Rejected("validation");
  return valor;
}

/** La nota de un suceso, o `null` si no la hay. */
function notaDe(datos: Record<string, unknown>): string | null {
  const valor: unknown = Reflect.get(datos, "note");
  if (valor === undefined || valor === null) return null;
  if (typeof valor !== "string") throw new Rejected("validation");
  return valor;
}

/** Los movimientos de una reserva, como los cuenta `reserveTotals`. */
function movimientosDeCuenta(reserva: HouseReserve): ReserveMovementInput[] {
  return reserva.movements.map((movimiento) => ({
    id: movimiento.movementId,
    kind: movimiento.kind,
    amountCents: movimiento.amountCents,
    createdAt: new Date(movimiento.createdAt).toISOString(),
  }));
}

/** Los movimientos: del más nuevo al más viejo (y, a igualdad, del id mayor). */
function porMovimientoMasNuevo(a: HouseReserveMovement, b: HouseReserveMovement): number {
  if (a.createdAt !== b.createdAt) return b.createdAt - a.createdAt;
  if (a.movementId !== b.movementId) return a.movementId < b.movementId ? 1 : -1;
  return 0;
}

/** Si la persona es la **tesorera** de la casa. */
function esTesorera(houseState: HouseState, personId: string): boolean {
  const miembro = houseState.members[personId];
  if (miembro === undefined) return false;
  return miembro.isTreasurer;
}

/** Las reservas son del **tesorero**: si quien firma no lo es, el suceso no cuenta. */
function exigeTesorera(houseState: HouseState, evento: Event): void {
  if (!esTesorera(houseState, evento.author)) throw new Rejected("not_treasurer");
}

/** El nombre del miembro de la casa, o `""` si no se sabe. */
function nombreDe(houseState: HouseState, personId: string): string {
  const miembro = houseState.members[personId];
  if (miembro === undefined) return "";
  return miembro.name ?? "";
}

/**
 * El reloj del libro: el `at` del último suceso.
 *
 * El módulo **no** mira la hora del equipo (el reloj va inyectado): el mes que
 * manda en los cargos calculados es el del último suceso del libro.
 */
function relojDelLibro(book: Book): number {
  let mayor = 0;
  for (const evento of book.all()) {
    if (evento.at > mayor) mayor = evento.at;
  }
  return mayor;
}

/** Un texto de los datos de un evento, o `null` si no es una cadena. */
function textoDe(datos: unknown, campo: string): string | null {
  if (typeof datos !== "object" || datos === null) return null;
  const valor: unknown = Reflect.get(datos, campo);
  return typeof valor === "string" ? valor : null;
}

/** Un número de los datos de un evento, o `null` si no es un número. */
function numeroDe(datos: unknown, campo: string): number | null {
  if (typeof datos !== "object" || datos === null) return null;
  const valor: unknown = Reflect.get(datos, campo);
  return typeof valor === "number" && Number.isFinite(valor) ? valor : null;
}

/** Si los datos del evento traen ese campo (aunque valga `null`). */
function trae(datos: unknown, campo: string): boolean {
  if (typeof datos !== "object" || datos === null) return false;
  return Reflect.get(datos, campo) !== undefined;
}

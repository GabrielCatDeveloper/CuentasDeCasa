// Las devoluciones de la casa: el bote le devuelve el dinero a alguien porque
// ha puesto de más. Las registra el **tesorero** y **nacen hechas** (no tienen
// estado): el dinero sale del bote, así que la caja baja y el saldo de quien
// las recibe sube (le «cancela» la ventaja que tenía) (regla 8).
// Las reglas son las del servidor de Deno (ver
// `../Server/src/modules/refunds/routes.ts`): solo el tesorero devuelve, la
// devolución es para alguien de la casa, el importe es un entero de un céntimo
// o más y no se puede devolver más de lo que esa persona tiene a favor.
// Un evento que no vale **no cuenta**: se queda en el libro y `Book.fold` lo
// apunta en `book.rejected` con su `code` (para depurar).
// El dinero va en **céntimos enteros** (nunca decimales).
import { periodOf } from "../period.ts";
import type { MemberIncome, Refund } from "../types.ts";
import { type BalanceState, foldBalances } from "./balances.ts";
import { type Book, Rejected } from "./book.ts";
import { type ChargeState, foldCharges } from "./charges.ts";
import { type ContributionState, foldContributions } from "./contributions.ts";
import { saldoDePersona } from "./domain/balance.ts";
import { type Event } from "./events.ts";
import { foldExpenses } from "./expenses.ts";
import { type HouseState } from "./house.ts";
import { foldPayments, type PaymentState } from "./payments.ts";

/** Una devolución de la casa, tal y como la ve el estado plegado. */
export interface HouseRefund {
  /** El id de la devolución. */
  refundId: string;
  /** Quién recibe la devolución. */
  userId: string;
  /** El importe devuelto, en céntimos. */
  amountCents: number;
  /** Una nota sobre por qué se devuelve; null si no la hay. */
  note: string | null;
  /** Quién la registró. */
  createdById: string;
  /** Cuándo se registró (el `at` del evento), en milisegundos desde 1970. */
  createdAt: number;
}

/** El estado de las devoluciones de una casa. */
export interface RefundState {
  /** Las devoluciones, por id. */
  refunds: Record<string, HouseRefund>;
}

/**
 * El estado inicial (antes de plegar nada).
 *
 * Cada llamada da un estado **nuevo**: el de antes no se toca nunca.
 */
export function emptyRefundState(): RefundState {
  return { refunds: {} };
}

/**
 * Pliega las devoluciones de una casa.
 *
 * `houseState` es el estado de la casa (para saber quién es tesorera).
 *
 * `ingresos` son los ingresos **descifrados** de cada persona: los cargos se
 * pliegan con ellos (como en el cliente), para que el crédito de quien recibe
 * sea el de los mismos cargos que ve la casa.
 *
 * Para saber lo que tiene a favor quien recibe, los estados de los cargos, las
 * aportaciones y los pagos salen del **mismo libro** (los pliega este módulo,
 * porque el reductor solo recibe el libro y la casa). El reloj de esos plegados
 * es el del libro (el `at` del último suceso): el módulo **no** mira la hora.
 *
 * Un evento que no vale **no cuenta**: se queda en el libro y se apunta en
 * `book.rejected` con su `code` (lo hace `Book.fold`).
 */
export function foldRefunds(
  book: Book,
  houseState: HouseState,
  ingresos: Record<string, MemberIncome>,
): RefundState {
  // Lo que la casa sabe cuando se pliega: los cargos, las aportaciones y los
  // pagos (con el reloj del libro).
  const gastos = foldExpenses(book, houseState);
  const cargos = foldCharges(book, houseState, gastos, relojDelLibro(book), ingresos);
  const aportaciones = foldContributions(book, houseState);
  const pagos = foldPayments(book, houseState, cargos);

  const reductor = (estado: RefundState, evento: Event): RefundState => {
    switch (evento.kind) {
      case "refund_created": {
        // Solo la **tesorera** de la casa devuelve.
        if (!esTesorera(houseState, evento.author)) throw new Rejected("not_treasurer");
        // La devolución es para alguien de la casa.
        const userId = textoDe(evento.data, "userId");
        if (userId === null || !Object.hasOwn(houseState.members, userId)) {
          throw new Rejected("member_not_found");
        }
        // El importe: un entero de un céntimo o más.
        const amountCents = numeroDe(evento.data, "amountCents");
        if (amountCents === null || !Number.isInteger(amountCents) || amountCents < 1) {
          throw new Rejected("validation");
        }
        // La devolución necesita su id (es lo que la distingue de las demás).
        const refundId = textoDe(evento.data, "refundId");
        if (refundId === null || Object.hasOwn(estado.refunds, refundId)) {
          throw new Rejected("validation");
        }
        // La nota: si viene, es un texto.
        const note = notaDe(evento.data);
        // No se puede devolver más de lo que esa persona tiene a favor: el
        // crédito es su saldo de ahora (con las devoluciones ya registradas),
        // el mismo que ve el saldo de la casa.
        const credito = creditoDe(houseState, cargos, aportaciones, pagos, estado, userId);
        if (amountCents > credito) throw new Rejected("refund_too_big");
        // La devolución **nace hecha**: no tiene estado y no se cambia.
        const devolucion: HouseRefund = {
          refundId,
          userId,
          amountCents,
          note,
          createdById: evento.author,
          createdAt: evento.at,
        };
        return { ...estado, refunds: { ...estado.refunds, [refundId]: devolucion } };
      }
      default:
        // Un evento de un tipo que las devoluciones no conocen: no cuenta (qué
        // tipos de evento hay lo decide otra cosa, aquí no se decide).
        throw new Rejected("unknown_kind");
    }
  };
  return book.fold(reductor, emptyRefundState());
}

/**
 * Una devolución, tal y como la ve quien pregunta: el `Refund` de
 * `core/src/types.ts`.
 *
 * `houseState` es el estado de la casa (para los nombres de los miembros).
 */
export function refundOut(refund: HouseRefund, houseState: HouseState): Refund {
  return {
    id: refund.refundId,
    userId: refund.userId,
    // En local no hay nombre de usuario: la persona es su id.
    username: "",
    name: nombreDe(houseState, refund.userId),
    amountCents: refund.amountCents,
    note: refund.note,
    createdById: refund.createdById,
    createdAt: new Date(refund.createdAt).toISOString(),
  };
}

/**
 * A quién hay que devolverle dinero al acabar el mes.
 *
 * Solo sale quien ha pedido que se le devuelva (el modo de excedente `"refund"`)
 * y **está a favor** (su saldo es negativo).
 *
 * El saldo es el de siempre, pero **hasta el final del mes pedido** (las
 * partes, las aportaciones y los pagos de ese mes **y** de los anteriores).
 */
export function refundsDueOf(
  houseState: HouseState,
  balanceState: BalanceState,
  period: string,
): { userId: string; creditCents: number }[] {
  const refundsDue: { userId: string; creditCents: number }[] = [];
  // Solo los miembros de la casa, y solo los que han pedido que se lo devuelvan
  // (los que prefieren que se les compense no salen).
  for (const miembro of Object.values(houseState.members)) {
    if (miembro.surplus !== "refund") continue;
    const userId = miembro.personId;
    // El saldo hasta el final del mes pedido: las mismas cuentas de siempre,
    // pero incluyendo ese mes.
    const saldo = saldoHasta(period, balanceState, userId);
    // A favor es saldo negativo: lo que hay que devolverle.
    if (saldo >= 0) continue;
    refundsDue.push({ userId, creditCents: -saldo });
  }
  // Por `userId`: el mismo orden en todos los dispositivos.
  refundsDue.sort((a, b) => (a.userId < b.userId ? -1 : a.userId > b.userId ? 1 : 0));
  return refundsDue;
}

/**
 * Lo que una persona tiene a favor ahora mismo: su crédito.
 *
 * Es su saldo de siempre (regla 8) **con las devoluciones ya registradas**: el
 * mismo que ve el saldo de la casa. Un saldo positivo es que debe: el crédito
 * es 0.
 */
function creditoDe(
  houseState: HouseState,
  cargos: ChargeState,
  aportaciones: ContributionState,
  pagos: PaymentState,
  refunds: RefundState,
  userId: string,
): number {
  const saldos = foldBalances(houseState, cargos, aportaciones, pagos, refunds);
  const linea = saldos.people.find((persona) => persona.userId === userId);
  // Quien no tiene línea no tiene nada a favor.
  if (linea === undefined) return 0;
  return linea.balanceCents < 0 ? -linea.balanceCents : 0;
}

/**
 * El saldo de una persona hasta el final del mes pedido.
 *
 * Son las mismas cuentas de siempre (regla 8: solo lo pagado es deuda de
 * alguien), pero solo hasta ese mes: las partes, las aportaciones y los pagos
 * de ese mes y de los anteriores.
 */
function saldoHasta(period: string, balanceState: BalanceState, userId: string): number {
  const shares = (balanceState.shares[userId] ?? []).filter((parte) => parte.period <= period);
  const contributions = (balanceState.contributionsDetail[userId] ?? [])
    .filter((aportacion) => periodOf(new Date(aportacion.createdAt)) <= period)
    .map((aportacion) => ({ amountCents: aportacion.amountCents, status: aportacion.status }));
  const payments = (balanceState.paymentsDetail[userId] ?? [])
    .filter((pago) => pago.paidAt.slice(0, 7) <= period)
    .map((pago) => ({ amountCents: pago.amountCents, status: pago.status }));
  const saldo = saldoDePersona({ shares, contributions, payments });
  // Lo que ya le devolvieron del bote también le resta (el dinero ya salió):
  // su `refundedCents` del estado de los saldos (todas las devoluciones, que
  // el estado de los saldos no parte por meses).
  const linea = balanceState.people.find((persona) => persona.userId === userId);
  return saldo.balanceCents + (linea?.refundedCents ?? 0);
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

/** Si la persona es la **tesorera** de la casa. */
function esTesorera(houseState: HouseState, personId: string): boolean {
  const miembro = houseState.members[personId];
  if (miembro === undefined) return false;
  return miembro.isTreasurer;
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

/** La nota de los datos de un evento, o `null` si no la hay. */
function notaDe(data: Record<string, unknown>): string | null {
  const valor: unknown = Reflect.get(data, "note");
  if (valor === undefined || valor === null) return null;
  if (typeof valor !== "string") throw new Rejected("validation");
  return valor;
}

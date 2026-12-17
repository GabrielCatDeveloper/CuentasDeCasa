// Los saldos de la casa (regla 8): lo que debe cada persona, cuánto hay en el
// bote, el estado de cada gasto y el resumen del mes.
// Nada se guarda: todo sale de los cargos, las aportaciones, los pagos y las
// devoluciones, que ya están plegados (L4.2, L4.3, L4.4 y L5.9). Por eso los
// saldos **no** pliegan el libro: no hay eventos propios de los saldos.
// El saldo es **sobre lo pagado**: lo previsto y lo saltado no son deuda de
// nadie, y lo pendiente va aparte (no baja el saldo hasta que el tesorero lo
// confirma).
// El dinero va en **céntimos enteros** (nunca decimales).
import { periodOf } from "../period.ts";
import type {
  ChargeStatusOut,
  Contribution,
  ExpenseStatusOut,
  Month,
  PersonBalance,
  PersonPayment,
  ShareOut,
} from "../types.ts";
import { type ChargeState, type HouseCharge } from "./charges.ts";
import { contributionOut, type ContributionState } from "./contributions.ts";
import {
  cajaDelBote,
  type ContributionLine,
  type PaymentLine,
  type RefundLine,
  repartirPartes,
  saldoDePersona,
  type ShareInput,
} from "./domain/balance.ts";
import { type HouseState } from "./house.ts";
import { type HousePayment, type PaymentState } from "./payments.ts";
import { type HouseRefund, refundsDueOf, type RefundState } from "./refunds.ts";
import { reservadoDeLaCasa, type ReserveState } from "./reserves.ts";

/** Una línea de saldo de una persona de la casa. */
export interface HousePersonLine {
  /** El `personId` de la persona. */
  userId: string;
  /** Su nombre (o `""` si no se sabe). */
  name: string;
  /** Si esa persona es miembro de la casa ahora mismo. */
  isMember: boolean;
  /** Lo que se le ha cargado (sus partes de los cargos **pagados**). */
  chargedCents: number;
  /** Sus aportaciones **confirmadas**. */
  contributedCents: number;
  /** Lo que ha pagado **de su bolsillo** en pagos **confirmados**. */
  paidOutOfPocketCents: number;
  /** Lo que la casa le ha **devuelto** del bote. */
  refundedCents: number;
  /** Sus aportaciones y sus pagos **pendientes** de confirmar. */
  pendingCents: number;
  /** Positivo = debe; negativo = está a favor. */
  balanceCents: number;
}

/** El saldo de toda la casa y la caja del bote. */
export interface HouseBalance {
  /** Lo que hay en el bote. Puede ser negativo. */
  potCents: number;
  /** Lo que hay **apartado** en las reservas del bote. */
  potReservedCents: number;
  /** Lo que queda **libre** en el bote: `potCents − potReservedCents`. */
  potFreeCents: number;
  /** Una línea por persona, ordenadas por `personId`. */
  people: HousePersonLine[];
}

/** El estado de los saldos: se **calcula**, no se guarda. */
export interface BalanceState {
  /** Las líneas de las personas, por `personId`. */
  people: HousePersonLine[];
  /** La caja del bote. */
  potCents: number;
  /** Todo lo que hay que saber de una persona para el detalle. */
  shares: Record<string, ShareInput[]>;
  /** Las aportaciones de cada persona. */
  contributions: Record<string, ContributionLine[]>;
  /** Los pagos de bolsillo de cada persona. */
  payments: Record<string, PaymentLine[]>;
  /** Los pagos hechos **desde el bote**. */
  potPayments: PaymentLine[];
  /**
   * Las aportaciones **enteras** de cada persona (las que da `contributionOut`).
   *
   * La `ContributionLine` de arriba solo lleva el importe y el estado, y el
   * detalle necesita también el id, la nota y las fechas.
   */
  contributionsDetail: Record<string, Contribution[]>;
  /**
   * Los pagos de bolsillo **enteros** de cada persona.
   *
   * La `PaymentLine` de arriba solo lleva el importe y el estado, y el detalle
   * necesita también el id, el gasto y el día del pago.
   */
  paymentsDetail: Record<string, PersonPayment[]>;
  /**
   * Cuándo se creó cada pago (el `at` del evento), por `paymentId`.
   *
   * El `PersonPayment` del núcleo no lo lleva y el detalle lo necesita: dos
   * pagos del mismo día se ordenan por cuándo se registraron.
   */
  paymentCreatedAt: Record<string, number>;
}

/**
 * Pliega los saldos de una casa y devuelve su estado.
 *
 * `houseState` es el estado **de la casa** (el que da `foldHouse`), `chargeState`
 * el de los **cargos** (L4.2), `contributionState` el de las **aportaciones**
 * (L4.3), `paymentState` el de los **pagos** (L4.4) y `refundState` el de las
 * **devoluciones** (L5.9).
 *
 * Esto **no** pliega el libro: los saldos se calculan a partir de los estados
 * que ya están plegados (los cargos, las aportaciones, los pagos y las
 * devoluciones). Por eso **no** hay eventos propios de los saldos.
 */
export function foldBalances(
  houseState: HouseState,
  chargeState: ChargeState,
  contributionState: ContributionState,
  paymentState: PaymentState,
  refundState: RefundState,
): BalanceState {
  const shares: Record<string, ShareInput[]> = {};
  const contributions: Record<string, ContributionLine[]> = {};
  const payments: Record<string, PaymentLine[]> = {};
  const potPayments: PaymentLine[] = [];
  const contributionsDetail: Record<string, Contribution[]> = {};
  const paymentsDetail: Record<string, PersonPayment[]> = {};
  const paymentCreatedAt: Record<string, number> = {};

  // Las partes de cargo de cada persona: de **todos** los cargos. Los pagados
  // son deuda y los demás no, pero todos son de la casa (y quien ya no está
  // sigue con su dinero en la cuenta de la casa).
  for (const cargo of Object.values(chargeState.charges)) {
    for (const parte of cargo.shares) {
      anota(shares, parte.personId, {
        chargeId: cargo.chargeId,
        period: cargo.period,
        name: cargo.name,
        amountCents: parte.amountCents,
        createdAt: new Date(cargo.createdAt).toISOString(),
        status: cargo.status,
      });
    }
  }

  // Las aportaciones: lo que cada persona pone en el bote.
  for (const aportacion of Object.values(contributionState.contributions)) {
    anota(contributions, aportacion.userId, {
      amountCents: aportacion.amountCents,
      status: aportacion.status,
      // El mes de la aportación: el que trae su suceso (si lo trae); si no, el
      // de su creación (como siempre).
      period: aportacion.period ?? periodOf(new Date(aportacion.createdAt)),
    });
    anota(contributionsDetail, aportacion.userId, contributionOut(aportacion, houseState));
  }

  // Los pagos: lo que cada persona puso de su bolsillo y lo que salió del bote.
  for (const pago of Object.values(paymentState.payments)) {
    const nombre = nombreDelPago(pago, chargeState);
    // Cuándo se registró el pago: el detalle lo usa para ordenar los pagos del
    // mismo día (como el servidor).
    paymentCreatedAt[pago.paymentId] = pago.createdAt;
    for (const pagador of pago.payers) {
      const linea: PaymentLine = { amountCents: pagador.amountCents, status: pago.status };
      // Un pagador sin persona es el bote: lo que sale de la caja.
      if (pagador.userId === null) {
        potPayments.push(linea);
        continue;
      }
      anota(payments, pagador.userId, linea);
      anota(paymentsDetail, pagador.userId, {
        paymentId: pago.paymentId,
        expenseId: pago.expenseId,
        name: nombre,
        paidAt: pago.paidAt,
        amountCents: pagador.amountCents,
        status: pago.status,
      });
    }
  }

  // La línea de cada persona: su saldo, con lo pagado y lo pendiente aparte.
  const personas = new Set<string>([
    ...Object.keys(houseState.members),
    ...Object.keys(shares),
    ...Object.keys(contributions),
    ...Object.keys(payments),
  ]);
  const people: HousePersonLine[] = [];
  for (const userId of personas) {
    const saldo = saldoDePersona({
      shares: shares[userId] ?? [],
      contributions: contributions[userId] ?? [],
      payments: payments[userId] ?? [],
      // Las devoluciones que recibió del bote: el dinero ya salió de la caja.
      refunds: devolucionesDe(refundState, userId).map((devolucion) => ({
        amountCents: devolucion.amountCents,
      })),
    });
    people.push({
      userId,
      name: nombreDe(houseState, userId),
      isMember: Object.hasOwn(houseState.members, userId),
      ...saldo,
    });
  }
  people.sort(porUserId);

  return {
    people,
    // La caja: lo recogido menos lo que salió de ella (y lo que se devolvió).
    // Lo pendiente ni sube ni baja, y puede quedar negativa (se ha pagado más
    // de lo recogido).
    potCents: cajaDelBote(
      Object.values(contributions).flat(),
      potPayments,
      todasLasDevoluciones(refundState),
    ),
    shares,
    contributions,
    payments,
    potPayments,
    contributionsDetail,
    paymentsDetail,
    paymentCreatedAt,
  };
}

/**
 * El saldo de la casa: las líneas de las personas y la caja del bote.
 *
 * `balanceState` es el estado que da `foldBalances` y `reserveState` el de las
 * reservas (L5.10): lo **apartado** en las reservas sale de ahí, y lo que queda
 * **libre** es la caja menos lo apartado.
 */
export function houseBalance(balanceState: BalanceState, reserveState: ReserveState): HouseBalance {
  // Lo apartado en las reservas de la casa: el dinero que sigue en el bote pero
  // que ya está reservado (apartado) para un gasto.
  const potReservedCents = reservadoDeLaCasa(reserveState);
  return {
    potCents: balanceState.potCents,
    potReservedCents,
    potFreeCents: balanceState.potCents - potReservedCents,
    // Por `personId`: en local no hay nombre de usuario.
    people: [...balanceState.people].sort(porUserId),
  };
}

/**
 * El detalle del saldo de una persona: su línea de saldo y sus tres listas.
 *
 * Devuelve **`null`** si esa persona **nunca estuvo** en la casa.
 *
 * El `PersonBalance` es el de `core/src/types.ts` (con su `username` y sus tres
 * listas). En `core/mod.ts` el nombre `PersonBalance` es el de L4.1 (las seis
 * cifras), así que este tipo solo se ve por la forma de lo que devuelve la
 * función.
 */
export function personBalance(
  balanceState: BalanceState,
  userId: string,
): PersonBalance | null {
  const linea = balanceState.people.find((persona) => persona.userId === userId);
  // Quien nunca estuvo en la casa no tiene línea: su detalle no existe.
  if (linea === undefined) return null;

  // Sus partes de cargo: solo las **pagadas** (lo previsto no es deuda de nadie),
  // de la más nueva a la más antigua.
  const partes = (balanceState.shares[userId] ?? [])
    .filter((parte) => parte.status === "paid")
    .sort(porParteMasNueva);
  // Lo que ha puesto: sus aportaciones y sus pagos (los confirmados). Lo que
  // pone tapa primero lo más viejo.
  const disponible = linea.contributedCents + linea.paidOutOfPocketCents;
  const shares: ShareOut[] = repartirPartes(partes, disponible);

  return {
    userId: linea.userId,
    // En local no hay nombre de usuario: la persona es su id.
    username: "",
    name: linea.name,
    isMember: linea.isMember,
    chargedCents: linea.chargedCents,
    contributedCents: linea.contributedCents,
    paidOutOfPocketCents: linea.paidOutOfPocketCents,
    refundedCents: linea.refundedCents,
    pendingCents: linea.pendingCents,
    balanceCents: linea.balanceCents,
    shares,
    // Sus aportaciones, de la más nueva a la más antigua.
    contributions: [...(balanceState.contributionsDetail[userId] ?? [])].sort(
      porAportacionMasNueva,
    ),
    // Sus pagos de bolsillo, del más reciente al más antiguo.
    payments: [...(balanceState.paymentsDetail[userId] ?? [])].sort((a, b) =>
      porPagoMasReciente(a, b, balanceState.paymentCreatedAt)
    ),
  };
}

/**
 * El estado de los gastos de la casa: un grupo por gasto (y otro con los
 * cargos sueltos), con lo previsto y lo real.
 *
 * `period` (si viene) es el filtro de mes: solo se muestran los cargos de ese
 * mes.
 */
export function expensesStatus(
  houseState: HouseState,
  chargeState: ChargeState,
  paymentState: PaymentState,
  period?: string,
): ExpenseStatusOut[] {
  // El estado de la casa no hace falta aquí (los nombres y las categorías los
  // traen los propios cargos), pero va en la firma porque así lo llama el
  // `LocalClient` (L4.7).
  void houseState;

  // Los cargos de cada gasto y los sueltos (una compra no viene de ningún
  // gasto del catálogo).
  const porGasto = new Map<string, HouseCharge[]>();
  const sueltos: HouseCharge[] = [];
  for (const cargo of Object.values(chargeState.charges)) {
    if (cargo.expenseId === null) {
      sueltos.push(cargo);
      continue;
    }
    const lista = porGasto.get(cargo.expenseId) ?? [];
    lista.push(cargo);
    porGasto.set(cargo.expenseId, lista);
  }

  // Lo pagado de verdad: los pagos **confirmados** de cada gasto, cada uno una
  // sola vez y con su importe total (la suma de sus pagadores).
  const pagadoPorGasto = new Map<string, number>();
  let pagadoSuelto = 0;
  for (const pago of Object.values(paymentState.payments)) {
    if (pago.status !== "confirmed") continue;
    const total = pago.payers.reduce((suma, pagador) => suma + pagador.amountCents, 0);
    if (pago.expenseId === null) {
      pagadoSuelto += total;
      continue;
    }
    pagadoPorGasto.set(pago.expenseId, (pagadoPorGasto.get(pago.expenseId) ?? 0) + total);
  }

  const grupos: ExpenseStatusOut[] = [];
  for (const [expenseId, cargos] of porGasto) {
    grupos.push(
      grupoDeGasto(cargos, expenseId, pagadoPorGasto.get(expenseId) ?? 0, period),
    );
  }
  // Los cargos sueltos van en su propio grupo (su nombre es el del cargo suelto
  // más reciente) y ese grupo es el último, siempre.
  if (sueltos.length > 0) {
    grupos.push(grupoDeGasto(sueltos, null, pagadoSuelto, period));
  }
  // Por nombre; el de los cargos sueltos, el último.
  grupos.sort(porNombreDeGrupo);
  return grupos;
}

/**
 * El resumen de un mes: lo que se ha cargado, lo que se ha aportado, lo que se
 * ha pagado y lo que falta.
 *
 * `houseState` es el estado de la casa y `refundState` el de las devoluciones
 * (L5.9): hacen falta para saber a quién hay que devolverle dinero al acabar
 * el mes.
 */
export function monthSummary(
  balanceState: BalanceState,
  chargeState: ChargeState,
  contributionState: ContributionState,
  paymentState: PaymentState,
  period: string,
  houseState: HouseState,
  refundState: RefundState,
): Month {
  // El estado de los saldos no hace falta aquí (el resumen sale de los cargos,
  // las aportaciones y los pagos), pero va en la firma porque así lo llama el
  // `LocalClient` (L4.7).
  void balanceState;
  // Las devoluciones tampoco: lo que ya se devolvió del bote está en el saldo
  // de cada persona (su `refundedCents`), que es lo que mira `refundsDueOf`.
  void refundState;

  // Lo cargado: los cargos de ese mes (con su importe real, no el previsto).
  const cargos = Object.values(chargeState.charges).filter((cargo) => cargo.period === period);
  const chargedCents = cargos.reduce((total, cargo) => total + cargo.amountCents, 0);
  // Lo que falta: los cargos que no cubre ningún pago no rechazado (un pago
  // pendiente ya está comprado: no falta). Lo sabe el propio cargo.
  const unpaidChargesCents = cargos
    .filter((cargo) => cargo.paymentId === null)
    .reduce((total, cargo) => total + cargo.amountCents, 0);

  // Lo aportado: las aportaciones confirmadas **creadas** ese mes. La fecha que
  // manda es la de creación (o el mes que trae el suceso, si lo trae).
  const contributedCents = Object.values(contributionState.contributions)
    .filter((aportacion) => aportacion.status === "confirmed")
    .filter((aportacion) =>
      (aportacion.period ?? periodOf(new Date(aportacion.createdAt))) === period
    )
    .reduce((total, aportacion) => total + aportacion.amountCents, 0);

  // Lo pagado: los pagos confirmados de ese mes, cada uno con su importe total
  // (la suma de sus pagadores, el bote incluido).
  const paidCents = Object.values(paymentState.payments)
    .filter((pago) => pago.status === "confirmed")
    .filter((pago) => pago.paidAt.startsWith(period))
    .reduce(
      (total, pago) => total + pago.payers.reduce((suma, pagador) => suma + pagador.amountCents, 0),
      0,
    );

  return {
    period,
    chargedCents,
    contributedCents,
    paidCents,
    unpaidChargesCents,
    // A quién hay que devolverle dinero al acabar el mes: solo quien ha pedido
    // que se lo devuelvan y está a favor.
    refundsDue: refundsDueOf(houseState, balanceState, period),
  };
}

/**
 * Si una persona tiene saldo o pagos pendientes: no se puede ir de la casa
 * (regla 10).
 *
 * Devuelve `true` si la persona **no** puede irse (su saldo no es cero o tiene
 * algo pendiente), y `false` si se puede ir.
 */
export function hasPendingBalance(balanceState: BalanceState, userId: string): boolean {
  const linea = balanceState.people.find((persona) => persona.userId === userId);
  // Quien nunca estuvo en la casa no tiene nada pendiente.
  if (linea === undefined) return false;
  // Con saldo (de cualquier signo) o con algo pendiente no se puede ir.
  return linea.balanceCents !== 0 || linea.pendingCents !== 0;
}

/**
 * Un grupo del estado de los gastos: sus cargos (los que se muestran), lo
 * previsto (lo que suman) y lo real (lo pagado y lo que queda por comprar).
 */
function grupoDeGasto(
  cargos: HouseCharge[],
  expenseId: string | null,
  pagadoCents: number,
  period: string | undefined,
): ExpenseStatusOut {
  // Del mes más nuevo al más antiguo (y, a igualdad, el cargo más nuevo).
  const ordenados = [...cargos].sort(porCargoMasNuevo);
  // Con filtro de periodo solo se muestran los cargos de ese mes.
  const mostrados = period === undefined
    ? ordenados
    : ordenados.filter((cargo) => cargo.period === period);
  const estados: ChargeStatusOut[] = mostrados.map((cargo) => ({
    chargeId: cargo.chargeId,
    period: cargo.period,
    // Lo **previsto**: lo que se esperaba pagar (lo real sale en `paidCents`).
    amountCents: cargo.plannedAmountCents ?? cargo.amountCents,
    // El pago que lo cubre: lo sabe el propio cargo (un pago pendiente
    // también cubre). Así el estado de los gastos y el saldo dicen lo mismo.
    paymentId: cargo.paymentId,
    paymentStatus: cargo.paymentStatus,
  }));
  // Lo previsto: lo que suman los cargos que se ven.
  const plannedCents = estados.reduce((total, estado) => total + estado.amountCents, 0);
  // Lo que queda por comprar: los cargos sin cubrir.
  const pendingChargesCents = estados
    .filter((estado) => estado.paymentId === null)
    .reduce((total, estado) => total + estado.amountCents, 0);
  const primero = ordenados[0];
  return {
    expenseId,
    // El nombre y la categoría son los del gasto (y, si ya no está en el
    // catálogo, los del propio cargo).
    name: primero?.name ?? "",
    category: primero?.category ?? "fixed",
    charges: estados,
    plannedCents,
    // Lo pagado no se filtra por el periodo: es lo que se ha pagado de verdad
    // por ese gasto, venga del mes que venga.
    paidCents: pagadoCents,
    pendingChargesCents,
  };
}

/** Anota un valor en la lista de una persona. */
function anota<T>(diccionario: Record<string, T[]>, userId: string, valor: T): void {
  const lista = diccionario[userId] ?? [];
  lista.push(valor);
  diccionario[userId] = lista;
}

/** Las devoluciones que recibió una persona del bote. */
function devolucionesDe(refundState: RefundState, userId: string): HouseRefund[] {
  return Object.values(refundState.refunds).filter((devolucion) => devolucion.userId === userId);
}

/** Todas las devoluciones de la casa (con su importe): las que salen del bote. */
function todasLasDevoluciones(refundState: RefundState): RefundLine[] {
  return Object.values(refundState.refunds).map((devolucion) => ({
    amountCents: devolucion.amountCents,
  }));
}

/** El nombre del miembro de la casa, o `""` si no se sabe. */
function nombreDe(houseState: HouseState, personId: string): string {
  const miembro = houseState.members[personId];
  if (miembro === undefined) return "";
  return miembro.name ?? "";
}

/**
 * El nombre del gasto que paga un pago: el del cargo más antiguo que cubre.
 *
 * Los cargos de un gasto llevan su nombre y los de una compra, el de la
 * compra: así el nombre sale del libro y no hay que mirar el catálogo.
 */
function nombreDelPago(pago: HousePayment, chargeState: ChargeState): string {
  const cargos = pago.chargeIds
    .map((chargeId) => chargeState.charges[chargeId])
    .filter((cargo): cargo is HouseCharge => cargo !== undefined)
    .sort((a, b) => (a.period < b.period ? -1 : a.period > b.period ? 1 : 0));
  return cargos[0]?.name ?? "";
}

/** Ordena por `userId`: el mismo orden en todos los dispositivos. */
function porUserId(a: { userId: string }, b: { userId: string }): number {
  return a.userId < b.userId ? -1 : a.userId > b.userId ? 1 : 0;
}

/** Las partes de cargo: de la más nueva a la más antigua. */
function porParteMasNueva(a: ShareInput, b: ShareInput): number {
  if (a.period !== b.period) return a.period < b.period ? 1 : -1;
  if (a.createdAt !== b.createdAt) return a.createdAt < b.createdAt ? 1 : -1;
  if (a.chargeId !== b.chargeId) return a.chargeId < b.chargeId ? 1 : -1;
  return 0;
}

/** Los cargos: del mes más nuevo al más antiguo. */
function porCargoMasNuevo(a: HouseCharge, b: HouseCharge): number {
  if (a.period !== b.period) return a.period < b.period ? 1 : -1;
  if (a.createdAt !== b.createdAt) return a.createdAt < b.createdAt ? 1 : -1;
  if (a.chargeId !== b.chargeId) return a.chargeId < b.chargeId ? 1 : -1;
  return 0;
}

/** Las aportaciones: de la más nueva a la más antigua. */
function porAportacionMasNueva(a: Contribution, b: Contribution): number {
  if (a.createdAt !== b.createdAt) return a.createdAt < b.createdAt ? 1 : -1;
  if (a.id !== b.id) return a.id < b.id ? 1 : -1;
  return 0;
}

/**
 * Los pagos de bolsillo: del más reciente al más antiguo.
 *
 * El `paidAt` es el día que se pagó; a igualdad, cuándo se registró el pago
 * (el `createdAt`), como en el servidor.
 */
function porPagoMasReciente(
  a: PersonPayment,
  b: PersonPayment,
  creado: Record<string, number>,
): number {
  if (a.paidAt !== b.paidAt) return a.paidAt < b.paidAt ? 1 : -1;
  const creadoA = creado[a.paymentId] ?? 0;
  const creadoB = creado[b.paymentId] ?? 0;
  if (creadoA !== creadoB) return creadoA < creadoB ? 1 : -1;
  // Si todo es igual, el id (para que el orden no dependa del libro).
  if (a.paymentId !== b.paymentId) return a.paymentId < b.paymentId ? 1 : -1;
  return 0;
}

/** Los grupos del estado de los gastos: por nombre; los sueltos, el último. */
function porNombreDeGrupo(a: ExpenseStatusOut, b: ExpenseStatusOut): number {
  const aSuelto = a.expenseId === null;
  const bSuelto = b.expenseId === null;
  if (aSuelto && bSuelto) return 0;
  if (aSuelto) return 1;
  if (bSuelto) return -1;
  return a.name < b.name ? -1 : a.name > b.name ? 1 : 0;
}

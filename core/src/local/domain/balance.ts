/**
 * Los saldos de una casa (regla 8): el saldo de cada persona, la caja del bote y el
 * estado de cada parte de cargo.
 *
 * El saldo es **sobre lo pagado**: lo previsto y lo saltado no son deuda de nadie.
 *
 * Lógica pura: no sabe nada de la base de datos ni de HTTP. Nada se guarda: todo
 * sale de los cargos, las aportaciones y los pagos.
 */

import type { ShareStatus } from "../../types.ts";

/** Una parte de cargo de una persona, con lo que lleva cubierto. */
export interface ShareLine {
  chargeId: string;
  period: string;
  name: string;
  amountCents: number;
  coveredCents: number;
  status: ShareStatus;
}

/** Una aportación (lo que la persona pone en el bote). */
export interface ContributionLine {
  amountCents: number;
  status: "pending" | "confirmed" | "rejected";
  /**
   * El mes de la aportación (`"YYYY-MM"`), si se sabe.
   *
   * Es **opcional**: si no está, el mes sale de la fecha de creación (como
   * siempre). Lo que lo trae es el suceso de la aportación (un campo nuevo y
   * opcional): así el mes no depende de la hora del dispositivo que la escribió.
   */
  period?: string;
}

/** Lo que una persona puso de su bolsillo en un pago de gastos. */
export interface PaymentLine {
  amountCents: number;
  status: "pending" | "confirmed" | "rejected";
}

/** Una parte de cargo tal y como llega al reparto. */
export interface ShareInput {
  chargeId: string;
  period: string;
  name: string;
  amountCents: number;
  /** La fecha de creación del cargo, en ISO. */
  createdAt: string;
  /**
   * El estado del cargo: solo los `paid` son deuda de alguien.
   *
   * Es opcional: una parte sin estado cuenta como deuda (lo que no se sabe que
   * esté previsto o saltado no puede desaparecer del saldo).
   */
  status?: "planned" | "paid" | "skipped";
}

/** Una devolución recibida del bote. */
export interface RefundLine {
  amountCents: number;
}

/** Todo lo que hay que saber de una persona para calcular su saldo. */
export interface PersonBalanceInput {
  /** Sus partes de cargo: `amountCents` es lo que le toca de cada cargo. */
  shares: ShareInput[];
  /** Sus aportaciones al bote. */
  contributions: ContributionLine[];
  /** Lo que puso de su bolsillo en pagos de gastos. */
  payments: PaymentLine[];
  /** Las devoluciones que recibió del bote (ya están hechas). */
  refunds?: RefundLine[];
}

/** El saldo de una persona (regla 8). */
export interface PersonBalance {
  chargedCents: number;
  contributedCents: number;
  paidOutOfPocketCents: number;
  refundedCents: number;
  pendingCents: number;
  balanceCents: number;
}

/** Suma de importes en céntimos (siempre enteros). */
function suma(importes: number[]): number {
  return importes.reduce((acc, importe) => acc + importe, 0);
}

/**
 * El saldo de una persona (regla 8).
 *
 * Lo que está sin confirmar (aportaciones y pagos pendientes) va aparte: no baja
 * el saldo hasta que el tesorero lo confirma. Lo rechazado no cuenta en nada.
 *
 * La regla 8 cuenta **solo lo pagado**: lo previsto y lo saltado no son deuda de
 * nadie.
 */
export function saldoDePersona(persona: PersonBalanceInput): PersonBalance {
  // Solo lo pagado es deuda: lo previsto y lo saltado no cuentan. Una parte sin
  // estado (el servicio todavía no lo pasa) cuenta como deuda.
  const chargedCents = suma(
    persona.shares
      .filter((parte) => parte.status === undefined || parte.status === "paid")
      .map((parte) => parte.amountCents),
  );
  const contributedCents = suma(
    persona.contributions.filter((c) => c.status === "confirmed").map((c) => c.amountCents),
  );
  const paidOutOfPocketCents = suma(
    persona.payments.filter((p) => p.status === "confirmed").map((p) => p.amountCents),
  );
  // Las devoluciones ya están hechas: todas suman a su favor.
  const refundedCents = suma((persona.refunds ?? []).map((devolucion) => devolucion.amountCents));
  const pendingCents = suma([
    ...persona.contributions.filter((c) => c.status === "pending").map((c) => c.amountCents),
    ...persona.payments.filter((p) => p.status === "pending").map((p) => p.amountCents),
  ]);

  return {
    chargedCents,
    contributedCents,
    paidOutOfPocketCents,
    refundedCents,
    pendingCents,
    // Positivo = la persona debe; negativo = está a favor. El signo no se cambia:
    // dice en qué lado de la cuenta está cada persona. La devolución le «cancela»
    // la ventaja que tenía.
    balanceCents: chargedCents - contributedCents - paidOutOfPocketCents + refundedCents,
  };
}

/**
 * La caja del bote: aportaciones confirmadas menos lo pagado desde el bote y las
 * devoluciones (regla 8).
 *
 * Quien llama le pasa solo los pagos hechos desde el bote: lo que puso una persona
 * de su bolsillo no sale de la caja. Lo pendiente ni la sube ni la baja, y puede
 * quedar negativa (se ha pagado más de lo recogido) y se devuelve tal cual.
 *
 * Las devoluciones **salen** del bote (la casa le devuelve el dinero a alguien), así
 * que también se restan.
 */
export function cajaDelBote(
  contributions: ContributionLine[],
  payments: PaymentLine[],
  refunds?: RefundLine[],
): number {
  const recogidoCents = suma(
    contributions.filter((c) => c.status === "confirmed").map((c) => c.amountCents),
  );
  const pagadoCents = suma(
    payments.filter((p) => p.status === "confirmed").map((p) => p.amountCents),
  );
  const devueltoCents = suma((refunds ?? []).map((devolucion) => devolucion.amountCents));
  return recogidoCents - pagadoCents - devueltoCents;
}

/**
 * Orden del reparto: primero el periodo más antiguo y, a igualdad, el cargo más
 * antiguo. El desempate por `chargeId` hace que el reparto no dependa del orden en
 * que lleguen las partes: varios cargos se crean normalmente en el mismo lote, con
 * la misma fecha, y sin desempate el estado de cada una cambiaría de un sitio a
 * otro.
 */
function compararPartes(a: ShareInput, b: ShareInput): number {
  if (a.period !== b.period) return a.period < b.period ? -1 : 1;
  if (a.createdAt !== b.createdAt) return a.createdAt < b.createdAt ? -1 : 1;
  if (a.chargeId !== b.chargeId) return a.chargeId < b.chargeId ? -1 : 1;
  return 0;
}

/** El estado de una parte a partir de lo cubierto. */
function estadoDeParte(coveredCents: number, amountCents: number): ShareStatus {
  // Una parte de 0 céntimos está cubierta entera (0 de 0): no hay nada que pagar.
  if (coveredCents === amountCents) return "paid";
  if (coveredCents > 0) return "partial";
  return "pending";
}

/**
 * Reparte lo que la persona ha puesto entre sus partes, de la más antigua a la más
 * nueva. Devuelve las partes con `coveredCents` y `status`.
 */
export function repartirPartes(
  shares: ShareInput[],
  disponibleCents: number,
): ShareLine[] {
  // Se ordena una lista auxiliar, no el array que llega: esta función no lo toca.
  const orden = shares.map((parte, indice) => ({ parte, indice }));
  orden.sort((a, b) => compararPartes(a.parte, b.parte));

  // Un disponible de 0 o negativo no cubre nada: no hay con qué tapar las partes.
  let queda = disponibleCents > 0 ? disponibleCents : 0;
  const cubiertos = new Array<number>(shares.length).fill(0);
  for (const { parte, indice } of orden) {
    const cubierto = Math.min(queda, parte.amountCents);
    cubiertos[indice] = cubierto;
    queda -= cubierto;
  }

  // Lo que se devuelve conserva el orden en que llegaron las partes: el orden de
  // la respuesta lo pone quien llama, no esta función.
  return shares.map((parte, indice) => ({
    chargeId: parte.chargeId,
    period: parte.period,
    name: parte.name,
    amountCents: parte.amountCents,
    coveredCents: cubiertos[indice],
    status: estadoDeParte(cubiertos[indice], parte.amountCents),
  }));
}

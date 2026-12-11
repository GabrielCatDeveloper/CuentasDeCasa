/**
 * Las cuentas de una reserva del bote: lo apartado, lo que falta por reponer y lo que
 * falta para el objetivo.
 *
 * Lógica pura: no sabe nada de la base de datos ni de HTTP.
 */

/** Qué pasa con el dinero de una reserva. */
export type ReserveMovementKind = "deposit" | "use" | "emergency";

/** Un movimiento de una reserva, lo justo para hacer la cuenta. */
export interface ReserveMovementInput {
  id: string;
  kind: ReserveMovementKind;
  amountCents: number;
  /** La fecha de creación del movimiento, en ISO. */
  createdAt: string;
}

/** Las tres cifras de una reserva. */
export interface ReserveTotals {
  /** Lo que hay apartado ahora mismo para la reserva. */
  reservedCents: number;
  /** Lo que hay que reponer: lo que se sacó para una emergencia y aún no se ha repuesto. */
  toReplenishCents: number;
  /** Lo que falta para llegar al objetivo: `max(0, targetCents − reservedCents)`. */
  missingCents: number;
}

/** Motivos por los que las cuentas de una reserva no se pueden hacer. */
export type ReserveErrorReason = "insufficient";

export class ReserveError extends Error {
  constructor(public readonly reason: ReserveErrorReason) {
    super(reason);
    this.name = "ReserveError";
  }
}

/**
 * Orden de los movimientos: primero el más antiguo y, a igualdad de fecha, el de id
 * menor. El desempate por id hace que la cuenta no dependa del orden en que lleguen
 * los movimientos: varios se crean normalmente en el mismo lote, con la misma fecha.
 */
function compararMovimientos(a: ReserveMovementInput, b: ReserveMovementInput): number {
  // La fecha va antes que el id: el desempate por id solo es para los
  // movimientos que tienen la misma fecha.
  if (a.createdAt !== b.createdAt) return a.createdAt < b.createdAt ? -1 : 1;
  if (a.id !== b.id) return a.id < b.id ? -1 : 1;
  return 0;
}

/**
 * Las cuentas de una reserva, a partir de sus movimientos.
 *
 * Los movimientos se recorren del más antiguo al más nuevo (por `createdAt` y, a
 * igualdad, por `id`). Cada uno hace su efecto sobre lo apartado y sobre lo que
 * queda por reponer:
 *
 *  - `deposit`: repone lo que se deba (hasta donde llega) y el importe entero se
 *    queda apartado.
 *  - `use`: lo que estaba apartado se gasta para pagar lo reservado.
 *  - `emergency`: lo que estaba apartado se saca para otra cosa y queda por reponer.
 *
 * Lo apartado nunca baja de 0: si un `use` o un `emergency` pide más de lo que hay
 * apartado en ese momento, lanza `ReserveError` con el reason "insufficient" (la API
 * lo traduce a un 409 `reserve_insufficient`).
 */
export function reserveTotals(
  movements: ReserveMovementInput[],
  targetCents: number,
): ReserveTotals {
  // Se ordena una lista auxiliar, no el array que llega: esta función no lo toca.
  const orden = movements.slice().sort(compararMovimientos);

  let reservedCents = 0;
  let toReplenishCents = 0;

  for (const movimiento of orden) {
    if (movimiento.kind === "deposit") {
      // Primero repone lo que se deba (hasta donde llega el depósito) y luego el
      // importe entero se queda apartado.
      toReplenishCents = Math.max(0, toReplenishCents - movimiento.amountCents);
      reservedCents += movimiento.amountCents;
      continue;
    }

    // Ni un `use` ni una `emergency` pueden gastar más de lo que hay apartado.
    if (movimiento.amountCents > reservedCents) {
      throw new ReserveError("insufficient");
    }
    reservedCents -= movimiento.amountCents;
    if (movimiento.kind === "emergency") {
      // Lo que se saca para una emergencia hay que reponerlo.
      toReplenishCents += movimiento.amountCents;
    }
  }

  return {
    reservedCents,
    toReplenishCents,
    missingCents: Math.max(0, targetCents - reservedCents),
  };
}

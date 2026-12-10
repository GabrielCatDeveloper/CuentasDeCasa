/**
 * Motor de reparto por pesos (método del resto mayor).
 *
 * Lógica pura: no sabe nada de la base de datos ni de HTTP.
 */

/** Motivos por los que un reparto no se puede calcular. */
export type SplitErrorReason =
  | "no_participants"
  | "zero_weights"
  | "invalid_amount"
  | "invalid_weight";

export class SplitError extends Error {
  constructor(public readonly reason: SplitErrorReason) {
    super(reason);
    this.name = "SplitError";
  }
}

export interface Weighted<K> {
  key: K;
  weight: number;
}

export interface Share<K> {
  key: K;
  amountCents: number;
}

/** Un importe o un peso solo vale si es un entero que se puede representar exacto. */
function isSafeNonNegativeInteger(value: number): boolean {
  return Number.isSafeInteger(value) && value >= 0;
}

/**
 * Reparte `amountCents` entre `weights` por el método del resto mayor.
 * Devuelve una parte por cada peso, en el mismo orden, y las partes suman
 * exactamente `amountCents`.
 *
 * Lanza SplitError:
 *  - "invalid_amount"  si amountCents no es un entero seguro >= 0
 *  - "no_participants" si weights está vacío
 *  - "invalid_weight"  si algún peso no es un entero seguro >= 0
 *  - "zero_weights"    si todos los pesos son 0
 */
export function split<K>(amountCents: number, weights: Weighted<K>[]): Share<K>[] {
  if (!isSafeNonNegativeInteger(amountCents)) {
    throw new SplitError("invalid_amount");
  }
  if (weights.length === 0) {
    throw new SplitError("no_participants");
  }
  for (const w of weights) {
    if (!isSafeNonNegativeInteger(w.weight)) {
      throw new SplitError("invalid_weight");
    }
  }

  // El total y los productos van en BigInt: con ingresos altos, importe × peso
  // se sale de Number.MAX_SAFE_INTEGER y perdería precisión.
  const total = weights.reduce((acc, w) => acc + BigInt(w.weight), 0n);
  if (total === 0n) {
    throw new SplitError("zero_weights");
  }

  const amount = BigInt(amountCents);
  const bases: bigint[] = [];
  const remainders: bigint[] = [];
  for (const w of weights) {
    const product = amount * BigInt(w.weight);
    bases.push(product / total);
    remainders.push(product % total);
  }

  const shares: Share<K>[] = weights.map((w, i) => ({
    key: w.key,
    amountCents: Number(bases[i]),
  }));

  // Los céntimos que sobran se dan de uno en uno a las partes con mayor resto;
  // a igual resto, a la que va antes en la lista.
  const order = weights.map((_, i) => i).sort((a, b) => {
    if (remainders[a] !== remainders[b]) {
      return remainders[a] > remainders[b] ? -1 : 1;
    }
    return a - b;
  });
  let leftover = amount - bases.reduce((acc, b) => acc + b, 0n);
  for (const i of order) {
    if (leftover <= 0n) break;
    shares[i].amountCents += 1;
    leftover -= 1n;
  }

  return shares;
}

// Lo que sobra de lo previsto y a favor de cada uno.
//
// El reparto es el del núcleo (el del resto mayor, `core/src/local/domain/split.ts`):
// a cada uno le toca el suelo de su parte y los céntimos que sobran van a
// quienes tienen mayor resto; a igualdad de resto, al que va antes en la lista.
//
// Todo el reparto se hace con enteros (`BigInt`): con coma flotante los
// empates de resto se rompen y las partes no suman el importe exacto.

/**
 * Reparte `sobraCents` entre `pesos` (resto mayor; a igualdad, el primero).
 *
 * Una parte por cada peso, en el mismo orden, y las partes suman exactamente
 * `sobraCents`.
 *
 * - Sin sobrante (o con un sobrante negativo) no hay nada que repartir: sale
 *   una parte de cero para cada uno.
 * - Sin pesos (o con pesos que no suman nada) tampoco se puede repartir: sale
 *   cero para cada uno.
 */
export function reparteSobra(sobraCents: number, pesos: number[]): number[] {
  if (!Number.isSafeInteger(sobraCents) || sobraCents <= 0) return pesos.map(() => 0);
  // Un peso que no sea un entero válido no cuenta (el núcleo lo rechaza).
  const validos = pesos.map((peso) => (Number.isSafeInteger(peso) && peso >= 0 ? peso : 0));
  const total = validos.reduce((acumulado, peso) => acumulado + BigInt(peso), 0n);
  if (total <= 0n) return pesos.map(() => 0);

  // El importe y los productos van en `BigInt`: con pesos altos, importe × peso
  // se sale de `Number.MAX_SAFE_INTEGER` y perdería precisión.
  const importe = BigInt(sobraCents);
  const suelos: bigint[] = [];
  const restos: bigint[] = [];
  for (const peso of validos) {
    const producto = importe * BigInt(peso);
    suelos.push(producto / total);
    restos.push(producto % total);
  }

  const partes = suelos.map((suelo) => Number(suelo));
  // Los céntimos que sobran se dan de uno en uno a las partes con mayor resto;
  // a igual resto, a la que va antes en la lista.
  const orden = pesos.map((_, i) => i).sort((a, b) => {
    if (restos[a] !== restos[b]) return restos[a] > restos[b] ? -1 : 1;
    return a - b;
  });
  let falta = importe - suelos.reduce((acumulado, suelo) => acumulado + suelo, 0n);
  for (const i of orden) {
    if (falta <= 0n) break;
    partes[i] += 1;
    falta -= 1n;
  }

  return partes;
}

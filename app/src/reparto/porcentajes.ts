// Los porcentajes de la casa: enteros que siempre suman 100.
//
// Para que cambiarlos sea fácil (decisión del 11/12/2026): al cambiar el de
// alguien, la diferencia se reparte entre los demás en proporción a lo que ya
// tienen; quien está fijado no se mueve. Los redondeos se reparten por el resto
// mayor, así que la suma nunca se va de 100.

/** Reparte `total` en enteros proporcionales a `pesos` (resto mayor; empate, el primero). */
function repartir(total: number, pesos: number[]): number[] {
  const suma = pesos.reduce((a, b) => a + b, 0);
  // Si nadie tiene nada, a partes iguales.
  const base = suma > 0 ? pesos : pesos.map(() => 1);
  const sumaBase = suma > 0 ? suma : pesos.length;
  const exactos = base.map((p) => (total * p) / sumaBase);
  const enteros = exactos.map(Math.floor);
  let falta = total - enteros.reduce((a, b) => a + b, 0);
  const orden = exactos
    .map((x, i) => ({ i, resto: x - Math.floor(x) }))
    .sort((a, b) => b.resto - a.resto || a.i - b.i);
  for (const { i } of orden) {
    if (falta <= 0) break;
    enteros[i]++;
    falta--;
  }
  return enteros;
}

/** Todos el mismo porcentaje: con 3, 34 · 33 · 33. */
export function porIgual(personas: number): number[] {
  if (personas <= 0) return [];
  return repartir(100, Array(personas).fill(1));
}

/** Lo máximo que puede tener la persona `i`: 100 menos lo de los fijados. */
export function maximo(porcentajes: number[], fijados: boolean[], i: number): number {
  return 100 - porcentajes.reduce((a, p, j) => (j !== i && fijados[j] ? a + p : a), 0);
}

/** Si a la persona `i` se le puede cambiar el porcentaje: hace falta alguien sin fijar que absorba la diferencia. */
export function sePuedeCambiar(fijados: boolean[], i: number): boolean {
  return !fijados[i] && fijados.some((f, j) => j !== i && !f);
}

/**
 * El porcentaje de la persona `i` pasa a `nuevo` (se ajusta a lo posible) y la
 * diferencia se reparte entre los que no están fijados, en proporción a lo que
 * ya tienen. Devuelve los porcentajes nuevos; si no se puede cambiar, los mismos.
 */
export function cambiar(porcentajes: number[], fijados: boolean[], i: number, nuevo: number): number[] {
  if (!sePuedeCambiar(fijados, i)) return porcentajes;
  const valor = Math.max(0, Math.min(maximo(porcentajes, fijados, i), Math.round(nuevo)));
  const libres = porcentajes.map((_, j) => j).filter((j) => j !== i && !fijados[j]);
  const paraLibres = 100 - valor - porcentajes.reduce((a, p, j) => (j !== i && fijados[j] ? a + p : a), 0);
  const repartido = repartir(paraLibres, libres.map((j) => porcentajes[j]));
  const resultado = [...porcentajes];
  resultado[i] = valor;
  libres.forEach((j, k) => (resultado[j] = repartido[k]));
  return resultado;
}

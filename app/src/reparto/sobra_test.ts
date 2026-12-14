// deno test app/src/reparto/sobra_test.ts (lo lanza `make app-test`).
import { assertEquals } from "jsr:@std/assert@1";
import { reparteSobra } from "./sobra.ts";

const suma = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

Deno.test("el sobrante se reparte con el resto mayor", () => {
  // 770 céntimos entre tres: 256 para cada uno y los dos céntimos que sobran
  // van a los dos primeros (a igualdad de resto, el que va antes en la lista).
  assertEquals(reparteSobra(770, [1, 1, 1]), [257, 257, 256]);
  // Sin sobrante no hay nada que repartir.
  assertEquals(reparteSobra(0, [1, 1, 1]), [0, 0, 0]);
  // Un sobrante negativo tampoco.
  assertEquals(reparteSobra(-100, [1, 1]), [0, 0]);
  // El peso es la parte de cada uno en el cargo: quien tiene más, tiene más.
  assertEquals(reparteSobra(100, [3, 1]), [75, 25]);
  // Empate de resto entre pesos distintos: el céntimo va al primero (el mismo
  // criterio que el núcleo: a igual resto, el que va antes en la lista).
  assertEquals(reparteSobra(2, [1, 3, 10]), [0, 1, 1]);
  assertEquals(reparteSobra(300, [1000, 1000, 7000]), [34, 33, 233]);
  // Las partes suman exactamente el sobrante.
  assertEquals(suma(reparteSobra(770, [1, 1, 1])), 770);
  assertEquals(suma(reparteSobra(100, [3, 1])), 100);
  assertEquals(suma(reparteSobra(2, [1, 3, 10])), 2);
  assertEquals(suma(reparteSobra(300, [1000, 1000, 7000])), 300);
});

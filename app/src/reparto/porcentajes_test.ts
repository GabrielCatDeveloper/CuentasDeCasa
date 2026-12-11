// deno test app/src/reparto/porcentajes_test.ts (lo lanza `make app-test`).
import { assertEquals } from "jsr:@std/assert@1";
import { cambiar, maximo, porIgual, sePuedeCambiar } from "./porcentajes.ts";

const suma = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

Deno.test("por igual: siempre suma 100", () => {
  assertEquals(porIgual(1), [100]);
  assertEquals(porIgual(2), [50, 50]);
  assertEquals(porIgual(3), [34, 33, 33]);
  assertEquals(porIgual(6), [17, 17, 17, 17, 16, 16]);
  for (let n = 1; n <= 12; n++) assertEquals(suma(porIgual(n)), 100);
});

Deno.test("quitarle un 5 % a alguien se reparte entre los demás", () => {
  // 40 · 30 · 30: Ana baja a 35 y los 5 puntos van a Bea y Carlos, a medias.
  const r = cambiar([40, 30, 30], [false, false, false], 0, 35);
  assertEquals(suma(r), 100);
  assertEquals(r[0], 35);
  assertEquals(r[1] + r[2], 65);
  assertEquals(Math.abs(r[1] - r[2]) <= 1, true);
});

Deno.test("en proporción a lo que ya tienen", () => {
  // Bea tiene el doble que Carlos: de los 30 que suelta Ana, Bea se lleva el doble.
  assertEquals(cambiar([40, 40, 20], [false, false, false], 0, 10), [10, 60, 30]);
});

Deno.test("quien está fijado no se mueve", () => {
  // El ejemplo del prototipo: Carlos fijado en 25, Ana pasa a 50, el resto sale de Bea.
  assertEquals(cambiar([34, 41, 25], [false, false, true], 0, 50), [50, 25, 25]);
});

Deno.test("no se puede pasar de lo que dejan los fijados ni bajar de 0", () => {
  assertEquals(maximo([20, 50, 30], [false, false, true], 0), 70);
  assertEquals(cambiar([20, 50, 30], [false, false, true], 0, 90), [70, 0, 30]);
  assertEquals(cambiar([20, 50, 30], [false, false, false], 0, -5), [0, 63, 37]);
});

Deno.test("si los demás están a 0, la diferencia se reparte a partes iguales", () => {
  assertEquals(cambiar([100, 0, 0], [false, false, false], 0, 40), [40, 30, 30]);
});

Deno.test("sin nadie libre que absorba la diferencia, no cambia", () => {
  assertEquals(sePuedeCambiar([false, true, true], 0), false);
  assertEquals(cambiar([50, 25, 25], [false, true, true], 0, 60), [50, 25, 25]);
  assertEquals(cambiar([50, 25, 25], [true, false, false], 0, 60), [50, 25, 25]);
});

Deno.test("muchos cambios seguidos: la suma nunca se va de 100", () => {
  let p = porIgual(7);
  const fijados = [false, true, false, false, true, false, false];
  for (let k = 0; k < 500; k++) {
    const i = k % 7;
    p = cambiar(p, fijados, i, (k * 37) % 101);
    assertEquals(suma(p), 100);
    assertEquals(p.every((x) => x >= 0 && Number.isInteger(x)), true);
  }
});

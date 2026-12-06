import { assertEquals } from "@std/assert";
import type { Charge } from "../mod.ts";
import { payersTotal, splitEvenly, unpaidCharges } from "../src/payments.ts";

/** Un cargo a mano, para las funciones puras (no hace falta el servidor). */
function cargo(id: string, paymentId: string | null): Charge {
  return {
    id,
    expenseId: null,
    period: "2026-12",
    name: "Comunidad",
    category: "fixed",
    amountCents: 3000,
    createdAt: "2026-12-01T00:00:00.000Z",
    shares: [],
    paymentId,
    paymentStatus: paymentId === null ? null : "confirmed",
    status: paymentId === null ? "planned" : "paid",
    plannedAmountCents: null,
    postponedTo: null,
    pendingNameCorrection: null,
  };
}

Deno.test("la suma de los pagadores", () => {
  // Ana pone 20,00 € y del bote entran 28,00 €: 48,00 € en total.
  const pagadores = [
    { userId: "u-ana", amountCents: 2000 },
    { userId: null, amountCents: 2800 },
  ];
  assertEquals(payersTotal(pagadores), 4800);
  // Sin pagadores no hay nada pagado.
  assertEquals(payersTotal([]), 0);
  // Los pagadores que llegan no se tocan.
  const copia = [...pagadores];
  payersTotal(copia);
  assertEquals(copia, pagadores);
});

Deno.test("el reparto a medias", () => {
  // 48,00 € entre Ana y Bea: 24,00 € cada una.
  const partes = splitEvenly(4800, ["u-ana", "u-bea"]);
  assertEquals(partes, [
    { userId: "u-ana", amountCents: 2400 },
    { userId: "u-bea", amountCents: 2400 },
  ]);
  // Las partes suman exactamente el importe.
  assertEquals(partes.reduce((total, parte) => total + parte.amountCents, 0), 4800);
  // Sin nadie a quien repartirlo no hay partes (y no revienta).
  assertEquals(splitEvenly(4800, []), []);
});

Deno.test("el reparto a medias (segunda parte)", () => {
  // 10,00 € entre tres: los céntimos que sobran van a los primeros.
  const partes = splitEvenly(1000, ["u-ana", "u-bea", "u-carlos"]);
  assertEquals(partes, [
    { userId: "u-ana", amountCents: 334 },
    { userId: "u-bea", amountCents: 333 },
    { userId: "u-carlos", amountCents: 333 },
  ]);
  assertEquals(partes.reduce((total, parte) => total + parte.amountCents, 0), 1000);
});

Deno.test("el reparto a medias (tercera parte)", () => {
  // 1,00 € entre tres: le sobran dos céntimos al reparto, y van a los primeros.
  assertEquals(splitEvenly(100, ["u-ana", "u-bea", "u-carlos"]), [
    { userId: "u-ana", amountCents: 34 },
    { userId: "u-bea", amountCents: 33 },
    { userId: "u-carlos", amountCents: 33 },
  ]);
  // Una sola persona se lleva todo.
  assertEquals(splitEvenly(700, ["u-ana"]), [
    { userId: "u-ana", amountCents: 700 },
  ]);
  // Si alguien se repite, sale una parte por cada vez (no se juntan).
  assertEquals(splitEvenly(1000, ["u-ana", "u-ana"]), [
    { userId: "u-ana", amountCents: 500 },
    { userId: "u-ana", amountCents: 500 },
  ]);
  // La lista que llega no se toca.
  const ids = ["u-ana", "u-bea"];
  splitEvenly(1000, ids);
  assertEquals(ids, ["u-ana", "u-bea"]);
});

Deno.test("los cargos sin pagar", () => {
  // De tres cargos, uno lo cubre un pago y los otros dos no lo cubren.
  const comunidad = cargo("c-comunidad", "p-1");
  const luz = cargo("c-luz", null);
  const agua = cargo("c-agua", null);
  const sinPagar = unpaidCharges([comunidad, luz, agua]);
  // Salen los dos sin pagar, en el mismo orden en que estaban.
  assertEquals(sinPagar.map((c) => c.id), ["c-luz", "c-agua"]);
  // Los cargos que llegan no se tocan.
  assertEquals(sinPagar[0], luz);
  assertEquals(sinPagar[1], agua);
  // Con todos pagados no queda ninguno sin pagar.
  assertEquals(unpaidCharges([comunidad, cargo("c-luz", "p-2")]), []);
});

Deno.test("los cargos sin pagar (segunda parte)", () => {
  // Sin cargos no hay nada pendiente.
  assertEquals(unpaidCharges([]), []);
});

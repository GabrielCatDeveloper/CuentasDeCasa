import { assertEquals } from "@std/assert";
import type { Charge } from "../mod.ts";
import { monthTotals, surplusOf } from "../src/plan.ts";

/** Un cargo a mano, para las funciones puras (no hace falta el servidor). */
function cargo(
  id: string,
  amountCents: number,
  status: Charge["status"],
): Charge {
  return {
    id,
    expenseId: null,
    period: "2026-12",
    name: "Comunidad",
    category: "fixed",
    amountCents,
    createdAt: "2026-12-01T00:00:00.000Z",
    shares: [],
    paymentId: null,
    paymentStatus: null,
    status,
    plannedAmountCents: null,
    postponedTo: null,
    pendingNameCorrection: null,
  };
}

Deno.test("lo previsto lo pagado y lo saltado del mes", () => {
  // 90,00 € previsto, 82,30 € pagado y 15,00 € saltado: cada cargo va a su
  // cajón.
  const comunidad = cargo("c-comunidad", 9000, "planned");
  const luz = cargo("c-luz", 8230, "paid");
  const agua = cargo("c-agua", 1500, "skipped");
  assertEquals(monthTotals([comunidad, luz, agua]), {
    plannedCents: 9000,
    paidCents: 8230,
    skippedCents: 1500,
  });
  // Con dos cargos previstos, el cajón de lo previsto suma los dos y los
  // otros dos van a cero.
  assertEquals(monthTotals([comunidad, cargo("c-agua", 1500, "planned")]), {
    plannedCents: 10500,
    paidCents: 0,
    skippedCents: 0,
  });
  // Sin cargos no hay nada que sumar.
  assertEquals(monthTotals([]), {
    plannedCents: 0,
    paidCents: 0,
    skippedCents: 0,
  });
  // Los cargos que llegan no se tocan.
  const lista = [comunidad, luz, agua];
  monthTotals(lista);
  assertEquals(lista, [comunidad, luz, agua]);
});

Deno.test("lo que sobra de un variable", () => {
  // 90,00 € previstos y 82,30 € pagados: sobran 7,70 €.
  assertEquals(surplusOf(9000, 8230), 770);
  // Si se pagó justo lo previsto, no sobra nada.
  assertEquals(surplusOf(9000, 9000), 0);
  // Si se pagó de más, sobra 0: nunca sale negativo.
  assertEquals(surplusOf(9000, 10000), 0);
  // Sin nada previsto no sobra nada.
  assertEquals(surplusOf(0, 0), 0);
});

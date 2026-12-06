import { assertEquals } from "@std/assert";
import type { Charge, ChargeShare } from "../mod.ts";
import { myShare, totalsByPeriod } from "../src/charges.ts";

/** Un cargo a mano, para las funciones puras (no hace falta el servidor). */
function cargo(period: string, amountCents: number, shares: ChargeShare[] = []): Charge {
  return {
    id: `c-${period}-${amountCents}`,
    expenseId: null,
    period,
    name: "Comunidad",
    category: "fixed",
    amountCents,
    createdAt: "2026-12-01T00:00:00.000Z",
    shares,
    paymentId: null,
    paymentStatus: null,
    status: "planned",
    plannedAmountCents: null,
    postponedTo: null,
    pendingNameCorrection: null,
  };
}

/** Una parte de un cargo: quién es, con qué peso y cuántos céntimos le tocan. */
function parte(userId: string, amountCents: number, weight = 1): ChargeShare {
  return { userId, username: `@${userId}`, name: userId, weight, amountCents };
}

Deno.test("mi parte del cargo", () => {
  const anaId = "u-ana";
  const beaId = "u-bea";
  const carlosId = "u-carlos";
  // 30,00 € repartidos: Ana pone 10,00 € y Bea 20,00 €.
  const comunidad = cargo("2026-12", 3000, [parte(anaId, 1000), parte(beaId, 2000)]);
  assertEquals(myShare(comunidad, anaId), 1000);
  assertEquals(myShare(comunidad, beaId), 2000);
  // Quien no tiene parte en el cargo no debe nada de él.
  assertEquals(myShare(comunidad, carlosId), 0);
});

Deno.test("mi parte del cargo (segunda parte)", () => {
  const anaId = "u-ana";
  // Dos partes de la misma persona (5,00 € y 7,00 €): se suman las dos.
  const comunidad = cargo("2026-12", 1200, [parte(anaId, 500), parte(anaId, 700)]);
  assertEquals(myShare(comunidad, anaId), 1200);
});

Deno.test("los totales por periodo", () => {
  const diciembre = cargo("2026-12", 3000);
  const otroDeDiciembre = cargo("2026-12", 2000);
  const enero = cargo("2027-01", 1500);
  // Del mes más nuevo al más viejo, con los cargos del mismo mes sumados.
  assertEquals(totalsByPeriod([diciembre, otroDeDiciembre, enero]), [
    { period: "2027-01", amountCents: 1500 },
    { period: "2026-12", amountCents: 5000 },
  ]);
});

Deno.test("los totales por periodo (segunda parte)", () => {
  // Sin cargos no hay nada que mostrar.
  assertEquals(totalsByPeriod([]), []);
  // Con un solo cargo sale una fila con su periodo y su importe.
  assertEquals(totalsByPeriod([cargo("2026-12", 3000)]), [
    { period: "2026-12", amountCents: 3000 },
  ]);
  // Los cargos que llegan no se tocan: ni se ordenan ni se cambian.
  const primero = cargo("2026-12", 3000);
  const segundo = cargo("2027-01", 1500);
  const lista = [primero, segundo];
  totalsByPeriod(lista);
  assertEquals(lista[0].id, primero.id);
  assertEquals(lista[1].id, segundo.id);
});

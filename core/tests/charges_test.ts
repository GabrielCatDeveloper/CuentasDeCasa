import { assertEquals, assertExists, assertRejects } from "@std/assert";
import { addMonths, ApiError, periodOf } from "../mod.ts";
import { registered } from "./helpers.ts";

/** Ana (admin), Bea (editor) y Carlos (member) en la misma casa. */
async function casaConGente() {
  const ana = await registered("ana");
  const bea = await registered("bea");
  const carlos = await registered("carlos");
  const casa = await ana.client.houses.create("Casa de los tres");
  await ana.client.members.add(casa.id, bea.me.id, "editor");
  await ana.client.members.add(casa.id, carlos.me.id, "member");
  return { ana, bea, carlos, casa };
}

Deno.test("la lista genera los cargos del mes al vuelo", async () => {
  const { ana, bea, carlos, casa } = await casaConGente();
  const periodo = periodOf(new Date());
  const gasto = await ana.client.expenses.create(casa.id, {
    category: "fixed",
    name: "Alquiler",
    amountCents: 9000,
    frequency: "monthly",
    startPeriod: periodo,
  });

  // Nadie ha generado nada a mano: la lista genera el cargo del mes al vuelo.
  const cargos = await ana.client.charges.list(casa.id);
  assertEquals(cargos.length, 1);
  const cargo = cargos[0];
  assertEquals(cargo.name, "Alquiler");
  assertEquals(cargo.category, "fixed");
  assertEquals(cargo.amountCents, 9000);
  assertEquals(cargo.period, periodo);
  assertEquals(cargo.expenseId, gasto.id);
  assertEquals(cargo.status, "planned");
  assertEquals(cargo.paymentId, null);

  // El reparto: 9000 entre tres a partes iguales (3000 + 3000 + 3000).
  assertEquals(cargo.shares.length, 3);
  for (const persona of [ana.me.id, bea.me.id, carlos.me.id]) {
    const parte = cargo.shares.find((p) => p.userId === persona);
    assertExists(parte);
    assertEquals(parte.weight, 1);
    assertEquals(parte.amountCents, 3000);
  }
  // Las partes suman exactamente el importe del cargo.
  const suma = cargo.shares.reduce((total, parte) => total + parte.amountCents, 0);
  assertEquals(suma, 9000);

  // Filtrando por el mes sale ese mismo cargo.
  const porPeriodo = await ana.client.charges.list(casa.id, { period: periodo });
  assertEquals(porPeriodo.length, 1);
  assertEquals(porPeriodo[0].id, cargo.id);
  // Y filtrando por el gasto, también.
  const porGasto = await ana.client.charges.list(casa.id, { expenseId: gasto.id });
  assertEquals(porGasto.length, 1);
  assertEquals(porGasto[0].id, cargo.id);
});

Deno.test("generar a mano crea los cargos y no los duplica", async () => {
  const { bea, casa } = await casaConGente();
  const periodo = periodOf(new Date());
  const siguiente = addMonths(periodo, 1);
  assertExists(siguiente);
  const gasto = await bea.client.expenses.create(casa.id, {
    category: "fixed",
    name: "Alquiler",
    amountCents: 9000,
    frequency: "monthly",
    startPeriod: periodo,
  });
  // La lista deja creado el cargo de este mes: al generar a mano solo falta el
  // del mes siguiente.
  await bea.client.charges.list(casa.id);

  const primero = await bea.client.charges.generate(casa.id, siguiente);
  assertEquals(primero.created, 1);
  assertEquals(primero.skipped, []);
  // La segunda vez no se duplica nada: lo que ya existe no se toca.
  const segundo = await bea.client.charges.generate(casa.id, siguiente);
  assertEquals(segundo.created, 0);
  assertEquals(segundo.skipped, []);

  // El cargo del mes siguiente está, y es el mismo reparto.
  const cargos = await bea.client.charges.list(casa.id, { period: siguiente });
  assertEquals(cargos.length, 1);
  assertEquals(cargos[0].amountCents, 9000);
  assertEquals(cargos[0].expenseId, gasto.id);
  assertEquals(cargos[0].shares.length, 3);
  assertEquals(cargos[0].shares.map((parte) => parte.amountCents), [3000, 3000, 3000]);
  const suma = cargos[0].shares.reduce((total, parte) => total + parte.amountCents, 0);
  assertEquals(suma, 9000);
});

Deno.test("un member no puede generar cargos", async () => {
  const { carlos, casa } = await casaConGente();
  const error = await assertRejects(
    () => carlos.client.charges.generate(casa.id, periodOf(new Date())),
    ApiError,
  );
  assertEquals(error.status, 403);
  assertEquals(error.code, "forbidden");
});

Deno.test("un cargo que no existe", async () => {
  const { ana, casa } = await casaConGente();
  const error = await assertRejects(
    () => ana.client.charges.get(casa.id, "00000000-0000-4000-8000-000000000000"),
    ApiError,
  );
  assertEquals(error.status, 404);
  assertEquals(error.code, "charge_not_found");
});

Deno.test("quien no es de la casa no ve los cargos", async () => {
  const { casa } = await casaConGente();
  // Otra cuenta, que no está en la casa.
  const fuera = await registered("oto");
  const error = await assertRejects(() => fuera.client.charges.list(casa.id), ApiError);
  assertEquals(error.status, 404);
  assertEquals(error.code, "not_found");
});

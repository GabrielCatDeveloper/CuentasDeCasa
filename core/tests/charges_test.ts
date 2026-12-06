import { assertEquals, assertExists, assertRejects } from "@std/assert";
import { addMonths, ApiError, periodOf } from "../mod.ts";
import type { Charge } from "../mod.ts";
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

Deno.test("el cargo suelto reparte con los pesos que se le dan", async () => {
  const { ana, bea, casa } = await casaConGente();
  const periodo = periodOf(new Date());

  // Bea crea un cargo asignado de 3000 repartido 1:2 entre Ana y Bea.
  const cargo = await bea.client.charges.create(casa.id, {
    name: "Compra puntual",
    category: "assigned",
    amountCents: 3000,
    period: periodo,
    allocations: [
      { userId: ana.me.id, weight: 1 },
      { userId: bea.me.id, weight: 2 },
    ],
  });

  assertEquals(cargo.name, "Compra puntual");
  assertEquals(cargo.category, "assigned");
  assertEquals(cargo.amountCents, 3000);
  assertEquals(cargo.period, periodo);
  // Es suelto: no sale de ningún gasto del catálogo.
  assertEquals(cargo.expenseId, null);
  assertEquals(cargo.status, "planned");
  assertEquals(cargo.paymentId, null);

  // El reparto: 3000 con pesos 1 y 2 son 1000 y 2000.
  assertEquals(cargo.shares.length, 2);
  const parteAna = cargo.shares.find((p) => p.userId === ana.me.id);
  assertExists(parteAna);
  assertEquals(parteAna.weight, 1);
  assertEquals(parteAna.amountCents, 1000);
  const parteBea = cargo.shares.find((p) => p.userId === bea.me.id);
  assertExists(parteBea);
  assertEquals(parteBea.weight, 2);
  assertEquals(parteBea.amountCents, 2000);
  // Las partes suman exactamente el importe del cargo.
  const suma = cargo.shares.reduce((total, parte) => total + parte.amountCents, 0);
  assertEquals(suma, 3000);

  // Con el mismo peso para las dos, 3000 entre dos son 1500 y 1500.
  const cargoIgual = await bea.client.charges.create(casa.id, {
    name: "Compra a partes iguales",
    category: "assigned",
    amountCents: 3000,
    period: periodo,
    allocations: [
      { userId: ana.me.id, weight: 1 },
      { userId: bea.me.id, weight: 1 },
    ],
  });
  assertEquals(cargoIgual.shares.length, 2);
  const mitadAna = cargoIgual.shares.find((p) => p.userId === ana.me.id);
  assertExists(mitadAna);
  assertEquals(mitadAna.weight, 1);
  assertEquals(mitadAna.amountCents, 1500);
  const mitadBea = cargoIgual.shares.find((p) => p.userId === bea.me.id);
  assertExists(mitadBea);
  assertEquals(mitadBea.weight, 1);
  assertEquals(mitadBea.amountCents, 1500);
  const sumaIgual = cargoIgual.shares.reduce((total, parte) => total + parte.amountCents, 0);
  assertEquals(sumaIgual, 3000);
});

Deno.test("un cargo suelto sin reparto no vale", async () => {
  const { bea, casa } = await casaConGente();
  const error = await assertRejects(
    () =>
      bea.client.charges.create(casa.id, {
        name: "Sin reparto",
        category: "assigned",
        amountCents: 3000,
        period: periodOf(new Date()),
      }),
    ApiError,
  );
  assertEquals(error.status, 422);
  assertEquals(error.code, "validation");
  // El detalle dice qué campo falla: los cargos asignados necesitan reparto.
  const detalle = error.details.find((d) => d.field === "allocations");
  assertExists(detalle);
  assertEquals(detalle.message, "solo los cargos asignados llevan reparto, y lo necesitan");
});

Deno.test("un cargo suelto con reparto de gente de fuera", async () => {
  const { bea, casa } = await casaConGente();
  // Otra cuenta, que no está en la casa.
  const fuera = await registered("oto");
  const error = await assertRejects(
    () =>
      bea.client.charges.create(casa.id, {
        name: "Con alguien de fuera",
        category: "assigned",
        amountCents: 3000,
        period: periodOf(new Date()),
        allocations: [{ userId: fuera.me.id, weight: 1 }],
      }),
    ApiError,
  );
  assertEquals(error.status, 409);
  assertEquals(error.code, "allocation_not_member");
});

Deno.test("cambiar el importe reparte otra vez con los mismos pesos", async () => {
  const { ana, bea, casa } = await casaConGente();
  const cargo = await bea.client.charges.create(casa.id, {
    name: "Veterinario",
    category: "assigned",
    amountCents: 3000,
    period: periodOf(new Date()),
    allocations: [
      { userId: ana.me.id, weight: 1 },
      { userId: bea.me.id, weight: 2 },
    ],
  });

  // El importe nuevo se reparte con los mismos pesos congelados: 6000 son
  // 2000 y 4000.
  const cambiado = await bea.client.charges.update(casa.id, cargo.id, {
    amountCents: 6000,
  }) as Charge;
  assertEquals(cambiado.amountCents, 6000);
  const parteAna = cambiado.shares.find((p) => p.userId === ana.me.id);
  assertExists(parteAna);
  assertEquals(parteAna.weight, 1);
  assertEquals(parteAna.amountCents, 2000);
  const parteBea = cambiado.shares.find((p) => p.userId === bea.me.id);
  assertExists(parteBea);
  assertEquals(parteBea.weight, 2);
  assertEquals(parteBea.amountCents, 4000);
  const suma = cambiado.shares.reduce((total, parte) => total + parte.amountCents, 0);
  assertEquals(suma, 6000);

  // Cambiar solo el nombre no toca el reparto.
  const renombrado = await bea.client.charges.update(casa.id, cargo.id, {
    name: "Veterinario 24 h",
  }) as Charge;
  assertEquals(renombrado.name, "Veterinario 24 h");
  assertEquals(renombrado.amountCents, 6000);
  const parteAna2 = renombrado.shares.find((p) => p.userId === ana.me.id);
  assertExists(parteAna2);
  assertEquals(parteAna2.weight, 1);
  assertEquals(parteAna2.amountCents, 2000);
  const parteBea2 = renombrado.shares.find((p) => p.userId === bea.me.id);
  assertExists(parteBea2);
  assertEquals(parteBea2.weight, 2);
  assertEquals(parteBea2.amountCents, 4000);
  const suma2 = renombrado.shares.reduce((total, parte) => total + parte.amountCents, 0);
  assertEquals(suma2, 6000);
});

Deno.test("un member no puede crear cargos", async () => {
  const { carlos, casa } = await casaConGente();
  const error = await assertRejects(
    () =>
      carlos.client.charges.create(casa.id, {
        name: "Compra de Carlos",
        category: "fixed",
        amountCents: 3000,
        period: periodOf(new Date()),
      }),
    ApiError,
  );
  assertEquals(error.status, 403);
  assertEquals(error.code, "forbidden");
});

Deno.test("borrar un cargo", async () => {
  const { bea, casa } = await casaConGente();
  const cargo = await bea.client.charges.create(casa.id, {
    name: "Compra a borrar",
    category: "assigned",
    amountCents: 3000,
    period: periodOf(new Date()),
    allocations: [{ userId: bea.me.id, weight: 1 }],
  });

  // Borrar no lanza nada: el 204 no tiene cuerpo.
  await bea.client.charges.remove(casa.id, cargo.id);

  // Y ahora ese cargo ya no existe.
  const error = await assertRejects(() => bea.client.charges.get(casa.id, cargo.id), ApiError);
  assertEquals(error.status, 404);
  assertEquals(error.code, "charge_not_found");
});

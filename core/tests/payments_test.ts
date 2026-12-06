import { assertEquals, assertExists, assertRejects } from "@std/assert";
import type { Client } from "../mod.ts";
import { addMonths, ApiError, periodOf } from "../mod.ts";
import { registered } from "./helpers.ts";

/** Ana (admin y tesorera), Bea (editor) y Carlos (member) en la misma casa. */
async function casaConGente() {
  const ana = await registered("ana");
  const bea = await registered("bea");
  const carlos = await registered("carlos");
  const casa = await ana.client.houses.create("Casa de los tres");
  await ana.client.members.add(casa.id, bea.me.id, "editor");
  await ana.client.members.add(casa.id, carlos.me.id, "member");
  return { ana, bea, carlos, casa };
}

/**
 * El gasto de la luz (90,00 €) y sus dos cargos: el de este mes y el del mes
 * que viene. Los periodos los dice el núcleo, no el test.
 */
async function luzConDosCargos(cliente: Client, casaId: string) {
  const periodo = periodOf(new Date());
  const siguiente = addMonths(periodo, 1);
  assertExists(siguiente);
  const gasto = await cliente.expenses.create(casaId, {
    category: "fixed",
    name: "Luz",
    amountCents: 9000,
    frequency: "monthly",
    startPeriod: periodo,
  });
  await cliente.charges.generate(casaId, periodo);
  await cliente.charges.generate(casaId, siguiente);
  const cargos = await cliente.charges.list(casaId, { expenseId: gasto.id });
  const esteMes = cargos.find((cargo) => cargo.period === periodo);
  const mesQueViene = cargos.find((cargo) => cargo.period === siguiente);
  assertExists(esteMes);
  assertExists(mesQueViene);
  return { gasto, esteMes, mesQueViene, periodo };
}

Deno.test("el pago de dos cargos de la luz", async () => {
  const { ana, casa } = await casaConGente();
  const { gasto, esteMes, mesQueViene, periodo } = await luzConDosCargos(ana.client, casa.id);

  // Ana paga los dos cargos de la luz: 9000 + 9000 = 18000.
  const pago = await ana.client.payments.create(casa.id, {
    chargeIds: [esteMes.id, mesQueViene.id],
    payers: [{ userId: ana.me.id, amountCents: 18000 }],
    paidAt: "2026-12-06",
  });

  // Lo pagado (18000) es lo previsto (9000 + 9000): no hay diferencia.
  assertEquals(pago.status, "pending");
  assertEquals(pago.amountCents, 18000);
  assertEquals(pago.plannedCents, 18000);
  assertEquals(pago.differenceCents, 0);
  assertEquals(pago.expenseId, gasto.id);
  assertEquals(pago.isPurchase, false);
  assertEquals(pago.paidAt, "2026-12-06");
  assertEquals(pago.note, null);
  assertEquals(pago.createdById, ana.me.id);
  assertEquals(pago.decidedById, null);
  assertEquals(pago.decidedAt, null);

  // Un solo pagador: Ana, con todo el importe.
  assertEquals(pago.payers.length, 1);
  assertEquals(pago.payers[0].userId, ana.me.id);
  assertEquals(pago.payers[0].username, ana.me.username);
  assertEquals(pago.payers[0].name, ana.me.name);
  assertEquals(pago.payers[0].amountCents, 18000);

  // Los dos cargos que cubre, cada uno de 9000.
  assertEquals(pago.charges.length, 2);
  assertEquals(pago.charges.map((cargo) => cargo.amountCents), [9000, 9000]);
  assertEquals(
    pago.charges.map((cargo) => cargo.id).sort(),
    [esteMes.id, mesQueViene.id].sort(),
  );

  // Vista de una en una, es lo mismo.
  const vista = await ana.client.payments.get(casa.id, pago.id);
  assertEquals(vista.id, pago.id);
  assertEquals(vista.status, "pending");
  assertEquals(vista.amountCents, 18000);
  assertEquals(vista.plannedCents, 18000);
  assertEquals(vista.payers.length, 1);
  assertEquals(vista.charges.length, 2);

  // Un segundo pago, de otro gasto y ya confirmado (el del bote), para que los
  // filtros de la lista se puedan distinguir (un solo pago no filtra).
  const agua = await ana.client.expenses.create(casa.id, {
    category: "fixed",
    name: "Agua",
    amountCents: 4500,
    frequency: "monthly",
    startPeriod: periodo,
  });
  const cargosAgua = await ana.client.charges.list(casa.id, { expenseId: agua.id });
  const cargoAgua = cargosAgua[0];
  assertExists(cargoAgua);
  const pagoDelBote = await ana.client.payments.create(casa.id, {
    chargeIds: [cargoAgua.id],
    payers: [{ userId: null, amountCents: 4500 }],
    paidAt: "2026-12-06",
  });
  assertEquals(pagoDelBote.status, "confirmed");
  assertEquals(pagoDelBote.expenseId, agua.id);

  // La casa tiene los dos pagos.
  const todos = await ana.client.payments.list(casa.id);
  assertEquals(todos.length, 2);
  assertEquals(
    todos.map((p) => p.id).sort(),
    [pago.id, pagoDelBote.id].sort(),
  );
  // Por estado sale solo el del estado pedido.
  const porEstado = await ana.client.payments.list(casa.id, { status: "pending" });
  assertEquals(porEstado.length, 1);
  assertEquals(porEstado[0].id, pago.id);
  const porConfirmado = await ana.client.payments.list(casa.id, { status: "confirmed" });
  assertEquals(porConfirmado.length, 1);
  assertEquals(porConfirmado[0].id, pagoDelBote.id);
  // Y por gasto, solo los pagos de ese gasto.
  const porGasto = await ana.client.payments.list(casa.id, { expenseId: gasto.id });
  assertEquals(porGasto.length, 1);
  assertEquals(porGasto[0].id, pago.id);
  const porOtroGasto = await ana.client.payments.list(casa.id, { expenseId: agua.id });
  assertEquals(porOtroGasto.length, 1);
  assertEquals(porOtroGasto[0].id, pagoDelBote.id);
});

Deno.test("el pago de dos cargos de la luz lo confirma el tesorero", async () => {
  const { ana, casa } = await casaConGente();
  const { gasto, esteMes, mesQueViene, periodo } = await luzConDosCargos(ana.client, casa.id);
  const pago = await ana.client.payments.create(casa.id, {
    chargeIds: [esteMes.id, mesQueViene.id],
    payers: [{ userId: ana.me.id, amountCents: 18000 }],
    paidAt: "2026-12-06",
  });
  assertEquals(pago.status, "pending");

  // Ana es la única tesorera de la casa: puede decidir su propio pago.
  const confirmado = await ana.client.payments.confirm(casa.id, pago.id);
  assertEquals(confirmado.status, "confirmed");
  assertEquals(confirmado.decidedById, ana.me.id);
  assertExists(confirmado.decidedAt);

  // Los dos cargos que cubre quedan pagados por este pago.
  const cargos = await ana.client.charges.list(casa.id, { expenseId: gasto.id });
  assertEquals(cargos.length, 2);
  for (const cargo of cargos) {
    assertEquals(cargo.status, "paid");
    assertEquals(cargo.paymentId, pago.id);
    assertEquals(cargo.paymentStatus, "confirmed");
  }

  // El agua (otro gasto) sigue sin pagar: este pago no lo cubre.
  const agua = await ana.client.expenses.create(casa.id, {
    category: "fixed",
    name: "Agua",
    amountCents: 4500,
    frequency: "monthly",
    startPeriod: periodo,
  });
  const cargosAgua = await ana.client.charges.list(casa.id, { expenseId: agua.id });
  assertEquals(cargosAgua.length, 1);

  // Sin pagar solo queda el cargo del agua: los de la luz ya están pagados.
  const sinPagar = await ana.client.charges.list(casa.id, { status: "unpaid" });
  assertEquals(sinPagar.map((cargo) => cargo.id), [cargosAgua[0].id]);
});

Deno.test("el pago de dos cargos de la luz no se puede pagar dos veces", async () => {
  const { ana, casa } = await casaConGente();
  const { esteMes, mesQueViene } = await luzConDosCargos(ana.client, casa.id);
  const pago = await ana.client.payments.create(casa.id, {
    chargeIds: [esteMes.id, mesQueViene.id],
    payers: [{ userId: ana.me.id, amountCents: 18000 }],
    paidAt: "2026-12-06",
  });
  await ana.client.payments.confirm(casa.id, pago.id);

  // Un cargo ya pagado no lo puede cubrir otro pago.
  const error = await assertRejects(
    () =>
      ana.client.payments.create(casa.id, {
        chargeIds: [esteMes.id],
        payers: [{ userId: ana.me.id, amountCents: 9000 }],
        paidAt: "2026-12-06",
      }),
    ApiError,
  );
  assertEquals(error.status, 409);
  assertEquals(error.code, "charge_already_paid");
});

Deno.test("no se pueden mezclar cargos de gastos distintos", async () => {
  const { ana, casa } = await casaConGente();
  const { esteMes, periodo } = await luzConDosCargos(ana.client, casa.id);
  const agua = await ana.client.expenses.create(casa.id, {
    category: "fixed",
    name: "Agua",
    amountCents: 4500,
    frequency: "monthly",
    startPeriod: periodo,
  });
  const cargosAgua = await ana.client.charges.list(casa.id, { expenseId: agua.id });
  const cargoAgua = cargosAgua[0];
  assertExists(cargoAgua);

  // Un cargo de la luz y otro del agua: los cargos de un pago son de un gasto.
  const error = await assertRejects(
    () =>
      ana.client.payments.create(casa.id, {
        chargeIds: [esteMes.id, cargoAgua.id],
        payers: [{ userId: ana.me.id, amountCents: 13500 }],
        paidAt: "2026-12-06",
      }),
    ApiError,
  );
  assertEquals(error.status, 409);
  assertEquals(error.code, "charges_mixed");
});

Deno.test("pagar desde el bote", async () => {
  const { ana, carlos, casa } = await casaConGente();
  const { gasto, esteMes } = await luzConDosCargos(ana.client, casa.id);

  // Carlos no es tesorero: el bote es del tesorero.
  const error = await assertRejects(
    () =>
      carlos.client.payments.create(casa.id, {
        chargeIds: [esteMes.id],
        payers: [{ userId: null, amountCents: 9000 }],
        paidAt: "2026-12-06",
      }),
    ApiError,
  );
  assertEquals(error.status, 403);
  assertEquals(error.code, "pot_needs_treasurer");

  // Ana sí puede: el pago del bote nace ya confirmado.
  const pago = await ana.client.payments.create(casa.id, {
    chargeIds: [esteMes.id],
    payers: [{ userId: null, amountCents: 9000 }],
    paidAt: "2026-12-06",
  });
  assertEquals(pago.status, "confirmed");
  assertEquals(pago.amountCents, 9000);
  assertEquals(pago.plannedCents, 9000);
  assertEquals(pago.differenceCents, 0);

  // El pagador es el bote: sin persona, sin nombre de usuario y sin nombre.
  assertEquals(pago.payers.length, 1);
  assertEquals(pago.payers[0].userId, null);
  assertEquals(pago.payers[0].username, null);
  assertEquals(pago.payers[0].name, null);
  assertEquals(pago.payers[0].amountCents, 9000);

  // Y el cargo que cubre sale pagado.
  const cargos = await ana.client.charges.list(casa.id, { expenseId: gasto.id });
  const pagado = cargos.find((cargo) => cargo.id === esteMes.id);
  assertExists(pagado);
  assertEquals(pagado.status, "paid");
  assertEquals(pagado.paymentId, pago.id);
  assertEquals(pagado.paymentStatus, "confirmed");
});

Deno.test("el tesorero rechaza un pago", async () => {
  const { ana, casa } = await casaConGente();
  const { esteMes } = await luzConDosCargos(ana.client, casa.id);
  const pago = await ana.client.payments.create(casa.id, {
    chargeIds: [esteMes.id],
    payers: [{ userId: ana.me.id, amountCents: 9000 }],
    paidAt: "2026-12-06",
  });

  const rechazado = await ana.client.payments.reject(casa.id, pago.id);
  assertEquals(rechazado.status, "rejected");
  assertEquals(rechazado.decidedById, ana.me.id);
  assertExists(rechazado.decidedAt);
});

Deno.test("borrar un pago", async () => {
  const { ana, bea, casa } = await casaConGente();
  const { esteMes } = await luzConDosCargos(ana.client, casa.id);
  const pago = await ana.client.payments.create(casa.id, {
    chargeIds: [esteMes.id],
    payers: [{ userId: ana.me.id, amountCents: 9000 }],
    paidAt: "2026-12-06",
  });

  // Quien no lo registró no lo borra.
  const error = await assertRejects(() => bea.client.payments.remove(casa.id, pago.id), ApiError);
  assertEquals(error.status, 403);
  assertEquals(error.code, "not_creator");

  // Quien lo registró sí lo borra (204, sin cuerpo).
  await ana.client.payments.remove(casa.id, pago.id);

  // Y ahora ese pago ya no existe.
  const errorBorrado = await assertRejects(
    () => ana.client.payments.get(casa.id, pago.id),
    ApiError,
  );
  assertEquals(errorBorrado.status, 404);
  assertEquals(errorBorrado.code, "payment_not_found");
});

Deno.test("un pago que no existe", async () => {
  const { ana, casa } = await casaConGente();
  const error = await assertRejects(
    () => ana.client.payments.get(casa.id, "00000000-0000-4000-8000-000000000000"),
    ApiError,
  );
  assertEquals(error.status, 404);
  assertEquals(error.code, "payment_not_found");
});

Deno.test("quien no es de la casa no ve los pagos", async () => {
  const { casa } = await casaConGente();
  // Otra cuenta, que no está en la casa.
  const fuera = await registered("oto");
  const error = await assertRejects(() => fuera.client.payments.list(casa.id), ApiError);
  assertEquals(error.status, 404);
  assertEquals(error.code, "not_found");
});

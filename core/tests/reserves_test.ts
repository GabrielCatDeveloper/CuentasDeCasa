import { assertEquals, assertExists, assertRejects } from "@std/assert";
import type { Client } from "../mod.ts";
import { ApiError, periodOf } from "../mod.ts";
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
 * El bote con 100000 (la aportación de Ana, confirmada) y el gasto del IBI:
 * 60000 al año, empezando este mes.
 */
async function boteConElIbi(cliente: Client, casaId: string) {
  const periodo = periodOf(new Date());
  // Ana aporta 100000 al bote y lo confirma (ella es la única tesorera).
  const aportacion = await cliente.contributions.create(casaId, { amountCents: 100000 });
  await cliente.contributions.confirm(casaId, aportacion.id);
  const gasto = await cliente.expenses.create(casaId, {
    category: "fixed",
    name: "IBI",
    amountCents: 60000,
    frequency: "yearly",
    startPeriod: periodo,
  });
  return { periodo, gasto };
}

/** El cargo del IBI de este mes (los cargos se generan mes a mes). */
async function cargoDelIbi(cliente: Client, casaId: string, gastoId: string, periodo: string) {
  await cliente.charges.generate(casaId, periodo);
  const cargos = await cliente.charges.list(casaId, { expenseId: gastoId });
  const cargo = cargos.find((c) => c.period === periodo);
  assertExists(cargo);
  return cargo;
}

/**
 * La reserva del IBI (objetivo 60000) con tres depósitos de 10000: quedan
 * 30000 apartados.
 */
async function reservaConTresDepositos(
  cliente: Client,
  casaId: string,
  gastoId: string,
) {
  const reserva = await cliente.reserves.create(casaId, {
    expenseId: gastoId,
    targetCents: 60000,
  });
  await cliente.reserves.deposit(casaId, reserva.id, { amountCents: 10000 });
  await cliente.reserves.deposit(casaId, reserva.id, { amountCents: 10000 });
  const conTres = await cliente.reserves.deposit(casaId, reserva.id, { amountCents: 10000 });
  assertEquals(conTres.reservedCents, 30000);
  return reserva;
}

Deno.test("el ejemplo del ibi de la reserva", async () => {
  const { ana, casa } = await casaConGente();
  const { gasto } = await boteConElIbi(ana.client, casa.id);

  // La reserva sale del gasto: el nombre y el objetivo.
  const reserva = await ana.client.reserves.create(casa.id, {
    expenseId: gasto.id,
    targetCents: 60000,
  });
  assertEquals(reserva.name, "IBI");
  assertEquals(reserva.expenseId, gasto.id);
  assertEquals(reserva.targetCents, 60000);
  assertEquals(reserva.reservedCents, 0);
  assertEquals(reserva.toReplenishCents, 0);
  assertEquals(reserva.missingCents, 60000);
  assertEquals(reserva.movements.length, 0);

  // Tres depósitos de 10000: quedan 30000 apartados y faltan 30000.
  const primero = await ana.client.reserves.deposit(casa.id, reserva.id, { amountCents: 10000 });
  assertEquals(primero.reservedCents, 10000);
  assertEquals(primero.missingCents, 50000);
  const segundo = await ana.client.reserves.deposit(casa.id, reserva.id, { amountCents: 10000 });
  assertEquals(segundo.reservedCents, 20000);
  assertEquals(segundo.missingCents, 40000);
  const tercero = await ana.client.reserves.deposit(casa.id, reserva.id, { amountCents: 10000 });
  assertEquals(tercero.reservedCents, 30000);
  assertEquals(tercero.missingCents, 30000);

  // El dinero apartado sigue en la caja: lo que baja es lo libre.
  const saldo = await ana.client.balances.house(casa.id);
  assertEquals(saldo.potCents, 100000);
  assertEquals(saldo.potReservedCents, 30000);
  assertEquals(saldo.potFreeCents, 70000);

  // Una emergencia de 5000 («nevera»): lo apartado baja y queda por reponer.
  const emergencia = await ana.client.reserves.emergency(casa.id, reserva.id, {
    amountCents: 5000,
    note: "nevera",
  });
  assertEquals(emergencia.reservedCents, 25000);
  assertEquals(emergencia.toReplenishCents, 5000);
  assertEquals(emergencia.missingCents, 35000);

  // Un depósito de 8000: repone primero lo que se debía.
  const repone = await ana.client.reserves.deposit(casa.id, reserva.id, { amountCents: 8000 });
  assertEquals(repone.toReplenishCents, 0);
  assertEquals(repone.reservedCents, 33000);
  assertEquals(repone.missingCents, 27000);

  // La casa tiene una sola reserva, con esas cifras.
  const reservas = await ana.client.reserves.list(casa.id);
  assertEquals(reservas.length, 1);
  const unica = reservas[0];
  assertExists(unica);
  assertEquals(unica.id, reserva.id);
  assertEquals(unica.name, "IBI");
  assertEquals(unica.expenseId, gasto.id);
  assertEquals(unica.targetCents, 60000);
  assertEquals(unica.reservedCents, 33000);
  assertEquals(unica.toReplenishCents, 0);
  assertEquals(unica.missingCents, 27000);

  // Los movimientos: del más nuevo al más viejo (cinco: tres depósitos, la
  // emergencia y el último depósito).
  assertEquals(unica.movements.length, 5);
  const nuevo = unica.movements[0];
  assertExists(nuevo);
  assertEquals(nuevo.kind, "deposit");
  assertEquals(nuevo.amountCents, 8000);
  assertEquals(nuevo.createdBy.userId, ana.me.id);
  const emergencias = unica.movements.filter((m) => m.kind === "emergency");
  assertEquals(emergencias.length, 1);
  assertEquals(emergencias[0].amountCents, 5000);
  assertEquals(emergencias[0].note, "nevera");
  const depositos = unica.movements.filter((m) => m.kind === "deposit");
  assertEquals(depositos.length, 4);
  assertEquals(depositos.map((m) => m.amountCents), [8000, 10000, 10000, 10000]);

  // Cambiar el nombre no cambia el objetivo.
  const cambiada = await ana.client.reserves.update(casa.id, reserva.id, { name: "IBI 2026" });
  assertEquals(cambiada.name, "IBI 2026");
  assertEquals(cambiada.targetCents, 60000);
  assertEquals(cambiada.expenseId, gasto.id);
  assertEquals(cambiada.reservedCents, 33000);
});

Deno.test("pagar un gasto con una reserva", async () => {
  const { ana, casa } = await casaConGente();
  const { periodo, gasto } = await boteConElIbi(ana.client, casa.id);
  const cargo = await cargoDelIbi(ana.client, casa.id, gasto.id, periodo);
  const reserva = await reservaConTresDepositos(ana.client, casa.id, gasto.id);

  // Ana paga el cargo del IBI desde el bote, con la reserva.
  const pago = await ana.client.payments.create(casa.id, {
    chargeIds: [cargo.id],
    payers: [{ userId: null, amountCents: 60000 }],
    paidAt: `${periodo}-15`,
    reserveId: reserva.id,
  });
  assertEquals(pago.status, "confirmed");
  assertEquals(pago.amountCents, 60000);
  assertEquals(pago.plannedCents, 60000);
  assertEquals(pago.differenceCents, 0);
  assertEquals(pago.expenseId, gasto.id);
  assertEquals(pago.payers.length, 1);
  assertEquals(pago.payers[0].userId, null);
  assertEquals(pago.payers[0].amountCents, 60000);

  // De la reserva sale lo que había apartado (30000); los otros 30000 salen
  // del dinero libre del bote.
  const despues = await ana.client.reserves.list(casa.id);
  assertEquals(despues.length, 1);
  const trasElPago = despues[0];
  assertExists(trasElPago);
  assertEquals(trasElPago.reservedCents, 0);
  assertEquals(trasElPago.toReplenishCents, 0);
  assertEquals(trasElPago.missingCents, 60000);
  const usos = trasElPago.movements.filter((m) => m.kind === "use");
  assertEquals(usos.length, 1);
  assertEquals(usos[0].amountCents, 30000);
  assertEquals(usos[0].createdBy.userId, ana.me.id);

  // La caja: 100000 − 60000, y ya no hay nada apartado.
  const saldo = await ana.client.balances.house(casa.id);
  assertEquals(saldo.potCents, 40000);
  assertEquals(saldo.potReservedCents, 0);
  assertEquals(saldo.potFreeCents, 40000);

  // Y el cargo del IBI queda pagado.
  const pagado = await ana.client.charges.get(casa.id, cargo.id);
  assertEquals(pagado.status, "paid");
  assertEquals(pagado.amountCents, 60000);
  assertEquals(pagado.paymentId, pago.id);
  assertEquals(pagado.paymentStatus, "confirmed");
});

Deno.test("una reserva solo se puede usar si paga el bote", async () => {
  const { ana, bea, casa } = await casaConGente();
  const { periodo, gasto } = await boteConElIbi(ana.client, casa.id);
  const cargo = await cargoDelIbi(ana.client, casa.id, gasto.id, periodo);
  const reserva = await reservaConTresDepositos(ana.client, casa.id, gasto.id);

  // Bea paga de su bolsillo: una reserva no vale para eso.
  const error = await assertRejects(
    () =>
      ana.client.payments.create(casa.id, {
        chargeIds: [cargo.id],
        payers: [{ userId: bea.me.id, amountCents: 60000 }],
        paidAt: `${periodo}-15`,
        reserveId: reserva.id,
      }),
    ApiError,
  );
  assertEquals(error.status, 422);
  assertEquals(error.code, "validation");
  assertEquals(error.message, "Datos no válidos");
  // El detalle va en el campo `reserveId`.
  const detalle = error.details.find((d) => d.field === "reserveId");
  assertExists(detalle);
  assertEquals(detalle.message, "una reserva solo se puede usar si paga el bote");

  // La reserva sigue como estaba: 30000 apartados.
  const siguen = await ana.client.reserves.list(casa.id);
  assertEquals(siguen.length, 1);
  const intacta = siguen[0];
  assertExists(intacta);
  assertEquals(intacta.reservedCents, 30000);

  // Apartar más de lo que hay libre en el bote.
  const errorBote = await assertRejects(
    () => ana.client.reserves.deposit(casa.id, reserva.id, { amountCents: 999999 }),
    ApiError,
  );
  assertEquals(errorBote.status, 409);
  assertEquals(errorBote.code, "pot_insufficient");
  assertEquals(errorBote.message, "En el bote no hay tanto dinero libre");

  // Sacar más de lo que hay apartado en la reserva.
  const errorReserva = await assertRejects(
    () =>
      ana.client.reserves.emergency(casa.id, reserva.id, {
        amountCents: 999999,
        note: "mucha",
      }),
    ApiError,
  );
  assertEquals(errorReserva.status, 409);
  assertEquals(errorReserva.code, "reserve_insufficient");
  assertEquals(errorReserva.message, "En la reserva no hay tanto dinero");

  // Una reserva con dinero no se puede borrar.
  const errorBorrar = await assertRejects(
    () => ana.client.reserves.remove(casa.id, reserva.id),
    ApiError,
  );
  assertEquals(errorBorrar.status, 409);
  assertEquals(errorBorrar.code, "reserve_not_empty");
  assertEquals(errorBorrar.message, "La reserva tiene dinero o algo por reponer");

  // Y una reserva que no existe tampoco se puede borrar.
  const errorNoExiste = await assertRejects(
    () => ana.client.reserves.remove(casa.id, "00000000-0000-4000-8000-000000000000"),
    ApiError,
  );
  assertEquals(errorNoExiste.status, 404);
  assertEquals(errorNoExiste.code, "reserve_not_found");
  assertEquals(errorNoExiste.message, "Reserva no encontrada");
});

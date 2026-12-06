import { assertEquals, assertExists, assertRejects } from "@std/assert";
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

/** El mes en curso y el siguiente: el test no depende del día que se corra. */
const periodo = periodOf(new Date());
const siguiente = addMonths(periodo, 1)!;
const anterior = addMonths(periodo, -1)!;

/** El día del pago: el 15 del mes en curso, que siempre cae en ese mes. */
const DIA = `${periodo}-15`;

Deno.test("el estado de los gastos dice lo previsto y lo real", async () => {
  const { ana, bea, carlos, casa } = await casaConGente();

  // Bea crea dos gastos: la luz (fija) y la comida de los gatos (asignada).
  const luz = await bea.client.expenses.create(casa.id, {
    category: "fixed",
    name: "Luz",
    amountCents: 9000,
    frequency: "once",
    startPeriod: periodo,
  });
  const gatos = await bea.client.expenses.create(casa.id, {
    category: "assigned",
    name: "Comida de gatos",
    amountCents: 1500,
    frequency: "once",
    startPeriod: periodo,
    allocations: [
      { userId: ana.me.id, weight: 1 },
      { userId: carlos.me.id, weight: 2 },
    ],
  });
  await bea.client.charges.generate(casa.id, periodo);

  // Ana paga la luz desde el bote: el pago del tesorero nace confirmado.
  const cargosLuz = await bea.client.charges.list(casa.id, { expenseId: luz.id });
  const cargoLuz = cargosLuz[0];
  assertExists(cargoLuz);
  const pago = await ana.client.payments.create(casa.id, {
    chargeIds: [cargoLuz.id],
    payers: [{ userId: null, amountCents: 9000 }],
    paidAt: DIA,
  });
  assertEquals(pago.status, "confirmed");

  const grupos = await ana.client.balances.expensesStatus(casa.id);
  assertEquals(grupos.length, 2);

  // Los grupos van por nombre: "Comida de gatos" antes que "Luz".
  const deGatos = grupos[0];
  const deLuz = grupos[1];
  assertExists(deGatos);
  assertExists(deLuz);

  // La comida de los gatos: prevista y sin pagar.
  assertEquals(deGatos.expenseId, gatos.id);
  assertEquals(deGatos.name, "Comida de gatos");
  assertEquals(deGatos.category, "assigned");
  assertEquals(deGatos.charges.length, 1);
  const cargoGatos = deGatos.charges[0];
  assertExists(cargoGatos);
  assertEquals(cargoGatos.period, periodo);
  assertEquals(cargoGatos.amountCents, 1500);
  assertEquals(cargoGatos.paymentId, null);
  assertEquals(cargoGatos.paymentStatus, null);
  assertEquals(deGatos.plannedCents, 1500);
  assertEquals(deGatos.paidCents, 0);
  assertEquals(deGatos.pendingChargesCents, 1500);

  // La luz: prevista y pagada.
  assertEquals(deLuz.expenseId, luz.id);
  assertEquals(deLuz.name, "Luz");
  assertEquals(deLuz.category, "fixed");
  assertEquals(deLuz.charges.length, 1);
  const cargoDeLaLuz = deLuz.charges[0];
  assertExists(cargoDeLaLuz);
  assertEquals(cargoDeLaLuz.period, periodo);
  assertEquals(cargoDeLaLuz.amountCents, 9000);
  assertEquals(cargoDeLaLuz.paymentId, pago.id);
  assertEquals(cargoDeLaLuz.paymentStatus, "confirmed");
  assertEquals(deLuz.plannedCents, 9000);
  assertEquals(deLuz.paidCents, 9000);
  assertEquals(deLuz.pendingChargesCents, 0);
});

Deno.test("el estado de los gastos se puede filtrar por mes", async () => {
  const { ana, bea, casa } = await casaConGente();

  // La luz es mensual desde este mes: sus cargos caen aquí y en el que viene.
  const luz = await bea.client.expenses.create(casa.id, {
    category: "fixed",
    name: "Luz",
    amountCents: 9000,
    frequency: "monthly",
    startPeriod: periodo,
  });
  await bea.client.charges.generate(casa.id, periodo);
  await bea.client.charges.generate(casa.id, siguiente);

  // Ana paga el cargo de este mes desde el bote.
  const cargos = await bea.client.charges.list(casa.id, { expenseId: luz.id });
  const deEsteMes = cargos.find((cargo) => cargo.period === periodo);
  assertExists(deEsteMes);
  await ana.client.payments.create(casa.id, {
    chargeIds: [deEsteMes.id],
    payers: [{ userId: null, amountCents: 9000 }],
    paidAt: DIA,
  });

  // Con filtro: solo el cargo del mes pedido y lo previsto de ese mes.
  const filtrados = await ana.client.balances.expensesStatus(casa.id, siguiente);
  assertEquals(filtrados.length, 1);
  const grupoFiltrado = filtrados[0];
  assertExists(grupoFiltrado);
  assertEquals(grupoFiltrado.expenseId, luz.id);
  assertEquals(grupoFiltrado.charges.length, 1);
  const cargoFiltrado = grupoFiltrado.charges[0];
  assertExists(cargoFiltrado);
  assertEquals(cargoFiltrado.period, siguiente);
  assertEquals(cargoFiltrado.amountCents, 9000);
  assertEquals(grupoFiltrado.plannedCents, 9000);
  assertEquals(grupoFiltrado.pendingChargesCents, 9000);
  // Lo pagado no se filtra: el cargo de este mes sí está pagado.
  assertEquals(grupoFiltrado.paidCents, 9000);

  // Sin filtro: los dos cargos y lo previsto de los dos meses.
  const todos = await ana.client.balances.expensesStatus(casa.id);
  assertEquals(todos.length, 1);
  const grupo = todos[0];
  assertExists(grupo);
  assertEquals(grupo.charges.length, 2);
  assertEquals(grupo.charges.map((cargo) => cargo.period).sort(), [periodo, siguiente].sort());
  assertEquals(grupo.plannedCents, 18000);
  assertEquals(grupo.pendingChargesCents, 9000);
  assertEquals(grupo.paidCents, 9000);
});

Deno.test("un periodo mal formado no es un mes", async () => {
  const { ana, casa } = await casaConGente();

  // Un mes que no vale no existe: un 404, no un 422.
  const error = await assertRejects(
    () => ana.client.balances.month(casa.id, "no-es-un-periodo"),
    ApiError,
  );
  assertEquals(error.status, 404);
  assertEquals(error.code, "not_found");

  // Y el 13 no es un mes.
  const errorDelMes = await assertRejects(
    () => ana.client.balances.month(casa.id, "2026-13"),
    ApiError,
  );
  assertEquals(errorDelMes.status, 404);
  assertEquals(errorDelMes.code, "not_found");

  // El filtro del estado de los gastos, en cambio, es un 422 de datos.
  const errorDelFiltro = await assertRejects(
    () => ana.client.balances.expensesStatus(casa.id, "no-es-un-periodo"),
    ApiError,
  );
  assertEquals(errorDelFiltro.status, 422);
  assertEquals(errorDelFiltro.code, "validation");
  assertEquals(errorDelFiltro.details[0].field, "period");
});

Deno.test("el resumen del mes dice lo cargado lo aportado y lo pagado", async () => {
  const { ana, bea, casa } = await casaConGente();

  // Bea crea la luz y se generan sus cargos de este mes.
  const luz = await bea.client.expenses.create(casa.id, {
    category: "fixed",
    name: "Luz",
    amountCents: 9000,
    frequency: "once",
    startPeriod: periodo,
  });
  await bea.client.charges.generate(casa.id, periodo);
  const cargos = await bea.client.charges.list(casa.id, { expenseId: luz.id });
  const cargo = cargos[0];
  assertExists(cargo);

  // Ana paga la luz desde el bote el día 15 de este mes.
  await ana.client.payments.create(casa.id, {
    chargeIds: [cargo.id],
    payers: [{ userId: null, amountCents: 9000 }],
    paidAt: DIA,
  });

  // Ana aporta 5000 y lo confirma: ella es la única tesorera.
  const aportacion = await ana.client.contributions.create(casa.id, { amountCents: 5000 });
  const confirmada = await ana.client.contributions.confirm(casa.id, aportacion.id);
  assertEquals(confirmada.status, "confirmed");

  const mes = await ana.client.balances.month(casa.id, periodo);
  assertEquals(mes.period, periodo);
  assertEquals(mes.chargedCents, 9000);
  assertEquals(mes.contributedCents, 5000);
  assertEquals(mes.paidCents, 9000);
  assertEquals(mes.unpaidChargesCents, 0);
  assertEquals(mes.refundsDue, []);

  // Una aportación pendiente no cuenta: lo pendiente no es dinero del bote.
  const pendiente = await bea.client.contributions.create(casa.id, { amountCents: 700 });
  assertEquals(pendiente.status, "pending");
  const conPendiente = await ana.client.balances.month(casa.id, periodo);
  assertEquals(conPendiente.contributedCents, 5000);

  // Y el mes anterior no tiene nada de esta casa.
  const antes = await ana.client.balances.month(casa.id, anterior);
  assertEquals(antes.period, anterior);
  assertEquals(antes.chargedCents, 0);
  assertEquals(antes.contributedCents, 0);
  assertEquals(antes.paidCents, 0);
  assertEquals(antes.unpaidChargesCents, 0);
  assertEquals(antes.refundsDue, []);
});

Deno.test("el resumen del mes dice lo cargado lo aportado y lo pagado", async () => {
  const { ana, bea, casa } = await casaConGente();

  // La luz, pagada desde el bote.
  const luz = await bea.client.expenses.create(casa.id, {
    category: "fixed",
    name: "Luz",
    amountCents: 9000,
    frequency: "once",
    startPeriod: periodo,
  });
  await bea.client.charges.generate(casa.id, periodo);
  const cargosLuz = await bea.client.charges.list(casa.id, { expenseId: luz.id });
  const cargoLuz = cargosLuz[0];
  assertExists(cargoLuz);
  await ana.client.payments.create(casa.id, {
    chargeIds: [cargoLuz.id],
    payers: [{ userId: null, amountCents: 9000 }],
    paidAt: DIA,
  });

  // Ana aporta 5000 y lo confirma.
  const aportacion = await ana.client.contributions.create(casa.id, { amountCents: 5000 });
  await ana.client.contributions.confirm(casa.id, aportacion.id);

  // Ahora el agua: Bea pone 1000 de su bolsillo y el pago queda pendiente.
  const agua = await bea.client.expenses.create(casa.id, {
    category: "fixed",
    name: "Agua",
    amountCents: 3000,
    frequency: "once",
    startPeriod: periodo,
  });
  await bea.client.charges.generate(casa.id, periodo);
  const cargosAgua = await bea.client.charges.list(casa.id, { expenseId: agua.id });
  const cargoAgua = cargosAgua[0];
  assertExists(cargoAgua);
  const pagoAgua = await bea.client.payments.create(casa.id, {
    chargeIds: [cargoAgua.id],
    payers: [{ userId: bea.me.id, amountCents: 1000 }],
    paidAt: DIA,
  });
  assertEquals(pagoAgua.status, "pending");

  const mes = await ana.client.balances.month(casa.id, periodo);
  assertEquals(mes.period, periodo);
  // Lo cargado: los dos cargos del mes (9000 de la luz y 3000 del agua).
  assertEquals(mes.chargedCents, 12000);
  assertEquals(mes.contributedCents, 5000);
  // Lo pagado: solo el pago del bote; el de Bea, pendiente, no cuenta.
  assertEquals(mes.paidCents, 9000);
  // Lo que falta: el agua está cubierta por su pago pendiente (lo comprado
  // está comprado).
  assertEquals(mes.unpaidChargesCents, 0);
  assertEquals(mes.refundsDue, []);
});

Deno.test("un mes sin nada no es un error", async () => {
  const { ana, casa } = await casaConGente();

  const mes = await ana.client.balances.month(casa.id, anterior);
  assertEquals(mes.period, anterior);
  assertEquals(mes.chargedCents, 0);
  assertEquals(mes.contributedCents, 0);
  assertEquals(mes.paidCents, 0);
  assertEquals(mes.unpaidChargesCents, 0);
  assertEquals(mes.refundsDue, []);
});

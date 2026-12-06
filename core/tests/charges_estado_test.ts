import { assertEquals, assertExists, assertRejects } from "@std/assert";
import { addMonths, ApiError, periodOf } from "../mod.ts";
import type { Charge, NameCorrection } from "../mod.ts";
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

/**
 * Si lo que devuelve el `update` es la corrección del nombre (y no el cargo):
 * la corrección lleva el cargo que corrige y el cargo no.
 */
function esCorreccion(valor: Charge | NameCorrection): valor is NameCorrection {
  return "chargeId" in valor;
}

Deno.test("no pagar un cargo lo deja saltado", async () => {
  const { bea, casa } = await casaConGente();
  const periodo = periodOf(new Date());
  const gasto = await bea.client.expenses.create(casa.id, {
    category: "fixed",
    name: "Netflix",
    amountCents: 9000,
    frequency: "monthly",
    startPeriod: periodo,
  });

  // La lista deja creado el cargo del mes.
  const cargos = await bea.client.charges.list(casa.id);
  assertEquals(cargos.length, 1);
  const cargo = cargos[0];
  assertEquals(cargo.amountCents, 9000);

  // No pagarlo (solo este mes) lo deja saltado, y el cargo sigue en la lista.
  const saltado = await bea.client.charges.skip(casa.id, cargo.id, "this_month");
  assertEquals(saltado.status, "skipped");
  assertEquals(saltado.amountCents, 9000);
  const enLaLista = await bea.client.charges.list(casa.id);
  assertEquals(enLaLista.length, 1);
  assertEquals(enLaLista[0].id, cargo.id);
  assertEquals(enLaLista[0].status, "skipped");
  assertEquals(enLaLista[0].amountCents, 9000);

  // Volver a preverlo.
  const previsto = await bea.client.charges.unskip(casa.id, cargo.id);
  assertEquals(previsto.status, "planned");
  assertEquals(previsto.amountCents, 9000);

  // Y saltarlo otra vez.
  const saltadoOtra = await bea.client.charges.skip(casa.id, cargo.id, "this_month");
  assertEquals(saltadoOtra.status, "skipped");
  assertEquals(saltadoOtra.amountCents, 9000);

  // Con «este y los siguientes» el cargo queda saltado y el gasto, inactivo.
  const previstoOtra = await bea.client.charges.unskip(casa.id, cargo.id);
  assertEquals(previstoOtra.status, "planned");
  const cancelado = await bea.client.charges.skip(casa.id, cargo.id, "cancel_recurring");
  assertEquals(cancelado.status, "skipped");
  const gastoCancelado = await bea.client.expenses.get(casa.id, gasto.id);
  assertEquals(gastoCancelado.active, false);

  // Otra casa: lo pagado no se puede saltar, y lo que no está saltado no se
  // puede volver a prever.
  const { ana: anaOtra, bea: beaOtra, casa: casaOtra } = await casaConGente();
  await beaOtra.client.expenses.create(casaOtra.id, {
    category: "fixed",
    name: "Netflix",
    amountCents: 9000,
    frequency: "monthly",
    startPeriod: periodo,
  });
  const cargosOtra = await beaOtra.client.charges.list(casaOtra.id);
  assertEquals(cargosOtra.length, 1);
  const cargoOtra = cargosOtra[0];
  // Ana es la tesorera: paga desde el bote y el cargo queda pagado de
  // inmediato (un pago que solo paga el bote nace confirmado).
  await anaOtra.client.payments.create(casaOtra.id, {
    chargeIds: [cargoOtra.id],
    payers: [{ userId: null, amountCents: 9000 }],
    paidAt: `${periodo}-15`,
  });
  const pagado = await beaOtra.client.charges.get(casaOtra.id, cargoOtra.id);
  assertEquals(pagado.status, "paid");

  const errorSalto = await assertRejects(
    () => beaOtra.client.charges.skip(casaOtra.id, cargoOtra.id, "this_month"),
    ApiError,
  );
  assertEquals(errorSalto.status, 409);
  assertEquals(errorSalto.code, "charge_not_planned");
  assertEquals(errorSalto.message, "Ese cargo ya está pagado o saltado");

  const errorPrever = await assertRejects(
    () => beaOtra.client.charges.unskip(casaOtra.id, cargoOtra.id),
    ApiError,
  );
  assertEquals(errorPrever.status, 409);
  assertEquals(errorPrever.code, "charge_not_skipped");
  assertEquals(errorPrever.message, "Ese cargo no está saltado");
});

Deno.test("un cargo aplazado sale en su mes nuevo", async () => {
  const { bea, casa } = await casaConGente();
  const periodo = periodOf(new Date());
  const siguiente = addMonths(periodo, 1);
  assertExists(siguiente);
  await bea.client.expenses.create(casa.id, {
    category: "variable",
    name: "Agua",
    amountCents: 3000,
    frequency: "monthly",
    startPeriod: periodo,
  });

  // La lista deja creado el cargo del mes.
  const cargos = await bea.client.charges.list(casa.id);
  assertEquals(cargos.length, 1);
  const cargo = cargos[0];

  // Aplazarlo: sale en el mes nuevo, pero el cargo no cambia de mes.
  const aplazado = await bea.client.charges.postpone(casa.id, cargo.id);
  assertEquals(aplazado.postponedTo, siguiente);
  assertEquals(aplazado.period, periodo);
  assertEquals(aplazado.amountCents, 3000);

  // En el mes nuevo sale; en el suyo, ya no.
  const enElMesNuevo = await bea.client.charges.list(casa.id, { period: siguiente });
  assertEquals(enElMesNuevo.length, 1);
  assertEquals(enElMesNuevo[0].id, cargo.id);
  assertEquals(enElMesNuevo[0].period, periodo);
  assertEquals(enElMesNuevo[0].postponedTo, siguiente);
  const enSuMes = await bea.client.charges.list(casa.id, { period: periodo });
  assertEquals(enSuMes.length, 0);

  // Devolverlo a su mes.
  const devuelto = await bea.client.charges.unpostpone(casa.id, cargo.id);
  assertEquals(devuelto.postponedTo, null);
  assertEquals(devuelto.period, periodo);
  const vuelveASuMes = await bea.client.charges.list(casa.id, { period: periodo });
  assertEquals(vuelveASuMes.length, 1);
  assertEquals(vuelveASuMes[0].id, cargo.id);

  // Otra casa: un cargo que no está aplazado no tiene a qué volver, y se
  // puede aplazar dos veces.
  const { bea: beaOtra, casa: casaOtra } = await casaConGente();
  await beaOtra.client.expenses.create(casaOtra.id, {
    category: "variable",
    name: "Agua",
    amountCents: 3000,
    frequency: "monthly",
    startPeriod: periodo,
  });
  const cargosOtra = await beaOtra.client.charges.list(casaOtra.id);
  assertEquals(cargosOtra.length, 1);
  const cargoOtra = cargosOtra[0];

  const error = await assertRejects(
    () => beaOtra.client.charges.unpostpone(casaOtra.id, cargoOtra.id),
    ApiError,
  );
  assertEquals(error.status, 409);
  assertEquals(error.code, "charge_not_postponed");
  assertEquals(error.message, "Ese cargo no está aplazado");

  // Cada aplazamiento va un mes más allá del mes en el que está.
  const primero = await beaOtra.client.charges.postpone(casaOtra.id, cargoOtra.id);
  assertEquals(primero.postponedTo, siguiente);
  const segundo = await beaOtra.client.charges.postpone(casaOtra.id, cargoOtra.id);
  const despuesDelSiguiente = addMonths(siguiente, 1);
  assertExists(despuesDelSiguiente);
  assertEquals(segundo.postponedTo, despuesDelSiguiente);
  assertEquals(segundo.period, periodo);
  assertEquals(segundo.amountCents, 3000);
});

Deno.test("corregir el nombre de un cargo pagado deja la correccion pendiente", async () => {
  const { ana, bea, casa } = await casaConGente();
  const periodo = periodOf(new Date());
  const siguiente = addMonths(periodo, 1);
  assertExists(siguiente);
  await ana.client.expenses.create(casa.id, {
    category: "fixed",
    name: "Jabon",
    amountCents: 3000,
    frequency: "monthly",
    startPeriod: periodo,
  });

  // La lista deja creado el cargo del mes.
  const cargos = await ana.client.charges.list(casa.id);
  assertEquals(cargos.length, 1);
  const cargo = cargos[0];

  // Ana es la tesorera: paga desde el bote y el cargo queda pagado de
  // inmediato (un pago que solo paga el bote nace confirmado).
  await ana.client.payments.create(casa.id, {
    chargeIds: [cargo.id],
    payers: [{ userId: null, amountCents: 3000 }],
    paidAt: `${periodo}-15`,
  });
  const pagado = await ana.client.charges.get(casa.id, cargo.id);
  assertEquals(pagado.status, "paid");

  // Corregir el nombre de lo pagado no cambia el cargo: deja una corrección
  // que tiene que aprobar otra persona de la casa.
  const respuesta = await bea.client.charges.update(casa.id, cargo.id, { name: "Jabón de manos" });
  if (!esCorreccion(respuesta)) throw new Error("la respuesta no es la corrección de nombre");
  assertEquals(respuesta.status, "pending");
  assertEquals(respuesta.target, "charge");
  assertEquals(respuesta.oldName, "Jabon");
  assertEquals(respuesta.newName, "Jabón de manos");
  assertEquals(respuesta.chargeId, cargo.id);
  assertEquals(respuesta.expenseId, null);
  assertEquals(respuesta.chargesCount, 1);

  // El cargo sigue con su nombre, pero con la corrección pendiente a la vista.
  const sinCambiar = await bea.client.charges.get(casa.id, cargo.id);
  assertEquals(sinCambiar.name, "Jabon");
  assertExists(sinCambiar.pendingNameCorrection);
  assertEquals(sinCambiar.pendingNameCorrection.newName, "Jabón de manos");

  // El importe de lo pagado no se toca: eso ya no se puede cambiar.
  const errorImporte = await assertRejects(
    () =>
      bea.client.charges.update(casa.id, cargo.id, {
        name: "Jabón de manos",
        amountCents: 3000,
      }),
    ApiError,
  );
  assertEquals(errorImporte.status, 409);
  assertEquals(errorImporte.code, "charge_paid");
  assertEquals(errorImporte.message, "Ese cargo ya está pagado: no se puede cambiar ni borrar");

  // En un cargo previsto, en cambio, el nombre sí cambia y no hace falta que
  // nadie lo apruebe.
  await bea.client.charges.generate(casa.id, siguiente);
  const previstos = await bea.client.charges.list(casa.id, { period: siguiente });
  assertEquals(previstos.length, 1);
  const previsto = previstos[0];
  assertEquals(previsto.status, "planned");
  const renombrado = await bea.client.charges.update(casa.id, previsto.id, {
    name: "Jabón de manos",
  });
  if (esCorreccion(renombrado)) throw new Error("la respuesta es una corrección, no el cargo");
  assertEquals(renombrado.name, "Jabón de manos");
  assertEquals(renombrado.amountCents, 3000);
});

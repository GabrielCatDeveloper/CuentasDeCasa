import { assertEquals, assertExists, assertRejects } from "@std/assert";
import { ApiError, periodOf } from "../mod.ts";
import type { Charge, Client, NameCorrection } from "../mod.ts";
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
 * Un gasto fijo pagado desde el bote y con el nombre corregido pendiente:
 * lo que monta cada test.
 *
 * Ana es la tesorera, así que el pago que solo paga el bote nace confirmado y
 * el cargo queda pagado. Corregir el nombre de lo pagado deja la corrección
 * **pendiente**: la tiene que aprobar otra persona de la casa.
 */
async function cargoConCorreccion(
  ana: Client,
  casaId: string,
  periodo: string,
  nombre: string,
  importeCents: number,
  nombreNuevo: string,
): Promise<{ cargo: Charge; correccion: NameCorrection }> {
  await ana.expenses.create(casaId, {
    category: "fixed",
    name: nombre,
    amountCents: importeCents,
    frequency: "monthly",
    startPeriod: periodo,
  });

  // La lista deja creado el cargo del mes.
  const cargos = await ana.charges.list(casaId);
  const cargo = cargos.find((c) => c.name === nombre);
  assertExists(cargo);

  // Ana es la tesorera: paga desde el bote y el cargo queda pagado de
  // inmediato (un pago que solo paga el bote nace confirmado).
  await ana.payments.create(casaId, {
    chargeIds: [cargo.id],
    payers: [{ userId: null, amountCents: importeCents }],
    paidAt: `${periodo}-15`,
  });

  // El `PATCH` de un cargo pagado devuelve la corrección, no el cargo.
  const correccion = await ana.charges.update(casaId, cargo.id, {
    name: nombreNuevo,
  }) as NameCorrection;
  return { cargo, correccion };
}

Deno.test("ver las correcciones de la casa", async () => {
  const { ana, casa } = await casaConGente();
  const periodo = periodOf(new Date());
  const { cargo, correccion } = await cargoConCorreccion(
    ana.client,
    casa.id,
    periodo,
    "Jabon",
    3000,
    "Jabón de manos",
  );

  // La corrección nace pendiente: otra persona de la casa tiene que aprobarla.
  assertEquals(correccion.status, "pending");
  assertEquals(correccion.target, "charge");
  assertEquals(correccion.oldName, "Jabon");
  assertEquals(correccion.newName, "Jabón de manos");
  assertEquals(correccion.chargesCount, 1);
  assertEquals(correccion.chargeId, cargo.id);
  assertEquals(correccion.expenseId, null);
  assertEquals(correccion.requestedBy.userId, ana.me.id);
  assertEquals(correccion.decidedBy, null);
  assertEquals(correccion.decidedAt, null);

  // La lista sale con esa corrección.
  const todas = await ana.client.nameCorrections.list(casa.id);
  assertEquals(todas.length, 1);
  assertEquals(todas[0].id, correccion.id);
  assertEquals(todas[0].newName, "Jabón de manos");

  // Y se puede filtrar por su estado: la pendiente sale, las otras no.
  const pendientes = await ana.client.nameCorrections.list(casa.id, { status: "pending" });
  assertEquals(pendientes.length, 1);
  assertEquals(pendientes[0].id, correccion.id);
  const aprobadas = await ana.client.nameCorrections.list(casa.id, { status: "approved" });
  assertEquals(aprobadas.length, 0);
  const rechazadas = await ana.client.nameCorrections.list(casa.id, { status: "rejected" });
  assertEquals(rechazadas.length, 0);

  // Quien no es de la casa no ve las correcciones.
  const fuera = await registered("oto");
  const error = await assertRejects(() => fuera.client.nameCorrections.list(casa.id), ApiError);
  assertEquals(error.status, 404);
  assertEquals(error.code, "not_found");
  assertEquals(error.message, "Casa no encontrada");
});

Deno.test("quien la pidio no puede aprobarla", async () => {
  const { ana, bea, casa } = await casaConGente();
  const periodo = periodOf(new Date());
  const { cargo, correccion } = await cargoConCorreccion(
    ana.client,
    casa.id,
    periodo,
    "Jabon",
    3000,
    "Jabón de manos",
  );

  // Ana pidió la corrección: no puede aprobarla.
  const error = await assertRejects(
    () => ana.client.nameCorrections.approve(casa.id, correccion.id),
    ApiError,
  );
  assertEquals(error.status, 403);
  assertEquals(error.code, "own_correction");
  assertEquals(error.message, "Lo tiene que aprobar otra persona de la casa");

  // Bea sí: es otra persona de la casa.
  const aprobada = await bea.client.nameCorrections.approve(casa.id, correccion.id);
  assertEquals(aprobada.status, "approved");
  const decideBea = aprobada.decidedBy;
  assertExists(decideBea);
  assertEquals(decideBea.userId, bea.me.id);
  assertExists(aprobada.decidedAt);

  // Al aprobarla, los nombres de lo pagado cambian.
  const renombrado = await bea.client.charges.get(casa.id, cargo.id);
  assertEquals(renombrado.name, "Jabón de manos");
  assertEquals(renombrado.pendingNameCorrection, null);

  // Quien la pidió sí puede rechazarla (así la retira).
  const { cargo: cargoPapel, correccion: correccionPapel } = await cargoConCorreccion(
    ana.client,
    casa.id,
    periodo,
    "Papel",
    2000,
    "Papel de cocina",
  );
  const rechazada = await ana.client.nameCorrections.reject(casa.id, correccionPapel.id);
  assertEquals(rechazada.status, "rejected");
  const decideAna = rechazada.decidedBy;
  assertExists(decideAna);
  assertEquals(decideAna.userId, ana.me.id);
  assertExists(rechazada.decidedAt);

  // Rechazar no cambia ningún nombre.
  const papel = await ana.client.charges.get(casa.id, cargoPapel.id);
  assertEquals(papel.name, "Papel");
});

Deno.test("una correccion ya decidida no se decide otra vez", async () => {
  const { ana, bea, casa } = await casaConGente();
  const periodo = periodOf(new Date());
  const { correccion } = await cargoConCorreccion(
    ana.client,
    casa.id,
    periodo,
    "Jabon",
    3000,
    "Jabón de manos",
  );

  // Bea la aprueba: ya está decidida.
  const aprobada = await bea.client.nameCorrections.approve(casa.id, correccion.id);
  assertEquals(aprobada.status, "approved");

  // Aprobarla otra vez no vale.
  const errorAprobar = await assertRejects(
    () => ana.client.nameCorrections.approve(casa.id, correccion.id),
    ApiError,
  );
  assertEquals(errorAprobar.status, 409);
  assertEquals(errorAprobar.code, "correction_not_pending");
  assertEquals(errorAprobar.message, "Esa corrección ya está decidida");

  // Ni rechazarla.
  const errorRechazar = await assertRejects(
    () => ana.client.nameCorrections.reject(casa.id, correccion.id),
    ApiError,
  );
  assertEquals(errorRechazar.status, 409);
  assertEquals(errorRechazar.code, "correction_not_pending");
  assertEquals(errorRechazar.message, "Esa corrección ya está decidida");

  // Y una corrección que no existe tampoco se puede aprobar.
  const errorNoExiste = await assertRejects(
    () => ana.client.nameCorrections.approve(casa.id, "00000000-0000-4000-8000-000000000000"),
    ApiError,
  );
  assertEquals(errorNoExiste.status, 404);
  assertEquals(errorNoExiste.code, "correction_not_found");
  assertEquals(errorNoExiste.message, "Corrección no encontrada");
});

import { assertEquals, assertExists, assertRejects } from "@std/assert";
import { ApiError, periodOf } from "../mod.ts";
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

Deno.test("aceptar ser responsable de un gasto", async () => {
  const { ana, bea, casa } = await casaConGente();
  const periodo = periodOf(new Date());
  const gasto = await ana.client.expenses.create(casa.id, {
    category: "variable",
    name: "Netflix",
    amountCents: 9000,
    frequency: "monthly",
    startPeriod: periodo,
    responsibles: [ana.me.id, bea.me.id],
  });

  // Con responsables elegidos, el gasto es de los elegidos.
  assertEquals(gasto.responsibleMode, "chosen");
  assertEquals(gasto.responsibles.length, 2);

  // Quien lo crea nace aceptado; los demás, pendientes.
  const deAna = gasto.responsibles.find((r) => r.userId === ana.me.id);
  assertExists(deAna);
  assertEquals(deAna.username, ana.me.username);
  assertEquals(deAna.name, ana.me.name);
  assertEquals(deAna.status, "accepted");
  const deBea = gasto.responsibles.find((r) => r.userId === bea.me.id);
  assertExists(deBea);
  assertEquals(deBea.username, bea.me.username);
  assertEquals(deBea.name, bea.me.name);
  assertEquals(deBea.status, "pending");

  // Bea acepta: el gasto vuelve entero con la lista ya actualizada.
  const aceptado = await bea.client.expenses.accept(casa.id, gasto.id);
  assertEquals(aceptado.id, gasto.id);
  assertEquals(aceptado.name, "Netflix");
  assertEquals(aceptado.responsibles.length, 2);
  const beaAhora = aceptado.responsibles.find((r) => r.userId === bea.me.id);
  assertExists(beaAhora);
  assertEquals(beaAhora.status, "accepted");
  // Y el resto de la lista no se mueve.
  const anaAhora = aceptado.responsibles.find((r) => r.userId === ana.me.id);
  assertExists(anaAhora);
  assertEquals(anaAhora.status, "accepted");
});

Deno.test("rechazar ser responsable de un gasto", async () => {
  const { ana, bea, casa } = await casaConGente();
  const periodo = periodOf(new Date());
  const gasto = await ana.client.expenses.create(casa.id, {
    category: "variable",
    name: "Netflix",
    amountCents: 9000,
    frequency: "monthly",
    startPeriod: periodo,
    responsibles: [ana.me.id, bea.me.id],
  });

  // Bea rechaza: el gasto vuelve con su fila en "rejected".
  const rechazado = await bea.client.expenses.reject(casa.id, gasto.id);
  assertEquals(rechazado.id, gasto.id);
  assertEquals(rechazado.responsibles.length, 2);
  const deBea = rechazado.responsibles.find((r) => r.userId === bea.me.id);
  assertExists(deBea);
  assertEquals(deBea.status, "rejected");

  // Lo que Bea tiene por decidir en sus casas: solo este gasto.
  const suyas = await bea.client.me.responsibilities();
  assertEquals(suyas.length, 1);
  assertEquals(suyas[0].houseId, casa.id);
  assertEquals(suyas[0].houseName, "Casa de los tres");
  assertEquals(suyas[0].expense.id, gasto.id);
  assertEquals(suyas[0].expense.name, "Netflix");

  // Filtrando por su estado, sale solo el rechazado.
  const rechazadas = await bea.client.me.responsibilities("rejected");
  assertEquals(rechazadas.length, 1);
  assertEquals(rechazadas[0].expense.id, gasto.id);
  // Y no le queda nada pendiente.
  const pendientes = await bea.client.me.responsibilities("pending");
  assertEquals(pendientes.length, 0);
});

Deno.test("no se puede aceptar dos veces", async () => {
  const { ana, bea, carlos, casa } = await casaConGente();
  const periodo = periodOf(new Date());
  const gasto = await ana.client.expenses.create(casa.id, {
    category: "variable",
    name: "Netflix",
    amountCents: 9000,
    frequency: "monthly",
    startPeriod: periodo,
    responsibles: [ana.me.id, bea.me.id],
  });

  // Bea acepta: sí se puede.
  const aceptado = await bea.client.expenses.accept(casa.id, gasto.id);
  assertEquals(aceptado.id, gasto.id);

  // Pero no se puede aceptar dos veces.
  const error = await assertRejects(
    () => bea.client.expenses.accept(casa.id, gasto.id),
    ApiError,
  );
  assertEquals(error.status, 409);
  assertEquals(error.code, "responsibility_not_pending");
  assertEquals(error.message, "No tienes este gasto pendiente de aceptar");

  // Ni rechazar después de haber aceptado.
  const errorRechazar = await assertRejects(
    () => bea.client.expenses.reject(casa.id, gasto.id),
    ApiError,
  );
  assertEquals(errorRechazar.status, 409);
  assertEquals(errorRechazar.code, "responsibility_not_pending");
  assertEquals(errorRechazar.message, "No tienes este gasto pendiente de aceptar");

  // Carlos no está en la lista de responsables: no puede contestar por Bea.
  const errorCarlos = await assertRejects(
    () => carlos.client.expenses.accept(casa.id, gasto.id),
    ApiError,
  );
  assertEquals(errorCarlos.status, 409);
  assertEquals(errorCarlos.code, "responsibility_not_pending");
  assertEquals(errorCarlos.message, "No tienes este gasto pendiente de aceptar");
});

Deno.test("lo que tengo por aceptar en mis casas", async () => {
  const { ana, bea, casa } = await casaConGente();
  const periodo = periodOf(new Date());
  // En la casa de los tres, un gasto con los responsables elegidos.
  const netflix = await ana.client.expenses.create(casa.id, {
    category: "variable",
    name: "Netflix",
    amountCents: 9000,
    frequency: "monthly",
    startPeriod: periodo,
    responsibles: [ana.me.id, bea.me.id],
  });

  // Y en otra casa de Ana, un gasto sin responsables: es de todos los que
  // participan, así que Bea no es responsable de él.
  const chalet = await ana.client.houses.create("Chalet");
  const internet = await ana.client.expenses.create(chalet.id, {
    category: "fixed",
    name: "Internet",
    amountCents: 9000,
    frequency: "monthly",
    startPeriod: periodo,
  });
  assertEquals(internet.responsibleMode, "all");

  // Bea solo es responsable del Netflix: el del Chalet no sale.
  const suyas = await bea.client.me.responsibilities();
  assertEquals(suyas.length, 1);
  assertEquals(suyas[0].houseId, casa.id);
  assertEquals(suyas[0].houseName, "Casa de los tres");
  assertEquals(suyas[0].expense.id, netflix.id);
  assertEquals(suyas[0].expense.name, "Netflix");

  // Lo de Bea está pendiente: con los otros estados no sale nada.
  const aceptadas = await bea.client.me.responsibilities("accepted");
  assertEquals(aceptadas.length, 0);
  const rechazadas = await bea.client.me.responsibilities("rejected");
  assertEquals(rechazadas.length, 0);

  // Ana creó los dos gastos: los dos le salen (ella nace aceptada en los dos).
  const suyasAna = await ana.client.me.responsibilities();
  assertEquals(suyasAna.length, 2);
  // Primero la casa más nueva.
  assertEquals(suyasAna[0].houseName, "Chalet");
  assertEquals(suyasAna[0].houseId, chalet.id);
  assertEquals(suyasAna[0].expense.id, internet.id);
  assertEquals(suyasAna[1].houseName, "Casa de los tres");
  assertEquals(suyasAna[1].houseId, casa.id);
  assertEquals(suyasAna[1].expense.id, netflix.id);
  // Y no le queda nada pendiente.
  const pendientesAna = await ana.client.me.responsibilities("pending");
  assertEquals(pendientesAna.length, 0);
});

Deno.test("no se puede aceptar dos veces: cambiar los responsables de un gasto", async () => {
  const { ana, bea, carlos, casa } = await casaConGente();
  const periodo = periodOf(new Date());
  // El gasto empieza con Ana como la única responsable.
  const gasto = await ana.client.expenses.create(casa.id, {
    category: "variable",
    name: "Netflix",
    amountCents: 9000,
    frequency: "monthly",
    startPeriod: periodo,
    responsibles: [ana.me.id],
  });
  assertEquals(gasto.responsibleMode, "chosen");
  assertEquals(gasto.responsibles.length, 1);

  // Bea entra en la lista: nace pendiente. Ana conserva su "accepted".
  const conBea = await ana.client.expenses.update(casa.id, gasto.id, {
    responsibles: [ana.me.id, bea.me.id],
  });
  assertEquals(conBea.responsibleMode, "chosen");
  assertEquals(conBea.responsibles.length, 2);
  const beaNueva = conBea.responsibles.find((r) => r.userId === bea.me.id);
  assertExists(beaNueva);
  assertEquals(beaNueva.status, "pending");
  const anaSigue = conBea.responsibles.find((r) => r.userId === ana.me.id);
  assertExists(anaSigue);
  assertEquals(anaSigue.status, "accepted");

  // Sin lista de responsables, el gasto vuelve a ser de todos los que
  // participan en la casa.
  const deTodos = await ana.client.expenses.update(casa.id, gasto.id, { responsibles: null });
  assertEquals(deTodos.responsibleMode, "all");
  assertEquals(deTodos.responsibles.length, 3);
  const participantes = deTodos.responsibles.map((r) => r.userId).sort();
  assertEquals(participantes, [ana.me.id, bea.me.id, carlos.me.id].sort());

  // Un responsable que no es de la casa no vale.
  const fuera = await registered("oto");
  const error = await assertRejects(
    () =>
      ana.client.expenses.create(casa.id, {
        category: "variable",
        name: "Cine",
        amountCents: 2000,
        frequency: "monthly",
        startPeriod: periodo,
        responsibles: [fuera.me.id],
      }),
    ApiError,
  );
  assertEquals(error.status, 409);
  assertEquals(error.code, "responsible_not_member");
  assertEquals(error.message, "Entre los responsables hay alguien que no es miembro de la casa");
});

Deno.test("corregir el nombre de lo pagado de un gasto", async () => {
  const { ana, casa } = await casaConGente();
  const periodo = periodOf(new Date());
  const gasto = await ana.client.expenses.create(casa.id, {
    category: "fixed",
    name: "Jabon",
    amountCents: 3000,
    frequency: "monthly",
    startPeriod: periodo,
  });

  // La lista de cargos deja creado el cargo del mes.
  const cargos = await ana.client.charges.list(casa.id);
  const cargo = cargos.find((c) => c.name === "Jabon");
  assertExists(cargo);

  // Ana es la tesorera: paga desde el bote y el pago nace confirmado, así que
  // el cargo queda pagado.
  await ana.client.payments.create(casa.id, {
    chargeIds: [cargo.id],
    payers: [{ userId: null, amountCents: 3000 }],
    paidAt: `${periodo}-15`,
  });
  const pagado = await ana.client.charges.get(casa.id, cargo.id);
  assertEquals(pagado.status, "paid");

  // Corregir el nombre de lo pagado: el PATCH devuelve el gasto (no la
  // corrección) y en él sale la corrección pendiente de aprobar.
  const corregido = await ana.client.expenses.update(casa.id, gasto.id, {
    name: "Jabón de manos",
    correctPaid: true,
  });
  assertEquals(corregido.id, gasto.id);
  assertEquals(corregido.name, "Jabón de manos");
  assertExists(corregido.pendingNameCorrection);
  assertEquals(corregido.pendingNameCorrection.newName, "Jabón de manos");

  // El cargo pagado sigue con su nombre viejo: lo pagado no cambia de nombre
  // hasta que otra persona de la casa apruebe la corrección.
  const sigue = await ana.client.charges.get(casa.id, cargo.id);
  assertEquals(sigue.name, "Jabon");

  // Pedir la corrección sin un nombre nuevo no vale.
  const error = await assertRejects(
    () => ana.client.expenses.update(casa.id, gasto.id, { correctPaid: true }),
    ApiError,
  );
  assertEquals(error.status, 422);
  assertEquals(error.code, "validation");
  assertEquals(error.message, "Datos no válidos");
  // El detalle va en el campo `correctPaid`.
  assertEquals(error.details.length, 1);
  assertEquals(error.details[0].field, "correctPaid");
});

Deno.test("el margen de un variable", async () => {
  const { ana, casa } = await casaConGente();
  const periodo = periodOf(new Date());
  const luz = await ana.client.expenses.create(casa.id, {
    category: "variable",
    name: "Luz",
    amountCents: 9000,
    frequency: "monthly",
    startPeriod: periodo,
    estimateMinCents: 8000,
    estimateMaxCents: 10000,
  });
  // El margen va aparte: lo que se reparte sigue siendo el importe del gasto.
  assertEquals(luz.estimateMinCents, 8000);
  assertEquals(luz.estimateMaxCents, 10000);
  assertEquals(luz.amountCents, 9000);

  // Se puede quitar el margen.
  const sinMargen = await ana.client.expenses.update(casa.id, luz.id, {
    estimateMinCents: null,
    estimateMaxCents: null,
  });
  assertEquals(sinMargen.estimateMinCents, null);
  assertEquals(sinMargen.estimateMaxCents, null);
  assertEquals(sinMargen.amountCents, 9000);

  // El margen es solo de los variables.
  const errorFijo = await assertRejects(
    () =>
      ana.client.expenses.create(casa.id, {
        category: "fixed",
        name: "IBI",
        amountCents: 60000,
        frequency: "yearly",
        startPeriod: periodo,
        estimateMinCents: 8000,
      }),
    ApiError,
  );
  assertEquals(errorFijo.status, 422);
  assertEquals(errorFijo.code, "validation");
  assertEquals(errorFijo.message, "Datos no válidos");

  // Y el mínimo no puede ser mayor que el máximo.
  const errorOrden = await assertRejects(
    () =>
      ana.client.expenses.create(casa.id, {
        category: "variable",
        name: "Agua",
        amountCents: 2000,
        frequency: "monthly",
        startPeriod: periodo,
        estimateMinCents: 10000,
        estimateMaxCents: 8000,
      }),
    ApiError,
  );
  assertEquals(errorOrden.status, 422);
  assertEquals(errorOrden.code, "validation");
  assertEquals(errorOrden.message, "Datos no válidos");
  assertEquals(errorOrden.details[0].field, "estimateMinCents");
});

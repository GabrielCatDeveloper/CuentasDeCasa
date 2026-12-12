// El `LocalClient` con lo previsto y lo pagado: no pagar un cargo, aplazar uno,
// la cuota del mes, las reservas del bote y el plan de pagos.
// Estos tests son **sin servidor** y **sin red**: solo el libro en memoria.
import { assert, assertEquals, assertRejects } from "@std/assert";
import {
  ApiError,
  createLocalClient,
  createMemoryStore,
  createPerson,
  encodePersonCode,
  houseBookName,
  type MemoryStore,
  type Person,
  type SurplusMode,
} from "../mod.ts";

/**
 * El reloj de estos tests: el 15 de marzo de 2026 (en Madrid es ese día).
 *
 * Es un número fijo: el cliente **no** mira el reloj del equipo.
 */
const AHORA = new Date("2026-03-15T12:00:00Z").getTime();

/**
 * La identidad de una persona, en el almacén del dispositivo.
 *
 * El cliente la lee del almacén (si no se le pasa la persona): así es como
 * funciona en la app de verdad.
 */
async function guardaLaIdentidad(store: MemoryStore, persona: Person): Promise<void> {
  await store.saveIdentity({
    personId: persona.personId,
    signingKey: enBase64Url(persona.signingKey),
    signingPublicKey: persona.signingPublicKey,
    encryptionKey: enBase64Url(persona.encryptionKey),
    encryptionPublicKey: persona.encryptionPublicKey,
    deviceId: crypto.randomUUID(),
  });
}

/** Pasa el libro de una casa al almacén de otro dispositivo (lo que hace el buzón). */
async function pasaElLibro(
  desde: MemoryStore,
  hacia: MemoryStore,
  houseId: string,
): Promise<void> {
  await hacia.saveEvents(houseBookName(houseId), await desde.loadEvents(houseBookName(houseId)));
}

/** Los bytes en base64url (como los guarda el almacén). */
function enBase64Url(bytes: Uint8Array): string {
  let binario = "";
  for (const byte of bytes) binario += String.fromCharCode(byte);
  return btoa(binario).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

Deno.test("no pagar un cargo lo salta y aplazar lo mueve de mes", async () => {
  const store = createMemoryStore();
  const ana = createPerson();
  const bea = createPerson();
  await guardaLaIdentidad(store, ana);
  const client = createLocalClient({ store, now: () => AHORA });
  const house = await client.houses.create("Piso");
  // Ana es la admin y la tesorera (la que crea la casa); Bea es editor.
  await client.members.addByPersonCode(house.id, encodePersonCode(bea.personId, bea));
  await client.members.update(house.id, bea.personId, { role: "editor" });

  // El dispositivo de Bea: tiene el libro de la casa.
  const storeBea = createMemoryStore();
  await guardaLaIdentidad(storeBea, bea);
  await pasaElLibro(store, storeBea, house.id);
  const clientBea = createLocalClient({ store: storeBea, now: () => AHORA });

  // Bea crea el gasto de la luz: 9000 entre los dos.
  const luz = await clientBea.expenses.create(house.id, {
    category: "fixed",
    name: "Luz",
    amountCents: 9_000,
    frequency: "monthly",
    startPeriod: "2026-03",
  });
  const cargoId = `${luz.id}:2026-03`;

  // No pagar el cargo: sale saltado.
  const saltado = await clientBea.charges.skip(house.id, cargoId, "this_month");
  assertEquals(saltado.id, cargoId);
  assertEquals(saltado.status, "skipped");
  assertEquals(saltado.postponedTo, null);

  // Volver a preverlo: sale previsto otra vez.
  const previsto = await clientBea.charges.unskip(house.id, cargoId);
  assertEquals(previsto.status, "planned");

  // Aplazarlo a otro mes: el cargo se queda en su mes, pero con el mes al que
  // está aplazado.
  const aplazado = await clientBea.charges.postpone(house.id, cargoId, "2026-04");
  assertEquals(aplazado.postponedTo, "2026-04");
  assertEquals(aplazado.period, "2026-03");

  // Y quitarle el aplazamiento: vuelve a su mes.
  const sinAplazo = await clientBea.charges.unpostpone(house.id, cargoId);
  assertEquals(sinAplazo.postponedTo, null);
  assertEquals(sinAplazo.period, "2026-03");

  // Un mes que no vale no es un mes.
  const mesMalo = await assertRejects(
    () => clientBea.charges.postpone(house.id, cargoId, "2026-13"),
    ApiError,
  );
  assertEquals(mesMalo.status, 422);
  assertEquals(mesMalo.code, "validation");
  assertEquals(mesMalo.details[0].field, "toPeriod");
  assertEquals(mesMalo.details[0].message, "el periodo tiene que ser YYYY-MM");

  // Y un cargo que no existe.
  const noExiste = await assertRejects(
    () => clientBea.charges.skip(house.id, "no-existe:2026-03", "this_month"),
    ApiError,
  );
  assertEquals(noExiste.status, 404);
  assertEquals(noExiste.code, "charge_not_found");

  // Un `member` no puede tocar los cargos: eso es de los `editor` y los `admin`.
  const carlos = createPerson();
  await client.members.addByPersonCode(house.id, encodePersonCode(carlos.personId, carlos));
  const storeCarlos = createMemoryStore();
  await guardaLaIdentidad(storeCarlos, carlos);
  await pasaElLibro(store, storeCarlos, house.id);
  const clientCarlos = createLocalClient({ store: storeCarlos, now: () => AHORA });
  const noPuede = await assertRejects(
    () => clientCarlos.charges.skip(house.id, cargoId, "this_month"),
    ApiError,
  );
  assertEquals(noPuede.status, 403);
  assertEquals(noPuede.code, "forbidden");
});

Deno.test("la cuota dice lo que le toca poner a cada persona", async () => {
  const store = createMemoryStore();
  const ana = createPerson();
  const bea = createPerson();
  await guardaLaIdentidad(store, ana);
  const client = createLocalClient({ store, now: () => AHORA });
  const house = await client.houses.create("Piso");
  await client.members.addByPersonCode(house.id, encodePersonCode(bea.personId, bea));
  await client.members.update(house.id, bea.personId, { role: "editor" });

  // El gasto de la luz: 9000 entre los dos, 4500 cada uno.
  await client.expenses.create(house.id, {
    category: "fixed",
    name: "Luz",
    amountCents: 9_000,
    frequency: "monthly",
    startPeriod: "2026-03",
  });

  // La cuota del mes en curso (el mes del reloj).
  const cuota = await client.quota.get(house.id);
  assertEquals(cuota.period, "2026-03");
  assertEquals(cuota.people.length, 2);
  assertEquals(
    cuota.people.map((linea) => linea.userId).sort(),
    [ana.personId, bea.personId].sort(),
  );
  for (const linea of cuota.people) {
    assertEquals(linea.plannedCents, 4_500);
    assertEquals(linea.paidCents, 0);
    assertEquals(linea.creditCents, 0);
    assertEquals(linea.dueCents, 4_500);
  }
  // Y lo que le toca a cada una es la parte que tiene del cargo de la luz.
  const parteDeBea = (await client.charges.list(house.id, { period: "2026-03" }))[0].shares
    .find((parte) => parte.userId === bea.personId);
  assertEquals(parteDeBea?.amountCents, 4_500);

  // El mes siguiente: los mismos números (el gasto es mensual).
  const abril = await client.quota.get(house.id, "2026-04");
  assertEquals(abril.period, "2026-04");
  assertEquals(abril.people.length, 2);
  for (const linea of abril.people) {
    assertEquals(linea.plannedCents, 4_500);
    assertEquals(linea.dueCents, 4_500);
  }

  // Un mes que no vale es un mes que no hay.
  const mesQueNoHay = await assertRejects(
    () => client.quota.get(house.id, "no-es-un-mes"),
    ApiError,
  );
  assertEquals(mesQueNoHay.status, 404);
  assertEquals(mesQueNoHay.code, "not_found");
});

Deno.test("las reservas del bote apartan dinero sin que baje la caja", async () => {
  const store = createMemoryStore();
  const ana = createPerson();
  const bea = createPerson();
  await guardaLaIdentidad(store, ana);
  // El reloj de este test avanza un minuto en cada llamada: así los dos
  // movimientos de la reserva (el apartado y la emergencia) tienen instantes
  // distintos y se ordenan por su tiempo (y no por un id al azar). El mes
  // sigue siendo "2026-03".
  let instante = AHORA;
  const reloj = () => {
    const valor = instante;
    instante += 60_000;
    return valor;
  };
  const client = createLocalClient({ store, now: reloj });
  const house = await client.houses.create("Piso");
  await client.members.addByPersonCode(house.id, encodePersonCode(bea.personId, bea));

  // El IBI: lo que se aparta para el gasto anual.
  const ibi = await client.expenses.create(house.id, {
    category: "fixed",
    name: "IBI",
    amountCents: 60_000,
    frequency: "yearly",
    startPeriod: "2026-01",
  });

  // Ana (la tesorera) registra el dinero de Bea: lo que se puede apartar sale
  // de lo que hay libre en el bote.
  await client.contributions.create(house.id, { amountCents: 10_000, userId: bea.personId });
  const antes = await client.balances.house(house.id);
  assertEquals(antes.potCents, 10_000);
  assertEquals(antes.potReservedCents, 0);
  assertEquals(antes.potFreeCents, 10_000);

  // La reserva del IBI: el nombre y el objetivo salen del gasto.
  const reserva = await client.reserves.create(house.id, { expenseId: ibi.id });
  assertEquals(reserva.expenseId, ibi.id);
  assertEquals(reserva.name, "IBI");
  assertEquals(reserva.targetCents, 60_000);
  assertEquals(reserva.reservedCents, 0);
  assertEquals(reserva.toReplenishCents, 0);
  assertEquals(reserva.missingCents, 60_000);

  // Apartar dinero: la reserva lo guarda, pero la caja **no baja**.
  const conDinero = await client.reserves.deposit(house.id, reserva.id, { amountCents: 10_000 });
  assertEquals(conDinero.reservedCents, 10_000);
  assertEquals(conDinero.missingCents, 50_000);
  const despues = await client.balances.house(house.id);
  assertEquals(despues.potCents, 10_000);
  assertEquals(despues.potReservedCents, 10_000);
  assertEquals(despues.potFreeCents, 0);

  // Una emergencia: sale dinero de la reserva y queda por reponer.
  const emergencia = await client.reserves.emergency(house.id, reserva.id, {
    amountCents: 5_000,
    note: "nevera",
  });
  assertEquals(emergencia.reservedCents, 5_000);
  assertEquals(emergencia.toReplenishCents, 5_000);

  // La lista de reservas de la casa: una.
  const reservas = await client.reserves.list(house.id);
  assertEquals(reservas.length, 1);
  assertEquals(reservas[0].id, reserva.id);

  // Cambiar el nombre o el objetivo de una reserva.
  const cambiada = await client.reserves.update(house.id, reserva.id, {
    name: "IBI 2026",
    targetCents: 70_000,
  });
  assertEquals(cambiada.name, "IBI 2026");
  assertEquals(cambiada.targetCents, 70_000);
  assertEquals(cambiada.reservedCents, 5_000);

  // Una reserva con dinero no se puede borrar.
  const noSeBorra = await assertRejects(
    () => client.reserves.remove(house.id, reserva.id),
    ApiError,
  );
  assertEquals(noSeBorra.status, 409);
  assertEquals(noSeBorra.code, "reserve_not_empty");

  // Y una reserva que no existe.
  const noExiste = await assertRejects(
    () => client.reserves.deposit(house.id, "no-existe", { amountCents: 100 }),
    ApiError,
  );
  assertEquals(noExiste.status, 404);
  assertEquals(noExiste.code, "reserve_not_found");

  // Las reservas las hace el tesorero: Bea no es tesorera.
  const storeBea = createMemoryStore();
  await guardaLaIdentidad(storeBea, bea);
  await pasaElLibro(store, storeBea, house.id);
  const clientBea = createLocalClient({ store: storeBea, now: () => AHORA });
  const noEsTesorera = await assertRejects(
    () => clientBea.reserves.create(house.id, { name: "Ahorro", targetCents: 5_000 }),
    ApiError,
  );
  assertEquals(noEsTesorera.status, 403);
  assertEquals(noEsTesorera.code, "not_treasurer");
});

Deno.test("el plan de pagos lo pone un admin y lo ve el admin o la persona", async () => {
  const store = createMemoryStore();
  const ana = createPerson();
  const bea = createPerson();
  const carlos = createPerson();
  await guardaLaIdentidad(store, ana);
  const client = createLocalClient({ store, now: () => AHORA });
  const house = await client.houses.create("Piso");
  await client.members.addByPersonCode(house.id, encodePersonCode(bea.personId, bea));
  await client.members.update(house.id, bea.personId, { role: "editor" });
  await client.members.addByPersonCode(house.id, encodePersonCode(carlos.personId, carlos));
  // Carlos no participa en el reparto: la luz se reparte entre Ana y Bea.
  await client.members.update(house.id, carlos.personId, { participates: false });
  const luz = await client.expenses.create(house.id, {
    category: "fixed",
    name: "Luz",
    amountCents: 9_000,
    frequency: "monthly",
    startPeriod: "2026-03",
  });
  // El cargo de la luz de marzo: lo que tiene que poner Bea es su parte.
  const cargo = await client.charges.get(house.id, `${luz.id}:2026-03`);
  const parteDeBea = cargo.shares.find((parte) => parte.userId === bea.personId);
  assertEquals(parteDeBea?.amountCents, 4_500);

  // Ana (la admin) le pone un plan de pagos a Bea: lo que tiene que poner es
  // su cuota del mes en curso (9000 entre los dos, 4500 cada uno).
  const plan = await client.members.setPaymentPlan(house.id, bea.personId, [
    { amountCents: 4_500, dueOn: "2026-04-10" },
  ]);
  assertEquals(plan.userId, bea.personId);
  assertEquals(plan.totalCents, 4_500);
  assertEquals(plan.paidCents, 0);
  assertEquals(plan.status, "active");
  assertEquals(plan.installments.length, 1);
  assertEquals(plan.installments[0].amountCents, 4_500);
  assertEquals(plan.installments[0].dueOn, "2026-04-10");
  assertEquals(plan.installments[0].status, "pending");

  // El admin lo ve.
  const visto = await client.members.paymentPlan(house.id, bea.personId);
  assert(visto !== null);
  assertEquals(visto.id, plan.id);
  assertEquals(visto.totalCents, 4_500);

  // El dispositivo de Carlos: tiene el libro de la casa.
  const storeCarlos = createMemoryStore();
  await guardaLaIdentidad(storeCarlos, carlos);
  await pasaElLibro(store, storeCarlos, house.id);
  const clientCarlos = createLocalClient({ store: storeCarlos, now: () => AHORA });

  // Carlos (un `member`) no puede ver el plan de Bea.
  const noLoVe = await assertRejects(
    () => clientCarlos.members.paymentPlan(house.id, bea.personId),
    ApiError,
  );
  assertEquals(noLoVe.status, 403);
  assertEquals(noLoVe.code, "forbidden");

  // Y tampoco puede poner un plan de pagos: eso es de los admins.
  const noLoPone = await assertRejects(
    () =>
      clientCarlos.members.setPaymentPlan(house.id, carlos.personId, [
        { amountCents: 4_500, dueOn: "2026-04-10" },
      ]),
    ApiError,
  );
  assertEquals(noLoPone.status, 403);
  assertEquals(noLoPone.code, "forbidden");

  // Los planes de la casa: solo el de Bea.
  const planes = await client.houses.paymentPlans(house.id);
  assertEquals(planes.length, 1);
  assertEquals(planes[0].id, plan.id);
  assertEquals(planes[0].userId, bea.personId);

  // Los plazos tienen que sumar lo que la persona tiene que poner.
  const noSuman = await assertRejects(
    () =>
      client.members.setPaymentPlan(house.id, bea.personId, [
        { amountCents: 4_000, dueOn: "2026-04-10" },
      ]),
    ApiError,
  );
  assertEquals(noSuman.status, 409);
  assertEquals(noSuman.code, "installments_total");
  assertEquals(noSuman.message, "Los plazos tienen que sumar 45,00 €");

  // Y una persona que no tiene nada por poner no puede tener plan.
  const sinNada = await assertRejects(
    () =>
      client.members.setPaymentPlan(house.id, carlos.personId, [
        { amountCents: 1_000, dueOn: "2026-04-10" },
      ]),
    ApiError,
  );
  assertEquals(sinNada.status, 409);
  assertEquals(sinNada.code, "nothing_due");

  // Y una persona no puede tener dos planes: el que tiene, primero se quita.
  const dosPlanes = await assertRejects(
    () =>
      client.members.setPaymentPlan(house.id, bea.personId, [
        { amountCents: 4_500, dueOn: "2026-04-10" },
      ]),
    ApiError,
  );
  assertEquals(dosPlanes.status, 409);
  assertEquals(dosPlanes.code, "payment_plan_exists");

  // Y al cancelarlo ya no hay plan vigente.
  await client.members.cancelPaymentPlan(house.id, bea.personId);
  const sinPlan = await client.members.paymentPlan(house.id, bea.personId);
  assertEquals(sinPlan, null);

  // Cancelar un plan que no hay no se puede.
  const noHay = await assertRejects(
    () => client.members.cancelPaymentPlan(house.id, bea.personId),
    ApiError,
  );
  assertEquals(noHay.status, 404);
  assertEquals(noHay.code, "payment_plan_not_found");
});

Deno.test("una correccion del nombre de lo pagado la aprueba otra persona", async () => {
  const store = createMemoryStore();
  const ana = createPerson();
  const bea = createPerson();
  await guardaLaIdentidad(store, ana);
  const client = createLocalClient({ store, now: () => AHORA });
  const house = await client.houses.create("Piso");
  await client.members.addByPersonCode(house.id, encodePersonCode(bea.personId, bea));
  await client.members.update(house.id, bea.personId, { role: "editor" });
  const luz = await client.expenses.create(house.id, {
    category: "fixed",
    name: "Luz",
    amountCents: 9_000,
    frequency: "monthly",
    startPeriod: "2026-03",
  });
  const cargoId = `${luz.id}:2026-03`;

  // Ana paga el cargo de la luz desde el bote: lo pagado ya no se cambia (solo
  // su nombre, y con el permiso de otra persona).
  const pago = await client.payments.create(house.id, {
    chargeIds: [cargoId],
    payers: [{ userId: null, amountCents: 9_000 }],
    paidAt: "2026-03-15",
  });
  assertEquals(pago.status, "confirmed");

  // Bea pide corregir el nombre de lo pagado (con un nombre nuevo).
  const storeBea = createMemoryStore();
  await guardaLaIdentidad(storeBea, bea);
  await pasaElLibro(store, storeBea, house.id);
  const clientBea = createLocalClient({ store: storeBea, now: () => AHORA });
  await clientBea.expenses.update(house.id, luz.id, { name: "Luz (IBI)", correctPaid: true });

  // La corrección sale pendiente y la pide Bea.
  await pasaElLibro(storeBea, store, house.id);
  const correcciones = await client.nameCorrections.list(house.id);
  assertEquals(correcciones.length, 1);
  assertEquals(correcciones[0].status, "pending");
  assertEquals(correcciones[0].target, "expense");
  assertEquals(correcciones[0].expenseId, luz.id);
  assertEquals(correcciones[0].oldName, "Luz");
  assertEquals(correcciones[0].newName, "Luz (IBI)");
  assertEquals(correcciones[0].chargesCount, 1);
  assertEquals(correcciones[0].requestedBy.userId, bea.personId);
  assertEquals(correcciones[0].decidedBy, null);

  // Y el gasto enseña la corrección pendiente (el cargo no: la corrección es
  // del gasto, no de ese cargo).
  const gasto = await client.expenses.get(house.id, luz.id);
  assertEquals(gasto.pendingNameCorrection?.newName, "Luz (IBI)");
  const cargo = await client.charges.get(house.id, cargoId);
  assertEquals(cargo.pendingNameCorrection, null);

  // Quien la pidió no puede aprobarla: tiene que hacerlo otra persona.
  const propia = await assertRejects(
    () => clientBea.nameCorrections.approve(house.id, correcciones[0].id),
    ApiError,
  );
  assertEquals(propia.status, 403);
  assertEquals(propia.code, "own_correction");

  // Ana (otra persona de la casa) sí puede aprobarla.
  const aprobada = await client.nameCorrections.approve(house.id, correcciones[0].id);
  assertEquals(aprobada.status, "approved");
  assertEquals(aprobada.decidedBy?.userId, ana.personId);

  // Y el cargo pagado cambia de nombre (lo previsto no cambia: sigue al gasto).
  const renombrado = await client.charges.get(house.id, cargoId);
  assertEquals(renombrado.name, "Luz (IBI)");
  assertEquals(renombrado.pendingNameCorrection, null);

  // La lista: la corrección está aprobada y no hay ninguna pendiente.
  const aprobadas = await client.nameCorrections.list(house.id, { status: "approved" });
  assertEquals(aprobadas.length, 1);
  const pendientes = await client.nameCorrections.list(house.id, { status: "pending" });
  assertEquals(pendientes.length, 0);

  // Otra corrección: esta la retira quien la pidió (así la quita).
  await pasaElLibro(store, storeBea, house.id);
  await clientBea.expenses.update(house.id, luz.id, { name: "Luz (luz)", correctPaid: true });
  await pasaElLibro(storeBea, store, house.id);
  const laSegunda = await client.nameCorrections.list(house.id, { status: "pending" });
  assertEquals(laSegunda.length, 1);
  const rechazada = await clientBea.nameCorrections.reject(house.id, laSegunda[0].id);
  assertEquals(rechazada.status, "rejected");
  assertEquals(rechazada.decidedBy?.userId, bea.personId);
  // Y el nombre del cargo pagado no cambia.
  const sinCambio = await client.charges.get(house.id, cargoId);
  assertEquals(sinCambio.name, "Luz (IBI)");
});

Deno.test("el modo de excedente y los porcentajes de la casa", async () => {
  const store = createMemoryStore();
  const ana = createPerson();
  const bea = createPerson();
  await guardaLaIdentidad(store, ana);
  const client = createLocalClient({ store, now: () => AHORA });
  const house = await client.houses.create("Piso");
  await client.members.addByPersonCode(house.id, encodePersonCode(bea.personId, bea));
  await client.members.update(house.id, bea.personId, { role: "editor" });

  // El modo de excedente es de cada persona: el de Ana.
  const mia = await client.members.setSurplus(house.id, "refund");
  assertEquals(mia.surplus, "refund");
  const miembros = await client.members.list(house.id);
  assertEquals(
    miembros.find((miembro) => miembro.userId === ana.personId)?.surplus,
    "refund",
  );
  assertEquals(
    miembros.find((miembro) => miembro.userId === bea.personId)?.surplus,
    "carry",
  );

  // Un modo que no vale no se guarda.
  const malo = await assertRejects(
    () => client.members.setSurplus(house.id, "otro" as SurplusMode),
    ApiError,
  );
  assertEquals(malo.status, 422);
  assertEquals(malo.code, "validation");

  // Los porcentajes de la casa: enteros que suman 100.
  await client.houses.update(house.id, {
    shares: [
      { userId: ana.personId, percent: 60 },
      { userId: bea.personId, percent: 40 },
    ],
  });
  const cambios = await store.loadEvents(houseBookName(house.id));
  const porcentajes = cambios.find((evento) => evento.kind === "house_shares_changed");
  assert(porcentajes !== undefined);
  // El orden de los porcentajes es el de los `userId` (para que todos los
  // dispositivos escriban lo mismo), así que se comprueba uno por uno.
  const filas = porcentajes.data.shares as { userId: string; percent: number }[];
  assertEquals(filas.length, 2);
  assertEquals(
    filas.find((fila) => fila.userId === ana.personId),
    { userId: ana.personId, percent: 60 },
  );
  assertEquals(
    filas.find((fila) => fila.userId === bea.personId),
    { userId: bea.personId, percent: 40 },
  );

  // Los que no suman 100 no valen.
  const noSuman = await assertRejects(
    () =>
      client.houses.update(house.id, {
        shares: [
          { userId: ana.personId, percent: 60 },
          { userId: bea.personId, percent: 30 },
        ],
      }),
    ApiError,
  );
  assertEquals(noSuman.status, 422);
  assertEquals(noSuman.code, "validation");
  assertEquals(noSuman.details[0].field, "shares");
  assertEquals(noSuman.details[0].message, "los porcentajes tienen que sumar 100");

  // Y los que no son enteros tampoco.
  const noEnteros = await assertRejects(
    () =>
      client.houses.update(house.id, {
        shares: [
          { userId: ana.personId, percent: 60.5 },
          { userId: bea.personId, percent: 39.5 },
        ],
      }),
    ApiError,
  );
  assertEquals(noEnteros.status, 422);
  assertEquals(noEnteros.code, "validation");
  assertEquals(noEnteros.details[0].field, "shares");
  assertEquals(
    noEnteros.details[0].message,
    "los porcentajes tienen que ser enteros entre 0 y 100",
  );

  // La opción «cada uno ve solo lo suyo» se enciende con el reparto por ingresos.
  await client.houses.update(house.id, { fixedSplit: "income" });
  const conOpcion = await store.loadEvents(houseBookName(house.id));
  const encendida = conOpcion.find((evento) => evento.kind === "house_own_only_changed");
  assert(encendida !== undefined);
  assertEquals(encendida.data.ownOnly, true);

  // Y el admin puede apagarla a propósito.
  await client.houses.update(house.id, { ownOnly: false });
  const apagada = await store.loadEvents(houseBookName(house.id));
  const apagones = apagada.filter((evento) => evento.kind === "house_own_only_changed");
  assertEquals(apagones.length, 2);
  assertEquals(apagones[1].data.ownOnly, false);
});

Deno.test("las temporadas de un variable y la devolucion del bote", async () => {
  const store = createMemoryStore();
  const ana = createPerson();
  const bea = createPerson();
  await guardaLaIdentidad(store, ana);
  const client = createLocalClient({ store, now: () => AHORA });
  const house = await client.houses.create("Piso");
  await client.members.addByPersonCode(house.id, encodePersonCode(bea.personId, bea));

  // Un variable con temporadas de precios: de enero a junio, 5000.
  const internet = await client.expenses.create(house.id, {
    category: "variable",
    name: "Internet",
    amountCents: 4_000,
    frequency: "monthly",
    startPeriod: "2026-01",
    seasons: [{
      fromMonth: 1,
      toMonth: 6,
      amountCents: 5_000,
      estimateMinCents: null,
      estimateMaxCents: null,
    }],
    // El reparto del gasto: por ingresos.
    split: "income",
  });
  assertEquals(internet.seasons.length, 1);
  assertEquals(internet.seasons[0].amountCents, 5_000);

  // Los cargos de enero, febrero y marzo salen con el precio de la temporada.
  const cargos = await client.charges.list(house.id);
  assertEquals(cargos.length, 3);
  for (const cargo of cargos) {
    assertEquals(cargo.amountCents, 5_000);
  }

  // El reparto del gasto va en el suceso del gasto.
  const creados = await store.loadEvents(houseBookName(house.id));
  const creado = creados.find((evento) => evento.kind === "expense_created");
  assert(creado !== undefined);
  assertEquals(creado.data.split, "income");

  // Quitar las temporadas: el cargo vuelve a su precio.
  const quitadas = await client.expenses.update(house.id, internet.id, { seasons: [] });
  assertEquals(quitadas.seasons.length, 0);
  const otraVez = await client.charges.list(house.id);
  assertEquals(otraVez[0].amountCents, 4_000);

  // Ana paga el cargo de internet de su bolsillo y lo confirma: le queda un
  // crédito (ha pagado más de lo que le tocaba).
  const cargosDeMarzo = await client.charges.list(house.id, { period: "2026-03" });
  const cargo = cargosDeMarzo[0];
  const pago = await client.payments.create(house.id, {
    chargeIds: [cargo.id],
    payers: [{ userId: ana.personId, amountCents: cargo.amountCents }],
    paidAt: "2026-03-15",
  });
  await client.payments.confirm(house.id, pago.id);

  // La devolución: solo el tesorero.
  const devolucion = await client.refunds.create(house.id, {
    userId: ana.personId,
    amountCents: 1_000,
    note: "sobra",
  });
  assertEquals(devolucion.userId, ana.personId);
  assertEquals(devolucion.amountCents, 1_000);
  assertEquals(devolucion.note, "sobra");

  // La lista de devoluciones de la casa: una.
  const devoluciones = await client.refunds.list(house.id);
  assertEquals(devoluciones.length, 1);
  assertEquals(devoluciones[0].id, devolucion.id);

  // Y no se puede devolver más de lo que alguien tiene a favor.
  const demasiado = await assertRejects(
    () => client.refunds.create(house.id, { userId: bea.personId, amountCents: 1_000 }),
    ApiError,
  );
  assertEquals(demasiado.status, 409);
  assertEquals(demasiado.code, "refund_too_big");
});

// El `LocalClient` con el dinero: los cargos, las aportaciones, los pagos, las
// compras y los saldos (y el gancho de no salir de la casa con saldo pendiente).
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
} from "../mod.ts";

/**
 * El reloj de estos tests: el 15 de marzo de 2026 (en Madrid es ese día).
 *
 * Es un número fijo: el cliente **no** mira el reloj del equipo.
 */
const AHORA = new Date("2026-03-15T12:00:00Z").getTime();

/**
 * El reloj de Ana: un minuto después del de los demás.
 *
 * Así las dos aportaciones del test tienen instantes distintos y se puede
 * comprobar que la lista va de la más nueva a la más antigua.
 */
const AHORA_ANA = AHORA + 60_000;

/**
 * El reloj del test de los saldos: el 15 de enero de 2026.
 *
 * Los dos gastos de ese test (el IBI, que es anual, y el Internet, que es
 * mensual) empiezan en enero de 2026: con un reloj de marzo, el Internet
 * tendría **tres** cargos (enero, febrero y marzo) y la lista no sería la de
 * los dos cargos de enero que el brief pide.
 */
const ENERO = new Date("2026-01-15T12:00:00Z").getTime();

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

Deno.test("el cliente local da los saldos de la casa", async () => {
  const store = createMemoryStore();
  const ana = createPerson();
  const bea = createPerson();
  const carlos = createPerson();
  await guardaLaIdentidad(store, ana);
  const client = createLocalClient({ store, now: () => ENERO });
  const house = await client.houses.create("Piso");

  // Ana mete a Bea (editor) y a Carlos (member) con su código de persona.
  await client.members.addByPersonCode(house.id, encodePersonCode(bea.personId, bea));
  await client.members.update(house.id, bea.personId, { role: "editor" });
  await client.members.addByPersonCode(house.id, encodePersonCode(carlos.personId, carlos));

  // El dispositivo de Bea: tiene el libro de la casa.
  const storeBea = createMemoryStore();
  await guardaLaIdentidad(storeBea, bea);
  await pasaElLibro(store, storeBea, house.id);
  const clientBea = createLocalClient({ store: storeBea, now: () => ENERO });

  // Bea crea los dos gastos del catálogo: el IBI (anual) y el Internet (mensual).
  const ibi = await clientBea.expenses.create(house.id, {
    category: "fixed",
    name: "IBI",
    amountCents: 60_000,
    frequency: "yearly",
    startPeriod: "2026-01",
  });
  const internet = await clientBea.expenses.create(house.id, {
    category: "variable",
    name: "Internet",
    amountCents: 4_000,
    frequency: "monthly",
    startPeriod: "2026-01",
  });

  // Los cargos se **calculan** al consultar: los de enero salen sin que nadie
  // los genere. Son dos: el IBI y el Internet (los dos de "2026-01").
  const cargos = await clientBea.charges.list(house.id);
  assertEquals(cargos.length, 2);

  // El IBI: 60000 entre los tres, a partes iguales.
  const cargoIbi = cargos[0];
  assertEquals(cargoIbi.id, `${ibi.id}:2026-01`);
  assertEquals(cargoIbi.name, "IBI");
  assertEquals(cargoIbi.period, "2026-01");
  assertEquals(cargoIbi.amountCents, 60_000);
  assertEquals(cargoIbi.shares.length, 3);
  assertEquals(cargoIbi.shares.map((parte) => parte.amountCents), [
    20_000,
    20_000,
    20_000,
  ]);

  // El Internet: 4000 entre los tres. El resto mayor va al primero, así que el
  // orden de las partes depende de los ids de las personas.
  const cargoInternet = cargos[1];
  assertEquals(cargoInternet.id, `${internet.id}:2026-01`);
  assertEquals(cargoInternet.name, "Internet");
  assertEquals(cargoInternet.period, "2026-01");
  assertEquals(cargoInternet.amountCents, 4_000);
  const partes = cargoInternet.shares.map((parte) => parte.amountCents).sort((a, b) => a - b);
  assertEquals(partes, [1_333, 1_333, 1_334]);
  // Y las partes suman exactamente el importe.
  assertEquals(partes.reduce((total, parte) => total + parte, 0), 4_000);

  // Un cargo, el suyo.
  const uno = await clientBea.charges.get(house.id, `${ibi.id}:2026-01`);
  assertEquals(uno.id, `${ibi.id}:2026-01`);
  assertEquals(uno.amountCents, 60_000);

  // Los filtros: por gasto (deja fuera el otro cargo), por mes y por estado.
  const soloElIbi = await clientBea.charges.list(house.id, { expenseId: ibi.id });
  assertEquals(soloElIbi.length, 1);
  assertEquals(soloElIbi[0].id, `${ibi.id}:2026-01`);
  const deEnero = await clientBea.charges.list(house.id, { period: "2026-01" });
  assertEquals(deEnero.length, 2);
  const deFebrero = await clientBea.charges.list(house.id, { period: "2026-02" });
  assertEquals(deFebrero.length, 0);
  const sinPagar = await clientBea.charges.list(house.id, { status: "unpaid" });
  assertEquals(sinPagar.length, 2);
  const pagados = await clientBea.charges.list(house.id, { status: "paid" });
  assertEquals(pagados.length, 0);

  // Un cargo que no existe.
  const noExiste = await assertRejects(
    () => clientBea.charges.get(house.id, "no-existe:2026-01"),
    ApiError,
  );
  assertEquals(noExiste.status, 404);
  assertEquals(noExiste.code, "charge_not_found");

  // El saldo de la casa: el bote está vacío y nadie debe nada todavía (lo
  // previsto no es deuda de nadie).
  const balance = await clientBea.balances.house(house.id);
  assertEquals(balance.potCents, 0);
  assertEquals(balance.potReservedCents, 0);
  assertEquals(balance.potFreeCents, 0);
  assertEquals(balance.people.length, 3);
  for (const linea of balance.people) {
    assertEquals(linea.chargedCents, 0);
    assertEquals(linea.contributedCents, 0);
    assertEquals(linea.balanceCents, 0);
  }

  // El resumen de enero: lo que se ha cargado (el IBI y el Internet) y lo que
  // falta por pagar (lo mismo).
  const mes = await clientBea.balances.month(house.id, "2026-01");
  assertEquals(mes.period, "2026-01");
  assertEquals(mes.chargedCents, 64_000);
  assertEquals(mes.contributedCents, 0);
  assertEquals(mes.paidCents, 0);
  assertEquals(mes.unpaidChargesCents, 64_000);
  assertEquals(mes.refundsDue, []);

  // Un mes que no vale es un mes que no hay.
  const mesQueNoHay = await assertRejects(
    () => clientBea.balances.month(house.id, "no-es-un-mes"),
    ApiError,
  );
  assertEquals(mesQueNoHay.status, 404);
  assertEquals(mesQueNoHay.code, "not_found");

  // Pero en el estado de los gastos, el filtro que no vale no vale (422).
  const periodoMalo = await assertRejects(
    () => clientBea.balances.expensesStatus(house.id, "no-es-un-mes"),
    ApiError,
  );
  assertEquals(periodoMalo.status, 422);
  assertEquals(periodoMalo.code, "validation");
  assertEquals(periodoMalo.details[0].field, "period");
  assertEquals(periodoMalo.details[0].message, "el periodo tiene que ser YYYY-MM");

  // Y una persona que no está en la casa no tiene saldo.
  const personaQueNoHay = await assertRejects(
    () => clientBea.balances.person(house.id, "quien-no-existe"),
    ApiError,
  );
  assertEquals(personaQueNoHay.status, 404);
  assertEquals(personaQueNoHay.code, "member_not_found");
});

Deno.test("el cliente local registra una aportacion y la confirma", async () => {
  const store = createMemoryStore();
  const ana = createPerson();
  const bea = createPerson();
  const carlos = createPerson();
  await guardaLaIdentidad(store, ana);
  // Ana tiene un reloj un minuto adelante: así sus dos aportaciones tienen
  // instantes distintos y se ve el orden de la lista.
  const client = createLocalClient({ store, now: () => AHORA_ANA });
  const house = await client.houses.create("Piso");
  await client.members.addByPersonCode(house.id, encodePersonCode(bea.personId, bea));
  await client.members.update(house.id, bea.personId, { role: "editor" });
  await client.members.addByPersonCode(house.id, encodePersonCode(carlos.personId, carlos));

  // El IBI, que es el cargo que Ana va a pagar desde el bote.
  const ibi = await client.expenses.create(house.id, {
    category: "fixed",
    name: "IBI",
    amountCents: 60_000,
    frequency: "yearly",
    startPeriod: "2026-01",
  });

  // El dispositivo de Carlos: tiene el libro de la casa.
  const storeCarlos = createMemoryStore();
  await guardaLaIdentidad(storeCarlos, carlos);
  await pasaElLibro(store, storeCarlos, house.id);
  const clientCarlos = createLocalClient({ store: storeCarlos, now: () => AHORA });

  // Carlos registra una aportación: nace **pendiente** (nadie la ha decidido).
  const aportacion = await clientCarlos.contributions.create(house.id, { amountCents: 10_000 });
  assertEquals(aportacion.amountCents, 10_000);
  assertEquals(aportacion.status, "pending");
  assertEquals(aportacion.userId, carlos.personId);
  assertEquals(aportacion.decidedById, null);

  // La lista trae esa aportación y solo esa.
  const lista = await clientCarlos.contributions.list(house.id);
  assertEquals(lista.length, 1);
  assertEquals(lista[0].id, aportacion.id);

  // Ana registra la suya (así los filtros de abajo tienen algo que dejar fuera).
  await pasaElLibro(storeCarlos, store, house.id);
  const deAna = await client.contributions.create(house.id, { amountCents: 5_000 });
  assertEquals(deAna.status, "pending");

  // La lista va de la más nueva a la más antigua: la de Ana, luego la de Carlos.
  const todas = await client.contributions.list(house.id);
  assertEquals(todas.length, 2);
  assertEquals(todas.map((cada) => cada.id), [deAna.id, aportacion.id]);

  // Ana (la tesorera) confirma la de Carlos.
  const confirmada = await client.contributions.confirm(house.id, aportacion.id);
  assertEquals(confirmada.status, "confirmed");
  assert(confirmada.decidedById !== null);

  // Los filtros: por estado y por persona (dejan fuera la aportación de Ana).
  const confirmadas = await client.contributions.list(house.id, { status: "confirmed" });
  assertEquals(confirmadas.length, 1);
  assertEquals(confirmadas[0].id, aportacion.id);
  const deCarlos = await client.contributions.list(house.id, { userId: carlos.personId });
  assertEquals(deCarlos.length, 1);
  assertEquals(deCarlos[0].id, aportacion.id);

  // Carlos (quien la registró) no puede borrarla: ya está confirmada.
  await pasaElLibro(store, storeCarlos, house.id);
  const noSeBorra = await assertRejects(
    () => clientCarlos.contributions.remove(house.id, aportacion.id),
    ApiError,
  );
  assertEquals(noSeBorra.status, 409);
  assertEquals(noSeBorra.code, "not_pending");

  // Una aportación que no existe.
  const noExiste = await assertRejects(
    () => client.contributions.get(house.id, "no-existe"),
    ApiError,
  );
  assertEquals(noExiste.status, 404);
  assertEquals(noExiste.code, "contribution_not_found");

  // Ana paga el cargo del IBI desde el bote: el pago nace **confirmado** (solo
  // paga el bote).
  const pago = await client.payments.create(house.id, {
    chargeIds: [`${ibi.id}:2026-01`],
    payers: [{ userId: null, amountCents: 60_000 }],
    paidAt: "2026-01-20",
  });
  assertEquals(pago.status, "confirmed");
  assertEquals(pago.amountCents, 60_000);
  assertEquals(pago.plannedCents, 60_000);
  assertEquals(pago.differenceCents, 0);

  // Y una compra: el cargo suelto y su pago, en un paso.
  const compra = await client.purchases.create(house.id, {
    name: "Productos de limpieza",
    category: "assigned",
    amountCents: 3_000,
    period: "2026-03",
    allocations: [
      { userId: ana.personId, weight: 1 },
      { userId: bea.personId, weight: 1 },
      { userId: carlos.personId, weight: 1 },
    ],
    paidAt: "2026-03-15",
  });
  assertEquals(compra.charge.period, "2026-03");
  assertEquals(compra.charge.amountCents, 3_000);
  assertEquals(compra.charge.shares.map((parte) => parte.amountCents), [1_000, 1_000, 1_000]);
  assertEquals(compra.payment.isPurchase, true);
  // El pago de una compra lo pone una persona (Ana): nace pendiente.
  assertEquals(compra.payment.status, "pending");

  // Los pagos de la casa: el del IBI y el de la compra, del más reciente al más
  // antiguo.
  const pagos = await client.payments.list(house.id);
  assertEquals(pagos.length, 2);
  assertEquals(pagos.map((cada) => cada.paidAt), ["2026-03-15", "2026-01-20"]);
  // El filtro por gasto deja fuera el pago de la compra (no viene de ningún
  // gasto del catálogo).
  const delIbi = await client.payments.list(house.id, { expenseId: ibi.id });
  assertEquals(delIbi.length, 1);
  assertEquals(delIbi[0].id, pago.id);
  // Y el de estado: solo el del bote está confirmado.
  const confirmados = await client.payments.list(house.id, { status: "confirmed" });
  assertEquals(confirmados.length, 1);
  assertEquals(confirmados[0].id, pago.id);
});

Deno.test("nadie se va de la casa con saldo pendiente", async () => {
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

  // Bea crea el gasto de la luz (los `editor` y los `admin` son los que pueden:
  // un `member` no toca el catálogo).
  const storeBea = createMemoryStore();
  await guardaLaIdentidad(storeBea, bea);
  await pasaElLibro(store, storeBea, house.id);
  const clientBea = createLocalClient({ store: storeBea, now: () => AHORA });
  const luz = await clientBea.expenses.create(house.id, {
    category: "fixed",
    name: "Luz",
    amountCents: 9_000,
    frequency: "monthly",
    startPeriod: "2026-03",
  });
  await pasaElLibro(storeBea, store, house.id);

  // Ana paga el cargo desde el bote: el cargo queda pagado.
  const pago = await client.payments.create(house.id, {
    chargeIds: [`${luz.id}:2026-03`],
    payers: [{ userId: null, amountCents: 9_000 }],
    paidAt: "2026-03-15",
  });
  assertEquals(pago.status, "confirmed");

  // Carlos debe su parte: 9000 entre los tres.
  const saldo = await client.balances.person(house.id, carlos.personId);
  assertEquals(saldo.chargedCents, 3_000);
  assert(saldo.balanceCents !== 0);

  // Carlos no se puede quitar: tiene saldo pendiente.
  const noSeQuita = await assertRejects(
    () => client.members.remove(house.id, carlos.personId),
    ApiError,
  );
  assertEquals(noSeQuita.status, 409);
  assertEquals(noSeQuita.code, "member_has_balance");

  // Bea tampoco se puede ir (ella también debe).
  await pasaElLibro(store, storeBea, house.id);
  const noSeVa = await assertRejects(() => clientBea.members.leave(house.id), ApiError);
  assertEquals(noSeVa.status, 409);
  assertEquals(noSeVa.code, "member_has_balance");

  // Ana es la **única admin** de la casa y también debe: el 409 es el de
  // siempre (la casa no puede quedarse sin admins), no el del saldo. El
  // `last_admin` se mira **antes** que el saldo.
  const noSeQuitaLaAdmin = await assertRejects(
    () => client.members.remove(house.id, ana.personId),
    ApiError,
  );
  assertEquals(noSeQuitaLaAdmin.status, 409);
  assertEquals(noSeQuitaLaAdmin.code, "last_admin");

  // Y lo mismo al irse: primero se mira que la casa no se quede sin admins.
  const laAdminNoSeVa = await assertRejects(
    () => client.members.leave(house.id),
    ApiError,
  );
  assertEquals(laAdminNoSeVa.status, 409);
  assertEquals(laAdminNoSeVa.code, "last_admin");

  // Y los tres siguen en la casa.
  const miembros = await client.members.list(house.id);
  assertEquals(miembros.length, 3);
  assert(miembros.some((miembro) => miembro.userId === carlos.personId));
  assert(miembros.some((miembro) => miembro.userId === ana.personId));
});

Deno.test("el cliente local responde con el mismo codigo de error", async () => {
  const store = createMemoryStore();
  const ana = createPerson();
  const bea = createPerson();
  const carlos = createPerson();
  const dani = createPerson();
  await guardaLaIdentidad(store, ana);
  const client = createLocalClient({ store, now: () => AHORA });
  const house = await client.houses.create("Piso");
  await client.members.addByPersonCode(house.id, encodePersonCode(bea.personId, bea));
  await client.members.update(house.id, bea.personId, { role: "editor" });
  await client.members.addByPersonCode(house.id, encodePersonCode(carlos.personId, carlos));

  // El gasto de la luz: para que haya un cargo que pagar.
  const luz = await client.expenses.create(house.id, {
    category: "fixed",
    name: "Luz",
    amountCents: 9_000,
    frequency: "monthly",
    startPeriod: "2026-03",
  });

  // Un dispositivo sin cuenta: no hay quien pregunta.
  const sinCuenta = createLocalClient({ store: createMemoryStore(), now: () => AHORA });
  const sinIdentidad = await assertRejects(() => sinCuenta.balances.house(house.id), ApiError);
  assertEquals(sinIdentidad.status, 401);
  assertEquals(sinIdentidad.code, "unauthorized");

  // Dani nunca estuvo en la casa: para ella la casa no existe.
  const storeDani = createMemoryStore();
  await guardaLaIdentidad(storeDani, dani);
  const clientDani = createLocalClient({ store: storeDani, now: () => AHORA });
  const noEsta = await assertRejects(() => clientDani.balances.house(house.id), ApiError);
  assertEquals(noEsta.status, 404);
  assertEquals(noEsta.code, "not_found");

  // El dispositivo de Carlos: tiene el libro de la casa.
  const storeCarlos = createMemoryStore();
  await guardaLaIdentidad(storeCarlos, carlos);
  await pasaElLibro(store, storeCarlos, house.id);
  const clientCarlos = createLocalClient({ store: storeCarlos, now: () => AHORA });

  // Carlos registra una aportación...
  const aportacion = await clientCarlos.contributions.create(house.id, { amountCents: 10_000 });
  assertEquals(aportacion.status, "pending");

  // ... pero no puede confirmarla: solo lo decide un tesorero.
  const noEsTesorero = await assertRejects(
    () => clientCarlos.contributions.confirm(house.id, aportacion.id),
    ApiError,
  );
  assertEquals(noEsTesorero.status, 403);
  assertEquals(noEsTesorero.code, "not_treasurer");

  // Y tampoco puede pagar desde el bote.
  const noDesdeElBote = await assertRejects(
    () =>
      clientCarlos.payments.create(house.id, {
        chargeIds: [`${luz.id}:2026-03`],
        payers: [{ userId: null, amountCents: 9_000 }],
        paidAt: "2026-03-15",
      }),
    ApiError,
  );
  assertEquals(noDesdeElBote.status, 403);
  assertEquals(noDesdeElBote.code, "pot_needs_treasurer");
});

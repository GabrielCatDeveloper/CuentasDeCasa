// La cuenta personal del `LocalClient`: los contactos, las deudas (con otra
// persona y con un contacto), las devoluciones y el resumen de la cuenta.
// Estos tests son **sin servidor** y **sin red**: solo el libro en memoria y el
// almacén del dispositivo.
//
// Los dos libros personales: el `me` (el de su dueño: nadie más lo ve) y el
// `pair` (el de las dos personas). El del `pair` lo ven **las dos**: para pasar
// los sucesos de una a otra se copian (lo que hace el buzón).
import { assert, assertEquals, assertExists, assertRejects } from "@std/assert";
import {
  ApiError,
  Book,
  createLocalClient,
  createMemoryStore,
  createPerson,
  encodePersonCode,
  type House,
  houseBookName,
  type LocalClient,
  meBookName,
  type MemoryStore,
  pairBookName,
  type Person,
  signEvent,
} from "../mod.ts";

/**
 * El reloj de estos tests: el 15 de marzo de 2026 (en Madrid es ese día).
 *
 * Es un número fijo: el cliente **no** mira el reloj del equipo.
 */
const AHORA = new Date("2026-03-15T12:00:00Z").getTime();

/**
 * Un reloj que **avanza** a cada tic.
 *
 * Así dos sucesos nunca tienen la misma hora y el orden de las listas (que va
 * por la hora) es el del reloj, no el del azar.
 */
function relojQueAvanza(): () => number {
  let tic = 0;
  return () => AHORA + tic++ * 1000;
}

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

/** Los bytes en base64url (como los guarda el almacén). */
function enBase64Url(bytes: Uint8Array): string {
  let binario = "";
  for (const byte of bytes) binario += String.fromCharCode(byte);
  return btoa(binario).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Ana y Bea, con su casa y sus clientes (cada una con su almacén). */
interface Pareja {
  /** Ana. */
  ana: Person;
  /** Bea. */
  bea: Person;
  /** El cliente de Ana. */
  clientAna: LocalClient;
  /** El cliente de Bea. */
  clientBea: LocalClient;
  /** El almacén de Ana. */
  storeAna: MemoryStore;
  /** El almacén de Bea. */
  storeBea: MemoryStore;
  /** La casa de las dos. */
  casa: House;
}

/**
 * Ana y Bea, compartiendo casa.
 *
 * Las dos se conocen: así cada una sabe las claves públicas de la otra (y
 * pueden firmar en el libro de pareja). Bea entra en la casa con su **código
 * de persona** (es lo que se le da a quien la invita).
 */
async function pareja(): Promise<Pareja> {
  const storeAna = createMemoryStore();
  const ana = createPerson();
  const bea = createPerson();
  await guardaLaIdentidad(storeAna, ana);
  const clientAna = createLocalClient({
    store: storeAna,
    now: relojQueAvanza(),
    accountName: "Ana",
  });
  const casa = await clientAna.houses.create("Piso");
  await clientAna.members.addByPersonCode(casa.id, encodePersonCode(bea.personId, bea));

  // El dispositivo de Bea: tiene el libro de la casa.
  const storeBea = createMemoryStore();
  await guardaLaIdentidad(storeBea, bea);
  await storeBea.saveEvents(
    houseBookName(casa.id),
    await storeAna.loadEvents(houseBookName(casa.id)),
  );
  const clientBea = createLocalClient({
    store: storeBea,
    now: relojQueAvanza(),
    accountName: "Bea",
  });
  // Bea conoce la casa (y con ella, a Ana): con su nombre firmado.
  await clientBea.members.list(casa.id);
  // Y el libro de la casa vuelve a Ana (con el nombre de Bea).
  await storeAna.saveEvents(
    houseBookName(casa.id),
    await storeBea.loadEvents(houseBookName(casa.id)),
  );
  return { ana, bea, clientAna, clientBea, storeAna, storeBea, casa };
}

/**
 * Pasa el libro de pareja de un dispositivo al otro (lo que hace el buzón).
 *
 * El libro `pair` lo ven **las dos** partes: lo que escribe una llega a la
 * otra por el buzón. Los sucesos se **suman** (los que ya están no se copian
 * otra vez).
 */
async function pasaElLibroPareja(
  desde: MemoryStore,
  hacia: MemoryStore,
  a: string,
  b: string,
): Promise<void> {
  const nombre = pairBookName(a, b);
  const yaHechos = await hacia.loadEvents(nombre);
  const nuevos = (await desde.loadEvents(nombre)).filter((evento) =>
    !yaHechos.some((otro) =>
      otro.author === evento.author && otro.device === evento.device && otro.seq === evento.seq
    )
  );
  await hacia.saveEvents(nombre, [...yaHechos, ...nuevos]);
}

Deno.test("los contactos son privados y solo se ven en el libro propio", async () => {
  const store = createMemoryStore();
  const ana = createPerson();
  const bea = createPerson();
  await guardaLaIdentidad(store, ana);
  const client = createLocalClient({ store, now: () => AHORA });

  // Ana crea el contacto «Mamá».
  const mama = await client.contacts.create("Mamá");
  assertEquals(mama.name, "Mamá");
  assert(typeof mama.id === "string");
  assert(mama.id.length > 0);
  assert(typeof mama.createdAt === "string");

  // Y su lista da ese contacto (y solo ese).
  const suLista = await client.contacts.list();
  assertEquals(suLista.length, 1);
  assertEquals(suLista[0].id, mama.id);
  assertEquals(suLista[0].name, "Mamá");

  // Bea (con su cliente y su almacén) no ve nada: el libro `me` de Ana es
  // **suyo** (nadie más lo ve).
  const storeBea = createMemoryStore();
  await guardaLaIdentidad(storeBea, bea);
  const clientBea = createLocalClient({ store: storeBea, now: () => AHORA });
  const deBea = await clientBea.contacts.list();
  assertEquals(deBea.length, 0);

  // Ana crea «Papá»: los dos contactos, **por nombre**.
  const papa = await client.contacts.create("Papá");
  assert(papa.id !== mama.id);
  const losDos = await client.contacts.list();
  assertEquals(losDos.length, 2);
  assertEquals(losDos.map((contacto) => contacto.name), ["Mamá", "Papá"]);

  // Un nombre repetido: el 409 del servidor.
  const repetido = await assertRejects(() => client.contacts.create("Mamá"), ApiError);
  assertEquals(repetido.status, 409);
  assertEquals(repetido.code, "contact_exists");

  // Un nombre que no vale: el 422.
  const vacio = await assertRejects(() => client.contacts.rename(mama.id, ""), ApiError);
  assertEquals(vacio.status, 422);
  assertEquals(vacio.code, "validation");

  // Un contacto que no existe: el 404.
  const noExiste = await assertRejects(
    () => client.contacts.remove("00000000-0000-4000-8000-000000000000"),
    ApiError,
  );
  assertEquals(noExiste.status, 404);
  assertEquals(noExiste.code, "contact_not_found");

  // Y la lista va **por nombre**, no por el orden en que se crearon: «Abuela»
  // (la tercera) sale la primera.
  await client.contacts.create("Abuela");
  const losTres = await client.contacts.list();
  assertEquals(losTres.map((contacto) => contacto.name), ["Abuela", "Mamá", "Papá"]);
});

Deno.test("una deuda con otra persona la decide la otra parte", async () => {
  const { ana, bea, clientAna, clientBea, storeAna, storeBea } = await pareja();

  // Ana le debe 45,00 € a Bea: la deuda nace **pendiente de que la acepte**.
  const deuda = await clientAna.debts.create({
    direction: "i_owe",
    userId: bea.personId,
    amountCents: 4500,
  });
  assertEquals(deuda.status, "pending_acceptance");
  assertEquals(deuda.direction, "i_owe");
  assertEquals(deuda.amountCents, 4500);
  assertEquals(deuda.remainingCents, 4500);
  assertEquals(deuda.repaidCents, 0);
  assertEquals(deuda.counterparty.kind, "user");
  assertEquals(deuda.counterparty.id, bea.personId);
  assertEquals(deuda.counterparty.username, null);
  assertEquals(deuda.origin, null);
  assertEquals(deuda.repayments, []);

  // Ana (que la creó) no puede decidirla: la decide **la otra parte**.
  const noEsSuyo = await assertRejects(() => clientAna.debts.accept(deuda.id), ApiError);
  assertEquals(noEsSuyo.status, 409);
  assertEquals(noEsSuyo.code, "cannot_decide");

  // Bea recibe el libro de pareja (lo que hace el buzón) y la acepta.
  await pasaElLibroPareja(storeAna, storeBea, ana.personId, bea.personId);
  const aceptada = await clientBea.debts.accept(deuda.id);
  assertEquals(aceptada.status, "open");
  // Y desde el punto de vista de Bea, la dirección está **invertida** (a ella
  // le deben el dinero) y la otra parte es Ana.
  assertEquals(aceptada.direction, "owes_me");
  assertEquals(aceptada.counterparty.id, ana.personId);

  // Y Ana lo ve: la deuda ya está abierta (la decisión de Bea le ha llegado).
  await pasaElLibroPareja(storeBea, storeAna, ana.personId, bea.personId);
  const vistaAna = await clientAna.debts.list();
  assertEquals(vistaAna.length, 1);
  assertEquals(vistaAna[0].id, deuda.id);
  assertEquals(vistaAna[0].status, "open");
  assertEquals(vistaAna[0].direction, "i_owe");
  assertEquals(vistaAna[0].counterparty.id, bea.personId);
  assertEquals(vistaAna[0].counterparty.name, "Bea");

  // Una deuda con un contacto: nace **abierta** (un contacto no puede
  // aceptarla) y su otra parte es el contacto.
  const mama = await clientAna.contacts.create("Mamá");
  const conContacto = await clientAna.debts.create({
    direction: "owes_me",
    contactId: mama.id,
    amountCents: 4500,
  });
  assertEquals(conContacto.status, "open");
  assertEquals(conContacto.counterparty.kind, "contact");
  assertEquals(conContacto.counterparty.name, "Mamá");
  assertEquals(conContacto.counterparty.username, null);

  // Una deuda consigo misma: no vale.
  const consigo = await assertRejects(
    () => clientAna.debts.create({ direction: "i_owe", userId: ana.personId, amountCents: 100 }),
    ApiError,
  );
  assertEquals(consigo.status, 409);
  assertEquals(consigo.code, "invalid_counterparty");

  // Y una deuda ya abierta no se puede borrar.
  const noSeBorra = await assertRejects(() => clientAna.debts.remove(deuda.id), ApiError);
  assertEquals(noSeBorra.status, 409);
  assertEquals(noSeBorra.code, "cannot_delete_debt");
});

Deno.test("el resumen de la cuenta junta los tres sitios", async () => {
  const { ana, bea, clientAna, clientBea, storeAna, storeBea } = await pareja();

  // Ana le debe 20,00 € a Bea (en el libro de pareja).
  const aBea = await clientAna.debts.create({
    direction: "i_owe",
    userId: bea.personId,
    amountCents: 2000,
  });
  // Bea le debe 30,00 € a Ana (en el **mismo** libro de pareja).
  await pasaElLibroPareja(storeAna, storeBea, ana.personId, bea.personId);
  const bAna = await clientBea.debts.create({
    direction: "i_owe",
    userId: ana.personId,
    amountCents: 3000,
  });
  // Y Ana le debe 10,00 € al contacto «Mamá» (en el libro propio).
  const mama = await clientAna.contacts.create("Mamá");
  const conContacto = await clientAna.debts.create({
    direction: "i_owe",
    contactId: mama.id,
    amountCents: 1000,
  });
  assertEquals(conContacto.status, "open");

  // Las dos deudas con persona se abren: cada una acepta la de la otra.
  await pasaElLibroPareja(storeAna, storeBea, ana.personId, bea.personId);
  assertEquals((await clientBea.debts.accept(aBea.id)).status, "open");
  await pasaElLibroPareja(storeBea, storeAna, ana.personId, bea.personId);
  assertEquals((await clientAna.debts.accept(bAna.id)).status, "open");
  await pasaElLibroPareja(storeAna, storeBea, ana.personId, bea.personId);

  // El resumen de Ana: lo que le debe Bea (30,00 €) menos lo que le debe ella
  // a Bea (20,00 €) y a Mamá (10,00 €).
  const cuenta = await clientAna.account.summary();
  assertEquals(cuenta.owedToMeCents, 3000);
  assertEquals(cuenta.iOweCents, 3000);
  assertEquals(cuenta.netCents, 0);
  assertEquals(cuenta.people.length, 2);

  // La fila de Bea: las dos deudas con ella suman en la **misma** fila.
  const filaBea = cuenta.people.find((fila) => fila.party.id === bea.personId);
  assertExists(filaBea);
  assertEquals(filaBea.party.kind, "user");
  assertEquals(filaBea.party.name, "Bea");
  assertEquals(filaBea.party.username, null);
  assertEquals(filaBea.owesMeCents, 3000);
  assertEquals(filaBea.iOweCents, 2000);
  assertEquals(filaBea.netCents, 1000);

  // Y la de Mamá (un contacto: sale con su `kind` de contacto).
  const filaMama = cuenta.people.find((fila) => fila.party.id === mama.id);
  assertExists(filaMama);
  assertEquals(filaMama.party.kind, "contact");
  assertEquals(filaMama.party.name, "Mamá");
  assertEquals(filaMama.party.username, null);
  assertEquals(filaMama.owesMeCents, 0);
  assertEquals(filaMama.iOweCents, 1000);
  assertEquals(filaMama.netCents, -1000);

  // Y Bea ve **su** resumen: la dirección invertida (lo que le deben a ella son
  // los 20,00 € de Ana).
  const cuentaBea = await clientBea.account.summary();
  assertEquals(cuentaBea.owedToMeCents, 2000);
  assertEquals(cuentaBea.iOweCents, 3000);
  assertEquals(cuentaBea.netCents, -1000);
});

Deno.test("nadie ve la cuenta de otra persona", async () => {
  const { ana, bea, clientAna, storeAna } = await pareja();

  // Ana le debe 45,00 € a Bea (una deuda con otra persona).
  const deuda = await clientAna.debts.create({
    direction: "i_owe",
    userId: bea.personId,
    amountCents: 4500,
  });
  // Y Ana tiene el contacto «Mamá».
  await clientAna.contacts.create("Mamá");

  // Carlos (un tercero, con su cliente y su almacén) no ve nada de esto.
  const storeCarlos = createMemoryStore();
  const carlos = createPerson();
  await guardaLaIdentidad(storeCarlos, carlos);
  const clientCarlos = createLocalClient({ store: storeCarlos, now: () => AHORA });

  const cuenta = await clientCarlos.account.summary();
  assertEquals(cuenta.owedToMeCents, 0);
  assertEquals(cuenta.iOweCents, 0);
  assertEquals(cuenta.netCents, 0);
  assertEquals(cuenta.people, []);

  const deudas = await clientCarlos.debts.list();
  assertEquals(deudas.length, 0);

  // Y la deuda de Ana con Bea no existe para él.
  const noExiste = await assertRejects(() => clientCarlos.debts.get(deuda.id), ApiError);
  assertEquals(noExiste.status, 404);
  assertEquals(noExiste.code, "debt_not_found");

  // Los contactos de Ana tampoco.
  const contactos = await clientCarlos.contacts.list();
  assertEquals(contactos.length, 0);

  // Y el libro `me` de Ana sigue siendo **suyo**: su cuenta no se ha movido.
  // La deuda de Ana con Bea sigue **pendiente de que la acepte**: así que no
  // cuenta en el resumen (ni en el desglose).
  const cuentaAna = await clientAna.account.summary();
  assertEquals(cuentaAna.owedToMeCents, 0);
  assertEquals(cuentaAna.iOweCents, 0);
  assertEquals(cuentaAna.people, []);
  // El libro de Ana no lo tiene nadie más: el de Carlos está vacío.
  assertEquals((await storeCarlos.loadEvents(meBookName(ana.personId))).length, 0);
  assert((await storeAna.loadEvents(meBookName(ana.personId))).length > 0);
});

Deno.test("los filtros de las deudas y las decisiones ya tomadas", async () => {
  const { ana, bea, clientAna, storeAna, storeBea } = await pareja();

  // Ana le debe 20,00 € a Bea (pendiente de que la acepte) y 10,00 € al
  // contacto «Mamá» (ya abierta).
  const conBea = await clientAna.debts.create({
    direction: "i_owe",
    userId: bea.personId,
    amountCents: 2000,
  });
  const mama = await clientAna.contacts.create("Mamá");
  const conMama = await clientAna.debts.create({
    direction: "i_owe",
    contactId: mama.id,
    amountCents: 1000,
  });

  // La lista trae las dos (y en orden: la más nueva primero).
  const todas = await clientAna.debts.list();
  assertEquals(todas.length, 2);
  assertEquals(todas.map((deuda) => deuda.id), [conMama.id, conBea.id]);

  // Los filtros: por estado, por contacto y por persona (cada uno deja fuera
  // la otra deuda).
  const abiertas = await clientAna.debts.list({ status: "open" });
  assertEquals(abiertas.length, 1);
  assertEquals(abiertas[0].id, conMama.id);
  const pendientes = await clientAna.debts.list({ status: "pending_acceptance" });
  assertEquals(pendientes.length, 1);
  assertEquals(pendientes[0].id, conBea.id);
  const delContacto = await clientAna.debts.list({ contactId: mama.id });
  assertEquals(delContacto.length, 1);
  assertEquals(delContacto[0].id, conMama.id);
  const deBea = await clientAna.debts.list({ userId: bea.personId });
  assertEquals(deBea.length, 1);
  assertEquals(deBea[0].id, conBea.id);
  const deNadie = await clientAna.debts.list({ userId: "00000000-0000-4000-8000-000000000000" });
  assertEquals(deNadie.length, 0);

  // Las claves de los libros personales: la `me` y la `pair`, en la época 1.
  assert((await storeAna.loadBookKey(meBookName(ana.personId), 1)) !== null);
  assert((await storeAna.loadBookKey(pairBookName(ana.personId, bea.personId), 1)) !== null);

  // Y ahora la decisión de Bea: su suceso llega **antes** que la deuda (los
  // relojes lógicos de dos dispositivos no se conocen), así que el reductor no
  // puede aplicarlo... pero la decisión **ya está tomada** y se aplica igual.
  const nombre = pairBookName(ana.personId, bea.personId);
  const libro = new Book(
    nombre,
    ana.personId,
    "d1",
    ana.signingPublicKey,
    ana.signingKey,
    { [bea.personId]: bea.signingPublicKey },
  );
  libro.merge(await storeAna.loadEvents(nombre));
  const decision = signEvent({
    v: 1,
    id: crypto.randomUUID(),
    book: nombre,
    device: "d2",
    author: bea.personId,
    seq: 1,
    // Un reloj lógico **menor** que el de la deuda: el suceso se pliega antes.
    lamport: 0,
    at: AHORA + 1000,
    kind: "debt_accepted",
    data: { debtId: conBea.id },
  }, bea.signingKey);
  libro.merge([decision]);
  await storeAna.saveEvents(nombre, libro.all());
  await storeBea.saveEvents(nombre, libro.all());

  // La deuda sale **abierta**: la decisión de Bea está aplicada.
  const despues = await clientAna.debts.list();
  assertEquals(despues.length, 2);
  const laDeBea = despues.find((deuda) => deuda.id === conBea.id);
  assertExists(laDeBea);
  assertEquals(laDeBea.status, "open");
});

Deno.test("las devoluciones y las deudas que no se pueden borrar", async () => {
  const { ana, bea, clientAna, clientBea, storeAna, storeBea } = await pareja();

  // Ana le debe 45,00 € a Bea.
  const deuda = await clientAna.debts.create({
    direction: "i_owe",
    userId: bea.personId,
    amountCents: 4500,
  });
  await pasaElLibroPareja(storeAna, storeBea, ana.personId, bea.personId);
  await clientBea.debts.accept(deuda.id);
  await pasaElLibroPareja(storeBea, storeAna, ana.personId, bea.personId);

  // Devolver más de lo que queda: el 409 del servidor.
  const demasiado = await assertRejects(
    () => clientAna.debts.repay(deuda.id, { amountCents: 5000, paidAt: "2026-03-15" }),
    ApiError,
  );
  assertEquals(demasiado.status, 409);
  assertEquals(demasiado.code, "repayment_too_big");

  // Un importe que no vale (ni un céntimo) o un día que no es una fecha: el
  // 422 del servidor.
  const sinImporte = await assertRejects(
    () => clientAna.debts.repay(deuda.id, { amountCents: 0, paidAt: "2026-03-15" }),
    ApiError,
  );
  assertEquals(sinImporte.status, 422);
  assertEquals(sinImporte.code, "validation");
  const sinFecha = await assertRejects(
    () => clientAna.debts.repay(deuda.id, { amountCents: 100, paidAt: "15/03/2026" }),
    ApiError,
  );
  assertEquals(sinFecha.status, 422);
  assertEquals(sinFecha.code, "validation");

  // La devolución del **deudor** (Ana) queda pendiente: la tiene que confirmar
  // la acreedora, así que lo pendiente no descuenta.
  const devuelta = await clientAna.debts.repay(deuda.id, {
    amountCents: 2000,
    paidAt: "2026-03-15",
  });
  assertEquals(devuelta.amountCents, 4500);
  assertEquals(devuelta.repaidCents, 0);
  assertEquals(devuelta.remainingCents, 4500);
  assertEquals(devuelta.repayments.length, 1);
  assertEquals(devuelta.repayments[0].amountCents, 2000);
  assertEquals(devuelta.repayments[0].paidAt, "2026-03-15");
  assertEquals(devuelta.repayments[0].status, "pending");

  // Y la acreedora la confirma: ahora sí descuenta (4500 − 2000 = 2500).
  await pasaElLibroPareja(storeAna, storeBea, ana.personId, bea.personId);
  const confirmada = await clientBea.debts.confirmRepayment(deuda.id, devuelta.repayments[0].id);
  assertEquals(confirmada.repaidCents, 2000);
  assertEquals(confirmada.remainingCents, 2500);
  assertEquals(confirmada.repayments[0].status, "confirmed");

  // Una devolución que no existe: el 404.
  const noExiste = await assertRejects(
    () => clientBea.debts.confirmRepayment(deuda.id, "00000000-0000-4000-8000-000000000000"),
    ApiError,
  );
  assertEquals(noExiste.status, 404);
  assertEquals(noExiste.code, "repayment_not_found");

  // Y una deuda que no está abierta no admite devoluciones.
  const sinAbrir = await clientAna.debts.create({
    direction: "i_owe",
    userId: bea.personId,
    amountCents: 1000,
  });
  const noAbierta = await assertRejects(
    () => clientAna.debts.repay(sinAbrir.id, { amountCents: 100, paidAt: "2026-03-15" }),
    ApiError,
  );
  assertEquals(noAbierta.status, 409);
  assertEquals(noAbierta.code, "debt_not_open");

  // Un contacto con deudas no se puede borrar: sus deudas se quedarían sin su
  // parte.
  const mama = await clientAna.contacts.create("Mamá");
  const conMama = await clientAna.debts.create({
    direction: "i_owe",
    contactId: mama.id,
    amountCents: 4500,
  });
  const conDeudas = await assertRejects(() => clientAna.contacts.remove(mama.id), ApiError);
  assertEquals(conDeudas.status, 409);
  assertEquals(conDeudas.code, "contact_has_debts");

  // La devolución de una deuda con un contacto cuenta **al momento** (no hay
  // a quién confirmarla): 4500 − 2000 = 2500.
  const devueltaMama = await clientAna.debts.repay(conMama.id, {
    amountCents: 2000,
    paidAt: "2026-03-15",
  });
  assertEquals(devueltaMama.repaidCents, 2000);
  assertEquals(devueltaMama.remainingCents, 2500);
  assertEquals(devueltaMama.repayments.length, 1);
  assertEquals(devueltaMama.repayments[0].status, "confirmed");
  assertEquals(devueltaMama.repayments[0].amountCents, 2000);

  // Y una deuda con un contacto **con devoluciones** ya no se puede borrar.
  const conDevoluciones = await assertRejects(() => clientAna.debts.remove(conMama.id), ApiError);
  assertEquals(conDevoluciones.status, 409);
  assertEquals(conDevoluciones.code, "cannot_delete_debt");

  // Y a una devolución ya confirmada (de una deuda con un contacto) nadie la
  // puede confirmar otra vez: no hay a quién confirmarla.
  const otraDecision = await assertRejects(
    () => clientAna.debts.confirmRepayment(conMama.id, devueltaMama.repayments[0].id),
    ApiError,
  );
  assertEquals(otraDecision.status, 409);
  assertEquals(otraDecision.code, "cannot_decide");

  // Y en una deuda con un contacto el importe y la fecha también se comprueban
  // (el reductor del libro propio no los mira).
  const sinImporteContacto = await assertRejects(
    () => clientAna.debts.repay(conMama.id, { amountCents: 0, paidAt: "2026-03-15" }),
    ApiError,
  );
  assertEquals(sinImporteContacto.status, 422);
  assertEquals(sinImporteContacto.code, "validation");
  const sinFechaContacto = await assertRejects(
    () => clientAna.debts.repay(conMama.id, { amountCents: 100, paidAt: "15/03/2026" }),
    ApiError,
  );
  assertEquals(sinFechaContacto.status, 422);
  assertEquals(sinFechaContacto.code, "validation");

  // Pero una deuda con un contacto (sin devoluciones) sí se puede borrar: la
  // creó quien pregunta y no hay nadie que la haya tenido que aceptar.
  const papa = await clientAna.contacts.create("Papá");
  const conPapa = await clientAna.debts.create({
    direction: "i_owe",
    contactId: papa.id,
    amountCents: 500,
  });
  await clientAna.debts.remove(conPapa.id);
  const sinBorrada = await clientAna.debts.list({ contactId: papa.id });
  assertEquals(sinBorrada.length, 0);

  // Y borrada la deuda, el contacto ya se puede borrar (las deudas borradas no
  // cuentan: como en el servidor, donde borrada la deuda el contacto se
  // puede borrar).
  await clientAna.contacts.remove(papa.id);
  const contactos = await clientAna.contacts.list();
  assertEquals(contactos.map((contacto) => contacto.name), ["Mamá"]);
});

Deno.test("solo quien creó la deuda puede borrarla", async () => {
  const { ana, bea, clientAna, clientBea, storeAna, storeBea } = await pareja();

  // Ana le debe 45,00 € a Bea: la deuda sigue **pendiente de que la acepte**
  // (todavía nadie la ha decidido).
  const deuda = await clientAna.debts.create({
    direction: "i_owe",
    userId: bea.personId,
    amountCents: 4500,
  });
  await pasaElLibroPareja(storeAna, storeBea, ana.personId, bea.personId);

  // Bea (la otra parte) **no** puede borrarla: solo quien la creó (como en el
  // servidor, donde `debts.remove` es de quien la escribió).
  const noPuede = await assertRejects(() => clientBea.debts.remove(deuda.id), ApiError);
  assertEquals(noPuede.status, 409);
  assertEquals(noPuede.code, "cannot_delete_debt");

  // Y la deuda sigue ahí: el intento fallido no ha borrado nada.
  const sigue = await clientBea.debts.list();
  assertEquals(sigue.length, 1);
  assertEquals(sigue[0].id, deuda.id);

  // Pero quien la creó **sí** puede borrarla mientras siga pendiente de que la
  // acepte la otra parte (mientras no haya respuesta, el que la apunta puede
  // deshacerla).
  await clientAna.debts.remove(deuda.id);
  const sinBorrada = await clientAna.debts.list();
  assertEquals(sinBorrada.length, 0);
});

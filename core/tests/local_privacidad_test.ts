// La privacidad del `LocalClient`: los ingresos de cada persona (cifrados con
// la clave de la casa, que **nadie** ve) y la opción de la casa «cada uno ve
// solo lo suyo» (`ownOnly`).
// Estos tests son **sin servidor** y **sin red**: solo el libro en memoria.
import { assertEquals, assertExists, assertRejects } from "@std/assert";
import {
  ApiError,
  Book,
  canEmit,
  createLocalClient,
  createMemoryStore,
  createPerson,
  describeHouseEvent,
  encodePersonCode,
  type Event,
  type Expense,
  foldHouse,
  history,
  type House,
  houseBookName,
  type LocalClient,
  type MemoryStore,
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

/**
 * Pasa el libro de una casa al almacén de otro dispositivo (lo que hace el
 * buzón).
 *
 * Los sucesos **se juntan**: el dispositivo que lo recibe conserva los suyos
 * (puede tener cosas que el otro no sabe).
 */
async function pasaElLibro(
  desde: MemoryStore,
  hacia: MemoryStore,
  houseId: string,
): Promise<void> {
  const nombre = houseBookName(houseId);
  const todos = [...await desde.loadEvents(nombre), ...await hacia.loadEvents(nombre)];
  // Sin repetir: el mismo suceso no entra dos veces.
  const unicos = new Map(todos.map((evento) => [evento.id, evento]));
  await hacia.saveEvents(nombre, [...unicos.values()]);
}

/** Pasa la clave de la casa al almacén de otro dispositivo (lo que hace el buzón). */
async function pasaLaClave(
  desde: MemoryStore,
  hacia: MemoryStore,
  houseId: string,
): Promise<void> {
  const nombre = houseBookName(houseId);
  for (const clave of await desde.loadBookKeys(nombre)) {
    await hacia.saveBookKey(nombre, clave.epoch, clave.key);
  }
}

/**
 * El libro de la casa tal y como lo tiene un dispositivo (para el historial).
 *
 * Se arma con los sucesos del almacén y las claves públicas que viajan en
 * ellos: sin ellas no se pueden comprobar las firmas de los demás.
 */
async function libroDe(store: MemoryStore, houseId: string, persona: Person): Promise<Book> {
  const nombre = houseBookName(houseId);
  const eventos = await store.loadEvents(nombre);
  const libro = new Book(
    nombre,
    persona.personId,
    "dispositivo",
    persona.signingPublicKey,
    persona.signingKey,
    clavesPublicas(eventos),
  );
  libro.merge(eventos);
  return libro;
}

/** Las claves públicas de los autores de los sucesos (para comprobar sus firmas). */
function clavesPublicas(
  eventos: { data: Record<string, unknown>; author: string; kind: string }[],
) {
  const claves: Record<string, string> = {};
  for (const evento of eventos) {
    const clave = textoDe(evento.data, "signingPublicKey");
    if (clave === null) continue;
    // El `house_created` no dice de quién es: es de quien lo escribió.
    const persona = evento.kind === "house_created"
      ? evento.author
      : textoDe(evento.data, "personId");
    if (persona === null) continue;
    claves[persona] = clave;
  }
  return claves;
}

/** Un texto de los datos de un suceso, o `null` si no es una cadena. */
function textoDe(datos: unknown, campo: string): string | null {
  if (typeof datos !== "object" || datos === null) return null;
  const valor: unknown = Reflect.get(datos, campo);
  return typeof valor === "string" ? valor : null;
}

/** Los bytes en base64url (como los guarda el almacén). */
function enBase64Url(bytes: Uint8Array): string {
  let binario = "";
  for (const byte of bytes) binario += String.fromCharCode(byte);
  return btoa(binario).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Una casa con sus tres personas y sus tres dispositivos. */
interface Escena {
  ana: Person;
  bea: Person;
  carlos: Person;
  storeAna: MemoryStore;
  storeBea: MemoryStore;
  storeCarlos: MemoryStore;
  clientAna: LocalClient;
  clientBea: LocalClient;
  clientCarlos: LocalClient;
  casa: House;
  /** El gasto de la Luz: 9000 al mes desde marzo de 2026 (3000 cada uno). */
  luz: Expense;
  /** El gasto de los gatos: 1500 al mes, **solo** de Carlos. */
  gatos: Expense;
}

/**
 * Monta la casa **como la montará la interfaz**: Ana la crea (y queda admin y
 * tesorera), mete a Bea (editor) y a Carlos (member) con su código de persona,
 * y cada quien tiene su dispositivo con su almacén y su copia del libro (y de
 * la clave de la casa).
 */
async function casaConTres(): Promise<Escena> {
  const storeAna = createMemoryStore();
  const ana = createPerson();
  await guardaLaIdentidad(storeAna, ana);
  const clientAna = createLocalClient({ store: storeAna, now: () => AHORA });
  const casa = await clientAna.houses.create("Piso");

  const bea = createPerson();
  const carlos = createPerson();
  await clientAna.members.addByPersonCode(casa.id, encodePersonCode(bea.personId, bea));
  await clientAna.members.update(casa.id, bea.personId, { role: "editor" });
  await clientAna.members.addByPersonCode(casa.id, encodePersonCode(carlos.personId, carlos));

  // El dispositivo de Bea y el de Carlos: con el libro de la casa y su clave
  // (lo que les llega por el buzón).
  const storeBea = createMemoryStore();
  await guardaLaIdentidad(storeBea, bea);
  await pasaElLibro(storeAna, storeBea, casa.id);
  await pasaLaClave(storeAna, storeBea, casa.id);
  const clientBea = createLocalClient({ store: storeBea, now: () => AHORA });

  const storeCarlos = createMemoryStore();
  await guardaLaIdentidad(storeCarlos, carlos);
  await pasaElLibro(storeAna, storeCarlos, casa.id);
  await pasaLaClave(storeAna, storeCarlos, casa.id);
  const clientCarlos = createLocalClient({ store: storeCarlos, now: () => AHORA });

  // El gasto de la Luz: 9000 al mes desde marzo de 2026.
  const luz = await clientAna.expenses.create(casa.id, {
    category: "fixed",
    name: "Luz",
    amountCents: 9000,
    frequency: "monthly",
    startPeriod: "2026-03",
  });
  // Y el de los gatos: un gasto asignado, solo de Carlos (para que Bea y Ana no
  // tengan parte en él: con la opción de la casa, ese cargo no existe para
  // ellas).
  const gatos = await clientAna.expenses.create(casa.id, {
    category: "assigned",
    name: "Comida de gatos",
    amountCents: 1500,
    frequency: "monthly",
    startPeriod: "2026-03",
    allocations: [{ userId: carlos.personId, weight: 1 }],
  });
  // Y el gasto les llega a los dos.
  await pasaElLibro(storeAna, storeBea, casa.id);
  await pasaElLibro(storeAna, storeCarlos, casa.id);

  return {
    ana,
    bea,
    carlos,
    storeAna,
    storeBea,
    storeCarlos,
    clientAna,
    clientBea,
    clientCarlos,
    casa,
    luz,
    gatos,
  };
}

/** El libro de la casa llega a los otros dos dispositivos (el buzón). */
async function reparteElLibro(escena: Escena): Promise<void> {
  await pasaElLibro(escena.storeAna, escena.storeBea, escena.casa.id);
  await pasaElLibro(escena.storeAna, escena.storeCarlos, escena.casa.id);
  await pasaElLibro(escena.storeBea, escena.storeAna, escena.casa.id);
  await pasaElLibro(escena.storeBea, escena.storeCarlos, escena.casa.id);
  await pasaElLibro(escena.storeCarlos, escena.storeAna, escena.casa.id);
  await pasaElLibro(escena.storeCarlos, escena.storeBea, escena.casa.id);
}

/** El nombre del libro de las reglas del reductor. */
const LIBRO = "house:privacidad";

/**
 * Un suceso firmado de una persona, con el reloj lógico que le toca.
 *
 * Los sucesos de los demás se firman aquí (y se meten en el libro con
 * `merge`): el libro solo escribe con la clave de quien lo tiene.
 */
function eventoDe(
  persona: Person,
  seq: number,
  lamport: number,
  at: number,
  kind: string,
  data: Record<string, unknown>,
): Event {
  return signEvent(
    {
      v: 1,
      id: crypto.randomUUID(),
      book: LIBRO,
      device: "d1",
      author: persona.personId,
      seq,
      lamport,
      at,
      kind,
      data,
    },
    persona.signingKey,
  );
}

/**
 * El libro de una casa con Ana (admin) y Bea (editor).
 *
 * Ana la crea y mete a Bea: así hay quien puede cambiar la casa (la opción de
 * «cada uno ve solo lo suyo») y quien no.
 */
function libroDeLaCasa(): { libro: Book; ana: Person; bea: Person } {
  const ana = createPerson();
  const bea = createPerson();
  const libro = new Book(LIBRO, ana.personId, "d1", ana.signingPublicKey, ana.signingKey, {
    [bea.personId]: bea.signingPublicKey,
  });
  libro.append("house_created", { name: "Casa" }, 1_700_000_000_000);
  libro.append("member_added", { personId: bea.personId, role: "editor" }, 1_700_000_001_000);
  return { libro, ana, bea };
}

Deno.test("ningun metodo del cliente devuelve los ingresos de otro", async () => {
  const escena = await casaConTres();
  const { bea, casa } = escena;
  const { clientAna, clientBea, clientCarlos } = escena;

  // Bea pone sus ingresos: no lanza.
  await clientBea.members.setIncome(casa.id, { works: true, monthlyIncomeCents: 120_000 });

  // Y son los suyos, descifrados.
  assertEquals(await clientBea.members.myIncome(casa.id), {
    works: true,
    monthlyIncomeCents: 120_000,
  });
  // Ana no ha puesto los suyos.
  assertEquals(await clientAna.members.myIncome(casa.id), null);
  // Ni Carlos.
  assertEquals(await clientCarlos.members.myIncome(casa.id), null);

  // Y el libro de Bea (con sus ingresos) les llega a los otros dos.
  await reparteElLibro(escena);

  // La lista de miembros de Ana (que es admin): tres miembros y **ninguno** con
  // sus ingresos (ni con `works` ni con `monthlyIncomeCents`).
  const miembrosAna = await clientAna.members.list(casa.id);
  assertEquals(miembrosAna.length, 3);
  for (const miembro of miembrosAna) {
    assertEquals(Object.hasOwn(miembro, "works"), false);
    assertEquals(Object.hasOwn(miembro, "monthlyIncomeCents"), false);
  }
  // Y lo mismo con el cliente de Carlos.
  const miembrosCarlos = await clientCarlos.members.list(casa.id);
  assertEquals(miembrosCarlos.length, 3);
  for (const miembro of miembrosCarlos) {
    assertEquals(Object.hasOwn(miembro, "works"), false);
    assertEquals(Object.hasOwn(miembro, "monthlyIncomeCents"), false);
  }
  // Ni con el de Bea (los suyos tampoco salen por la lista).
  const miembrosBea = await clientBea.members.list(casa.id);
  assertEquals(miembrosBea.length, 3);
  for (const miembro of miembrosBea) {
    assertEquals(Object.hasOwn(miembro, "works"), false);
    assertEquals(Object.hasOwn(miembro, "monthlyIncomeCents"), false);
  }

  // El historial tampoco dice cifras: el suceso sale con su texto y **sin**
  // ningún importe (los ingresos van cifrados en el sobre).
  const libro = await libroDe(escena.storeBea, casa.id, bea);
  const pagina = history(casa.id, { book: libro, state: foldHouse(libro) });
  const fila = pagina.events.find((evento) => evento.kind === "income_updated");
  assertExists(fila);
  const texto = describeHouseEvent(fila);
  // En local todavía **nadie tiene nombre** (los nombres llegan en L5.16): el
  // texto dice «Alguien» y ya está.
  assertEquals(texto, "Alguien actualizó sus ingresos");
  // Y el texto no dice ninguna cifra de los ingresos.
  assertEquals(texto.includes("120000"), false);
  assertEquals(texto.includes("1.200,00 €"), false);
  // El dato del suceso tampoco lleva el importe.
  assertEquals(fila.data.amountCents, undefined);

  // Ana (que es admin) **no** puede poner los ingresos de Bea: los que pone
  // son los suyos.
  await clientAna.members.setIncome(casa.id, { works: true, monthlyIncomeCents: 200_000 });
  assertEquals(await clientAna.members.myIncome(casa.id), {
    works: true,
    monthlyIncomeCents: 200_000,
  });
  // Y los de Bea siguen siendo los que puso Bea.
  assertEquals(await clientBea.members.myIncome(casa.id), {
    works: true,
    monthlyIncomeCents: 120_000,
  });
  // Ni los de Carlos.
  assertEquals(await clientCarlos.members.myIncome(casa.id), null);
  // Y el dato del suceso no dice el nombre de nadie (en local no hay nombres).
  assertEquals(fila.data.name, "Alguien");
});

Deno.test("sin la clave de la casa no se pueden cifrar los ingresos", async () => {
  const escena = await casaConTres();
  const { bea, casa } = escena;

  // Un dispositivo que tiene el libro de la casa pero **no** su clave (todavía
  // no le ha llegado): sin la clave no se pueden cifrar los ingresos.
  const storeSinClave = createMemoryStore();
  await guardaLaIdentidad(storeSinClave, bea);
  await pasaElLibro(escena.storeAna, storeSinClave, casa.id);
  const clientSinClave = createLocalClient({ store: storeSinClave, now: () => AHORA });

  const error = await assertRejects(
    () => clientSinClave.members.setIncome(casa.id, { works: true, monthlyIncomeCents: 120_000 }),
    ApiError,
  );
  assertEquals(error.status, 403);
  assertEquals(error.code, "forbidden");
  // Y no se ha puesto nada (ni siquiera un sobre).
  assertEquals(await clientSinClave.members.myIncome(casa.id), null);
});

Deno.test("con cada uno ve solo lo suyo nadie ve los cargos ni los pagos de los demas", async () => {
  const escena = await casaConTres();
  const { ana, bea, carlos, casa, luz, gatos } = escena;
  const { clientAna, clientBea, clientCarlos } = escena;

  // Ana enciende la opción de la casa: no lanza.
  await clientAna.houses.update(casa.id, { ownOnly: true });
  await reparteElLibro(escena);

  // Bea ve **un** cargo (el de marzo) y sus partes salen **solo con su parte**.
  const cargosBea = await clientBea.charges.list(casa.id);
  assertEquals(cargosBea.length, 1);
  assertEquals(cargosBea[0].id, `${luz.id}:2026-03`);
  assertEquals(cargosBea[0].amountCents, 9000);
  assertEquals(cargosBea[0].shares.length, 1);
  assertEquals(cargosBea[0].shares[0].userId, bea.personId);
  assertEquals(cargosBea[0].shares[0].amountCents, 3000);

  // Y Ana (que es admin) tampoco ve las partes de los demás.
  const cargosAna = await clientAna.charges.list(casa.id);
  assertEquals(cargosAna.length, 1);
  assertEquals(cargosAna[0].shares.length, 1);
  assertEquals(cargosAna[0].shares[0].userId, ana.personId);
  assertEquals(cargosAna[0].shares[0].amountCents, 3000);

  // El cargo de Carlos, visto por Bea, no existe.
  const cargoDeBea = await clientBea.charges.get(casa.id, `${luz.id}:2026-03`);
  assertEquals(cargoDeBea.shares.length, 1);
  assertEquals(cargoDeBea.shares[0].userId, bea.personId);
  // Y el de los gatos (que es solo de Carlos) tampoco: no es de ella.
  const errorCargo = await assertRejects(
    () => clientBea.charges.get(casa.id, `${gatos.id}:2026-03`),
    ApiError,
  );
  assertEquals(errorCargo.status, 404);
  assertEquals(errorCargo.code, "charge_not_found");
  // Tampoco para la admin.
  const errorCargoAna = await assertRejects(
    () => clientAna.charges.get(casa.id, `${gatos.id}:2026-03`),
    ApiError,
  );
  assertEquals(errorCargoAna.status, 404);
  assertEquals(errorCargoAna.code, "charge_not_found");
  // Carlos sí lo ve (es suyo), y solo con su parte.
  const cargosCarlos = await clientCarlos.charges.list(casa.id);
  assertEquals(cargosCarlos.length, 2);
  const deGatos = cargosCarlos.find((cargo) => cargo.id === `${gatos.id}:2026-03`);
  assertExists(deGatos);
  assertEquals(deGatos.shares.length, 1);
  assertEquals(deGatos.shares[0].userId, carlos.personId);
  assertEquals(deGatos.shares[0].amountCents, 1500);

  // El saldo de la casa: solo la línea de Bea, pero la caja **entera**.
  const saldoBea = await clientBea.balances.house(casa.id);
  assertEquals(saldoBea.people.length, 1);
  assertEquals(saldoBea.people[0].userId, bea.personId);
  assertEquals(saldoBea.potCents, 0);
  assertEquals(saldoBea.potReservedCents, 0);
  assertEquals(saldoBea.potFreeCents, 0);

  // El saldo de otra persona no existe (ni para los admins).
  const error = await assertRejects(
    () => clientBea.balances.person(casa.id, carlos.personId),
    ApiError,
  );
  assertEquals(error.status, 404);
  assertEquals(error.code, "member_not_found");
  // El suyo sí.
  const propio = await clientBea.balances.person(casa.id, bea.personId);
  assertEquals(propio.userId, bea.personId);

  // Las aportaciones: solo las suyas (Bea pone una).
  const aportacionBea = await clientBea.contributions.create(casa.id, { amountCents: 500 });
  await reparteElLibro(escena);
  const aportacionesBea = await clientBea.contributions.list(casa.id);
  assertEquals(aportacionesBea.length, 1);
  assertEquals(aportacionesBea[0].id, aportacionBea.id);
  assertEquals(aportacionesBea[0].userId, bea.personId);

  // La aportación de Carlos: Bea no la ve (no es tesorera) y no puede pedirla.
  const aportacionCarlos = await clientCarlos.contributions.create(casa.id, {
    amountCents: 1000,
  });
  await reparteElLibro(escena);
  const errorAportacion = await assertRejects(
    () => clientBea.contributions.get(casa.id, aportacionCarlos.id),
    ApiError,
  );
  assertEquals(errorAportacion.status, 404);
  assertEquals(errorAportacion.code, "contribution_not_found");
  // Y la lista de Bea sigue siendo solo la suya.
  assertEquals((await clientBea.contributions.list(casa.id)).length, 1);

  // La **tesorera** sí ve lo pendiente que tiene que decidir (con su `userId` y
  // su importe), y lo ya decidido de otro ya no.
  const pendienteDeAna = await clientAna.contributions.list(casa.id);
  assertEquals(pendienteDeAna.length, 2);
  const vista = pendienteDeAna.find((aportacion) => aportacion.id === aportacionCarlos.id);
  assertExists(vista);
  assertEquals(vista.userId, carlos.personId);
  assertEquals(vista.amountCents, 1000);
  assertEquals(vista.status, "pending");
  await clientAna.contributions.confirm(casa.id, aportacionCarlos.id);
  await reparteElLibro(escena);
  assertEquals(
    (await clientAna.contributions.list(casa.id)).some((aportacion) =>
      aportacion.id === aportacionCarlos.id
    ),
    false,
  );

  // Los pagos: el de Carlos (pendiente) solo lo ve quien puede decidirlo.
  const pago = await clientCarlos.payments.create(casa.id, {
    chargeIds: [`${luz.id}:2026-03`],
    payers: [{ userId: carlos.personId, amountCents: 3000 }],
    paidAt: "2026-03-10",
  });
  await reparteElLibro(escena);
  // Bea no lo ve: no es pagadora ni tesorera.
  assertEquals((await clientBea.payments.list(casa.id)).length, 0);
  const errorPago = await assertRejects(
    () => clientBea.payments.get(casa.id, pago.id),
    ApiError,
  );
  assertEquals(errorPago.status, 404);
  assertEquals(errorPago.code, "payment_not_found");
  // Carlos sí (es el pagador) y ve solo su línea.
  const pagosCarlos = await clientCarlos.payments.list(casa.id);
  assertEquals(pagosCarlos.length, 1);
  assertEquals(pagosCarlos[0].payers.length, 1);
  assertEquals(pagosCarlos[0].payers[0].userId, carlos.personId);
  // Y la tesorera lo ve (lo tiene que decidir).
  const pagosAna = await clientAna.payments.list(casa.id);
  assertEquals(pagosAna.length, 1);
  assertEquals(pagosAna[0].id, pago.id);
  // Y una vez decidido, ni la tesorera lo ve.
  await clientAna.payments.confirm(casa.id, pago.id);
  await reparteElLibro(escena);
  assertEquals((await clientAna.payments.list(casa.id)).length, 0);
  assertEquals((await clientBea.payments.list(casa.id)).length, 0);

  // La lista de miembros **no** se filtra: se ve quién está en la casa.
  assertEquals((await clientBea.members.list(casa.id)).length, 3);
  // Y el catálogo de gastos tampoco.
  const catalogo = await clientBea.expenses.list(casa.id);
  assertEquals(catalogo.length, 2);
  assertEquals(catalogo.map((gasto) => gasto.name).sort(), ["Comida de gatos", "Luz"]);
  // Y el estado de los gastos de la casa tampoco.
  const estado = await clientBea.balances.expensesStatus(casa.id, "2026-03");
  assertEquals(estado.length, 2);
  assertEquals(estado.map((gasto) => gasto.name).sort(), ["Comida de gatos", "Luz"]);

  // Con la opción **apagada**, el saldo de la casa vuelve a salir entero.
  await clientAna.houses.update(casa.id, { ownOnly: false });
  await reparteElLibro(escena);
  assertEquals((await clientBea.balances.house(casa.id)).people.length, 3);
});

Deno.test("el reparto por ingresos da los mismos numeros que en el servidor", async () => {
  const escena = await casaConTres();
  const { ana, bea, carlos, casa, luz } = escena;
  const { clientAna, clientBea, clientCarlos } = escena;

  // Ana gana 120000 al mes y Bea 80000; Carlos no trabaja.
  await clientAna.members.setIncome(casa.id, { works: true, monthlyIncomeCents: 120_000 });
  await clientBea.members.setIncome(casa.id, { works: true, monthlyIncomeCents: 80_000 });
  await clientCarlos.members.setIncome(casa.id, { works: false, monthlyIncomeCents: null });
  await reparteElLibro(escena);

  // La casa pasa a repartir por ingresos.
  await clientAna.houses.update(casa.id, { fixedSplit: "income" });
  await reparteElLibro(escena);
  // Y el gasto de la luz también: cada gasto guarda su propio reparto (UI2.2).
  await clientAna.expenses.update(casa.id, luz.id, { split: "income" });
  await reparteElLibro(escena);

  // El cargo de marzo: 9000 repartidos por ingresos (9000 × 120000 / 200000 y
  // 9000 × 80000 / 200000: son exactos, así que no hay resto que repartir).
  // Con la opción de la casa encendida, cada quien ve **su** parte.
  const cargosAna = await clientAna.charges.list(casa.id);
  assertEquals(cargosAna.length, 1);
  assertEquals(cargosAna[0].id, `${luz.id}:2026-03`);
  assertEquals(cargosAna[0].amountCents, 9000);
  assertEquals(cargosAna[0].shares.length, 1);
  assertEquals(cargosAna[0].shares[0].userId, ana.personId);
  assertEquals(cargosAna[0].shares[0].amountCents, 5400);

  const cargosBea = await clientBea.charges.list(casa.id);
  assertEquals(cargosBea.length, 1);
  assertEquals(cargosBea[0].amountCents, 9000);
  assertEquals(cargosBea[0].shares.length, 1);
  assertEquals(cargosBea[0].shares[0].userId, bea.personId);
  assertEquals(cargosBea[0].shares[0].amountCents, 3600);

  // Carlos no trabaja: su parte sale a 0.
  const cargosCarlos = await clientCarlos.charges.list(casa.id);
  const luzDeCarlos = cargosCarlos.find((cargo) => cargo.id === `${luz.id}:2026-03`);
  assertExists(luzDeCarlos);
  assertEquals(luzDeCarlos.shares.length, 1);
  assertEquals(luzDeCarlos.shares[0].userId, carlos.personId);
  assertEquals(luzDeCarlos.shares[0].amountCents, 0);

  // Y el reparto es el mismo para todos: con la opción apagada, el cargo sale
  // con sus tres partes, que suman el importe entero.
  await clientAna.houses.update(casa.id, { ownOnly: false });
  await reparteElLibro(escena);
  const cargos = await clientAna.charges.list(casa.id);
  const cargoLuz = cargos.find((cargo) => cargo.id === `${luz.id}:2026-03`);
  assertExists(cargoLuz);
  assertEquals(cargoLuz.amountCents, 9000);
  assertEquals(cargoLuz.shares.length, 3);
  const partes = new Map(cargoLuz.shares.map((parte) => [parte.userId, parte.amountCents]));
  assertEquals(partes.get(ana.personId), 5400);
  assertEquals(partes.get(bea.personId), 3600);
  assertEquals(partes.get(carlos.personId), 0);
  // Y las partes suman exactamente el importe.
  assertEquals(
    cargoLuz.shares.reduce((total, parte) => total + parte.amountCents, 0),
    9000,
  );

  // Al cambiar el reparto a «por ingresos», la opción de «cada uno ve solo lo
  // suyo» se **enciende sola** (si se vieran los pagos de cada uno, con una
  // regla de tres saldrían los ingresos de los demás).
  await clientAna.houses.update(casa.id, { fixedSplit: "income" });
  await reparteElLibro(escena);
  const saldoBea = await clientBea.balances.house(casa.id);
  assertEquals(saldoBea.people.length, 1);
  assertEquals(saldoBea.people[0].userId, bea.personId);

  // Y el texto del suceso de los ingresos no dice cifras: en local todavía
  // nadie tiene nombre (los nombres llegan en L5.16).
  const libro = await libroDe(escena.storeAna, casa.id, ana);
  const pagina = history(casa.id, { book: libro, state: foldHouse(libro) });
  const filas = pagina.events.filter((evento) => evento.kind === "income_updated");
  // Los tres poniendo sus ingresos (Ana, Bea y Carlos).
  assertEquals(filas.length, 3);
  for (const fila of filas) {
    const texto = describeHouseEvent(fila);
    assertEquals(texto, "Alguien actualizó sus ingresos");
    assertEquals(texto.includes("120000"), false);
    assertEquals(texto.includes("80000"), false);
    assertEquals(fila.data.amountCents, undefined);
  }
});

Deno.test("los ingresos se abren con la clave de cualquier epoca del libro", async () => {
  const escena = await casaConTres();
  const { ana, bea, carlos, casa, luz } = escena;
  const { clientAna, clientBea, clientCarlos } = escena;
  const nombre = houseBookName(casa.id);

  // Los tres ponen sus ingresos: los sobres se sellan con la clave de la casa
  // de ahora (la de la época 1, que es la única que tiene el dispositivo).
  await clientAna.members.setIncome(casa.id, { works: true, monthlyIncomeCents: 120_000 });
  await clientBea.members.setIncome(casa.id, { works: true, monthlyIncomeCents: 80_000 });
  await clientCarlos.members.setIncome(casa.id, { works: false, monthlyIncomeCents: null });
  await reparteElLibro(escena);
  // El dispositivo solo tiene la clave de la época 1: los sobres se sellaron
  // con ella.
  assertEquals((await escena.storeAna.loadBookKeys(nombre)).map((clave) => clave.epoch), [1]);

  // La clave de la casa **rota cada 30 días**: el dispositivo recibe la de la
  // época 2 y **guarda también** la de la época 1 (para poder abrir lo que aún
  // está en el buzón).
  const claveDeLaEpoca2 = enBase64Url(crypto.getRandomValues(new Uint8Array(32)));
  for (const store of [escena.storeAna, escena.storeBea, escena.storeCarlos]) {
    await store.saveBookKey(nombre, 2, claveDeLaEpoca2);
  }

  // Los ingresos de Ana (sellados con la clave de la época 1) **se siguen
  // abriendo**: se prueban todas las claves del libro, de la más nueva a la
  // más vieja.
  assertEquals(await clientAna.members.myIncome(casa.id), {
    works: true,
    monthlyIncomeCents: 120_000,
  });
  assertEquals(await clientBea.members.myIncome(casa.id), {
    works: true,
    monthlyIncomeCents: 80_000,
  });
  assertEquals(await clientCarlos.members.myIncome(casa.id), {
    works: false,
    monthlyIncomeCents: null,
  });

  // Y el reparto por ingresos sigue dando los mismos números (9000 ×
  // 120000 / 200000 y 9000 × 80000 / 200000: son exactos, así que no hay resto
  // que repartir).
  await clientAna.houses.update(casa.id, { fixedSplit: "income" });
  await reparteElLibro(escena);
  // Y el gasto de la luz también: cada gasto guarda su propio reparto (UI2.2).
  await clientAna.expenses.update(casa.id, luz.id, { split: "income" });
  await reparteElLibro(escena);

  const clientes: Record<string, LocalClient> = {
    [ana.personId]: clientAna,
    [bea.personId]: clientBea,
    [carlos.personId]: clientCarlos,
  };
  const parteDe = async (persona: Person): Promise<number> => {
    const cargos = await clientes[persona.personId].charges.list(casa.id);
    const cargo = cargos.find((c) => c.id === `${luz.id}:2026-03`);
    assertExists(cargo);
    assertEquals(cargo.shares.length, 1);
    assertEquals(cargo.shares[0].userId, persona.personId);
    return cargo.shares[0].amountCents;
  };

  assertEquals(await parteDe(ana), 5400);
  assertEquals(await parteDe(bea), 3600);
  assertEquals(await parteDe(carlos), 0);
});

Deno.test("la opcion de la casa solo la enciende un admin", () => {
  const { libro, bea } = libroDeLaCasa();
  const estado = foldHouse(libro);
  // La opción sale apagada.
  assertEquals(estado.ownOnly, false);

  // Bea (que es editor) no puede encenderla.
  assertEquals(
    canEmit(estado, "house_own_only_changed", bea.personId, { ownOnly: true }),
    "not_admin",
  );
  // Y si lo intenta, el suceso no cuenta: se queda en el libro, rechazado.
  libro.merge([
    eventoDe(bea, 1, 3, 1_700_000_002_000, "house_own_only_changed", { ownOnly: true }),
  ]);
  foldHouse(libro);
  assertEquals(libro.rejected.length, 1);
  assertEquals(libro.rejected[0].code, "not_admin");
  // Y la casa sigue con la opción apagada.
  assertEquals(foldHouse(libro).ownOnly, false);
});

Deno.test("la opcion de la casa tiene que ser un booleano", () => {
  const { libro } = libroDeLaCasa();
  // Ana (que es admin) manda la opción con un valor que no es un booleano.
  libro.append("house_own_only_changed", { ownOnly: "si" }, 1_700_000_002_000);
  foldHouse(libro);
  assertEquals(libro.rejected.length, 1);
  assertEquals(libro.rejected[0].code, "validation");
  // Y la opción sigue apagada.
  assertEquals(foldHouse(libro).ownOnly, false);
});

Deno.test("repetir la opcion de la casa no tiene efecto", () => {
  const { libro } = libroDeLaCasa();
  // Ana la enciende.
  libro.append("house_own_only_changed", { ownOnly: true }, 1_700_000_002_000);
  const estado = foldHouse(libro);
  assertEquals(estado.ownOnly, true);
  // Y volver a encenderla: no tiene efecto (ni es un error: es lo mismo hecho
  // dos veces).
  libro.append("house_own_only_changed", { ownOnly: true }, 1_700_000_003_000);
  const despues = foldHouse(libro);
  assertEquals(despues.ownOnly, true);
  assertEquals(libro.rejected.length, 0);
  assertEquals(libro.noops.length, 1);
});

Deno.test("los ingresos solo los pone quien es", () => {
  const { libro, ana, bea } = libroDeLaCasa();
  const estado = foldHouse(libro);
  // Ana (que es admin) no puede poner los ingresos de Bea.
  assertEquals(
    canEmit(estado, "income_updated", ana.personId, { personId: bea.personId, sealed: "x" }),
    "not_member",
  );
  // Y si lo intenta, el suceso no cuenta.
  libro.append("income_updated", { personId: bea.personId, sealed: "x" }, 1_700_000_002_000);
  foldHouse(libro);
  assertEquals(libro.rejected.length, 1);
  assertEquals(libro.rejected[0].code, "not_member");
  // Y los ingresos de Bea siguen sin guardar.
  assertEquals(foldHouse(libro).members[bea.personId].incomeSealed, null);
});

Deno.test("el sobre de los ingresos tiene que ser texto", () => {
  const { libro, bea } = libroDeLaCasa();
  // Bea (que es quien pone los suyos) manda un sobre que no es texto.
  libro.merge([
    eventoDe(bea, 1, 3, 1_700_000_002_000, "income_updated", {
      personId: bea.personId,
      sealed: 42,
    }),
  ]);
  foldHouse(libro);
  assertEquals(libro.rejected.length, 1);
  assertEquals(libro.rejected[0].code, "validation");
  // Y sus ingresos siguen sin guardar.
  assertEquals(foldHouse(libro).members[bea.personId].incomeSealed, null);
});

Deno.test("repetir los ingresos no tiene efecto", () => {
  const { libro, bea } = libroDeLaCasa();
  // Bea pone sus ingresos (el sobre va cifrado: aquí solo es un texto).
  libro.merge([
    eventoDe(bea, 1, 3, 1_700_000_002_000, "income_updated", {
      personId: bea.personId,
      sealed: "sobre",
    }),
  ]);
  const estado = foldHouse(libro);
  assertEquals(estado.members[bea.personId].incomeSealed, "sobre");
  // Y volver a ponerlos: no tiene efecto (ni es un error).
  libro.merge([
    eventoDe(bea, 2, 4, 1_700_000_003_000, "income_updated", {
      personId: bea.personId,
      sealed: "sobre",
    }),
  ]);
  const despues = foldHouse(libro);
  assertEquals(despues.members[bea.personId].incomeSealed, "sobre");
  assertEquals(libro.rejected.length, 0);
  assertEquals(libro.noops.length, 1);
});

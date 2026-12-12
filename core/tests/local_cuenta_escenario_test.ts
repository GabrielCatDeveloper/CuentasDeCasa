// El escenario de la cuenta personal en local: los tres casos de la épica L6.
//
// - `ana presta a bea`: Ana le presta 45,00 € a Bea, la deuda nace pendiente de
//   que la acepte la otra parte, Bea la acepta **desde su móvil**, el
//   **ordenador de Ana** lo ve aceptada, y las devoluciones (la del deudor
//   pendiente, la del acreedor confirmada).
// - `el ordenador de ana lo ve aceptado`: los dos dispositivos de Ana ven la
//   misma deuda y el mismo resumen, y un tercero de la casa no ve nada.
// - `lo que se recupera y lo que no`: Ana pierde todos sus dispositivos y la
//   recupera su contacto de confianza; las deudas con Bea **vuelven** (las
//   tiene el libro de pareja, que también tiene Bea) y las de sus contactos
//   **no** (solo estaban en su libro propio, que se perdió).
//
// Los tests son **sin servidor de Deno** y **sin red**: el libro va de un
// dispositivo a otro como va en la app (con los eventos, que es lo que entrega
// el buzón), pero sin salir del proceso. Cada dispositivo tiene **su propio**
// almacén.
//
// Un detalle de la recuperación (el caso 3): cuando alguien pierde todos sus
// dispositivos, su cuenta es **nueva** (su `personId` de siempre y claves
// **nuevas**). Los sucesos que firmó con las claves viejas **no los puede
// comprobar nadie** (nadie las tiene), así que no entran en los libros
// nuevos. Por eso la deuda del libro `pair` la escribe la **otra parte**
// (Bea, que conserva sus claves) y por eso la aceptación de Ana no vuelve:
// la deuda vuelve **pendiente de que la acepte** la cuenta nueva.
import { assertEquals } from "@std/assert";
import {
  Book,
  createLocalClient,
  createMemoryStore,
  createPerson,
  encodePersonCode,
  foldHouse,
  helpRecover,
  houseBookName,
  type LocalClient,
  type MemoryStore,
  pairBookName,
  type Person,
} from "../mod.ts";

/**
 * El reloj de estos tests: el 15 de diciembre de 2026.
 *
 * Es un **número fijo**: el cliente **no** mira el reloj del equipo, así que
 * las cifras no cambian con el día que se corre el test.
 */
const AHORA = new Date("2026-12-15T12:00:00Z").getTime();

/** Un dispositivo: su almacén (lo que tiene guardado) y su cliente local. */
interface Dispositivo {
  /** El almacén del dispositivo (es suyo: no lo comparte con nadie). */
  store: MemoryStore;
  /** El cliente local del dispositivo. */
  client: LocalClient;
  /** La persona del dispositivo. */
  persona: Person;
}

Deno.test("ana presta a bea", async () => {
  const ana = createPerson();
  const bea = createPerson();

  const movil = await dispositivo(ana, "Ana");
  // El ordenador de Ana: **otro** dispositivo (su propio almacén y su propio
  // `deviceId`: así sus sucesos no se mezclan con los del móvil).
  const ordenador = await dispositivo(ana, "Ana");
  const deBea = await dispositivo(bea, "Bea");

  // La casa «Piso»: Ana la crea (es su admin) y mete a Bea, que es lo que
  // hace que las dos se conozcan (y puedan firmar en el libro de pareja).
  const houseId = (await movil.client.houses.create("Piso")).id;
  await movil.client.members.addByPersonCode(houseId, encodePersonCode(bea.personId, bea));

  // El libro de la casa va al dispositivo de Bea (lo que hace el buzón) y Bea
  // firma su nombre en la casa.
  await pasaElLibro(houseBookName(houseId), movil.store, deBea.store);
  await deBea.client.members.list(houseId);
  // Con el nombre de Bea, el libro vuelve a Ana y al ordenador de Ana: los dos
  // tienen que ver **lo mismo**.
  await pasaElLibro(houseBookName(houseId), deBea.store, movil.store);
  await pasaElLibro(houseBookName(houseId), deBea.store, ordenador.store);
  await ordenador.client.members.list(houseId);

  // Ana le presta 45,00 € a Bea: la deuda nace **pendiente de que la acepte**
  // la otra parte (quien la creó no puede decidirla).
  const deuda = await movil.client.debts.create({
    direction: "owes_me",
    userId: bea.personId,
    amountCents: 4500,
  });
  assertEquals(deuda.status, "pending_acceptance");
  assertEquals(deuda.direction, "owes_me");
  assertEquals(deuda.amountCents, 4500);
  assertEquals(deuda.remainingCents, 4500);
  assertEquals(deuda.repaidCents, 0);

  // Y el móvil de Ana lo ve: mientras Bea no la acepte, la deuda **no cuenta**
  // (en el resumen solo cuentan las deudas abiertas).
  const cuentaDelMovil = await movil.client.account.summary();
  assertEquals(cuentaDelMovil.owedToMeCents, 0);
  assertEquals(cuentaDelMovil.iOweCents, 0);
  assertEquals(cuentaDelMovil.people, []);

  // El libro de pareja va a Bea y Bea **acepta** la deuda desde su móvil.
  await pasaElLibro(pairBookName(ana.personId, bea.personId), movil.store, deBea.store);
  const aceptada = await deBea.client.debts.accept(deuda.id);
  assertEquals(aceptada.status, "open");

  // Y Bea la ve **abierta**, con la dirección **invertida** (visto desde Bea es
  // ella quien debe) y con el importe entero.
  const deudasDeBea = await deBea.client.debts.list();
  assertEquals(deudasDeBea.length, 1);
  assertEquals(deudasDeBea[0].id, deuda.id);
  assertEquals(deudasDeBea[0].status, "open");
  assertEquals(deudasDeBea[0].direction, "i_owe");
  assertEquals(deudasDeBea[0].amountCents, 4500);

  // Y el resumen de Bea: debe 45,00 €.
  const cuentaDeBea = await deBea.client.account.summary();
  assertEquals(cuentaDeBea.owedToMeCents, 0);
  assertEquals(cuentaDeBea.iOweCents, 4500);
  assertEquals(cuentaDeBea.netCents, -4500);

  // El **ordenador de Ana** lo ve aceptado: el libro de pareja le llega (lo
  // que hace el buzón) y ahí la deuda sale abierta y con la dirección de Ana
  // (a ella le deben).
  await pasaElLibro(pairBookName(ana.personId, bea.personId), deBea.store, ordenador.store);
  const deudasDelOrdenador = await ordenador.client.debts.list();
  assertEquals(deudasDelOrdenador.length, 1);
  assertEquals(deudasDelOrdenador[0].id, deuda.id);
  assertEquals(deudasDelOrdenador[0].status, "open");
  assertEquals(deudasDelOrdenador[0].direction, "owes_me");
  assertEquals(deudasDelOrdenador[0].amountCents, 4500);

  // Y el resumen del ordenador: le deben 45,00 €, con una fila (la de Bea).
  const cuentaDelOrdenador = await ordenador.client.account.summary();
  assertEquals(cuentaDelOrdenador.owedToMeCents, 4500);
  assertEquals(cuentaDelOrdenador.iOweCents, 0);
  assertEquals(cuentaDelOrdenador.netCents, 4500);
  assertEquals(cuentaDelOrdenador.people.length, 1);
  const filaDeBea = cuentaDelOrdenador.people[0];
  assertEquals(filaDeBea.party.id, bea.personId);
  assertEquals(filaDeBea.party.kind, "user");
  assertEquals(filaDeBea.owesMeCents, 4500);
  assertEquals(filaDeBea.iOweCents, 0);
  assertEquals(filaDeBea.netCents, 4500);

  // Bea devuelve 20,00 €: la devolución la registra la **deudora**, así que
  // queda **pendiente** (la tiene que confirmar la acreedora) y la deuda sigue
  // abierta con lo mismo que quedaba (lo pendiente todavía se puede
  // rechazar).
  const devuelta = await deBea.client.debts.repay(deuda.id, {
    amountCents: 2000,
    paidAt: "2026-12-10",
  });
  assertEquals(devuelta.status, "open");
  assertEquals(devuelta.amountCents, 4500);
  assertEquals(devuelta.repaidCents, 0);
  assertEquals(devuelta.remainingCents, 4500);
  assertEquals(devuelta.repayments.length, 1);
  assertEquals(devuelta.repayments[0].amountCents, 2000);
  assertEquals(devuelta.repayments[0].paidAt, "2026-12-10");
  assertEquals(devuelta.repayments[0].status, "pending");

  // El libro de pareja va a Ana y la **acreedora** confirma la devolución: ahora
  // sí descuenta (4500 − 2000 = 2500).
  await pasaElLibro(pairBookName(ana.personId, bea.personId), deBea.store, movil.store);
  const confirmada = await movil.client.debts.confirmRepayment(
    deuda.id,
    devuelta.repayments[0].id,
  );
  assertEquals(confirmada.status, "open");
  assertEquals(confirmada.repaidCents, 2000);
  assertEquals(confirmada.remainingCents, 2500);
  assertEquals(confirmada.repayments[0].status, "confirmed");

  // Y el resumen del móvil de Ana: le deben 25,00 € (lo que queda).
  const cuentaFinal = await movil.client.account.summary();
  assertEquals(cuentaFinal.owedToMeCents, 2500);
  assertEquals(cuentaFinal.iOweCents, 0);
  assertEquals(cuentaFinal.netCents, 2500);
  assertEquals(cuentaFinal.people.length, 1);
  assertEquals(cuentaFinal.people[0].owesMeCents, 2500);
});

Deno.test("el ordenador de ana lo ve aceptado", async () => {
  const ana = createPerson();
  const bea = createPerson();
  const carlos = createPerson();

  const movil = await dispositivo(ana, "Ana");
  const ordenador = await dispositivo(ana, "Ana");
  const deBea = await dispositivo(bea, "Bea");
  const deCarlos = await dispositivo(carlos, "Carlos");

  // La casa «Piso»: Ana la crea y mete a Bea y a Carlos (así se conocen los
  // tres: es lo que hace que las deudas con otra persona se puedan hacer).
  const houseId = (await movil.client.houses.create("Piso")).id;
  await movil.client.members.addByPersonCode(houseId, encodePersonCode(bea.personId, bea));
  await movil.client.members.addByPersonCode(houseId, encodePersonCode(carlos.personId, carlos));

  // El libro de la casa va a los dispositivos de Bea y de Carlos, que firman su
  // nombre en la casa.
  await pasaElLibro(houseBookName(houseId), movil.store, deBea.store);
  await deBea.client.members.list(houseId);
  await pasaElLibro(houseBookName(houseId), movil.store, deCarlos.store);
  await deCarlos.client.members.list(houseId);
  // Y vuelve a Ana (con los nombres) y al ordenador de Ana.
  await pasaElLibro(houseBookName(houseId), deBea.store, movil.store);
  await pasaElLibro(houseBookName(houseId), deCarlos.store, movil.store);
  await pasaElLibro(houseBookName(houseId), movil.store, ordenador.store);
  await ordenador.client.members.list(houseId);

  // Ana le presta 30,00 € a Bea.
  const deuda = await movil.client.debts.create({
    direction: "owes_me",
    userId: bea.personId,
    amountCents: 3000,
  });
  assertEquals(deuda.status, "pending_acceptance");

  // Bea la acepta (el suceso `debt_accepted` de Bea va en el libro de pareja).
  await pasaElLibro(pairBookName(ana.personId, bea.personId), movil.store, deBea.store);
  const aceptada = await deBea.client.debts.accept(deuda.id);
  assertEquals(aceptada.status, "open");

  // El **móvil** de Ana lo ve: el libro de pareja le llega con la decisión.
  await pasaElLibro(pairBookName(ana.personId, bea.personId), deBea.store, movil.store);
  const deudasDelMovil = await movil.client.debts.list();
  assertEquals(deudasDelMovil.length, 1);
  assertEquals(deudasDelMovil[0].id, deuda.id);
  assertEquals(deudasDelMovil[0].status, "open");

  // Y el **ordenador** de Ana también: el mismo libro de pareja.
  await pasaElLibro(pairBookName(ana.personId, bea.personId), deBea.store, ordenador.store);
  const deudasDelOrdenador = await ordenador.client.debts.list();
  assertEquals(deudasDelOrdenador.length, 1);
  assertEquals(deudasDelOrdenador[0].id, deuda.id);
  assertEquals(deudasDelOrdenador[0].status, "open");
  assertEquals(deudasDelOrdenador[0].direction, "owes_me");
  assertEquals(deudasDelOrdenador[0].amountCents, 3000);

  // Los dos dispositivos de Ana dan el **mismo** resumen.
  const cuentaDelMovil = await movil.client.account.summary();
  const cuentaDelOrdenador = await ordenador.client.account.summary();
  assertEquals(cuentaDelMovil.owedToMeCents, 3000);
  assertEquals(cuentaDelMovil.iOweCents, 0);
  assertEquals(cuentaDelMovil.netCents, 3000);
  assertEquals(cuentaDelMovil.people.length, 1);
  assertEquals(
    JSON.stringify(cuentaDelMovil),
    JSON.stringify(cuentaDelOrdenador),
  );

  // Y **nadie más** lo ve: Carlos (un tercero de la misma casa) no ve ninguna
  // deuda y su resumen sale a cero (la cuenta personal es privada: la ve su
  // dueño y las otras partes de cada deuda, y nadie más).
  const deudasDeCarlos = await deCarlos.client.debts.list();
  assertEquals(deudasDeCarlos.length, 0);
  const cuentaDeCarlos = await deCarlos.client.account.summary();
  assertEquals(cuentaDeCarlos.owedToMeCents, 0);
  assertEquals(cuentaDeCarlos.iOweCents, 0);
  assertEquals(cuentaDeCarlos.netCents, 0);
  assertEquals(cuentaDeCarlos.people, []);
});

Deno.test("lo que se recupera y lo que no", async () => {
  const ana = createPerson();
  const bea = createPerson();
  const carlos = createPerson();

  const movil = await dispositivo(ana, "Ana");
  const deBea = await dispositivo(bea, "Bea");
  const deCarlos = await dispositivo(carlos, "Carlos");

  // La casa «Piso» la crea **Carlos**: así los sucesos de la casa (y el
  // `person_rekeyed` con el que ayuda a recuperar) están firmados con claves
  // que **no** se pierden cuando Ana pierde sus dispositivos (y así los acepta
  // el reductor de la casa, que solo conoce al admin).
  const houseId = (await deCarlos.client.houses.create("Piso")).id;
  await deCarlos.client.members.addByPersonCode(houseId, encodePersonCode(ana.personId, ana));
  await deCarlos.client.members.addByPersonCode(houseId, encodePersonCode(bea.personId, bea));

  // El libro de la casa va a los dispositivos de Ana y de Bea, que firman su
  // nombre, y vuelve a Carlos.
  await pasaElLibro(houseBookName(houseId), deCarlos.store, movil.store);
  await movil.client.members.list(houseId);
  await pasaElLibro(houseBookName(houseId), deCarlos.store, deBea.store);
  await deBea.client.members.list(houseId);
  await pasaElLibro(houseBookName(houseId), movil.store, deCarlos.store);
  await pasaElLibro(houseBookName(houseId), deBea.store, deCarlos.store);

  // Ana tiene un contacto («Mamá», la gente sin cuenta) y una deuda con él de
  // 20,00 €: eso vive en su **libro propio** (`me`), que **solo ven sus
  // dispositivos**.
  const mama = await movil.client.contacts.create("Mamá");
  const conMama = await movil.client.debts.create({
    direction: "owes_me",
    contactId: mama.id,
    amountCents: 2000,
  });
  assertEquals(conMama.status, "open");
  assertEquals(conMama.counterparty.kind, "contact");
  assertEquals(conMama.counterparty.name, "Mamá");

  // Y Ana tiene una deuda con Bea de 45,00 €, que vive en el **libro de
  // pareja** (el de las dos). La escribe **Bea** (que conserva sus claves):
  // los sucesos de Ana, con las claves que va a perder, no los podría
  // comprobar nadie.
  const deuda = await deBea.client.debts.create({
    direction: "i_owe",
    userId: ana.personId,
    amountCents: 4500,
  });
  assertEquals(deuda.status, "pending_acceptance");

  // Ana la acepta (con sus claves de ahora): en su cuenta la deuda está
  // abierta.
  await pasaElLibro(pairBookName(ana.personId, bea.personId), deBea.store, movil.store);
  const aceptada = await movil.client.debts.accept(deuda.id);
  assertEquals(aceptada.status, "open");

  // Antes de perderlo todo, Ana lo ve todo: el contacto y sus dos deudas.
  const contactosAntes = await movil.client.contacts.list();
  assertEquals(contactosAntes.length, 1);
  assertEquals(contactosAntes[0].name, "Mamá");
  const deudasAntes = await movil.client.debts.list();
  assertEquals(deudasAntes.length, 2);

  // **Ana pierde todos sus dispositivos**: su almacén (con el libro propio y
  // el de pareja) desaparece y su cuenta es **nueva**: su `personId` de
  // siempre y sus claves **nuevas**.
  const anaNueva = cuentaNuevaDe(ana);
  const nueva = await dispositivo(anaNueva, "Ana");

  // **Carlos** (su contacto de confianza) la ayuda a recuperar: firma el
  // `person_rekeyed` en las casas que comparten (es lo que hace L2.6).
  const firmados = await helpRecover(
    encodePersonCode(ana.personId, anaNueva),
    {
      store: deCarlos.store,
      person: carlos,
      houses: [{ houseId, state: await estadoDeLaCasa(deCarlos, houseId, [ana, bea]) }],
      now: () => AHORA,
    },
  );
  assertEquals(firmados, 1);

  // El libro de la casa (con el `person_rekeyed` de Carlos) y el de pareja (que
  // lo tiene Bea) llegan a la cuenta nueva de Ana.
  await pasaElLibro(houseBookName(houseId), deCarlos.store, nueva.store);
  await nueva.client.members.list(houseId);
  await pasaElLibro(pairBookName(ana.personId, bea.personId), deBea.store, nueva.store);

  // Las deudas con **Bea vuelven**: están en el libro de pareja, que también
  // tiene ella (y ella se lo manda).
  const deudasNuevas = await nueva.client.debts.list();
  assertEquals(deudasNuevas.length, 1);
  assertEquals(deudasNuevas[0].id, deuda.id);
  assertEquals(deudasNuevas[0].amountCents, 4500);
  assertEquals(deudasNuevas[0].counterparty.id, bea.personId);
  // Vuelven **pendientes de que las acepte** la cuenta nueva: la aceptación
  // de Ana la firmó con las claves que perdió (nadie las puede comprobar).
  assertEquals(deudasNuevas[0].status, "pending_acceptance");

  // Y las deudas con los **contactos no vuelven**: el libro propio solo
  // estaba en los dispositivos perdidos.
  const contactosNuevos = await nueva.client.contacts.list();
  assertEquals(contactosNuevos.length, 0);
  // La deuda con «Mamá» (20,00 €) tampoco sale: solo estaba en el libro
  // propio.
  assertEquals(deudasNuevas.filter((otra) => otra.amountCents === 2000).length, 0);
});

/**
 * Un dispositivo: su almacén (propio) y su cliente local.
 *
 * La identidad de la persona se guarda en el almacén (así es como funciona en
 * la app de verdad): el cliente la lee de ahí, y el `deviceId` del aparato es
 * el del almacén (así dos dispositivos de la misma persona se distinguen).
 */
async function dispositivo(persona: Person, nombreCuenta: string): Promise<Dispositivo> {
  const store = createMemoryStore();
  await guardaLaIdentidad(store, persona);
  const client = createLocalClient({ store, now: () => AHORA, accountName: nombreCuenta });
  return { store, client, persona };
}

/**
 * La identidad de una persona, en el almacén del dispositivo.
 *
 * El `deviceId` es el del aparato: cada dispositivo de la misma persona tiene
 * el suyo (si no, sus sucesos se pisarían).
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
 * Una cuenta **nueva** de la misma persona: su `personId` de siempre y sus
 * claves **nuevas**.
 *
 * Es lo que pasa cuando alguien ha perdido todos sus dispositivos: vuelve a
 * entrar con la misma cuenta (el mismo `personId`) pero con otras claves.
 */
function cuentaNuevaDe(persona: Person): Person {
  const nueva = createPerson();
  return { ...nueva, personId: persona.personId };
}

/**
 * Pasa un libro de un dispositivo al otro (lo que hace el buzón).
 *
 * Lo que llega **se suma** a lo que ya tenía el otro dispositivo: el buzón
 * manda lo que falta, no el libro entero (si no, el que recibiera se quedaría
 * sin los sucesos que solo él tiene).
 */
async function pasaElLibro(
  nombre: string,
  desde: MemoryStore,
  hacia: MemoryStore,
): Promise<void> {
  const yaHechos = await hacia.loadEvents(nombre);
  const nuevos = (await desde.loadEvents(nombre)).filter((evento) =>
    !yaHechos.some((otro) =>
      otro.author === evento.author && otro.device === evento.device && otro.seq === evento.seq
    )
  );
  await hacia.saveEvents(nombre, [...yaHechos, ...nuevos]);
}

/**
 * El estado de la casa tal y como lo ve este dispositivo (con los sucesos que
 * tiene), para poder firmarle un `person_rekeyed`.
 */
async function estadoDeLaCasa(
  delDispositivo: Dispositivo,
  houseId: string,
  otras: Person[],
): Promise<ReturnType<typeof foldHouse>> {
  const nombre = houseBookName(houseId);
  const eventos = await delDispositivo.store.loadEvents(nombre);
  const identidad = await delDispositivo.store.loadIdentity();
  const claves: Record<string, string> = {};
  for (const persona of otras) claves[persona.personId] = persona.signingPublicKey;
  const libro = new Book(
    nombre,
    delDispositivo.persona.personId,
    identidad?.deviceId ?? "",
    delDispositivo.persona.signingPublicKey,
    delDispositivo.persona.signingKey,
    claves,
  );
  libro.merge(eventos);
  return foldHouse(libro);
}

/** Los bytes en base64url (como los guarda el almacén). */
function enBase64Url(bytes: Uint8Array): string {
  let binario = "";
  for (const byte of bytes) binario += String.fromCharCode(byte);
  return btoa(binario).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

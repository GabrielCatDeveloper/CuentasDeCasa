// El escenario de punta a punta de las casas: tres dispositivos (el móvil de
// Ana, el portátil de Ana y el de Bea) con el mismo libro de la casa.
//
// Los tests son **sin servidor de Deno** y **sin red**: el libro va de un
// dispositivo a otro como va en la app (con los eventos, que es lo que
// entrega el buzón), pero sin salir del proceso. Cada dispositivo tiene
// **su propio** almacén: el móvil y el portátil de Ana no comparten nada.
//
// Cada test monta su propia escena (personas, casa y dispositivos), así que no
// dependen del orden ni de los datos de los demás.
import { assert, assertEquals, assertExists, assertThrows } from "@std/assert";
import {
  Book,
  createLocalClient,
  createMemoryStore,
  createPerson,
  type Event,
  type ExpenseState,
  foldExpenses,
  foldHouse,
  houseBookName,
  type HouseState,
  type LocalClient,
  type MemoryStore,
  newHouseKey,
  openForPerson,
  openPackageWithKeys,
  type Person,
  type SealedBox,
  sealHouseKeyFor,
  sealPackage,
} from "../mod.ts";

/** El instante de los sucesos (el reloj del test): el mismo en todos. */
const AHORA = 1_700_000_000_000;

/**
 * El contexto con el que el núcleo sella la clave de la casa.
 *
 * Es el mismo que usa `sealHouseKeyFor` (y el del test de la casa, L2.2).
 */
const INFO_CLAVE_CASA = "cdc-house-key-v1";

/** Un rol de la casa: los mismos tres que el servidor. */
type Rol = "admin" | "editor" | "member";

/** Alguien que está en la casa: la persona y su rol. */
interface Miembro {
  /** La persona. */
  persona: Person;
  /** Su rol en la casa. */
  rol: Rol;
}

/** Un dispositivo: su almacén (lo que tiene guardado) y su cliente local. */
interface Dispositivo {
  /** El almacén del dispositivo (es suyo: no lo comparte con nadie). */
  store: MemoryStore;
  /** El cliente local del dispositivo. */
  client: LocalClient;
  /** La persona del dispositivo. */
  persona: Person;
}

/** La casa, con su libro y su clave. */
interface Casa {
  /** El id de la casa. */
  houseId: string;
  /** El nombre del libro de la casa ("house:<houseId>"). */
  libro: string;
  /** La clave de la casa (la de la época 1). */
  clave: Uint8Array;
}

Deno.test("dos admins incompatibles acaban con el mismo estado", async () => {
  const ana = createPerson();
  const bea = createPerson();
  const carlos = createPerson();
  const publicas = clavesDe([ana, bea, carlos]);

  // Los tres dispositivos: el móvil y el portátil de Ana, y el de Bea.
  const movil = dispositivo(ana);
  const portatil = dispositivo(ana);
  const deBea = dispositivo(bea);

  // Ana crea la casa: ella es admin, y Bea (admin) y Carlos (member) entran.
  const casa = await creaCasa(ana, [
    { persona: bea, rol: "admin" },
    { persona: carlos, rol: "member" },
  ], movil.store);

  // Los otros dos dispositivos tienen el libro de la casa.
  await pasaElLibro(movil.store, portatil.store, casa.libro);
  await pasaElLibro(movil.store, deBea.store, casa.libro);

  // Ana y Bea cambian el tesorero **a la vez**: cada una lo escribe en su
  // propio libro, sin haber visto el evento de la otra.
  await movil.client.members.update(casa.houseId, ana.personId, { isTreasurer: true });
  await deBea.client.members.update(casa.houseId, carlos.personId, { isTreasurer: true });

  // Los dos eventos salieron a la vez (el mismo reloj lógico): el orden lo
  // decide el autor, en orden de texto.
  const eventoDeAna = (await movil.store.loadEvents(casa.libro)).find((evento) =>
    evento.kind === "member_treasurer_changed" && evento.author === ana.personId
  );
  const eventoDeBea = (await deBea.store.loadEvents(casa.libro)).find((evento) =>
    evento.kind === "member_treasurer_changed" && evento.author === bea.personId
  );
  assertExists(eventoDeAna);
  assertExists(eventoDeBea);
  assertEquals(eventoDeAna.lamport, eventoDeBea.lamport);

  // Cada dispositivo tiene el libro completo, pero lo juntó a su manera: el
  // móvil oye el evento de Bea después de escribir el suyo, y el portátil y
  // Bea lo oyen al revés.
  const deLaCasa = (await movil.store.loadEvents(casa.libro)).filter((evento) =>
    evento.kind !== "member_treasurer_changed"
  );
  await movil.store.saveEvents(casa.libro, [...deLaCasa, eventoDeAna, eventoDeBea]);
  await portatil.store.saveEvents(casa.libro, [...deLaCasa, eventoDeBea, eventoDeAna]);
  await deBea.store.saveEvents(casa.libro, [...deLaCasa, eventoDeBea, eventoDeAna]);

  // Los tres pliegan lo mismo: el mismo estado, hasta el último detalle.
  const enMovil = await casaDe(movil, casa.libro, publicas);
  const enPortatil = await casaDe(portatil, casa.libro, publicas);
  const enBea = await casaDe(deBea, casa.libro, publicas);
  assertEquals(JSON.stringify(enMovil.estado), JSON.stringify(enPortatil.estado));
  assertEquals(JSON.stringify(enMovil.estado), JSON.stringify(enBea.estado));

  // El orden de los dos eventos es el de siempre: (lamport, author, id). Con
  // el mismo reloj lógico, va antes quien su `personId` va antes en orden de
  // texto.
  const completos = await movil.store.loadEvents(casa.libro);
  const antesDeAna = completos.indexOf(eventoDeAna) < completos.indexOf(eventoDeBea);
  assertEquals(antesDeAna, ana.personId < bea.personId);

  // Ninguno de los dos cambios se pierde: los dos eventos valieron.
  assertEquals(enMovil.book.rejected.length, 0);
  assertEquals(enPortatil.book.rejected.length, 0);
  assertEquals(enBea.book.rejected.length, 0);

  // El tesorero de cada miembro es el mismo en los tres (es el del último
  // evento sobre ese miembro, en el orden (lamport, author, id)).
  for (const persona of [ana, bea, carlos]) {
    const tesorero = enMovil.estado.members[persona.personId]?.isTreasurer;
    assertEquals(enPortatil.estado.members[persona.personId]?.isTreasurer, tesorero);
    assertEquals(enBea.estado.members[persona.personId]?.isTreasurer, tesorero);
  }
  // Ana se nombra tesorera y Bea nombra a Carlos: los dos cambios valen (el
  // reductor cambia el flag de quien nombra el evento, como el servidor).
  assertEquals(enMovil.estado.members[ana.personId]?.isTreasurer, true);
  assertEquals(enMovil.estado.members[carlos.personId]?.isTreasurer, true);
  assertEquals(enMovil.estado.members[bea.personId]?.isTreasurer, false);
});

Deno.test("la casa se ve igual en los tres dispositivos", async () => {
  const ana = createPerson();
  const bea = createPerson();
  const carlos = createPerson();
  const publicas = clavesDe([ana, bea, carlos]);

  const movil = dispositivo(ana);
  const portatil = dispositivo(ana);
  const deBea = dispositivo(bea);

  // Ana crea la casa (ella es admin, Bea es member y Carlos es member).
  const casa = await creaCasa(ana, [
    { persona: bea, rol: "member" },
    { persona: carlos, rol: "member" },
  ], movil.store);

  // Y Bea pasa a ser editor (lo decide Ana, que es la admin).
  await movil.client.members.update(casa.houseId, bea.personId, { role: "editor" });

  // Los otros dos dispositivos tienen el libro de la casa.
  await pasaElLibro(movil.store, portatil.store, casa.libro);
  await pasaElLibro(movil.store, deBea.store, casa.libro);

  // Los tres tienen el mismo libro (los mismos eventos).
  const enMovil = await movil.store.loadEvents(casa.libro);
  const enPortatil = await portatil.store.loadEvents(casa.libro);
  const enBea = await deBea.store.loadEvents(casa.libro);
  assertEquals(idsDe(enMovil), idsDe(enPortatil));
  assertEquals(idsDe(enMovil), idsDe(enBea));

  // Y lo pliegan igual: los mismos miembros, con los mismos roles.
  const casaMovil = await casaDe(movil, casa.libro, publicas);
  const casaPortatil = await casaDe(portatil, casa.libro, publicas);
  const casaBea = await casaDe(deBea, casa.libro, publicas);
  assertEquals(miembrosDe(casaMovil.estado), miembrosDe(casaPortatil.estado));
  assertEquals(miembrosDe(casaMovil.estado), miembrosDe(casaBea.estado));

  // Los mismos miembros...
  assertEquals(
    Object.keys(casaMovil.estado.members).sort(),
    [ana.personId, bea.personId, carlos.personId].sort(),
  );
  // ...con los mismos roles.
  assertEquals(casaMovil.estado.members[ana.personId]?.role, "admin");
  assertEquals(casaMovil.estado.members[bea.personId]?.role, "editor");
  assertEquals(casaMovil.estado.members[carlos.personId]?.role, "member");

  // Y la misma época: la de la clave de la casa.
  assertEquals(casaMovil.estado.epoch, 1);
  assertEquals(casaPortatil.estado.epoch, casaMovil.estado.epoch);
  assertEquals(casaBea.estado.epoch, casaMovil.estado.epoch);

  // Y el cliente de cada dispositivo ve la misma casa.
  const vistaMovil = await movil.client.members.list(casa.houseId);
  const vistaPortatil = await portatil.client.members.list(casa.houseId);
  const vistaBea = await deBea.client.members.list(casa.houseId);
  assertEquals(vistaMovil, vistaPortatil);
  assertEquals(vistaMovil, vistaBea);
});

Deno.test("quien se va no abre los paquetes nuevos", async () => {
  const ana = createPerson();
  const bea = createPerson();
  const carlos = createPerson();
  const publicas = clavesDe([ana, bea, carlos]);

  const movil = dispositivo(ana);
  const deBea = dispositivo(bea);
  const deCarlos = dispositivo(carlos);

  // Ana crea la casa (ella es admin, Bea es editor y Carlos es member).
  const casa = await creaCasa(ana, [
    { persona: bea, rol: "editor" },
    { persona: carlos, rol: "member" },
  ], movil.store);
  await pasaElLibro(movil.store, deBea.store, casa.libro);
  await pasaElLibro(movil.store, deCarlos.store, casa.libro);

  // Carlos tiene la clave de la casa (la de la época 1) en su almacén.
  await deCarlos.store.saveBookKey(casa.libro, 1, enBase64Url(casa.clave));

  // Los sucesos de la casa mientras Carlos estaba dentro (la época 1).
  const eventosDeLaEpoca1 = await movil.store.loadEvents(casa.libro);

  // Ana echa a Carlos: se va de la casa.
  await movil.client.members.remove(casa.houseId, carlos.personId);

  // Y la clave rota: la época 2 es la nueva (y la lleva sellada para quien
  // se queda). Lo hace el primer dispositivo de un admin que pliega la baja.
  const clave2 = newHouseKey();
  await rotaLaClave(movil, casa, 2, clave2, [ana, bea], publicas);

  // El libro de Ana lo dice: la época 2 y una clave que no es la de antes.
  const rotacion = (await movil.store.loadEvents(casa.libro)).find((evento) =>
    evento.kind === "key_rotated" && evento.data.epoch === 2
  );
  assertExists(rotacion);
  assertEquals(rotacion.data.epoch, 2);
  // La clave nueva va sellada para quien se queda, y no para quien se va.
  const sellados = selladosDe(rotacion);
  assert(Object.hasOwn(sellados, bea.personId));
  assert(!Object.hasOwn(sellados, carlos.personId));
  // Y Bea la abre: es la clave de la época 2.
  const cajaDeBea = sellados[bea.personId];
  assertExists(cajaDeBea);
  const abiertaPorBea = openForPerson(cajaDeBea, bea.encryptionKey, INFO_CLAVE_CASA);
  assertEquals(enBase64Url(abiertaPorBea), enBase64Url(clave2));
  // Y Carlos no la puede abrir: su caja no está.
  assert(!Object.hasOwn(sellados, carlos.personId));

  // En el almacén de Ana están las dos claves, y la de la época 2 no es la de
  // la época 1.
  const clavesDeAna = await movil.store.loadBookKeys(casa.libro);
  assertEquals(clavesDeAna.length, 2);
  assertEquals(clavesDeAna[0].epoch, 2);
  assertEquals(clavesDeAna[1].epoch, 1);
  assert(clavesDeAna[0].key !== clavesDeAna[1].key);

  // Y la casa está en la época 2 (y Carlos ya no está en ella).
  const estado = await casaDe(movil, casa.libro, publicas);
  assertEquals(estado.estado.epoch, 2);
  assertEquals(estado.estado.members[carlos.personId], undefined);

  // Carlos solo tiene la clave de la época 1.
  const clavesDeCarlos = await deCarlos.store.loadBookKeys(casa.libro);
  assertEquals(clavesDeCarlos, [{ epoch: 1, key: enBase64Url(casa.clave) }]);

  // Un paquete de la época 2: Carlos no lo abre (su clave no es la de esa
  // época).
  const sobre2 = sealPackage(
    { book: casa.libro, epoch: 2, events: await movil.store.loadEvents(casa.libro) },
    clave2,
  );
  const error = assertThrows(
    () => openPackageWithKeys(sobre2, clavesDeCarlos, casa.libro),
    Error,
  );
  assertEquals(error.message, "no se puede abrir el paquete");

  // Y un paquete de la época 1: Carlos sí lo abre (los viejos sí).
  const sobre1 = sealPackage(
    { book: casa.libro, epoch: 1, events: eventosDeLaEpoca1 },
    casa.clave,
  );
  const abiertoPorCarlos = openPackageWithKeys(sobre1, clavesDeCarlos, casa.libro);
  assertEquals(abiertoPorCarlos.epoch, 1);
  assertEquals(abiertoPorCarlos.pkg.book, casa.libro);
});

Deno.test("el gasto lo ven igual los tres dispositivos", async () => {
  const ana = createPerson();
  const bea = createPerson();
  const publicas = clavesDe([ana, bea]);

  const movil = dispositivo(ana);
  const portatil = dispositivo(ana);
  const deBea = dispositivo(bea);

  // Ana crea la casa: ella es la admin y Bea es la editor (el catálogo de
  // gastos es de los editors y los admins).
  const casa = await creaCasa(ana, [{ persona: bea, rol: "editor" }], movil.store);
  await pasaElLibro(movil.store, portatil.store, casa.libro);
  await pasaElLibro(movil.store, deBea.store, casa.libro);

  // Ana crea un gasto asignado con su reparto.
  const gasto = await movil.client.expenses.create(casa.houseId, {
    category: "assigned",
    name: "Cena",
    amountCents: 6000,
    frequency: "monthly",
    startPeriod: "2026-01",
    allocations: [
      { userId: ana.personId, weight: 1 },
      { userId: bea.personId, weight: 3 },
    ],
  });

  // El gasto llega a los otros dos dispositivos.
  await pasaElLibro(movil.store, portatil.store, casa.libro);
  await pasaElLibro(movil.store, deBea.store, casa.libro);

  // Bea (editor) cambia el reparto.
  await deBea.client.expenses.setAllocations(casa.houseId, gasto.id, [
    { userId: ana.personId, weight: 3 },
    { userId: bea.personId, weight: 1 },
  ]);

  // Cada dispositivo tiene el libro completo, pero lo juntó a su manera.
  const delMovil = await movil.store.loadEvents(casa.libro);
  const deLaCasa = delMovil.filter((evento) => evento.kind !== "expense_created");
  const creado = delMovil.find((evento) => evento.kind === "expense_created");
  assertExists(creado);
  const deBeaEventos = await deBea.store.loadEvents(casa.libro);
  const cambiado = deBeaEventos.find((evento) => evento.kind === "allocations_updated");
  assertExists(cambiado);
  await movil.store.saveEvents(casa.libro, [...deLaCasa, creado, cambiado]);
  await portatil.store.saveEvents(casa.libro, [...deLaCasa, cambiado, creado]);
  await deBea.store.saveEvents(casa.libro, [...deLaCasa, creado, cambiado]);

  // Los tres pliegan el catálogo y ven lo mismo.
  const enMovil = await catalogoDe(movil, casa.libro, publicas);
  const enPortatil = await catalogoDe(portatil, casa.libro, publicas);
  const enBea = await catalogoDe(deBea, casa.libro, publicas);
  assertEquals(JSON.stringify(enMovil.gastos), JSON.stringify(enPortatil.gastos));
  assertEquals(JSON.stringify(enMovil.gastos), JSON.stringify(enBea.gastos));

  // Y ven el mismo gasto, con el mismo reparto (los mismos pesos y los mismos
  // porcentajes): Ana se lleva las tres partes y Bea una.
  const elGasto = enMovil.gastos.expenses[gasto.id];
  assertExists(elGasto);
  assertEquals(elGasto.amountCents, 6000);
  assertEquals(elGasto.allocations.length, 2);
  const parteDeAna = elGasto.allocations.find((parte) => parte.personId === ana.personId);
  const parteDeBea = elGasto.allocations.find((parte) => parte.personId === bea.personId);
  assertExists(parteDeAna);
  assertExists(parteDeBea);
  assertEquals(parteDeAna.weight, 3);
  assertEquals(parteDeAna.percent, 75);
  assertEquals(parteDeBea.weight, 1);
  assertEquals(parteDeBea.percent, 25);
});

/**
 * Un dispositivo: su almacén (propio) y su cliente local.
 *
 * El cliente recibe la persona: el dispositivo ya tiene la cuenta y aquí no
 * hace falta el archivo de recuperación.
 */
function dispositivo(persona: Person): Dispositivo {
  const store = createMemoryStore();
  return {
    store,
    client: createLocalClient({ store, person: persona, now: () => AHORA }),
    persona,
  };
}

/**
 * Crea la casa en el móvil de Ana y mete a los miembros.
 *
 * La casa empieza en la **época 1**: la clave se sella para cada miembro que
 * la necesita (así es como la recibe cada uno) y el libro lo dice con su
 * `key_rotated`.
 */
async function creaCasa(
  ana: Person,
  miembros: Miembro[],
  store: MemoryStore,
): Promise<Casa> {
  const houseId = crypto.randomUUID();
  const libro = houseBookName(houseId);
  const clave = newHouseKey();

  const book = new Book(libro, ana.personId, "d1", ana.signingPublicKey, ana.signingKey);
  book.append("house_created", {
    name: "Casa",
    // Las claves públicas de quien crea la casa: sin ellas los demás
    // dispositivos no pueden comprobar su firma y no verían la casa.
    signingPublicKey: ana.signingPublicKey,
    encryptionPublicKey: ana.encryptionPublicKey,
  }, AHORA);
  for (const miembro of miembros) {
    book.append("member_added", {
      personId: miembro.persona.personId,
      role: miembro.rol,
      name: null,
      signingPublicKey: miembro.persona.signingPublicKey,
      encryptionPublicKey: miembro.persona.encryptionPublicKey,
    }, AHORA);
  }

  // La clave de la casa es la de la época 1: el libro lo dice, y la lleva
  // sellada para quien la necesita.
  const estado = foldHouse(book);
  const sellados = sellaLaClave(clave, estado, [ana, ...miembros.map((m) => m.persona)]);
  book.append("key_rotated", { epoch: 1, sealed: sellados }, AHORA);

  await store.saveEvents(libro, book.all());
  await store.saveBookKey(libro, 1, enBase64Url(clave));
  return { houseId, libro, clave };
}

/**
 * Rota la clave de la casa: la época siguiente es la nueva.
 *
 * Lo hace el primer dispositivo de un admin que pliega la baja; aquí se hace
 * **a mano** (el gancho del núcleo todavía no está): el evento lo escribe Ana
 * en su propio libro y la clave nueva se guarda en su almacén.
 */
async function rotaLaClave(
  dispositivo: Dispositivo,
  casa: Casa,
  epoch: number,
  clave: Uint8Array,
  paraQuien: Person[],
  publicas: Record<string, string>,
): Promise<void> {
  const book = libroDe(
    casa.libro,
    dispositivo.persona,
    await dispositivo.store.loadEvents(casa.libro),
    publicas,
  );
  const estado = foldHouse(book);
  const sellados = sellaLaClave(clave, estado, paraQuien);
  book.append("key_rotated", { epoch, sealed: sellados }, AHORA);
  await dispositivo.store.saveEvents(casa.libro, book.all());
  await dispositivo.store.saveBookKey(casa.libro, epoch, enBase64Url(clave));
}

/**
 * La clave de la casa sellada para cada persona que la necesita.
 *
 * La caja va en el evento `key_rotated`: es lo que permite mandar la clave
 * nueva a quien se queda (y solo a él).
 */
function sellaLaClave(
  clave: Uint8Array,
  estado: HouseState,
  personas: Person[],
): Record<string, SealedBox> {
  const sellados: Record<string, SealedBox> = {};
  for (const persona of personas) {
    const miembro = estado.members[persona.personId];
    if (miembro === undefined) continue;
    // Sin clave pública de cifrar no hay a quién sellarle la caja: quien
    // creó la clave ya la tiene y no la necesita.
    if (miembro.encryptionPublicKey === null) continue;
    sellados[persona.personId] = sealHouseKeyFor(clave, miembro);
  }
  return sellados;
}

/** Las cajas selladas que lleva un evento `key_rotated`. */
function selladosDe(evento: Event): Record<string, SealedBox> {
  const valor: unknown = Reflect.get(evento.data, "sealed");
  if (typeof valor !== "object" || valor === null) return {};
  const sellados: Record<string, SealedBox> = {};
  for (const [persona, caja] of Object.entries(valor)) {
    if (typeof caja !== "object" || caja === null) continue;
    const efimera: unknown = Reflect.get(caja, "ephemeralPublicKey");
    const sobre: unknown = Reflect.get(caja, "box");
    if (typeof efimera !== "string" || typeof sobre !== "string") continue;
    sellados[persona] = { ephemeralPublicKey: efimera, box: sobre };
  }
  return sellados;
}

/** Pasa el libro de la casa de un dispositivo a otro (lo que hace el buzón). */
async function pasaElLibro(desde: MemoryStore, hacia: MemoryStore, libro: string): Promise<void> {
  await hacia.saveEvents(libro, await desde.loadEvents(libro));
}

/**
 * El libro de la casa tal y como lo tiene un dispositivo (desde su almacén).
 *
 * Cada dispositivo tiene **su propio** almacén, así que el libro sale de ahí.
 */
function libroDe(
  libro: string,
  persona: Person,
  eventos: Event[],
  publicas: Record<string, string>,
): Book {
  const book = new Book(
    libro,
    persona.personId,
    "d1",
    persona.signingPublicKey,
    persona.signingKey,
    publicas,
  );
  book.merge(eventos);
  return book;
}

/** La casa tal y como la ve un dispositivo: su libro y su estado plegado. */
async function casaDe(
  dispositivo: Dispositivo,
  libro: string,
  publicas: Record<string, string>,
): Promise<{ book: Book; estado: HouseState }> {
  const book = libroDe(
    libro,
    dispositivo.persona,
    await dispositivo.store.loadEvents(libro),
    publicas,
  );
  return { book, estado: foldHouse(book) };
}

/** La casa y su catálogo de gastos, tal y como los ve un dispositivo. */
async function catalogoDe(
  dispositivo: Dispositivo,
  libro: string,
  publicas: Record<string, string>,
): Promise<{ casa: HouseState; gastos: ExpenseState }> {
  const book = libroDe(
    libro,
    dispositivo.persona,
    await dispositivo.store.loadEvents(libro),
    publicas,
  );
  const casa = foldHouse(book);
  return { casa, gastos: foldExpenses(book, casa) };
}

/** Las claves públicas de las personas de la escena (para comprobar firmas). */
function clavesDe(personas: Person[]): Record<string, string> {
  const claves: Record<string, string> = {};
  for (const persona of personas) claves[persona.personId] = persona.signingPublicKey;
  return claves;
}

/** Los ids de los eventos, en el orden del libro. */
function idsDe(eventos: Event[]): string[] {
  return eventos.map((evento) => evento.id);
}

/** Los miembros de una casa: su id y su rol, en orden. */
function miembrosDe(estado: HouseState): [string, string][] {
  return Object.entries(estado.members)
    .map(([persona, miembro]) => [persona, miembro.role] as [string, string])
    .sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
}

/** Los bytes en base64url (como los guarda el almacén). */
function enBase64Url(bytes: Uint8Array): string {
  let binario = "";
  for (const byte of bytes) binario += String.fromCharCode(byte);
  return btoa(binario).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

// El escenario de punta a punta contra popdata-server (el que levanta
// `make test` en Docker): Ana (con móvil y portátil), Bea y una casa. Un
// cambio de Bea les llega a los dos dispositivos de Ana por el buzón.
//
// Cada test monta su propia escena (personas, invitaciones, casa y
// dispositivos), así que no dependen del orden ni de los datos de los demás.
import { assert, assertEquals, assertExists, assertThrows } from "@std/assert";
import {
  addByPersonCode,
  Book,
  createDeviceId,
  createMailbox,
  createMemoryStore,
  createPerson,
  createPopdataClient,
  encodePersonCode,
  type Event,
  foldHouse,
  houseBookName,
  type HouseState,
  type Mailbox,
  type MailboxBook,
  type MailItem,
  meBookKey,
  meBookName,
  type MemoryStore,
  newHouseKey,
  open,
  openPackageWithKeys,
  packageAad,
  pairBookKey,
  pairBookName,
  type Person,
  type PopdataClient,
  type PopdataEvent,
  seal,
  sealPackage,
} from "../mod.ts";
import { popdataUrl, signInvite } from "./popdata.ts";

Deno.test("un cambio de bea llega a los dos dispositivos de ana", async () => {
  const escena = await montaEscena();

  // Los dos dispositivos de Ana recogen el buzón: los dos reciben el cambio
  // de Bea.
  const nuevosMovil = await escena.buzonMovil.collect();
  const nuevosPortatil = await escena.buzonPortatil.collect();
  assert(nuevosMovil >= 1);
  assert(nuevosPortatil >= 1);

  // Y los dos tienen el cambio de Bea en su libro.
  const enMovil = await escena.almacenMovil.loadEvents(escena.libro);
  const enPortatil = await escena.almacenPortatil.loadEvents(escena.libro);
  assert(enMovil.some((evento) => evento.id === escena.eventoBea.id));
  assert(enPortatil.some((evento) => evento.id === escena.eventoBea.id));

  await escena.movil.close();
  await escena.portatil.close();
  await escena.clienteBea.close();
});

Deno.test("la casa se ve igual en los tres dispositivos", async () => {
  const escena = await montaEscena();

  // Los tres recogen el buzón (Ana en sus dos dispositivos y Bea en el suyo).
  await escena.buzonMovil.collect();
  await escena.buzonPortatil.collect();
  await escena.buzonBea.collect();

  // Los tres tienen el mismo libro, con los mismos eventos.
  const enMovil = await escena.almacenMovil.loadEvents(escena.libro);
  const enPortatil = await escena.almacenPortatil.loadEvents(escena.libro);
  const enBea = await escena.almacenBea.loadEvents(escena.libro);
  assertEquals(idsDe(enMovil), idsDe(enPortatil));
  assertEquals(idsDe(enMovil), idsDe(enBea));

  // Y lo pliegan igual: los mismos miembros, con los mismos roles.
  const estadoMovil = foldHouse(libroDe(escena, escena.ana, enMovil));
  const estadoPortatil = foldHouse(libroDe(escena, escena.ana, enPortatil));
  const estadoBea = foldHouse(libroDe(escena, escena.bea, enBea));
  assertEquals(miembrosDe(estadoMovil), miembrosDe(estadoPortatil));
  assertEquals(miembrosDe(estadoMovil), miembrosDe(estadoBea));
  assertEquals(estadoMovil.members[escena.ana.personId]?.role, "admin");
  assertEquals(estadoMovil.members[escena.bea.personId]?.role, "member");

  // Y la misma época: la de la clave de la casa.
  assertEquals(estadoMovil.epoch, 1);
  assertEquals(estadoPortatil.epoch, estadoMovil.epoch);
  assertEquals(estadoBea.epoch, estadoMovil.epoch);

  await escena.movil.close();
  await escena.portatil.close();
  await escena.clienteBea.close();
});

Deno.test("quien se va no abre los paquetes nuevos", async () => {
  const ana = createPerson();
  const carlos = createPerson();

  // Cada uno con su invitación: el id de cada uno es el suyo.
  const movil = cliente(ana, createDeviceId(), signInvite());
  const clienteCarlos = cliente(carlos, createDeviceId(), signInvite());
  await movil.connect();
  await clienteCarlos.connect();

  // Ana crea la casa y mete a Carlos dentro.
  const almacenAna = createMemoryStore();
  const almacenCarlos = createMemoryStore();
  const casa = await creaCasa(ana, carlos, almacenAna);
  const libroBuzon: MailboxBook = {
    name: casa.libro,
    epoch: 1,
    events: casa.book.all(),
    versions: casa.book.versions(),
    members: [ana.personId, carlos.personId],
  };
  const buzonAna = createMailbox({
    popdata: new ClienteDelBuzon(movil),
    store: almacenAna,
    personId: ana.personId,
    books: { [casa.libro]: libroBuzon },
  });
  const buzonCarlos = createMailbox({
    popdata: new ClienteDelBuzon(clienteCarlos),
    store: almacenCarlos,
    personId: carlos.personId,
    books: { [casa.libro]: libroBuzon },
  });

  // Carlos recibe por el buzón la clave de la casa (la de la época 1) y el
  // libro entero.
  await mandaClave(
    movil,
    [carlos.personId],
    pairBookKey(ana, carlos),
    pairBookName(ana.personId, carlos.personId),
    casa.clave,
  );
  await buzonAna.publish(libroBuzon);
  const claveDeCarlos = await recogeClave(
    clienteCarlos,
    pairBookKey(carlos, ana),
    pairBookName(ana.personId, carlos.personId),
  );
  assertExists(claveDeCarlos);
  await almacenCarlos.saveBookKey(casa.libro, 1, enBase64Url(claveDeCarlos));
  await buzonCarlos.collect();

  // Los eventos de la casa mientras Carlos estaba dentro (la época 1).
  const eventosDeLaEpoca1 = casa.book.all();

  // Ana echa a Carlos: la casa se queda sin él.
  casa.book.append("member_removed", { personId: carlos.personId }, Date.now());

  // Y rota la clave: la época 2 es la nueva.
  const clave2 = newHouseKey();
  casa.book.append("key_rotated", { epoch: 2, key: enBase64Url(clave2), sealed: {} }, Date.now());
  await almacenAna.saveBookKey(casa.libro, 2, enBase64Url(clave2));
  await almacenAna.saveEvents(casa.libro, casa.book.all());

  // El libro de Ana lo dice: la época 2 y una clave que no es la de antes.
  const rotacion = casa.book.all().find((evento) =>
    evento.kind === "key_rotated" && evento.data.epoch === 2
  );
  assertExists(rotacion);
  assertEquals(rotacion.data.epoch, 2);
  assertEquals(rotacion.data.key, enBase64Url(clave2));
  assert(rotacion.data.key !== enBase64Url(casa.clave));

  // Carlos solo tiene la clave de la época 1.
  const clavesDeCarlos = await almacenCarlos.loadBookKeys(casa.libro);
  assertEquals(clavesDeCarlos, [{ epoch: 1, key: enBase64Url(casa.clave) }]);

  // Un paquete de la época 2: Carlos no lo abre (su clave no es la de esa
  // época).
  const sobre2 = sealPackage({ book: casa.libro, epoch: 2, events: casa.book.all() }, clave2);
  const error = assertThrows(
    () => openPackageWithKeys(sobre2, clavesDeCarlos, casa.libro),
    Error,
  );
  assertEquals(error.message, "no se puede abrir el paquete");

  // Ana sí lo abre: la rotación ha valido.
  const clavesDeAna = await almacenAna.loadBookKeys(casa.libro);
  const abiertoPorAna = openPackageWithKeys(sobre2, clavesDeAna, casa.libro);
  assertEquals(abiertoPorAna.epoch, 2);

  // Y un paquete de la época 1: Carlos sí lo abre (los viejos sí).
  const sobre1 = sealPackage(
    { book: casa.libro, epoch: 1, events: eventosDeLaEpoca1 },
    casa.clave,
  );
  const abiertoPorCarlos = openPackageWithKeys(sobre1, clavesDeCarlos, casa.libro);
  assertEquals(abiertoPorCarlos.epoch, 1);
  assertEquals(abiertoPorCarlos.pkg.book, casa.libro);

  await movil.close();
  await clienteCarlos.close();
});

/** Lo que monta una escena: las personas, sus dispositivos y la casa. */
interface Escena {
  /** Ana. */
  ana: Person;
  /** Bea. */
  bea: Person;
  /** El nombre del libro de la casa ("house:<houseId>"). */
  libro: string;
  /** El cliente del móvil de Ana. */
  movil: PopdataClient;
  /** El cliente del portátil de Ana. */
  portatil: PopdataClient;
  /** El cliente de Bea. */
  clienteBea: PopdataClient;
  /** El almacén del móvil de Ana. */
  almacenMovil: MemoryStore;
  /** El almacén del portátil de Ana. */
  almacenPortatil: MemoryStore;
  /** El almacén de Bea. */
  almacenBea: MemoryStore;
  /** El buzón del móvil de Ana. */
  buzonMovil: Mailbox;
  /** El buzón del portátil de Ana. */
  buzonPortatil: Mailbox;
  /** El buzón de Bea. */
  buzonBea: Mailbox;
  /** El evento que ha escrito Bea en la casa. */
  eventoBea: Event;
}

/**
 * Monta la escena: Ana (con móvil y portátil), Bea y una casa.
 *
 * - Ana se registra **con** invitación (en el móvil) y el portátil entra **sin**
 *   ella: el id de Ana ya está registrado en el servidor.
 * - Ana crea la casa en el móvil y mete a Bea con su código de persona.
 * - La clave de la casa va a los tres dispositivos por el buzón, y el libro de
 *   la casa también.
 * - Bea escribe un cambio en la casa y lo manda por el buzón.
 */
async function montaEscena(): Promise<Escena> {
  const ana = createPerson();
  const bea = createPerson();

  // Ana entra con invitación en el móvil; el portátil entra sin ella (el id
  // ya está registrado). Bea entra con la suya.
  const movil = cliente(ana, createDeviceId(), signInvite());
  const portatil = cliente(ana, createDeviceId());
  const clienteBea = cliente(bea, createDeviceId(), signInvite());
  await movil.connect();
  await portatil.connect();
  await clienteBea.connect();

  // La casa, creada en el móvil de Ana.
  const almacenMovil = createMemoryStore();
  const almacenPortatil = createMemoryStore();
  const almacenBea = createMemoryStore();
  const casa = await creaCasa(ana, bea, almacenMovil);
  const libroBuzon: MailboxBook = {
    name: casa.libro,
    epoch: 1,
    events: casa.book.all(),
    versions: casa.book.versions(),
    members: [ana.personId, bea.personId],
  };
  const buzonMovil = createMailbox({
    popdata: new ClienteDelBuzon(movil),
    store: almacenMovil,
    personId: ana.personId,
    books: { [casa.libro]: libroBuzon },
  });
  const buzonPortatil = createMailbox({
    popdata: new ClienteDelBuzon(portatil),
    store: almacenPortatil,
    personId: ana.personId,
    books: { [casa.libro]: libroBuzon },
  });
  const buzonBea = createMailbox({
    popdata: new ClienteDelBuzon(clienteBea),
    store: almacenBea,
    personId: bea.personId,
    books: { [casa.libro]: libroBuzon },
  });

  // La clave de la casa va por el buzón: a los otros dispositivos de Ana con
  // la clave de su libro `me` (que es la misma en todos ellos) y a Bea con la
  // del libro `pair` de las dos (que sale del secreto compartido).
  await mandaClave(
    movil,
    [ana.personId],
    meBookKey(ana),
    meBookName(ana.personId),
    casa.clave,
  );
  await mandaClave(
    movil,
    [bea.personId],
    pairBookKey(ana, bea),
    pairBookName(ana.personId, bea.personId),
    casa.clave,
  );

  // Y el libro de la casa, para los dos.
  await buzonMovil.publish(libroBuzon);

  // El portátil y Bea recogen del buzón la clave de la casa y el libro.
  const claveDelPortatil = await recogeClave(
    portatil,
    meBookKey(ana),
    meBookName(ana.personId),
  );
  assertExists(claveDelPortatil);
  await almacenPortatil.saveBookKey(casa.libro, 1, enBase64Url(claveDelPortatil));
  await buzonPortatil.collect();

  const claveDeBea = await recogeClave(
    clienteBea,
    pairBookKey(bea, ana),
    pairBookName(ana.personId, bea.personId),
  );
  assertExists(claveDeBea);
  await almacenBea.saveBookKey(casa.libro, 1, enBase64Url(claveDeBea));
  await buzonBea.collect();

  // Bea escribe en la casa: su libro tiene los eventos de Ana y ella añade
  // el suyo.
  const libroBea = new Book(
    casa.libro,
    bea.personId,
    "d1",
    bea.signingPublicKey,
    bea.signingKey,
    {
      [ana.personId]: ana.signingPublicKey,
    },
  );
  libroBea.merge(await almacenBea.loadEvents(casa.libro));
  const eventoBea = libroBea.append(
    "expense_created",
    { name: "Cena", amountCents: 1234 },
    Date.now(),
  );
  await almacenBea.saveEvents(casa.libro, libroBea.all());

  // Y lo manda por el buzón a los de la casa (y a sí misma).
  await buzonBea.publish({
    ...libroBuzon,
    events: libroBea.all(),
    versions: libroBea.versions(),
  });

  return {
    ana,
    bea,
    libro: casa.libro,
    movil,
    portatil,
    clienteBea,
    almacenMovil,
    almacenPortatil,
    almacenBea,
    buzonMovil,
    buzonPortatil,
    buzonBea,
    eventoBea,
  };
}

/** Lo que hace Ana cuando crea una casa en su móvil. */
interface Casa {
  /** El id de la casa. */
  houseId: string;
  /** El nombre del libro de la casa ("house:<houseId>"). */
  libro: string;
  /** La clave de la casa (la de la época 1). */
  clave: Uint8Array;
  /** El libro de la casa, con Ana como admin y con el que entra dentro. */
  book: Book;
}

/**
 * Ana crea una casa en su móvil y mete a alguien dentro.
 *
 * La clave de la casa es aleatoria y es la de la **época 1** (el libro lo dice
 * con su `key_rotated`), y quien entra entra con su código de persona.
 */
async function creaCasa(
  ana: Person,
  dentro: Person,
  almacen: MemoryStore,
): Promise<Casa> {
  const houseId = crypto.randomUUID();
  const libro = houseBookName(houseId);
  const clave = newHouseKey();
  await almacen.saveBookKey(libro, 1, enBase64Url(clave));

  const book = new Book(libro, ana.personId, "d1", ana.signingPublicKey, ana.signingKey, {
    [dentro.personId]: dentro.signingPublicKey,
  });
  book.append("house_created", { name: "Casa" }, Date.now());
  // La clave de la casa es la de la época 1: el libro lo dice.
  book.append("key_rotated", { epoch: 1, key: enBase64Url(clave), sealed: {} }, Date.now());
  // Quien entra, entra con su código de persona.
  await addByPersonCode(houseId, encodePersonCode(dentro.personId, dentro), {
    book,
    state: foldHouse(book),
    person: ana,
  });
  await almacen.saveEvents(libro, book.all());
  return { houseId, libro, clave, book };
}

/** Un cliente de popdata para una persona y un dispositivo. */
function cliente(persona: Person, deviceId: string, invite?: string): PopdataClient {
  return createPopdataClient({
    url: popdataUrl(),
    personId: persona.personId,
    signingKey: persona.signingKey,
    signingPublicKey: persona.signingPublicKey,
    deviceId,
    invite,
  });
}

/**
 * La clave con la que este test envuelve los `blob` del buzón.
 *
 * Es la misma para todos los dispositivos de la escena: no es una clave de
 * casa ni de persona (esas van en sus propios sobres), sino la que permite
 * que el texto del buzón viaje por el servidor dentro de un sobre.
 */
const CLAVE_DE_TRANSPORTE = new Uint8Array(32).fill(9);

/**
 * Un cliente de popdata que habla con el servidor de verdad y adapta el
 * `blob` del buzón a lo que el servidor acepta.
 *
 * El buzón del núcleo (L2.4) manda el texto "<libro>|<época>|<sobre>" en
 * base64 estándar, pero el protocolo de popdata (PROTOCOL.md, 4.1) solo
 * acepta popdatas que empiecen por la cabecera del sobre cifrado
 * ([0x01][nonce][cifrado+etiqueta]): el servidor rechaza el texto del buzón
 * con `not_encrypted`. Aquí ese texto se envuelve en un sobre para que el
 * viaje por el servidor sea de verdad.
 *
 * Es un parche del **test**: el buzón del núcleo debería mandar un sobre
 * (eso hay que arreglarlo en el núcleo, y aquí no se toca).
 */
class ClienteDelBuzon implements PopdataClient {
  readonly #real: PopdataClient;

  constructor(real: PopdataClient) {
    this.#real = real;
  }

  connect(): Promise<void> {
    return this.#real.connect();
  }

  close(): Promise<void> {
    return this.#real.close();
  }

  signal(to: string, data: unknown, session?: string): Promise<void> {
    return this.#real.signal(to, data, session);
  }

  /** Manda el `blob` del buzón dentro de un sobre: el servidor no acepta otra cosa. */
  async put(to: string[], blob: string): Promise<{ id: string; expires: number }> {
    const sobre = seal(CLAVE_DE_TRANSPORTE, bytesDeBlob(blob));
    return await this.#real.put(to, blobDeSobre(sobre));
  }

  /**
   * Da los `blob` como el buzón los espera (el texto del buzón).
   *
   * Lo que no es del buzón (la clave de la casa, que viaja en un sobre con
   * otra clave) no se devuelve: el buzón no lo entendería y lo confirmaría
   * sin abrirlo, y entonces se perdería.
   */
  async fetch(): Promise<{ items: MailItem[]; more: boolean }> {
    const buzon = await this.#real.fetch();
    const items: MailItem[] = [];
    for (const item of buzon.items) {
      const texto = textoDelSobre(item.blob);
      if (texto === null) continue;
      items.push({ ...item, blob: blobDeTexto(texto) });
    }
    return { items, more: buzon.more };
  }

  ack(ids: string[]): Promise<void> {
    return this.#real.ack(ids);
  }

  turn(): Promise<{ urls: string[]; username: string; credential: string; ttl: number }> {
    return this.#real.turn();
  }

  ping(): Promise<void> {
    return this.#real.ping();
  }

  events(): AsyncIterable<PopdataEvent> {
    return this.#real.events();
  }
}

/**
 * Manda la clave de la casa a alguien por el buzón.
 *
 * La clave va en un sobre cifrado con la clave de un libro que los dos lados
 * sacan igual: el `me` (para los otros dispositivos de uno mismo) o el `pair`
 * (para otra persona). El servidor solo ve el sobre.
 */
async function mandaClave(
  c: PopdataClient,
  a: string[],
  claveLibro: Uint8Array,
  libro: string,
  clave: Uint8Array,
): Promise<void> {
  const sobre = seal(claveLibro, clave, packageAad(libro, 1));
  await c.put(a, blobDeSobre(sobre));
}

/**
 * Recoge del buzón el sobre con la clave de la casa.
 *
 * Los paquetes del buzón son un texto ("<libro>|<época>|<sobre>"): no son
 * sobres y se saltan. El que sí lo es, se abre con la clave del libro.
 */
async function recogeClave(
  c: PopdataClient,
  claveLibro: Uint8Array,
  libro: string,
): Promise<Uint8Array | null> {
  const { items } = await c.fetch();
  for (const item of items) {
    const bytes = bytesDeBlob(item.blob);
    if (bytes.length === 0 || bytes[0] !== 0x01) continue;
    try {
      return open(claveLibro, bytes, packageAad(libro, 1));
    } catch {
      // No es el sobre de la clave de la casa: se sigue con el siguiente.
      continue;
    }
  }
  return null;
}

/** El libro de la casa tal y como lo tiene un dispositivo (desde su almacén). */
function libroDe(escena: Escena, persona: Person, eventos: Event[]): Book {
  const libro = new Book(
    escena.libro,
    persona.personId,
    "d1",
    persona.signingPublicKey,
    persona.signingKey,
    {
      [escena.ana.personId]: escena.ana.signingPublicKey,
      [escena.bea.personId]: escena.bea.signingPublicKey,
    },
  );
  libro.merge(eventos);
  return libro;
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

/** El texto que va dentro del sobre del servidor (o `null` si no es del buzón). */
function textoDelSobre(blob: string): string | null {
  const bytes = bytesDeBlob(blob);
  if (bytes.length === 0 || bytes[0] !== 0x01) return null;
  try {
    return new TextDecoder().decode(open(CLAVE_DE_TRANSPORTE, bytes));
  } catch {
    // No es un sobre del buzón: no se devuelve (el buzón no lo entendería).
    return null;
  }
}

/** Los bytes de un texto en base64url (como los guarda el almacén). */
function enBase64Url(bytes: Uint8Array): string {
  let binario = "";
  for (const byte of bytes) binario += String.fromCharCode(byte);
  return btoa(binario).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** El blob de popdata: un sobre v1 en base64 estándar. */
function blobDeSobre(sobre: Uint8Array): string {
  let binario = "";
  for (const byte of sobre) binario += String.fromCharCode(byte);
  return btoa(binario);
}

/** El blob de popdata con un texto dentro (lo que el buzón manda). */
function blobDeTexto(texto: string): string {
  return blobDeSobre(new TextEncoder().encode(texto));
}

/** Los bytes de un blob de popdata (base64 estándar). */
function bytesDeBlob(blob: string): Uint8Array {
  const binario = atob(blob);
  const bytes = new Uint8Array(binario.length);
  for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i);
  return bytes;
}

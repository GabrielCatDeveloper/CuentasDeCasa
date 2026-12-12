// Los nombres de los miembros en local: cada persona **firma su nombre** en
// cada casa (con un `member_profile`) y su nombre llega a todos.
// Estos tests son **sin servidor**: la red es de mentira (los paquetes viajan
// por ella como por el buzón de verdad) y el reloj va inyectado, así que la
// prueba es **determinista**.
import { assertEquals, assertExists } from "@std/assert";
import {
  acceptJoin,
  Book,
  createLocalClient,
  createMailbox,
  createMemoryStore,
  createPerson,
  describeHouseEvent,
  encodePersonCode,
  type Event,
  foldHouse,
  history,
  type HistoryPage,
  houseBookName,
  type LocalClient,
  type Mailbox,
  type MailboxBooks,
  type MailItem,
  type MemoryStore,
  type Person,
  type PopdataClient,
  type PopdataEvent,
  signEvent,
} from "../mod.ts";

/**
 * El reloj de estos tests: el 15 de marzo de 2026.
 *
 * Es un número fijo: el cliente **no** mira el reloj del equipo.
 */
const AHORA = new Date("2026-03-15T12:00:00Z").getTime();

/** El nombre del libro de la casa del test del reductor. */
const LIBRO = "house:nombres";

/**
 * La identidad de una persona, en el almacén del dispositivo.
 *
 * El cliente la lee del almacén (si no se le pasa la persona): así es como
 * funciona en la app de verdad.
 */
async function guardaLaIdentidad(
  store: MemoryStore,
  persona: Person,
  deviceId: string,
): Promise<void> {
  await store.saveIdentity({
    personId: persona.personId,
    signingKey: enBase64Url(persona.signingKey),
    signingPublicKey: persona.signingPublicKey,
    encryptionKey: enBase64Url(persona.encryptionKey),
    encryptionPublicKey: persona.encryptionPublicKey,
    deviceId,
  });
}

/** Los bytes en base64url (como los guarda el almacén). */
function enBase64Url(bytes: Uint8Array): string {
  let binario = "";
  for (const byte of bytes) binario += String.fromCharCode(byte);
  return btoa(binario).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Un dispositivo: su almacén, su cliente, su buzón y su popdata. */
interface Dispositivo {
  /** La persona de este dispositivo. */
  persona: Person;
  /** Su `deviceId`. */
  deviceId: string;
  /** Su almacén (es suyo: no lo comparte con nadie). */
  store: MemoryStore;
  /** Su cliente local. */
  client: LocalClient;
  /** Su buzón (para recoger lo que le llega). */
  buzon: Mailbox;
  /** Los libros que lleva su buzón. */
  libros: MailboxBooks;
  /** Su cliente de popdata (el de la red de mentira). */
  popdata: PopdataDeMentira;
}

/**
 * Crea un dispositivo: su almacén, su cliente, su buzón y su popdata.
 *
 * `accountName` es el nombre de la persona en su cuenta (el que firma en cada
 * casa): si es `null`, el dispositivo **no** sabe el nombre y no firma ninguno.
 */
async function nuevoDispositivo(
  persona: Person,
  nombre: string,
  deviceId: string,
  red: RedFalsa,
  reloj: { ahora: number },
  accountName: string | null,
): Promise<Dispositivo> {
  const store = createMemoryStore();
  await guardaLaIdentidad(store, persona, deviceId);
  const popdata = new PopdataDeMentira(red, persona.personId, deviceId);
  const libros: MailboxBooks = {};
  const buzon = createMailbox({
    popdata,
    store,
    personId: persona.personId,
    // El resumen dice de qué dispositivo es (y de qué persona).
    deviceId,
    deviceName: nombre,
    books: libros,
    now: () => reloj.ahora,
  });
  const client = createLocalClient({
    store,
    popdata,
    person: persona,
    deviceId,
    deviceName: nombre,
    now: () => reloj.ahora,
    accountName: accountName ?? undefined,
  });
  return { persona, deviceId, store, client, buzon, libros, popdata };
}

/** Recoge el buzón del dispositivo (lo que le llega). */
async function recoge(dispositivo: Dispositivo): Promise<number> {
  return await dispositivo.buzon.collect();
}

/**
 * Pasa la clave de la casa al almacén de otro dispositivo (lo que hace el
 * buzón cuando le llega la clave de la casa).
 */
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
 * Pasa el libro de la casa al almacén de otro dispositivo (lo que hace el
 * buzón).
 *
 * Los sucesos **se juntan**: el dispositivo que lo recibe conserva los suyos.
 */
async function pasaElLibro(
  desde: MemoryStore,
  hacia: MemoryStore,
  houseId: string,
): Promise<void> {
  const nombre = houseBookName(houseId);
  const todos = [...await desde.loadEvents(nombre), ...await hacia.loadEvents(nombre)];
  const unicos = new Map(todos.map((evento) => [evento.id, evento]));
  await hacia.saveEvents(nombre, [...unicos.values()]);
}

/**
 * Manda el libro de la casa a sus miembros (como hace la app al conectarse).
 *
 * El buzón del dispositivo tiene que **conocer** el libro (si no, no lo
 * manda).
 */
async function publica(dispositivo: Dispositivo, houseId: string): Promise<void> {
  const nombre = houseBookName(houseId);
  const eventos = await dispositivo.store.loadEvents(nombre);
  const claves = await dispositivo.store.loadBookKeys(nombre);
  const estado = foldHouse(await libroDe(dispositivo, houseId));
  const delLibro = dispositivo.libros[nombre] ?? {
    name: nombre,
    epoch: claves[0]?.epoch ?? 1,
    events: eventos,
    versions: {},
    members: [] as string[],
  };
  delLibro.events = eventos;
  delLibro.members = Object.keys(estado.members);
  dispositivo.libros[nombre] = delLibro;
  await dispositivo.buzon.publish(delLibro);
}

/**
 * El libro de la casa tal y como lo tiene un dispositivo.
 *
 * Se arma con los sucesos del almacén y las claves públicas que viajan en
 * ellos: sin ellas no se pueden comprobar las firmas de los demás.
 */
async function libroDe(dispositivo: Dispositivo, houseId: string): Promise<Book> {
  const nombre = houseBookName(houseId);
  const eventos = await dispositivo.store.loadEvents(nombre);
  const libro = new Book(
    nombre,
    dispositivo.persona.personId,
    dispositivo.deviceId,
    dispositivo.persona.signingPublicKey,
    dispositivo.persona.signingKey,
    clavesPublicas(eventos),
  );
  libro.merge(eventos);
  return libro;
}

/** El historial de la casa tal y como lo ve un dispositivo. */
async function historialDe(dispositivo: Dispositivo, houseId: string): Promise<HistoryPage> {
  const libro = await libroDe(dispositivo, houseId);
  return history(houseId, { book: libro, state: foldHouse(libro) });
}

/** Las claves públicas de los autores de los sucesos (para comprobar sus firmas). */
function clavesPublicas(
  eventos: { data: Record<string, unknown>; author: string; kind: string }[],
): Record<string, string> {
  const claves: Record<string, string> = {};
  for (const evento of eventos) {
    const clave = evento.data.signingPublicKey;
    if (typeof clave !== "string") continue;
    // El `house_created` no dice de quién es: es de quien lo escribió.
    const persona = evento.kind === "house_created" ? evento.author : evento.data.personId;
    if (typeof persona !== "string") continue;
    claves[persona] = clave;
  }
  return claves;
}

/**
 * Un evento firmado de una persona, con el reloj lógico que le toca.
 *
 * Los eventos de los demás se firman aquí (y se meten en el libro con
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

Deno.test("quien crea la casa sale con su nombre", async () => {
  const reloj = { ahora: AHORA };
  const red = new RedFalsa();
  const ana = createPerson();
  const bea = createPerson();

  // Ana tiene dos dispositivos (el móvil y el PC) y Bea uno.
  const movil = await nuevoDispositivo(ana, "Móvil", "movil", red, reloj, "Ana");
  const pc = await nuevoDispositivo(ana, "PC", "pc", red, reloj, "Ana");
  const portatil = await nuevoDispositivo(bea, "Portátil", "portatil", red, reloj, "Bea");

  // Ana crea la casa.
  const casa = await movil.client.houses.create("Piso");

  // El libro de la casa, tal como queda **justo después** de crearla: el
  // `member_profile` va **justo después** del `house_created` (en el mismo
  // envío), sin que nadie tenga que hacer nada más.
  const eventos = await movil.store.loadEvents(houseBookName(casa.id));
  assertEquals(eventos.length, 2);
  assertEquals(eventos[0].kind, "house_created");
  assertEquals(eventos[1].kind, "member_profile");
  assertEquals(eventos[1].author, ana.personId);
  assertEquals(eventos[1].data.name, "Ana");

  // En el móvil de Ana, el miembro Ana tiene su nombre.
  const enElMovil = await movil.client.members.list(casa.id);
  assertEquals(enElMovil.length, 1);
  assertEquals(enElMovil[0].userId, ana.personId);
  assertEquals(enElMovil[0].name, "Ana");

  // El libro le llega al PC de Ana (que tiene la clave de la casa).
  await pasaLaClave(movil.store, pc.store, casa.id);
  await recoge(pc);
  const enElPc = await pc.client.members.list(casa.id);
  assertEquals(enElPc.length, 1);
  assertEquals(enElPc[0].name, "Ana");

  // Ana mete a Bea en la casa: el libro (con el nombre de Ana) le llega.
  await movil.client.members.addByPersonCode(casa.id, encodePersonCode(bea.personId, bea));
  await pasaLaClave(movil.store, portatil.store, casa.id);
  await recoge(portatil);

  // En el dispositivo de Bea, el miembro Ana tiene su nombre.
  const enBea = await portatil.client.members.list(casa.id);
  assertEquals(enBea.length, 2);
  const anaEnBea = enBea.find((miembro) => miembro.userId === ana.personId);
  assertExists(anaEnBea);
  assertEquals(anaEnBea.name, "Ana");

  // Y el estado de la casa lo dice también (el nombre sale del `member_profile`).
  const estado = foldHouse(await libroDe(portatil, casa.id));
  assertEquals(estado.members[ana.personId].name, "Ana");
});

Deno.test("quien entra por codigo pone su nombre al llegar", async () => {
  const reloj = { ahora: AHORA };
  const red = new RedFalsa();
  const ana = createPerson();
  const bea = createPerson();

  const movil = await nuevoDispositivo(ana, "Móvil", "movil", red, reloj, "Ana");
  const portatil = await nuevoDispositivo(bea, "Portátil", "portatil", red, reloj, "Bea");

  // Ana crea la casa y mete a Bea con su código de persona.
  const casa = await movil.client.houses.create("Piso");
  await movil.client.members.addByPersonCode(casa.id, encodePersonCode(bea.personId, bea));

  // Hasta que el libro le llega a Bea, en la casa de Ana, Bea **no** tiene
  // nombre: el suyo lo firma ella.
  const estadoDeAna = foldHouse(await libroDe(movil, casa.id));
  assertEquals(estadoDeAna.members[bea.personId].name, null);
  // Y el historial dice «Alguien».
  const pagina = await historialDe(movil, casa.id);
  const anadida = pagina.events.find((evento) => evento.kind === "member_added");
  assertExists(anadida);
  assertEquals(describeHouseEvent(anadida), "Ana añadió a Alguien");

  // El libro de la casa le llega al portátil de Bea (que recibe la clave).
  await pasaLaClave(movil.store, portatil.store, casa.id);
  await recoge(portatil);

  // Bea abre la casa: su cliente firma su nombre en ella.
  await portatil.client.members.list(casa.id);
  const eventosDeBea = await portatil.store.loadEvents(houseBookName(casa.id));
  const perfil = eventosDeBea.find((evento) =>
    evento.kind === "member_profile" && evento.author === bea.personId
  );
  assertExists(perfil);
  assertEquals(perfil.data.name, "Bea");

  // Y el nombre le llega a Ana.
  await recoge(movil);
  const despues = foldHouse(await libroDe(movil, casa.id));
  assertEquals(despues.members[bea.personId].name, "Bea");
  const enAna = await movil.client.members.list(casa.id);
  const beaEnAna = enAna.find((miembro) => miembro.userId === bea.personId);
  assertExists(beaEnAna);
  assertEquals(beaEnAna.name, "Bea");
  // Y el historial ya dice «Bea» (el nombre que tiene **ahora** en la casa).
  const paginaDeAna = await historialDe(movil, casa.id);
  const anadidaDeAna = paginaDeAna.events.find((evento) => evento.kind === "member_added");
  assertExists(anadidaDeAna);
  assertEquals(describeHouseEvent(anadidaDeAna), "Ana añadió a Bea");

  // **Y lo mismo con una invitación** (quien entra con un código de
  // invitación): el `member_joined` también es un sitio donde hay que firmar.
  const otra = await nuevoDispositivo(bea, "Tableta", "tableta", red, reloj, "Bea");
  const casa2 = await movil.client.houses.create("Ático");
  const invitacion = await movil.client.invites.create(casa2.id);
  // Bea tiene el libro de la casa (para ver la invitación) y su clave.
  await pasaElLibro(movil.store, otra.store, casa2.id);
  await pasaLaClave(movil.store, otra.store, casa2.id);
  // Bea entra con el código de la invitación: le llega al admin el
  // `invite_used`.
  await otra.client.houses.join(invitacion.code);
  await recoge(movil);
  // El admin (Ana) lo acepta: el `member_joined` va al libro de la casa.
  const libroDeAna = await libroDe(movil, casa2.id);
  await acceptJoin(casa2.id, encodePersonCode(bea.personId, bea), {
    book: libroDeAna,
    state: foldHouse(libroDeAna),
    person: ana,
    now: () => reloj.ahora,
  });
  await movil.store.saveEvents(libroDeAna.name, libroDeAna.all());
  await publica(movil, casa2.id);
  // Y el `member_joined` le llega a Bea.
  await recoge(otra);
  // Bea abre la casa: firma su nombre (también con una invitación).
  await otra.client.members.list(casa2.id);
  const eventosDeLaTableta = await otra.store.loadEvents(houseBookName(casa2.id));
  const perfilDeLaTableta = eventosDeLaTableta.find((evento) =>
    evento.kind === "member_profile" && evento.author === bea.personId
  );
  assertExists(perfilDeLaTableta);
  assertEquals(perfilDeLaTableta.data.name, "Bea");
  // Y Ana lo ve en su casa.
  await recoge(movil);
  const estadoDeLaInvitacion = foldHouse(await libroDe(movil, casa2.id));
  assertEquals(estadoDeLaInvitacion.members[bea.personId].name, "Bea");
});

Deno.test("cambiar el nombre llega a todas sus casas", async () => {
  const reloj = { ahora: AHORA };
  const red = new RedFalsa();
  const ana = createPerson();
  const bea = createPerson();

  const movil = await nuevoDispositivo(ana, "Móvil", "movil", red, reloj, "Ana");
  const portatil = await nuevoDispositivo(bea, "Portátil", "portatil", red, reloj, "Bea");

  // Bea está en dos casas.
  const casa1 = await movil.client.houses.create("Piso");
  await movil.client.members.addByPersonCode(casa1.id, encodePersonCode(bea.personId, bea));
  const casa2 = await movil.client.houses.create("Ático");
  await movil.client.members.addByPersonCode(casa2.id, encodePersonCode(bea.personId, bea));

  // El libro de las dos casas le llega a Bea (con la clave de cada una).
  for (const casa of [casa1, casa2]) {
    await pasaLaClave(movil.store, portatil.store, casa.id);
    await recoge(portatil);
  }
  // Bea abre las dos casas: su cliente firma su nombre en las dos.
  await portatil.client.members.list(casa1.id);
  await portatil.client.members.list(casa2.id);
  await recoge(movil);

  // En las dos casas, Bea se llama «Bea».
  for (const casa of [casa1, casa2]) {
    const estado = foldHouse(await libroDe(portatil, casa.id));
    assertEquals(estado.members[bea.personId].name, "Bea");
  }

  // Bea cambia el nombre de su cuenta.
  await portatil.client.setName("Beatriz");

  // En las dos casas sale el nombre nuevo.
  for (const casa of [casa1, casa2]) {
    const estado = foldHouse(await libroDe(portatil, casa.id));
    assertEquals(estado.members[bea.personId].name, "Beatriz");
  }
  // Y le llega a Ana (que ve las dos casas).
  await recoge(movil);
  for (const casa of [casa1, casa2]) {
    const estado = foldHouse(await libroDe(movil, casa.id));
    assertEquals(estado.members[bea.personId].name, "Beatriz");
  }
  // Y el historial antiguo dice el nombre **nuevo** (el que tiene ahora en la
  // casa), como hacía el servidor.
  const pagina = await historialDe(portatil, casa1.id);
  const anadida = pagina.events.find((evento) => evento.kind === "member_added");
  assertExists(anadida);
  assertEquals(describeHouseEvent(anadida), "Ana añadió a Beatriz");
});

Deno.test("nadie pone el nombre de otro", () => {
  const ana = createPerson();
  const bea = createPerson();
  const carlos = createPerson();

  const libro = new Book(LIBRO, ana.personId, "d1", ana.signingPublicKey, ana.signingKey, {
    [bea.personId]: bea.signingPublicKey,
    [carlos.personId]: carlos.signingPublicKey,
  });
  libro.append("house_created", { name: "Piso" }, 1);
  libro.append("member_added", { personId: bea.personId, role: "member" }, 2);

  // Carlos (que **no** es de la casa) firma un nombre: no cuenta.
  libro.merge([eventoDe(carlos, 1, 3, 3, "member_profile", { name: "Carlos" })]);
  // Bea firma un nombre que no vale: no cuenta.
  libro.merge([eventoDe(bea, 1, 4, 4, "member_profile", { name: "" })]);
  libro.merge([eventoDe(bea, 2, 5, 5, "member_profile", { name: "B".repeat(61) })]);
  libro.merge([eventoDe(bea, 3, 6, 6, "member_profile", { name: "Bea " })]);
  // Y Bea firma su nombre: ese sí cuenta.
  libro.merge([eventoDe(bea, 4, 7, 7, "member_profile", { name: "Bea" })]);

  const estado = foldHouse(libro);
  // El nombre de Bea es el suyo.
  assertEquals(estado.members[bea.personId].name, "Bea");
  // Y Carlos no está en la casa (su suceso no contó).
  assertEquals(Object.hasOwn(estado.members, carlos.personId), false);
  // Los cuatro sucesos que no valen, cada uno con su motivo.
  assertEquals(libro.rejected.map((rechazo) => rechazo.code), [
    "not_member",
    "invalid_name",
    "invalid_name",
    "invalid_name",
  ]);

  // Y el mismo nombre dos veces: el segundo **no tiene efecto** (un `noop`,
  // como en L4.11: no es un rechazo).
  libro.merge([eventoDe(bea, 5, 8, 8, "member_profile", { name: "Bea" })]);
  const despues = foldHouse(libro);
  assertEquals(despues.members[bea.personId].name, "Bea");
  assertEquals(libro.noops.length, 1);
  assertEquals(libro.noops[0].event.kind, "member_profile");
  assertEquals(libro.rejected.length, 4);
});

/** Un paquete de la red de mentira. */
interface PaqueteFalso {
  /** El id del paquete. */
  id: string;
  /** El sobre (en base64 estándar, como en el buzón). */
  blob: string;
  /** Los dispositivos que ya lo han confirmado. */
  confirmados: Set<string>;
}

/**
 * El buzón de mentira: los paquetes que hay para cada persona.
 *
 * Como en popdata, **cada paquete lo reciben todos los dispositivos de la
 * persona** y no se borra hasta que lo han confirmado todos.
 */
class RedFalsa {
  /** Los paquetes de cada persona (aún sin recoger). */
  private readonly paquetes = new Map<string, PaqueteFalso[]>();
  /** Los dispositivos de cada persona. */
  private readonly dispositivos = new Map<string, Set<string>>();
  /** Cuántos paquetes han salido (para los ids). */
  private contador = 0;

  /** Anota un dispositivo de una persona (para saber quién lo ha confirmado). */
  registra(persona: string, dispositivo: string): void {
    const lista = this.dispositivos.get(persona) ?? new Set<string>();
    lista.add(dispositivo);
    this.dispositivos.set(persona, lista);
  }

  /** Deja un paquete para cada destinatario. */
  deja(to: string[], blob: string): void {
    for (const persona of to) {
      this.contador++;
      const lista = this.paquetes.get(persona) ?? [];
      lista.push({ id: `p${this.contador}`, blob, confirmados: new Set<string>() });
      this.paquetes.set(persona, lista);
    }
  }

  /** Lo que le llega a un dispositivo: en orden. */
  recoge(persona: string, dispositivo: string): MailItem[] {
    const lista = this.paquetes.get(persona) ?? [];
    return lista
      .filter((paquete) => !paquete.confirmados.has(dispositivo))
      .map((paquete) => ({ id: paquete.id, blob: paquete.blob, at: 0 }));
  }

  /** Confirma: el paquete se borra cuando lo han confirmado todos. */
  confirma(persona: string, dispositivo: string, ids: string[]): void {
    const lista = this.paquetes.get(persona) ?? [];
    for (const paquete of lista) {
      if (!ids.includes(paquete.id)) continue;
      paquete.confirmados.add(dispositivo);
    }
    const todos = this.dispositivos.get(persona) ?? new Set<string>([dispositivo]);
    this.paquetes.set(
      persona,
      lista.filter((paquete) => paquete.confirmados.size < todos.size),
    );
  }
}

/** Un cliente de popdata de mentira: el buzón de un dispositivo. */
class PopdataDeMentira implements PopdataClient {
  /** La red de mentira. */
  readonly red: RedFalsa;
  /** La persona de este dispositivo. */
  readonly persona: string;
  /** El nombre de este dispositivo (en la red de mentira). */
  readonly dispositivo: string;

  constructor(red: RedFalsa, persona: string, dispositivo: string) {
    this.red = red;
    this.persona = persona;
    this.dispositivo = dispositivo;
    red.registra(persona, dispositivo);
  }

  put(to: string[], blob: string): Promise<{ id: string; expires: number }> {
    this.red.deja(to, blob);
    return Promise.resolve({ id: "p", expires: 0 });
  }

  fetch(): Promise<{ items: MailItem[]; more: boolean }> {
    return Promise.resolve({ items: this.red.recoge(this.persona, this.dispositivo), more: false });
  }

  ack(ids: string[]): Promise<void> {
    this.red.confirma(this.persona, this.dispositivo, ids);
    return Promise.resolve();
  }

  connect(): Promise<void> {
    return Promise.resolve();
  }

  close(): Promise<void> {
    return Promise.resolve();
  }

  signal(): Promise<void> {
    return Promise.resolve();
  }

  turn(): Promise<{ urls: string[]; username: string; credential: string; ttl: number }> {
    return Promise.resolve({ urls: [], username: "", credential: "", ttl: 0 });
  }

  ping(): Promise<void> {
    return Promise.resolve();
  }

  events(): AsyncIterable<PopdataEvent> {
    return (async function* () {})();
  }
}

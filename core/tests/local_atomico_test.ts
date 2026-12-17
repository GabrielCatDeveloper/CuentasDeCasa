// La guarda atómica: lo que llega (los eventos de un paquete y lo pendiente de
// confirmar) se guarda en **una sola operación**: o se guarda todo, o no se
// guarda nada.
//
// Aquí no hay servidor: un `MemoryStore` y un buzón con un popdata de mentira.
import { assertEquals, assertRejects } from "@std/assert";
import { createMailbox, createMemoryStore, createPerson, sealPackage, signEvent } from "../mod.ts";
import type {
  Event,
  ForeignMessage,
  MailboxBook,
  MailItem,
  MemoryStore,
  Person,
  PopdataClient,
  PopdataEvent,
  Store,
  StoredClockOffset,
  StoredDevice,
  StoredIdentity,
  StoredSetAside,
  StoredUpToDate,
  StoredUpToDateCandidate,
} from "../mod.ts";

/** El nombre del libro de la casa de estos tests. */
const LIBRO = "house:h1";

/**
 * Un cliente de popdata falso: guarda lo que se le manda y devuelve lo que se le da.
 */
class PopdataFalso implements PopdataClient {
  readonly puts: { to: string[]; blob: string }[] = [];
  readonly acks: string[][] = [];
  buzon: MailItem[] = [];
  /** El almacén del dispositivo (para ver qué había guardado al confirmar). */
  store: Store | null = null;
  /** Cuántos eventos había en el libro en cada confirmación. */
  readonly alConfirmar: number[] = [];
  /** Qué ids pendientes de confirmar había en cada confirmación. */
  readonly pendientesAlConfirmar: string[][] = [];
  /** Cuántos `ack` se pierden: el paquete **no** se borra del buzón del servidor. */
  pierdeAcks = 0;

  put(to: string[], blob: string): Promise<{ id: string; expires: number }> {
    this.puts.push({ to, blob });
    return Promise.resolve({ id: `p${this.puts.length}`, expires: 0 });
  }
  fetch(): Promise<{ items: MailItem[]; more: boolean }> {
    return Promise.resolve({ items: this.buzon, more: false });
  }
  async ack(ids: string[]): Promise<void> {
    this.acks.push([...ids]);
    // Lo que había guardado en el libro al confirmar: el `ack` va **después**
    // de guardar, así que esto ya está.
    if (this.store !== null) {
      this.alConfirmar.push((await this.store.loadEvents(LIBRO)).length);
      this.pendientesAlConfirmar.push(await this.store.loadPendingAck());
    }
    // Un `ack` que se pierde: el paquete sigue en el buzón del servidor (y
    // vuelve a llegar la próxima vez).
    if (this.pierdeAcks > 0) {
      this.pierdeAcks -= 1;
      return;
    }
    this.buzon = this.buzon.filter((item) => !ids.includes(item.id));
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

/**
 * Un almacén que **falla** al guardar lo que llega.
 *
 * Es un `MemoryStore` envuelto: todo va al de dentro **menos** `saveIncoming`,
 * que lanza (como si la app se cortara a mitad de la guarda). El de dentro
 * **no** se toca: así se puede ver que no quedó nada a medias.
 */
class AlmacenQueFalla implements Store {
  /** El almacén de dentro: el que guarda de verdad. */
  readonly dentro: MemoryStore;
  /** Si ahora mismo falla al guardar lo que llega. */
  falla = true;

  constructor(dentro: MemoryStore) {
    this.dentro = dentro;
  }

  saveIdentity(identity: StoredIdentity): Promise<void> {
    return this.dentro.saveIdentity(identity);
  }
  loadIdentity(): Promise<StoredIdentity | null> {
    return this.dentro.loadIdentity();
  }
  saveBookKey(book: string, epoch: number, key: string): Promise<void> {
    return this.dentro.saveBookKey(book, epoch, key);
  }
  loadBookKeys(book: string): Promise<{ epoch: number; key: string }[]> {
    return this.dentro.loadBookKeys(book);
  }
  loadBookKey(book: string, epoch: number): Promise<string | null> {
    return this.dentro.loadBookKey(book, epoch);
  }
  saveEvents(book: string, events: Event[]): Promise<void> {
    return this.dentro.saveEvents(book, events);
  }
  loadEvents(book: string): Promise<Event[]> {
    return this.dentro.loadEvents(book);
  }
  clearEvents(book: string): Promise<void> {
    return this.dentro.clearEvents(book);
  }
  listBooks(): Promise<string[]> {
    return this.dentro.listBooks();
  }
  savePendingAck(ids: string[]): Promise<void> {
    return this.dentro.savePendingAck(ids);
  }
  loadPendingAck(): Promise<string[]> {
    return this.dentro.loadPendingAck();
  }
  removePendingAck(ids: string[]): Promise<void> {
    return this.dentro.removePendingAck(ids);
  }
  saveDeviceState(book: string, device: StoredDevice): Promise<void> {
    return this.dentro.saveDeviceState(book, device);
  }
  loadDeviceStates(book: string): Promise<StoredDevice[]> {
    return this.dentro.loadDeviceStates(book);
  }
  saveDismissed(ids: string[]): Promise<void> {
    return this.dentro.saveDismissed(ids);
  }
  loadDismissed(): Promise<string[]> {
    return this.dentro.loadDismissed();
  }
  saveForeign(messages: ForeignMessage[]): Promise<void> {
    return this.dentro.saveForeign(messages);
  }
  loadForeign(): Promise<ForeignMessage[]> {
    return this.dentro.loadForeign();
  }
  removeForeign(ids: string[]): Promise<void> {
    return this.dentro.removeForeign(ids);
  }
  saveUpToDate(datos: StoredUpToDate): Promise<void> {
    return this.dentro.saveUpToDate(datos);
  }
  loadUpToDate(): Promise<StoredUpToDate | null> {
    return this.dentro.loadUpToDate();
  }
  clearUpToDate(): Promise<void> {
    return this.dentro.clearUpToDate();
  }
  addDiscarded(cuantos: number): Promise<void> {
    return this.dentro.addDiscarded(cuantos);
  }
  loadDiscardedCount(): Promise<number> {
    return this.dentro.loadDiscardedCount();
  }
  setForeignSaveErrors(cuantos: number): Promise<void> {
    return this.dentro.setForeignSaveErrors(cuantos);
  }
  loadForeignSaveErrors(): Promise<number> {
    return this.dentro.loadForeignSaveErrors();
  }
  saveSetAside(mensajes: StoredSetAside[]): Promise<void> {
    return this.dentro.saveSetAside(mensajes);
  }
  loadSetAside(): Promise<StoredSetAside[]> {
    return this.dentro.loadSetAside();
  }
  removeSetAside(ids: string[]): Promise<void> {
    return this.dentro.removeSetAside(ids);
  }
  saveUpToDateCandidate(datos: StoredUpToDateCandidate): Promise<void> {
    return this.dentro.saveUpToDateCandidate(datos);
  }
  loadUpToDateCandidate(): Promise<StoredUpToDateCandidate | null> {
    return this.dentro.loadUpToDateCandidate();
  }
  clearUpToDateCandidate(): Promise<void> {
    return this.dentro.clearUpToDateCandidate();
  }
  saveClockOffset(datos: StoredClockOffset): Promise<void> {
    return this.dentro.saveClockOffset(datos);
  }
  loadClockOffset(): Promise<StoredClockOffset | null> {
    return this.dentro.loadClockOffset();
  }
  /** Lo que llega se guarda de una vez: y aquí se corta a mitad. */
  async saveIncoming(book: string, events: Event[], pendingAckIds: string[]): Promise<void> {
    if (this.falla) throw new Error("no se pudo guardar");
    await this.dentro.saveIncoming(book, events, pendingAckIds);
  }
}

Deno.test("guardar es todo o nada", async () => {
  const ana = createPerson();
  const store = new AlmacenQueFalla(createMemoryStore());
  const clave = claveDeLibro();
  await store.saveBookKey(LIBRO, 1, clave);
  const evento = eventoDe(ana, 1, 1);
  const sobre = sealPackage({ book: LIBRO, epoch: 1, events: [evento] }, deBase64Url(clave));

  const popdata = new PopdataFalso();
  popdata.store = store;
  popdata.buzon = [{ id: "p1", blob: aBase64Estandar(`${LIBRO}|1|${sobre}`), at: 0 }];
  const buzon = createMailbox({
    popdata,
    store,
    personId: ana.personId,
    books: { [LIBRO]: libroDe(ana, [ana.personId]) },
  });

  // La app se corta a mitad: la guarda falla y el `collect()` lo dice.
  await assertRejects(() => buzon.collect(), Error, "no se pudo guardar");

  // Y no queda **nada** a medias: ni los eventos ni lo pendiente de confirmar.
  assertEquals(await store.loadEvents(LIBRO), []);
  assertEquals(await store.loadPendingAck(), []);
  // Y la popdata no se ha confirmado (el `ack` va después de guardar): así
  // volverá a llegar.
  assertEquals(popdata.acks.length, 0);
});

Deno.test("nada queda a medias", async () => {
  const ana = createPerson();
  const store = new AlmacenQueFalla(createMemoryStore());
  const clave = claveDeLibro();
  await store.saveBookKey(LIBRO, 1, clave);
  const evento = eventoDe(ana, 1, 1);
  const sobre = sealPackage({ book: LIBRO, epoch: 1, events: [evento] }, deBase64Url(clave));

  const popdata = new PopdataFalso();
  popdata.store = store;
  popdata.buzon = [{ id: "p1", blob: aBase64Estandar(`${LIBRO}|1|${sobre}`), at: 0 }];
  const buzon = createMailbox({
    popdata,
    store,
    personId: ana.personId,
    books: { [LIBRO]: libroDe(ana, [ana.personId]) },
  });

  // La primera vez falla: no se guarda ni un evento ni el pendiente.
  await assertRejects(() => buzon.collect(), Error, "no se pudo guardar");
  assertEquals(await store.loadEvents(LIBRO), []);
  assertEquals(await store.loadPendingAck(), []);

  // Ahora sí guarda (la app ya no se corta).
  store.falla = false;
  assertEquals(await buzon.collect(), 1);

  // Los eventos entran...
  assertEquals((await store.loadEvents(LIBRO)).length, 1);
  // ...y lo pendiente de confirmar también: en el momento del `ack` estaban
  // **los dos** guardados (no quedó nada a medias).
  assertEquals(popdata.acks.length, 1);
  assertEquals(popdata.alConfirmar, [1]);
  assertEquals(popdata.pendientesAlConfirmar, [["p1"]]);
  // Y el pendiente ya no está (el `ack` se confirmó).
  assertEquals(await store.loadPendingAck(), []);
});

Deno.test("lo que faltaba llega otra vez", async () => {
  const ana = createPerson();
  const store = createMemoryStore();
  const clave = claveDeLibro();
  await store.saveBookKey(LIBRO, 1, clave);
  const eventos = [eventoDe(ana, 1, 1), eventoDe(ana, 2, 2)];
  const sobre = sealPackage({ book: LIBRO, epoch: 1, events: eventos }, deBase64Url(clave));

  const popdata = new PopdataFalso();
  popdata.store = store;
  // El primer `ack` se pierde: el paquete **no** se borra del buzón del servidor.
  popdata.pierdeAcks = 1;
  popdata.buzon = [{ id: "p1", blob: aBase64Estandar(`${LIBRO}|1|${sobre}`), at: 0 }];
  const buzon = createMailbox({
    popdata,
    store,
    personId: ana.personId,
    books: { [LIBRO]: libroDe(ana, [ana.personId]) },
  });

  // La primera vez: los eventos entran y el `ack` se manda (el servidor no lo
  // guarda, así que el paquete sigue en su buzón).
  assertEquals(await buzon.collect(), 2);
  const ids = (await store.loadEvents(LIBRO)).map((evento) => evento.id);
  assertEquals(ids, eventos.map((evento) => evento.id));
  assertEquals(popdata.acks.length, 1);

  // La segunda vez: el mismo paquete vuelve a llegar.
  assertEquals(await buzon.collect(), 0);
  assertEquals(popdata.acks.length, 2);

  // Los eventos siguen siendo los mismos: ni duplicados ni en otro orden (un
  // suceso es el mismo si coinciden `(author, device, seq)`).
  const tras = await store.loadEvents(LIBRO);
  assertEquals(tras.length, 2);
  assertEquals(tras.map((evento) => evento.id), ids);
  // En las dos confirmaciones los eventos ya estaban guardados (el `ack` va
  // después de guardar) y lo pendiente de confirmar también: la guarda es de
  // todo o nada, las dos veces.
  assertEquals(popdata.alConfirmar, [2, 2]);
  assertEquals(popdata.pendientesAlConfirmar, [["p1"], ["p1"]]);
  // Y lo pendiente de confirmar está vacío (el `ack` sí se confirmó la segunda).
  assertEquals(await store.loadPendingAck(), []);
});

/** Un libro de la casa, con un evento de Ana y sus miembros. */
function libroDe(ana: Person, members: string[]): MailboxBook {
  return {
    name: LIBRO,
    epoch: 1,
    events: [eventoDe(ana, 1, 1)],
    versions: { [`${ana.personId}/d1`]: 1 },
    members,
  };
}

/** Un evento firmado de una persona, con el `seq` y el `lamport` que le toca. */
function eventoDe(persona: Person, seq: number, lamport: number): Event {
  return signEvent(
    {
      v: 1,
      id: crypto.randomUUID(),
      book: LIBRO,
      device: "d1",
      author: persona.personId,
      seq,
      lamport,
      at: 1_700_000_000_000 + seq,
      kind: "expense_created",
      data: { importe: 100 },
    },
    persona.signingKey,
  );
}

/** Una clave de libro (32 bytes) en base64url, como la guarda el almacén. */
function claveDeLibro(): string {
  return aBase64Url(crypto.getRandomValues(new Uint8Array(32)));
}

/** El texto en base64 estándar (lo que habla el protocolo de popdata). */
function aBase64Estandar(texto: string): string {
  const bytes = new TextEncoder().encode(texto);
  let binario = "";
  for (const byte of bytes) binario += String.fromCharCode(byte);
  return btoa(binario);
}

/** Los bytes en base64url: el alfabeto de la URL (`-` y `_`) y sin relleno. */
function aBase64Url(bytes: Uint8Array): string {
  let binario = "";
  for (const byte of bytes) binario += String.fromCharCode(byte);
  return btoa(binario).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Los bytes de un texto en base64url. */
function deBase64Url(texto: string): Uint8Array {
  const conRelleno = texto.replace(/-/g, "+").replace(/_/g, "/");
  const relleno = (4 - (conRelleno.length % 4)) % 4;
  const binario = atob(conRelleno + "=".repeat(relleno));
  const bytes = new Uint8Array(binario.length);
  for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i);
  return bytes;
}

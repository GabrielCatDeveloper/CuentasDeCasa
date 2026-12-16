import { assert, assertEquals, assertNotEquals } from "@std/assert";
import {
  CORE_PROTOCOL,
  createMailbox,
  createMemoryStore,
  createPerson,
  openPackage,
  sealPackage,
  signEvent,
  splitRecipients,
} from "../mod.ts";
import type {
  Event,
  MailboxBook,
  MailItem,
  Person,
  PopdataClient,
  PopdataEvent,
  Store,
} from "../mod.ts";

/** El nombre del libro de la casa de estos tests. */
const LIBRO = "house:h1";
/** Un día en milisegundos (el ritmo de los resúmenes). */
const DIA = 24 * 60 * 60 * 1000;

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
    }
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

Deno.test("el paquete va a todos los miembros y a uno mismo", async () => {
  const ana = createPerson();
  const bea = createPerson();
  const carlos = createPerson();
  const store = createMemoryStore();
  const clave = claveDeLibro();
  await store.saveBookKey(LIBRO, 1, clave);

  const popdata = new PopdataFalso();
  const libro = libroDe(ana, [ana.personId, bea.personId, carlos.personId]);
  const buzon = createMailbox({
    popdata,
    store,
    personId: ana.personId,
    books: { [LIBRO]: libro },
  });

  // Un paquete: el mismo blob para todos los destinatarios.
  assertEquals(await buzon.publish(libro), 1);
  assertEquals(popdata.puts.length, 1);
  // Los miembros y la propia persona (que ya está entre ellos) van una sola vez.
  assertEquals(popdata.puts[0].to, [ana.personId, bea.personId, carlos.personId]);

  // El blob va en base64 estándar (no base64url): no es el formato del sobre.
  assertNotEquals(popdata.puts[0].blob.charCodeAt(0), 0x01);
  assert(!popdata.puts[0].blob.includes("-"));
  assert(!popdata.puts[0].blob.includes("_"));
  // Y lo que lleva dentro es "<libro>|<época>|<sobre>": el nombre del libro y
  // su época van en claro, para saber de quién es sin la clave.
  const partes = textoDe(popdata.puts[0].blob).split("|");
  assertEquals(partes.length, 3);
  assertEquals(partes[0], LIBRO);
  assertEquals(partes[1], "1");
  // El sobre se abre con la clave del libro y lleva el evento de Ana.
  const abierto = openPackage(partes[2], deBase64Url(clave), LIBRO, 1);
  assertEquals(abierto.events.length, 1);
  assertEquals(abierto.events[0].author, ana.personId);

  // Si la propia persona **no** es miembro del libro, se añade al final.
  const otra = createPerson();
  const libroAjeno = libroDe(ana, [otra.personId]);
  libroAjeno.name = `me:${otra.personId}`;
  await store.saveBookKey(libroAjeno.name, 1, clave);
  const buzonAjeno = createMailbox({
    popdata,
    store,
    personId: ana.personId,
    books: { [libroAjeno.name]: libroAjeno },
  });
  assertEquals(await buzonAjeno.publish(libroAjeno), 1);
  assertEquals(popdata.puts[1].to, [otra.personId, ana.personId]);
});

Deno.test("lo que no abre ninguna clave se guarda aparte", async () => {
  const ana = createPerson();
  const bea = createPerson();
  const store = createMemoryStore();
  const clave = claveDeLibro();
  const evento = eventoDe(ana, 1, 1);
  const sobre = sealPackage({ book: LIBRO, epoch: 1, events: [evento] }, deBase64Url(clave));

  const popdata = new PopdataFalso();
  popdata.buzon = [{ id: "p1", blob: aBase64Estandar(`${LIBRO}|1|${sobre}`), at: 0 }];
  const libro = libroDe(ana, [ana.personId, bea.personId]);
  const buzon = createMailbox({
    popdata,
    store,
    personId: bea.personId,
    books: { [LIBRO]: libro },
  });

  // Bea no tiene la clave: el paquete no se abre y no entra ningún evento.
  assertEquals(await buzon.collect(), 0);
  // Se guarda aparte, a la espera de la clave.
  assertEquals(buzon.pending.length, 1);
  assertEquals(buzon.pending[0].id, "p1");
  assertEquals(buzon.pending[0].book, LIBRO);
  assertEquals(buzon.pending[0].epoch, 1);
  assertEquals(buzon.pending[0].envelope, sobre);
  // Y no se confirma: todavía no está guardado.
  assertEquals(popdata.acks.length, 0);
  assertEquals((await store.loadEvents(LIBRO)).length, 0);

  // Cuando llega la clave, el paquete se abre y los eventos entran.
  await store.saveBookKey(LIBRO, 1, clave);
  assertEquals(await buzon.collect(), 1);
  assertEquals((await store.loadEvents(LIBRO)).length, 1);
  assertEquals(popdata.acks.length, 1);
  assertEquals(popdata.acks[0], ["p1"]);
  // Y ya no queda pendiente.
  assertEquals(buzon.pending.length, 0);
});

Deno.test("el ack va despues de guardar", async () => {
  const ana = createPerson();
  const store = createMemoryStore();
  const clave = claveDeLibro();
  await store.saveBookKey(LIBRO, 1, clave);
  const evento = eventoDe(ana, 1, 1);
  const sobre = sealPackage({ book: LIBRO, epoch: 1, events: [evento] }, deBase64Url(clave));

  const popdata = new PopdataFalso();
  popdata.store = store;
  popdata.buzon = [{ id: "p9", blob: aBase64Estandar(`${LIBRO}|1|${sobre}`), at: 0 }];
  const libro = libroDe(ana, [ana.personId]);
  const buzon = createMailbox({
    popdata,
    store,
    personId: ana.personId,
    books: { [LIBRO]: libro },
  });

  // Entra un evento nuevo.
  assertEquals(await buzon.collect(), 1);
  // Y el libro de Ana lo tiene.
  const guardados = await store.loadEvents(LIBRO);
  assertEquals(guardados.length, 1);
  assertEquals(guardados[0].id, evento.id);
  // El `ack` se ha mandado, con el id de la popdata.
  assertEquals(popdata.acks.length, 1);
  assertEquals(popdata.acks[0], ["p9"]);
  // Y cuando se confirmó, el evento ya estaba guardado (el `ack` va después).
  assertEquals(popdata.alConfirmar, [1]);
  // Los pendientes del almacén están vacíos (el `ack` se quitó de ahí).
  assertEquals(await store.loadPendingAck(), []);
});

Deno.test("un evento que ya se tiene se descarta", async () => {
  const ana = createPerson();
  const store = createMemoryStore();
  const clave = claveDeLibro();
  await store.saveBookKey(LIBRO, 1, clave);
  const evento = eventoDe(ana, 1, 1);
  const sobre = sealPackage({ book: LIBRO, epoch: 1, events: [evento] }, deBase64Url(clave));

  const popdata = new PopdataFalso();
  popdata.buzon = [{ id: "p1", blob: aBase64Estandar(`${LIBRO}|1|${sobre}`), at: 0 }];
  const libro = libroDe(ana, [ana.personId]);
  const buzon = createMailbox({
    popdata,
    store,
    personId: ana.personId,
    books: { [LIBRO]: libro },
  });

  // La primera vez, el evento entra.
  assertEquals(await buzon.collect(), 1);
  assertEquals((await store.loadEvents(LIBRO)).length, 1);
  // La segunda vez llega lo mismo: no entra nada nuevo (mandar otra vez no
  // hace daño).
  assertEquals(await buzon.collect(), 0);
  assertEquals((await store.loadEvents(LIBRO)).length, 1);
});

Deno.test("un paquete que no cabe se trocea", async () => {
  const ana = createPerson();
  const store = createMemoryStore();
  const clave = claveDeLibro();
  await store.saveBookKey(LIBRO, 1, clave);
  const popdata = new PopdataFalso();

  // Once eventos grandes: el paquete entero no cabe en una popdata (1 MiB).
  const relleno = "x".repeat(100_000);
  const eventos: Event[] = [];
  for (let i = 1; i <= 11; i++) {
    eventos.push(eventoDe(ana, i, i, LIBRO, relleno));
  }
  const libro = libroDe(ana, [ana.personId]);
  libro.events = eventos;
  libro.versions = { [`${ana.personId}/d1`]: 11 };
  const buzon = createMailbox({
    popdata,
    store,
    personId: ana.personId,
    books: { [LIBRO]: libro },
  });

  // Van en varios paquetes, y cada uno cabe.
  assertEquals(await buzon.publish(libro), 2);
  assertEquals(popdata.puts.length, 2);
  for (const put of popdata.puts) {
    // El límite del servidor son los bytes de la popdata (los del base64).
    assert(textoDe(put.blob).length <= 1_048_576);
    assertEquals(put.to, [ana.personId]);
  }
  // Y entre los dos paquetes van todos los eventos (troceados, no perdidos).
  const ids: string[] = [];
  for (const put of popdata.puts) {
    const partes = textoDe(put.blob).split("|");
    assertEquals(partes.length, 3);
    const abierto = openPackage(partes[2], deBase64Url(clave), LIBRO, 1);
    for (const evento of abierto.events) ids.push(evento.id);
  }
  assertEquals(ids.length, 11);
  assertEquals(ids.sort(), eventos.map((evento) => evento.id).sort());
});

Deno.test("los destinatarios se trocean", async () => {
  const ana = createPerson();
  // 120 destinatarios: la propia persona va entre ellos (así que no se repite).
  const muchos = [ana.personId, ...Array.from({ length: 119 }, (_, i) => `p${i}`)];

  // Sin destinatarios no hay trozos.
  assertEquals(splitRecipients([]), []);
  // Con tres, un solo trozo.
  assertEquals(splitRecipients(["a", "b", "c"]), [["a", "b", "c"]]);
  // Con 120, tres trozos: de 50, 50 y 20, en el mismo orden de entrada.
  const trozos = splitRecipients(muchos);
  assertEquals(trozos.length, 3);
  assertEquals(trozos[0].length, 50);
  assertEquals(trozos[1].length, 50);
  assertEquals(trozos[2].length, 20);
  assertEquals(trozos.flat(), muchos);

  // Y el buzón con 120 destinatarios manda tres `put`, uno por trozo.
  const store = createMemoryStore();
  const clave = claveDeLibro();
  await store.saveBookKey(LIBRO, 1, clave);
  const popdata = new PopdataFalso();
  const libro = libroDe(ana, muchos);
  const buzon = createMailbox({
    popdata,
    store,
    personId: ana.personId,
    books: { [LIBRO]: libro },
  });

  assertEquals(await buzon.publish(libro), 3);
  assertEquals(popdata.puts.length, 3);
  assertEquals(popdata.puts[0].to, muchos.slice(0, 50));
  assertEquals(popdata.puts[1].to, muchos.slice(50, 100));
  assertEquals(popdata.puts[2].to, muchos.slice(100));
  // El paquete es el mismo en los tres: los destinatarios no lo cambian.
  assertEquals(popdata.puts[0].blob, popdata.puts[1].blob);
  assertEquals(popdata.puts[1].blob, popdata.puts[2].blob);

  // Pedir un resumen es **un** resumen, aunque el libro tenga más de 50
  // miembros: los trozos son por los destinatarios, no resúmenes distintos.
  assertEquals(await buzon.requestSummaries(libro), 1);
  assertEquals(popdata.puts.length, 6);
  // El resumen vacío va en los tres trozos, con el mismo texto.
  assertEquals(popdata.puts[3].blob, popdata.puts[4].blob);
  assertEquals(popdata.puts[4].blob, popdata.puts[5].blob);
  // Y es el resumen nuevo: "v2|<libro>|<json>".
  const partes = textoDe(popdata.puts[3].blob).split("|");
  assertEquals(partes.length, 3);
  assertEquals(partes[0], "v2");
  assertEquals(partes[1], LIBRO);
  assertEquals(JSON.parse(partes[2]).versions, {});
  assertEquals(popdata.puts[3].to, muchos.slice(0, 50));
  assertEquals(popdata.puts[5].to, muchos.slice(100));
});

Deno.test("el resumen se manda una vez al dia (y como mucho cada 30 s)", async () => {
  const ana = createPerson();
  const bea = createPerson();
  const carlos = createPerson();
  const store = createMemoryStore();
  const clave = claveDeLibro();
  await store.saveBookKey(LIBRO, 1, clave);
  let ahora = 1_700_000_000_000;
  const reloj = (): number => ahora;

  const popdata = new PopdataFalso();
  const evento = eventoDe(ana, 1, 1);
  const libro = libroDe(ana, [ana.personId, bea.personId, carlos.personId]);
  libro.events = [evento];
  libro.versions = { [`${ana.personId}/d1`]: 1 };
  const buzon = createMailbox({
    popdata,
    store,
    personId: ana.personId,
    // El resumen dice de qué dispositivo es.
    deviceId: "d1",
    deviceName: "Móvil",
    now: reloj,
    books: { [LIBRO]: libro },
  });

  // El resumen va a los tres (los miembros y la propia persona).
  assertEquals(await buzon.sendSummaries(), 1);
  assertEquals(popdata.puts.length, 1);
  assertEquals(popdata.puts[0].to, [ana.personId, bea.personId, carlos.personId]);
  // Y lleva de quién es y qué tiene, en JSON, en base64 estándar (y el nivel
  // del protocolo: el de esta versión).
  assertEquals(
    popdata.puts[0].blob,
    aBase64Estandar(
      `v2|${LIBRO}|${
        JSON.stringify({
          device: "d1",
          person: ana.personId,
          name: "Móvil",
          at: ahora,
          versions: { [`${ana.personId}/d1`]: 1 },
          proto: CORE_PROTOCOL,
        })
      }`,
    ),
  );

  // En menos de 30 s no se manda otro.
  assertEquals(await buzon.sendSummaries(), 0);
  assertEquals(popdata.puts.length, 1);
  // Pero a los 30 s, sí.
  ahora += 30_000;
  assertEquals(await buzon.sendSummaries(), 1);
  assertEquals(popdata.puts.length, 2);
  // Y al día siguiente, también.
  ahora += DIA;
  assertEquals(await buzon.sendSummaries(), 1);
  assertEquals(popdata.puts.length, 3);

  // Quien recibe el resumen y tiene algo que al otro le falta, se lo manda.
  const enviados = await buzon.applySummary({
    [LIBRO]: {
      device: "d2",
      person: bea.personId,
      name: "PC",
      at: ahora,
      versions: { [`${ana.personId}/d1`]: 0 },
    },
  });
  assertEquals(enviados, 1);
  const paquete = popdata.puts[popdata.puts.length - 1];
  const partes = textoDe(paquete.blob).split("|");
  assertEquals(partes.length, 3);
  assertEquals(partes[0], LIBRO);
  const abierto = openPackage(partes[2], deBase64Url(clave), LIBRO, 1);
  assertEquals(abierto.events.length, 1);
  assertEquals(abierto.events[0].id, evento.id);
  assertEquals(paquete.to, [ana.personId, bea.personId, carlos.personId]);

  // Y pedir un resumen es mandar uno vacío.
  assertEquals(await buzon.requestSummaries(libro), 1);
  const pedido = popdata.puts[popdata.puts.length - 1];
  const partesDelPedido = textoDe(pedido.blob).split("|");
  assertEquals(partesDelPedido[0], "v2");
  assertEquals(partesDelPedido[1], LIBRO);
  assertEquals(JSON.parse(partesDelPedido[2]).versions, {});
  assertEquals(pedido.to, [ana.personId, bea.personId, carlos.personId]);
});

Deno.test("sin la clave de la epoca no se manda nada", async () => {
  const ana = createPerson();
  const store = createMemoryStore();
  const popdata = new PopdataFalso();
  const libro = libroDe(ana, [ana.personId]);
  const buzon = createMailbox({
    popdata,
    store,
    personId: ana.personId,
    books: { [LIBRO]: libro },
  });

  // Sin clave no se puede cifrar: no se manda nada.
  assertEquals(await buzon.publish(libro), 0);
  assertEquals(popdata.puts.length, 0);
  // Y con la clave de otra época, tampoco.
  await store.saveBookKey(LIBRO, 2, claveDeLibro());
  assertEquals(await buzon.publish(libro), 0);
  assertEquals(popdata.puts.length, 0);
  // Con la clave de su época, sí.
  await store.saveBookKey(LIBRO, 1, claveDeLibro());
  assertEquals(await buzon.publish(libro), 1);
  assertEquals(popdata.puts.length, 1);
});

Deno.test("un libro que el buzon no conoce no se manda", async () => {
  const ana = createPerson();
  const store = createMemoryStore();
  const clave = claveDeLibro();
  await store.saveBookKey(LIBRO, 1, clave);
  const popdata = new PopdataFalso();
  const libro = libroDe(ana, [ana.personId]);
  const buzon = createMailbox({
    popdata,
    store,
    personId: ana.personId,
    books: { [LIBRO]: libro },
  });

  // Un libro que el buzón no lleva no se manda.
  const otro = libroDe(ana, [ana.personId]);
  otro.name = "house:h2";
  assertEquals(await buzon.publish(otro), 0);
  assertEquals(popdata.puts.length, 0);

  // Y un buzón sin libros no manda ninguno.
  const sinLibros = createMailbox({ popdata, store, personId: ana.personId });
  assertEquals(await sinLibros.publish(libro), 0);
  assertEquals(popdata.puts.length, 0);
});

Deno.test("una popdata que no es nuestra se descarta", async () => {
  const ana = createPerson();
  const store = createMemoryStore();
  const popdata = new PopdataFalso();
  popdata.buzon = [
    { id: "p1", blob: "esto no es base64!!", at: 0 },
    { id: "p2", blob: aBase64Estandar("una sola parte"), at: 0 },
  ];
  const buzon = createMailbox({ popdata, store, personId: ana.personId });

  // No entra ningún evento y no queda nada pendiente.
  assertEquals(await buzon.collect(), 0);
  assertEquals(buzon.pending.length, 0);
  // Y se confirman, para que no vuelvan en cada recogida.
  assertEquals(popdata.acks.length, 2);
  assertEquals(popdata.acks[0], ["p1"]);
  assertEquals(popdata.acks[1], ["p2"]);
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
function eventoDe(
  persona: Person,
  seq: number,
  lamport: number,
  book = LIBRO,
  relleno = "",
): Event {
  return signEvent(
    {
      v: 1,
      id: crypto.randomUUID(),
      book,
      device: "d1",
      author: persona.personId,
      seq,
      lamport,
      at: 1_700_000_000_000 + seq,
      kind: "expense_created",
      data: { importe: 100, relleno },
    },
    persona.signingKey,
  );
}

/** Una clave de libro (32 bytes) en base64url, como la guarda el almacén. */
function claveDeLibro(): string {
  return aBase64Url(crypto.getRandomValues(new Uint8Array(32)));
}

/** El texto de un blob en base64 estándar (que se sabe que lo es). */
function textoDe(blob: string): string {
  const texto = deTexto(blob);
  if (texto === null) throw new Error("el blob no es base64");
  return texto;
}

/** El texto en base64 estándar (lo que habla el protocolo de popdata). */
function aBase64Estandar(texto: string): string {
  const bytes = new TextEncoder().encode(texto);
  let binario = "";
  for (const byte of bytes) binario += String.fromCharCode(byte);
  return btoa(binario);
}

/** El texto de un blob en base64 estándar, o `null` si no lo es. */
function deTexto(blob: string): string | null {
  if (blob.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(blob)) return null;
  const binario = atob(blob);
  const bytes = new Uint8Array(binario.length);
  for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i);
  return new TextDecoder().decode(bytes);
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

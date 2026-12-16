import { assertEquals } from "@std/assert";
import {
  CORE_PROTOCOL,
  createLocalClient,
  createMailbox,
  createMemoryStore,
  createPerson,
  createSyncEngine,
  rereadForeign,
  sealPackage,
  signEvent,
} from "../mod.ts";
import type {
  Event,
  ForeignMessage,
  MailItem,
  Person,
  PopdataClient,
  PopdataEvent,
  Store,
} from "../mod.ts";
import { recortaForeign } from "../src/local/foreign.ts";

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
  /** Cuántos mensajesExtranjeros había guardados en cada confirmación. */
  readonly extranjerosAlConfirmar: number[] = [];

  put(to: string[], blob: string): Promise<{ id: string; expires: number }> {
    this.puts.push({ to, blob });
    return Promise.resolve({ id: `p${this.puts.length}`, expires: 0 });
  }
  fetch(): Promise<{ items: MailItem[]; more: boolean }> {
    return Promise.resolve({ items: this.buzon, more: false });
  }
  async ack(ids: string[]): Promise<void> {
    this.acks.push([...ids]);
    // Lo que había guardado en el almacén al confirmar: el `ack` va **después**
    // de guardar, así que esto ya está.
    if (this.store !== null) {
      this.extranjerosAlConfirmar.push((await this.store.loadForeign()).length);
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

Deno.test("lo que no se entiende se guarda y se confirma", async () => {
  const ana = createPerson();
  const store = createMemoryStore();
  const popdata = new PopdataFalso();
  popdata.store = store;
  // Un mensaje de una versión más nueva: no es un resumen ni un paquete.
  const texto = 'v9|plan:1234|{"tipo":"foto"}';
  popdata.buzon = [{ id: "p1", blob: aBase64Estandar(texto), at: 0 }];
  const buzon = createMailbox({
    popdata,
    store,
    personId: ana.personId,
    now: () => 1234,
  });

  // No entra ningún evento (no es un paquete).
  assertEquals(await buzon.collect(), 0);

  // Pero el mensaje **se guarda**, tal cual llegó.
  const guardados = await store.loadForeign();
  assertEquals(guardados.length, 1);
  assertEquals(guardados[0].id, "p1");
  assertEquals(guardados[0].text, texto);
  assertEquals(guardados[0].at, 1234);

  // Y se confirma **después** de guardar (como los paquetes).
  assertEquals(popdata.acks.length, 1);
  assertEquals(popdata.acks[0], ["p1"]);
  assertEquals(popdata.extranjerosAlConfirmar, [1]);

  // Un blob que no es base64: no se puede abrir, así que se guarda **en crudo**
  // y se confirma después.
  const store2 = createMemoryStore();
  const popdata2 = new PopdataFalso();
  popdata2.store = store2;
  popdata2.buzon = [{ id: "p2", blob: "esto no es base64!!", at: 0 }];
  const buzon2 = createMailbox({
    popdata: popdata2,
    store: store2,
    personId: ana.personId,
    now: () => 1234,
  });
  assertEquals(await buzon2.collect(), 0);
  const guardados2 = await store2.loadForeign();
  assertEquals(guardados2.length, 1);
  assertEquals(guardados2[0].id, "p2");
  assertEquals(guardados2[0].text, "esto no es base64!!");
  assertEquals(popdata2.acks.length, 1);
  assertEquals(popdata2.acks[0], ["p2"]);
  assertEquals(popdata2.extranjerosAlConfirmar, [1]);

  // Un resumen: se aplica y se confirma, pero **no** se guarda como extranjero
  // (se entiende).
  const store3 = createMemoryStore();
  const popdata3 = new PopdataFalso();
  popdata3.store = store3;
  const resumen = 'v2|house:h1|{"device":"d1","person":"p1","name":"Móvil",' +
    '"at":1000,"versions":{}}';
  popdata3.buzon = [{ id: "p3", blob: aBase64Estandar(resumen), at: 0 }];
  const buzon3 = createMailbox({
    popdata: popdata3,
    store: store3,
    personId: ana.personId,
    now: () => 1234,
  });
  assertEquals(await buzon3.collect(), 0);
  assertEquals(await store3.loadForeign(), []);
  assertEquals(popdata3.acks.length, 1);
  assertEquals(popdata3.acks[0], ["p3"]);

  // Un paquete: se abre y se guarda como paquete (tampoco como extranjero).
  const store4 = createMemoryStore();
  const popdata4 = new PopdataFalso();
  popdata4.store = store4;
  const clave = claveDeLibro();
  await store4.saveBookKey(LIBRO, 1, clave);
  const evento = eventoDe(ana, 1, 1);
  const sobre = sealPackage({ book: LIBRO, epoch: 1, events: [evento] }, deBase64Url(clave));
  popdata4.buzon = [{ id: "p4", blob: aBase64Estandar(`${LIBRO}|1|${sobre}`), at: 0 }];
  const buzon4 = createMailbox({
    popdata: popdata4,
    store: store4,
    personId: ana.personId,
    now: () => 1234,
  });
  assertEquals(await buzon4.collect(), 1);
  assertEquals((await store4.loadEvents(LIBRO)).length, 1);
  assertEquals(await store4.loadForeign(), []);
  assertEquals(popdata4.acks.length, 1);
  assertEquals(popdata4.acks[0], ["p4"]);

  // El canal directo: lo que **no** se entiende se guarda también (y no son
  // eventos nuevos).
  const store5 = createMemoryStore();
  const motor = createSyncEngine({ store: store5, deviceId: "d1", now: () => 500 });
  assertEquals(motor.receive("esto no es json"), []);
  assertEquals(motor.receive(JSON.stringify({ t: "otro" })), []);
  // El guardado va en segundo plano (el contrato de `receive` no cambia).
  await esperaAlGuardado();
  const guardados5 = await store5.loadForeign();
  assertEquals(guardados5.length, 2);
  assertEquals(guardados5[0].id, "d1:1");
  assertEquals(guardados5[0].text, "esto no es json");
  assertEquals(guardados5[0].at, 500);
  assertEquals(guardados5[1].id, "d1:2");
  assertEquals(guardados5[1].text, JSON.stringify({ t: "otro" }));

  // Sin `deviceId`, el id del mensaje es el reloj (su `at`).
  const store6 = createMemoryStore();
  const motor6 = createSyncEngine({ store: store6, now: () => 700 });
  assertEquals(motor6.receive("otro mensaje"), []);
  await esperaAlGuardado();
  const guardados6 = await store6.loadForeign();
  assertEquals(guardados6.length, 1);
  assertEquals(guardados6[0].id, "700");
  assertEquals(guardados6[0].at, 700);

  // Sin almacén, el motor **descarta** lo que no entiende (como antes).
  const motor7 = createSyncEngine();
  assertEquals(motor7.receive("esto no es json"), []);
});

Deno.test("los mensajes guardados se vuelven a leer al arrancar", async () => {
  const store = createMemoryStore();
  const resumen = 'v2|house:h1|{"device":"d1","person":"p1","name":"Móvil",' +
    '"at":1000,"versions":{}}';
  const desconocido = 'v9|plan:1234|{"tipo":"foto"}';
  await store.saveForeign([
    { id: "f1", text: resumen, at: 1000 },
    { id: "f2", text: desconocido, at: 2000 },
  ]);

  // Al arrancar se releen: el que **ahora** se entiende sale (para procesarlo)
  // y **no se borra** (quien llama lo borra, y solo después de procesarlo), y el
  // que no se entiende se sigue guardado.
  const entendidos = await rereadForeign(store, (texto) => texto.startsWith("v2|"));
  assertEquals(entendidos.length, 1);
  assertEquals(entendidos[0].id, "f1");
  assertEquals(entendidos[0].text, resumen);
  assertEquals(entendidos[0].at, 1000);
  // Los dos siguen guardados: el releer **no borra nada**.
  const quedan = await store.loadForeign();
  assertEquals(quedan.length, 2);
  assertEquals(quedan[0].id, "f1");
  assertEquals(quedan[0].text, resumen);
  assertEquals(quedan[1].id, "f2");
  assertEquals(quedan[1].text, desconocido);

  // **No hay límite**: ni por número ni por bytes. Con un «al día» **válido**
  // (que es lo único que permite descartar algo), los 1.001 mensajes **se
  // quedan**: no se recorta nada.
  const store2 = createMemoryStore();
  const muchos: ForeignMessage[] = [];
  for (let i = 0; i < 1001; i++) {
    muchos.push({ id: `f${i}`, text: resumen, at: i });
  }
  await store2.saveForeign(muchos);
  await store2.saveUpToDate({
    version: "0.1.0",
    proto: CORE_PROTOCOL,
    coreProto: CORE_PROTOCOL,
    at: 0,
  });
  await recortaForeign(store2, () => 0);
  const tras = await store2.loadForeign();
  assertEquals(tras.length, 1001);
  // El más antiguo (el de `at` menor) también está.
  assertEquals(tras[0].id, "f0");
  assertEquals(tras[tras.length - 1].id, "f1000");

  // Y tampoco por bytes: los 21 mensajes pesados (21 MiB) **se quedan** (no se
  // tira ninguno, ni el más antiguo).
  const store3 = createMemoryStore();
  const pesados: ForeignMessage[] = [];
  const mega = resumenPesado(1_000_000);
  for (let i = 0; i < 21; i++) {
    pesados.push({ id: `g${i}`, text: mega, at: i });
  }
  await store3.saveForeign(pesados);
  await store3.saveUpToDate({
    version: "0.1.0",
    proto: CORE_PROTOCOL,
    coreProto: CORE_PROTOCOL,
    at: 0,
  });
  await recortaForeign(store3, () => 0);
  const quedanPesados = await store3.loadForeign();
  assertEquals(quedanPesados.length, 21);
  assertEquals(quedanPesados[0].id, "g0");
  assertEquals(quedanPesados[quedanPesados.length - 1].id, "g20");

  // El cliente, al arrancar (la primera vez que se usa), relee lo guardado: el
  // paquete se abre y se guarda (y **después** se borra), y lo que no se
  // entiende se queda.
  const store4 = createMemoryStore();
  const ana = createPerson();
  const clave = claveDeLibro();
  await store4.saveBookKey(LIBRO, 1, clave);
  const evento = eventoDe(ana, 1, 1);
  const sobre = sealPackage({ book: LIBRO, epoch: 1, events: [evento] }, deBase64Url(clave));
  await store4.saveForeign([
    { id: "f1", text: `${LIBRO}|1|${sobre}`, at: 1000 },
    { id: "f2", text: desconocido, at: 2000 },
  ]);
  const cliente = createLocalClient({ store: store4, person: ana });
  await cliente.houses.list();
  // El paquete se ha abierto y sus eventos están en el libro.
  assertEquals((await store4.loadEvents(LIBRO)).length, 1);
  // Y lo que no se entiende sigue guardado (el paquete, ya procesado, no).
  const quedan4 = await store4.loadForeign();
  assertEquals(quedan4.length, 1);
  assertEquals(quedan4[0].id, "f2");
});

/**
 * Espera a que termine el guardado del canal directo.
 *
 * El motor guarda en segundo plano (su contrato no cambia: sigue devolviendo
 * los eventos nuevos): se espera un turno para que la promesa termine.
 */
async function esperaAlGuardado(): Promise<void> {
  await new Promise<void>((resolve) => {
    setTimeout(() => resolve(), 0);
  });
}

/**
 * Un resumen (que esta versión **entiende**) de unos `bytes` bytes.
 *
 * El campo de más no lo mira nadie: lo que importa es que el texto sea un
 * resumen (así no se descarta al estar al día) y que ocupe lo que ocupa.
 */
function resumenPesado(bytes: number): string {
  const cabeza = 'v2|house:h1|{"device":"d1","person":"p1","name":"Móvil","at":1000,' +
    '"versions":{},"nota":"';
  return cabeza + "x".repeat(bytes) + '"}';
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

/** Los bytes en base64url. */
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

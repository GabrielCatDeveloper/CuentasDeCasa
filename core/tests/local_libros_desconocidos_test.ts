// Los libros de un tipo que esta versión **no conoce** (por ejemplo, un
// `plan:…` de una versión que tiene planes): se guardan, se sincronizan y van
// en la copia de seguridad, pero **no** se pliegan. Y ningún sitio del cliente
// falla al encontrarse uno.
// Estos tests son **sin servidor** y **sin red**: un almacén en memoria y un
// buzón de mentira.
import { assert, assertEquals, assertRejects } from "@std/assert";
import { sha256 } from "@noble/hashes/sha2.js";
import {
  ApiError,
  BACKUP_HEADER,
  BACKUP_VERSION,
  canonicalJson,
  createLocalClient,
  createMailbox,
  createMemoryStore,
  createPerson,
  deriveKey,
  exportBackup,
  houseBookName,
  importBackup,
  newerEventsOf,
  open,
  seal,
  sealPackage,
  signEvent,
  unknownBooksOf,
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

/**
 * El reloj de estos tests: un instante **fijo** (para que la copia salga
 * siempre igual).
 */
const AHORA = new Date("2026-12-15T10:00:00Z").getTime();

/** La contraseña con la que se cifra la copia. */
const CONTRASENA = "contraseña-segura";

/** El nombre del libro de un tipo que esta versión no conoce. */
const PLAN = "plan:1234";

/** El tipo de suceso del libro que no se conoce (uno de una versión más nueva). */
const KIND_PLAN = "plan_created";

/** El AAD del bloque de la copia (el del formato). */
const AAD = "cdc-backup-v1";

/** La longitud de la sal de PBKDF2: 16 bytes. */
const SAL = 16;

Deno.test("los libros de un tipo desconocido se guardan pero no se pliegan", async () => {
  const { store, ana, evento } = await almacenConElPlan();

  // El registro: el libro del plan es el único de un tipo que esta versión no
  // conoce (y sale **en el orden** en que vinieron, sin ordenar).
  assertEquals(unknownBooksOf(["house:h1", PLAN, "me:p1"]), [PLAN]);
  assertEquals(unknownBooksOf([PLAN, "house:h1", PLAN]), [PLAN, PLAN]);
  // Los tres libros que esta versión conoce no son desconocidos.
  assertEquals(unknownBooksOf(["house:h1", "me:p1", "pair:a:b"]), []);
  assertEquals(unknownBooksOf([]), []);

  const cliente = createLocalClient({ store, person: ana, now: () => AHORA });
  // Una casa de verdad: para que la lista de casas no esté vacía (y se vea que
  // el libro del plan **no** sale como si fuera una casa).
  const casa = await cliente.houses.create("Piso");

  // La lista de casas: solo la casa (el libro del plan no es una casa).
  const casas = await cliente.houses.list();
  assertEquals(casas.map((una) => una.id), [casa.id]);

  // Los dispositivos: no fallan (el libro del plan no les afecta).
  const dispositivos = await cliente.devices.mine();
  assertEquals(dispositivos.length, 1);
  assertEquals(dispositivos[0].self, true);
  // Los de la casa: tampoco.
  assertEquals((await cliente.devices.house(casa.id)).length, 0);

  // El historial: no falla (ni sale el suceso del libro que no se conoce).
  const casaEventos = await store.loadEvents(houseBookName(casa.id));
  assertEquals(casaEventos.length, 1);
  assertEquals((await cliente.history.delivery(casa.id, casaEventos[0].id)).mine.of, 1);
  assertEquals(await cliente.history.myRejected(casa.id), []);
  assertEquals(await cliente.history.possibleDuplicates(casa.id), []);
  // Y la cuenta personal: tampoco.
  assertEquals((await cliente.account.summary()).people.length, 0);

  // El suceso del libro que no se conoce **no se pliega**: no cuenta ni como
  // suceso de una versión más nueva (ese libro entero no se pliega).
  assertEquals(newerEventsOf(PLAN, [evento]), []);

  // El libro del plan sigue **guardado**, con su suceso (no se ha perdido) y
  // con su clave.
  assertEquals((await store.loadEvents(PLAN)).map((ev) => ev.id), [evento.id]);
  assertEquals((await store.loadBookKeys(PLAN)).length, 1);
  // Y el almacén tiene los tres libros: el de la casa, el propio (que se crea
  // al pedir la cuenta) y el del plan (el desconocido: se guarda como los
  // demás).
  const libros = await store.listBooks();
  assertEquals(libros.length, 3);
  assert(libros.includes(PLAN));
  assert(libros.includes(houseBookName(casa.id)));
});

Deno.test("un libro de un tipo desconocido se sincroniza y va en la copia", async () => {
  const { store, ana, evento, clave } = await almacenConElPlan();

  // El buzón de mentira: lo que el cliente manda llega aquí.
  const popdata = new PopdataFalso();
  const cliente = createLocalClient({ store, popdata, person: ana, now: () => AHORA });
  await cliente.houses.create("Piso");

  // El libro del plan **se manda**: su resumen sale con su nombre (como el de
  // cualquier otro libro) y va solo a los dispositivos de esta persona (no se
  // sabe de quién es el libro, así que no se inventa: la lista de miembros va
  // vacía).
  const resúmenes = popdata.puts.filter((put) => textoDe(put.blob).startsWith(`v2|${PLAN}|`));
  assertEquals(resúmenes.length, 1);
  assertEquals(resúmenes[0].to, [ana.personId]);

  // Y el buzón de verdad lo manda como cualquier otro libro: un paquete con su
  // nombre en claro (para saber de quién es sin la clave).
  const libro: MailboxBook = {
    name: PLAN,
    epoch: 1,
    events: [evento],
    versions: { [`${ana.personId}/d1`]: 1 },
    members: [],
  };
  const buzon = createMailbox({
    popdata,
    store,
    personId: ana.personId,
    books: { [PLAN]: libro },
  });
  assertEquals(await buzon.publish(libro), 1);
  const partes = textoDe(popdata.puts[popdata.puts.length - 1].blob).split("|");
  assertEquals(partes[0], PLAN);
  assertEquals(partes[1], "1");

  // Y se **recibe**: un paquete con sus sucesos entra en el libro del otro
  // dispositivo (sin lanzar).
  const sobre = sealPackage({ book: PLAN, epoch: 1, events: [evento] }, deBase64Url(clave));
  const receptor = new PopdataFalso();
  receptor.buzon = [{ id: "p1", blob: aBase64Estandar(`${PLAN}|1|${sobre}`), at: 0 }];
  const storeReceptor = createMemoryStore();
  await storeReceptor.saveBookKey(PLAN, 1, clave);
  const buzonReceptor = createMailbox({
    popdata: receptor,
    store: storeReceptor,
    personId: ana.personId,
    books: { [PLAN]: { ...libro, events: [], versions: {} } },
  });
  assertEquals(await buzonReceptor.collect(), 1);
  assertEquals((await storeReceptor.loadEvents(PLAN)).map((ev) => ev.id), [evento.id]);

  // La copia de seguridad: el libro del plan **entra** (con su clave y su
  // suceso) y **nada** va en claro.
  const texto = await exportBackup(CONTRASENA, { store, now: () => AHORA });
  assertEquals(texto.split("\n")[0], BACKUP_HEADER);
  assert(!texto.includes(PLAN));
  assert(!texto.includes(KIND_PLAN));
  assert(!texto.includes(ana.personId));

  // Importarla en otro dispositivo deja el libro del plan tal cual (y el
  // almacén lo tiene).
  const otroStore = createMemoryStore();
  await importBackup(texto, CONTRASENA, { store: otroStore });
  assertEquals((await otroStore.loadEvents(PLAN)).map((ev) => ev.id), [evento.id]);
  assertEquals(await otroStore.loadBookKeys(PLAN), [{ epoch: 1, key: clave }]);
  assert((await otroStore.listBooks()).includes(PLAN));
});

Deno.test("una copia de una version mas nueva no se puede abrir", async () => {
  const { store, ana, evento } = await almacenConElPlan();
  // El formato de la copia que conoce esta versión.
  assertEquals(BACKUP_VERSION, 1);

  // La copia de este dispositivo (su bloque lleva la `v` del formato).
  const texto = await exportBackup(CONTRASENA, { store, now: () => AHORA });
  assertEquals(bloqueDe(texto, CONTRASENA)["v"], 1);

  // La misma copia, pero de una versión **más nueva** de la app (su `v` es 2).
  const nuevo = copiaConVersion(texto, CONTRASENA, 2);
  assertEquals(bloqueDe(nuevo, CONTRASENA)["v"], 2);

  // Importarla falla con el `code` de la épica.
  const error = await assertRejects(
    () => importBackup(nuevo, CONTRASENA, { store }),
    ApiError,
  );
  assertEquals(error.code, "backup_newer_version");
  assertEquals(error.status, 409);
  assertEquals(
    error.message,
    "Esta copia es de una versión más nueva de la app. Actualiza la app para abrirla.",
  );

  // Y el almacén sigue **como estaba**: la copia no se aplica a medias.
  const identidad = await store.loadIdentity();
  assert(identidad !== null);
  assertEquals(identidad.personId, ana.personId);
  assertEquals((await store.loadEvents(PLAN)).map((ev) => ev.id), [evento.id]);
  assertEquals(await store.listBooks(), [PLAN]);

  // Lo mismo en un dispositivo vacío: no se aplica nada.
  const vacio = createMemoryStore();
  await assertRejects(() => importBackup(nuevo, CONTRASENA, { store: vacio }), ApiError);
  assertEquals(await vacio.loadIdentity(), null);
  assertEquals(await vacio.listBooks(), []);

  // Y una copia cuyo `v` **no se entiende** (no está) falla con el error de
  // siempre (no con el de la versión más nueva).
  const sinVersion = copiaConVersion(texto, CONTRASENA, null);
  const otroError = await assertRejects(
    () => importBackup(sinVersion, CONTRASENA, { store: vacio }),
    Error,
  );
  assertEquals(otroError.message, "la contrasena no abre esta copia");
  assertEquals(await vacio.loadIdentity(), null);
});

/**
 * El almacén del dispositivo: su identidad y un libro de un tipo que esta
 * versión no conoce (con su clave y su suceso).
 */
async function almacenConElPlan(): Promise<{
  store: Store;
  ana: Person;
  evento: Event;
  clave: string;
}> {
  const store = createMemoryStore();
  const ana = createPerson();
  await store.saveIdentity({
    personId: ana.personId,
    signingKey: aBase64Url(ana.signingKey),
    signingPublicKey: ana.signingPublicKey,
    encryptionKey: aBase64Url(ana.encryptionKey),
    encryptionPublicKey: ana.encryptionPublicKey,
    deviceId: "22222222-2222-4222-8222-222222222222",
  });
  const clave = claveDeLibro();
  await store.saveBookKey(PLAN, 1, clave);
  const evento = eventoDelPlan(ana);
  await store.saveEvents(PLAN, [evento]);
  return { store, ana, evento, clave };
}

/** Un suceso firmado del libro que no se conoce (un `kind` de otra versión). */
function eventoDelPlan(ana: Person): Event {
  return signEvent({
    v: 1,
    id: crypto.randomUUID(),
    book: PLAN,
    device: "d1",
    author: ana.personId,
    seq: 1,
    lamport: 1,
    at: AHORA,
    kind: KIND_PLAN,
    data: { planId: "1234" },
  }, ana.signingKey);
}

/**
 * Un cliente de popdata falso: guarda lo que se le manda y devuelve lo que se le
 * da (como en `local_mailbox_test.ts`).
 */
class PopdataFalso implements PopdataClient {
  readonly puts: { to: string[]; blob: string }[] = [];
  readonly acks: string[][] = [];
  buzon: MailItem[] = [];

  put(to: string[], blob: string): Promise<{ id: string; expires: number }> {
    this.puts.push({ to, blob });
    return Promise.resolve({ id: `p${this.puts.length}`, expires: 0 });
  }
  fetch(): Promise<{ items: MailItem[]; more: boolean }> {
    return Promise.resolve({ items: this.buzon, more: false });
  }
  ack(ids: string[]): Promise<void> {
    this.acks.push([...ids]);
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

/**
 * La copia con su `v` cambiada (la de una versión más nueva de la app).
 *
 * El bloque va cifrado: hay que abrirlo, cambiarle el `v` y **volverlo a
 * cifrar** con la misma clave (la que sale de la contraseña y de la sal de la
 * cabecera). Con `version` a `null`, el `v` sale del bloque (una copia de antes
 * de que existiera).
 */
function copiaConVersion(texto: string, password: string, version: number | null): string {
  const lineas = texto.split("\n");
  const lineaFecha = lineas.find((una) => una.startsWith("Fecha: "));
  const lineaBloque = lineas.find((una) => una.startsWith("Bloque: "));
  assert(lineaFecha !== undefined);
  assert(lineaBloque !== undefined);
  const createdAt = Number(lineaFecha.slice("Fecha: ".length));
  // La sal sale de la cabecera (que va en claro), como en el archivo de
  // recuperación.
  const sal = sha256(new TextEncoder().encode(`${AAD}|${createdAt}`)).slice(0, SAL);
  const clave = deriveKey(password, sal).key;
  const aad = new TextEncoder().encode(AAD);
  const sobre = deBase64Url(lineaBloque.slice("Bloque: ".length));
  const abierto: unknown = JSON.parse(
    new TextDecoder().decode(open(clave, sobre, aad)),
  );
  assert(esObjeto(abierto));
  const datos: Record<string, unknown> = abierto;
  if (version === null) delete datos["v"];
  else datos["v"] = version;
  const nuevo = seal(clave, new TextEncoder().encode(canonicalJson(datos)), aad);
  return lineas
    .map((linea) => (linea.startsWith("Bloque: ") ? `Bloque: ${aBase64Url(nuevo)}` : linea))
    .join("\n");
}

/**
 * El bloque de una copia, descifrado con la contraseña: lo que lleva dentro.
 *
 * Se abre aquí (y no con una función del módulo) para mirar **el bloque de
 * verdad**.
 */
function bloqueDe(texto: string, password: string): Record<string, unknown> {
  const lineas = texto.split("\n");
  const linea = lineas.find((una) => una.startsWith("Bloque: "));
  assert(linea !== undefined);
  const fecha = lineas.find((una) => una.startsWith("Fecha: "));
  assert(fecha !== undefined);
  const createdAt = Number(fecha.slice("Fecha: ".length));
  const sal = sha256(new TextEncoder().encode(`${AAD}|${createdAt}`)).slice(0, SAL);
  const clave = deriveKey(password, sal).key;
  const contenido = new TextDecoder().decode(
    open(clave, deBase64Url(linea.slice("Bloque: ".length)), new TextEncoder().encode(AAD)),
  );
  const datos: unknown = JSON.parse(contenido);
  assert(esObjeto(datos));
  return datos;
}

/** Un objeto de JSON: un mapa de cadenas. */
function esObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === "object" && valor !== null;
}

/** Una clave de libro (32 bytes) en base64url, como la guarda el almacén. */
function claveDeLibro(): string {
  return aBase64Url(crypto.getRandomValues(new Uint8Array(32)));
}

/** El texto de un blob en base64 estándar (que se sabe que lo es). */
function textoDe(blob: string): string {
  const binario = atob(blob);
  const bytes = new Uint8Array(binario.length);
  for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i);
  return new TextDecoder().decode(bytes);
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

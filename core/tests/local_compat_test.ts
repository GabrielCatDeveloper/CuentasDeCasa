// La versión de cada dispositivo y el estado de compatibilidad: lo que dice
// cada resumen (la versión de la app y el nivel del protocolo) y lo que el
// cliente contesta cuando se le pregunta «¿hay algo de una versión más nueva?».
// Estos tests son **sin servidor** y **sin red**: solo el almacén en memoria.
import { assert, assertEquals, assertExists } from "@std/assert";
import { sha256 } from "@noble/hashes/sha2.js";
import {
  canonicalJson,
  CORE_PROTOCOL,
  createLocalClient,
  createMemoryStore,
  createPerson,
  deriveKey,
  exportBackup,
  formatSummary,
  houseBookName,
  importBackup,
  open,
  parseSummary,
  seal,
  signEvent,
} from "../mod.ts";
import type { Event, LocalClient, Person, Store, StoredIdentity } from "../mod.ts";

/**
 * El reloj de estos tests: un instante **fijo** (el módulo no mira el reloj).
 */
const AHORA = new Date("2026-12-15T10:00:00Z").getTime();

/** Los sesenta días (el plazo de un dispositivo activo), en milisegundos. */
const SESENTA_DIAS = 60 * 24 * 60 * 60 * 1000;

/** El nombre de un libro de un tipo que esta versión **no** conoce. */
const PLAN = "plan:1234";

/** La contraseña con la que se cifra la copia de seguridad. */
const CONTRASENA = "contraseña-segura";

/** El AAD del bloque de la copia (el del formato). */
const AAD = "cdc-backup-v1";

/** La longitud de la sal de PBKDF2: 16 bytes. */
const SAL = 16;

Deno.test("el resumen lleva la version de la app y el nivel del protocolo", () => {
  const texto = formatSummary("house:h1", {
    device: "d1",
    person: "p1",
    name: "Móvil",
    at: 1000,
    versions: {},
    app: "0.2.0",
    proto: 1,
  });

  // El texto es el de siempre: la marca, el libro y el JSON.
  assert(texto.startsWith("v2|house:h1|"));
  const json = jsonDe(texto);
  // Y el JSON lleva las dos cosas nuevas.
  assertEquals(json["app"], "0.2.0");
  assertEquals(json["proto"], 1);
  // Las claves van en su orden: las de antes y, detrás, las nuevas.
  assertEquals(Object.keys(json), ["device", "person", "name", "at", "versions", "app", "proto"]);

  // Al releerlo se entiende, con su app y su proto.
  const leido = parseSummary(texto);
  assertExists(leido);
  assertEquals(leido.book, "house:h1");
  assertEquals(leido.resumen.app, "0.2.0");
  assertEquals(leido.resumen.proto, 1);
  assertEquals(typeof leido.resumen.proto, "number");

  // Un resumen **sin** `app` ni `proto` (el de una versión anterior a esta):
  // se entiende, y su `proto` es `undefined` (que se trata como 0).
  const sinVersiones = formatSummary("house:h1", {
    device: "d1",
    person: "p1",
    name: "Móvil",
    at: 1000,
    versions: {},
  });
  const jsonViejo = jsonDe(sinVersiones);
  // El JSON **no** lleva las claves (no lleva `"app": null`).
  assertEquals(Object.keys(jsonViejo), ["device", "person", "name", "at", "versions"]);
  const leidoViejo = parseSummary(sinVersiones);
  assertExists(leidoViejo);
  assertEquals(leidoViejo.resumen.app, undefined);
  assertEquals(leidoViejo.resumen.proto, undefined);

  // Y el resumen **viejo** de verdad ("<libro>|<versiones>"): se entiende, y su
  // `proto` es `undefined` (es de una versión anterior a esta: su nivel es 0).
  const antiguo = parseSummary('house:h1|{"p1/d1":3}');
  assertExists(antiguo);
  assertEquals(antiguo.book, "house:h1");
  assertEquals(antiguo.resumen.versions, { "p1/d1": 3 });
  assertEquals(antiguo.resumen.proto, undefined);
});

Deno.test("los resumenes con campos de mas se entienden", () => {
  // Un resumen con un campo de más (de una versión más nueva): se entiende (el
  // campo que no se conoce se ignora).
  const leido = parseSummary(
    'v2|house:h1|{"device":"d1","person":"p1","name":"Móvil","at":1000,"versions":{},' +
      '"app":"0.2.0","proto":1,"futuro":{"lo":["que","sea"]}}',
  );
  assertExists(leido);
  assertEquals(leido.resumen.app, "0.2.0");
  assertEquals(leido.resumen.proto, 1);

  // Un `app` que **no** es una cadena: el resumen no se entiende.
  assertEquals(
    parseSummary(
      'v2|house:h1|{"device":"d1","person":"p1","name":"Móvil","at":1000,"versions":{},"app":5}',
    ),
    null,
  );
  // Y un `proto` que **no** es un número: tampoco.
  assertEquals(
    parseSummary(
      'v2|house:h1|{"device":"d1","person":"p1","name":"Móvil","at":1000,"versions":{},' +
        '"proto":"uno"}',
    ),
    null,
  );
});

Deno.test("compat.status dice que hay una version mas nueva", async () => {
  // **Sin** nada raro: no hay nada de una versión más nueva.
  const limpio = await clienteConCasa();
  const estado = await limpio.client.compat.status();
  assertEquals(estado.newerVersion, false);
  assertEquals(estado.newerEvents, 0);
  assertEquals(estado.unknownBooks, 0);
  assertEquals(estado.storedMessages, 0);
  assertEquals(estado.olderPeers, []);
  assertEquals(estado.booksNeedingUpdate, []);

  // Con un suceso de un `kind` que esta versión **no conoce** (una foto): es un
  // evento de una versión más nueva.
  const conFoto = await clienteConCasa();
  await anadeSuceso(conFoto, conFoto.ana, "photo_added", { photoId: "f1" }, 1, 2);
  const conEvento = await conFoto.client.compat.status();
  assertEquals(conEvento.newerEvents, 1);
  assertEquals(conEvento.newerVersion, true);

  // Con un libro de un tipo que esta versión **no conoce**: no se pliega (y no
  // cuenta como evento nuevo), pero hay que avisar.
  const conPlan = await clienteConCasa();
  await conPlan.store.saveEvents(PLAN, [sucesoDe(conPlan.ana, PLAN, "plan_created", 1, 1)]);
  const conDesconocido = await conPlan.client.compat.status();
  assertEquals(conDesconocido.unknownBooks, 1);
  // Los sucesos de ese libro **no** cuentan como eventos nuevos (no se pliegan).
  assertEquals(conDesconocido.newerEvents, 0);
  assertEquals(conDesconocido.newerVersion, true);

  // Con un mensaje guardado (que el dispositivo **no entendió**): también hay
  // que avisar.
  const conMensaje = await clienteConCasa();
  await conMensaje.store.saveForeign([
    { id: "m1", text: "esto viene de una versión más nueva", at: AHORA },
  ]);
  const conGuardado = await conMensaje.client.compat.status();
  assertEquals(conGuardado.storedMessages, 1);
  assertEquals(conGuardado.newerVersion, true);

  // Y esos mensajes van también en la **copia de seguridad** (si no, al
  // restaurarla en otro dispositivo se perderían).
  await conMensaje.store.saveIdentity(identidadDe(conMensaje.ana));
  const copia = await exportBackup(CONTRASENA, { store: conMensaje.store, now: () => AHORA });
  const restaurado = createMemoryStore();
  await importBackup(copia, CONTRASENA, { store: restaurado });
  assertEquals((await restaurado.loadForeign()).map((mensaje) => mensaje.id), ["m1"]);
  // Una copia de una versión **anterior** (sin la clave `foreign`): se importa
  // igual (y no deja ningún mensaje guardado).
  const sinMensajes = createMemoryStore();
  await importBackup(copiaSinForeign(copia, CONTRASENA), CONTRASENA, { store: sinMensajes });
  assertEquals(await sinMensajes.loadForeign(), []);

  // Con un `book_requires` de una versión más nueva en una casa: el libro
  // necesita una versión más nueva para plegarse bien.
  const conAviso = await clienteConCasa();
  await anadeSuceso(
    conAviso,
    conAviso.ana,
    "book_requires",
    { proto: 99, reason: "feature" },
    1,
    2,
    conAviso.ana,
    AHORA - 10,
  );
  const conBookRequires = await conAviso.client.compat.status();
  assertEquals(conBookRequires.booksNeedingUpdate.length, 1);
  assertEquals(conBookRequires.booksNeedingUpdate[0].book, houseBookName(conAviso.houseId));
  assertEquals(conBookRequires.booksNeedingUpdate[0].name, "Piso");
  assertEquals(conBookRequires.booksNeedingUpdate[0].since, AHORA - 10);
  assertEquals(conBookRequires.newerVersion, true);

  // Y los **`olderPeers`**: las personas con las que se comparte un libro y
  // cuya versión es más antigua.
  const conGente = await clienteConCasa();
  const bea = createPerson();
  const carlos = createPerson();
  // Bea y Carlos entran en la casa (los mete Ana, que es su admin).
  await anadeSuceso(
    conGente,
    conGente.ana,
    "member_added",
    {
      personId: bea.personId,
      role: "editor",
      signingPublicKey: bea.signingPublicKey,
      encryptionPublicKey: bea.encryptionPublicKey,
    },
    1,
    2,
  );
  await anadeSuceso(
    conGente,
    conGente.ana,
    "member_added",
    {
      personId: carlos.personId,
      role: "member",
      signingPublicKey: carlos.signingPublicKey,
      encryptionPublicKey: carlos.encryptionPublicKey,
    },
    2,
    3,
  );
  // Y Bea firma su nombre en la casa (con un `member_profile`): es el nombre
  // que sale en los avisos.
  await anadeSuceso(conGente, bea, "member_profile", { name: "Bea" }, 1, 4, bea, AHORA - 20);
  // Los dispositivos que se saben de cada uno:
  // - el de Bea, **activo** y con una versión antigua: es una `olderPeer`.
  await guardaDispositivo(conGente, bea.personId, "d2", "Móvil de Bea", 0, AHORA);
  // - el de Carlos, activo pero con la **misma** versión: no sale.
  await guardaDispositivo(conGente, carlos.personId, "d3", "PC de Carlos", CORE_PROTOCOL, AHORA);
  // - el otro de Carlos, con una versión antigua pero **inactivo** (hace más de
  //   60 días): no sale (no cuenta para nada).
  await guardaDispositivo(
    conGente,
    carlos.personId,
    "d4",
    "Tablet de Carlos",
    0,
    AHORA - SESENTA_DIAS - 1,
  );
  // - y un dispositivo **de Ana** (quien pregunta), con una versión antigua:
  //   no sale (esta versión es la suya).
  await guardaDispositivo(conGente, conGente.ana.personId, "d5", "PC de Ana", 0, AHORA);

  const conPeers = await conGente.client.compat.status();
  assertEquals(conPeers.olderPeers.length, 1);
  assertEquals(conPeers.olderPeers[0].personId, bea.personId);
  assertEquals(conPeers.olderPeers[0].name, "Bea");
  assertEquals(conPeers.olderPeers[0].deviceName, "Móvil de Bea");
});

/**
 * El cliente de Ana con una casa llamada «Piso» (y el almacén donde está).
 */
async function clienteConCasa(): Promise<{
  store: Store;
  client: LocalClient;
  houseId: string;
  ana: Person;
}> {
  const store = createMemoryStore();
  const ana = createPerson();
  const client = createLocalClient({ store, person: ana, now: () => AHORA });
  const casa = await client.houses.create("Piso");
  return { store, client, houseId: casa.id, ana };
}

/**
 * Añade un suceso al libro de la casa (como si lo trajera otro dispositivo).
 *
 * Va firmado por quien lo escribe (para que el libro lo acepte) y con su `seq`
 * y su `lamport` (para que no haya huecos).
 */
async function anadeSuceso(
  contexto: { store: Store; houseId: string },
  persona: Person,
  kind: string,
  data: Record<string, unknown>,
  seq: number,
  lamport: number,
  autor?: Person,
  at?: number,
): Promise<void> {
  const nombre = houseBookName(contexto.houseId);
  const evento = sucesoDe(
    autor ?? persona,
    nombre,
    kind,
    seq,
    lamport,
    data,
    at ?? AHORA,
  );
  await contexto.store.saveEvents(nombre, [...(await contexto.store.loadEvents(nombre)), evento]);
}

/**
 * Un suceso firmado: el que sea, con su `seq` y su `lamport`.
 */
function sucesoDe(
  persona: Person,
  book: string,
  kind: string,
  seq: number,
  lamport: number,
  data: Record<string, unknown> = {},
  at: number = AHORA,
): Event {
  return signEvent({
    v: 1,
    id: crypto.randomUUID(),
    book,
    device: `d-${persona.personId.slice(0, 4)}`,
    author: persona.personId,
    seq,
    lamport,
    at,
    kind,
    data,
  }, persona.signingKey);
}

/**
 * Guarda lo que se sabe del dispositivo de alguien (su fila en el almacén).
 */
async function guardaDispositivo(
  contexto: { store: Store; houseId: string },
  personId: string,
  deviceId: string,
  name: string,
  proto: number,
  at: number,
): Promise<void> {
  await contexto.store.saveDeviceState(houseBookName(contexto.houseId), {
    personId,
    deviceId,
    name,
    versions: {},
    proto,
    at,
    receivedAt: at,
  });
}

/**
 * El JSON de un resumen: lo que va detrás de la segunda barra.
 */
function jsonDe(texto: string): Record<string, unknown> {
  const primera = texto.indexOf("|");
  const segunda = texto.indexOf("|", primera + 1);
  const datos: unknown = JSON.parse(texto.slice(segunda + 1));
  assert(esObjeto(datos));
  return datos;
}

/**
 * La identidad de una persona, como la guarda el almacén.
 */
function identidadDe(persona: Person): StoredIdentity {
  return {
    personId: persona.personId,
    signingKey: aBase64Url(persona.signingKey),
    signingPublicKey: persona.signingPublicKey,
    encryptionKey: aBase64Url(persona.encryptionKey),
    encryptionPublicKey: persona.encryptionPublicKey,
    deviceId: "22222222-2222-4222-8222-222222222222",
  };
}

/**
 * La copia con el bloque **sin** los mensajes guardados (la de una versión
 * anterior a esta): se abre el bloque, se quita la clave `foreign` y se vuelve
 * a cifrar con la misma clave.
 */
function copiaSinForeign(texto: string, password: string): string {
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
  const datos: unknown = JSON.parse(new TextDecoder().decode(open(clave, sobre, aad)));
  assert(esObjeto(datos));
  delete datos["foreign"];
  const nuevo = seal(clave, new TextEncoder().encode(canonicalJson(datos)), aad);
  return lineas
    .map((linea) => (linea.startsWith("Bloque: ") ? `Bloque: ${aBase64Url(nuevo)}` : linea))
    .join("\n");
}

/** Un objeto de JSON: un mapa de cadenas. */
function esObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === "object" && valor !== null;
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

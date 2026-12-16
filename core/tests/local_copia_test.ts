// Los tests de la copia de seguridad: **sin servidor** y **sin red** (un
// almacén en memoria y nada más).
import { assert, assertEquals, assertRejects } from "@std/assert";
import { sha256 } from "@noble/hashes/sha2.js";
import {
  BACKUP_HEADER,
  createMemoryStore,
  deriveKey,
  exportBackup,
  importBackup,
  open,
} from "../mod.ts";
import type { Event, StoredDevice, StoredIdentity } from "../mod.ts";

/** El reloj de estos tests: un instante fijo (para que la copia salga siempre igual). */
const AHORA = new Date("2026-12-12T10:00:00Z").getTime();

/** La contraseña con la que se cifra la copia. */
const CONTRASENA = "contraseña-segura";

/** El `personId` de Ana (el de la copia). */
const PERSONA = "11111111-1111-4111-8111-111111111111";

/** El AAD del bloque de la copia (el del formato). */
const AAD = "cdc-backup-v1";

/** La longitud de la sal de PBKDF2: 16 bytes. */
const SAL = 16;

Deno.test("la copia se lleva todos los libros", async () => {
  const store = createMemoryStore();
  const identidad: StoredIdentity = {
    personId: PERSONA,
    signingKey: "clave-de-firma-privada",
    signingPublicKey: "clave-de-firma-publica",
    encryptionKey: "clave-de-cifrado-privada",
    encryptionPublicKey: "clave-de-cifrado-publica",
    deviceId: "22222222-2222-4222-8222-222222222222",
  };
  await store.saveIdentity(identidad);

  // Ana tiene tres libros: una casa, el propio y uno de pareja. Se guardan
  // **desordenados** (el de pareja el primero), para que se vea que la lista
  // sale ordenada.
  const casa = "house:h1";
  const propio = `me:${PERSONA}`;
  const pareja = "pair:p2:p3";
  await store.saveBookKey(pareja, 1, "clave-de-la-pareja");
  await store.saveBookKey(propio, 1, "clave-del-propio");
  await store.saveBookKey(casa, 1, "clave-de-la-casa");
  await store.saveEvents(pareja, [evento("e4", pareja, "debt_created", 1)]);
  await store.saveEvents(propio, [evento("e3", propio, "contact_created", 1)]);
  await store.saveEvents(casa, [
    evento("e1", casa, "house_created", 1),
    evento("e2", casa, "expense_created", 2),
  ]);

  // Los libros del dispositivo salen ordenados y sin repetir.
  assertEquals(await store.listBooks(), [casa, propio, pareja]);

  const texto = await exportBackup(CONTRASENA, { store, now: () => AHORA });

  // El texto lleva la cabecera, la fecha, los libros y el bloque.
  const lineas = texto.split("\n");
  assertEquals(lineas.length, 4);
  assertEquals(lineas[0], BACKUP_HEADER);
  assertEquals(lineas[0], "CuentasDeCasa · copia de seguridad");
  assert(lineas[1].startsWith("Fecha: "));
  assertEquals(lineas[1], `Fecha: ${AHORA}`);
  assertEquals(lineas[2], "Libros: 3");
  assert(lineas[3].startsWith("Bloque: "));
  assert(lineas[3].slice("Bloque: ".length).length > 0);

  // Y **nada** va en claro: ni los nombres de los libros, ni el tipo de los
  // sucesos, ni el id de Ana.
  assert(!texto.includes("house:h1"));
  assert(!texto.includes("me:"));
  assert(!texto.includes("pair:"));
  assert(!texto.includes("expense_created"));
  assert(!texto.includes(PERSONA));

  // Importarla en un dispositivo nuevo deja lo mismo.
  const otroStore = createMemoryStore();
  await importBackup(texto, CONTRASENA, { store: otroStore });

  const identidadNueva = await otroStore.loadIdentity();
  assert(identidadNueva !== null);
  assertEquals(identidadNueva.personId, identidad.personId);
  assertEquals(identidadNueva.signingKey, identidad.signingKey);
  assertEquals(identidadNueva.signingPublicKey, identidad.signingPublicKey);
  assertEquals(identidadNueva.encryptionKey, identidad.encryptionKey);
  assertEquals(identidadNueva.encryptionPublicKey, identidad.encryptionPublicKey);
  assertEquals(identidadNueva.deviceId, identidad.deviceId);

  assertEquals(await otroStore.listBooks(), [casa, propio, pareja]);

  // Los eventos van **tal cual** (con su firma y su tipo de suceso) y en el
  // mismo orden.
  assertEquals(await otroStore.loadEvents(casa), [
    evento("e1", casa, "house_created", 1),
    evento("e2", casa, "expense_created", 2),
  ]);
  assertEquals((await otroStore.loadEvents(propio)).map((ev) => ev.id), ["e3"]);
  assertEquals((await otroStore.loadEvents(pareja)).map((ev) => ev.id), ["e4"]);

  assertEquals(await otroStore.loadBookKeys(casa), [{ epoch: 1, key: "clave-de-la-casa" }]);
  assertEquals(await otroStore.loadBookKeys(propio), [{ epoch: 1, key: "clave-del-propio" }]);
  assertEquals(await otroStore.loadBookKeys(pareja), [{ epoch: 1, key: "clave-de-la-pareja" }]);

  // La lista de libros es la **unión** de los que tienen eventos y los que
  // tienen clave: un libro puede estar solo en uno de los dos (o en los dos).
  await store.saveEvents("house:solo-eventos", [
    evento("e5", "house:solo-eventos", "house_created", 1),
  ]);
  await store.saveBookKey("house:solo-clave", 1, "clave-sin-eventos");
  const todos = [
    "house:h1",
    "house:solo-clave",
    "house:solo-eventos",
    `me:${PERSONA}`,
    "pair:p2:p3",
  ];
  assertEquals(await store.listBooks(), todos);

  // Y la copia se lleva también esos dos libros: el que solo tiene eventos y
  // el que solo tiene clave.
  const textoTodo = await exportBackup(CONTRASENA, { store, now: () => AHORA });
  assertEquals(textoTodo.split("\n")[2], "Libros: 5");
  const otroStoreTodo = createMemoryStore();
  await importBackup(textoTodo, CONTRASENA, { store: otroStoreTodo });
  assertEquals(await otroStoreTodo.listBooks(), todos);
});

Deno.test("importarla en un dispositivo nuevo deja lo mismo", async () => {
  const store = createMemoryStore();
  const identidad: StoredIdentity = {
    personId: PERSONA,
    signingKey: "clave-de-firma-privada",
    signingPublicKey: "clave-de-firma-publica",
    encryptionKey: "clave-de-cifrado-privada",
    encryptionPublicKey: "clave-de-cifrado-publica",
    deviceId: "22222222-2222-4222-8222-222222222222",
  };
  await store.saveIdentity(identidad);

  // Ana tiene dos libros: una casa (con dos épocas de clave) y el propio. Se
  // guardan **desordenados** (el propio el primero).
  const casa = "house:h2";
  const propio = `me:${PERSONA}`;
  await store.saveBookKey(propio, 1, "clave-del-propio");
  await store.saveBookKey(casa, 2, "clave-de-la-casa-epoca-2");
  await store.saveBookKey(casa, 1, "clave-de-la-casa-epoca-1");
  await store.saveEvents(propio, [evento("e3", propio, "contact_created", 1)]);
  await store.saveEvents(casa, [
    evento("e1", casa, "house_created", 1),
    evento("e2", casa, "expense_created", 2),
  ]);

  // Y el dispositivo sabe de otro aparato de la casa, y hay un cambio
  // descartado.
  const fila: StoredDevice = {
    personId: "p2",
    deviceId: "d2",
    name: "Ordenador de Bea",
    versions: { "p2/d2": 7 },
    proto: 1,
    at: 1700000000000,
    receivedAt: 1700000001000,
  };
  await store.saveDeviceState(casa, fila);
  await store.saveDismissed(["d1"]);

  // Los libros del dispositivo salen ordenados y sin repetir.
  assertEquals(await store.listBooks(), [casa, propio]);

  const texto = await exportBackup(CONTRASENA, { store, now: () => AHORA });

  // La cabecera dice cuántos **libros** hay (no cuántas claves): la casa tiene
  // dos épocas de clave, pero es un solo libro.
  assertEquals(texto.split("\n")[2], "Libros: 2");

  const otroStore = createMemoryStore();
  await importBackup(texto, CONTRASENA, { store: otroStore });

  // La identidad, los seis campos, uno a uno.
  const identidadNueva = await otroStore.loadIdentity();
  assert(identidadNueva !== null);
  assertEquals(identidadNueva.personId, identidad.personId);
  assertEquals(identidadNueva.signingKey, identidad.signingKey);
  assertEquals(identidadNueva.signingPublicKey, identidad.signingPublicKey);
  assertEquals(identidadNueva.encryptionKey, identidad.encryptionKey);
  assertEquals(identidadNueva.encryptionPublicKey, identidad.encryptionPublicKey);
  assertEquals(identidadNueva.deviceId, identidad.deviceId);

  // Los nombres de los libros, los mismos y en el mismo orden.
  assertEquals(await otroStore.listBooks(), [casa, propio]);

  // Los eventos de cada libro, los mismos y en el mismo orden.
  assertEquals((await otroStore.loadEvents(casa)).map((ev) => ev.id), ["e1", "e2"]);
  assertEquals((await otroStore.loadEvents(propio)).map((ev) => ev.id), ["e3"]);

  // Las claves de cada libro: las mismas épocas y las mismas claves.
  assertEquals(await otroStore.loadBookKeys(casa), [
    { epoch: 2, key: "clave-de-la-casa-epoca-2" },
    { epoch: 1, key: "clave-de-la-casa-epoca-1" },
  ]);
  assertEquals(await otroStore.loadBookKeys(propio), [{ epoch: 1, key: "clave-del-propio" }]);

  // Lo que sabe de los dispositivos, igual (con sus versiones y sus fechas).
  assertEquals(await otroStore.loadDeviceStates(casa), [fila]);

  // Y los descartados, los mismos.
  assertEquals(await otroStore.loadDismissed(), ["d1"]);

  // En el bloque los libros van **ordenados por nombre** y las épocas de la
  // más nueva a la más vieja: el almacén las ordena por su cuenta, así que
  // esto solo se ve abriendo la copia con la contraseña.
  const bloque = bloqueDe(texto, CONTRASENA);
  assertEquals(entradasDe(bloque), [
    { name: casa, epoch: 2, key: "clave-de-la-casa-epoca-2" },
    { name: casa, epoch: 1, key: "clave-de-la-casa-epoca-1" },
    { name: propio, epoch: 1, key: "clave-del-propio" },
  ]);

  // Y la copia sale **igual** en dos dispositivos con lo mismo: el bloque es
  // el mismo (el sobre no, porque su nonce es aleatorio).
  const otroTexto = await exportBackup(CONTRASENA, { store, now: () => AHORA });
  assertEquals(bloqueDe(otroTexto, CONTRASENA), bloque);
});

Deno.test("la contraseña equivocada no abre la copia", async () => {
  const store = createMemoryStore();
  await store.saveIdentity({
    personId: PERSONA,
    signingKey: "clave-de-firma-privada",
    signingPublicKey: "clave-de-firma-publica",
    encryptionKey: "clave-de-cifrado-privada",
    encryptionPublicKey: "clave-de-cifrado-publica",
    deviceId: "22222222-2222-4222-8222-222222222222",
  });
  await store.saveBookKey("house:h1", 1, "clave-de-la-casa");
  await store.saveEvents("house:h1", [evento("e1", "house:h1", "house_created", 1)]);

  const texto = await exportBackup(CONTRASENA, { store, now: () => AHORA });

  // Con otra contraseña, la copia no se abre.
  const otroStore = createMemoryStore();
  const error = await assertRejects(
    () => importBackup(texto, "contraseña-mala", { store: otroStore }),
    Error,
  );
  assertEquals(error.message, "la contrasena no abre esta copia");

  // Y el dispositivo nuevo **sigue vacío**: la copia no se aplica a medias.
  assertEquals(await otroStore.loadIdentity(), null);
  assertEquals(await otroStore.listBooks(), []);

  // Un texto que no es una copia tampoco vale.
  const otroError = await assertRejects(
    () => importBackup("Lista de la compra", CONTRASENA, { store: otroStore }),
    Error,
  );
  assertEquals(otroError.message, "ese archivo no es una copia de seguridad");

  // Y una copia sin contraseña no se hace.
  const vacio = await assertRejects(
    () => exportBackup("", { store, now: () => AHORA }),
    Error,
  );
  assertEquals(vacio.message, "la contrasena no vale");
});

/** Un evento de libro, con lo que el test necesita cambiar. */
function evento(id: string, book: string, kind: string, lamport: number): Event {
  return {
    v: 1,
    id,
    book,
    author: "a1",
    device: "d1",
    seq: 1,
    lamport,
    at: 1700000000000,
    kind,
    data: {},
    sig: "firma",
  };
}

/**
 * El bloque de una copia, descifrado con la contraseña: lo que lleva dentro.
 *
 * Se abre aquí (y no con una función del módulo) para mirar **el bloque de
 * verdad**: el orden de las épocas y lo que lleva dentro.
 */
function bloqueDe(texto: string, password: string): Record<string, unknown> {
  const lineas = texto.split("\n");
  const linea = lineas.find((una) => una.startsWith("Bloque: "));
  assert(linea !== undefined);
  const sobre = deBase64Url(linea.slice("Bloque: ".length));
  assert(sobre !== null);
  const fecha = lineas.find((una) => una.startsWith("Fecha: "));
  assert(fecha !== undefined);
  const createdAt = Number(fecha.slice("Fecha: ".length));
  // La sal sale de la cabecera (que va en claro), como en el archivo de
  // recuperación.
  const sal = sha256(new TextEncoder().encode(`${AAD}|${createdAt}`)).slice(0, SAL);
  const clave = deriveKey(password, sal).key;
  const contenido = new TextDecoder().decode(
    open(clave, sobre, new TextEncoder().encode(AAD)),
  );
  const datos: unknown = JSON.parse(contenido);
  assert(esObjeto(datos));
  return datos;
}

/** Las entradas de libro del bloque: su nombre, su época y su clave. */
function entradasDe(
  bloque: Record<string, unknown>,
): { name: string; epoch: number; key: string }[] {
  const books: unknown = bloque["books"];
  assert(Array.isArray(books));
  const lista: unknown[] = books;
  const entradas: { name: string; epoch: number; key: string }[] = [];
  for (const bruto of lista) {
    assert(esObjeto(bruto));
    const name = bruto["name"];
    const epoch = bruto["epoch"];
    const key = bruto["key"];
    assert(typeof name === "string" && typeof epoch === "number" && typeof key === "string");
    entradas.push({ name, epoch, key });
  }
  return entradas;
}

/** Un objeto de JSON: un mapa de cadenas. */
function esObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === "object" && valor !== null;
}

/** Los bytes de un texto en base64url, o `null` si el texto no lo es. */
function deBase64Url(texto: string): Uint8Array | null {
  if (texto.length === 0 || texto.length % 4 === 1) return null;
  if (!/^[A-Za-z0-9_-]+$/.test(texto)) return null;
  const conRelleno = texto.replace(/-/g, "+").replace(/_/g, "/");
  const relleno = (4 - (conRelleno.length % 4)) % 4;
  try {
    const binario = atob(conRelleno + "=".repeat(relleno));
    const bytes = new Uint8Array(binario.length);
    for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i);
    return bytes;
  } catch {
    return null;
  }
}

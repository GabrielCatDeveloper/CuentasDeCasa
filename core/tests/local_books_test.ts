import { assert, assertEquals, assertThrows } from "@std/assert";
import { x25519 } from "@noble/curves/ed25519.js";
import {
  createPerson,
  hkdfSha256,
  houseBookName,
  meBookKey,
  meBookName,
  newHouseKey,
  open,
  openPackage,
  openPackageWithKeys,
  packageAad,
  pairBookKey,
  pairBookName,
  sealPackage,
  signEvent,
} from "../mod.ts";
import type { Event, Package, Person } from "../mod.ts";

Deno.test("el libro de cada persona es el mismo en sus dispositivos", () => {
  const ana = createPerson();
  const bea = createPerson();

  // El nombre del libro propio lleva el id de la persona.
  assertEquals(meBookName(ana.personId), `me:${ana.personId}`);
  assertEquals(meBookName(bea.personId), `me:${bea.personId}`);

  // El de la casa, el id de la casa.
  assertEquals(houseBookName("h1"), "house:h1");

  // El de pareja dice lo mismo en los dos lados, da igual quién pregunta.
  const uno = pairBookName(ana.personId, bea.personId);
  const otro = pairBookName(bea.personId, ana.personId);
  assertEquals(uno, otro);
  assert(uno.startsWith("pair:"));
  // Y lleva los dos ids, separados por ":".
  const partes = uno.split(":");
  assertEquals(partes.length, 3);
  assert(partes[1] === ana.personId || partes[1] === bea.personId);
  assert(partes[2] === ana.personId || partes[2] === bea.personId);

  // La clave del libro propio: 32 bytes, y la misma en los distintos
  // dispositivos de la persona (que tienen la misma clave de persona).
  const clave = meBookKey(ana);
  assertEquals(clave.length, 32);
  assert(mismosBytes(clave, meBookKey(ana)));

  // Y sale de la clave de cifrado de la persona (la X25519), con el `info`
  // del diseño.
  const derivada = hkdfSha256(
    ana.encryptionKey,
    32,
    undefined,
    new TextEncoder().encode("cdc-me-v1"),
  );
  assert(mismosBytes(clave, derivada));

  // Dos personas distintas no tienen la misma clave.
  assert(!mismosBytes(clave, meBookKey(bea)));
});

Deno.test("el libro de pareja lo abren los dos", () => {
  const ana = createPerson();
  const bea = createPerson();

  // El secreto compartido sale igual en los dos lados: los dos abren el mismo
  // libro de pareja.
  const desdeAna = pairBookKey(ana, bea);
  const desdeBea = pairBookKey(bea, ana);
  assertEquals(desdeAna.length, 32);
  assert(mismosBytes(desdeAna, desdeBea));

  // Y sale del secreto compartido de las dos personas, con el `info` del diseño.
  const compartido = x25519.getSharedSecret(
    ana.encryptionKey,
    deBase64Url(bea.encryptionPublicKey),
  );
  const esperada = hkdfSha256(
    compartido,
    32,
    undefined,
    new TextEncoder().encode("cdc-pair-v1"),
  );
  assert(mismosBytes(desdeAna, esperada));

  // Y no es la clave del libro propio de Ana: cada libro tiene la suya.
  assert(!mismosBytes(desdeAna, meBookKey(ana)));
});

Deno.test("el paquete solo lo abre la clave de su libro", () => {
  const ana = createPerson();

  // La clave de casa es aleatoria: cada llamada da una distinta.
  const clave = newHouseKey();
  const otra = newHouseKey();
  assertEquals(clave.length, 32);
  assert(!mismosBytes(clave, otra));

  const evento = eventoDeAna(ana, "house:h1");
  const pkg: Package = { book: "house:h1", epoch: 1, events: [evento] };
  const sobre = sealPackage(pkg, clave);

  // El AAD ata el sobre a este libro y esta época.
  assert(mismosBytes(packageAad("house:h1", 1), new TextEncoder().encode("cdc-v1|house:h1|1")));

  // Y lo que se cifra es el JSON de `{ book, epoch, events }`, con las claves
  // en ese orden.
  const texto = new TextDecoder().decode(
    open(clave, deBase64Url(sobre), packageAad("house:h1", 1)),
  );
  assertEquals(texto, JSON.stringify({ book: "house:h1", epoch: 1, events: [evento] }));

  // Con la clave buena, el paquete sale como se selló.
  const abierto = openPackage(sobre, clave, "house:h1", 1);
  assertEquals(abierto.book, "house:h1");
  assertEquals(abierto.epoch, 1);
  assertEquals(abierto.events.length, 1);
  assertEquals(abierto.events[0].id, evento.id);

  // Con otra clave, no se abre.
  const conOtra = assertThrows(() => openPackage(sobre, otra, "house:h1", 1), Error);
  assertEquals(conOtra.message, "no se puede abrir el paquete");

  // Con la clave buena pero otra época, tampoco.
  const conOtraEpoca = assertThrows(() => openPackage(sobre, clave, "house:h1", 2), Error);
  assertEquals(conOtraEpoca.message, "no se puede abrir el paquete");

  // Con la clave buena pero otro libro, tampoco.
  const conOtroLibro = assertThrows(() => openPackage(sobre, clave, "house:h2", 1), Error);
  assertEquals(conOtroLibro.message, "no se puede abrir el paquete");
});

Deno.test("una clave de casa nueva es de otra epoca", () => {
  const ana = createPerson();
  const clave1 = newHouseKey();
  const clave2 = newHouseKey();
  // Las claves del libro, de la época más nueva a la más vieja.
  const claves = [
    { epoch: 2, key: aBase64Url(clave2) },
    { epoch: 1, key: aBase64Url(clave1) },
  ];

  const evento = eventoDeAna(ana, "house:h1");

  // Un paquete de la época 2 se abre con la época 2: es la primera que se prueba.
  const sobre2 = sealPackage({ book: "house:h1", epoch: 2, events: [evento] }, clave2);
  const abierto2 = openPackageWithKeys(sobre2, claves, "house:h1");
  assertEquals(abierto2.epoch, 2);
  assertEquals(abierto2.pkg.events.length, 1);
  assertEquals(abierto2.pkg.events[0].id, evento.id);

  // Un paquete de la época 1 se abre con la época 1: la más nueva no lo abre y
  // se prueba la siguiente.
  const sobre1 = sealPackage({ book: "house:h1", epoch: 1, events: [evento] }, clave1);
  const abierto1 = openPackageWithKeys(sobre1, claves, "house:h1");
  assertEquals(abierto1.epoch, 1);
  assertEquals(abierto1.pkg.events.length, 1);
  assertEquals(abierto1.pkg.events[0].id, evento.id);

  // Sin claves no se abre.
  const sinClaves = assertThrows(() => openPackageWithKeys(sobre1, [], "house:h1"), Error);
  assertEquals(sinClaves.message, "no se puede abrir el paquete");

  // Y una clave que no es base64url tampoco: se pasa a la siguiente y, si
  // ninguna abre el paquete, es el mismo error.
  const conClaveRota = assertThrows(
    () => openPackageWithKeys(sobre1, [{ epoch: 1, key: "no-es-base64url!!" }], "house:h1"),
    Error,
  );
  assertEquals(conClaveRota.message, "no se puede abrir el paquete");
});

/** Un evento de Ana en un libro, firmado por ella. */
function eventoDeAna(ana: Person, book: string): Event {
  return signEvent({
    v: 1,
    id: "e1",
    book,
    device: "d1",
    author: ana.personId,
    seq: 1,
    lamport: 1,
    at: 1700000000000,
    kind: "member_added",
    data: {},
  }, ana.signingKey);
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

/** Dos claves son iguales byte a byte: `===` sobre `Uint8Array` compara las referencias. */
function mismosBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

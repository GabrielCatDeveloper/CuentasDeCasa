import { assert, assertEquals, assertThrows } from "@std/assert";
import { x25519 } from "@noble/curves/ed25519.js";
import { openForPerson, sealForPerson } from "../mod.ts";

/** El secreto que se sella: 32 bytes, como las claves. */
const SECRETO = new Uint8Array(32).fill(9);
/** El contexto de HKDF de la caja. */
const INFO = "cdc-test-v1";

Deno.test("una caja sellada solo la abre su persona", () => {
  const anaPrivada = x25519.utils.randomSecretKey();
  const beaPrivada = x25519.utils.randomSecretKey();
  const beaPublica = x25519.getPublicKey(beaPrivada);

  // Ana sella el secreto para Bea.
  const caja = sealForPerson(SECRETO, beaPublica, INFO);

  // Bea lo abre con su clave privada y sale justo lo que Ana selló.
  const abierto = openForPerson(caja, beaPrivada, INFO);
  assertEquals(abierto.length, 32);
  assertEquals(abierto, SECRETO);

  // Ana no puede abrir su propia caja: la caja es de Bea.
  const errorAna = assertThrows(() => openForPerson(caja, anaPrivada, INFO), Error);
  assertEquals(errorAna.message, "no se puede abrir la caja");

  // La caja lleva la clave pública efímera (32 bytes en base64url sin relleno:
  // 43 caracteres) y el sobre, también en base64url sin relleno.
  assertEquals(caja.ephemeralPublicKey.length, 43);
  assert(/^[A-Za-z0-9_-]+$/.test(caja.ephemeralPublicKey));
  assert(/^[A-Za-z0-9_-]+$/.test(caja.box));
  assert(!caja.box.includes("="));
});

Deno.test("una caja sellada no la abre otra persona", () => {
  const beaPrivada = x25519.utils.randomSecretKey();
  const beaPublica = x25519.getPublicKey(beaPrivada);
  const carlosPrivada = x25519.utils.randomSecretKey();

  const caja = sealForPerson(SECRETO, beaPublica, INFO);

  // Carlos, con otra clave, no la abre.
  const error = assertThrows(() => openForPerson(caja, carlosPrivada, INFO), Error);
  assertEquals(error.message, "no se puede abrir la caja");

  // Y la misma caja con otro `info` tampoco: el `info` atá la clave a su uso.
  const otroInfo = assertThrows(
    () => openForPerson(caja, beaPrivada, "cdc-otro-v1"),
    Error,
  );
  assertEquals(otroInfo.message, "no se puede abrir la caja");

  // Una caja que no es base64url tampoco se abre.
  const rota = assertThrows(
    () => openForPerson({ ephemeralPublicKey: "no-es-base64!!", box: caja.box }, beaPrivada, INFO),
    Error,
  );
  assertEquals(rota.message, "no se puede abrir la caja");

  // Ni una clave pública de la persona que no mide 32 bytes.
  const claveCorta = assertThrows(
    () => sealForPerson(SECRETO, new Uint8Array(16), INFO),
    Error,
  );
  assertEquals(claveCorta.message, "la clave no vale");
});

Deno.test("la caja lleva la clave publica efimera", () => {
  const beaPrivada = x25519.utils.randomSecretKey();
  const beaPublica = x25519.getPublicKey(beaPrivada);

  // La misma persona y el mismo secreto, dos veces: la clave efímera es nueva.
  const una = sealForPerson(SECRETO, beaPublica, INFO);
  const otra = sealForPerson(SECRETO, beaPublica, INFO);

  assert(una.ephemeralPublicKey !== otra.ephemeralPublicKey);
  assertEquals(una.ephemeralPublicKey.length, 43);
  assertEquals(otra.ephemeralPublicKey.length, 43);

  // Las dos cajas se abren con la clave de Bea: son suyas.
  assertEquals(openForPerson(una, beaPrivada, INFO), SECRETO);
  assertEquals(openForPerson(otra, beaPrivada, INFO), SECRETO);
});

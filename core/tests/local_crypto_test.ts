import { assert, assertEquals, assertThrows } from "@std/assert";
import { canonicalJson, deriveKey, hkdfSha256, open, openWithPassword, seal } from "../mod.ts";

/** La clave del sobre: 32 bytes, como pide XChaCha20-Poly1305. */
const CLAVE = new Uint8Array(32).fill(1);
/** Otra clave, para comprobar que un sobre no se abre con ella. */
const OTRA_CLAVE = new Uint8Array(32).fill(2);
/** El texto que se sella en las pruebas. */
const TEXTO = new TextEncoder().encode("hola");
/** Los datos asociados: los que popdata usa para atar el sobre a su destinatario. */
const AAD = new TextEncoder().encode("cdc-v1|house:x|1");

Deno.test("el sobre se abre con la misma clave", () => {
  const sobre = seal(CLAVE, TEXTO);
  // Cabecera + nonce (24) + texto cifrado (4) + etiqueta (16).
  assertEquals(sobre.length, 45);
  assertEquals(sobre[0], 0x01);
  assertEquals(open(CLAVE, sobre), TEXTO);

  // Con datos asociados, el sobre se abre con esos mismos datos.
  const conAad = seal(CLAVE, TEXTO, AAD);
  assertEquals(open(CLAVE, conAad, AAD), TEXTO);

  // El nonce es distinto en cada sobre.
  const otro = seal(CLAVE, TEXTO);
  assert(sobre.slice(1, 25).some((byte, i) => byte !== otro[i + 1]));

  // Una clave que no son 32 bytes no vale.
  const errorClave = assertThrows(() => seal(new Uint8Array(16), TEXTO), Error);
  assertEquals(errorClave.message, "la clave no vale");
});

Deno.test("el sobre no se abre con otra clave", () => {
  const sobre = seal(CLAVE, TEXTO);
  const error = assertThrows(() => open(OTRA_CLAVE, sobre), Error);
  assertEquals(error.message, "no se puede abrir el sobre");

  // Y un sobre sellado con datos asociados no se abre sin ellos.
  const conAad = seal(CLAVE, TEXTO, AAD);
  const errorAad = assertThrows(() => open(CLAVE, conAad), Error);
  assertEquals(errorAad.message, "no se puede abrir el sobre");
});

Deno.test("un sobre tocado no se abre", () => {
  const sobre = seal(CLAVE, TEXTO);
  sobre[44] ^= 1;
  const error = assertThrows(() => open(CLAVE, sobre), Error);
  assertEquals(error.message, "no se puede abrir el sobre");

  // Un sobre demasiado corto, o de otra versión, no vale.
  const corto = assertThrows(() => open(CLAVE, new Uint8Array([1, 2])), Error);
  assertEquals(corto.message, "el sobre no vale");
  const otraVersion = new Uint8Array(41);
  otraVersion[0] = 0x02;
  const version = assertThrows(() => open(CLAVE, otraVersion), Error);
  assertEquals(version.message, "el sobre no vale");
});

Deno.test("el json canonico ordena las claves", () => {
  assertEquals(canonicalJson({ b: 1, a: 2 }), '{"a":2,"b":1}');
  assertEquals(canonicalJson({ z: [3, 1], a: "x" }), '{"a":"x","z":[3,1]}');
  assertEquals(canonicalJson({ n: null, t: true, f: false }), '{"f":false,"n":null,"t":true}');
  assertEquals(canonicalJson({ "a": { "d": 1, "c": 2 } }), '{"a":{"c":2,"d":1}}');
  assertEquals(canonicalJson([3, { b: 1, a: 2 }]), '[3,{"a":2,"b":1}]');

  // Lo que no se puede canonizar no sale: lanza.
  const error = assertThrows(() => canonicalJson(undefined), Error);
  assertEquals(error.message, "el valor no se puede canonizar");

  // Un `Map` (y un `Set`) no son objetos planos: sus claves no son cadenas.
  const mapa = assertThrows(() => canonicalJson(new Map([[1, "a"]])), Error);
  assertEquals(mapa.message, "el valor no se puede canonizar");
  const conjunto = assertThrows(() => canonicalJson(new Set([1, 2])), Error);
  assertEquals(conjunto.message, "el valor no se puede canonizar");
});

Deno.test("la contrasena buena abre y la mala no", () => {
  const derivada = deriveKey("contraseña-segura");
  assertEquals(derivada.key.length, 32);
  assertEquals(derivada.salt.length, 16);
  assertEquals(
    openWithPassword("contraseña-segura", derivada.salt, derivada.key),
    derivada.key,
  );
  const error = assertThrows(
    () => openWithPassword("contraseña-mala", derivada.salt, derivada.key),
    Error,
  );
  assertEquals(error.message, "la contrasena no es la misma");

  // Con la misma sal, la misma contraseña da la misma clave.
  const conSal = deriveKey("otra", derivada.salt);
  const conSalOtra = deriveKey("otra", derivada.salt);
  assertEquals(conSal.key, conSalOtra.key);
  // Sin sal, la sal sale al azar: la clave es otra.
  const sinSal = deriveKey("otra");
  assertEquals(sinSal.salt.length, 16);
  assert(sinSal.key.some((byte, i) => byte !== conSal.key[i]));
});

Deno.test("hkdf sha-256 da claves distintas con distinta info", () => {
  const ikm = new Uint8Array(32).fill(7);
  const clave = hkdfSha256(ikm, 32);
  assertEquals(clave.length, 32);
  // Sin sal, HKDF usa 32 bytes de cero.
  assertEquals(clave, hkdfSha256(ikm, 32, new Uint8Array(32)));
  // El `info` cambia la clave.
  const conInfo = hkdfSha256(ikm, 32, undefined, new TextEncoder().encode("casa"));
  assert(conInfo.some((byte, i) => byte !== clave[i]));
  // La longitud tiene que ser positiva.
  const error = assertThrows(() => hkdfSha256(ikm, 0), Error);
  assertEquals(error.message, "la longitud no vale");
});

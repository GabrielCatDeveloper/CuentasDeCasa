import { assert, assertEquals, assertThrows } from "@std/assert";
import {
  createDeviceId,
  createPerson,
  decodePersonCode,
  encodePersonCode,
  sign,
  verify,
} from "../mod.ts";

/** El patrón de un UUID v4 (el que da `crypto.randomUUID`). */
const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
/** El mensaje que firma Ana. */
const MENSAJE = new TextEncoder().encode("el mensaje que firma Ana");

Deno.test("una persona nueva tiene sus dos claves", () => {
  const persona = createPerson();

  // El id es un UUID v4.
  assert(UUID_V4.test(persona.personId));

  // Las dos claves privadas son de 32 bytes y no salen del dispositivo.
  assertEquals(persona.signingKey.length, 32);
  assertEquals(persona.encryptionKey.length, 32);

  // Las dos públicas van en base64url sin relleno: 43 caracteres y 32 bytes.
  assertEquals(persona.signingPublicKey.length, 43);
  assertEquals(persona.encryptionPublicKey.length, 43);
  assert(!persona.signingPublicKey.includes("="));
  assert(!persona.encryptionPublicKey.includes("="));
  assertEquals(deBase64Url(persona.signingPublicKey).length, 32);
  assertEquals(deBase64Url(persona.encryptionPublicKey).length, 32);

  // Dos personas seguidas son distintas: ni el id ni las claves.
  const otra = createPerson();
  assert(persona.personId !== otra.personId);
  assert(persona.signingPublicKey !== otra.signingPublicKey);
  assert(persona.encryptionPublicKey !== otra.encryptionPublicKey);

  // Y cada dispositivo tiene el suyo, distinto en cada llamada.
  const dispositivo = createDeviceId();
  assert(UUID_V4.test(dispositivo));
  assert(dispositivo !== createDeviceId());
  assert(dispositivo !== persona.personId);
});

Deno.test("firmar y comprobar", () => {
  const persona = createPerson();

  // La firma son 64 bytes, en base64url sin relleno.
  const firma = sign(persona.signingKey, MENSAJE);
  assertEquals(deBase64Url(firma).length, 64);
  assert(!firma.includes("="));

  // Con la misma clave y el mismo mensaje, la firma vale.
  assert(verify(persona.signingPublicKey, MENSAJE, firma));

  // Con otro mensaje, no vale.
  const otro = new TextEncoder().encode("otro mensaje");
  assert(!verify(persona.signingPublicKey, otro, firma));

  // La firma de Ana no la valida la clave de otra persona.
  const bea = createPerson();
  assert(!verify(bea.signingPublicKey, MENSAJE, firma));

  // Y una clave pública que no es base64url no lanza: da false.
  assert(!verify("no-es-una-clave!!", MENSAJE, firma));
});

Deno.test("el codigo de persona va y vuelve", () => {
  const persona = createPerson();
  const codigo = encodePersonCode(persona.personId, {
    signingPublicKey: persona.signingPublicKey,
    encryptionPublicKey: persona.encryptionPublicKey,
  });

  // Al leerlo sale la misma persona con las mismas dos claves.
  const leido = decodePersonCode(codigo);
  assert(leido !== null);
  assertEquals(leido.personId, persona.personId);
  assertEquals(leido.signingPublicKey, persona.signingPublicKey);
  assertEquals(leido.encryptionPublicKey, persona.encryptionPublicKey);

  // El código va en base64url sin relleno: ni `=` ni `+` ni `/`.
  assert(!codigo.includes("="));
  assert(!codigo.includes("+"));
  assert(!codigo.includes("/"));
});

Deno.test("un codigo de persona malo da null", () => {
  // Un texto que no es un código de persona.
  assertEquals(decodePersonCode("no-es-un-codigo"), null);
  assertEquals(decodePersonCode(""), null);

  // Un JSON al que le faltan las dos claves públicas.
  assertEquals(decodePersonCode(aCodigo('{"personId":"x"}')), null);

  // Y uno con una clave pública de 31 bytes.
  const persona = createPerson();
  const claveCorta = aBase64Url(new Uint8Array(31));
  assertEquals(
    decodePersonCode(
      aCodigo(
        JSON.stringify({
          personId: persona.personId,
          signingPublicKey: claveCorta,
          encryptionPublicKey: persona.encryptionPublicKey,
        }),
      ),
    ),
    null,
  );

  // Al revés: un código malo no se puede hacer.
  const vacio = assertThrows(
    () =>
      encodePersonCode("", {
        signingPublicKey: persona.signingPublicKey,
        encryptionPublicKey: persona.encryptionPublicKey,
      }),
    Error,
  );
  assertEquals(vacio.message, "el codigo no vale");

  const corta = assertThrows(
    () =>
      encodePersonCode(persona.personId, {
        signingPublicKey: claveCorta,
        encryptionPublicKey: persona.encryptionPublicKey,
      }),
    Error,
  );
  assertEquals(corta.message, "el codigo no vale");
});

/** Los bytes de un texto en base64url (para medir las claves del test). */
function deBase64Url(texto: string): Uint8Array {
  const conRelleno = texto.replace(/-/g, "+").replace(/_/g, "/");
  const relleno = (4 - (conRelleno.length % 4)) % 4;
  const binario = atob(conRelleno + "=".repeat(relleno));
  const bytes = new Uint8Array(binario.length);
  for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i);
  return bytes;
}

/** Un texto en base64url sin relleno. */
function aBase64Url(bytes: Uint8Array): string {
  let binario = "";
  for (const byte of bytes) binario += String.fromCharCode(byte);
  return btoa(binario).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Un texto JSON en base64url: lo que sería un código de persona. */
function aCodigo(json: string): string {
  return aBase64Url(new TextEncoder().encode(json));
}

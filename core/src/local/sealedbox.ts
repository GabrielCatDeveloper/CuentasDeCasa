// La caja sellada: mandar una clave a una persona sin que nadie más la abra.
// Es un X25519 efímero + HKDF + el sobre v1 de `crypto.ts`.
// Quien sella genera una clave efímera que no sale de aquí: de ella solo viaja
// la parte pública, que es lo que la persona necesita para poder abrir la caja.
import { x25519 } from "@noble/curves/ed25519.js";
import { hkdfSha256, open, seal } from "./crypto.ts";

/** Las claves de X25519 y las del sobre: 32 bytes cada una. */
const CLAVE = 32;

/**
 * Una caja sellada: la clave de alguien (una clave de libro, por ejemplo) cifrada
 * para una sola persona.
 */
export interface SealedBox {
  /** La clave pública X25519 efímera de quien selló (32 bytes, en base64url). */
  ephemeralPublicKey: string;
  /** El sobre v1 con la clave dentro (en base64url). */
  box: string;
}

/**
 * Sella `secret` para la persona cuya clave pública X25519 es `recipientPublicKey`.
 * `info` es el contexto de HKDF (para que la misma clave no sirva para otra cosa).
 */
export function sealForPerson(
  secret: Uint8Array,
  recipientPublicKey: Uint8Array,
  info: string,
): SealedBox {
  if (recipientPublicKey.length !== CLAVE) throw new Error("la clave no vale");
  // La clave efímera es nueva en cada llamada: la misma caja nunca se sella dos
  // veces con la misma clave, aunque el secreto y la persona sean los mismos.
  const efimeraPrivada = x25519.utils.randomSecretKey();
  const efimeraPublica = x25519.getPublicKey(efimeraPrivada);
  const compartido = x25519.getSharedSecret(efimeraPrivada, recipientPublicKey);
  // El `info` va en UTF-8 y atá la clave a este uso: la misma clave no vale para
  // otra cosa (ni para otra caja de otra persona).
  const clave = hkdfSha256(compartido, CLAVE, undefined, new TextEncoder().encode(info));
  const sobre = seal(clave, secret);
  return {
    ephemeralPublicKey: aBase64Url(efimeraPublica),
    box: aBase64Url(sobre),
  };
}

/**
 * Abre una caja sellada con la clave privada X25519 de quien la pidió.
 * Lanza si la caja no es suya o está tocada.
 */
export function openForPerson(
  box: SealedBox,
  privateKey: Uint8Array,
  info: string,
): Uint8Array {
  try {
    const efimeraPublica = deBase64Url(box.ephemeralPublicKey);
    const sobre = deBase64Url(box.box);
    const compartido = x25519.getSharedSecret(privateKey, efimeraPublica);
    const clave = hkdfSha256(compartido, CLAVE, undefined, new TextEncoder().encode(info));
    return open(clave, sobre);
  } catch {
    // Da igual por qué no se abre (la caja no es de esta persona, el sobre está
    // tocado, el `info` no es el mismo o la caja no es base64url): para quien
    // la tiene en la mano es lo mismo, y no se dice más de lo que se puede saber.
    throw new Error("no se puede abrir la caja");
  }
}

/** Los bytes en base64url: el alfabeto de la URL (`-` y `_`) y sin relleno. */
function aBase64Url(bytes: Uint8Array): string {
  let binario = "";
  for (const byte of bytes) binario += String.fromCharCode(byte);
  return btoa(binario).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Los bytes de un texto en base64url. Lanza si el texto no es base64url válido. */
function deBase64Url(texto: string): Uint8Array {
  // El relleno (`=`) sobra, pero se tolera: lo que no vale es otro alfabeto.
  const limpio = texto.replace(/=+$/, "");
  if (limpio.length === 0 || limpio.length % 4 === 1) throw new Error("no es base64url");
  if (!/^[A-Za-z0-9_-]+$/.test(limpio)) throw new Error("no es base64url");
  const conRelleno = limpio.replace(/-/g, "+").replace(/_/g, "/");
  const relleno = (4 - (conRelleno.length % 4)) % 4;
  const binario = atob(conRelleno + "=".repeat(relleno));
  const bytes = new Uint8Array(binario.length);
  for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i);
  return bytes;
}

// La identidad local: quién es una persona (su id y sus dos claves), qué
// dispositivo es este, cómo se firma y cómo viaja el «código de persona».
// Las claves privadas no salen del dispositivo: solo van en el archivo de
// recuperación, cifrado (eso es cosa de L2).
import { ed25519, x25519 } from "@noble/curves/ed25519.js";

/** Las claves de firma y de cifrado: 32 bytes cada una. */
const CLAVE = 32;
/** La firma de Ed25519: 64 bytes. */
const FIRMA = 64;

/**
 * Una persona: su id y sus dos claves. Las privadas **no** salen del dispositivo
 * (salvo en el archivo de recuperación, cifrado).
 */
export interface Person {
  /** El UUID v4 de la persona. */
  personId: string;
  /** La clave privada de firma (Ed25519). */
  signingKey: Uint8Array;
  /** La clave pública de firma (Ed25519), en base64url sin relleno. */
  signingPublicKey: string;
  /** La clave privada para cifrar a esta persona (X25519). */
  encryptionKey: Uint8Array;
  /** La clave pública para cifrar a esta persona (X25519), en base64url sin relleno. */
  encryptionPublicKey: string;
}

/** Las claves públicas de una persona: lo que va en el código de persona. */
export interface PersonPublicKeys {
  /** La clave pública de firma (Ed25519), en base64url sin relleno. */
  signingPublicKey: string;
  /** La clave pública para cifrar a esta persona (X25519), en base64url sin relleno. */
  encryptionPublicKey: string;
}

/**
 * Crea una persona: su `personId` y sus dos claves.
 *
 * El id es un UUID v4 (el de WebCrypto, que no necesita dependencias) y las
 * claves salen de `@noble/curves`, que las crea con el `crypto.getRandomValues`
 * de WebCrypto. Las privadas se quedan aquí: no se travelan en ningún texto.
 */
export function createPerson(): Person {
  const signingKey = ed25519.utils.randomSecretKey();
  const encryptionKey = x25519.utils.randomSecretKey();
  return {
    personId: crypto.randomUUID(),
    signingKey,
    signingPublicKey: aBase64Url(ed25519.getPublicKey(signingKey)),
    encryptionKey,
    encryptionPublicKey: aBase64Url(x25519.getPublicKey(encryptionKey)),
  };
}

/**
 * Crea el `deviceId` de este dispositivo: un UUID v4.
 *
 * Es distinto del `personId`: la persona es la misma en todos sus dispositivos
 * y cada dispositivo tiene el suyo (lo guarda al instalarse).
 */
export function createDeviceId(): string {
  return crypto.randomUUID();
}

/**
 * Firma con la clave Ed25519 de una persona. Devuelve la firma en base64url sin relleno.
 *
 * La firma son 64 bytes: es lo que dice Ed25519.
 */
export function sign(privateKey: Uint8Array, message: Uint8Array): string {
  if (privateKey.length !== CLAVE) throw new Error("la clave no vale");
  return aBase64Url(ed25519.sign(message, privateKey));
}

/**
 * Comprueba una firma. Da `false` si la firma no vale, si la clave pública no es
 * válida o si la firma no es base64url: **nunca** lanza.
 *
 * Quien recibe una firma no puede saber por qué no vale (si el mensaje es otro,
 * si la clave no es de la curva, si el texto está manipulado): para quien la
 * tiene en la mano es lo mismo, y no se dice más de lo que se puede saber.
 */
export function verify(publicKey: string, message: Uint8Array, signature: string): boolean {
  try {
    const publica = deBase64Url(publicKey);
    const firma = deBase64Url(signature);
    if (publica.length !== CLAVE || firma.length !== FIRMA) return false;
    return ed25519.verify(firma, message, publica);
  } catch {
    return false;
  }
}

/**
 * El código de persona: el `personId` y las dos claves públicas, en base64url
 * (para copiarlo o ponerlo en un QR).
 *
 * Es lo que sustituye al «id» que se pasaba para entrar en una casa.
 */
export function encodePersonCode(personId: string, keys: PersonPublicKeys): string {
  if (personId.length === 0) throw new Error("el codigo no vale");
  if (!esClavePublica(keys.signingPublicKey) || !esClavePublica(keys.encryptionPublicKey)) {
    throw new Error("el codigo no vale");
  }
  // Las tres claves en este orden: el código es un texto que se copia y se
  // compara, así que tiene que salir siempre igual.
  const json = JSON.stringify({
    personId,
    signingPublicKey: keys.signingPublicKey,
    encryptionPublicKey: keys.encryptionPublicKey,
  });
  return aBase64Url(new TextEncoder().encode(json));
}

/**
 * Lee un código de persona. Devuelve `null` si no vale: si no es base64url, si no
 * es el JSON esperado, si le falta un campo, o si las claves públicas no son
 * de 32 bytes.
 *
 * Nunca lanza: un código que no vale es un `null`, no un error.
 */
export function decodePersonCode(code: string): {
  personId: string;
  signingPublicKey: string;
  encryptionPublicKey: string;
} | null {
  let texto: string;
  try {
    texto = new TextDecoder().decode(deBase64Url(code));
  } catch {
    return null;
  }
  let datos: unknown;
  try {
    datos = JSON.parse(texto);
  } catch {
    return null;
  }
  const personId = campo(datos, "personId");
  const signingPublicKey = campo(datos, "signingPublicKey");
  const encryptionPublicKey = campo(datos, "encryptionPublicKey");
  if (personId === undefined || personId.length === 0) return null;
  if (signingPublicKey === undefined || encryptionPublicKey === undefined) return null;
  if (!esClavePublica(signingPublicKey) || !esClavePublica(encryptionPublicKey)) return null;
  return { personId, signingPublicKey, encryptionPublicKey };
}

/** Los bytes en base64url: el alfabeto de la URL (`-` y `_`) y sin relleno. */
function aBase64Url(bytes: Uint8Array): string {
  let binario = "";
  for (const byte of bytes) binario += String.fromCharCode(byte);
  return btoa(binario).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/**
 * Los bytes de un texto en base64url. Lanza si el texto no es base64url válido.
 *
 * El relleno (`=`) no vale: los códigos de persona van sin él (para que no se
 * partan al pegarlos en una URL o en un QR).
 */
function deBase64Url(texto: string): Uint8Array {
  if (texto.length === 0 || texto.length % 4 === 1) throw new Error("no es base64url");
  if (!/^[A-Za-z0-9_-]+$/.test(texto)) throw new Error("no es base64url");
  const conRelleno = texto.replace(/-/g, "+").replace(/_/g, "/");
  const relleno = (4 - (conRelleno.length % 4)) % 4;
  const binario = atob(conRelleno + "=".repeat(relleno));
  const bytes = new Uint8Array(binario.length);
  for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i);
  return bytes;
}

/** Una clave pública vale si es base64url de 32 bytes. */
function esClavePublica(texto: string): boolean {
  try {
    return deBase64Url(texto).length === CLAVE;
  } catch {
    return false;
  }
}

/** Un campo de un texto JSON: solo si es una cadena. */
function campo(datos: unknown, nombre: string): string | undefined {
  if (typeof datos !== "object" || datos === null) return undefined;
  const valor: unknown = Reflect.get(datos, nombre);
  return typeof valor === "string" ? valor : undefined;
}

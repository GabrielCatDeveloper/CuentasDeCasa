// El cifrado local: el sobre v1 (el formato que exige popdata), HKDF-SHA256,
// el JSON canónico y la clave que sale de una contraseña.
// Las librerías se importan por su submodule (el raíz de estos paquetes no exporta nada)
// y por su nombre pelado: `deno lint` no deja escribir el prefijo `npm:` en el código.
import { xchacha20poly1305 } from "@noble/ciphers/chacha.js";
import { hkdf } from "@noble/hashes/hkdf.js";
import { pbkdf2 } from "@noble/hashes/pbkdf2.js";
import { sha256 } from "@noble/hashes/sha2.js";

/** La cabecera del sobre: la versión del formato (1 = XChaCha20-Poly1305). */
const SOBRE_V1 = 0x01;
/** El nonce del sobre: 24 bytes, porque con XChaCha20 se puede sacar al azar. */
const NONCE = 24;
/** La etiqueta de Poly1305: 16 bytes. */
const ETIQUETA = 16;
/** Lo más corto que puede ser un sobre: cabecera + nonce + etiqueta. */
const SOBRE_MINIMO = 1 + NONCE + ETIQUETA;
/** La clave del sobre: 32 bytes, los que pide XChaCha20-Poly1305. */
const CLAVE = 32;
/** La sal de PBKDF2: 16 bytes. */
const SAL = 16;
/** Las iteraciones de PBKDF2: las que fija el diseño. */
const ITERACIONES = 600000;

/** Bytes aleatorios para los nonces y las sales. */
export function randomBytes(length: number): Uint8Array {
  return crypto.getRandomValues(new Uint8Array(length));
}

/**
 * El sobre v1: `[0x01][nonce 24][texto cifrado + etiqueta 16]`.
 * XChaCha20-Poly1305 con un nonce aleatorio de 24 bytes.
 * `aad` son los datos asociados (puede ser una cadena vacía).
 */
export function seal(key: Uint8Array, plaintext: Uint8Array, aad?: Uint8Array): Uint8Array {
  if (key.length !== CLAVE) throw new Error("la clave no vale");
  const nonce = randomBytes(NONCE);
  const cifrado = xchacha20poly1305(key, nonce, aad ?? new Uint8Array(0)).encrypt(plaintext);
  const sobre = new Uint8Array(1 + NONCE + cifrado.length);
  sobre[0] = SOBRE_V1;
  sobre.set(nonce, 1);
  sobre.set(cifrado, 1 + NONCE);
  return sobre;
}

/**
 * Abre un sobre v1. Si la clave no es la correcta, o el sobre está tocado, o el AAD no
 * es el mismo, **lanza** un error. Nunca devuelve basura.
 */
export function open(key: Uint8Array, envelope: Uint8Array, aad?: Uint8Array): Uint8Array {
  if (envelope.length < SOBRE_MINIMO || envelope[0] !== SOBRE_V1) {
    throw new Error("el sobre no vale");
  }
  const nonce = envelope.subarray(1, 1 + NONCE);
  const cifrado = envelope.subarray(1 + NONCE);
  try {
    return xchacha20poly1305(key, nonce, aad ?? new Uint8Array(0)).decrypt(cifrado);
  } catch {
    // La etiqueta no cuadra: o la clave no es la correcta, o el sobre está tocado,
    // o el AAD no es el mismo. En los tres casos es lo mismo: no se abre.
    throw new Error("no se puede abrir el sobre");
  }
}

/** HKDF-SHA256. `salt` e `info` pueden ser `undefined` (entran vacíos). */
export function hkdfSha256(
  ikm: Uint8Array,
  length: number,
  salt?: Uint8Array,
  info?: Uint8Array,
): Uint8Array {
  if (length <= 0) throw new Error("la longitud no vale");
  // Sin sal, HKDF usa 32 bytes de cero (RFC 5869); sin `info`, una cadena vacía.
  return hkdf(sha256, ikm, salt ?? new Uint8Array(32), info ?? new Uint8Array(0), length);
}

/**
 * El JSON canónico: las claves ordenadas (por su código Unicode, de menor a mayor) y
 * **sin espacios**. Solo hay dos tipos: objetos y valores que al serializarlos no
 * cambian (números, cadenas, `true`, `false`, `null`).
 */
export function canonicalJson(value: unknown): string {
  if (value === null) return "null";
  if (typeof value === "boolean") return value ? "true" : "false";
  if (typeof value === "number" || typeof value === "string") return JSON.stringify(value);
  if (Array.isArray(value)) {
    return "[" + value.map((elemento) => canonicalJson(elemento)).join(",") + "]";
  }
  if (typeof value === "object") {
    // Solo los objetos planos: en un `Map`, un `Set` o una fecha los datos no son
    // propiedades propias, así que canonizarlos daría un resultado falso en silencio.
    const prototipo = Object.getPrototypeOf(value);
    if (prototipo !== Object.prototype && prototipo !== null) {
      throw new Error("el valor no se puede canonizar");
    }
    const claves: string[] = [];
    for (const clave of Reflect.ownKeys(value)) {
      // Las claves de un objeto son cadenas; un símbolo (lo único que no lo es) no vale.
      if (typeof clave !== "string") throw new Error("el valor no se puede canonizar");
      claves.push(clave);
    }
    claves.sort(compararClaves);
    const partes = claves.map((clave) =>
      JSON.stringify(clave) + ":" + canonicalJson(Reflect.get(value, clave))
    );
    return "{" + partes.join(",") + "}";
  }
  throw new Error("el valor no se puede canonizar");
}

/**
 * La clave derivada de una contraseña: PBKDF2-SHA256 con 600 000 iteraciones y una sal
 * de 16 bytes. Devuelve la clave de 32 bytes y la sal (para poder repetirla).
 */
export function deriveKey(
  password: string,
  salt?: Uint8Array,
): { key: Uint8Array; salt: Uint8Array } {
  const laSal = salt ?? randomBytes(SAL);
  return { key: pbkdf2Sha256(password, laSal), salt: laSal };
}

/**
 * La clave que sale de una contraseña con una sal dada (la que `deriveKey` devolvió).
 * Lanza si la contraseña no es la misma.
 */
export function openWithPassword(
  password: string,
  salt: Uint8Array,
  key: Uint8Array,
): Uint8Array {
  const derivada = pbkdf2Sha256(password, salt);
  if (!mismosBytes(derivada, key)) throw new Error("la contrasena no es la misma");
  return derivada;
}

/**
 * PBKDF2-SHA256: 600 000 iteraciones y una clave de 32 bytes.
 *
 * Se usa el PBKDF2 de `@noble/hashes` y no el de WebCrypto (`crypto.subtle.deriveBits`)
 * porque el del navegador es asíncrono y estas dos funciones son síncronas; el resultado
 * es el mismo (PBKDF2-HMAC-SHA256).
 */
function pbkdf2Sha256(password: string, salt: Uint8Array): Uint8Array {
  return pbkdf2(sha256, password, salt, { c: ITERACIONES, dkLen: CLAVE });
}

/** Las claves del JSON canónico se ordenan por su punto de código Unicode. */
function compararClaves(a: string, b: string): number {
  const una = Array.from(a);
  const otra = Array.from(b);
  const largo = Math.min(una.length, otra.length);
  for (let i = 0; i < largo; i++) {
    const diferencia = (una[i].codePointAt(0) ?? 0) - (otra[i].codePointAt(0) ?? 0);
    if (diferencia !== 0) return diferencia;
  }
  return una.length - otra.length;
}

/** Dos claves se comparan byte a byte: `===` sobre `Uint8Array` compara las referencias. */
function mismosBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let iguales = true;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) iguales = false;
  }
  return iguales;
}

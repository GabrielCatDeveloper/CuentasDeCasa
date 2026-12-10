// Los tres libros con clave y el paquete que viaja.
// Los nombres: `house:<houseId>` (la casa), `me:<personId>` (la persona) y
// `pair:<a>:<b>` (las dos personas, con los ids ordenados para que las dos
// digan el mismo nombre).
// Las claves: la de la casa es aleatoria y se rota por épocas; la propia se
// deriva de la clave de cifrado de la persona (HKDF, `info` "cdc-me-v1"); la
// de pareja sale del secreto compartido de las dos personas (X25519 + HKDF,
// `info` "cdc-pair-v1").
// El paquete: un sobre v1 con el JSON de `{ book, epoch, events }` dentro,
// cifrado con la clave del libro y con el AAD "cdc-v1|<book>|<epoch>".
import { x25519 } from "@noble/curves/ed25519.js";
import { hkdfSha256, open, randomBytes, seal } from "./crypto.ts";
import { type Event } from "./events.ts";
import { type Person, type PersonPublicKeys } from "./identity.ts";

/** La longitud de las claves de los libros: 32 bytes. */
const CLAVE = 32;
/** El `info` de HKDF del libro propio de una persona. */
const INFO_ME = "cdc-me-v1";
/** El `info` de HKDF del libro de pareja. */
const INFO_PAIR = "cdc-pair-v1";

/**
 * Un paquete: los eventos de un libro en una época, cifrados.
 *
 * El texto que se cifra es el JSON de `{ book, epoch, events }`, y el AAD es
 * `"cdc-v1|<book>|<epoch>"`: el paquete solo se abre con la clave de ese
 * libro y esa época.
 */
export interface Package {
  /** El nombre del libro: "house:…", "me:…" o "pair:…". */
  book: string;
  /** La época de la clave con la que se cifró. */
  epoch: number;
  /** Los eventos que viajan. */
  events: Event[];
}

/** El nombre del libro de una casa: `house:<houseId>`. */
export function houseBookName(houseId: string): string {
  return `house:${houseId}`;
}

/** El nombre del libro propio de una persona: `me:<personId>`. */
export function meBookName(personId: string): string {
  return `me:${personId}`;
}

/**
 * El nombre del libro de pareja: `pair:<a>:<b>`, con `a` y `b` **ordenados**
 * (el menor primero). Los dos dicen el mismo nombre.
 */
export function pairBookName(personA: string, personB: string): string {
  // Los ids se ordenan para que el nombre no dependa de quién pregunta: los dos
  // lados tienen que decir exactamente lo mismo para encontrar el mismo libro.
  const [a, b] = personA <= personB ? [personA, personB] : [personB, personA];
  return `pair:${a}:${b}`;
}

/**
 * La clave del libro propio de una persona, derivada de su clave de cifrado
 * (X25519) con HKDF-SHA256 e `info` `"cdc-me-v1"`. Son 32 bytes.
 *
 * La misma persona, en sus distintos dispositivos, deriva **la misma** clave.
 */
export function meBookKey(person: Person): Uint8Array {
  // La clave de cifrado de la persona es la misma en todos sus dispositivos
  // (viaja en el archivo de recuperación), así que el libro propio sale igual
  // en todos ellos.
  return hkdfSha256(person.encryptionKey, CLAVE, undefined, new TextEncoder().encode(INFO_ME));
}

/**
 * La clave del libro de pareja, con el secreto compartido X25519 de las dos
 * personas y HKDF-SHA256 e `info` `"cdc-pair-v1"`. Son 32 bytes.
 *
 * `person` es la persona **de este dispositivo** (con su clave privada) y
 * `other` es la otra persona (con su clave **pública** de cifrado).
 */
export function pairBookKey(person: Person, other: PersonPublicKeys): Uint8Array {
  // La clave pública de la otra persona viene en base64url sin relleno: hay que
  // convertirla a bytes antes de usarla.
  const publica = deBase64Url(other.encryptionPublicKey);
  if (publica === null) throw new Error("la clave no vale");
  try {
    // El secreto compartido sale igual en los dos lados: X25519(a, b) = X25519(b, a).
    const compartido = x25519.getSharedSecret(person.encryptionKey, publica);
    return hkdfSha256(compartido, CLAVE, undefined, new TextEncoder().encode(INFO_PAIR));
  } catch {
    // Una clave pública que no es del grupo (o que no es del tamaño que tiene
    // que tener) no da un secreto: no se puede abrir el libro de pareja.
    throw new Error("la clave no vale");
  }
}

/**
 * Una clave de casa **nueva**: 32 bytes aleatorios (de `randomBytes`).
 *
 * Es la clave de la **época 1**: cada rotación genera otra.
 */
export function newHouseKey(): Uint8Array {
  return randomBytes(CLAVE);
}

/** El AAD de un paquete: `"cdc-v1|<book>|<epoch>"`, en UTF-8. */
export function packageAad(book: string, epoch: number): Uint8Array {
  return new TextEncoder().encode(`cdc-v1|${book}|${epoch}`);
}

/**
 * Cierra un paquete con la clave de un libro: el sobre v1 con el JSON de
 * `{ book, epoch, events }` y el AAD `"cdc-v1|<book>|<epoch>"`.
 *
 * Devuelve el sobre en **base64url sin relleno** (lo que viaja).
 */
export function sealPackage(pkg: Package, key: Uint8Array): string {
  // El JSON va con las claves en este orden (`book`, `epoch`, `events`): el
  // texto cifrado es siempre el mismo para el mismo paquete.
  const texto = JSON.stringify({ book: pkg.book, epoch: pkg.epoch, events: pkg.events });
  const sobre = seal(key, new TextEncoder().encode(texto), packageAad(pkg.book, pkg.epoch));
  return aBase64Url(sobre);
}

/**
 * Abre un paquete con la clave de un libro. Lanza si el paquete no es de ese
 * libro, no es de esa época, o la clave no vale.
 */
export function openPackage(sobre: string, key: Uint8Array, book: string, epoch: number): Package {
  try {
    const bytes = deBase64Url(sobre);
    if (bytes === null) throw new Error("el sobre no vale");
    // El AAD ata el sobre a este libro y esta época: con otro AAD no se abre.
    const texto = new TextDecoder().decode(open(key, bytes, packageAad(book, epoch)));
    const datos: unknown = JSON.parse(texto);
    if (!esPaquete(datos)) throw new Error("el paquete no vale");
    // El paquete tiene que ser **este** libro y **esta** época: si no, no es
    // el que se pidió (y no se devuelve nada).
    if (datos.book !== book || datos.epoch !== epoch) throw new Error("el paquete no vale");
    return { book: datos.book, epoch: datos.epoch, events: datos.events };
  } catch {
    // Da igual por qué no se abre (el sobre está tocado, la clave no vale, el
    // AAD no es el mismo o el paquete no es el que se pidió): para quien lo
    // tiene en la mano es lo mismo, y no se dice más de lo que se puede saber.
    throw new Error("no se puede abrir el paquete");
  }
}

/**
 * Abre un paquete **probando claves**: la más nueva primero, hasta que una lo
 * abre.
 *
 * `keys` son las claves del libro, de la **época más nueva a la más vieja**
 * (como las da `Store.loadBookKeys`). Devuelve el paquete y **la época** con la
 * que se abrió. Si ninguna abre el paquete, lanza `Error` con el mensaje
 * `no se puede abrir el paquete`.
 */
export function openPackageWithKeys(
  sobre: string,
  keys: { epoch: number; key: string }[],
  book: string,
): { pkg: Package; epoch: number } {
  // Se prueban en el orden en que las dan (la más nueva primero): así se abre
  // con la clave de ahora y, si no, con la de antes.
  for (const { epoch, key } of keys) {
    const bytes = deBase64Url(key);
    // Una clave que no es base64url no es la de este libro: se pasa a la
    // siguiente sin más.
    if (bytes === null) continue;
    try {
      const pkg = openPackage(sobre, bytes, book, epoch);
      return { pkg, epoch };
    } catch {
      // Esta clave no abre el paquete: se prueba la siguiente.
      continue;
    }
  }
  throw new Error("no se puede abrir el paquete");
}

/** Los bytes en base64url: el alfabeto de la URL (`-` y `_`) y sin relleno. */
function aBase64Url(bytes: Uint8Array): string {
  let binario = "";
  for (const byte of bytes) binario += String.fromCharCode(byte);
  return btoa(binario).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/**
 * Los bytes de un texto en base64url, o `null` si el texto no lo es.
 *
 * El relleno (`=`) no vale: lo que viaja va sin él (para que no se parta al
 * pegarlo en una URL o en un QR).
 */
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

/** Un dato es un paquete si tiene `book` (texto), `epoch` (número) y `events` (lista). */
function esPaquete(datos: unknown): datos is Package {
  if (typeof datos !== "object" || datos === null) return false;
  const libro: unknown = Reflect.get(datos, "book");
  const epoca: unknown = Reflect.get(datos, "epoch");
  const eventos: unknown = Reflect.get(datos, "events");
  if (typeof libro !== "string" || typeof epoca !== "number") return false;
  if (!Array.isArray(eventos)) return false;
  // Los eventos tienen que ser objetos: lo que hay dentro lo mira el libro al
  // plegarlo (allí se comprueban las firmas).
  return eventos.every((evento: unknown) => typeof evento === "object" && evento !== null);
}

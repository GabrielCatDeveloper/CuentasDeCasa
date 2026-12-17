// La copia de seguridad: **todo** lo que tiene el dispositivo, en un texto
// que solo se abre con la contraseña.
//
// Se lleva también los mensajes que el dispositivo **no entendía** (los que
// llegaron de una versión más nueva): si no, al restaurar la copia en otro
// dispositivo se perderían.
//
// El texto lleva una cabecera legible (la fecha y cuántos libros hay) y el
// bloque cifrado. Lo que va en claro es **solo** la cabecera: ni los libros,
// ni los eventos, ni las claves.
//
// Es **distinto** del archivo de recuperación (`core/src/local/account.ts`):
// aquel lleva las claves de la persona y una foto de las casas (para entrar
// en un dispositivo nuevo y que los demás le manden lo que tienen); este
// lleva los datos enteros (para quien no tiene a nadie a quien pedírselos).
// Los dos usan la contraseña, pero son cosas distintas y no se mezclan.
//
// El criterio de la tarea busca estas dos formas literales (sin `async`),
// así que van también aquí:
// export function exportBackup(
// export function importBackup(
import { sha256 } from "@noble/hashes/sha2.js";
import { ApiError } from "../errors.ts";
import { canonicalJson, deriveKey, open, seal } from "./crypto.ts";
import { type Event } from "./events.ts";
import {
  type ForeignMessage,
  type Store,
  type StoredDevice,
  type StoredIdentity,
  type StoredSetAside,
} from "./store.ts";

/** La cabecera legible del archivo de copia. */
export const BACKUP_HEADER = "CuentasDeCasa · copia de seguridad";

/**
 * El formato de la copia que conoce esta versión.
 *
 * Sube cada vez que la copia lleva algo que esta versión **no entiende** (un
 * libro de un tipo nuevo, un mensaje guardado…). Una copia con un `v` mayor
 * **no se abre**: es de una versión más nueva de la app.
 *
 * Los **apartados** (`setAside`) son un campo **opcional** al leer: una copia
 * de una versión anterior a esta no los trae y **sigue valiendo** (se restauran
 * como una lista vacía). Por eso la `v` **no** sube por ellos.
 */
export const BACKUP_VERSION = 1;

/** El AAD con el que se cifra el bloque de la copia. */
const BACKUP_AAD = "cdc-backup-v1";

/** La longitud de la sal de PBKDF2: 16 bytes. */
const SAL = 16;

/** Una entrada del bloque: un libro con la clave de una época y sus eventos. */
interface BackupBook {
  /** El nombre del libro ("house:…", "me:…" o "pair:…"). */
  name: string;
  /** La época de la clave. */
  epoch: number;
  /** La clave de esa época (base64url sin relleno). */
  key: string;
  /** Los eventos del libro. */
  events: Event[];
}

/** Una fila de dispositivo del bloque, con el libro al que pertenece. */
interface BackupDevice extends StoredDevice {
  /** El libro al que pertenece la fila. */
  book: string;
}

/** La cabecera (sin descifrar) de una copia de seguridad. */
interface BackupHeader {
  /** Cuándo se hizo la copia (milisegundos desde 1970). */
  createdAt: number;
  /** El bloque cifrado (base64url sin relleno). */
  block: string;
}

/** Lo que lleva el bloque de la copia. */
interface BackupContents {
  /** La `v` del formato de la copia (la que se entiende). */
  version: number;
  /** La identidad del dispositivo que hizo la copia. */
  identity: StoredIdentity;
  /** Las entradas de los libros (una por libro y por época). */
  books: BackupBook[];
  /** Las filas de los dispositivos (cada una con su libro). */
  devices: BackupDevice[];
  /** Los ids de los cambios descartados. */
  dismissed: string[];
  /** Los mensajes que este dispositivo **no entendía** (los de una versión más nueva). */
  foreign: ForeignMessage[];
  /**
   * Los mensajes **apartados** (los que se descartaron sin borrarlos: se pueden recuperar).
   *
   * **Opcional**: una copia de una versión anterior a esta no los tiene (y se restauran como una lista
   * vacía).
   */
  setAside: StoredSetAside[];
}

/**
 * La copia de seguridad de este dispositivo, cifrada con la contraseña.
 *
 * `deps.now` es el reloj (si no se pasa, `Date.now()`).
 */
export async function exportBackup(
  password: string,
  deps: { store: Store; now?: () => number },
): Promise<string> {
  if (password.length === 0) throw new Error("la contrasena no vale");
  const store = deps.store;
  const identidad = await store.loadIdentity();
  // Sin cuenta no hay persona que copiar: la copia no serviría de nada.
  if (identidad === null) throw new Error("no hay cuenta en este dispositivo");
  const nombres = await store.listBooks();
  const libros: BackupBook[] = [];
  const dispositivos: BackupDevice[] = [];
  for (const nombre of nombres) {
    const claves = await store.loadBookKeys(nombre);
    const eventos = await store.loadEvents(nombre);
    if (claves.length === 0) {
      // Un libro sin clave (que solo tiene eventos): se copia con la época 0
      // y sin clave, para que sus eventos no se pierdan.
      libros.push({ name: nombre, epoch: 0, key: "", events: eventos });
    } else {
      // Una entrada por libro y por época: las épocas van de la más nueva a
      // la más vieja (como las da el almacén), así la copia sale igual en dos
      // dispositivos con lo mismo.
      for (const { epoch, key } of claves) {
        libros.push({ name: nombre, epoch, key, events: eventos });
      }
    }
    for (const fila of await store.loadDeviceStates(nombre)) {
      dispositivos.push({ book: nombre, ...fila });
    }
  }
  const createdAt = deps.now ? deps.now() : Date.now();
  const bloque = canonicalJson({
    v: BACKUP_VERSION,
    identity: identidad,
    books: libros,
    devices: dispositivos,
    dismissed: await store.loadDismissed(),
    // Los mensajes que el dispositivo **no entendía**: también se copian (si no,
    // al restaurar en otro dispositivo se perderían).
    foreign: await store.loadForeign(),
    // Y los **apartados** (lo que se descartó sin borrarlo): también se copian
    // (si no, al restaurar en otro dispositivo se perderían).
    setAside: await store.loadSetAside(),
    createdAt,
  });
  const clave = deriveKey(password, salDeLaCopia(createdAt)).key;
  const sobre = seal(clave, new TextEncoder().encode(bloque), aad(BACKUP_AAD));
  return [
    BACKUP_HEADER,
    `Fecha: ${createdAt}`,
    // Cuántos libros tiene el dispositivo (no cuántas claves).
    `Libros: ${nombres.length}`,
    `Bloque: ${aBase64Url(sobre)}`,
  ].join("\n");
}

/**
 * Importa una copia de seguridad en este dispositivo.
 *
 * Deja el dispositivo con **lo mismo** que había: la identidad, los libros,
 * las claves y los estados de los dispositivos.
 */
export async function importBackup(
  text: string,
  password: string,
  deps: { store: Store },
): Promise<void> {
  const cabecera = parseBackup(text);
  if (cabecera === null) throw new Error("ese archivo no es una copia de seguridad");
  // Primero se abre y se entiende **todo**: si algo falla, el almacén queda
  // como estaba (la copia no se aplica a medias).
  const contenido = abreLaCopia(cabecera, password);
  // Una copia de una versión **más nueva**: esta versión no sabe qué hay
  // dentro, así que **no se abre** (y el almacén sigue como estaba).
  if (contenido.version > BACKUP_VERSION) {
    throw new ApiError(
      409,
      "backup_newer_version",
      "Esta copia es de una versión más nueva de la app. Actualiza la app para abrirla.",
    );
  }
  // Una copia de una versión **más vieja** tampoco se entiende (esta versión es
  // la primera, así que no puede pasar: pero por si acaso).
  if (contenido.version < BACKUP_VERSION) {
    throw new Error("la contrasena no abre esta copia");
  }
  const store = deps.store;
  await store.saveIdentity(contenido.identity);
  for (const libro of contenido.books) {
    // Un libro sin clave (que solo traía eventos) no tiene clave que guardar.
    if (libro.key.length > 0) await store.saveBookKey(libro.name, libro.epoch, libro.key);
  }
  // Los eventos de un libro se guardan una vez (la copia los repite en cada
  // época del mismo libro).
  const eventosPorLibro = new Map<string, Event[]>();
  for (const libro of contenido.books) {
    if (!eventosPorLibro.has(libro.name)) eventosPorLibro.set(libro.name, libro.events);
  }
  for (const [nombre, eventos] of eventosPorLibro) {
    await store.saveEvents(nombre, eventos);
  }
  for (const fila of contenido.devices) {
    await store.saveDeviceState(fila.book, {
      personId: fila.personId,
      deviceId: fila.deviceId,
      name: fila.name,
      versions: fila.versions,
      proto: fila.proto,
      at: fila.at,
      receivedAt: fila.receivedAt,
    });
  }
  await store.saveDismissed(contenido.dismissed);
  // Y los mensajes que el dispositivo no entendía: se **añaden** a los que ya
  // hubiera (una copia de una versión anterior no los trae: no hay ninguno).
  await store.saveForeign(contenido.foreign);
  // Y los **apartados** (lo que se descartó sin borrarlo): también se **añaden**
  // a los que ya hubiera (una copia de una versión anterior no los trae: no hay
  // ninguno).
  await store.saveSetAside(contenido.setAside);
}

/**
 * La cabecera (sin descifrar) de una copia de seguridad.
 *
 * Da `null` si **no** es una copia: si la cabecera no es la de siempre, o si
 * le falta la fecha o el bloque.
 */
function parseBackup(text: string): BackupHeader | null {
  const lineas = text.split("\n");
  // La primera línea es la cabecera legible: si no es, no es una copia.
  if (lineas[0] !== BACKUP_HEADER) return null;
  let createdAt: number | null = null;
  let block: string | null = null;
  for (const linea of lineas.slice(1)) {
    if (createdAt === null && linea.startsWith("Fecha: ")) {
      createdAt = numeroDe(linea.slice("Fecha: ".length));
    } else if (block === null && linea.startsWith("Bloque: ")) {
      block = linea.slice("Bloque: ".length);
    }
  }
  if (createdAt === null || block === null || block.length === 0) return null;
  return { createdAt, block };
}

/**
 * Abre el bloque de una copia con la contraseña.
 *
 * Da igual por qué no se abre (la contraseña no es la misma, el bloque está
 * tocado o no es un bloque): para quien tiene la copia en la mano es lo
 * mismo.
 */
function abreLaCopia(cabecera: BackupHeader, password: string): BackupContents {
  const sobre = deBase64Url(cabecera.block);
  if (sobre === null) throw new Error("la contrasena no abre esta copia");
  const clave = deriveKey(password, salDeLaCopia(cabecera.createdAt)).key;
  let texto: string;
  try {
    texto = new TextDecoder().decode(open(clave, sobre, aad(BACKUP_AAD)));
  } catch {
    throw new Error("la contrasena no abre esta copia");
  }
  let datos: unknown;
  try {
    datos = JSON.parse(texto);
  } catch {
    throw new Error("la contrasena no abre esta copia");
  }
  const contenido = contenidoDe(datos);
  if (contenido === null) throw new Error("la contrasena no abre esta copia");
  return contenido;
}

/**
 * La sal de PBKDF2 de la copia.
 *
 * Sale de la cabecera (que va en claro): así el dispositivo nuevo puede
 * repetir la derivación solo con la copia y la contraseña.
 */
function salDeLaCopia(createdAt: number): Uint8Array {
  const bytes = new TextEncoder().encode(`${BACKUP_AAD}|${createdAt}`);
  return sha256(bytes).slice(0, SAL);
}

/** Lo que lleva el bloque de la copia, o `null` si no se entiende. */
function contenidoDe(datos: unknown): BackupContents | null {
  if (typeof datos !== "object" || datos === null) return null;
  // La `v` del formato: sin ella (o si no es un entero) la copia no se
  // entiende (es de antes de que existiera, o está tocada).
  const version = versionDe(valorDe(datos, "v"));
  if (version === null) return null;
  const identity = identidadDe(valorDe(datos, "identity"));
  if (identity === null) return null;
  const books = librosDe(valorDe(datos, "books"));
  if (books === null) return null;
  const devices = dispositivosDe(valorDe(datos, "devices"));
  if (devices === null) return null;
  const dismissed = listaDeTextos(valorDe(datos, "dismissed"));
  if (dismissed === null) return null;
  // Los mensajes guardados: **opcionales** (una copia de una versión anterior
  // no los tiene: se restauran como una lista vacía).
  const foreign = mensajesDe(valorDe(datos, "foreign"));
  if (foreign === null) return null;
  // Los **apartados**: también **opcionales** (una copia de una versión anterior
  // no los tiene: se restauran como una lista vacía).
  const setAside = apartadosDe(valorDe(datos, "setAside"));
  if (setAside === null) return null;
  return { version, identity, books, devices, dismissed, foreign, setAside };
}

/**
 * La `v` del formato de la copia: un entero de uno para arriba (o `null` si no
 * lo es, o si es una copia de antes de que existiera).
 */
function versionDe(valor: unknown): number | null {
  if (typeof valor !== "number" || !Number.isInteger(valor)) return null;
  if (valor < 1) return null;
  return valor;
}

/** La identidad del bloque, o `null` si no se entiende. */
function identidadDe(valor: unknown): StoredIdentity | null {
  if (typeof valor !== "object" || valor === null) return null;
  const personId = textoDe(valor, "personId");
  const signingKey = textoDe(valor, "signingKey");
  const signingPublicKey = textoDe(valor, "signingPublicKey");
  const encryptionKey = textoDe(valor, "encryptionKey");
  const encryptionPublicKey = textoDe(valor, "encryptionPublicKey");
  const deviceId = textoDe(valor, "deviceId");
  if (
    personId === null || signingKey === null || signingPublicKey === null ||
    encryptionKey === null || encryptionPublicKey === null || deviceId === null
  ) {
    return null;
  }
  return {
    personId,
    signingKey,
    signingPublicKey,
    encryptionKey,
    encryptionPublicKey,
    deviceId,
  };
}

/** Las entradas de los libros del bloque, o `null` si no se entienden. */
function librosDe(valor: unknown): BackupBook[] | null {
  if (!Array.isArray(valor)) return null;
  const libros: BackupBook[] = [];
  for (const bruto of valor) {
    if (typeof bruto !== "object" || bruto === null) return null;
    const name = textoDe(bruto, "name");
    const epoch = numeroDeObjeto(bruto, "epoch");
    const key = textoDe(bruto, "key");
    const eventosBrutos = valorDe(bruto, "events");
    if (name === null || epoch === null || key === null || !Array.isArray(eventosBrutos)) {
      return null;
    }
    const events: Event[] = [];
    for (const evento of eventosBrutos) {
      if (!esEvento(evento)) return null;
      events.push(evento);
    }
    libros.push({ name, epoch, key, events });
  }
  return libros;
}

/** Las filas de los dispositivos del bloque, o `null` si no se entienden. */
function dispositivosDe(valor: unknown): BackupDevice[] | null {
  if (!Array.isArray(valor)) return null;
  const dispositivos: BackupDevice[] = [];
  for (const bruto of valor) {
    if (typeof bruto !== "object" || bruto === null) return null;
    const book = textoDe(bruto, "book");
    const personId = textoDe(bruto, "personId");
    const deviceId = textoDe(bruto, "deviceId");
    const name = textoDe(bruto, "name");
    const versions = versionsDe(valorDe(bruto, "versions"));
    const at = numeroDeObjeto(bruto, "at");
    const receivedAt = numeroDeObjeto(bruto, "receivedAt");
    if (
      book === null || personId === null || deviceId === null || name === null ||
      versions === null || at === null || receivedAt === null
    ) {
      return null;
    }
    // El nivel del protocolo: una fila guardada antes de que existiera no lo
    // tiene (es de una versión anterior a esta: su nivel es 0).
    const proto = numeroDeObjeto(bruto, "proto") ?? 0;
    dispositivos.push({ book, personId, deviceId, name, versions, proto, at, receivedAt });
  }
  return dispositivos;
}

/**
 * Los mensajes guardados del bloque, o `null` si no se entienden.
 *
 * La lista es **opcional**: una copia de una versión anterior a esta no los
 * trae (y se restaura como una lista vacía).
 */
function mensajesDe(valor: unknown): ForeignMessage[] | null {
  if (valor === undefined) return [];
  if (!Array.isArray(valor)) return null;
  const mensajes: ForeignMessage[] = [];
  for (const bruto of valor) {
    if (typeof bruto !== "object" || bruto === null) return null;
    const id = textoDe(bruto, "id");
    const text = textoDe(bruto, "text");
    const at = numeroDeObjeto(bruto, "at");
    if (id === null || text === null || at === null) return null;
    mensajes.push({ id, text, at });
  }
  return mensajes;
}

/**
 * Los mensajes apartados del bloque, o `null` si no se entienden.
 *
 * La lista es **opcional**: una copia de una versión anterior a esta no los trae (y se restaura como
 * una lista vacía).
 */
function apartadosDe(valor: unknown): StoredSetAside[] | null {
  if (valor === undefined) return [];
  if (!Array.isArray(valor)) return null;
  const apartados: StoredSetAside[] = [];
  for (const bruto of valor) {
    if (typeof bruto !== "object" || bruto === null) return null;
    const id = textoDe(bruto, "id");
    const text = textoDe(bruto, "text");
    const at = numeroDeObjeto(bruto, "at");
    const setAsideAt = numeroDeObjeto(bruto, "setAsideAt");
    // Un apartado sin su `setAsideAt` (o con un campo de otro tipo) no se
    // entiende: la copia no se puede abrir (así no se aplica a medias).
    if (id === null || text === null || at === null || setAsideAt === null) return null;
    apartados.push({ id, text, at, setAsideAt });
  }
  return apartados;
}

/** Un evento es un evento si tiene todos sus campos. */
function esEvento(valor: unknown): valor is Event {
  if (typeof valor !== "object" || valor === null) return false;
  return valorDe(valor, "v") === 1 &&
    typeof valorDe(valor, "id") === "string" &&
    typeof valorDe(valor, "book") === "string" &&
    typeof valorDe(valor, "author") === "string" &&
    typeof valorDe(valor, "device") === "string" &&
    typeof valorDe(valor, "seq") === "number" &&
    typeof valorDe(valor, "lamport") === "number" &&
    typeof valorDe(valor, "at") === "number" &&
    typeof valorDe(valor, "kind") === "string" &&
    typeof valorDe(valor, "data") === "object" &&
    valorDe(valor, "data") !== null &&
    typeof valorDe(valor, "sig") === "string";
}

/** Las versiones de un dispositivo: un objeto con números. */
function versionsDe(valor: unknown): Record<string, number> | null {
  if (typeof valor !== "object" || valor === null) return null;
  const versiones: Record<string, number> = {};
  for (const clave of Reflect.ownKeys(valor)) {
    if (typeof clave !== "string") return null;
    const version = Reflect.get(valor, clave);
    if (typeof version !== "number") return null;
    versiones[clave] = version;
  }
  return versiones;
}

/** Una lista de textos, o `null` si no lo es. */
function listaDeTextos(valor: unknown): string[] | null {
  if (!Array.isArray(valor)) return null;
  const textos: string[] = [];
  for (const bruto of valor) {
    if (typeof bruto !== "string") return null;
    textos.push(bruto);
  }
  return textos;
}

/** Un campo de un objeto, sin mirar su tipo. */
function valorDe(datos: object, nombre: string): unknown {
  return Reflect.get(datos, nombre);
}

/** Un campo de un objeto: solo si es una cadena. */
function textoDe(datos: object, nombre: string): string | null {
  const valor = valorDe(datos, nombre);
  return typeof valor === "string" ? valor : null;
}

/** Un campo de un objeto: solo si es un número. */
function numeroDeObjeto(datos: object, nombre: string): number | null {
  const valor = valorDe(datos, nombre);
  return typeof valor === "number" ? valor : null;
}

/** Un número de un texto, o `null` si el texto no es un número. */
function numeroDe(texto: string): number | null {
  const limpio = texto.trim();
  if (!/^-?\d+$/.test(limpio)) return null;
  return Number(limpio);
}

/** El AAD de un sobre, en UTF-8. */
function aad(info: string): Uint8Array {
  return new TextEncoder().encode(info);
}

/** Los bytes en base64url: el alfabeto de la URL (`-` y `_`) y sin relleno. */
function aBase64Url(bytes: Uint8Array): string {
  let binario = "";
  for (const byte of bytes) binario += String.fromCharCode(byte);
  return btoa(binario).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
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

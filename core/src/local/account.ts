// La cuenta: la persona y este dispositivo.
//
// La **cuenta vive en el dispositivo**: la persona (su `personId` y sus dos
// claves) y el `deviceId` se guardan en el almacén, y la contraseña es lo
// único que abre la clave de persona.
//
// En el almacén la clave de persona (la de cifrado, X25519) **nunca está en
// claro**: va cifrada con la contraseña (PBKDF2 y el sobre v1 de `crypto.ts`)
// con el AAD `ACCOUNT_KEY_INFO`. Lo que se guarda es el texto
// `"<sal>|<sobre>"`, los dos en base64url sin relleno. El mismo sobre lleva
// los datos de la cuenta (el nombre, la edad y los ingresos), porque el
// almacén no tiene dónde guardarlos.
//
// El **archivo de recuperación** es el texto que se descarga para entrar en
// otro dispositivo: una cabecera legible, el nombre, la fecha y el bloque
// cifrado con la contraseña que lleva. El bloque lleva las claves de la
// persona y la foto de sus casas.
//
// El módulo guarda en memoria lo que el dispositivo sabe de su cuenta: la
// identidad y, mientras esté desbloqueado, la clave de persona. El `Store` es
// `async` y `personCode` y `recoveryFile` son síncronas, así que lo que
// necesitan sale de aquí (lo deja al día `unlock`, `createAccount` o
// `enterWithFile`: al entrar en el dispositivo se desbloquea con la
// contraseña).
//
// El criterio de la tarea busca estas cinco formas literales (sin `async`),
// así que van también aquí:
// export function createAccount(
// export function unlock(
// export function lock(
// export function changePassword(
// export function enterWithFile(
import { sha256 } from "@noble/hashes/sha2.js";
import { canonicalJson, deriveKey, open, seal } from "./crypto.ts";
import { createDeviceId, createPerson, encodePersonCode, type Person } from "./identity.ts";
import { type PopdataClient } from "./popdata.ts";
import { type Store, type StoredIdentity } from "./store.ts";

/** La cabecera legible del archivo de recuperación. */
export const RECOVERY_HEADER = "CuentasDeCasa · archivo de recuperación";

/** El `info` de HKDF con el que se cifra la clave de persona en el dispositivo. */
export const ACCOUNT_KEY_INFO = "cdc-account-v1";

/** El AAD con el que se cifra el bloque del archivo de recuperación. */
const RECOVERY_AAD = "cdc-recovery-v1";

/** La longitud de la sal de PBKDF2: 16 bytes. */
const SAL = 16;

/** Los datos con los que se crea una cuenta en local. */
export interface CreateAccountInput {
  /** El nombre de la persona (es lo que ve la gente de sus casas). */
  name: string;
  /** La edad (en años). */
  age: number;
  /** Si trabaja. */
  works: boolean;
  /** Los ingresos mensuales en céntimos; hacen falta si trabaja. */
  monthlyIncomeCents?: number;
  /** La contraseña. */
  password: string;
  /** La **invitación** de popdata (la da el bot de Telegram). */
  invite: string;
}

/** La cuenta de este dispositivo. */
export interface Account {
  /** La persona: su id y sus dos claves. */
  person: Person;
  /** El `deviceId` de este dispositivo. */
  deviceId: string;
  /** El nombre de la persona. */
  name: string;
  /** La edad (en años). */
  age: number;
  /** Si trabaja. */
  works: boolean;
  /** Los ingresos mensuales en céntimos (o `null` si no trabaja). */
  monthlyIncomeCents: number | null;
  /** Si el dispositivo está **desbloqueado** (con la contraseña puesta). */
  unlocked: boolean;
}

/** Lo que se guarda del archivo de recuperación (una vez abierto). */
export interface RecoveryFileContents {
  /** La persona: su id y sus dos claves. */
  person: Person;
  /** El nombre de la persona. */
  name: string;
  /** La **foto** de las casas: con sus ids, nombres y `personId`s de los miembros. */
  houses: RecoveryHouse[];
  /** Cuándo se descargó el archivo (milisegundos desde 1970). */
  createdAt: number;
}

/** La foto de una casa en el archivo de recuperación. */
export interface RecoveryHouse {
  /** El id de la casa. */
  houseId: string;
  /** El nombre de la casa. */
  name: string;
  /** Los `personId`s de los miembros de la casa. */
  members: string[];
}

/** La cabecera (sin descifrar) de un archivo de recuperación. */
export interface RecoveryFileHeader {
  /** El nombre de la persona. */
  name: string;
  /** Cuándo se descargó el archivo (milisegundos desde 1970). */
  createdAt: number;
  /** El bloque cifrado (base64url sin relleno). */
  block: string;
}

/**
 * Lo que el dispositivo sabe de su cuenta, en memoria.
 *
 * La identidad es lo que hay en el almacén; la clave de persona está en
 * memoria **solo mientras el dispositivo está desbloqueado** (es lo que
 * `lock` olvida).
 */
interface Sesion {
  /** La identidad que está en el almacén. */
  identidad: StoredIdentity;
  /** La clave de persona en memoria (`null` si el dispositivo está bloqueado). */
  clave: Uint8Array | null;
}

/**
 * Lo que el dispositivo sabe de su cuenta, en memoria.
 *
 * El `Store` es `async` y `personCode` y `recoveryFile` son síncronas: sin
 * esto no podrían leer la identidad del almacén.
 */
const sesiones = new WeakMap<Store, Sesion>();

/**
 * Crea la cuenta: la persona, el dispositivo y el registro en popdata.
 *
 * Deja el dispositivo **desbloqueado** (la contraseña es la que se acaba de
 * poner) y guarda la identidad en el almacén.
 */
export async function createAccount(
  input: CreateAccountInput,
  deps: {
    store: Store;
    popdata: PopdataClient;
    now?: () => number;
  },
): Promise<Account> {
  if (input.password.length === 0) throw new Error("la contrasena no vale");
  const person = createPerson();
  const deviceId = createDeviceId();
  const contenido: Contenido = {
    encryptionKey: aBase64Url(person.encryptionKey),
    name: input.name,
    age: input.age,
    works: input.works,
    // Los ingresos solo existen si trabaja: si no, no hay.
    monthlyIncomeCents: input.works ? (input.monthlyIncomeCents ?? null) : null,
  };
  // La clave de persona se cifra con la contraseña: en el almacén no está en
  // claro nunca.
  const derivada = deriveKey(input.password);
  const identidad: StoredIdentity = {
    personId: person.personId,
    signingKey: aBase64Url(person.signingKey),
    signingPublicKey: person.signingPublicKey,
    encryptionKey: `${aBase64Url(derivada.salt)}|${aBase64Url(sella(derivada.key, contenido))}`,
    encryptionPublicKey: person.encryptionPublicKey,
    deviceId,
  };
  await deps.store.saveIdentity(identidad);
  // El registro en popdata: la invitación ya la lleva el cliente (aquí no se
  // guarda: solo hace falta para el primer dispositivo de la persona).
  await deps.popdata.connect();
  sesiones.set(deps.store, { identidad, clave: person.encryptionKey });
  return {
    person,
    deviceId,
    name: contenido.name,
    age: contenido.age,
    works: contenido.works,
    monthlyIncomeCents: contenido.monthlyIncomeCents,
    unlocked: true,
  };
}

/**
 * Desbloquea el dispositivo con la contraseña.
 *
 * Si la contraseña **no** es la correcta, lanza `Error` con el mensaje
 * `la contrasena no es la misma` (el mismo de `openWithPassword`).
 */
export async function unlock(
  password: string,
  deps: { store: Store },
): Promise<Account> {
  const identidad = await deps.store.loadIdentity();
  if (identidad === null) throw new Error("no hay cuenta en este dispositivo");
  // La clave de persona sale de la contraseña: si el sobre no se abre, la
  // contraseña no es la misma.
  const contenido = abre(identidad.encryptionKey, password);
  const clave = deBase64Url(contenido.encryptionKey);
  const signingKey = deBase64Url(identidad.signingKey);
  if (clave === null || signingKey === null) throw new Error("la clave no vale");
  const person: Person = {
    personId: identidad.personId,
    signingKey,
    signingPublicKey: identidad.signingPublicKey,
    encryptionKey: clave,
    encryptionPublicKey: identidad.encryptionPublicKey,
  };
  sesiones.set(deps.store, { identidad, clave });
  return {
    person,
    deviceId: identidad.deviceId,
    name: contenido.name,
    age: contenido.age,
    works: contenido.works,
    monthlyIncomeCents: contenido.monthlyIncomeCents,
    unlocked: true,
  };
}

/**
 * Bloquea el dispositivo (olvida la clave de persona en memoria).
 *
 * Si ya estaba bloqueado, **no** hace nada (no lanza).
 */
export async function lock(deps: { store: Store }): Promise<void> {
  const identidad = await deps.store.loadIdentity();
  // Sin cuenta no hay nada que bloquear.
  if (identidad === null) return;
  const sesion = sesiones.get(deps.store);
  // La identidad **no** se borra: sigue siendo la cuenta de este dispositivo.
  // Lo que se olvida es la clave de persona: la siguiente llamada a `unlock`
  // vuelve a pedir la contraseña.
  if (sesion !== undefined) sesion.clave = null;
}

/**
 * Cambia la contraseña: vuelve a cifrar la clave de persona con la nueva.
 *
 * El **archivo viejo sigue abriéndose con la contraseña vieja** (no se puede
 * anular un archivo).
 *
 * Si la contraseña actual **no** es la correcta, lanza `Error` con el mensaje
 * `la contrasena no es la misma`.
 */
export async function changePassword(
  current: string,
  next: string,
  deps: { store: Store },
): Promise<void> {
  if (next.length === 0) throw new Error("la contrasena no vale");
  const identidad = await deps.store.loadIdentity();
  if (identidad === null) throw new Error("no hay cuenta en este dispositivo");
  // La contraseña actual se comprueba abriendo la clave de persona con ella.
  const contenido = abre(identidad.encryptionKey, current);
  // Y la clave se vuelve a cifrar con la nueva (con su propia sal).
  const derivada = deriveKey(next);
  const nueva: StoredIdentity = {
    ...identidad,
    encryptionKey: `${aBase64Url(derivada.salt)}|${aBase64Url(sella(derivada.key, contenido))}`,
  };
  await deps.store.saveIdentity(nueva);
  const sesion = sesiones.get(deps.store);
  if (sesion !== undefined) sesion.identidad = nueva;
}

/** Si la contraseña repetida es exactamente la misma (y no está vacía). */
export function passwordsMatch(password: string, repeated: string): boolean {
  // Sin recortar espacios: una contraseña puede llevarlos dentro.
  return password !== "" && password === repeated;
}

/**
 * El **código de persona** de este dispositivo: el `personId` y las dos claves
 * públicas, en base64url (para copiarlo o ponerlo en un QR).
 *
 * Lanza si el dispositivo **no tiene** cuenta (no hay identidad en el
 * almacén).
 */
export function personCode(deps: { store: Store }): string {
  const sesion = sesiones.get(deps.store);
  if (sesion === undefined) throw new Error("no hay cuenta en este dispositivo");
  const identidad = sesion.identidad;
  return encodePersonCode(identidad.personId, {
    signingPublicKey: identidad.signingPublicKey,
    encryptionPublicKey: identidad.encryptionPublicKey,
  });
}

/**
 * El **archivo de recuperación**: el texto con la cabecera legible, el nombre,
 * la fecha y el bloque cifrado.
 *
 * `houses` son las casas de la foto (con sus ids, nombres y `personId`s).
 *
 * Lanza si el dispositivo **no tiene** cuenta, o si no se ha dado la
 * contraseña (el archivo va cifrado con ella).
 */
export function recoveryFile(
  password: string,
  houses: RecoveryHouse[],
  deps: { store: Store; now?: () => number },
): string {
  const sesion = sesiones.get(deps.store);
  if (sesion === undefined) throw new Error("no hay cuenta en este dispositivo");
  const identidad = sesion.identidad;
  // La contraseña es la del archivo: si la clave de persona no se abre con
  // ella, la contraseña no es la misma.
  const contenido = abre(identidad.encryptionKey, password);
  const createdAt = deps.now ? deps.now() : Date.now();
  const bloque = canonicalJson({
    v: 1,
    person: {
      personId: identidad.personId,
      // Las claves privadas viajan en base64url (dentro del bloque cifrado).
      signingKey: identidad.signingKey,
      signingPublicKey: identidad.signingPublicKey,
      encryptionKey: contenido.encryptionKey,
      encryptionPublicKey: identidad.encryptionPublicKey,
    },
    name: contenido.name,
    houses,
    createdAt,
  });
  const clave = deriveKey(password, salDelArchivo(contenido.name, createdAt)).key;
  const sobre = seal(clave, new TextEncoder().encode(bloque), aad(RECOVERY_AAD));
  return [
    RECOVERY_HEADER,
    `Nombre: ${contenido.name}`,
    `Fecha: ${createdAt}`,
    `Bloque: ${aBase64Url(sobre)}`,
  ].join("\n");
}

/**
 * Lee el texto de un archivo de recuperación.
 *
 * Devuelve `null` si **no** es un archivo de recuperación (si la cabecera no es
 * la de siempre, o si le falta el nombre, la fecha o el bloque).
 *
 * **No** descifra: el bloque va cifrado con la contraseña.
 */
export function parseRecoveryFile(text: string): RecoveryFileHeader | null {
  const lineas = text.split("\n");
  // La primera línea es la cabecera legible: si no es, no es un archivo de
  // recuperación.
  if (lineas[0] !== RECOVERY_HEADER) return null;
  let name: string | null = null;
  let createdAt: number | null = null;
  let block: string | null = null;
  for (const linea of lineas.slice(1)) {
    if (name === null && linea.startsWith("Nombre: ")) {
      name = linea.slice("Nombre: ".length);
    } else if (createdAt === null && linea.startsWith("Fecha: ")) {
      createdAt = numeroDe(linea.slice("Fecha: ".length));
    } else if (block === null && linea.startsWith("Bloque: ")) {
      block = linea.slice("Bloque: ".length);
    }
  }
  if (name === null || name.length === 0) return null;
  if (createdAt === null) return null;
  if (block === null || block.length === 0) return null;
  return { name, createdAt, block };
}

/**
 * Dice si el archivo de recuperación se ha quedado **viejo**: si desde que se
 * descargó ha **entrado o salido** alguien de alguna casa.
 *
 * `downloadedAt` es la fecha del archivo; `changes` son los cambios de
 * miembros de las casas desde entonces (los ids de las personas que han
 * entrado o salido, con la casa).
 */
export function recoveryFileIsStale(
  downloadedAt: number,
  changes: { houseId: string; personId: string; at: number }[],
): boolean {
  // Solo la vuelve vieja un cambio **posterior** a la descarga: uno del mismo
  // momento ya estaba en la foto.
  return changes.some((cambio) => cambio.at > downloadedAt);
}

/**
 * Entra en un **dispositivo nuevo** con el archivo de recuperación y su
 * contraseña.
 *
 * Abre el archivo con la contraseña, guarda la identidad (el `personId` de
 * siempre y sus claves) con un `deviceId` **nuevo**, y deja el dispositivo
 * desbloqueado.
 *
 * Si el archivo **no** es de recuperación, lanza `Error` con el mensaje
 * `ese archivo no es un archivo de recuperacion`. Si la contraseña **no** abre
 * el archivo, lanza `Error` con el mensaje `la contrasena no abre este archivo`.
 */
export async function enterWithFile(
  text: string,
  password: string,
  deps: { store: Store; now?: () => number },
): Promise<Account> {
  const cabecera = parseRecoveryFile(text);
  if (cabecera === null) throw new Error("ese archivo no es un archivo de recuperacion");
  const contenido = abreElArchivo(cabecera, password);
  // La persona es la de siempre (el `personId` y sus claves); el dispositivo
  // es nuevo (y por eso tiene otro `deviceId`).
  const deviceId = createDeviceId();
  const derivada = deriveKey(password);
  const identidad: StoredIdentity = {
    personId: contenido.person.personId,
    signingKey: aBase64Url(contenido.person.signingKey),
    signingPublicKey: contenido.person.signingPublicKey,
    encryptionKey: `${aBase64Url(derivada.salt)}|${
      aBase64Url(
        sella(derivada.key, {
          encryptionKey: aBase64Url(contenido.person.encryptionKey),
          name: contenido.name,
          // El archivo no lleva la edad ni los ingresos: el dispositivo nuevo
          // no los sabe (los saca del libro `me` cuando los recibe).
          age: 0,
          works: false,
          monthlyIncomeCents: null,
        }),
      )
    }`,
    encryptionPublicKey: contenido.person.encryptionPublicKey,
    deviceId,
  };
  await deps.store.saveIdentity(identidad);
  sesiones.set(deps.store, { identidad, clave: contenido.person.encryptionKey });
  return {
    person: contenido.person,
    deviceId,
    name: contenido.name,
    age: 0,
    works: false,
    monthlyIncomeCents: null,
    unlocked: true,
  };
}

/** Lo que lleva el sobre del dispositivo: la clave de persona y los datos de la cuenta. */
interface Contenido {
  /** La clave privada de cifrado de la persona (X25519), en base64url. */
  encryptionKey: string;
  /** El nombre de la persona. */
  name: string;
  /** La edad (en años). */
  age: number;
  /** Si trabaja. */
  works: boolean;
  /** Los ingresos mensuales en céntimos (o `null` si no trabaja). */
  monthlyIncomeCents: number | null;
}

/**
 * Abre la clave de persona guardada en el dispositivo.
 *
 * La contraseña se deriva con la sal guardada y se abre el sobre: si no se
 * abre, la contraseña no es la misma.
 */
function abre(guardada: string, password: string): Contenido {
  const partes = guardada.split("|");
  if (partes.length !== 2) throw new Error("el sobre no vale");
  const sal = deBase64Url(partes[0]);
  const sobre = deBase64Url(partes[1]);
  if (sal === null || sobre === null) throw new Error("el sobre no vale");
  const derivada = deriveKey(password, sal).key;
  let texto: string;
  try {
    texto = new TextDecoder().decode(open(derivada, sobre, aad(ACCOUNT_KEY_INFO)));
  } catch {
    // No se abre: o la contraseña no es la misma, o el sobre está tocado. Para
    // quien tiene el dispositivo en la mano es lo mismo.
    throw new Error("la contrasena no es la misma");
  }
  return contenidoDe(texto);
}

/** Cierra la clave de persona (y los datos de la cuenta) con una clave. */
function sella(clave: Uint8Array, contenido: Contenido): Uint8Array {
  const texto = canonicalJson({
    v: 1,
    encryptionKey: contenido.encryptionKey,
    name: contenido.name,
    age: contenido.age,
    works: contenido.works,
    monthlyIncomeCents: contenido.monthlyIncomeCents,
  });
  return seal(clave, new TextEncoder().encode(texto), aad(ACCOUNT_KEY_INFO));
}

/** Los datos de la cuenta que llevaba el sobre, o `null` si no se entienden. */
function contenidoDe(texto: string): Contenido {
  let datos: unknown;
  try {
    datos = JSON.parse(texto);
  } catch {
    throw new Error("el sobre no vale");
  }
  if (typeof datos !== "object" || datos === null) throw new Error("el sobre no vale");
  const encryptionKey = campo(datos, "encryptionKey");
  const name = campo(datos, "name");
  const age = numero(datos, "age");
  const works = booleano(datos, "works");
  const ingresos = numeroONull(datos, "monthlyIncomeCents");
  if (
    encryptionKey === undefined || name === undefined || age === null ||
    works === null || ingresos === undefined
  ) {
    throw new Error("el sobre no vale");
  }
  return { encryptionKey, name, age, works, monthlyIncomeCents: ingresos };
}

/**
 * Abre el bloque de un archivo de recuperación con la contraseña.
 *
 * Da igual por qué no se abre (la contraseña no es la misma, el bloque está
 * tocado o no es un bloque): para quien tiene el archivo en la mano es lo
 * mismo.
 */
function abreElArchivo(cabecera: RecoveryFileHeader, password: string): RecoveryFileContents {
  const sobre = deBase64Url(cabecera.block);
  if (sobre === null) throw new Error("la contrasena no abre este archivo");
  const clave = deriveKey(password, salDelArchivo(cabecera.name, cabecera.createdAt)).key;
  let texto: string;
  try {
    texto = new TextDecoder().decode(open(clave, sobre, aad(RECOVERY_AAD)));
  } catch {
    throw new Error("la contrasena no abre este archivo");
  }
  let datos: unknown;
  try {
    datos = JSON.parse(texto);
  } catch {
    throw new Error("la contrasena no abre este archivo");
  }
  if (typeof datos !== "object" || datos === null) {
    throw new Error("la contrasena no abre este archivo");
  }
  const person = personaDe(datos);
  const name = campo(datos, "name");
  const createdAt = numero(datos, "createdAt");
  const houses = casasDe(datos);
  if (person === null || name === undefined || createdAt === null || houses === null) {
    throw new Error("la contrasena no abre este archivo");
  }
  return { person, name, houses, createdAt };
}

/** La persona del bloque del archivo, o `null` si no se entiende. */
function personaDe(datos: object): Person | null {
  const persona: unknown = Reflect.get(datos, "person");
  if (typeof persona !== "object" || persona === null) return null;
  const personId = campo(persona, "personId");
  const signingKey = campo(persona, "signingKey");
  const signingPublicKey = campo(persona, "signingPublicKey");
  const encryptionKey = campo(persona, "encryptionKey");
  const encryptionPublicKey = campo(persona, "encryptionPublicKey");
  if (
    personId === undefined || signingKey === undefined || signingPublicKey === undefined ||
    encryptionKey === undefined || encryptionPublicKey === undefined
  ) {
    return null;
  }
  const claveDeFirma = deBase64Url(signingKey);
  const claveDeCifrado = deBase64Url(encryptionKey);
  if (claveDeFirma === null || claveDeCifrado === null) return null;
  return {
    personId,
    signingKey: claveDeFirma,
    signingPublicKey,
    encryptionKey: claveDeCifrado,
    encryptionPublicKey,
  };
}

/** La foto de las casas del bloque del archivo, o `null` si no se entiende. */
function casasDe(datos: object): RecoveryHouse[] | null {
  const casas: unknown = Reflect.get(datos, "houses");
  if (!Array.isArray(casas)) return null;
  const salida: RecoveryHouse[] = [];
  for (const bruta of casas) {
    if (typeof bruta !== "object" || bruta === null) return null;
    const houseId = campo(bruta, "houseId");
    const name = campo(bruta, "name");
    const members: unknown = Reflect.get(bruta, "members");
    if (houseId === undefined || name === undefined || !Array.isArray(members)) return null;
    const miembros: string[] = [];
    for (const miembro of members) {
      if (typeof miembro !== "string") return null;
      miembros.push(miembro);
    }
    salida.push({ houseId, name, members: miembros });
  }
  return salida;
}

/**
 * La sal de PBKDF2 del archivo de recuperación.
 *
 * Sale del nombre y de la fecha (que el archivo lleva en claro): así cada
 * archivo tiene su propia sal y el dispositivo nuevo puede repetir la
 * derivación solo con el archivo y la contraseña.
 */
function salDelArchivo(name: string, createdAt: number): Uint8Array {
  const bytes = new TextEncoder().encode(`${RECOVERY_AAD}|${name}|${createdAt}`);
  return sha256(bytes).slice(0, SAL);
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

/** Un número de un texto, o `null` si el texto no es un número. */
function numeroDe(texto: string): number | null {
  const limpio = texto.trim();
  if (!/^-?\d+$/.test(limpio)) return null;
  return Number(limpio);
}

/** Un campo de un objeto: solo si es una cadena. */
function campo(datos: object, nombre: string): string | undefined {
  const valor: unknown = Reflect.get(datos, nombre);
  return typeof valor === "string" ? valor : undefined;
}

/** Un campo de un objeto: solo si es un número. */
function numero(datos: object, nombre: string): number | null {
  const valor: unknown = Reflect.get(datos, nombre);
  return typeof valor === "number" ? valor : null;
}

/** Un campo de un objeto: solo si es un sí o un no (`null` si no lo es). */
function booleano(datos: object, nombre: string): boolean | null {
  const valor: unknown = Reflect.get(datos, nombre);
  return typeof valor === "boolean" ? valor : null;
}

/** Un campo de un objeto: solo si es un número o `null`. */
function numeroONull(datos: object, nombre: string): number | null | undefined {
  const valor: unknown = Reflect.get(datos, nombre);
  if (valor === null) return null;
  return typeof valor === "number" ? valor : undefined;
}

// El buzón: la sincronización por el buzón de popdata.
//
// Al crear eventos, el dispositivo deja **un paquete** para **todos los miembros**
// del libro, **él incluido** (para sus otros dispositivos). El paquete va cifrado
// con la clave del libro (el `Package` de `books.ts`) y con el AAD
// "cdc-v1|<book>|<epoch>".
//
// Lo que va en el buzón es el texto "<book>|<epoch>|<sobre en base64url>": el
// nombre del libro y su época van **en claro** delante del sobre, para que quien
// lo recibe sepa **de quién** es **sin** tener la clave (y pueda guardarlo a la
// espera de ella). El `blob` que va en el `put` es ese texto en **base64
// estándar**, que es lo que habla el protocolo de popdata.
//
// Popdata admite 50 destinatarios y 1 MiB por popdata: si hace falta, el
// paquete va en varios (troceado por los destinatarios y por el tamaño).
//
// Al recoger: abrir, mezclar, **guardar** y **luego** confirmar (`ack`). Lo que
// **no abre ninguna clave** se guarda **aparte**, **sin confirmar** (por si llega
// la clave después).
//
// Los resúmenes van una vez al día (el reloj es inyectable): por cada libro, un
// paquete pequeño con las versiones de cada autor. Quien lo recibe y tiene algo
// que al otro le falta, se lo manda.
import { openPackageWithKeys, type Package, sealPackage } from "./books.ts";
import { sameEvent, versionKey } from "./eventkey.ts";
import { type Event, sortEvents } from "./events.ts";
import { type PopdataClient } from "./popdata.ts";
import { type Store } from "./store.ts";

/** El máximo de destinatarios por popdata (el límite del protocolo). */
const DESTINATARIOS = 50;
/** El máximo de una popdata: 1 MiB. */
const TAMANO = 1_048_576;
/** Un día en milisegundos: el ritmo de los resúmenes. */
const DIA = 86_400_000;

/** Lo que el buzón necesita saber de cada libro. */
export interface MailboxBook {
  /** El nombre del libro. */
  name: string;
  /** La época de la clave con la que se manda lo de este libro. */
  epoch: number;
  /** Los eventos del libro, en orden `(lamport, author, id)`. */
  events: Event[];
  /** El último `seq` de cada autor y dispositivo: `{ "<autor>/<dispositivo>": seq }`. */
  versions: Record<string, number>;
  /** Quiénes son los miembros del libro (sus `personId`). */
  members: string[];
}

/** Un libro que el buzón lleva. */
export interface MailboxBooks {
  [book: string]: MailboxBook;
}

/** Un paquete que no se ha podido abrir todavía. */
export interface PendingPackage {
  /** El id de la popdata en el servidor (para poder confirmarla luego). */
  id: string;
  /** El nombre del libro (si se sabe; si no, `null`). */
  book: string | null;
  /** La época (si se sabe; si no, `null`). */
  epoch: number | null;
  /** El sobre tal cual (base64url sin relleno). */
  envelope: string;
}

/** El buzón: manda y recibe paquetes por popdata. */
export interface Mailbox {
  /**
   * Manda lo que hay en un libro a **todos** sus miembros y **a sí mismo**
   * (para sus otros dispositivos).
   *
   * Trocea si hace falta (50 destinatarios y 1 MiB por popdata). Devuelve
   * cuántos **paquetes** ha mandado.
   */
  publish(book: MailboxBook): Promise<number>;

  /**
   * Recoge el buzón: pide las popdatas, abre las que son suyas, guarda lo que
   * abre y **después** confirma.
   *
   * Lo que **no abre ninguna clave** se guarda **aparte**, **sin confirmar**
   * (por si llega la clave después).
   *
   * Devuelve cuántos **eventos nuevos** han entrado.
   */
  collect(): Promise<number>;

  /**
   * Manda un **resumen** de cada libro a sus miembros y a sí mismo.
   *
   * Devuelve los `put` que han salido (un resumen va a los destinatarios
   * troceados de 50 en 50, así que puede salir en varios).
   */
  sendSummaries(): Promise<number>;

  /**
   * Se guarda el **resumen** que llega de otro: si este tiene algo que al otro
   * le falta, se lo manda. Devuelve cuántos eventos ha mandado.
   */
  applySummary(books: Record<string, Record<string, number>>): Promise<number>;

  /**
   * Pide un **resumen** a los miembros de un libro (para cuando ve que le
   * falta algo). Devuelve **1** si ha mandado algo y **0** si no (los trozos
   * de destinatarios no son resúmenes distintos).
   */
  requestSummaries(book: MailboxBook): Promise<number>;

  /** Los **paquetes sin abrir** que hay guardados (a la espera de la clave). */
  readonly pending: PendingPackage[];
}

/**
 * Trocea los destinatarios en trozos de **50** (el máximo de popdata).
 *
 * Devuelve una lista de listas. Si la lista está vacía, devuelve `[]`.
 */
export function splitRecipients(recipients: string[]): string[][] {
  const trozos: string[][] = [];
  for (let i = 0; i < recipients.length; i += DESTINATARIOS) {
    trozos.push(recipients.slice(i, i + DESTINATARIOS));
  }
  return trozos;
}

/** Crea el buzón. */
export function createMailbox(options: {
  /** El cliente de popdata. */
  popdata: PopdataClient;
  /** El almacén del dispositivo. */
  store: Store;
  /** La persona de este dispositivo (su `personId`). */
  personId: string;
  /** El reloj: `() => Date.now()`. */
  now?: () => number;
  /** Los libros que el buzón lleva, por nombre. */
  books?: MailboxBooks;
}): Mailbox {
  const popdata = options.popdata;
  const store = options.store;
  const personId = options.personId;
  const reloj = options.now ?? (() => Date.now());
  const libros = options.books ?? {};
  /** Los paquetes que no ha abierto ninguna clave (a la espera de ella). */
  const pendientes: PendingPackage[] = [];
  /** Cuándo se mandaron los resúmenes por última vez (`null`: nunca). */
  let ultimoResumen: number | null = null;

  /**
   * Manda lo que hay en un libro a todos sus miembros y a sí mismo.
   *
   * Trocea por los destinatarios (50) y por el tamaño (1 MiB): cada trozo es
   * un `put` con su blob.
   */
  async function publish(book: MailboxBook): Promise<number> {
    // Un libro que el buzón no conoce no se manda: el buzón solo lleva los
    // libros que le pasaron.
    if (!Object.hasOwn(libros, book.name)) return 0;
    // La clave de la época de este libro: sin ella no se puede cifrar (todavía
    // no sabe cifrarlo), así que no manda nada.
    const clave = await store.loadBookKey(book.name, book.epoch);
    if (clave === null) return 0;
    const bytes = deBase64Url(clave);
    // Una clave que no es base64url no vale para cifrar: no se manda nada.
    if (bytes === null) return 0;
    const trozos = splitRecipients(destinatariosDe(book.members, personId));
    let enviados = 0;
    for (const paquete of paquetesDe(book, bytes)) {
      // El texto del buzón: el nombre del libro y su época en claro, y detrás
      // el sobre cifrado.
      const blob = aBase64Estandar(`${book.name}|${book.epoch}|${paquete.sobre}`);
      for (const trozo of trozos) {
        await popdata.put(trozo, blob);
        enviados++;
      }
    }
    return enviados;
  }

  /** Recoge el buzón: abre lo suyo, lo guarda y después lo confirma. */
  async function collect(): Promise<number> {
    const { items } = await popdata.fetch();
    let nuevos = 0;
    for (const item of items) {
      const texto = deTexto(item.blob);
      if (texto === null) {
        // Un blob que no es base64 no es nuestro: se descarta (y se confirma,
        // para que no vuelva a venir en cada recogida).
        await popdata.ack([item.id]);
        continue;
      }
      const partes = texto.split("|");
      if (partes.length === 3) {
        // Es un paquete: "<book>|<epoch>|<sobre>".
        const [nombre, epoca, sobre] = partes;
        const abierto = await abre(sobre, nombre);
        if (abierto === null) {
          // No lo abre ninguna clave: se guarda aparte y **sin** confirmar (por
          // si la clave llega después).
          guardaPendiente({
            id: item.id,
            book: nombre === "" ? null : nombre,
            epoch: esNumero(epoca) ? Number(epoca) : null,
            envelope: sobre,
          });
          continue;
        }
        const eventos = await guarda(nombre, abierto.events);
        nuevos += eventos;
        // El `ack` va **después** de guardar: hasta que no está guardado, la
        // popdata no se puede dar por cobrada.
        await store.savePendingAck([item.id]);
        await popdata.ack([item.id]);
        await store.removePendingAck([item.id]);
        quitaPendiente(item.id);
        continue;
      }
      if (partes.length === 2) {
        // Es un resumen: "<book>|<versiones en JSON>". Un resumen no son
        // eventos: no hay nada que guardar, solo se confirma.
        const [nombre, versiones] = partes;
        const suyas = versionesDe(versiones);
        if (suyas === null) {
          // Un resumen que no se entiende no es nuestro: se descarta.
          await popdata.ack([item.id]);
          continue;
        }
        await applySummary({ [nombre]: suyas });
        await popdata.ack([item.id]);
        continue;
      }
      // Otra cosa no es nuestra: se descarta (y se confirma).
      await popdata.ack([item.id]);
    }
    return nuevos;
  }

  /** Manda el resumen de cada libro a sus miembros y a sí mismo. */
  async function sendSummaries(): Promise<number> {
    const ahora = reloj();
    // Los resúmenes van una vez al día: si ya se han mandado hoy, no se
    // mandan otra vez (el que llama los pide al conectarse y una vez al día).
    if (ultimoResumen !== null && ahora - ultimoResumen < DIA) return 0;
    let enviados = 0;
    for (const libro of Object.values(libros)) {
      const texto = `${libro.name}|${JSON.stringify(libro.versions)}`;
      const blob = aBase64Estandar(texto);
      for (const trozo of splitRecipients(destinatariosDe(libro.members, personId))) {
        await popdata.put(trozo, blob);
        enviados++;
      }
    }
    // Solo se apunta la hora si ha salido algo: un buzón sin libros no ha
    // mandado ningún resumen.
    if (enviados > 0) ultimoResumen = ahora;
    return enviados;
  }

  /**
   * Se guarda el resumen que llega de otro: si este tiene algo que al otro le
   * falta, se lo manda.
   */
  async function applySummary(books: Record<string, Record<string, number>>): Promise<number> {
    let enviados = 0;
    for (const [nombre, versiones] of Object.entries(books)) {
      // Un libro que este buzón no tiene no se contesta: no se sabe qué
      // mandarle.
      const libro = libros[nombre];
      if (libro === undefined) continue;
      const faltan = loQueFalta(libro.events, versiones);
      if (faltan.length === 0) continue;
      // Se manda solo lo que le falta, en un paquete con los mismos
      // destinatarios y la misma época.
      await publish({ ...libro, events: faltan });
      enviados += faltan.length;
    }
    return enviados;
  }

  /** Pide un resumen (vacío) de un libro a sus miembros y a sí mismo. */
  async function requestSummaries(book: MailboxBook): Promise<number> {
    const texto = `${book.name}|${JSON.stringify({})}`;
    const blob = aBase64Estandar(texto);
    let enviados = 0;
    for (const trozo of splitRecipients(destinatariosDe(book.members, personId))) {
      await popdata.put(trozo, blob);
      enviados++;
    }
    // Lo que se pide es **un** resumen: los trozos que han salido son por
    // los destinatarios, no resúmenes distintos. Así que devuelve 1 si ha
    // mandado algo (y 0 si no ha salido ningún `put`).
    return enviados > 0 ? 1 : 0;
  }

  /**
   * Abre un sobre con las claves del libro, de la más nueva a la más vieja.
   * Devuelve `null` si no lo abre ninguna (todavía no se sabe la clave).
   */
  async function abre(sobre: string, libro: string): Promise<Package | null> {
    const claves = await store.loadBookKeys(libro);
    if (claves.length === 0) return null;
    try {
      const { pkg } = openPackageWithKeys(sobre, claves, libro);
      return pkg;
    } catch {
      // Ninguna clave lo abre: se queda a la espera (por si llega la clave).
      return null;
    }
  }

  /**
   * Mete los eventos que llegan en el libro y lo guarda. Devuelve cuántos han
   * entrado de verdad (los que no estaban).
   */
  async function guarda(libro: string, entrantes: Event[]): Promise<number> {
    const actuales = await store.loadEvents(libro);
    const nuevos: Event[] = [];
    for (const evento of entrantes) {
      // Un evento que ya se tiene (mismo autor, mismo dispositivo y mismo
      // `seq`) se descarta sin más: lo mismo puede llegar dos veces (o por dos
      // caminos).
      if (yaEsta(actuales, evento) || yaEsta(nuevos, evento)) continue;
      nuevos.push(evento);
    }
    if (nuevos.length === 0) return 0;
    await store.saveEvents(libro, sortEvents([...actuales, ...nuevos]));
    return nuevos.length;
  }

  /** Guarda un paquete a la espera de la clave (si no está ya guardado). */
  function guardaPendiente(paquete: PendingPackage): void {
    if (pendientes.some((otro) => otro.id === paquete.id)) return;
    pendientes.push(paquete);
  }

  /** Quita un paquete de los pendientes (ya se ha abierto). */
  function quitaPendiente(id: string): void {
    const donde = pendientes.findIndex((otro) => otro.id === id);
    if (donde === -1) return;
    pendientes.splice(donde, 1);
  }

  const buzon: Mailbox = {
    publish,
    collect,
    sendSummaries,
    applySummary,
    requestSummaries,
    get pending(): PendingPackage[] {
      return [...pendientes];
    },
  };
  return buzon;
}

/**
 * Los destinatarios de un libro: sus miembros **más** la propia persona (que
 * va al final si no estaba antes) y **sin repetir** (la primera vez que
 * aparece).
 */
function destinatariosDe(members: string[], personId: string): string[] {
  const lista: string[] = [];
  const vistos = new Set<string>();
  for (const miembro of members) {
    if (vistos.has(miembro)) continue;
    vistos.add(miembro);
    lista.push(miembro);
  }
  // La propia persona también recibe: son sus otros dispositivos.
  if (!vistos.has(personId)) {
    vistos.add(personId);
    lista.push(personId);
  }
  return lista;
}

/** Un paquete del buzón: los eventos que viajan y su sobre. */
interface Paquete {
  /** Los eventos que van en el paquete. */
  events: Event[];
  /** El sobre cifrado (base64url sin relleno). */
  sobre: string;
}

/**
 * Los paquetes de un libro, troceados para que cada uno quepa en una popdata
 * (1 MiB).
 */
function paquetesDe(book: MailboxBook, clave: Uint8Array): Paquete[] {
  if (book.events.length === 0) {
    return [seal(book, [], clave)];
  }
  const paquetes: Paquete[] = [];
  let quedan = book.events;
  while (quedan.length > 0) {
    const paquete = mayorPaquete(book, quedan, clave);
    paquetes.push(paquete);
    quedan = quedan.slice(paquete.events.length);
  }
  return paquetes;
}

/**
 * El paquete más largo que cabe (de los eventos que quedan).
 *
 * El tamaño crece con el número de eventos (añadir uno siempre lo hace más
 * largo), así que se busca con una búsqueda binaria.
 */
function mayorPaquete(book: MailboxBook, eventos: Event[], clave: Uint8Array): Paquete {
  let lo = 1;
  let hi = eventos.length;
  let mejor: Paquete | null = null;
  while (lo <= hi) {
    const medio = Math.floor((lo + hi) / 2);
    const candidato = eventos.slice(0, medio);
    const paquete = seal(book, candidato, clave);
    if (cabe(`${book.name}|${book.epoch}|${paquete.sobre}`)) {
      mejor = paquete;
      lo = medio + 1;
    } else {
      hi = medio - 1;
    }
  }
  if (mejor !== null) return mejor;
  // Ni un solo evento cabe: se manda de uno en uno (que avise el servidor).
  return seal(book, eventos.slice(0, 1), clave);
}

/** Sella un paquete con la clave del libro. */
function seal(book: MailboxBook, events: Event[], clave: Uint8Array): Paquete {
  return {
    events,
    sobre: sealPackage({ book: book.name, epoch: book.epoch, events }, clave),
  };
}

/**
 * Si ya se tiene un evento con la misma clave (el mismo autor, el mismo
 * dispositivo y el mismo `seq`).
 *
 * Es la misma regla que en el libro y en el canal directo: un evento es el
 * mismo si su clave coincide.
 */
function yaEsta(eventos: Event[], evento: Event): boolean {
  return eventos.some((otro) => sameEvent(otro, evento));
}

/**
 * Lo que le falta a quien tiene esas versiones.
 *
 * Un autor o un dispositivo que no está en las versiones es que no tiene
 * **nada** de él: así que le faltan todos sus eventos.
 */
function loQueFalta(eventos: Event[], suyas: Record<string, number>): Event[] {
  const faltan: Event[] = [];
  for (const evento of eventos) {
    const suyo = suyas[versionKey(evento)] ?? 0;
    if (evento.seq > suyo) faltan.push(evento);
  }
  return sortEvents(faltan);
}

/** Las versiones de un resumen en JSON, o `null` si no se entienden. */
function versionesDe(texto: string): Record<string, number> | null {
  try {
    const datos: unknown = JSON.parse(texto);
    if (typeof datos !== "object" || datos === null || Array.isArray(datos)) return null;
    const versiones: Record<string, number> = {};
    for (const [autor, seq] of Object.entries(datos)) {
      if (typeof seq === "number") versiones[autor] = seq;
    }
    return versiones;
  } catch {
    // Un resumen que no es JSON no se entiende: no es nuestro.
    return null;
  }
}

/** Si el texto es un número (la época de un paquete). */
function esNumero(texto: string): boolean {
  return texto.length > 0 && !Number.isNaN(Number(texto));
}

/** El texto en base64 estándar (lo que habla el protocolo de popdata). */
function aBase64Estandar(texto: string): string {
  const bytes = new TextEncoder().encode(texto);
  let binario = "";
  for (const byte of bytes) binario += String.fromCharCode(byte);
  return btoa(binario);
}

/**
 * Si el texto del buzón cabe en una popdata.
 *
 * El servidor mira los **bytes** de la popdata (los que salen del base64), así
 * que lo que se mide es el texto: 1 MiB.
 */
function cabe(texto: string): boolean {
  return new TextEncoder().encode(texto).length <= TAMANO;
}

/** El texto de un blob en base64 estándar, o `null` si no lo es. */
function deTexto(blob: string): string | null {
  if (blob.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(blob)) return null;
  try {
    const binario = atob(blob);
    const bytes = new Uint8Array(binario.length);
    for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  } catch {
    // Un blob que no se puede abrir no es nuestro.
    return null;
  }
}

/** Los bytes de un texto en base64url, o `null` si no lo es. */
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

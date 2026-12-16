// El motor de sincronización directa: al abrirse el canal, los dos lados se
// dicen sus versiones por libro y cada uno manda lo que le falta al otro.
// Los mensajes del motor son los mismos que usa el buzón (L2.4): `versions`
// (qué tiene cada uno), `events` (lo que le falta), `summary` (las versiones
// en un paquete pequeño) y `signal` (la señalización WebRTC).
// El motor no cifra nada: el canal directo ya va cifrado (DTLS) y el cifrado
// de los paquetes es cosa del buzón.
//
// Lo que llega por el canal y **no se entiende** (es de una versión más
// nueva) **no se descarta**: se guarda **tal cual** en el almacén del
// dispositivo, para que al actualizar la app se vuelva a leer. **No hay
// límite**: todo lo que no se entiende se guarda.
//
// Si guardar **falla**, el mensaje **no se pierde**: se queda en una cola en
// memoria (la de los que no se pudieron guardar) y se **reintenta** al
// siguiente mensaje que llegue o al cerrar el motor. Cuántos quedan en la cola
// se guarda en el almacén del dispositivo (así el número sobrevive a que la app
// se cierre).

import { type PeerChannel } from "./channel.ts";
import { sameEvent, versionKey, versionsDe } from "./eventkey.ts";
import { type Event, sortEvents } from "./events.ts";
import { recortaForeign } from "./foreign.ts";
import { type ForeignMessage, type Store } from "./store.ts";

/** Un mensaje del motor, tal y como viaja por el canal. */
export type SyncMessage =
  /** Qué tiene cada uno, por libro. */
  | { t: "versions"; books: Record<string, Record<string, number>> }
  /** Los eventos que le faltan al otro. */
  | { t: "events"; book: string; epoch: number; events: Event[] }
  /** Un resumen: lo mismo que `versions`, pero pequeño (para el buzón). */
  | { t: "summary"; books: Record<string, Record<string, number>> }
  /** La señalización WebRTC: la oferta, la respuesta y los candidatos. */
  | { t: "signal"; data: unknown };

/** Un libro que el motor lleva: sus eventos y sus versiones. */
export interface SyncBook {
  /** El nombre del libro. */
  name: string;
  /** La época de la clave con la que se manda lo de este libro. */
  epoch: number;
  /** Los eventos del libro, en orden `(lamport, author, id)`. */
  events: Event[];
  /** El último `seq` de cada autor y dispositivo: `{ "<autor>/<dispositivo>": seq }`. */
  versions: Record<string, number>;
}

/** Lo que el motor necesita saber de cada libro. */
export interface SyncBooks {
  /** Los libros, por nombre. */
  [book: string]: SyncBook;
}

/** El motor de sincronización. */
export interface SyncEngine {
  /**
   * Abre el canal: manda sus `versions()` y se queda escuchando lo que llega.
   *
   * `books` son los libros que se comparten con el otro (por nombre).
   */
  open(channel: PeerChannel, books: SyncBooks): void;

  /**
   * Lo que llega por el canal: se aplica y, si el otro necesita algo, se
   * contesta. Devuelve los **eventos nuevos** que han entrado (los que no
   * estaban).
   */
  receive(message: string): Event[];

  /** Cierra el canal. */
  close(): void;

  /** Los libros que el motor lleva, por nombre (los que se le pasaron). */
  readonly books: SyncBooks;
}

/**
 * El reloj de cada motor.
 *
 * El motor no firma eventos (los mueve), así que no lo usa todavía; pero lo
 * guarda para cuando los firme (y para que quien lo use sepa de dónde sale).
 */
const relojes = new WeakMap<SyncEngine, () => number>();

/**
 * Crea el motor de sincronización.
 *
 * `now` es el reloj (`() => Date.now()`): lo usa para el `at` de los eventos que
 * él mismo firma (que no son ninguno: el motor **no** escribe eventos, solo
 * los mueve).
 *
 * `store` es el almacén del dispositivo: en él se guardan los mensajes que
 * **no se entienden** (los de una versión más nueva). Sin él, lo que no se
 * entiende se descarta (como antes).
 *
 * `deviceId` es el `deviceId` de este dispositivo: lo que se guarda lleva el
 * id del mensaje ("<deviceId>:<número>"), para que dos mensajes con el mismo
 * texto sean distintos.
 */
export function createSyncEngine(options?: {
  now?: () => number;
  store?: Store;
  deviceId?: string;
}): SyncEngine {
  const reloj = options?.now ?? (() => Date.now());
  /** El almacén del dispositivo (si lo hay: sin él no se guarda nada). */
  const store = options?.store;
  /** El `deviceId` de este dispositivo (el de los ids de lo que se guarda). */
  const deviceId = options?.deviceId ?? "";
  /**
   * El contador de los mensajes guardados.
   *
   * Con `deviceId`, el id de cada mensaje guardado es "<deviceId>:<contador>":
   * así dos mensajes con el mismo texto son distintos.
   */
  let contador = 0;
  /**
   * Los mensajes que **no** se pudieron guardar (a la espera de reintento).
   *
   * Van **en orden**: el primero que falló es el primero que se reintenta.
   */
  const cola: ForeignMessage[] = [];
  /** El canal por el que se habla (si está abierto). */
  let canal: PeerChannel | null = null;
  /** Los libros que lleva el motor (los que le pasaron en `open`). */
  let libros: SyncBooks = {};
  /** Lo que el otro ha dicho que tiene, por libro (para saber qué le falta). */
  let versionesDelOtro: Record<string, Record<string, number>> = {};

  /** Manda un mensaje por el canal (si hay canal abierto). */
  function mandar(mensaje: SyncMessage): void {
    canal?.send(JSON.stringify(mensaje));
  }

  function open(channel: PeerChannel, books: SyncBooks): void {
    canal = channel;
    libros = books;
    // Se escucha **antes** de hablar: en el canal en memoria la respuesta es
    // síncrona, así que si se hablara primero, la respuesta se perdería.
    channel.onMessage((mensaje: string) => {
      receive(mensaje);
    });
    // Al abrirse el canal, el motor dice lo que tiene por libro.
    const versiones: Record<string, Record<string, number>> = {};
    for (const [nombre, libro] of Object.entries(libros)) {
      versiones[nombre] = { ...libro.versions };
    }
    mandar({ t: "versions", books: versiones });
  }

  function receive(mensaje: string): Event[] {
    // Antes de mirar el mensaje nuevo: se reintenta lo que **no** se pudo
    // guardar la última vez (así no se queda esperando).
    reintentaLaCola().catch(() => {
      // Los fallos se atajan dentro: aquí no queda nada que hacer.
    });
    let datos: unknown;
    try {
      datos = JSON.parse(mensaje);
    } catch {
      // Un mensaje que no es JSON no se entiende: se guarda (si hay almacén)
      // y no es un error.
      guardaElDesconocido(mensaje);
      return [];
    }
    if (!esObjeto(datos)) {
      // Lo que es JSON pero no es un mensaje (una lista, un `null`): tampoco
      // se entiende: se guarda tal cual.
      guardaElDesconocido(mensaje);
      return [];
    }
    const tipo = datos.t;
    if (tipo === "versions" || tipo === "summary") {
      // El resumen es lo mismo que las versiones (solo que va por el buzón):
      // se guarda lo que tiene el otro y se le manda lo que le falta.
      versionesDelOtro = versionesDelMensaje(datos);
      mandarLoQueFalta();
      return [];
    }
    if (tipo === "events") {
      return meteEventos(datos);
    }
    if (tipo === "signal") {
      // La señalización es de la interfaz: el motor no la toca (ni la contesta).
      return [];
    }
    // Un tipo que no se conoce: es de una versión más nueva. **No se
    // descarta**: se guarda tal cual (al actualizar la app se vuelve a leer).
    guardaElDesconocido(mensaje);
    return [];
  }

  /**
   * Guarda un mensaje que este dispositivo **no entiende**.
   *
   * El guardado va en **segundo plano**: el contrato de `receive` no cambia
   * (sigue devolviendo los eventos nuevos y ya está).
   *
   * Si el almacén falla, el mensaje **no se pierde**: se queda en la cola de
   * reintentos (se vuelve a intentar al siguiente mensaje o al cerrar el
   * motor). El texto del mensaje **no** sale de aquí (ni en un error ni en un
   * `console`).
   */
  function guardaElDesconocido(texto: string): void {
    // Sin almacén no hay dónde guardarlo: se descarta (como antes).
    // **Esto solo pasa en tests**: la app siempre le pasa el almacén al motor
    // (que hoy ni siquiera crea: el canal directo llega con la UI4).
    if (store === undefined) return;
    // El id del mensaje: con `deviceId`, el del dispositivo y un contador
    // (así dos mensajes con el mismo texto son distintos); sin él, el reloj
    // (el `at` del mensaje).
    const id = deviceId === "" ? String(reloj()) : `${deviceId}:${++contador}`;
    const mensaje: ForeignMessage = { id, text: texto, at: reloj() };
    guardaEnElAlmacen(store, mensaje).catch(async () => {
      // Si el almacén falla, el mensaje **se queda en la cola** (no se pierde):
      // se reintentará al siguiente mensaje o al cerrar.
      cola.push(mensaje);
      await anotaLosFallos();
    });
  }

  /** Guarda el mensaje que no se entiende en el almacén del dispositivo. */
  async function guardaEnElAlmacen(almacen: Store, mensaje: ForeignMessage): Promise<void> {
    await almacen.saveForeign([mensaje]);
    await recortaForeign(almacen);
  }

  /**
   * Reintenta los mensajes que **no** se pudieron guardar, **en orden**.
   *
   * Los que se guardan bien **salen** de la cola; los que vuelven a fallar
   * **se quedan** (para el siguiente reintento).
   */
  async function reintentaLaCola(): Promise<void> {
    if (store === undefined) return;
    while (cola.length > 0) {
      const primero = cola[0];
      try {
        await guardaEnElAlmacen(store, primero);
      } catch {
        // Sigue fallando: el mensaje **se queda** en la cola (para el próximo
        // reintento).
        return;
      }
      cola.shift();
      await anotaLosFallos();
    }
  }

  /**
   * Apunta en el almacén **cuántos** mensajes hay en la cola de reintentos.
   *
   * El contador está en el `Store` (así sobrevive a que la app se cierre): lo
   * que se guarda es el **tamaño** de la cola (no una suma). Es el mismo número
   * que devuelve `client.compat.status().foreignSaveErrors` (el cliente y el
   * motor son cosas separadas: los dos lo leen del almacén).
   */
  async function anotaLosFallos(): Promise<void> {
    if (store === undefined) return;
    try {
      await store.setForeignSaveErrors(cola.length);
    } catch {
      // Si el almacén falla al apuntar el contador, no pasa nada: los mensajes
      // siguen en la cola (se reintentarán).
    }
  }

  function close(): void {
    canal?.close();
    canal = null;
    // Al cerrar se reintenta lo que **no** se pudo guardar: puede que ahora sí
    // (el almacén puede haberse vaciado).
    reintentaLaCola().catch(() => {
      // Los fallos se atajan dentro: aquí no queda nada que hacer.
    });
  }

  /** Manda, por cada libro, lo que al otro le falta y este tiene. */
  function mandarLoQueFalta(): void {
    for (const [nombre, libro] of Object.entries(libros)) {
      // Si el otro no dice nada de este libro, es que no tiene nada de él.
      const suyas = versionesDelOtro[nombre] ?? {};
      const faltan = loQueFalta(libro.events, suyas);
      if (faltan.length === 0) continue;
      mandar({ t: "events", book: nombre, epoch: libro.epoch, events: faltan });
    }
  }

  /** Mete en su libro los eventos que llegan y devuelve los que han entrado. */
  function meteEventos(datos: Record<string, unknown>): Event[] {
    const nombre = datos.book;
    const eventos = datos.events;
    if (typeof nombre !== "string" || !Array.isArray(eventos)) return [];
    const libro = libros[nombre];
    // Un libro que este motor no tiene: se descarta (no es un error).
    if (libro === undefined) return [];
    const nuevos: Event[] = [];
    for (const evento of eventos) {
      if (!esEvento(evento)) continue;
      // Un evento que ya se tiene (mismo autor, mismo dispositivo y mismo
      // `seq`) se descarta sin más: lo mismo puede llegar dos veces (o por dos
      // caminos).
      if (yaEsta(libro.events, evento) || yaEsta(nuevos, evento)) continue;
      nuevos.push(evento);
    }
    if (nuevos.length === 0) return [];
    const ordenados = sortEvents(nuevos);
    libro.events = sortEvents([...libro.events, ...ordenados]);
    // Las versiones: el **último `seq` sin huecos** de cada autor y dispositivo.
    libro.versions = versionsDe(libro.events);
    return ordenados;
  }

  const motor: SyncEngine = {
    open,
    receive,
    close,
    get books(): SyncBooks {
      return libros;
    },
  };
  relojes.set(motor, reloj);
  return motor;
}

/**
 * Lo que le falta al otro: los eventos que hay aquí y él no tiene.
 *
 * Un autor o un dispositivo que no está en sus versiones no es que lo tenga
 * todo: es que no tiene **nada** de ese autor o de ese dispositivo (y así
 * también le faltan sus eventos).
 */
function loQueFalta(eventos: Event[], suyas: Record<string, number>): Event[] {
  const faltan: Event[] = [];
  for (const evento of eventos) {
    const suyo = suyas[versionKey(evento)] ?? 0;
    if (evento.seq > suyo) faltan.push(evento);
  }
  return sortEvents(faltan);
}

/**
 * Si ya se tiene un evento con la misma clave (el mismo autor, el mismo
 * dispositivo y el mismo `seq`).
 *
 * Es la misma regla que en el libro y en el buzón: un evento es el mismo si
 * su clave coincide.
 */
function yaEsta(eventos: Event[], evento: Event): boolean {
  return eventos.some((otro) => sameEvent(otro, evento));
}

/** Las versiones de un mensaje `versions` o `summary`, por libro. */
function versionesDelMensaje(
  datos: Record<string, unknown>,
): Record<string, Record<string, number>> {
  const libros = datos.books;
  if (!esObjeto(libros)) return {};
  const versiones: Record<string, Record<string, number>> = {};
  for (const [nombre, suyas] of Object.entries(libros)) {
    if (!esObjeto(suyas)) continue;
    const delLibro: Record<string, number> = {};
    for (const [autor, seq] of Object.entries(suyas)) {
      if (typeof seq === "number") delLibro[autor] = seq;
    }
    versiones[nombre] = delLibro;
  }
  return versiones;
}

/** Un dato es un objeto con campos (si no, no lo es). */
function esObjeto(datos: unknown): datos is Record<string, unknown> {
  return typeof datos === "object" && datos !== null;
}

/**
 * Un dato es un evento si tiene lo que hace falta para ordenarlo y quitarlo
 * si ya está (el resto de los campos los mira quien pliega el libro).
 */
function esEvento(datos: unknown): datos is Event {
  if (!esObjeto(datos)) return false;
  return typeof datos.id === "string" &&
    typeof datos.author === "string" &&
    typeof datos.seq === "number" &&
    typeof datos.lamport === "number";
}

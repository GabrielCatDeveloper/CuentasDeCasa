// El libro: los eventos de un registro, en memoria. Un libro sabe escribir lo
// propio (`append`), aceptar lo que llega de otros (`merge`), decir lo que
// tiene (`versions`), decir lo que le falta a otro (`missingFor`) y plegarse
// (`fold`).
// Un libro no usa el reloj (el `at` lo pone quien escribe) ni genera ids: el
// evento entra ya hecho.
//
// El `seq` es **por autor, dispositivo y libro**: cada aparato de cada persona
// va por su cuenta, así dos dispositivos de la misma persona sin conexión
// nunca chocan. Un evento es el mismo si coinciden `(author, device, seq)`.
import { type Event, signEvent, sortEvents, type UnsignedEvent, verifyEvent } from "./events.ts";
import { eventKey, keyOf, keyOfSeq, mismoSuceso, versionKey, versionsDe } from "./eventkey.ts";

/**
 * Un evento que el reductor no acepta: **se queda en el libro, pero no cuenta**.
 * `code` dice por qué (lo usa la regla del servidor de Deno que falló).
 */
export class Rejected extends Error {
  readonly code: string;
  constructor(code: string, message?: string) {
    // Sin mensaje propio, el mensaje es el `code`: es lo único que se sabe
    // del por qué (y no se inventa un texto que nadie ha escrito).
    super(message ?? code);
    this.name = "Rejected";
    this.code = code;
  }
}

/** Lo que recibe el reductor de cada evento, además del evento. */
export interface FoldContext {
  /** El libro que se está plegando. */
  book: string;
  /** La persona que escribió el evento. */
  author: string;
}

/**
 * El reductor: mira el evento y el estado y devuelve el estado nuevo.
 * Si el evento **no vale**, lanza `Rejected` con su `code`.
 */
export type Reducer<S> = (state: S, event: Event, ctx: FoldContext) => S;

/** Un evento que el reductor no aceptó. */
export interface RejectedEvent {
  event: Event;
  code: string;
}

/**
 * El `code` de un evento que **no tuvo efecto** (un `noop`).
 *
 * Un `noop` **no** es un rechazo: el estado ya era el que el evento quería
 * (lo mismo hecho dos veces), así que no es un error ni sale entre los
 * cambios rechazados.
 */
export const NOOP = "noop";

/**
 * Un libro: los eventos, en orden.
 */
export class Book {
  /** El nombre del libro: "house:…", "me:…" o "pair:…". */
  readonly name: string;
  /** Los eventos que el reductor no aceptó, en orden. */
  readonly rejected: RejectedEvent[];
  /**
   * Los eventos que **no tuvieron efecto** (los `noop`), en orden.
   *
   * No son rechazos: el estado ya era el que el evento quería. Van aparte
   * para que no salgan entre los cambios propios rechazados.
   */
  readonly noops: RejectedEvent[];
  /**
   * Los eventos que **no han entrado** porque su clave ya la tenía otro.
   *
   * Pasa cuando llegan dos eventos **distintos** con el mismo `(author,
   * device, seq)`: es que alguien lo ha hecho mal o la clave está
   * comprometida. Se queda el que ya estaba y el otro **no entra** (y no
   * lanza: solo se apunta, para depurar).
   */
  readonly conflictos: Event[];

  /** La persona de este dispositivo: la que puede `append`. */
  private readonly author: string;
  /** El dispositivo de este dispositivo: el que escribe sus eventos. */
  private readonly device: string;
  /** La clave privada del autor, para firmar lo que escribe. */
  private readonly privateKey: Uint8Array;
  /** Las claves públicas que se conocen: por autor. */
  private readonly publicKeys: Map<string, string>;
  /** Los eventos del libro: por la clave del suceso (`author`/`device`/`seq`). */
  private readonly events: Map<string, Event>;
  /** Los que esperan a que se llene un hueco: por la clave del suceso. */
  private readonly pending: Map<string, Event>;
  /** El último `seq` que ha entrado de cada autor y dispositivo. */
  private readonly ultimoSeq: Map<string, number>;
  /** El `lamport` más alto que se ha visto en este libro. */
  private maxLamport: number;

  /**
   * Crea un libro. `author` es la persona de este dispositivo: la que puede `append`.
   *
   * `device` es el `deviceId` de este dispositivo: el que va en sus eventos (y
   * en lo firmado). Es lo que distingue sus sucesos de los de otro aparato de
   * la misma persona.
   *
   * `publicKeys` son las claves públicas de los demás autores del libro (por
   * autor). Sin ellas no se puede comprobar su firma, así que sus eventos no
   * entran: hace falta registrarlas (el código de persona de cada quien).
   */
  constructor(
    book: string,
    author: string,
    device: string,
    authorPublicKey: string,
    authorPrivateKey: Uint8Array,
    publicKeys?: Record<string, string>,
  ) {
    this.name = book;
    this.rejected = [];
    this.noops = [];
    this.conflictos = [];
    this.author = author;
    this.device = device;
    this.privateKey = authorPrivateKey;
    this.publicKeys = new Map([[author, authorPublicKey]]);
    for (const [persona, clave] of Object.entries(publicKeys ?? {})) {
      this.publicKeys.set(persona, clave);
    }
    this.events = new Map();
    this.pending = new Map();
    this.ultimoSeq = new Map();
    this.maxLamport = 0;
  }

  /**
   * Añade un evento **propio**. Le pone el `seq` (el siguiente de este
   * dispositivo en este libro) y el `lamport` (uno más que el mayor visto en
   * este libro), lo firma y lo guarda.
   * `kind` y `data` son lo que quiere contar el autor.
   */
  append(kind: string, data: Record<string, unknown>, at: number): Event {
    // El `seq` del autor es el siguiente: nunca hay huecos (el autor es el
    // único que puede añadir, y añade siempre el que va). Se cuentan también
    // los eventos del propio autor que están esperando un hueco: si ya hay un
    // `seq` 2 pendiente (de este mismo dispositivo), el siguiente es el 3.
    // Si no, el `append` pisaría el `seq` de ese evento y el hueco no se
    // llenaría nunca: los dos dispositivos acabarían con libros distintos.
    const seq = this.nextSeq(this.author, this.device);
    // El `lamport` es uno más que el mayor que se ha visto en el libro, venga
    // de quien venga: así el reloj lógico nunca retrocede.
    const lamport = this.maxLamport + 1;
    const sinFirmar: UnsignedEvent = {
      v: 1,
      id: crypto.randomUUID(),
      book: this.name,
      author: this.author,
      device: this.device,
      seq,
      lamport,
      at,
      kind,
      data,
    };
    const evento = signEvent(sinFirmar, this.privateKey);
    // Entra en el libro si no hay hueco del autor; si lo hay, espera como los
    // que llegan por `merge` (un libro no tiene huecos de un autor).
    this.entra(evento);
    return evento;
  }

  /**
   * Mete eventos **ajenos**. Devuelve cuántos han entrado de verdad.
   * - Comprueba la firma: un evento con la firma mala **no entra** y **no** es un error.
   * - Un evento que ya se tiene (mismo autor, dispositivo y `seq`) se **descarta sin error**.
   * - Un evento con un hueco de `seq` se **guarda aparte** hasta que llega lo que falta.
   */
  merge(events: Event[]): number {
    let entraron = 0;
    for (const evento of events) {
      // Sin clave pública del autor no se puede comprobar la firma: el evento
      // no entra. No es un error: puede ser de alguien a quien aún no se conoce.
      const clave = this.publicKeys.get(evento.author);
      if (clave === undefined) continue;
      // Una firma que no vale es un evento que no entra. Tampoco es un error:
      // lo que llega puede estar tocado o ser de otra cosa.
      if (!verifyEvent(evento, clave)) continue;
      // Lo que entra de verdad: lo que no es un duplicado y no tiene hueco.
      entraron += this.entra(evento);
    }
    return entraron;
  }

  /** El último `seq` de cada autor y dispositivo: `{ "<autor>/<dispositivo>": seq }`. */
  versions(): Record<string, number> {
    // El **último `seq` sin huecos** de cada autor y dispositivo: si de uno
    // falta el 3, el 4 no cuenta (quien lo tiene se creería que lo tiene
    // todo y el hueco no se llenaría nunca).
    return versionsDe(this.known());
  }

  /**
   * Lo que le falta a quien tiene `versions`: los eventos que este libro tiene y
   * ese otro no. Devuelve una lista de eventos **en orden**.
   */
  missingFor(versions: Record<string, number>): Event[] {
    const faltan: Event[] = [];
    // De cada autor y dispositivo de este libro: lo que el otro no tiene.
    // Un autor o un dispositivo que **no está** en las versiones del otro
    // cuenta como `0`: es que no tiene **nada** de él, así que le falta todo.
    for (const evento of this.events.values()) {
      const suyo = versions[versionKey(evento)] ?? 0;
      if (evento.seq > suyo) faltan.push(evento);
    }
    return sortEvents(faltan);
  }

  /**
   * Pliega los eventos del libro en orden `(lamport, author, id)`.
   * Un evento que el reductor rechaza (lanza `Rejected`) **no cuenta**: el estado
   * sigue como estaba y el evento se apunta en `rejected`.
   * Un evento que **no tiene efecto** (lanza `Rejected` con el `code` `noop`)
   * tampoco cuenta, pero va aparte: en `noops` (no es un rechazo).
   * Devuelve el estado final.
   */
  fold<S>(reducer: Reducer<S>, initial: S, ctx?: FoldContext): S {
    // Cada plegado empieza de cero: el estado se rehace desde el principio (por
    // eso un evento que llega tarde obliga a replegar).
    this.rejected.length = 0;
    this.noops.length = 0;
    const contexto = ctx ?? { book: this.name, author: "" };
    let estado = initial;
    // La hora que cuenta de cada dispositivo: la mayor de las suyas. Un reloj
    // atrasado no hace que lo suyo parezca más viejo (los sucesos de un
    // dispositivo van en su orden, así que su reloj es el que manda).
    //
    // Los **otros** dispositivos no sirven de referencia: su reloj puede estar
    // mal (y uno adelantado no puede hacer que lo nuestro parezca más viejo).
    const horasQueCuentan = new Map<string, number>();
    for (const evento of this.known()) {
      // La hora que cuenta de este evento: la mayor entre la suya y la del
      // evento anterior de su dispositivo.
      const efectiva = Math.max(evento.at, horasQueCuentan.get(evento.device) ?? 0);
      horasQueCuentan.set(evento.device, efectiva);
      // El reductor ve el evento con la hora que cuenta (la suya no cambia si
      // ya era la mayor).
      const conHora = efectiva === evento.at ? evento : { ...evento, at: efectiva };
      try {
        estado = reducer(estado, conHora, contexto);
      } catch (error) {
        if (error instanceof Rejected) {
          // El evento no vale: no cuenta (el estado sigue como estaba) y se
          // apunta por qué, para depurar.
          if (error.code === NOOP) {
            // Un `noop` no es un rechazo: el estado ya era el que el evento
            // quería (lo mismo hecho dos veces).
            this.noops.push({ event: evento, code: NOOP });
            continue;
          }
          this.rejected.push({ event: evento, code: error.code });
          continue;
        }
        // Cualquier otro error sube tal cual: no es del libro.
        throw error;
      }
    }
    return estado;
  }

  /**
   * Los eventos que el libro **conoce**: los que cuentan, en orden
   * `(lamport, author, id)`.
   *
   * Son los que se pliegan. Los que esperan a que se llene un hueco **no
   * cuentan** (todavía): están en `all()`, pero no en `known()`.
   */
  known(): Event[] {
    return sortEvents([...this.events.values()]);
  }

  /**
   * Todos los eventos que tiene el libro, en orden `(lamport, author, id)`:
   * los que cuentan **y** los que esperan a que se llene un hueco.
   *
   * Los que esperan se guardan para que el hueco se pueda llenar cuando llegue
   * lo que falta (y para que no se pierdan al guardar el libro).
   */
  all(): Event[] {
    return sortEvents([...this.events.values(), ...this.pending.values()]);
  }

  /** Cuántos eventos tiene el libro que cuentan (los que no, son los del hueco). */
  get size(): number {
    return this.events.size;
  }

  /**
   * Mete un evento en el libro (y los que estaban esperando por él).
   *
   * La clave es la del suceso (`author`/`device`/`seq`): así dos sucesos con
   * la misma clave se reconocen sin más.
   */
  private put(clave: string, evento: Event): number {
    this.putOne(clave, evento);
    let entraron = 1;
    // Los pendientes de ese autor y dispositivo que ahora encajen entran
    // también, en orden.
    let siguiente = evento.seq + 1;
    while (true) {
      const claveSiguiente = keyOfSeq(evento.author, evento.device, siguiente);
      const pendiente = this.pending.get(claveSiguiente);
      if (pendiente === undefined) break;
      this.pending.delete(claveSiguiente);
      this.putOne(claveSiguiente, pendiente);
      entraron++;
      siguiente++;
    }
    return entraron;
  }

  /**
   * Mete un evento en el libro si toca; si no, lo guarda aparte. Devuelve
   * cuántos han entrado de verdad (el que entra y los que estaban esperando
   * por él). Nunca lanza: un evento malo no es un error.
   */
  private entra(evento: Event): number {
    const clave = eventKey(evento);
    // El mismo autor, el mismo dispositivo y el mismo `seq` ya están: se
    // descarta sin más (lo mismo puede llegar varias veces y por distintos
    // caminos).
    const guardado = this.events.get(clave);
    if (guardado !== undefined) {
      // Si lo que hay es **otro** suceso con la misma clave (alguien lo ha
      // hecho mal o la clave está comprometida), se queda el que ya estaba y
      // este no entra: se apunta (no lanza). Lo que sí es el mismo suceso (el
      // mismo `id`, que va dentro de lo firmado) se descarta callado.
      if (!mismoSuceso(guardado, evento)) this.conflictos.push(evento);
      return 0;
    }
    // Un `seq` mayor del que toca es un hueco: el evento espera a que llegue
    // lo que falta (y no se pierde: se guarda aparte).
    if (evento.seq > this.ultimoSeqDe(evento) + 1) {
      this.wait(clave, evento);
      return 0;
    }
    // Es el que tocaba: entra tal cual (el `seq` y el `lamport` no se tocan),
    // y con él entran los que estaban esperando.
    return this.put(clave, evento);
  }

  /** Mete un evento en el libro, sin mirar los pendientes. */
  private putOne(clave: string, evento: Event): void {
    this.events.set(clave, evento);
    const version = versionKey(evento);
    const ultimo = this.ultimoSeq.get(version) ?? 0;
    if (evento.seq > ultimo) this.ultimoSeq.set(version, evento.seq);
    if (evento.lamport > this.maxLamport) this.maxLamport = evento.lamport;
  }

  /** Guarda un evento que espera a que se llene un hueco de `seq`. */
  private wait(clave: string, evento: Event): void {
    // El primero que llega se queda: si otro evento con la misma clave llega
    // después, se descarta (un autor y un dispositivo no pueden tener dos
    // eventos con el mismo `seq` en el libro).
    const pendiente = this.pending.get(clave);
    if (pendiente !== undefined) {
      // Si lo que había es **otro** suceso con la misma clave, se apunta el
      // que no entra (no lanza).
      if (!mismoSuceso(pendiente, evento)) this.conflictos.push(evento);
      return;
    }
    this.pending.set(clave, evento);
    // El evento se ha visto: su `lamport` cuenta aunque todavía no entre.
    if (evento.lamport > this.maxLamport) this.maxLamport = evento.lamport;
  }

  /** El `seq` siguiente del autor y el dispositivo: el mayor que tiene (dentro o pendiente) más uno. */
  private nextSeq(author: string, device: string): number {
    const version = keyOf(author, device);
    const ultimo = this.ultimoSeq.get(version) ?? 0;
    const pendiente = this.maxPendingSeq(version);
    return Math.max(ultimo, pendiente) + 1;
  }

  /**
   * El último `seq` que ha entrado de este autor y dispositivo (0 si no tiene
   * ninguno).
   *
   * Es el **último sin huecos**: si de un dispositivo falta el 3, el 4 no
   * cuenta (quien lo tiene se creería que lo tiene todo y el hueco no se
   * llenaría nunca).
   */
  private ultimoSeqDe(evento: Event): number {
    return this.ultimoSeq.get(versionKey(evento)) ?? 0;
  }

  /** El mayor `seq` del autor y el dispositivo entre los que esperan (0 si no tiene ninguno). */
  private maxPendingSeq(version: string): number {
    let ultimo = 0;
    for (const evento of this.pending.values()) {
      if (versionKey(evento) !== version) continue;
      if (evento.seq > ultimo) ultimo = evento.seq;
    }
    return ultimo;
  }
}

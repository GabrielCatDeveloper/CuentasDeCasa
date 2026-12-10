// El libro: los eventos de un registro, en memoria. Un libro sabe escribir lo
// propio (`append`), aceptar lo que llega de otros (`merge`), decir lo que
// tiene (`versions`), decir lo que le falta a otro (`missingFor`) y plegarse
// (`fold`).
// Un libro no usa el reloj (el `at` lo pone quien escribe) ni genera ids: el
// evento entra ya hecho.
import { type Event, signEvent, sortEvents, type UnsignedEvent, verifyEvent } from "./events.ts";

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
 * Un libro: los eventos, en orden.
 */
export class Book {
  /** El nombre del libro: "house:…", "me:…" o "pair:…". */
  readonly name: string;
  /** Los eventos que el reductor no aceptó, en orden. */
  readonly rejected: RejectedEvent[];

  /** La persona de este dispositivo: la que puede `append`. */
  private readonly author: string;
  /** La clave privada del autor, para firmar lo que escribe. */
  private readonly privateKey: Uint8Array;
  /** Las claves públicas que se conocen: por autor. */
  private readonly publicKeys: Map<string, string>;
  /** Los eventos del libro: por autor y `seq`. */
  private readonly events: Map<string, Map<number, Event>>;
  /** Los eventos que esperan a que se llene un hueco: por autor y `seq`. */
  private readonly pending: Map<string, Map<number, Event>>;
  /** El `lamport` más alto que se ha visto en este libro. */
  private maxLamport: number;

  /**
   * Crea un libro. `author` es la persona de este dispositivo: la que puede `append`.
   *
   * `publicKeys` son las claves públicas de los demás autores del libro (por
   * autor). Sin ellas no se puede comprobar su firma, así que sus eventos no
   * entran: hace falta registrarlas (el código de persona de cada quien).
   */
  constructor(
    book: string,
    author: string,
    authorPublicKey: string,
    authorPrivateKey: Uint8Array,
    publicKeys?: Record<string, string>,
  ) {
    this.name = book;
    this.rejected = [];
    this.author = author;
    this.privateKey = authorPrivateKey;
    this.publicKeys = new Map([[author, authorPublicKey]]);
    for (const [persona, clave] of Object.entries(publicKeys ?? {})) {
      this.publicKeys.set(persona, clave);
    }
    this.events = new Map();
    this.pending = new Map();
    this.maxLamport = 0;
  }

  /**
   * Añade un evento **propio**. Le pone el `seq` (el siguiente del autor) y el
   * `lamport` (uno más que el mayor visto en este libro), lo firma y lo guarda.
   * `kind` y `data` son lo que quiere contar el autor.
   */
  append(kind: string, data: Record<string, unknown>, at: number): Event {
    // El `seq` del autor es el siguiente: nunca hay huecos (el autor es el
    // único que puede añadir, y añade siempre el que va). Se cuentan también
    // los eventos del propio autor que están esperando un hueco: si ya hay un
    // `seq` 2 pendiente (escrito en otro dispositivo), el siguiente es el 3.
    // Si no, el `append` pisaría el `seq` de ese evento y el hueco no se
    // llenaría nunca: los dos dispositivos acabarían con libros distintos.
    const seq = this.nextSeq(this.author);
    // El `lamport` es uno más que el mayor que se ha visto en el libro, venga
    // de quien venga: así el reloj lógico nunca retrocede.
    const lamport = this.maxLamport + 1;
    const sinFirmar: UnsignedEvent = {
      v: 1,
      id: crypto.randomUUID(),
      book: this.name,
      author: this.author,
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
   * - Un evento que ya se tiene (mismo autor y `seq`) se **descarta sin error**.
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

  /** El último `seq` de cada autor: `{ [author]: seq }`. */
  versions(): Record<string, number> {
    // Un objeto nuevo cada vez: el de dentro no se enseña.
    const versiones: Record<string, number> = {};
    for (const autor of this.events.keys()) {
      versiones[autor] = this.lastSeq(autor);
    }
    return versiones;
  }

  /**
   * Lo que le falta a quien tiene `versions`: los eventos que este libro tiene y
   * ese otro no. Devuelve una lista de eventos **en orden**.
   */
  missingFor(versions: Record<string, number>): Event[] {
    const faltan: Event[] = [];
    // Solo de los autores que están en `versions`: de quien no está, no se sabe
    // nada (no se le mandan eventos de autores que no conoce).
    for (const [autor, seq] of Object.entries(versions)) {
      const delAutor = this.events.get(autor);
      if (delAutor === undefined) continue;
      for (const [numero, evento] of delAutor) {
        if (numero > seq) faltan.push(evento);
      }
    }
    return sortEvents(faltan);
  }

  /**
   * Pliega los eventos del libro en orden `(lamport, author, id)`.
   * Un evento que el reductor rechaza (lanza `Rejected`) **no cuenta**: el estado
   * sigue como estaba y el evento se apunta en `rejected`.
   * Devuelve el estado final.
   */
  fold<S>(reducer: Reducer<S>, initial: S, ctx?: FoldContext): S {
    // Cada plegado empieza de cero: el estado se rehace desde el principio (por
    // eso un evento que llega tarde obliga a replegar).
    this.rejected.length = 0;
    const contexto = ctx ?? { book: this.name, author: "" };
    let estado = initial;
    for (const evento of this.all()) {
      try {
        estado = reducer(estado, evento, contexto);
      } catch (error) {
        if (error instanceof Rejected) {
          // El evento no vale: no cuenta (el estado sigue como estaba) y se
          // apunta por qué, para depurar.
          this.rejected.push({ event: evento, code: error.code });
          continue;
        }
        // Cualquier otro error sube tal cual: no es del libro.
        throw error;
      }
    }
    return estado;
  }

  /** Todos los eventos del libro, en orden `(lamport, author, id)`. */
  all(): Event[] {
    const todos: Event[] = [];
    for (const delAutor of this.events.values()) {
      for (const evento of delAutor.values()) todos.push(evento);
    }
    return sortEvents(todos);
  }

  /** Cuántos eventos tiene el libro (los que cuentan y los que no). */
  get size(): number {
    let total = 0;
    for (const delAutor of this.events.values()) total += delAutor.size;
    return total;
  }

  /** Mete un evento en el libro (y los que estaban esperando por él). */
  private put(evento: Event): number {
    this.putOne(evento);
    let entraron = 1;
    // Los pendientes de ese autor que ahora encajen entran también, en orden.
    let siguiente = this.lastSeq(evento.author) + 1;
    while (true) {
      const delAutorPendiente = this.pending.get(evento.author);
      const pendiente = delAutorPendiente?.get(siguiente);
      if (pendiente === undefined) break;
      delAutorPendiente?.delete(siguiente);
      this.putOne(pendiente);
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
    // El mismo autor con el mismo `seq` ya está: se descarta sin más (lo
    // mismo puede llegar varias veces y por distintos caminos).
    if (this.has(evento.author, evento.seq)) return 0;
    // Un `seq` mayor del que toca es un hueco: el evento espera a que llegue
    // lo que falta (y no se pierde: se guarda aparte).
    if (evento.seq > this.lastSeq(evento.author) + 1) {
      this.wait(evento);
      return 0;
    }
    // Es el que tocaba: entra tal cual (el `seq` y el `lamport` no se tocan),
    // y con él entran los que estaban esperando.
    return this.put(evento);
  }

  /** Mete un evento en el libro, sin mirar los pendientes. */
  private putOne(evento: Event): void {
    let delAutor = this.events.get(evento.author);
    if (delAutor === undefined) {
      delAutor = new Map<number, Event>();
      this.events.set(evento.author, delAutor);
    }
    delAutor.set(evento.seq, evento);
    if (evento.lamport > this.maxLamport) this.maxLamport = evento.lamport;
  }

  /** Guarda un evento que espera a que se llene un hueco de `seq`. */
  private wait(evento: Event): void {
    let delAutor = this.pending.get(evento.author);
    if (delAutor === undefined) {
      delAutor = new Map<number, Event>();
      this.pending.set(evento.author, delAutor);
    }
    // El primero que llega se queda: si otro evento con el mismo `seq` llega
    // después, se descarta (un autor no puede tener dos eventos con el mismo
    // `seq` en el libro).
    if (delAutor.has(evento.seq)) return;
    delAutor.set(evento.seq, evento);
    // El evento se ha visto: su `lamport` cuenta aunque todavía no entre.
    if (evento.lamport > this.maxLamport) this.maxLamport = evento.lamport;
  }

  /** Si el libro ya tiene un evento de ese autor con ese `seq`. */
  private has(author: string, seq: number): boolean {
    return this.events.get(author)?.has(seq) ?? false;
  }

  /** El `seq` siguiente del autor: el mayor que tiene (dentro o pendiente) más uno. */
  private nextSeq(author: string): number {
    return Math.max(this.lastSeq(author), this.maxPendingSeq(author)) + 1;
  }

  /** El último `seq` del autor (0 si no tiene ninguno). */
  private lastSeq(author: string): number {
    const delAutor = this.events.get(author);
    if (delAutor === undefined) return 0;
    let ultimo = 0;
    for (const seq of delAutor.keys()) {
      if (seq > ultimo) ultimo = seq;
    }
    return ultimo;
  }

  /** El mayor `seq` del autor entre los que esperan (0 si no tiene ninguno). */
  private maxPendingSeq(author: string): number {
    const delAutor = this.pending.get(author);
    if (delAutor === undefined) return 0;
    let ultimo = 0;
    for (const seq of delAutor.keys()) {
      if (seq > ultimo) ultimo = seq;
    }
    return ultimo;
  }
}

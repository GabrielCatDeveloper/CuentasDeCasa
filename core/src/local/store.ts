// El almacén: lo que el dispositivo guarda de sí mismo. La interfaz `Store`
// es lo que van a necesitar los módulos de arriba (la sincronización, el
// cifrado del archivo del dispositivo); el `MemoryStore` es la implementación
// en memoria: la de los tests y la de antes de que haya IndexedDB.
// Todos los métodos son `async` porque el almacén de IndexedDB también lo es:
// quien llama no cambia cuando se pase de uno a otro.
import { type Event, sortEvents } from "./events.ts";

/** La identidad que se guarda en el dispositivo. */
export interface StoredIdentity {
  /** El UUID v4 de la persona. */
  personId: string;
  /** La clave privada de firma (Ed25519), en base64url sin relleno. */
  signingKey: string;
  /** La clave pública de firma (Ed25519), en base64url sin relleno. */
  signingPublicKey: string;
  /** La clave privada para cifrar a esta persona (X25519), en base64url sin relleno. */
  encryptionKey: string;
  /** La clave pública para cifrar a esta persona (X25519), en base64url sin relleno. */
  encryptionPublicKey: string;
  /** El `deviceId` de este dispositivo (un UUID v4). */
  deviceId: string;
}

/**
 * El almacén: lo que guarda el dispositivo.
 *
 * **Todos los métodos son `async`**: el de IndexedDB (que hará la interfaz más
 * adelante) también lo es, y así el que llama no cambia. **Nada** de lo que hay
 * aquí obliga a tenerlo todo en memoria.
 */
export interface Store {
  /** Guarda la identidad propia. */
  saveIdentity(identity: StoredIdentity): Promise<void>;
  /** La identidad propia, o `null` si el dispositivo todavía no tiene ninguna. */
  loadIdentity(): Promise<StoredIdentity | null>;

  /**
   * Guarda la clave de un libro en una época. La clave son 32 bytes, en base64url
   * sin relleno.
   */
  saveBookKey(book: string, epoch: number, key: string): Promise<void>;
  /** Las claves de un libro, de la época más nueva a la más vieja. */
  loadBookKeys(book: string): Promise<{ epoch: number; key: string }[]>;
  /** La clave de un libro en una época concreta, o `null`. */
  loadBookKey(book: string, epoch: number): Promise<string | null>;

  /** Guarda los eventos de un libro. */
  saveEvents(book: string, events: Event[]): Promise<void>;
  /** Todos los eventos de un libro, en orden `(lamport, author, id)`. */
  loadEvents(book: string): Promise<Event[]>;
  /** Borra todos los eventos de un libro. */
  clearEvents(book: string): Promise<void>;

  /**
   * Guarda las popdatas que hay que confirmar (`ack`) después de guardarlas.
   * Cada una con su id de popdata.
   */
  savePendingAck(ids: string[]): Promise<void>;
  /** Los ids pendientes de confirmar, en el orden en que se guardaron. */
  loadPendingAck(): Promise<string[]>;
  /** Quita de los pendientes los ids que ya se han confirmado. */
  removePendingAck(ids: string[]): Promise<void>;
}

/**
 * El almacén en memoria (el de los tests, y el de antes de IndexedDB).
 *
 * Todo lo que guarda está en privado: quien llama no puede tocar el estado de
 * dentro ni por la puerta de atrás.
 */
export class MemoryStore implements Store {
  /** La identidad de este dispositivo: una sola (la nueva sustituye a la anterior). */
  private identity: StoredIdentity | null = null;
  /** Las claves de cada libro: por libro y, dentro, por época. */
  private readonly bookKeys: Map<string, Map<number, string>> = new Map();
  /** Los eventos de cada libro. */
  private readonly events: Map<string, Event[]> = new Map();
  /**
   * Los ids de popdata que faltan por confirmar.
   *
   * Un `Set` porque un id no se repite (si ya estaba pendiente, sigue como
   * estaba) y porque guarda el orden en que se añadieron (que es el orden en
   * que hay que confirmarlos).
   */
  private readonly pendingAck: Set<string> = new Set();

  /** Guarda la identidad propia: la nueva sustituye a la anterior. */
  async saveIdentity(identity: StoredIdentity): Promise<void> {
    await this.turno();
    // Una copia: quien llama no puede cambiar lo que hay guardado en el
    // dispositivo por la puerta de atrás.
    this.identity = { ...identity };
  }

  /** La identidad propia, o `null` si el dispositivo todavía no tiene ninguna. */
  async loadIdentity(): Promise<StoredIdentity | null> {
    await this.turno();
    return this.identity === null ? null : { ...this.identity };
  }

  /** Guarda la clave de un libro en una época: la de esa época, y solo esa. */
  async saveBookKey(book: string, epoch: number, key: string): Promise<void> {
    await this.turno();
    let delLibro = this.bookKeys.get(book);
    if (delLibro === undefined) {
      delLibro = new Map<number, string>();
      this.bookKeys.set(book, delLibro);
    }
    // La clave de una época es una: la nueva sustituye a la anterior.
    delLibro.set(epoch, key);
  }

  /** Las claves de un libro, de la época más nueva a la más vieja. */
  async loadBookKeys(book: string): Promise<{ epoch: number; key: string }[]> {
    await this.turno();
    const delLibro = this.bookKeys.get(book);
    if (delLibro === undefined) return [];
    // De la más nueva a la más vieja: la clave que se usa ahora es la última,
    // y las viejas siguen ahí un rato (para poder descifrar lo que aún esté
    // en el buzón).
    const epochs = [...delLibro.entries()].sort((a, b) => b[0] - a[0]);
    return epochs.map(([epoch, key]) => ({ epoch, key }));
  }

  /** La clave de un libro en una época concreta, o `null`. */
  async loadBookKey(book: string, epoch: number): Promise<string | null> {
    await this.turno();
    return this.bookKeys.get(book)?.get(epoch) ?? null;
  }

  /** Guarda los eventos de un libro: **todos** los que hay, y solo esos. */
  async saveEvents(book: string, events: Event[]): Promise<void> {
    await this.turno();
    // Lo que se guarda sustituye a lo que había (no se añade): el que llama
    // guarda el libro entero, no un trozo.
    this.events.set(book, [...events]);
  }

  /** Todos los eventos de un libro, en orden `(lamport, author, id)`. */
  async loadEvents(book: string): Promise<Event[]> {
    await this.turno();
    const delLibro = this.events.get(book);
    if (delLibro === undefined) return [];
    // En el orden del libro: así todos los dispositivos pliegan lo mismo.
    return sortEvents(delLibro);
  }

  /** Borra todos los eventos de un libro. */
  async clearEvents(book: string): Promise<void> {
    await this.turno();
    this.events.delete(book);
  }

  /** Guarda las popdatas que hay que confirmar: se **añaden** a las que había. */
  async savePendingAck(ids: string[]): Promise<void> {
    await this.turno();
    // Se añaden: confirmar una popdata no quita las que faltaban por
    // confirmar. Un id que ya estaba pendiente no se repite (el `Set` no lo
    // deja).
    for (const id of ids) this.pendingAck.add(id);
  }

  /** Los ids pendientes de confirmar, en el orden en que se guardaron. */
  async loadPendingAck(): Promise<string[]> {
    await this.turno();
    // El `Set` los guarda en el orden en que se añadieron.
    return [...this.pendingAck];
  }

  /** Quita de los pendientes los ids que ya se han confirmado. */
  async removePendingAck(ids: string[]): Promise<void> {
    await this.turno();
    // Solo se quitan los indicados. Un id que no estaba no es un error: no
    // cambia nada.
    for (const id of ids) this.pendingAck.delete(id);
  }

  /**
   * Espera su turno (a la cola de microtareas).
   *
   * El almacén en memoria no tarda nada, pero espera igual: el de verdad
   * (IndexedDB) sí que tarda, y quien llama no tiene por qué saber en cuál de
   * los dos está.
   */
  private async turno(): Promise<void> {
    await Promise.resolve();
  }
}

/** Crea un almacén en memoria. */
export function createMemoryStore(): MemoryStore {
  return new MemoryStore();
}

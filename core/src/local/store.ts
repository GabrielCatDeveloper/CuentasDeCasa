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
 * Lo que el dispositivo sabe de **otro dispositivo** de un libro.
 *
 * Es lo último que se supo de él: su nombre, las versiones que dice tener y
 * cuándo lo mandó (y cuándo lo recibió este dispositivo).
 */
export interface StoredDevice {
  /** La persona del dispositivo (su `personId`). */
  personId: string;
  /** El `deviceId` del dispositivo. */
  deviceId: string;
  /** El nombre del dispositivo (si lo trajo su resumen). */
  name: string;
  /** Las versiones de su último resumen: `{ "<autor>/<dispositivo>": seq }`. */
  versions: Record<string, number>;
  /**
   * El nivel del formato de datos (`CORE_PROTOCOL`) del **último resumen** de este dispositivo.
   *
   * **0** si el último resumen no lo traía (es de una versión anterior a esta).
   */
  proto: number;
  /** Cuándo se mandó ese resumen (el reloj de quien lo mandó). */
  at: number;
  /** Cuándo lo recibió este dispositivo (el reloj de este). */
  receivedAt: number;
}

/**
 * Un mensaje que este dispositivo **no entiende**: lo que llega de una versión más nueva.
 *
 * Se guarda **tal cual** (el texto y cuándo llegó) para que, al actualizar la app, se vuelva a
 * leer.
 */
export interface ForeignMessage {
  /** El id del mensaje (el de la popdata, o el que le dé el canal). */
  id: string;
  /** El texto del mensaje, **tal cual** llegó. */
  text: string;
  /** Cuándo llegó (en milisegundos desde 1970). */
  at: number;
}

/**
 * Un mensaje que este dispositivo **no entiende** y que se ha **apartado** (descartado, pero no
 * borrado: se puede recuperar).
 *
 * Lleva `setAsideAt`: la **hora del servidor** de la lectura que lo apartó (nunca la del dispositivo,
 * que puede estar muy mal).
 */
export interface StoredSetAside {
  /** El id del mensaje (el de la popdata, o el que le dé el canal). */
  id: string;
  /** El texto del mensaje, **tal cual** llegó. */
  text: string;
  /** Cuándo llegó (en milisegundos desde 1970). */
  at: number;
  /**
   * Cuándo se apartó (en milisegundos desde 1970): la **hora del servidor** de la lectura que lo
   * apartó.
   */
  setAsideAt: number;
}

/**
 * Lo que la app sabe de que **está al día**: que ha leído el `version.json` y que la versión
 * publicada no es mayor que la suya.
 *
 * Solo vale **para esta versión del núcleo**: si el `proto` guardado no es el de ahora (se ha
 * actualizado la app), no vale (hay que volver a comprobarlo).
 */
export interface StoredUpToDate {
  /** La versión publicada que se leyó (la de `version.json`). */
  version: string;
  /** El nivel del protocolo (`proto`) que se leyó en el `version.json`. */
  proto: number;
  /**
   * El `CORE_PROTOCOL` de **esta** versión del núcleo (el de cuando se confirmó).
   *
   * Si no es el de ahora, el «al día» **no vale**: la app se ha actualizado desde entonces.
   */
  coreProto: number;
  /** Cuándo se confirmó (en milisegundos desde 1970). */
  at: number;
}

/**
 * Lo que se ha leído del `version.json` **una vez** y todavía **no** está confirmado.
 *
 * El candidato **no** es una confirmación: es la **primera** de las dos lecturas que hacen falta
 * para poder decir que la app está al día.
 */
export interface StoredUpToDateCandidate {
  /** La versión publicada que se leyó (la de `version.json`). */
  version: string;
  /** El nivel del protocolo (`proto`) que se leyó en el `version.json`. */
  proto: number;
  /**
   * El `CORE_PROTOCOL` de **esta** versión del núcleo (el de cuando se leyó).
   *
   * Si no es el de ahora, el candidato **no** vale (hay que volver a leerlo).
   */
  coreProto: number;
  /**
   * La **hora del servidor** de la lectura (la cabecera `Date` de la respuesta), en milisegundos.
   *
   * Es la **única** hora que usa esta épica: nunca la del dispositivo (que puede estar muy mal).
   */
  serverAt: number;
}

/**
 * Lo que el dispositivo sabe de la **hora del servidor**: el desfase con su
 * propio reloj y la hora del servidor.
 *
 * Es lo que permite saber la hora buena aunque el reloj del dispositivo esté
 * mal (la pila de la BIOS gastada, o una hora cambiada a mano).
 */
export interface StoredClockOffset {
  /**
   * El **desfase**: la hora del servidor menos la del dispositivo (en
   * milisegundos).
   *
   * Con él, la hora del dispositivo se corrige: `deviceNow() + offset`.
   */
  offset: number;
  /** La hora del servidor (la última que se sabe), en milisegundos desde 1970. */
  serverAt: number;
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
   * Los nombres de **todos** los libros que tiene el dispositivo.
   *
   * Un libro es `"house:<houseId>"`, `"me:<personId>"` o `"pair:<a>:<b>"`.
   *
   * Sin huecos: los nombres **no** se repiten y vienen **ordenados** (por el
   * orden de sus bytes, que es el mismo en todas partes).
   */
  listBooks(): Promise<string[]>;

  /**
   * Guarda las popdatas que hay que confirmar (`ack`) después de guardarlas.
   * Cada una con su id de popdata.
   */
  savePendingAck(ids: string[]): Promise<void>;
  /** Los ids pendientes de confirmar, en el orden en que se guardaron. */
  loadPendingAck(): Promise<string[]>;
  /** Quita de los pendientes los ids que ya se han confirmado. */
  removePendingAck(ids: string[]): Promise<void>;

  /**
   * Guarda lo que **llega** en **una sola operación**: los eventos de un libro
   * y los ids de las popdatas que quedan **pendientes de confirmar**.
   *
   * O se guarda **todo**, o **no** se guarda **nada**: si la app se corta a
   * mitad, el almacén **no** queda a medias.
   */
  saveIncoming(
    book: string,
    events: Event[],
    pendingAckIds: string[],
  ): Promise<void>;

  /**
   * Guarda lo que el dispositivo sabe de otro dispositivo de un libro.
   *
   * La fila del propio dispositivo también se guarda aquí (y siempre al día).
   */
  saveDeviceState(book: string, device: StoredDevice): Promise<void>;
  /** Lo que sabe de los dispositivos de un libro. */
  loadDeviceStates(book: string): Promise<StoredDevice[]>;

  /**
   * Guarda los ids de los cambios que la persona ha **descartado** (los
   * duplicados que no son duplicados, y los rechazados que ya ha visto).
   *
   * Es **solo del dispositivo**: nadie más se entera (no va en el libro).
   */
  saveDismissed(ids: string[]): Promise<void>;
  /** Los ids de los cambios descartados. */
  loadDismissed(): Promise<string[]>;

  /**
   * Guarda los mensajes que este dispositivo **no entiende** (los de una versión más nueva).
   *
   * Se **añaden** a los que ya había: guardar uno nuevo no quita los viejos.
   */
  saveForeign(messages: ForeignMessage[]): Promise<void>;

  /** Los mensajes que este dispositivo **no entiende**, del más antiguo al más reciente. */
  loadForeign(): Promise<ForeignMessage[]>;

  /** Quita de los guardados los mensajes indicados (los que ya se han entendido). */
  removeForeign(ids: string[]): Promise<void>;

  /**
   * Guarda la confirmación de que la app está **al día** (la que se acaba de leer del
   * `version.json`).
   *
   * Sustituye a la anterior: solo se guarda **una**.
   */
  saveUpToDate(datos: StoredUpToDate): Promise<void>;

  /**
   * La confirmación de que la app está al día, o `null` si no hay ninguna.
   *
   * **No** comprueba si vale: eso lo decide el que la usa (mira el `coreProto` y la fecha).
   */
  loadUpToDate(): Promise<StoredUpToDate | null>;

  /** Borra la confirmación de que la app está al día (ya no está: hay una versión mayor). */
  clearUpToDate(): Promise<void>;

  /** Suma al contador de mensajes descartados (los que se han echado por no entenderlos). */
  addDiscarded(cuantos: number): Promise<void>;

  /** Cuántos mensajes se han descartado por no entenderlos (el contador, acumulado). */
  loadDiscardedCount(): Promise<number>;

  /**
   * Guarda **cuántos** mensajes **no** se pudieron guardar (los que están en la cola de reintentos
   * del canal directo).
   *
   * Es un **valor**, no una suma: quien lo llama sabe cuántos hay en su cola y lo **pone**.
   */
  setForeignSaveErrors(cuantos: number): Promise<void>;

  /**
   * Cuántos mensajes **no** se pudieron guardar (los que están en la cola de reintentos del canal
   * directo).
   */
  loadForeignSaveErrors(): Promise<number>;

  /**
   * Guarda los mensajes que se **apartan** (los que se descartan sin borrarlos).
   *
   * Se **añaden** a los que ya había: apartar uno nuevo no quita los viejos.
   */
  saveSetAside(mensajes: StoredSetAside[]): Promise<void>;

  /** Los mensajes apartados, del más antiguo al más reciente. */
  loadSetAside(): Promise<StoredSetAside[]>;

  /** Quita de los apartados los mensajes indicados (los que ya se han borrado de verdad). */
  removeSetAside(ids: string[]): Promise<void>;

  /**
   * Guarda el **candidato** del «al día» (la primera de las dos lecturas).
   *
   * Sustituye a la anterior: solo se guarda **uno**.
   */
  saveUpToDateCandidate(datos: StoredUpToDateCandidate): Promise<void>;

  /**
   * El candidato del «al día», o `null` si no hay ninguno.
   *
   * **No** comprueba si vale: eso lo decide el que la usa.
   */
  loadUpToDateCandidate(): Promise<StoredUpToDateCandidate | null>;

  /** Borra el candidato del «al día» (ya no vale: ha habido un `clearUpToDate` o una lectura distinta). */
  clearUpToDateCandidate(): Promise<void>;

  /**
   * Guarda lo que el dispositivo sabe de la **hora del servidor**: el desfase
   * con su reloj y la hora del servidor.
   *
   * Sustituye a lo que había: solo se guarda **uno**.
   */
  saveClockOffset(datos: StoredClockOffset): Promise<void>;

  /**
   * El desfase guardado con la hora del servidor, o `null` si el dispositivo
   * todavía no ha hablado con ningún servidor.
   */
  loadClockOffset(): Promise<StoredClockOffset | null>;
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
  /** Lo que se sabe de cada dispositivo de cada libro: por libro y por dispositivo. */
  private readonly devices: Map<string, Map<string, StoredDevice>> = new Map();
  /** Los ids de los cambios que la persona ha descartado en este dispositivo. */
  private readonly dismissed: Set<string> = new Set();
  /**
   * Los mensajes que este dispositivo **no entiende** (los de una versión más
   * nueva), por id.
   *
   * Un `Map` porque un id no se repite: el primero que llegó se queda (con su
   * texto y su momento), tal cual llegó.
   */
  private readonly foreign: Map<string, ForeignMessage> = new Map();
  /**
   * Los mensajes que se han **apartado** (descartados, pero no borrados: se pueden recuperar), por
   * id.
   *
   * Un `Map` porque un id no se repite: el primero que llegó se queda (con su texto, su momento y
   * su `setAsideAt`), que es el que hay que volver a leer.
   */
  private readonly setAside: Map<string, StoredSetAside> = new Map();
  /**
   * La confirmación de que la app está al día: **una sola** (la nueva sustituye a la anterior).
   *
   * `null` si el dispositivo todavía no sabe si está al día.
   */
  private upToDate: StoredUpToDate | null = null;
  /**
   * El **candidato** del «al día» (la primera de las dos lecturas): **uno solo** (la nueva sustituye
   * a la anterior).
   *
   * `null` si el dispositivo todavía no ha leído el `version.json`.
   */
  private upToDateCandidate: StoredUpToDateCandidate | null = null;
  /** Cuántos mensajes se han descartado por no entenderlos (un contador que no baja). */
  private discardedCount = 0;
  /** Cuántos mensajes no se pudieron guardar (los que están en la cola de reintentos). */
  private foreignSaveErrors = 0;
  /** El desfase con la hora del servidor (si el dispositivo ya habló con alguno). */
  private clockOffset: StoredClockOffset | null = null;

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

  /** Los nombres de todos los libros: los que tienen eventos y los que tienen clave. */
  async listBooks(): Promise<string[]> {
    await this.turno();
    // La unión de los dos mapas: un libro puede estar en uno o en los dos (o
    // en los dos).
    const nombres = new Set<string>([...this.events.keys(), ...this.bookKeys.keys()]);
    // Ordenados por el orden de sus bytes: el mismo en todas partes.
    return [...nombres].sort(compararPorBytes);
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
   * Guarda lo que llega: los eventos del libro y los ids pendientes de
   * confirmar, **juntos**.
   *
   * En memoria no hay transacciones que se corten, pero el **contrato** es que
   * sea **una sola operación**: el almacén de verdad (IndexedDB) la hace con
   * una transacción, y así el que llama no cambia.
   */
  async saveIncoming(book: string, events: Event[], pendingAckIds: string[]): Promise<void> {
    await this.turno();
    // Los eventos sustituyen a los que había (como `saveEvents`).
    this.events.set(book, [...events]);
    // Y los ids pendientes se **añaden** a los que había (como `savePendingAck`).
    for (const id of pendingAckIds) this.pendingAck.add(id);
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

  /** Guarda lo que se sabe de un dispositivo de un libro (su fila). */
  async saveDeviceState(book: string, device: StoredDevice): Promise<void> {
    await this.turno();
    let delLibro = this.devices.get(book);
    if (delLibro === undefined) {
      delLibro = new Map<string, StoredDevice>();
      this.devices.set(book, delLibro);
    }
    // La fila de un dispositivo es una: la nueva sustituye a la anterior.
    delLibro.set(device.deviceId, { ...device, versions: { ...device.versions } });
  }

  /** Lo que se sabe de los dispositivos de un libro. */
  async loadDeviceStates(book: string): Promise<StoredDevice[]> {
    await this.turno();
    const delLibro = this.devices.get(book);
    if (delLibro === undefined) return [];
    return [...delLibro.values()].map((device) => ({
      ...device,
      versions: { ...device.versions },
    }));
  }

  /** Guarda los ids descartados: se **añaden** a los que había. */
  async saveDismissed(ids: string[]): Promise<void> {
    await this.turno();
    for (const id of ids) this.dismissed.add(id);
  }

  /** Los ids de los cambios descartados. */
  async loadDismissed(): Promise<string[]> {
    await this.turno();
    return [...this.dismissed];
  }

  /**
   * Guarda los mensajes que este dispositivo no entiende: se **añaden** a los
   * que había.
   *
   * Un id que ya estaba no se repite ni se cambia: el primero que llegó se
   * queda (con su texto y su momento), porque es el que se debe volver a leer.
   */
  async saveForeign(messages: ForeignMessage[]): Promise<void> {
    await this.turno();
    for (const mensaje of messages) {
      if (this.foreign.has(mensaje.id)) continue;
      // Una copia: quien llama no puede cambiar lo que hay guardado en el
      // dispositivo por la puerta de atrás.
      this.foreign.set(mensaje.id, { ...mensaje });
    }
  }

  /** Los mensajes que no se entienden, del más antiguo al más reciente. */
  async loadForeign(): Promise<ForeignMessage[]> {
    await this.turno();
    const mensajes = [...this.foreign.values()].map((mensaje) => ({ ...mensaje }));
    // Del más antiguo al más reciente: por su `at` y, a igualdad, por su `id`
    // (el orden de los bytes, el mismo en todas partes).
    return mensajes.sort((a, b) => a.at - b.at || compararPorBytes(a.id, b.id));
  }

  /** Quita de los guardados los mensajes indicados (los que ya se han entendido). */
  async removeForeign(ids: string[]): Promise<void> {
    await this.turno();
    // Solo se quitan los indicados. Un id que no estaba no es un error: no
    // cambia nada.
    for (const id of ids) this.foreign.delete(id);
  }

  /**
   * Guarda la confirmación de que la app está al día: la nueva **sustituye** a
   * la anterior (solo se guarda una).
   */
  async saveUpToDate(datos: StoredUpToDate): Promise<void> {
    await this.turno();
    // Una copia: quien llama no puede cambiar lo que hay guardado en el
    // dispositivo por la puerta de atrás.
    this.upToDate = { ...datos };
  }

  /** La confirmación de que la app está al día, o `null` si no hay ninguna. */
  async loadUpToDate(): Promise<StoredUpToDate | null> {
    await this.turno();
    return this.upToDate === null ? null : { ...this.upToDate };
  }

  /**
   * Borra la confirmación de que la app está al día.
   *
   * Si no hay ninguna, no es un error: no lanza.
   */
  async clearUpToDate(): Promise<void> {
    await this.turno();
    this.upToDate = null;
  }

  /**
   * Suma al contador de mensajes descartados.
   *
   * El contador **no baja nunca**: con cero (o con un número negativo) no cambia.
   */
  async addDiscarded(cuantos: number): Promise<void> {
    await this.turno();
    this.discardedCount += Math.max(0, cuantos);
  }

  /** Cuántos mensajes se han descartado por no entenderlos. */
  async loadDiscardedCount(): Promise<number> {
    await this.turno();
    return this.discardedCount;
  }

  /**
   * Guarda cuántos mensajes no se pudieron guardar: es un **valor**, no una
   * suma (quien lo llama sabe cuántos hay en su cola y los pone).
   */
  async setForeignSaveErrors(cuantos: number): Promise<void> {
    await this.turno();
    // El contador no puede ser negativo.
    this.foreignSaveErrors = Math.max(0, cuantos);
  }

  /** Cuántos mensajes no se pudieron guardar. */
  async loadForeignSaveErrors(): Promise<number> {
    await this.turno();
    return this.foreignSaveErrors;
  }

  /**
   * Guarda los mensajes que se apartan: se **añaden** a los que ya había.
   *
   * Un id que ya estaba no se repite ni se cambia: el primero que llegó se queda (con su texto, su
   * momento y su `setAsideAt`), que es el que hay que volver a leer.
   */
  async saveSetAside(mensajes: StoredSetAside[]): Promise<void> {
    await this.turno();
    for (const mensaje of mensajes) {
      if (this.setAside.has(mensaje.id)) continue;
      // Una copia: quien llama no puede cambiar lo que hay guardado en el
      // dispositivo por la puerta de atrás.
      this.setAside.set(mensaje.id, { ...mensaje });
    }
  }

  /** Los mensajes apartados, del más antiguo al más reciente. */
  async loadSetAside(): Promise<StoredSetAside[]> {
    await this.turno();
    const mensajes = [...this.setAside.values()].map((mensaje) => ({ ...mensaje }));
    // Del más antiguo al más reciente: por su `at` y, a igualdad, por su `id`
    // (el orden de los bytes, el mismo en todas partes).
    return mensajes.sort((a, b) => a.at - b.at || compararPorBytes(a.id, b.id));
  }

  /** Quita de los apartados los mensajes indicados (los que ya se han borrado de verdad). */
  async removeSetAside(ids: string[]): Promise<void> {
    await this.turno();
    // Solo se quitan los indicados. Un id que no estaba no es un error: no
    // cambia nada.
    for (const id of ids) this.setAside.delete(id);
  }

  /**
   * Guarda el candidato del «al día»: la nueva **sustituye** a la anterior (solo se guarda uno).
   */
  async saveUpToDateCandidate(datos: StoredUpToDateCandidate): Promise<void> {
    await this.turno();
    // Una copia: quien llama no puede cambiar lo que hay guardado en el
    // dispositivo por la puerta de atrás.
    this.upToDateCandidate = { ...datos };
  }

  /** El candidato del «al día», o `null` si no hay ninguno. */
  async loadUpToDateCandidate(): Promise<StoredUpToDateCandidate | null> {
    await this.turno();
    return this.upToDateCandidate === null ? null : { ...this.upToDateCandidate };
  }

  /**
   * Borra el candidato del «al día».
   *
   * Si no hay ninguno, no es un error: no lanza.
   */
  async clearUpToDateCandidate(): Promise<void> {
    await this.turno();
    this.upToDateCandidate = null;
  }

  /**
   * Guarda el desfase con la hora del servidor: la nueva sustituye a la anterior
   * (solo se guarda uno).
   */
  async saveClockOffset(datos: StoredClockOffset): Promise<void> {
    await this.turno();
    // Una copia: quien llama no puede cambiar lo que hay guardado en el
    // dispositivo por la puerta de atrás.
    this.clockOffset = { offset: datos.offset, serverAt: datos.serverAt };
  }

  /** El desfase guardado con la hora del servidor, o `null` si no hay ninguno. */
  async loadClockOffset(): Promise<StoredClockOffset | null> {
    await this.turno();
    if (this.clockOffset === null) return null;
    return { offset: this.clockOffset.offset, serverAt: this.clockOffset.serverAt };
  }
}

/** Crea un almacén en memoria. */
export function createMemoryStore(): MemoryStore {
  return new MemoryStore();
}

/**
 * Compara dos nombres de libro por el orden de sus bytes.
 *
 * El orden de los bytes es el mismo en todas partes (a diferencia del de las
 * letras, que depende del idioma).
 */
function compararPorBytes(a: string, b: string): number {
  const uno = new TextEncoder().encode(a);
  const otro = new TextEncoder().encode(b);
  const largo = Math.min(uno.length, otro.length);
  for (let i = 0; i < largo; i++) {
    if (uno[i] !== otro[i]) return uno[i] - otro[i];
  }
  return uno.length - otro.length;
}

// El almacén del dispositivo en IndexedDB: la implementación de verdad del
// `Store` del núcleo (el `MemoryStore` es el de los tests). Se comporta igual
// que él, letra por letra: los eventos de un libro se guardan enteros (no se
// añaden), las claves van por libro y época, y los pendientes de confirmar no
// se repiten. Los mensajes que este dispositivo **no entiende** se guardan
// tal cual, por id, en su propia tabla.
//
// Además guarda qué casas conoce este dispositivo, para volver a abrirlas al
// desbloquear, y el nombre para saludar. Y en la tabla `datos`, la
// confirmación de que la app está al día y los dos contadores (los mensajes
// descartados por no entenderlos y los que no se pudieron guardar).
import {
  type Event,
  type ForeignMessage,
  sortEvents,
  type Store,
  type StoredClockOffset,
  type StoredDevice,
  type StoredIdentity,
  type StoredSetAside,
  type StoredUpToDate,
  type StoredUpToDateCandidate,
} from "@core";

const NOMBRE = "cuentasdecasa";
const VERSION = 6;

/** Abre (o crea) la base de datos. */
function abrir(nombre: string): Promise<IDBDatabase> {
  return new Promise((resolver, rechazar) => {
    const peticion = indexedDB.open(nombre, VERSION);
    peticion.onupgradeneeded = () => {
      const db = peticion.result;
      const crear = (tabla: string) => {
        if (!db.objectStoreNames.contains(tabla)) db.createObjectStore(tabla);
      };
      // Lo que va de uno en uno: la identidad, los pendientes, los descartados y las casas.
      crear("datos");
      // Las claves de los libros, por [libro, época].
      crear("claves");
      // Los eventos, por libro: el libro entero en un registro.
      crear("eventos");
      // Lo que se sabe de cada dispositivo de un libro, por [libro, dispositivo] (versión 2).
      crear("dispositivos");
      // Los mensajes que este dispositivo no entiende (los de una versión más nueva), por id.
      crear("extranjeros");
      // Los mensajes apartados (los descartados, pero no borrados: se pueden recuperar), por id
      // (versión 5).
      crear("apartados");
      // La versión 6 no añade ninguna tabla: el desfase con la hora del
      // servidor va en la tabla `datos` (con la clave «reloj»).
    };
    peticion.onsuccess = () => resolver(peticion.result);
    peticion.onerror = () => rechazar(peticion.error);
  });
}

/** Una petición de IndexedDB como promesa. */
function hecho<T>(peticion: IDBRequest<T>): Promise<T> {
  return new Promise((resolver, rechazar) => {
    peticion.onsuccess = () => resolver(peticion.result);
    peticion.onerror = () => rechazar(peticion.error);
  });
}

/** Espera a que una transacción acabe bien (o falla con su error). */
function terminada(tx: IDBTransaction): Promise<void> {
  return new Promise((resolver, rechazar) => {
    tx.oncomplete = () => resolver();
    tx.onerror = () => rechazar(tx.error);
    tx.onabort = () => rechazar(tx.error ?? new Error("transacción abortada"));
  });
}

/** El orden de los bytes (UTF-8): el mismo en todas partes, como el del `MemoryStore`. */
function porBytes(a: string, b: string): number {
  const x = new TextEncoder().encode(a);
  const y = new TextEncoder().encode(b);
  for (let i = 0; i < Math.min(x.length, y.length); i++) {
    if (x[i] !== y[i]) return x[i] - y[i];
  }
  return x.length - y.length;
}

export class IndexedDbStore implements Store {
  private constructor(private readonly db: IDBDatabase) {}

  /** Abre el almacén del dispositivo. */
  static async abrir(nombre = NOMBRE): Promise<IndexedDbStore> {
    return new IndexedDbStore(await abrir(nombre));
  }

  private tabla(nombre: string, modo: IDBTransactionMode): IDBObjectStore {
    return this.db.transaction(nombre, modo).objectStore(nombre);
  }

  private async leer<T>(tabla: string, clave: IDBValidKey): Promise<T | undefined> {
    return (await hecho(this.tabla(tabla, "readonly").get(clave))) as T | undefined;
  }

  private async escribir(tabla: string, clave: IDBValidKey, valor: unknown): Promise<void> {
    await hecho(this.tabla(tabla, "readwrite").put(valor, clave));
  }

  async saveIdentity(identity: StoredIdentity): Promise<void> {
    await this.escribir("datos", "identidad", { ...identity });
  }

  async loadIdentity(): Promise<StoredIdentity | null> {
    return (await this.leer<StoredIdentity>("datos", "identidad")) ?? null;
  }

  async saveBookKey(book: string, epoch: number, key: string): Promise<void> {
    await this.escribir("claves", [book, epoch], key);
  }

  async loadBookKeys(book: string): Promise<{ epoch: number; key: string }[]> {
    // Todas las épocas del libro: de [libro, -∞] a [libro, +∞].
    const rango = IDBKeyRange.bound([book, -Infinity], [book, Infinity]);
    const tabla = this.tabla("claves", "readonly");
    const [claves, valores] = await Promise.all([
      hecho(tabla.getAllKeys(rango)),
      hecho(tabla.getAll(rango)),
    ]);
    const lista = claves.map((clave, i) => ({
      epoch: (clave as [string, number])[1],
      key: valores[i] as string,
    }));
    // De la más nueva a la más vieja, como el `MemoryStore`.
    return lista.sort((a, b) => b.epoch - a.epoch);
  }

  async loadBookKey(book: string, epoch: number): Promise<string | null> {
    return (await this.leer<string>("claves", [book, epoch])) ?? null;
  }

  async saveEvents(book: string, events: Event[]): Promise<void> {
    // El libro entero: lo nuevo sustituye a lo que había.
    await this.escribir("eventos", book, [...events]);
  }

  async loadEvents(book: string): Promise<Event[]> {
    return sortEvents((await this.leer<Event[]>("eventos", book)) ?? []);
  }

  async clearEvents(book: string): Promise<void> {
    await hecho(this.tabla("eventos", "readwrite").delete(book));
  }

  async listBooks(): Promise<string[]> {
    // Los libros con eventos y los libros con claves: un libro puede estar en uno o en los dos.
    const [conEventos, conClaves] = await Promise.all([
      hecho(this.tabla("eventos", "readonly").getAllKeys()),
      hecho(this.tabla("claves", "readonly").getAllKeys()),
    ]);
    const nombres = new Set<string>([
      ...conEventos.map((k) => k as string),
      ...conClaves.map((k) => (k as [string, number])[0]),
    ]);
    return [...nombres].sort(porBytes);
  }

  async saveIncoming(book: string, events: Event[], pendingAckIds: string[]): Promise<void> {
    // Todo en una sola transacción: o se guardan los eventos y los pendientes, o nada.
    const tx = this.db.transaction(["eventos", "datos"], "readwrite");
    const datos = tx.objectStore("datos");
    const pendientes = ((await hecho(datos.get("pendientes"))) as string[] | undefined) ?? [];
    for (const id of pendingAckIds) if (!pendientes.includes(id)) pendientes.push(id);
    tx.objectStore("eventos").put([...events], book);
    datos.put(pendientes, "pendientes");
    await terminada(tx);
  }

  async saveDeviceState(book: string, device: StoredDevice): Promise<void> {
    await this.escribir("dispositivos", [book, device.deviceId], {
      ...device,
      versions: { ...device.versions },
    });
  }

  async loadDeviceStates(book: string): Promise<StoredDevice[]> {
    // Todos los dispositivos del libro: de [libro, ""] a [libro, "\uffff"].
    const rango = IDBKeyRange.bound([book, ""], [book, "\uffff"]);
    return (await hecho(this.tabla("dispositivos", "readonly").getAll(rango))) as StoredDevice[];
  }

  async saveDismissed(ids: string[]): Promise<void> {
    const descartados = await this.loadDismissed();
    for (const id of ids) if (!descartados.includes(id)) descartados.push(id);
    await this.escribir("datos", "descartados", descartados);
  }

  async loadDismissed(): Promise<string[]> {
    return (await this.leer<string[]>("datos", "descartados")) ?? [];
  }

  async savePendingAck(ids: string[]): Promise<void> {
    const pendientes = await this.loadPendingAck();
    for (const id of ids) if (!pendientes.includes(id)) pendientes.push(id);
    await this.escribir("datos", "pendientes", pendientes);
  }

  async loadPendingAck(): Promise<string[]> {
    return (await this.leer<string[]>("datos", "pendientes")) ?? [];
  }

  async removePendingAck(ids: string[]): Promise<void> {
    const quitar = new Set(ids);
    const pendientes = (await this.loadPendingAck()).filter((id) => !quitar.has(id));
    await this.escribir("datos", "pendientes", pendientes);
  }

  async saveForeign(messages: ForeignMessage[]): Promise<void> {
    // Los que ya están no se repiten: el primero que llegó se queda (con su
    // texto y su momento), así que solo se escriben los que no estaban.
    const yaGuardados = new Set(
      (await hecho(this.tabla("extranjeros", "readonly").getAllKeys())) as string[],
    );
    const nuevos: ForeignMessage[] = [];
    for (const mensaje of messages) {
      if (yaGuardados.has(mensaje.id)) continue;
      yaGuardados.add(mensaje.id);
      nuevos.push(mensaje);
    }
    if (nuevos.length === 0) return;
    // Todos en la misma transacción: o se guardan todos, o no se guarda ninguno.
    const tx = this.db.transaction("extranjeros", "readwrite");
    const tabla = tx.objectStore("extranjeros");
    for (const mensaje of nuevos) tabla.put({ ...mensaje }, mensaje.id);
    await terminada(tx);
  }

  async loadForeign(): Promise<ForeignMessage[]> {
    const mensajes =
      (await hecho(this.tabla("extranjeros", "readonly").getAll())) as ForeignMessage[];
    // Del más antiguo al más reciente: por su `at` y, a igualdad, por su `id`
    // (el orden de los bytes, el mismo en todas partes).
    return mensajes.sort((a, b) => a.at - b.at || porBytes(a.id, b.id));
  }

  async removeForeign(ids: string[]): Promise<void> {
    const tx = this.db.transaction("extranjeros", "readwrite");
    const tabla = tx.objectStore("extranjeros");
    for (const id of ids) tabla.delete(id);
    await terminada(tx);
  }

  /** Guarda la confirmación de que la app está al día (la nueva sustituye a la anterior). */
  async saveUpToDate(datos: StoredUpToDate): Promise<void> {
    await this.escribir("datos", "al_dia", { ...datos });
  }

  /** La confirmación de que la app está al día, o `null` si no hay ninguna. */
  async loadUpToDate(): Promise<StoredUpToDate | null> {
    return (await this.leer<StoredUpToDate>("datos", "al_dia")) ?? null;
  }

  /**
   * Borra la confirmación de que la app está al día.
   *
   * Si no hay ninguna, no es un error: no lanza.
   */
  async clearUpToDate(): Promise<void> {
    await hecho(this.tabla("datos", "readwrite").delete("al_dia"));
  }

  /**
   * Suma al contador de mensajes descartados.
   *
   * El contador **no baja nunca**: con cero (o con un número negativo) no cambia.
   */
  async addDiscarded(cuantos: number): Promise<void> {
    const actual = await this.loadDiscardedCount();
    await this.escribir("datos", "descartados_ajenos", actual + Math.max(0, cuantos));
  }

  /** Cuántos mensajes se han descartado por no entenderlos. */
  async loadDiscardedCount(): Promise<number> {
    return (await this.leer<number>("datos", "descartados_ajenos")) ?? 0;
  }

  /**
   * Guarda cuántos mensajes no se pudieron guardar: es un **valor**, no una
   * suma (quien lo llama sabe cuántos hay en su cola y los pone).
   */
  async setForeignSaveErrors(cuantos: number): Promise<void> {
    // El contador no puede ser negativo.
    await this.escribir("datos", "fallos_extranjeros", Math.max(0, cuantos));
  }

  /** Cuántos mensajes no se pudieron guardar. */
  async loadForeignSaveErrors(): Promise<number> {
    return (await this.leer<number>("datos", "fallos_extranjeros")) ?? 0;
  }

  /**
   * Guarda los mensajes que se apartan: se **añaden** a los que ya había.
   *
   * Un id que ya estaba no se repite ni se cambia: el primero que llegó se queda (con su texto, su
   * momento y su `setAsideAt`), que es el que hay que volver a leer.
   */
  async saveSetAside(mensajes: StoredSetAside[]): Promise<void> {
    // Los que ya están no se repiten: el primero que llegó se queda, así que
    // solo se escriben los que no estaban.
    const yaGuardados = new Set(
      (await hecho(this.tabla("apartados", "readonly").getAllKeys())) as string[],
    );
    const nuevos: StoredSetAside[] = [];
    for (const mensaje of mensajes) {
      if (yaGuardados.has(mensaje.id)) continue;
      yaGuardados.add(mensaje.id);
      nuevos.push(mensaje);
    }
    if (nuevos.length === 0) return;
    // Todos en la misma transacción: o se guardan todos, o no se guarda ninguno.
    const tx = this.db.transaction("apartados", "readwrite");
    const tabla = tx.objectStore("apartados");
    for (const mensaje of nuevos) tabla.put({ ...mensaje }, mensaje.id);
    await terminada(tx);
  }

  /** Los mensajes apartados, del más antiguo al más reciente. */
  async loadSetAside(): Promise<StoredSetAside[]> {
    const mensajes =
      (await hecho(this.tabla("apartados", "readonly").getAll())) as StoredSetAside[];
    // Del más antiguo al más reciente: por su `at` y, a igualdad, por su `id`
    // (el orden de los bytes, el mismo en todas partes).
    return mensajes.sort((a, b) => a.at - b.at || porBytes(a.id, b.id));
  }

  /** Quita de los apartados los mensajes indicados (los que ya se han borrado de verdad). */
  async removeSetAside(ids: string[]): Promise<void> {
    const tx = this.db.transaction("apartados", "readwrite");
    const tabla = tx.objectStore("apartados");
    for (const id of ids) tabla.delete(id);
    await terminada(tx);
  }

  /** Guarda el candidato del «al día» (la nueva sustituye a la anterior). */
  async saveUpToDateCandidate(datos: StoredUpToDateCandidate): Promise<void> {
    await this.escribir("datos", "al_dia_candidato", {
      version: datos.version,
      proto: datos.proto,
      coreProto: datos.coreProto,
      serverAt: datos.serverAt,
    });
  }

  /** El candidato del «al día», o `null` si no hay ninguno. */
  async loadUpToDateCandidate(): Promise<StoredUpToDateCandidate | null> {
    return (await this.leer<StoredUpToDateCandidate>("datos", "al_dia_candidato")) ?? null;
  }

  /**
   * Borra el candidato del «al día».
   *
   * Si no hay ninguno, no es un error: no lanza.
   */
  async clearUpToDateCandidate(): Promise<void> {
    await hecho(this.tabla("datos", "readwrite").delete("al_dia_candidato"));
  }

  /**
   * Guarda el desfase con la hora del servidor (y la hora del servidor).
   *
   * La nueva sustituye a la anterior: solo se guarda **uno**.
   */
  async saveClockOffset(datos: StoredClockOffset): Promise<void> {
    await this.escribir("datos", "reloj", {
      offset: datos.offset,
      serverAt: datos.serverAt,
    });
  }

  /** El desfase guardado con la hora del servidor, o `null` si no hay ninguno. */
  async loadClockOffset(): Promise<StoredClockOffset | null> {
    return (await this.leer<StoredClockOffset>("datos", "reloj")) ?? null;
  }

  /**
   * El nombre de la persona, en claro, para saludarla antes de desbloquear (en
   * la identidad va cifrado con la contraseña). No sale del dispositivo.
   */
  async nombre(): Promise<string | null> {
    return (await this.leer<string>("datos", "nombre")) ?? null;
  }

  async guardaNombre(nombre: string): Promise<void> {
    await this.escribir("datos", "nombre", nombre);
  }

  /**
   * Borra **todo** lo que la app guarda en este dispositivo (derecho de
   * supresión). Cierra la conexión primero: con ella abierta, IndexedDB no deja
   * borrar la base de datos.
   */
  async borrarTodo(): Promise<void> {
    this.db.close();
    await new Promise<void>((resolver, rechazar) => {
      const peticion = indexedDB.deleteDatabase(this.db.name);
      peticion.onsuccess = () => resolver();
      peticion.onerror = () => rechazar(peticion.error);
      // Otra pestaña con la app abierta: se borrará al cerrarla.
      peticion.onblocked = () => resolver();
    });
  }

  /** Las casas que conoce este dispositivo (sus ids), en el orden en que llegaron. */
  async casasConocidas(): Promise<string[]> {
    return (await this.leer<string[]>("datos", "casas")) ?? [];
  }

  /** Apunta una casa como conocida (si ya lo estaba, no cambia nada). */
  async conoceCasa(houseId: string): Promise<void> {
    const casas = await this.casasConocidas();
    if (casas.includes(houseId)) return;
    await this.escribir("datos", "casas", [...casas, houseId]);
  }
}

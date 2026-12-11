// El almacén del dispositivo en IndexedDB: la implementación de verdad del
// `Store` del núcleo (el `MemoryStore` es el de los tests). Se comporta igual
// que él, letra por letra: los eventos de un libro se guardan enteros (no se
// añaden), las claves van por libro y época, y los pendientes de confirmar no
// se repiten.
//
// Además guarda lo que el núcleo no sabe guardar: qué casas conoce este
// dispositivo (el `Store` no sabe listar los libros, y el cliente local lleva
// ese índice solo en memoria).
import { type Event, sortEvents, type Store, type StoredIdentity } from "@core";

const NOMBRE = "cuentasdecasa";
const VERSION = 1;

/** Abre (o crea) la base de datos. */
function abrir(nombre: string): Promise<IDBDatabase> {
  return new Promise((resolver, rechazar) => {
    const peticion = indexedDB.open(nombre, VERSION);
    peticion.onupgradeneeded = () => {
      const db = peticion.result;
      // Lo que va de uno en uno: la identidad, los pendientes y las casas.
      db.createObjectStore("datos");
      // Las claves de los libros, por [libro, época].
      db.createObjectStore("claves");
      // Los eventos, por libro: el libro entero en un registro.
      db.createObjectStore("eventos");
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

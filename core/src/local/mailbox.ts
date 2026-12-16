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
// Lo que **no se entiende** (lo que llega de una versión más nueva: una foto,
// una invitación a un plan, lo que venga) **no se descarta**: se guarda **tal
// cual** en el almacén y **después** se confirma, como los paquetes. Así no se
// pierde: al actualizar la app se vuelve a leer (y lo que ahora se entiende, se
// procesa).
//
// Pero solo si **cabe** y si el almacén **funciona**: si lo guardado ya pasa del
// límite y no hay un «al día» **válido** (que es lo único que permite hacer
// sitio), o si guardar falla, el mensaje **no se guarda ni se confirma**: se
// queda en la popdata para la próxima recogida (nada se borra y nada se pierde).
//
// Los **resúmenes**: por cada libro, un paquete pequeño con las versiones de
// cada autor y dispositivo. Quien lo recibe y tiene algo que al otro le falta,
// se lo manda.
//
// Se mandan al conectarse y una vez al día, pero **también** al crear eventos
// y al guardar los que llegan: así las columnas de «hasta dónde ha llegado cada
// cambio» avanzan solas. Como mucho se manda uno por libro cada 30 s (el reloj
// es inyectado).
//
// El resumen dice **de quién es**: lleva el `deviceId` de quien lo manda, su
// nombre, la persona a la que pertenece y cuándo lo mandó (según su reloj).
// También dice **qué versión es**: la de la app y el nivel del protocolo (para
// que se sepa si quien lo manda entiende lo que se le manda).
// Quien lo recibe guarda lo último que supo de ese dispositivo (en el
// `Store`), que es lo que permite saber hasta dónde ha llegado cada cambio.
import { openPackageWithKeys, type Package, sealPackage } from "./books.ts";
import { type DeviceSummary, formatSummary, parseSummary } from "./devices.ts";
import { sameEvent, versionKey, versionsDe } from "./eventkey.ts";
import { type Event, sortEvents } from "./events.ts";
import { alDiaValido, esPaquete, foreignPasaDelLimite, recortaForeign } from "./foreign.ts";
import { type PopdataClient } from "./popdata.ts";
import { CORE_PROTOCOL } from "./registry.ts";
import { type ForeignMessage, type Store } from "./store.ts";

/** El máximo de destinatarios por popdata (el límite del protocolo). */
const DESTINATARIOS = 50;
/** El máximo de una popdata: 1 MiB. */
const TAMANO = 1_048_576;
/** Los 30 s entre resúmenes del mismo libro (el ritmo de los resúmenes). */
const TREINTA_SEGUNDOS = 30_000;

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
   * Como mucho uno por libro cada 30 s (el reloj es inyectado). Devuelve los
   * `put` que han salido (un resumen va a los destinatarios troceados de 50 en
   * 50, así que puede salir en varios).
   */
  sendSummaries(): Promise<number>;

  /**
   * Se guarda el **resumen** que llega de otro: si este tiene algo que al otro
   * le falta, se lo manda. Devuelve cuántos eventos ha mandado.
   *
   * Lo que se supo del otro dispositivo (su nombre, sus versiones y cuándo lo
   * mandó) queda guardado en el `Store`.
   */
  applySummary(summaries: Record<string, DeviceSummary>): Promise<number>;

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
  /**
   * El `deviceId` de este dispositivo (el que va en sus resúmenes).
   *
   * Sin él, el resumen no dice de qué dispositivo es (y quien lo recibe no
   * puede contarlo como un dispositivo más).
   */
  deviceId?: string;
  /** El nombre de este dispositivo (el que va en sus resúmenes). */
  deviceName?: string;
  /**
   * La versión de la **app** (la que le pasa el cliente).
   *
   * Va en los resúmenes: es lo que permite saber que «Bea tiene una versión
   * antigua». Sin ella, el resumen no la lleva (y quien lo recibe la toma
   * como la de una versión anterior a esta).
   */
  appVersion?: string;
  /** El reloj: `() => Date.now()`. */
  now?: () => number;
  /** Los libros que el buzón lleva, por nombre. */
  books?: MailboxBooks;
}): Mailbox {
  const popdata = options.popdata;
  const store = options.store;
  const personId = options.personId;
  const deviceId = options.deviceId ?? "";
  const deviceName = options.deviceName ?? "";
  /** La versión de la app (la que va en los resúmenes), si la hay. */
  const appVersion = options.appVersion;
  const reloj = options.now ?? (() => Date.now());
  const libros = options.books ?? {};
  /** Los paquetes que no ha abierto ninguna clave (a la espera de ella). */
  const pendientes: PendingPackage[] = [];
  /** Cuándo se mandó el último resumen de cada libro (si no, nunca). */
  const ultimoResumen = new Map<string, number>();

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
        // Un blob que no es base64 no se puede abrir: se guarda **tal cual**
        // (es de una versión más nueva) y **después** se confirma, para que no
        // vuelva a venir en cada recogida.
        if (await guardaElDesconocido(item.id, item.blob)) {
          await popdata.ack([item.id]);
        }
        continue;
      }
      // Un resumen nuevo ("v2|<libro>|<json>") o el viejo ("<libro>|<versiones>").
      const resumen = parseSummary(texto);
      if (resumen !== null) {
        // Un resumen no son eventos: no hay nada que guardar, solo se confirma.
        await applySummary({ [resumen.book]: resumen.resumen });
        await popdata.ack([item.id]);
        continue;
      }
      const partes = texto.split("|");
      if (esPaquete(texto)) {
        // Es un paquete: "<book>|<epoch>|<sobre>".
        const [nombre, epoca, sobre] = partes;
        const abierto = await abre(sobre, nombre);
        if (abierto === null) {
          // No lo abre ninguna clave: se guarda aparte y **sin** confirmar (por
          // si la clave llega después).
          guardaPendiente({
            id: item.id,
            book: nombre === "" ? null : nombre,
            epoch: Number(epoca),
            envelope: sobre,
          });
          continue;
        }
        const eventos = await guarda(nombre, abierto.events, [item.id]);
        nuevos += eventos;
        // El `ack` va **después** de guardar: hasta que no está guardado, la
        // popdata no se puede dar por cobrada.
        await popdata.ack([item.id]);
        await store.removePendingAck([item.id]);
        quitaPendiente(item.id);
        continue;
      }
      // Otra cosa no es nuestra: es de una versión más nueva. **No se
      // descarta**: se guarda **tal cual** (para que al actualizar la app se
      // vuelva a leer) y **después** se confirma, como los paquetes.
      if (await guardaElDesconocido(item.id, texto)) {
        await popdata.ack([item.id]);
      }
    }
    // Con eventos nuevos se manda el resumen: así los demás saben que ya
    // llegaron (y no tienen que esperar al día siguiente).
    if (nuevos > 0) await sendSummaries();
    return nuevos;
  }

  /**
   * Guarda un mensaje que **no se entiende** y dice si se ha guardado.
   *
   * - Si **no cabe** (lo guardado ya pasa del límite y no hay un «al día» **válido** que permita
   *   hacer sitio), el mensaje **no se guarda** y **no se confirma**: se queda en la popdata para la
   *   próxima recogida (cuando la app se actualice o quede sitio).
   * - Si el almacén **falla**, tampoco: lo que no se ha guardado **no** se da por recibido (se
   *   vuelve a intentar en la próxima recogida).
   *
   * En los dos casos `collect` **sigue** con el siguiente mensaje (no se rompe).
   */
  async function guardaElDesconocido(id: string, texto: string): Promise<boolean> {
    // Sin un «al día» **válido** no se puede borrar nada: lo guardado puede ser de una versión más
    // nueva (y borrarlo lo perdería para siempre). Así que, si ya no cabe, el mensaje **se queda
    // en la popdata**.
    if (
      foreignPasaDelLimite(await store.loadForeign()) &&
      !alDiaValido(await store.loadUpToDate(), reloj)
    ) {
      return false;
    }
    try {
      await store.saveForeign([{ id, text: texto, at: reloj() }]);
      await recortaForeign(store);
    } catch {
      // El almacén ha fallado: el mensaje **no** se da por recibido (se queda en la popdata).
      return false;
    }
    return true;
  }

  /** Manda el resumen de cada libro a sus miembros y a sí mismo. */
  async function sendSummaries(): Promise<number> {
    const ahora = reloj();
    let enviados = 0;
    for (const libro of Object.values(libros)) {
      // Los resúmenes van como mucho uno por libro cada 30 s.
      const anterior = ultimoResumen.get(libro.name);
      if (anterior !== undefined && ahora - anterior < TREINTA_SEGUNDOS) continue;
      // El libro se anota **antes** de mandarlo: dos envíos a la vez (por
      // ejemplo, dos cambios que llegan juntos) no pueden mandarlo dos veces.
      ultimoResumen.set(libro.name, ahora);
      const texto = formatSummary(libro.name, resumenDe(libro, ahora));
      const blob = aBase64Estandar(texto);
      try {
        for (const trozo of splitRecipients(destinatariosDe(libro.members, personId))) {
          await popdata.put(trozo, blob);
          enviados++;
        }
      } catch (error) {
        // Si no se pudo mandar, se deshace la marca (así se puede reintentar).
        ultimoResumen.delete(libro.name);
        throw error;
      }
    }
    return enviados;
  }

  /**
   * Se guarda el resumen que llega de otro: si este tiene algo que al otro le
   * falta, se lo manda.
   */
  async function applySummary(summaries: Record<string, DeviceSummary>): Promise<number> {
    let enviados = 0;
    for (const [nombre, resumen] of Object.entries(summaries)) {
      // Un libro que este buzón no tiene no se contesta: no se sabe qué
      // mandarle.
      const libro = libros[nombre];
      if (libro === undefined) continue;
      // Lo que se supo de ese dispositivo (su nombre y qué tiene) queda
      // guardado: es lo que dice hasta dónde ha llegado cada cambio.
      await guardaElDispositivo(nombre, resumen);
      const faltan = loQueFalta(libro.events, resumen.versions);
      if (faltan.length === 0) continue;
      // Se manda solo lo que le falta, en un paquete con los mismos
      // destinatarios y la misma época.
      await publish({ ...libro, events: faltan });
      enviados += faltan.length;
    }
    return enviados;
  }

  /**
   * Lo que se sabe de un dispositivo por un resumen suyo.
   *
   * Sin `device` no se sabe de qué dispositivo es (el formato viejo): eso no se
   * guarda.
   *
   * Un resumen puede llegar con **menos** información del que ya se sabía
   * (una petición, que no lleva versiones, o uno viejo que llega tarde): lo
   * que se guarda es **lo último que se sabe** de ese dispositivo, así que no
   * se pierde lo que ya se tenía.
   */
  async function guardaElDispositivo(book: string, resumen: DeviceSummary): Promise<void> {
    if (resumen.device === "") return;
    const guardado = (await store.loadDeviceStates(book)).find((fila) =>
      fila.deviceId === resumen.device
    );
    const versiones = { ...(guardado?.versions ?? {}) };
    for (const [clave, seq] of Object.entries(resumen.versions)) {
      if ((versiones[clave] ?? 0) < seq) versiones[clave] = seq;
    }
    await store.saveDeviceState(book, {
      personId: resumen.person !== "" ? resumen.person : (guardado?.personId ?? ""),
      deviceId: resumen.device,
      name: resumen.name !== "" ? resumen.name : (guardado?.name ?? ""),
      versions: versiones,
      // El nivel del protocolo: el **mayor** que se sepa de ese dispositivo. Un
      // resumen viejo (sin `proto`) que llega después de uno nuevo no lo baja
      // (igual que con las versiones).
      proto: Math.max(guardado?.proto ?? 0, resumen.proto ?? 0),
      // La última señal del dispositivo: la del resumen más reciente.
      at: Math.max(guardado?.at ?? 0, resumen.at),
      receivedAt: reloj(),
    });
  }

  /**
   * El resumen de un libro: qué tiene este dispositivo y de quién es.
   *
   * Lleva el nivel del protocolo de esta versión (para que quien lo recibe sepa
   * si este dispositivo la entiende) y la versión de la app (si la hay).
   */
  function resumenDe(book: MailboxBook, at: number): DeviceSummary {
    const resumen: DeviceSummary = {
      device: deviceId,
      person: personId,
      name: deviceName,
      at,
      versions: { ...book.versions },
      proto: CORE_PROTOCOL,
    };
    // La versión de la app solo va si la hay (si no, el resumen no la lleva:
    // es de una versión anterior a esta).
    if (appVersion !== undefined) resumen.app = appVersion;
    return resumen;
  }

  /** Pide un resumen (vacío) de un libro a sus miembros y a sí mismo. */
  async function requestSummaries(book: MailboxBook): Promise<number> {
    // El resumen va **vacío** (sin versiones): lo que se pide es que los
    // demás digan qué tienen.
    const texto = formatSummary(book.name, { ...resumenDe(book, reloj()), versions: {} });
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
   * Mete los eventos que llegan en el libro y lo guarda.
   *
   * Los eventos y lo pendiente de confirmar se guardan **juntos**, en **una
   * sola operación**: si la app se corta a mitad, no queda nada a medias.
   *
   * Devuelve cuántos han entrado de verdad (los que no estaban).
   */
  async function guarda(
    libro: string,
    entrantes: Event[],
    pendingAckIds: string[] = [],
  ): Promise<number> {
    const actuales = await store.loadEvents(libro);
    const nuevos: Event[] = [];
    for (const evento of entrantes) {
      // Un evento que ya se tiene (mismo autor, mismo dispositivo y mismo
      // `seq`) se descarta sin más: lo mismo puede llegar dos veces (o por dos
      // caminos).
      if (yaEsta(actuales, evento) || yaEsta(nuevos, evento)) continue;
      nuevos.push(evento);
    }
    if (nuevos.length === 0) {
      // No entra ningún evento nuevo, pero la popdata hay que confirmarla:
      // se guarda lo que ya había (que es lo mismo) **junto** con lo pendiente
      // de confirmar, para que la guarda siga siendo de todo o nada.
      await store.saveIncoming(libro, actuales, pendingAckIds);
      return 0;
    }
    const guardados = sortEvents([...actuales, ...nuevos]);
    await store.saveIncoming(libro, guardados, pendingAckIds);
    // El libro del buzón queda al día (sus eventos y sus versiones): lo que
    // manda en los resúmenes es lo que tiene.
    const delLibro = libros[libro];
    if (delLibro !== undefined) {
      delLibro.events = guardados;
      delLibro.versions = versionsDe(guardados);
    }
    // Y la fila del propio dispositivo (que siempre está al día).
    await guardaTuFila(libro, versionsDe(guardados));
    return nuevos.length;
  }

  /**
   * Guarda la fila del propio dispositivo: lo que tiene de cada libro.
   *
   * La fila propia está **siempre al día**: es lo que dice que este
   * dispositivo tiene el cambio.
   */
  async function guardaTuFila(book: string, versiones: Record<string, number>): Promise<void> {
    if (deviceId === "") return;
    const ahora = reloj();
    await store.saveDeviceState(book, {
      personId,
      deviceId,
      name: deviceName,
      versions: { ...versiones },
      // El nivel del protocolo de este dispositivo: el de esta versión.
      proto: CORE_PROTOCOL,
      at: ahora,
      receivedAt: ahora,
    });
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
 * Vuelve a leer los mensajes que este dispositivo **no entendía** y los que ahora entiende.
 *
 * `entiende` dice si un texto se entiende **ahora** (la persona que lo llama decide: depende de la
 * versión de la app).
 *
 * - Lo que se entiende: se devuelve (para que el que llama lo procese) y **se queda guardado**.
 * - Lo que no: se queda guardado.
 *
 * **No borra nada**: quien llama borra el mensaje **después** de procesarlo (así, si se corta a
 * mitad, el mensaje sigue guardado y no se pierde).
 *
 * Devuelve los mensajes que se entendieron (en el orden en que estaban guardados).
 */
export function rereadForeign(
  store: Store,
  entiende: (text: string) => boolean,
): Promise<ForeignMessage[]> {
  return releeLosGuardados(store, entiende);
}

/**
 * Lo que hay que hacer al releer los guardados.
 *
 * Solo **mira** lo que hay guardado: no borra nada. Los que se entendieron se
 * devuelven (es quien llama quien los borra, **después** de procesarlos) y los
 * que no se quedan guardados.
 *
 * El límite no se aplica aquí: desde C2.2 los límites **no** borran nada sin un
 * «al día» válido (y es quien guarda quien recorta).
 */
async function releeLosGuardados(
  store: Store,
  entiende: (text: string) => boolean,
): Promise<ForeignMessage[]> {
  const mensajes = await store.loadForeign();
  const entendidos: ForeignMessage[] = [];
  for (const mensaje of mensajes) {
    if (!entiende(mensaje.text)) continue;
    entendidos.push(mensaje);
  }
  return entendidos;
}

// La regla de lo que es un paquete (y de lo que es de una versión más nueva)
// vive en `foreign.ts`, que la necesita también para saber qué se descarta:
// aquí se re-exporta para que quien la importaba de aquí siga encontrándola.
export { esPaquete } from "./foreign.ts";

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

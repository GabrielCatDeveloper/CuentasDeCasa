// Las claves de los eventos: cómo se sabe que dos eventos son **el mismo** y
// qué versión tiene cada dispositivo de cada persona.
//
// Este módulo es **interno**: no sale por `core/mod.ts`. Lo usan `book.ts`,
// `mailbox.ts` y `sync.ts`, que son los que tienen que entender lo mismo (un
// suceso es el mismo en el libro, en el buzón, en el canal directo y en el
// almacén, venga por donde venga).
//
// Un evento es el mismo si coinciden `(author, device, seq)`: el `device` va
// dentro de lo firmado, así que no se puede cambiar. Y las versiones van por
// `"<author>/<device>"`: cada dispositivo de cada persona va por su cuenta.
import { type Event } from "./events.ts";

/**
 * La clave de un suceso: quién lo escribió, desde qué dispositivo y con qué
 * número de orden.
 *
 * Es lo que le dice al libro si dos sucesos son el mismo (y lo que le dice
 * que la clave está comprometida cuando no lo son).
 */
export function eventKey(evento: Event): string {
  return keyOfSeq(evento.author, evento.device, evento.seq);
}
/** La clave de un autor y un dispositivo con su `seq`: `"<autor>/<dispositivo>/<seq>"`. */
export function keyOfSeq(author: string, device: string, seq: number): string {
  return `${author}/${device}/${seq}`;
}

/**
 * La clave de las versiones: quién lo escribió y desde qué dispositivo.
 *
 * Es la clave que va en las versiones de un libro y en los resúmenes: sin el
 * dispositivo no se sabe qué ha escrito cada aparato de la misma persona.
 */
export function versionKey(evento: Event): string {
  return keyOf(evento.author, evento.device);
}

/** La clave de las versiones de un autor y un dispositivo: `"<autor>/<dispositivo>"`. */
export function keyOf(author: string, device: string): string {
  return `${author}/${device}`;
}

/**
 * Si dos eventos son **el mismo**: el mismo autor, el mismo dispositivo y el
 * mismo `seq`.
 *
 * Da `true` también si los dos eventos son **distintos** (con la misma
 * terna): eso es que alguien lo ha hecho mal o la clave está comprometida, y
 * lo decide quien lo tiene (el que ya está se queda).
 */
export function sameEvent(a: Event, b: Event): boolean {
  return eventKey(a) === eventKey(b);
}

/**
 * Si dos eventos son **el mismo suceso entero**: la misma terna **y** el mismo
 * `id`.
 *
 * El `id` va dentro de lo firmado, así que si es otro, es otro suceso (por
 * mucho que tenga la misma clave). Lo mismo que llega dos veces tiene el mismo
 * `id`: eso sí es lo mismo. Dos sucesos con la misma terna y distinto `id` son
 * la clave comprometida: el que ya estaba se queda y el otro se apunta.
 */
export function mismoSuceso(a: Event, b: Event): boolean {
  return sameEvent(a, b) && a.id === b.id;
}

/**
 * Las versiones de una lista de eventos: el **último `seq` sin huecos** de
 * cada autor y dispositivo.
 *
 * Sin huecos quiere decir que si de un dispositivo falta el `seq` 3, el 4 no
 * cuenta: quien lo tiene se creería que lo tiene todo y el hueco no se
 * llenaría nunca.
 */
export function versionsDe(eventos: Event[]): Record<string, number> {
  // Los `seq` que hay de cada autor y dispositivo.
  const porDispositivo = new Map<string, Set<number>>();
  for (const evento of eventos) {
    const clave = versionKey(evento);
    let seqs = porDispositivo.get(clave);
    if (seqs === undefined) {
      seqs = new Set<number>();
      porDispositivo.set(clave, seqs);
    }
    seqs.add(evento.seq);
  }
  const versiones: Record<string, number> = {};
  for (const [clave, seqs] of porDispositivo) {
    // El último `seq` **sin huecos**: se cuenta desde el 1 mientras siga
    // habiendo el siguiente.
    let ultimo = 0;
    while (seqs.has(ultimo + 1)) ultimo++;
    versiones[clave] = ultimo;
  }
  return versiones;
}

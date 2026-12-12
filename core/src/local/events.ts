// El evento: el cambio que alguien escribe en un libro. Cada evento lleva la
// firma de quien lo escribió, así que nadie lo puede cambiar sin que se note, y
// se ordena por `(lamport, author, id)` para que todos los dispositivos plieguen
// el mismo libro en el mismo orden y lleguen al mismo estado.
import { canonicalJson } from "./crypto.ts";
import { sign, verify } from "./identity.ts";

/** Un evento de un libro. */
export interface Event {
  /** La versión del formato: siempre 1. */
  v: 1;
  /** El id del evento (un UUID v4). */
  id: string;
  /** El libro al que pertenece: "house:…", "me:…" o "pair:…". */
  book: string;
  /** La persona que lo escribió (su `personId`). */
  author: string;
  /**
   * El dispositivo que lo escribió (su `deviceId`).
   *
   * Va **dentro de lo firmado**: es lo que distingue los sucesos de dos
   * dispositivos de la misma persona (que si no sacarían el mismo `seq`).
   */
  device: string;
  /**
   * El número de orden del autor **en este dispositivo** y en este libro:
   * 1, 2, 3… (sin huecos).
   *
   * El `seq` es por autor, dispositivo y libro: así dos dispositivos de la
   * misma persona, sin conexión, nunca chocan.
   */
  seq: number;
  /** El reloj lógico: uno más que el mayor que ha visto el autor en este libro. */
  lamport: number;
  /** Cuándo lo escribió el autor (milisegundos desde 1970). */
  at: number;
  /** Qué pasó: "member_added", "expense_created"… */
  kind: string;
  /** Los datos del suceso. */
  data: Record<string, unknown>;
  /** La firma Ed25519 del autor, en base64url sin relleno. */
  sig: string;
}

/** Un evento sin la firma: lo que se firma. */
export type UnsignedEvent = Omit<Event, "sig">;

/**
 * Devuelve el JSON canónico de un evento **sin** la firma: lo que se firma.
 * Las claves salen ordenadas y sin espacios.
 */
export function unsignedJson(event: UnsignedEvent): string {
  // La firma no se firma: se quita antes de canonizar. Se copia el evento para
  // no tocar el que se recibe.
  const sinFirma: Record<string, unknown> = { ...event };
  delete sinFirma.sig;
  return canonicalJson(sinFirma);
}

/**
 * Firma un evento con la clave Ed25519 del autor y devuelve el evento **con** `sig`.
 * No cambia ningún otro campo.
 */
export function signEvent(event: UnsignedEvent, privateKey: Uint8Array): Event {
  // Lo que se firma son los bytes UTF-8 del JSON canónico del evento sin la
  // firma: cualquiera que tenga la clave pública del autor puede comprobarlo
  // sin más que el evento.
  const mensaje = new TextEncoder().encode(unsignedJson(event));
  const sig = sign(privateKey, mensaje);
  return { ...event, sig };
}

/**
 * Comprueba la firma de un evento con la clave pública del autor.
 * Da `false` si la firma no vale. **Nunca** lanza.
 */
export function verifyEvent(event: Event, publicKey: string): boolean {
  try {
    const mensaje = new TextEncoder().encode(unsignedJson(event));
    return verify(publicKey, mensaje, event.sig);
  } catch {
    // Un evento que no se puede ni canonizar ni comprobar no vale: da `false`
    // y nunca lanza (quien lo recibe no puede saber por qué).
    return false;
  }
}

/**
 * Compara dos eventos por el orden `(lamport, author, id)`.
 * Da un número negativo si el primero va antes, `0` si son el mismo evento,
 * y un número positivo si el primero va después.
 */
export function compareEvents(a: Event, b: Event): number {
  // Primero el reloj lógico: los sucesos de un autor van en su orden.
  if (a.lamport !== b.lamport) return a.lamport - b.lamport;
  // Luego la persona: dos personas pueden escribir con el mismo reloj, y su
  // orden entre ellas no lo decide nadie (así que todos los dispositivos
  // ordenan igual).
  if (a.author !== b.author) return a.author < b.author ? -1 : 1;
  // Y si es la misma persona, por su id. Con el mismo id es el mismo evento.
  if (a.id === b.id) return 0;
  return a.id < b.id ? -1 : 1;
}

/**
 * Los eventos en el orden `(lamport, author, id)`.
 * **No** cambia el array que recibe: devuelve una copia ordenada.
 */
export function sortEvents(events: Event[]): Event[] {
  // Una copia: el array que se recibe no se toca (ni los eventos que hay en él).
  return [...events].sort(compareEvents);
}

// Los mensajes que este dispositivo **no entiende**: lo que llega de una
// versión más nueva (una foto, una invitación a un plan, lo que venga).
//
// El límite de lo que se guarda vive aquí (y **no** en el `Store`, que es un
// almacén tonto): lo comparten el buzón, el canal directo y la reread. Sin
// límite, un dispositivo que no entiende nada se llenaría el almacén de
// mensajes que no puede usar.
//
// Pero el límite **no borra nada** por su cuenta: lo que no se entiende puede
// ser de una versión más nueva, y borrarlo lo perdería para siempre. Solo se
// descarta lo que se **sabe** que no lo es: cuando la app está **al día** (y su
// «al día» vale solo para esta versión del núcleo y caduca a los siete días).
import { parseSummary } from "./devices.ts";
import { CORE_PROTOCOL } from "./registry.ts";
import { type ForeignMessage, type Store, type StoredUpToDate } from "./store.ts";

/** El máximo de mensajes guardados (1.000). */
const LIMITE_MENSAJES = 1000;

/** El máximo de bytes de los mensajes guardados (20 MiB). */
const LIMITE_BYTES = 20 * 1024 * 1024;

/** Los siete días: lo que tarda el «al día» en caducar (en milisegundos). */
const CADUCA_EL_AL_DIA = 604_800_000;

/**
 * Quita los mensajes más antiguos hasta que caben en el límite.
 *
 * **Solo** si hay un «al día» **válido**: sin él, **no borra nunca nada** (pase lo que pase con los
 * límites): lo que no se entiende puede ser de una versión más nueva y borrarlo lo perdería para
 * siempre.
 *
 * Con el «al día» válido, **primero** se descarta lo que esta versión, al día, sigue sin entender
 * (que ya no puede ser de una versión más nueva) y **después** se recorta lo que queda.
 */
export async function recortaForeign(store: Store, now?: () => number): Promise<void> {
  const reloj = now ?? (() => Date.now());
  // Sin un «al día» válido no se borra **nada**: ni por número ni por bytes.
  if (!alDiaValido(await store.loadUpToDate(), reloj)) return;
  // Primero se descarta lo que esta versión, al día, sigue sin entender: ya no
  // puede ser de una versión más nueva (no vale).
  await descartaLoQueNoEsDelFuturo(store, (texto) => entiendeAhora(texto), reloj);
  // Y después se recorta lo que queda (por número y por bytes), como siempre.
  const mensajes = await store.loadForeign();
  if (mensajes.length === 0) return;
  /** Los ids que se van (los más antiguos). */
  const fuera = new Set<string>();
  // El número: si hay más de 1.000, se van los más antiguos.
  if (mensajes.length > LIMITE_MENSAJES) {
    for (const mensaje of mensajes.slice(0, mensajes.length - LIMITE_MENSAJES)) {
      fuera.add(mensaje.id);
    }
  }
  // Y los bytes: con los que quedan, si no caben, se van también los más
  // antiguos (hasta que ya caben).
  const quedan = mensajes.filter((mensaje) => !fuera.has(mensaje.id));
  let bytes = 0;
  for (const mensaje of quedan) bytes += bytesDe(mensaje.text);
  while (bytes > LIMITE_BYTES && quedan.length > 0) {
    const masViejo = quedan.shift();
    if (masViejo === undefined) break;
    bytes -= bytesDe(masViejo.text);
    fuera.add(masViejo.id);
  }
  if (fuera.size === 0) return;
  // Se borran **todos de una vez**: más rápido y no deja nada a medias.
  await store.removeForeign([...fuera]);
}

/**
 * Descarta los mensajes guardados que **esta versión, al día, sigue sin entender**.
 *
 * Solo hace algo si hay un «al día» **válido** (del `Store`): si no lo hay, **no borra nada**
 * (lo que no se entiende puede ser de una versión más nueva).
 *
 * `entiende` dice si un texto se entiende **ahora** (la persona que lo llama decide).
 * `now` es el reloj (`() => Date.now()`): lo usa para saber si el «al día» **ha caducado**.
 *
 * Devuelve **cuántos** ha descartado.
 *
 * No lleva `async`: lo que habla con el almacén es la función de abajo, que es la que devuelve la
 * promesa.
 */
export function descartaLoQueNoEsDelFuturo(
  store: Store,
  entiende: (text: string) => boolean,
  now?: () => number,
): Promise<number> {
  return descartaLosQueNoEntiende(store, entiende, now);
}

/**
 * Lo que hace `descartaLoQueNoEsDelFuturo`: mira lo guardado, borra lo que no se
 * entiende (si hay un «al día» válido) y cuenta cuántos ha descartado.
 */
async function descartaLosQueNoEntiende(
  store: Store,
  entiende: (text: string) => boolean,
  now?: () => number,
): Promise<number> {
  const reloj = now ?? (() => Date.now());
  // Sin un «al día» válido no se descarta **nada**.
  if (!alDiaValido(await store.loadUpToDate(), reloj)) return 0;
  const mensajes = await store.loadForeign();
  // Los que esta versión, al día, sigue sin entender: ya no pueden ser de una
  // versión más nueva (no valen).
  const fuera = mensajes.filter((mensaje) => !entiende(mensaje.text));
  if (fuera.length === 0) return 0;
  // Se borran **todos de una vez** (más rápido y no deja nada a medias).
  await store.removeForeign(fuera.map((mensaje) => mensaje.id));
  // Y se cuentan: el contador del dispositivo queda guardado.
  await store.addDiscarded(fuera.length);
  return fuera.length;
}

/**
 * Si la confirmación de «al día» **vale** (si se puede decir que la app está actualizada).
 *
 * - **No** vale si **no hay** confirmación.
 * - **No** vale si su `coreProto` **no** es el `CORE_PROTOCOL` de ahora: la app se ha actualizado
 *   desde que se confirmó, así que hay que volver a comprobarlo.
 * - **No** vale si han pasado **más de 7 días** (604 800 000 ms) desde que se confirmó: ha caducado.
 *
 * `now` es el reloj (`() => Date.now()`): lo usa para mirar la caducidad.
 */
export function alDiaValido(
  confirmacion: StoredUpToDate | null,
  now?: () => number,
): boolean {
  if (confirmacion === null) return false;
  // Solo vale para **esta** versión del núcleo: si la app se ha actualizado
  // desde que se confirmó, hay que volver a comprobarlo.
  if (confirmacion.coreProto !== CORE_PROTOCOL) return false;
  const reloj = now ?? (() => Date.now());
  // Y caduca a los siete días: pasado ese tiempo sin volver a comprobarlo, ya
  // no se sabe si la app está al día.
  return reloj() - confirmacion.at <= CADUCA_EL_AL_DIA;
}

/**
 * Si los mensajes guardados **pasan del límite** (más de 1.000 mensajes, o más de 20 MiB).
 *
 * Ojo: esto **no** dice si se puede borrar: eso depende de si hay un «al día» válido (que es lo que
 * decide `recortaForeign`).
 */
export function foreignPasaDelLimite(mensajes: ForeignMessage[]): boolean {
  if (mensajes.length > LIMITE_MENSAJES) return true;
  let bytes = 0;
  for (const mensaje of mensajes) bytes += bytesDe(mensaje.text);
  return bytes > LIMITE_BYTES;
}

/**
 * Si un texto es un **paquete**: `"<libro>|<época>|<sobre>"`.
 *
 * La época tiene que ser un **número** y el sobre tiene que ser **base64url**
 * (lo que viaja en el buzón): si no, el texto **no** es un paquete (es de otra
 * versión) y se guarda como mensaje extranjero (para que no se pierda).
 *
 * El buzón y el cliente usan la misma regla: así los dos saben lo que es un
 * paquete y lo que es de una versión más nueva.
 */
export function esPaquete(texto: string): boolean {
  const partes = texto.split("|");
  if (partes.length !== 3) return false;
  // La época de un paquete es un número.
  if (!esNumero(partes[1])) return false;
  // Y el sobre es base64url (lo que viaja en el buzón).
  return deBase64Url(partes[2]) !== null;
}

/**
 * Si un texto se entiende **ahora** (en esta versión): un resumen o un paquete.
 *
 * Es la misma regla que usa `ahoraSeEntiende` en `core/src/local/client.ts`: lo que no se
 * entiende es de una versión más nueva (y no se puede borrar sin saber que la app está al día).
 */
function entiendeAhora(texto: string): boolean {
  if (parseSummary(texto) !== null) return true;
  return esPaquete(texto);
}

/** Si un texto es un número (la época de un paquete). */
function esNumero(texto: string): boolean {
  return texto.length > 0 && !Number.isNaN(Number(texto));
}

/** El texto en base64url, o `null` si no lo es. */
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

/** El tamaño de un texto en bytes (lo que ocupa en el almacén). */
function bytesDe(texto: string): number {
  return new TextEncoder().encode(texto).length;
}

// Los mensajes que este dispositivo **no entiende**: lo que llega de una
// versión más nueva (una foto, una invitación a un plan, lo que venga).
//
// El límite de lo que se guarda vive aquí (y **no** en el `Store`, que es un
// almacén tonto): lo comparten el buzón, el canal directo y la reread. Sin
// límite, un dispositivo que no entiende nada se llenaría el almacén de
// mensajes que no puede usar.
import { type Store } from "./store.ts";

/** El máximo de mensajes guardados (1.000). */
const LIMITE_MENSAJES = 1000;

/** El máximo de bytes de los mensajes guardados (20 MiB). */
const LIMITE_BYTES = 20 * 1024 * 1024;

/**
 * Quita los mensajes más antiguos hasta que caben en el límite.
 *
 * - Si hay **más de 1.000** mensajes, se van los más antiguos hasta que
 *   queden 1.000.
 * - Si los mensajes guardados suman **más de 20 MiB**, se van los más
 *   antiguos hasta que **no** lo superen.
 *
 * Las dos reglas van **juntas**: primero se mira el número y después los
 * bytes (el que sobra de las dos formas se va).
 *
 * Se borran **por mensaje**: uno entero se borra o se queda (nunca a medias).
 */
export async function recortaForeign(store: Store): Promise<void> {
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

/** El tamaño de un texto en bytes (lo que ocupa en el almacén). */
function bytesDe(texto: string): number {
  return new TextEncoder().encode(texto).length;
}

// Los mensajes que este dispositivo **no entiende**: lo que llega de una
// versión más nueva (una foto, una invitación a un plan, lo que venga).
//
// **No hay límite**: todo lo que no se entiende se guarda tal cual (así no se
// pierde: al actualizar la app se vuelve a leer). Lo que, comprobado que la
// app está al día, sigue sin entenderse **se aparta** (descartar es apartar:
// no se borra, se puede recuperar y solo se borra mucho después); lo demás
// puede ser de una versión más nueva (y apartarlo lo perdería para siempre).
//
// El «al día» vale solo para esta versión del núcleo y **no caduca**: la hora del
// dispositivo puede estar muy mal. Lo que puede quitarla son las
// **contradicciones** (un dispositivo o un libro con un protocolo más nuevo, o la
// hora del servidor yendo hacia atrás).
//
// Y confirmar el «al día» necesita **dos** lecturas, separadas **una hora de
// servidor**: la primera guarda un **candidato** y la segunda confirma. Con una
// sola lectura no se puede decir que la app esté al día (ante la duda, no se
// borra nada).
import { parseSummary } from "./devices.ts";
import { bookRequiresOf, CORE_PROTOCOL } from "./registry.ts";
import { type Store, type StoredUpToDate } from "./store.ts";

/**
 * Descarta lo que esta versión, **al día**, sigue sin entender.
 *
 * **No recorta nada** por número ni por bytes: lo que no se entiende se guarda siempre.
 *
 * Solo hace algo si hay un «al día» **válido** y **ninguna contradicción**: sin ellos, **no aparta
 * nunca nada**, porque lo que no se entiende puede ser de una versión más nueva y apartarlo lo
 * perdería para siempre.
 */
export async function recortaForeign(store: Store, now?: () => number): Promise<void> {
  // Sin un «al día» válido no se aparta **nada**.
  if (!alDiaValido(await store.loadUpToDate(), now)) return;
  // Con una contradicción tampoco (un dispositivo o un libro con un protocolo más nuevo): esta app
  // **no** puede entender lo que hay guardado, así que apartarlo lo perdería para siempre.
  if (await contradicciones(store)) return;
  // Lo que esta versión, al día, sigue sin entender ya no puede ser de una
  // versión más nueva (no vale): se aparta (y se cuenta).
  await descartaLoQueNoEsDelFuturo(store, (texto) => entiendeAhora(texto), now);
}

/**
 * Descarta los mensajes guardados que **esta versión, al día, sigue sin entender**.
 *
 * Solo hace algo si hay un «al día» **válido** (del `Store`) y **ninguna contradicción**: si no,
 * **no aparta nada** (lo que no se entiende puede ser de una versión más nueva).
 *
 * `entiende` dice si un texto se entiende **ahora** (la persona que lo llama decide).
 * `now` es el reloj (`() => Date.now()`): **no** se mira para el «al día» (que ya no caduca),
 * pero se queda en la firma para no romper a quien la llama.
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
  return apartaLosQueNoEntiende(store, entiende, now);
}

/**
 * Aparta (sin borrar) los mensajes guardados que **esta versión, al día, sigue sin entender**.
 *
 * Es lo que hace `descartaLoQueNoEsDelFuturo`: lo que no se entiende **se aparta** (se guarda en
 * apartados, con la hora del servidor de la lectura que confirmó) y **se quita de los guardados**.
 *
 * **No borra nada**: lo apartado se puede recuperar (y se borra de verdad mucho después, con otra
 * regla).
 *
 * Devuelve **cuántos** ha apartado.
 */
export async function apartaLosQueNoEntiende(
  store: Store,
  entiende: (text: string) => boolean,
  now?: () => number,
): Promise<number> {
  return await descartaLosQueNoEntiende(store, entiende, now);
}

/**
 * Lo que hace `apartaLosQueNoEntiende`: mira lo guardado, **aparta** lo que no se
 * entiende (si hay un «al día» válido y ninguna contradicción) y cuenta cuántos ha apartado.
 */
async function descartaLosQueNoEntiende(
  store: Store,
  entiende: (text: string) => boolean,
  now?: () => number,
): Promise<number> {
  const confirmacion = await store.loadUpToDate();
  // Sin un «al día» válido no se aparta **nada**.
  if (confirmacion === null) return 0;
  if (!alDiaValido(confirmacion, now)) return 0;
  // Con una contradicción tampoco: lo que no se entiende puede ser de una versión más nueva (y
  // apartarlo lo perdería para siempre).
  if (await contradicciones(store)) return 0;
  // La **hora del servidor** que lleva el apartado: la de la lectura que confirmó (la dejó así
  // `confirmaUpToDate`). Nunca la del reloj del dispositivo (que puede estar muy mal).
  const serverAt = confirmacion.at;
  const mensajes = await store.loadForeign();
  // Los que esta versión, al día, sigue sin entender: ya no pueden ser de una
  // versión más nueva (no valen).
  const fuera = mensajes.filter((mensaje) => !entiende(mensaje.text));
  if (fuera.length === 0) return 0;
  // **Primero** se guardan en apartados (con la hora del servidor de la lectura que confirmó)...
  await store.saveSetAside(
    fuera.map((mensaje) => ({
      id: mensaje.id,
      text: mensaje.text,
      at: mensaje.at,
      setAsideAt: serverAt,
    })),
  );
  // ...y **después** se quitan de los guardados: si la app se corta a mitad, el
  // mensaje está **en los dos sitios** (nunca en ninguno: no se pierde).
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
 * - **No** vale si hay una **contradicción** (un dispositivo o un libro con un protocolo más nuevo, o
 *   la hora del servidor yendo hacia atrás): mira `contradicciones`.
 *
 * **No mira el reloj del dispositivo**: la caducidad de los 7 días **ya no existe** (la hora del
 * dispositivo puede estar muy mal). Lo que decide es la **hora del servidor**.
 *
 * `now` ya **no** se usa: se queda en la firma para no romper a quien la llama, pero **no** se mira.
 */
export function alDiaValido(
  confirmacion: StoredUpToDate | null,
  now?: () => number,
): boolean {
  // El reloj del dispositivo **no** cuenta: la caducidad sale (el reloj puede estar muy mal).
  // El parámetro se queda en la firma para no romper a quien la llama.
  void now;
  if (confirmacion === null) return false;
  // Solo vale para **esta** versión del núcleo: si la app se ha actualizado
  // desde que se confirmó, hay que volver a comprobarlo.
  if (confirmacion.coreProto !== CORE_PROTOCOL) return false;
  return true;
}

/**
 * Una hora, en milisegundos (la separación que hace falta entre las dos lecturas).
 *
 * Son **horas del servidor**: nunca del reloj del dispositivo (que puede estar muy mal).
 */
export const UNA_HORA_EN_MILLISEGUNDOS = 3_600_000;

/**
 * Los **noventa días**: lo que tiene que pasar desde que un mensaje se apartó hasta que se puede
 * **borrar de verdad** (en milisegundos).
 *
 * Son **90 días de servidor**: nunca del reloj del dispositivo (que puede estar muy mal).
 */
export const NOVENTA_DIAS = 90 * 24 * 60 * 60 * 1000;

/**
 * Borra de verdad los apartados que tienen **90 días de servidor** (o más) y solo si el «al día» es
 * **válido**.
 *
 * `serverAt` es la **hora del servidor** de la lectura que acaba de confirmar (en milisegundos): la
 * única hora que se usa. **Nunca** la del reloj del dispositivo.
 *
 * Borra un apartado solo si:
 *
 * - hay un «al día» **válido** (y no hay contradicciones), y
 * - `serverAt - apartado.setAsideAt >= NOVENTA_DIAS`.
 *
 * Devuelve **cuántos** ha borrado.
 */
export async function borraLosApartadosViejos(store: Store, serverAt: number): Promise<number> {
  // Sin un «al día» válido no se borra **nada**: sin él no se sabe si lo apartado era de una
  // versión más nueva (y borrarlo lo perdería para siempre).
  if (!alDiaValido(await store.loadUpToDate())) return 0;
  // Con una contradicción tampoco (un dispositivo o un libro con un protocolo más nuevo): esta app
  // **no** puede entender lo que hay apartado, así que borrarlo lo perdería para siempre.
  if (await contradicciones(store)) return 0;
  const apartados = await store.loadSetAside();
  // Los que llevan **90 días de servidor** (o más) apartados: ya se pueden borrar de verdad.
  const viejos = apartados.filter((apartado) => serverAt - apartado.setAsideAt >= NOVENTA_DIAS);
  if (viejos.length === 0) return 0;
  await store.removeSetAside(viejos.map((apartado) => apartado.id));
  return viejos.length;
}

/**
 * Confirma (o no) que la app está **al día**, con las **dos** lecturas que hacen falta.
 *
 * - La **primera** lectura buena (la misma `version`, el mismo `proto` y el `CORE_PROTOCOL` de ahora)
 *   guarda un **candidato** con la `serverAt` de esa lectura.
 * - La **segunda** lectura buena (la misma `version`, el mismo `proto` y el `CORE_PROTOCOL` de ahora)
 *   confirma, **si** su `serverAt` es **al menos 1 hora mayor** que la del candidato.
 * - Una lectura **distinta** (otra `version` u otro `proto`): el candidato **se borra** y esta
 *   lectura **pasa** a ser el candidato nuevo.
 * - Una `serverAt` **menor** que la del candidato (el servidor va hacia atrás): el candidato **se
 *   borra** (y la confirmación, si la había).
 *
 * **No** mira el reloj del dispositivo: las dos lecturas se separan por la **hora del servidor**.
 *
 * Devuelve **`true`** si esta lectura **confirma** (y **`false`** si solo es un candidato).
 */
export async function confirmaUpToDate(
  store: Store,
  datos: { version: string; proto: number; serverAt: number },
): Promise<boolean> {
  // La última defensa: si el `proto` de la lectura no es el de esta versión, no se
  // confirma nada (y no se guarda nada). El `proto` se compara **antes** (lo decide
  // la app), pero aquí no se fía nadie.
  if (datos.proto !== CORE_PROTOCOL) return false;

  // El candidato de esta lectura: con el `CORE_PROTOCOL` de **ahora** (si la app se
  // ha actualizado desde la última lectura, hay que volver a leer).
  const nuevo = {
    version: datos.version,
    proto: datos.proto,
    coreProto: CORE_PROTOCOL,
    serverAt: datos.serverAt,
  };

  // El candidato que hay guardado (la primera de las dos lecturas).
  const candidato = await store.loadUpToDateCandidate();

  // Sin candidato: esta lectura **es** el candidato. Una sola lectura **no**
  // confirma: hacen falta dos, separadas una hora de servidor.
  if (candidato === null) {
    await store.saveUpToDateCandidate(nuevo);
    return false;
  }

  // Una lectura **distinta** (otra versión u otro `proto`): el candidato viejo no
  // vale y la confirmación vieja tampoco (lo que se sabía ya no es lo que se acaba
  // de leer): se borra lo viejo y esta lectura pasa a ser el candidato nuevo.
  if (candidato.version !== datos.version || candidato.proto !== datos.proto) {
    await store.clearUpToDateCandidate();
    await store.clearUpToDate();
    await store.saveUpToDateCandidate(nuevo);
    return false;
  }

  // La hora del servidor hacia atrás (respecto del candidato): no se sabe qué hora
  // es la buena (un servidor raro o una caché vieja): se borran el candidato y la
  // confirmación, y esta lectura pasa a ser el candidato nuevo.
  if (!serverAtEsAdelante(datos.serverAt, candidato.serverAt)) {
    await store.clearUpToDateCandidate();
    await store.clearUpToDate();
    await store.saveUpToDateCandidate(nuevo);
    return false;
  }

  // La hora del servidor hacia atrás (respecto de la confirmación): tampoco se sabe
  // qué hora es la buena: se borra la confirmación y se empieza de nuevo.
  const confirmacion = await store.loadUpToDate();
  if (confirmacion !== null && !serverAtEsAdelante(datos.serverAt, confirmacion.at)) {
    await store.clearUpToDate();
    await store.clearUpToDateCandidate();
    await store.saveUpToDateCandidate(nuevo);
    return false;
  }

  // Separada **una hora** de servidor: esta lectura **confirma**. El `at` de la
  // confirmación es la **hora del servidor** de esta lectura (nunca el reloj del
  // dispositivo: puede estar muy mal).
  if (datos.serverAt - candidato.serverAt >= UNA_HORA_EN_MILLISEGUNDOS) {
    await store.saveUpToDate({
      version: datos.version,
      proto: datos.proto,
      coreProto: CORE_PROTOCOL,
      at: datos.serverAt,
    });
    return true;
  }

  // Todavía no ha pasado una hora: el candidato **se queda** (una segunda lectura
  // demasiado pronta no confirma, pero tampoco pierde el candidato).
  return false;
}

/**
 * Si hay alguna **contradicción** que quite el «al día».
 *
 * Las contradicciones son:
 *
 * - **Un dispositivo con un protocolo más nuevo**: algún dispositivo guardado (de cualquier libro)
 *   dice usar un `proto` mayor que el de esta versión. Entonces esta app **no** puede entender lo
 *   que ese dispositivo manda: no se puede decir que esté al día.
 * - **Un libro con un protocolo más nuevo**: algún libro tiene un `book_requires` con un `proto`
 *   mayor que el de esta versión.
 * - **La hora del servidor hacia atrás**: el `serverAt` nuevo es **menor** que el que ya se sabía
 *   (un servidor raro, o una caché vieja). Entonces se **borran** el candidato y la confirmación (no
 *   se sabe qué hora es la buena).
 *
 * **No** mira el reloj del dispositivo: **ningún** plazo de esta épica depende de él.
 *
 * Devuelve **`true`** si hay **alguna** contradicción (y entonces el «al día» **no** vale).
 */
export async function contradicciones(store: Store, serverAt?: number): Promise<boolean> {
  let hayContradiccion = false;
  // Los libros del dispositivo: los que tienen eventos o claves (es lo que hay: no hay forma de
  // saber de los demás, y un libro sin eventos ni clave no tiene nada que mirar).
  for (const libro of await store.listBooks()) {
    // Un **dispositivo con un protocolo más nuevo**: esta app no puede entender lo que ese
    // dispositivo manda, así que no se puede decir que esté al día.
    const estados = await store.loadDeviceStates(libro);
    if (estados.some((estado) => estado.proto > CORE_PROTOCOL)) hayContradiccion = true;
    // Un **libro con un protocolo más nuevo**: su `book_requires` pide una versión mayor.
    const requiere = bookRequiresOf(await store.loadEvents(libro));
    if (requiere !== null && requiere.proto > CORE_PROTOCOL) hayContradiccion = true;
  }
  // La **hora del servidor hacia atrás**: el `serverAt` nuevo es menor que el que ya se sabía.
  if (serverAt !== undefined && await laHoraDelServidorVaAtras(store, serverAt)) {
    hayContradiccion = true;
    // No se sabe qué hora es la buena: se borran el candidato y la confirmación (los dos, que
    // hablaban de horas que ya no valen).
    await store.clearUpToDateCandidate();
    await store.clearUpToDate();
  }
  return hayContradiccion;
}

/**
 * Si la hora del servidor **nueva** no va hacia atrás.
 *
 * `serverAt` es la hora del servidor **nueva** (la cabecera `Date` de la respuesta).
 * `anterior` es la hora del servidor que ya se sabía (la de la confirmación o la del candidato), o
 * `null` si no se sabía ninguna.
 *
 * Es **`false`** si la nueva es **menor** que la anterior (el servidor va hacia atrás: es un servidor
 * raro o una caché vieja).
 */
export function serverAtEsAdelante(serverAt: number, anterior: number | null): boolean {
  // Sin una hora anterior no hay con qué comparar: no va hacia atrás.
  if (anterior === null) return true;
  return serverAt >= anterior;
}

/**
 * Si la hora del servidor **nueva** va hacia atrás (si es menor que la que ya se sabía).
 *
 * Se compara con las dos horas que se guardan: la del **candidato** (la de la lectura que todavía
 * no está confirmada) y la de la **confirmación** (la de hoy no la tiene: la lleva el candidato).
 */
async function laHoraDelServidorVaAtras(store: Store, serverAt: number): Promise<boolean> {
  const candidato = await store.loadUpToDateCandidate();
  if (candidato !== null && !serverAtEsAdelante(serverAt, candidato.serverAt)) return true;
  const confirmacion = await store.loadUpToDate();
  const serverAtDeLaConfirmacion = serverAtDe(confirmacion);
  if (serverAtDeLaConfirmacion === null) return false;
  return !serverAtEsAdelante(serverAt, serverAtDeLaConfirmacion);
}

/**
 * La hora del servidor de una confirmación, o `null` si no la tiene.
 *
 * La confirmación de hoy **no** guarda hora del servidor (la lleva el candidato): se lee sin
 * fiarse del tipo, para que el día que la tenga se compare también con ella.
 */
function serverAtDe(confirmacion: StoredUpToDate | null): number | null {
  if (confirmacion === null) return null;
  const serverAt = (confirmacion as { serverAt?: unknown }).serverAt;
  return typeof serverAt === "number" ? serverAt : null;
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

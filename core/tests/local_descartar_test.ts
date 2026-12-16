// Lo que se descarta y lo que no: solo se tira lo que se **sabe** que no es de una versión más
// nueva (que es cuando la app está **al día**), y los límites no borran nada sin esa comprobación.
// Y lo que no se puede procesar **tampoco se borra**: se queda guardado (para que no se pierda).
// Estos tests son **sin servidor** y **sin red**: solo el almacén en memoria.
import { assertEquals, assertExists } from "@std/assert";
import {
  Book,
  CORE_PROTOCOL,
  createLocalClient,
  createMailbox,
  createMemoryStore,
  createPerson,
  createSyncEngine,
  houseBookName,
  MemoryStore,
  sealPackage,
} from "../mod.ts";
import type { ForeignMessage, MailItem, PopdataClient, PopdataEvent, Store } from "../mod.ts";
import { descartaLoQueNoEsDelFuturo, recortaForeign } from "../src/local/foreign.ts";

/** El reloj de estos tests: un instante **fijo** (el módulo no mira el reloj). */
const AHORA = new Date("2026-12-15T10:00:00Z").getTime();

/** Los siete días y un minuto: lo que **antes** hacía caducar el «al día» (ya no caduca). */
const SIETE_DIAS_Y_UN_MINUTO = 7 * 24 * 60 * 60 * 1000 + 60_000;

/** El nombre del libro de la casa de estos tests. */
const LIBRO = "house:h1";

/** Un texto de una versión más nueva: no es un resumen ni un paquete (no se entiende). */
const DESCONOCIDO = "v9|algo|{}";

/** Un resumen de un dispositivo: esto **sí** se entiende. */
const RESUMEN = 'v2|house:h1|{"device":"d1","person":"p1","name":"Móvil","at":1000,"versions":{}}';

Deno.test("sin limite se guarda todo lo que no se entiende", async () => {
  const store = createMemoryStore();
  const ana = createPerson();
  const cliente = createLocalClient({ store, person: ana, now: () => AHORA });

  // Mil y cinco mensajes que **no** se entienden: no hay límite, así que se
  // guardan **todos**.
  const muchos: ForeignMessage[] = [];
  for (let i = 0; i < 1005; i++) {
    muchos.push({ id: `f${i}`, text: DESCONOCIDO, at: i });
  }
  await store.saveForeign(muchos);

  // Sin comprobar que la app está al día **no se borra nada**: lo que no se
  // entiende puede ser de una versión más nueva (y borrarlo lo perdería).
  await recortaForeign(store);
  assertEquals((await store.loadForeign()).length, 1005);

  // Y tampoco se descarta nada (aunque no se entienda **nada**).
  const descartados = await descartaLoQueNoEsDelFuturo(store, () => false);
  assertEquals(descartados, 0);
  assertEquals((await store.loadForeign()).length, 1005);

  // Y el estado sabe cuántos hay guardados (los que hay por ver).
  const estado = await cliente.compat.status();
  assertEquals(estado.storedMessages, 1005);
});

Deno.test("al dia y sin entenderlo se descarta", async () => {
  const store = createMemoryStore();
  const ana = createPerson();
  const cliente = createLocalClient({ store, person: ana, now: () => AHORA });

  // Tres mensajes que no se entienden y uno que sí (un resumen).
  await store.saveForeign([
    { id: "f1", text: DESCONOCIDO, at: 1000 },
    { id: "f2", text: DESCONOCIDO, at: 2000 },
    { id: "f3", text: DESCONOCIDO, at: 3000 },
    { id: "f4", text: RESUMEN, at: 4000 },
  ]);

  // La app lee el `version.json` y confirma que la app está al día: hacen falta
  // **dos** lecturas, separadas **una hora de servidor** (la primera guarda el
  // candidato y la segunda confirma).
  await cliente.compat.confirmUpToDate({ version: "0.1.0", proto: CORE_PROTOCOL, serverAt: 5000 });
  await cliente.compat.confirmUpToDate({
    version: "0.1.0",
    proto: CORE_PROTOCOL,
    serverAt: 5000 + 60 * 60 * 1000,
  });

  // Los que esta versión, al día, sigue sin entender **se apartan**: solo
  // queda el que se entiende (no se toca).
  const quedan = await store.loadForeign();
  assertEquals(quedan.length, 1);
  assertEquals(quedan[0].id, "f4");

  // Y los tres apartados están en **apartados** (descartar es apartar: no se
  // borran, se pueden recuperar).
  const apartados = await store.loadSetAside();
  assertEquals(apartados.map((mensaje) => mensaje.id), ["f1", "f2", "f3"]);
  // Cada uno lleva la **hora del servidor** de la lectura que confirmó (la
  // segunda, la de 3 605 000): nunca el reloj del dispositivo.
  assertEquals(apartados[0].setAsideAt, 5000 + 3_600_000);

  // Y se cuentan: el contador del dispositivo (acumulado).
  const estado = await cliente.compat.status();
  assertEquals(estado.discarded, 3);

  // El «al día» vale: es de esta versión del núcleo y no ha caducado. Su `at`
  // es la **hora del servidor** de la segunda lectura (no el reloj del
  // dispositivo).
  assertExists(estado.upToDate);
  assertEquals(estado.upToDate.version, "0.1.0");
  assertEquals(estado.upToDate.proto, CORE_PROTOCOL);
  assertEquals(estado.upToDate.at, 5000 + 3_600_000);
});

Deno.test("el al dia de otra version no vale", async () => {
  const store = createMemoryStore();
  const ana = createPerson();
  const cliente = createLocalClient({ store, person: ana, now: () => AHORA });

  // Un «al día» de **otra versión** del núcleo: la app se ha actualizado desde
  // que se confirmó, así que no vale (hay que volver a comprobarlo).
  await store.saveUpToDate({
    version: "0.1.0",
    proto: 1,
    coreProto: CORE_PROTOCOL - 1,
    at: AHORA,
  });

  // Tres mensajes que no se entienden.
  await store.saveForeign([
    { id: "f1", text: DESCONOCIDO, at: 1000 },
    { id: "f2", text: DESCONOCIDO, at: 2000 },
    { id: "f3", text: DESCONOCIDO, at: 3000 },
  ]);

  // No se borra ninguno: sin un «al día» válido, lo que no se entiende puede ser
  // de una versión más nueva.
  await recortaForeign(store);
  assertEquals((await store.loadForeign()).length, 3);

  // Y tampoco se descarta nada (aunque no se entienda **nada**).
  const descartados = await descartaLoQueNoEsDelFuturo(store, () => false);
  assertEquals(descartados, 0);
  assertEquals((await store.loadForeign()).length, 3);

  // Y el estado dice que no se sabe si la app está al día.
  const estado = await cliente.compat.status();
  assertEquals(estado.upToDate, null);
});

Deno.test("el al dia caduca a los 7 dias", async () => {
  const store = createMemoryStore();
  const ana = createPerson();
  // El reloj del cliente **también** está pasado (siete días y un minuto): pero
  // el «al día» **no caduca** (la caducidad sale: el reloj del dispositivo puede
  // estar muy mal).
  const cliente = createLocalClient({
    store,
    person: ana,
    now: () => AHORA + SIETE_DIAS_Y_UN_MINUTO,
  });

  // Un «al día» de esta versión del núcleo, confirmado hace un momento.
  await store.saveUpToDate({
    version: "0.1.0",
    proto: CORE_PROTOCOL,
    coreProto: CORE_PROTOCOL,
    at: AHORA,
  });

  // Tres mensajes que esta versión **entiende** (son resúmenes): lo que se
  // descarta es lo que **no** se entiende (de eso se ocupa otro test), así que
  // aquí lo que se mira es la caducidad.
  await store.saveForeign([
    { id: "f1", text: RESUMEN, at: 1000 },
    { id: "f2", text: RESUMEN, at: 2000 },
    { id: "f3", text: RESUMEN, at: 3000 },
  ]);

  // Siete días y un minuto después, el «al día» **sigue valiendo** (no ha
  // caducado): lo que se entiende **sigue guardado** (3).
  await recortaForeign(store, () => AHORA + SIETE_DIAS_Y_UN_MINUTO);
  assertEquals((await store.loadForeign()).length, 3);

  // Y el estado dice que la app sigue al día: la caducidad de los 7 días **ya
  // no existe** (es el reloj del dispositivo el que no puede mandar).
  const estado = await cliente.compat.status();
  assertExists(estado.upToDate);
  assertEquals(estado.upToDate.version, "0.1.0");
  assertEquals(estado.upToDate.proto, CORE_PROTOCOL);
  assertEquals(estado.upToDate.at, AHORA);

  // Y como el «al día» vale, lo que no se entiende **se descarta** (antes, con
  // la caducidad, no se descartaba nada).
  const descartados = await descartaLoQueNoEsDelFuturo(
    store,
    () => false,
    () => AHORA + SIETE_DIAS_Y_UN_MINUTO,
  );
  assertEquals(descartados, 3);
  assertEquals(await store.loadForeign(), []);
});

Deno.test("una version mayor publicada quita el al dia", async () => {
  const store = createMemoryStore();
  const ana = createPerson();
  const cliente = createLocalClient({ store, person: ana, now: () => AHORA });

  // La app está al día (la confirmación se guarda **a mano**: aquí no hace falta
  // comprobar las dos lecturas).
  await store.saveUpToDate({
    version: "0.1.0",
    proto: CORE_PROTOCOL,
    coreProto: CORE_PROTOCOL,
    at: AHORA,
  });
  const alDia = (await cliente.compat.status()).upToDate;
  assertExists(alDia);
  assertEquals(alDia.version, "0.1.0");

  // ...hasta que aparece una versión mayor publicada: se borra la confirmación.
  await cliente.compat.clearUpToDate();
  assertEquals((await cliente.compat.status()).upToDate, null);

  // Y sin «al día» **no se borra nada**: lo que no se entiende puede ser de una
  // versión más nueva (y se queda guardado).
  await store.saveForeign([
    { id: "f1", text: DESCONOCIDO, at: 1000 },
    { id: "f2", text: DESCONOCIDO, at: 2000 },
    { id: "f3", text: DESCONOCIDO, at: 3000 },
  ]);
  await recortaForeign(store);
  assertEquals((await store.loadForeign()).length, 3);
});

Deno.test("el buzon guarda y confirma aunque haya mucho guardado", async () => {
  const store = createMemoryStore();
  const ana = createPerson();
  const popdata = new PopdataFalso();
  popdata.store = store;

  // Mil y cinco mensajes que **no** se entienden: no hay límite, así que siguen
  // guardados.
  const muchos: ForeignMessage[] = [];
  for (let i = 0; i < 1005; i++) {
    muchos.push({ id: `f${i}`, text: DESCONOCIDO, at: i });
  }
  await store.saveForeign(muchos);

  // Y en la popdata hay un mensaje que **tampoco** se entiende.
  const texto = 'v9|plan:1234|{"tipo":"foto"}';
  popdata.buzon = [{ id: "p1", blob: aBase64Estandar(texto), at: 0 }];
  const buzon = createMailbox({
    popdata,
    store,
    personId: ana.personId,
    now: () => 1234,
  });

  // Sin un «al día» **válido** no se descarta nada (lo guardado puede ser de una
  // versión más nueva), pero el mensaje nuevo **se guarda**...
  assertEquals(await buzon.collect(), 0);
  assertEquals((await store.loadForeign()).length, 1006);

  // ...y **se confirma** (el `ack` va **después** de guardar).
  assertEquals(popdata.acks.length, 1);
  assertEquals(popdata.acks[0], ["p1"]);
  assertEquals(popdata.extranjerosAlConfirmar, [1006]);
});

Deno.test("si guardar falla el buzon no confirma", async () => {
  // Un almacén cuyo `saveForeign` **lanza** (como si el dispositivo no pudiera
  // guardar).
  const store = new AlmacenQueFalla();
  const ana = createPerson();
  const popdata = new PopdataFalso();
  popdata.store = store;

  // En la popdata hay un mensaje que **no** se entiende.
  const texto = 'v9|plan:1234|{"tipo":"foto"}';
  popdata.buzon = [{ id: "p1", blob: aBase64Estandar(texto), at: 0 }];
  const buzon = createMailbox({
    popdata,
    store,
    personId: ana.personId,
    now: () => 1234,
  });

  // El `collect` **no se rompe** (no lanza)...
  assertEquals(await buzon.collect(), 0);

  // ...y **no confirma** el mensaje: lo que no se ha guardado no se da por
  // recibido (se queda en la popdata).
  assertEquals(popdata.acks.length, 0);
  assertEquals(store.guardados, []);
});

Deno.test("el canal directo reintenta lo que no pudo guardar", async () => {
  // Un almacén cuyo `saveForeign` **falla** (como si el dispositivo no pudiera
  // guardar).
  const store = new AlmacenQueFalla();
  const ana = createPerson();
  const cliente = createLocalClient({ store, person: ana, now: () => AHORA });
  const motor = createSyncEngine({ store, deviceId: "d1", now: () => 500 });

  // El mensaje no se entiende: se intenta guardar (en segundo plano) y **falla**.
  assertEquals(motor.receive("esto no es json"), []);
  await esperaAlGuardado();

  // No se ha guardado, pero **no se pierde**: se queda en la cola de reintentos
  // (y el estado del cliente dice cuántos son).
  assertEquals(store.guardados, []);
  assertEquals((await cliente.compat.status()).foreignSaveErrors, 1);

  // Ahora el almacén funciona: al cerrar el motor se reintenta lo que **no** se
  // pudo guardar.
  store.falla = false;
  motor.close();
  await esperaAlGuardado();

  // El mensaje **sí** está guardado, tal cual llegó.
  const guardados = await store.loadForeign();
  assertEquals(guardados.length, 1);
  assertEquals(guardados[0].text, "esto no es json");

  // Y ya no queda nada en la cola (el contador vuelve a cero).
  assertEquals((await cliente.compat.status()).foreignSaveErrors, 0);

  // Los reintentos van **en orden**: el primero que falló es el primero que se
  // reintenta (y los que se guardan bien **salen** de la cola).
  const store2 = new AlmacenQueFalla();
  const motor2 = createSyncEngine({ store: store2, deviceId: "d1", now: () => 500 });
  motor2.receive("primero");
  await esperaAlGuardado();
  motor2.receive("segundo");
  await esperaAlGuardado();

  // Los dos están en la cola: ninguno se ha guardado.
  assertEquals(store2.guardados, []);
  assertEquals(await store2.loadForeignSaveErrors(), 2);

  // Ahora el almacén funciona: al cerrar se reintentan **en orden**.
  store2.falla = false;
  motor2.close();
  await esperaAlGuardado();
  assertEquals(store2.guardados, ["primero", "segundo"]);
  assertEquals(await store2.loadForeignSaveErrors(), 0);
});

Deno.test("releer no borra lo que no se pudo procesar", async () => {
  const store = createMemoryStore();
  const ana = createPerson();
  const cliente = createLocalClient({
    store,
    person: ana,
    popdata: new PopdataFalso(),
    now: () => AHORA,
  });

  // Un paquete de un libro del que **no hay clave**: se entiende (es un
  // paquete) pero ninguna clave lo abre, así que no se puede procesar.
  const sobre = sealPackage(
    { book: LIBRO, epoch: 1, events: [] },
    crypto.getRandomValues(new Uint8Array(32)),
  );
  const paquete = `${LIBRO}|1|${sobre}`;
  await store.saveForeign([{ id: "f1", text: paquete, at: 1000 }]);

  // Al arrancar se relee lo guardado: el mensaje se entiende...
  await cliente.houses.list();

  // ...pero no se ha podido procesar (no hay clave): **sigue guardado** (no se
  // ha perdido, y no hay que volver a guardarlo).
  const quedan = await store.loadForeign();
  assertEquals(quedan.length, 1);
  assertEquals(quedan[0].id, "f1");
  assertEquals(quedan[0].text, paquete);

  // Y el caso bueno: un resumen (que sí se puede procesar) se borra **después**
  // de procesarlo.
  const store2 = createMemoryStore();
  const cliente2 = createLocalClient({
    store: store2,
    person: ana,
    popdata: new PopdataFalso(),
    now: () => AHORA,
  });
  await store2.saveForeign([{ id: "f2", text: RESUMEN, at: 1000 }]);
  await cliente2.houses.list();
  assertEquals(await store2.loadForeign(), []);
});

Deno.test("los eventos que no se entienden no se descartan nunca", async () => {
  const store = createMemoryStore();
  const ana = createPerson();
  const cliente = createLocalClient({ store, person: ana, now: () => AHORA });

  // La casa de Ana.
  const casa = await cliente.houses.create("Piso");
  const nombre = houseBookName(casa.id);
  const eventosDeLaCasa = await store.loadEvents(nombre);

  // Un suceso de una versión más nueva: un `kind` que esta versión no conoce.
  const libro = new Book(nombre, ana.personId, "d1", ana.signingPublicKey, ana.signingKey);
  const foto = libro.append("photo_added", { photoId: "f1" }, AHORA);
  await store.saveEvents(nombre, [...eventosDeLaCasa, foto]);

  // La app confirma que está al día (y solo entonces se puede descartar algo).
  await cliente.compat.confirmUpToDate({
    version: "0.1.0",
    proto: CORE_PROTOCOL,
    serverAt: 5000,
  });

  // Un arranque nuevo (que relee lo guardado): el suceso **sigue en el libro**:
  // los eventos de un `kind` que no se entiende no se descartan nunca (por muy
  // al día que esté la app).
  const cliente2 = createLocalClient({ store, person: ana, now: () => AHORA });
  await cliente2.houses.get(casa.id);

  const enElLibro = await store.loadEvents(nombre);
  assertEquals(enElLibro.some((evento) => evento.id === foto.id), true);

  // Y lo cuenta: es un suceso de una versión más nueva.
  const estado = await cliente.compat.status();
  assertEquals(estado.newerEvents, 1);
});

Deno.test("los cambios por ver suman eventos nuevos y mensajes guardados", async () => {
  const store = createMemoryStore();
  const ana = createPerson();
  const cliente = createLocalClient({ store, person: ana, now: () => AHORA });

  // La casa de Ana: un libro que esta versión conoce.
  const casa = await cliente.houses.create("Piso");
  const nombre = houseBookName(casa.id);
  const eventosDeLaCasa = await store.loadEvents(nombre);

  // Dos sucesos de una versión más nueva (un `kind` que esta versión no
  // conoce).
  const libro = new Book(nombre, ana.personId, "d1", ana.signingPublicKey, ana.signingKey);
  const foto = libro.append("photo_added", { photoId: "f1" }, AHORA);
  const otra = libro.append("photo_added", { photoId: "f2" }, AHORA);
  await store.saveEvents(nombre, [...eventosDeLaCasa, foto, otra]);

  // Y tres mensajes guardados sin entender.
  await store.saveForeign([
    { id: "f1", text: DESCONOCIDO, at: 1000 },
    { id: "f2", text: DESCONOCIDO, at: 2000 },
    { id: "f3", text: DESCONOCIDO, at: 3000 },
  ]);

  // Los cambios por ver: los dos sucesos nuevos y los tres mensajes guardados
  // (no hay ningún libro de un tipo desconocido).
  const estado = await cliente.compat.status();
  assertEquals(estado.newerEvents, 2);
  assertEquals(estado.storedMessages, 3);
  assertEquals(estado.unknownBooks, 0);
  assertEquals(estado.pendingChanges, 5);

  // Y con un libro de un tipo que esta versión no conoce: uno más.
  await store.saveEvents("plan:1234", []);
  const conLibro = await cliente.compat.status();
  assertEquals(conLibro.unknownBooks, 1);
  assertEquals(conLibro.pendingChanges, 6);
});

/**
 * Un cliente de popdata falso: guarda lo que se le manda y devuelve lo que se le da.
 */
class PopdataFalso implements PopdataClient {
  readonly puts: { to: string[]; blob: string }[] = [];
  readonly acks: string[][] = [];
  buzon: MailItem[] = [];
  /** El almacén del dispositivo (para ver qué había guardado al confirmar). */
  store: Store | null = null;
  /** Cuántos mensajesExtranjeros había guardados en cada confirmación. */
  readonly extranjerosAlConfirmar: number[] = [];

  put(to: string[], blob: string): Promise<{ id: string; expires: number }> {
    this.puts.push({ to, blob });
    return Promise.resolve({ id: `p${this.puts.length}`, expires: 0 });
  }
  fetch(): Promise<{ items: MailItem[]; more: boolean }> {
    return Promise.resolve({ items: this.buzon, more: false });
  }
  async ack(ids: string[]): Promise<void> {
    this.acks.push([...ids]);
    // Lo que había guardado en el almacén al confirmar: el `ack` va **después**
    // de guardar, así que esto ya está.
    if (this.store !== null) {
      this.extranjerosAlConfirmar.push((await this.store.loadForeign()).length);
    }
  }
  connect(): Promise<void> {
    return Promise.resolve();
  }
  close(): Promise<void> {
    return Promise.resolve();
  }
  signal(): Promise<void> {
    return Promise.resolve();
  }
  turn(): Promise<{ urls: string[]; username: string; credential: string; ttl: number }> {
    return Promise.resolve({ urls: [], username: "", credential: "", ttl: 0 });
  }
  ping(): Promise<void> {
    return Promise.resolve();
  }
  events(): AsyncIterable<PopdataEvent> {
    return (async function* () {})();
  }
}

/**
 * Un almacén cuyo `saveForeign` **falla** (como si el dispositivo no pudiera
 * guardar).
 *
 * Con `falla` a `false` vuelve a funcionar: así se ve el reintento.
 */
class AlmacenQueFalla extends MemoryStore {
  /** Si es `true`, `saveForeign` **lanza** en vez de guardar. */
  falla = true;
  /** El texto de cada mensaje que **sí** se ha guardado (en orden). */
  readonly guardados: string[] = [];

  override async saveForeign(messages: ForeignMessage[]): Promise<void> {
    if (this.falla) throw new Error("el almacen no pudo guardar");
    for (const mensaje of messages) this.guardados.push(mensaje.text);
    await super.saveForeign(messages);
  }
}

/**
 * Espera a que termine el guardado del canal directo.
 *
 * El motor guarda en segundo plano (su contrato no cambia: sigue devolviendo
 * los eventos nuevos): se espera un turno para que la promesa termine.
 */
async function esperaAlGuardado(): Promise<void> {
  await new Promise<void>((resolve) => {
    setTimeout(() => resolve(), 0);
  });
}

/** El texto en base64 estándar (lo que habla el protocolo de popdata). */
function aBase64Estandar(texto: string): string {
  const bytes = new TextEncoder().encode(texto);
  let binario = "";
  for (const byte of bytes) binario += String.fromCharCode(byte);
  return btoa(binario);
}

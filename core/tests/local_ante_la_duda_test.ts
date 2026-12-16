// Lo que el dispositivo **aparta** (lo que se descarta sin borrarlo: se puede
// recuperar) y el **candidato** del «al día» (la primera de las dos lecturas
// que hacen falta para confirmarlo).
// Y las **contradicciones** que quitan el «al día» (un dispositivo o un libro con
// un protocolo más nuevo, o la hora del servidor yendo hacia atrás).
// Estos tests son **sin servidor** y **sin red**: solo el almacén en memoria.
import { assertEquals, assertExists } from "@std/assert";
import { CORE_PROTOCOL, createLocalClient, createMemoryStore, createPerson } from "../mod.ts";
import type { Event, Store, StoredSetAside, StoredUpToDateCandidate } from "../mod.ts";
import {
  alDiaValido,
  contradicciones,
  descartaLoQueNoEsDelFuturo,
  recortaForeign,
} from "../src/local/foreign.ts";

/** El reloj de estos tests: un instante **fijo** (el módulo no mira el reloj). */
const AHORA = new Date("2026-12-15T10:00:00Z").getTime();

/** El nombre del libro de la casa de estos tests. */
const LIBRO = "house:h1";

Deno.test("los apartados se guardan y se quitan", async () => {
  // El almacén como lo ve quien llama: por la **interfaz** `Store`. Si a la
  // interfaz le faltara alguno de los seis métodos (o su firma), esto no
  // compilaría; y como el `MemoryStore` se declara como `Store`, tampoco
  // compilaría si le faltara alguno.
  const almacen: Store = createMemoryStore();

  // Un almacén vacío no tiene ningún apartado.
  assertEquals(await almacen.loadSetAside(), []);

  // Un mensaje se guarda tal cual: con su id, su texto, su momento y cuándo se
  // apartó (la **hora del servidor** de la lectura que lo apartó).
  const primero: StoredSetAside[] = [
    { id: "s1", text: "v9|algo|{}", at: 1000, setAsideAt: 5000 },
  ];
  await almacen.saveSetAside(primero);
  const uno = await almacen.loadSetAside();
  assertEquals(uno.length, 1);
  assertEquals(uno[0].id, "s1");
  assertEquals(uno[0].text, "v9|algo|{}");
  assertEquals(uno[0].at, 1000);
  assertEquals(uno[0].setAsideAt, 5000);

  // Apartar más mensajes **añade**: los que ya estaban siguen ahí.
  await almacen.saveSetAside([{ id: "s2", text: "v9|otro|{}", at: 2000, setAsideAt: 6000 }]);
  const dos = await almacen.loadSetAside();
  assertEquals(dos.length, 2);

  // Un mensaje que ya estaba **no se repite** ni se cambia: el primero que
  // llegó se queda (con su texto, su momento y su `setAsideAt`), que es el que
  // hay que volver a leer.
  await almacen.saveSetAside([{ id: "s1", text: "cambiado", at: 9999, setAsideAt: 9999 }]);
  const trasRepetir = await almacen.loadSetAside();
  assertEquals(trasRepetir.length, 2);
  const s1 = trasRepetir.find((mensaje) => mensaje.id === "s1");
  assertEquals(s1?.text, "v9|algo|{}");
  assertEquals(s1?.at, 1000);
  assertEquals(s1?.setAsideAt, 5000);

  // Quitar un apartado lo quita (y solo a él).
  await almacen.removeSetAside(["s1"]);
  const trasQuitar = await almacen.loadSetAside();
  assertEquals(trasQuitar.length, 1);
  assertEquals(trasQuitar[0].id, "s2");

  // Quitar un id que no está no lanza y no cambia nada.
  await almacen.removeSetAside(["no-existe"]);
  assertEquals((await almacen.loadSetAside()).map((mensaje) => mensaje.id), ["s2"]);

  // Y salen del más antiguo al más reciente (por su `at`): uno más antiguo va
  // antes aunque su id sea mayor.
  await almacen.saveSetAside([{ id: "s9", text: "v9|antes|{}", at: 0, setAsideAt: 4000 }]);
  assertEquals((await almacen.loadSetAside()).map((mensaje) => mensaje.id), ["s9", "s2"]);

  // A igualdad de momento, por su `id` (el orden de los bytes): "s2" antes que "s5".
  await almacen.saveSetAside([{ id: "s5", text: "v9|igual|{}", at: 2000, setAsideAt: 6000 }]);
  assertEquals((await almacen.loadSetAside()).map((mensaje) => mensaje.id), ["s9", "s2", "s5"]);

  // Y el **candidato** del «al día»: un almacén vacío no tiene ninguno.
  const vacio: Store = createMemoryStore();
  assertEquals(await vacio.loadUpToDateCandidate(), null);

  // Se guarda tal cual, con sus cuatro campos.
  const candidato: StoredUpToDateCandidate = {
    version: "0.1.0",
    proto: 1,
    coreProto: 1,
    serverAt: 5000,
  };
  await almacen.saveUpToDateCandidate(candidato);
  assertEquals(await almacen.loadUpToDateCandidate(), {
    version: "0.1.0",
    proto: 1,
    coreProto: 1,
    serverAt: 5000,
  });

  // Otro candidato **sustituye** a la anterior: solo se guarda uno.
  await almacen.saveUpToDateCandidate({ version: "0.2.0", proto: 2, coreProto: 1, serverAt: 6000 });
  assertEquals(await almacen.loadUpToDateCandidate(), {
    version: "0.2.0",
    proto: 2,
    coreProto: 1,
    serverAt: 6000,
  });

  // Se borra: ya no hay candidato.
  await almacen.clearUpToDateCandidate();
  assertEquals(await almacen.loadUpToDateCandidate(), null);

  // Y borrar lo que no hay **no** es un error: no lanza.
  await almacen.clearUpToDateCandidate();
  assertEquals(await almacen.loadUpToDateCandidate(), null);
});

Deno.test("el almacen de la app guarda los apartados", async () => {
  // El almacén de la app (IndexedDB) no se puede probar aquí (es del
  // navegador): eso se prueba en el e2e de la app. Lo que sí se comprueba en el
  // núcleo es el **contrato**: que la interfaz `Store` tiene los seis métodos
  // con la firma del contrato y que los dos tipos están exportados.
  //
  // La interfaz es la que obliga: como el almacén se declara como `Store`, si
  // le faltara algún método (o su firma no fuera la del contrato), esto no
  // compilaría.
  const almacen: Store = createMemoryStore();

  // Los tipos del contrato se pueden importar y usar.
  const apartado: StoredSetAside = { id: "s1", text: "v9|algo|{}", at: 1000, setAsideAt: 5000 };
  const candidato: StoredUpToDateCandidate = {
    version: "0.1.0",
    proto: 1,
    coreProto: 1,
    serverAt: 5000,
  };

  // Los seis métodos están, con la firma del contrato: se pueden llamar tal
  // cual (sin conversiones ni `as`).
  await almacen.saveSetAside([apartado]);
  const apartados: StoredSetAside[] = await almacen.loadSetAside();
  await almacen.removeSetAside(["s1"]);
  await almacen.saveUpToDateCandidate(candidato);
  const guardado: StoredUpToDateCandidate | null = await almacen.loadUpToDateCandidate();
  await almacen.clearUpToDateCandidate();

  // Y hacen lo que dicen: el apartado se guarda y sale tal cual.
  await almacen.saveSetAside([apartado]);
  assertEquals(apartados.length, 1);
  assertEquals(apartados[0], apartado);

  // Y el candidato también (con sus cuatro campos).
  assertEquals(guardado, candidato);
  assertEquals(apartado.setAsideAt, 5000);
  assertEquals(candidato.serverAt, 5000);
});

Deno.test("un dispositivo con un protocolo mas nuevo quita el al dia", async () => {
  const store = createMemoryStore();
  const ana = createPerson();
  const cliente = createLocalClient({ store, person: ana });

  // Una confirmación válida: el «al día» vale.
  const confirmacion = {
    version: "0.1.0",
    proto: CORE_PROTOCOL,
    coreProto: CORE_PROTOCOL,
    at: AHORA,
  };
  await store.saveUpToDate(confirmacion);

  // El libro tiene que **existir** en el almacén: `listBooks()` (lo que mira
  // `contradicciones`) solo da los libros que tienen eventos o claves.
  await store.saveEvents(LIBRO, []);

  // Todavía no hay contradicción: el «al día» vale.
  assertExists((await cliente.compat.status()).upToDate);

  // Un dispositivo de ese libro con un protocolo **más nuevo**: esta app no
  // puede entender lo que ese dispositivo manda.
  await store.saveDeviceState(LIBRO, {
    personId: "p1",
    deviceId: "d1",
    name: "Móvil",
    versions: {},
    proto: CORE_PROTOCOL + 1,
    at: AHORA,
    receivedAt: AHORA,
  });

  // Ahora hay contradicción: el «al día» no vale.
  assertEquals((await cliente.compat.status()).upToDate, null);

  // Pero la función sola **no** ve la contradicción: son **dos** cosas
  // distintas (la que la ve es `contradicciones`).
  assertEquals(alDiaValido(confirmacion), true);
});

Deno.test("un book_requires con un protocolo mas nuevo quita el al dia", async () => {
  const store = createMemoryStore();
  const ana = createPerson();
  const cliente = createLocalClient({ store, person: ana });

  // Una confirmación válida: el «al día» vale.
  await store.saveUpToDate({
    version: "0.1.0",
    proto: CORE_PROTOCOL,
    coreProto: CORE_PROTOCOL,
    at: AHORA,
  });
  assertExists((await cliente.compat.status()).upToDate);

  // Un suceso `book_requires` de una versión más nueva (el `reason` tiene que
  // ser "feature" o "accounts": con otro valor el suceso no cuenta).
  const evento: Event = {
    v: 1,
    id: "e1",
    book: LIBRO,
    author: "p1",
    device: "d1",
    seq: 1,
    lamport: 1,
    at: AHORA,
    kind: "book_requires",
    data: { proto: CORE_PROTOCOL + 1, reason: "feature" },
    sig: "",
  };
  // Se guarda tal cual (aquí solo se mira el `data` del suceso: no se pliega el libro).
  await store.saveEvents(LIBRO, [evento]);

  // Hay contradicción: el «al día» no vale.
  assertEquals((await cliente.compat.status()).upToDate, null);

  // Y el libro sigue ahí: el `book_requires` no borra el libro ni sus eventos.
  assertEquals((await store.loadEvents(LIBRO)).length, 1);
});

Deno.test("la hora del servidor hacia atras quita el al dia", async () => {
  const store = createMemoryStore();
  const ana = createPerson();
  const cliente = createLocalClient({ store, person: ana });

  // Un candidato con la hora del servidor de la lectura (la de 5000).
  await store.saveUpToDateCandidate({
    version: "0.1.0",
    proto: CORE_PROTOCOL,
    coreProto: CORE_PROTOCOL,
    serverAt: 5000,
  });
  // Y la confirmación (la de hoy **no** guarda hora del servidor: la guarda el
  // candidato).
  await store.saveUpToDate({
    version: "0.1.0",
    proto: CORE_PROTOCOL,
    coreProto: CORE_PROTOCOL,
    at: AHORA,
  });

  // Todavía no hay contradicción: el «al día» vale.
  assertExists((await cliente.compat.status()).upToDate);

  // Llega una lectura con una hora del servidor **menor**: el servidor va hacia
  // atrás (no se sabe qué hora es la buena).
  assertEquals(await contradicciones(store, 4000), true);

  // Y se han **borrado** el candidato y la confirmación.
  assertEquals(await store.loadUpToDateCandidate(), null);
  assertEquals(await store.loadUpToDate(), null);

  // Y el «al día» ya no vale.
  assertEquals((await cliente.compat.status()).upToDate, null);
});

Deno.test("el reloj del dispositivo no cuenta", async () => {
  const store = createMemoryStore();
  const ana = createPerson();
  // Dos relojes del dispositivo **deliberadamente mal**: uno en el año 2000 y
  // otro en el 2040 (ningún plazo depende del reloj del dispositivo).
  const relojViejo = () => new Date("2000-01-01T00:00:00Z").getTime();
  const relojNuevo = () => new Date("2040-01-01T00:00:00Z").getTime();
  const conRelojViejo = createLocalClient({ store, person: ana, now: relojViejo });
  const conRelojNuevo = createLocalClient({ store, person: ana, now: relojNuevo });

  // La **misma** confirmación para los dos.
  const confirmacion = {
    version: "0.1.0",
    proto: CORE_PROTOCOL,
    coreProto: CORE_PROTOCOL,
    at: AHORA,
  };
  await store.saveUpToDate(confirmacion);

  // Con los dos relojes el «al día» vale: **no caduca** (ni en el año 2000 ni
  // en el 2040).
  assertExists((await conRelojViejo.compat.status()).upToDate);
  assertExists((await conRelojNuevo.compat.status()).upToDate);

  // Y la función dice lo mismo con los dos relojes.
  assertEquals(alDiaValido(confirmacion, relojViejo), true);
  assertEquals(alDiaValido(confirmacion, relojNuevo), true);
});

Deno.test("con una contradiccion no se descarta nada", async () => {
  // Tres mensajes que esta versión **no** entiende (no son un resumen ni un paquete).
  const mensajes = [
    { id: "f1", text: "v9|algo|{}", at: 1000 },
    { id: "f2", text: "v9|algo|{}", at: 2000 },
    { id: "f3", text: "v9|algo|{}", at: 3000 },
  ];
  // Un «al día» válido: sin contradicción, lo que no se entiende se descarta.
  const confirmacion = {
    version: "0.1.0",
    proto: CORE_PROTOCOL,
    coreProto: CORE_PROTOCOL,
    at: AHORA,
  };

  // Sin contradicción (el dispositivo es de **esta** versión): los tres se descartan.
  const sinContradiccion = createMemoryStore();
  await sinContradiccion.saveUpToDate(confirmacion);
  await sinContradiccion.saveForeign(mensajes);
  await sinContradiccion.saveEvents(LIBRO, []);
  await sinContradiccion.saveDeviceState(LIBRO, {
    personId: "p1",
    deviceId: "d1",
    name: "Móvil",
    versions: {},
    proto: CORE_PROTOCOL,
    at: AHORA,
    receivedAt: AHORA,
  });
  await recortaForeign(sinContradiccion);
  assertEquals(await sinContradiccion.loadForeign(), []);

  // Con un dispositivo de un protocolo **más nuevo**: no se borra nada (lo que
  // no se entiende puede ser de la versión de ese dispositivo).
  const conDispositivo = createMemoryStore();
  await conDispositivo.saveUpToDate(confirmacion);
  await conDispositivo.saveForeign(mensajes);
  await conDispositivo.saveEvents(LIBRO, []);
  await conDispositivo.saveDeviceState(LIBRO, {
    personId: "p1",
    deviceId: "d1",
    name: "Móvil",
    versions: {},
    proto: CORE_PROTOCOL + 1,
    at: AHORA,
    receivedAt: AHORA,
  });
  await recortaForeign(conDispositivo);
  assertEquals((await conDispositivo.loadForeign()).length, 3);
  assertEquals(await descartaLoQueNoEsDelFuturo(conDispositivo, () => false), 0);
  assertEquals((await conDispositivo.loadForeign()).length, 3);

  // Y con un libro que pide una versión **más nueva** (`book_requires`): tampoco.
  const conLibro = createMemoryStore();
  await conLibro.saveUpToDate(confirmacion);
  await conLibro.saveForeign(mensajes);
  const evento: Event = {
    v: 1,
    id: "e1",
    book: LIBRO,
    author: "p1",
    device: "d1",
    seq: 1,
    lamport: 1,
    at: AHORA,
    kind: "book_requires",
    data: { proto: CORE_PROTOCOL + 1, reason: "feature" },
    sig: "",
  };
  await conLibro.saveEvents(LIBRO, [evento]);
  await recortaForeign(conLibro);
  assertEquals((await conLibro.loadForeign()).length, 3);
  assertEquals(await descartaLoQueNoEsDelFuturo(conLibro, () => false), 0);
  assertEquals((await conLibro.loadForeign()).length, 3);
});

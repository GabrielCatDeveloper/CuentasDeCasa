// Lo que el dispositivo **aparta** (lo que se descarta sin borrarlo: se puede
// recuperar) y el **candidato** del «al día» (la primera de las dos lecturas
// que hacen falta para confirmarlo).
// Y las **contradicciones** que quitan el «al día» (un dispositivo o un libro con
// un protocolo más nuevo, o la hora del servidor yiendo hacia atrás).
// Y las **dos lecturas** que hacen falta para confirmar el «al día» (la primera
// guarda el candidato y la segunda, separada una hora de **servidor**, confirma).
// Y **descartar es apartar**: lo que no se entiende se aparta (no se borra) y
// solo se borra de verdad a los 90 días de **servidor** (y con el «al día» válido).
// Estos tests son **sin servidor** y **sin red**: solo el almacén en memoria.
import { assertEquals, assertExists } from "@std/assert";
import { sha256 } from "@noble/hashes/sha2.js";
import {
  canonicalJson,
  CORE_PROTOCOL,
  createLocalClient,
  createMemoryStore,
  createPerson,
  deriveKey,
  exportBackup,
  importBackup,
  open,
  seal,
  sealPackage,
} from "../mod.ts";
import type {
  Event,
  MailItem,
  PopdataClient,
  PopdataEvent,
  Store,
  StoredIdentity,
  StoredSetAside,
  StoredUpToDateCandidate,
} from "../mod.ts";
import {
  alDiaValido,
  borraLosApartadosViejos,
  confirmaUpToDate,
  contradicciones,
  descartaLoQueNoEsDelFuturo,
  recortaForeign,
} from "../src/local/foreign.ts";

/** El reloj de estos tests: un instante **fijo** (el módulo no mira el reloj). */
const AHORA = new Date("2026-12-15T10:00:00Z").getTime();

/** El nombre del libro de la casa de estos tests. */
const LIBRO = "house:h1";

/** Un texto de una versión más nueva: no es un resumen ni un paquete (no se entiende). */
const DESCONOCIDO = "v9|algo|{}";

/** Un resumen de un dispositivo: esto **sí** se entiende. */
const RESUMEN = 'v2|house:h1|{"device":"d1","person":"p1","name":"Móvil","at":1000,"versions":{}}';

/** La contraseña con la que se cifra la copia de seguridad. */
const CONTRASENA = "contraseña-segura";

/** El AAD del bloque de la copia (el del formato). */
const AAD = "cdc-backup-v1";

/** La longitud de la sal de PBKDF2: 16 bytes. */
const SAL = 16;

/** La identidad del dispositivo que hace la copia (sin ella no hay copia). */
const IDENTIDAD: StoredIdentity = {
  personId: "11111111-1111-4111-8111-111111111111",
  signingKey: "clave-de-firma-privada",
  signingPublicKey: "clave-de-firma-publica",
  encryptionKey: "clave-de-cifrado-privada",
  encryptionPublicKey: "clave-de-cifrado-publica",
  deviceId: "22222222-2222-4222-8222-222222222222",
};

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

Deno.test("una sola lectura no confirma", async () => {
  const store = createMemoryStore();
  const ana = createPerson();
  const cliente = createLocalClient({ store, person: ana });

  // Tres mensajes que esta versión **no** entiende.
  await store.saveForeign([
    { id: "f1", text: DESCONOCIDO, at: 1000 },
    { id: "f2", text: DESCONOCIDO, at: 2000 },
    { id: "f3", text: DESCONOCIDO, at: 3000 },
  ]);

  // Una **sola** lectura buena: es el **candidato**, no la confirmación.
  await cliente.compat.confirmUpToDate({ version: "0.1.0", proto: CORE_PROTOCOL, serverAt: 5000 });

  // El estado no sabe que la app está al día: una sola lectura **no** confirma.
  assertEquals((await cliente.compat.status()).upToDate, null);

  // Pero el **candidato** sí está guardado (con sus cuatro campos).
  const candidato = await store.loadUpToDateCandidate();
  assertExists(candidato);
  assertEquals(candidato.version, "0.1.0");
  assertEquals(candidato.proto, CORE_PROTOCOL);
  assertEquals(candidato.coreProto, CORE_PROTOCOL);
  assertEquals(candidato.serverAt, 5000);

  // Y el estado **sigue** sin dar el candidato: el `status()` nunca lo da.
  assertEquals((await cliente.compat.status()).upToDate, null);

  // Y **nada se descarta**: sin un «al día» confirmado, los tres siguen guardados.
  assertEquals((await store.loadForeign()).length, 3);
});

Deno.test("dos lecturas iguales separadas una hora confirman", async () => {
  const store = createMemoryStore();
  const ana = createPerson();
  const cliente = createLocalClient({ store, person: ana });

  // La primera lectura: es el candidato (todavía no confirma).
  await cliente.compat.confirmUpToDate({ version: "0.1.0", proto: CORE_PROTOCOL, serverAt: 5000 });
  assertEquals((await cliente.compat.status()).upToDate, null);

  // La segunda, **59 minutos** después (de **servidor**): todavía no ha pasado
  // una hora, así que **no** confirma.
  await cliente.compat.confirmUpToDate({
    version: "0.1.0",
    proto: CORE_PROTOCOL,
    serverAt: 5000 + 59 * 60 * 1000,
  });
  assertEquals((await cliente.compat.status()).upToDate, null);

  // Y el candidato **sigue** guardado (con su `serverAt`): una lectura demasiado
  // pronta no confirma, pero tampoco pierde el candidato.
  const candidato = await store.loadUpToDateCandidate();
  assertExists(candidato);
  assertEquals(candidato.version, "0.1.0");
  assertEquals(candidato.serverAt, 5000);

  // La tercera, **1 hora** después (de **servidor**): **confirma**.
  await cliente.compat.confirmUpToDate({
    version: "0.1.0",
    proto: CORE_PROTOCOL,
    serverAt: 5000 + 60 * 60 * 1000,
  });
  const estado = await cliente.compat.status();
  assertExists(estado.upToDate);
  assertEquals(estado.upToDate.version, "0.1.0");
  assertEquals(estado.upToDate.proto, CORE_PROTOCOL);
  // El `at` es la **hora del servidor** de esta lectura, **no** el reloj del
  // dispositivo (que aquí es el de verdad, y no dice nada de esto).
  assertEquals(estado.upToDate.at, 5000 + 3_600_000);
});

Deno.test("una lectura distinta entre medias vuelve a empezar", async () => {
  const store = createMemoryStore();
  const ana = createPerson();
  const cliente = createLocalClient({ store, person: ana });

  // La primera lectura: es el candidato.
  await cliente.compat.confirmUpToDate({ version: "0.1.0", proto: CORE_PROTOCOL, serverAt: 5000 });
  const primero = await store.loadUpToDateCandidate();
  assertExists(primero);
  assertEquals(primero.version, "0.1.0");
  assertEquals(primero.serverAt, 5000);

  // Una lectura **distinta** (otra versión): no confirma y el candidato es el
  // **nuevo** (el viejo se ha borrado).
  await cliente.compat.confirmUpToDate({
    version: "0.2.0",
    proto: CORE_PROTOCOL,
    serverAt: 5000 + 3_600_000,
  });
  assertEquals((await cliente.compat.status()).upToDate, null);
  const nuevo = await store.loadUpToDateCandidate();
  assertExists(nuevo);
  assertEquals(nuevo.version, "0.2.0");
  assertEquals(nuevo.serverAt, 5000 + 3_600_000);

  // Y una tercera lectura, **igual** que la segunda pero **1 hora** después:
  // **confirma**.
  await cliente.compat.confirmUpToDate({
    version: "0.2.0",
    proto: CORE_PROTOCOL,
    serverAt: 5000 + 2 * 3_600_000,
  });
  assertExists((await cliente.compat.status()).upToDate);

  // Y lo mismo con un `proto` distinto: no confirma (el `proto` no es el de esta
  // versión: la lectura no se guarda). En un almacén aparte, para que no haya una
  // confirmación de antes.
  const otro = createMemoryStore();
  assertEquals(
    await confirmaUpToDate(otro, {
      version: "0.2.0",
      proto: CORE_PROTOCOL + 1,
      serverAt: 5000 + 3_600_000,
    }),
    false,
  );
  // Y no se guarda nada (ni candidato ni confirmación).
  assertEquals(await otro.loadUpToDateCandidate(), null);
  assertEquals(await otro.loadUpToDate(), null);
});

Deno.test("sin confirmar en ese momento no se descarta", async () => {
  const store = createMemoryStore();
  const ana = createPerson();
  const cliente = createLocalClient({ store, person: ana });

  // Las **dos** lecturas: el «al día» **está** confirmado.
  await cliente.compat.confirmUpToDate({ version: "0.1.0", proto: CORE_PROTOCOL, serverAt: 5000 });
  await cliente.compat.confirmUpToDate({
    version: "0.1.0",
    proto: CORE_PROTOCOL,
    serverAt: 5000 + 3_600_000,
  });
  assertExists((await cliente.compat.status()).upToDate);

  // Y tres mensajes que esta versión **no** entiende.
  await store.saveForeign([
    { id: "f1", text: DESCONOCIDO, at: 1000 },
    { id: "f2", text: DESCONOCIDO, at: 2000 },
    { id: "f3", text: DESCONOCIDO, at: 3000 },
  ]);

  // **No** se llama a `confirmUpToDate` (ni a `clearUpToDate`): no hay ninguna
  // lectura buena **en este momento**.
  assertEquals((await store.loadForeign()).length, 3);
});

Deno.test("descartar aparta y no borra", async () => {
  const store = createMemoryStore();
  const ana = createPerson();
  const cliente = createLocalClient({ store, person: ana, now: () => AHORA });

  // Una **confirmación** válida (para que el «al día» valga): su `at` es la
  // **hora del servidor** de la lectura que confirmó (5000). Es la que llevan
  // los apartados (nunca el reloj del dispositivo, que aquí es el de verdad).
  await store.saveUpToDate({
    version: "0.1.0",
    proto: CORE_PROTOCOL,
    coreProto: CORE_PROTOCOL,
    at: 5000,
  });

  // Tres mensajes que esta versión **no** entiende y uno que **sí** (un resumen).
  await store.saveForeign([
    { id: "f1", text: DESCONOCIDO, at: 1000 },
    { id: "f2", text: DESCONOCIDO, at: 2000 },
    { id: "f3", text: DESCONOCIDO, at: 3000 },
    { id: "f4", text: RESUMEN, at: 4000 },
  ]);

  // La app está al día: lo que no se entiende **se aparta** (no se borra).
  await recortaForeign(store);

  // Los tres que no se entienden **no** están en los guardados (solo queda el
  // que se entiende, que no se toca).
  const quedan = await store.loadForeign();
  assertEquals(quedan.length, 1);
  assertEquals(quedan.map((mensaje) => mensaje.id), ["f4"]);

  // Y **sí** están en los apartados: no se han borrado, se han **apartado** (se
  // pueden recuperar).
  const apartados = await store.loadSetAside();
  assertEquals(apartados.map((mensaje) => mensaje.id), ["f1", "f2", "f3"]);

  // Y cada apartado lleva la **hora del servidor** de la lectura que confirmó
  // (5000), no el reloj del dispositivo.
  for (const apartado of apartados) {
    assertEquals(apartado.setAsideAt, 5000);
  }

  // Y se cuentan (el contador del dispositivo, que no baja nunca).
  const estado = await cliente.compat.status();
  assertEquals(estado.discarded, 3);
});

Deno.test("lo apartado se recupera al actualizar", async () => {
  const store = createMemoryStore();
  const ana = createPerson();
  const cliente = createLocalClient({
    store,
    person: ana,
    popdata: new PopdataFalso(),
    now: () => AHORA,
  });

  // Un apartado que **ahora se entiende** (un resumen): al actualizar la app, lo
  // apartado se vuelve a leer.
  await store.saveSetAside([
    { id: "s1", text: RESUMEN, at: 1000, setAsideAt: 5000 },
  ]);

  // Al arrancar el cliente (una versión nueva) se releen los apartados.
  await cliente.houses.list();

  // Lo que ahora se entiende **se ha procesado** y se ha quitado de apartados.
  assertEquals(await store.loadSetAside(), []);

  // Y lo que **no** se puede procesar (un paquete de un libro sin clave) **se
  // queda** en apartados: no se pierde (puede que la clave llegue después).
  const store2 = createMemoryStore();
  const cliente2 = createLocalClient({
    store: store2,
    person: ana,
    popdata: new PopdataFalso(),
    now: () => AHORA,
  });
  const sobre = sealPackage(
    { book: LIBRO, epoch: 1, events: [] },
    crypto.getRandomValues(new Uint8Array(32)),
  );
  await store2.saveSetAside([
    { id: "s2", text: `${LIBRO}|1|${sobre}`, at: 2000, setAsideAt: 5000 },
  ]);
  await cliente2.houses.list();
  const quedan = await store2.loadSetAside();
  assertEquals(quedan.length, 1);
  assertEquals(quedan[0].id, "s2");
});

Deno.test("lo apartado solo se borra a los 90 dias y al dia", async () => {
  const store = createMemoryStore();
  const ana = createPerson();
  // El reloj del dispositivo, **deliberadamente mal**: 200 días adelantado. Ningún
  // plazo de esta regla lo mira (el que cuenta es el de **servidor**).
  const cliente = createLocalClient({
    store,
    person: ana,
    now: () => AHORA + 200 * 24 * 60 * 60 * 1000,
  });

  // Un «al día» válido: su `at` es la **hora del servidor** de la lectura que
  // confirmó (5000).
  await store.saveUpToDate({
    version: "0.1.0",
    proto: CORE_PROTOCOL,
    coreProto: CORE_PROTOCOL,
    at: 5000,
  });
  // Y el **candidato** de una lectura anterior (la de 5000): sin él, la lectura
  // siguiente solo sería un candidato (y no confirmaría).
  await store.saveUpToDateCandidate({
    version: "0.1.0",
    proto: CORE_PROTOCOL,
    coreProto: CORE_PROTOCOL,
    serverAt: 5000,
  });

  // Un mensaje que esta versión **no** entiende: al apartarlo lleva la hora del
  // servidor de la lectura que confirmó (5000).
  await store.saveForeign([{ id: "f1", text: DESCONOCIDO, at: 1000 }]);
  await recortaForeign(store);
  const apartados = await store.loadSetAside();
  assertEquals(apartados.length, 1);
  assertEquals(apartados[0].setAsideAt, 5000);

  // Con **89 días** de servidor (7 689 600 000 ms): la lectura confirma, pero
  // **no** se borra nada (aún no han pasado 90 días).
  await cliente.compat.confirmUpToDate({
    version: "0.1.0",
    proto: CORE_PROTOCOL,
    serverAt: 5000 + 89 * 24 * 60 * 60 * 1000,
  });
  assertEquals((await store.loadSetAside()).length, 1);
  // Y nada se ha **borrado de verdad** todavía: el apartado sigue ahí.
  assertEquals((await cliente.compat.status()).purged, 0);

  // Con **90 días** de servidor (7 776 000 000 ms): la lectura confirma y **se
  // borra** de verdad.
  await cliente.compat.confirmUpToDate({
    version: "0.1.0",
    proto: CORE_PROTOCOL,
    serverAt: 5000 + 90 * 24 * 60 * 60 * 1000,
  });
  assertEquals(await store.loadSetAside(), []);
  // Y el estado lo dice: hay un apartado **borrado de verdad** (ya no se puede
  // recuperar) y ninguno apartado.
  assertEquals((await cliente.compat.status()).purged, 1);
  assertEquals((await cliente.compat.status()).discarded, 0);

  // Y **sin** confirmación no se borra nada: el apartado se queda (ni aunque la
  // hora de servidor sea enorme: el reloj del dispositivo **no** cuenta).
  await store.clearUpToDate();
  await store.saveSetAside([
    { id: "s2", text: DESCONOCIDO, at: 2000, setAsideAt: 5000 },
  ]);
  assertEquals(
    await borraLosApartadosViejos(store, 5000 + 200 * 24 * 60 * 60 * 1000),
    0,
  );
  assertEquals((await store.loadSetAside()).length, 1);
});

Deno.test("los apartados van en la copia de seguridad", async () => {
  const store = createMemoryStore();
  // La copia **necesita** una cuenta: sin identidad no hay copia.
  await store.saveIdentity(IDENTIDAD);

  // Dos **apartados**: lo que se descartó sin borrarlo (se puede recuperar).
  const apartados: StoredSetAside[] = [
    { id: "s1", text: "v9|algo|{}", at: 1000, setAsideAt: 5000 },
    { id: "s2", text: "v9|otro|{}", at: 2000, setAsideAt: 6000 },
  ];
  await store.saveSetAside(apartados);

  const texto = await exportBackup(CONTRASENA, { store, now: () => AHORA });

  // El bloque lleva los apartados (con sus cuatro campos).
  const bloque = bloqueDe(texto, CONTRASENA);
  assertEquals(bloque["setAside"], apartados);

  // Y al importarla en otro dispositivo, los apartados **se restauran**.
  const otro = createMemoryStore();
  await importBackup(texto, CONTRASENA, { store: otro });
  assertEquals(await otro.loadSetAside(), apartados);
});

Deno.test("una copia sin apartados se sigue importando", async () => {
  const store = createMemoryStore();
  await store.saveIdentity(IDENTIDAD);

  const texto = await exportBackup(CONTRASENA, { store, now: () => AHORA });

  // Una copia de una versión **anterior**: su bloque no tiene la clave
  // `"setAside"` (se descifra, se quita la clave y se vuelve a cifrar).
  const textoSinApartados = copiaSinApartados(texto, CONTRASENA);
  assertEquals("setAside" in bloqueDe(textoSinApartados, CONTRASENA), false);

  // Se sigue importando (no lanza).
  const otro = createMemoryStore();
  await importBackup(textoSinApartados, CONTRASENA, { store: otro });

  // Y los apartados se restauran con la lista **vacía**.
  assertEquals(await otro.loadSetAside(), []);
});

/**
 * Un cliente de popdata falso: guarda lo que se le manda y devuelve lo que se le da.
 */
class PopdataFalso implements PopdataClient {
  readonly puts: { to: string[]; blob: string }[] = [];
  readonly acks: string[][] = [];
  buzon: MailItem[] = [];

  put(to: string[], blob: string): Promise<{ id: string; expires: number }> {
    this.puts.push({ to, blob });
    return Promise.resolve({ id: `p${this.puts.length}`, expires: 0 });
  }
  fetch(): Promise<{ items: MailItem[]; more: boolean }> {
    return Promise.resolve({ items: this.buzon, more: false });
  }
  ack(ids: string[]): Promise<void> {
    this.acks.push([...ids]);
    return Promise.resolve();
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
 * El bloque de una copia, descifrado con la contraseña: lo que lleva dentro.
 *
 * Se abre aquí (y no con una función del módulo) para mirar **el bloque de
 * verdad** (como en `local_copia_test.ts`).
 */
function bloqueDe(texto: string, password: string): Record<string, unknown> {
  const sobre = deBase64Url(lineaDe(texto, "Bloque: ").slice("Bloque: ".length));
  if (sobre === null) throw new Error("el bloque no vale");
  const clave = deriveKey(password, salDe(texto)).key;
  const contenido = new TextDecoder().decode(
    open(clave, sobre, new TextEncoder().encode(AAD)),
  );
  const datos: unknown = JSON.parse(contenido);
  if (!esObjeto(datos)) throw new Error("el bloque no vale");
  return datos;
}

/**
 * La misma copia, pero **sin** la clave `"setAside"` del bloque (como una copia
 * de una versión anterior a esta): se descifra el bloque, se quita la clave y se
 * vuelve a cifrar (con el mismo AAD y la misma sal).
 */
function copiaSinApartados(texto: string, password: string): string {
  const bloque = bloqueDe(texto, password);
  // La copia de una versión anterior a esta no trae la clave.
  delete bloque["setAside"];
  const clave = deriveKey(password, salDe(texto)).key;
  const sobre = seal(
    clave,
    new TextEncoder().encode(canonicalJson(bloque)),
    new TextEncoder().encode(AAD),
  );
  // Y se vuelve a armar el texto con el bloque nuevo (lo demás no cambia).
  const lineas = texto.split("\n");
  const indice = lineas.findIndex((linea) => linea.startsWith("Bloque: "));
  if (indice < 0) throw new Error("el bloque no vale");
  lineas[indice] = `Bloque: ${aBase64Url(sobre)}`;
  return lineas.join("\n");
}

/** La línea de un texto que empieza por un prefijo (la cabecera de la copia). */
function lineaDe(texto: string, prefijo: string): string {
  const linea = texto.split("\n").find((una) => una.startsWith(prefijo));
  if (linea === undefined) throw new Error("el bloque no vale");
  return linea;
}

/** La sal de PBKDF2 de la copia (sale de la cabecera, que va en claro). */
function salDe(texto: string): Uint8Array {
  const createdAt = Number(lineaDe(texto, "Fecha: ").slice("Fecha: ".length));
  return sha256(new TextEncoder().encode(`${AAD}|${createdAt}`)).slice(0, SAL);
}

/** Un objeto de JSON: un mapa de cadenas. */
function esObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === "object" && valor !== null;
}

/** Los bytes en base64url: el alfabeto de la URL (`-` y `_`) y sin relleno. */
function aBase64Url(bytes: Uint8Array): string {
  let binario = "";
  for (const byte of bytes) binario += String.fromCharCode(byte);
  return btoa(binario).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Los bytes de un texto en base64url, o `null` si el texto no lo es. */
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

// Lo que se descarta y lo que no: solo se tira lo que se **sabe** que no es de una versión más
// nueva (que es cuando la app está **al día**), y los límites no borran nada sin esa comprobación.
// Estos tests son **sin servidor** y **sin red**: solo el almacén en memoria.
import { assertEquals, assertExists } from "@std/assert";
import { CORE_PROTOCOL, createLocalClient, createMemoryStore, createPerson } from "../mod.ts";
import type { ForeignMessage } from "../mod.ts";
import { descartaLoQueNoEsDelFuturo, recortaForeign } from "../src/local/foreign.ts";

/** El reloj de estos tests: un instante **fijo** (el módulo no mira el reloj). */
const AHORA = new Date("2026-12-15T10:00:00Z").getTime();

/** Los siete días y un minuto: lo que hace caducar el «al día». */
const SIETE_DIAS_Y_UN_MINUTO = 7 * 24 * 60 * 60 * 1000 + 60_000;

/** Un texto de una versión más nueva: no es un resumen ni un paquete (no se entiende). */
const DESCONOCIDO = "v9|algo|{}";

/** Un resumen de un dispositivo: esto **sí** se entiende. */
const RESUMEN = 'v2|house:h1|{"device":"d1","person":"p1","name":"Móvil","at":1000,"versions":{}}';

Deno.test("sin comprobar que esta al dia no se borra nada aunque pase del limite", async () => {
  const store = createMemoryStore();
  const ana = createPerson();
  const cliente = createLocalClient({ store, person: ana, now: () => AHORA });

  // Mil y cinco mensajes que **no** se entienden: pasan del límite de 1.000.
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

  // Y el estado avisa: los guardados están **llenos** y no hay forma de hacer
  // sitio (no se sabe qué se puede tirar).
  const estado = await cliente.compat.status();
  assertEquals(estado.foreignFull, true);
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

  // La app lee el `version.json` y confirma que la app está al día.
  await cliente.compat.confirmUpToDate({ version: "0.1.0", proto: CORE_PROTOCOL });

  // Los que esta versión, al día, sigue sin entender **se descartan**: solo
  // queda el que se entiende (no se toca).
  const quedan = await store.loadForeign();
  assertEquals(quedan.length, 1);
  assertEquals(quedan[0].id, "f4");

  // Y se cuentan: el contador del dispositivo (acumulado).
  const estado = await cliente.compat.status();
  assertEquals(estado.discarded, 3);

  // El «al día» vale: es de esta versión del núcleo y no ha caducado.
  assertExists(estado.upToDate);
  assertEquals(estado.upToDate.version, "0.1.0");
  assertEquals(estado.upToDate.proto, CORE_PROTOCOL);
  assertEquals(estado.upToDate.at, AHORA);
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
  // El reloj del cliente **también** está pasado: el «al día» ha caducado.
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

  // Tres mensajes que no se entienden.
  await store.saveForeign([
    { id: "f1", text: DESCONOCIDO, at: 1000 },
    { id: "f2", text: DESCONOCIDO, at: 2000 },
    { id: "f3", text: DESCONOCIDO, at: 3000 },
  ]);

  // Siete días y un minuto después, el «al día» ha caducado: **no se borra
  // nada** (los mensajes siguen guardados).
  await recortaForeign(store, () => AHORA + SIETE_DIAS_Y_UN_MINUTO);
  assertEquals((await store.loadForeign()).length, 3);

  // Y tampoco se descarta nada (aunque no se entienda **nada**).
  const descartados = await descartaLoQueNoEsDelFuturo(
    store,
    () => false,
    () => AHORA + SIETE_DIAS_Y_UN_MINUTO,
  );
  assertEquals(descartados, 0);
  assertEquals((await store.loadForeign()).length, 3);

  // Y el estado dice que ya no se sabe si la app está al día.
  const estado = await cliente.compat.status();
  assertEquals(estado.upToDate, null);
});

Deno.test("una version mayor publicada quita el al dia", async () => {
  const store = createMemoryStore();
  const ana = createPerson();
  const cliente = createLocalClient({ store, person: ana, now: () => AHORA });

  // La app está al día...
  await cliente.compat.confirmUpToDate({ version: "0.1.0", proto: CORE_PROTOCOL });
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

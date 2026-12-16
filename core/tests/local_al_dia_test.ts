// El «al día» (la confirmación de que la app está actualizada) y los dos
// contadores del almacén: el de los mensajes descartados por no entenderlos y
// el de los que no se pudieron guardar.
// Estos tests son **sin servidor** y **sin red**: solo el almacén en memoria.
import { assertEquals } from "@std/assert";
import { createMemoryStore } from "../mod.ts";
import type { Store, StoredUpToDate } from "../mod.ts";

Deno.test("el al dia se guarda y se caduca", async () => {
  // El almacén como lo ve quien llama: por la **interfaz** `Store`. Si a la
  // interfaz le faltara alguno de los siete métodos (o su firma), esto no
  // compilaría; y como el `MemoryStore` se declara como `Store`, tampoco
  // compilaría si le faltara alguno.
  const almacen: Store = createMemoryStore();

  // Un almacén vacío no sabe si está al día.
  assertEquals(await almacen.loadUpToDate(), null);

  // Se guarda la confirmación y sale tal cual, con sus cuatro campos.
  const primera: StoredUpToDate = { version: "0.1.0", proto: 1, coreProto: 1, at: 1000 };
  await almacen.saveUpToDate(primera);
  assertEquals(await almacen.loadUpToDate(), {
    version: "0.1.0",
    proto: 1,
    coreProto: 1,
    at: 1000,
  });

  // Lo que sale es una **copia**: cambiarla no cambia lo que hay guardado.
  const cargada = await almacen.loadUpToDate();
  assertEquals(cargada?.version, "0.1.0");
  if (cargada !== null) cargada.version = "9.9.9";
  assertEquals((await almacen.loadUpToDate())?.version, "0.1.0");

  // Otra confirmación **sustituye** a la anterior: solo se guarda una.
  await almacen.saveUpToDate({ version: "0.2.0", proto: 2, coreProto: 1, at: 2000 });
  const segunda = await almacen.loadUpToDate();
  assertEquals(segunda?.version, "0.2.0");
  assertEquals(segunda?.proto, 2);
  assertEquals(segunda?.at, 2000);

  // Se caduca: ya no está al día.
  await almacen.clearUpToDate();
  assertEquals(await almacen.loadUpToDate(), null);

  // Caducar lo que no hay **no** es un error: no lanza y sigue sin estar al día.
  await almacen.clearUpToDate();
  assertEquals(await almacen.loadUpToDate(), null);

  // El contador de los descartados: **acumula** y **no baja**.
  assertEquals(await almacen.loadDiscardedCount(), 0);
  await almacen.addDiscarded(3);
  assertEquals(await almacen.loadDiscardedCount(), 3);
  await almacen.addDiscarded(2);
  assertEquals(await almacen.loadDiscardedCount(), 5);
  await almacen.addDiscarded(0);
  assertEquals(await almacen.loadDiscardedCount(), 5);
  await almacen.addDiscarded(-4);
  assertEquals(await almacen.loadDiscardedCount(), 5);

  // El contador de los que no se pudieron guardar: se **pone**, no se suma, y
  // no puede ser negativo.
  assertEquals(await almacen.loadForeignSaveErrors(), 0);
  await almacen.setForeignSaveErrors(2);
  assertEquals(await almacen.loadForeignSaveErrors(), 2);
  await almacen.setForeignSaveErrors(5);
  assertEquals(await almacen.loadForeignSaveErrors(), 5);
  await almacen.setForeignSaveErrors(0);
  assertEquals(await almacen.loadForeignSaveErrors(), 0);
  await almacen.setForeignSaveErrors(-5);
  assertEquals(await almacen.loadForeignSaveErrors(), 0);
});

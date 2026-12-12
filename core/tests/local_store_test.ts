import { assertEquals } from "@std/assert";
import { createMemoryStore } from "../mod.ts";
import type { Event } from "../mod.ts";

Deno.test("el almacen guarda y devuelve lo que se le mete", async () => {
  const store = createMemoryStore();

  // Un dispositivo que todavía no tiene identidad no devuelve ninguna.
  assertEquals(await store.loadIdentity(), null);

  // La identidad que se guarda se devuelve tal cual.
  const identidad = {
    personId: "p1",
    signingKey: "clave-firma-privada",
    signingPublicKey: "clave-firma-publica",
    encryptionKey: "clave-cifrado-privada",
    encryptionPublicKey: "clave-cifrado-publica",
    deviceId: "d1",
  };
  await store.saveIdentity(identidad);
  assertEquals(await store.loadIdentity(), identidad);

  // Otra identidad **sustituye** a la anterior: el dispositivo tiene una,
  // no una lista.
  const otra = { ...identidad, personId: "p2", deviceId: "d2" };
  await store.saveIdentity(otra);
  assertEquals(await store.loadIdentity(), otra);

  // La clave de un libro se guarda con su época y se devuelve con esa época.
  await store.saveBookKey("house:h1", 1, "clave-epoca-1");
  assertEquals(await store.loadBookKey("house:h1", 1), "clave-epoca-1");

  // Una época que no está guardada no tiene clave: da `null`.
  assertEquals(await store.loadBookKey("house:h1", 7), null);
  assertEquals(await store.loadBookKey("house:no-existe", 1), null);

  // Las claves de un libro salen de la época más nueva a la más vieja: la que
  // se usa ahora es la última.
  await store.saveBookKey("house:h1", 2, "clave-epoca-2");
  assertEquals(await store.loadBookKeys("house:h1"), [
    { epoch: 2, key: "clave-epoca-2" },
    { epoch: 1, key: "clave-epoca-1" },
  ]);

  // La clave de una época es una: la que se guarda después sustituye a la
  // anterior (y el orden de las épocas no cambia).
  await store.saveBookKey("house:h1", 1, "clave-epoca-1-nueva");
  assertEquals(await store.loadBookKey("house:h1", 1), "clave-epoca-1-nueva");
  assertEquals(await store.loadBookKeys("house:h1"), [
    { epoch: 2, key: "clave-epoca-2" },
    { epoch: 1, key: "clave-epoca-1-nueva" },
  ]);
});

Deno.test("el almacen guarda los eventos por libro", async () => {
  const store = createMemoryStore();

  // Dos eventos en un libro y uno en otro: cada libro va por su lado.
  await store.saveEvents("house:h1", [evento("e1", "house:h1", 2), evento("e2", "house:h1", 1)]);
  await store.saveEvents("house:h2", [evento("e3", "house:h2", 1)]);

  const deH1 = await store.loadEvents("house:h1");
  assertEquals(deH1.length, 2);
  // En orden `(lamport, author, id)`: el que tiene el reloj más bajo va
  // primero, aunque se haya guardado el último.
  assertEquals(deH1.map((ev) => ev.id), ["e2", "e1"]);
  assertEquals((await store.loadEvents("house:h2")).length, 1);

  // Un libro que no tiene eventos no tiene nada: `[]`.
  assertEquals(await store.loadEvents("house:no-existe"), []);

  // Guardar de nuevo los eventos de un libro los **sustituye**: no se añaden
  // a los que había.
  await store.saveEvents("house:h1", [evento("e4", "house:h1", 1)]);
  const deH1Depois = await store.loadEvents("house:h1");
  assertEquals(deH1Depois.length, 1);
  assertEquals(deH1Depois[0].id, "e4");

  // Y borrar los de un libro no toca los de los demás.
  await store.clearEvents("house:h1");
  assertEquals(await store.loadEvents("house:h1"), []);
  assertEquals((await store.loadEvents("house:h2")).length, 1);
});

Deno.test("los pendientes de ack se guardan y se sacan", async () => {
  const store = createMemoryStore();

  // Sin nada pendiente no hay ninguno.
  assertEquals(await store.loadPendingAck(), []);

  // Los que se guardan salen en el orden en que se guardaron.
  await store.savePendingAck(["p1", "p2"]);
  assertEquals(await store.loadPendingAck(), ["p1", "p2"]);

  // Guardar más pendientes **añade**: los que ya estaban siguen ahí y no se
  // repiten.
  await store.savePendingAck(["p2", "p3"]);
  assertEquals(await store.loadPendingAck(), ["p1", "p2", "p3"]);

  // Confirmar uno lo quita de los pendientes, y solo a él.
  await store.removePendingAck(["p1"]);
  assertEquals(await store.loadPendingAck(), ["p2", "p3"]);

  // Quitar un id que no está pendiente no lanza y no cambia nada.
  await store.removePendingAck(["no-existe"]);
  assertEquals(await store.loadPendingAck(), ["p2", "p3"]);
});

/** Un evento de libro, con lo que el test necesita cambiar. */
function evento(id: string, book: string, lamport: number): Event {
  return {
    v: 1,
    id,
    book,
    author: "a1",
    device: "d1",
    seq: 1,
    lamport,
    at: 1700000000000,
    kind: "expense_created",
    data: {},
    sig: "firma",
  };
}

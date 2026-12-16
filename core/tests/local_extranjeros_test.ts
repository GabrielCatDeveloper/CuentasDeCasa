// Los mensajes que este dispositivo **no entiende** (los que llegan de una
// versión más nueva): se guardan **tal cual**, se leen del más antiguo al más
// reciente y se quitan cuando ya se han entendido.
// Estos tests son **sin servidor** y **sin red**: solo el almacén en memoria.
import { assertEquals } from "@std/assert";
import { createMemoryStore } from "../mod.ts";
import type { ForeignMessage, Store } from "../mod.ts";

Deno.test("los mensajes extranjeros se guardan y se quitan", async () => {
  // El almacén como lo ve quien llama: por la **interfaz** `Store`. Si a la
  // interfaz le faltara alguno de los tres métodos (o su firma), esto no
  // compilaría; y como el `MemoryStore` se declara como `Store`, tampoco
  // compilaría si le faltara alguno.
  const almacen: Store = createMemoryStore();

  // Un mensaje se guarda tal cual: con su id, su texto y su momento.
  const primero: ForeignMessage[] = [{ id: "m1", text: "v2|algo|{}", at: 2000 }];
  await almacen.saveForeign(primero);
  const uno = await almacen.loadForeign();
  assertEquals(uno.length, 1);
  assertEquals(uno[0].id, "m1");
  assertEquals(uno[0].text, "v2|algo|{}");
  assertEquals(uno[0].at, 2000);

  // Guardar más mensajes **añade**: los que ya estaban siguen ahí.
  await almacen.saveForeign([
    { id: "m2", text: "otro", at: 1000 },
    { id: "m3", text: "otro mas", at: 3000 },
  ]);
  // Y salen del más antiguo al más reciente (por su momento), aunque se
  // guardaran en otro orden.
  const tres = await almacen.loadForeign();
  assertEquals(tres.length, 3);
  assertEquals(tres.map((mensaje) => mensaje.id), ["m2", "m1", "m3"]);
  assertEquals(tres.map((mensaje) => mensaje.at), [1000, 2000, 3000]);

  // Un mensaje que ya estaba **no se repite** ni se cambia: el primero que
  // llegó se queda (con su texto y su momento), que es el que hay que releer.
  await almacen.saveForeign([{ id: "m1", text: "otro texto", at: 9999 }]);
  const trasRepetir = await almacen.loadForeign();
  assertEquals(trasRepetir.length, 3);
  assertEquals(trasRepetir.map((mensaje) => mensaje.id), ["m2", "m1", "m3"]);
  const m1 = trasRepetir.find((mensaje) => mensaje.id === "m1");
  assertEquals(m1?.text, "v2|algo|{}");
  assertEquals(m1?.at, 2000);

  // Quitar un mensaje lo quita (y solo a él).
  await almacen.removeForeign(["m2"]);
  const trasQuitar = await almacen.loadForeign();
  assertEquals(trasQuitar.length, 2);
  assertEquals(trasQuitar.map((mensaje) => mensaje.id), ["m1", "m3"]);

  // Quitar un id que no está no lanza y no cambia nada.
  await almacen.removeForeign(["no-existe"]);
  assertEquals((await almacen.loadForeign()).map((mensaje) => mensaje.id), ["m1", "m3"]);

  // Y un almacén vacío no tiene ningún mensaje.
  const vacio: Store = createMemoryStore();
  assertEquals(await vacio.loadForeign(), []);
});

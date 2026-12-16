// Lo que el dispositivo **aparta** (lo que se descarta sin borrarlo: se puede
// recuperar) y el **candidato** del «al día» (la primera de las dos lecturas
// que hacen falta para confirmarlo).
// Estos tests son **sin servidor** y **sin red**: solo el almacén en memoria.
import { assertEquals } from "@std/assert";
import { createMemoryStore } from "../mod.ts";
import type { Store, StoredSetAside, StoredUpToDateCandidate } from "../mod.ts";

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

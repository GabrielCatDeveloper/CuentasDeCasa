// El almacén del dispositivo en la app: una base de datos de una **versión
// anterior** se abre, se sube de versión y **no se pierde nada**.
//
// El test trabaja con IndexedDB desde el navegador (con `page.evaluate`, como
// la función `idDeCorreccion` de `alcance.spec.ts`).
import { expect, test } from "@playwright/test";

/** El nombre de la base de datos del dispositivo. */
const NOMBRE = "cuentasdecasa";

test("la base de datos de la version dos se abre y conserva todo", async ({ page }) => {
  // Mientras se prepara el almacén, la página es del mismo origen pero **sin la
  // app**: si la app abriera antes, la base de datos ya estaría en la versión 3
  // y no se podría probar la subida desde la versión 2.
  let preparando = true;
  await page.route("**/*", async (ruta) => {
    if (preparando && ruta.request().resourceType() === "document") {
      await ruta.fulfill({
        status: 200,
        contentType: "text/html; charset=utf-8",
        body: "<!doctype html><html lang=\"es\"><head><meta charset=\"utf-8\"></head><body></body></html>",
      });
      return;
    }
    await ruta.continue();
  });

  await page.goto("/");

  // Se borra la base de datos (si existe) y se crea una de la **versión 2**,
  // con las tablas de entonces y con algo guardado en ellas.
  await page.evaluate(async (nombre) => {
    await new Promise<void>((resolver, rechazar) => {
      const peticion = indexedDB.deleteDatabase(nombre);
      peticion.onsuccess = () => resolver();
      peticion.onerror = () => rechazar(peticion.error);
      peticion.onblocked = () => resolver();
    });
    const db = await new Promise<IDBDatabase>((resolver, rechazar) => {
      const peticion = indexedDB.open(nombre, 2);
      peticion.onupgradeneeded = () => {
        const db = peticion.result;
        // Las cuatro tablas de la versión 2.
        db.createObjectStore("datos");
        db.createObjectStore("claves");
        db.createObjectStore("eventos");
        db.createObjectStore("dispositivos");
      };
      peticion.onsuccess = () => resolver(peticion.result);
      peticion.onerror = () => rechazar(peticion.error);
    });
    const tx = db.transaction(["datos", "claves", "eventos"], "readwrite");
    tx.objectStore("datos").put({
      personId: "p1",
      signingKey: "s",
      signingPublicKey: "s",
      encryptionKey: "e",
      encryptionPublicKey: "e",
      deviceId: "d1",
    }, "identidad");
    tx.objectStore("eventos").put({
      v: 1,
      id: "e1",
      book: "house:h1",
      author: "p1",
      device: "d1",
      seq: 1,
      lamport: 1,
      at: 1000,
      kind: "house_created",
      data: {},
      sig: "x",
    }, "house:h1");
    tx.objectStore("claves").put("k", ["house:h1", 1]);
    await new Promise<void>((resolver, rechazar) => {
      tx.oncomplete = () => resolver();
      tx.onerror = () => rechazar(tx.error);
      tx.onabort = () => rechazar(tx.error);
    });
    db.close();
  }, NOMBRE);

  // Ahora sí, la app: abre el almacén del dispositivo (y lo sube de versión).
  preparando = false;
  await page.goto("/");

  // Se espera a que la app abra el almacén: la base de datos sube a la
  // versión 3. (No se mira la pantalla: el texto depende del idioma de la
  // pasada, el almacén no.)
  await page.waitForFunction(async (nombre) => {
    const bases = await indexedDB.databases();
    const base = bases.find((b) => b.name === nombre);
    return (base?.version ?? 0) >= 3;
  }, NOMBRE);

  // Y se mira, desde el navegador, que la base de datos está en la versión 3,
  // que tiene la tabla nueva y que lo de la versión 2 sigue ahí.
  const guardado = await page.evaluate(async (nombre) => {
    const db = await new Promise<IDBDatabase>((resolver, rechazar) => {
      const peticion = indexedDB.open(nombre);
      peticion.onsuccess = () => resolver(peticion.result);
      peticion.onerror = () => rechazar(peticion.error);
    });
    const leer = async (tabla: string, clave: IDBValidKey): Promise<unknown> =>
      await new Promise((resolver, rechazar) => {
        const peticion = db.transaction(tabla, "readonly").objectStore(tabla).get(clave);
        peticion.onsuccess = () => resolver(peticion.result ?? null);
        peticion.onerror = () => rechazar(peticion.error);
      });
    const version = db.version;
    const tieneExtranjeros = db.objectStoreNames.contains("extranjeros");
    const identidad = await leer("datos", "identidad");
    const eventos = await leer("eventos", "house:h1");
    const clave = await leer("claves", ["house:h1", 1]);
    db.close();
    return { version, tieneExtranjeros, identidad, eventos, clave };
  }, NOMBRE);

  // La base de datos está en la versión 3 y tiene la tabla de los mensajes
  // que este dispositivo no entiende.
  expect(guardado.version).toBe(3);
  expect(guardado.tieneExtranjeros).toBe(true);

  // Y lo de la versión 2 sigue ahí, tal cual: la identidad, el evento y la clave.
  expect(guardado.identidad).toEqual({
    personId: "p1",
    signingKey: "s",
    signingPublicKey: "s",
    encryptionKey: "e",
    encryptionPublicKey: "e",
    deviceId: "d1",
  });
  expect(guardado.eventos).toEqual({
    v: 1,
    id: "e1",
    book: "house:h1",
    author: "p1",
    device: "d1",
    seq: 1,
    lamport: 1,
    at: 1000,
    kind: "house_created",
    data: {},
    sig: "x",
  });
  expect(guardado.clave).toBe("k");
});

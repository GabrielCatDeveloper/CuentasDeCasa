// El almacén del dispositivo en la app: una base de datos de una **versión
// anterior** se abre, se sube de versión y **no se pierde nada**. Y el almacén
// guarda el «al día» y los dos contadores.
//
// El test trabaja con IndexedDB desde el navegador (con `page.evaluate`, como
// la función `idDeCorreccion` de `alcance.spec.ts`).
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "@playwright/test";

/** El nombre de la base de datos del dispositivo. */
const NOMBRE = "cuentasdecasa";

/**
 * El testigo del núcleo, para el módulo del almacén.
 *
 * Del `@core` solo se usa `sortEvents` (para ordenar los eventos de un libro),
 * y este test no lo llama: si se llamara, el testigo avisa (así no se disimula
 * un fallo detrás de un módulo de mentira).
 */
const TESTIGO_NUCLEO = `export function sortEvents(eventos) {
  throw new Error("sortEvents no se usa en este test");
}
`;

/**
 * El módulo del almacén de la app, en JavaScript, para cargarlo en el navegador.
 *
 * El navegador no entiende TypeScript, así que el módulo de la app se compila
 * aquí (con el `tsc` de la app, el mismo que mira los tipos) y se le sirve
 * tal cual: el test prueba el **código de la app**, no una copia.
 *
 * El `import` del núcleo se cambia por el testigo (el navegador no sabe
 * resolver `@core`): de ahí solo se usa `sortEvents`.
 */
function moduloDelAlmacen(carpetaApp: string): string {
  const salida = mkdtempSync(join(tmpdir(), "cdc-almacen-"));
  const compilado = spawnSync(
    join(carpetaApp, "node_modules", ".bin", "tsc"),
    [
      "--ignoreConfig",
      join(carpetaApp, "src", "almacen", "indexeddb.ts"),
      "--rootDir",
      join(carpetaApp, "src", "almacen"),
      "--outDir",
      salida,
      "--target",
      "es2022",
      "--module",
      "esnext",
      "--moduleResolution",
      "bundler",
      "--skipLibCheck",
    ],
    { encoding: "utf8" },
  );
  const modulo = join(salida, "indexeddb.js");
  // El `import` del núcleo no se encuentra aquí (el núcleo no está en la app):
  // el compilador lo avisa, pero aun así emite el código.
  if (!existsSync(modulo)) {
    throw new Error(
      `no se pudo compilar el almacén: ${compilado.stdout}${compilado.stderr}`,
    );
  }
  return readFileSync(modulo, "utf8").replace('"@core"', '"/nucleo-prueba.js"');
}

test("la base de datos de la version dos se abre y conserva todo", async ({ page }) => {
  // Mientras se prepara el almacén, la página es del mismo origen pero **sin la
  // app**: si la app abriera antes, la base de datos ya estaría en la versión 6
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
  // versión 6 (la de ahora: la app la sube siempre hasta su versión). (No se
  // mira la pantalla: el texto depende del idioma de la pasada, el almacén no.)
  await page.waitForFunction(async (nombre) => {
    const bases = await indexedDB.databases();
    const base = bases.find((b) => b.name === nombre);
    return (base?.version ?? 0) >= 6;
  }, NOMBRE);

  // Y se mira, desde el navegador, que la base de datos está en la versión 6,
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

  // La base de datos está en la versión 6 (la de ahora) y tiene la tabla de los
  // mensajes que este dispositivo no entiende.
  expect(guardado.version).toBe(6);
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

test("la base de datos de la version tres se abre y conserva todo", async ({ page }) => {
  // Mientras se prepara el almacén, la página es del mismo origen pero **sin la
  // app**: si la app abriera antes, la base de datos ya estaría en la versión 6
  // y no se podría probar la subida desde la versión 3.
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

  // Se borra la base de datos (si existe) y se crea una de la **versión 3**,
  // con las tablas de entonces y con algo guardado en ellas.
  await page.evaluate(async (nombre) => {
    await new Promise<void>((resolver, rechazar) => {
      const peticion = indexedDB.deleteDatabase(nombre);
      peticion.onsuccess = () => resolver();
      peticion.onerror = () => rechazar(peticion.error);
      peticion.onblocked = () => resolver();
    });
    const db = await new Promise<IDBDatabase>((resolver, rechazar) => {
      const peticion = indexedDB.open(nombre, 3);
      peticion.onupgradeneeded = () => {
        const db = peticion.result;
        // Las cinco tablas de la versión 3.
        db.createObjectStore("datos");
        db.createObjectStore("claves");
        db.createObjectStore("eventos");
        db.createObjectStore("dispositivos");
        db.createObjectStore("extranjeros");
      };
      peticion.onsuccess = () => resolver(peticion.result);
      peticion.onerror = () => rechazar(peticion.error);
    });
    const tx = db.transaction(["datos", "eventos", "extranjeros"], "readwrite");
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
    tx.objectStore("extranjeros").put({ id: "f1", text: "v9|algo|{}", at: 500 }, "f1");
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
  // versión 6. (No se mira la pantalla: el texto depende del idioma de la
  // pasada, el almacén no.)
  await page.waitForFunction(async (nombre) => {
    const bases = await indexedDB.databases();
    const base = bases.find((b) => b.name === nombre);
    return (base?.version ?? 0) >= 6;
  }, NOMBRE);

  // Y se mira, desde el navegador, que la base de datos está en la versión 6 y
  // que lo de la versión 3 sigue ahí.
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
    const identidad = await leer("datos", "identidad");
    const eventos = await leer("eventos", "house:h1");
    const extranjero = await leer("extranjeros", "f1");
    db.close();
    return { version, identidad, eventos, extranjero };
  }, NOMBRE);

  // La base de datos está en la versión 6.
  expect(guardado.version).toBe(6);

  // Y lo de la versión 3 sigue ahí, tal cual: la identidad, el evento y el
  // mensaje que este dispositivo no entendía.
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
  expect(guardado.extranjero).toEqual({ id: "f1", text: "v9|algo|{}", at: 500 });
});

test("la base de datos de la version cuatro se abre y conserva todo", async ({ page }) => {
  // Mientras se prepara el almacén, la página es del mismo origen pero **sin la
  // app**: si la app abriera antes, la base de datos ya estaría en la versión 6
  // y no se podría probar la subida desde la versión 4.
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

  // Se borra la base de datos (si existe) y se crea una de la **versión 4**,
  // con las tablas de entonces y con algo guardado en ellas.
  await page.evaluate(async (nombre) => {
    await new Promise<void>((resolver, rechazar) => {
      const peticion = indexedDB.deleteDatabase(nombre);
      peticion.onsuccess = () => resolver();
      peticion.onerror = () => rechazar(peticion.error);
      peticion.onblocked = () => resolver();
    });
    const db = await new Promise<IDBDatabase>((resolver, rechazar) => {
      const peticion = indexedDB.open(nombre, 4);
      peticion.onupgradeneeded = () => {
        const db = peticion.result;
        // Las cinco tablas de la versión 4.
        db.createObjectStore("datos");
        db.createObjectStore("claves");
        db.createObjectStore("eventos");
        db.createObjectStore("dispositivos");
        db.createObjectStore("extranjeros");
      };
      peticion.onsuccess = () => resolver(peticion.result);
      peticion.onerror = () => rechazar(peticion.error);
    });
    const tx = db.transaction(["datos", "eventos", "extranjeros"], "readwrite");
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
    tx.objectStore("extranjeros").put({ id: "f1", text: "v9|algo|{}", at: 500 }, "f1");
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
  // versión 6. (No se mira la pantalla: el texto depende del idioma de la
  // pasada, el almacén no.)
  await page.waitForFunction(async (nombre) => {
    const bases = await indexedDB.databases();
    const base = bases.find((b) => b.name === nombre);
    return (base?.version ?? 0) >= 6;
  }, NOMBRE);

  // Y se mira, desde el navegador, que la base de datos está en la versión 6 y
  // que lo de la versión 4 sigue ahí.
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
    const tieneApartados = db.objectStoreNames.contains("apartados");
    const identidad = await leer("datos", "identidad");
    const eventos = await leer("eventos", "house:h1");
    const extranjero = await leer("extranjeros", "f1");
    db.close();
    return { version, tieneApartados, identidad, eventos, extranjero };
  }, NOMBRE);

  // La base de datos está en la versión 6 y tiene la tabla de los apartados.
  expect(guardado.version).toBe(6);
  expect(guardado.tieneApartados).toBe(true);

  // Y lo de la versión 4 sigue ahí, tal cual: la identidad, el evento y el
  // mensaje que este dispositivo no entendía.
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
  expect(guardado.extranjero).toEqual({ id: "f1", text: "v9|algo|{}", at: 500 });
});

test("la base de datos de la version cinco se abre y conserva todo", async ({ page }) => {
  // Mientras se prepara el almacén, la página es del mismo origen pero **sin la
  // app**: si la app abriera antes, la base de datos ya estaría en la versión 6
  // y no se podría probar la subida desde la versión 5.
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

  // Se borra la base de datos (si existe) y se crea una de la **versión 5**,
  // con las tablas de entonces y con algo guardado en ellas.
  await page.evaluate(async (nombre) => {
    await new Promise<void>((resolver, rechazar) => {
      const peticion = indexedDB.deleteDatabase(nombre);
      peticion.onsuccess = () => resolver();
      peticion.onerror = () => rechazar(peticion.error);
      peticion.onblocked = () => resolver();
    });
    const db = await new Promise<IDBDatabase>((resolver, rechazar) => {
      const peticion = indexedDB.open(nombre, 5);
      peticion.onupgradeneeded = () => {
        const db = peticion.result;
        // Las seis tablas de la versión 5.
        db.createObjectStore("datos");
        db.createObjectStore("claves");
        db.createObjectStore("eventos");
        db.createObjectStore("dispositivos");
        db.createObjectStore("extranjeros");
        db.createObjectStore("apartados");
      };
      peticion.onsuccess = () => resolver(peticion.result);
      peticion.onerror = () => rechazar(peticion.error);
    });
    const tx = db.transaction(["datos", "eventos", "apartados"], "readwrite");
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
    tx.objectStore("apartados").put({
      id: "s1",
      text: "v9|algo|{}",
      at: 2000,
      setAsideAt: 5000,
    }, "s1");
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
  // versión 6.
  await page.waitForFunction(async (nombre) => {
    const bases = await indexedDB.databases();
    const base = bases.find((b) => b.name === nombre);
    return (base?.version ?? 0) >= 6;
  }, NOMBRE);

  // Y se mira, desde el navegador, que la base de datos está en la versión 6 y
  // que lo de la versión 5 sigue ahí.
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
    const identidad = await leer("datos", "identidad");
    const eventos = await leer("eventos", "house:h1");
    const apartados = await leer("apartados", "s1");
    db.close();
    return { version, identidad, eventos, apartados };
  }, NOMBRE);

  // La base de datos está en la versión 6.
  expect(guardado.version).toBe(6);

  // Y lo de la versión 5 sigue ahí, tal cual: la identidad, el evento y el
  // apartado que este dispositivo se había apartado.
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
  expect(guardado.apartados).toEqual({ id: "s1", text: "v9|algo|{}", at: 2000, setAsideAt: 5000 });
});

test("el almacen de la app guarda el desfase con la hora del servidor", async ({ page }, info) => {
  // El módulo del almacén de la app, compilado (el navegador no sabe TypeScript).
  const codigo = moduloDelAlmacen(join(info.config.rootDir, ".."));

  // Mientras se prepara el almacén, la página es del mismo origen pero **sin la
  // app**: el test no depende de la pantalla (que depende del idioma de la
  // pasada), sino del almacén.
  await page.route("**/*", async (ruta) => {
    if (ruta.request().resourceType() === "document") {
      await ruta.fulfill({
        status: 200,
        contentType: "text/html; charset=utf-8",
        body: "<!doctype html><html lang=\"es\"><head><meta charset=\"utf-8\"></head><body></body></html>",
      });
      return;
    }
    await ruta.continue();
  });

  // Y el módulo del almacén, tal cual (y el testigo del núcleo, que solo se usa
  // para `sortEvents`).
  await page.route("**/nucleo-prueba.js", (ruta) =>
    ruta.fulfill({
      status: 200,
      contentType: "text/javascript; charset=utf-8",
      body: TESTIGO_NUCLEO,
    })
  );
  await page.route("**/almacen-prueba.js", (ruta) =>
    ruta.fulfill({
      status: 200,
      contentType: "text/javascript; charset=utf-8",
      body: codigo,
    })
  );

  await page.goto("/");

  // Se abre el almacén de la app (el de verdad, el de `src/almacen`) y se
  // prueban sus métodos contra la base de datos real.
  const guardado = await page.evaluate(async (nombre) => {
    const modulo = await import("/almacen-prueba.js");
    const almacen = await modulo.IndexedDbStore.abrir(nombre);

    /** Lo que hay en la tabla `datos`, con la clave del reloj. */
    const leerReloj = async () => {
      const db = await new Promise<IDBDatabase>((resolver, rechazar) => {
        const peticion = indexedDB.open(nombre);
        peticion.onsuccess = () => resolver(peticion.result);
        peticion.onerror = () => rechazar(peticion.error);
      });
      const reloj = await new Promise<unknown>((resolver, rechazar) => {
        const peticion = db.transaction("datos", "readonly").objectStore("datos").get("reloj");
        peticion.onsuccess = () => resolver(peticion.result ?? null);
        peticion.onerror = () => rechazar(peticion.error);
      });
      db.close();
      return reloj;
    };

    // Un almacén vacío no sabe de ningún servidor: no hay desfase.
    const vacio = await almacen.loadClockOffset();

    // Se guarda el desfase con la hora del servidor (los dos).
    await almacen.saveClockOffset({ offset: -1000, serverAt: 5000 });
    const uno = await almacen.loadClockOffset();

    // Y en la base de datos de verdad está en su clave ("reloj").
    const enLaBase = await leerReloj();

    // Otro desfase **sustituye** al anterior: solo se guarda uno.
    await almacen.saveClockOffset({ offset: -2000, serverAt: 6000 });
    const dos = await almacen.loadClockOffset();

    return { vacio, uno, enLaBase, dos };
  }, NOMBRE);

  // Sin servidor, no hay desfase.
  expect(guardado.vacio).toBeNull();

  // El desfase sale tal cual, con sus dos campos.
  expect(guardado.uno).toEqual({ offset: -1000, serverAt: 5000 });

  // Y en la base de datos de verdad está en su clave ("reloj").
  expect(guardado.enLaBase).toEqual({ offset: -1000, serverAt: 5000 });

  // Otro desfase sustituye al anterior: solo se guarda uno.
  expect(guardado.dos).toEqual({ offset: -2000, serverAt: 6000 });
});

test("el almacen de la app guarda el al dia", async ({ page }, info) => {
  // El módulo del almacén de la app, compilado (el navegador no sabe TypeScript).
  const codigo = moduloDelAlmacen(join(info.config.rootDir, ".."));

  // Mientras se prepara el almacén, la página es del mismo origen pero **sin la
  // app**: el test no depende de la pantalla (que depende del idioma de la
  // pasada), sino del almacén.
  await page.route("**/*", async (ruta) => {
    if (ruta.request().resourceType() === "document") {
      await ruta.fulfill({
        status: 200,
        contentType: "text/html; charset=utf-8",
        body: "<!doctype html><html lang=\"es\"><head><meta charset=\"utf-8\"></head><body></body></html>",
      });
      return;
    }
    await ruta.continue();
  });

  // Y el módulo del almacén, tal cual (y el testigo del núcleo, que solo se usa
  // para `sortEvents`).
  await page.route("**/nucleo-prueba.js", (ruta) =>
    ruta.fulfill({
      status: 200,
      contentType: "text/javascript; charset=utf-8",
      body: TESTIGO_NUCLEO,
    })
  );
  await page.route("**/almacen-prueba.js", (ruta) =>
    ruta.fulfill({
      status: 200,
      contentType: "text/javascript; charset=utf-8",
      body: codigo,
    })
  );

  await page.goto("/");

  // Se abre el almacén de la app (el de verdad, el de `src/almacen`) y se
  // prueban sus métodos contra la base de datos real.
  const guardado = await page.evaluate(async (nombre) => {
    const modulo = await import("/almacen-prueba.js");
    const almacen = await modulo.IndexedDbStore.abrir(nombre);

    /** Lo que hay en la tabla `datos`, tal cual (para mirar dentro). */
    const leerDatos = async () => {
      const db = await new Promise<IDBDatabase>((resolver, rechazar) => {
        const peticion = indexedDB.open(nombre);
        peticion.onsuccess = () => resolver(peticion.result);
        peticion.onerror = () => rechazar(peticion.error);
      });
      const leer = async (clave: string): Promise<unknown> =>
        await new Promise((resolver, rechazar) => {
          const peticion = db.transaction("datos", "readonly").objectStore("datos").get(clave);
          peticion.onsuccess = () => resolver(peticion.result ?? null);
          peticion.onerror = () => rechazar(peticion.error);
        });
      const alDia = await leer("al_dia");
      const descartados = await leer("descartados_ajenos");
      const fallos = await leer("fallos_extranjeros");
      db.close();
      return { alDia, descartados, fallos };
    };

    // El «al día»: se guarda y sale tal cual, con sus cuatro campos.
    await almacen.saveUpToDate({ version: "0.1.0", proto: 1, coreProto: 1, at: 1000 });
    const primera = await almacen.loadUpToDate();

    // Y en la base de datos de verdad está en su clave, con los cuatro campos.
    const datosConAlDia = await leerDatos();

    // Otra confirmación **sustituye** a la anterior: solo se guarda una.
    await almacen.saveUpToDate({ version: "0.2.0", proto: 2, coreProto: 1, at: 2000 });
    const segunda = await almacen.loadUpToDate();

    // Se caduca: ya no está al día.
    await almacen.clearUpToDate();
    const trasCaducar = await almacen.loadUpToDate();

    // Caducar lo que no hay **no** es un error: no lanza.
    let fallo: string | null = null;
    try {
      await almacen.clearUpToDate();
    } catch (error) {
      fallo = String(error);
    }

    // El contador de los descartados: **acumula** y **no baja**.
    const descartados: number[] = [];
    await almacen.addDiscarded(3);
    descartados.push(await almacen.loadDiscardedCount());
    await almacen.addDiscarded(2);
    descartados.push(await almacen.loadDiscardedCount());
    await almacen.addDiscarded(0);
    descartados.push(await almacen.loadDiscardedCount());
    await almacen.addDiscarded(-4);
    descartados.push(await almacen.loadDiscardedCount());

    // El de los que no se pudieron guardar: se **pone**, no se suma, y no es
    // negativo.
    const fallos: number[] = [];
    await almacen.setForeignSaveErrors(2);
    fallos.push(await almacen.loadForeignSaveErrors());
    await almacen.setForeignSaveErrors(5);
    fallos.push(await almacen.loadForeignSaveErrors());
    await almacen.setForeignSaveErrors(0);
    fallos.push(await almacen.loadForeignSaveErrors());
    await almacen.setForeignSaveErrors(-5);
    fallos.push(await almacen.loadForeignSaveErrors());

    // Y lo que queda en la base de datos de verdad, al final.
    const datosAlFinal = await leerDatos();

    return {
      primera,
      segunda,
      trasCaducar,
      fallo,
      descartados,
      fallos,
      datosConAlDia,
      datosAlFinal,
    };
  }, NOMBRE);

  // El «al día» sale tal cual, con sus cuatro campos.
  expect(guardado.primera).toEqual({ version: "0.1.0", proto: 1, coreProto: 1, at: 1000 });

  // Y en la base de datos está en su clave ("al_dia"), con los cuatro campos.
  expect(guardado.datosConAlDia.alDia).toEqual({
    version: "0.1.0",
    proto: 1,
    coreProto: 1,
    at: 1000,
  });

  // La nueva confirmación sustituye a la anterior.
  expect(guardado.segunda).toEqual({ version: "0.2.0", proto: 2, coreProto: 1, at: 2000 });

  // Caducada: ya no está al día, y su clave se borró de la base de datos.
  expect(guardado.trasCaducar).toBeNull();
  expect(guardado.datosAlFinal.alDia).toBeNull();

  // Caducar lo que no hay no lanza.
  expect(guardado.fallo).toBeNull();

  // El contador de los descartados: acumula y no baja (3, luego 2 → 5).
  expect(guardado.descartados).toEqual([3, 5, 5, 5]);
  expect(guardado.datosAlFinal.descartados).toBe(5);

  // El de los que no se pudieron guardar: se pone (2, luego 5 → 5) y nunca es
  // negativo.
  expect(guardado.fallos).toEqual([2, 5, 0, 0]);
  expect(guardado.datosAlFinal.fallos).toBe(0);
});

test("el almacen de la app guarda los apartados", async ({ page }, info) => {
  // El módulo del almacén de la app, compilado (el navegador no sabe TypeScript).
  const codigo = moduloDelAlmacen(join(info.config.rootDir, ".."));

  // Mientras se prepara el almacén, la página es del mismo origen pero **sin la
  // app**: el test no depende de la pantalla (que depende del idioma de la
  // pasada), sino del almacén.
  await page.route("**/*", async (ruta) => {
    if (ruta.request().resourceType() === "document") {
      await ruta.fulfill({
        status: 200,
        contentType: "text/html; charset=utf-8",
        body: "<!doctype html><html lang=\"es\"><head><meta charset=\"utf-8\"></head><body></body></html>",
      });
      return;
    }
    await ruta.continue();
  });

  // Y el módulo del almacén, tal cual (y el testigo del núcleo, que solo se usa
  // para `sortEvents`).
  await page.route("**/nucleo-prueba.js", (ruta) =>
    ruta.fulfill({
      status: 200,
      contentType: "text/javascript; charset=utf-8",
      body: TESTIGO_NUCLEO,
    })
  );
  await page.route("**/almacen-prueba.js", (ruta) =>
    ruta.fulfill({
      status: 200,
      contentType: "text/javascript; charset=utf-8",
      body: codigo,
    })
  );

  await page.goto("/");

  // Se abre el almacén de la app (el de verdad, el de `src/almacen`) y se
  // prueban sus métodos contra la base de datos real.
  const guardado = await page.evaluate(async (nombre) => {
    const modulo = await import("/almacen-prueba.js");
    const almacen = await modulo.IndexedDbStore.abrir(nombre);

    /** Lo que hay en la base de datos de verdad (la tabla y la clave). */
    const leerBase = async () => {
      const db = await new Promise<IDBDatabase>((resolver, rechazar) => {
        const peticion = indexedDB.open(nombre);
        peticion.onsuccess = () => resolver(peticion.result);
        peticion.onerror = () => rechazar(peticion.error);
      });
      const mensajes = await new Promise<unknown[]>((resolver, rechazar) => {
        const peticion = db.transaction("apartados", "readonly").objectStore("apartados").getAll();
        peticion.onsuccess = () => resolver(peticion.result);
        peticion.onerror = () => rechazar(peticion.error);
      });
      const candidato = await new Promise<unknown>((resolver, rechazar) => {
        const peticion = db.transaction("datos", "readonly").objectStore("datos")
          .get("al_dia_candidato");
        peticion.onsuccess = () => resolver(peticion.result ?? null);
        peticion.onerror = () => rechazar(peticion.error);
      });
      db.close();
      return { mensajes, candidato };
    };

    // Un almacén vacío no tiene apartados ni candidato.
    const vacio = await almacen.loadSetAside();
    const candidatoVacio = await almacen.loadUpToDateCandidate();

    // Un apartado se guarda tal cual: con su texto, su momento y cuándo se
    // apartó (la **hora del servidor** de la lectura que lo apartó).
    await almacen.saveSetAside([{ id: "s1", text: "v9|algo|{}", at: 2000, setAsideAt: 5000 }]);
    const uno = await almacen.loadSetAside();

    // Apartar más **añade**: los que ya estaban siguen ahí.
    await almacen.saveSetAside([{ id: "s2", text: "v9|otro|{}", at: 1000, setAsideAt: 6000 }]);
    const dos = await almacen.loadSetAside();

    // Un id que ya estaba **no se repite** ni se cambia: el primero que llegó se
    // queda (con su texto, su momento y su `setAsideAt`).
    await almacen.saveSetAside([{ id: "s1", text: "cambiado", at: 9999, setAsideAt: 9999 }]);
    const trasRepetir = await almacen.loadSetAside();

    // Y en la base de datos de verdad están en su tabla, por id.
    const enLaBase = await leerBase();

    // Quitar un apartado lo quita (y solo a él).
    await almacen.removeSetAside(["s1"]);
    const trasQuitar = await almacen.loadSetAside();

    // Quitar un id que no está no lanza y no cambia nada.
    let fallo: string | null = null;
    try {
      await almacen.removeSetAside(["no-existe"]);
    } catch (error) {
      fallo = String(error);
    }

    // El **candidato** del «al día»: se guarda tal cual, con sus cuatro campos.
    await almacen.saveUpToDateCandidate({
      version: "0.1.0",
      proto: 1,
      coreProto: 1,
      serverAt: 5000,
    });
    const primerCandidato = await almacen.loadUpToDateCandidate();

    // Otro candidato **sustituye** a la anterior: solo se guarda uno.
    await almacen.saveUpToDateCandidate({
      version: "0.2.0",
      proto: 2,
      coreProto: 1,
      serverAt: 6000,
    });
    const segundoCandidato = await almacen.loadUpToDateCandidate();

    // Y en la base de datos de verdad está en su clave ("al_dia_candidato").
    const conCandidato = await leerBase();

    // Se caduca: ya no vale.
    await almacen.clearUpToDateCandidate();
    const trasCaducar = await almacen.loadUpToDateCandidate();

    // Caducar lo que no hay **no** es un error: no lanza.
    let falloCandidato: string | null = null;
    try {
      await almacen.clearUpToDateCandidate();
    } catch (error) {
      falloCandidato = String(error);
    }

    // Y lo que queda en la base de datos de verdad, al final.
    const alFinal = await leerBase();

    return {
      vacio,
      candidatoVacio,
      uno,
      dos,
      trasRepetir,
      enLaBase,
      trasQuitar,
      fallo,
      primerCandidato,
      segundoCandidato,
      conCandidato,
      trasCaducar,
      falloCandidato,
      alFinal,
    };
  }, NOMBRE);

  // Un almacén vacío no tiene apartados ni candidato.
  expect(guardado.vacio).toEqual([]);
  expect(guardado.candidatoVacio).toBeNull();

  // Un apartado sale tal cual, con sus cuatro campos.
  expect(guardado.uno.length).toBe(1);
  expect(guardado.uno[0]).toEqual({ id: "s1", text: "v9|algo|{}", at: 2000, setAsideAt: 5000 });

  // Apartar más **añade**: los dos están.
  expect(guardado.dos.length).toBe(2);

  // Y salen del más antiguo al más reciente (por su `at`): aquí el "s2" es el
  // más antiguo, aunque su id sea mayor.
  expect(guardado.dos.map((mensaje) => mensaje.id)).toEqual(["s2", "s1"]);

  // Un id repetido **no se cambia**: el primero que llegó se queda.
  expect(guardado.trasRepetir.length).toBe(2);
  const s1 = guardado.trasRepetir.find((mensaje) => mensaje.id === "s1");
  expect(s1).toEqual({ id: "s1", text: "v9|algo|{}", at: 2000, setAsideAt: 5000 });

  // En la base de datos de verdad están en su tabla ("apartados"), por id.
  expect(guardado.enLaBase.mensajes).toEqual([
    { id: "s1", text: "v9|algo|{}", at: 2000, setAsideAt: 5000 },
    { id: "s2", text: "v9|otro|{}", at: 1000, setAsideAt: 6000 },
  ]);

  // Quitar un apartado lo quita (y solo a él).
  expect(guardado.trasQuitar.length).toBe(1);
  expect(guardado.trasQuitar[0].id).toBe("s2");

  // Quitar un id que no está no lanza.
  expect(guardado.fallo).toBeNull();

  // El candidato sale tal cual, con sus cuatro campos.
  expect(guardado.primerCandidato).toEqual({
    version: "0.1.0",
    proto: 1,
    coreProto: 1,
    serverAt: 5000,
  });

  // La nueva sustituye a la anterior (solo se guarda uno).
  expect(guardado.segundoCandidato).toEqual({
    version: "0.2.0",
    proto: 2,
    coreProto: 1,
    serverAt: 6000,
  });

  // Y en la base de datos está en su clave ("al_dia_candidato").
  expect(guardado.conCandidato.candidato).toEqual({
    version: "0.2.0",
    proto: 2,
    coreProto: 1,
    serverAt: 6000,
  });

  // Caducado: ya no vale, y su clave se borró de la base de datos.
  expect(guardado.trasCaducar).toBeNull();
  expect(guardado.alFinal.candidato).toBeNull();

  // Y caducar lo que no hay no lanza.
  expect(guardado.falloCandidato).toBeNull();

  // El apartado que queda sigue en la base de datos de verdad.
  expect(guardado.alFinal.mensajes).toEqual([
    { id: "s2", text: "v9|otro|{}", at: 1000, setAsideAt: 6000 },
  ]);
});

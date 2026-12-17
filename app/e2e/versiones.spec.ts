// Los avisos de las versiones: el aviso de los cambios por ver (cuántos hay y
// el botón de actualizar), el aviso suave (hay cambios hechos con una versión
// más nueva), la pantalla de «Actualización necesaria» (la versión publicada
// obliga a actualizar), el aviso fijo de la casa que hay que actualizar (con
// sus botones desactivados) y el «espacio nuevo» de la lista de casas.
//
// Los sucesos que se meten en el libro de la casa (un `kind` inventado y el
// `book_requires`) van **firmados**, como los firma el núcleo: si no, el
// núcleo no los cuenta (comprueba la firma al plegar el libro).
import { expect, type Page, test } from "@playwright/test";
import { ed25519 } from "@noble/curves/ed25519.js";
import {
  cerrarAvisoCookies,
  crearCasa,
  crearCuenta,
  desbloquear,
  revisar,
  sinErrores,
  textos,
  type Textos,
  vigilar,
} from "./ayudas.ts";

/** El nombre de la casa del recorrido. */
const CASA = "Piso de la playa";

/**
 * La **cabecera `Date`** de las respuestas del `version.json`: la **hora del servidor** (la única que
 * vale: la del dispositivo puede estar muy mal).
 */
const FECHA_DEL_SERVIDOR = "Tue, 15 Dec 2026 10:00:00 GMT";

/**
 * La cabecera `Date` de una lectura: la hora del servidor, **dos horas** después de la anterior.
 *
 * Las dos lecturas que confirman el «al día» tienen que estar separadas **una hora de servidor**: si
 * todas las lecturas tuvieran la misma hora, la segunda nunca confirmaría.
 */
function fechaDelServidor(lectura: number): string {
  const HORA_DEL_SERVIDOR = 1_797_328_800_000;
  return new Date(HORA_DEL_SERVIDOR + lectura * 2 * 3_600_000).toUTCString();
}

test("el aviso de una version mas nueva sale en la casa y en la cuenta", async ({ page }, info) => {
  const t = textos(info);
  const errores = vigilar(page);

  await crearCuenta(page, t);
  const casaId = await crearCasa(page, t);

  // Sin nada de una versión más nueva, el aviso no sale.
  await page.goto(`/#/casa/${casaId}`);
  await expect(page.getByText(t["actualizar.aviso"])).toHaveCount(0);
  await expect(page.getByText(t["compat.porVer.one"])).toHaveCount(0);
  await page.goto("/#/cuenta");
  await expect(page.getByText(t["actualizar.aviso"])).toHaveCount(0);
  await expect(page.getByText(t["compat.porVer.one"])).toHaveCount(0);

  // En el libro de la casa, un suceso de un `kind` inventado (de una versión
  // más nueva): esta versión no lo entiende, pero lo guarda.
  await meterEvento(page, casaId, "zz_future", { "_futuro": 1 });

  // Se recarga la página (la cuenta pide la contraseña) y se entra.
  await page.reload();
  await desbloquear(page, t);

  // En la casa, el aviso sale arriba (sin tapar nada). Es el de los cambios
  // por ver (este suceso es uno de los que no se pueden enseñar).
  await page.goto(`/#/casa/${casaId}`);
  await expect(page.getByText(t["compat.porVer.one"])).toBeVisible();
  await revisar(page, "La casa (con el aviso de la versión)");

  // Y en «Tu cuenta» también.
  await page.goto("/#/cuenta");
  await expect(page.getByText(t["compat.porVer.one"])).toBeVisible();
  await revisar(page, "Tu cuenta (con el aviso de la versión)");

  sinErrores(errores);
});

test("cambios por ver: sale cuántos hay y el botón de actualizar", async ({ page }, info) => {
  const t = textos(info);
  const errores = vigilar(page);

  await crearCuenta(page, t);
  const casaId = await crearCasa(page, t);

  // Tres sucesos que esta versión no entiende (de una versión más nueva): los
  // tres son cambios por ver.
  await meterEvento(page, casaId, "zz_future", { "_futuro": 1 });
  await meterEvento(page, casaId, "zz_future", { "_futuro": 2 });
  await meterEvento(page, casaId, "zz_future", { "_futuro": 3 });

  await page.reload();
  await desbloquear(page, t);

  // En «Mis casas»: el aviso dice cuántos hay y pide actualizar.
  await page.goto("/#/casas");
  const aviso = page.getByRole("status").filter({
    hasText: t["compat.porVer.other"].replace("{n}", "3"),
  });
  await expect(aviso).toBeVisible();
  await expect(aviso.getByRole("button", { name: t["actualizar.boton"] })).toBeVisible();
  await revisar(page, "Mis casas (con los cambios por ver)");

  // En la casa, lo mismo.
  await page.goto(`/#/casa/${casaId}`);
  await expect(
    page.getByRole("status").filter({ hasText: t["compat.porVer.other"].replace("{n}", "3") }),
  ).toBeVisible();
  await revisar(page, "La casa (con los cambios por ver)");

  // Y en «Tu cuenta».
  await page.goto("/#/cuenta");
  await expect(
    page.getByRole("status").filter({ hasText: t["compat.porVer.other"].replace("{n}", "3") }),
  ).toBeVisible();
  await revisar(page, "Tu cuenta (con los cambios por ver)");

  // Con uno solo, el aviso dice «1 cambio» (en singular).
  await dejarUnSuceso(page, casaId, "zz_future");
  await page.reload();
  await desbloquear(page, t);

  await page.goto("/#/casas");
  const avisoDeUno = page.getByRole("status").filter({ hasText: t["compat.porVer.one"] });
  await expect(avisoDeUno).toBeVisible();
  await expect(avisoDeUno.getByRole("button", { name: t["actualizar.boton"] })).toBeVisible();
  // Y ya no sale el de tres.
  await expect(
    page.getByRole("status").filter({ hasText: t["compat.porVer.other"].replace("{n}", "3") }),
  ).toHaveCount(0);
  await revisar(page, "Mis casas (con un cambio por ver)");

  sinErrores(errores);
});

test("una version nueva obligatoria para las cuentas para la app", async ({ page }, info) => {
  const t = textos(info);
  const errores = vigilar(page);

  // El aviso de cookies (la primera vez) se cierra: así el único botón de la
  // pantalla es el de actualizar.
  await page.goto("/");
  await cerrarAvisoCookies(page, t);

  // Sin un `version.json` que obligue a actualizar, esa pantalla no sale.
  await expect(page.getByRole("heading", { name: t["actualizar.necesaria.titulo"] })).toHaveCount(0);

  // Con un `version.json` que obliga a actualizar (y con una versión mayor que
  // la de la app), sale la pantalla entera.
  await page.route("**/version.json*", (ruta) =>
    ruta.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ version: "99.0.0", proto: 2, required: true, note: "" }),
    }));
  await page.reload();

  await expect(page.getByRole("heading", { name: t["actualizar.necesaria.titulo"] })).toBeVisible();
  await expect(page.getByText(t["actualizar.necesaria.texto"])).toBeVisible();
  // Y el único botón es el de «Actualizar la app».
  await expect(page.getByRole("button", { name: t["actualizar.boton"] })).toBeVisible();
  await expect(page.getByRole("button")).toHaveCount(1);
  await revisar(page, "Actualización necesaria");

  sinErrores(errores);
});

test("una casa que necesita una version mas nueva no deja cambiar nada", async ({ page }, info) => {
  const t = textos(info);
  const errores = vigilar(page);

  await crearCuenta(page, t);
  const casaId = await crearCasa(page, t);

  // En el libro de la casa, un `book_requires` de una versión más nueva: la
  // casa se ve como estaba antes de él.
  await meterEvento(page, casaId, "book_requires", { proto: 99, reason: "feature" });

  await page.reload();
  await desbloquear(page, t);

  await page.goto(`/#/casa/${casaId}`);
  // El aviso fijo de la casa: con el nombre de la casa y no se puede cerrar.
  const aviso = page.getByRole("status").filter({ hasText: CASA });
  await expect(aviso).toBeVisible();
  await expect(aviso.getByRole("button")).toHaveCount(0);

  // Los botones que cambian algo de esa casa salen desactivados: al pulsarlos
  // sale el mensaje de `update_required` (y no dejan cambiar nada).
  const miembros = page.getByRole("button", { name: t["casa.miembros"] });
  await expect(miembros).toHaveAttribute("aria-disabled", "true");
  // El botón sale desactivado con `aria-disabled` (así avisa de por qué al
  // pulsarlo), así que el navegador sí lo pulsa: Playwright lo tiene por
  // desactivado y hay que forzarlo.
  await miembros.click({ force: true });
  await expect(page.getByText(t["error.update_required"])).toBeVisible();
  // Y sigue en la casa: no se ha ido a ninguna parte.
  await expect(page).toHaveURL(new RegExp(`/#/casa/${casaId}$`));

  await revisar(page, "La casa (con el aviso fijo)");

  sinErrores(errores);
});

test("un espacio de un tipo desconocido sale como un hueco en la lista de casas", async ({
  page,
}, info) => {
  const t = textos(info);
  const errores = vigilar(page);

  await crearCuenta(page, t);

  // Un libro de un tipo que esta versión no conoce (es de una versión más
  // nueva): se guarda, pero no se puede abrir.
  await meterLibroDesconocido(page, "plan:xyz");

  await page.reload();
  await desbloquear(page, t);

  await page.goto("/#/casas");
  await expect(page.getByText(t["actualizar.espacio.titulo"])).toBeVisible();
  await expect(page.getByText(t["actualizar.espacio"])).toBeVisible();
  await revisar(page, "Mis casas (con el espacio nuevo)");

  sinErrores(errores);
});

test("la app se confirma al dia y se olvida cuando hay una version mayor", async ({ page }, info) => {
  const t = textos(info);
  const errores = vigilar(page);

  // El `version.json` se sustituye **antes** de que la app lo pida: si se
  // pusiera después, la app ya habría leído el de verdad (el de
  // `app/public/version.json`, que es el de la app) y se confirmaría el «al
  // día» con ese.
  let publicado = { version: "0.1.0", proto: 1, required: false, note: "" };
  // Cada lectura lleva una **hora del servidor** distinta (dos horas más que la
  // anterior): hacen falta **dos** lecturas separadas una hora de servidor para
  // confirmar el «al día».
  let lecturas = 0;
  const fechas: string[] = [];
  await page.route("**/version.json*", (ruta) => {
    const fecha = fechaDelServidor(lecturas++);
    fechas.push(fecha);
    return ruta.fulfill({
      status: 200,
      contentType: "application/json",
      headers: { Date: fecha },
      body: JSON.stringify(publicado),
    });
  });

  // 1 · Con un `version.json` **igual** a la app, la app está al día: pero la
  // **primera** lectura solo guarda el **candidato** (al crear la cuenta, que
  // es cuando se abre el cliente): una sola lectura **no** confirma.
  await crearCuenta(page, t);
  const candidato = await leerAlDiaCandidato(page);
  expect(candidato?.version).toBe("0.1.0");
  expect(candidato?.proto).toBe(1);
  // Y su hora es la **del servidor** (la de la cabecera `Date`), no la del
  // dispositivo.
  expect(fechas.map((fecha) => Date.parse(fecha))).toContain(candidato?.serverAt);

  // 4 · Una **segunda** lectura (recargando y desbloqueando otra vez, que
  // también abre el cliente) **confirma**: ya está guardado el «al día».
  await page.reload();
  await desbloquear(page, t);
  await esperarAbierta(page);
  const alDia = await leerAlDia(page);
  expect(alDia?.version).toBe("0.1.0");
  expect(alDia?.proto).toBe(1);

  // 2 · Con un `version.json` **mayor**, la app ya no está al día: se borra la
  // confirmación y el candidato.
  publicado = { version: "99.0.0", proto: 2, required: false, note: "" };
  await page.reload();
  await desbloquear(page, t);
  await esperarAbierta(page);
  expect(await leerAlDia(page)).toBeNull();
  expect(await leerAlDiaCandidato(page)).toBeNull();

  // 3 · **Sin red** no se confirma nada (ni se borra lo que ya estaba
  // confirmado: aquí no hay nada confirmado, así que sigue sin haberlo).
  // Lo publicado vuelve a ser el de la app: así se ve que **no** se leyó nada
  // (si se leyera, se guardaría el candidato).
  publicado = { version: "0.1.0", proto: 1, required: false, note: "" };
  await page.route("**/version.json*", (ruta) => ruta.abort());
  await page.reload();
  await desbloquear(page, t);
  await esperarAbierta(page);
  expect(await leerAlDia(page)).toBeNull();
  expect(await leerAlDiaCandidato(page)).toBeNull();

  // La petición abortada la apunta el navegador como un error en la consola
  // (es justo lo que se prueba aquí), así que no cuenta como un fallo de la app.
  sinErrores(errores.filter((e) => !/ERR_FAILED|Failed to load resource/.test(e)));
});

test("el version json se lee sin cache", async ({ page }, info) => {
  const t = textos(info);
  const errores = vigilar(page);

  // Las URLs que pide el navegador: cada lectura va con su `?t=…`.
  const pedidas: string[] = [];
  await page.route("**/version.json*", (ruta) => {
    pedidas.push(ruta.request().url());
    return ruta.fulfill({
      status: 200,
      contentType: "application/json",
      headers: { Date: FECHA_DEL_SERVIDOR },
      body: JSON.stringify({ version: "0.1.0", proto: 1, required: false, note: "" }),
    });
  });

  await crearCuenta(page, t);

  // Dos lecturas: la de `abrirCliente` (al abrir la cuenta) y la del arranque
  // (la pantalla de «Actualización necesaria»).
  await expect.poll(() => pedidas.length, { timeout: 20_000 }).toBeGreaterThanOrEqual(2);

  // Cada URL lleva su `?t=…` (un número al azar, en base 36).
  const etiquetas = pedidas.map((url) => new URL(url).searchParams.get("t"));
  for (const etiqueta of etiquetas) {
    expect(etiqueta, "el ?t= de la petición del version.json").not.toBeNull();
    expect(etiqueta).toMatch(/^[0-9a-z]+$/);
  }
  // Y **dos** lecturas seguidas **no** tienen el mismo `t`: es un número al
  // azar, no la hora (la hora del dispositivo sería la misma en las dos).
  expect(new Set(etiquetas).size).toBe(etiquetas.length);

  sinErrores(errores);
});

test("el version json incompleto no confirma nada", async ({ page }, info) => {
  const t = textos(info);
  const errores = vigilar(page);

  // El `version.json` se sustituye **antes** de que la app lo pida: si se
  // pusiera después, la app ya habría leído el de verdad (el de
  // `app/public/version.json`, que es el de la app) y se habría guardado el
  // candidato.
  await servirVersionJson(page, { version: "0.1.0", required: false, note: "" }, FECHA_DEL_SERVIDOR);

  // 1 · Sin `proto`: la lectura **no vale** (no se confirma nada).
  await crearCuenta(page, t);
  expect(await leerAlDia(page)).toBeNull();
  expect(await leerAlDiaCandidato(page)).toBeNull();

  // 2 · Sin `version`: tampoco vale.
  await servirVersionJson(page, { proto: 1, required: false, note: "" }, FECHA_DEL_SERVIDOR);
  await leerUnVersionJson(page, t);
  expect(await leerAlDia(page)).toBeNull();
  expect(await leerAlDiaCandidato(page)).toBeNull();

  // 3 · Sin la cabecera `Date` (sin hora del servidor): tampoco vale.
  await servirVersionJson(page, { version: "0.1.0", proto: 1, required: false, note: "" }, null);
  await leerUnVersionJson(page, t);
  expect(await leerAlDia(page)).toBeNull();
  expect(await leerAlDiaCandidato(page)).toBeNull();

  // 4 · Con una `version` **menor** que la de la app: lo publicado es más viejo
  // (una caché): no se confirma nada.
  await servirVersionJson(page, { version: "0.0.1", proto: 1, required: false, note: "" }, FECHA_DEL_SERVIDOR);
  await leerUnVersionJson(page, t);
  expect(await leerAlDia(page)).toBeNull();
  expect(await leerAlDiaCandidato(page)).toBeNull();

  // 5 · Con un `proto` **menor** que el de esta versión: tampoco.
  await servirVersionJson(page, { version: "0.1.0", proto: 0, required: false, note: "" }, FECHA_DEL_SERVIDOR);
  await leerUnVersionJson(page, t);
  expect(await leerAlDia(page)).toBeNull();
  expect(await leerAlDiaCandidato(page)).toBeNull();

  // 6 · Con una cabecera `Date` que **no se entiende**: la lectura tampoco vale.
  await servirVersionJson(page, { version: "0.1.0", proto: 1, required: false, note: "" }, "no es una fecha");
  await leerUnVersionJson(page, t);
  expect(await leerAlDia(page)).toBeNull();
  expect(await leerAlDiaCandidato(page)).toBeNull();

  // Y el caso bueno: con la `version`, el `proto` y la hora del servidor, la
  // lectura **vale**: se guarda el candidato (con la hora del servidor).
  await servirVersionJson(page, { version: "0.1.0", proto: 1, required: false, note: "" }, FECHA_DEL_SERVIDOR);
  await leerUnVersionJson(page, t);
  const candidato = await leerAlDiaCandidato(page);
  expect(candidato?.version).toBe("0.1.0");
  expect(candidato?.proto).toBe(1);
  expect(candidato?.serverAt).toBe(Date.parse(FECHA_DEL_SERVIDOR));

  sinErrores(errores);
});

/* ---------- La hora del dispositivo ---------- */

test("reloj mal: sale el aviso y la fecha propuesta es la buena", async ({ page }, info) => {
  const t = textos(info);
  const errores = vigilar(page);

  // El reloj del **navegador** está en el año 2000 (la pila de la BIOS
  // gastada): el dispositivo arranca con la fecha mal.
  await page.clock.setFixedTime(new Date("2000-01-01T00:00:00Z"));

  // El servidor, en cambio, dice que es el 15 de diciembre de 2026 (su
  // cabecera `Date`).
  await servirVersionJson(
    page,
    { version: "0.1.0", proto: 1, required: false, note: "" },
    FECHA_DEL_SERVIDOR,
  );

  await crearCuenta(page, t);
  const casaId = await crearCasa(page, t);

  // En «Mis casas» sale el aviso: la hora de este dispositivo no es buena
  // (aunque la app usa la del servidor).
  await page.goto("/#/casas");
  await expect(page.getByText(t["reloj.mal"])).toBeVisible();
  await revisar(page, "Mis casas (con el aviso del reloj)");

  // Y el formulario del gasto nuevo propone la fecha **buena** (la del
  // servidor), no la del reloj del dispositivo.
  await page.goto(`/#/casa/${casaId}/gasto/nuevo`);
  await expect(page.getByLabel(t["gastos.nuevo.desde"])).toHaveValue("2026-12");
  await revisar(page, "Nuevo gasto (con la hora buena)");

  sinErrores(errores);
});

/* ---------- El «al día» del almacén ---------- */

/**
 * Lo que hay en la clave «al_dia» del almacén del dispositivo (la confirmación
 * de que la app está al día), o `null` si no hay ninguna.
 */
async function leerAlDia(page: Page): Promise<{ version: string; proto: number } | null> {
  const valor: unknown = await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolver, rechazar) => {
      const peticion = indexedDB.open("cuentasdecasa");
      peticion.onsuccess = () => resolver(peticion.result);
      peticion.onerror = () => rechazar(peticion.error);
    });
    const guardado = await new Promise<unknown>((resolver, rechazar) => {
      const peticion = db.transaction("datos", "readonly").objectStore("datos").get("al_dia");
      peticion.onsuccess = () => resolver(peticion.result ?? null);
      peticion.onerror = () => rechazar(peticion.error);
    });
    db.close();
    return guardado;
  });
  if (!esRegistro(valor)) return null;
  return {
    version: typeof valor.version === "string" ? valor.version : "",
    proto: typeof valor.proto === "number" ? valor.proto : 0,
  };
}

/**
 * Lo que hay en la clave «al_dia_candidato» del almacén del dispositivo (la
 * **primera** de las dos lecturas que hacen falta para confirmar el «al día»),
 * o `null` si no hay ninguno.
 */
async function leerAlDiaCandidato(
  page: Page,
): Promise<{ version: string; proto: number; serverAt: number } | null> {
  const valor: unknown = await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolver, rechazar) => {
      const peticion = indexedDB.open("cuentasdecasa");
      peticion.onsuccess = () => resolver(peticion.result);
      peticion.onerror = () => rechazar(peticion.error);
    });
    const guardado = await new Promise<unknown>((resolver, rechazar) => {
      const peticion = db.transaction("datos", "readonly").objectStore("datos")
        .get("al_dia_candidato");
      peticion.onsuccess = () => resolver(peticion.result ?? null);
      peticion.onerror = () => rechazar(peticion.error);
    });
    db.close();
    return guardado;
  });
  if (!esRegistro(valor)) return null;
  return {
    version: typeof valor.version === "string" ? valor.version : "",
    proto: typeof valor.proto === "number" ? valor.proto : 0,
    serverAt: typeof valor.serverAt === "number" ? valor.serverAt : 0,
  };
}

/**
 * Sirve un `version.json` con la cabecera `Date` dada (o **sin** ella, si la
 * fecha es `null`).
 */
async function servirVersionJson(page: Page, cuerpo: unknown, fecha: string | null): Promise<void> {
  await page.unroute("**/version.json*");
  await page.route("**/version.json*", (ruta) =>
    ruta.fulfill({
      status: 200,
      contentType: "application/json",
      ...(fecha === null ? {} : { headers: { Date: fecha } }),
      body: JSON.stringify(cuerpo),
    }));
}

/**
 * Vuelve a leer el `version.json` (recargando la página y desbloqueando la
 * cuenta otra vez: al desbloquear se abre el cliente, que es quien lo lee).
 */
async function leerUnVersionJson(page: Page, t: Textos): Promise<void> {
  await page.reload();
  await desbloquear(page, t);
  await esperarAbierta(page);
}

/** Si un valor es un objeto (con lo que se puede leer de él). */
function esRegistro(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === "object" && valor !== null && !Array.isArray(valor);
}

/**
 * Que la sesión esté abierta (la app ya ha abierto el cliente).
 *
 * Las pestañas solo salen con la sesión abierta, y el cliente se abre antes:
 * así, cuando se ven, la comprobación del «al día» ya ha terminado.
 */
async function esperarAbierta(page: Page): Promise<void> {
  await expect(page.locator(".pestanas")).toBeVisible();
}

/* ---------- El suceso que se mete en el libro de la casa ---------- */

/** Un suceso del libro, tal y como se guarda en el almacén del dispositivo. */
interface Evento {
  v: 1;
  id: string;
  book: string;
  author: string;
  device: string;
  seq: number;
  lamport: number;
  at: number;
  kind: string;
  data: Record<string, unknown>;
  sig: string;
}

/**
 * Mete un suceso en el libro de una casa, **firmado** como lo firma el núcleo.
 *
 * El núcleo comprueba la firma de los sucesos al plegar el libro (los que no
 * la tienen no cuentan), así que el suceso se firma aquí con la clave de la
 * persona del dispositivo: la misma firma Ed25519 y el mismo JSON canónico que
 * usa el núcleo.
 */
async function meterEvento(
  page: Page,
  casaId: string,
  kind: string,
  data: Record<string, unknown>,
): Promise<void> {
  const libro = `house:${casaId}`;
  // Del navegador: la identidad (la clave de firma) y los sucesos del libro.
  const leido = await page.evaluate(async (nombre) => {
    const db = await new Promise<IDBDatabase>((resolver, rechazar) => {
      const peticion = indexedDB.open("cuentasdecasa");
      peticion.onsuccess = () => resolver(peticion.result);
      peticion.onerror = () => rechazar(peticion.error);
    });
    const leer = async <T>(tabla: string, clave: IDBValidKey): Promise<T> =>
      await new Promise((resolver, rechazar) => {
        const peticion = db.transaction(tabla, "readonly").objectStore(tabla).get(clave);
        peticion.onsuccess = () => resolver(peticion.result as T);
        peticion.onerror = () => rechazar(peticion.error);
      });
    const identidad = await leer<{ personId: string; deviceId: string; signingKey: string }>(
      "datos",
      "identidad",
    );
    const eventos = await leer<Evento[]>("eventos", nombre);
    db.close();
    return { identidad, eventos: eventos ?? [] };
  }, libro);

  // El suceso: el siguiente del autor en este libro (sin huecos) y con el
  // reloj lógico siguiente.
  const seq = leido.eventos
    .filter((e) => e.author === leido.identidad.personId)
    .reduce((max, e) => Math.max(max, e.seq), 0) + 1;
  const lamport = leido.eventos.reduce((max, e) => Math.max(max, e.lamport), 0) + 1;
  const sinFirmar = {
    v: 1,
    id: crypto.randomUUID(),
    book: libro,
    author: leido.identidad.personId,
    device: leido.identidad.deviceId,
    seq,
    lamport,
    at: Date.now(),
    kind,
    data,
  };
  const evento: Evento = { ...sinFirmar, sig: firmar(sinFirmar, leido.identidad.signingKey) };

  // Al almacén del dispositivo, con el resto de los sucesos del libro.
  await page.evaluate(async ({ nombre, nuevo }) => {
    const db = await new Promise<IDBDatabase>((resolver, rechazar) => {
      const peticion = indexedDB.open("cuentasdecasa");
      peticion.onsuccess = () => resolver(peticion.result);
      peticion.onerror = () => rechazar(peticion.error);
    });
    const guardados = await new Promise<Evento[]>((resolver, rechazar) => {
      const peticion = db.transaction("eventos", "readonly").objectStore("eventos").get(nombre);
      peticion.onsuccess = () => resolver((peticion.result ?? []) as Evento[]);
      peticion.onerror = () => rechazar(peticion.error);
    });
    const tx = db.transaction("eventos", "readwrite");
    tx.objectStore("eventos").put([...guardados, nuevo], nombre);
    await new Promise<void>((resolver, rechazar) => {
      tx.oncomplete = () => resolver();
      tx.onerror = () => rechazar(tx.error);
      tx.onabort = () => rechazar(tx.error ?? new Error("transacción abortada"));
    });
    db.close();
  }, { nombre: libro, nuevo: evento });
}

/**
 * Deja en el libro de la casa **solo el primer suceso** del `kind` dado (los
 * demás se borran del almacén): así el número de cambios por ver baja.
 */
async function dejarUnSuceso(page: Page, casaId: string, kind: string): Promise<void> {
  const libro = `house:${casaId}`;
  await page.evaluate(async ({ nombre, kind }) => {
    const db = await new Promise<IDBDatabase>((resolver, rechazar) => {
      const peticion = indexedDB.open("cuentasdecasa");
      peticion.onsuccess = () => resolver(peticion.result);
      peticion.onerror = () => rechazar(peticion.error);
    });
    const guardados = await new Promise<Evento[]>((resolver, rechazar) => {
      const peticion = db.transaction("eventos", "readonly").objectStore("eventos").get(nombre);
      peticion.onsuccess = () => resolver(peticion.result as Evento[]);
      peticion.onerror = () => rechazar(peticion.error);
    });
    // Solo el primero del `kind`: los demás ya no cuentan.
    let visto = false;
    const quedan = (guardados ?? []).filter((suceso) => {
      if (suceso.kind !== kind) return true;
      if (visto) return false;
      visto = true;
      return true;
    });
    const tx = db.transaction("eventos", "readwrite");
    tx.objectStore("eventos").put(quedan, nombre);
    await new Promise<void>((resolver, rechazar) => {
      tx.oncomplete = () => resolver();
      tx.onerror = () => rechazar(tx.error);
      tx.onabort = () => rechazar(tx.error ?? new Error("transacción abortada"));
    });
    db.close();
  }, { nombre: libro, kind });
}

/**
 * Mete un libro de un tipo que esta versión **no conoce** en el almacén del
 * dispositivo (como el de un espacio de una versión más nueva).
 */
async function meterLibroDesconocido(page: Page, nombre: string): Promise<void> {
  await page.evaluate(async (libro) => {
    const db = await new Promise<IDBDatabase>((resolver, rechazar) => {
      const peticion = indexedDB.open("cuentasdecasa");
      peticion.onsuccess = () => resolver(peticion.result);
      peticion.onerror = () => rechazar(peticion.error);
    });
    const tx = db.transaction("eventos", "readwrite");
    tx.objectStore("eventos").put([], libro);
    await new Promise<void>((resolver, rechazar) => {
      tx.oncomplete = () => resolver();
      tx.onerror = () => rechazar(tx.error);
      tx.onabort = () => rechazar(tx.error ?? new Error("transacción abortada"));
    });
    db.close();
  }, nombre);
}

/**
 * La firma de un suceso: la firma Ed25519 de su JSON canónico (las claves
 * ordenadas y sin espacios), en base64url sin relleno.
 */
function firmar(evento: Omit<Evento, "sig">, clave: string): string {
  const mensaje = new TextEncoder().encode(canonico(evento));
  return base64Url(ed25519.sign(mensaje, deBase64Url(clave)));
}

/** El JSON canónico del núcleo: las claves ordenadas y sin espacios. */
function canonico(valor: unknown): string {
  if (valor === null) return "null";
  if (typeof valor === "boolean") return valor ? "true" : "false";
  if (typeof valor === "number" || typeof valor === "string") return JSON.stringify(valor);
  if (Array.isArray(valor)) return `[${valor.map((uno) => canonico(uno)).join(",")}]`;
  if (typeof valor === "object") {
    const claves = Object.keys(valor).sort();
    const partes = claves.map((clave) =>
      `${JSON.stringify(clave)}:${canonico((valor as Record<string, unknown>)[clave])}`
    );
    return `{${partes.join(",")}}`;
  }
  throw new Error("el valor no se puede canonizar");
}

/** Los bytes de un texto en base64url (sin relleno). */
function deBase64Url(texto: string): Uint8Array {
  const conRelleno = texto.replace(/-/g, "+").replace(/_/g, "/");
  const relleno = (4 - (conRelleno.length % 4)) % 4;
  const binario = atob(conRelleno + "=".repeat(relleno));
  const bytes = new Uint8Array(binario.length);
  for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i);
  return bytes;
}

/** Un texto en base64url (sin relleno). */
function base64Url(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

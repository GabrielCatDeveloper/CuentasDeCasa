// El recorrido de UI3.2: la cuota del mes («Tu cuota»: lo que le toca poner,
// con el desglose de los cargos del mes) y qué hacer con lo que sobra en el
// bote («Lo que me sobre»). Y el de UI3.3: poner dinero en el bote y
// confirmar la aportación que queda pendiente. Y el de UI3.4: la casa con
// saldos y la pantalla de los saldos. axe en cada pantalla y ningún error en
// la consola.
import { expect, type Page, test } from "@playwright/test";
import {
  crearCasa,
  crearCuenta,
  revisar,
  sinErrores,
  textos,
  type Textos,
  vigilar,
} from "./ayudas.ts";

/** El importe, tal y como lo escribe la app en el idioma de la pasada. */
function euros(centimos: number, locale: string): string {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "EUR",
    useGrouping: "always",
  }).format(centimos / 100).replace(/[\u00A0\u202F]/g, " ");
}

/** Crea un gasto (como en UI2.7): de él sale un cargo en el mes. */
async function crearGasto(
  page: Page,
  t: Textos,
  id: string,
  nombre: string,
  importe: string,
): Promise<void> {
  await page.goto(`/#/casa/${id}/gastos`);
  await page.getByRole("link", { name: t["gastos.nuevo"] }).first().click();
  await expect(page).toHaveURL(new RegExp(`/#/casa/${id}/gasto/nuevo$`));
  await page.getByLabel(t["gastos.nuevo.nombre"]).fill(nombre);
  await page.getByLabel(t["gastos.nuevo.importe"]).fill(importe);
  await page.getByRole("button", { name: t["gastos.nuevo.añadir"] }).click();
  await expect(page).toHaveURL(new RegExp(`/#/casa/${id}/gastos$`));
}

test("tu cuota", async ({ page }, info) => {
  const t = textos(info);
  const errores = vigilar(page);
  const locale = String(info.project.use.locale ?? "es-ES");

  await crearCuenta(page, t);
  const id = await crearCasa(page, t);

  // «Tu cuota»: se llega por su ruta (todavía no hay enlace a ella).
  await page.goto(`/#/casa/${id}/cuota`);
  await expect(page).toHaveURL(new RegExp(`/#/casa/${id}/cuota$`));
  // La casa está vacía: no hay cargos, así que lo que le toca poner es 0.
  await expect(page.getByText(t["cuota.tarjeta"], { exact: true })).toBeVisible();
  await expect(page.getByText(euros(0, locale), { exact: true })).toBeVisible();
  await revisar(page, "Tu cuota");

  // Se crea un gasto: de él sale un cargo del mes, y Ana (la única de la casa)
  // se lo lleva entero.
  await crearGasto(page, t, id, "Luz", "40");

  // Se vuelve a «Tu cuota»: ahora sale una fila con el cargo y su parte.
  await page.goto(`/#/casa/${id}/cuota`);
  const fila = page.getByRole("listitem").filter({ hasText: "Luz" });
  await expect(fila.getByText("Luz", { exact: true })).toBeVisible();
  await expect(fila.getByText(euros(4000, locale), { exact: true })).toBeVisible();
  await revisar(page, "Tu cuota (con un cargo)");

  // «Poner dinero»: la pantalla es de otra subtarea (UI3.3). Aquí solo se
  // comprueba el enlace.
  await page.getByRole("link", { name: t["cuota.ponerDinero"] }).click();
  await expect(page).toHaveURL(new RegExp(`/#/casa/${id}/poner-dinero$`));
  await page.goBack();
  await expect(page).toHaveURL(new RegExp(`/#/casa/${id}/cuota$`));

  // «Lo que me sobre»: las dos opciones, con la primera marcada (es el modo
  // de excedente de por defecto).
  await page.getByRole("link", { name: t["cuota.sobre"] }).click();
  await expect(page).toHaveURL(new RegExp(`/#/casa/${id}/cuota/sobre$`));
  await expect(page.getByRole("radio", { name: t["cuota.sobre.descontarlo"] })).toBeChecked();
  await expect(page.getByRole("radio", { name: t["cuota.sobre.devolverlo"] })).not.toBeChecked();
  await revisar(page, "Lo que me sobre");

  // Se marca la otra opción y se guarda: se vuelve a «Tu cuota».
  await page.getByRole("radio", { name: t["cuota.sobre.devolverlo"] }).check();
  await page.getByRole("button", { name: t["comun.guardar"] }).click();
  await expect(page).toHaveURL(new RegExp(`/#/casa/${id}/cuota$`));

  // El modo guardado es el nuevo: al volver a «Lo que me sobre» sale marcada
  // la otra opción.
  await page.getByRole("link", { name: t["cuota.sobre"] }).click();
  await expect(page.getByRole("radio", { name: t["cuota.sobre.devolverlo"] })).toBeChecked();
  await expect(page.getByRole("radio", { name: t["cuota.sobre.descontarlo"] })).not.toBeChecked();

  sinErrores(errores);
});

/**
 * El id de la aportación: la app no lo enseña, pero está en el libro de la
 * casa (en el almacén del dispositivo), como la corrección del nombre.
 */
async function idDeAportacion(page: Page, casaId: string): Promise<string> {
  const id = await page.evaluate(async (casa) => {
    const db = await new Promise<IDBDatabase>((resolver, rechazar) => {
      const peticion = indexedDB.open("cuentasdecasa");
      peticion.onsuccess = () => resolver(peticion.result);
      peticion.onerror = () => rechazar(peticion.error);
    });
    const eventos = await new Promise<{ kind: string; data: { contributionId?: string } }[]>(
      (resolver, rechazar) => {
        const peticion = db
          .transaction("eventos", "readonly")
          .objectStore("eventos")
          .get(`house:${casa}`);
        peticion.onsuccess = () => resolver(peticion.result ?? []);
        peticion.onerror = () => rechazar(peticion.error);
      },
    );
    db.close();
    const evento = eventos.find((e) => e.kind === "contribution_created");
    return evento?.data.contributionId ?? "";
  }, casaId);
  expect(id, "la aportación").not.toBe("");
  return id;
}

test("una aportación por confirmar", async ({ page }, info) => {
  const t = textos(info);
  const errores = vigilar(page);
  const locale = String(info.project.use.locale ?? "es-ES");

  await crearCuenta(page, t);
  const id = await crearCasa(page, t);

  // «Poner dinero en el bote»: se llega por su ruta (a la lista de las
  // aportaciones pendientes se llega en UI3.4).
  await page.goto(`/#/casa/${id}/poner-dinero`);
  await expect(page).toHaveURL(new RegExp(`/#/casa/${id}/poner-dinero$`));
  await expect(page.getByLabel(t["aportar.importe"], { exact: true })).toBeVisible();
  await expect(page.getByLabel(t["aportar.nota"], { exact: true })).toBeVisible();
  await expect(page.getByText(t["aportar.aviso"], { exact: true })).toBeVisible();
  await revisar(page, "Poner dinero");

  // Se pone el dinero: se vuelve a «Tu cuota».
  await page.getByLabel(t["aportar.importe"], { exact: true }).fill("20");
  await page.getByRole("button", { name: t["aportar.poner"], exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/#/casa/${id}/cuota$`));

  // En el libro de la casa hay una aportación pendiente: su id sale del
  // almacén del dispositivo.
  const aportacion = await idDeAportacion(page, id);
  await page.goto(`/#/casa/${id}/aportacion/${aportacion}`);
  await expect(page).toHaveURL(new RegExp(`/#/casa/${id}/aportacion/[^/]+$`));
  // El importe, el distintivo y los dos botones (que solo ve el tesorero).
  await expect(page.getByText(euros(2000, locale), { exact: true })).toBeVisible();
  await expect(page.getByText(t["estado.pendiente"], { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: t["aportacion.confirmar"] })).toBeVisible();
  await expect(page.getByRole("button", { name: t["aportacion.rechazar"] })).toBeVisible();
  await revisar(page, "Aportación por confirmar");

  // Se confirma la aportación: se vuelve a «Tu cuota».
  await page.getByRole("button", { name: t["aportacion.confirmar"] }).click();
  await expect(page).toHaveURL(new RegExp(`/#/casa/${id}/cuota$`));

  sinErrores(errores);
});

/** La fecha de hoy, tal y como la escribe la app («16 de diciembre»). */
function fechaDeHoy(locale: string): string {
  return new Intl.DateTimeFormat(locale, { day: "numeric", month: "long" }).format(new Date());
}

/** El mes de hoy, tal y como lo escribe la app («diciembre de 2026»). */
function mesDeHoy(locale: string): string {
  return new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" })
    .format(new Date())
    .toLocaleLowerCase(locale);
}

/**
 * El saldo de una persona (de dónde sale su saldo) y la devolución de lo que
 * le sobra a una persona de la casa.
 */
test("el saldo de una persona", async ({ page }, info) => {
  const t = textos(info);
  const errores = vigilar(page);
  const locale = String(info.project.use.locale ?? "es-ES");

  await crearCuenta(page, t);
  const id = await crearCasa(page, t);

  // «Saldos»: la fila de Ana (la única de la casa, la que lleva el «Tú») lleva
  // a su saldo: de ahí se ve de dónde sale.
  await page.goto(`/#/casa/${id}/saldos`);
  const fila = page.getByRole("listitem").filter({ hasText: t["saldos.tu"] });
  const enlace = fila.getByRole("link");
  const href = await enlace.getAttribute("href");
  expect(href, "el enlace al saldo de la persona").not.toBeNull();
  const userId = href!.split("/saldo/")[1];
  await enlace.click();
  await expect(page).toHaveURL(new RegExp(`/#/casa/${id}/saldo/${userId}$`));

  // «Saldo de una persona»: la casa está vacía, así que la tarjeta sale con
  // 0,00 € y las dos secciones se pintan vacías (con sus títulos).
  const tarjeta = page.locator(".tarjeta-importe");
  await expect(tarjeta.getByText(euros(0, locale), { exact: true })).toBeVisible();
  await expect(page.getByText(t["saldo.haPuesto"], { exact: true })).toBeVisible();
  await expect(page.getByText(t["saldo.suParte"], { exact: true })).toBeVisible();
  await revisar(page, "Saldo de una persona");

  // Se vuelve a «Saldos».
  await page.getByRole("button", { name: t["comun.volver"], exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/#/casa/${id}/saldos$`));

  // Ana pone 100 € en el bote y lo confirma (es la tesorera): así tiene algo
  // a favor y su aportación sale en «Ha puesto».
  await page.goto(`/#/casa/${id}/poner-dinero`);
  await page.getByLabel(t["aportar.importe"], { exact: true }).fill("100");
  await page.getByRole("button", { name: t["aportar.poner"], exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/#/casa/${id}/cuota$`));
  const aportacion = await idDeAportacion(page, id);
  await page.goto(`/#/casa/${id}/aportacion/${aportacion}`);
  await page.getByRole("button", { name: t["aportacion.confirmar"] }).click();
  await expect(page).toHaveURL(new RegExp(`/#/casa/${id}/cuota$`));

  // Un gasto que se paga desde el bote: de él sale la parte de Ana (su «Su
  // parte de lo pagado»).
  await crearGasto(page, t, id, "Luz", "90");
  await page.goto(`/#/pagos`);
  await page.getByRole("link", { name: new RegExp("^Luz") }).click();
  await page.getByRole("link", { name: new RegExp(t["pago.pagado"]) }).click();
  await page.getByRole("button", { name: t["pago.marcar.confirmar"] }).click();
  await expect(page).toHaveURL(/#\/pagos$/);

  // «Saldo de una persona» otra vez: Ana tiene 10,00 € a favor (puso 100 € y
  // su parte de la luz son 90 €).
  await page.goto(`/#/casa/${id}/saldo/${userId}`);
  const aFavor = `+${euros(1000, locale)}`;
  await expect(tarjeta.getByText(aFavor, { exact: true })).toBeVisible();

  // Lo que ha puesto: el bote, con su importe y la fecha de hoy.
  const bote = page.getByRole("listitem").filter({ hasText: t["saldo.bote"] });
  await expect(bote.getByText(euros(10000, locale), { exact: true })).toBeVisible();
  await expect(bote.getByText(fechaDeHoy(locale), { exact: true })).toBeVisible();

  // Su parte de lo pagado: la luz, con su importe y el mes del cargo.
  const luz = page.getByRole("listitem").filter({ hasText: "Luz" });
  await expect(luz.getByText(euros(9000, locale), { exact: true })).toBeVisible();
  await expect(luz.getByText(mesDeHoy(locale), { exact: true })).toBeVisible();
  await revisar(page, "Saldo de una persona (con dinero)");

  // «Devolver lo que sobra»: se llega por su ruta (no hay ningún enlace a
  // ella).
  await page.goto(`/#/casa/${id}/devolver/${userId}`);

  // El campo con lo que tiene a favor, la ayuda y de dónde sale el dinero.
  await expect(
    page.getByRole("heading", { name: t["devolver.titulo"].replace("{nombre}", "Ana") }),
  ).toBeVisible();
  const campo = page.getByLabel(t["devolver.importe"], { exact: true });
  await expect(campo).toHaveValue("10,00");
  await expect(
    page.getByText(t["devolver.aFavor"].replace("{importe}", euros(1000, locale)), { exact: true }),
  ).toBeVisible();
  await expect(page.getByText(t["devolver.delBote"], { exact: true })).toBeVisible();
  // Ana es la única de la casa y es tesorera: el botón «Devolver» se pinta.
  const boton = page.getByRole("button", { name: t["devolver.devolver"] });
  await expect(boton).toBeVisible();
  await revisar(page, "Devolver lo que sobra");

  // Con un importe que no se entiende no se puede devolver: el botón va
  // deshabilitado.
  await campo.fill("hola");
  await expect(boton).toBeDisabled();
  await campo.fill("10,00");
  await expect(boton).toBeEnabled();

  // Se devuelve el dinero: se vuelve al saldo de esa persona, que ya no tiene
  // nada a favor (ha puesto 100 €, su parte son 90 € y le devuelven 10 €).
  await boton.click();
  await expect(page).toHaveURL(new RegExp(`/#/casa/${id}/saldo/${userId}$`));
  await expect(tarjeta.getByText(euros(0, locale), { exact: true })).toBeVisible();

  sinErrores(errores);
});

/**
 * Los saldos de la casa: la fila «Saldos» de la casa y la pantalla con el
 * saldo de cada persona de la casa y el de quien mira.
 */
test("los saldos de la casa", async ({ page }, info) => {
  const t = textos(info);
  const errores = vigilar(page);
  const locale = String(info.project.use.locale ?? "es-ES");

  await crearCuenta(page, t);
  const id = await crearCasa(page, t);

  // La casa: salen la fila «Saldos» y la de «Reservas del bote».
  await page.goto(`/#/casa/${id}`);
  await expect(page.getByRole("link", { name: t["casa.saldos"] })).toBeVisible();
  await expect(page.getByRole("link", { name: t["casa.reservas"] })).toBeVisible();
  await revisar(page, "La casa");

  // «Saldos»: la tarjeta con el saldo de quien mira y la fila de cada persona.
  await page.getByRole("link", { name: t["casa.saldos"] }).click();
  await expect(page).toHaveURL(new RegExp(`/#/casa/${id}/saldos$`));
  const tarjeta = page.locator(".tarjeta-importe");
  await expect(tarjeta.getByText(t["saldos.tuSaldo"], { exact: true })).toBeVisible();
  // La casa está vacía: el saldo de quien mira es de cero.
  await expect(tarjeta.getByText(euros(0, locale), { exact: true })).toBeVisible();
  // La fila de quien mira (Ana) lleva el detalle «Tú». En local la casa no
  // guarda el nombre de quien la crea, así que el nombre sale vacío (el
  // «Sin nombre» del contrato).
  const fila = page.getByRole("listitem").filter({ hasText: t["saldos.tu"] });
  await expect(fila).toHaveCount(1);
  await expect(fila.getByText(t["saldos.tu"], { exact: true })).toBeVisible();
  await expect(fila.getByText(t["comun.sinNombre"], { exact: true })).toBeVisible();
  // El saldo de la fila va sin signo (es cero).
  await expect(fila.getByText(euros(0, locale), { exact: true })).toBeVisible();
  // El saldo no es negativo: el apoyo «Lo tienes a favor» no sale.
  await expect(page.getByText(t["saldos.aFavor"], { exact: true })).toHaveCount(0);
  await revisar(page, "Saldos");

  // Se vuelve a la casa: está vacía, así que no hay nada que poner.
  await page.getByRole("button", { name: t["comun.volver"] }).click();
  await expect(page).toHaveURL(new RegExp(`/#/casa/${id}$`));
  await expect(page.getByText(t["casa.debes"], { exact: true })).toHaveCount(0);

  // Se pone dinero en el bote y se confirma: ahora el saldo de quien mira
  // está a favor (el signo «+» y el apoyo de la tarjeta).
  await page.goto(`/#/casa/${id}/poner-dinero`);
  await page.getByLabel(t["aportar.importe"], { exact: true }).fill("20");
  await page.getByRole("button", { name: t["aportar.poner"], exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/#/casa/${id}/cuota$`));
  const aportacion = await idDeAportacion(page, id);
  await page.goto(`/#/casa/${id}/aportacion/${aportacion}`);
  await page.getByRole("button", { name: t["aportacion.confirmar"] }).click();
  await expect(page).toHaveURL(new RegExp(`/#/casa/${id}/cuota$`));

  // «Saldos» otra vez: el saldo de quien mira es de 20,00 € a favor.
  await page.goto(`/#/casa/${id}/saldos`);
  const aFavor = `+${euros(2000, locale)}`;
  await expect(tarjeta.getByText(aFavor, { exact: true })).toBeVisible();
  await expect(tarjeta.getByText(t["saldos.aFavor"], { exact: true })).toBeVisible();
  const filaAFavor = page.getByRole("listitem").filter({ hasText: t["saldos.tu"] });
  await expect(filaAFavor.getByText(aFavor, { exact: true })).toBeVisible();
  await revisar(page, "Saldos (a favor)");

  sinErrores(errores);
});

/**
 * «Mi rol» y salir de la casa: la fila de quien mira lleva a «Mi rol», y al
 * salir, el núcleo dice que no se puede (Ana es la única admin de la casa).
 */
test("salir de la casa", async ({ page }, info) => {
  const t = textos(info);
  const errores = vigilar(page);

  await crearCuenta(page, t);
  const id = await crearCasa(page, t);

  // «Miembros»: la fila de Ana (la de quien mira) lleva a «Mi rol».
  await page.getByRole("link", { name: t["miembros.tu"].replace("{nombre}", "Ana") }).click();
  await expect(page).toHaveURL(new RegExp(`/#/casa/${id}/mi-rol$`));
  // Su rol (el distintivo) y el botón de salir de la casa.
  await expect(page.locator(".distintivo").getByText(t["rol.admin"], { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: t["salir.boton"] })).toBeVisible();
  await revisar(page, "Mi rol");

  // Se pulsa «Salir de la casa»: se abre el diálogo de confirmación, con el
  // aviso de las 24 h (Ana es admin).
  await page.getByRole("button", { name: t["salir.boton"] }).click();
  const dialogo = page.getByRole("dialog");
  await expect(dialogo.getByText(t["salir.avisoAdmin"], { exact: true })).toBeVisible();
  await expect(dialogo.getByRole("button", { name: t["salir.boton"] })).toBeVisible();
  await revisar(page, "Salir de la casa");

  // Se confirma: el núcleo responde que no (la casa necesita un admin) y sale
  // el diálogo de un solo botón.
  await dialogo.getByRole("button", { name: t["salir.boton"] }).click();
  await expect(dialogo.getByRole("heading", { name: t["salir.noPuedes.titulo"] })).toBeVisible();
  await expect(dialogo.getByText(t["salir.noPuedes.texto"], { exact: true })).toBeVisible();
  await expect(dialogo.getByRole("button", { name: t["comun.entendido"] })).toBeVisible();
  await revisar(page, "No puedes salir");

  // Se pulsa «Entendido»: el diálogo se cierra.
  await dialogo.getByRole("button", { name: t["comun.entendido"] }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);

  sinErrores(errores);
});

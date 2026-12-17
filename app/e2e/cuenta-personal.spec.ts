// El recorrido de la cuenta personal: «Mis deudas» y «Sin deudas».
//
// La parte de UI3.7: la fila «Mis deudas» de «Tu cuenta» y el estado vacío
// («Sin deudas»), que es lo que se ve cuando no hay ninguna deuda. Las demás
// partes de la cuenta personal (los contactos, apuntar una deuda, el detalle de
// una deuda y las devoluciones) se añaden a este mismo fichero.
import { expect, test } from "@playwright/test";
import { crearCuenta, revisar, sinErrores, textos, vigilar } from "./ayudas.ts";

test("mis deudas", async ({ page }, info) => {
  const t = textos(info);
  const errores = vigilar(page);

  await crearCuenta(page, t);

  // La pestaña «Cuenta»: la fila «Mis deudas» está arriba del todo.
  await page.goto("/#/cuenta");
  await expect(page.getByRole("link", { name: t["deudas.titulo"] })).toBeVisible();
  await revisar(page, "Tu cuenta");

  // Se pulsa la fila: se llega a «Mis deudas», que sin deudas es el estado
  // vacío («Sin deudas»).
  await page.getByRole("link", { name: t["deudas.titulo"] }).click();
  await expect(page).toHaveURL(/#\/cuenta\/deudas$/);
  await expect(page.getByText(t["deudas.sinDeudas.titulo"], { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: t["deudas.apuntar"] })).toBeVisible();
  await revisar(page, "Sin deudas");

  sinErrores(errores);
});

test("los contactos", async ({ page }, info) => {
  const t = textos(info);
  const errores = vigilar(page);

  await crearCuenta(page, t);

  // «Contactos»: la lista (a la que se llega por su ruta).
  await page.goto("/#/cuenta/contactos");
  await expect(page.getByText(t["contactos.explicacion"], { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: t["contactos.nuevo"] })).toBeVisible();
  await revisar(page, "Contactos");

  // «Nuevo contacto»: el alta de uno nuevo (solo el nombre).
  await page.getByRole("link", { name: t["contactos.nuevo"] }).click();
  await expect(page).toHaveURL(/#\/cuenta\/contactos\/nuevo$/);
  await expect(page.getByLabel(t["contactos.nombre"], { exact: true })).toBeVisible();
  // Sin nombre no se puede añadir a nadie: el botón va deshabilitado.
  await expect(page.getByRole("button", { name: t["contactos.añadir"] })).toBeDisabled();
  await revisar(page, "Nuevo contacto");

  // Se escribe el nombre y se añade: se vuelve a la lista y sale la fila.
  await page.getByLabel(t["contactos.nombre"], { exact: true }).fill("Marta");
  await page.getByRole("button", { name: t["contactos.añadir"] }).click();
  await expect(page).toHaveURL(/#\/cuenta\/contactos$/);
  const fila = page.getByRole("listitem").filter({ hasText: "Marta" });
  await expect(fila).toBeVisible();
  // El detalle: sin deudas, «Sin deudas».
  await expect(fila.getByText(t["contactos.sinDeudas"], { exact: true })).toBeVisible();
  // Y la lista con la fila (y su botón de borrar) también pasa axe.
  await revisar(page, "Contactos");

  // Se borra el contacto (no tiene deudas): la lista se queda vacía.
  const borrar = t["contactos.borrar.nombreAccesible"].replace("{nombre}", "Marta");
  await page.getByRole("button", { name: borrar }).click();
  await expect(fila).toHaveCount(0);

  sinErrores(errores);
});

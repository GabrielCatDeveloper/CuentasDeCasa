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

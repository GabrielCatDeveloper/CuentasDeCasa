// El recorrido de UI2.5: la pestaña «Gastos» con los gastos de la casa, su
// filtro por tipo y el estado vacío (y, sin casa, el estado vacío de «Mis
// casas»). axe en cada pantalla y ningún error en la consola.
import { expect, test } from "@playwright/test";
import { crearCasa, crearCuenta, revisar, sinErrores, textos, vigilar } from "./ayudas.ts";

test("las pestañas de gastos y de pagos", async ({ page }, info) => {
  const t = textos(info);
  const errores = vigilar(page);

  await crearCuenta(page, t);
  await crearCasa(page, t);

  // Las pestañas de abajo: se entra en «Gastos» pulsando la pestaña.
  const pestanas = page.getByRole("navigation", { name: t["pestanas.etiqueta"] });
  await pestanas.getByRole("link", { name: t["pestanas.gastos"] }).click();
  await expect(page).toHaveURL(/#\/gastos$/);

  // La casa todavía no tiene gastos: el estado vacío.
  await expect(page.getByRole("heading", { name: t["gastos.vacio.titulo"] })).toBeVisible();
  await expect(page.getByText(t["gastos.vacio.texto"])).toBeVisible();
  await revisar(page, "Gastos (vacío)");

  // El filtro: el desplegable con sus cuatro tipos de gasto.
  await page.getByRole("button", { name: t["gastos.filtro"] }).click();
  await expect(page.getByRole("option", { name: t["gastos.filtro.todos"] })).toBeVisible();
  await expect(page.getByRole("option", { name: t["gastos.filtro.fijos"] })).toBeVisible();
  await expect(page.getByRole("option", { name: t["gastos.filtro.variables"] })).toBeVisible();
  await expect(page.getByRole("option", { name: t["gastos.filtro.puntuales"] })).toBeVisible();
  await revisar(page, "Gastos (filtro)");

  // Sin casa: el estado vacío de «Mis casas».
  await page.evaluate(() => localStorage.removeItem("cuentasdecasa.casa"));
  await pestanas.getByRole("link", { name: t["pestanas.inicio"] }).click();
  await pestanas.getByRole("link", { name: t["pestanas.gastos"] }).click();
  await expect(page).toHaveURL(/#\/gastos$/);
  await expect(page.getByRole("heading", { name: t["casas.vacio.titulo"] })).toBeVisible();
  await expect(page.getByText(t["casas.vacio.texto"])).toBeVisible();
  await expect(page.getByRole("link", { name: t["casas.crear"] })).toBeVisible();
  await revisar(page, "Gastos (sin casa)");

  sinErrores(errores);
});

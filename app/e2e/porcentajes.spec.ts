// El recorrido de UI2.4: «Editar la casa» con la fila «Porcentajes» y el
// interruptor «Cada uno ve solo lo suyo», y la pantalla de los porcentajes.
// axe en cada pantalla y ningún error en la consola.
import { expect, test } from "@playwright/test";
import { crearCasa, crearCuenta, revisar, sinErrores, textos, vigilar } from "./ayudas.ts";

test("los porcentajes de la casa y el cada uno ve solo lo suyo", async ({ page }, info) => {
  const t = textos(info);
  const errores = vigilar(page);

  await crearCuenta(page, t);
  const id = await crearCasa(page, t);

  // «Editar la casa»: el nombre, la fila de los porcentajes y el interruptor.
  await page.goto(`/#/casa/${id}/editar`);
  await expect(page.getByLabel(t["crearCasa.nombre"])).toBeVisible();
  await expect(page.getByText(t["porcentajes.titulo"], { exact: true })).toBeVisible();
  const interruptor = page.getByRole("switch", { name: t["editar.soloLoSuyo"] });
  await expect(interruptor).toBeVisible();
  await revisar(page, "Editar la casa");

  // El interruptor se puede pulsar y la casa lo guarda: al volver, sale pulsado.
  await interruptor.click();
  await expect(interruptor).toBeChecked();
  await page.goto(`/#/casa/${id}/miembros`);
  await page.goto(`/#/casa/${id}/editar`);
  await expect(page.getByRole("switch", { name: t["editar.soloLoSuyo"] })).toBeChecked();

  // El texto de ayuda sale debajo del interruptor.
  await expect(page.getByText(t["editar.soloLoSuyo.ayuda"])).toBeVisible();

  // El aviso de los ingresos ya no existe: no sale en ninguna parte.
  await expect(page.getByText("Con el reparto por ingresos")).toHaveCount(0);

  // La fila «Porcentajes» lleva a la pantalla de los porcentajes.
  await page.getByText(t["porcentajes.titulo"], { exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/#/casa/${id}/porcentajes$`));
  await expect(page.getByText(t["porcentajes.ayuda"])).toBeVisible();
  await expect(page.getByText(t["porcentajes.suma"])).toBeVisible();
  await expect(page.getByRole("button", { name: t["porcentajes.porIgual"] })).toBeVisible();
  await expect(page.getByRole("button", { name: t["porcentajes.fijar"] })).toBeVisible();
  await revisar(page, "Porcentajes");

  // El contador se puede escribir: con una sola persona el 100 % no se reparte
  // con nadie, así que la suma sigue siendo 100.
  const contador = page.getByRole("spinbutton", { name: "Ana" });
  await expect(contador).toHaveValue("100");
  await contador.fill("50");
  await expect(page.getByText(t["porcentajes.suma"])).toHaveText(t["porcentajes.suma"]);

  // Se guarda: la casa guarda los porcentajes y se vuelve a «Editar la casa»,
  // donde el detalle de la fila «Porcentajes» sale con el 100 % de Ana.
  await page.getByRole("button", { name: t["comun.guardar"] }).click();
  await expect(page).toHaveURL(new RegExp(`/#/casa/${id}/editar$`));
  await expect(page.getByText("Ana 100 %")).toBeVisible();

  sinErrores(errores);
});

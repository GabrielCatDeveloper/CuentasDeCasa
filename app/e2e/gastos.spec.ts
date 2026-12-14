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

// El recorrido de UI2.7: la pantalla de «Nuevo gasto» con sus tres versiones
// (fijo, variable y puntual) y la fila de «Responsables y reparto».

/** El importe, tal y como lo escribe la app en el idioma de la pasada. */
function euros(centimos: number, locale: string): string {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "EUR",
    useGrouping: "always",
  }).format(centimos / 100).replace(/[\u00A0\u202F]/g, " ");
}

test("se crea un gasto fijo", async ({ page }, info) => {
  const t = textos(info);
  const errores = vigilar(page);
  const locale = String(info.project.use.locale ?? "es-ES");

  await crearCuenta(page, t);
  const id = await crearCasa(page, t);

  // Desde la lista de gastos, «Nuevo gasto» lleva al formulario.
  await page.goto(`/#/casa/${id}/gastos`);
  await page.getByRole("link", { name: t["gastos.nuevo"] }).first().click();
  await expect(page).toHaveURL(new RegExp(`/#/casa/${id}/gasto/nuevo$`));
  await expect(page.getByRole("heading", { name: t["gastos.nuevo.titulo"] })).toBeVisible();
  // El tipo de arriba: por defecto, el gasto es fijo.
  await expect(page.getByRole("radio", { name: t["gastos.nuevo.tipo.fijo"] })).toBeChecked();
  await revisar(page, "Nuevo gasto");

  // Se escribe el nombre y el importe, y se elige «Cada año».
  await page.getByLabel(t["gastos.nuevo.nombre"]).fill("IBI");
  await page.getByLabel(t["gastos.nuevo.importe"]).fill("600");
  await page.getByRole("button", { name: t["gastos.nuevo.cadaCuanto"] }).click();
  await page.getByRole("option", { name: t["gastos.frecuencia.yearly"] }).click();
  await revisar(page, "Nuevo gasto (fijo)");

  // Se guarda: se vuelve a la lista y el gasto sale con su importe.
  await page.getByRole("button", { name: t["comun.guardar"] }).click();
  await expect(page).toHaveURL(new RegExp(`/#/casa/${id}/gastos$`));
  await expect(page.getByText("IBI")).toBeVisible();
  await expect(page.getByText(euros(60000, locale), { exact: true })).toBeVisible();
  await revisar(page, "Gastos");

  // Un variable: el tipo de arriba decide los campos que salen.
  await page.getByRole("link", { name: t["gastos.nuevo"] }).first().click();
  await page.getByRole("radio", { name: t["gastos.nuevo.tipo.variable"] }).check();
  await expect(page.getByText(t["gastos.nuevo.rango"])).toBeVisible();
  await expect(page.getByLabel(t["gastos.nuevo.hasta"])).toBeVisible();
  await expect(page.getByLabel(t["gastos.nuevo.preve"])).toBeVisible();
  await expect(page.getByText(t["gastos.nuevo.preve.ayuda"])).toBeVisible();

  // Con el rango malo, no se guarda: el error sale debajo de su campo.
  await page.getByLabel(t["gastos.nuevo.nombre"]).fill("Luz");
  await page.getByLabel(t["gastos.nuevo.importe"]).fill("80");
  await page.getByLabel(t["gastos.nuevo.desde"]).first().fill("90");
  await page.getByLabel(t["gastos.nuevo.hasta"]).fill("60");
  await page.getByRole("button", { name: t["comun.guardar"] }).click();
  await expect(page.getByText(t["gastos.nuevo.rango.falta"])).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`/#/casa/${id}/gasto/nuevo$`));

  // Con el rango bueno, el previsto es el máximo del rango (con margen).
  await page.getByLabel(t["gastos.nuevo.desde"]).first().fill("60");
  await page.getByLabel(t["gastos.nuevo.hasta"]).fill("90");
  await expect(page.getByLabel(t["gastos.nuevo.preve"])).toHaveValue(euros(9000, locale));

  // Un «Se prevé» que no se entiende no se guarda: el error sale debajo de su
  // campo y la pantalla se queda aquí.
  await page.getByLabel(t["gastos.nuevo.preve"]).fill("95,500");
  await page.getByRole("button", { name: t["comun.guardar"] }).click();
  await expect(page.getByText(t["gastos.nuevo.importe.falta"])).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`/#/casa/${id}/gasto/nuevo$`));

  // Con el previsto bueno, sí: el variable sale en la lista. Lo que se prevé es el
  // máximo del rango (con margen), no el importe.
  await page.getByLabel(t["gastos.nuevo.preve"]).fill("90");
  await page.getByRole("button", { name: t["comun.guardar"] }).click();
  await expect(page).toHaveURL(new RegExp(`/#/casa/${id}/gastos$`));
  await expect(page.getByText("Luz")).toBeVisible();
  await expect(page.getByText(euros(9000, locale), { exact: true })).toBeVisible();
  await revisar(page, "Gastos (con variable)");

  // El puntual: pregunta «¿cuándo?» y avisa de que solo ocurre una vez. No se
  // repite, así que no tiene desplegable de frecuencia.
  await page.getByRole("link", { name: t["gastos.nuevo"] }).first().click();
  await page.getByRole("radio", { name: t["gastos.nuevo.tipo.puntual"] }).check();
  await expect(page.getByLabel(t["gastos.nuevo.cuando"])).toBeVisible();
  await expect(page.getByText(t["gastos.nuevo.unaVez"])).toBeVisible();
  await expect(page.getByRole("button", { name: t["gastos.nuevo.cadaCuanto"] })).toHaveCount(0);
  await revisar(page, "Nuevo gasto (puntual)");

  sinErrores(errores);
});

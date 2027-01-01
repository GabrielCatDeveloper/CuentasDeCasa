// Los cinco recorridos de la fase F1 (los de `docs/diseno/F1/flujos.json`).
//
// Cada recorrido va **contra el backend real**: la casa, las personas y los
// gastos se guardan en el almacén del aparato, y lo que se ve sale de los
// comandos de verdad.
import { expect, test } from "@playwright/test";
import {
  anadirMiembro,
  casaConGasto,
  crearCasa,
  mesActual,
  nuevoPerfil,
  sinErrores,
  textos,
  urlDe,
  vigilar,
} from "./ayudas.ts";

test.beforeEach(async ({ page }) => {
  await nuevoPerfil(page);
});

test("1 · Crear una casa", async ({ page }, info) => {
  const t = textos(info);
  const errores = vigilar(page);

  // La app arranca sin casa: el estado vacío.
  await page.goto(urlDe(info, "#/casas"));
  await expect(page.getByRole("heading", { name: t["casas.vacio.titulo"] })).toBeVisible();
  await expect(page.getByText(t["casas.vacio.texto"])).toBeVisible();

  // Se crea la casa.
  await page.getByRole("button", { name: t["casas.crear"] }).click();
  await expect(page.getByLabel(t["crearCasa.nombre"])).toBeVisible();
  await page.getByLabel(t["crearCasa.nombre"]).fill("Piso de la playa");
  await page.getByRole("button", { name: t["crearCasa.crear"] }).click();

  // Y se entra en ella.
  await expect(page).toHaveURL(/#\/casa\/[^/]+$/);
  await expect(page.getByRole("navigation")).toBeVisible();

  // La casa existe de verdad: está en la lista de casas del aparato.
  await page.goto(urlDe(info, "#/casas"));
  await expect(page.getByRole("heading", { name: t["casas.titulo"] })).toBeVisible();
  await expect(page.getByRole("button", { name: "Piso de la playa" })).toBeVisible();

  sinErrores(errores);
});

test("2 · Añadir a alguien", async ({ page }, info) => {
  const t = textos(info);
  const errores = vigilar(page);

  // Una casa con una persona y un gasto: así la pantalla de la casa enseña
  // sus dos filas.
  const casaId = await casaConGasto(page, info);

  // De la casa se llega a «Miembros».
  await page.goto(urlDe(info, `#/casa/${casaId}`));
  await page.getByRole("button", { name: t["casa.miembros"] }).click();
  await expect(page).toHaveURL(new RegExp(`#/casa/${casaId}/miembros$`));
  await expect(page.getByRole("heading", { name: t["miembros.titulo"] })).toBeVisible();

  // Se edita la casa.
  await page.getByRole("button", { name: t["miembros.editar"] }).click();
  await expect(page).toHaveURL(new RegExp(`#/casa/${casaId}/editar$`));

  // Se añade a alguien.
  await page.getByRole("link", { name: t["editar.anadir"] }).click();
  await expect(page.getByLabel(t["anadir.nombre"])).toBeVisible();
  await page.getByLabel(t["anadir.nombre"]).fill("Bea");
  await page.getByRole("button", { name: t["anadir.aLaCasa"] }).click();

  // Y la lista lo muestra.
  await expect(page).toHaveURL(new RegExp(`#/casa/${casaId}/miembros$`));
  await expect(page.getByText("Ana")).toBeVisible();
  await expect(page.getByText("Bea")).toBeVisible();

  sinErrores(errores);
});

test("3 · Añadir un gasto", async ({ page }, info) => {
  const t = textos(info);
  const errores = vigilar(page);

  const casaId = await crearCasa(page, info);
  await anadirMiembro(page, info, casaId, "Ana");

  // Del catálogo al gasto nuevo.
  await page.goto(urlDe(info, `#/casa/${casaId}/gastos`));
  await expect(page.getByRole("heading", { name: t["gastos.vacio.titulo"] })).toBeVisible();
  await page.getByRole("button", { name: t["gastos.nuevo"] }).first().click();

  // El primer paso: el concepto y el importe.
  await expect(page.getByLabel(t["gastos.nuevo.nombre"])).toBeVisible();
  await page.getByLabel(t["gastos.nuevo.nombre"]).fill("Luz");
  await page.getByLabel(t["gastos.nuevo.importe"]).fill("82,30");
  await page.getByLabel(t["gastos.nuevo.desde"]).fill(mesActual());

  // El segundo paso: los responsables.
  await page.getByRole("button", { name: t["gastos.nuevo.reparto"] }).click();
  await expect(page.getByRole("checkbox", { name: "Ana" })).toBeVisible();
  await page.getByRole("checkbox", { name: "Ana" }).check();
  await page.getByRole("button", { name: t["gastos.nuevo.añadir"] }).click();

  // Y el gasto sale en la lista.
  await expect(page).toHaveURL(new RegExp(`#/casa/${casaId}/gastos$`));
  await expect(page.getByRole("heading", { name: t["gastos.titulo"] })).toBeVisible();
  await expect(page.getByText("Luz")).toBeVisible();
  await expect(page.getByText("82,30 €")).toBeVisible();

  sinErrores(errores);
});

test("4 · Cambiar un gasto", async ({ page }, info) => {
  const t = textos(info);
  const errores = vigilar(page);

  const casaId = await casaConGasto(page, info);

  // Se abre el gasto.
  await page.goto(urlDe(info, `#/casa/${casaId}/gastos`));
  await page.getByRole("button", { name: "Luz" }).click();
  await expect(page).toHaveURL(new RegExp(`#/casa/${casaId}/gasto/[^/]+$`));

  // Se edita.
  await page.getByRole("button", { name: t["gasto.editar"] }).click();
  await expect(page.getByLabel(t["gastos.nuevo.importe"])).toBeVisible();
  await page.getByLabel(t["gastos.nuevo.importe"]).fill("90,00");
  await page.getByRole("button", { name: t["comun.guardar"] }).click();
  await expect(page).toHaveURL(new RegExp(`#/casa/${casaId}/gasto/[^/]+$`));
  await expect(page.getByText("90,00 €", { exact: true }).first()).toBeVisible();

  // Se deja de prever.
  await page.getByRole("button", { name: t["gasto.dejar"] }).click();
  const dialogoDejar = page.getByRole("dialog");
  await expect(dialogoDejar).toBeVisible();
  await dialogoDejar.getByRole("button", { name: t["gasto.dejar.confirmar"] }).click();
  await expect(dialogoDejar).toBeHidden();

  // Y se quita del catálogo.
  await page.getByRole("button", { name: t["gasto.quitar.confirmar"] }).click();
  const dialogoQuitar = page.getByRole("dialog");
  await expect(dialogoQuitar).toBeVisible();
  await dialogoQuitar.getByRole("button", { name: t["gasto.quitar.confirmar"] }).click();
  await expect(page).toHaveURL(new RegExp(`#/casa/${casaId}/gastos$`));
  await expect(page.getByText("Luz")).toHaveCount(0);

  sinErrores(errores);
});

test("5 · Ver el reparto del mes", async ({ page }, info) => {
  const t = textos(info);
  const errores = vigilar(page);

  const casaId = await casaConGasto(page, info);

  // De la casa a «Este mes».
  await page.goto(urlDe(info, `#/casa/${casaId}`));
  await page.getByRole("button", { name: t["casa.esteMes"] }).click();
  await expect(page).toHaveURL(/#\/pagos$/);
  await expect(page.getByRole("heading", { name: t["mes.titulo"] })).toBeVisible();

  // El reparto por persona, con el desglose.
  await expect(page.getByText("Ana")).toBeVisible();
  await expect(page.getByText("Luz · 82,30 €")).toBeVisible();
  await expect(page.getByRole("listitem").getByText("82,30 €", { exact: true })).toBeVisible();

  // Y se vuelve a la casa: la pestaña «Inicio» lleva al inicio de la app (la
  // lista de casas) y desde ahí se entra en la casa.
  await page.getByRole("button", { name: t["pestana.inicio"] }).click();
  await expect(page).toHaveURL(/#\/casas$/);
  await page.getByRole("button", { name: "Piso de la playa" }).click();
  await expect(page).toHaveURL(new RegExp(`#/casa/${casaId}$`));

  sinErrores(errores);
});

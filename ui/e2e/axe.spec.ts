// La accesibilidad: axe-core (WCAG 2.2 AA) en un recorrido entero, en los
// tres idiomas y en claro y oscuro.
//
// El recorrido es el de la fase: crear la casa → la casa → miembros → editar
// la casa → añadir a alguien. En cada pantalla se comprueba que axe **no**
// encuentra ningún fallo.
import { expect, test } from "@playwright/test";
import {
  anadirGasto,
  anadirMiembro,
  crearCasa,
  idiomaDe,
  nuevoPerfil,
  revisar,
  textos,
  urlDe,
} from "./ayudas.ts";

test.beforeEach(async ({ page }) => {
  await nuevoPerfil(page);
});

test("el recorrido entero no tiene fallos de accesibilidad", async ({ page }, info) => {
  const t = textos(info);

  // Sin casas.
  await page.goto(urlDe(info, "#/casas"));
  await expect(page.locator("html")).toHaveAttribute("lang", idiomaDe(info));
  await expect(page.getByRole("heading", { name: t["casas.vacio.titulo"] })).toBeVisible();
  await revisar(page, "Sin casas");

  // Crear una casa.
  await page.getByRole("button", { name: t["casas.crear"] }).click();
  await expect(page.getByLabel(t["crearCasa.nombre"])).toBeVisible();
  await revisar(page, "Crear una casa");
  await page.getByLabel(t["crearCasa.nombre"]).fill("Piso de la playa");
  await page.getByRole("button", { name: t["crearCasa.crear"] }).click();

  // La casa.
  await expect(page).toHaveURL(/#\/casa\/[^/]+$/);
  await revisar(page, "Casa");

  // Una persona y un gasto: así la casa enseña sus dos filas (la de sus
  // personas y la del mes).
  const casaId = page.url().match(/#\/casa\/([^/]+)$/)![1];
  await anadirMiembro(page, info, casaId, "Ana");
  await anadirGasto(page, info, casaId, "Luz", "82,30");

  // La casa, con su contenido.
  await page.goto(urlDe(info, `#/casa/${casaId}`));
  await expect(page.getByRole("button", { name: t["casa.miembros"] })).toBeVisible();
  await revisar(page, "Casa");

  // Miembros.
  await page.getByRole("button", { name: t["casa.miembros"] }).click();
  await expect(page).toHaveURL(new RegExp(`#/casa/${casaId}/miembros$`));
  await revisar(page, "Miembros");

  // Editar la casa.
  await page.getByRole("button", { name: t["miembros.editar"] }).click();
  await expect(page).toHaveURL(new RegExp(`#/casa/${casaId}/editar$`));
  await revisar(page, "Editar la casa");

  // Añadir a alguien.
  await page.getByRole("link", { name: t["editar.anadir"] }).click();
  await expect(page.getByLabel(t["anadir.nombre"])).toBeVisible();
  await revisar(page, "Añadir a alguien");
});

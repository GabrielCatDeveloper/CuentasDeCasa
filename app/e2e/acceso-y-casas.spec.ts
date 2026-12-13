// El recorrido de UI1: crear la cuenta → el archivo → las casas → crear una
// casa → miembros → editar la casa → añadir a alguien → tu cuenta → bloquear
// y volver a entrar. axe en cada pantalla y ningún error en la consola.
import { expect, test } from "@playwright/test";
import { crearCasa, crearCuenta, revisar, sinErrores, textos, vigilar } from "./ayudas.ts";

test("acceso, casas, miembros y tu cuenta", async ({ page }, info) => {
  const t = textos(info);
  const errores = vigilar(page);

  await crearCuenta(page, t);
  await expect(page.getByRole("heading", { name: t["casas.vacio.titulo"] })).toBeVisible();
  await revisar(page, "Mis casas (vacío)");

  await page.goto("/#/crear-casa");
  await expect(page.getByLabel(t["crearCasa.nombre"])).toBeVisible();
  await revisar(page, "Crear una casa");
  const id = await crearCasa(page, t);
  await revisar(page, "Miembros");

  await page.goto(`/#/casa/${id}`);
  await expect(page.getByText(t["casa.miembros"]).first()).toBeVisible();
  await revisar(page, "La casa");

  await page.goto(`/#/casa/${id}/editar`);
  await expect(page.getByLabel(t["crearCasa.nombre"])).toBeVisible();
  await revisar(page, "Editar la casa");

  await page.goto(`/#/casa/${id}/anadir`);
  await expect(page.getByLabel(t["anadir.codigo"])).toBeVisible();
  await revisar(page, "Añadir a alguien");

  await page.goto("/#/cuenta");
  await expect(page.getByRole("heading", { name: t["cuenta.titulo"] })).toBeVisible();
  await revisar(page, "Tu cuenta");

  await page.getByRole("button", { name: t["cuenta.bloquear"] }).click();
  await expect(page.getByRole("button", { name: t["acceso.entrar"] })).toBeVisible();
  await revisar(page, "Entrar");
  await page.getByLabel(t["acceso.contrasena"]).fill("una contraseña larga");
  await page.getByRole("button", { name: t["acceso.entrar"] }).click();
  await expect(page.getByRole("button", { name: t["acceso.entrar"] })).toBeHidden({ timeout: 60_000 });

  sinErrores(errores);
});

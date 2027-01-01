// Sin red: la app **funciona** con la red cortada y **no** hace ninguna
// petición a un host remoto.
//
// La red que se corta es la de fuera: el backend de la app es local (el
// puente, en el mismo origen), así que la app sigue funcionando. Lo que se
// comprueba es que no sale **nada** a un host remoto: ni datos, ni scripts, ni
// estilos.
import { expect, test } from "@playwright/test";
import {
  anadirGasto,
  anadirMiembro,
  crearCasa,
  nuevoPerfil,
  textos,
  urlDe,
} from "./ayudas.ts";

test.beforeEach(async ({ page }) => {
  await nuevoPerfil(page);
});

test("la app funciona sin red y no pide nada a un host remoto", async ({ page }, info) => {
  const t = textos(info);
  const remotas: string[] = [];

  // Se corta la red: solo pasa lo que va al propio servidor de la app.
  await page.route("**/*", async (ruta) => {
    const url = new URL(ruta.request().url());
    if (url.hostname === "127.0.0.1" || url.hostname === "localhost") {
      await ruta.continue();
      return;
    }
    remotas.push(ruta.request().url());
    await ruta.abort();
  });

  // Crear una casa.
  const casaId = await crearCasa(page, info, "Piso de la playa");
  await expect(page).toHaveURL(new RegExp(`#/casa/${casaId}$`));

  // Añadir un gasto (con una persona en la casa, que es lo que lo reparte).
  await anadirMiembro(page, info, casaId, "Ana");
  await anadirGasto(page, info, casaId, "Luz", "82,30");
  await expect(page.getByText("Luz")).toBeVisible();

  // Ver el reparto del mes.
  await page.goto(urlDe(info, `#/casa/${casaId}`));
  await page.getByRole("button", { name: t["casa.esteMes"] }).click();
  await expect(page).toHaveURL(/#\/pagos$/);
  await expect(page.getByText("Luz · 82,30 €")).toBeVisible();

  // Y nada ha salido a un host remoto.
  expect(remotas, "peticiones a hosts remotos").toEqual([]);
});

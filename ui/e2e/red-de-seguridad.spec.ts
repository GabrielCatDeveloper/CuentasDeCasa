// La red de seguridad: si una pantalla falla al pintar, no se queda en
// blanco: sale el aviso y se puede volver.
//
// El fallo se provoca en el backend: devuelve algo que la pantalla de las
// casas no sabe pintar (una lista que no es una lista). La pantalla falla al
// pintarse y el límite de error hace su trabajo.
import { expect, test } from "@playwright/test";
import { nuevoPerfil, revisar, textos, urlDe, vigilar } from "./ayudas.ts";

test.beforeEach(async ({ page }) => {
  await nuevoPerfil(page);
});

test("una pantalla que falla al pintar sale el aviso, no un blanco", async ({ page }, info) => {
  const t = textos(info);
  const errores = vigilar(page);

  // El backend devuelve algo que la pantalla no sabe pintar.
  await page.route("**/comando", async (ruta) => {
    const peticion = ruta.request().postDataJSON() as { comando?: string };
    if (peticion.comando === "listar_casas") {
      await ruta.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ ok: true, valor: "esto no es una lista" }),
      });
      return;
    }
    await ruta.continue();
  });

  await page.goto(urlDe(info, "#/casas"));

  // El aviso sale (no una pantalla en blanco) y con su salida.
  await expect(page.getByText(t["error.pantalla"])).toBeVisible();
  await expect(page.getByRole("button", { name: t["error.pantalla.boton"] })).toBeVisible();
  await revisar(page, "El aviso del error");

  // El error se apunta en la consola (es un error esperado: por eso aquí no
  // se comprueba que no haya errores).
  expect(
    errores.filter((e) => e.includes("falla") || e.includes("not a function")).length,
  ).toBeGreaterThanOrEqual(1);

  // Al pulsar el botón se vuelve al inicio.
  await page.getByRole("button", { name: t["error.pantalla.boton"] }).click();
  await expect(page).toHaveURL(/#\/casas$/);
});

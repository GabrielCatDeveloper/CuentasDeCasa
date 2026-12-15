// La red de seguridad: si algo falla al pintar una pantalla, no se queda en
// blanco: sale el aviso y se puede volver al inicio.
import { expect, test } from "@playwright/test";
import { crearCasa, crearCuenta, revisar, textos, vigilar } from "./ayudas.ts";

test("un error al pintar una pantalla sale el aviso y se puede volver", async ({ page }, info) => {
  const t = textos(info);
  const errores = vigilar(page);

  await crearCuenta(page, t);
  await crearCasa(page, t);

  // La app falla al pintar la pantalla: el getter de `localStorage` lanza.
  // Así el error boundary hace su trabajo. Se rompe después de crear la
  // cuenta y la casa (que también usan `localStorage`).
  await page.addInitScript(() => {
    const original = Storage.prototype.getItem;
    Storage.prototype.getItem = function (clave: string): string | null {
      if (clave === "cuentasdecasa.casa") throw new Error("falla de prueba");
      return original.call(this, clave);
    };
  });

  // La pantalla de «Gastos» mira la casa abierta al pintarse: con el getter
  // roto, la pantalla falla al pintar.
  await page.goto("/#/gastos");
  // Al recargar se crea un documento nuevo (y ahí sí corre lo de arriba):
  // la app se bloquea, así que hay que volver a entrar.
  await page.reload();
  await page.getByLabel(t["acceso.contrasena"]).fill("una contraseña larga");
  await page.getByRole("button", { name: t["acceso.entrar"] }).click();

  // El aviso sale (el texto va en el título y en el aviso) y con el botón de
  // volver al inicio.
  await expect(page.getByText(t["error.pantalla"]).first()).toBeVisible();
  await expect(page.getByRole("button", { name: t["error.pantalla.boton"] })).toBeVisible();
  await revisar(page, "El aviso del error");

  // El error se apunta en la consola (es un error esperado: por eso aquí no
  // se comprueba que no haya errores): lo dice React y lo dice el límite.
  expect(errores.filter((e) => e.includes("falla de prueba")).length).toBeGreaterThanOrEqual(2);

  // Al pulsar el botón se vuelve al inicio.
  await page.getByRole("button", { name: t["error.pantalla.boton"] }).click();
  await expect(page).toHaveURL(/#\//);
});

// El recorrido de UI3.2: la cuota del mes («Tu cuota»: lo que le toca poner,
// con el desglose de los cargos del mes) y qué hacer con lo que sobra en el
// bote («Lo que me sobre»). Y el de UI3.3: poner dinero en el bote y
// confirmar la aportación que queda pendiente. axe en cada pantalla y ningún
// error en la consola.
import { expect, type Page, test } from "@playwright/test";
import {
  crearCasa,
  crearCuenta,
  revisar,
  sinErrores,
  textos,
  type Textos,
  vigilar,
} from "./ayudas.ts";

/** El importe, tal y como lo escribe la app en el idioma de la pasada. */
function euros(centimos: number, locale: string): string {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "EUR",
    useGrouping: "always",
  }).format(centimos / 100).replace(/[\u00A0\u202F]/g, " ");
}

/** Crea un gasto (como en UI2.7): de él sale un cargo en el mes. */
async function crearGasto(
  page: Page,
  t: Textos,
  id: string,
  nombre: string,
  importe: string,
): Promise<void> {
  await page.goto(`/#/casa/${id}/gastos`);
  await page.getByRole("link", { name: t["gastos.nuevo"] }).first().click();
  await expect(page).toHaveURL(new RegExp(`/#/casa/${id}/gasto/nuevo$`));
  await page.getByLabel(t["gastos.nuevo.nombre"]).fill(nombre);
  await page.getByLabel(t["gastos.nuevo.importe"]).fill(importe);
  await page.getByRole("button", { name: t["gastos.nuevo.añadir"] }).click();
  await expect(page).toHaveURL(new RegExp(`/#/casa/${id}/gastos$`));
}

test("tu cuota", async ({ page }, info) => {
  const t = textos(info);
  const errores = vigilar(page);
  const locale = String(info.project.use.locale ?? "es-ES");

  await crearCuenta(page, t);
  const id = await crearCasa(page, t);

  // «Tu cuota»: se llega por su ruta (todavía no hay enlace a ella).
  await page.goto(`/#/casa/${id}/cuota`);
  await expect(page).toHaveURL(new RegExp(`/#/casa/${id}/cuota$`));
  // La casa está vacía: no hay cargos, así que lo que le toca poner es 0.
  await expect(page.getByText(t["cuota.tarjeta"], { exact: true })).toBeVisible();
  await expect(page.getByText(euros(0, locale), { exact: true })).toBeVisible();
  await revisar(page, "Tu cuota");

  // Se crea un gasto: de él sale un cargo del mes, y Ana (la única de la casa)
  // se lo lleva entero.
  await crearGasto(page, t, id, "Luz", "40");

  // Se vuelve a «Tu cuota»: ahora sale una fila con el cargo y su parte.
  await page.goto(`/#/casa/${id}/cuota`);
  const fila = page.getByRole("listitem").filter({ hasText: "Luz" });
  await expect(fila.getByText("Luz", { exact: true })).toBeVisible();
  await expect(fila.getByText(euros(4000, locale), { exact: true })).toBeVisible();
  await revisar(page, "Tu cuota (con un cargo)");

  // «Poner dinero»: la pantalla es de otra subtarea (UI3.3). Aquí solo se
  // comprueba el enlace.
  await page.getByRole("link", { name: t["cuota.ponerDinero"] }).click();
  await expect(page).toHaveURL(new RegExp(`/#/casa/${id}/poner-dinero$`));
  await page.goBack();
  await expect(page).toHaveURL(new RegExp(`/#/casa/${id}/cuota$`));

  // «Lo que me sobre»: las dos opciones, con la primera marcada (es el modo
  // de excedente de por defecto).
  await page.getByRole("link", { name: t["cuota.sobre"] }).click();
  await expect(page).toHaveURL(new RegExp(`/#/casa/${id}/cuota/sobre$`));
  await expect(page.getByRole("radio", { name: t["cuota.sobre.descontarlo"] })).toBeChecked();
  await expect(page.getByRole("radio", { name: t["cuota.sobre.devolverlo"] })).not.toBeChecked();
  await revisar(page, "Lo que me sobre");

  // Se marca la otra opción y se guarda: se vuelve a «Tu cuota».
  await page.getByRole("radio", { name: t["cuota.sobre.devolverlo"] }).check();
  await page.getByRole("button", { name: t["comun.guardar"] }).click();
  await expect(page).toHaveURL(new RegExp(`/#/casa/${id}/cuota$`));

  // El modo guardado es el nuevo: al volver a «Lo que me sobre» sale marcada
  // la otra opción.
  await page.getByRole("link", { name: t["cuota.sobre"] }).click();
  await expect(page.getByRole("radio", { name: t["cuota.sobre.devolverlo"] })).toBeChecked();
  await expect(page.getByRole("radio", { name: t["cuota.sobre.descontarlo"] })).not.toBeChecked();

  sinErrores(errores);
});

/**
 * El id de la aportación: la app no lo enseña, pero está en el libro de la
 * casa (en el almacén del dispositivo), como la corrección del nombre.
 */
async function idDeAportacion(page: Page, casaId: string): Promise<string> {
  const id = await page.evaluate(async (casa) => {
    const db = await new Promise<IDBDatabase>((resolver, rechazar) => {
      const peticion = indexedDB.open("cuentasdecasa");
      peticion.onsuccess = () => resolver(peticion.result);
      peticion.onerror = () => rechazar(peticion.error);
    });
    const eventos = await new Promise<{ kind: string; data: { contributionId?: string } }[]>(
      (resolver, rechazar) => {
        const peticion = db
          .transaction("eventos", "readonly")
          .objectStore("eventos")
          .get(`house:${casa}`);
        peticion.onsuccess = () => resolver(peticion.result ?? []);
        peticion.onerror = () => rechazar(peticion.error);
      },
    );
    db.close();
    const evento = eventos.find((e) => e.kind === "contribution_created");
    return evento?.data.contributionId ?? "";
  }, casaId);
  expect(id, "la aportación").not.toBe("");
  return id;
}

test("una aportación por confirmar", async ({ page }, info) => {
  const t = textos(info);
  const errores = vigilar(page);
  const locale = String(info.project.use.locale ?? "es-ES");

  await crearCuenta(page, t);
  const id = await crearCasa(page, t);

  // «Poner dinero en el bote»: se llega por su ruta (a la lista de las
  // aportaciones pendientes se llega en UI3.4).
  await page.goto(`/#/casa/${id}/poner-dinero`);
  await expect(page).toHaveURL(new RegExp(`/#/casa/${id}/poner-dinero$`));
  await expect(page.getByLabel(t["aportar.importe"], { exact: true })).toBeVisible();
  await expect(page.getByLabel(t["aportar.nota"], { exact: true })).toBeVisible();
  await expect(page.getByText(t["aportar.aviso"], { exact: true })).toBeVisible();
  await revisar(page, "Poner dinero");

  // Se pone el dinero: se vuelve a «Tu cuota».
  await page.getByLabel(t["aportar.importe"], { exact: true }).fill("20");
  await page.getByRole("button", { name: t["aportar.poner"], exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/#/casa/${id}/cuota$`));

  // En el libro de la casa hay una aportación pendiente: su id sale del
  // almacén del dispositivo.
  const aportacion = await idDeAportacion(page, id);
  await page.goto(`/#/casa/${id}/aportacion/${aportacion}`);
  await expect(page).toHaveURL(new RegExp(`/#/casa/${id}/aportacion/[^/]+$`));
  // El importe, el distintivo y los dos botones (que solo ve el tesorero).
  await expect(page.getByText(euros(2000, locale), { exact: true })).toBeVisible();
  await expect(page.getByText(t["estado.pendiente"], { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: t["aportacion.confirmar"] })).toBeVisible();
  await expect(page.getByRole("button", { name: t["aportacion.rechazar"] })).toBeVisible();
  await revisar(page, "Aportación por confirmar");

  // Se confirma la aportación: se vuelve a «Tu cuota».
  await page.getByRole("button", { name: t["aportacion.confirmar"] }).click();
  await expect(page).toHaveURL(new RegExp(`/#/casa/${id}/cuota$`));

  sinErrores(errores);
});

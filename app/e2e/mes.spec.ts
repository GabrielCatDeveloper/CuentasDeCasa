// El recorrido de UI2.6: la pestaña «Pagos» con el mes de la casa (el mes en
// curso, sus tres cifras y sus tres secciones), las flechas para cambiar de
// mes y, sin casa, el estado vacío de «Mis casas». axe en cada pantalla y
// ningún error en la consola.
import { expect, type Page, test } from "@playwright/test";
import { crearCasa, crearCuenta, revisar, sinErrores, textos, type Textos, vigilar } from "./ayudas.ts";

/** El periodo (YYYY-MM) del mes en curso, en el huso de la casa (Europe/Madrid). */
function periodoEnCurso(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Madrid",
    year: "numeric",
    month: "2-digit",
  }).format(new Date());
}

/** El periodo (YYYY-MM) del mes que va `n` meses después (o antes) del dado. */
function periodoVecino(periodo: string, n: number): string {
  const [anyo, mes] = periodo.split("-").map(Number);
  const total = anyo * 12 + (mes - 1) + n;
  const anyoNuevo = Math.floor(total / 12);
  const mesNuevo = total - anyoNuevo * 12 + 1;
  return `${String(anyoNuevo).padStart(4, "0")}-${String(mesNuevo).padStart(2, "0")}`;
}

/** El mes, tal y como lo escribe la app: en minúscula y con el año. */
function textoDelMes(periodo: string, locale: string): string {
  const [anyo, mes] = periodo.split("-").map(Number);
  return new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" })
    .format(new Date(anyo, mes - 1, 1))
    .toLocaleLowerCase();
}

test("el mes de la casa", async ({ page }, info) => {
  const t = textos(info);
  const errores = vigilar(page);
  const locale = String(info.project.use.locale ?? "es-ES");
  const periodo = periodoEnCurso();
  const mes = textoDelMes(periodo, locale);

  await crearCuenta(page, t);
  await crearCasa(page, t);

  // La pestaña «Pagos»: el mes de la casa.
  const pestanas = page.getByRole("navigation", { name: t["pestanas.etiqueta"] });
  await pestanas.getByRole("link", { name: t["pestanas.pagos"] }).click();
  await expect(page).toHaveURL(/#\/pagos$/);

  // El mes en curso, en minúscula y con el año.
  await expect(page.getByText(mes, { exact: true })).toBeVisible();

  // Las tres cifras del mes: lo previsto, lo pagado y lo que falta.
  await expect(page.getByText(t["mes.previsto"], { exact: true })).toBeVisible();
  await expect(page.getByText(t["mes.pagado"], { exact: true })).toBeVisible();
  await expect(page.getByText(t["mes.falta"], { exact: true })).toBeVisible();
  await revisar(page, "Este mes");

  // La flecha del mes siguiente: el mes cambia.
  await page.getByRole("button", { name: t["mes.siguiente"] }).click();
  await expect(page.getByText(textoDelMes(periodoVecino(periodo, 1), locale), { exact: true })).toBeVisible();

  // La flecha del mes anterior: vuelve al mes de antes.
  await page.getByRole("button", { name: t["mes.anterior"] }).click();
  await expect(page.getByText(mes, { exact: true })).toBeVisible();
  await revisar(page, "Este mes (mes anterior)");

  // Sin casa: el estado vacío de «Mis casas».
  await page.evaluate(() => localStorage.removeItem("cuentasdecasa.casa"));
  await pestanas.getByRole("link", { name: t["pestanas.inicio"] }).click();
  await pestanas.getByRole("link", { name: t["pestanas.pagos"] }).click();
  await expect(page).toHaveURL(/#\/pagos$/);
  await expect(page.getByRole("heading", { name: t["casas.vacio.titulo"] })).toBeVisible();
  await expect(page.getByText(t["casas.vacio.texto"])).toBeVisible();
  await expect(page.getByRole("link", { name: t["casas.crear"] })).toBeVisible();
  await revisar(page, "Este mes (sin casa)");

  sinErrores(errores);
});

// El recorrido de UI2.10: qué hacemos con un cargo del mes (marcarlo pagado,
// aplazarlo o eliminarlo).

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
  await page.getByRole("button", { name: t["comun.guardar"] }).click();
  await expect(page).toHaveURL(new RegExp(`/#/casa/${id}/gastos$`));
}

test("se marca un cargo como pagado", async ({ page }, info) => {
  const t = textos(info);
  const errores = vigilar(page);
  const locale = String(info.project.use.locale ?? "es-ES");
  const periodo = periodoEnCurso();

  await crearCuenta(page, t);
  const id = await crearCasa(page, t);

  // Se crea un gasto (como en UI2.7): de él sale un cargo en el mes.
  await crearGasto(page, t, id, "Luz", "90");

  // El mes: el cargo sale en «Por pagar».
  const pestanas = page.getByRole("navigation", { name: t["pestanas.etiqueta"] });
  await pestanas.getByRole("link", { name: t["pestanas.pagos"] }).click();
  await expect(page).toHaveURL(/#\/pagos$/);
  await expect(page.getByText(t["mes.porPagar"])).toBeVisible();
  await expect(page.getByRole("link", { name: /Luz/ })).toBeVisible();
  await revisar(page, "Este mes");

  // Se pulsa el cargo: «qué hacemos con este pago», con sus tres opciones.
  await page.getByRole("link", { name: /Luz/ }).click();
  await expect(page).toHaveURL(new RegExp(`/#/casa/${id}/cargo/[^/]+$`));
  await expect(
    page.getByRole("heading", { name: `Luz · ${textoDelMes(periodo, locale)}` }),
  ).toBeVisible();
  await expect(
    page.getByText(t["pago.previsto"].replace("{importe}", euros(9000, locale))),
  ).toBeVisible();
  // Las tres opciones, con sus detalles.
  const opciones = page.getByRole("list", { name: t["pago.titulo"] });
  await expect(opciones.getByText(t["pago.pagado"], { exact: true })).toBeVisible();
  await expect(opciones.getByText(t["pago.pagado.detalle"], { exact: true })).toBeVisible();
  await expect(opciones.getByText(t["pago.aplazar"], { exact: true })).toBeVisible();
  await expect(opciones.getByText(t["pago.aplazar.detalle"], { exact: true })).toBeVisible();
  await expect(opciones.getByText(t["pago.eliminar"], { exact: true })).toBeVisible();
  await expect(opciones.getByText(t["pago.eliminar.detalle"], { exact: true })).toBeVisible();
  await revisar(page, "Qué hacemos con este pago");

  // Se pulsa «Pagado»: sale el formulario con el importe y la fecha.
  await page.getByRole("link", { name: new RegExp(t["pago.pagado"]) }).click();
  await expect(page).toHaveURL(new RegExp(`/#/casa/${id}/cargo/[^/]+/pagar$`));
  await expect(page.getByRole("heading", { name: t["pago.marcar.titulo"].replace("{nombre}", "Luz") }))
    .toBeVisible();
  await expect(
    page.getByText(
      t["pago.marcar.resumen"]
        .replace("{nombre}", "Luz")
        .replace("{mes}", textoDelMes(periodo, locale))
        .replace("{importe}", euros(9000, locale)),
    ),
  ).toBeVisible();
  // El importe empieza con lo previsto y la fecha con hoy.
  await expect(page.getByLabel(t["pago.marcar.importe"])).toHaveValue(euros(9000, locale));
  await expect(page.getByLabel(t["pago.marcar.fecha"])).toHaveValue(/^\d{4}-\d{2}-\d{2}$/);
  await revisar(page, "Marcar como pagado");

  // Se cambia el importe (lo que ha costado de verdad) y se guarda.
  await page.getByLabel(t["pago.marcar.importe"]).fill("82,30");
  await page.getByRole("button", { name: t["comun.guardar"] }).click();
  await expect(page).toHaveURL(/#\/pagos$/);

  // El cargo sale en «Pagado», con su distintivo (pagado con el bote).
  await expect(page.getByText(t["mes.porPagar"])).toHaveCount(0);
  await expect(page.getByRole("heading", { name: t["mes.pagado"] })).toBeVisible();
  await expect(page.getByText(t["mes.pagado.conBote"])).toBeVisible();
  const filaLuz = page.getByRole("listitem").filter({ hasText: "Luz" });
  await expect(filaLuz.getByText(euros(8230, locale), { exact: true })).toBeVisible();
  await revisar(page, "Este mes (pagado)");

  // Otro gasto: se aplaza al mes siguiente.
  await crearGasto(page, t, id, "Agua", "40");
  await pestanas.getByRole("link", { name: t["pestanas.pagos"] }).click();
  await page.getByRole("link", { name: /Agua/ }).click();
  await page.getByRole("button", { name: t["pago.aplazar"] }).click();

  // El diálogo de aplazar: su mensaje y sus botones.
  const dialogoAplazar = page.getByRole("dialog");
  await expect(
    dialogoAplazar.getByText(
      t["pago.aplazar.mensaje"].replace("{mes}", textoDelMes(periodoVecino(periodo, 1), locale)),
    ),
  ).toBeVisible();
  await expect(dialogoAplazar.getByRole("button", { name: t["pago.aplazar.confirmar"] })).toBeVisible();
  await revisar(page, "Aplazar el pago");

  // Se aplaza: el cargo sale de este mes.
  await dialogoAplazar.getByRole("button", { name: t["pago.aplazar.confirmar"] }).click();
  await expect(page).toHaveURL(/#\/pagos$/);
  await expect(page.getByRole("link", { name: /Agua/ })).toHaveCount(0);

  // Y sale en el mes siguiente.
  await page.getByRole("button", { name: t["mes.siguiente"] }).click();
  await expect(page.getByRole("link", { name: /Agua/ })).toBeVisible();
  await revisar(page, "Este mes (aplazado)");

  // Otro gasto más: se elimina este mes.
  await crearGasto(page, t, id, "Jabón", "5");
  await pestanas.getByRole("link", { name: t["pestanas.pagos"] }).click();
  await page.getByRole("link", { name: /Jabón/ }).click();
  await page.getByRole("button", { name: t["pago.eliminar"] }).click();

  // El diálogo de eliminar: su mensaje y sus dos maneras de confirmar.
  const dialogoEliminar = page.getByRole("dialog");
  await expect(dialogoEliminar.getByText(t["pago.eliminar.mensaje"])).toBeVisible();
  await expect(dialogoEliminar.getByRole("button", { name: t["pago.eliminar.soloEsteMes"] })).toBeVisible();
  await expect(dialogoEliminar.getByRole("button", { name: t["pago.eliminar.confirmar"] })).toBeVisible();
  await revisar(page, "Eliminar el pago");

  // Se elimina solo este mes: el cargo sale de «Por pagar».
  await dialogoEliminar.getByRole("button", { name: t["pago.eliminar.soloEsteMes"] }).click();
  await expect(page).toHaveURL(/#\/pagos$/);
  await expect(page.getByRole("link", { name: /Jabón/ })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: t["mes.noSePaga"] })).toBeVisible();
  await revisar(page, "Este mes (eliminado)");

  // Con «Este y los siguientes» también sale de «Por pagar».
  await crearGasto(page, t, id, "Netflix", "13");
  await pestanas.getByRole("link", { name: t["pestanas.pagos"] }).click();
  await page.getByRole("link", { name: /Netflix/ }).click();
  await page.getByRole("button", { name: t["pago.eliminar"] }).click();
  const dialogoEliminarTodos = page.getByRole("dialog");
  await dialogoEliminarTodos.getByRole("button", { name: t["pago.eliminar.confirmar"] }).click();
  await expect(page).toHaveURL(/#\/pagos$/);
  await expect(page.getByRole("link", { name: /Netflix/ })).toHaveCount(0);

  sinErrores(errores);
});

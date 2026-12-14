// El recorrido de UI2.6: la pestaña «Pagos» con el mes de la casa (el mes en
// curso, sus tres cifras y sus tres secciones), las flechas para cambiar de
// mes y, sin casa, el estado vacío de «Mis casas». axe en cada pantalla y
// ningún error en la consola.
import { expect, test } from "@playwright/test";
import { crearCasa, crearCuenta, revisar, sinErrores, textos, vigilar } from "./ayudas.ts";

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

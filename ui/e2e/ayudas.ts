// Lo que comparten los recorridos: los textos del idioma de la pasada, el
// perfil (un almacén vacío), el backend (el de verdad), axe y los errores de
// la consola.
//
// El backend **no es un mock**: cada pantalla llama a un comando de verdad,
// que el puente de Rust ejecuta (los mismos comandos que la app de Tauri).
import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, type TestInfo } from "@playwright/test";
import { ca } from "../src/i18n/ca.ts";
import { en } from "../src/i18n/en.ts";
import { es } from "../src/i18n/es.ts";

export type Textos = Record<keyof typeof es, string>;

/** Los textos del idioma de la pasada; lo que aún no está traducido, en castellano. */
export function textos(info: TestInfo): Textos {
  const idioma = idiomaDe(info);
  const propio = ({ ca, en } as Record<string, Partial<Textos>>)[idioma] ?? {};
  return { ...es, ...propio } as Textos;
}

/** El idioma de la pasada: el del proyecto («es-claro» → «es»). */
export function idiomaDe(info: TestInfo): "es" | "ca" | "en" {
  const idioma = String(info.project.use.locale ?? "es").split("-")[0];
  if (idioma === "ca" || idioma === "en") return idioma;
  return "es";
}

/**
 * La URL de una pantalla, **en el idioma de la pasada**.
 *
 * La app arranca en el castellano (el idioma se elige en «Cuenta», de F4), así
 * que la pasada se lo pide por la URL: sin esto, los tres idiomas del
 * recorrido serían el mismo.
 *
 * El camino va **sin** barra antes de la almohadilla (`#/casas`): si la
 * hubiera, la barra iría dentro de la consulta y el idioma no se vería.
 */
export function urlDe(info: TestInfo, camino: string): string {
  return `/?idioma=${idiomaDe(info)}${camino}`;
}

/**
 * Un perfil nuevo: un almacén **vacío** para esta prueba.
 *
 * El backend guarda un almacén por perfil, así que una prueba no ve lo que
 * hizo otra. El perfil se pone en la página antes de que arranque.
 */
export async function nuevoPerfil(page: Page): Promise<void> {
  const respuesta = await page.request.post("/perfil");
  expect(respuesta.ok(), "el servidor da un perfil").toBeTruthy();
  const { id } = (await respuesta.json()) as { id: string };
  await page.addInitScript((perfil: string) => {
    (window as unknown as { __CDC_PERFIL__: string }).__CDC_PERFIL__ = perfil;
  }, id);
}

/** El mes actual, en el formato del periodo ("YYYY-MM"). */
export function mesActual(): string {
  const hoy = new Date();
  return `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, "0")}`;
}

/** Apunta los errores de la consola y de la página; `sinErrores` los comprueba al final. */
export function vigilar(page: Page): string[] {
  const errores: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error") errores.push(m.text());
  });
  page.on("pageerror", (e) => errores.push(e.message));
  return errores;
}

export function sinErrores(errores: string[]): void {
  expect(errores, "errores en la consola").toEqual([]);
}

/** axe (WCAG 2.2 AA) sobre la pantalla que se ve: ningún fallo. */
export async function revisar(page: Page, pantalla: string): Promise<void> {
  // Las transiciones terminadas, para que axe mida los colores finales.
  await page.waitForTimeout(250);
  const r = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  const fallos = r.violations.map((v) =>
    `${v.id}: ${v.help} → ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`
  );
  expect(fallos, `axe en «${pantalla}»`).toEqual([]);
}

/**
 * Crea una casa y devuelve su id (sale de la ruta).
 *
 * Va por la URL del formulario: la pantalla de las casas está en su estado
 * vacío hasta que hay una casa.
 */
export async function crearCasa(
  page: Page,
  info: TestInfo,
  nombre = "Piso de la playa",
): Promise<string> {
  const t = textos(info);
  await page.goto(urlDe(info, "#/crear-casa"));
  await page.getByLabel(t["crearCasa.nombre"]).fill(nombre);
  await page.getByRole("button", { name: t["crearCasa.crear"] }).click();
  await expect(page).toHaveURL(/#\/casa\/[^/]+$/);
  return page.url().match(/#\/casa\/([^/]+)$/)![1];
}

/** Añade una persona a la casa (la pantalla de «Añadir a alguien»). */
export async function anadirMiembro(
  page: Page,
  info: TestInfo,
  casaId: string,
  nombre: string,
): Promise<void> {
  const t = textos(info);
  await page.goto(urlDe(info, `#/casa/${casaId}/anadir`));
  await page.getByLabel(t["anadir.nombre"]).fill(nombre);
  await page.getByRole("button", { name: t["anadir.aLaCasa"] }).click();
  await expect(page).toHaveURL(new RegExp(`#/casa/${casaId}/miembros$`));
}

/**
 * Añade un gasto: en dos pasos, el concepto y los responsables.
 *
 * El gasto es de este mes y lo lleva la persona que hay en la casa.
 */
export async function anadirGasto(
  page: Page,
  info: TestInfo,
  casaId: string,
  nombre: string,
  importe: string,
  responsable = "Ana",
): Promise<void> {
  const t = textos(info);
  await page.goto(urlDe(info, `#/casa/${casaId}/gastos`));
  await page.getByRole("button", { name: t["gastos.nuevo"] }).first().click();
  await expect(page.getByLabel(t["gastos.nuevo.nombre"])).toBeVisible();
  await page.getByLabel(t["gastos.nuevo.nombre"]).fill(nombre);
  await page.getByLabel(t["gastos.nuevo.importe"]).fill(importe);
  await page.getByLabel(t["gastos.nuevo.desde"]).fill(mesActual());
  // El segundo paso: los responsables (la fila «Responsables y reparto» es la
  // que lleva al segundo paso, según el diseño).
  await page.getByRole("button", { name: t["gastos.nuevo.reparto"] }).click();
  await page.getByRole("checkbox", { name: responsable }).check();
  await page.getByRole("button", { name: t["gastos.nuevo.añadir"] }).click();
  await expect(page).toHaveURL(new RegExp(`#/casa/${casaId}/gastos$`));
}

/**
 * Una casa con una persona y un gasto: así la pantalla de la casa enseña sus
 * dos filas (la de sus personas y la del mes), que es lo que se necesita para
 * recorrerla.
 */
export async function casaConGasto(
  page: Page,
  info: TestInfo,
  nombre = "Piso de la playa",
): Promise<string> {
  const casaId = await crearCasa(page, info, nombre);
  await anadirMiembro(page, info, casaId, "Ana");
  await anadirGasto(page, info, casaId, "Luz", "82,30");
  return casaId;
}

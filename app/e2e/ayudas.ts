// Lo que comparten los recorridos: los textos del idioma de la pasada (los
// botones se buscan por su texto en ese idioma, así un recorrido vale para
// los tres), axe en cada pantalla y los errores de la consola.
import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, type TestInfo } from "@playwright/test";
import { ca } from "../src/i18n/ca.ts";
import { en } from "../src/i18n/en.ts";
import { es } from "../src/i18n/es.ts";

export type Textos = Record<keyof typeof es, string>;

/** Los textos del idioma de la pasada; lo que aún no está traducido, en castellano. */
export function textos(info: TestInfo): Textos {
  const idioma = String(info.project.use.locale ?? "es").split("-")[0];
  const propio = ({ ca, en } as Record<string, Partial<Textos>>)[idioma] ?? {};
  return { ...es, ...propio } as Textos;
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

/** Si sale el aviso de cookies, se acepta (es el primer contacto con la app). */
export async function cerrarAvisoCookies(page: Page, t: Textos): Promise<void> {
  const boton = page.getByRole("button", { name: t["cookies.entendido"] });
  if (await boton.isVisible().catch(() => false)) await boton.click();
}

/** Crea la cuenta de Ana (contraseña «una contraseña larga») y sale de «Guarda tu archivo». */
export async function crearCuenta(page: Page, t: Textos, alRevisar = true): Promise<void> {
  await page.goto("/");
  await cerrarAvisoCookies(page, t);
  await page.getByLabel(t["registro.nombre"]).fill("Ana");
  await page.getByLabel(t["registro.edad"]).fill("30");
  await page.getByLabel(t["acceso.contrasena"], { exact: true }).fill("una contraseña larga");
  await page.getByLabel(t["registro.repite"]).fill("una contraseña larga");
  // El campo de lo que cobras sale vacío (no «0,00 €»). Se enciende el
  // interruptor de «Trabajo», se comprueba y se vuelve a apagar (así la
  // cuenta se crea igual que antes).
  await page.getByRole("switch", { name: t["registro.trabajas"] }).click();
  await expect(page.getByLabel(t["registro.ingresos"])).toHaveValue("");
  await page.getByRole("switch", { name: t["registro.trabajas"] }).click();
  if (alRevisar) await revisar(page, "Crear una cuenta");
  await page.getByRole("button", { name: t["registro.crear"] }).click();
  await expect(page.getByRole("heading", { name: t["archivo.titulo"] })).toBeVisible({ timeout: 60_000 });
  if (alRevisar) await revisar(page, "Guarda tu archivo");
  await page.getByRole("button", { name: t["archivo.ahoraNo"] }).click();
}

/** Crea una casa y devuelve su id (sale de la ruta). */
export async function crearCasa(page: Page, t: Textos, nombre = "Piso de la playa"): Promise<string> {
  await page.goto("/#/crear-casa");
  await page.getByLabel(t["crearCasa.nombre"]).fill(nombre);
  await page.getByRole("button", { name: t["crearCasa.crear"] }).click();
  await expect(page.getByText(t["casa.miembros"]).first()).toBeVisible();
  await page.getByText(t["casa.miembros"]).first().click();
  await expect(page).toHaveURL(/#\/casa\/[^/]+\/miembros$/);
  return page.url().match(/#\/casa\/([^/]+)\/miembros$/)![1];
}

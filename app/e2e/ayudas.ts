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

/**
 * El identificador de la pantalla que se ve (el `data-pantalla` de su ventana).
 *
 * Cada pantalla de la app lleva el suyo (estable: si cambia una pantalla, el
 * identificador no cambia). Con esto el recorrido de alcance sabe en qué
 * pantalla está y puede comprobar que no se queda ninguna sin recorrer.
 */
export async function pantallaActual(page: Page): Promise<string | null> {
  return await page.evaluate(() =>
    document.querySelector("[data-pantalla]")?.getAttribute("data-pantalla") ?? null
  );
}

/**
 * Vuelve a entrar en la app: al recargar, la cuenta pide la contraseña (la
 * clave de persona sale de ella y no se guarda en el dispositivo).
 *
 * La contraseña es la de siempre, la de `crearCuenta`.
 */
export async function desbloquear(page: Page, t: Textos): Promise<void> {
  await page.getByLabel(t["acceso.contrasena"], { exact: true }).fill("una contraseña larga");
  await page.getByRole("button", { name: t["acceso.entrar"] }).click();
}

/**
 * Espera a que la app haya medido sus barras de abajo (las pestañas y las
 * acciones del formulario): su alto real se publica en una variable de CSS
 * para que el contenido lo reserve. Con la letra grande las barras crecen, y
 * sin esperar la medición se comprobaría la pantalla con el alto viejo.
 */
export async function esperarLayout(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const barras: [string, string][] = [
      [".pestanas", "--alto-pestanas-medido"],
      [".acciones", "--alto-acciones-medido"],
    ];
    for (const [selector, variable] of barras) {
      const el = document.querySelector(selector);
      if (el === null || el.offsetHeight === 0) continue;
      const publicado = Number.parseFloat(
        getComputedStyle(document.documentElement).getPropertyValue(variable),
      );
      if (!Number.isFinite(publicado)) return false;
      if (publicado < el.offsetHeight - 1) return false;
    }
    return true;
  });
}

/** Que la página no se desplace de lado: todo lo que se ve cabe en el ancho. */
export async function comprobarDesplazamiento(page: Page, pantalla: string): Promise<void> {
  const ancho = await page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    cliente: document.documentElement.clientWidth,
  }));
  expect.soft(
    ancho.scroll,
    `desplazamiento horizontal en «${pantalla}»`,
  ).toBeLessThanOrEqual(ancho.cliente);
}

/**
 * Que ningún texto quede cortado: lo que no cabe, se ve entero.
 *
 * Se miran tres cosas:
 *
 *   - los elementos con texto que recortan su contenido en vertical (los que
 *     tienen `overflow` distinto de `visible` y su texto no cabe dentro);
 *   - los que lo recortan en horizontal (su contenido es más ancho que su
 *     caja): un campo con un número dentro que no cabe es un número cortado;
 *   - y los que se salen del ancho de la ventana. Lo último también es texto
 *     cortado: un enlace que se sale de la pantalla no se ve entero, aunque su
 *     caja no lo recorte (la barra de pestañas, por ejemplo, es fija y no
 *     cuenta en el ancho del documento, así que el desplazamiento horizontal
 *     del documento no lo enseña).
 *
 * Los nombres de las listas sí se cortan, pero a propósito y con puntos
 * suspensivos (un nombre largo sale con «…», no a medias): esos no cuentan.
 */
export async function comprobarTextosCortados(page: Page, pantalla: string): Promise<void> {
  const cortados = await page.evaluate(() => {
    const salida: string[] = [];
    for (const el of Array.from(document.querySelectorAll("*"))) {
      const texto = (el.textContent ?? "").trim();
      if (texto === "") continue;
      // Solo los elementos con texto propio: si no, el padre repite el del hijo.
      const propio = Array.from(el.childNodes)
        .filter((n) => n.nodeType === Node.TEXT_NODE)
        .map((n) => n.textContent ?? "")
        .join("")
        .trim();
      if (propio === "") continue;
      const estilo = getComputedStyle(el);
      if (
        estilo.overflow === "visible" && estilo.overflowX === "visible" &&
        estilo.overflowY === "visible"
      ) continue;
      if (el.scrollHeight > el.clientHeight + 1) {
        salida.push(`${el.tagName}.${el.className}: ${texto.slice(0, 40)}`);
      }
    }
    return salida;
  });
  expect.soft(cortados, `texto cortado en «${pantalla}»`).toEqual([]);

  // Y que lo que hay dentro de cada caja que recorta quepa en ella: un
  // número que no cabe entero en su campo no se lee.
  const cortadosDeAncho = await page.evaluate(() => {
    const salida: string[] = [];
    for (const el of Array.from(document.querySelectorAll("*"))) {
      const estilo = getComputedStyle(el);
      if (estilo.display === "none" || estilo.visibility === "hidden") continue;
      // Lo que está escondido a propósito (el texto que solo leen los lectores
      // de pantalla) no se ve: no está cortado, está escondido.
      if (estilo.clipPath !== "none") continue;
      const caja = el.getBoundingClientRect();
      if (caja.width === 0 || caja.height === 0) continue;
      // Un campo con lo escrito dentro: si lo escrito no cabe en su caja, se
      // ve cortado.
      if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
        if (el.value !== "" && el.scrollWidth > el.clientWidth + 1) {
          salida.push(`${el.tagName}.${el.className}: ${el.value.slice(0, 40)}`);
        }
        continue;
      }
      // Los que cortan con puntos suspensivos lo hacen a propósito (los nombres
      // largos de las listas): no es un texto cortado.
      if (estilo.textOverflow === "ellipsis") continue;
      if (estilo.overflowX === "visible" && estilo.overflowY === "visible") continue;
      // Solo los elementos con texto propio: si no, el padre repite el del hijo.
      const propio = Array.from(el.childNodes)
        .filter((n) => n.nodeType === Node.TEXT_NODE)
        .map((n) => n.textContent ?? "")
        .join("")
        .trim();
      if (propio === "") continue;
      if (el.scrollWidth > el.clientWidth + 1) {
        salida.push(`${el.tagName}.${el.className}: ${propio.slice(0, 40)}`);
      }
    }
    return salida;
  });
  expect.soft(cortadosDeAncho, `texto cortado de ancho en «${pantalla}»`).toEqual([]);

  // Y que nada con texto se salga del ancho de la ventana.
  const fuera = await page.evaluate(() => {
    const salida: string[] = [];
    const ancho = window.innerWidth;
    for (const el of Array.from(document.querySelectorAll("*"))) {
      const texto = (el.textContent ?? "").trim();
      if (texto === "") continue;
      const estilo = getComputedStyle(el);
      if (estilo.display === "none" || estilo.visibility === "hidden") continue;
      const caja = el.getBoundingClientRect();
      if (caja.width === 0 || caja.height === 0) continue;
      if (caja.right > ancho + 1 || caja.left < -1) {
        salida.push(`${el.tagName}.${el.className}: ${texto.slice(0, 40)}`);
      }
    }
    return salida;
  });
  expect.soft(fuera, `texto fuera de la pantalla en «${pantalla}»`).toEqual([]);
}

/**
 * Que los botones que se ven se puedan pulsar: nada los tapa.
 *
 * Se comprueban los botones que están en la ventana: los que están fuera (o
 * cortados por el borde) no se pueden pulsar tal cual y se ven al desplazar.
 *
 * `alPrincipio` dice si la pantalla se mira desde arriba o desde el final: al
 * principio, el contenido que pasa por debajo de una barra fija (la de
 * pestañas o la de acciones) se ve al desplazar, así que no es un fallo; al
 * final sí lo es, porque ahí las barras fijas tienen que haber reservado su
 * sitio (si no, el último botón quedaría debajo y no se podría pulsar).
 */
export async function comprobarBotonesTapados(
  page: Page,
  pantalla: string,
  alPrincipio: boolean,
): Promise<void> {
  const tapados = await page.evaluate((arriba) => {
    const salida: string[] = [];
    for (const b of Array.from(document.querySelectorAll("button, a.boton"))) {
      const r = b.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue; // los que no se ven
      if (r.bottom < 0 || r.top > window.innerHeight) continue; // los que están fuera de la vista
      const centro = document.elementFromPoint(
        r.left + r.width / 2,
        r.top + r.height / 2,
      );
      // El centro fuera de la ventana: el botón está cortado por el borde de la
      // ventana (no se puede pulsar tal cual; se ve al desplazar).
      if (centro === null) continue;
      if (b === centro || b.contains(centro) || centro.contains(b)) continue;
      // Lo que lo tapa es una barra fija de abajo (la de pestañas o la de
      // acciones): el contenido pasa por debajo al desplazar y se ve al
      // desplazarse. Solo al final de la pantalla es un fallo: ahí la barra
      // tiene que haber reservado su sitio.
      if (arriba && centro.closest(".pestanas, .acciones") !== null) continue;
      salida.push(
        `${b.tagName}.${b.className}: ${(b.textContent ?? "").trim().slice(0, 40)}` +
        ` (lo tapa ${centro.tagName}.${centro.className})`,
      );
    }
    return salida;
  }, alPrincipio);
  expect.soft(tapados, `botones tapados en «${pantalla}»`).toEqual([]);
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

/**
 * El id de la persona que mira (Ana): sale del enlace de su fila en «Saldos».
 *
 * Su fila en «Miembros» lleva a «Mi rol» (no a su ficha), así que el id sale
 * de la fila de su saldo.
 */
export async function idDeQuienMira(page: Page, t: Textos, casaId: string): Promise<string> {
  await page.goto(`/#/casa/${casaId}/saldos`);
  const href = await page.getByRole("listitem").filter({ hasText: t["saldos.tu"] })
    .getByRole("link").getAttribute("href");
  expect(href, "el enlace del saldo de la persona").not.toBeNull();
  return href!.split("/saldo/")[1];
}

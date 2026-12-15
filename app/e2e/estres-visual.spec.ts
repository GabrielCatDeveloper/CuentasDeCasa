// El recorrido de UIX.7: la app aguanta la letra grande, las escalas a 1,5 y
// 320 px de ancho. Sin desplazamiento horizontal, sin texto cortado y con
// los botones que se pueden pulsar.
//
// El modo claro y el oscuro ya están en los seis proyectos de Playwright.
import { expect, type Locator, type Page, test } from "@playwright/test";
import {
  type Textos,
  cerrarAvisoCookies,
  comprobarBotonesTapados,
  comprobarDesplazamiento,
  comprobarTextosCortados,
  crearCuenta,
  desbloquear,
  esperarLayout,
  sinErrores,
  textos,
  vigilar,
} from "./ayudas.ts";

/**
 * Las condiciones de estrés. El modo (claro y oscuro) ya está en los seis
 * proyectos de Playwright.
 *
 * Las tres primeras van cada una por separado: la letra del sistema al 200 %,
 * las escalas a 1,5 y la pantalla de 320 px. La última es la peor de todas
 * (las dos cosas a la vez: un móvil estrecho con la letra grande): es la que
 * de verdad se usa, y sin ella el recorrido no ve los fallos que solo salen
 * cuando el texto crece *y* la pantalla se estrecha (la barra de pestañas, por
 * ejemplo).
 */
const CONDICIONES: { nombre: string; css: string; ancho?: number }[] = [
  { nombre: "letra al 200 %", css: "html { font-size: 200%; }" },
  {
    nombre: "escalas a 1,5",
    css: ":root { --escala-texto: 1.5; --escala-titulos: 1.5; --escala-importes: 1.5; --escala-cuerpo: 1.5; }",
  },
  { nombre: "320 px de ancho", css: "", ancho: 320 },
  { nombre: "letra al 200 % a 320 px", css: "html { font-size: 200%; }", ancho: 320 },
];

/** El nombre de la casa que se crea en el recorrido. */
const CASA = "Piso de la playa";

/** Una pantalla del recorrido: cómo se llega a ella y qué se espera en ella. */
interface Pantalla {
  /** El nombre de la pantalla, para el mensaje del fallo. */
  nombre: string;
  /** Cómo se llega: siempre pulsando (nunca escribiendo la URL). */
  ir: () => Promise<void>;
  /** Lo que sale en la pantalla: sirve para saber que ya está. */
  espera: () => Locator;
}

test("la app aguanta la letra grande", async ({ page }, info) => {
  const t = textos(info);
  const errores = vigilar(page);

  // Se abre la app (la primera pantalla es la de crear la cuenta) y se cierra
  // el aviso de cookies, que está fijo abajo y taparía los botones.
  await page.goto("/");
  await cerrarAvisoCookies(page, t);

  // Las trece pantallas de la app, en el orden en el que se recorren. Se
  // llega a cada una pulsando: la primera sale al abrir la app (sin cuenta) y
  // las demás, desde la anterior.
  const pestanas = page.getByRole("navigation", { name: t["pestanas.etiqueta"] });
  const pantallas: Pantalla[] = [
    {
      nombre: "Crear una cuenta",
      // La primera pantalla es la que sale al abrir la app: no hay a dónde
      // pulsar para llegar a ella.
      ir: async () => {},
      espera: () => page.getByRole("heading", { name: t["registro.titulo"] }),
    },
    {
      // La cuenta se crea (pulsando) entre la primera pantalla y esta.
      nombre: "Mis casas (vacío)",
      ir: async () => {},
      espera: () => page.getByRole("heading", { name: t["casas.vacio.titulo"] }),
    },
    {
      nombre: "Crear una casa",
      ir: async () => {
        await page.getByRole("link", { name: t["casas.crear"] }).click();
      },
      espera: () => page.getByLabel(t["crearCasa.nombre"]),
    },
    {
      nombre: "La casa",
      ir: async () => {
        await page.getByLabel(t["crearCasa.nombre"]).fill(CASA);
        await page.getByRole("button", { name: t["crearCasa.crear"] }).click();
      },
      espera: () => page.getByRole("heading", { name: CASA }),
    },
    {
      nombre: "Miembros",
      ir: async () => {
        await page.getByRole("link", { name: t["casa.miembros"] }).click();
      },
      // El lápiz de la barra: solo sale cuando la lista ha llegado (y quien
      // mira es admin). Así no se comprueba la pantalla a medio cargar.
      espera: () => page.getByRole("link", { name: t["miembros.editar"] }),
    },
    {
      nombre: "Editar la casa",
      ir: async () => {
        // El lápiz de la barra de «Miembros» (solo lo ve quien es admin).
        await page.getByRole("link", { name: t["miembros.editar"] }).click();
      },
      // El campo del nombre: el formulario solo se pinta cuando la casa ha
      // llegado.
      espera: () => page.getByLabel(t["crearCasa.nombre"]),
    },
    {
      nombre: "Añadir a alguien",
      ir: async () => {
        await page.getByRole("link", { name: t["editar.anadir"] }).click();
      },
      espera: () => page.getByLabel(t["anadir.codigo"]),
    },
    {
      nombre: "Porcentajes",
      ir: async () => {
        // De «Añadir a alguien» se vuelve a «Editar la casa» y de ahí, a la
        // fila de los porcentajes.
        await page.getByRole("button", { name: t["comun.volver"] }).click();
        await expect(page.getByRole("heading", { name: t["editar.titulo"] })).toBeVisible();
        await page.getByRole("link", { name: t["porcentajes.titulo"] }).click();
      },
      // El botón de repartir por igual: solo sale cuando los porcentajes han
      // llegado.
      espera: () => page.getByRole("button", { name: t["porcentajes.porIgual"] }),
    },
    {
      nombre: "Tu cuenta",
      ir: async () => {
        // De «Porcentajes» (un formulario, sin barra de pestañas) se vuelve a
        // «Miembros» con el botón de «Volver», y de ahí, a la pestaña.
        await page.getByRole("button", { name: t["comun.volver"] }).click();
        await expect(page.getByRole("heading", { name: t["editar.titulo"] })).toBeVisible();
        await page.getByRole("button", { name: t["comun.volver"] }).click();
        await expect(page.getByRole("heading", { name: t["miembros.titulo"] })).toBeVisible();
        await pestanas.getByRole("link", { name: t["pestanas.cuenta"] }).click();
      },
      espera: () => page.getByRole("heading", { name: t["cuenta.titulo"] }),
    },
    {
      nombre: "Gastos (vacío)",
      ir: async () => {
        await pestanas.getByRole("link", { name: t["pestanas.gastos"] }).click();
      },
      espera: () => page.getByRole("heading", { name: t["gastos.vacio.titulo"] }),
    },
    {
      nombre: "Nuevo gasto",
      ir: async () => {
        await page.getByRole("link", { name: t["gastos.nuevo"] }).click();
      },
      // El campo del nombre: el formulario solo se pinta cuando los datos de
      // la casa han llegado.
      espera: () => page.getByLabel(t["gastos.nuevo.nombre"]),
    },
    {
      nombre: "Este mes",
      ir: async () => {
        // De «Nuevo gasto» (un formulario, sin barra de pestañas) se vuelve a
        // «Gastos» con el botón de «Volver», y de ahí, a la pestaña.
        await page.getByRole("button", { name: t["comun.volver"] }).click();
        await expect(page.getByRole("heading", { name: t["gastos.vacio.titulo"] })).toBeVisible();
        await pestanas.getByRole("link", { name: t["pestanas.pagos"] }).click();
      },
      // El botón de las reservas: solo sale cuando el mes ha llegado.
      espera: () => page.getByRole("button", { name: t["reservas.boton"] }),
    },
    {
      nombre: "Reservas del bote",
      ir: async () => {
        await page.getByRole("button", { name: t["reservas.boton"] }).click();
      },
      // El botón de la reserva nueva: solo sale cuando las reservas han
      // llegado.
      espera: () => page.getByRole("button", { name: t["reservas.nueva"] }),
    },
  ];

  for (const [indice, condicion] of CONDICIONES.entries()) {
    // El ancho de la ventana: 320 px o el de un móvil normal.
    await page.setViewportSize({ width: condicion.ancho ?? 390, height: 720 });

    // Cada condición empieza en el mismo punto: la app se borra y se vuelve a
    // crear la cuenta y la casa (así el recorrido es el mismo en cada una).
    if (indice > 0) await borrarTodo(page, t, pestanas);

    // La primera pantalla: al abrir la app, todavía sin cuenta.
    await comprobarEn(page, t, condicion, pantallas[0], false);

    // La cuenta se crea pulsando (el camino de siempre). A partir de aquí, al
    // recargar, la app pide la contraseña.
    await crearCuenta(page, t, false);

    // Y las demás pantallas, una por una.
    for (const pantalla of pantallas.slice(1)) {
      await comprobarEn(page, t, condicion, pantalla, true);
    }
  }

  sinErrores(errores);
});

/**
 * Comprueba una pantalla con una condición: se llega a ella pulsando, se
 * recarga (así el CSS de la condición anterior no se queda), se aplica el CSS
 * de la condición y se comprueba.
 *
 * Con la cuenta ya creada, al recargar la app pide la contraseña: la clave de
 * persona sale de ella y no se guarda en el dispositivo.
 */
async function comprobarEn(
  page: Page,
  t: Textos,
  condicion: { nombre: string; css: string },
  pantalla: Pantalla,
  conCuenta: boolean,
): Promise<void> {
  // Se llega a la pantalla pulsando.
  await pantalla.ir();
  // Y se espera a que esté: algunas pantallas (la de la casa, la de los
  // miembros) cargan sus datos, y recargar antes de tiempo rompe lo que se
  // está haciendo.
  await expect(pantalla.espera()).toBeVisible();

  // La página se recarga: el CSS de la condición anterior no se puede quitar
  // (lo que se añade con `addStyleTag` se queda), así que la condición se
  // aplica siempre a una página recién cargada.
  await page.reload();
  if (conCuenta) await desbloquear(page, t);

  // La pantalla sigue ahí (después de recargar, la app la vuelve a pintar).
  await expect(pantalla.espera()).toBeVisible();

  // Y se comprueba con la condición puesta.
  const estilo = condicion.css === "" ? null : await page.addStyleTag({ content: condicion.css });
  await comprobar(page, `${pantalla.nombre} (${condicion.nombre})`);

  // El CSS se quita: el paso siguiente (pulsar) va con la app de siempre.
  if (estilo !== null) await estilo.evaluate((el) => el.parentNode?.removeChild(el));
}

/**
 * Las tres comprobaciones del estrés visual, en la pantalla que se ve:
 *
 *   - el desplazamiento horizontal: el `scrollWidth` del documento contra su
 *     `clientWidth` (lo que se sale del ancho de la ventana);
 *   - el texto cortado: el `scrollHeight` de cada elemento con texto contra su
 *     `clientHeight`, el `scrollWidth` contra su `clientWidth` (un número que
 *     no cabe en su campo está cortado) y lo que se sale de la pantalla;
 *   - y los botones tapados: el `elementFromPoint` en el centro del botón,
 *     que tiene que ser el propio botón.
 *
 * Las tres están en `ayudas.ts` (las necesita también el e2e de alcance).
 *
 * Se mira la pantalla dos veces: desde arriba y desde el final (con el
 * desplazamiento hecho sale lo que estaba debajo del pliegue). Lo que está
 * debajo del pliegue también tiene que estar bien (se lee todo hasta el
 * final).
 */
async function comprobar(page: Page, pantalla: string): Promise<void> {
  // La app mide sus barras de abajo y publica su alto (el contenido lo
  // reserva): hay que esperar a que lo haga, si no se mide con el alto viejo.
  await esperarLayout(page);

  // La pantalla se mira siempre desde arriba: así la comprobación no depende
  // de por dónde se quedó la página al recargarla.
  await page.evaluate(() => window.scrollTo(0, 0));

  await comprobarDesplazamiento(page, pantalla);
  await comprobarTextosCortados(page, pantalla);
  await comprobarBotonesTapados(page, pantalla, true);

  // Se lee hasta el final: lo que estaba debajo del pliegue sale a la vista.
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));

  await comprobarDesplazamiento(page, pantalla);
  await comprobarTextosCortados(page, pantalla);
  await comprobarBotonesTapados(page, pantalla, false);
}

/**
 * Borra todo lo de la app en este dispositivo (el botón de «Tu cuenta»): la
 * cuenta y las casas. Así la siguiente condición empieza en el mismo punto que
 * esta (la app, sin cuenta).
 */
async function borrarTodo(
  page: Page,
  t: Textos,
  pestanas: Locator,
): Promise<void> {
  await pestanas.getByRole("link", { name: t["pestanas.cuenta"] }).click();
  await page.getByRole("button", { name: t["cuenta.borrar"] }).click();
  await page.getByRole("button", { name: t["cuenta.borrar.confirmar"], exact: true }).click();
  // La app se recarga sola y vuelve al principio.
  await expect(page.getByRole("heading", { name: t["registro.titulo"] })).toBeVisible({
    timeout: 30_000,
  });
  // El dispositivo está como nuevo, así que el aviso de cookies vuelve a
  // salir: se cierra (si no, tapa los botones de abajo).
  await cerrarAvisoCookies(page, t);
}

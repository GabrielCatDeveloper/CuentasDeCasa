// El recorrido de UI2.6: la pestaña «Pagos» con el mes de la casa (el mes en
// curso, sus tres cifras y sus tres secciones), las flechas para cambiar de
// mes y, sin casa, el estado vacío de «Mis casas». axe en cada pantalla y
// ningún error en la consola.
import { expect, type Page, test } from "@playwright/test";
import {
  crearCasa,
  crearCuenta,
  idDeQuienMira,
  revisar,
  sinErrores,
  textos,
  type Textos,
  vigilar,
} from "./ayudas.ts";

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
  await page.getByRole("button", { name: t["gastos.nuevo.añadir"] }).click();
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

  // Se pulsa «Pagado»: sale «¿De dónde ha salido el dinero?».
  await page.getByRole("link", { name: new RegExp(t["pago.pagado"]) }).click();
  await expect(page).toHaveURL(new RegExp(`/#/casa/${id}/cargo/[^/]+/pagar/origen$`));
  await expect(page.getByRole("heading", { name: t["pago.marcar.titulo"].replace("{nombre}", "Luz") }))
    .toBeVisible();
  // Las dos opciones: del bote o de alguien.
  await expect(page.getByRole("radio", { name: t["pago.origen.bote"] })).toBeChecked();
  await expect(page.getByRole("radio", { name: t["pago.origen.alguien"] })).toBeVisible();
  // La tarjeta del bote: lo que hay y lo que queda libre.
  await expect(page.getByText(t["pago.origen.enElBote"], { exact: true })).toBeVisible();
  await expect(page.getByText(t["pago.origen.libre"].replace("{importe}", euros(0, locale)))).toBeVisible();
  await revisar(page, "¿De dónde ha salido el dinero?");

  // El origen se maneja con las flechas: con «Del bote» enfocado, la flecha
  // derecha elige «De alguien».
  const radioBote = page.getByRole("radio", { name: t["pago.origen.bote"] });
  const radioAlguien = page.getByRole("radio", { name: t["pago.origen.alguien"] });
  await radioBote.focus();
  await page.keyboard.press("ArrowRight");
  await expect(radioAlguien).toBeChecked();
  await expect(radioAlguien).toBeFocused();
  // Y la flecha izquierda vuelve al bote (el pago sale del bote).
  await page.keyboard.press("ArrowLeft");
  await expect(radioBote).toBeChecked();
  await expect(radioBote).toBeFocused();

  // Se guarda: el pago sale del bote, con el importe del cargo.
  await page.getByRole("button", { name: t["pago.marcar.confirmar"] }).click();
  await expect(page).toHaveURL(/#\/pagos$/);

  // El cargo sale en «Pagado», con su distintivo (pagado con el bote).
  await expect(page.getByText(t["mes.porPagar"])).toHaveCount(0);
  await expect(page.getByRole("heading", { name: t["mes.pagado"] })).toBeVisible();
  await expect(page.getByText(t["mes.pagado.conBote"])).toBeVisible();
  const filaLuz = page.getByRole("listitem").filter({ hasText: "Luz" });
  await expect(filaLuz.getByText(euros(9000, locale), { exact: true })).toBeVisible();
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

// El recorrido de UI2.11: de dónde sale el dinero de un pago y el pago entre
// varios.

test("un pago entre varios", async ({ page }, info) => {
  const t = textos(info);
  const errores = vigilar(page);
  const locale = String(info.project.use.locale ?? "es-ES");

  await crearCuenta(page, t);
  const id = await crearCasa(page, t);

  // Se crea un gasto (como en UI2.7): de él sale un cargo en el mes.
  await crearGasto(page, t, id, "Luz", "90");

  // El mes: el cargo sale en «Por pagar».
  const pestanas = page.getByRole("navigation", { name: t["pestanas.etiqueta"] });
  await pestanas.getByRole("link", { name: t["pestanas.pagos"] }).click();
  await expect(page).toHaveURL(/#\/pagos$/);
  await page.getByRole("link", { name: /Luz/ }).click();

  // Se pulsa «Pagado»: sale «¿De dónde ha salido el dinero?».
  await page.getByRole("link", { name: new RegExp(t["pago.pagado"]) }).click();
  await expect(page).toHaveURL(new RegExp(`/#/casa/${id}/cargo/[^/]+/pagar/origen$`));
  // Las dos opciones: del bote o de alguien.
  await expect(page.getByRole("radio", { name: t["pago.origen.bote"] })).toBeChecked();
  await expect(page.getByRole("radio", { name: t["pago.origen.alguien"] })).toBeVisible();
  // La tarjeta del bote: lo que hay y lo que queda libre.
  await expect(page.getByText(t["pago.origen.enElBote"], { exact: true })).toBeVisible();
  await expect(page.getByText(t["pago.origen.libre"].replace("{importe}", euros(0, locale)))).toBeVisible();
  await revisar(page, "¿De dónde ha salido el dinero?");

  // Se elige «De alguien» con la flecha: el origen se maneja con las flechas.
  const radioBote = page.getByRole("radio", { name: t["pago.origen.bote"] });
  const radioAlguien = page.getByRole("radio", { name: t["pago.origen.alguien"] });
  await radioBote.focus();
  await page.keyboard.press("ArrowRight");
  await expect(radioAlguien).toBeChecked();
  await expect(radioAlguien).toBeFocused();

  // Se elige «De alguien»: sale «Pagado entre varios».
  await page.getByRole("radio", { name: t["pago.origen.alguien"] }).check();
  await page.getByRole("button", { name: t["pago.marcar.confirmar"] }).click();
  await expect(page).toHaveURL(new RegExp(`/#/casa/${id}/cargo/[^/]+/pagar/entre-varios$`));
  const cargoId = page.url().match(/cargo\/([^/]+)/)?.[1] ?? "";
  await expect(page.getByRole("heading", { name: t["pago.marcar.titulo"].replace("{nombre}", "Luz") }))
    .toBeVisible();
  // Una fila por persona con parte en el cargo: su nombre es la etiqueta de
  // su campo.
  await expect(page.getByLabel("Ana")).toBeVisible();
  // Y abajo, lo que tiene que sumar.
  await expect(
    page.getByText(t["pago.varios.sumando"].replace("{importe}", euros(9000, locale))),
  ).toBeVisible();
  await revisar(page, "Pagado entre varios");

  // Un importe que no cuadra: el botón «Marcar como pagado» está deshabilitado.
  await page.getByLabel("Ana").fill("10");
  await expect(page.getByRole("button", { name: t["pago.marcar.confirmar"] })).toBeDisabled();

  // «A partes iguales»: las partes las dice el núcleo y ya se puede guardar.
  await page.getByRole("button", { name: t["pago.varios.aPartesIguales"] }).click();
  await expect(page.getByLabel("Ana")).toHaveValue(euros(9000, locale));
  await expect(page.getByRole("button", { name: t["pago.marcar.confirmar"] })).toBeEnabled();

  // Se guarda: el pago nace pendiente (lo confirma el tesorero).
  await page.getByRole("button", { name: t["pago.marcar.confirmar"] }).click();
  await expect(page).toHaveURL(/#\/pagos$/);

  // Lo que ha sobrado de lo previsto, a favor de cada uno.
  await page.goto(`/#/casa/${id}/cargo/${cargoId}/pagar/sobra`);
  await expect(page.getByText(t["pago.sobra.aviso"].replace("{importe}", euros(9000, locale))))
    .toBeVisible();
  await expect(page.getByText(t["pago.sobra.final"])).toBeVisible();
  await revisar(page, "Ha sobrado");

  sinErrores(errores);
});

// El recorrido de UI2.12: las reservas del bote (la lista, apartar dinero en
// una reserva nueva y lo que sale de la lista).

test("las reservas del bote", async ({ page }, info) => {
  const t = textos(info);
  const errores = vigilar(page);
  const locale = String(info.project.use.locale ?? "es-ES");

  await crearCuenta(page, t);
  const id = await crearCasa(page, t);

  // El mes: desde aquí se llega a las reservas del bote.
  const pestanas = page.getByRole("navigation", { name: t["pestanas.etiqueta"] });
  await pestanas.getByRole("link", { name: t["pestanas.pagos"] }).click();
  await expect(page).toHaveURL(/#\/pagos$/);
  await page.getByRole("button", { name: t["reservas.boton"], exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/#/casa/${id}/reservas$`));

  // La lista: la tarjeta de lo apartado y de lo que hay en el bote.
  await expect(page.getByText(t["reservas.apartado"], { exact: true })).toBeVisible();
  await expect(
    page.getByText(t["reservas.apartado.de"].replace("{importe}", euros(0, locale))),
  ).toBeVisible();
  await revisar(page, "Reservas");

  // «Nueva reserva»: el nombre, el objetivo y el importe.
  await page.getByRole("button", { name: t["reservas.nueva"], exact: true }).click();
  await expect(page.getByLabel(t["reservas.nombre"], { exact: true })).toBeVisible();
  await expect(page.getByLabel(t["reservas.objetivo"], { exact: true })).toBeVisible();
  await expect(page.getByLabel(t["reservas.importe"], { exact: true })).toBeVisible();
  await revisar(page, "Apartar dinero");

  // Se rellena y se guarda: la reserva se crea y se pasa a apartar en ella.
  await page.getByLabel(t["reservas.nombre"], { exact: true }).fill("IBI");
  await page.getByLabel(t["reservas.objetivo"], { exact: true }).fill("600");
  await page.getByLabel(t["reservas.importe"], { exact: true }).fill("100");
  await page.getByRole("button", { name: t["reservas.apartar.confirmar"] }).click();
  await expect(page).toHaveURL(new RegExp(`/#/casa/${id}/reservas/[^/]+/apartar$`));
  await expect(
    page.getByRole("heading", { name: t["reservas.apartar.titulo"].replace("{nombre}", "IBI") }),
  ).toBeVisible();

  // Se vuelve a la lista: la reserva nueva está (aún no hay nada apartado).
  await page.goto(`/#/casa/${id}/reservas`);
  await expect(page.getByText("IBI", { exact: true })).toBeVisible();
  await expect(
    page.getByText(t["reservas.faltan"].replace("{importe}", euros(60000, locale))),
  ).toBeVisible();
  await revisar(page, "Reservas (con una reserva)");

  sinErrores(errores);
});

// El recorrido de UI2.15: el plan de pagos de una persona (la fila en la ficha
// de un miembro y la pantalla del plan).

test("el plan de pagos de una persona", async ({ page }, info) => {
  const t = textos(info);
  const errores = vigilar(page);

  await crearCuenta(page, t);
  const id = await crearCasa(page, t);

  // La ficha de Ana (la única de la casa): su fila en «Miembros» ya no lleva
  // a la ficha (lleva a «Mi rol»), así que se llega por su ruta (con el id
  // que sale de su fila en «Saldos»).
  const userId = await idDeQuienMira(page, t, id);
  await page.goto(`/#/casa/${id}/miembro/${userId}`);
  await expect(page).toHaveURL(new RegExp(`/#/casa/${id}/miembro/[^/]+$`));

  // La fila del plan de pagos: sin plan todavía.
  const filaPlan = page.getByRole("link", { name: new RegExp(t["plan.titulo"]) });
  await expect(filaPlan).toBeVisible();
  await expect(filaPlan).toContainText(t["plan.sinPlan"]);
  await revisar(page, "Miembro");

  // Se pulsa la fila: la pantalla del plan de pagos.
  await filaPlan.click();
  await expect(page).toHaveURL(new RegExp(`/#/casa/${id}/miembro/[^/]+/plan$`));

  // La casa está vacía: Ana no tiene nada por poner, así que la pantalla no se
  // pinta (no hay nada que repartir en plazos).
  await expect(
    page.getByRole("heading", { name: t["plan.titulo.de"].replace("{nombre}", "Ana") }),
  ).toBeVisible();
  await expect(page.getByLabel(t["plan.importe"])).toHaveCount(0);
  await revisar(page, "Plan de pagos");

  // Al volver a la ficha, la fila sigue ahí y no hay ningún error.
  await page.getByRole("button", { name: t["comun.volver"] }).click();
  await expect(page).toHaveURL(new RegExp(`/#/casa/${id}/miembro/[^/]+$`));
  await expect(page.getByRole("link", { name: new RegExp(t["plan.titulo"]) })).toBeVisible();

  sinErrores(errores);
});

// El recorrido de UI2.16: el aviso de «Te han añadido» (la casa en la que te
// han añadido y el de quien la creó).

test("el aviso de que te han anadido", async ({ page }, info) => {
  const t = textos(info);
  const errores = vigilar(page);

  await crearCuenta(page, t);
  const id = await crearCasa(page, t);

  // La pantalla del aviso: se entra por su ruta.
  await page.goto(`/#/te-han-anadido/${id}`);
  await expect(page).toHaveURL(new RegExp(`/#/te-han-anadido/${id}$`));

  // El aviso: el nombre de la casa y el de su admin (quien la creó). En local
  // el núcleo no sabe el nombre de quien crea la casa (la persona no lo firma
  // en la casa), así que el del admin llega vacío y sale «Sin nombre».
  const aviso = t["teHanAnadido.aviso"]
    .replace("{nombre}", t["comun.sinNombre"])
    .replace("{casa}", "Piso de la playa");
  await expect(page.getByText(aviso)).toBeVisible();
  // La casa tiene admin (quien la creó): el aviso no es el de «sin admin».
  await expect(
    page.getByText(t["teHanAnadido.aviso.sinAdmin"].replace("{casa}", "Piso de la playa")),
  ).toHaveCount(0);

  // La fila de la casa: su nombre, cuántas personas son y el distintivo de rol.
  const fila = page.getByRole("link", { name: /Piso de la playa/ });
  await expect(fila).toBeVisible();
  await expect(fila.getByText(t["casas.personas.one"].replace("{n}", "1"))).toBeVisible();
  await expect(fila.getByText(t["rol.member"], { exact: true })).toBeVisible();
  await revisar(page, "Te han añadido");

  // Se pulsa la fila: se llega a la casa.
  await fila.click();
  await expect(page).toHaveURL(new RegExp(`/#/casa/${id}$`));

  sinErrores(errores);
});

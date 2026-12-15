// El recorrido de UI2.5: la pestaña «Gastos» con los gastos de la casa, su
// filtro por tipo y el estado vacío (y, sin casa, el estado vacío de «Mis
// casas»). axe en cada pantalla y ningún error en la consola.
import { expect, test } from "@playwright/test";
import { crearCasa, crearCuenta, revisar, sinErrores, textos, vigilar } from "./ayudas.ts";

test("las pestañas de gastos y de pagos", async ({ page }, info) => {
  const t = textos(info);
  const errores = vigilar(page);

  await crearCuenta(page, t);
  await crearCasa(page, t);

  // Las pestañas de abajo: se entra en «Gastos» pulsando la pestaña.
  const pestanas = page.getByRole("navigation", { name: t["pestanas.etiqueta"] });
  await pestanas.getByRole("link", { name: t["pestanas.gastos"] }).click();
  await expect(page).toHaveURL(/#\/gastos$/);

  // La casa todavía no tiene gastos: el estado vacío.
  await expect(page.getByRole("heading", { name: t["gastos.vacio.titulo"] })).toBeVisible();
  await expect(page.getByText(t["gastos.vacio.texto"])).toBeVisible();
  await revisar(page, "Gastos (vacío)");

  // El filtro: el control segmentado con sus cuatro tipos de gasto (un grupo
  // de radios).
  await expect(page.getByRole("radiogroup", { name: t["gastos.filtro"] })).toBeVisible();
  const radioTodos = page.getByRole("radio", { name: t["gastos.filtro.todos"] });
  const radioFijos = page.getByRole("radio", { name: t["gastos.filtro.fijos"] });
  await expect(radioTodos).toBeChecked();
  await expect(page.getByRole("radio", { name: t["gastos.filtro.variables"] })).toBeVisible();
  await expect(page.getByRole("radio", { name: t["gastos.filtro.puntuales"] })).toBeVisible();
  // El filtro se maneja con las flechas: con «Todos» enfocado, la flecha
  // derecha elige «Fijos» y el foco va con ella.
  await radioTodos.focus();
  await page.keyboard.press("ArrowRight");
  await expect(radioFijos).toBeChecked();
  await expect(radioFijos).toBeFocused();
  await revisar(page, "Gastos (filtro)");

  // Sin casa: el estado vacío de «Mis casas».
  await page.evaluate(() => localStorage.removeItem("cuentasdecasa.casa"));
  await pestanas.getByRole("link", { name: t["pestanas.inicio"] }).click();
  await pestanas.getByRole("link", { name: t["pestanas.gastos"] }).click();
  await expect(page).toHaveURL(/#\/gastos$/);
  await expect(page.getByRole("heading", { name: t["casas.vacio.titulo"] })).toBeVisible();
  await expect(page.getByText(t["casas.vacio.texto"])).toBeVisible();
  await expect(page.getByRole("link", { name: t["casas.crear"] })).toBeVisible();
  await revisar(page, "Gastos (sin casa)");

  sinErrores(errores);
});

// El recorrido de UI2.7: la pantalla de «Nuevo gasto» con sus tres versiones
// (fijo, variable y puntual) y la fila de «Responsables y reparto».

/** El importe, tal y como lo escribe la app en el idioma de la pasada. */
function euros(centimos: number, locale: string): string {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "EUR",
    useGrouping: "always",
  }).format(centimos / 100).replace(/[\u00A0\u202F]/g, " ");
}

test("se crea un gasto fijo", async ({ page }, info) => {
  const t = textos(info);
  const errores = vigilar(page);
  const locale = String(info.project.use.locale ?? "es-ES");

  await crearCuenta(page, t);
  const id = await crearCasa(page, t);

  // Desde la lista de gastos, «Nuevo gasto» lleva al formulario.
  await page.goto(`/#/casa/${id}/gastos`);
  await page.getByRole("link", { name: t["gastos.nuevo"] }).first().click();
  await expect(page).toHaveURL(new RegExp(`/#/casa/${id}/gasto/nuevo$`));
  await expect(page.getByRole("heading", { name: t["gastos.nuevo.titulo"] })).toBeVisible();
  // El tipo de arriba: por defecto, el gasto es fijo.
  const radioFijo = page.getByRole("radio", { name: t["gastos.nuevo.tipo.fijo"] });
  const radioVariable = page.getByRole("radio", { name: t["gastos.nuevo.tipo.variable"] });
  await expect(radioFijo).toBeChecked();
  // El tipo se maneja con las flechas: con «Fijo» enfocado, la flecha derecha
  // elige «Variable» y el foco va con ella.
  await radioFijo.focus();
  await page.keyboard.press("ArrowRight");
  await expect(radioVariable).toBeChecked();
  await expect(radioVariable).toBeFocused();
  // Y la flecha izquierda vuelve al fijo (el del gasto que se crea aquí).
  await page.keyboard.press("ArrowLeft");
  await expect(radioFijo).toBeChecked();
  await expect(radioFijo).toBeFocused();
  await revisar(page, "Nuevo gasto");

  // Se escribe el nombre y el importe, y se elige «Cada año».
  await page.getByLabel(t["gastos.nuevo.nombre"]).fill("IBI");
  await page.getByLabel(t["gastos.nuevo.importe"]).fill("600");
  await page.getByRole("button", { name: t["gastos.nuevo.cadaCuanto"] }).click();
  await page.getByRole("option", { name: t["gastos.frecuencia.yearly"] }).click();
  await revisar(page, "Nuevo gasto (fijo)");

  // Se guarda: se vuelve a la lista y el gasto sale con su importe.
  await page.getByRole("button", { name: t["gastos.nuevo.añadir"] }).click();
  await expect(page).toHaveURL(new RegExp(`/#/casa/${id}/gastos$`));
  await expect(page.getByText("IBI")).toBeVisible();
  await expect(page.getByText(euros(60000, locale), { exact: true })).toBeVisible();
  await revisar(page, "Gastos");

  // Un variable: el tipo de arriba decide los campos que salen.
  await page.getByRole("link", { name: t["gastos.nuevo"] }).first().click();
  await page.getByRole("radio", { name: t["gastos.nuevo.tipo.variable"] }).check();
  await expect(page.getByText(t["gastos.nuevo.rango"])).toBeVisible();
  await expect(page.getByLabel(t["gastos.nuevo.hasta"])).toBeVisible();
  await expect(page.getByLabel(t["gastos.nuevo.preve"])).toBeVisible();
  await expect(page.getByText(t["gastos.nuevo.preve.ayuda"])).toBeVisible();

  // Con el rango malo, no se guarda: el error sale debajo de su campo.
  await page.getByLabel(t["gastos.nuevo.nombre"]).fill("Luz");
  await page.getByLabel(t["gastos.nuevo.importe"]).fill("80");
  await page.getByLabel(t["gastos.nuevo.desde"]).first().fill("90");
  await page.getByLabel(t["gastos.nuevo.hasta"]).fill("60");
  await page.getByRole("button", { name: t["gastos.nuevo.añadir"] }).click();
  await expect(page.getByText(t["gastos.nuevo.rango.falta"])).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`/#/casa/${id}/gasto/nuevo$`));

  // Con el rango bueno, el previsto es el máximo del rango (con margen).
  await page.getByLabel(t["gastos.nuevo.desde"]).first().fill("60");
  await page.getByLabel(t["gastos.nuevo.hasta"]).fill("90");
  await expect(page.getByLabel(t["gastos.nuevo.preve"])).toHaveValue(euros(9000, locale));

  // Un «Se prevé» que no se entiende no se guarda: el error sale debajo de su
  // campo y la pantalla se queda aquí.
  await page.getByLabel(t["gastos.nuevo.preve"]).fill("95,500");
  await page.getByRole("button", { name: t["gastos.nuevo.añadir"] }).click();
  await expect(page.getByText(t["gastos.nuevo.importe.falta"])).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`/#/casa/${id}/gasto/nuevo$`));

  // Con el previsto bueno, sí: el variable sale en la lista. Lo que se prevé es el
  // máximo del rango (con margen), no el importe.
  await page.getByLabel(t["gastos.nuevo.preve"]).fill("90");
  await page.getByRole("button", { name: t["gastos.nuevo.añadir"] }).click();
  await expect(page).toHaveURL(new RegExp(`/#/casa/${id}/gastos$`));
  await expect(page.getByText("Luz")).toBeVisible();
  await expect(page.getByText(euros(9000, locale), { exact: true })).toBeVisible();
  await revisar(page, "Gastos (con variable)");

  // El puntual: pregunta «¿cuándo?» y avisa de que solo ocurre una vez. No se
  // repite, así que no tiene desplegable de frecuencia.
  await page.getByRole("link", { name: t["gastos.nuevo"] }).first().click();
  await page.getByRole("radio", { name: t["gastos.nuevo.tipo.puntual"] }).check();
  await expect(page.getByLabel(t["gastos.nuevo.cuando"])).toBeVisible();
  await expect(page.getByText(t["gastos.nuevo.unaVez"])).toBeVisible();
  await expect(page.getByRole("button", { name: t["gastos.nuevo.cadaCuanto"] })).toHaveCount(0);
  await revisar(page, "Nuevo gasto (puntual)");

  // Se vuelve a la lista: el filtro segmentado deja salir solo un tipo de
  // gasto (el fijo «IBI» y el variable «Luz»).
  await page.getByRole("button", { name: t["comun.volver"] }).click();
  await expect(page).toHaveURL(new RegExp(`/#/casa/${id}/gastos$`));
  await expect(page.getByText("IBI")).toBeVisible();
  await expect(page.getByText("Luz")).toBeVisible();
  await page.getByRole("radio", { name: t["gastos.filtro.fijos"] }).check();
  await expect(page.getByText("IBI")).toBeVisible();
  await expect(page.getByText("Luz")).toHaveCount(0);
  await page.getByRole("radio", { name: t["gastos.filtro.todos"] }).check();
  await expect(page.getByText("Luz")).toBeVisible();
  await revisar(page, "Gastos (filtrado)");

  sinErrores(errores);
});

// El recorrido de UI2.8: los responsables de un gasto (la pantalla de
// «Responsables y reparto», el gasto que ya cuenta y lo que ve quien lo tiene
// pendiente de aceptar).

test("se eligen los responsables de un gasto", async ({ page }, info) => {
  const t = textos(info);
  const errores = vigilar(page);
  const locale = String(info.project.use.locale ?? "es-ES");

  await crearCuenta(page, t);
  const id = await crearCasa(page, t);

  // Desde la lista de gastos, «Nuevo gasto» lleva al formulario.
  await page.goto(`/#/casa/${id}/gastos`);
  await page.getByRole("link", { name: t["gastos.nuevo"] }).first().click();
  await expect(page).toHaveURL(new RegExp(`/#/casa/${id}/gasto/nuevo$`));

  // La fila de «Responsables y reparto» lleva a su pantalla: el interruptor de
  // «Todos los que participan», las filas de las personas y las dos opciones de
  // reparto.
  await page.getByRole("link", { name: t["gastos.nuevo.reparto"] }).click();
  await expect(page).toHaveURL(new RegExp(`/#/casa/${id}/gasto/nuevo/reparto$`));
  await expect(page.getByRole("heading", { name: t["gastos.nuevo.reparto"] })).toBeVisible();
  await expect(page.getByText(t["responsables.explicacion"])).toBeVisible();
  const interruptor = page.getByRole("switch", { name: t["responsables.todos"] });
  await expect(interruptor).toBeChecked();
  await expect(page.getByRole("radio", { name: t["reparto.shares.opcion"] })).toBeChecked();
  await expect(page.getByRole("radio", { name: t["reparto.income.opcion"] })).toBeVisible();
  await revisar(page, "Responsables y reparto");

  // Se apaga el interruptor: las personas salen con casilla y se elige quién
  // responde del gasto.
  await interruptor.click();
  await expect(interruptor).not.toBeChecked();
  // La casilla se marca con el teclado: el icono del check tapa el centro del
  // cuadrado y el ratón no llegaría al campo.
  const casilla = page.getByRole("checkbox", { name: "Ana" });
  await casilla.focus();
  await page.keyboard.press("Space");
  await expect(casilla).toBeChecked();
  await revisar(page, "Responsables y reparto (con casilla)");

  // Se guarda: se vuelve al formulario de «Nuevo gasto» y el detalle de la fila
  // ya no dice «Todos».
  await page.getByRole("button", { name: t["comun.guardar"] }).click();
  await expect(page).toHaveURL(new RegExp(`/#/casa/${id}/gasto/nuevo$`));
  await expect(page.getByRole("link", { name: t["gastos.nuevo.reparto"] })).not.toContainText(
    t["gastos.nuevo.reparto.todos"],
  );

  // Se guarda el gasto: sale en la lista, con el distintivo de quien tiene que
  // aceptarlo.
  await page.getByLabel(t["gastos.nuevo.nombre"]).fill("Netflix");
  await page.getByLabel(t["gastos.nuevo.importe"]).fill("12,99");
  await page.getByRole("button", { name: t["gastos.nuevo.añadir"] }).click();
  await expect(page).toHaveURL(new RegExp(`/#/casa/${id}/gastos$`));
  await expect(page.getByText(t["gastos.pendiente"].replace("{nombre}", "Ana"))).toBeVisible();
  await revisar(page, "Gastos (con responsable)");

  // Se entra en el gasto (pulsando su fila): el resumen, la sección
  // «Responsables» y los distintivos.
  await page.getByRole("link", { name: /Netflix/ }).click();
  await expect(page).toHaveURL(new RegExp(`/#/casa/${id}/gasto/[^/]+$`));
  await expect(page.getByRole("heading", { name: "Netflix" })).toBeVisible();
  await expect(page.getByText(t["responsables.seccion"])).toBeVisible();
  await expect(page.getByText(t["responsables.porAceptar"])).toBeVisible();
  await expect(
    page.getByText(t["responsables.aviso"].replace("{nombre}", "Ana")),
  ).toBeVisible();
  await revisar(page, "Gasto por aceptar");

  // La pantalla de «Te toca aceptar» (la ve quien lo tiene pendiente): el aviso,
  // lo que le tocaría y los dos botones.
  const expenseId = page.url().split("/gasto/")[1];
  await page.goto(`/#/casa/${id}/gasto/${expenseId}/aceptar`);
  await expect(page.getByRole("heading", { name: t["responsables.titulo"] })).toBeVisible();
  await expect(
    page.getByText(t["responsables.teToca"].replace("{gasto}", "Netflix")),
  ).toBeVisible();
  await expect(page.getByText(t["responsables.teToca.importe"])).toBeVisible();
  await expect(page.getByText(euros(1299, locale), { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: t["responsables.aceptar"] })).toBeVisible();
  await revisar(page, "Te toca aceptar");

  // El diálogo de rechazar: sale con su mensaje y con Escape se cierra.
  await page.getByRole("button", { name: t["responsables.rechazar"] }).click();
  await expect(page.getByText(t["responsables.rechazar.mensaje"])).toBeVisible();
  await revisar(page, "Rechazar el gasto");
  await page.keyboard.press("Escape");
  await expect(page.getByText(t["responsables.rechazar.mensaje"])).toBeHidden();

  sinErrores(errores);
});

// El recorrido de UI2.9: cambiar un gasto (su detalle, su edición y el
// diálogo de dejarlo).

/** El mes en curso, tal y como lo pone la app («diciembre de 2026»). */
function mesEnCurso(locale: string): string {
  return new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" })
    .format(new Date())
    .toLocaleLowerCase();
}

test("se cambia un gasto", async ({ page }, info) => {
  const t = textos(info);
  const errores = vigilar(page);
  const locale = String(info.project.use.locale ?? "es-ES");

  await crearCuenta(page, t);
  const id = await crearCasa(page, t);

  // Se crea un gasto fijo (como en UI2.7).
  await page.goto(`/#/casa/${id}/gastos`);
  await page.getByRole("link", { name: t["gastos.nuevo"] }).first().click();
  await page.getByLabel(t["gastos.nuevo.nombre"]).fill("Jabón");
  await page.getByLabel(t["gastos.nuevo.importe"]).fill("3");
  await page.getByRole("button", { name: t["gastos.nuevo.añadir"] }).click();
  await expect(page).toHaveURL(new RegExp(`/#/casa/${id}/gastos$`));

  // Se pulsa su fila: sale el detalle del gasto (el resumen, los responsables
  // y los meses).
  await page.getByRole("link", { name: /Jabón/ }).click();
  await expect(page).toHaveURL(new RegExp(`/#/casa/${id}/gasto/[^/]+$`));
  await expect(page.getByRole("heading", { name: "Jabón" })).toBeVisible();
  await expect(
    page.getByText(
      `${euros(300, locale)} · ${t["gastos.frecuencia.monthly"]} · ${t["gastos.nuevo.tipo.fijo"]}`,
    ),
  ).toBeVisible();
  await expect(page.getByText(t["gasto.seccion.responsables"])).toBeVisible();
  await expect(page.getByText(t["gasto.seccion.meses"])).toBeVisible();
  await expect(page.getByText(mesEnCurso(locale))).toBeVisible();
  await revisar(page, "Gasto");

  // Se pulsa «Editar»: sale el formulario con el aviso de arriba (lo que va a
  // cambiar).
  await page.getByRole("button", { name: t["gasto.editar"] }).click();
  await expect(page).toHaveURL(new RegExp(`/#/casa/${id}/gasto/[^/]+/editar$`));
  await expect(page.getByText(t["gasto.editar.aviso.soloPagado"])).toBeVisible();
  await revisar(page, "Editar gasto");

  // Se cambia el importe: el aviso dice lo que va a cambiar.
  await page.getByLabel(t["gastos.nuevo.importe"]).fill("4,50");
  await expect(
    page.getByText(
      t["gasto.editar.aviso"]
        .replace("{mes}", mesEnCurso(locale))
        .replace("{importe}", euros(450, locale)),
    ),
  ).toBeVisible();

  // Se guarda: se vuelve al detalle y el importe ha cambiado.
  await page.getByRole("button", { name: t["comun.guardar"] }).click();
  await expect(page).toHaveURL(new RegExp(`/#/casa/${id}/gasto/[^/]+$`));
  await expect(
    page.getByText(
      `${euros(450, locale)} · ${t["gastos.frecuencia.monthly"]} · ${t["gastos.nuevo.tipo.fijo"]}`,
    ),
  ).toBeVisible();
  await revisar(page, "Gasto (cambiado)");

  // Se pulsa «Dejar el gasto»: sale el diálogo con su mensaje; se cancela y el
  // gasto sigue ahí.
  await page.getByRole("button", { name: t["gasto.dejar"] }).click();
  await expect(page.getByText(t["gasto.dejar.mensaje"])).toBeVisible();
  await revisar(page, "Dejar el gasto");
  await page.getByRole("button", { name: t["comun.cancelar"] }).click();
  await expect(page.getByText(t["gasto.dejar.mensaje"])).toBeHidden();

  // Se vuelve a abrir y se deja: se vuelve a la lista y el gasto ya no sale
  // (está inactivo).
  await page.getByRole("button", { name: t["gasto.dejar"] }).click();
  await page.getByRole("button", { name: t["gasto.dejar.confirmar"] }).click();
  await expect(page).toHaveURL(new RegExp(`/#/casa/${id}/gastos$`));
  await expect(page.getByText("Jabón")).toHaveCount(0);
  await revisar(page, "Gastos (sin el gasto dejado)");

  sinErrores(errores);
});

// El recorrido de UI2.13: corregir el nombre de algo ya pagado (el formulario
// y lo que ve quien pidió la corrección). Lo que ve la otra persona de la casa
// (que aprueba o rechaza) es de UI4: aquí no se comprueba.

test("se corrige el nombre de lo pagado", async ({ page }, info) => {
  const t = textos(info);
  const errores = vigilar(page);

  await crearCuenta(page, t);
  const id = await crearCasa(page, t);

  // Se crea un gasto (como en UI2.7): de él sale un cargo en el mes.
  await page.goto(`/#/casa/${id}/gastos`);
  await page.getByRole("link", { name: t["gastos.nuevo"] }).first().click();
  await page.getByLabel(t["gastos.nuevo.nombre"]).fill("Jabón");
  await page.getByLabel(t["gastos.nuevo.importe"]).fill("3");
  await page.getByRole("button", { name: t["gastos.nuevo.añadir"] }).click();
  await expect(page).toHaveURL(new RegExp(`/#/casa/${id}/gastos$`));

  // Se le paga un mes (desde el mes, como en UI2.10).
  const pestanas = page.getByRole("navigation", { name: t["pestanas.etiqueta"] });
  await pestanas.getByRole("link", { name: t["pestanas.pagos"] }).click();
  await page.getByRole("link", { name: /Jabón/ }).click();
  await page.getByRole("link", { name: new RegExp(t["pago.pagado"]) }).click();
  await expect(page).toHaveURL(new RegExp(`/#/casa/${id}/cargo/[^/]+/pagar/origen$`));
  await page.getByRole("button", { name: t["pago.marcar.confirmar"] }).click();
  await expect(page).toHaveURL(/#\/pagos$/);

  // Se entra en el gasto y se pulsa «Editar»: el interruptor de «Corregirlo
  // también en lo pagado» está.
  await page.goto(`/#/casa/${id}/gastos`);
  await page.getByRole("link", { name: /Jabón/ }).click();
  await expect(page).toHaveURL(new RegExp(`/#/casa/${id}/gasto/[^/]+$`));
  await page.getByRole("button", { name: t["gasto.editar"] }).click();
  await expect(page).toHaveURL(new RegExp(`/#/casa/${id}/gasto/[^/]+/editar$`));
  const interruptor = page.getByRole("switch", { name: t["corregir.nombre.enLoPagado"] });
  await expect(interruptor).toBeVisible();

  // Se pulsa el interruptor: se llega a «Corregir el nombre», con el aviso de
  // los meses ya pagados.
  await interruptor.click();
  await expect(page).toHaveURL(new RegExp(`/#/casa/${id}/gasto/[^/]+/corregir-nombre$`));
  // El aviso es lo que dice que se ha llegado a la pantalla nueva (las dos
  // tienen el mismo título).
  const aviso = page.getByText(
    t["corregir.nombre.aviso"].replace("{nombre}", "Jabón").replace("{n}", "1"),
  );
  await expect(aviso).toBeVisible();
  await revisar(page, "Corregir el nombre");

  // Se escribe el nombre nuevo y se guarda: se llega a «Corrección pendiente»,
  // con el distintivo y el texto de lo que falta por aprobar.
  await page.getByLabel(t["corregir.nombre"]).fill("Jabón de manos");
  await page.getByRole("button", { name: t["comun.guardar"] }).click();
  await expect(page).toHaveURL(new RegExp(`/#/casa/${id}/gasto/[^/]+/corregir-nombre/pendiente$`));
  // El gasto ya se llama como se pidió, pero los meses pagados siguen con el
  // nombre viejo.
  await expect(page.getByRole("heading", { name: "Jabón de manos" })).toBeVisible();
  await expect(page.getByText(t["corregir.pendiente.titulo"])).toBeVisible();
  await expect(
    page.getByText(t["corregir.pendiente.texto"].replace("{nombre}", "Jabón")),
  ).toBeVisible();
  await revisar(page, "Corrección pendiente");

  sinErrores(errores);
});

// El recorrido de UI2.14: el precio sugerido (la pantalla del gasto que ha
// subido de precio, con el aviso de lo que costó la última vez y el botón para
// ponerlo).
//
// En local el núcleo no sugiere ningún precio (`suggestedAmountCents` siempre es
// `null`), así que el aviso y el botón no salen: lo que se ve es el detalle del
// gasto, el mismo de la pantalla «Gasto».

test("el precio sugerido", async ({ page }, info) => {
  const t = textos(info);
  const errores = vigilar(page);

  await crearCuenta(page, t);
  const id = await crearCasa(page, t);

  // Se crea un gasto (como en UI2.7).
  await page.goto(`/#/casa/${id}/gastos`);
  await page.getByRole("link", { name: t["gastos.nuevo"] }).first().click();
  await page.getByLabel(t["gastos.nuevo.nombre"]).fill("Jabón");
  await page.getByLabel(t["gastos.nuevo.importe"]).fill("3");
  await page.getByRole("button", { name: t["gastos.nuevo.añadir"] }).click();
  await expect(page).toHaveURL(new RegExp(`/#/casa/${id}/gastos$`));

  // Se entra en el gasto y se llega a «Precio sugerido» (su ruta).
  await page.getByRole("link", { name: /Jabón/ }).click();
  await expect(page).toHaveURL(new RegExp(`/#/casa/${id}/gasto/[^/]+$`));
  const expenseId = page.url().split("/gasto/")[1];
  await page.goto(`/#/casa/${id}/gasto/${expenseId}/precio-sugerido`);
  await expect(page).toHaveURL(new RegExp(`/#/casa/${id}/gasto/[^/]+/precio-sugerido$`));

  // Se ve el detalle del gasto (el resumen, los responsables y los meses).
  await expect(page.getByRole("heading", { name: "Jabón" })).toBeVisible();
  await expect(page.getByText(t["gasto.seccion.responsables"])).toBeVisible();
  await expect(page.getByText(t["gasto.seccion.meses"])).toBeVisible();

  // Como en local el núcleo no sugiere ningún precio, no hay aviso ni botón de
  // «Poner …».
  const aviso = new RegExp(t["precio.sugerido.aviso"].replace("{importe}", ".+"));
  await expect(page.getByText(aviso)).toHaveCount(0);
  const boton = new RegExp(t["precio.sugerido.poner"].replace("{importe}", ".+"));
  await expect(page.getByRole("button", { name: boton })).toHaveCount(0);
  await revisar(page, "Precio sugerido");

  sinErrores(errores);
});

/* =============================================================================
 * CuentasDeCasa — generador del prototipo en OpenPencil
 * 64-precio-sugerido.js — la pantalla del precio sugerido: el gasto que ha
 * subido de precio, con la propuesta de poner el que cuesta de verdad.
 *
 * Es una pantalla nueva, no una copia de «Gasto» (de D6): la épica habla de
 * otro gasto, el «Saco de los gatos», y le pone un aviso arriba con el
 * precio que cuesta de verdad y el botón para ponerlo.
 * ========================================================================== */

/* ---------- los contenidos ---------- */

/**
 * «Precio sugerido»: el aviso con lo que costó la última vez, el botón para
 * poner ese importe y el gasto de siempre debajo.
 *
 * El aviso va lo primero y el botón justo debajo: así se ve qué va a cambiar
 * antes de ver nada más (es el mismo criterio que usa «Editar gasto»). Los
 * importes del reparto y de los meses son los de «Gasto»: la épica no da
 * otros y no se inventan.
 *
 * @returns {object} el componente «Contenido · Precio sugerido»
 */
function contenidoPrecioSugerido() {
  return contenido('Contenido · Precio sugerido', ANCHO_FORMULARIO, (c) => {
    avisoEn(
      c,
      'Aviso · Información',
      'Información',
      'La última vez costó 16,00 € por mes. ¿Lo cambias?',
    );
    botonEn(c, 'Botón · Poner 16,00 €', 'Primario', 'Poner 16,00 €')
      .layoutSizingHorizontal = 'FILL';
    parrafo(c, 'Texto · Resumen', '3,00 € · Cada mes · Variable', 'Cuerpo/Fuerte', {
      width: ANCHO_FORMULARIO,
    });
    parrafo(c, 'Texto · Sección', 'Responsables', 'Título/Sección', {
      width: ANCHO_FORMULARIO,
    });
    /* Los tres de «Piso Gràcia», a partes iguales: 3,00 € entre tres. */
    const ana = filaDeResponsableEn(c, 'Fila · Ana', 'Ana', '1,00 €');
    inicialesEn(ana, 'A');
    const bea = filaDeResponsableEn(c, 'Fila · Bea', 'Bea', '1,00 €');
    inicialesEn(bea, 'B');
    const carlos = filaDeResponsableEn(c, 'Fila · Carlos', 'Carlos', '1,00 €');
    inicialesEn(carlos, 'C');
    parrafo(c, 'Texto · Sección', 'Meses', 'Título/Sección', {
      width: ANCHO_FORMULARIO,
    });
    /* Diciembre aún no se ha comprado: está previsto. */
    filaDeMesEn(c, 'Fila · Diciembre', 'Pendiente', 'diciembre de 2026', '3,00 €', 'Previsto');
    /* Noviembre sí: lo pagado no se toca. */
    filaDeMesEn(c, 'Fila · Noviembre', 'Pagado', 'noviembre de 2026', '3,00 €');
    const botones = filaDeBotones(c, 'Botones · Gasto');
    botonEn(botones, 'Botón · Editar', 'Secundario', 'Editar').layoutSizingHorizontal = 'FILL';
    botonEn(botones, 'Botón · Dejar el gasto', 'Fantasma', 'Dejar el gasto')
      .layoutSizingHorizontal = 'FILL';
  });
}

/* ---------- buildPrecioSugerido ---------- */

/**
 * Crea el contenido y la pantalla del precio sugerido: el gasto que ha subido
 * de precio, con la propuesta de poner el que cuesta de verdad.
 *
 * @param {object} page  la página «03 · Pantallas»
 */
function buildPrecioSugerido(page) {
  const paginaContenidos = paginaPorNombre('04 · Contenidos');
  figma.currentPage = paginaContenidos;

  /* Los contenidos, al final de los que ya hay en la página. */
  let y = 0;
  paginaContenidos.children.forEach((nodo) => {
    y = Math.max(y, nodo.y + nodo.height);
  });
  y += ESPACIO_8;

  /* El contenido es un componente propio: la ventana cambia su hueco por él. */
  const pieza = contenidoPrecioSugerido();

  /* Las pantallas, a la derecha de las que ya hay. */
  figma.currentPage = page;
  let x = 0;
  page.children.forEach((nodo) => {
    x = Math.max(x, nodo.x + nodo.width);
  });
  x += ESPACIO_8;

  /* Un gasto es un gasto: la pantalla va en la pestaña «Gastos». */
  const instancia = pantalla(page, 'Ventana · Detalle', 'Precio sugerido', pieza, {
    'Título': 'Saco de los gatos',
  }, { 'pestana': 'Gastos' });
  instancia.x = x;
  instancia.y = 0;

  /* Los contenidos se colocan al final: al cambiar el hueco, su alto crece. */
  figma.currentPage = paginaContenidos;
  pieza.x = 0;
  pieza.y = y;
}

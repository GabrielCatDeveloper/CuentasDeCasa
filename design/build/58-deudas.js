/* =============================================================================
 * CuentasDeCasa — generador del prototipo en OpenPencil
 * 58-deudas.js — el detalle de una deuda: la que ya está aceptada y la que
 * espera que la aceptes.
 *
 * Las dos pantallas son instancias de «Ventana · Detalle» con el hueco
 * cambiado por su propio componente «Contenido · …» (página «04 · Contenidos»),
 * hecho solo de instancias de los componentes de D2 y de D6.1.
 * ========================================================================== */

/* ---------- los contenidos ---------- */

/**
 * «Deuda»: lo que te debe Marta, lo que queda de la deuda original y las
 * devoluciones que ya ha hecho.
 *
 * El importe va arriba, en grande: es lo que se viene a mirar. El apoyo
 * debajo dice de cuánto era la deuda al principio y la nota, por qué se prestó
 * el dinero. Las devoluciones van en una fila cada una, con su fecha, su
 * importe y su distintivo: el de «Pagado» lleva su icono y su texto, así que
 * el estado no se dice solo con el color.
 *
 * @returns {object} el componente «Contenido · Deuda»
 */
function contenidoDeuda() {
  return contenido('Contenido · Deuda', ANCHO_FORMULARIO, (c) => {
    /* ---------- el importe ---------- */

    parrafo(c, 'Texto · Importe', '25,00 €', 'Importe/Grande', {
      width: ANCHO_FORMULARIO,
    });
    parrafo(c, 'Texto · Apoyo', 'Quedan de 45,00 €', 'Pequeño', {
      color: 'text/secondary',
      width: ANCHO_FORMULARIO,
    });

    /* ---------- la nota ---------- */

    parrafo(c, 'Texto · Nota', 'Cena de cumpleaños', 'Pequeño', {
      color: 'text/secondary',
      width: ANCHO_FORMULARIO,
    });

    /* ---------- las devoluciones ---------- */

    parrafo(c, 'Texto · Sección', 'Devoluciones', 'Título/Sección', {
      width: ANCHO_FORMULARIO,
    });

    /* La fila de gasto es la única que lleva el importe y el distintivo a la
     * vez: por eso la devolución se hace con ella. */
    const devolucion = filaDeGastoEn(
      c,
      'Fila · Devolución',
      'Con estado',
      '3 de diciembre',
      '',
      '20,00 €',
    );
    /* El detalle de la fila (el texto de ejemplo del componente) no se ve:
     * aquí la devolución solo tiene fecha e importe. */
    const detalle = devolucion.findOne((x) => x.type === 'TEXT' && x.name === 'Texto · Detalle');
    if (detalle) detalle.visible = false;
    /* La devolución ya está pagada: el distintivo cambia de «Pendiente» a
     * «Pagado», con su icono y su texto. */
    distintivoDeFilaEn(devolucion, 'Pagado', 'Pagado');

    /* ---------- el botón de abajo ---------- */

    botonEn(c, 'Botón · Apuntar una devolución', 'Primario', 'Apuntar una devolución')
      .layoutSizingHorizontal = 'FILL';
  });
}

/**
 * «Deuda por aceptar»: la deuda que alguien apunta y que todavía no has
 * aceptado.
 *
 * El importe va arriba, en grande; debajo, la nota y cuándo se apunta. Los dos
 * botones están en la misma fila: aceptar y rechazar son las dos respuestas
 * posibles, y tienen que verse las dos a la vez. El texto de abajo explica qué
 * pasa al aceptar, para que nadie acepte sin saber.
 *
 * @returns {object} el componente «Contenido · Deuda por aceptar»
 */
function contenidoDeudaPorAceptar() {
  return contenido('Contenido · Deuda por aceptar', ANCHO_FORMULARIO, (c) => {
    /* ---------- el importe ---------- */

    parrafo(c, 'Texto · Importe', '20,00 €', 'Importe/Grande', {
      width: ANCHO_FORMULARIO,
    });

    /* ---------- la nota y la fecha ---------- */

    parrafo(c, 'Texto · Nota', 'Entradas del concierto', 'Pequeño', {
      color: 'text/secondary',
      width: ANCHO_FORMULARIO,
    });
    parrafo(c, 'Texto · Fecha', 'hoy', 'Pequeño', {
      color: 'text/secondary',
      width: ANCHO_FORMULARIO,
    });

    /* ---------- los dos botones ---------- */

    const botones = filaDeBotones(c, 'Botones · Aceptar');
    botonEn(botones, 'Botón · Aceptar', 'Primario', 'Aceptar').layoutSizingHorizontal = 'FILL';
    botonEn(botones, 'Botón · Rechazar', 'Peligro secundario', 'Rechazar').layoutSizingHorizontal = 'FILL';

    /* ---------- lo que pasa al aceptar ---------- */

    parrafo(c, 'Texto · Aviso', 'Si la aceptas, aparecerá en tus deudas.', 'Pequeño', {
      color: 'text/secondary',
      width: ANCHO_FORMULARIO,
    });
  });
}

/* ---------- buildDeudas ---------- */

/**
 * Crea los contenidos y las pantallas del detalle de una deuda: la que ya
 * está aceptada y la que espera que la aceptes.
 *
 * @param {object} page  la página «03 · Pantallas»
 */
function buildDeudas(page) {
  const paginaContenidos = paginaPorNombre('04 · Contenidos');
  figma.currentPage = paginaContenidos;

  /* Cada pantalla, su ventana, su contenido, sus textos y la pestaña que va
   * activa. Las dos van en «Cuenta»: la cuenta personal es donde están las
   * deudas. */
  const pantallas = [
    ['Ventana · Detalle', 'Deuda', contenidoDeuda, { 'Título': 'Marta te debe' }, {
      'pestana': 'Cuenta',
    }],
    ['Ventana · Detalle', 'Deuda por aceptar', contenidoDeudaPorAceptar, {
      'Título': 'Bea dice que le debes',
    }, { 'pestana': 'Cuenta' }],
  ];

  /* Los contenidos, uno por pantalla. */
  const piezas = pantallas.map(([, , fabrica]) => fabrica());

  /* Los contenidos van debajo de los que ya hay en la página. */
  let y = 0;
  paginaContenidos.children.forEach((nodo) => {
    y = Math.max(y, nodo.y + nodo.height);
  });
  y += ESPACIO_8;

  /* Las pantallas, a la derecha de las que ya hay. */
  figma.currentPage = page;
  let x = 0;
  page.children.forEach((nodo) => {
    x = Math.max(x, nodo.x + nodo.width);
  });
  x += ESPACIO_8;

  pantallas.forEach(([ventana, nombre, , textos, opciones], indice) => {
    const instancia = pantalla(page, ventana, nombre, piezas[indice], textos, opciones);
    instancia.x = x;
    instancia.y = 0;
    x += ANCHO_PANTALLA + ESPACIO_8;
  });

  /* Los contenidos se colocan al final: al cambiar el hueco, su alto crece. */
  figma.currentPage = paginaContenidos;
  piezas.forEach((pieza) => {
    pieza.x = 0;
    pieza.y = y;
    y += pieza.height + ESPACIO_8;
  });
}

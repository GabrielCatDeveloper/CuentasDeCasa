/* =============================================================================
 * CuentasDeCasa — generador del prototipo en OpenPencil
 * 53-devolver-y-casa.js — la devolución de lo que sobra a Bea y la casa con las
 * filas de lo que queda por poner, los saldos y las reservas.
 *
 * Las dos pantallas son instancias de su ventana con el hueco cambiado por su
 * propio componente «Contenido · …» (página «04 · Contenidos»), hecho solo de
 * instancias de los componentes de D2 y de textos.
 * ========================================================================== */

/* ---------- los contenidos ---------- */

/**
 * «Devolver lo que sobra»: cuánto se le devuelve a Bea y de dónde sale el dinero.
 *
 * Bea tiene 12,57 € a favor (ha puesto 50,00 € y su parte de lo pagado son
 * 37,43 €), así que eso es lo que hay que devolverle. La devolución sale del
 * bote: por eso la nota lo dice, para que quien la hace no piense que es un
 * pago a la casa.
 *
 * @returns {object} el componente «Contenido · Devolver lo que sobra»
 */
function contenidoDevolverLoQueSobra() {
  return contenido('Contenido · Devolver lo que sobra', ANCHO_FORMULARIO, (c) => {
    campoImporteEn(c, '¿Cuánto le devuelves?', { importe: '12,57 €' });

    /* La ayuda va como texto aparte porque el componente «Campo de importe»
     * no tiene capa de ayuda (solo el «Campo» de texto la tiene): así que
     * va justo debajo del campo, como en «Apartar dinero». */
    parrafo(c, 'Texto · Ayuda', 'Tiene 12,57 € a favor', 'Pequeño', {
      color: 'text/secondary',
      width: ANCHO_FORMULARIO,
    });

    /* De dónde sale el dinero: la caja del bote baja. */
    parrafo(c, 'Texto · Nota', 'Sale del bote.', 'Pequeño', {
      color: 'text/secondary',
      width: ANCHO_FORMULARIO,
    });
  });
}

/**
 * «Casa con saldos»: la casa de D5 con tres filas más.
 *
 * Las tres primeras filas son las nuevas: lo que queda por poner en el bote,
 * los saldos de cada uno y el dinero que el bote tiene apartado para los
 * gastos grandes. Las de D5 (los miembros y el reparto) se quedan al final,
 * igual que están.
 *
 * @returns {object} el componente «Contenido · Casa con saldos»
 */
function contenidoCasaConSaldos() {
  return contenido('Contenido · Casa con saldos', ANCHO_FORMULARIO, (c) => {
    /* La fila de lo que queda por poner en el bote: el importe va con su
     * texto, para que no dependa del color. No hace falta la tarjeta de
     * importe de la pantalla «Casa»: aquí el texto ya lo dice. */
    const faltaPoner = filaEn(
      c,
      'Fila · Aún tienes que poner',
      'Simple',
      'Aún tienes que poner en el bote',
      '38,94 €',
    );
    sinAvatar(faltaPoner);

    /* El botón va justo debajo de la fila de lo que falta: dentro de una
     * instancia no se pueden añadir capas, así que no puede ir dentro de
     * ella. */
    botonEn(c, 'Botón · Poner dinero', 'Primario', 'Poner dinero')
      .layoutSizingHorizontal = 'FILL';

    /* Lo que falta por pagar del mes: la fila lleva su flecha, porque desde
     * aquí se llega a «Este mes». */
    const esteMes = filaEn(
      c,
      'Fila · Este mes',
      'Simple',
      'Este mes',
      'Falta por pagar 142,49 € de 172,49 €',
    );
    sinAvatar(esteMes);

    const saldos = filaEn(c, 'Fila · Saldos', 'Simple', 'Saldos', null);
    sinAvatar(saldos);

    const reservas = filaEn(c, 'Fila · Reservas del bote', 'Simple', 'Reservas del bote', null);
    sinAvatar(reservas);

    /* Las de D5, sin cambiar. */
    const miembros = filaEn(c, 'Fila · Miembros', 'Simple', 'Miembros', null);
    sinAvatar(miembros);

    const reparto = filaEn(
      c,
      'Fila · Reparto',
      'Simple',
      'Reparto',
      'Fijos por porcentajes · Variables equitativo',
    );
    sinAvatar(reparto);
  });
}

/* ---------- buildDevolverYCasa ---------- */

/**
 * Crea los contenidos y las pantallas de devolver lo que sobra y de la casa con los saldos.
 *
 * @param {object} page  la página «03 · Pantallas»
 */
function buildDevolverYCasa(page) {
  const paginaContenidos = paginaPorNombre('04 · Contenidos');
  figma.currentPage = paginaContenidos;

  /* Cada pantalla, su ventana, su contenido, sus textos y la pestaña que va
   * activa. */
  const pantallas = [
    ['Ventana · Formulario', 'Devolver lo que sobra', contenidoDevolverLoQueSobra, {
      'Título': 'Devolver a Bea',
    }, { 'pestana': 'Pagos' }],
    ['Ventana · App', 'Casa con saldos', contenidoCasaConSaldos, { Casa: 'Piso Gràcia' }, {
      'pestana': 'Pagos',
    }],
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

  /* El botón de la barra de acciones dice lo que hace: «Guardar» no dice nada en
   * una pantalla que crea algo. */
  [['Devolver lo que sobra', 'Devolver']].forEach(([nombre, texto]) => {
    page.findAll((x) => x.type === 'INSTANCE' && x.name === 'Pantalla · ' + nombre).forEach(
      (pantalla) => {
        const boton = pantalla.findOne(
          (x) => x.type === 'INSTANCE' && x.name === 'Botón · Guardar',
        );
        if (boton) ponerTextoDeBoton(boton, texto);
      },
    );
  });
}

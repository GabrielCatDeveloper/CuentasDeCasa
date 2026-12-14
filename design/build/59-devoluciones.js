/* =============================================================================
 * CuentasDeCasa — generador del prototipo en OpenPencil
 * 59-devoluciones.js — las devoluciones de una deuda: la que se apunta, la que
 * es demasiado grande y la que espera que la confirmes.
 *
 * Las tres pantallas son instancias de su ventana con el hueco cambiado por su
 * propio componente «Contenido · …» (página «04 · Contenidos»), hecho solo de
 * instancias de los componentes de D2 y de textos.
 * ========================================================================== */

/* ---------- los contenidos ---------- */

/**
 * «Apuntar una devolución»: cuánto se le devuelve a Carlos y cuándo.
 *
 * La ayuda «Quedan 20,00 €» va como texto aparte porque el componente
 * «Campo de importe» no tiene capa de ayuda (solo el «Campo» de texto la
 * tiene): así que va justo debajo del campo, como en «Devolver lo que sobra».
 *
 * El aviso está porque la devolución no está hecha hasta que Carlos
 * confirma que la ha recibido: sin él, quien la apunta creería que ya está.
 *
 * @returns {object} el componente «Contenido · Apuntar una devolución»
 */
function contenidoApuntarUnaDevolucion() {
  return contenido('Contenido · Apuntar una devolución', ANCHO_FORMULARIO, (c) => {
    /* El importe va en el estado «Lleno»: en el estado «Vacío» sale en gris,
     * como si no hubiera nada escrito. */
    campoImporteEn(c, '¿Cuánto le devuelves?', { estado: 'Lleno', importe: '20,00 €' });

    parrafo(c, 'Texto · Ayuda', 'Quedan 20,00 €', 'Pequeño', {
      color: 'text/secondary',
      width: ANCHO_FORMULARIO,
    });

    campoEn(c, 'Fecha', { estado: 'Lleno', valor: '5 de diciembre de 2026' });

    avisoEn(c, 'Aviso · Información', 'Información', 'Carlos tiene que confirmar que lo ha recibido.');
  });
}

/**
 * «Devolución demasiado grande»: el mismo formulario, con el importe en error.
 *
 * El error sustituye a la ayuda: el componente «Campo de importe» en estado
 * «Error» no tiene capa de ayuda, así que «Quedan 20,00 €» no sale.
 *
 * @returns {object} el componente «Contenido · Devolución demasiado grande»
 */
function contenidoDevolucionDemasiadoGrande() {
  return contenido('Contenido · Devolución demasiado grande', ANCHO_FORMULARIO, (c) => {
    /* El error va con su cruz y con su texto: el estado no se dice solo por
     * el color. El texto se parte en varias líneas si no cabe en una. */
    campoImporteEn(c, '¿Cuánto le devuelves?', {
      estado: 'Error',
      importe: '30,00 €',
      error: 'La devolución es mayor que lo que queda por pagar',
    });

    campoEn(c, 'Fecha', { estado: 'Lleno', valor: '5 de diciembre de 2026' });

    avisoEn(c, 'Aviso · Información', 'Información', 'Carlos tiene que confirmar que lo ha recibido.');
  });
}

/**
 * «Devolución por confirmar»: lo que Carlos ha devuelto y espera que se
 * confirme.
 *
 * El importe va arriba, en grande: es lo que se viene a mirar. El distintivo
 * dice que sigue pendiente con su reloj y su texto: el estado no se dice solo
 * con el color.
 *
 * @returns {object} el componente «Contenido · Devolución por confirmar»
 */
function contenidoDevolucionPorConfirmar() {
  return contenido('Contenido · Devolución por confirmar', ANCHO_FORMULARIO, (c) => {
    parrafo(c, 'Texto · Importe', '20,00 €', 'Importe/Grande', {
      width: ANCHO_FORMULARIO,
    });
    parrafo(c, 'Texto · Fecha', 'hoy', 'Pequeño', {
      color: 'text/secondary',
      width: ANCHO_FORMULARIO,
    });

    const distintivo = variante('Distintivo de estado', { Estado: 'Pendiente' }).createInstance();
    distintivo.name = 'Distintivo · Estado';
    c.appendChild(distintivo);
    /* El distintivo se queda a la izquierda: el hueco de la ventana centra lo
     * que no se estira. */
    distintivo.layoutAlign = 'MIN';

    /* Los dos botones son de esta pantalla, no de la ventana: es un detalle, no
     * un formulario, así que no lleva la barra de «Cancelar» y «Guardar». */
    const botones = filaDeBotones(c, 'Botones · Confirmar');
    botonEn(botones, 'Botón · Confirmar', 'Primario', 'Confirmar').layoutSizingHorizontal = 'FILL';
    botonEn(botones, 'Botón · No lo he recibido', 'Peligro secundario', 'No lo he recibido')
      .layoutSizingHorizontal = 'FILL';
  });
}

/* ---------- buildDevoluciones ---------- */

/**
 * Crea los contenidos y las pantallas de las devoluciones: la que se apunta,
 * la que es demasiado grande y la que espera que la confirmes.
 *
 * @param {object} page  la página «03 · Pantallas»
 */
function buildDevoluciones(page) {
  const paginaContenidos = paginaPorNombre('04 · Contenidos');
  figma.currentPage = paginaContenidos;

  /* Cada pantalla, su ventana, su contenido, sus textos y la pestaña que va
   * activa. Las tres van en «Cuenta»: la cuenta personal es donde están las
   * deudas y sus devoluciones. */
  const pantallas = [
    ['Ventana · Formulario', 'Apuntar una devolución', contenidoApuntarUnaDevolucion, {
      'Título': 'Devolver a Carlos',
    }, { 'pestana': 'Cuenta' }],
    ['Ventana · Formulario', 'Devolución demasiado grande', contenidoDevolucionDemasiadoGrande, {
      'Título': 'Devolver a Carlos',
    }, { 'pestana': 'Cuenta' }],
    ['Ventana · Detalle', 'Devolución por confirmar', contenidoDevolucionPorConfirmar, {
      'Título': 'Carlos te ha devuelto',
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

  /* El botón de la barra de acciones dice lo que hace: «Guardar» no dice nada en
   * una pantalla que crea algo. */
  [
    ['Apuntar una devolución', 'Apuntar la devolución'],
    ['Devolución demasiado grande', 'Apuntar la devolución'],
  ].forEach(([nombre, texto]) => {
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

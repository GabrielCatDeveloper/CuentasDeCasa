/* =============================================================================
 * CuentasDeCasa — generador del prototipo en OpenPencil
 * 51-aportar-dinero.js — la aportación que Carlos pone en el bote y la que Ana
 * (tesorera) tiene que confirmar.
 *
 * Las dos pantallas son instancias de su ventana con el hueco cambiado por su
 * propio componente «Contenido · …» (página «04 · Contenidos»), hecho solo de
 * instancias de los componentes de D2 y de textos.
 * ========================================================================== */

/* ---------- los contenidos ---------- */

/**
 * «Poner dinero»: cuánto pone Carlos en el bote y la nota que lo explica.
 *
 * El aviso está porque una aportación no cuenta hasta que el tesorero la
 * confirma: sin él, Carlos creería que su dinero ya está en el bote.
 *
 * @returns {object} el componente «Contenido · Poner dinero»
 */
function contenidoPonerDinero() {
  return contenido('Contenido · Poner dinero', ANCHO_FORMULARIO, (c) => {
    campoImporteEn(c, '¿Cuánto has puesto?', { importe: '38,94 €' });
    /* El campo va en el estado «Lleno»: en el estado «Vacío» el componente
     * «Campo» no tiene capa de valor y la nota se vería en blanco. */
    campoEn(c, 'Nota (opcional)', { estado: 'Lleno', valor: 'Bizum de diciembre' });
    avisoEn(
      c,
      'Aviso · Información',
      'Información',
      'El tesorero tiene que confirmarlo. Hasta entonces no cuenta.',
    );
  });
}

/**
 * «Aportación por confirmar»: lo que Ana tiene que confirmar.
 *
 * El importe va arriba, con el estilo de los importes de las filas, y debajo
 * cuándo se puso y la nota. El distintivo dice que sigue pendiente con su
 * reloj y su texto: el estado no se dice solo con el color.
 *
 * @returns {object} el componente «Contenido · Aportación por confirmar»
 */
function contenidoAportacionPorConfirmar() {
  return contenido('Contenido · Aportación por confirmar', ANCHO_FORMULARIO, (c) => {
    parrafo(c, 'Texto · Importe', '38,94 €', 'Importe', { width: ANCHO_FORMULARIO });
    parrafo(c, 'Texto · Fecha', 'hoy, 10:42', 'Pequeño', {
      color: 'text/secondary',
      width: ANCHO_FORMULARIO,
    });
    parrafo(c, 'Texto · Nota', 'Bizum de diciembre', 'Pequeño', {
      color: 'text/secondary',
      width: ANCHO_FORMULARIO,
    });

    const distintivo = variante('Distintivo de estado', { Estado: 'Pendiente' }).createInstance();
    distintivo.name = 'Distintivo · Estado';
    c.appendChild(distintivo);
    /* El distintivo se queda a la izquierda: el hueco de la ventana centra lo
     * que no se estira. */
    distintivo.layoutAlign = 'MIN';

    /* Los botones son de esta pantalla, no de la ventana: es un detalle, no un
     * formulario, así que no lleva la barra de «Cancelar» y «Guardar». */
    const botones = filaDeBotones(c, 'Botones · Aportación');
    botonEn(botones, 'Botón · Confirmar', 'Primario', 'Confirmar').layoutSizingHorizontal = 'FILL';
    botonEn(botones, 'Botón · Rechazar', 'Peligro secundario', 'Rechazar').layoutSizingHorizontal = 'FILL';
  });
}

/* ---------- buildAportarDinero ---------- */

/**
 * Crea los contenidos y las pantallas de poner dinero en el bote y de confirmar una aportación.
 *
 * @param {object} page  la página «03 · Pantallas»
 */
function buildAportarDinero(page) {
  const paginaContenidos = paginaPorNombre('04 · Contenidos');
  figma.currentPage = paginaContenidos;

  /* Cada pantalla, su ventana, su contenido, sus textos y la pestaña que va
   * activa. */
  const pantallas = [
    ['Ventana · Formulario', 'Poner dinero', contenidoPonerDinero, {
      'Título': 'Poner dinero en el bote',
    }, { 'pestana': 'Pagos' }],
    ['Ventana · Detalle', 'Aportación por confirmar', contenidoAportacionPorConfirmar, {
      'Título': 'Aportación de Carlos',
    }, { 'pestana': 'Pagos' }],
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

  /* Los contenidos se colocan al final: al cambiar el hueco, el formulario
   * deja libre abajo la barra de acciones y su alto crece. */
  figma.currentPage = paginaContenidos;
  piezas.forEach((pieza) => {
    pieza.x = 0;
    pieza.y = y;
    y += pieza.height + ESPACIO_8;
  });

  /* El botón de la barra de acciones dice lo que hace: «Guardar» no dice nada en
   * una pantalla que crea algo. */
  [['Poner dinero', 'Poner dinero']].forEach(([nombre, texto]) => {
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

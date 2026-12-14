/* =============================================================================
 * CuentasDeCasa — generador del prototipo en OpenPencil
 * 48-de-donde-sale-el-dinero.js — de dónde sale el dinero de un pago: del bote
 * o de alguien, el pago entre varios, lo que sobra y lo que ve quien no es
 * tesorero.
 *
 * Las cuatro pantallas son instancias de su ventana con el hueco cambiado por
 * su propio componente «Contenido · …» (página «04 · Contenidos»), hecho solo de
 * instancias de los componentes de D2 y de D6.1.
 * ========================================================================== */

/* ---------- los contenidos ---------- */

/**
 * «¿De dónde ha salido el dinero?»: de dónde sale el dinero del pago y cuánto
 * hay en el bote.
 *
 * Del bote solo puede pagar el tesorero: por eso el texto de abajo lo dice.
 * De lo que hay en el bote, 150,00 € están apartados para el IBI, así que
 * libres quedan 162,40 €.
 */
function contenidoDeDondeHaSalidoElDinero() {
  return contenido('Contenido · ¿De dónde ha salido el dinero?', ANCHO_FORMULARIO, (c) => {
    parrafo(c, 'Texto · Sección', '¿De dónde ha salido el dinero?', 'Título/Sección', {
      width: ANCHO_FORMULARIO,
    });
    controlSegmentadoEn(c, 'Control · Origen del dinero', ['Del bote', 'De alguien'], 'Del bote');
    const tarjeta = variante('Tarjeta de importe', { Tono: 'Neutro', Tamaño: 'Normal' })
      .createInstance();
    tarjeta.name = 'Tarjeta · En el bote';
    c.appendChild(tarjeta);
    tarjeta.layoutSizingHorizontal = 'FILL';
    const etiqueta = tarjeta.findOne((x) => x.type === 'TEXT' && x.name === 'Texto · Etiqueta');
    if (etiqueta) etiqueta.characters = 'En el bote';
    const importe = tarjeta.findOne((x) => x.type === 'TEXT' && x.name === 'Texto · Importe');
    if (importe) importe.characters = '312,40 €';
    const apoyo = tarjeta.findOne((x) => x.type === 'TEXT' && x.name === 'Texto · Apoyo');
    if (apoyo) apoyo.characters = 'Libre: 162,40 €';
    parrafo(c, 'Texto · Aviso', 'Solo un tesorero puede pagar desde el bote.', 'Pequeño', {
      color: 'text/secondary',
      width: ANCHO_FORMULARIO,
    });
  });
}

/**
 * «Pagado entre varios»: lo que ha puesto cada quien de su bolsillo.
 *
 * El nombre de quien paga es la etiqueta de su campo, así que el campo se lee
 * solo. Lo que falta para llegar al total se dice debajo, no en cada campo.
 */
function contenidoPagadoEntreVarios() {
  return contenido('Contenido · Pagado entre varios', ANCHO_FORMULARIO, (c) => {
    controlSegmentadoEn(c, 'Control · Origen del dinero', ['Del bote', 'De alguien'], 'De alguien');
    /* Ana paga 50,00 €, Bea 32,30 € y Carlos nada: los tres pagan la luz. */
    const pagos = [
      { nombre: 'Ana', iniciales: 'A', importe: '50,00 €' },
      { nombre: 'Bea', iniciales: 'B', importe: '32,30 €' },
      { nombre: 'Carlos', iniciales: 'C', importe: '0,00 €' },
    ];
    pagos.forEach((pago) => {
      const fila = row(c, {
        name: 'Fila · ' + pago.nombre,
        layoutMode: 'HORIZONTAL',
        itemSpacing: ESPACIO_3,
        counterAxisAlignItems: 'CENTER',
        width: ANCHO_FORMULARIO,
        fills: [],
      });
      /* La fila ocupa siempre el ancho del hueco: si no, el campo del importe
       * no se estira y no tiene el sitio que le toca. */
      fila.primaryAxisSizingMode = 'FIXED';
      fila.counterAxisSizingMode = 'AUTO';
      const avatar = variante('Avatar', { Tamaño: '32' }).createInstance();
      avatar.name = 'Avatar · ' + pago.nombre;
      fila.appendChild(avatar);
      const iniciales = avatar.findOne(
        (x) => x.type === 'TEXT' && x.name === 'Texto · Iniciales',
      );
      if (iniciales) iniciales.characters = pago.iniciales;
      /* El nombre de quien paga es la etiqueta del campo: así se ve de quién
       * es el importe sin un texto aparte. */
      campoImporteEn(fila, pago.nombre, { importe: pago.importe });
    });
    botonEn(c, 'Botón · A partes iguales', 'Fantasma', 'A partes iguales')
      .layoutSizingHorizontal = 'FILL';
    parrafo(c, 'Texto · Ayuda', 'Tiene que sumar 82,30 €.', 'Pequeño', {
      color: 'text/secondary',
      width: ANCHO_FORMULARIO,
    });
  });
}

/**
 * «Ha sobrado»: lo que ha sobrado de lo previsto, a favor de cada quien.
 *
 * Se previeron 90,00 € y se han pagado 82,30 €: sobran 7,70 €, que se reparten
 * a partes iguales entre los tres (el céntimo que sobra va a Carlos).
 */
function contenidoHaSobrado() {
  return contenido('Contenido · Ha sobrado', ANCHO_FORMULARIO, (c) => {
    avisoEn(c, 'Aviso · Éxito', 'Éxito', 'Pagado: 82,30 €.');
    parrafo(
      c,
      'Texto · Sobra',
      'Se previeron 90,00 € y han sido 82,30 €: sobran 7,70 €.',
      'Cuerpo',
      { width: ANCHO_FORMULARIO },
    );
    const ana = filaDeResponsableEn(c, 'Fila · Ana', 'Ana', '+2,57 €');
    inicialesEn(ana, 'A');
    const bea = filaDeResponsableEn(c, 'Fila · Bea', 'Bea', '+2,57 €');
    inicialesEn(bea, 'B');
    const carlos = filaDeResponsableEn(c, 'Fila · Carlos', 'Carlos', '+2,56 €');
    inicialesEn(carlos, 'C');
    /* La etiqueta «Tú» va en el detalle: el estado de la fila ya lleva el
     * importe, así que no cabe ahí. */
    const detalleCarlos = carlos.findOne((x) => x.type === 'TEXT' && x.name === 'Texto · Detalle');
    if (detalleCarlos) {
      detalleCarlos.characters = 'Tú';
      detalleCarlos.visible = true;
    }
    parrafo(
      c,
      'Texto · Aviso',
      'Queda a favor de cada uno: se descuenta el mes que viene o se devuelve del bote, como prefiera cada cual.',
      'Pequeño',
      { color: 'text/secondary', width: ANCHO_FORMULARIO },
    );
  });
}

/**
 * «Pagar desde el bote sin ser tesorero»: lo que ve Carlos.
 *
 * Del bote solo paga el tesorero, así que a Carlos no le sale ni el saldo del
 * bote: solo el aviso que lo dice.
 */
function contenidoPagarDesdeElBoteSinSerTesorero() {
  return contenido('Contenido · Pagar desde el bote sin ser tesorero', ANCHO_FORMULARIO, (c) => {
    controlSegmentadoEn(c, 'Control · Origen del dinero', ['Del bote', 'De alguien'], 'Del bote');
    avisoEn(c, 'Aviso · Error', 'Error', 'Solo un tesorero puede pagar desde el bote');
  });
}

/* ---------- buildDeDondeSaleElDinero ---------- */

/**
 * Crea los contenidos y las pantallas de de dónde sale el dinero de un pago: el control del bote o
 * de alguien, el pago entre varios, lo que sobra y lo que ve quien no es tesorero.
 *
 * @param {object} page  la página «03 · Pantallas»
 */
function buildDeDondeSaleElDinero(page) {
  const paginaContenidos = paginaPorNombre('04 · Contenidos');
  figma.currentPage = paginaContenidos;

  /* Cada pantalla, su ventana, su contenido y los textos de su ventana. */
  const pantallas = [
    ['Ventana · Formulario', '¿De dónde ha salido el dinero?', contenidoDeDondeHaSalidoElDinero, {
      'Título': 'Pagar la luz',
    }, { 'pestana': 'Pagos' }],
    ['Ventana · Formulario', 'Pagado entre varios', contenidoPagadoEntreVarios, {
      'Título': 'Pagar la luz',
    }, { 'pestana': 'Pagos' }],
    ['Ventana · Detalle', 'Ha sobrado', contenidoHaSobrado, {
      'Título': 'Luz · diciembre de 2026',
    }, { 'pestana': 'Pagos' }],
    ['Ventana · Formulario', 'Pagar desde el bote sin ser tesorero', contenidoPagarDesdeElBoteSinSerTesorero, {
      'Título': 'Pagar la luz',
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
  [
    ['¿De dónde ha salido el dinero?', 'Marcar como pagado'],
    ['Pagado entre varios', 'Marcar como pagado'],
    ['Pagar desde el bote sin ser tesorero', 'Marcar como pagado'],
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

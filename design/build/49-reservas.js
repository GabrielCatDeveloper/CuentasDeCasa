/* =============================================================================
 * CuentasDeCasa — generador del prototipo en OpenPencil
 * 49-reservas.js — las reservas del bote: las que hay, el formulario para
 * apartar dinero y el de usarlo en una emergencia.
 *
 * Las tres pantallas son instancias de su ventana con el hueco cambiado por su
 * propio componente «Contenido · …» (página «04 · Contenidos»), hecho solo de
 * instancias de los componentes de D2 y de D6.1.
 * ========================================================================== */

/* ---------- los contenidos ---------- */

/**
 * «Reservas»: lo que hay apartado en el bote para los gastos grandes y cuánto
 * falta para cada uno.
 *
 * El bote tiene 312,40 €, de los que 150,00 € están apartados para el IBI:
 * libres quedan 162,40 €. El IBI cuesta 600,00 € al año, así que faltan
 * 450,00 €; del seguro del hogar (240,00 €) todavía no hay nada apartado.
 * De la reserva del IBI se han usado 50,00 € en una emergencia: eso es un
 * préstamo y hay que devolverlo, así que sale debajo de su fila.
 */
function contenidoReservas() {
  return contenido('Contenido · Reservas', ANCHO_FORMULARIO, (c) => {
    parrafo(
      c,
      'Texto · Explicación',
      'Dinero del bote apartado para los gastos grandes. Lo aparta el tesorero.',
      'Cuerpo',
      { width: ANCHO_FORMULARIO },
    );

    /* Lo apartado del bote: 150,00 € de los 312,40 € que hay. */
    const apartado = variante('Tarjeta de importe', { Tono: 'Neutro', Tamaño: 'Normal' })
      .createInstance();
    apartado.name = 'Tarjeta · Apartado';
    c.appendChild(apartado);
    apartado.layoutSizingHorizontal = 'FILL';
    const etiqueta = apartado.findOne((x) => x.type === 'TEXT' && x.name === 'Texto · Etiqueta');
    if (etiqueta) etiqueta.characters = 'Apartado';
    const importe = apartado.findOne((x) => x.type === 'TEXT' && x.name === 'Texto · Importe');
    if (importe) importe.characters = '150,00 €';
    const apoyo = apartado.findOne((x) => x.type === 'TEXT' && x.name === 'Texto · Apoyo');
    if (apoyo) apoyo.characters = 'De 312,40 € en el bote';

    /* Las reservas van en una pila: el «Por reponer» es de la del IBI, así que
     * va debajo de su fila y no al final de la pantalla. */
    const filas = stack(c, {
      name: 'Filas · Reservas',
      layoutMode: 'VERTICAL',
      itemSpacing: ESPACIO_2,
      width: ANCHO_FORMULARIO,
      fills: [],
    });
    filas.counterAxisSizingMode = 'FIXED';
    filas.primaryAxisSizingMode = 'AUTO';

    /* Las filas no llevan distintivo: en una reserva lo que importa es cuánto
     * falta, y el «Por reponer» va aparte. */
    filaDeGastoEn(filas, 'Fila · IBI', 'Normal', 'IBI', '150,00 € de 600,00 €', 'Faltan 450,00 €');
    parrafo(filas, 'Texto · Por reponer', 'Por reponer: 50,00 €', 'Pequeño', {
      color: 'pending',
      width: ANCHO_FORMULARIO,
    });
    filaDeGastoEn(
      filas,
      'Fila · Seguro del hogar',
      'Normal',
      'Seguro del hogar',
      '0,00 € de 240,00 €',
      'Faltan 240,00 €',
    );

    botonEn(c, 'Botón · Nueva reserva', 'Primario', 'Nueva reserva')
      .layoutSizingHorizontal = 'FILL';
  });
}

/**
 * «Apartar dinero»: cuánto se aparta del bote para una reserva y por qué se
 * repone antes de apartar más.
 *
 * La ayuda va como texto aparte porque el componente «Campo de importe» no
 * tiene capa de ayuda: solo el «Campo» de texto la tiene.
 */
function contenidoApartarDinero() {
  return contenido('Contenido · Apartar dinero', ANCHO_FORMULARIO, (c) => {
    campoImporteEn(c, '¿Cuánto apartas?', { importe: '100,00 €' });
    parrafo(c, 'Texto · Ayuda', 'Libre en el bote: 162,40 €', 'Pequeño', {
      color: 'text/secondary',
      width: ANCHO_FORMULARIO,
    });
    /* La nota se puede dejar en blanco: por eso la etiqueta lo dice. */
    campoEn(c, 'Nota (opcional)', {});
    parrafo(
      c,
      'Texto · Aviso',
      'Primero se repone lo que se usó en emergencias.',
      'Pequeño',
      { color: 'text/secondary', width: ANCHO_FORMULARIO },
    );
  });
}

/**
 * «Usar en una emergencia»: cuánto se usa de una reserva y para qué.
 *
 * El campo va en el estado «Lleno»: en el estado «Vacío» el componente «Campo»
 * no tiene capa de valor y se vería en blanco.
 */
function contenidoUsarEnUnaEmergencia() {
  return contenido('Contenido · Usar en una emergencia', ANCHO_FORMULARIO, (c) => {
    campoImporteEn(c, '¿Cuánto usas?', { importe: '50,00 €' });
    campoEn(c, '¿Para qué?', { estado: 'Lleno', valor: 'Se ha roto la nevera' });
    avisoEn(
      c,
      'Aviso · Información',
      'Información',
      'Habrá que reponerlo antes de pagar el IBI.',
    );
  });
}

/* ---------- buildReservas ---------- */

/**
 * Crea los contenidos y las pantallas de las reservas del bote: la lista de reservas, el formulario
 * de apartar dinero y el de usarlo en una emergencia.
 *
 * @param {object} page  la página «03 · Pantallas»
 */
function buildReservas(page) {
  const paginaContenidos = paginaPorNombre('04 · Contenidos');
  figma.currentPage = paginaContenidos;

  /* Cada pantalla, su ventana, su contenido, sus textos y la pestaña que va
   * activa. */
  const pantallas = [
    ['Ventana · Detalle', 'Reservas', contenidoReservas, { 'Título': 'Reservas del bote' }, {
      'pestana': 'Pagos',
    }],
    ['Ventana · Formulario', 'Apartar dinero', contenidoApartarDinero, {
      'Título': 'Apartar para el IBI',
    }, { 'pestana': 'Pagos' }],
    ['Ventana · Formulario', 'Usar en una emergencia', contenidoUsarEnUnaEmergencia, {
      'Título': 'Usar la reserva del IBI',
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
    ['Apartar dinero', 'Apartar'],
    ['Usar en una emergencia', 'Usar la reserva'],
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

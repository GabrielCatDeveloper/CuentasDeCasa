/* =============================================================================
 * CuentasDeCasa — generador del prototipo en OpenPencil
 * 47-que-hacemos-con-el-pago.js — qué hacer con un pago: marcarlo pagado,
 * aplazarlo o eliminarlo, y los dos diálogos de confirmarlo.
 *
 * Las cuatro pantallas son instancias de su ventana con el hueco cambiado por
 * su propio componente «Contenido · …» (página «04 · Contenidos»), hecho solo de
 * instancias de los componentes de D2 y de D6.1.
 * ========================================================================== */

/* ---------- los contenidos ---------- */

/**
 * «Qué hacemos con este pago»: las tres opciones de un cargo del mes.
 *
 * Lo que no se ha pagado no ha pasado: por eso el texto de arriba dice lo que
 * se previó («Se previeron 90,00 €.») y no lo que se debe. Las tres opciones
 * dicen cada una qué pasa con ese cargo: lo que ya se ha pagado no cambia,
 * lo aplazado sigue pendiente y lo eliminado este mes no se paga.
 */
function contenidoQueHacemosConElPago() {
  return contenido('Contenido · Qué hacemos con este pago', ANCHO_FORMULARIO, (c) => {
    parrafo(c, 'Texto · Previsto', 'Se previeron 90,00 €.', 'Cuerpo/Fuerte', {
      width: ANCHO_FORMULARIO,
    });
    /* Las tres opciones no son de ninguna persona: el avatar se quita. La
     * flecha se queda, porque cada opción lleva a otra pantalla. */
    const pagado = filaEn(c, 'Fila · Pagado', 'Simple', 'Pagado', 'Ya se ha pagado');
    sinAvatar(pagado);
    const aplazar = filaEn(c, 'Fila · Aplazar', 'Simple', 'Aplazar', 'Se paga el mes que viene');
    sinAvatar(aplazar);
    const eliminar = filaEn(c, 'Fila · Eliminar', 'Simple', 'Eliminar', 'Este mes no se paga');
    sinAvatar(eliminar);
  });
}

/**
 * «Marcar como pagado»: lo que ha costado de verdad y cuándo se ha pagado.
 *
 * El resumen va arriba, con lo previsto, para que se vea de golpe la
 * diferencia entre lo que se previó y lo que ha sido. No lleva botones: los
 * de «Cancelar» y «Guardar» son los de la ventana del formulario.
 */
function contenidoMarcarComoPagado() {
  return contenido('Contenido · Marcar como pagado', ANCHO_FORMULARIO, (c) => {
    parrafo(
      c,
      'Texto · Previsto',
      'Luz · diciembre de 2026 · se previeron 90,00 €',
      'Cuerpo/Fuerte',
      { width: ANCHO_FORMULARIO },
    );
    campoImporteEn(c, '¿Cuánto ha sido?', { importe: '82,30 €' });
    /* El campo de la fecha va «Lleno»: en el estado «Vacío» el componente no
     * tiene capa de valor y el campo saldría en blanco. */
    campoEn(c, 'Fecha', { estado: 'Lleno', valor: '5 de diciembre de 2026' });
  });
}

/**
 * «Aplazar el pago»: lo que pasa con el cargo si se aplaza.
 *
 * El título va en la tarjeta del diálogo y los botones los trae la propia
 * «Tarjeta · Diálogo»: aquí solo va el mensaje.
 */
function contenidoAplazarElPago() {
  return contenido('Contenido · Aplazar el pago', ANCHO_DIALOGO, (c) => {
    parrafo(
      c,
      'Texto · Mensaje',
      'Seguirá pendiente y saldrá en enero junto a lo de ese mes.',
      'Cuerpo',
      { width: ANCHO_DIALOGO },
    );
  });
}

/**
 * «Eliminar el pago»: qué mes se elimina y qué pasa con lo ya pagado.
 *
 * El botón de «Solo este mes» va dentro del hueco, debajo del mensaje: la
 * «Tarjeta · Diálogo» trae dos botones y dentro de una instancia no se pueden
 * añadir capas, así que el tercero va en el hueco.
 */
function contenidoEliminarElPago() {
  return contenido('Contenido · Eliminar el pago', ANCHO_DIALOGO, (c) => {
    parrafo(
      c,
      'Texto · Mensaje',
      '¿Solo este mes o también los siguientes? Lo ya pagado no cambia.',
      'Cuerpo',
      { width: ANCHO_DIALOGO },
    );
    const botones = filaDeBotones(c, 'Botones · Eliminar el pago');
    /* La fila de botones viene con el ancho del formulario: aquí tiene que
     * ser el del diálogo, o el botón se saldría de la tarjeta. */
    botones.resize(ANCHO_DIALOGO, botones.height);
    botonEn(botones, 'Botón · Solo este mes', 'Secundario', 'Solo este mes')
      .layoutSizingHorizontal = 'FILL';
  });
}

/* ---------- buildQueHacemosConElPago ---------- */

/**
 * Crea los contenidos y las pantallas de qué hacer con un pago: las tres opciones, el formulario de
 * marcarlo pagado, el diálogo de aplazar y el de eliminar.
 *
 * @param {object} page  la página «03 · Pantallas»
 */
function buildQueHacemosConElPago(page) {
  const paginaContenidos = paginaPorNombre('04 · Contenidos');
  figma.currentPage = paginaContenidos;

  /* Cada pantalla, su ventana, su contenido y los textos de su ventana. */
  const pantallas = [
    ['Ventana · Detalle', 'Qué hacemos con este pago', contenidoQueHacemosConElPago, {
      'Título': 'Luz · diciembre de 2026',
    }, { 'pestana': 'Pagos' }],
    ['Ventana · Formulario', 'Marcar como pagado', contenidoMarcarComoPagado, {
      'Título': 'Pagar la luz',
    }, { 'pestana': 'Pagos' }],
    ['Diálogo · Confirmar', 'Aplazar el pago', contenidoAplazarElPago, {
      'Título': '¿Aplazar «Jabón» a enero de 2027?',
    }],
    ['Diálogo · Confirmar', 'Eliminar el pago', contenidoEliminarElPago, {
      'Título': '¿Eliminar «Netflix» de diciembre?',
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

  /* Los contenidos se colocan al final: al cambiar el hueco, el formulario
   * deja libre abajo la barra de acciones y su alto crece. */
  figma.currentPage = paginaContenidos;
  piezas.forEach((pieza) => {
    pieza.x = 0;
    pieza.y = y;
    y += pieza.height + ESPACIO_8;
  });

  /* Los dos diálogos llevan su mensaje en el hueco de la tarjeta: el texto de
   * apoyo de la tarjeta se esconde, porque si no salía dos veces. */
  ['Aplazar el pago', 'Eliminar el pago'].forEach((nombre) => {
    const instancia = page.children.find((nodo) => nodo.name === 'Pantalla · ' + nombre);
    if (!instancia) return;
    const apoyo = instancia.findOne((x) => x.type === 'TEXT' && x.name === 'Texto · Apoyo');
    if (apoyo) apoyo.visible = false;
  });

  /* El botón de confirmar del diálogo de aplazar deja de ser de peligro: aplazar
   * no destruye nada, solo mueve el cargo de mes. */
  const aplazar = page.children.find((nodo) => nodo.name === 'Pantalla · Aplazar el pago');
  if (aplazar) {
    const confirmar = aplazar.findOne(
      (x) => x.type === 'INSTANCE' && x.name === 'Botón · Confirmar',
    );
    if (confirmar) {
      confirmar.swapComponent(variante('Botón', { Tipo: 'Primario', Estado: 'Normal' }));
      ponerTextoDeBoton(confirmar, 'Aplazar');
    }
  }

  /* El de eliminar es de peligro y no se toca el tipo: lo que se elimina se
   * elimina de verdad. Solo cambia lo que dice. */
  const eliminar = page.children.find((nodo) => nodo.name === 'Pantalla · Eliminar el pago');
  if (eliminar) {
    const confirmar = eliminar.findOne(
      (x) => x.type === 'INSTANCE' && x.name === 'Botón · Confirmar',
    );
    if (confirmar) ponerTextoDeBoton(confirmar, 'Este y los siguientes');
  }

  /* El botón de la barra de acciones dice lo que hace: «Guardar» no dice nada en
   * una pantalla que crea algo. */
  [['Marcar como pagado', 'Marcar como pagado']].forEach(([nombre, texto]) => {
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

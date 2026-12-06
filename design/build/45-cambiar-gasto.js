/* =============================================================================
 * CuentasDeCasa — generador del prototipo en OpenPencil
 * 45-cambiar-gasto.js — el detalle de un gasto, su edición, dejarlo y el mes
 * ya pagado.
 *
 * Las cuatro pantallas son instancias de su ventana con el hueco cambiado por
 * su propio componente «Contenido · …» (página «04 · Contenidos»), hecho solo de
 * instancias de los componentes de D2 y de D6.1.
 * ========================================================================== */

/* ---------- ayudantes ---------- */

/**
 * Una fila de responsable: la instancia del conjunto «Fila de persona» con el
 * nombre de quien es y la parte que le toca.
 *
 * La variante «Sin casilla» trae un distintivo de estado («Pendiente») que aquí
 * no dice nada: en el detalle de un gasto lo pendiente es el mes, no la persona.
 * Se esconde, para que no salga un «Pendiente» que no va con lo que se ve.
 *
 * @param {object} padre   donde va la fila
 * @param {string} nombre  el nombre de la capa
 * @param {string} persona el nombre de quien es responsable
 * @param {string} parte   lo que le toca (con el formato del núcleo)
 */
function filaDeResponsableEn(padre, nombre, persona, parte) {
  const fila = filaDePersonaEn(padre, nombre, 'Sin casilla', persona, parte);
  const distintivo = fila.findOne(
    (x) => x.type === 'INSTANCE' && x.name === 'Distintivo · Estado',
  );
  if (distintivo) distintivo.visible = false;
  return fila;
}

/**
 * Una fila de mes: la instancia del conjunto «Fila de mes» con el mes, lo que
 * se prevé y su estado.
 *
 * El estado lo dice el distintivo, con su icono y con su texto: así no se ve
 * solo por el color.
 *
 * @param {object} padre   donde va la fila
 * @param {string} nombre  el nombre de la capa
 * @param {string} estado  Pendiente o Pagado
 * @param {string} mes     el mes, en minúscula y con el año
 * @param {string} importe lo que se prevé ese mes
 * @param {string} texto   lo que dice el distintivo (si no, el del componente)
 */
function filaDeMesEn(padre, nombre, estado, mes, importe, texto) {
  const fila = variante('Fila de mes', { Estado: estado }).createInstance();
  fila.name = nombre;
  padre.appendChild(fila);
  const textoMes = fila.findOne((x) => x.type === 'TEXT' && x.name === 'Texto · Mes');
  if (textoMes) textoMes.characters = mes;
  const textoImporte = fila.findOne((x) => x.type === 'TEXT' && x.name === 'Texto · Importe');
  if (textoImporte) textoImporte.characters = importe;
  if (texto) {
    const t = fila.findOne((x) => x.type === 'TEXT' && x.name === 'Texto · ' + estado);
    if (t) t.characters = texto;
  }
  return fila;
}

/* ---------- los contenidos ---------- */

/**
 * «Gasto»: lo que es el gasto, quién lo lleva y en qué meses está.
 *
 * Lo que no se ha pagado no ha pasado: diciembre está previsto y noviembre
 * pagado, y solo lo pagado queda fijo.
 */
function contenidoGasto() {
  return contenido('Contenido · Gasto', ANCHO_FORMULARIO, (c) => {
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

/**
 * «Editar gasto»: los campos del gasto, con lo que va a cambiar explicado
 * arriba.
 *
 * No lleva selector de tipo (al editar no se cambia), ni el título «¿Cuánto
 * suele ser?» (los dos campos del rango ya lo dicen) ni la ayuda del margen
 * (es del gasto nuevo): con todo eso el formulario no cabía en los 390 × 844 y
 * la fila de «Responsables» quedaba detrás de la barra de acciones.
 */
function contenidoEditarGasto() {
  return contenido('Contenido · Editar gasto', ANCHO_FORMULARIO, (c) => {
    /* El aviso va arriba: explica qué va a cambiar antes de que se cambie nada,
     * y así el formulario no crece por abajo (que es por donde se escondería la
     * última fila). */
    avisoEn(
      c,
      'Aviso · Información',
      'Información',
      'Lo pagado no cambia. Lo previsto, desde diciembre de 2026, pasa a 4,50 €.',
    );
    campoEn(c, 'Nombre', { estado: 'Lleno', valor: 'Jabón' });
    /* El rango va en una fila: en una columna, el formulario no cabe. */
    const rango = row(c, {
      name: 'Fila · Rango',
      layoutMode: 'HORIZONTAL',
      itemSpacing: ESPACIO_2,
      counterAxisAlignItems: 'MIN',
      width: ANCHO_FORMULARIO,
      fills: [],
    });
    /* La fila ocupa siempre el ancho del hueco: si no, los dos campos no se
     * reparten el sitio. */
    rango.primaryAxisSizingMode = 'FIXED';
    rango.counterAxisSizingMode = 'AUTO';
    campoImporteEn(rango, 'Desde', { importe: '3,00 €' });
    campoImporteEn(rango, 'Hasta', { importe: '4,50 €' });
    /* Lo que se prevé a partir de ahora: el tope nuevo del rango. */
    campoImporteEn(c, 'Se prevé', { importe: '4,50 €' });
    etiquetaEn(c, 'Texto · Periodo', '¿Cada cuánto?');
    /* El desplegable va cerrado: aquí se ve el periodo elegido («Cada mes»),
     * no la lista de periodos. */
    selectorDePeriodoEn(c, 'Selector · Periodo', 'Cada mes', PERIODOS);
    campoEn(c, 'Desde', { estado: 'Lleno', valor: 'enero de 2026' });
    const responsables = filaEn(c, 'Fila · Responsables', 'Simple', 'Responsables', 'Todos');
    sinAvatar(responsables);
  });
}

/**
 * «Dejar el gasto»: la confirmación y lo que pasa al dejarlo.
 *
 * El título va en la tarjeta del diálogo y los botones los trae la propia
 * «Tarjeta · Diálogo»: aquí solo va el mensaje.
 */
function contenidoDejarElGasto() {
  return contenido('Contenido · Dejar el gasto', ANCHO_DIALOGO, (c) => {
    parrafo(
      c,
      'Texto · Mensaje',
      'Desde este mes ya no se prevé. Lo ya pagado se queda como está.',
      'Cuerpo',
      { width: ANCHO_DIALOGO },
    );
  });
}

/**
 * «Gasto pagado»: un mes ya pagado, que ya no se puede cambiar.
 *
 * No lleva botones: lo pagado no se toca.
 */
function contenidoGastoPagado() {
  return contenido('Contenido · Gasto pagado', ANCHO_FORMULARIO, (c) => {
    parrafo(c, 'Texto · Importe', '3,00 €', 'Cuerpo/Fuerte', {
      width: ANCHO_FORMULARIO,
    });
    parrafo(c, 'Texto · Pago', 'Pagado el 3 de noviembre con el bote', 'Pequeño', {
      color: 'text/secondary',
      width: ANCHO_FORMULARIO,
    });
    parrafo(c, 'Texto · Sección', 'Responsables', 'Título/Sección', {
      width: ANCHO_FORMULARIO,
    });
    const ana = filaDeResponsableEn(c, 'Fila · Ana', 'Ana', '1,00 €');
    inicialesEn(ana, 'A');
    const bea = filaDeResponsableEn(c, 'Fila · Bea', 'Bea', '1,00 €');
    inicialesEn(bea, 'B');
    const carlos = filaDeResponsableEn(c, 'Fila · Carlos', 'Carlos', '1,00 €');
    inicialesEn(carlos, 'C');
    avisoEn(c, 'Aviso · Información', 'Información', 'Ya está pagado: no se puede cambiar.');
  });
}

/* ---------- buildCambiarGasto ---------- */

/**
 * Crea los contenidos y las pantallas de cambiar un gasto: su detalle, su edición, dejarlo y un
 * mes ya pagado.
 *
 * @param {object} page  la página «03 · Pantallas»
 */
function buildCambiarGasto(page) {
  const paginaContenidos = paginaPorNombre('04 · Contenidos');
  figma.currentPage = paginaContenidos;

  /* Cada pantalla, su ventana, su contenido y los textos de su ventana. */
  const pantallas = [
    ['Ventana · Detalle', 'Gasto', contenidoGasto, { 'Título': 'Jabón' }, { 'pestana': 'Gastos' }],
    ['Ventana · Formulario', 'Editar gasto', contenidoEditarGasto, {
      'Título': 'Editar «Jabón»',
    }, { 'pestana': 'Gastos' }],
    ['Diálogo · Confirmar', 'Dejar el gasto', contenidoDejarElGasto, {
      'Título': '¿Dejar «Netflix»?',
    }],
    ['Ventana · Detalle', 'Gasto pagado', contenidoGastoPagado, {
      'Título': 'Jabón · noviembre de 2026',
    }, { 'pestana': 'Gastos' }],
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

  /* El diálogo lleva su mensaje en el hueco de la tarjeta: el texto de apoyo de
   * la tarjeta se esconde, porque si no salía dos veces. Y el botón de
   * confirmar dice «Dejarlo», no «Confirmar». */
  const instancia = page.children.find((nodo) => nodo.name === 'Pantalla · Dejar el gasto');
  if (instancia) {
    const apoyo = instancia.findOne((x) => x.type === 'TEXT' && x.name === 'Texto · Apoyo');
    if (apoyo) apoyo.visible = false;
    const confirmar = instancia.findOne(
      (x) => x.type === 'INSTANCE' && x.name === 'Botón · Confirmar',
    );
    if (confirmar) ponerTextoDeBoton(confirmar, 'Dejarlo');
  }
}

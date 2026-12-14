/* =============================================================================
 * CuentasDeCasa — generador del prototipo en OpenPencil
 * 44-responsables.js — los responsables del gasto, el gasto que hay que
 * aceptar y el rechazo.
 *
 * Las cuatro pantallas son instancias de su ventana con el hueco cambiado por
 * un componente «Contenido · …» (página «04 · Contenidos») hecho solo de
 * instancias de los componentes de D2 y de D6.1.
 * ========================================================================== */

/* ---------- ayudantes ---------- */

/**
 * Una fila de persona: una instancia del conjunto «Fila de persona» con el
 * nombre de quien es.
 *
 * El detalle no se ve: aquí el nombre basta, y con el avatar y la casilla la
 * fila ya dice de quién es. El estado («Tú») va a la izquierda de la casilla,
 * a su misma altura, y solo se enseña en la fila de quien mira la pantalla.
 *
 * @param {object} padre    donde va la fila
 * @param {string} nombre   el nombre de la capa
 * @param {string} casilla  Sin casilla, Marcada o Sin marcar
 * @param {string} titulo   el nombre de la persona
 * @param {string} estado   el estado, junto a la casilla («Tú»); si no, no se ve
 */
function filaDePersonaEn(padre, nombre, casilla, titulo, estado) {
  const fila = variante('Fila de persona', { Casilla: casilla }).createInstance();
  fila.name = nombre;
  padre.appendChild(fila);
  const t = fila.findOne((x) => x.type === 'TEXT' && x.name === 'Texto · Título');
  if (t) t.characters = titulo;
  const d = fila.findOne((x) => x.type === 'TEXT' && x.name === 'Texto · Detalle');
  if (d) d.visible = false;
  const e = fila.findOne((x) => x.type === 'TEXT' && x.name === 'Texto · Estado');
  if (e) {
    if (estado) {
      e.characters = estado;
      e.visible = true;
    } else {
      e.visible = false;
    }
  }
  return fila;
}

/**
 * El distintivo de estado de una fila de persona: el que trae la variante
 * «Sin casilla» se cambia al estado que corresponda.
 *
 * Dentro de una instancia no se puede añadir una capa, así que el distintivo
 * no se añade: se cambia con `swapComponent` y luego se le cambia el texto.
 * El nombre de la capa del texto no se toca: sigue diciendo de qué estado se
 * trata, que es lo que le da el icono al distintivo.
 *
 * @param {object} fila    la fila de persona
 * @param {string} estado  Pagado o Pendiente
 * @param {string} texto   lo que dice
 */
function distintivoDeFilaEn(fila, estado, texto) {
  const distintivo = fila.findOne((x) => x.type === 'INSTANCE' && x.name === 'Distintivo · Estado');
  if (!distintivo) return null;
  distintivo.swapComponent(variante('Distintivo de estado', { Estado: estado }));
  const t = distintivo.findOne((x) => x.type === 'TEXT' && x.name === 'Texto · ' + estado);
  if (t) t.characters = texto;
  return distintivo;
}

/**
 * La fila de los dos botones de una pantalla.
 *
 * Los dos botones se reparten el ancho: es lo que hace la ventana del
 * diálogo con los suyos.
 *
 * @param {object} padre  donde va la fila
 * @param {string} nombre el nombre de la capa
 */
function filaDeBotones(padre, nombre) {
  const fila = row(padre, {
    name: nombre,
    layoutMode: 'HORIZONTAL',
    itemSpacing: ESPACIO_2,
    counterAxisAlignItems: 'CENTER',
    width: ANCHO_FORMULARIO,
    fills: [],
  });
  /* La fila ocupa siempre el ancho del hueco: si no, los dos botones no se
   * reparten el sitio. */
  fila.primaryAxisSizingMode = 'FIXED';
  fila.counterAxisSizingMode = 'AUTO';
  return fila;
}

/* ---------- los contenidos ---------- */

/**
 * «Responsables»: quién se hace responsable del gasto.
 *
 * El texto de arriba explica la regla: mientras no aceptan, el gasto ya
 * cuenta, así que poner a alguien no es un compromiso vacío.
 */
function contenidoResponsables() {
  return contenido('Contenido · Responsables del gasto', ANCHO_FORMULARIO, (c) => {
    parrafo(
      c,
      'Texto · Explicación',
      '¿Quién se hace responsable de este gasto? Tendrán que aceptarlo; mientras tanto, ya cuenta.',
      'Cuerpo',
      { width: ANCHO_FORMULARIO },
    );
    /* El interruptor va a la izquierda, alineado con el texto de arriba y con
     * las filas de debajo: ocupa todo el ancho. */
    const interruptor = interruptorEn(c, 'Interruptor · Todos los que participan', 'No', 'Todos los que participan');
    interruptor.layoutSizingHorizontal = 'FILL';
    const ana = filaDePersonaEn(c, 'Fila · Ana', 'Marcada', 'Ana', 'Tú');
    inicialesEn(ana, 'A');
    const bea = filaDePersonaEn(c, 'Fila · Bea', 'Marcada', 'Bea', null);
    inicialesEn(bea, 'B');
    const carlos = filaDePersonaEn(c, 'Fila · Carlos', 'Sin marcar', 'Carlos', null);
    inicialesEn(carlos, 'C');
  });
}

/**
 * «Gasto por aceptar»: el gasto que ya cuenta y a quién falta por aceptar.
 *
 * Cada responsable lleva su distintivo con su icono y su texto, para que el
 * estado no se diga solo con el color.
 */
function contenidoGastoPorAceptar() {
  return contenido('Contenido · Gasto por aceptar', ANCHO_FORMULARIO, (c) => {
    parrafo(c, 'Texto · Resumen', '12,99 € · Cada mes · Variable', 'Cuerpo/Fuerte', {
      width: ANCHO_FORMULARIO,
    });
    parrafo(c, 'Texto · Sección', 'Responsables', 'Título/Sección', {
      width: ANCHO_FORMULARIO,
    });
    const ana = filaDePersonaEn(c, 'Fila · Ana', 'Sin casilla', 'Ana', null);
    inicialesEn(ana, 'A');
    distintivoDeFilaEn(ana, 'Pagado', 'Aceptado');
    const bea = filaDePersonaEn(c, 'Fila · Bea', 'Sin casilla', 'Bea', null);
    inicialesEn(bea, 'B');
    distintivoDeFilaEn(bea, 'Pendiente', 'Por aceptar');
    parrafo(c, 'Texto · Aviso', 'Ya cuenta: si Bea lo rechaza, sale del reparto.', 'Pequeño', {
      color: 'text/secondary',
      width: ANCHO_FORMULARIO,
    });
    const botones = filaDeBotones(c, 'Botones · Gasto');
    botonEn(botones, 'Botón · Editar', 'Secundario', 'Editar').layoutSizingHorizontal = 'FILL';
    botonEn(botones, 'Botón · Dejar el gasto', 'Fantasma', 'Dejar el gasto')
      .layoutSizingHorizontal = 'FILL';
  });
}

/**
 * «Te toca aceptar»: lo que ve Bea cuando Ana la ha puesto de responsable.
 *
 * La tarjeta dice cuánto le tocaría: la mitad de 12,99 € son 6,50 € (650
 * céntimos de 1.299).
 */
function contenidoTeTocaAceptar() {
  return contenido('Contenido · Te toca aceptar', ANCHO_FORMULARIO, (c) => {
    parrafo(c, 'Texto · Aviso', 'Ana te ha puesto como responsable de «Netflix».', 'Cuerpo', {
      width: ANCHO_FORMULARIO,
    });
    const tarjeta = variante('Tarjeta de importe', { Tono: 'Neutro', Tamaño: 'Normal' }).createInstance();
    tarjeta.name = 'Tarjeta · Te tocaría';
    c.appendChild(tarjeta);
    tarjeta.layoutSizingHorizontal = 'FILL';
    const etiqueta = tarjeta.findOne((x) => x.type === 'TEXT' && x.name === 'Texto · Etiqueta');
    if (etiqueta) etiqueta.characters = 'Te tocaría';
    const importe = tarjeta.findOne((x) => x.type === 'TEXT' && x.name === 'Texto · Importe');
    if (importe) importe.characters = '6,50 €';
    const apoyo = tarjeta.findOne((x) => x.type === 'TEXT' && x.name === 'Texto · Apoyo');
    if (apoyo) apoyo.characters = 'Al mes, de 12,99 €';
    const botones = filaDeBotones(c, 'Botones · Aceptar');
    botonEn(botones, 'Botón · Aceptar', 'Primario', 'Aceptar').layoutSizingHorizontal = 'FILL';
    botonEn(botones, 'Botón · Rechazar', 'Peligro secundario', 'Rechazar').layoutSizingHorizontal = 'FILL';
  });
}

/**
 * «Rechazar el gasto»: la confirmación y lo que pasa al rechazar.
 *
 * El título del diálogo va en la tarjeta y los botones los trae la propia
 * «Tarjeta · Diálogo»: aquí solo va el mensaje.
 */
function contenidoRechazarElGasto() {
  return contenido('Contenido · Rechazar el gasto', ANCHO_DIALOGO, (c) => {
    parrafo(
      c,
      'Texto · Mensaje',
      'Saldrás del reparto y se repartirá entre los demás responsables.',
      'Cuerpo',
      { width: ANCHO_DIALOGO },
    );
  });
}

/* ---------- buildResponsables ---------- */

/**
 * Crea los contenidos y las pantallas de los responsables del gasto y de su
 * aceptación.
 *
 * @param {object} page  la página «03 · Pantallas»
 */
function buildResponsables(page) {
  const paginaContenidos = paginaPorNombre('04 · Contenidos');
  figma.currentPage = paginaContenidos;

  const pantallas = [
    ['Ventana · Formulario', 'Responsables del gasto', contenidoResponsables, {
      'Título': 'Responsables',
    }, { 'pestana': 'Gastos' }],
    ['Ventana · Detalle', 'Gasto por aceptar', contenidoGastoPorAceptar, { 'Título': 'Netflix' }, {
      'pestana': 'Gastos',
    }],
    ['Ventana · Detalle', 'Te toca aceptar', contenidoTeTocaAceptar, {
      'Título': 'Te toca aceptar',
    }, { 'pestana': 'Gastos' }],
    ['Diálogo · Confirmar', 'Rechazar el gasto', contenidoRechazarElGasto, {
      'Título': '¿Rechazar «Netflix»?',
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

  /* El diálogo lleva su mensaje en el hueco de la tarjeta: el texto de apoyo
   * de la tarjeta se esconde, porque si no salía dos veces. */
  const instancia = page.children.find((nodo) => nodo.name === 'Pantalla · Rechazar el gasto');
  if (instancia) {
    const apoyo = instancia.findOne((x) => x.type === 'TEXT' && x.name === 'Texto · Apoyo');
    if (apoyo) apoyo.visible = false;
  }
}

/* =============================================================================
 * CuentasDeCasa — generador del prototipo en OpenPencil
 * 43-nuevo-gasto.js — el formulario de «Nuevo gasto» en sus versiones: fijo,
 * variable (con rango y margen), variable por temporadas y puntual.
 *
 * Las cuatro pantallas son instancias de «Ventana · Formulario» con el hueco
 * cambiado por su propio componente «Contenido · …» (página «04 · Contenidos»),
 * hecho solo de instancias de los componentes de D2 y de D6.1.
 * ========================================================================== */

/* ---------- medidas ---------- */

/* Los cinco periodos del desplegable «¿Cada cuánto?», siempre en este orden:
 * el mismo juego en las tres pantallas, para que quien lo usa los tenga
 * siempre a mano. */
const PERIODOS = ['Cada mes', 'Cada dos meses', 'Cada tres meses', 'Cada seis meses', 'Cada año'];

/* ---------- ayudantes ---------- */

/**
 * El selector de tipo del gasto: Fijo, Variable o Puntual, con la opción
 * elegida resaltada.
 *
 * `selectorDeRolesEn` (el de 41-casas.js) deja resaltada siempre la primera
 * opción, porque en el selector de rol la elegida siempre es la primera. Aquí
 * no: en «Nuevo gasto variable» la elegida es «Variable» y en «Nuevo gasto
 * puntual» es «Puntual», así que el resaltado se mueve a la opción elegida.
 *
 * @param {object} padre   donde va el selector
 * @param {string} nombre  el nombre de la capa
 * @param {string} elegido 'Fijo', 'Variable' o 'Puntual'
 * @param {string} estado  'Abierto' (con las tres opciones a la vista) o
 *                         'Cerrado' (solo la elegida)
 */
function selectorDeTipoEn(padre, nombre, elegido, estado) {
  const opciones = ['Fijo', 'Variable', 'Puntual'];
  const selector = selectorDeRolesEn(padre, nombre, estado || 'Abierto', elegido, opciones);

  opciones.forEach((opcion) => {
    const marco = selector.findOne(
      (x) => x.type === 'FRAME' && x.name === 'Segmento · ' + opcion,
    );
    if (!marco) return;
    const esElegida = opcion === elegido;
    /* El fondo y el borde: el elegido se ve claro, los otros, apagados. */
    marco.fills = [tok(esElegida ? 'bg/surface' : 'bg/inset')];
    marco.strokes = [tok(esElegida ? 'border/subtle' : 'bg/inset')];
    const t = marco.findOne((x) => x.type === 'TEXT' && x.name === 'Texto · ' + opcion);
    if (!t) return;
    t.fills = [tok(esElegida ? 'text/primary' : 'text/secondary')];
    /* Y su estilo: el elegido va en fuerte y en grande, como el de arriba; los
     * otros, en pequeño. */
    const estilo = TEXT_STYLES.find((s) => s.name === (esElegida ? 'Cuerpo/Fuerte' : 'Pequeño'));
    if (!estilo) return;
    t.fontName = { family: 'Inter', style: estilo.weight };
    t.fontSize = estilo.size;
    t.lineHeight = { unit: 'PIXELS', value: estilo.line };
    t.letterSpacing = { unit: 'PERCENT', value: 0 };
    t.textStyleId = TEXT_STYLE_IDS[estilo.name];
  });

  return selector;
}

/**
 * El selector de periodo del gasto: cada cuánto se repite, con la opción
 * elegida resaltada.
 *
 * Va **cerrado**: abierto, sus cinco opciones ocupan tres filas (~140 px) y el
 * formulario no cabe en los 390 × 844 (el hueco visible son 652 px) y la fila
 * de «Responsables» se escondería detrás de la barra de acciones.
 *
 * @param {object} padre   donde va el selector
 * @param {string} nombre  el nombre de la capa
 * @param {string} valor   el periodo elegido ('Cada mes', 'Cada año'…)
 * @param {string[]} opciones  los cinco periodos, en orden
 */
function selectorDePeriodoEn(padre, nombre, valor, opciones) {
  const selector = variante('Selector de opciones', { Cantidad: '5', Estado: 'Cerrado' })
    .createInstance();
  selector.name = nombre;
  padre.appendChild(selector);
  selector.layoutSizingHorizontal = 'FILL';

  /* La opción de arriba es la elegida. */
  const elegida = selector.findOne((x) => x.type === 'TEXT' && x.name === 'Texto · Opción');
  if (elegida) elegida.characters = valor;

  /* Y sus cinco opciones, una por segmento. La variante cerrada solo trae el
   * desplegable: los segmentos (y sus textos) están en la variante abierta,
   * así que aquí solo se cambian si están. */
  opciones.forEach((opcion, i) => {
    const texto = selector.findOne(
      (x) => x.type === 'TEXT' && x.name === 'Texto · ' + (i + 1),
    );
    if (texto) texto.characters = opcion;
  });

  return selector;
}

/* ---------- las tarjetas de las franjas de precios ---------- */

/* Las franjas de precios cuelgan de un conjunto de componentes llamado
 * «Tarjeta».
 *
 * El conjunto es lo que espera el criterio del prototipo: las tarjetas de una
 * pantalla se cuentan por el conjunto del que cuelgan, igual que los campos
 * se cuentan por el conjunto «Campo de importe». La `Tarjeta` de D2 es un
 * componente suelto (vive dentro de «Bloque · Tarjeta») y por eso no cuenta;
 * y no se puede tocar: es de D2.
 *
 * Cada franja es una variante del conjunto con sus meses, sus campos y, en la
 * primera, el botón que cambia los meses. */
let CONJUNTO_TARJETAS = null;

/**
 * El componente de una franja de precios: la `Tarjeta · Contenido` de D3 (la
 * que tiene ranura para lo que lleva dentro) con los meses de la franja como
 * título de su cabecera y sus tres importes dentro.
 *
 * @param {string} nombre   el nombre de la variante («Meses=…»)
 * @param {string} meses    los meses de la franja (el título de la tarjeta)
 * @param {string} desde    el importe mínimo
 * @param {string} hasta    el importe máximo
 * @param {string} prevista lo que se prevé
 * @param {boolean} conBoton si lleva el botón «Cambiar meses»
 * @returns {object} el componente de la franja
 */
function componenteDeFranja(nombre, meses, desde, hasta, prevista, conBoton) {
  const franja = comp(nombre, true, ANCHO_FORMULARIO, null);
  franja.fills = [];
  franja.itemSpacing = ESPACIO_1;

  /* La tarjeta de verdad, la de D3: la que tiene ranura para lo que lleva
   * dentro. Su título y su apoyo se tapan: los meses salen en la cabecera,
   * al lado del botón, y aquí no dice nada más (en el componente son textos
   * de ejemplo). */
  const tarjeta = tarjetaConRanuraEn(franja, 'Tarjeta · Contenido', '', '');
  const apoyo = tarjeta.findOne((x) => x.name === 'Texto · Apoyo');
  if (apoyo) apoyo.visible = false;
  /* El título de la tarjeta se tapa: los meses van en la cabecera, dentro de
   * la ranura (dentro de una instancia no se pueden meter capas). */
  const titulo = tarjeta.findOne((x) => x.name === 'Texto · Título');
  if (titulo) titulo.visible = false;

  /* La tarjeta de las franjas va con menos relleno que las de D3: con el
   * relleno normal, este formulario (que es el más largo de los tres) no cabe
   * en el hueco del móvil y lo de abajo quedaría bajo la barra de acciones. */
  relleno(tarjeta, ESPACIO_2);
  tarjeta.itemSpacing = ESPACIO_1;

  /* La ranura: la cabecera de la franja y los tres importes. */
  const ranura = tarjeta.findOne((x) => x.type === 'SLOT' && x.name === 'Contenido');
  if (!ranura) return franja;
  ranura.layoutMode = 'VERTICAL';
  ranura.itemSpacing = ESPACIO_1;
  ranura.counterAxisAlignItems = 'MIN';

  /* La cabecera de la franja: el título (los meses) y, a su derecha, el
   * botón de cambiar los meses. Los dos van en la misma fila, como dice la
   * épica: el botón no sale en una línea aparte debajo del título.
   * La segunda franja no lleva botón: es lo que queda. Su cabecera se queda
   * solo con el título. */
  const cabecera = row(ranura, {
    name: 'Cabecera · ' + meses,
    layoutMode: 'HORIZONTAL',
    itemSpacing: ESPACIO_2,
    counterAxisAlignItems: 'CENTER',
    width: ANCHO_FORMULARIO - ESPACIO_2 * 2,
    /* Sin alto de salida: la cabecera se ajusta a lo que lleva (el botón, 44
     * px; el título, 24 px). */
    height: 0,
    fills: [],
  });
  cabecera.primaryAxisSizingMode = 'FIXED';
  cabecera.counterAxisSizingMode = 'AUTO';
  /* El título a la izquierda y el botón a la derecha. */
  cabecera.primaryAxisAlignItems = 'SPACE_BETWEEN';

  /* Los meses son el título de la franja, así que la capa se llama
   * «Texto · Meses»: se ve de un vistazo qué título es. Y sale como un título
   * de sección, que es lo que es: los meses dan nombre a la franja. */
  const tituloMeses = parrafo(cabecera, 'Texto · Meses', meses, 'Título/Sección', {
    color: 'text/primary',
    width: ANCHO_FORMULARIO - ESPACIO_2 * 2,
  });
  /* El título se estira: si se queda con el ancho que mide su texto, el botón
   * lo empuja y, al ampliar el texto al 200 %, se sale de la fila y se corta.
   * Estirado y con el alto automático (el que deja el `parrafo` con ancho), el
   * título se parte en dos líneas dentro de la fila y el botón sigue a su
   * derecha. */
  tituloMeses.textAutoResize = 'HEIGHT';
  tituloMeses.layoutSizingHorizontal = 'FILL';

  /* El botón, al extremo de la derecha de la cabecera. */
  if (conBoton) {
    const boton = botonEn(cabecera, 'Botón · Cambiar meses', 'Fantasma', 'Cambiar meses');
    boton.layoutSizingHorizontal = 'HUG';
    /* El botón de la franja es el pequeño: su texto va en «Etiqueta» (14
     * px). Con el texto de 16 px del botón de D2 no cabía al lado del
     * título de los meses. */
    const textoBoton = boton.findOne((x) => x.type === 'TEXT' && x.name === 'Texto · Botón');
    const estiloBoton = TEXT_STYLES.find((s) => s.name === 'Etiqueta');
    if (textoBoton && estiloBoton) {
      textoBoton.fontName = { family: 'Inter', style: estiloBoton.weight };
      textoBoton.fontSize = estiloBoton.size;
      textoBoton.lineHeight = { unit: 'PIXELS', value: estiloBoton.line };
      textoBoton.letterSpacing = { unit: 'PERCENT', value: 0 };
      textoBoton.textStyleId = TEXT_STYLE_IDS[estiloBoton.name];
    }
  }

  /* Los tres importes en una fila: el «Se prevé» podría ir en su propia
   * fila, debajo del rango, pero así el formulario mediría 776 px y el hueco
   * del móvil (636 px, sin la barra de acciones) no lo deja: lo de abajo
   * quedaría bajo la barra y no se vería. */
  const rango = row(ranura, {
    name: 'Fila · Rango',
    layoutMode: 'HORIZONTAL',
    itemSpacing: ESPACIO_2,
    counterAxisAlignItems: 'MIN',
    width: ANCHO_FORMULARIO - ESPACIO_2 * 2,
    fills: [],
  });
  rango.primaryAxisSizingMode = 'FIXED';
  rango.counterAxisSizingMode = 'AUTO';
  campoImporteEn(rango, 'Desde', { estado: 'Lleno', importe: desde });
  campoImporteEn(rango, 'Hasta', { estado: 'Lleno', importe: hasta });
  campoImporteEn(rango, 'Se prevé', { estado: 'Lleno', importe: prevista });

  return franja;
}

/**
 * Los componentes de las dos franjas de precios y el conjunto «Tarjeta» del
 * que cuelgan (se crea una sola vez).
 *
 * @param {object} paginaContenidos la página «04 · Contenidos»
 * @returns {object} el conjunto
 */
function conjuntoDeFranjas(paginaContenidos) {
  const verano = componenteDeFranja(
    'Meses=De mayo a septiembre',
    'De mayo a septiembre',
    '60,00 €',
    '90,00 €',
    '90,00 €',
    true,
  );
  const resto = componenteDeFranja(
    'Meses=El resto del año',
    'El resto del año',
    '30,00 €',
    '50,00 €',
    '50,00 €',
    false,
  );
  const conjunto = figma.combineAsVariants([verano, resto], paginaContenidos);
  conjunto.name = 'Tarjeta';
  /* Las variantes se colocan en rejilla, como en el resto de componentes. */
  conjunto.layoutMode = 'NONE';
  verano.x = 0;
  verano.y = 0;
  resto.x = verano.width + ESPACIO_2;
  resto.y = 0;
  conjunto.resize(verano.width * 2 + ESPACIO_2, verano.height);
  CONJUNTO_TARJETAS = conjunto;
  return conjunto;
}

/**
 * La instancia de la franja de unos meses, para la pantalla.
 *
 * @param {object} padre  donde va la franja
 * @param {string} meses  los meses de la franja
 * @returns {object} la instancia
 */
function instanciaDeFranja(padre, meses) {
  const variante = CONJUNTO_TARJETAS.children.find((c) => c.name === 'Meses=' + meses);
  const instancia = variante.createInstance();
  instancia.name = 'Tarjeta · ' + meses;
  padre.appendChild(instancia);
  instancia.layoutSizingHorizontal = 'FILL';
  return instancia;
}

/* ---------- los contenidos ---------- */

/**
 * «Nuevo gasto» (fijo): el nombre, el importe, cada cuánto se repite y desde
 * cuándo.
 */
function contenidoNuevoGasto() {
  return contenido('Contenido · Nuevo gasto', ANCHO_FORMULARIO, (c) => {
    selectorDeTipoEn(c, 'Selector · Tipo', 'Fijo');
    /* Los campos con valor van en el estado «Lleno»: en el estado «Vacío» el
     * componente «Campo» no tiene la capa del valor, y el campo saldría en
     * blanco. */
    campoEn(c, 'Nombre', { estado: 'Lleno', valor: 'IBI' });
    campoImporteEn(c, 'Importe', { importe: '600,00 €' });
    /* El desplegable no trae etiqueta: se le pone una encima. */
    etiquetaEn(c, 'Texto · Periodo', '¿Cada cuánto?');
    selectorDePeriodoEn(c, 'Selector · Periodo', 'Cada año', PERIODOS);
    campoEn(c, 'Desde', { estado: 'Lleno', valor: 'enero de 2026' });
    /* Quién paga y cómo se reparte, en una fila (si no, el formulario no
     * cabe). Cada gasto elige su reparto (decisión del 11/12/2026); viene
     * puesto el de la casa para este tipo de gasto. */
    const responsables = filaEn(c, 'Fila · Responsables', 'Simple', 'Responsables y reparto', 'Todos · Por porcentajes');
    sinAvatar(responsables);
  });
}

/**
 * «Nuevo gasto variable»: además del nombre y el periodo, el rango orientativo
 * y lo que se prevé cada mes (el máximo del rango: se prevé con margen).
 */
function contenidoNuevoGastoVariable() {
  return contenido('Contenido · Nuevo gasto variable', ANCHO_FORMULARIO, (c) => {
    selectorDeTipoEn(c, 'Selector · Tipo', 'Variable');
    campoEn(c, 'Nombre', { estado: 'Lleno', valor: 'Luz' });
    parrafo(c, 'Texto · Sección', '¿Cuánto suele ser?', 'Título/Sección', {
      width: ANCHO_FORMULARIO,
    });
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
    campoImporteEn(rango, 'Desde', { importe: '60,00 €' });
    campoImporteEn(rango, 'Hasta', { importe: '90,00 €' });
    /* Lo que se prevé es el máximo del rango: se prevé con margen y lo que
     * sobra se descuenta el mes siguiente. */
    campoImporteEn(c, 'Se prevé', { importe: '90,00 €' });
    parrafo(
      c,
      'Texto · Ayuda',
      'Mejor con margen: si sobra, se descuenta el mes siguiente.',
      'Pequeño',
      { color: 'text/secondary', width: ANCHO_FORMULARIO },
    );
    /* Los precios por temporada: un variable puede subir en verano. */
    botonEn(c, 'Botón · Poner precios por temporada', 'Fantasma', 'Poner precios por temporada')
      .layoutSizingHorizontal = 'FILL';
    etiquetaEn(c, 'Texto · Periodo', '¿Cada cuánto?');
    selectorDePeriodoEn(c, 'Selector · Periodo', 'Cada mes', PERIODOS);
    /* Quién paga y cómo se reparte, en una fila (si no, el formulario no
     * cabe). Cada gasto elige su reparto (decisión del 11/12/2026); viene
     * puesto el de la casa para este tipo de gasto. */
    const responsables = filaEn(c, 'Fila · Responsables', 'Simple', 'Responsables y reparto', 'Todos · Equitativo');
    sinAvatar(responsables);
    /* Con el botón de los precios por temporada el formulario es más alto y no
     * cabía entero en el hueco: la fila de «Responsables» quedaba detrás de la
     * barra de acciones. Con 8 px entre cosas (en vez de los 12 de
     * `contenido()`) sí cabe. */
    c.itemSpacing = ESPACIO_2;
  });
}

/**
 * «Gasto variable por temporadas»: el mismo formulario de «Nuevo gasto
 * variable», pero con el precio partido en franjas de meses, cada una con su
 * rango y su previsión.
 */
function contenidoGastoVariablePorTemporadas() {
  return contenido('Contenido · Gasto variable por temporadas', ANCHO_FORMULARIO, (c) => {
    /* El selector de tipo va cerrado: con las tres opciones a la vista, este
     * formulario (el más largo de los tres) no cabe en el hueco del móvil y
     * lo de abajo quedaría bajo la barra de acciones. */
    selectorDeTipoEn(c, 'Selector · Tipo', 'Variable', 'Cerrado');
    campoEn(c, 'Nombre', { estado: 'Lleno', valor: 'Luz' });

    /* Las dos franjas: cada una es una tarjeta con sus meses y sus campos. */
    instanciaDeFranja(c, 'De mayo a septiembre');
    instanciaDeFranja(c, 'El resto del año');

    /* Otra franja de meses. */
    botonEn(c, 'Botón · Añadir una franja', 'Fantasma', 'Añadir una franja')
      .layoutSizingHorizontal = 'FILL';
    parrafo(
      c,
      'Texto · Ayuda',
      'Mejor con margen: si sobra, se descuenta el mes siguiente.',
      'Pequeño',
      { color: 'text/secondary', width: ANCHO_FORMULARIO },
    );
    etiquetaEn(c, 'Texto · Periodo', '¿Cada cuánto?');
    selectorDePeriodoEn(c, 'Selector · Periodo', 'Cada mes', PERIODOS);
    /* Quién paga y cómo se reparte, en una fila (si no, el formulario no
     * cabe). Cada gasto elige su reparto (decisión del 11/12/2026); viene
     * puesto el de la casa para este tipo de gasto. */
    const responsables = filaEn(c, 'Fila · Responsables', 'Simple', 'Responsables y reparto', 'Todos · Equitativo');
    sinAvatar(responsables);
    /* Este formulario es el más largo (dos tarjetas con tres campos cada
     * una): va con 4 px entre cosas (en vez de los 12 de `contenido()`) para
     * que todo lo de abajo quepa en el hueco del móvil y nada quede bajo la
     * barra de acciones. */
    c.itemSpacing = ESPACIO_1;
  });
}

/**
 * «Nuevo gasto puntual»: un gasto que no se repite, con el mes en el que se
 * paga.
 */
function contenidoNuevoGastoPuntual() {
  return contenido('Contenido · Nuevo gasto puntual', ANCHO_FORMULARIO, (c) => {
    selectorDeTipoEn(c, 'Selector · Tipo', 'Puntual');
    campoEn(c, 'Nombre', { estado: 'Lleno', valor: 'Pintura del salón' });
    campoImporteEn(c, 'Importe', { importe: '180,00 €' });
    campoEn(c, '¿Cuándo?', { estado: 'Lleno', valor: 'diciembre de 2026' });
    /* Quién paga y cómo se reparte, en una fila (si no, el formulario no
     * cabe). Cada gasto elige su reparto (decisión del 11/12/2026); viene
     * puesto el de la casa para este tipo de gasto. */
    const responsables = filaEn(c, 'Fila · Responsables', 'Simple', 'Responsables y reparto', 'Todos · Por porcentajes');
    sinAvatar(responsables);
    /* El aviso va debajo de la fila: explica por qué aquí no se pregunta cada
     * cuánto se repite. */
    parrafo(c, 'Texto · Aviso', 'Solo una vez: no se repite.', 'Pequeño', {
      color: 'text/secondary',
      width: ANCHO_FORMULARIO,
    });
  });
}

/* ---------- buildNuevoGasto ---------- */

/**
 * Crea los contenidos y las pantallas del formulario de «Nuevo gasto» (fijo,
 * variable, variable por temporadas y puntual).
 *
 * @param {object} page  la página «03 · Pantallas»
 */
function buildNuevoGasto(page) {
  const paginaContenidos = paginaPorNombre('04 · Contenidos');
  figma.currentPage = paginaContenidos;

  /* Las pantallas, a la derecha de las que ya hay. */
  let x = 0;
  page.children.forEach((nodo) => {
    x = Math.max(x, nodo.x + nodo.width);
  });
  x += ESPACIO_8;

  /* Los contenidos van debajo de los que ya hay en la página. */
  let y = 0;
  paginaContenidos.children.forEach((nodo) => {
    y = Math.max(y, nodo.y + nodo.height);
  });
  y += ESPACIO_8;

  /* Las versiones del mismo formulario: lo que cambia es el tipo de gasto
   * que está elegido en el selector de arriba. */
  const pantallas = [
    ['Nuevo gasto', contenidoNuevoGasto],
    ['Nuevo gasto variable', contenidoNuevoGastoVariable],
    ['Gasto variable por temporadas', contenidoGastoVariablePorTemporadas],
    ['Nuevo gasto puntual', contenidoNuevoGastoPuntual],
  ];

  /* Los componentes de las franjas de precios: las dos tarjetas cuelgan del
   * conjunto «Tarjeta». Van antes de las pantallas, porque las pantallas los
   * necesitan para poder instanciarlas. */
  conjuntoDeFranjas(paginaContenidos);

  pantallas.forEach(([nombre, fabrica]) => {
    const pieza = fabrica();
    /* Las cuatro llevan el mismo título: es el mismo formulario con el tipo
     * distinto. */
    const instancia = pantalla(page, 'Ventana · Formulario', nombre, pieza, {
      'Título': 'Nuevo gasto',
    }, { 'pestana': 'Gastos' });
    /* El hueco de la ventana deja libre abajo el sitio de la barra de
     * acciones (88 px, como en el resto de formularios). El hueco viene con 16
     * px de relleno y, sin este margen, el formulario variable se iba 8 px más
     * abajo y la fila de «Responsables» quedaba detrás de la barra. */
    const hueco = huecoDe(instancia);
    if (hueco) {
      hueco.paddingBottom = MARGEN_FORMULARIO;
      /* El hueco conserva su `itemSpacing` (12) al cambiar de componente: con
       * él, lo de abajo quedaba debajo de la barra de acciones. */
      hueco.itemSpacing = pieza.itemSpacing;
      /* El de las temporadas es el formulario más largo (dos tarjetas con
       * tres campos cada una): con 16 px de relleno arriba, la fila de
       * «Responsables» quedaba pegada a la barra de acciones. Con 8 px hay
       * aire de sobra y todo lo de abajo se ve. */
      if (nombre === 'Gasto variable por temporadas') hueco.paddingTop = ESPACIO_2;
    }
    instancia.x = x;
    instancia.y = 0;
    x += ANCHO_PANTALLA + ESPACIO_8;

    /* El contenido se coloca después de la pantalla: al cambiar el hueco,
     * `pantalla()` le deja libre abajo la barra de acciones (88 px) y el
     * contenido crece; si se colocara antes, se solaparía con el siguiente. */
    figma.currentPage = paginaContenidos;
    pieza.x = 0;
    pieza.y = y;
    y += pieza.height + ESPACIO_8;
  });

  /* El conjunto con las tarjetas de las franjas de precios, debajo de los
   * contenidos de estas pantallas. */
  if (CONJUNTO_TARJETAS) {
    figma.currentPage = paginaContenidos;
    CONJUNTO_TARJETAS.x = 0;
    CONJUNTO_TARJETAS.y = y;
  }
}

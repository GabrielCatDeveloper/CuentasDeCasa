/* =============================================================================
 * CuentasDeCasa — generador del prototipo en OpenPencil
 * 43-nuevo-gasto.js — el formulario de «Nuevo gasto» en sus tres versiones:
 * fijo, variable (con rango y margen) y puntual.
 *
 * Las tres pantallas son instancias de «Ventana · Formulario» con el hueco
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
 */
function selectorDeTipoEn(padre, nombre, elegido) {
  const opciones = ['Fijo', 'Variable', 'Puntual'];
  const selector = selectorDeRolesEn(padre, nombre, 'Abierto', elegido, opciones);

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
    const responsables = filaEn(c, 'Fila · Responsables', 'Simple', 'Responsables', 'Todos');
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
    etiquetaEn(c, 'Texto · Periodo', '¿Cada cuánto?');
    selectorDePeriodoEn(c, 'Selector · Periodo', 'Cada mes', PERIODOS);
    const responsables = filaEn(c, 'Fila · Responsables', 'Simple', 'Responsables', 'Todos');
    sinAvatar(responsables);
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
    const responsables = filaEn(c, 'Fila · Responsables', 'Simple', 'Responsables', 'Todos');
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
 * variable y puntual).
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

  /* Las tres versiones del mismo formulario: lo que cambia es el tipo de gasto
   * que está elegido en el selector de arriba. */
  const pantallas = [
    ['Nuevo gasto', contenidoNuevoGasto],
    ['Nuevo gasto variable', contenidoNuevoGastoVariable],
    ['Nuevo gasto puntual', contenidoNuevoGastoPuntual],
  ];

  pantallas.forEach(([nombre, fabrica]) => {
    const pieza = fabrica();
    /* Las tres llevan el mismo título: es el mismo formulario con el tipo
     * distinto. */
    const instancia = pantalla(page, 'Ventana · Formulario', nombre, pieza, {
      'Título': 'Nuevo gasto',
    }, { 'pestana': 'Gastos' });
    /* El hueco de la ventana deja libre abajo el sitio de la barra de
     * acciones (88 px, como en el resto de formularios). El hueco viene con 16
     * px de relleno y, sin este margen, el formulario variable se iba 8 px más
     * abajo y la fila de «Responsables» quedaba detrás de la barra. */
    const hueco = huecoDe(instancia);
    if (hueco) hueco.paddingBottom = MARGEN_FORMULARIO;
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
}

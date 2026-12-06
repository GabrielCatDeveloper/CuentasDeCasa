/* =============================================================================
 * CuentasDeCasa — generador del prototipo en OpenPencil
 * 61-telegram.js — las pantallas de los avisos por Telegram: pedirlos, mandarle
 * el código al bot y el aviso de que ya está enlazado.
 *
 * Las tres son instancias de «Ventana · Detalle» con el hueco cambiado por su
 * propio componente «Contenido · …» (página «04 · Contenidos»), hecho solo de
 * instancias de los componentes de D2 y de textos.
 * ========================================================================== */

/* ---------- los contenidos ---------- */

/**
 * «Avisos por Telegram»: para qué avisa el bot y el botón para pedir el código.
 *
 * @returns {object} el componente «Contenido · Avisos por Telegram»
 */
function contenidoAvisosPorTelegram() {
  return contenido('Contenido · Avisos por Telegram', ANCHO_FORMULARIO, (c) => {
    parrafo(
      c,
      'Texto · Explicación',
      'Te avisaremos por Telegram cuando confirmen lo que pones, cuando haya algo que confirmar y cuando salgan los cargos del mes.',
      'Cuerpo',
      { color: 'text/secondary', width: ANCHO_FORMULARIO },
    );
    botonEn(c, 'Botón · Pedir un código', 'Primario', 'Pedir un código')
      .layoutSizingHorizontal = 'FILL';
  });
}

/**
 * «Código de Telegram»: los dos pasos, el código que hay que mandarle al bot
 * y cuánto tiempo vale.
 *
 * @returns {object} el componente «Contenido · Código de Telegram»
 */
function contenidoCodigoDeTelegram() {
  return contenido('Contenido · Código de Telegram', ANCHO_FORMULARIO, (c) => {
    parrafo(
      c,
      'Texto · Paso 1',
      '1. Abre el bot de CuentasDeCasa en Telegram.',
      'Cuerpo',
      { width: ANCHO_FORMULARIO },
    );
    parrafo(
      c,
      'Texto · Paso 2',
      '2. Mándale esto:',
      'Cuerpo',
      { width: ANCHO_FORMULARIO },
    );

    /* El código va en una tarjeta, con su botón de copiar dentro: así se ve
     * que el botón es del código y no de otra cosa. */
    const tarjeta = tarjetaConRanuraEn(c, 'Tarjeta · Código de Telegram', '/enlazar 482913', '');
    /* El apoyo de la tarjeta se tapa: aquí no dice nada, la caducidad va
     * debajo y si no saldría el texto de ejemplo del componente. */
    const apoyo = tarjeta.findOne((x) => x.name === 'Texto · Apoyo');
    if (apoyo) apoyo.visible = false;
    enRanura(tarjeta, contenidoCopiarElCodigo().createInstance(), 'Botón · Copiar');

    parrafo(
      c,
      'Texto · Caduca',
      'Caduca en 10 minutos.',
      'Pequeño',
      { color: 'text/secondary', width: ANCHO_FORMULARIO },
    );
  });
}

/**
 * «Telegram enlazado»: el aviso de que ya está y el botón para dejar de avisar.
 *
 * El estado no se dice solo con el color: el aviso de éxito lleva su ✓ y su
 * texto (cdc-accesibilidad).
 *
 * @returns {object} el componente «Contenido · Telegram enlazado»
 */
function contenidoTelegramEnlazado() {
  return contenido('Contenido · Telegram enlazado', ANCHO_FORMULARIO, (c) => {
    avisoEn(c, 'Aviso · Éxito', 'Éxito', 'Telegram enlazado: te avisaremos allí.');
    botonEn(c, 'Botón · Dejar de avisarme', 'Peligro', 'Dejar de avisarme')
      .layoutSizingHorizontal = 'FILL';
  });
}

/**
 * El botón de copiar del código del bot: va dentro de la tarjeta, al lado del
 * código, y así se ve que es del código.
 *
 * @returns {object} el componente «Copiar · Código»
 */
function contenidoCopiarElCodigo() {
  /* El ancho de lo que va dentro de la tarjeta: la tarjeta menos sus rellenos.
   * Lo que se meta en la ranura no puede ser más ancho que esto. */
  const anchoRanura = ANCHO_TARJETA - ESPACIO_4 * 2;
  const pieza = comp('Copiar · Código', true, anchoRanura, null);
  pieza.fills = [];
  pieza.itemSpacing = ESPACIO_2;
  botonEn(pieza, 'Botón · Copiar', 'Secundario', 'Copiar').layoutSizingHorizontal = 'FILL';
  return pieza;
}

/* ---------- buildTelegram ---------- */

/**
 * Crea los contenidos y las pantallas de los avisos por Telegram: pedirlos,
 * mandarle el código al bot y el aviso de que ya está enlazado.
 *
 * @param {object} page  la página «03 · Pantallas»
 */
function buildTelegram(page) {
  const paginaContenidos = paginaPorNombre('04 · Contenidos');
  figma.currentPage = paginaContenidos;

  /* Los contenidos, al final de los que ya hay en la página. */
  let y = 0;
  paginaContenidos.children.forEach((nodo) => {
    y = Math.max(y, nodo.y + nodo.height);
  });
  y += ESPACIO_8;

  const piezas = [
    ['Avisos por Telegram', contenidoAvisosPorTelegram()],
    ['Código de Telegram', contenidoCodigoDeTelegram()],
    ['Telegram enlazado', contenidoTelegramEnlazado()],
  ];

  /* Las pantallas, a la derecha de las que ya hay. */
  figma.currentPage = page;
  let x = 0;
  page.children.forEach((nodo) => {
    x = Math.max(x, nodo.x + nodo.width);
  });
  x += ESPACIO_8;

  /* Las tres son ajustes de la casa, así que van en la pestaña «Inicio» y con
   * el mismo título en la barra: las tres son lo mismo, en tres momentos. */
  piezas.forEach(([nombre, pieza]) => {
    const instancia = pantalla(
      page,
      'Ventana · Detalle',
      nombre,
      pieza,
      { 'Título': 'Avisos por Telegram' },
      { 'pestana': 'Inicio' },
    );
    instancia.x = x;
    instancia.y = 0;
    x += ANCHO_PANTALLA + ESPACIO_8;
  });

  /* Los contenidos se colocan al final: al cambiar el hueco, su alto crece. */
  figma.currentPage = paginaContenidos;
  piezas.forEach(([, pieza]) => {
    pieza.x = 0;
    pieza.y = y;
    y += pieza.height + ESPACIO_8;
  });

  /* El componente del botón de copiar también se queda en la página de los
   * contenidos: la ranura de la tarjeta solo admite instancias. */
  const copia = paginaContenidos.children.find((nodo) => nodo.name === 'Copiar · Código');
  if (copia) {
    copia.x = 0;
    copia.y = y;
  }
}

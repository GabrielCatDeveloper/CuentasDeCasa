/* =============================================================================
 * CuentasDeCasa — generador del prototipo en OpenPencil
 * 61-telegram.js — las pantallas de los avisos por Telegram: pedirlos, mandarle
 * el código al bot y el aviso de que ya está enlazado.
 *
 * Las tres son instancias de «Ventana · Detalle» con el hueco cambiado por su
 * propio componente «Contenido · …» (página «05 · Descartado»), hecho solo de
 * instancias de los componentes de D2 y de textos.
 *
 * Van en la página «05 · Descartado» porque lo que se ha dibujado y se ha
 * dejado fuera de momento no se desarrolla: no sale en «03 · Pantallas».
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
    botonEn(c, 'Botón · Dejar de avisarme', 'Peligro secundario', 'Dejar de avisarme')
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
 * Crea el texto de la página, los contenidos y las pantallas de los avisos por
 * Telegram: pedirlos, mandarle el código al bot y el aviso de que ya está
 * enlazado.
 *
 * Todo va en la página «05 · Descartado»: lo que se ha dibujado y se ha dejado
 * fuera de momento no se desarrolla.
 *
 * @param {object} page  la página «05 · Descartado»
 */
function buildTelegram(page) {
  figma.currentPage = page;

  /* El texto de la página, arriba del todo, con el estilo del subtítulo de
   * «00 · Fundamentos». */
  const subtitulo = texto(page, {
    name: 'Subtítulo · Descartado',
    characters: 'Lo que se ha dibujado y se ha dejado fuera de momento. No se desarrolla.',
    size: 16,
    weight: 'Regular',
    fills: [tok('text/secondary')],
    x: 40,
    y: 40,
  }, 'Cuerpo');

  const piezas = [
    ['Avisos por Telegram', contenidoAvisosPorTelegram()],
    ['Código de Telegram', contenidoCodigoDeTelegram()],
    ['Telegram enlazado', contenidoTelegramEnlazado()],
  ];

  /* Las pantallas, a la derecha de lo que ya hay en la página. */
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

  /* Los contenidos, en una columna debajo del texto de la página. Se colocan
   * al final: al cambiar el hueco, su alto crece. */
  let y = subtitulo.y + subtitulo.height + ESPACIO_8;
  piezas.forEach(([, pieza]) => {
    pieza.x = 40;
    pieza.y = y;
    y += pieza.height + ESPACIO_8;
  });

  /* El componente del botón de copiar también se queda en esta página: la
   * ranura de la tarjeta solo admite instancias. */
  const copia = page.children.find((nodo) => nodo.name === 'Copiar · Código');
  if (copia) {
    copia.x = 40;
    copia.y = y;
  }
}

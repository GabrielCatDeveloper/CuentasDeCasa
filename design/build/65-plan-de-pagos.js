/* =============================================================================
 * CuentasDeCasa — generador del prototipo en OpenPencil
 * 65-plan-de-pagos.js — el plan de pagos de una persona de la casa: el
 * formulario donde un admin parte lo que alguien tiene que poner en el bote y
 * la casa que enseña los plazos.
 *
 * El servidor todavía no lo tiene: el prototipo lo dibuja para validarlo.
 *
 * Son pantallas nuevas, instancias de su ventana con el hueco cambiado por su
 * propio componente «Contenido · …» (página «04 · Contenidos»), hecho solo de
 * instancias de los componentes de D2 y de textos.
 * ========================================================================== */

/* ---------- los contenidos ---------- */

/**
 * «Plan de pagos»: lo que alguien tiene que poner y en cuántos plazos.
 *
 * Cada plazo es un grupo con su título y los dos campos en una fila, como los
 * «Desde» y «Hasta» de «Nuevo gasto variable».
 *
 * @returns {object} el componente «Contenido · Plan de pagos»
 */
function contenidoPlanDePagos() {
  return contenido('Contenido · Plan de pagos', ANCHO_FORMULARIO, (c) => {
    parrafo(c, 'Texto · Resumen', 'Bea tiene 90,00 € por poner en el bote.', 'Cuerpo', {
      width: ANCHO_FORMULARIO,
    });

    const plazos = [
      ['Plazo 1', '40,00 €', '10 de diciembre'],
      ['Plazo 2', '50,00 €', '10 de enero'],
    ];
    plazos.forEach(([plazo, importe, fecha]) => {
      parrafo(c, 'Texto · ' + plazo, plazo, 'Título/Sección', {
        width: ANCHO_FORMULARIO,
      });
      const fila = row(c, {
        name: 'Fila · ' + plazo,
        layoutMode: 'HORIZONTAL',
        itemSpacing: ESPACIO_2,
        counterAxisAlignItems: 'MIN',
        width: ANCHO_FORMULARIO,
        fills: [],
      });
      fila.primaryAxisSizingMode = 'FIXED';
      fila.counterAxisSizingMode = 'AUTO';
      campoImporteEn(fila, 'Importe', { estado: 'Lleno', importe: importe });
      campoEn(fila, 'Antes del', { estado: 'Lleno', valor: fecha });
    });

    botonEn(c, 'Botón · Añadir un plazo', 'Fantasma', 'Añadir un plazo')
      .layoutSizingHorizontal = 'FILL';

    /* La ayuda va como texto aparte: el «Campo de importe» no tiene capa de
     * ayuda (solo el «Campo» de texto la tiene). */
    parrafo(c, 'Texto · Ayuda', 'Los plazos tienen que sumar 90,00 €.', 'Pequeño', {
      color: 'text/secondary',
      width: ANCHO_FORMULARIO,
    });
  });
}

/**
 * «Casa con plan de pagos»: la casa de siempre, con los plazos debajo de lo
 * que falta por poner.
 *
 * @returns {object} el componente «Contenido · Casa con plan de pagos»
 */
function contenidoCasaConPlanDePagos() {
  return contenido('Contenido · Casa con plan de pagos', ANCHO_FORMULARIO, (c) => {
    /* La tarjeta de lo que falta: el importe va en el color del texto y la
     * etiqueta «Aún tienes que poner en el bote» lo dice con palabras, para
     * que no dependa del color.
     *
     * Aquí los dos plazos van dentro de la tarjeta, debajo del importe, así
     * que hace falta una tarjeta con hueco: la «Tarjeta de importe» no lo
     * tiene y en ella no cabe ni un plazo más. */
    const debe = tarjetaConRanuraEn(
      c,
      'Tarjeta · Aún tienes que poner',
      'Aún tienes que poner en el bote',
      '',
    );
    /* El apoyo de la tarjeta se tapa: aquí no dice nada (en el componente es
     * un texto de ejemplo). */
    const apoyo = debe.findOne((x) => x.name === 'Texto · Apoyo');
    if (apoyo) apoyo.visible = false;
    /* La etiqueta sale como en la «Tarjeta de importe» de la pantalla
     * «Casa»: pequeña y en gris, para que el importe sea lo que manda. Y se
     * estira al ancho de la tarjeta, como el título de las demás tarjetas:
     * si no, al ampliar el texto al 200 % se sale de la tarjeta. */
    const etiqueta = debe.findOne((x) => x.name === 'Texto · Título');
    if (etiqueta) {
      etiqueta.name = 'Texto · Etiqueta';
      etiqueta.textAutoResize = 'HEIGHT';
      etiqueta.layoutSizingHorizontal = 'FILL';
      const estilo = TEXT_STYLES.find((s) => s.name === 'Etiqueta');
      if (estilo) {
        etiqueta.fontName = { family: 'Inter', style: estilo.weight };
        etiqueta.fontSize = estilo.size;
        etiqueta.lineHeight = { unit: 'PIXELS', value: estilo.line };
        etiqueta.letterSpacing = { unit: 'PERCENT', value: 0 };
        etiqueta.textStyleId = TEXT_STYLE_IDS[estilo.name];
        etiqueta.fills = [tok('text/secondary')];
      }
    }

    /* El importe y los dos plazos, dentro de la tarjeta: el importe arriba y
     * los plazos debajo, uno por línea y con el mismo estilo los dos.
     *
     * Los tres se estiran al ancho de la tarjeta y crecen hacia abajo: al
     * ampliar el texto al 200 % se parten en dos líneas dentro de la tarjeta
     * (que crece con ellos) en vez de salirse de ella. */
    const ranura = debe.findOne((x) => x.type === 'SLOT' && x.name === 'Contenido');
    if (ranura) {
      ranura.counterAxisAlignItems = 'MIN';
      ranura.itemSpacing = ESPACIO_1;
      /* El ancho de dentro de la tarjeta: la menos sus rellenos. */
      const ancho = ANCHO_FORMULARIO - ESPACIO_4 * 2;
      /* El importe va en el color del texto: la etiqueta de arriba ya dice que
       * es lo que falta por poner, y el rojo se queda para el error y para lo
       * que no tiene vuelta atrás. */
      parrafo(ranura, 'Texto · Importe', '90,00 €', 'Importe/Grande', {
        color: 'text/primary',
        width: ancho,
      }).layoutSizingHorizontal = 'FILL';
      parrafo(ranura, 'Texto · Plazo 1', '40,00 € antes del 10 de diciembre', 'Pequeño', {
        color: 'text/secondary',
        width: ancho,
      }).layoutSizingHorizontal = 'FILL';
      parrafo(ranura, 'Texto · Plazo 2', '50,00 € antes del 10 de enero', 'Pequeño', {
        color: 'text/secondary',
        width: ancho,
      }).layoutSizingHorizontal = 'FILL';
    }

    /* El botón va justo debajo de la tarjeta: como los plazos van dentro de
     * ella, sale debajo de los plazos. Dentro de una instancia no se pueden
     * añadir capas, así que no puede ir dentro de la tarjeta. */
    botonEn(c, 'Botón · Poner dinero', 'Primario', 'Poner dinero')
      .layoutSizingHorizontal = 'FILL';

    /* Las secciones de la casa, las mismas que en la pantalla «Casa». */
    const esteMes = filaEn(
      c,
      'Fila · Este mes',
      'Simple',
      'Este mes',
      'Falta por pagar 142,49 € de 172,49 €',
    );
    sinAvatar(esteMes);
    const miembros = filaEn(c, 'Fila · Miembros', 'Simple', 'Miembros', null);
    sinAvatar(miembros);
    const reparto = filaEn(
      c,
      'Fila · Reparto',
      'Simple',
      'Reparto',
      'Fijos por porcentajes · Variables equitativo',
    );
    sinAvatar(reparto);
  });
}

/* ---------- buildPlanDePagos ---------- */

/**
 * Crea los contenidos y las pantallas del plan de pagos: el formulario donde
 * un admin parte lo que alguien tiene que poner en el bote y la casa que
 * muestra los plazos.
 *
 * @param {object} page  la página «03 · Pantallas»
 */
function buildPlanDePagos(page) {
  const paginaContenidos = paginaPorNombre('04 · Contenidos');
  figma.currentPage = paginaContenidos;

  /* Los contenidos, al final de los que ya hay en la página. */
  let y = 0;
  paginaContenidos.children.forEach((nodo) => {
    y = Math.max(y, nodo.y + nodo.height);
  });
  y += ESPACIO_8;

  const piezas = [
    ['Plan de pagos', 'Ventana · Formulario', { 'Título': 'Plan de pagos de Bea' }, contenidoPlanDePagos],
    ['Casa con plan de pagos', 'Ventana · App', { Casa: 'Piso Gràcia' }, contenidoCasaConPlanDePagos],
  ];

  const contenidos = piezas.map(([nombre, ventana, textos, fabrica]) => {
    const pieza = fabrica();
    pieza.x = 0;
    pieza.y = y;
    y += pieza.height + ESPACIO_8;
    return [nombre, ventana, textos, pieza];
  });

  /* Las pantallas, a la derecha de las que ya hay. */
  figma.currentPage = page;
  let x = 0;
  page.children.forEach((nodo) => {
    x = Math.max(x, nodo.x + nodo.width);
  });
  x += ESPACIO_8;

  contenidos.forEach(([nombre, ventana, textos, pieza]) => {
    /* Las dos son pantallas de la casa: van en la pestaña «Inicio». */
    const instancia = pantalla(page, ventana, nombre, pieza, textos, { 'pestana': 'Inicio' });
    instancia.x = x;
    instancia.y = 0;
    x += ANCHO_PANTALLA + ESPACIO_8;
  });
}

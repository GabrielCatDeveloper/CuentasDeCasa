/* =============================================================================
 * CuentasDeCasa — generador del prototipo en OpenPencil
 * 46-mes.js — la pantalla de «Este mes»: lo que toca este mes, lo que ya está
 * pagado y lo que falta.
 *
 * La pantalla es una instancia de «Ventana · App» con el hueco cambiado por su
 * propio componente «Contenido · Este mes» (página «04 · Contenidos»), hecho solo
 * de instancias de los componentes de D2 y de D6.1.
 * ========================================================================== */

/* ---------- el contenido ---------- */

/**
 * «Este mes»: lo previsto, lo pagado y lo que falta, con los pagos en tres
 * secciones: los que hay que pagar, los que ya están pagados y los que no se
 * pagan.
 *
 * Lo que no se ha pagado no ha pasado: el agua está aplazada (sigue
 * pendiente), la luz, el jabón y el Netflix están previstos, el internet está
 * pagado con el bote y el gimnasio no se paga este mes (no cuenta ni para lo
 * previsto ni para lo que falta).
 *
 * @returns {object} el componente «Contenido · Este mes»
 */
function contenidoEsteMes() {
  const c = contenido('Contenido · Este mes', ANCHO_FORMULARIO, (c) => {
    /* ---------- la cabecera del mes ---------- */

    const cabecera = row(c, {
      name: 'Mes · Cabecera',
      layoutMode: 'HORIZONTAL',
      itemSpacing: ESPACIO_2,
      primaryAxisAlignItems: 'SPACE_BETWEEN',
      counterAxisAlignItems: 'CENTER',
      width: ANCHO_FORMULARIO,
      fills: [],
    });
    /* La cabecera ocupa siempre el ancho del hueco: si no, el mes no queda
     * entre las dos flechas. */
    cabecera.primaryAxisSizingMode = 'FIXED';
    cabecera.counterAxisSizingMode = 'AUTO';

    /* Las flechas del mes: un marco de 44 × 44 (el área pulsable) con el
     * chevron dentro, como la flecha de «volver» de la barra superior. */
    const anterior = frame(cabecera, {
      name: 'Zona · Mes anterior',
      layoutMode: 'HORIZONTAL',
      itemSpacing: 0,
      width: ALTO_BOTON,
      height: ALTO_BOTON,
      primaryAxisSizingMode: 'FIXED',
      counterAxisSizingMode: 'FIXED',
      primaryAxisAlignItems: 'CENTER',
      counterAxisAlignItems: 'CENTER',
      fills: [],
    });
    chevronEn(anterior, 'izquierda', ESPACIO_6, tok('text/secondary'), 'Icono · Mes anterior');

    /* El mes, en el hueco que dejan las dos flechas. */
    parrafo(cabecera, 'Texto · Mes', 'diciembre de 2026', 'Cuerpo/Fuerte', {
      width: ANCHO_FORMULARIO - ALTO_BOTON * 2 - ESPACIO_2 * 2,
      align: 'CENTER',
    });

    const siguiente = frame(cabecera, {
      name: 'Zona · Mes siguiente',
      layoutMode: 'HORIZONTAL',
      itemSpacing: 0,
      width: ALTO_BOTON,
      height: ALTO_BOTON,
      primaryAxisSizingMode: 'FIXED',
      counterAxisSizingMode: 'FIXED',
      primaryAxisAlignItems: 'CENTER',
      counterAxisAlignItems: 'CENTER',
      fills: [],
    });
    chevronEn(siguiente, 'derecha', ESPACIO_6, tok('text/secondary'), 'Icono · Mes siguiente');

    /* ---------- las tres tesoras del mes ---------- */

    const resumen = row(c, {
      name: 'Resumen · Mes',
      layoutMode: 'HORIZONTAL',
      itemSpacing: ESPACIO_2,
      width: ANCHO_FORMULARIO,
      fills: [],
    });
    /* Las tres tesoras caben justas: 3 × 114 + 2 × 8 = 358. */
    resumen.primaryAxisSizingMode = 'FIXED';
    resumen.counterAxisSizingMode = 'AUTO';

    /* Lo previsto: lo que falta (35,00 + 90,00 + 4,50 + 12,99 = 142,49 €) más
     * lo ya pagado (30,00 €) son 172,49 €. */
    const previsto = variante('Tarjeta de importe', { Tono: 'Neutro', Tamaño: 'Pequeño' })
      .createInstance();
    previsto.name = 'Tarjeta · Previsto';
    resumen.appendChild(previsto);
    previsto.layoutSizingHorizontal = 'FIXED';
    const etiquetaPrevisto = previsto.findOne(
      (x) => x.type === 'TEXT' && x.name === 'Texto · Etiqueta',
    );
    if (etiquetaPrevisto) etiquetaPrevisto.characters = 'Previsto';
    const importePrevisto = previsto.findOne(
      (x) => x.type === 'TEXT' && x.name === 'Texto · Importe',
    );
    if (importePrevisto) importePrevisto.characters = '172,49 €';
    const apoyoPrevisto = previsto.findOne((x) => x.type === 'TEXT' && x.name === 'Texto · Apoyo');
    if (apoyoPrevisto) apoyoPrevisto.visible = false;

    /* Lo pagado: solo el internet. */
    const pagado = variante('Tarjeta de importe', { Tono: 'Neutro', Tamaño: 'Pequeño' })
      .createInstance();
    pagado.name = 'Tarjeta · Pagado';
    resumen.appendChild(pagado);
    pagado.layoutSizingHorizontal = 'FIXED';
    const etiquetaPagado = pagado.findOne(
      (x) => x.type === 'TEXT' && x.name === 'Texto · Etiqueta',
    );
    if (etiquetaPagado) etiquetaPagado.characters = 'Pagado';
    const importePagado = pagado.findOne((x) => x.type === 'TEXT' && x.name === 'Texto · Importe');
    if (importePagado) importePagado.characters = '30,00 €';
    const apoyoPagado = pagado.findOne((x) => x.type === 'TEXT' && x.name === 'Texto · Apoyo');
    if (apoyoPagado) apoyoPagado.visible = false;

    /* Lo que falta: lo previsto que todavía no se ha pagado. */
    const falta = variante('Tarjeta de importe', { Tono: 'Neutro', Tamaño: 'Pequeño' })
      .createInstance();
    falta.name = 'Tarjeta · Falta';
    resumen.appendChild(falta);
    falta.layoutSizingHorizontal = 'FIXED';
    const etiquetaFalta = falta.findOne(
      (x) => x.type === 'TEXT' && x.name === 'Texto · Etiqueta',
    );
    if (etiquetaFalta) etiquetaFalta.characters = 'Falta';
    const importeFalta = falta.findOne((x) => x.type === 'TEXT' && x.name === 'Texto · Importe');
    if (importeFalta) importeFalta.characters = '142,49 €';
    const apoyoFalta = falta.findOne((x) => x.type === 'TEXT' && x.name === 'Texto · Apoyo');
    if (apoyoFalta) apoyoFalta.visible = false;

    /* ---------- lo que falta por pagar ---------- */

    parrafo(c, 'Texto · Sección', 'Por pagar', 'Título/Sección', {
      width: ANCHO_FORMULARIO,
    });

    const porPagar = stack(c, {
      name: 'Filas · Por pagar',
      layoutMode: 'VERTICAL',
      itemSpacing: ESPACIO_2,
      width: ANCHO_FORMULARIO,
      fills: [],
    });
    porPagar.counterAxisSizingMode = 'FIXED';
    porPagar.primaryAxisSizingMode = 'AUTO';

    /* El agua se podrá en noviembre y sale en diciembre, pero sigue pendiente. */
    const agua = filaDeGastoEn(porPagar, 'Fila · Agua', 'Con estado', 'Agua', '', '35,00 €');
    const detalleAgua = agua.findOne((x) => x.type === 'TEXT' && x.name === 'Texto · Detalle');
    if (detalleAgua) detalleAgua.visible = false;
    distintivoDeFilaEn(agua, 'Aplazado', 'Aplazado de noviembre');

    /* La luz, el jabón y el Netflix están previstos: todavía no se han pagado. */
    const luz = filaDeGastoEn(porPagar, 'Fila · Luz', 'Con estado', 'Luz', '', '90,00 €');
    const detalleLuz = luz.findOne((x) => x.type === 'TEXT' && x.name === 'Texto · Detalle');
    if (detalleLuz) detalleLuz.visible = false;
    distintivoDeFilaEn(luz, 'Pendiente', 'Previsto');

    const jabon = filaDeGastoEn(porPagar, 'Fila · Jabón', 'Con estado', 'Jabón', '', '4,50 €');
    const detalleJabon = jabon.findOne((x) => x.type === 'TEXT' && x.name === 'Texto · Detalle');
    if (detalleJabon) detalleJabon.visible = false;
    distintivoDeFilaEn(jabon, 'Pendiente', 'Previsto');

    const netflix = filaDeGastoEn(
      porPagar,
      'Fila · Netflix',
      'Con estado',
      'Netflix',
      '',
      '12,99 €',
    );
    const detalleNetflix = netflix.findOne(
      (x) => x.type === 'TEXT' && x.name === 'Texto · Detalle',
    );
    if (detalleNetflix) detalleNetflix.visible = false;
    distintivoDeFilaEn(netflix, 'Pendiente', 'Previsto');

    /* ---------- lo que ya está pagado ---------- */

    parrafo(c, 'Texto · Sección', 'Pagado', 'Título/Sección', {
      width: ANCHO_FORMULARIO,
    });

    const loPagado = stack(c, {
      name: 'Filas · Pagado',
      layoutMode: 'VERTICAL',
      itemSpacing: ESPACIO_2,
      width: ANCHO_FORMULARIO,
      fills: [],
    });
    loPagado.counterAxisSizingMode = 'FIXED';
    loPagado.primaryAxisSizingMode = 'AUTO';

    /* El internet: pagado con el bote. */
    const internet = filaDeGastoEn(
      loPagado,
      'Fila · Internet',
      'Con estado',
      'Internet',
      '',
      '30,00 €',
    );
    const detalleInternet = internet.findOne(
      (x) => x.type === 'TEXT' && x.name === 'Texto · Detalle',
    );
    if (detalleInternet) detalleInternet.visible = false;
    distintivoDeFilaEn(internet, 'Pagado', 'Pagado con el bote');

    /* ---------- lo que no se paga ---------- */

    parrafo(c, 'Texto · Sección', 'No se paga', 'Título/Sección', {
      width: ANCHO_FORMULARIO,
    });

    const noSePaga = stack(c, {
      name: 'Filas · No se paga',
      layoutMode: 'VERTICAL',
      itemSpacing: ESPACIO_2,
      width: ANCHO_FORMULARIO,
      fills: [],
    });
    noSePaga.counterAxisSizingMode = 'FIXED';
    noSePaga.primaryAxisSizingMode = 'AUTO';

    /* El gimnasio no se paga este mes: no cuenta ni para lo previsto ni para
     * lo que falta. */
    const gimnasio = filaDeGastoEn(
      noSePaga,
      'Fila · Gimnasio',
      'Con estado',
      'Gimnasio',
      '',
      '25,00 €',
    );
    const detalleGimnasio = gimnasio.findOne(
      (x) => x.type === 'TEXT' && x.name === 'Texto · Detalle',
    );
    if (detalleGimnasio) detalleGimnasio.visible = false;
    distintivoDeFilaEn(gimnasio, 'No se paga', 'No se paga');
  });

  /* El contenido va apretado: con el espaciado de 12 que usa `contenido()` la
   * pantalla se salía y la última fila (la del gimnasio) quedaba tapada. */
  c.itemSpacing = ESPACIO_2;
  return c;
}

/* ---------- buildMes ---------- */

/**
 * Crea el contenido y la pantalla de «Este mes»: lo que toca este mes, lo que ya está pagado y lo
 * que falta.
 *
 * @param {object} page  la página «03 · Pantallas»
 */
function buildMes(page) {
  const paginaContenidos = paginaPorNombre('04 · Contenidos');
  figma.currentPage = paginaContenidos;

  const pieza = contenidoEsteMes();

  /* El contenido va debajo de los que ya hay en la página. */
  let y = 0;
  paginaContenidos.children.forEach((nodo) => {
    y = Math.max(y, nodo.y + nodo.height);
  });
  y += ESPACIO_8;
  pieza.x = 0;
  pieza.y = y;

  /* La pantalla, a la derecha de las que ya hay. */
  figma.currentPage = page;
  let x = 0;
  page.children.forEach((nodo) => {
    x = Math.max(x, nodo.x + nodo.width);
  });
  x += ESPACIO_8;

  const instancia = pantalla(page, 'Ventana · App', 'Este mes', pieza, { Casa: 'Piso Gràcia' }, {
    pestana: 'Pagos',
  });
  instancia.x = x;
  instancia.y = 0;
}

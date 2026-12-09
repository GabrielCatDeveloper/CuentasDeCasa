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
    /* La tarjeta de lo que falta, igual que en «Casa», con los dos plazos
     * debajo del importe: una línea por plazo. */
    const debe = variante('Tarjeta de importe', { Tono: 'Debe', Tamaño: 'Normal' }).createInstance();
    debe.name = 'Tarjeta · Aún tienes que poner';
    c.appendChild(debe);
    debe.layoutSizingHorizontal = 'FILL';
    const etiqueta = debe.findOne((x) => x.name === 'Texto · Etiqueta');
    if (etiqueta) etiqueta.characters = 'Aún tienes que poner en el bote';
    const importe = debe.findOne((x) => x.name === 'Texto · Importe');
    if (importe) importe.characters = '90,00 €';
    /* El apoyo de la tarjeta, que estaba tapado, es el primer plazo. */
    const apoyo = debe.findOne((x) => x.name === 'Texto · Apoyo');
    if (apoyo) {
      apoyo.visible = true;
      apoyo.characters = '40,00 € antes del 10 de diciembre';
    }
    /* El segundo plazo va debajo, con su propio texto. */
    parrafo(c, 'Texto · Plazo 2', '50,00 € antes del 10 de enero', 'Pequeño', {
      color: 'text/secondary',
      width: ANCHO_FORMULARIO,
    });

    /* Las tres secciones de la casa, las mismas que en la pantalla «Casa». */
    const miembros = filaEn(c, 'Fila · Miembros', 'Simple', 'Miembros', null);
    sinAvatar(miembros);
    const gastos = filaEn(c, 'Fila · Gastos', 'Simple', 'Gastos', null);
    sinAvatar(gastos);
    const reparto = filaEn(
      c,
      'Fila · Reparto',
      'Simple',
      'Reparto',
      'Fijos a partes iguales · Variables por ingresos',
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

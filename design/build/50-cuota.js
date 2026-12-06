/* =============================================================================
 * CuentasDeCasa — generador del prototipo en OpenPencil
 * 50-cuota.js — lo que le toca poner a cada persona este mes y qué hacer con
 * lo que le sobra.
 *
 * Las dos pantallas son instancias de su ventana con el hueco cambiado por su
 * propio componente «Contenido · …» (página «04 · Contenidos»), hecho solo de
 * instancias de los componentes de D2, de D6.1 y del «Opción» de D8.1.
 * ========================================================================== */

/* ---------- los contenidos ---------- */

/**
 * «Tu cuota»: lo que le toca poner a Carlos este mes.
 *
 * La cuota son sus partes de los cargos del mes menos lo que tenía a favor:
 * 30,00 € de la luz + 10,00 € del internet + 1,50 € del jabón = 41,50 €, y con
 * los 2,56 € que ya tenía a favor descontados son 38,94 €.
 *
 * El Netflix no lo paga él y el IBI lo va apartando el bote: ninguno de los
 * dos le toca este mes, así que su importe es una raya.
 *
 * @returns {object} el componente «Contenido · Tu cuota»
 */
function contenidoTuCuota() {
  const c = contenido('Contenido · Tu cuota', ANCHO_FORMULARIO, (c) => {
    /* ---------- la tarjeta de la cuota ---------- */

    /* La cuota no es una deuda: lo que no se ha pagado no ha pasado, así que
     * va en tono neutro (el rojo es para lo que de verdad se debe). */
    const tarjeta = variante('Tarjeta de importe', { Tono: 'Neutro', Tamaño: 'Normal' })
      .createInstance();
    tarjeta.name = 'Tarjeta · Tu cuota';
    c.appendChild(tarjeta);
    tarjeta.layoutSizingHorizontal = 'FILL';
    /* La etiqueta del tono («Debe») se cambia por la de la épica. */
    const etiqueta = tarjeta.findOne((x) => x.type === 'TEXT' && x.name === 'Texto · Etiqueta');
    if (etiqueta) etiqueta.characters = 'Este mes te toca poner';
    const importe = tarjeta.findOne((x) => x.type === 'TEXT' && x.name === 'Texto · Importe');
    if (importe) importe.characters = '38,94 €';
    const apoyo = tarjeta.findOne((x) => x.type === 'TEXT' && x.name === 'Texto · Apoyo');
    if (apoyo) apoyo.characters = 'Ya descontados 2,56 € a tu favor';

    /* ---------- las cinco filas ---------- */

    const filas = stack(c, {
      name: 'Filas · Cuota',
      layoutMode: 'VERTICAL',
      itemSpacing: ESPACIO_2,
      width: ANCHO_FORMULARIO,
      fills: [],
    });
    filas.counterAxisSizingMode = 'FIXED';
    filas.primaryAxisSizingMode = 'AUTO';

    /* Las tres primeras no llevan detalle: `filaDeGastoEn` solo cambia el
     * texto del detalle, no lo tapa, así que hay que taparlo a mano. */
    const luz = filaDeGastoEn(filas, 'Fila · Luz', 'Normal', 'Luz', '', '30,00 €');
    const detalleLuz = luz.findOne((x) => x.type === 'TEXT' && x.name === 'Texto · Detalle');
    if (detalleLuz) detalleLuz.visible = false;

    const internet = filaDeGastoEn(filas, 'Fila · Internet', 'Normal', 'Internet', '', '10,00 €');
    const detalleInternet = internet.findOne(
      (x) => x.type === 'TEXT' && x.name === 'Texto · Detalle',
    );
    if (detalleInternet) detalleInternet.visible = false;

    const jabon = filaDeGastoEn(filas, 'Fila · Jabón', 'Normal', 'Jabón', '', '1,50 €');
    const detalleJabon = jabon.findOne((x) => x.type === 'TEXT' && x.name === 'Texto · Detalle');
    if (detalleJabon) detalleJabon.visible = false;

    /* El Netflix no lo paga Carlos: el importe es una raya y el detalle dice
     * por qué. */
    filaDeGastoEn(filas, 'Fila · Netflix', 'Normal', 'Netflix', 'No eres responsable', '—');

    /* El IBI lo va apartando el bote: tampoco le toca este mes. */
    filaDeGastoEn(
      filas,
      'Fila · IBI (reserva)',
      'Normal',
      'IBI (reserva)',
      'Lo va apartando el bote',
      '—',
    );

    /* ---------- los dos botones ---------- */

    const botones = filaDeBotones(c, 'Botones · Cuota');
    botonEn(botones, 'Botón · Poner dinero', 'Primario', 'Poner dinero').layoutSizingHorizontal =
      'FILL';
    botonEn(botones, 'Botón · Lo que me sobre', 'Fantasma', 'Lo que me sobre')
      .layoutSizingHorizontal = 'FILL';
  });

  /* El contenido va apretado: con los 8 px que pide el brief (en vez de los
   * 12 que usa `contenido()`) la tarjeta, las cinco filas y los dos botones
   * caben enteros en el hueco y sobra sitio. */
  c.itemSpacing = ESPACIO_2;
  return c;
}

/**
 * «Lo que me sobre»: qué hacer con el dinero que sobra en el bote.
 *
 * Sobra dinero cuando un gasto sale por menos de lo previsto. Se puede
 * descontar del mes siguiente o pedir que se lo devuelvan a final de mes; la
 * primera es la que viene por defecto.
 *
 * @returns {object} el componente «Contenido · Lo que me sobre»
 */
function contenidoLoQueMeSobre() {
  return contenido('Contenido · Lo que me sobre', ANCHO_FORMULARIO, (c) => {
    parrafo(
      c,
      'Texto · Explicación',
      'Cuando un gasto sale por menos de lo previsto, te sobra dinero en el bote.',
      'Cuerpo',
      { width: ANCHO_FORMULARIO },
    );

    const opciones = stack(c, {
      name: 'Opciones · Sobra',
      layoutMode: 'VERTICAL',
      itemSpacing: ESPACIO_3,
      width: ANCHO_FORMULARIO,
      fills: [],
    });
    opciones.counterAxisSizingMode = 'FIXED';
    opciones.primaryAxisSizingMode = 'AUTO';

    /* La primera opción es la marcada: es la que viene por defecto. */
    const descontarlo = variante('Opción', { Estado: 'Marcada' }).createInstance();
    descontarlo.name = 'Opción · Descontarlo';
    opciones.appendChild(descontarlo);
    descontarlo.layoutSizingHorizontal = 'FILL';
    const textoDescontarlo = descontarlo.findOne(
      (x) => x.type === 'TEXT' && x.name === 'Texto · Opción',
    );
    if (textoDescontarlo) {
      textoDescontarlo.characters = 'Descontarlo del mes siguiente';
      /* El texto se estira con la opción: si no, la frase larga se sale. */
      textoDescontarlo.layoutSizingHorizontal = 'FILL';
    }

    /* La segunda, sin marcar. */
    const devolverlo = variante('Opción', { Estado: 'Sin marcar' }).createInstance();
    devolverlo.name = 'Opción · Devolverlo';
    opciones.appendChild(devolverlo);
    devolverlo.layoutSizingHorizontal = 'FILL';
    const textoDevolverlo = devolverlo.findOne(
      (x) => x.type === 'TEXT' && x.name === 'Texto · Opción',
    );
    if (textoDevolverlo) {
      textoDevolverlo.characters = 'Que me lo devuelvan del bote a final de mes';
      textoDevolverlo.layoutSizingHorizontal = 'FILL';
    }
  });
}

/* ---------- buildCuota ---------- */

/**
 * Crea los contenidos y las pantallas de lo que le toca poner a cada persona este mes y de qué
 * hacer con lo que le sobra.
 *
 * @param {object} page  la página «03 · Pantallas»
 */
function buildCuota(page) {
  const paginaContenidos = paginaPorNombre('04 · Contenidos');
  figma.currentPage = paginaContenidos;

  /* Cada pantalla, su ventana, su contenido, sus textos y la pestaña que va
   * activa. */
  const pantallas = [
    ['Ventana · App', 'Tu cuota', contenidoTuCuota, { Casa: 'Piso Gràcia' }, {
      'pestana': 'Pagos',
    }],
    ['Ventana · Formulario', 'Lo que me sobre', contenidoLoQueMeSobre, {
      'Título': 'Lo que me sobre',
    }, { 'pestana': 'Pagos' }],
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
}

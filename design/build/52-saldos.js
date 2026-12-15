/* =============================================================================
 * CuentasDeCasa — generador del prototipo en OpenPencil
 * 52-saldos.js — los saldos de la casa y el saldo de una persona.
 *
 * Las dos pantallas son instancias de su ventana con el hueco cambiado por su
 * propio componente «Contenido · …» (página «04 · Contenidos»), hecho solo de
 * instancias de los componentes de D2 y de D6.1.
 * ========================================================================== */

/* ---------- ayudantes ---------- */

/**
 * Una fila de saldo: una persona de la casa con lo que tiene a favor.
 *
 * La fila de persona que ya hay (`filaDeResponsableEn`) pone el importe con signo en la esquina
 * superior derecha, pero tapa el detalle: aquí el detalle dice si la persona quiere que se lo
 * devuelvan, así que se enseña.
 *
 * @param {object} padre    donde va la fila
 * @param {string} nombre   el nombre de la capa
 * @param {string} persona  el nombre de la persona
 * @param {string} saldo    su saldo, con signo («+12,57 €»)
 * @param {string} detalle  lo que dice debajo del nombre (si no, no se ve)
 */
function filaDeSaldoEn(padre, nombre, persona, saldo, detalle) {
  const fila = filaDeResponsableEn(padre, nombre, persona, saldo);
  if (detalle) {
    /* El detalle del componente («@ana») se cambia: al enseñarlo tiene que
     * decir lo de esta pantalla, no lo de ejemplo. */
    const d = fila.findOne((x) => x.type === 'TEXT' && x.name === 'Texto · Detalle');
    if (d) {
      d.characters = detalle;
      d.visible = true;
    }
  }
  return fila;
}

/* ---------- los contenidos ---------- */

/**
 * «Saldos»: el saldo de cada persona de la casa y el de quien mira la pantalla.
 *
 * El saldo es lo que ha puesto cada uno menos su parte de lo que ya se ha
 * pagado: los tres de «Piso Gràcia» lo tienen a favor. Quien mira la pantalla
 * es Carlos, y su saldo es el de la tarjeta de arriba.
 *
 * @returns {object} el componente «Contenido · Saldos»
 */
function contenidoSaldos() {
  return contenido('Contenido · Saldos', ANCHO_FORMULARIO, (c) => {
    /* ---------- la tarjeta de tu saldo ---------- */

    const tarjeta = variante('Tarjeta de importe', { Tono: 'A favor', Tamaño: 'Normal' })
      .createInstance();
    tarjeta.name = 'Tarjeta · Tu saldo';
    c.appendChild(tarjeta);
    tarjeta.layoutSizingHorizontal = 'FILL';
    /* La etiqueta del tono («A favor») se cambia por la de la épica. */
    const etiqueta = tarjeta.findOne((x) => x.type === 'TEXT' && x.name === 'Texto · Etiqueta');
    if (etiqueta) etiqueta.characters = 'Tu saldo';
    const importe = tarjeta.findOne((x) => x.type === 'TEXT' && x.name === 'Texto · Importe');
    if (importe) importe.characters = '+2,56 €';
    const apoyo = tarjeta.findOne((x) => x.type === 'TEXT' && x.name === 'Texto · Apoyo');
    if (apoyo) apoyo.characters = 'Lo tienes a favor';

    /* ---------- las tres filas de la casa ---------- */

    const filas = stack(c, {
      name: 'Filas · Saldos',
      layoutMode: 'VERTICAL',
      itemSpacing: ESPACIO_2,
      width: ANCHO_FORMULARIO,
      fills: [],
    });
    filas.counterAxisSizingMode = 'FIXED';
    filas.primaryAxisSizingMode = 'AUTO';

    const ana = filaDeSaldoEn(filas, 'Fila · Ana', 'Ana', '+2,57 €', '');
    inicialesEn(ana, 'A');
    /* Bea quiere que se lo devuelvan: eso va debajo de su nombre. */
    const bea = filaDeSaldoEn(
      filas,
      'Fila · Bea',
      'Bea',
      '+12,57 €',
      'Quiere que se lo devuelvan',
    );
    inicialesEn(bea, 'B');
    const carlos = filaDeSaldoEn(filas, 'Fila · Carlos', 'Carlos', '+2,56 €', '');
    inicialesEn(carlos, 'C');
    /* La etiqueta «Tú» va en el detalle: el estado de la fila ya lleva el
     * importe, así que no cabe ahí. */
    const detalleCarlos = carlos.findOne((x) => x.type === 'TEXT' && x.name === 'Texto · Detalle');
    if (detalleCarlos) {
      detalleCarlos.characters = 'Tú';
      detalleCarlos.visible = true;
    }

    /* ---------- qué es esto ---------- */

    parrafo(
      c,
      'Texto · Explicación',
      'Lo que ha puesto cada uno menos su parte de lo que ya se ha pagado.',
      'Pequeño',
      { color: 'text/secondary', width: ANCHO_FORMULARIO },
    );
  });
}

/**
 * «Saldo de una persona»: de dónde sale el saldo de Bea.
 *
 * Ha puesto 50,00 € en el bote y su parte de lo pagado son los 37,43 € de la
 * luz y del internet: lo que le queda a favor son 12,57 €, que ya salen en la
 * tarjeta de arriba. El resultado no se dibuja otra vez: aquí solo está de
 * dónde sale.
 *
 * @returns {object} el componente «Contenido · Saldo de una persona»
 */
function contenidoSaldoDeUnaPersona() {
  return contenido('Contenido · Saldo de una persona', ANCHO_FORMULARIO, (c) => {
    /* ---------- la tarjeta del saldo ---------- */

    const tarjeta = variante('Tarjeta de importe', { Tono: 'A favor', Tamaño: 'Normal' })
      .createInstance();
    tarjeta.name = 'Tarjeta · Saldo';
    c.appendChild(tarjeta);
    tarjeta.layoutSizingHorizontal = 'FILL';
    /* La etiqueta («A favor») sobra: el importe ya lleva el signo. */
    const etiqueta = tarjeta.findOne((x) => x.type === 'TEXT' && x.name === 'Texto · Etiqueta');
    if (etiqueta) etiqueta.visible = false;
    const importe = tarjeta.findOne((x) => x.type === 'TEXT' && x.name === 'Texto · Importe');
    if (importe) importe.characters = '+12,57 €';
    /* El apoyo del componente («Texto de apoyo») no es un texto de la épica. */
    const apoyo = tarjeta.findOne((x) => x.type === 'TEXT' && x.name === 'Texto · Apoyo');
    if (apoyo) apoyo.visible = false;

    /* ---------- lo que ha puesto ---------- */

    parrafo(c, 'Texto · Sección', 'Ha puesto', 'Título/Sección', {
      width: ANCHO_FORMULARIO,
    });

    const haPuesto = stack(c, {
      name: 'Filas · Ha puesto',
      layoutMode: 'VERTICAL',
      itemSpacing: ESPACIO_2,
      width: ANCHO_FORMULARIO,
      fills: [],
    });
    haPuesto.counterAxisSizingMode = 'FIXED';
    haPuesto.primaryAxisSizingMode = 'AUTO';

    const bote = filaEn(haPuesto, 'Fila · Bote', 'Con importe y bote', 'Bote', '1 de diciembre');
    const importeBote = bote.findOne((x) => x.type === 'TEXT' && x.name === 'Texto · Importe');
    if (importeBote) importeBote.characters = '50,00 €';

    /* ---------- su parte de lo pagado ---------- */

    parrafo(c, 'Texto · Sección', 'Su parte de lo pagado', 'Título/Sección', {
      width: ANCHO_FORMULARIO,
    });

    const suParte = stack(c, {
      name: 'Filas · Su parte',
      layoutMode: 'VERTICAL',
      itemSpacing: ESPACIO_2,
      width: ANCHO_FORMULARIO,
      fills: [],
    });
    suParte.counterAxisSizingMode = 'FIXED';
    suParte.primaryAxisSizingMode = 'AUTO';

    const luz = filaEn(suParte, 'Fila · Luz', 'Simple', 'Luz', 'diciembre');
    /* En estas filas no hay ninguna persona: el avatar de ejemplo («MG») no
     * dice nada de nada. */
    sinAvatar(luz);
    const importeLuz = luz.findOne((x) => x.type === 'TEXT' && x.name === 'Texto · Importe');
    if (importeLuz) importeLuz.characters = '27,43 €';
    const internet = filaEn(suParte, 'Fila · Internet', 'Simple', 'Internet', 'diciembre');
    sinAvatar(internet);
    const importeInternet = internet.findOne(
      (x) => x.type === 'TEXT' && x.name === 'Texto · Importe',
    );
    if (importeInternet) importeInternet.characters = '10,00 €';
  });
}

/* ---------- buildSaldos ---------- */

/**
 * Crea los contenidos y las pantallas de los saldos de la casa y del saldo de una persona.
 *
 * @param {object} page  la página «03 · Pantallas»
 */
function buildSaldos(page) {
  const paginaContenidos = paginaPorNombre('04 · Contenidos');
  figma.currentPage = paginaContenidos;

  /* Cada pantalla, su ventana, su contenido, sus textos y la pestaña que va
   * activa. */
  const pantallas = [
    ['Ventana · Detalle', 'Saldos', contenidoSaldos, { 'Título': 'Saldos' }, {
      'pestana': 'Pagos',
    }],
    ['Ventana · Detalle', 'Saldo de una persona', contenidoSaldoDeUnaPersona, {
      'Título': 'Bea',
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

  /* Los contenidos se colocan al final: al cambiar el hueco, su alto crece. */
  figma.currentPage = paginaContenidos;
  piezas.forEach((pieza) => {
    pieza.x = 0;
    pieza.y = y;
    y += pieza.height + ESPACIO_8;
  });
}

/* =============================================================================
 * CuentasDeCasa — generador del prototipo en OpenPencil
 * 55-cuenta-personal.js — las deudas de la cuenta personal: las que tienes y
 * las que te tienen.
 *
 * Las dos pantallas son instancias de su ventana con el hueco cambiado por su
 * propio componente «Contenido · …» (página «04 · Contenidos»), hecho solo de
 * instancias de los componentes de D2, de D6.1 y del «Botón pequeño» de D9.1.
 * ========================================================================== */

/* ---------- ayudantes ---------- */

/**
 * Una fila de deuda: la persona, lo que te debe (o lo que le debes) y, si
 * hace falta, de cuánto era.
 *
 * La `Fila de persona` de D6.1 ya trae el sitio del importe (el `Texto · Estado`,
 * arriba a la derecha) y el del detalle (debajo del nombre), pero por defecto
 * los dos están tapados: aquí se enseñan.
 *
 * @param {object} padre    donde va la fila
 * @param {string} nombre   el nombre de la capa
 * @param {string} titulo   lo que dice la fila («Marta te debe»)
 * @param {string} importe  el importe, con el formato del núcleo («25,00 €»)
 * @param {string} detalle  lo que va debajo del nombre; si no, no se ve
 */
function filaDeDeudaEn(padre, nombre, titulo, importe, detalle) {
  const fila = filaDePersonaEn(padre, nombre, 'Sin casilla', titulo, importe);

  /* El distintivo de la variante «Sin casilla» dice «Pendiente»: aquí lo que
   * puede estar pendiente es la deuda, no la persona. */
  const distintivo = fila.findOne(
    (x) => x.type === 'INSTANCE' && x.name === 'Distintivo · Estado',
  );
  if (distintivo) distintivo.visible = false;

  /* Si la fila no lleva importe, la derecha se tapa entera: el distintivo
   * tapado sigue dejando su hueco, y con él el nombre se queda corto y el
   * texto se corta. */
  if (!importe) {
    const derecha = fila.findOne((x) => x.name === 'Derecha · Fila');
    if (derecha) derecha.visible = false;
  }

  /* El detalle del componente («@ana») se cambia: al enseñarlo tiene que decir
   * lo de esta pantalla, no lo de ejemplo. */
  if (detalle) {
    const d = fila.findOne((x) => x.type === 'TEXT' && x.name === 'Texto · Detalle');
    if (d) {
      d.characters = detalle;
      d.visible = true;
    }
  }

  /* Si no hay importe, el `Texto · Estado` se queda tapado: es lo que deja
   * `filaDePersonaEn` cuando el estado viene vacío. */

  return fila;
}

/**
 * Un botón pequeño: una instancia del conjunto «Botón pequeño» con su texto.
 *
 * @param {object} padre      donde va el botón
 * @param {string} nombre     el nombre de la capa
 * @param {string} tipo       Primario o Peligro
 * @param {string} caracteres lo que dice
 */
function botonPequenoEn(padre, nombre, tipo, caracteres) {
  const boton = variante('Botón pequeño', { Tipo: tipo }).createInstance();
  boton.name = nombre;
  padre.appendChild(boton);
  ponerTextoDeBoton(boton, caracteres);
  return boton;
}

/* ---------- los contenidos ---------- */

/**
 * «Mis deudas»: lo que te deben, lo que debes y lo que está por aceptar.
 *
 * Los totales van en dos tarjetas pequeñas en una fila: dos de 320 no caben en
 * los 358 px del hueco.
 */
function contenidoMisDeudas() {
  return contenido('Contenido · Mis deudas', ANCHO_FORMULARIO, (c) => {
    /* ---------- los dos totales ---------- */

    const tarjetas = row(c, {
      name: 'Tarjetas · Totales',
      layoutMode: 'HORIZONTAL',
      itemSpacing: ESPACIO_2,
      width: ANCHO_FORMULARIO,
      fills: [],
    });
    tarjetas.primaryAxisSizingMode = 'FIXED';
    tarjetas.counterAxisSizingMode = 'AUTO';

    const teDeben = variante('Tarjeta de importe', { Tono: 'A favor', Tamaño: 'Pequeño' })
      .createInstance();
    teDeben.name = 'Tarjeta · Te deben';
    tarjetas.appendChild(teDeben);
    teDeben.layoutSizingHorizontal = 'FILL';
    /* La etiqueta del tono («A favor») se cambia por la de la épica. */
    const etiquetaTeDeben = teDeben.findOne(
      (x) => x.type === 'TEXT' && x.name === 'Texto · Etiqueta',
    );
    if (etiquetaTeDeben) etiquetaTeDeben.characters = 'Te deben';
    const importeTeDeben = teDeben.findOne(
      (x) => x.type === 'TEXT' && x.name === 'Texto · Importe',
    );
    if (importeTeDeben) importeTeDeben.characters = '25,00 €';
    /* El apoyo dice de cuánto era la deuda antes de las devoluciones: es el
     * mismo «De 45,00 €» que lleva el detalle de la fila de Marta, y lo que
     * la tarjeta grande de «Te deben» necesita para que el número se entienda.
     * El del «Debes» se queda tapado: de lo de Carlos no se sabe cuánto era. */
    const apoyoTeDeben = teDeben.findOne((x) => x.type === 'TEXT' && x.name === 'Texto · Apoyo');
    if (apoyoTeDeben) {
      apoyoTeDeben.characters = 'De 45,00 €';
      apoyoTeDeben.visible = true;
    }

    /* El «Debes» va en el tono neutro: lo dice la etiqueta, y el rojo se queda
     * para el error y para lo que no tiene vuelta atrás (deber no es un
     * error). El «Te deben» de arriba sigue en verde, con su «+». */
    const debes = variante('Tarjeta de importe', { Tono: 'Neutro', Tamaño: 'Pequeño' })
      .createInstance();
    debes.name = 'Tarjeta · Debes';
    tarjetas.appendChild(debes);
    debes.layoutSizingHorizontal = 'FILL';
    const etiquetaDebes = debes.findOne(
      (x) => x.type === 'TEXT' && x.name === 'Texto · Etiqueta',
    );
    if (etiquetaDebes) etiquetaDebes.characters = 'Debes';
    const importeDebes = debes.findOne((x) => x.type === 'TEXT' && x.name === 'Texto · Importe');
    if (importeDebes) importeDebes.characters = '20,00 €';
    const apoyoDebes = debes.findOne((x) => x.type === 'TEXT' && x.name === 'Texto · Apoyo');
    if (apoyoDebes) apoyoDebes.visible = false;

    /* ---------- que esto es privado ---------- */

    parrafo(c, 'Texto · Aviso', 'Solo lo ves tú.', 'Pequeño', {
      color: 'text/secondary',
      width: ANCHO_FORMULARIO,
    });

    /* ---------- lo que está por aceptar ---------- */

    parrafo(c, 'Texto · Sección', 'Por aceptar', 'Título/Sección', {
      width: ANCHO_FORMULARIO,
    });

    /* Lo que está por aceptar es una tarjeta: la fila de la persona y sus dos
     * respuestas van dentro, con el borde y el fondo de la tarjeta. */
    const porAceptar = stack(c, {
      name: 'Item · Por aceptar',
      layoutMode: 'VERTICAL',
      itemSpacing: ESPACIO_2,
      width: ANCHO_FORMULARIO,
      fills: [tok('bg/surface')],
      strokes: [tok('border/subtle')],
      strokeWeight: 1,
      cornerRadius: RADIO_MD,
      paddingTop: ESPACIO_3,
      paddingBottom: ESPACIO_3,
      paddingLeft: ESPACIO_4,
      paddingRight: ESPACIO_4,
    });
    porAceptar.counterAxisSizingMode = 'FIXED';
    porAceptar.primaryAxisSizingMode = 'AUTO';

    /* El importe ya va en el texto de la fila: no se repite arriba a la
     * derecha. La nota de la deuda va debajo, en el sitio del detalle de la
     * fila. */
    const bea = filaDeDeudaEn(
      porAceptar,
      'Fila · Bea',
      'Bea dice que le debes 20,00 €',
      null,
      'Entradas del concierto',
    );
    inicialesEn(bea, 'B');
    /* La fila va dentro de la tarjeta: sin borde ni fondo propios y sin su
     * propio relleno (el de la tarjeta es el de las demás filas). */
    bea.fills = [];
    bea.strokes = [];
    bea.paddingTop = 0;
    bea.paddingBottom = 0;
    bea.paddingLeft = 0;
    bea.paddingRight = 0;
    bea.layoutSizingHorizontal = 'FILL';

    /* Los dos botones pequeños no se estiran: cada uno mide lo que su texto. */
    const botones = row(porAceptar, {
      name: 'Botones · Por aceptar',
      layoutMode: 'HORIZONTAL',
      itemSpacing: ESPACIO_2,
      width: ANCHO_FORMULARIO,
      fills: [],
    });
    botones.primaryAxisSizingMode = 'FIXED';
    botones.counterAxisSizingMode = 'AUTO';
    botones.layoutSizingHorizontal = 'FILL';
    botonPequenoEn(botones, 'Botón · Aceptar', 'Primario', 'Aceptar');
    botonPequenoEn(botones, 'Botón · Rechazar', 'Peligro secundario', 'Rechazar');

    /* ---------- las deudas abiertas ---------- */

    parrafo(c, 'Texto · Sección', 'Abiertas', 'Título/Sección', {
      width: ANCHO_FORMULARIO,
    });

    /* La nota va antes de lo que queda de la deuda: se separa con « · » para
     * que las dos cosas no se lean como una sola. */
    const marta = filaDeDeudaEn(
      c,
      'Fila · Marta',
      'Marta te debe',
      '25,00 €',
      'Cena de cumpleaños · De 45,00 €',
    );
    inicialesEn(marta, 'M');
    const carlos = filaDeDeudaEn(c, 'Fila · Carlos', 'Debes a Carlos', '20,00 €', null);
    inicialesEn(carlos, 'C');

    /* La nota de Marta («Cena de cumpleaños · De 45,00 €», 226 px) no cabía en
     * el cuerpo de la fila (218 px) y se salía el «€». Las dos filas de
     * «Abiertas» aprietan su separación a 8 px: así la nota cabe entera y las
     * dos filas no quedan desalineadas entre sí. */
    marta.itemSpacing = ESPACIO_2;
    carlos.itemSpacing = ESPACIO_2;

    /* ---------- los dos botones de abajo ---------- */

    botonEn(c, 'Botón · Apuntar una deuda', 'Primario', 'Apuntar una deuda')
      .layoutSizingHorizontal = 'FILL';
    botonEn(c, 'Botón · Contactos', 'Fantasma', 'Contactos').layoutSizingHorizontal = 'FILL';
  });
}

/**
 * «Sin deudas»: no hay ni lo que debes ni lo que te deben.
 *
 * No lleva nada más que el estado vacío: si no hay deudas, no hay secciones.
 */
function contenidoSinDeudas() {
  return contenido('Contenido · Sin deudas', ANCHO_FORMULARIO, (c) => {
    /* Sin deudas es una buena noticia: el icono es el ✓ de los distintivos
     * de «Pagado», no la balanza ni las barras. */
    const vacio = variante('Estado vacío', { Icono: 'Hecho' }).createInstance();
    vacio.name = 'Estado vacío · Sin deudas';
    c.appendChild(vacio);
    vacio.layoutSizingHorizontal = 'FILL';
    const titulo = vacio.findOne((x) => x.type === 'TEXT' && x.name === 'Texto · Título');
    if (titulo) titulo.characters = 'No debes nada ni te deben nada';
    const texto = vacio.findOne((x) => x.type === 'TEXT' && x.name === 'Texto · Texto');
    if (texto) {
      texto.characters =
        'Apunta lo que prestas o lo que te prestan, con gente de tus casas o con quien quieras.';
    }
    const boton = vacio.findOne((x) => x.name === 'Botón · Estado vacío');
    if (boton) ponerTextoDeBoton(boton, 'Apuntar una deuda');
  });
}

/* ---------- buildCuentaPersonal ---------- */

/**
 * Crea los contenidos y las pantallas de la cuenta personal: las deudas que
 * tienes y las que te tienen.
 *
 * @param {object} page  la página «03 · Pantallas»
 */
function buildCuentaPersonal(page) {
  const paginaContenidos = paginaPorNombre('04 · Contenidos');
  figma.currentPage = paginaContenidos;

  /* Cada pantalla, su ventana, su contenido, sus textos y la pestaña que va
   * activa. */
  const pantallas = [
    ['Ventana · App', 'Mis deudas', contenidoMisDeudas, {}, {
      'pestana': 'Cuenta',
    }],
    ['Ventana · App', 'Sin deudas', contenidoSinDeudas, {}, {
      'pestana': 'Cuenta',
      'centrado': true,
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
    /* Las dos son de la cuenta personal, no de una casa: su barra es la
     * «Tipo=Cuenta», con el título y sin el selector de casa. Al cambiar el
     * componente se pierde lo que se le había cambiado, así que el título se
     * pone después. */
    const barra = instanciaDe(instancia, 'Tipo=Principal');
    if (barra) {
      barra.swapComponent(variante('Barra superior', { Tipo: 'Cuenta' }));
      const titulo = barra.findOne((x) => x.type === 'TEXT' && x.name === 'Texto · Título');
      if (titulo) titulo.characters = 'Mis deudas';
    }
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

/* =============================================================================
 * CuentasDeCasa — generador del prototipo en OpenPencil
 * 57-contactos.js — las pantallas de los contactos tuyos: la lista, el alta de
 * uno nuevo y el diálogo de que no se puede borrar.
 *
 * Los contactos son gente que no usa la app: solo los ve quien los apuntan. Las
 * tres pantallas son instancias de su ventana con el hueco cambiado por su
 * propio componente «Contenido · …» (página «04 · Contenidos»), hecho solo de
 * instancias de los componentes de D2 y de textos.
 * ========================================================================== */

/* ---------- los contenidos ---------- */

/**
 * «Contactos»: la lista de los contactos tuyos y el botón de añadir otro.
 *
 * Cada fila lleva su avatar (las iniciales) y su chevron: la fila lleva a la
 * ficha del contacto. El botón de abajo es la única forma de añadir a
 * alguien, porque los contactos se apunta uno a uno.
 *
 * @returns {object} el componente «Contenido · Contactos»
 */
function contenidoContactos() {
  return contenido('Contenido · Contactos', ANCHO_FORMULARIO, (c) => {
    parrafo(
      c,
      'Texto · Explicación',
      'Gente que no usa la app. Solo los ves tú.',
      'Cuerpo',
      { color: 'text/secondary', width: ANCHO_FORMULARIO },
    );

    const filas = stack(c, {
      name: 'Filas · Contactos',
      layoutMode: 'VERTICAL',
      itemSpacing: ESPACIO_2,
      width: ANCHO_FORMULARIO,
      fills: [],
    });
    filas.counterAxisSizingMode = 'FIXED';
    filas.primaryAxisSizingMode = 'AUTO';

    const marta = filaEn(filas, 'Fila · Marta', 'Simple', 'Marta', 'Te debe 25,00 €');
    inicialesEn(marta, 'M');
    const pablo = filaEn(filas, 'Fila · Pablo', 'Simple', 'Pablo', 'Sin deudas');
    inicialesEn(pablo, 'P');

    botonEn(c, 'Botón · Nuevo contacto', 'Primario', 'Nuevo contacto').layoutSizingHorizontal = 'FILL';
  });
}

/**
 * «Nuevo contacto»: solo el nombre de la persona.
 *
 * El campo va vacío (el estado «Vacío» del componente): no hay texto de valor
 * y el de ejemplo del componente («Texto de ayuda») se tapa. Los botones los
 * trae la barra de acciones de la «Ventana · Formulario».
 *
 * @returns {object} el componente «Contenido · Nuevo contacto»
 */
function contenidoNuevoContacto() {
  return contenido('Contenido · Nuevo contacto', ANCHO_FORMULARIO, (c) => {
    campoEn(c, 'Nombre', {});
  });
}

/**
 * «No se puede borrar el contacto»: el motivo por el que no se puede borrar.
 *
 * El mensaje va con el estilo «Cuerpo» y con el ancho del hueco de la tarjeta
 * del diálogo, para que se parta en varias líneas si hace falta.
 *
 * @returns {object} el componente «Contenido · No se puede borrar el contacto»
 */
function contenidoNoSePuedeBorrarElContacto() {
  return contenido('Contenido · No se puede borrar el contacto', ANCHO_DIALOGO, (c) => {
    parrafo(
      c,
      'Texto · Mensaje',
      'Ese contacto tiene deudas: no se puede borrar',
      'Cuerpo',
      { width: ANCHO_DIALOGO },
    );
  });
}

/* ---------- buildContactos ---------- */

/**
 * Crea los contenidos y las pantallas de los contactos tuyos: la lista, el
 * alta de uno nuevo y el diálogo de que no se puede borrar.
 *
 * @param {object} page  la página «03 · Pantallas»
 */
function buildContactos(page) {
  const paginaContenidos = paginaPorNombre('04 · Contenidos');
  figma.currentPage = paginaContenidos;

  /* Cada pantalla, su ventana, su contenido, sus textos y la pestaña que va
   * activa. El diálogo no lleva pestaña: los diálogos no tienen barra de
   * pestañas. */
  const pantallas = [
    [
      'Ventana · Detalle',
      'Contactos',
      contenidoContactos,
      { 'Título': 'Contactos' },
      { 'pestana': 'Cuenta' },
    ],
    [
      'Ventana · Formulario',
      'Nuevo contacto',
      contenidoNuevoContacto,
      { 'Título': 'Nuevo contacto' },
      { 'pestana': 'Cuenta' },
    ],
    [
      'Diálogo · Confirmar',
      'No se puede borrar el contacto',
      contenidoNoSePuedeBorrarElContacto,
      { 'Título': 'No puedes borrar a Marta' },
      {},
    ],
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

  let dialogo = null;
  pantallas.forEach(([ventana, nombre, , textos, opciones], indice) => {
    const instancia = pantalla(page, ventana, nombre, piezas[indice], textos, opciones);
    instancia.x = x;
    instancia.y = 0;
    x += ANCHO_PANTALLA + ESPACIO_8;
    if (nombre === 'No se puede borrar el contacto') dialogo = instancia;
  });

  /* Los contenidos se colocan al final: al cambiar el hueco, su alto crece. */
  figma.currentPage = paginaContenidos;
  piezas.forEach((pieza) => {
    pieza.x = 0;
    pieza.y = y;
    y += pieza.height + ESPACIO_8;
  });

  /* El diálogo solo lleva un botón: el de cancelar se tapa y el de confirmar
   * se renombra para que diga «Entendido». Pasa a ser primario: el aviso solo
   * informa de por qué no se puede borrar, no destruye nada (el rojo se queda
   * para el error y para lo que no tiene vuelta atrás). */
  if (dialogo) {
    /* El texto de apoyo de la tarjeta se tapa: si no, salía debajo del
     * mensaje («Texto de apoyo»). */
    const apoyo = dialogo.findOne((nodo) => nodo.type === 'TEXT' && nodo.name === 'Texto · Apoyo');
    if (apoyo) apoyo.visible = false;

    const cancelar = dialogo.findOne(
      (nodo) => nodo.type === 'INSTANCE' && nodo.name === 'Botón · Cancelar',
    );
    /* Dentro de una instancia no se puede quitar una capa: el botón se queda
     * escondido y sin texto, para que en el diálogo no quede ningún
     * «Cancelar». */
    if (cancelar) {
      cancelar.visible = false;
      ponerTextoDeBoton(cancelar, '');
    }
    const entendido = dialogo.findOne(
      (nodo) => nodo.type === 'INSTANCE' && nodo.name === 'Botón · Confirmar',
    );
    if (entendido) {
      /* Al cambiar el componente se pierde lo que se le había cambiado: el
       * nombre de la capa y el texto hay que ponerlos otra vez. */
      entendido.swapComponent(variante('Botón', { Tipo: 'Primario', Estado: 'Normal' }));
      entendido.name = 'Botón · Entendido';
      ponerTextoDeBoton(entendido, 'Entendido');
    }
  }

  /* El botón de la barra de acciones dice lo que hace: «Guardar» no dice nada en
   * una pantalla que crea algo. */
  [['Nuevo contacto', 'Añadir contacto']].forEach(([nombre, texto]) => {
    page.findAll((x) => x.type === 'INSTANCE' && x.name === 'Pantalla · ' + nombre).forEach(
      (pantalla) => {
        const boton = pantalla.findOne(
          (x) => x.type === 'INSTANCE' && x.name === 'Botón · Guardar',
        );
        if (boton) ponerTextoDeBoton(boton, texto);
      },
    );
  });
}

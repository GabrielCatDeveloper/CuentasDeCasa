/* =============================================================================
 * CuentasDeCasa — generador del prototipo en OpenPencil
 * 63-entrar-con-un-codigo.js — las pantallas de entrar en una casa con un
 * código: el formulario para escribirlo, el mismo formulario con el código
 * que no vale y la espera a que la casa acepte la petición.
 *
 * Las tres son instancias de su ventana con el hueco cambiado por su propio
 * componente «Contenido · …» (página «04 · Contenidos»), hecho solo de
 * instancias de los componentes de D2 y de textos.
 * ========================================================================== */

/* ---------- los contenidos ---------- */

/**
 * «Entrar con un código»: el campo del código y de dónde lo saca.
 *
 * @returns {object} el componente «Contenido · Entrar con un código»
 */
function contenidoEntrarConUnCodigo() {
  return contenido('Contenido · Entrar con un código', ANCHO_FORMULARIO, (c) => {
    /* El campo va vacío: quien entra todavía no tiene el código. La ayuda
     * dice de dónde lo saca, porque el código no se adivina. */
    campoEn(c, 'Código', { ayuda: 'Te lo pasa alguien de la casa' });
  });
}

/**
 * «Código no válido»: el mismo formulario, con el campo en error.
 *
 * El error lo pone el propio componente «Campo» en estado Error: sale debajo
 * del campo, con su cruz al lado, y en ese estado no sale la ayuda.
 *
 * @returns {object} el componente «Contenido · Código no válido»
 */
function contenidoCodigoNoValido() {
  return contenido('Contenido · Código no válido', ANCHO_FORMULARIO, (c) => {
    campoEn(c, 'Código', {
      estado: 'Error',
      error: 'Ese código no vale. Pide otro a quien te invitó.',
    });
  });
}

/**
 * «Esperando a que te acepten»: la petición ya ha llegado a la casa y se
 * espera a que uno de sus dispositivos se conecte.
 *
 * No hay campo ni botón: quien mira no está rellenando nada, solo está
 * esperando. Por eso su título va en la barra de la ventana y no en un
 * formulario.
 *
 * @returns {object} el componente «Contenido · Esperando a que te acepten»
 */
function contenidoEsperandoAQueTeAcepten() {
  return contenido('Contenido · Esperando a que te acepten', ANCHO_FORMULARIO, (c) => {
    parrafo(c, 'Texto · Título', 'Esperando a que te acepten', 'Título/Pantalla', {
      width: ANCHO_FORMULARIO,
    });
    parrafo(
      c,
      'Texto · Explicación',
      'Tu petición ha llegado a Ana. Entrarás en «Piso Gràcia» en cuanto uno de sus dispositivos se conecte.',
      'Cuerpo',
      { width: ANCHO_FORMULARIO },
    );
  });
}

/* ---------- buildEntrarConUnCodigo ---------- */

/**
 * Crea los contenidos y las pantallas de entrar en una casa con un código: el
 * formulario, el mismo formulario con el código que no vale y la espera a que
 * la casa acepte la petición.
 *
 * @param {object} page  la página «03 · Pantallas»
 */
function buildEntrarConUnCodigo(page) {
  const paginaContenidos = paginaPorNombre('04 · Contenidos');
  figma.currentPage = paginaContenidos;

  /* Los contenidos, al final de los que ya hay en la página. */
  let y = 0;
  paginaContenidos.children.forEach((nodo) => {
    y = Math.max(y, nodo.y + nodo.height);
  });
  y += ESPACIO_8;

  /* Las dos primeras barras dicen «Entrar en una casa»: la segunda es la
   * primera con el campo en error, no una pantalla distinta. La tercera, «Esperando
   * a que te acepten», sí lleva su propio título en la barra: no es un
   * formulario, es una espera. */
  const piezas = [
    [
      'Ventana · Formulario',
      'Entrar con un código',
      contenidoEntrarConUnCodigo(),
      { 'Título': 'Entrar en una casa' },
      { 'pestana': 'Inicio' },
    ],
    [
      'Ventana · Formulario',
      'Código no válido',
      contenidoCodigoNoValido(),
      { 'Título': 'Entrar en una casa' },
      { 'pestana': 'Inicio' },
    ],
    [
      'Ventana · Detalle',
      'Esperando a que te acepten',
      contenidoEsperandoAQueTeAcepten(),
      { 'Título': 'Esperando a que te acepten' },
      { 'pestana': 'Inicio' },
    ],
  ];

  /* Las pantallas, a la derecha de las que ya hay. */
  figma.currentPage = page;
  let x = 0;
  page.children.forEach((nodo) => {
    x = Math.max(x, nodo.x + nodo.width);
  });
  x += ESPACIO_8;

  /* Entrar en una casa con un código es una invitación de la casa: las tres
   * pantallas van en la pestaña «Inicio». */
  piezas.forEach(([ventana, nombre, pieza, textos, opciones]) => {
    const instancia = pantalla(page, ventana, nombre, pieza, textos, opciones);
    instancia.x = x;
    instancia.y = 0;
    x += ANCHO_PANTALLA + ESPACIO_8;
  });

  /* Los contenidos se colocan al final: al cambiar el hueco, su alto crece. */
  figma.currentPage = paginaContenidos;
  piezas.forEach(([, , pieza]) => {
    pieza.x = 0;
    pieza.y = y;
    y += pieza.height + ESPACIO_8;
  });

  /* El botón de la barra de acciones dice lo que hace: «Guardar» no dice nada en
   * una pantalla que crea algo. */
  [
    ['Entrar con un código', 'Entrar en la casa'],
    ['Código no válido', 'Entrar en la casa'],
  ].forEach(([nombre, texto]) => {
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

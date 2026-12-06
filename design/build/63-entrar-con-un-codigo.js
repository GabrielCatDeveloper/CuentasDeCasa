/* =============================================================================
 * CuentasDeCasa — generador del prototipo en OpenPencil
 * 63-entrar-con-un-codigo.js — las pantallas de entrar en una casa con un
 * código: el formulario para escribirlo y el mismo formulario con el código
 * que no vale.
 *
 * Las dos son instancias de su ventana con el hueco cambiado por su propio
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

/* ---------- buildEntrarConUnCodigo ---------- */

/**
 * Crea los contenidos y las pantallas de entrar en una casa con un código: el
 * formulario y el mismo formulario con el código que no vale.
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

  /* Las dos barras dicen «Entrar en una casa»: la segunda es la primera con
   * el campo en error, no una pantalla distinta. */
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
  ];

  /* Las pantallas, a la derecha de las que ya hay. */
  figma.currentPage = page;
  let x = 0;
  page.children.forEach((nodo) => {
    x = Math.max(x, nodo.x + nodo.width);
  });
  x += ESPACIO_8;

  /* Entrar en una casa con un código es una invitación de la casa: las dos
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
}

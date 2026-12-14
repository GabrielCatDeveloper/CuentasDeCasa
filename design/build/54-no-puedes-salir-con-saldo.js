/* =============================================================================
 * CuentasDeCasa — generador del prototipo en OpenPencil
 * 54-no-puedes-salir-con-saldo.js — el diálogo de que no se puede salir de la casa
 * con saldo pendiente.
 *
 * Nadie sale con saldo: si tienes saldo, primero hay que resolverlo (poniendo
 * lo que falta o devolviendo lo que sobra). Como no hay nada que cancelar, el
 * diálogo solo lleva un botón: «Entendido».
 * ========================================================================== */

/* ---------- los contenidos ---------- */

/**
 * «No puedes salir con saldo»: el motivo por el que la casa no deja salir.
 *
 * El mensaje va con el estilo «Cuerpo» y con el ancho del hueco de la tarjeta
 * del diálogo, para que se parta en varias líneas si hace falta.
 *
 * @returns {object} el componente «Contenido · No puedes salir con saldo»
 */
function contenidoNoPuedesSalirConSaldo() {
  return contenido('Contenido · No puedes salir con saldo', ANCHO_DIALOGO, (c) => {
    parrafo(
      c,
      'Texto · Mensaje',
      'No se puede salir de la casa con saldo pendiente',
      'Cuerpo',
      { width: ANCHO_DIALOGO },
    );
  });
}

/* ---------- buildNoPuedesSalirConSaldo ---------- */

/**
 * Crea el contenido y la pantalla del diálogo de que no se puede salir de la casa con saldo.
 *
 * @param {object} page  la página «03 · Pantallas»
 */
function buildNoPuedesSalirConSaldo(page) {
  const paginaContenidos = paginaPorNombre('04 · Contenidos');
  figma.currentPage = paginaContenidos;

  /* El contenido va debajo de los que ya hay en la página. */
  let y = 0;
  paginaContenidos.children.forEach((nodo) => {
    y = Math.max(y, nodo.y + nodo.height);
  });
  y += ESPACIO_8;

  const pieza = contenidoNoPuedesSalirConSaldo();

  /* La pantalla va a la derecha de las que ya hay. */
  figma.currentPage = page;
  let x = 0;
  page.children.forEach((nodo) => {
    x = Math.max(x, nodo.x + nodo.width);
  });
  x += ESPACIO_8;

  const instancia = pantalla(page, 'Diálogo · Confirmar', 'No puedes salir con saldo', pieza, {
    'Título': 'No puedes salir',
  });
  instancia.x = x;
  instancia.y = 0;

  /* El contenido se coloca al final: al cambiar el hueco, su alto crece. */
  figma.currentPage = paginaContenidos;
  pieza.x = 0;
  pieza.y = y;

  /* El texto de apoyo de la tarjeta se tapa: si no, salía debajo del mensaje
   * («Texto de apoyo»). */
  const apoyo = instancia.findOne((nodo) => nodo.type === 'TEXT' && nodo.name === 'Texto · Apoyo');
  if (apoyo) apoyo.visible = false;

  /* El diálogo solo lleva un botón: el de cancelar se tapa y el de confirmar
   * se renombra para que diga «Entendido». Pasa a ser primario: el aviso solo
   * informa de por qué no se puede salir, no destruye nada (el rojo se queda
   * para el error y para lo que no tiene vuelta atrás). */
  const cancelar = instancia.findOne(
    (nodo) => nodo.type === 'INSTANCE' && nodo.name === 'Botón · Cancelar',
  );
  /* Dentro de una instancia no se puede quitar una capa: el botón se queda
   * escondido y sin texto, para que en el diálogo no quede ningún
   * «Cancelar». */
  if (cancelar) {
    cancelar.visible = false;
    ponerTextoDeBoton(cancelar, '');
  }
  const entendido = instancia.findOne(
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

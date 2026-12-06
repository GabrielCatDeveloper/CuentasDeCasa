/* =============================================================================
 * CuentasDeCasa — generador del prototipo en OpenPencil
 * 60-corregir-nombre.js — corregir el nombre de algo ya pagado: el formulario
 * de Ana, la corrección que queda pendiente y lo que ve quien la aprueba.
 *
 * Lo ya pagado no se cambia: solo el nombre, y en lo pagado hace falta que
 * otra persona de la casa lo apruebe. Las tres pantallas son instancias de su
 * ventana con el hueco cambiado por su propio componente «Contenido · …»
 * (página «04 · Contenidos»), hecho solo de instancias de los componentes de
 * D2 y de D6.
 * ========================================================================== */

/* ---------- los contenidos ---------- */

/**
 * «Corregir el nombre»: el nombre nuevo y si se corrige también en lo pagado.
 *
 * El campo va primero (es lo que se está corrigiendo) y el aviso después: el
 * aviso explica que en los meses ya pagados no decide Ana sola, así que tiene
 * que leerlo antes de marcar el interruptor.
 */
function contenidoCorregirElNombre() {
  return contenido('Contenido · Corregir el nombre', ANCHO_FORMULARIO, (c) => {
    campoEn(c, 'Nombre', { estado: 'Lleno', valor: 'Jabón de manos' });
    avisoEn(
      c,
      'Aviso · Información',
      'Información',
      'Hay 3 meses ya pagados como «Jabon». Para corregirlo también ahí, otra persona de la casa tiene que aprobarlo.',
    );
    /* La fila con interruptor: el interruptor viene en «Sí» (es lo que trae
     * el componente) y el avatar se tapa, porque aquí no hay ninguna persona:
     * la fila es una opción, no alguien. */
    const fila = filaEn(
      c,
      'Fila · Corregir en lo pagado',
      'Con interruptor',
      'Corregirlo también en lo pagado',
    );
    sinAvatar(fila);
  });
}

/**
 * «Corrección pendiente»: lo que ve Ana después de guardar.
 *
 * El distintivo va arriba (es el estado de la corrección) y debajo se explica
 * que lo pagado sigue con el nombre viejo hasta que otra persona lo apruebe.
 */
function contenidoCorreccionPendiente() {
  return contenido('Contenido · Corrección pendiente', ANCHO_FORMULARIO, (c) => {
    const distintivo = variante('Distintivo de estado', { Estado: 'Pendiente' }).createInstance();
    distintivo.name = 'Distintivo · Estado';
    c.appendChild(distintivo);
    /* El distintivo se queda a la izquierda: el hueco de la ventana centra lo
     * que no se estira. */
    distintivo.layoutAlign = 'MIN';
    const textoDistintivo = distintivo.findOne(
      (x) => x.type === 'TEXT' && x.name === 'Texto · Pendiente',
    );
    if (textoDistintivo) textoDistintivo.characters = 'Cambio de nombre por aprobar';
    parrafo(
      c,
      'Texto · Aviso',
      'Los meses pagados siguen como «Jabon» hasta que otra persona lo apruebe.',
      'Cuerpo',
      { width: ANCHO_FORMULARIO },
    );
    parrafo(c, 'Texto · Sección', 'Meses', 'Título/Sección', {
      width: ANCHO_FORMULARIO,
    });
    /* Diciembre ya se llama así (lo previsto); noviembre, lo pagado, sigue con
     * el nombre viejo hasta que lo apruebe otra persona. */
    filaDeMesEn(c, 'Fila · Diciembre', 'Pendiente', 'diciembre de 2026', '4,50 €');
    filaDeMesEn(c, 'Fila · Noviembre', 'Pagado', 'noviembre de 2026', '3,00 €');
  });
}

/**
 * «Corrección por aprobar»: lo que ve Bea.
 *
 * El avatar de Ana va arriba (quién lo pide) y el texto dice qué quiere
 * cambiar y en cuántos meses ya pagados. Los dos botones, en una fila: las
 * dos respuestas posibles tienen que verse la una al lado de la otra.
 */
function contenidoCorreccionPorAprobar() {
  return contenido('Contenido · Corrección por aprobar', ANCHO_FORMULARIO, (c) => {
    const avatar = variante('Avatar', { Tamaño: '32' }).createInstance();
    avatar.name = 'Avatar · Ana';
    c.appendChild(avatar);
    /* El avatar se queda a la izquierda, como el texto que tiene debajo: el
     * hueco de la ventana centra lo que no se estira. */
    avatar.layoutAlign = 'MIN';
    const iniciales = avatar.findOne(
      (x) => x.type === 'TEXT' && x.name === 'Texto · Iniciales',
    );
    if (iniciales) iniciales.characters = 'A';
    parrafo(
      c,
      'Texto · Aviso',
      'Ana quiere cambiar «Jabon» por «Jabón de manos» en 3 meses ya pagados.',
      'Cuerpo',
      { width: ANCHO_FORMULARIO },
    );
    const botones = filaDeBotones(c, 'Botones · Aprobar');
    botonEn(botones, 'Botón · Aprobar', 'Primario', 'Aprobar').layoutSizingHorizontal = 'FILL';
    botonEn(botones, 'Botón · Rechazar', 'Peligro', 'Rechazar').layoutSizingHorizontal = 'FILL';
  });
}

/* ---------- buildCorregirNombre ---------- */

/**
 * Crea los contenidos y las pantallas de corregir el nombre de algo ya pagado:
 * el formulario, la corrección pendiente y la que otra persona aprueba.
 *
 * @param {object} page  la página «03 · Pantallas»
 */
function buildCorregirNombre(page) {
  const paginaContenidos = paginaPorNombre('04 · Contenidos');
  figma.currentPage = paginaContenidos;

  /* Cada pantalla, su ventana, su contenido, sus textos y la pestaña que va
   * activa: las tres son de la pestaña «Gastos», de donde sale el gasto. */
  const pantallas = [
    ['Ventana · Formulario', 'Corregir el nombre', contenidoCorregirElNombre, {
      'Título': 'Editar «Jabón»',
    }, { 'pestana': 'Gastos' }],
    ['Ventana · Detalle', 'Corrección pendiente', contenidoCorreccionPendiente, {
      'Título': 'Jabón de manos',
    }, { 'pestana': 'Gastos' }],
    ['Ventana · Detalle', 'Corrección por aprobar', contenidoCorreccionPorAprobar, {
      'Título': 'Cambio de nombre',
    }, { 'pestana': 'Gastos' }],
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

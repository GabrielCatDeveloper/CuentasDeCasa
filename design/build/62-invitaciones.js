/* =============================================================================
 * CuentasDeCasa — generador del prototipo en OpenPencil
 * 62-invitaciones.js — las pantallas de las invitaciones con un código: el
 * formulario para crearlo y el código que sale, con los que ya hay.
 *
 * Las dos son instancias de su ventana con el hueco cambiado por su propio
 * componente «Contenido · …» (página «04 · Contenidos»), hecho solo de
 * instancias de los componentes de D2 y de textos.
 * ========================================================================== */

/* ---------- los contenidos ---------- */

/**
 * «Invitar con un código»: el rol que tendrá quien use el código, cuántas
 * personas pueden usarlo y en cuántos días caduca.
 *
 * @returns {object} el componente «Contenido · Invitar con un código»
 */
function contenidoInvitarConUnCodigo() {
  return contenido('Contenido · Invitar con un código', ANCHO_FORMULARIO, (c) => {
    etiquetaEn(c, 'Texto · Rol', 'Rol');
    /* Los tres roles que puede tener quien use el código se ven a la vez: no
     * hace falta abrir nada para elegirlos. */
    controlSegmentadoEn(c, 'Control · Rol', ['Miembro', 'Editor', 'Admin'], 'Miembro');

    etiquetaEn(c, 'Texto · Personas', '¿Cuántas personas pueden usarlo?');
    const personas = variante('Contador', { Tipo: 'Número' }).createInstance();
    personas.name = 'Contador · Personas';
    c.appendChild(personas);
    personas.layoutSizingHorizontal = 'FILL';

    etiquetaEn(c, 'Texto · Caduca', '¿En cuántos días caduca?');
    /* El contador de los días sale con 7: es lo que el servidor usa cuando no
     * se dice otra cosa. */
    const dias = variante('Contador', { Tipo: 'Número' }).createInstance();
    dias.name = 'Contador · Días';
    c.appendChild(dias);
    dias.layoutSizingHorizontal = 'FILL';
    const valor = dias.findOne((x) => x.name === 'Texto · Valor');
    if (valor) valor.characters = '7';
  });
}

/**
 * El código de la invitación y el botón de copiarlo: van dentro de la
 * tarjeta, para que se vea que el código es lo que se copia.
 *
 * @returns {object} el componente «Código · Invitación»
 */
function contenidoCodigoDeInvitacion() {
  /* El ancho de lo que va dentro de la tarjeta: la tarjeta menos sus rellenos.
   * Lo que se meta en la ranura no puede ser más ancho que esto. */
  const anchoRanura = ANCHO_TARJETA - ESPACIO_4 * 2;
  const pieza = comp('Código · Invitación', true, anchoRanura, null);
  pieza.fills = [];
  pieza.itemSpacing = ESPACIO_2;
  /* El código va en grande: es lo que se lee y lo que se copia. */
  parrafo(
    pieza,
    'Texto · Código',
    'K7QM-PX3R-9T',
    'Importe/Grande',
    { width: anchoRanura, align: 'CENTER' },
  );
  botonEn(pieza, 'Botón · Copiar', 'Secundario', 'Copiar').layoutSizingHorizontal = 'FILL';
  return pieza;
}

/* ---------- buildInvitaciones ---------- */

/**
 * Crea los contenidos y las pantallas de las invitaciones con un código: el
 * formulario para crearlo y el código que sale, con los que ya hay.
 *
 * @param {object} page  la página «03 · Pantallas»
 */
function buildInvitaciones(page) {
  const paginaContenidos = paginaPorNombre('04 · Contenidos');
  figma.currentPage = paginaContenidos;

  /* Los contenidos, al final de los que ya hay en la página. */
  let y = 0;
  paginaContenidos.children.forEach((nodo) => {
    y = Math.max(y, nodo.y + nodo.height);
  });
  y += ESPACIO_8;

  /* «Código de invitación»: el código que sale, lo que vale y los códigos que
   * ya hay. */
  const contenidoDeLaInvitacion = () =>
    contenido('Contenido · Código de invitación', ANCHO_FORMULARIO, (c) => {
      /* La tarjeta con el código: el título y el apoyo del componente se
       * tapan, porque aquí dentro va el código, que es lo que se lee. */
      const tarjeta = tarjetaConRanuraEn(c, 'Tarjeta · Código de invitación', '', '');
      const titulo = tarjeta.findOne((x) => x.name === 'Texto · Título');
      if (titulo) {
        titulo.characters = '';
        titulo.visible = false;
      }
      const apoyo = tarjeta.findOne((x) => x.name === 'Texto · Apoyo');
      if (apoyo) {
        apoyo.characters = '';
        apoyo.visible = false;
      }
      enRanura(tarjeta, contenidoCodigoDeInvitacion().createInstance(), 'Código · Invitación');

      parrafo(
        c,
        'Texto · Para quién',
        'Para 1 persona · caduca el 12 de diciembre',
        'Pequeño',
        { color: 'text/secondary', width: ANCHO_FORMULARIO },
      );

      avisoEn(
        c,
        'Aviso · Información',
        'Información',
        'Solo se ve ahora. Si lo pierdes, crea otro.',
      );

      parrafo(c, 'Texto · Sección', 'Códigos vigentes', 'Título/Sección', {
        width: ANCHO_FORMULARIO,
      });

      /* El código que ya hay, con el botón de al lado: la fila no lleva a
       * otra pantalla, lo que se hace con ella es anular el código. */
      const conBoton = row(c, {
        name: 'Fila con acción',
        layoutMode: 'HORIZONTAL',
        itemSpacing: ESPACIO_3,
        counterAxisAlignItems: 'CENTER',
        width: ANCHO_FORMULARIO,
        fills: [],
      });
      conBoton.primaryAxisSizingMode = 'FIXED';
      conBoton.counterAxisSizingMode = 'AUTO';

      const fila = filaEn(
        conBoton,
        'Fila · Código vigente',
        'Simple',
        'Miembro · 0 de 1 usos · caduca el 12 de diciembre',
        null,
      );
      /* Los códigos de la casa no tienen foto. */
      sinAvatar(fila);
      sinChevron(fila);
      /* El texto de la fila es largo y va con el botón al lado: la fila se
       * acota al ancho que queda (el del botón «Anular», que mide 90 px) y el
       * texto baja de línea. Si no, el texto se sale de la pantalla y el
       * botón se va con él. */
      const anchoFila = ANCHO_FORMULARIO - ESPACIO_3 - 90;
      fila.layoutSizingHorizontal = 'FIXED';
      fila.resize(anchoFila, fila.height);
      const izquierda = fila.findOne((x) => x.name === 'Izquierda · Fila');
      if (izquierda) izquierda.layoutSizingHorizontal = 'FILL';
      const cuerpo = fila.findOne((x) => x.name === 'Cuerpo · Fila');
      if (cuerpo) cuerpo.layoutSizingHorizontal = 'FILL';
      const tituloFila = fila.findOne((x) => x.name === 'Texto · Título');
      if (tituloFila) {
        tituloFila.textAutoResize = 'HEIGHT';
        tituloFila.layoutSizingHorizontal = 'FILL';
      }
      fila.layoutSizingVertical = 'HUG';

      botonEn(conBoton, 'Botón · Anular', 'Fantasma', 'Anular').layoutSizingHorizontal = 'FILL';
    });

  const piezas = [
    [
      'Ventana · Formulario',
      'Invitar con un código',
      contenidoInvitarConUnCodigo(),
      { 'Título': 'Invitar con un código' },
      { 'pestana': 'Inicio' },
    ],
    [
      'Ventana · Detalle',
      'Código de invitación',
      contenidoDeLaInvitacion(),
      { 'Título': 'Código de invitación' },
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

  /* Las invitaciones de la casa van en la pestaña «Inicio». */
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

  /* El componente del código va también en la página de los contenidos: la
   * ranura de la tarjeta solo admite instancias. */
  const codigo = paginaContenidos.children.find((nodo) => nodo.name === 'Código · Invitación');
  if (codigo) {
    codigo.x = 0;
    codigo.y = y;
  }

  /* Esta pantalla no guarda nada: crea un código. El botón de la barra de
   * acciones dice «Guardar» en los demás formularios; aquí dice «Crear
   * código». */
  const invitar = page.children.find((nodo) => nodo.name === 'Pantalla · Invitar con un código');
  if (invitar) {
    const crear = invitar.findOne((x) => x.type === 'INSTANCE' && x.name === 'Botón · Guardar');
    if (crear) ponerTextoDeBoton(crear, 'Crear código');
  }
}

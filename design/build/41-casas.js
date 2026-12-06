/* =============================================================================
 * CuentasDeCasa — generador del prototipo en OpenPencil
 * 41-casas.js — las pantallas de las casas y de sus miembros: la lista de casas,
 * la casa, sus miembros, el alta de alguien con su id y las bajas.
 *
 * Cada pantalla es una instancia de su ventana con el hueco cambiado por un
 * componente «Contenido · …» (página «04 · Contenidos») hecho solo de instancias
 * de los componentes de D2 y de textos.
 * ========================================================================== */

/* ---------- medidas ---------- */

/* El ancho del hueco del diálogo: la tarjeta de la ventana menos sus
 * rellenos. */
const ANCHO_DIALOGO = ANCHO_TARJETA - ESPACIO_4 * 2;

/* ---------- ayudantes ---------- */

/**
 * El distintivo de rol de una fila: el de la derecha, cambiado al conjunto de
 * los roles.
 *
 * La fila trae un distintivo de estado («Pagado»), que en una casa no dice
 * nada; se cambia por el del rol, que sí.
 *
 * @param {object} fila  la fila de lista
 * @param {string} rol   Admin, Editor, Miembro o Tesorero
 */
function distintivoDeRolEn(fila, rol) {
  const distintivo = fila.findOne((x) => x.type === 'INSTANCE' && x.name === 'Distintivo · Estado');
  if (!distintivo) return null;
  distintivo.swapComponent(variante('Distintivo de rol', { Rol: rol }));
  distintivo.name = 'Distintivo · Rol';
  const texto = distintivo.findOne((x) => x.name === 'Texto · Rol');
  if (texto) texto.characters = rol;
  return distintivo;
}

/**
 * Un distintivo de rol suelto: el conjunto de los roles, con su texto.
 *
 * @param {object} padre  donde va el distintivo
 * @param {string} nombre el nombre de la capa
 * @param {string} rol    el rol que da el fondo y el color
 */
function distintivoRolEn(padre, nombre, rol) {
  const distintivo = variante('Distintivo de rol', { Rol: rol }).createInstance();
  distintivo.name = nombre;
  padre.appendChild(distintivo);
  const texto = distintivo.findOne((x) => x.name === 'Texto · Rol');
  if (texto) texto.characters = rol;
  return distintivo;
}

/**
 * Un distintivo de estado con su texto: el de «Pendiente», que con su reloj
 * dice que algo está en marcha.
 *
 * @param {object} padre  donde va el distintivo
 * @param {string} nombre el nombre de la capa
 * @param {string} texto  lo que dice
 */
function distintivoPendienteEn(padre, nombre, texto) {
  const distintivo = variante('Distintivo de estado', { Estado: 'Pendiente' }).createInstance();
  distintivo.name = nombre;
  padre.appendChild(distintivo);
  const t = distintivo.findOne((x) => x.name === 'Texto · Pendiente');
  if (t) t.characters = texto;
  return distintivo;
}

/**
 * La línea de debajo de una fila de la lista: lo que va aparte de la fila,
 * como otro distintivo o el botón de cancelar una baja.
 *
 * @param {object} padre  donde va la línea
 * @param {string} nombre el nombre de la capa
 */
function lineaDeFila(padre, nombre) {
  const linea = row(padre, {
    name: nombre,
    layoutMode: 'HORIZONTAL',
    itemSpacing: ESPACIO_2,
    paddingLeft: ESPACIO_4,
    primaryAxisAlignItems: 'SPACE_BETWEEN',
    counterAxisAlignItems: 'CENTER',
    width: ANCHO_FORMULARIO,
    fills: [],
  });
  /* La línea crece con lo que lleva: si no, se queda en 100 px de alto y
   * deja un hueco enorme debajo de la fila. */
  linea.primaryAxisSizingMode = 'FIXED';
  linea.counterAxisSizingMode = 'AUTO';
  return linea;
}

/**
 * El selector de roles: el componente «Selector» con las opciones del rol.
 *
 * El componente viene con las opciones del reparto de un gasto (Fijo, Variable
 * y Asignado); aquí se cambian por las del rol. Los textos se buscan por el
 * nombre que tienen en el componente, porque ese nombre dice qué opción es en
 * el reparto.
 *
 * @param {object} padre   donde va el selector
 * @param {string} nombre  el nombre de la capa
 * @param {string} estado  Abierto (se ven las opciones) o Cerrado
 * @param {string} valor   el rol que está elegido
 * @param {string[]} opciones  los roles, en el orden en que se ven
 */
function selectorDeRolesEn(padre, nombre, estado, valor, opciones) {
  const selector = variante('Selector', { Estado: estado }).createInstance();
  selector.name = nombre;
  padre.appendChild(selector);
  selector.layoutSizingHorizontal = 'FILL';

  /* La opción de arriba es la elegida. */
  const elegida = selector.findOne((x) => x.name === 'Texto · Opción');
  if (elegida) elegida.characters = valor;

  /* Y abajo, los tres segmentos del desplegable. */
  const segmentos = ['Fijo', 'Variable', 'Asignado'];
  segmentos.forEach((segmento, i) => {
    const texto = selector.findOne((x) => x.name === 'Texto · ' + segmento);
    if (!texto) return;
    texto.characters = opciones[i];
    /* El nombre de la capa también cambia: si no, seguiría diciendo qué
     * opción del reparto es. */
    texto.name = 'Texto · ' + opciones[i];
    const marco = texto.parent;
    if (marco && marco.type === 'FRAME') marco.name = 'Segmento · ' + opciones[i];
  });

  return selector;
}

/**
 * La etiqueta de un control: su texto visible, encima.
 *
 * @param {object} padre   donde va la etiqueta
 * @param {string} nombre  el nombre de la capa
 * @param {string} texto   lo que dice
 */
function etiquetaEn(padre, nombre, texto) {
  return parrafo(padre, nombre, texto, 'Etiqueta', {
    color: 'text/primary',
    width: ANCHO_FORMULARIO,
  });
}

/* ---------- los contenidos ---------- */

/** «Mis casas»: las casas de la persona y el botón de crear otra. */
function contenidoMisCasas() {
  return contenido('Contenido · Mis casas', ANCHO_FORMULARIO, (c) => {
    const casa = filaEn(c, 'Fila · Mi casa', 'Con distintivo', 'Mi casa', '3 personas');
    inicialesEn(casa, 'M');
    distintivoDeRolEn(casa, 'Admin');
    const otra = filaEn(c, 'Fila · Casa del pueblo', 'Con distintivo', 'Casa del pueblo', '5 personas');
    inicialesEn(otra, 'C');
    distintivoDeRolEn(otra, 'Miembro');
    botonEn(c, 'Botón · Crear una casa', 'Primario', 'Crear una casa').layoutSizingHorizontal = 'FILL';
  });
}

/** «Sin casas»: la lista vacía, con el motivo y el botón de crearla. */
function contenidoSinCasas() {
  return contenido('Contenido · Sin casas', ANCHO_FORMULARIO, (c) => {
    const vacio = COMP['Estado vacío'].createInstance();
    vacio.name = 'Estado vacío · Sin casas';
    c.appendChild(vacio);
    vacio.layoutSizingHorizontal = 'FILL';
    const titulo = vacio.findOne((x) => x.name === 'Texto · Título');
    if (titulo) titulo.characters = 'Aún no estás en ninguna casa';
    const texto = vacio.findOne((x) => x.name === 'Texto · Texto');
    if (texto) texto.characters = 'Crea una o pásale tu id a quien ya tenga una para que te añada.';
    const boton = vacio.findOne((x) => x.name === 'Botón · Estado vacío');
    if (boton) ponerTextoDeBoton(boton, 'Crear una casa');
  });
}

/** «Crear una casa»: el nombre y lo que pasa al crearla. */
function contenidoCrearUnaCasa() {
  return contenido('Contenido · Crear una casa', ANCHO_FORMULARIO, (c) => {
    campoEn(c, 'Nombre de la casa', {});
    parrafo(c, 'Texto · Nota', 'Serás admin de la casa.', 'Pequeño', {
      color: 'text/secondary',
      width: ANCHO_FORMULARIO,
    });
  });
}

/** «Casa»: lo que debes este mes y las tres secciones de la casa. */
function contenidoCasa() {
  return contenido('Contenido · Casa', ANCHO_FORMULARIO, (c) => {
    /* La tarjeta del mes: el importe va en rojo (tono «Debe») y el texto
     * «Este mes debes» dice lo mismo, para que no dependa del color. */
    const debe = variante('Tarjeta de importe', { Tono: 'Debe' }).createInstance();
    debe.name = 'Tarjeta · Este mes debes';
    c.appendChild(debe);
    debe.layoutSizingHorizontal = 'FILL';
    const etiqueta = debe.findOne((x) => x.name === 'Texto · Etiqueta');
    if (etiqueta) etiqueta.characters = 'Este mes debes';
    const importe = debe.findOne((x) => x.name === 'Texto · Importe');
    if (importe) importe.characters = '90,00 €';
    const apoyo = debe.findOne((x) => x.name === 'Texto · Apoyo');
    if (apoyo) apoyo.visible = false;

    const miembros = filaEn(c, 'Fila · Miembros', 'Simple', 'Miembros', null);
    sinAvatar(miembros);
    const gastos = filaEn(c, 'Fila · Gastos', 'Simple', 'Gastos', null);
    sinAvatar(gastos);
    const reparto = filaEn(c, 'Fila · Reparto', 'Simple', 'Reparto', 'Fijos a partes iguales · Variables por ingresos');
    sinAvatar(reparto);
  });
}

/** «Miembros»: la lista de la casa, con el rol de cada uno. */
function contenidoMiembros() {
  return contenido('Contenido · Miembros', ANCHO_FORMULARIO, (c) => {
    /* Ana: admin y tesorera. En la fila solo cabe un distintivo, así que el
     * segundo rol va en la línea de abajo. */
    const ana = filaEn(c, 'Fila · Ana', 'Con distintivo', 'Ana', '@ana');
    inicialesEn(ana, 'A');
    distintivoDeRolEn(ana, 'Admin');
    const lineaAna = lineaDeFila(c, 'Línea · Ana');
    distintivoRolEn(lineaAna, 'Distintivo · Tesorero', 'Tesorero');

    /* Bea: con la baja de admin ya programada. El distintivo lleva su texto,
     * para que no se vea solo por el color. */
    const bea = filaEn(c, 'Fila · Bea', 'Con distintivo', 'Bea', '@bea');
    inicialesEn(bea, 'B');
    distintivoDeRolEn(bea, 'Editor');
    const lineaBea = lineaDeFila(c, 'Línea · Bea');
    distintivoPendienteEn(lineaBea, 'Distintivo · Baja programada', 'Deja de ser admin en 24 h');
    botonEn(lineaBea, 'Botón · Cancelar', 'Secundario', 'Cancelar');

    /* Carlos: miembro y nada más. */
    const carlos = filaEn(c, 'Fila · Carlos', 'Con distintivo', 'Carlos', '@carlos');
    inicialesEn(carlos, 'C');
    distintivoDeRolEn(carlos, 'Miembro');

    botonEn(c, 'Botón · Añadir a alguien', 'Primario', 'Añadir a alguien')
      .layoutSizingHorizontal = 'FILL';
  });
}

/** «Añadir a alguien»: el id de la persona y el rol que se le da. */
function contenidoAnadirAlguien() {
  return contenido('Contenido · Añadir a alguien', ANCHO_FORMULARIO, (c) => {
    campoEn(c, 'Id de la persona', {
      ayuda: 'Lo encuentra en su perfil, en “Tu id”',
    });
    etiquetaEn(c, 'Texto · Rol', 'Rol');
    selectorDeRolesEn(c, 'Selector · Rol', 'Abierto', 'Miembro', ['Miembro', 'Editor', 'Admin']);
  });
}

/** «Añadir: no existe»: lo mismo, con el id que no es de ninguna cuenta. */
function contenidoAnadirNoExiste() {
  return contenido('Contenido · Añadir: no existe', ANCHO_FORMULARIO, (c) => {
    campoEn(c, 'Id de la persona', {
      estado: 'Error',
      error: 'No hay ninguna cuenta con ese id',
    });
    etiquetaEn(c, 'Texto · Rol', 'Rol');
    selectorDeRolesEn(c, 'Selector · Rol', 'Abierto', 'Miembro', ['Miembro', 'Editor', 'Admin']);
  });
}

/** «Miembro»: la ficha de una persona de la casa. */
function contenidoMiembro() {
  return contenido('Contenido · Miembro', ANCHO_FORMULARIO, (c) => {
    etiquetaEn(c, 'Texto · Rol', 'Rol');
    /* El selector va cerrado: aquí se ve el rol que tiene (Bea es editora),
     * no el desplegable con las opciones. */
    selectorDeRolesEn(c, 'Selector · Rol', 'Cerrado', 'Editor', ['Miembro', 'Editor', 'Admin']);
    interruptorEn(c, 'Interruptor · Tesorero', 'No', 'Tesorero');
    interruptorEn(c, 'Interruptor · Participa', 'Sí', 'Participa en los gastos');
    /* Los ingresos solo los ve quien es admin de la casa: aquí se ven porque
     * quien mira la ficha es admin. */
    const ingresos = filaEn(c, 'Fila · Ingresos', 'Simple', 'Ingresos', 'Trabaja · 1.800,00 € al mes');
    sinAvatar(ingresos);
    botonEn(c, 'Botón · Quitar de la casa', 'Peligro', 'Quitar de la casa')
      .layoutSizingHorizontal = 'FILL';
  });
}

/** «Salir de la casa»: la confirmación, con el aviso de los 24 h. */
function contenidoSalirDeLaCasa() {
  return contenido('Contenido · Salir de la casa', ANCHO_DIALOGO, (c) => {
    parrafo(
      c,
      'Texto · Mensaje',
      'Como eres admin, saldrás dentro de 24 h. Hasta entonces puedes cancelarlo.',
      'Cuerpo',
      { width: ANCHO_DIALOGO },
    );
  });
}

/** «No puedes salir»: la casa se quedaría sin ningún admin. */
function contenidoNoPuedesSalir() {
  return contenido('Contenido · No puedes salir', ANCHO_DIALOGO, (c) => {
    parrafo(
      c,
      'Texto · Mensaje',
      'Eres el único admin de la casa. Nombra a otra persona admin antes de salir.',
      'Cuerpo',
      { width: ANCHO_DIALOGO },
    );
  });
}

/* ---------- buildCasas ---------- */

/**
 * Crea los contenidos y las pantallas de las casas y sus miembros.
 *
 * @param {object} page  la página «03 · Pantallas»
 */
function buildCasas(page) {
  const paginaContenidos = paginaPorNombre('04 · Contenidos');
  figma.currentPage = paginaContenidos;

  const pantallas = [
    ['Ventana · App', 'Mis casas', contenidoMisCasas, { Casa: 'Mis casas' }],
    ['Ventana · App', 'Sin casas', contenidoSinCasas, { Casa: 'Mis casas' }],
    ['Ventana · Formulario', 'Crear una casa', contenidoCrearUnaCasa, { Título: 'Crear una casa' }],
    ['Ventana · App', 'Casa', contenidoCasa, {}],
    ['Ventana · Detalle', 'Miembros', contenidoMiembros, { Título: 'Miembros' }],
    ['Ventana · Formulario', 'Añadir a alguien', contenidoAnadirAlguien, { Título: 'Añadir a alguien' }],
    ['Ventana · Formulario', 'Añadir: no existe', contenidoAnadirNoExiste, { Título: 'Añadir a alguien' }],
    ['Ventana · Detalle', 'Miembro', contenidoMiembro, { Título: 'Bea' }],
    ['Diálogo · Confirmar', 'Salir de la casa', contenidoSalirDeLaCasa, { Título: '¿Salir de la casa?' }],
    ['Diálogo · Confirmar', 'No puedes salir', contenidoNoPuedesSalir, { Título: 'No puedes salir' }],
  ];

  /* Los contenidos van debajo de los que ya hay en la página. */
  let y = 0;
  paginaContenidos.children.forEach((nodo) => {
    y = Math.max(y, nodo.y + nodo.height);
  });
  y += ESPACIO_8;

  const contenidos = pantallas.map(([ventana, nombre, fabrica, textos]) => {
    const pieza = fabrica();
    pieza.x = 0;
    pieza.y = y;
    y += pieza.height + ESPACIO_8;
    return [ventana, nombre, pieza, textos];
  });

  /* Las pantallas, a la derecha de las que ya hay. */
  figma.currentPage = page;
  let x = 0;
  page.children.forEach((nodo) => {
    x = Math.max(x, nodo.x + nodo.width);
  });
  x += ESPACIO_8;

  contenidos.forEach(([ventana, nombre, pieza, textos]) => {
    const instancia = pantalla(page, ventana, nombre, pieza, textos);
    instancia.x = x;
    instancia.y = 0;
    x += ANCHO_PANTALLA + ESPACIO_8;
  });

  /* Los diálogos llevan su mensaje en el hueco de la tarjeta: el texto de
   * apoyo de la tarjeta se esconde, porque si no salía dos veces. */
  ['Salir de la casa', 'No puedes salir'].forEach((nombre) => {
    const instancia = page.children.find((nodo) => nodo.name === 'Pantalla · ' + nombre);
    if (!instancia) return;
    const apoyo = instancia.findOne((x) => x.type === 'TEXT' && x.name === 'Texto · Apoyo');
    if (apoyo) apoyo.visible = false;
  });
}

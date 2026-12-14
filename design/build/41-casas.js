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

/* El ancho del texto de la baja de admin: lo que queda en la línea de la fila
 * (menos su relleno). El texto es largo y, sin esto, se saldría de la
 * tarjeta. */
const ANCHO_BAJA_ADMIN = ANCHO_FORMULARIO - ESPACIO_4;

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
 * La línea de debajo de una fila de la lista: lo que va aparte de la fila,
 * como otro distintivo o el texto de la baja de admin.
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
 * El control segmentado: una fila de 2 a 4 segmentos de igual ancho, con uno
 * elegido.
 *
 * Sustituye al «Selector» abierto, que pintaba la cabecera del desplegable y las
 * opciones debajo y se veía como dos controles para lo mismo.
 *
 * @param {object} padre    donde va el control
 * @param {string} nombre   el nombre de la capa
 * @param {string[]} opciones  los textos de los segmentos, en orden
 * @param {string} elegido  el texto del segmento que sale elegido
 */
function controlSegmentadoEn(padre, nombre, opciones, elegido) {
  const control = variante('Control segmentado', { Opciones: String(opciones.length) })
    .createInstance();
  control.name = nombre;
  padre.appendChild(control);
  control.layoutSizingHorizontal = 'FILL';

  /* Los textos de ejemplo del componente, en el orden en que los pone
   * `crearControlSegmentado`: cada segmento se busca por el nombre que trae de
   * fábrica, porque el de la pantalla cambia. */
  const EJEMPLOS = ['Uno', 'Dos', 'Tres', 'Cuatro'];

  opciones.forEach((opcion, i) => {
    const marco = control.findOne(
      (x) => x.type === 'FRAME' && x.name === 'Opción · ' + EJEMPLOS[i],
    );
    if (!marco) return;
    const t = marco.findOne((x) => x.type === 'TEXT' && x.name === 'Texto · ' + EJEMPLOS[i]);
    if (!t) return;
    t.characters = opcion;
    /* Los nombres de las capas también cambian: el del segmento es el nombre
     * accesible de la opción, y el del texto dice lo que dice. */
    t.name = 'Texto · ' + opcion;
    marco.name = 'Opción · ' + opcion;

    /* El resaltado se mueve cambiando el fondo y el color de los que ya hay:
     * dentro de una instancia se pueden cambiar propiedades, pero no añadir
     * capas. El componente sale con un segmento elegido, y no siempre es el
     * de esta pantalla. */
    const esElegido = opcion === elegido;
    marco.fills = [tok(esElegido ? 'bg/raised' : 'bg/inset')];
    t.fills = [tok(esElegido ? 'text/primary' : 'text/secondary')];
    /* Y su estilo: el elegido va en fuerte, como en el componente; los otros,
     * en pequeño. */
    const estilo = TEXT_STYLES.find((s) => s.name === (esElegido ? 'Cuerpo/Fuerte' : 'Pequeño'));
    if (!estilo) return;
    t.fontName = { family: 'Inter', style: estilo.weight };
    t.fontSize = estilo.size;
    t.lineHeight = { unit: 'PIXELS', value: estilo.line };
    t.letterSpacing = { unit: 'PERCENT', value: 0 };
    t.textStyleId = TEXT_STYLE_IDS[estilo.name];
  });

  return control;
}

/**
 * El botón flotante: el «+» de abajo a la derecha.
 *
 * Va en posición absoluta: así no empuja nada y la ventana sigue midiendo lo
 * mismo. Queda a 16 px del borde derecho de la pantalla y a 16 px por encima
 * de la barra de pestañas (que ocupa los últimos 64 px de los 844).
 *
 * OpenPencil no deja meter capas dentro de una instancia (la pantalla es una
 * instancia de su ventana), así que el botón va en el componente del
 * contenido de la pantalla: cada pantalla tiene el suyo, así que el botón
 * solo sale en ella. El contenido empieza bajo la barra superior (56 px), y
 * de ahí sale la `y`.
 *
 * @param {object} pantalla  la instancia de la pantalla
 * @param {string} nombre    el nombre de la capa (el nombre accesible)
 */
function botonFlotanteEn(pantalla, nombre) {
  const boton = variante('Botón flotante', { Estado: 'Normal' }).createInstance();
  boton.name = nombre;
  const hueco = huecoDe(pantalla);
  if (!hueco || !hueco.mainComponent) return null;
  hueco.mainComponent.appendChild(boton);
  boton.layoutPositioning = 'ABSOLUTE';
  /* 16 px del borde derecho de la pantalla. */
  boton.x = ANCHO_PANTALLA - ESPACIO_4 - LADO_BOTON_FLOTANTE;
  /* 16 px por encima de la barra de pestañas (que ocupa los últimos 64 px de
   * los 844), y el contenido empieza bajo la barra superior (56 px). */
  boton.y = 844 - ALTO_PESTAÑA - LADO_BOTON_FLOTANTE - ESPACIO_4 - ALTO_BARRA;
  return boton;
}

/**
 * La lista de miembros de la casa: las filas de Ana, Bea y Carlos.
 *
 * La lista es la misma para quien la mire: lo único que cambia es si quien
 * mira es admin (y entonces las filas llevan el chevron de que se pueden
 * pulsar) o no, y quién mira: su fila lleva la etiqueta «Tú» en el detalle,
 * porque la «Fila de lista» no tiene sitio para una etiqueta aparte y así la
 * fila de quien mira se distingue sin tocar las de los demás.
 *
 * @param {object} padre        donde va la lista
 * @param {boolean} conChevron  si las filas llevan el chevron
 * @param {string} quienMira    el nombre de la persona cuya fila lleva «Tú»
 */
function listaDeMiembrosEn(padre, conChevron, quienMira) {
  /* Solo quien es admin puede cambiar el rol de alguien: las filas que ve Ana
   * llevan el chevron y las de Carlos no. */
  const tipo = conChevron ? 'Con distintivo y chevron' : 'Con distintivo';

  /* Ana: admin y tesorera. En la fila solo cabe un distintivo, así que el
   * segundo rol va en la línea de abajo. */
  const ana = filaEn(padre, 'Fila · Ana', tipo, 'Ana', quienMira === 'Ana' ? 'Tú' : '@ana');
  inicialesEn(ana, 'A');
  distintivoDeRolEn(ana, 'Admin');
  const lineaAna = lineaDeFila(padre, 'Línea · Ana');
  distintivoRolEn(lineaAna, 'Distintivo · Tesorero', 'Tesorero');

  /* Bea: ha decidido dejar de ser admin. Durante las 24 h sigue siendo admin
   * (lo dice el distintivo) y su baja la ve todo el mundo, pero solo ella
   * puede cancelarla: aquí no hay ningún botón. */
  const bea = filaEn(padre, 'Fila · Bea', tipo, 'Bea', '@bea');
  inicialesEn(bea, 'B');
  distintivoDeRolEn(bea, 'Admin');
  const lineaBea = lineaDeFila(padre, 'Línea · Bea');
  parrafo(
    lineaBea,
    'Texto · Baja de admin',
    'Deja de ser admin en 24 h (lo ha decidido ella)',
    'Pequeño',
    { color: 'text/secondary', width: ANCHO_BAJA_ADMIN },
  );

  /* Carlos: miembro y nada más. */
  const carlos = filaEn(padre, 'Fila · Carlos', tipo, 'Carlos', quienMira === 'Carlos' ? 'Tú' : '@carlos');
  inicialesEn(carlos, 'C');
  distintivoDeRolEn(carlos, 'Miembro');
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

/**
 * El marco del contenido, alto: el botón flotante va dentro, en posición
 * absoluta, y así no se sale del marco (en la página «04 · Contenidos» el
 * botón se dibujaría encima del contenido que va detrás).
 *
 * @param {object} pieza  el componente del contenido
 */
function pieceAlto(pieza) {
  /* El alto del hueco de la ventana: lo que queda entre la barra superior y
   * la barra de pestañas (844 − 56 − 64). */
  pieza.primaryAxisSizingMode = 'FIXED';
  pieza.resize(pieza.width, 844 - ALTO_BARRA - ALTO_PESTAÑA);
  return pieza;
}

/* ---------- los contenidos ---------- */

/** «Mis casas»: las casas de la persona. El «+» va en la pantalla. */
function contenidoMisCasas() {
  const pieza = contenido('Contenido · Mis casas', ANCHO_FORMULARIO, (c) => {
    const casa = filaEn(c, 'Fila · Mi casa', 'Con distintivo', 'Mi casa', '3 personas');
    inicialesEn(casa, 'M');
    distintivoDeRolEn(casa, 'Admin');
    const otra = filaEn(c, 'Fila · Casa del pueblo', 'Con distintivo', 'Casa del pueblo', '5 personas');
    inicialesEn(otra, 'C');
    distintivoDeRolEn(otra, 'Miembro');
  });
  return pieceAlto(pieza);
}

/** «Sin casas»: la lista vacía, con el motivo y el botón de crearla. */
function contenidoSinCasas() {
  return contenido('Contenido · Sin casas', ANCHO_FORMULARIO, (c) => {
    const vacio = variante('Estado vacío', { Icono: 'Gastos' }).createInstance();
    vacio.name = 'Estado vacío · Sin casas';
    c.appendChild(vacio);
    vacio.layoutSizingHorizontal = 'FILL';
    const titulo = vacio.findOne((x) => x.name === 'Texto · Título');
    if (titulo) titulo.characters = 'Aún no estás en ninguna casa';
    const texto = vacio.findOne((x) => x.name === 'Texto · Texto');
    if (texto) texto.characters = 'Crea una o pásale tu id a quien ya tenga una para que te añada.';
    const boton = vacio.findOne((x) => x.name === 'Botón · Estado vacío');
    if (boton) ponerTextoDeBoton(boton, 'Crear una casa');
    /* Quien ya tenía cuenta no viene a crear una casa: viene a recuperarla con
     * un contacto de confianza. El botón va debajo del estado vacío, que es
     * lo que se ve primero. */
    botonEn(c, 'Botón · Ya tenía cuenta', 'Fantasma', 'Ya tenía cuenta')
      .layoutSizingHorizontal = 'FILL';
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

/** «Casa»: lo que queda por poner en el bote y las secciones de la casa. */
function contenidoCasa() {
  return contenido('Contenido · Casa', ANCHO_FORMULARIO, (c) => {
    /* La tarjeta de lo que falta: el importe va en el color del texto (tono
     * «Neutro») y la etiqueta «Aún tienes que poner en el bote» lo dice con
     * palabras. El rojo se queda para el error y para lo que no tiene vuelta
     * atrás: deber dinero no es un error, y el color era redundante. */
    const debe = variante('Tarjeta de importe', { Tono: 'Neutro', Tamaño: 'Normal' }).createInstance();
    debe.name = 'Tarjeta · Aún tienes que poner';
    c.appendChild(debe);
    debe.layoutSizingHorizontal = 'FILL';
    const etiqueta = debe.findOne((x) => x.name === 'Texto · Etiqueta');
    if (etiqueta) etiqueta.characters = 'Aún tienes que poner en el bote';
    const importe = debe.findOne((x) => x.name === 'Texto · Importe');
    if (importe) importe.characters = '90,00 €';
    const apoyo = debe.findOne((x) => x.name === 'Texto · Apoyo');
    if (apoyo) apoyo.visible = false;

    /* El botón va justo debajo de la tarjeta: dentro de una instancia no se
     * pueden añadir capas, así que no puede ir dentro de ella. */
    botonEn(c, 'Botón · Poner dinero', 'Primario', 'Poner dinero')
      .layoutSizingHorizontal = 'FILL';

    /* Lo que falta por pagar del mes: la fila lleva su flecha, porque desde
     * aquí se llega a «Este mes». */
    const esteMes = filaEn(
      c,
      'Fila · Este mes',
      'Simple',
      'Este mes',
      'Falta por pagar 142,49 € de 172,49 €',
    );
    sinAvatar(esteMes);

    const miembros = filaEn(c, 'Fila · Miembros', 'Simple', 'Miembros', null);
    sinAvatar(miembros);
    const reparto = filaEn(c, 'Fila · Reparto', 'Simple', 'Reparto', 'Fijos por porcentajes · Variables equitativo');
    sinAvatar(reparto);
  });
}

/** «Casa al día»: no queda nada por poner en el bote. */
function contenidoCasaAlDia() {
  return contenido('Contenido · Casa al día', ANCHO_FORMULARIO, (c) => {
    /* La tarjeta con el ✓ de pagado: es la variante del componente «Tarjeta»
     * que ya lo trae puesto, porque dentro de una instancia no se pueden
     * meter capas. El ✓ va con el título, para que el estado no se distinga
     * solo por el color. */
    const tarjeta = variante('Tarjeta', { Icono: 'Pagado' }).createInstance();
    tarjeta.name = 'Tarjeta · Estás al día';
    c.appendChild(tarjeta);
    tarjeta.layoutSizingHorizontal = 'FILL';
    const titulo = tarjeta.findOne((x) => x.name === 'Texto · Título');
    if (titulo) titulo.characters = 'Estás al día';
    const apoyo = tarjeta.findOne((x) => x.name === 'Texto · Apoyo');
    if (apoyo) apoyo.characters = 'No te queda nada por poner en el bote.';

    /* Las secciones de la casa, las mismas que en la pantalla «Casa». Aquí no
     * hay nada por poner, así que no hay botón. */
    const esteMes = filaEn(c, 'Fila · Este mes', 'Simple', 'Este mes', 'Todo pagado');
    sinAvatar(esteMes);
    const miembros = filaEn(c, 'Fila · Miembros', 'Simple', 'Miembros', null);
    sinAvatar(miembros);
    const reparto = filaEn(c, 'Fila · Reparto', 'Simple', 'Reparto', 'Fijos por porcentajes · Variables equitativo');
    sinAvatar(reparto);
  });
}

/** «Miembros»: la lista de la casa, con el rol de cada uno. Lo que ve Ana. */
function contenidoMiembros() {
  const pieza = contenido('Contenido · Miembros', ANCHO_FORMULARIO, (c) => {
    /* Solo quien es admin puede cambiar a alguien de la casa: sus filas
     * llevan el chevron. El lápiz para editar la casa va en la barra. Quien
     * mira es Ana: su fila lleva «Tú». */
    listaDeMiembrosEn(c, true, 'Ana');
  });
  return pieceAlto(pieza);
}

/** «Miembros (lo ve Carlos)»: la misma lista, sin «Añadir a alguien». */
function contenidoMiembrosDeCarlos() {
  return contenido('Contenido · Miembros (lo ve Carlos)', ANCHO_FORMULARIO, (c) => {
    /* Carlos no puede cambiar nada: sus filas no llevan chevron. Quien mira es
     * él: su fila lleva «Tú». */
    listaDeMiembrosEn(c, false, 'Carlos');
  });
}

/** «Mi rol (lo ve Bea)»: su rol y lo único que puede cancelar: su baja. */
function contenidoMiRolDeBea() {
  return contenido('Contenido · Mi rol (lo ve Bea)', ANCHO_FORMULARIO, (c) => {
    const distintivo = distintivoRolEn(c, 'Distintivo · Rol', 'Admin');
    /* El distintivo va a la izquierda, como el resto de las etiquetas: el hueco
     * de la ventana centra lo que no se estira. */
    distintivo.layoutAlign = 'MIN';
    avisoEn(
      c,
      'Aviso · Información',
      'Información',
      'Has decidido dejar de ser admin: dejarás de serlo en 24 h. Solo tú puedes cancelarlo.',
    );
    botonEn(c, 'Botón · Seguir siendo admin', 'Secundario', 'Seguir siendo admin')
      .layoutSizingHorizontal = 'FILL';
  });
}

/**
 * «Editar la casa»: el nombre, el reparto y añadir a alguien. Se llega con el
 * lápiz de «Miembros»; es algo que se hace poco, así que añadir a alguien
 * puede costar un toque más. Cambiar el rol de alguien o quitarlo de la casa
 * sigue en su ficha (pulsando su fila en «Miembros»).
 */
function contenidoEditarLaCasa() {
  return contenido('Contenido · Editar la casa', ANCHO_FORMULARIO, (c) => {
    campoEn(c, 'Nombre de la casa', { estado: 'Lleno', valor: 'Piso Gràcia' });
    /* El reparto de la casa es el que viene puesto en cada gasto nuevo; cada
     * gasto lo puede cambiar. «Equitativo» reparte por ingresos (solo la app
     * los ve); si no, por los porcentajes de la casa, que pueden ser
     * distintos para cada persona (decisión del 11/12/2026). */
    etiquetaEn(c, 'Texto · Reparto', 'Reparto de los gastos nuevos');
    const fijos = filaEn(c, 'Fila · Gastos fijos', 'Simple', 'Gastos fijos', 'Por porcentajes');
    sinAvatar(fijos);
    const variables = filaEn(c, 'Fila · Gastos variables', 'Simple', 'Gastos variables', 'Equitativo (por ingresos)');
    sinAvatar(variables);
    const porcentajes = filaEn(c, 'Fila · Porcentajes', 'Simple', 'Porcentajes', 'Ana 50 % · Bea 25 % · Carlos 25 %');
    sinAvatar(porcentajes);
    /* Opcional (decisión del 11/12/2026): los ingresos solo los usa la app,
     * pero si se ve lo que paga cada uno se deducen. Con un reparto por
     * ingresos viene encendido; vale para todos, admins incluidos. */
    interruptorEn(c, 'Interruptor · Solo lo suyo', 'Sí', 'Cada uno ve solo lo suyo');
    etiquetaEn(c, 'Texto · Miembros', 'Miembros');
    botonEn(c, 'Botón · Añadir a alguien', 'Secundario', 'Añadir a alguien')
      .layoutSizingHorizontal = 'FILL';
    parrafo(
      c,
      'Texto · Nota',
      'Para cambiar el rol de alguien o quitarlo de la casa, pulsa en su nombre en «Miembros».',
      'Pequeño',
      { color: 'text/secondary', width: ANCHO_FORMULARIO },
    );
  });
}

/**
 * «Porcentajes»: el porcentaje de cada persona en los gastos que se reparten
 * por porcentajes (decisión del 11/12/2026). Al elegirlo, todos tienen el
 * mismo; luego se cambia aquí.
 *
 * Para que sea fácil, la suma siempre da 100 %: lo que le quitas o le das a
 * alguien se reparte entre los demás en proporción a lo que ya tienen, y se ve
 * al momento. Quien está «Fijado» no se mueve. Aquí Ana pasa de 33 % a 50 %
 * con Carlos fijado en 25 %: el resto sale de Bea.
 */
function contenidoPorcentajes() {
  return contenido('Contenido · Porcentajes', ANCHO_FORMULARIO, (c) => {
    parrafo(
      c,
      'Texto · Ayuda',
      'Si cambias a alguien, la diferencia se reparte entre los demás. Quien está fijado no se mueve.',
      'Pequeño',
      { color: 'text/secondary', width: ANCHO_FORMULARIO },
    );
    [['Ana', '50', false], ['Bea', '25', false], ['Carlos', '25', true]].forEach(
      ([nombre, valor, fijado]) => {
        const fila = row(c, {
          name: 'Fila · ' + nombre,
          layoutMode: 'HORIZONTAL',
          itemSpacing: ESPACIO_2,
          counterAxisAlignItems: 'CENTER',
          width: ANCHO_FORMULARIO,
          fills: [],
        });
        fila.primaryAxisSizingMode = 'FIXED';
        fila.counterAxisSizingMode = 'AUTO';
        parrafo(fila, 'Texto · Nombre', nombre, 'Cuerpo/Fuerte', { width: 100 })
          .layoutSizingHorizontal = 'FILL';
        const contador = variante('Contador', { Tipo: 'Número' }).createInstance();
        contador.name = 'Contador · ' + nombre;
        fila.appendChild(contador);
        const numero = contador.findOne((x) => x.name === 'Texto · Valor');
        if (numero) numero.characters = valor;
        /* El «%» va fuera del contador: en sus 32 px solo cabe el número. */
        parrafo(fila, 'Texto · Por ciento', '%', 'Cuerpo/Fuerte', { width: 16 });
        /* Los dos botones miden lo mismo, «Fijar» y «Fijado»: si no, los
         * contadores no quedan en columna. */
        const fijar = botonEn(fila, 'Botón · Fijar', fijado ? 'Secundario' : 'Fantasma', fijado ? 'Fijado' : 'Fijar');
        fijar.layoutSizingHorizontal = 'FIXED';
        fijar.resize(96, fijar.height);
      },
    );
    parrafo(c, 'Texto · Suma', 'Suma: 100 %', 'Cuerpo/Fuerte', { width: ANCHO_FORMULARIO });
    botonEn(c, 'Botón · Repartir por igual', 'Fantasma', 'Repartir por igual')
      .layoutSizingHorizontal = 'FILL';
  });
}

/** «Añadir a alguien»: el código de persona y el rol que se le da. */
function contenidoAnadirAlguien() {
  return contenido('Contenido · Añadir a alguien', ANCHO_FORMULARIO, (c) => {
    /* La persona se añade con su código de persona, no con su id: la ayuda
     * dice dónde lo tiene, para que no haya que preguntar. */
    const campo = campoEn(c, 'Código de persona', {
      ayuda: 'Pídeselo: lo tiene en «Tu cuenta», en «Tu código de persona».',
    });
    /* La ayuda es más larga que el campo: si no se le da su ancho, se sale de
     * la pantalla y se corta. Con ese ancho se parte en dos líneas. */
    const ayuda = campo.findOne((x) => x.name === 'Texto · Ayuda');
    if (ayuda) {
      ayuda.textAutoResize = 'HEIGHT';
      ayuda.layoutSizingHorizontal = 'FILL';
    }
    etiquetaEn(c, 'Texto · Rol', 'Rol');
    controlSegmentadoEn(c, 'Control · Rol', ['Miembro', 'Editor', 'Admin'], 'Miembro');
  });
}

/** «Añadir: no existe»: lo mismo, con un código que no es de ninguna cuenta. */
function contenidoAnadirNoExiste() {
  return contenido('Contenido · Añadir: no existe', ANCHO_FORMULARIO, (c) => {
    /* En estado de error el campo enseña el error en vez de la ayuda. */
    campoEn(c, 'Código de persona', {
      estado: 'Error',
      error: 'Ese código no es un código de persona.',
    });
    etiquetaEn(c, 'Texto · Rol', 'Rol');
    controlSegmentadoEn(c, 'Control · Rol', ['Miembro', 'Editor', 'Admin'], 'Miembro');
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
    /* Sin fila de ingresos: no los ve nadie, ni los admins; solo la app los
     * usa para el reparto (decisión del 11/12/2026). */
    /* La fila del plan de pagos: Bea no llega a ponerlo todo este mes, así que
     * Ana le parte lo que debe en plazos. */
    const plan = filaEn(c, 'Fila · Plan de pagos', 'Simple', 'Plan de pagos', 'Sin plan');
    sinAvatar(plan);
    /* Quitar a alguien de la casa va al final y con 24 px de aire encima: es
     * lo que no tiene vuelta atrás y no puede ir pegado a las filas de arriba.
     * El contenido separa sus hijos con 12, así que el aire sale de un
     * separador vacío entre la fila y el botón (12 + 0 + 12 = 24) y el botón
     * se queda como último hijo del contenido. Y es un «Peligro secundario»:
     * dice lo mismo sin gritar. */
    stack(c, { name: 'Quitar · Separado', height: 0, fills: [] });
    botonEn(c, 'Botón · Quitar de la casa', 'Peligro secundario', 'Quitar de la casa')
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

/** «No puedes dejar de ser admin»: hay que nombrar a otra persona admin antes. */
function contenidoNoPuedesDejarDeSerAdmin() {
  return contenido('Contenido · No puedes dejar de ser admin', ANCHO_DIALOGO, (c) => {
    parrafo(
      c,
      'Texto · Mensaje',
      'Eres el único admin de la casa. Nombra a otra persona admin antes.',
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
    ['Ventana · App', 'Mis casas', contenidoMisCasas, { Casa: 'Mis casas' }, {
      'pestana': 'Inicio',
    }],
    ['Ventana · App', 'Sin casas', contenidoSinCasas, { Casa: 'Mis casas' }, {
      'pestana': 'Inicio',
      'centrado': true,
    }],
    ['Ventana · Formulario', 'Crear una casa', contenidoCrearUnaCasa, { Título: 'Crear una casa' }, {
      'pestana': 'Inicio',
    }],
    ['Ventana · App', 'Casa', contenidoCasa, { Casa: 'Piso Gràcia' }, { 'pestana': 'Inicio' }],
    ['Ventana · App', 'Casa al día', contenidoCasaAlDia, { Casa: 'Piso Gràcia' }, { 'pestana': 'Inicio' }],
    ['Ventana · Detalle', 'Miembros', contenidoMiembros, { Título: 'Miembros' }, {
      'pestana': 'Inicio',
    }],
    ['Ventana · Detalle', 'Miembros (lo ve Carlos)', contenidoMiembrosDeCarlos, { Título: 'Miembros' }],
    ['Ventana · Detalle', 'Mi rol (lo ve Bea)', contenidoMiRolDeBea, { Título: 'Bea' }],
    ['Ventana · Formulario', 'Editar la casa', contenidoEditarLaCasa, { Título: 'Editar la casa' }, {
      'pestana': 'Inicio',
    }],
    ['Ventana · Formulario', 'Porcentajes', contenidoPorcentajes, { Título: 'Porcentajes' }, {
      'pestana': 'Inicio',
    }],
    ['Ventana · Formulario', 'Añadir a alguien', contenidoAnadirAlguien, { Título: 'Añadir a alguien' }, {
      'pestana': 'Inicio',
    }],
    ['Ventana · Formulario', 'Añadir: no existe', contenidoAnadirNoExiste, { Título: 'Añadir a alguien' }, {
      'pestana': 'Inicio',
    }],
    ['Ventana · Detalle', 'Miembro', contenidoMiembro, { Título: 'Bea' }, { 'pestana': 'Inicio' }],
    ['Diálogo · Confirmar', 'Salir de la casa', contenidoSalirDeLaCasa, { Título: '¿Salir de la casa?' }],
    ['Diálogo · Confirmar', 'No puedes salir', contenidoNoPuedesSalir, { Título: 'No puedes salir' }],
    ['Diálogo · Confirmar', 'No puedes dejar de ser admin', contenidoNoPuedesDejarDeSerAdmin, { Título: 'No puedes dejar de ser admin' }],
  ];

  /* Los contenidos van debajo de los que ya hay en la página. */
  let y = 0;
  paginaContenidos.children.forEach((nodo) => {
    y = Math.max(y, nodo.y + nodo.height);
  });
  y += ESPACIO_8;

  const contenidos = pantallas.map(([ventana, nombre, fabrica, textos, opciones]) => {
    const pieza = fabrica();
    pieza.x = 0;
    pieza.y = y;
    y += pieza.height + ESPACIO_8;
    return [ventana, nombre, pieza, textos, opciones];
  });

  /* Las pantallas, a la derecha de las que ya hay. */
  figma.currentPage = page;
  let x = 0;
  page.children.forEach((nodo) => {
    x = Math.max(x, nodo.x + nodo.width);
  });
  x += ESPACIO_8;

  contenidos.forEach(([ventana, nombre, pieza, textos, opciones]) => {
    const instancia = pantalla(page, ventana, nombre, pieza, textos, opciones);
    instancia.x = x;
    instancia.y = 0;
    x += ANCHO_PANTALLA + ESPACIO_8;
  });

  /* El botón flotante de cada pantalla: el «+» de abajo a la derecha, donde
   * solo quien puede crear lo ve. En «Miembros» no va: añadir a alguien está
   * en «Editar la casa», con el lápiz de la barra. */
  [
    ['Mis casas', 'Botón · Crear una casa'],
  ].forEach(([nombre, capa]) => {
    const instancia = page.children.find((nodo) => nodo.name === 'Pantalla · ' + nombre);
    if (!instancia) return;
    botonFlotanteEn(instancia, capa);
    /* El hueco deja libre abajo el sitio del botón (56 px) y el aire de
     * debajo (16 px): si no, la última fila quedaría debajo del botón. */
    const hueco = huecoDe(instancia);
    if (hueco) hueco.paddingBottom = 72;
  });

  /* «Miembros» (lo ve Ana, que es admin): la barra lleva el lápiz de editar
   * la casa. Carlos no lo ve: su pantalla se queda con la barra de volver. */
  const miembros = page.children.find((nodo) => nodo.name === 'Pantalla · Miembros');
  if (miembros) {
    const barra = instanciaDe(miembros, 'Tipo=Con volver');
    if (barra) {
      barra.swapComponent(variante('Barra superior', { Tipo: 'Con volver y editar' }));
      /* Al cambiar el componente se pierde el título: se pone otra vez. */
      const titulo = barra.findOne((x) => x.type === 'TEXT' && x.name === 'Texto · Título');
      if (titulo) titulo.characters = 'Miembros';
    }
  }

  /* «Sin casas»: la barra dice «Mis casas», pero sin la flecha de cambiar de
   * casa: sin casas no hay nada que cambiar. */
  const sinCasas = page.children.find((nodo) => nodo.name === 'Pantalla · Sin casas');
  if (sinCasas) {
    const barra = instanciaDe(sinCasas, 'Tipo=Principal');
    if (barra) {
      barra.swapComponent(variante('Barra superior', { Tipo: 'Sin casa' }));
      /* Al cambiar el componente de la instancia se pierde lo que se le
       * había cambiado: el nombre de la casa hay que ponerlo otra vez. */
      const casa = barra.findOne((x) => x.type === 'TEXT' && x.name === 'Texto · Casa');
      if (casa) casa.characters = 'Mis casas';
    }
  }

  /* Los diálogos llevan su mensaje en el hueco de la tarjeta: el texto de
   * apoyo de la tarjeta se esconde, porque si no salía dos veces. */
  ['Salir de la casa', 'No puedes salir', 'No puedes dejar de ser admin'].forEach((nombre) => {
    const instancia = page.children.find((nodo) => nodo.name === 'Pantalla · ' + nombre);
    if (!instancia) return;
    const apoyo = instancia.findOne((x) => x.type === 'TEXT' && x.name === 'Texto · Apoyo');
    if (apoyo) apoyo.visible = false;
  });

  /* Los diálogos que solo informan llevan un botón: «Entendido». El de
   * cancelar se esconde y el de confirmar dice eso. Es primario, no de
   * peligro: aquí no se destruye nada, solo se informa de por qué no se puede
   * (el rojo se queda para el error y para lo que no tiene vuelta atrás). */
  ['No puedes dejar de ser admin', 'No puedes salir'].forEach((nombre) => {
    const soloEntendido = page.children.find((nodo) => nodo.name === 'Pantalla · ' + nombre);
    if (!soloEntendido) return;
    const cancelar = soloEntendido.findOne(
      (x) => x.type === 'INSTANCE' && x.name === 'Botón · Cancelar',
    );
    /* Dentro de una instancia no se puede quitar una capa: el botón se queda
     * escondido y sin texto, para que en el diálogo no quede ningún
     * «Cancelar». */
    if (cancelar) {
      cancelar.visible = false;
      ponerTextoDeBoton(cancelar, '');
    }
    const entendido = soloEntendido.findOne(
      (x) => x.type === 'INSTANCE' && x.name === 'Botón · Confirmar',
    );
    if (entendido) {
      /* Al cambiar el componente se pierde lo que se le había cambiado: el
       * nombre de la capa y el texto hay que ponerlos otra vez. */
      entendido.swapComponent(variante('Botón', { Tipo: 'Primario', Estado: 'Normal' }));
      entendido.name = 'Botón · Entendido';
      ponerTextoDeBoton(entendido, 'Entendido');
    }
  });

  /* El botón de la barra de acciones dice lo que hace: «Guardar» no dice nada en
   * una pantalla que crea algo. */
  [
    ['Añadir a alguien', 'Añadir a la casa'],
    ['Añadir: no existe', 'Añadir a la casa'],
    ['Crear una casa', 'Crear la casa'],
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

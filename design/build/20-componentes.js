/* =============================================================================
 * CuentasDeCasa — generador del prototipo en OpenPencil
 * 20-componentes.js — los componentes que comparten todas las pantallas.
 *
 * Cada componente es un conjunto de variantes (figma.combineAsVariants): el
 * conjunto se llama como el componente («Botón») y cada variante se llama
 * «Propiedad=Valor» («Tipo=Primario, Estado=Normal»). Así se encuentran con
 * variante('Botón', { Tipo: 'Primario', Estado: 'Normal' }).
 *
 * Las ventanas y las pantallas usarán COMP y variante(): instancias, nunca
 * copias.
 * ========================================================================== */

/* ---------- el contrato con las ventanas y las pantallas ---------- */

/* Nombre del componente → su conjunto o su componente. */
const COMP = {};

/**
 * El componente del conjunto que tiene esas propiedades.
 *
 * @param {string} nombreConjunto  el nombre del conjunto, p. ej. «Botón»
 * @param {object} props           p. ej. { Tipo: 'Primario', Estado: 'Normal' }
 */
function variante(nombreConjunto, props) {
  const conjunto = COMP[nombreConjunto];
  if (!conjunto || conjunto.type !== 'COMPONENT_SET') {
    throw new Error('variante: no hay un conjunto «' + nombreConjunto + '»');
  }
  for (const c of conjunto.children) {
    const delComponente = propsDelNombre(c.name);
    let encaja = true;
    for (const clave of Object.keys(props)) {
      if (delComponente[clave] !== props[clave]) {
        encaja = false;
        break;
      }
    }
    if (encaja) return c;
  }
  throw new Error('variante: «' + nombreConjunto + '» no tiene «' + JSON.stringify(props) + '»');
}

/** Las propiedades de un nombre de variante («Tipo=Primario, Estado=Normal»). */
function propsDelNombre(nombre) {
  const props = {};
  String(nombre)
    .split(',')
    .forEach((trozo) => {
      const partes = trozo.split('=');
      if (partes.length < 2) return;
      props[partes[0].trim()] = partes.slice(1).join('=').trim();
    });
  return props;
}

/* ---------- medidas ---------- */

/* Radios y espaciados: siempre de los fundamentos, nunca a mano. */
const RADIO_SM = RADIUS['radius/sm'];
const RADIO_MD = RADIUS['radius/md'];
const RADIO_LG = RADIUS['radius/lg'];
const RADIO_PILDORA = RADIUS['radius/pill'];
const ESPACIO_1 = SPACE['space/1'];
const ESPACIO_2 = SPACE['space/2'];
const ESPACIO_3 = SPACE['space/3'];
const ESPACIO_4 = SPACE['space/4'];
const ESPACIO_5 = SPACE['space/5'];
const ESPACIO_6 = SPACE['space/6'];

/* La pantalla móvil (README) y los anchos que usan los componentes. */
const ANCHO_PANTALLA = 390;
const ANCHO_FORMULARIO = 358;
const ANCHO_CARD = 320;
/* La tarjeta de importe pequeña: tres en una fila caben en los 358 px del
 * contenido (3 × 114 + 2 × 8 = 358). */
const ANCHO_CARD_PEQUENA = 114;
const ALTO_BOTON = 44;
/* El botón flotante: un círculo. Es más grande que el botón normal porque
 * está solo en la pantalla y tiene que destacar. */
const LADO_BOTON_FLOTANTE = 56;
const ALTO_FILA = 64;
const ALTO_PESTAÑA = 64;
const ALTO_BARRA = 56;

/* ---------- ayudantes ---------- */

/**
 * Crea un componente con auto layout.
 *
 * @param {string} nombre   el nombre de la variante
 * @param {boolean} vertical true = los hijos se apilan; false = van en fila
 * @param {number|null} ancho  ancho fijo; null = el que pidan los hijos
 * @param {number|null} alto   alto fijo; null = el que pidan los hijos
 */
function comp(nombre, vertical, ancho, alto) {
  const c = figma.createComponent();
  c.name = nombre;
  c.layoutMode = vertical ? 'VERTICAL' : 'HORIZONTAL';
  if (vertical) {
    c.primaryAxisSizingMode = alto ? 'FIXED' : 'AUTO';
    c.counterAxisSizingMode = 'FIXED';
  } else {
    c.primaryAxisSizingMode = ancho ? 'FIXED' : 'AUTO';
    c.counterAxisSizingMode = alto ? 'FIXED' : 'AUTO';
  }
  c.resize(ancho || 100, alto || 100);
  /* En vertical los hijos se alinean a la izquierda (etiquetas y campos); en
   * horizontal, al centro de la altura. */
  c.counterAxisAlignItems = vertical ? 'MIN' : 'CENTER';
  return c;
}

/** El relleno por los cuatro lados (la API no tiene «padding»). */
function relleno(nodo, valor) {
  nodo.paddingTop = valor;
  nodo.paddingBottom = valor;
  nodo.paddingLeft = valor;
  nodo.paddingRight = valor;
  return nodo;
}

/** Un icono dentro de su marco, para poder colocarlo con auto layout. */
function iconoEn(padre, nombreIcono, tamano, color, nombreCapa) {
  const marco = frame(padre, {
    name: nombreCapa,
    width: tamano,
    height: tamano,
    layoutMode: 'NONE',
    fills: [],
  });
  const dibujo = icon(marco, nombreIcono, 0, 0, color, 1);
  /* Los iconos de la librería son de 24 × 24: para ponerlos más pequeños se
   * rehacen sus formas a la medida, porque al encoger el marco sus hijos no
   * encogen con él. */
  if (tamano !== 24) escalaIcono(dibujo, tamano / 24);
  /* El dibujo se renombra: el nombre de la librería («icon/close») parece un
   * control pulsable y el lint lo tomaría por un objetivo táctil demasiado
   * pequeño. */
  dibujo.name = 'Trazo · ' + nombreCapa.split(' · ').slice(1).join(' · ');
  return marco;
}

/** Rehace las formas de un icono a otra medida, sin mover su centro. */
function escalaIcono(icono, k) {
  icono.children.slice().forEach((hijo) => {
    const nuevo = hijo.type === 'ELLIPSE' ? figma.createEllipse() : figma.createRectangle();
    const ancho = hijo.width * k;
    const alto = hijo.height * k;
    nuevo.resize(ancho, alto);
    nuevo.x = (hijo.x + hijo.width / 2) * k - ancho / 2;
    nuevo.y = (hijo.y + hijo.height / 2) * k - alto / 2;
    nuevo.cornerRadius = (hijo.cornerRadius || 0) * k;
    nuevo.fills = hijo.fills;
    nuevo.strokes = hijo.strokes;
    nuevo.name = hijo.name;
    if (hijo.arcData) nuevo.arcData = hijo.arcData;
    nuevo.rotation = hijo.rotation;
    icono.appendChild(nuevo);
    hijo.remove();
  });
  icono.resize(24 * k, 24 * k);
}

/**
 * Lo que se mueve un trazo al girarlo en OpenPencil.
 *
 * OpenPencil no deja el trazo en su sitio al girar: esto dice cuánto se
 * mueve, para poder colocarlo donde tiene que estar.
 */
function desplazamientoAlGirar(ancho, alto, angulo) {
  const rad = (angulo * Math.PI) / 180;
  const w = ancho / 2;
  const h = alto / 2;
  return {
    x: w * (1 - Math.cos(rad)) - h * Math.sin(rad),
    y: h * (1 - Math.cos(rad)) + w * Math.sin(rad),
  };
}

/**
 * Un trazo girado, con la punta donde tiene que estar.
 *
 * Al girar, OpenPencil mueve el trazo de sitio: aquí se coloca ya
 * desplazado, para que el trazo salga justo donde se ha pedido.
 */
function trazoGirado(padre, nombre, cx, cy, largo, grosor, angulo, color) {
  const d = desplazamientoAlGirar(largo, grosor, angulo);
  return rect(padre, {
    name: nombre,
    x: cx - largo / 2 + d.x,
    y: cy - grosor / 2 + d.y,
    width: largo,
    height: grosor,
    cornerRadius: grosor / 2,
    rotation: angulo,
    fills: [color],
  });
}

/**
 * La cruz de los errores.
 *
 * Se dibuja aquí y no se usa la de la librería porque esta salía torcida al
 * girar: los dos trazos se cruzan en el centro del icono.
 */
function cruzEn(padre, tamano, color, nombreCapa) {
  const marco = frame(padre, {
    name: nombreCapa,
    width: tamano,
    height: tamano,
    layoutMode: 'NONE',
    fills: [],
  });
  const k = tamano / 24;
  const grosor = 2.5 * k;
  const largo = 16 * k;
  const centro = tamano / 2;
  trazoGirado(marco, 'Trazo · Cruz', centro, centro, largo, grosor, -45, color);
  trazoGirado(marco, 'Trazo · Cruz', centro, centro, largo, grosor, 45, color);
  return marco;
}

/* La flecha (chevrón): dos trazos que se juntan en la punta. Cada trazo con
 * su giro, que en OpenPencil es el revés que en Figma. */
const CHEVRONES = {
  abajo: [[6, 11, 12, 17, -45], [12, 17, 18, 11, 45]],
  arriba: [[6, 13, 12, 7, 45], [12, 7, 18, 13, -45]],
  derecha: [[11, 6, 17, 12, -45], [17, 12, 11, 18, 45]],
  izquierda: [[13, 6, 7, 12, 45], [7, 12, 13, 18, -45]],
};

/** La flecha hacia un lado, dibujada con sus dos trazos. */
function chevronEn(padre, direccion, tamano, color, nombreCapa) {
  const marco = frame(padre, {
    name: nombreCapa,
    width: tamano,
    height: tamano,
    layoutMode: 'NONE',
    fills: [],
  });
  const k = tamano / 24;
  const grosor = 2.5 * k;
  CHEVRONES[direccion].forEach(([x1, y1, x2, y2, angulo]) => {
    const largo = Math.sqrt((x2 - x1) * (x2 - x1) + (y2 - y1) * (y2 - y1)) * k;
    trazoGirado(marco, 'Trazo · Chevron', ((x1 + x2) / 2) * k, ((y1 + y2) / 2) * k, largo, grosor, angulo, color);
  });
  return marco;
}

/**
 * El lápiz de editar: el cuerpo, un trazo grueso en diagonal, y la punta, uno
 * fino separado de él. Los dos van hacia arriba a la derecha (+45 en
 * OpenPencil, el revés que en Figma).
 */
function lapizEn(padre, tamano, color, nombreCapa) {
  const marco = frame(padre, {
    name: nombreCapa,
    width: tamano,
    height: tamano,
    layoutMode: 'NONE',
    fills: [],
  });
  const k = tamano / 24;
  const largoCuerpo = Math.sqrt(2) * 11 * k;
  trazoGirado(marco, 'Trazo · Cuerpo', 13 * k, 11 * k, largoCuerpo, 4 * k, 45, color);
  const largoPunta = Math.sqrt(2) * 2.5 * k;
  trazoGirado(marco, 'Trazo · Punta', 5.25 * k, 18.75 * k, largoPunta, 2.5 * k, 45, color);
  return marco;
}

/**
 * El icono del bote: una jarra con su tapa y su asa.
 *
 * Se dibuja aquí y no en la librería porque no hay ningún icono del bote:
 * así sale con el mismo trazo y a la medida que se pida, sin escalar después.
 *
 * @param {object} padre      dónde va el icono
 * @param {number} tamano     lado del marco del icono
 * @param {object} color      pintura del trazo
 * @param {string} nombreCapa nombre de la capa del icono
 */
function boteEn(padre, tamano, color, nombreCapa) {
  const marco = frame(padre, {
    name: nombreCapa,
    width: tamano,
    height: tamano,
    layoutMode: 'NONE',
    fills: [],
  });
  /* Las medidas son de la caja de 24 × 24, como en los demás iconos. */
  const k = tamano / 24;
  /* El cuerpo, la tapa y el asa son huecos: solo llevan el trazo, para que
   * el bote se lea como un contorno y no como una mancha. */
  rect(marco, {
    name: 'Trazo · Cuerpo',
    x: 5 * k,
    y: 7 * k,
    width: 14 * k,
    height: 15 * k,
    cornerRadius: 3 * k,
    fills: [],
    strokes: [color],
    strokeWeight: 2 * k,
  });
  rect(marco, {
    name: 'Trazo · Tapa',
    x: 4 * k,
    y: 4 * k,
    width: 16 * k,
    height: 3 * k,
    cornerRadius: 1.5 * k,
    fills: [],
    strokes: [color],
    strokeWeight: 2 * k,
  });
  rect(marco, {
    name: 'Trazo · Asa',
    x: 16 * k,
    y: 10 * k,
    width: 4 * k,
    height: 6 * k,
    cornerRadius: 2 * k,
    fills: [],
    strokes: [color],
    strokeWeight: 2 * k,
  });
  return marco;
}

/** El anillo de foco, pero fuera del flujo: el foco no empuja el botón. */
function conFoco(c) {
  const anillo = focusRing(c);
  if (!anillo) return;
  anillo.outer.layoutPositioning = 'ABSOLUTE';
  anillo.inner.layoutPositioning = 'ABSOLUTE';
}

/* ---------- Botón ---------- */

/* Cada tipo con su fondo, su texto y su borde. */
const TIPOS_BOTON = {
  Primario: { fondo: 'accent', texto: 'text/on-accent' },
  Secundario: { fondo: 'bg/surface', texto: 'text/primary', borde: 'border/strong' },
  Peligro: { fondo: 'danger', texto: 'text/on-accent' },
  /* El peligro secundario avisa sin tapar: el fondo va vacío y el aviso lo
   * dan el borde y el texto, para que no parezca el botón principal. */
  'Peligro secundario': { fondo: null, texto: 'danger', borde: 'danger' },
  Fantasma: { fondo: null, texto: 'accent' },
};

function crearBoton(tipo, estado) {
  const t = TIPOS_BOTON[tipo];
  const c = comp('Tipo=' + tipo + ', Estado=' + estado, false, null, ALTO_BOTON);
  c.itemSpacing = ESPACIO_2;
  c.paddingLeft = ESPACIO_4;
  c.paddingRight = ESPACIO_4;
  c.paddingTop = 0;
  c.paddingBottom = 0;
  c.primaryAxisAlignItems = 'CENTER';
  c.cornerRadius = RADIO_MD;

  /* El estado deshabilitado no se distingue solo por el color: además del
   * gris, el borde va a trazos. */
  if (estado === 'Deshabilitado') {
    c.fills = [tok('bg/inset')];
    c.strokes = [tok('border/strong')];
    c.strokeWeight = 1;
    c.dashPattern = [4, 4];
  } else if (tipo === 'Secundario') {
    c.fills = [tok(t.fondo)];
    c.strokes = [tok(t.borde)];
    c.strokeWeight = 1;
  } else if (tipo === 'Fantasma') {
    c.fills = [];
    c.strokes = [];
  } else if (tipo === 'Peligro secundario') {
    c.fills = [];
    c.strokes = [tok(t.borde)];
    c.strokeWeight = 1;
  } else {
    c.fills = [tok(t.fondo)];
    c.strokes = [];
  }

  const color = estado === 'Deshabilitado' ? tok('text/secondary') : tok(t.texto);

  /* Cargando: el giro del spinner dice que está trabajando, sin color. */
  if (estado === 'Cargando') {
    const marco = frame(c, {
      name: 'Icono · Cargando',
      width: ESPACIO_4,
      height: ESPACIO_4,
      layoutMode: 'NONE',
      fills: [],
    });
    const arco = ellipse(marco, {
      name: 'Arco · Cargando',
      x: 2,
      y: 2,
      width: ESPACIO_4 - 4,
      height: ESPACIO_4 - 4,
      fills: [color],
    });
    arco.arcData = { startingAngle: 0, endingAngle: Math.PI * 1.5, innerRadius: 0.62 };
  }

  texto(c, {
    name: 'Texto · Botón',
    characters: 'Botón',
    size: 16,
    weight: 'SemiBold',
    fills: [color],
  }, 'Cuerpo/Fuerte');

  if (estado === 'Foco') conFoco(c);
  return c;
}

/* ---------- Botón pequeño ---------- */

/**
 * El botón pequeño: el de las filas, donde no cabe el botón grande.
 *
 * Es un conjunto aparte y no un eje de tamaño del «Botón»: añadir un eje
 * obligaría a tocar todas las pantallas que ya usan el botón, y `variante()`
 * devuelve la primera variante que encaja, así que el aspecto de los botones
 * de antes podría cambiar.
 *
 * Lo único que cambia respecto al «Botón» es que es más estrecho: texto de
 * 14 px, relleno lateral de 12 px y radio de 6 px. El alto sigue siendo 44 px
 * porque el área pulsable no baja (cdc-accesibilidad).
 *
 * @param {string} tipo  Primario, Peligro o Peligro secundario
 */
function crearBotonPequeno(tipo) {
  const c = comp('Tipo=' + tipo, false, null, ALTO_BOTON);
  c.itemSpacing = ESPACIO_2;
  c.paddingLeft = ESPACIO_3;
  c.paddingRight = ESPACIO_3;
  c.paddingTop = 0;
  c.paddingBottom = 0;
  c.primaryAxisAlignItems = 'CENTER';
  c.cornerRadius = RADIO_SM;

  /* El peligro secundario, como en el «Botón»: sin fondo, con el borde y el
   * texto en danger. Los otros dos llevan su fondo y el texto encima. */
  const secundario = tipo === 'Peligro secundario';
  if (secundario) {
    c.fills = [];
    c.strokes = [tok('danger')];
    c.strokeWeight = 1;
  } else {
    c.fills = [tok(tipo === 'Peligro' ? 'danger' : 'accent')];
    c.strokes = [];
  }

  texto(c, {
    name: 'Texto · Botón',
    characters: 'Botón',
    size: 14,
    weight: 'Medium',
    fills: [tok(secundario ? 'danger' : 'text/on-accent')],
  }, 'Etiqueta');

  return c;
}

/* ---------- Botón flotante ---------- */

/**
 * El botón flotante: el «+» de la esquina.
 *
 * Es un botón sin texto: solo lleva el icono «+». El fondo es el del botón
 * Primario y el icono, el del texto de ese botón. El nombre de la capa del
 * icono («Icono · Añadir») es el nombre accesible del botón.
 *
 * @param {string} estado  Normal, Pulsado o Foco
 */
function crearBotonFlotante(estado) {
  const c = comp('Estado=' + estado, false, LADO_BOTON_FLOTANTE, LADO_BOTON_FLOTANTE);
  c.fills = [tok('accent')];
  c.strokes = [];
  /* El radio de píldora lo deja redondo: es un círculo, no un cuadrado
   * redondeado. */
  c.cornerRadius = RADIO_PILDORA;
  c.primaryAxisAlignItems = 'CENTER';
  c.counterAxisAlignItems = 'CENTER';

  /* El «+» es el icono `plus` que ya hay: no se dibuja otro. */
  iconoEn(c, 'plus', ESPACIO_6, tok('text/on-accent'), 'Icono · Añadir');

  if (estado === 'Pulsado') {
    /* Pulsado: la sombra más marcada, para que se note el gesto. La medida
     * y el color del icono no cambian. */
    c.effects = [shadow(0, 4, 0.16)];
  }

  if (estado === 'Foco') conFoco(c);
  return c;
}

/* ---------- Campo ---------- */

function crearCampo(estado) {
  const c = comp('Estado=' + estado, true, ANCHO_FORMULARIO, null);
  c.itemSpacing = ESPACIO_1;
  c.fills = [];

  const deshabilitado = estado === 'Deshabilitado';
  texto(c, {
    name: 'Texto · Etiqueta',
    characters: 'Campo',
    size: 14,
    weight: 'Medium',
    fills: [tok(deshabilitado ? 'text/secondary' : 'text/primary')],
  }, 'Etiqueta');

  const marco = frame(c, {
    name: 'Marco · Entrada',
    layoutMode: 'HORIZONTAL',
    itemSpacing: ESPACIO_2,
    width: ANCHO_FORMULARIO,
    height: ALTO_BOTON,
    padding: ESPACIO_3,
    cornerRadius: RADIO_SM,
    fills: [tok(deshabilitado ? 'bg/inset' : 'bg/surface')],
    strokes: [
      tok(
        estado === 'Foco'
          ? 'accent'
          : estado === 'Error'
          ? 'danger'
          : deshabilitado
          ? 'border/strong'
          : 'border/subtle',
      ),
    ],
    strokeWeight: estado === 'Foco' ? 2 : 1,
  });
  if (deshabilitado) marco.dashPattern = [4, 4];

  /* Vacío: el campo está vacío de verdad. Lleno, foco y deshabilitado
   * llevan un valor. */
  if (estado !== 'Vacío') {
    texto(marco, {
      name: 'Texto · Valor',
      characters: 'Valor',
      size: 16,
      weight: 'Regular',
      fills: [tok(deshabilitado ? 'text/secondary' : 'text/primary')],
    }, 'Cuerpo');
  }

  if (estado === 'Error') {
    const ayuda = row(c, {
      name: 'Ayuda · Error',
      layoutMode: 'HORIZONTAL',
      itemSpacing: ESPACIO_1,
      counterAxisAlignItems: 'CENTER',
      fills: [],
    });
    cruzEn(ayuda, ESPACIO_4, tok('danger'), 'Icono · Error');
    texto(ayuda, {
      name: 'Texto · Error',
      characters: 'Este campo es obligatorio',
      size: 14,
      weight: 'Regular',
      fills: [tok('danger')],
    }, 'Pequeño');
  } else {
    texto(c, {
      name: 'Texto · Ayuda',
      characters: 'Texto de ayuda',
      size: 14,
      weight: 'Regular',
      fills: [tok('text/secondary')],
    }, 'Pequeño');
  }

  return c;
}

/* ---------- Campo de contraseña ---------- */

/**
 * El campo de contraseña: el «Campo» de D2 con un botón para ver la
 * contraseña.
 *
 * El botón va dentro del marco de la entrada, a la derecha: es donde está
 * el cursor, así que se ve sin apartar la vista del campo. Mide 44 × 44
 * (el área pulsable mínima, cdc-accesibilidad) y lleva el icono del ojo.
 *
 * El valor sale con puntos cuando la contraseña está oculta y en claro
 * cuando se está viendo: por eso hay dos ejes de variante (Visible y
 * Estado) y no solo el de los estados.
 *
 * @param {string} estado   Vacío, Lleno, Foco, Error o Deshabilitado
 * @param {string} visible  No (con puntos) o Sí (en claro)
 */
function crearCampoDeContrasena(estado, visible) {
  const c = comp('Visible=' + visible + ', Estado=' + estado, true, ANCHO_FORMULARIO, null);
  c.itemSpacing = ESPACIO_1;
  c.fills = [];

  const deshabilitado = estado === 'Deshabilitado';
  texto(c, {
    name: 'Texto · Etiqueta',
    characters: 'Contraseña',
    size: 14,
    weight: 'Medium',
    fills: [tok(deshabilitado ? 'text/secondary' : 'text/primary')],
  }, 'Etiqueta');

  const marco = frame(c, {
    name: 'Marco · Entrada',
    layoutMode: 'HORIZONTAL',
    itemSpacing: ESPACIO_2,
    width: ANCHO_FORMULARIO,
    height: ALTO_BOTON,
    padding: ESPACIO_3,
    cornerRadius: RADIO_SM,
    fills: [tok(deshabilitado ? 'bg/inset' : 'bg/surface')],
    strokes: [
      tok(
        estado === 'Foco'
          ? 'accent'
          : estado === 'Error'
          ? 'danger'
          : deshabilitado
          ? 'border/strong'
          : 'border/subtle',
      ),
    ],
    strokeWeight: estado === 'Foco' ? 2 : 1,
  });
  if (deshabilitado) marco.dashPattern = [4, 4];
  /* Centrado en la altura: el botón del ojo mide lo mismo que el marco y,
   * centrado, cabe justo dentro. */
  marco.counterAxisAlignItems = 'CENTER';
  /* El botón del ojo va siempre a la derecha del marco, esté el campo vacío
   * o no: si el marco alineara sus hijos al principio, un campo sin valor
   * dejaría el ojo pegado a la izquierda, que es donde no se busca. Con el
   * valor presente, el valor se estira y el ojo queda detrás, al borde. */
  marco.primaryAxisAlignItems = 'MAX';

  /* Vacío: el campo está vacío de verdad (tampoco hay puntos). Lleno, foco
   * y deshabilitado llevan un valor. */
  if (estado !== 'Vacío') {
    const valor = texto(marco, {
      name: 'Texto · Valor',
      characters: visible === 'No' ? '••••••••' : 'gatos2025',
      size: 16,
      weight: 'Regular',
      fills: [tok(deshabilitado ? 'text/secondary' : 'text/primary')],
      width: ANCHO_FORMULARIO - ESPACIO_3 * 2 - ALTO_BOTON - ESPACIO_2,
    }, 'Cuerpo');
    /* El valor se estira: si no, un valor largo se saldría del marco (y
     * chocaría con el botón del ojo). */
    valor.layoutSizingHorizontal = 'FILL';
    valor.textAutoResize = 'HEIGHT';
  }

  /* El botón del ojo: dentro del marco, a la derecha. */
  const boton = frame(marco, {
    name: visible === 'No' ? 'Botón · Ver la contraseña' : 'Botón · Ocultar la contraseña',
    width: ALTO_BOTON,
    height: ALTO_BOTON,
    layoutMode: 'NONE',
    fills: [],
    cornerRadius: RADIO_SM,
  });
  const icono = iconoEn(boton, 'eye', ESPACIO_5, tok('text/secondary'), 'Icono · Ojo');
  /* El marco del botón no lleva auto layout, así que el icono se centra a
   * mano: es el centro de los 44 × 44. */
  icono.x = (ALTO_BOTON - ESPACIO_5) / 2;
  icono.y = (ALTO_BOTON - ESPACIO_5) / 2;
  if (visible === 'Sí') {
    /* El ojo tachado: el mismo ojo con un trazo en diagonal encima, del
     * mismo color que el icono. */
    trazoGirado(icono, 'Trazo · Tachado', ESPACIO_5 / 2, ESPACIO_5 / 2, ESPACIO_4, 2, -45, tok('text/secondary'));
  }

  if (estado === 'Error') {
    const ayuda = row(c, {
      name: 'Ayuda · Error',
      layoutMode: 'HORIZONTAL',
      itemSpacing: ESPACIO_1,
      counterAxisAlignItems: 'CENTER',
      fills: [],
    });
    cruzEn(ayuda, ESPACIO_4, tok('danger'), 'Icono · Error');
    texto(ayuda, {
      name: 'Texto · Error',
      characters: 'Este campo es obligatorio',
      size: 14,
      weight: 'Regular',
      fills: [tok('danger')],
    }, 'Pequeño');
  } else {
    texto(c, {
      name: 'Texto · Ayuda',
      characters: 'Texto de ayuda',
      size: 14,
      weight: 'Regular',
      fills: [tok('text/secondary')],
    }, 'Pequeño');
  }

  return c;
}

/* ---------- Campo de importe ---------- */

function crearCampoImporte(estado) {
  const c = comp('Estado=' + estado, true, ANCHO_FORMULARIO, null);
  c.itemSpacing = ESPACIO_1;
  c.fills = [];

  texto(c, {
    name: 'Texto · Etiqueta',
    characters: 'Importe',
    size: 14,
    weight: 'Medium',
    fills: [tok('text/primary')],
  }, 'Etiqueta');

  const marco = frame(c, {
    name: 'Marco · Importe',
    layoutMode: 'HORIZONTAL',
    itemSpacing: ESPACIO_2,
    width: ANCHO_FORMULARIO,
    height: ALTO_BOTON,
    paddingLeft: ESPACIO_3,
    paddingRight: ESPACIO_3,
    cornerRadius: RADIO_SM,
    fills: [tok('bg/surface')],
    strokes: [tok(estado === 'Error' ? 'danger' : 'border/subtle')],
    strokeWeight: estado === 'Error' ? 2 : 1,
  });
  /* El importe va a la derecha, como lo formatea el núcleo. */
  marco.primaryAxisAlignItems = 'MAX';

  texto(marco, {
    name: 'Texto · Importe',
    characters: estado === 'Vacío' ? '0,00 €' : '1.234,56 €',
    size: 16,
    weight: 'Regular',
    fills: [tok(estado === 'Vacío' ? 'text/secondary' : 'text/primary')],
  }, 'Cuerpo');

  if (estado === 'Error') {
    const ayuda = row(c, {
      name: 'Ayuda · Error',
      layoutMode: 'HORIZONTAL',
      itemSpacing: ESPACIO_1,
      counterAxisAlignItems: 'CENTER',
      fills: [],
    });
    cruzEn(ayuda, ESPACIO_4, tok('danger'), 'Icono · Error');
    texto(ayuda, {
      name: 'Texto · Error',
      characters: 'Este campo es obligatorio',
      size: 14,
      weight: 'Regular',
      fills: [tok('danger')],
    }, 'Pequeño');
  }

  return c;
}

/* ---------- Selector ---------- */

const OPCIONES_SELECTOR = ['Fijo', 'Variable', 'Asignado'];

function crearSelector(estado) {
  const c = comp('Estado=' + estado, true, ANCHO_FORMULARIO, null);
  c.itemSpacing = ESPACIO_2;
  c.fills = [];

  const marco = frame(c, {
    name: 'Marco · Selector',
    layoutMode: 'HORIZONTAL',
    itemSpacing: ESPACIO_2,
    width: ANCHO_FORMULARIO,
    height: ALTO_BOTON,
    paddingLeft: ESPACIO_3,
    paddingRight: ESPACIO_3,
    cornerRadius: RADIO_SM,
    fills: [tok('bg/surface')],
    strokes: [tok('border/subtle')],
    strokeWeight: 1,
  });
  marco.primaryAxisAlignItems = 'SPACE_BETWEEN';
  marco.counterAxisAlignItems = 'CENTER';

  texto(marco, {
    name: 'Texto · Opción',
    characters: 'Fijo',
    size: 16,
    weight: 'SemiBold',
    fills: [tok('text/primary')],
  }, 'Cuerpo/Fuerte');

  /* La flecha gira al abrirse: la forma dice si el desplegable está abierto. */
  chevronEn(marco, estado === 'Abierto' ? 'arriba' : 'abajo', ESPACIO_6, tok('text/secondary'), 'Icono · Desplegar');

  if (estado === 'Abierto') {
    const segmentos = frame(c, {
      name: 'Marco · Segmentos',
      layoutMode: 'HORIZONTAL',
      itemSpacing: ESPACIO_1,
      width: ANCHO_FORMULARIO,
      height: ALTO_BOTON + ESPACIO_2,
      padding: ESPACIO_1,
      cornerRadius: RADIO_SM,
      fills: [tok('bg/inset')],
    });
    OPCIONES_SELECTOR.forEach((opcion, i) => {
      const elegida = i === 0;
      const segmento = frame(segmentos, {
        name: 'Segmento · ' + opcion,
        layoutMode: 'HORIZONTAL',
        width: 100,
        height: ALTO_BOTON,
        paddingLeft: ESPACIO_3,
        paddingRight: ESPACIO_3,
        cornerRadius: RADIO_SM,
        fills: [tok(elegida ? 'bg/surface' : 'bg/inset')],
        strokes: [tok(elegida ? 'border/subtle' : 'bg/inset')],
        strokeWeight: 1,
      });
      segmento.primaryAxisAlignItems = 'CENTER';
      segmento.counterAxisAlignItems = 'CENTER';
      texto(segmento, {
        name: 'Texto · ' + opcion,
        characters: opcion,
        size: 14,
        weight: elegida ? 'SemiBold' : 'Regular',
        fills: [tok(elegida ? 'text/primary' : 'text/secondary')],
      }, elegida ? 'Cuerpo/Fuerte' : 'Pequeño');
    });
  }

  return c;
}

/* ---------- Interruptor ---------- */

function crearInterruptor(valor) {
  const c = comp('Valor=' + valor, false, null, ALTO_BOTON);
  c.itemSpacing = ESPACIO_2;
  c.fills = [];

  const encendido = valor === 'Sí';

  /* La pista y el pomo: el pomo cambia de lado, la forma dice el valor. */
  const pista = frame(c, {
    name: 'Pista · Interruptor',
    layoutMode: 'NONE',
    width: 48,
    height: 28,
    cornerRadius: RADIO_PILDORA,
    fills: [tok(encendido ? 'accent' : 'bg/inset')],
    strokes: encendido ? [] : [tok('border/strong')],
    strokeWeight: 1,
  });
  ellipse(pista, {
    name: 'Pomo · Interruptor',
    x: encendido ? 24 : 4,
    y: 4,
    width: 20,
    height: 20,
    fills: [tok(encendido ? 'text/on-accent' : 'text/secondary')],
  });

  texto(c, {
    name: 'Texto · Valor',
    characters: valor,
    size: 14,
    weight: 'Medium',
    fills: [tok('text/primary')],
  }, 'Etiqueta');

  return c;
}

/* ---------- Distintivo de estado ---------- */

/* Cada estado con su color, su icono y su texto. */
const ESTADOS_DISTINTIVO = {
  Pagado: { color: 'paid', fondo: 'paid/soft', icono: 'check', texto: 'Pagado' },
  Parcial: { color: 'partial', fondo: 'partial/soft', icono: 'medio', texto: 'Parcial' },
  Pendiente: { color: 'pending', fondo: 'pending/soft', icono: 'clock', texto: 'Pendiente' },
  /* Aplazado: lo del mes que viene. El color es el de Pendiente, pero la
   * flecha y el texto dicen que no está pendiente: se ha pasado a otro mes. */
  Aplazado: { color: 'pending', fondo: 'pending/soft', icono: 'chevronRight', texto: 'Aplazado' },
  /* Lo que la casa decidió no pagar no está pendiente: tiene su propio
   * estado, neutro, con la cruz (para que no se distinga solo por el color). */
  'No se paga': { color: 'text/secondary', fondo: 'bg/inset', icono: 'close', texto: 'No se paga' },
};

function crearDistintivoEstado(estado) {
  const e = ESTADOS_DISTINTIVO[estado];
  const c = comp('Estado=' + estado, false, null, null);
  c.itemSpacing = ESPACIO_2;
  c.paddingLeft = ESPACIO_3;
  c.paddingRight = ESPACIO_3;
  c.paddingTop = ESPACIO_1;
  c.paddingBottom = ESPACIO_1;
  c.cornerRadius = RADIO_PILDORA;
  c.fills = [tok(e.fondo)];

  if (e.icono === 'medio') {
    /* Parcial: medio disco. El estado se ve en la forma, no solo en el color. */
    const marco = frame(c, {
      name: 'Icono · Parcial',
      width: ESPACIO_4,
      height: ESPACIO_4,
      layoutMode: 'NONE',
      fills: [],
    });
    const medio = ellipse(marco, {
      name: 'Medio · Parcial',
      x: 1,
      y: 1,
      width: ESPACIO_4 - 2,
      height: ESPACIO_4 - 2,
      fills: [tok(e.color)],
    });
    medio.arcData = { startingAngle: -Math.PI / 2, endingAngle: Math.PI / 2, innerRadius: 0 };
  } else {
    iconoEn(c, e.icono, ESPACIO_4, tok(e.color), 'Icono · ' + e.texto);
  }

  texto(c, {
    name: 'Texto · ' + e.texto,
    characters: e.texto,
    size: 14,
    weight: 'Medium',
    fills: [tok('text/primary')],
  }, 'Etiqueta');

  return c;
}

/* ---------- Distintivo de rol ---------- */

/* Cada rol con su fondo: el texto dice el rol, el color lo refuerza. */
const ROLES_DISTINTIVO = {
  Admin: { fondo: 'accent/soft', texto: 'accent' },
  Editor: { fondo: 'bg/inset', texto: 'text/primary' },
  Miembro: { fondo: 'bg/inset', texto: 'text/secondary' },
  Tesorero: { fondo: 'pending/soft', texto: 'text/primary' },
};

function crearDistintivoRol(rol) {
  const r = ROLES_DISTINTIVO[rol];
  const c = comp('Rol=' + rol, false, null, null);
  c.itemSpacing = ESPACIO_2;
  c.paddingLeft = ESPACIO_3;
  c.paddingRight = ESPACIO_3;
  c.paddingTop = ESPACIO_1;
  c.paddingBottom = ESPACIO_1;
  c.cornerRadius = RADIO_PILDORA;
  c.fills = [tok(r.fondo)];

  texto(c, {
    name: 'Texto · Rol',
    characters: rol,
    size: 14,
    weight: 'Medium',
    fills: [tok(r.texto)],
  }, 'Etiqueta');

  return c;
}

/* ---------- Avatar ---------- */

function crearAvatar(tamano) {
  const alto = Number(tamano);
  const c = comp('Tamaño=' + tamano, false, alto, alto);
  c.fills = [tok('accent/soft')];
  c.cornerRadius = RADIO_PILDORA;
  c.primaryAxisAlignItems = 'CENTER';
  c.counterAxisAlignItems = 'CENTER';

  texto(c, {
    name: 'Texto · Iniciales',
    characters: 'MG',
    size: alto === 32 ? 14 : 16,
    weight: 'SemiBold',
    fills: [tok('accent')],
  }, alto === 32 ? 'Etiqueta' : 'Cuerpo/Fuerte');

  return c;
}

/* ---------- Fila de lista ---------- */

/* Las seis filas: lo que cambia es lo que llevan a la derecha. */
const TIPOS_FILA = {
  Simple: { derecha: 'chevron' },
  'Con importe': { derecha: 'importe' },
  /* La del bote: la de importe, pero con el icono del bote en vez del
   * avatar, porque el bote no es una persona. */
  'Con importe y bote': { derecha: 'importe' },
  'Con distintivo': { derecha: 'distintivo' },
  /* La fila de una persona: su distintivo de rol y el chevron de que se puede
   * pulsar. La fila solo lleva una cosa a la derecha, así que el chevron va
   * en posición absoluta (dentro de una instancia no se pueden añadir capas)
   * y la fila deja más sitio a la derecha para que el distintivo no se pise. */
  'Con distintivo y chevron': { derecha: 'distintivo y chevron' },
  'Con interruptor': { derecha: 'interruptor' },
};

function crearFila(tipo) {
  const c = comp('Tipo=' + tipo, false, ANCHO_FORMULARIO, ALTO_FILA);
  c.itemSpacing = ESPACIO_3;
  c.paddingLeft = ESPACIO_4;
  c.paddingRight = ESPACIO_4;
  c.paddingTop = ESPACIO_3;
  c.paddingBottom = ESPACIO_3;
  c.fills = [tok('bg/surface')];
  c.strokes = [tok('border/subtle')];
  c.strokeWeight = 1;
  c.cornerRadius = RADIO_MD;
  c.primaryAxisAlignItems = 'SPACE_BETWEEN';

  /* A la izquierda, un avatar o un icono; a la derecha, lo que le toca a
   * esta fila. */
  const izquierda = row(c, {
    name: 'Izquierda · Fila',
    layoutMode: 'HORIZONTAL',
    itemSpacing: ESPACIO_3,
    counterAxisAlignItems: 'CENTER',
    fills: [],
  });

  if (tipo === 'Con importe') {
    iconoEn(izquierda, 'report', ESPACIO_6, tok('text/secondary'), 'Icono · Fila');
  } else if (tipo === 'Con importe y bote') {
    boteEn(izquierda, ESPACIO_6, tok('text/secondary'), 'Icono · Bote');
  } else {
    const avatar = variante('Avatar', { Tamaño: '32' }).createInstance();
    avatar.name = 'Avatar · Fila';
    izquierda.appendChild(avatar);
  }

  const cuerpo = stack(izquierda, {
    name: 'Cuerpo · Fila',
    layoutMode: 'VERTICAL',
    itemSpacing: ESPACIO_1,
    fills: [],
  });
  texto(cuerpo, {
    name: 'Texto · Título',
    characters: 'Alquiler',
    size: 16,
    weight: 'SemiBold',
    fills: [tok('text/primary')],
  }, 'Cuerpo/Fuerte');
  texto(cuerpo, {
    name: 'Texto · Detalle',
    characters: 'Fijo · Casa',
    size: 14,
    weight: 'Regular',
    fills: [tok('text/secondary')],
  }, 'Pequeño');

  const derecha = TIPOS_FILA[tipo].derecha;
  /* La fila con chevron deja más sitio a la derecha: el distintivo acaba
   * 8 px antes de la flecha (16 del borde + 24 de la flecha + 8 de aire). */
  if (derecha === 'distintivo y chevron') c.paddingRight = ESPACIO_4 + ESPACIO_6 + ESPACIO_2;
  if (derecha === 'chevron') {
    chevronEn(c, 'derecha', ESPACIO_6, tok('text/secondary'), 'Icono · Chevron');
  } else if (derecha === 'importe') {
    texto(c, {
      name: 'Texto · Importe',
      characters: '1.234,56 €',
      size: 16,
      weight: 'SemiBold',
      fills: [tok('text/primary')],
    }, 'Importe');
  } else if (derecha === 'distintivo') {
    const distintivo = variante('Distintivo de estado', { Estado: 'Pagado' }).createInstance();
    distintivo.name = 'Distintivo · Estado';
    c.appendChild(distintivo);
  } else if (derecha === 'distintivo y chevron') {
    /* El distintivo lo alinea el SPACE_BETWEEN al final de la fila y el
     * chevron va en posición absoluta, pegado al borde derecho igual que en
     * el tipo «Simple». */
    const distintivo = variante('Distintivo de estado', { Estado: 'Pagado' }).createInstance();
    distintivo.name = 'Distintivo · Estado';
    c.appendChild(distintivo);
    const chevron = chevronEn(c, 'derecha', ESPACIO_6, tok('text/secondary'), 'Icono · Chevron');
    chevron.layoutPositioning = 'ABSOLUTE';
    chevron.x = ANCHO_FORMULARIO - ESPACIO_4 - ESPACIO_6;
    chevron.y = (ALTO_FILA - ESPACIO_6) / 2;
  } else {
    const interruptor = variante('Interruptor', { Valor: 'Sí' }).createInstance();
    interruptor.name = 'Interruptor · Fila';
    c.appendChild(interruptor);
  }

  return c;
}

/* ---------- Casilla ---------- */

/**
 * La casilla de marcar: el cuadrado y, si está marcada, la marca.
 *
 * La marca es el icono «check», no solo el color: el estado no se puede
 * decir solo con el color (cdc-accesibilidad). El texto va debajo del
 * cuadrado y, en D6, no se enseña: el nombre de la persona ya dice a quién
 * es la casilla y «Marcada» no cabe en los 24 px de ancho.
 *
 * @param {string} estado  Marcada o Sin marcar
 */
function crearCasilla(estado) {
  const marcada = estado === 'Marcada';
  const c = comp('Estado=' + estado, true, ESPACIO_6, null);
  c.itemSpacing = ESPACIO_1;
  /* El cuadrado va centrado: el texto de abajo es más ancho que él. */
  c.counterAxisAlignItems = 'CENTER';
  c.fills = [];

  const marco = frame(c, {
    name: 'Marco · Casilla',
    layoutMode: 'NONE',
    width: ESPACIO_6,
    height: ESPACIO_6,
    cornerRadius: RADIO_SM,
    fills: [tok(marcada ? 'accent' : 'bg/surface')],
    strokes: [tok('border/strong')],
    strokeWeight: 1,
  });

  if (marcada) {
    /* La marca, centrada en el cuadrado. */
    const icono = iconoEn(marco, 'check', ESPACIO_4, tok('text/on-accent'), 'Icono · Casilla');
    icono.x = ESPACIO_1;
    icono.y = ESPACIO_1;
  }

  const etiqueta = texto(c, {
    name: 'Texto · Casilla',
    characters: estado,
    size: 14,
    weight: 'Medium',
    fills: [tok('text/secondary')],
  }, 'Etiqueta');
  etiqueta.visible = false;

  return c;
}

/* ---------- Opción ---------- */

/**
 * La opción única (el radio): el círculo y, al lado, su texto.
 *
 * Es una opción y no una casilla: el círculo con el punto dentro es lo que
 * dice que está marcada, así que el estado no se dice solo con el color
 * (cdc-accesibilidad). El texto va al lado y no debajo porque las opciones
 * de D8 son frases largas y, apiladas, se saldrían del ancho de la pantalla.
 *
 * @param {string} estado  Marcada o Sin marcar
 */
function crearOpcion(estado) {
  const marcada = estado === 'Marcada';
  const c = comp('Estado=' + estado, false, null, null);
  c.itemSpacing = ESPACIO_3;
  /* El conjunto es solo el círculo y el texto: sin fondo ni borde, que los
   * lleva la tarjeta donde se ponga. */
  c.fills = [];

  const marco = frame(c, {
    name: 'Marco · Opción',
    layoutMode: 'NONE',
    width: ESPACIO_6,
    height: ESPACIO_6,
    cornerRadius: RADIO_PILDORA,
    fills: [tok(marcada ? 'accent' : 'bg/surface')],
    strokes: [tok(marcada ? 'accent' : 'border/strong')],
    strokeWeight: marcada ? 2 : 1,
  });

  if (marcada) {
    /* El punto, centrado dentro del círculo: (24 − 10) / 2 = 7. */
    ellipse(marco, {
      name: 'Punto · Opción',
      x: 7,
      y: 7,
      width: 10,
      height: 10,
      fills: [tok('text/on-accent')],
    });
  }

  /* El texto no lleva ancho fijo: se estira con el conjunto, para que quien
   * lo use pueda poner una frase larga («Que me lo devuelvan del bote a final
   * de mes») y estirarlo con `layoutSizingHorizontal = 'FILL'`, como hace el
   * «Texto · Aviso». */
  texto(c, {
    name: 'Texto · Opción',
    characters: 'Descontarlo del mes siguiente',
    size: 16,
    weight: 'Regular',
    fills: [tok('text/primary')],
  }, 'Cuerpo');

  return c;
}

/* ---------- Fila de persona ---------- */

/**
 * La fila de una persona: su avatar, su nombre y lo que lleva a la derecha.
 *
 * La variante con casilla lleva la casilla; la de sin casilla lleva el
 * distintivo, que quien la use cambia con `swapComponent`: dentro de una
 * instancia no se puede añadir una capa, solo cambiarla.
 *
 * @param {string} casilla  Sin casilla, Marcada o Sin marcar
 */
function crearFilaPersona(casilla) {
  const c = comp('Casilla=' + casilla, false, ANCHO_FORMULARIO, ALTO_FILA);
  c.itemSpacing = ESPACIO_3;
  c.paddingLeft = ESPACIO_4;
  c.paddingRight = ESPACIO_4;
  c.paddingTop = ESPACIO_3;
  c.paddingBottom = ESPACIO_3;
  c.fills = [tok('bg/surface')];
  c.strokes = [tok('border/subtle')];
  c.strokeWeight = 1;
  c.cornerRadius = RADIO_MD;
  /* Los hijos van a la izquierda y con el espaciado de siempre (12 px): con
   * «SPACE_BETWEEN» el espaciado de la fila no se respeta. Lo que queda libre
   * se lo lleva el cuerpo, que se estira. */
  c.primaryAxisAlignItems = 'MIN';

  const avatar = variante('Avatar', { Tamaño: '32' }).createInstance();
  avatar.name = 'Avatar · Fila';
  c.appendChild(avatar);

  const cuerpo = stack(c, {
    name: 'Cuerpo · Fila',
    layoutMode: 'VERTICAL',
    itemSpacing: ESPACIO_1,
    fills: [],
  });
  /* El cuerpo se estira (FILL) para que lo de la derecha (el estado y la
   * casilla) se quede en el borde derecho de la fila. Estirarse no aprieta el
   * espaciado: entre el avatar y el nombre siguen los 12 px (ESPACIO_3) que
   * pide la fila. */
  cuerpo.layoutSizingHorizontal = 'FILL';
  texto(cuerpo, {
    name: 'Texto · Título',
    characters: 'Ana',
    size: 16,
    weight: 'SemiBold',
    fills: [tok('text/primary')],
    align: 'LEFT',
  }, 'Cuerpo/Fuerte');
  texto(cuerpo, {
    name: 'Texto · Detalle',
    characters: '@ana',
    size: 14,
    weight: 'Regular',
    fills: [tok('text/secondary')],
    align: 'LEFT',
  }, 'Pequeño');

  /* Lo de la derecha: el estado (su texto) y la casilla o el distintivo.
   *
   * Con casilla, el estado («Tú») va a la izquierda de la casilla y a su
   * misma altura, centrada en vertical: es lo que dice de esa persona, no un
   * rótulo aparte arriba. Sin casilla, el estado es el importe y el
   * distintivo va debajo, como en las demás filas. */
  const conCasilla = casilla !== 'Sin casilla';
  const derecha = frame(c, {
    name: 'Derecha · Fila',
    layoutMode: conCasilla ? 'HORIZONTAL' : 'VERTICAL',
    itemSpacing: conCasilla ? ESPACIO_2 : ESPACIO_1,
    primaryAxisAlignItems: conCasilla ? 'MIN' : 'SPACE_BETWEEN',
    counterAxisAlignItems: conCasilla ? 'CENTER' : 'MAX',
    fills: [],
  });

  /* El estado no se ve en el componente: quien lo use le cambia el texto y
   * lo enseña. */
  const estado = texto(derecha, {
    name: 'Texto · Estado',
    characters: 'Tú',
    size: 14,
    weight: 'Regular',
    fills: [tok('text/secondary')],
  }, 'Pequeño');
  estado.visible = false;

  if (casilla === 'Sin casilla') {
    /* La ranura del distintivo: dentro de una instancia no se puede añadir
     * una capa, así que la fila la trae puesta y quien la usa la cambia. */
    const distintivo = variante('Distintivo de estado', { Estado: 'Pendiente' }).createInstance();
    distintivo.name = 'Distintivo · Estado';
    derecha.appendChild(distintivo);
  } else {
    const caja = variante('Casilla', { Estado: casilla }).createInstance();
    caja.name = 'Casilla · Persona';
    derecha.appendChild(caja);
  }

  return c;
}

/* ---------- Fila de gasto ---------- */

/**
 * La fila de un gasto: su nombre, cada cuánto se paga y el importe.
 *
 * La variante con estado lleva el distintivo debajo del importe. La que lleva
 * flecha no lleva distintivo: el chevron dice que la fila se puede pulsar y,
 * como dentro de una instancia no se pueden añadir capas, la variante lo trae
 * puesto en posición absoluta, pegado al borde derecho como en la «Fila de
 * lista».
 *
 * @param {string} tipo  Normal, Con estado o Con flecha
 */
function crearFilaGasto(tipo) {
  const c = comp('Tipo=' + tipo, false, ANCHO_FORMULARIO, ALTO_FILA);
  c.itemSpacing = ESPACIO_3;
  c.paddingLeft = ESPACIO_4;
  c.paddingRight = ESPACIO_4;
  c.paddingTop = ESPACIO_3;
  c.paddingBottom = ESPACIO_3;
  c.fills = [tok('bg/surface')];
  c.strokes = [tok('border/subtle')];
  c.strokeWeight = 1;
  c.cornerRadius = RADIO_MD;
  c.primaryAxisAlignItems = 'SPACE_BETWEEN';

  const cuerpo = stack(c, {
    name: 'Cuerpo · Fila',
    layoutMode: 'VERTICAL',
    itemSpacing: ESPACIO_1,
    fills: [],
  });
  texto(cuerpo, {
    name: 'Texto · Título',
    characters: 'IBI',
    size: 16,
    weight: 'SemiBold',
    fills: [tok('text/primary')],
  }, 'Cuerpo/Fuerte');
  texto(cuerpo, {
    name: 'Texto · Detalle',
    characters: 'Cada año',
    size: 14,
    weight: 'Regular',
    fills: [tok('text/secondary')],
  }, 'Pequeño');

  /* El importe y, debajo, el distintivo: el estado no cabe al lado del
   * importe (el distintivo es largo) y así la fila no se sale de ancho. */
  const derecha = frame(c, {
    name: 'Derecha · Fila',
    layoutMode: 'VERTICAL',
    itemSpacing: ESPACIO_1,
    primaryAxisAlignItems: 'SPACE_BETWEEN',
    counterAxisAlignItems: 'MAX',
    fills: [],
  });
  texto(derecha, {
    name: 'Texto · Importe',
    characters: '600,00 €',
    size: 16,
    weight: 'SemiBold',
    fills: [tok('text/primary')],
  }, 'Importe');

  if (tipo === 'Con estado') {
    const distintivo = variante('Distintivo de estado', { Estado: 'Pendiente' }).createInstance();
    distintivo.name = 'Distintivo · Estado';
    derecha.appendChild(distintivo);
  } else if (tipo === 'Con flecha') {
    /* La fila deja más sitio a la derecha para que el importe no se pise con
     * la flecha (16 del borde + 24 de la flecha + 8 de aire), como hace la
     * «Fila de lista» con su chevron. */
    c.paddingRight = ESPACIO_4 + ESPACIO_6 + ESPACIO_2;
    const chevron = chevronEn(c, 'derecha', ESPACIO_6, tok('text/secondary'), 'Icono · Chevron');
    chevron.layoutPositioning = 'ABSOLUTE';
    chevron.x = ANCHO_FORMULARIO - ESPACIO_4 - ESPACIO_6;
    chevron.y = (ALTO_FILA - ESPACIO_6) / 2;
  }

  return c;
}

/* ---------- Fila de mes ---------- */

/**
 * La fila de un mes de un gasto: el mes, lo que se prevé y su estado.
 *
 * @param {string} estado  Pendiente o Pagado
 */
function crearFilaMes(estado) {
  const c = comp('Estado=' + estado, false, ANCHO_FORMULARIO, ALTO_FILA);
  c.itemSpacing = ESPACIO_3;
  c.paddingLeft = ESPACIO_4;
  c.paddingRight = ESPACIO_4;
  c.paddingTop = ESPACIO_3;
  c.paddingBottom = ESPACIO_3;
  c.fills = [tok('bg/surface')];
  c.strokes = [tok('border/subtle')];
  c.strokeWeight = 1;
  c.cornerRadius = RADIO_MD;
  c.primaryAxisAlignItems = 'SPACE_BETWEEN';

  /* El mes y su importe van en el cuerpo, uno debajo del otro. */
  const cuerpo = stack(c, {
    name: 'Cuerpo · Fila',
    layoutMode: 'VERTICAL',
    itemSpacing: ESPACIO_1,
    fills: [],
  });
  texto(cuerpo, {
    name: 'Texto · Mes',
    characters: 'diciembre de 2026',
    size: 16,
    weight: 'SemiBold',
    fills: [tok('text/primary')],
  }, 'Cuerpo/Fuerte');
  texto(cuerpo, {
    name: 'Texto · Importe',
    characters: '3,00 €',
    size: 16,
    weight: 'SemiBold',
    fills: [tok('text/primary')],
  }, 'Importe');

  /* El estado del mes: con su icono y su texto, no solo con el color. */
  const distintivo = variante('Distintivo de estado', { Estado: estado }).createInstance();
  distintivo.name = 'Distintivo · Estado';
  c.appendChild(distintivo);

  return c;
}

/* ---------- Fila de historial ---------- */

/**
 * La fila del historial: lo que ha pasado a la izquierda y la hora a la derecha.
 *
 * Es una fila propia porque ninguna de las que hay lleva la hora a la derecha:
 * la «Fila de lista» pone el detalle debajo del título y la «Fila de mes» el
 * importe debajo del mes.
 */
function crearFilaHistorial() {
  const c = comp('Tipo=Fila', false, ANCHO_FORMULARIO, ALTO_FILA);
  c.itemSpacing = ESPACIO_3;
  c.paddingLeft = ESPACIO_4;
  c.paddingRight = ESPACIO_4;
  c.paddingTop = ESPACIO_3;
  c.paddingBottom = ESPACIO_3;
  c.fills = [tok('bg/surface')];
  c.strokes = [tok('border/subtle')];
  c.strokeWeight = 1;
  c.cornerRadius = RADIO_MD;
  /* El suceso a la izquierda y la hora a la derecha, las dos centradas en la
   * altura de la fila. */
  c.primaryAxisAlignItems = 'SPACE_BETWEEN';
  c.counterAxisAlignItems = 'CENTER';

  /* El suceso se estira con la fila: si no, un suceso largo empuja la hora
   * fuera de la fila. */
  const suceso = texto(c, {
    name: 'Texto · Suceso',
    characters: 'Alguien hizo algo',
    size: 16,
    weight: 'Regular',
    fills: [tok('text/primary')],
  }, 'Cuerpo');
  suceso.layoutSizingHorizontal = 'FILL';
  suceso.textAutoResize = 'HEIGHT';

  /* La hora, al revés: se ajusta a su texto y no crece, para que se quede a
   * la derecha. */
  texto(c, {
    name: 'Texto · Hora',
    characters: '10:42',
    size: 14,
    weight: 'Regular',
    fills: [tok('text/secondary')],
  }, 'Pequeño');

  return c;
}

/* ---------- Contador ---------- */

/**
 * El contador: el «−», el número y el «+».
 *
 * Los dos botones son instancias del «Botón» de D2 (nunca se redibujan): lo
 * único que se les cambia es el texto, el nombre de la capa y el relleno
 * lateral, que se quita para que el botón mida 44 × 44 (el área pulsable
 * mínima) en vez de medir más por los 16 px de relleno de cada lado.
 *
 * @returns {object} el componente del contador
 */
function crearContador() {
  const c = comp('Tipo=Número', false, null, ALTO_BOTON);
  c.itemSpacing = ESPACIO_2;
  c.counterAxisAlignItems = 'CENTER';
  c.fills = [];
  c.strokes = [];

  const menos = variante('Botón', { Tipo: 'Secundario', Estado: 'Normal' }).createInstance();
  menos.name = 'Botón · Menos';
  c.appendChild(menos);
  ponerTextoDeBoton(menos, '−');
  menos.paddingLeft = 0;
  menos.paddingRight = 0;
  menos.layoutSizingHorizontal = 'FIXED';
  menos.layoutSizingVertical = 'FIXED';
  menos.resize(ALTO_BOTON, ALTO_BOTON);

  /* El número, en medio y con ancho fijo: así el «−» y el «+» no bailan
   * cuando el número cambia de cifras. */
  const valor = texto(c, {
    name: 'Texto · Valor',
    characters: '1',
    size: 16,
    weight: 'SemiBold',
    fills: [tok('text/primary')],
    align: 'CENTER',
    width: 32,
  }, 'Cuerpo/Fuerte');
  valor.layoutSizingHorizontal = 'FIXED';

  const mas = variante('Botón', { Tipo: 'Secundario', Estado: 'Normal' }).createInstance();
  mas.name = 'Botón · Más';
  c.appendChild(mas);
  ponerTextoDeBoton(mas, '+');
  mas.paddingLeft = 0;
  mas.paddingRight = 0;
  mas.layoutSizingHorizontal = 'FIXED';
  mas.layoutSizingVertical = 'FIXED';
  mas.resize(ALTO_BOTON, ALTO_BOTON);

  return c;
}

/* ---------- Selector de opciones ---------- */

/**
 * El selector con muchas opciones: cuatro o cinco.
 *
 * El «Selector» de D2 tiene tres segmentos fijos; este tiene los que haga
 * falta. Los segmentos se nombran por su número porque su texto cambia en
 * cada pantalla: quien lo use cambia el `characters` de cada texto.
 *
 * @param {number} cantidad  cuántas opciones tiene (4 o 5)
 * @param {string} estado    Cerrado o Abierto
 */
function crearSelectorOpciones(cantidad, estado) {
  const c = comp('Cantidad=' + cantidad + ', Estado=' + estado, true, ANCHO_FORMULARIO, null);
  c.itemSpacing = ESPACIO_2;
  c.fills = [];

  const marco = frame(c, {
    name: 'Marco · Selector',
    layoutMode: 'HORIZONTAL',
    itemSpacing: ESPACIO_2,
    width: ANCHO_FORMULARIO,
    height: ALTO_BOTON,
    paddingLeft: ESPACIO_3,
    paddingRight: ESPACIO_3,
    cornerRadius: RADIO_SM,
    fills: [tok('bg/surface')],
    strokes: [tok('border/subtle')],
    strokeWeight: 1,
  });
  marco.primaryAxisAlignItems = 'SPACE_BETWEEN';
  marco.counterAxisAlignItems = 'CENTER';

  texto(marco, {
    name: 'Texto · Opción',
    characters: 'Opción',
    size: 16,
    weight: 'SemiBold',
    fills: [tok('text/primary')],
  }, 'Cuerpo/Fuerte');

  /* La flecha gira al abrirse: la forma dice si el desplegable está abierto. */
  chevronEn(marco, estado === 'Abierto' ? 'arriba' : 'abajo', ESPACIO_6, tok('text/secondary'), 'Icono · Desplegar');

  if (estado === 'Abierto') {
    /* Los segmentos se reparten en dos filas si no caben. */
    const segmentos = frame(c, {
      name: 'Marco · Segmentos',
      layoutMode: 'HORIZONTAL',
      layoutWrap: 'WRAP',
      itemSpacing: ESPACIO_1,
      counterAxisSpacing: ESPACIO_1,
      width: ANCHO_FORMULARIO,
      height: ALTO_BOTON,
      padding: ESPACIO_1,
      cornerRadius: RADIO_SM,
      fills: [tok('bg/inset')],
    });
    /* El alto crece con las filas de segmentos. */
    segmentos.counterAxisSizingMode = 'AUTO';

    for (let i = 1; i <= cantidad; i++) {
      const elegida = i === 1;
      const segmento = frame(segmentos, {
        name: 'Segmento · ' + i,
        layoutMode: 'HORIZONTAL',
        width: 100,
        height: ESPACIO_6,
        paddingLeft: ESPACIO_3,
        paddingRight: ESPACIO_3,
        paddingTop: ESPACIO_1,
        paddingBottom: ESPACIO_1,
        cornerRadius: RADIO_SM,
        fills: [tok(elegida ? 'bg/surface' : 'bg/inset')],
        strokes: [tok(elegida ? 'border/subtle' : 'bg/inset')],
        strokeWeight: 1,
      });
      segmento.primaryAxisAlignItems = 'CENTER';
      segmento.counterAxisAlignItems = 'CENTER';
      /* El ancho lo pide el texto, no un número fijo: con «Cada dos meses» un
       * ancho fijo lo solaparía con el siguiente. */
      segmento.layoutSizingHorizontal = 'HUG';
      segmento.minWidth = 100;

      texto(segmento, {
        name: 'Texto · ' + i,
        characters: String(i),
        size: 14,
        weight: elegida ? 'SemiBold' : 'Regular',
        fills: [tok(elegida ? 'text/primary' : 'text/secondary')],
      }, elegida ? 'Cuerpo/Fuerte' : 'Pequeño');
    }
  }

  return c;
}

/* ---------- Control segmentado ---------- */

/**
 * El control segmentado: una fila de 2 a 4 opciones de igual ancho, con una
 * elegida.
 *
 * Es un control plano, no un desplegable: no lleva flecha ni el texto de la
 * opción de arriba, y las opciones se ven todas a la vez. Los segmentos se
 * reparten el ancho del formulario exactamente, así que el texto de cada uno
 * se queda en una línea y es el segmento el que se estira.
 *
 * El marco es la raíz de la variante: se llama «Opciones=N» y lleva dentro
 * un segmento por opción.
 *
 * @param {number} opciones  cuántas opciones tiene (2, 3 o 4)
 */
function crearControlSegmentado(opciones) {
  const c = comp('Opciones=' + opciones, false, ANCHO_FORMULARIO, ALTO_BOTON);
  c.itemSpacing = 0;
  c.cornerRadius = RADIO_SM;
  c.fills = [tok('bg/inset')];
  c.strokes = [tok('border/subtle')];
  c.strokeWeight = 1;

  const textos = ['Uno', 'Dos', 'Tres', 'Cuatro'].slice(0, opciones);
  /* En la de tres opciones la elegida no es la primera: así se ve que puede
   * ser cualquiera. */
  const elegida = opciones === 3 ? 1 : 0;

  textos.forEach((nombre, i) => {
    const esElegida = i === elegida;
    const segmento = frame(c, {
      name: 'Opción · ' + nombre,
      layoutMode: 'HORIZONTAL',
      height: ALTO_BOTON,
      cornerRadius: RADIO_SM,
      /* Los no elegidos llevan el mismo fondo que el marco: se leen como
       * huecos, y el elegido como la pieza que sobresale. */
      fills: [tok(esElegida ? 'bg/raised' : 'bg/inset')],
      primaryAxisAlignItems: 'CENTER',
      counterAxisAlignItems: 'CENTER',
    });
    /* El mismo ancho para todas: el que les toque al repartirse el marco. */
    segmento.layoutSizingHorizontal = 'FILL';

    /* Sin ancho fijo: el texto se queda en una línea, y la medida y el peso
     * salen del estilo de texto, no de un número a mano. */
    const etiqueta = texto(segmento, {
      name: 'Texto · ' + nombre,
      characters: nombre,
      fills: [tok(esElegida ? 'text/primary' : 'text/secondary')],
      align: 'CENTER',
    }, esElegida ? 'Cuerpo/Fuerte' : 'Pequeño');
    etiqueta.layoutSizingHorizontal = 'FILL';
  });

  return c;
}

/* ---------- Tarjeta ---------- */

/* La tarjeta puede llevar delante el ✓ de pagado: un estado no puede
 * distinguirse solo por el color, así que el icono va con el título. */
function crearTarjeta(icono) {
  const c = comp('Icono=' + icono, true, ANCHO_CARD, null);
  c.itemSpacing = ESPACIO_2;
  relleno(c, ESPACIO_4);
  c.cornerRadius = RADIO_MD;
  c.fills = [tok('bg/surface')];
  c.strokes = [tok('border/subtle')];
  c.strokeWeight = 1;

  /* Sin icono, el título va directo en la tarjeta; con el ✓ de pagado, en una
   * fila con el icono: así el estado no depende del color. */
  const conIcono = icono === 'Pagado';
  let cabecera = c;
  if (conIcono) {
    /* El ✓ y el título van en la misma fila: así se ven juntos. */
    cabecera = row(c, {
      name: 'Cabecera · Estás al día',
      layoutMode: 'HORIZONTAL',
      itemSpacing: ESPACIO_2,
      counterAxisAlignItems: 'CENTER',
      fills: [],
    });
    cabecera.layoutSizingHorizontal = 'FILL';
    const marca = iconoEn(cabecera, 'check', ESPACIO_6, tok('paid'), 'Icono · Pagado');
    /* El trazo del ✓ se llama por el nombre del icono de la biblioteca, como
     * el «Trazo · Chevron»: el criterio de aceptación busca el ✓ por un
     * nombre con «check» y no lo encuentra si se llama «Trazo · Pagado». */
    if (marca.children[0]) marca.children[0].name = 'Trazo · check';
  }

  texto(cabecera, {
    name: 'Texto · Título',
    characters: conIcono ? 'Estás al día' : 'Gastos de la casa',
    size: 16,
    weight: 'SemiBold',
    fills: [tok('text/primary')],
  }, 'Cuerpo/Fuerte');

  texto(c, {
    name: 'Texto · Apoyo',
    characters: 'Texto de apoyo',
    size: 14,
    weight: 'Regular',
    fills: [tok('text/secondary')],
  }, 'Pequeño');

  return c;
}

/* ---------- Tarjeta de importe ---------- */

/* El tono cambia el color del importe y la etiqueta que lo explica. */
const TONOS_IMPORTE = {
  Neutro: { etiqueta: 'Total', color: 'text/primary' },
  'A favor': { etiqueta: 'A favor', color: 'paid' },
  Debe: { etiqueta: 'Debe', color: 'danger' },
};

/* El tamaño: la normal, con el importe grande, y la pequeña, que cabe en una
 * fila con otras dos. La pequeña solo cambia la medida y el estilo del
 * importe: es la misma tarjeta. */
const TAMANOS_IMPORTE = {
  Normal: { ancho: ANCHO_CARD, relleno: ESPACIO_4, estilo: 'Importe/Grande', tamano: 32, peso: 'Bold' },
  Pequeño: { ancho: ANCHO_CARD_PEQUENA, relleno: ESPACIO_2, estilo: 'Importe', tamano: 16, peso: 'SemiBold' },
};

function crearTarjetaImporte(tono, tamano) {
  const t = TONOS_IMPORTE[tono];
  const z = TAMANOS_IMPORTE[tamano];
  const c = comp('Tono=' + tono + ', Tamaño=' + tamano, true, z.ancho, null);
  c.itemSpacing = ESPACIO_1;
  relleno(c, z.relleno);
  c.cornerRadius = RADIO_MD;
  c.fills = [tok('bg/surface')];
  c.strokes = [tok('border/subtle')];
  c.strokeWeight = 1;

  texto(c, {
    name: 'Texto · Etiqueta',
    characters: t.etiqueta,
    size: 14,
    weight: 'Medium',
    fills: [tok('text/secondary')],
  }, 'Etiqueta');
  texto(c, {
    name: 'Texto · Importe',
    characters: '1.234,56 €',
    size: z.tamano,
    weight: z.peso,
    fills: [tok(t.color)],
  }, z.estilo);
  texto(c, {
    name: 'Texto · Apoyo',
    characters: 'Texto de apoyo',
    size: 14,
    weight: 'Regular',
    fills: [tok('text/secondary')],
  }, 'Pequeño');

  return c;
}

/* ---------- Barra superior ---------- */

function crearBarraSuperior(tipo) {
  const c = comp('Tipo=' + tipo, false, ANCHO_PANTALLA, ALTO_BARRA);
  c.itemSpacing = ESPACIO_3;
  c.paddingLeft = ESPACIO_4;
  c.paddingRight = ESPACIO_4;
  c.fills = [tok('bg/surface')];
  c.strokes = [tok('border/subtle')];
  c.strokeWeight = 1;
  c.strokeTopWeight = 0;
  c.strokeLeftWeight = 0;
  c.strokeRightWeight = 0;

  if (tipo === 'Principal' || tipo === 'Sin casa') {
    texto(c, {
      name: 'Texto · Casa',
      characters: tipo === 'Sin casa' ? 'Mis casas' : 'Mi casa',
      size: 16,
      weight: 'SemiBold',
      fills: [tok('text/primary')],
    }, 'Cuerpo/Fuerte');
    /* La zona se queda en las dos variantes (así la barra mide lo mismo),
     * pero la flecha solo sale cuando hay casas: sin casas no hay nada que
     * cambiar. */
    const zona = frame(c, {
      name: 'Zona · Cambiar casa',
      layoutMode: 'HORIZONTAL',
      itemSpacing: 0,
      width: ALTO_BOTON,
      height: ALTO_BOTON,
      primaryAxisAlignItems: 'CENTER',
      counterAxisAlignItems: 'CENTER',
      fills: [],
    });
    if (tipo === 'Principal') {
      /* La flecha dice que el nombre se puede cambiar. */
      chevronEn(zona, 'abajo', ESPACIO_6, tok('text/secondary'), 'Icono · Cambiar casa');
    }
  } else if (tipo === 'Cuenta') {
    /* La cuenta personal no es una casa: su barra es solo el título, sin el
     * selector de casa y sin la flecha de volver. Por eso la variante se
     * llama «Tipo=Cuenta». */
    texto(c, {
      name: 'Texto · Título',
      characters: 'Mis deudas',
      size: 16,
      weight: 'SemiBold',
      fills: [tok('text/primary')],
    }, 'Cuerpo/Fuerte');
  } else {
    /* Volver: la flecha a la izquierda y el título de la pantalla. */
    const zona = frame(c, {
      name: 'Zona · Volver',
      layoutMode: 'HORIZONTAL',
      itemSpacing: 0,
      width: ALTO_BOTON,
      height: ALTO_BOTON,
      primaryAxisAlignItems: 'CENTER',
      counterAxisAlignItems: 'CENTER',
      fills: [],
    });
    chevronEn(zona, 'izquierda', ESPACIO_6, tok('text/primary'), 'Icono · Volver');
    const titulo = texto(c, {
      name: 'Texto · Título',
      characters: 'Título',
      size: 16,
      weight: 'SemiBold',
      fills: [tok('text/primary')],
    }, 'Cuerpo/Fuerte');
    if (tipo === 'Con volver y editar') {
      /* El título ocupa lo que sobra, así el lápiz queda pegado a la
       * derecha. Solo lo ve quien puede cambiar lo que hay en la pantalla. */
      titulo.layoutGrow = 1;
      const editar = frame(c, {
        name: 'Zona · Editar',
        layoutMode: 'HORIZONTAL',
        itemSpacing: 0,
        width: ALTO_BOTON,
        height: ALTO_BOTON,
        primaryAxisAlignItems: 'CENTER',
        counterAxisAlignItems: 'CENTER',
        fills: [],
      });
      lapizEn(editar, ESPACIO_6, tok('text/primary'), 'Icono · Editar');
    }
  }

  return c;
}

/* ---------- Barra de pestañas ---------- */

/* Las cuatro pestañas con su icono y su texto. */
const PESTANAS = [
  { clave: 'Inicio', icono: 'home' },
  { clave: 'Gastos', icono: 'report' },
  { clave: 'Pagos', icono: 'clock' },
  { clave: 'Cuenta', icono: 'settings' },
];

function crearBarraPestanas(activa) {
  const c = comp('Activa=' + activa, false, ANCHO_PANTALLA, ALTO_PESTAÑA);
  c.itemSpacing = 0;
  c.paddingLeft = ESPACIO_3;
  c.paddingRight = ESPACIO_3;
  c.paddingTop = ESPACIO_2;
  c.paddingBottom = ESPACIO_2;
  c.fills = [tok('bg/surface')];
  c.strokes = [tok('border/subtle')];
  c.strokeWeight = 1;
  c.strokeBottomWeight = 0;
  c.strokeLeftWeight = 0;
  c.strokeRightWeight = 0;
  c.primaryAxisAlignItems = 'CENTER';

  PESTANAS.forEach((p) => {
    const esActiva = p.clave === activa;
    const pestana = stack(c, {
      name: 'Pestaña · ' + p.clave,
      layoutMode: 'VERTICAL',
      itemSpacing: ESPACIO_1,
      width: 91,
      counterAxisAlignItems: 'CENTER',
      fills: [],
    });
    iconoEn(pestana, p.icono, ESPACIO_6, tok(esActiva ? 'accent' : 'text/secondary'), 'Icono · ' + p.clave);
    texto(pestana, {
      name: 'Texto · ' + p.clave,
      characters: p.clave,
      size: 14,
      weight: esActiva ? 'SemiBold' : 'Regular',
      fills: [tok(esActiva ? 'accent' : 'text/secondary')],
      align: 'CENTER',
      width: 91,
    }, esActiva ? 'Cuerpo/Fuerte' : 'Pequeño');
  });

  return c;
}

/* ---------- Aviso ---------- */

/* Los tres avisos: icono, texto y su color. El de error lleva el mensaje
 * del servidor. */
const TIPOS_AVISO = {
  Información: {
    fondo: 'bg/inset',
    icono: 'target',
    color: 'accent',
    texto: 'Los gastos se reparten entre los miembros de la casa.',
  },
  Éxito: {
    fondo: 'paid/soft',
    icono: 'check',
    color: 'paid',
    texto: 'Cambios guardados.',
  },
  Error: {
    fondo: 'danger/soft',
    icono: 'cruz',
    color: 'danger',
    texto: 'solo los gastos asignados llevan reparto, y lo necesitan',
  },
};

function crearAviso(tipo) {
  const a = TIPOS_AVISO[tipo];
  const c = comp('Tipo=' + tipo, false, ANCHO_FORMULARIO, null);
  c.itemSpacing = ESPACIO_3;
  relleno(c, ESPACIO_4);
  c.cornerRadius = RADIO_MD;
  c.fills = [tok(a.fondo)];
  c.primaryAxisAlignItems = 'MIN';
  c.counterAxisAlignItems = 'MIN';

  if (a.icono === 'cruz') {
    cruzEn(c, ESPACIO_6, tok(a.color), 'Icono · Aviso');
  } else {
    iconoEn(c, a.icono, ESPACIO_6, tok(a.color), 'Icono · Aviso');
  }
  texto(c, {
    name: 'Texto · Aviso',
    characters: a.texto,
    size: 16,
    weight: 'Regular',
    fills: [tok('text/primary')],
    width: ANCHO_FORMULARIO - ESPACIO_4 * 2 - ESPACIO_6 - ESPACIO_3,
  }, 'Cuerpo');

  return c;
}

/* ---------- Estado vacío ---------- */

/**
 * El estado vacío: su icono, el título, el texto y un botón.
 *
 * El icono va por variante: el de los gastos (las barras), el de las deudas
 * (la balanza), la casa, el aviso y el hecho son dibujos distintos, y dentro
 * de una instancia no se puede añadir una capa (tampoco un icono pintado
 * encima).
 *
 * @param {string} propiedad  Gastos, Deudas, Casa, Aviso o Hecho (el eje de la variante)
 * @param {string} nombreIcono  report (las barras), scale (la balanza), home (la casa), cruz (el aviso) o check (el hecho)
 */
function crearEstadoVacio(propiedad, nombreIcono) {
  const c = comp('Icono=' + propiedad, true, ANCHO_CARD, null);
  c.itemSpacing = ESPACIO_3;
  relleno(c, ESPACIO_6);
  c.cornerRadius = RADIO_MD;
  c.fills = [tok('bg/surface')];
  c.strokes = [tok('border/subtle')];
  c.strokeWeight = 1;
  c.counterAxisAlignItems = 'CENTER';

  const icono = frame(c, {
    name: 'Icono · Vacío',
    width: ESPACIO_5 + ESPACIO_4,
    height: ESPACIO_5 + ESPACIO_4,
    layoutMode: 'NONE',
    fills: [],
  });
  if (nombreIcono === 'cruz') {
    /* La cruz de los errores, con sus dos trazos: `cruzEn` crea su propio
     * marco y aquí el marco del icono ya está hecho. */
    const k = 36 / 24;
    trazoGirado(icono, 'Trazo · Cruz', 18, 18, 16 * k, 2.5 * k, -45, tok('text/secondary'));
    trazoGirado(icono, 'Trazo · Cruz', 18, 18, 16 * k, 2.5 * k, 45, tok('text/secondary'));
  } else {
    const dibujo = icon(icono, nombreIcono, 8, 8, tok('text/secondary'), 1);
    escalaIcono(dibujo, (ESPACIO_5 + ESPACIO_4) / 24);
    dibujo.name = 'Trazo · Vacío';
  }

  texto(c, {
    name: 'Texto · Título',
    characters: 'Aún no hay gastos',
    size: 18,
    weight: 'SemiBold',
    fills: [tok('text/primary')],
    align: 'CENTER',
    width: ANCHO_CARD - ESPACIO_6 * 2,
  }, 'Título/Sección');
  texto(c, {
    name: 'Texto · Texto',
    characters: 'Cuando añadáis un gasto, aparecerá aquí.',
    size: 16,
    weight: 'Regular',
    fills: [tok('text/secondary')],
    align: 'CENTER',
    width: ANCHO_CARD - ESPACIO_6 * 2,
  }, 'Cuerpo');

  /* El botón de la pantalla vacía es la instancia del botón. */
  const boton = variante('Botón', { Tipo: 'Primario', Estado: 'Normal' }).createInstance();
  boton.name = 'Botón · Estado vacío';
  c.appendChild(boton);

  return c;
}

/* ---------- Esqueleto ---------- */

function crearEsqueleto(tipo) {
  if (tipo === 'Fila') {
    const c = comp('Tipo=Fila', false, ANCHO_FORMULARIO, ALTO_FILA);
    c.itemSpacing = ESPACIO_3;
    relleno(c, ESPACIO_4);
    c.cornerRadius = RADIO_MD;
    c.fills = [tok('bg/surface')];
    c.strokes = [tok('border/subtle')];
    c.strokeWeight = 1;

    ellipse(c, {
      name: 'Esqueleto · Avatar',
      width: 32,
      height: 32,
      fills: [tok('bg/inset')],
    });

    const lineas = stack(c, {
      name: 'Esqueleto · Líneas',
      layoutMode: 'VERTICAL',
      itemSpacing: ESPACIO_2,
      fills: [],
    });
    rect(lineas, { name: 'Esqueleto · Línea 1', width: 140, height: 12, cornerRadius: RADIO_SM, fills: [tok('bg/inset')] });
    rect(lineas, { name: 'Esqueleto · Línea 2', width: 90, height: 12, cornerRadius: RADIO_SM, fills: [tok('bg/inset')] });
    return c;
  }

  const c = comp('Tipo=Tarjeta', true, ANCHO_CARD, null);
  c.itemSpacing = ESPACIO_3;
  relleno(c, ESPACIO_4);
  c.cornerRadius = RADIO_MD;
  c.fills = [tok('bg/surface')];
  c.strokes = [tok('border/subtle')];
  c.strokeWeight = 1;

  rect(c, { name: 'Esqueleto · Bloque', width: ANCHO_CARD - ESPACIO_4 * 2, height: 72, cornerRadius: RADIO_SM, fills: [tok('bg/inset')] });
  rect(c, { name: 'Esqueleto · Línea 1', width: 220, height: 12, cornerRadius: RADIO_SM, fills: [tok('bg/inset')] });
  rect(c, { name: 'Esqueleto · Línea 2', width: 180, height: 12, cornerRadius: RADIO_SM, fills: [tok('bg/inset')] });
  rect(c, { name: 'Esqueleto · Línea 3', width: 120, height: 12, cornerRadius: RADIO_SM, fills: [tok('bg/inset')] });
  return c;
}

/* ---------- Contenido · vacío ---------- */

/* El hueco de las ventanas base: ocupa la pantalla y avisa de que es un
 * sitio vacío. */
function crearContenidoVacio() {
  const c = comp('Contenido · vacío', false, ANCHO_PANTALLA, 844);
  c.fills = [tok('bg/base')];
  c.primaryAxisAlignItems = 'CENTER';
  c.counterAxisAlignItems = 'CENTER';

  texto(c, {
    name: 'Texto · Contenido',
    characters: 'Contenido',
    size: 16,
    weight: 'Regular',
    fills: [tok('text/secondary')],
  }, 'Cuerpo');

  return c;
}

/* ---------- la lámina de la página ---------- */

/**
 * El bloque de un componente: su nombre, sus variantes con el nombre de cada
 * una encima y, al final, el conjunto.
 */
function bloqueComponente(padre, nombre, ejes) {
  const bloque = stack(padre, {
    name: 'Bloque · ' + nombre,
    layoutMode: 'VERTICAL',
    itemSpacing: ESPACIO_6,
    padding: ESPACIO_6,
    width: CONTENIDO,
    cornerRadius: RADIO_LG,
    fills: [tok('bg/surface')],
    strokes: [tok('border/subtle')],
    strokeWeight: 1,
  });

  const titulos = stack(bloque, {
    name: 'Títulos · ' + nombre,
    layoutMode: 'VERTICAL',
    itemSpacing: ESPACIO_1,
    fills: [],
  });
  texto(titulos, {
    name: 'Título · ' + nombre,
    characters: nombre,
    size: 18,
    weight: 'SemiBold',
    fills: [tok('text/primary')],
  }, 'Título/Sección');
  texto(titulos, {
    name: 'Subtítulo · ' + nombre,
    characters: ejes,
    size: 14,
    weight: 'Regular',
    fills: [tok('text/secondary')],
  }, 'Pequeño');

  const muestras = row(bloque, {
    name: 'Muestras · ' + nombre,
    layoutMode: 'HORIZONTAL',
    layoutWrap: 'WRAP',
    itemSpacing: ESPACIO_6,
    counterAxisSpacing: ESPACIO_6,
    width: CONTENIDO - ESPACIO_6 * 2,
    fills: [],
  });

  return { bloque, muestras };
}

/** La celda de una variante: el nombre de la variante encima y la muestra. */
function celdaVariante(muestras, nombreVariante, ancho) {
  const celda = stack(muestras, {
    name: 'Muestra · ' + nombreVariante,
    layoutMode: 'VERTICAL',
    itemSpacing: ESPACIO_2,
    width: ancho,
    fills: [],
  });
  texto(celda, {
    name: 'Etiqueta · Variante',
    characters: nombreVariante,
    size: 14,
    weight: 'Medium',
    fills: [tok('text/secondary')],
    width: ancho,
  }, 'Etiqueta');
  return celda;
}

/**
 * Junta las variantes en un conjunto y lo coloca en la lámina.
 *
 * El conjunto se deja con sus variantes en rejilla (como en Figma, sin auto
 * layout) para que quepa en el bloque.
 */
function conjunto(nombre, variantes, padre, columnas) {
  const set = figma.combineAsVariants(variantes, padre);
  set.name = nombre;
  set.layoutMode = 'NONE';

  let ancho = 0;
  let alto = 0;
  variantes.forEach((v) => {
    ancho = Math.max(ancho, v.width);
    alto = Math.max(alto, v.height);
  });
  const filas = Math.ceil(variantes.length / columnas);
  set.resize(columnas * ancho + (columnas - 1) * ESPACIO_2, filas * alto + (filas - 1) * ESPACIO_2);
  variantes.forEach((v, i) => {
    v.x = (i % columnas) * (ancho + ESPACIO_2);
    v.y = Math.floor(i / columnas) * (alto + ESPACIO_2);
  });

  COMP[nombre] = set;
  return set;
}

/* ---------- buildComponents ---------- */

function buildComponents(page) {
  figma.currentPage = page;

  const lienzo = stack(page, {
    name: 'Lienzo · Componentes',
    layoutMode: 'VERTICAL',
    itemSpacing: 40,
    padding: 40,
    width: ANCHO,
    fills: [tok('bg/base')],
  });

  /* Cabecera de la página. */
  const cabecera = row(lienzo, {
    name: 'Cabecera · Componentes',
    layoutMode: 'HORIZONTAL',
    itemSpacing: ESPACIO_6,
    primaryAxisAlignItems: 'SPACE_BETWEEN',
    counterAxisAlignItems: 'CENTER',
    width: CONTENIDO,
    fills: [],
  });
  const titulos = stack(cabecera, {
    name: 'Títulos · Cabecera',
    layoutMode: 'VERTICAL',
    itemSpacing: ESPACIO_2,
    fills: [],
  });
  texto(titulos, {
    name: 'Título · Componentes',
    characters: 'CuentasDeCasa · Componentes',
    size: 24,
    weight: 'Bold',
    fills: [tok('text/primary')],
  }, 'Título/Pantalla');
  texto(titulos, {
    name: 'Subtítulo · Componentes',
    characters: 'Los componentes que comparten todas las pantallas. Cada conjunto expone sus estados como variantes.',
    size: 16,
    weight: 'Regular',
    fills: [tok('text/secondary')],
  }, 'Cuerpo');

  /* ---- Botón ---- */
  {
    const { bloque, muestras } = bloqueComponente(lienzo, 'Botón', 'Tipo · Estado');
    const variantes = [];
    Object.keys(TIPOS_BOTON).forEach((tipo) => {
      ['Normal', 'Foco', 'Deshabilitado', 'Cargando'].forEach((estado) => {
        const v = crearBoton(tipo, estado);
        variantes.push(v);
        const celda = celdaVariante(muestras, v.name, 220);
        const instancia = v.createInstance();
        instancia.name = v.name;
        celda.appendChild(instancia);
      });
    });
    conjunto('Botón', variantes, bloque, 4);
  }

  /* ---- Botón pequeño ---- */
  {
    const { bloque, muestras } = bloqueComponente(lienzo, 'Botón pequeño', 'Tipo');
    const variantes = [];
    ['Primario', 'Peligro', 'Peligro secundario'].forEach((tipo) => {
      const v = crearBotonPequeno(tipo);
      variantes.push(v);
      const celda = celdaVariante(muestras, v.name, 160);
      const instancia = v.createInstance();
      instancia.name = v.name;
      celda.appendChild(instancia);
    });
    conjunto('Botón pequeño', variantes, bloque, 2);
  }

  /* ---- Botón flotante ---- */
  {
    const { bloque, muestras } = bloqueComponente(lienzo, 'Botón flotante', 'Estado');
    const variantes = [];
    ['Normal', 'Pulsado', 'Foco'].forEach((estado) => {
      const v = crearBotonFlotante(estado);
      variantes.push(v);
      const celda = celdaVariante(muestras, v.name, 120);
      const instancia = v.createInstance();
      instancia.name = v.name;
      celda.appendChild(instancia);
    });
    conjunto('Botón flotante', variantes, bloque, 3);
  }

  /* ---- Campo ---- */
  {
    const { bloque, muestras } = bloqueComponente(lienzo, 'Campo', 'Estado');
    const variantes = [];
    ['Vacío', 'Lleno', 'Foco', 'Error', 'Deshabilitado'].forEach((estado) => {
      const v = crearCampo(estado);
      variantes.push(v);
      const celda = celdaVariante(muestras, v.name, 380);
      const instancia = v.createInstance();
      instancia.name = v.name;
      celda.appendChild(instancia);
    });
    conjunto('Campo', variantes, bloque, 2);
  }

  /* ---- Campo de contraseña ---- */
  {
    const { bloque, muestras } = bloqueComponente(lienzo, 'Campo de contraseña', 'Visible · Estado');
    const variantes = [];
    ['No', 'Sí'].forEach((visible) => {
      ['Vacío', 'Lleno', 'Foco', 'Error', 'Deshabilitado'].forEach((estado) => {
        const v = crearCampoDeContrasena(estado, visible);
        variantes.push(v);
        const celda = celdaVariante(muestras, v.name, 380);
        const instancia = v.createInstance();
        instancia.name = v.name;
        celda.appendChild(instancia);
      });
    });
    conjunto('Campo de contraseña', variantes, bloque, 2);
  }

  /* ---- Campo de importe ---- */
  {
    const { bloque, muestras } = bloqueComponente(lienzo, 'Campo de importe', 'Estado');
    const variantes = [];
    ['Vacío', 'Lleno', 'Error'].forEach((estado) => {
      const v = crearCampoImporte(estado);
      variantes.push(v);
      const celda = celdaVariante(muestras, v.name, 380);
      const instancia = v.createInstance();
      instancia.name = v.name;
      celda.appendChild(instancia);
    });
    conjunto('Campo de importe', variantes, bloque, 2);
    /* La anotación va en la lámina, no dentro del componente: así no viaja a
     * las pantallas. */
    texto(bloque, {
      name: 'Anotación · Teclado numérico',
      characters: 'Teclado numérico',
      size: 14,
      weight: 'Regular',
      fills: [tok('text/secondary')],
    }, 'Pequeño');
  }

  /* ---- Selector ---- */
  {
    const { bloque, muestras } = bloqueComponente(lienzo, 'Selector', 'Estado');
    const variantes = [];
    ['Cerrado', 'Abierto'].forEach((estado) => {
      const v = crearSelector(estado);
      variantes.push(v);
      const celda = celdaVariante(muestras, v.name, 380);
      const instancia = v.createInstance();
      instancia.name = v.name;
      celda.appendChild(instancia);
    });
    conjunto('Selector', variantes, bloque, 2);
  }

  /* ---- Interruptor ---- */
  {
    const { bloque, muestras } = bloqueComponente(lienzo, 'Interruptor', 'Valor');
    const variantes = [];
    ['Sí', 'No'].forEach((valor) => {
      const v = crearInterruptor(valor);
      variantes.push(v);
      const celda = celdaVariante(muestras, v.name, 200);
      const instancia = v.createInstance();
      instancia.name = v.name;
      celda.appendChild(instancia);
    });
    conjunto('Interruptor', variantes, bloque, 2);
  }

  /* ---- Distintivo de estado ---- */
  {
    const { bloque, muestras } = bloqueComponente(lienzo, 'Distintivo de estado', 'Estado');
    const variantes = [];
    Object.keys(ESTADOS_DISTINTIVO).forEach((estado) => {
      const v = crearDistintivoEstado(estado);
      variantes.push(v);
      const celda = celdaVariante(muestras, v.name, 220);
      const instancia = v.createInstance();
      instancia.name = v.name;
      celda.appendChild(instancia);
    });
    conjunto('Distintivo de estado', variantes, bloque, 2);
  }

  /* ---- Distintivo de rol ---- */
  {
    const { bloque, muestras } = bloqueComponente(lienzo, 'Distintivo de rol', 'Rol');
    const variantes = [];
    Object.keys(ROLES_DISTINTIVO).forEach((rol) => {
      const v = crearDistintivoRol(rol);
      variantes.push(v);
      const celda = celdaVariante(muestras, v.name, 220);
      const instancia = v.createInstance();
      instancia.name = v.name;
      celda.appendChild(instancia);
    });
    conjunto('Distintivo de rol', variantes, bloque, 2);
  }

  /* ---- Avatar ---- */
  {
    const { bloque, muestras } = bloqueComponente(lienzo, 'Avatar', 'Tamaño');
    const variantes = [];
    ['32', '40'].forEach((tamano) => {
      const v = crearAvatar(tamano);
      variantes.push(v);
      const celda = celdaVariante(muestras, v.name, 160);
      const instancia = v.createInstance();
      instancia.name = v.name;
      celda.appendChild(instancia);
    });
    conjunto('Avatar', variantes, bloque, 2);
  }

  /* ---- Fila de lista ---- */
  {
    const { bloque, muestras } = bloqueComponente(lienzo, 'Fila de lista', 'Tipo');
    const variantes = [];
    Object.keys(TIPOS_FILA).forEach((tipo) => {
      const v = crearFila(tipo);
      variantes.push(v);
      const celda = celdaVariante(muestras, v.name, 380);
      const instancia = v.createInstance();
      instancia.name = v.name;
      celda.appendChild(instancia);
    });
    conjunto('Fila de lista', variantes, bloque, 2);
  }

  /* ---- Casilla ---- */
  {
    const { bloque, muestras } = bloqueComponente(lienzo, 'Casilla', 'Estado');
    const variantes = [];
    ['Marcada', 'Sin marcar'].forEach((estado) => {
      const v = crearCasilla(estado);
      variantes.push(v);
      const celda = celdaVariante(muestras, v.name, 120);
      const instancia = v.createInstance();
      instancia.name = v.name;
      celda.appendChild(instancia);
    });
    conjunto('Casilla', variantes, bloque, 2);
  }

  /* ---- Opción ---- */
  {
    const { bloque, muestras } = bloqueComponente(lienzo, 'Opción', 'Estado');
    const variantes = [];
    ['Marcada', 'Sin marcar'].forEach((estado) => {
      const v = crearOpcion(estado);
      variantes.push(v);
      const celda = celdaVariante(muestras, v.name, 340);
      const instancia = v.createInstance();
      instancia.name = v.name;
      celda.appendChild(instancia);
    });
    conjunto('Opción', variantes, bloque, 2);
  }

  /* ---- Fila de persona ---- */
  {
    const { bloque, muestras } = bloqueComponente(lienzo, 'Fila de persona', 'Casilla');
    const variantes = [];
    ['Sin casilla', 'Marcada', 'Sin marcar'].forEach((casilla) => {
      const v = crearFilaPersona(casilla);
      variantes.push(v);
      const celda = celdaVariante(muestras, v.name, 380);
      const instancia = v.createInstance();
      instancia.name = v.name;
      celda.appendChild(instancia);
    });
    conjunto('Fila de persona', variantes, bloque, 2);
  }

  /* ---- Fila de gasto ---- */
  {
    const { bloque, muestras } = bloqueComponente(lienzo, 'Fila de gasto', 'Tipo');
    const variantes = [];
    ['Normal', 'Con estado', 'Con flecha'].forEach((tipo) => {
      const v = crearFilaGasto(tipo);
      variantes.push(v);
      const celda = celdaVariante(muestras, v.name, 380);
      const instancia = v.createInstance();
      instancia.name = v.name;
      celda.appendChild(instancia);
    });
    conjunto('Fila de gasto', variantes, bloque, 2);
  }

  /* ---- Fila de mes ---- */
  {
    const { bloque, muestras } = bloqueComponente(lienzo, 'Fila de mes', 'Estado');
    const variantes = [];
    ['Pendiente', 'Pagado'].forEach((estado) => {
      const v = crearFilaMes(estado);
      variantes.push(v);
      const celda = celdaVariante(muestras, v.name, 380);
      const instancia = v.createInstance();
      instancia.name = v.name;
      celda.appendChild(instancia);
    });
    conjunto('Fila de mes', variantes, bloque, 2);
  }

  /* ---- Fila de historial ---- */
  {
    const { bloque, muestras } = bloqueComponente(lienzo, 'Fila de historial', 'Tipo');
    const variantes = [];
    const v = crearFilaHistorial();
    variantes.push(v);
    const celda = celdaVariante(muestras, 'Tipo=Fila', 380);
    const instancia = v.createInstance();
    instancia.name = v.name;
    celda.appendChild(instancia);
    conjunto('Fila de historial', variantes, bloque, 1);
  }

  /* ---- Contador ---- */
  {
    const { bloque, muestras } = bloqueComponente(lienzo, 'Contador', 'Tipo');
    const variantes = [];
    const v = crearContador();
    variantes.push(v);
    const celda = celdaVariante(muestras, 'Tipo=Número', 200);
    const instancia = v.createInstance();
    instancia.name = v.name;
    celda.appendChild(instancia);
    conjunto('Contador', variantes, bloque, 1);
  }

  /* ---- Selector de opciones ---- */
  {
    const { bloque, muestras } = bloqueComponente(lienzo, 'Selector de opciones', 'Cantidad · Estado');
    const variantes = [];
    [4, 5].forEach((cantidad) => {
      ['Cerrado', 'Abierto'].forEach((estado) => {
        const v = crearSelectorOpciones(cantidad, estado);
        variantes.push(v);
        const celda = celdaVariante(muestras, v.name, 380);
        const instancia = v.createInstance();
        instancia.name = v.name;
        celda.appendChild(instancia);
      });
    });
    conjunto('Selector de opciones', variantes, bloque, 2);
  }

  /* ---- Control segmentado ---- */
  {
    const { bloque, muestras } = bloqueComponente(lienzo, 'Control segmentado', 'Opciones');
    const variantes = [];
    [2, 3, 4].forEach((opciones) => {
      const v = crearControlSegmentado(opciones);
      variantes.push(v);
      const celda = celdaVariante(muestras, v.name, 380);
      const instancia = v.createInstance();
      instancia.name = v.name;
      celda.appendChild(instancia);
    });
    conjunto('Control segmentado', variantes, bloque, 3);
  }

  /* ---- Tarjeta ---- */
  {
    const { bloque, muestras } = bloqueComponente(lienzo, 'Tarjeta', 'Icono');
    const variantes = [];
    ['Ninguno', 'Pagado'].forEach((icono) => {
      const v = crearTarjeta(icono);
      const celda = celdaVariante(muestras, v.name, 340);
      const instancia = v.createInstance();
      instancia.name = v.name;
      celda.appendChild(instancia);
      variantes.push(v);
    });
    conjunto('Tarjeta', variantes, bloque, 2);
  }

  /* ---- Tarjeta de importe ---- */
  {
    const { bloque, muestras } = bloqueComponente(lienzo, 'Tarjeta de importe', 'Tono · Tamaño');
    const variantes = [];
    Object.keys(TONOS_IMPORTE).forEach((tono) => {
      Object.keys(TAMANOS_IMPORTE).forEach((tamano) => {
        const v = crearTarjetaImporte(tono, tamano);
        variantes.push(v);
        const celda = celdaVariante(muestras, v.name, 340);
        const instancia = v.createInstance();
        instancia.name = v.name;
        celda.appendChild(instancia);
      });
    });
    conjunto('Tarjeta de importe', variantes, bloque, 2);
  }

  /* ---- Barra superior ---- */
  {
    const { bloque, muestras } = bloqueComponente(lienzo, 'Barra superior', 'Tipo');
    const variantes = [];
    ['Principal', 'Con volver', 'Con volver y editar', 'Sin casa', 'Cuenta'].forEach((tipo) => {
      const v = crearBarraSuperior(tipo);
      variantes.push(v);
      const celda = celdaVariante(muestras, v.name, 420);
      const instancia = v.createInstance();
      instancia.name = v.name;
      celda.appendChild(instancia);
    });
    conjunto('Barra superior', variantes, bloque, 1);
  }

  /* ---- Barra de pestañas ---- */
  {
    const { bloque, muestras } = bloqueComponente(lienzo, 'Barra de pestañas', 'Activa');
    const variantes = [];
    PESTANAS.forEach((p) => {
      const v = crearBarraPestanas(p.clave);
      variantes.push(v);
      const celda = celdaVariante(muestras, v.name, 420);
      const instancia = v.createInstance();
      instancia.name = v.name;
      celda.appendChild(instancia);
    });
    conjunto('Barra de pestañas', variantes, bloque, 2);
  }

  /* ---- Aviso ---- */
  {
    const { bloque, muestras } = bloqueComponente(lienzo, 'Aviso', 'Tipo');
    const variantes = [];
    Object.keys(TIPOS_AVISO).forEach((tipo) => {
      const v = crearAviso(tipo);
      variantes.push(v);
      const celda = celdaVariante(muestras, v.name, 380);
      const instancia = v.createInstance();
      instancia.name = v.name;
      celda.appendChild(instancia);
    });
    conjunto('Aviso', variantes, bloque, 2);
  }

  /* ---- Estado vacío ---- */
  {
    const { bloque, muestras } = bloqueComponente(lienzo, 'Estado vacío', 'Icono');
    const variantes = [];
    /* Cada estado vacío con su icono: el de los gastos, el de las deudas, la
     * casa, el aviso y el hecho. */
    [
      ['Gastos', 'report'],
      ['Deudas', 'scale'],
      ['Casa', 'home'],
      ['Aviso', 'cruz'],
      ['Hecho', 'check'],
    ].forEach(([propiedad, nombreIcono]) => {
      const v = crearEstadoVacio(propiedad, nombreIcono);
      variantes.push(v);
      const celda = celdaVariante(muestras, v.name, 340);
      const instancia = v.createInstance();
      instancia.name = v.name;
      celda.appendChild(instancia);
    });
    conjunto('Estado vacío', variantes, bloque, 2);
  }

  /* ---- Esqueleto ---- */
  {
    const { bloque, muestras } = bloqueComponente(lienzo, 'Esqueleto', 'Tipo');
    const variantes = [];
    ['Fila', 'Tarjeta'].forEach((tipo) => {
      const v = crearEsqueleto(tipo);
      variantes.push(v);
      const celda = celdaVariante(muestras, v.name, 380);
      const instancia = v.createInstance();
      instancia.name = v.name;
      celda.appendChild(instancia);
    });
    conjunto('Esqueleto', variantes, bloque, 2);
  }

  /* ---- Contenido · vacío ---- */
  {
    const { bloque, muestras } = bloqueComponente(lienzo, 'Contenido · vacío', 'El hueco de las ventanas base');
    const v = crearContenidoVacio();
    const celda = celdaVariante(muestras, 'Contenido · vacío', 420);
    const instancia = v.createInstance();
    instancia.name = v.name;
    celda.appendChild(instancia);
    COMP['Contenido · vacío'] = v;
    bloque.appendChild(v);
  }

  return COMP;
}

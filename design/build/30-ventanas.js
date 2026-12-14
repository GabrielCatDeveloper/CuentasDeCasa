/* =============================================================================
 * CuentasDeCasa — generador del prototipo en OpenPencil
 * 30-ventanas.js — las ventanas base: el armazón de cada tipo de pantalla.
 *
 * Cada ventana es un componente con un hueco (una instancia de «Contenido · vacío»)
 * donde va el contenido de la pantalla. Una ventana puede ser la base de otra:
 * la de detalle lleva dentro una instancia de la de app, así que un cambio en la
 * base llega a todas. La de formulario monta su propio armazón (barra superior y
 * hueco) porque no lleva la barra de pestañas.
 * ========================================================================== */

/* ---------- el contrato con las pantallas ---------- */

/* El espacio grande de la escala de los fundamentos. */
const ESPACIO_8 = SPACE['space/8'];

/* La tarjeta de las ventanas: la pantalla menos el margen de los lados. */
const ANCHO_TARJETA = ANCHO_PANTALLA - ESPACIO_4 * 2;

/* Las ventanas cuyo hueco pone el contenido arriba, bajo la barra superior.
 * El acceso y el diálogo llevan su contenido donde toca (en su tarjeta). */
const VENTANAS_CON_CONTENIDO = [
  'Ventana · App',
  'Ventana · Detalle',
  'Ventana · Formulario',
];

/* Nombre de la ventana → su componente. */
const VENTANA = {};

/* Las tarjetas con hueco: la del acceso y la del diálogo. */
let TARJETA = null;
let TARJETA_DIALOGO = null;

/** La página del prototipo con ese nombre. */
function paginaPorNombre(nombre) {
  return figma.root.children.find((p) => p.name === nombre);
}

/**
 * El componente de una instancia, aunque esté dentro de otra instancia.
 *
 * `mainComponent` devuelve el nodo de origen, y ese nodo puede ser otra
 * instancia: es lo que pasa con las ventanas, que se construyen unas sobre
 * otras. Se sigue la cadena hasta llegar al componente de verdad.
 */
function componenteDe(instancia) {
  let componente = instancia.mainComponent;
  while (componente && componente.type === 'INSTANCE') componente = componente.mainComponent;
  return componente;
}

/** El nombre del componente de una instancia. */
function nombreDeComponente(instancia) {
  const componente = componenteDe(instancia);
  return componente ? componente.name : '';
}

/** La instancia de un componente, a cualquier profundidad. */
function instanciaDe(nodo, nombre) {
  return nodo.findOne((x) => x.type === 'INSTANCE' && nombreDeComponente(x) === nombre);
}

/** El hueco de una ventana: la instancia de un «Contenido · …» que lleva dentro. */
function huecoDe(nodo) {
  return nodo.findOne(
    (x) => x.type === 'INSTANCE' && /^Contenido · /.test(nombreDeComponente(x)),
  );
}

/** Los textos de un nodo con ese nombre accesible (lo que va detrás del punto). */
function textosDe(nodo, clave) {
  return nodo.findAll((x) => x.type === 'TEXT' && x.name.endsWith(' · ' + clave));
}

/** El texto de un botón: el del componente es «Botón» y aquí se cambia. */
function ponerTextoDeBoton(boton, caracteres) {
  const texto = boton.findOne((x) => x.type === 'TEXT' && x.name === 'Texto · Botón');
  if (texto) texto.characters = caracteres;
  return boton;
}

/**
 * La pestaña activa de la barra de pestañas de una pantalla.
 *
 * La ventana de la app viene con «Inicio» activa: cada pantalla cambia su
 * barra por la variante de su pestaña, para que se vea en qué pestaña está
 * quien la mira.
 *
 * @param {object} pantalla  la pantalla
 * @param {string} activa    Inicio, Gastos, Pagos o Cuenta
 */
function pestanaActivaEn(pantalla, activa) {
  const barra = instanciaDe(pantalla, 'Activa=Inicio');
  if (!barra) return null;
  barra.swapComponent(variante('Barra de pestañas', { Activa: activa }));
  return barra;
}

/* ---------- las tarjetas con hueco ---------- */

/**
 * La tarjeta con hueco: la piel de la tarjeta de D2 con una ranura.
 *
 * El componente «Tarjeta» de D2 es compartido y no se puede tocar: abrirle
 * una ranura cambiaría la página «01 · Componentes» y todas sus instancias.
 * Por eso aquí va su propia versión, con el hueco dentro.
 *
 * @param {string} nombre       el nombre del componente
 * @param {boolean} conBotones  si lleva dentro la fila de botones
 */
function crearTarjetaConHueco(nombre, conBotones) {
  const c = comp(nombre, true, ANCHO_TARJETA, null);
  c.itemSpacing = ESPACIO_2;
  relleno(c, ESPACIO_4);
  c.cornerRadius = RADIO_MD;
  c.fills = [tok('bg/surface')];
  c.strokes = [tok('border/subtle')];
  c.strokeWeight = 1;

  texto(c, {
    name: 'Texto · Título',
    characters: 'Gastos de la casa',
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

  /* La ranura: aquí entra el contenido de la pantalla. */
  const ranura = c.createSlot();
  ranura.name = 'Contenido';
  ranura.fills = [];
  ranura.layoutMode = 'VERTICAL';
  ranura.counterAxisAlignItems = 'CENTER';
  ranura.layoutSizingHorizontal = 'FILL';
  /* Vacía la ranura: sin contenido no deja un agujero de 100 px, pero en la
   * instancia crece con lo que se le echa. */
  ranura.resize(ANCHO_TARJETA - ESPACIO_4 * 2, 0);
  ranura.primaryAxisSizingMode = 'AUTO';

  /* Los botones van detrás de la ranura (después en el orden): quedan debajo
   * del contenido y, al cambiar el hueco, OpenPencil rehace lo que hay
   * dentro de la ranura, así que dentro se quedarían sin su texto. */
  if (conBotones) {
    const botones = row(c, {
      name: 'Botones · Diálogo',
      layoutMode: 'HORIZONTAL',
      itemSpacing: ESPACIO_2,
      fills: [],
    });
    botones.layoutSizingHorizontal = 'FILL';
    /* Cada botón mide lo que su texto: si los dos se repartieran el ancho, un
     * texto largo («Este y los siguientes») se saldría de su botón. */
    botones.primaryAxisAlignItems = 'SPACE_BETWEEN';

    const cancelar = variante('Botón', { Tipo: 'Fantasma', Estado: 'Normal' }).createInstance();
    cancelar.name = 'Botón · Cancelar';
    ponerTextoDeBoton(cancelar, 'Cancelar');
    botones.appendChild(cancelar);

    const confirmar = variante('Botón', { Tipo: 'Peligro', Estado: 'Normal' }).createInstance();
    confirmar.name = 'Botón · Confirmar';
    ponerTextoDeBoton(confirmar, 'Confirmar');
    botones.appendChild(confirmar);
  }

  return c;
}

/**
 * El hueco dentro de una tarjeta.
 *
 * @param {object} tarjeta  la instancia de la Tarjeta
 */
function huecoEnTarjeta(tarjeta) {
  const ranura = tarjeta.findOne((x) => x.type === 'SLOT' && x.name === 'Contenido');
  const hueco = COMP['Contenido · vacío'].createInstance();
  hueco.name = 'Contenido';
  ranura.appendChild(hueco);
  hueco.layoutSizingHorizontal = 'FILL';
  /* La tarjeta crece con su contenido: el hueco se ajusta a lo que lleva. */
  hueco.layoutSizingVertical = 'HUG';
  /* Sobre la tarjeta se ve el fondo de la tarjeta, no el del hueco. */
  hueco.fills = [];
  return hueco;
}

/**
 * El diseño que lleva el hueco.
 *
 * Al cambiar el hueco por su contenido, OpenPencil no pasa el diseño del
 * componente nuevo (cómo se apilan sus cosas) al hueco: sin esto, el contenido
 * se colocaría con el diseño del hueco viejo.
 */
function disenoDelHueco(hueco) {
  hueco.layoutMode = 'VERTICAL';
  hueco.counterAxisAlignItems = 'CENTER';
  hueco.itemSpacing = ESPACIO_3;
  relleno(hueco, ESPACIO_4);
}

/* ---------- Ventana · Acceso ---------- */

/**
 * La ventana de acceso: el logotipo arriba y el hueco en una tarjeta centrada.
 *
 * La tarjeta lleva su ancho y su margen (como la del diálogo), no el ancho
 * entero de la pantalla: si no, queda a sangre contra los bordes.
 */
function crearAcceso() {
  const acceso = comp('Ventana · Acceso', true, ANCHO_PANTALLA, 844);
  acceso.fills = [tok('bg/base')];
  acceso.counterAxisAlignItems = 'CENTER';
  acceso.paddingLeft = ESPACIO_4;
  acceso.paddingRight = ESPACIO_4;
  acceso.paddingTop = ESPACIO_8;
  acceso.paddingBottom = ESPACIO_6;
  acceso.itemSpacing = ESPACIO_6;

  texto(acceso, {
    name: 'Texto · Logotipo',
    characters: 'CuentasDeCasa',
    size: 24,
    weight: 'Bold',
    fills: [tok('text/primary')],
  }, 'Título/Pantalla');

  const tarjeta = TARJETA.createInstance();
  tarjeta.name = 'Tarjeta';
  acceso.appendChild(tarjeta);
  tarjeta.layoutSizingHorizontal = 'FILL';
  /* La tarjeta ocupa siempre el mismo sitio: llena el alto que queda bajo el
   * logotipo. Si midiera lo que mide su contenido, al pasar de «Entrar» a
   * «Crear una cuenta» la ventana bailaría. */
  tarjeta.layoutSizingVertical = 'FILL';
  /* Si algún día el contenido no cabe, se corta (y se desplaza) en vez de
   * empujar la tarjeta: el alto de la tarjeta no depende del contenido. */
  tarjeta.clipsContent = true;

  /* El título y el texto de apoyo de la tarjeta los pone el contenido de la
   * pantalla (en el acceso, el título es «Entrar» o «Crear una cuenta»). */
  textosDe(tarjeta, 'Título').forEach((t) => {
    t.visible = false;
  });
  textosDe(tarjeta, 'Apoyo').forEach((t) => {
    t.visible = false;
  });

  huecoEnTarjeta(tarjeta);
  return acceso;
}

/* ---------- Ventana · App ---------- */

/** La ventana de la app: barra superior, el hueco en medio y las pestañas abajo. */
function crearApp() {
  const app = comp('Ventana · App', true, ANCHO_PANTALLA, 844);
  app.fills = [tok('bg/base')];
  app.itemSpacing = 0;

  const barra = variante('Barra superior', { Tipo: 'Principal' }).createInstance();
  barra.name = 'Barra superior';
  app.appendChild(barra);

  const hueco = COMP['Contenido · vacío'].createInstance();
  hueco.name = 'Contenido';
  app.appendChild(hueco);
  hueco.layoutSizingHorizontal = 'FILL';
  /* El hueco crece: ocupa lo que queda entre las dos barras. */
  hueco.layoutSizingVertical = 'FILL';
  disenoDelHueco(hueco);

  const pestanas = variante('Barra de pestañas', { Activa: 'Inicio' }).createInstance();
  pestanas.name = 'Barra de pestañas';
  app.appendChild(pestanas);

  return app;
}

/* ---------- Ventana · Detalle ---------- */

/**
 * La ventana de detalle: la de la app con la barra superior cambiada a
 * «Con volver» y su título.
 *
 * Lleva dentro una instancia de la ventana de la app (no una copia), así que
 * un cambio en la barra de pestañas se ve aquí.
 */
function crearDetalle() {
  const detalle = comp('Ventana · Detalle', true, ANCHO_PANTALLA, 844);
  detalle.fills = [tok('bg/base')];

  const app = VENTANA['Ventana · App'].createInstance();
  app.name = 'Ventana · App';
  detalle.appendChild(app);

  const barra = instanciaDe(app, 'Tipo=Principal');
  if (barra) barra.swapComponent(variante('Barra superior', { Tipo: 'Con volver' }));

  return detalle;
}

/* ---------- Ventana · Formulario ---------- */

/* El alto de la barra de acciones: la franja fija al pie de la ventana. */
const ALTO_BARRA_ACCIONES = 72;

/** Lo que tiene que dejar libre abajo el contenido de un formulario: la barra de acciones y aire. */
const MARGEN_FORMULARIO = ALTO_BARRA_ACCIONES + ESPACIO_4; // 88

/**
 * La ventana de formulario: la barra superior con volver, el hueco y una barra
 * de acciones fija abajo del todo, para cancelar o guardar.
 *
 * El formulario monta su propio armazón (barra superior + hueco) en vez de
 * apoyarse en la ventana de detalle: la de detalle es una instancia de la de la
 * app, y dentro de una instancia no se pueden quitar capas, así que la barra de
 * pestañas que trae la app no se le puede quitar. Montando el armazón aquí, la
 * ventana de la app y la de detalle no se tocan.
 *
 * La barra de acciones va fijada (no en el flujo) porque tiene que quedarse
 * abajo del todo aunque el contenido sea largo.
 */
function crearFormulario() {
  const formulario = comp('Ventana · Formulario', true, ANCHO_PANTALLA, 844);
  formulario.fills = [tok('bg/base')];

  const barra = variante('Barra superior', { Tipo: 'Con volver' }).createInstance();
  barra.name = 'Barra superior';
  formulario.appendChild(barra);

  const hueco = COMP['Contenido · vacío'].createInstance();
  hueco.name = 'Contenido';
  formulario.appendChild(hueco);
  hueco.layoutSizingHorizontal = 'FILL';
  /* El hueco crece: ocupa lo que queda bajo la barra superior, hasta el borde
   * de abajo (aquí no hay barra de pestañas). */
  hueco.layoutSizingVertical = 'FILL';
  disenoDelHueco(hueco);

  const acciones = frame(formulario, {
    name: 'Barra de acciones',
    layoutMode: 'HORIZONTAL',
    itemSpacing: ESPACIO_2,
    paddingLeft: ESPACIO_4,
    paddingRight: ESPACIO_4,
    paddingTop: ESPACIO_3,
    paddingBottom: ESPACIO_4,
    width: ANCHO_PANTALLA,
    height: ALTO_BARRA_ACCIONES,
    fills: [tok('bg/surface')],
    strokes: [tok('border/subtle')],
    strokeWeight: 1,
    strokeTopWeight: 1,
    strokeBottomWeight: 0,
    strokeLeftWeight: 0,
    strokeRightWeight: 0,
  });
  acciones.layoutPositioning = 'ABSOLUTE';
  acciones.x = 0;
  /* Pegada al borde de abajo: sin pestañas debajo, la barra de acciones es lo
   * último de la ventana. */
  acciones.y = 844 - ALTO_BARRA_ACCIONES;

  const cancelar = variante('Botón', { Tipo: 'Secundario', Estado: 'Normal' }).createInstance();
  cancelar.name = 'Botón · Cancelar';
  ponerTextoDeBoton(cancelar, 'Cancelar');
  acciones.appendChild(cancelar);
  cancelar.layoutSizingHorizontal = 'FILL';

  const guardar = variante('Botón', { Tipo: 'Primario', Estado: 'Normal' }).createInstance();
  guardar.name = 'Botón · Guardar';
  ponerTextoDeBoton(guardar, 'Guardar');
  acciones.appendChild(guardar);
  guardar.layoutSizingHorizontal = 'FILL';

  return formulario;
}

/* ---------- Diálogo · Confirmar ---------- */

/**
 * El diálogo de confirmar: la pantalla de la app detrás, un velo encima y, sobre
 * el velo, una tarjeta con el título, el texto, el hueco y los botones.
 *
 * Los botones van dentro de la tarjeta (después de la ranura): así el
 * diálogo cumple lo que dice el contrato y, al cambiar el hueco de la
 * pantalla, no se quedan sin su texto.
 */
function crearDialogo() {
  const dialogo = comp('Diálogo · Confirmar', true, ANCHO_PANTALLA, 844);
  dialogo.fills = [];
  dialogo.counterAxisAlignItems = 'CENTER';
  dialogo.primaryAxisAlignItems = 'CENTER';
  dialogo.paddingLeft = ESPACIO_4;
  dialogo.paddingRight = ESPACIO_4;
  dialogo.itemSpacing = ESPACIO_3;

  /* La pantalla de la que sale el diálogo: sin ella detrás, el diálogo flota
   * sobre un fondo liso y no se sabe de dónde sale. Va en posición absoluta,
   * igual que el velo, para que el velo la tape del todo y la tarjeta siga
   * centrada en la ventana. */
  const app = VENTANA['Ventana · App'].createInstance();
  app.name = 'Ventana · App';
  dialogo.appendChild(app);
  app.layoutPositioning = 'ABSOLUTE';
  app.x = 0;
  app.y = 0;
  app.layoutSizingHorizontal = 'FIXED';
  app.layoutSizingVertical = 'FIXED';
  app.resize(ANCHO_PANTALLA, 844);

  /* El hueco de la app que va detrás no puede ser una instancia de
   * «Contenido · …»: el diálogo solo puede tener un hueco, el de su tarjeta,
   * que es donde va lo que dice el diálogo. Con el de la app, la comprobación
   * de la estructura ve dos huecos y `pantalla()` cambia el primero que
   * encuentra: el mensaje del diálogo se iría detrás y la tarjeta se quedaría
   * vacía. Dentro de una instancia no se puede quitar el hueco, así que se
   * cambia por un esqueleto de carga: la app de detrás sigue con su barra
   * superior y sus pestañas, y el diálogo pone su contenido en la tarjeta. */
  const huecoApp = instanciaDe(app, 'Contenido · vacío');
  if (huecoApp) {
    const ancho = huecoApp.layoutSizingHorizontal;
    const alto = huecoApp.layoutSizingVertical;
    huecoApp.swapComponent(variante('Esqueleto', { Tipo: 'Tarjeta' }));
    /* El intercambio cambia el componente y con él su tamaño: se deja como
     * estaba, para que siga ocupando lo que queda entre las dos barras. */
    huecoApp.layoutSizingHorizontal = ancho;
    huecoApp.layoutSizingVertical = alto;
  }

  /* El velo tapa la pantalla que hay detrás. La transparencia la trae la
   * pintura del token (distinta en claro y en oscuro), no el nodo. */
  const velo = frame(dialogo, {
    name: 'Velo',
    width: ANCHO_PANTALLA,
    height: 844,
    fills: [tok('overlay/scrim')],
  });
  velo.layoutPositioning = 'ABSOLUTE';
  velo.x = 0;
  velo.y = 0;

  const tarjeta = TARJETA_DIALOGO.createInstance();
  tarjeta.name = 'Tarjeta';
  dialogo.appendChild(tarjeta);
  tarjeta.layoutSizingHorizontal = 'FILL';

  huecoEnTarjeta(tarjeta);

  return dialogo;
}

/* ---------- Contenido · Muestra ---------- */

/**
 * El contenido de ejemplo, para ver que el hueco de las ventanas se cambia.
 *
 * Es el total de la casa y un distintivo de estado: los textos son los del
 * componente. Ocupa 320 px, que es lo que cabe en la tarjeta de las ventanas.
 */
function crearContenidoMuestra() {
  const contenido = comp('Contenido · Muestra', true, ANCHO_CARD, null);
  contenido.fills = [];
  contenido.counterAxisAlignItems = 'CENTER';
  contenido.itemSpacing = ESPACIO_3;
  contenido.paddingTop = ESPACIO_4;
  contenido.paddingBottom = ESPACIO_4;

  const total = variante('Tarjeta de importe', { Tono: 'Neutro', Tamaño: 'Normal' }).createInstance();
  total.name = 'Tarjeta · Total';
  contenido.appendChild(total);

  const estado = variante('Distintivo de estado', { Estado: 'Pagado' }).createInstance();
  estado.name = 'Distintivo · Estado';
  contenido.appendChild(estado);

  return contenido;
}

/* ---------- buildVentanas ---------- */

/**
 * Crea las ventanas base en `page` y devuelve el mapa nombre → componente.
 *
 * También crea el contenido de ejemplo y las pantallas de muestra, que son las
 * que enseñan que el hueco de cada ventana se cambia.
 */
function buildVentanas(page) {
  figma.currentPage = page;

  /* La tarjeta con hueco, en su propio bloque como los componentes de D2. */
  const bloque = stack(page, {
    name: 'Bloque · Tarjeta',
    layoutMode: 'VERTICAL',
    itemSpacing: ESPACIO_6,
    padding: ESPACIO_6,
    width: ANCHO_TARJETA + ESPACIO_6 * 2,
    cornerRadius: RADIO_LG,
    fills: [tok('bg/surface')],
    strokes: [tok('border/subtle')],
    strokeWeight: 1,
  });
  bloque.x = 0;
  bloque.y = 920;

  TARJETA = crearTarjetaConHueco('Tarjeta · Contenido', false);
  bloque.appendChild(TARJETA);
  /* La del diálogo es otra: lleva los botones dentro de la tarjeta. */
  TARJETA_DIALOGO = crearTarjetaConHueco('Tarjeta · Diálogo', true);
  bloque.appendChild(TARJETA_DIALOGO);

  VENTANA['Ventana · Acceso'] = crearAcceso();
  VENTANA['Ventana · App'] = crearApp();
  VENTANA['Ventana · Detalle'] = crearDetalle();
  VENTANA['Ventana · Formulario'] = crearFormulario();
  VENTANA['Diálogo · Confirmar'] = crearDialogo();

  /* Las ventanas, una al lado de otra, para verlas juntas. */
  let x = 0;
  Object.keys(VENTANA).forEach((nombre) => {
    const ventana = VENTANA[nombre];
    ventana.x = x;
    ventana.y = 0;
    x += ANCHO_PANTALLA + ESPACIO_8;
  });

  /* El contenido de ejemplo, en su propia página. */
  const paginaContenidos = paginaPorNombre('04 · Contenidos');
  figma.currentPage = paginaContenidos;
  const contenido = crearContenidoMuestra();
  contenido.x = 0;
  contenido.y = 0;

  /* Las pantallas de muestra, una por ventana. */
  const paginaPantallas = paginaPorNombre('03 · Pantallas');
  const muestras = [
    ['Ventana · Acceso', 'Muestra de Ventana · Acceso', {}],
    ['Ventana · App', 'Muestra de Ventana · App', {}],
    ['Ventana · Detalle', 'Muestra de Ventana · Detalle', { 'Título': 'Gastos' }],
    ['Ventana · Formulario', 'Muestra de Ventana · Formulario', { 'Título': 'Nuevo gasto' }],
    [
      'Diálogo · Confirmar',
      'Muestra de Diálogo · Confirmar',
      { 'Título': '¿Borrar «Arena de los gatos»?' },
    ],
  ];

  let xPantalla = 0;
  muestras.forEach(([ventana, nombre, textos]) => {
    /* Las muestras se quedan como estaban: su contenido sigue centrado (las
     * ventanas base no cambian, y con ellas las muestras). */
    const instancia = pantalla(paginaPantallas, ventana, nombre, contenido, textos, {
      centrado: true,
    });
    instancia.x = xPantalla;
    instancia.y = 0;
    xPantalla += ANCHO_PANTALLA + ESPACIO_8;
  });

  figma.currentPage = page;
  return VENTANA;
}

/* ---------- pantalla ---------- */

/**
 * Una pantalla: una instancia de la ventana con el hueco cambiado por el
 * contenido y los textos de la ventana cambiados.
 *
 * @param {object} page       la página donde se crea la pantalla
 * @param {string} ventana    el nombre de la ventana base
 * @param {string} nombre     el nombre de la pantalla
 * @param {object} contenido  el componente «Contenido · …» que va en el hueco
 * @param {object} textos     nombre accesible → texto (p. ej. { 'Título': 'Gastos' })
 * @param {object} opciones   { pestana, centrado }
 * @returns {object}          la instancia de la pantalla
 */
function pantalla(page, ventana, nombre, contenido, textos, opciones) {
  const op = opciones || {};
  figma.currentPage = page;

  const instancia = VENTANA[ventana].createInstance();
  instancia.name = 'Pantalla · ' + nombre;
  page.appendChild(instancia);

  /* El hueco de la ventana se cambia por el contenido de la pantalla. */
  const hueco = huecoDe(instancia);
  if (hueco) {
    const ancho = hueco.layoutSizingHorizontal;
    const alto = hueco.layoutSizingVertical;
    /* El contenido de un formulario deja libre abajo la barra de acciones: la
     * barra va fija sobre las pestañas y taparía el final de un contenido
     * largo. Se cambia el componente de contenido (es propio de la pantalla),
     * no la instancia. */
    if (ventana === 'Ventana · Formulario') {
      contenido.paddingBottom = Math.max(contenido.paddingBottom, MARGEN_FORMULARIO);
    }
    hueco.swapComponent(contenido);
    /* El intercambio cambia el componente y con él su tamaño: se deja como
     * estaba, para que el hueco siga ocupando lo que le toca. */
    hueco.layoutSizingHorizontal = ancho;
    hueco.layoutSizingVertical = alto;
    /* El contenido empieza arriba, justo bajo la barra superior.
     *
     * Al cambiar el hueco, OpenPencil no pasa el diseño del componente nuevo
     * al hueco: se queda con el del hueco viejo, que estaba centrado en
     * vertical, y por eso las pantallas cortas salían a media pantalla. Los
     * estados vacíos sí van centrados (`centrado: true`).
     *
     * OpenPencil solo guarda como cambio lo que de verdad cambia: por eso
     * primero se pone el valor contrario y luego el bueno. Si no, el cambio
     * no se guardaría y al recargar el hueco volvería a quedar centrado. */
    if (VENTANAS_CON_CONTENIDO.includes(ventana)) {
      const alineacion = op.centrado ? 'CENTER' : 'MIN';
      hueco.primaryAxisAlignItems = alineacion === 'MIN' ? 'CENTER' : 'MIN';
      hueco.primaryAxisAlignItems = alineacion;
    }
  }

  /* La pestaña que va activa: la ventana de la app trae «Inicio». */
  if (op.pestana) pestanaActivaEn(instancia, op.pestana);

  /* Los textos de la ventana (el título de la barra, el de la tarjeta…). Los
   * del contenido no se tocan: esos son del contenido. */
  const delContenido = new Set();
  if (hueco) hueco.findAll(() => true).forEach((nodo) => delContenido.add(nodo.id));
  Object.keys(textos || {}).forEach((clave) => {
    textosDe(instancia, clave).forEach((nodo) => {
      if (!delContenido.has(nodo.id)) nodo.characters = textos[clave];
    });
  });

  return instancia;
}

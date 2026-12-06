/* =============================================================================
 * CuentasDeCasa — generador del prototipo en OpenPencil
 * 42-lista-de-gastos.js — «Te han añadido» y la lista de gastos: la pantalla
 * con el aviso de que te han añadido a una casa, la lista de los gastos de la
 * casa y esa misma lista cuando todavía no hay ningún gasto.
 *
 * Las tres pantallas son instancias de «Ventana · App» con el hueco cambiado
 * por su propio componente «Contenido · …» (página «04 · Contenidos»), hecho
 * solo de instancias de los componentes de D2 y de los de D6.1.
 * ========================================================================== */

/* ---------- ayudantes ---------- */

/**
 * Una fila de gasto: una instancia del conjunto «Fila de gasto» con el
 * nombre del gasto, cada cuánto se paga y su importe.
 *
 * @param {object} padre    donde va la fila
 * @param {string} nombre   el nombre de la capa
 * @param {string} tipo     Normal o Con estado
 * @param {string} titulo   el nombre del gasto
 * @param {string} detalle  cada cuánto se paga
 * @param {string} importe  el importe, con el formato del núcleo
 */
function filaDeGastoEn(padre, nombre, tipo, titulo, detalle, importe) {
  const fila = variante('Fila de gasto', { Tipo: tipo }).createInstance();
  fila.name = nombre;
  padre.appendChild(fila);
  const t = fila.findOne((x) => x.type === 'TEXT' && x.name === 'Texto · Título');
  if (t) t.characters = titulo;
  const d = fila.findOne((x) => x.type === 'TEXT' && x.name === 'Texto · Detalle');
  if (d) d.characters = detalle;
  const i = fila.findOne((x) => x.type === 'TEXT' && x.name === 'Texto · Importe');
  if (i) i.characters = importe;
  return fila;
}

/**
 * Lo que dice el distintivo de estado de una fila de gasto.
 *
 * La variante «Con estado» del conjunto «Fila de gasto» ya trae el
 * distintivo de «Pendiente»: aquí solo se cambia lo que dice, porque lo que
 * dice es lo que explica por qué el gasto aún no está aceptado.
 *
 * @param {object} fila  la fila de gasto
 * @param {string} texto  lo que dice el distintivo
 */
function textoDelDistintivoEn(fila, texto) {
  const distintivo = fila.findOne(
    (x) => x.type === 'INSTANCE' && x.name === 'Distintivo · Estado',
  );
  if (!distintivo) return null;
  const t = distintivo.findOne((x) => x.type === 'TEXT' && x.name === 'Texto · Pendiente');
  if (t) t.characters = texto;
  return distintivo;
}

/**
 * El selector del tipo de gasto: el conjunto «Selector de opciones» con sus
 * cuatro opciones, abierto.
 *
 * Los segmentos se llaman por su número («Segmento · 1»…) porque su texto
 * cambia en cada pantalla: aquí solo se cambia lo que dice cada uno, no el
 * nombre de su capa.
 *
 * @param {object} padre   donde va el selector
 * @param {string} nombre  el nombre de la capa
 */
function selectorDeGastosEn(padre, nombre) {
  const selector = variante('Selector de opciones', { Cantidad: '4', Estado: 'Abierto' })
    .createInstance();
  selector.name = nombre;
  padre.appendChild(selector);
  selector.layoutSizingHorizontal = 'FILL';

  /* La opción de arriba es la elegida. */
  const elegida = selector.findOne((x) => x.type === 'TEXT' && x.name === 'Texto · Opción');
  if (elegida) elegida.characters = 'Todos';

  /* Y abajo, los cuatro segmentos del desplegable. */
  const opciones = ['Todos', 'Fijos', 'Variables', 'Puntuales'];
  opciones.forEach((opcion, i) => {
    const texto = selector.findOne((x) => x.type === 'TEXT' && x.name === 'Texto · ' + (i + 1));
    if (texto) texto.characters = opcion;
  });

  return selector;
}

/**
 * La pestaña activa de la barra de pestañas de una pantalla.
 *
 * La ventana de la app viene con «Inicio» activa: las pantallas de gastos
 * cambian su barra por la variante «Gastos», para que se vea en qué pestaña
 * está quien la mira.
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

/* ---------- los contenidos ---------- */

/** «Te han añadido»: el aviso y la casa en la que te han añadido. */
function contenidoTeHanAnadido() {
  return contenido('Contenido · Te han añadido', ANCHO_FORMULARIO, (c) => {
    /* El aviso va arriba: es lo que alguien acaba de hacer por ti. */
    avisoEn(c, 'Aviso · Éxito', 'Éxito', 'Ana te ha añadido a «Piso Gràcia».');
    /* La lista es solo esa casa: la de la que te han añadido. */
    const casa = filaEn(c, 'Fila · Piso Gràcia', 'Con distintivo', 'Piso Gràcia', '3 personas');
    inicialesEn(casa, 'P');
    distintivoDeRolEn(casa, 'Miembro');
  });
}

/** «Gastos»: el filtro por tipo y los gastos de la casa. */
function contenidoGastos() {
  return contenido('Contenido · Gastos', ANCHO_FORMULARIO, (c) => {
    selectorDeGastosEn(c, 'Selector · Tipo de gasto');
    filaDeGastoEn(c, 'Fila · IBI', 'Normal', 'IBI', 'Cada año', '600,00 €');
    filaDeGastoEn(c, 'Fila · Luz', 'Normal', 'Luz', 'Cada mes · entre 60,00 y 90,00 €', '90,00 €');
    /* El gasto ya cuenta, pero Bea todavía no lo ha aceptado: por eso lleva
     * el distintivo de pendiente. */
    const netflix = filaDeGastoEn(
      c,
      'Fila · Netflix',
      'Con estado',
      'Netflix',
      'Cada mes',
      '12,99 €',
    );
    textoDelDistintivoEn(netflix, 'Bea tiene que aceptarlo');
    filaDeGastoEn(c, 'Fila · Pintura del salón', 'Normal', 'Pintura del salón', 'Una vez', '180,00 €');
    botonEn(c, 'Botón · Nuevo gasto', 'Primario', 'Nuevo gasto').layoutSizingHorizontal = 'FILL';
  });
}

/** «Sin gastos»: la lista vacía, con el motivo y el botón de añadir uno. */
function contenidoSinGastos() {
  return contenido('Contenido · Sin gastos', ANCHO_FORMULARIO, (c) => {
    const vacio = COMP['Estado vacío'].createInstance();
    vacio.name = 'Estado vacío · Sin gastos';
    c.appendChild(vacio);
    vacio.layoutSizingHorizontal = 'FILL';
    const titulo = vacio.findOne((x) => x.type === 'TEXT' && x.name === 'Texto · Título');
    if (titulo) titulo.characters = 'Aún no hay gastos';
    const texto = vacio.findOne((x) => x.type === 'TEXT' && x.name === 'Texto · Texto');
    if (texto) texto.characters = 'Añade los gastos de la casa para repartirlos.';
    const boton = vacio.findOne((x) => x.name === 'Botón · Estado vacío');
    if (boton) ponerTextoDeBoton(boton, 'Nuevo gasto');
  });
}

/* ---------- buildListaDeGastos ---------- */

/**
 * Crea los contenidos y las pantallas de «Te han añadido» y de la lista de
 * gastos.
 *
 * @param {object} page  la página «03 · Pantallas»
 */
function buildListaDeGastos(page) {
  const paginaContenidos = paginaPorNombre('04 · Contenidos');
  figma.currentPage = paginaContenidos;

  /* Cada pantalla, su ventana, su contenido y la pestaña que va activa. */
  const pantallas = [
    ['Ventana · App', 'Te han añadido', contenidoTeHanAnadido, 'Inicio'],
    ['Ventana · App', 'Gastos', contenidoGastos, 'Gastos'],
    ['Ventana · App', 'Sin gastos', contenidoSinGastos, 'Gastos'],
  ];

  /* Los contenidos van debajo de los que ya hay en la página. */
  let y = 0;
  paginaContenidos.children.forEach((nodo) => {
    y = Math.max(y, nodo.y + nodo.height);
  });
  y += ESPACIO_8;

  const contenidos = pantallas.map(([ventana, nombre, fabrica, activa]) => {
    const pieza = fabrica();
    pieza.x = 0;
    pieza.y = y;
    y += pieza.height + ESPACIO_8;
    return [ventana, nombre, pieza, activa];
  });

  /* Las pantallas, a la derecha de las que ya hay. */
  figma.currentPage = page;
  let x = 0;
  page.children.forEach((nodo) => {
    x = Math.max(x, nodo.x + nodo.width);
  });
  x += ESPACIO_8;

  contenidos.forEach(([ventana, nombre, pieza, activa]) => {
    const instancia = pantalla(page, ventana, nombre, pieza, {});
    instancia.x = x;
    instancia.y = 0;
    x += ANCHO_PANTALLA + ESPACIO_8;
    /* La barra de pestañas dice en qué pestaña está la pantalla. */
    pestanaActivaEn(instancia, activa);
  });
}

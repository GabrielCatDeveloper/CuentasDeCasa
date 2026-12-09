/* =============================================================================
 * CuentasDeCasa — generador del prototipo en OpenPencil
 * 95-recorridos.js — las pantallas agrupadas por recorrido.
 *
 * Cada recorrido de `design/flujos.json` es una sección de la página «03 · Pantallas»:
 * sus pasos de izquierda a derecha y, debajo de cada pantalla, el texto del paso.
 * Una pantalla que sale en varios recorridos se copia: la primera vez se mueve la
 * original y las siguientes son una copia suya con el mismo nombre.
 *
 * Los recorridos que llevan «descartado» (lo que se ha dejado fuera de momento)
 * no se enseñan: van a su propia página, «05 · Descartado».
 * ========================================================================== */

/* El aire del tablero: entre columnas y entre secciones. No es la app, es la página
 * donde se ven las pantallas una al lado de otra. */
const HUECO_COLUMNAS = 80;
const HUECO_SECCIONES = 200;

/* El prefijo de las pantallas de la página («Pantalla · …»). */
const PREFIJO_PANTALLA = 'Pantalla · ';

/**
 * Coloca las pantallas de `page` en una sección por recorrido, en su orden.
 *
 * @param {object} page      la página donde se colocan las secciones
 * @param {object[]} flujos  los recorridos de esa página
 * @param {number} yInicial  dónde empieza la primera sección
 * @returns {object}          { secciones: number, sinRecorrido: string[] }
 */
function colocarRecorridos(page, flujos, yInicial) {
  figma.currentPage = page;

  /* Las pantallas de la página, por el nombre con el que las llama el recorrido. */
  const originales = new Map();
  page.children.forEach((nodo) => {
    if (nodo.type !== 'INSTANCE') return;
    if (!nodo.name.startsWith(PREFIJO_PANTALLA)) return;
    originales.set(nodo.name.slice(PREFIJO_PANTALLA.length), nodo);
  });

  /* Las que ya han salido: la segunda vez, una copia. */
  const salidas = new Set();
  let secciones = 0;
  let y = yInicial;

  flujos.forEach((flujo) => {
    /* Los pasos cuya pantalla existe: los que no, se saltan (son de tareas futuras). */
    const pasos = flujo.pasos.filter((paso) => originales.has(paso.pantalla));
    if (!pasos.length) return;

    const seccion = section(page, { name: flujo.titulo, x: 0, y });

    let x = 0;
    let alto = 0;
    pasos.forEach((paso, indice) => {
      const original = originales.get(paso.pantalla);
      /* La primera vez la pantalla se mueve; las siguientes son una copia suya. */
      const pantalla = salidas.has(paso.pantalla) ? original.clone() : original;
      salidas.add(paso.pantalla);

      /* La columna del paso: la pantalla y, debajo, el texto del paso. */
      const columna = frame(seccion, {
        name: 'Paso · ' + (indice + 1),
        layoutMode: 'VERTICAL',
        itemSpacing: ESPACIO_6,
        counterAxisSizingMode: 'FIXED',
        width: ANCHO_PANTALLA,
        fills: [],
      });
      columna.x = x;
      columna.y = 0;
      columna.appendChild(pantalla);
      pantalla.layoutSizingHorizontal = 'FIXED';
      pantalla.layoutSizingVertical = 'FIXED';

      texto(columna, {
        name: 'Texto · Paso',
        characters: indice + 1 + '. ' + paso.accion,
        size: 14,
        weight: 'Regular',
        fills: [tok('text/secondary')],
        width: ANCHO_PANTALLA,
      }, 'Pequeño');

      x += ANCHO_PANTALLA + HUECO_COLUMNAS;
      alto = Math.max(alto, columna.height);
    });

    /* La sección se ajusta a lo que lleva dentro. */
    seccion.resize(x - HUECO_COLUMNAS, alto);
    y += alto + HUECO_SECCIONES;
    secciones += 1;
  });

  /* Las pantallas que no salen en ningún recorrido: su propia sección, al final. */
  const sueltas = [];
  originales.forEach((nodo, nombre) => {
    if (!salidas.has(nombre)) sueltas.push(nombre);
  });

  if (sueltas.length) {
    const seccion = section(page, { name: 'Sin recorrido', x: 0, y });
    let x = 0;
    let alto = 0;
    sueltas.forEach((nombre) => {
      const nodo = originales.get(nombre);
      seccion.appendChild(nodo);
      nodo.x = x;
      nodo.y = 0;
      nodo.layoutSizingHorizontal = 'FIXED';
      nodo.layoutSizingVertical = 'FIXED';
      x += ANCHO_PANTALLA + HUECO_COLUMNAS;
      alto = Math.max(alto, nodo.height);
    });
    seccion.resize(x - HUECO_COLUMNAS, alto);
    secciones += 1;
  }

  return { secciones, sinRecorrido: sueltas };
}

/**
 * El borde inferior de lo que ya hay en la página: el texto de la página y los
 * contenidos. La sección de los descartados va debajo, para que nada se solape.
 * Las pantallas no cuentan: son las que van dentro de la sección.
 *
 * @param {object} page  la página «05 · Descartado»
 * @returns {number}      el borde inferior
 */
function bordeDeLaPagina(page) {
  let y = 0;
  page.children.forEach((nodo) => {
    if (nodo.type === 'INSTANCE' && nodo.name.startsWith(PREFIJO_PANTALLA)) return;
    y = Math.max(y, nodo.y + nodo.height);
  });
  return y;
}

/**
 * Coloca las pantallas de los recorridos en sus secciones: los normales en la
 * página «03 · Pantallas» y los descartados en la página «05 · Descartado».
 *
 * @param {object} page        la página «03 · Pantallas»
 * @param {object} descartado  la página «05 · Descartado»
 * @returns {object}            { secciones: number, sinRecorrido: string[] }
 */
function ordenarPorRecorridos(page, descartado) {
  /* Los recorridos con «descartado» son los que se han dejado fuera de momento:
   * van a su propia página y no salen en «03 · Pantallas». */
  const normales = FLUJOS.filter((flujo) => !flujo.descartado);
  const descartados = FLUJOS.filter((flujo) => flujo.descartado);

  const enPantallas = colocarRecorridos(page, normales, 0);
  const enDescartado = colocarRecorridos(
    descartado,
    descartados,
    bordeDeLaPagina(descartado) + ESPACIO_8,
  );

  return {
    secciones: enPantallas.secciones + enDescartado.secciones,
    sinRecorrido: enPantallas.sinRecorrido.concat(enDescartado.sinRecorrido),
  };
}

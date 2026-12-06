/* =============================================================================
 * CuentasDeCasa — generador del prototipo en OpenPencil
 * 60-historial.js — la pantalla del historial de la casa: lo que ha pasado,
 * agrupado por día.
 *
 * La pantalla es una instancia de «Ventana · Detalle» con el hueco cambiado por
 * su propio componente «Contenido · Historial» (página «04 · Contenidos»),
 * hecho solo de instancias de los componentes de D2 y de D10.1.
 * ========================================================================== */

/* ---------- los contenidos ---------- */

/**
 * «Historial»: lo que ha pasado en la casa, agrupado por día.
 *
 * Cada día es un grupo con su título («Hoy», «Ayer», «3 de diciembre») y las
 * filas de ese día: así se ve de un vistazo qué pasó cada día, y las filas de
 * un día no se mezclan con las de otro.
 *
 * Al final va un esqueleto de fila: es lo que se ve mientras se cargan más
 * sucesos, así que no lleva ningún texto (solo las barras grises).
 *
 * @returns {object} el componente «Contenido · Historial»
 */
function contenidoHistorial() {
  return contenido('Contenido · Historial', ANCHO_FORMULARIO, (c) => {
    /* Los días, cada uno en su grupo. */
    const dias = stack(c, {
      name: 'Días · Historial',
      layoutMode: 'VERTICAL',
      itemSpacing: ESPACIO_6,
      width: ANCHO_FORMULARIO,
      fills: [],
    });
    dias.counterAxisSizingMode = 'FIXED';
    dias.primaryAxisSizingMode = 'AUTO';

    /* Los tres días y sus filas, en el orden en que los da la épica. */
    const grupos = [
      [
        'Hoy',
        [
          ['Fila de historial · Ana confirmó', 'Ana confirmó 50,00 € de Carlos', '10:58'],
          ['Fila de historial · Carlos puso', 'Carlos puso 50,00 € en el bote', '10:42'],
        ],
      ],
      [
        'Ayer',
        [
          [
            'Fila de historial · Se generaron los cargos',
            'Se generaron los cargos de diciembre de 2026',
            '00:00',
          ],
        ],
      ],
      [
        '3 de diciembre',
        [
          [
            'Fila de historial · Bea añadió el gasto',
            'Bea añadió el gasto «Arena de los gatos»',
            '18:20',
          ],
        ],
      ],
    ];

    grupos.forEach(([dia, filas]) => {
      const grupo = stack(dias, {
        name: 'Día · ' + dia,
        layoutMode: 'VERTICAL',
        itemSpacing: ESPACIO_3,
        width: ANCHO_FORMULARIO,
        fills: [],
      });
      grupo.counterAxisSizingMode = 'FIXED';
      grupo.primaryAxisSizingMode = 'AUTO';

      /* El título del día va antes de sus filas: es lo que las agrupa. */
      parrafo(grupo, 'Texto · Día', dia, 'Título/Sección', {
        width: ANCHO_FORMULARIO,
      });

      filas.forEach(([nombre, suceso, hora]) => {
        const fila = variante('Fila de historial', { Tipo: 'Fila' }).createInstance();
        fila.name = nombre;
        grupo.appendChild(fila);
        /* La fila ocupa el ancho del hueco: el suceso se estira (y baja de
         * línea si es largo) y la hora se queda a su derecha. */
        fila.layoutSizingHorizontal = 'FILL';
        const textoSuceso = fila.findOne((x) => x.name === 'Texto · Suceso');
        if (textoSuceso) textoSuceso.characters = suceso;
        const textoHora = fila.findOne((x) => x.name === 'Texto · Hora');
        if (textoHora) textoHora.characters = hora;
      });
    });

    /* El esqueleto de «cargando más»: sin texto, solo las barras grises. */
    const esqueleto = variante('Esqueleto', { Tipo: 'Fila' }).createInstance();
    esqueleto.name = 'Esqueleto · Cargando más';
    c.appendChild(esqueleto);
    esqueleto.layoutSizingHorizontal = 'FILL';
  });
}

/* ---------- buildHistorial ---------- */

/**
 * Crea el contenido y la pantalla del historial de la casa: lo que ha pasado,
 * agrupado por día.
 *
 * @param {object} page  la página «03 · Pantallas»
 */
function buildHistorial(page) {
  const paginaContenidos = paginaPorNombre('04 · Contenidos');
  figma.currentPage = paginaContenidos;

  /* El contenido, al final de los que ya hay en la página. */
  let y = 0;
  paginaContenidos.children.forEach((nodo) => {
    y = Math.max(y, nodo.y + nodo.height);
  });
  y += ESPACIO_8;

  const pieza = contenidoHistorial();

  /* La pantalla, a la derecha de las que ya hay. */
  figma.currentPage = page;
  let x = 0;
  page.children.forEach((nodo) => {
    x = Math.max(x, nodo.x + nodo.width);
  });
  x += ESPACIO_8;

  /* El historial es de la casa, así que va en la pestaña «Inicio». */
  const instancia = pantalla(
    page,
    'Ventana · Detalle',
    'Historial',
    pieza,
    { 'Título': 'Historial' },
    { 'pestana': 'Inicio' },
  );
  instancia.x = x;
  instancia.y = 0;

  /* El contenido se coloca al final: al cambiar el hueco, su alto crece. */
  figma.currentPage = paginaContenidos;
  pieza.x = 0;
  pieza.y = y;
}

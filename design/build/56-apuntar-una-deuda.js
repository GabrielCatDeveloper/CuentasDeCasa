/* =============================================================================
 * CuentasDeCasa — generador del prototipo en OpenPencil
 * 56-apuntar-una-deuda.js — la pantalla de apuntar una deuda.
 *
 * Son dos pantallas, una por recorrido: la de Ana (una deuda a un contacto) y
 * la de Bea (una deuda a alguien de su casa). Las dos salen de la
 * «Ventana · Formulario» con el hueco cambiado por su propio componente
 * «Contenido · …» (página «04 · Contenidos»), hecho solo de instancias de los
 * componentes de D2 y de D6.1.
 * ========================================================================== */

/* ---------- ayudantes ---------- */

/**
 * Un selector de dos opciones: solo la primera y la segunda, y la tercera se
 * tapa.
 *
 * El «Selector» de D2 tiene tres segmentos fijos (los del reparto de un gasto).
 * Aquí solo hay dos opciones, así que la tercera se tapa. El resaltado —el
 * fondo, el borde y el estilo del texto— va en la opción elegida, y el nombre
 * de las capas de los segmentos cambia con su texto (si no, seguirían
 * diciendo qué opción del reparto es).
 *
 * @param {object} padre    donde va el selector
 * @param {string} nombre   el nombre de la capa
 * @param {string} primera  el texto del primer segmento
 * @param {string} segunda  el texto del segundo segmento
 * @param {string} elegido  el texto de la opción que está elegida
 */
function selectorDeDosOpcionesEn(padre, nombre, primera, segunda, elegido) {
  const selector = variante('Selector', { Estado: 'Abierto' }).createInstance();
  selector.name = nombre;
  padre.appendChild(selector);
  selector.layoutSizingHorizontal = 'FILL';

  /* La opción de arriba es la elegida. */
  const opcion = selector.findOne((x) => x.type === 'TEXT' && x.name === 'Texto · Opción');
  if (opcion) opcion.characters = elegido;

  /* Los dos segmentos que se ven. En el componente son «Fijo» y «Variable»:
   * aquí dicen otra cosa, así que también cambian de nombre (si no, seguirían
   * diciendo qué opción del reparto es). */
  const pares = [
    { antes: 'Fijo', ahora: primera },
    { antes: 'Variable', ahora: segunda },
  ];
  pares.forEach((par) => {
    const marco = selector.findOne(
      (x) => x.type === 'FRAME' && x.name === 'Segmento · ' + par.antes,
    );
    if (!marco) return;
    const t = marco.findOne((x) => x.type === 'TEXT' && x.name === 'Texto · ' + par.antes);
    if (t) {
      t.characters = par.ahora;
      t.name = 'Texto · ' + par.ahora;
    }
    marco.name = 'Segmento · ' + par.ahora;
  });

  /* El tercero no hace falta: se tapa. */
  const tercero = selector.findOne(
    (x) => x.type === 'FRAME' && x.name === 'Segmento · Asignado',
  );
  if (tercero) tercero.visible = false;

  /* Los segmentos se ajustan a lo que miden: si no, el hueco del segmento
   * tapado se vería a la derecha. */
  const marcoSegmentos = selector.findOne(
    (x) => x.type === 'FRAME' && x.name === 'Marco · Segmentos',
  );
  if (marcoSegmentos) marcoSegmentos.layoutSizingHorizontal = 'HUG';

  /* El resaltado: en el componente el primero es el elegido. Cuando el
   * elegido es el segundo, el resaltado se mueve, o se quedaría el primero
   * marcado. */
  pares.forEach((par) => {
    const marco = selector.findOne(
      (x) => x.type === 'FRAME' && x.name === 'Segmento · ' + par.ahora,
    );
    if (!marco) return;
    const esElegido = par.ahora === elegido;
    /* El fondo y el borde: el elegido se ve claro, el otro, apagado. */
    marco.fills = [tok(esElegido ? 'bg/surface' : 'bg/inset')];
    marco.strokes = [tok(esElegido ? 'border/subtle' : 'bg/inset')];
    const t = marco.findOne((x) => x.type === 'TEXT' && x.name === 'Texto · ' + par.ahora);
    if (!t) return;
    t.fills = [tok(esElegido ? 'text/primary' : 'text/secondary')];
    /* Y su estilo: el elegido va en fuerte y en grande, como el de arriba; el
     * otro, en pequeño. */
    const estilo = TEXT_STYLES.find((s) => s.name === (esElegido ? 'Cuerpo/Fuerte' : 'Pequeño'));
    if (!estilo) return;
    t.fontName = { family: 'Inter', style: estilo.weight };
    t.fontSize = estilo.size;
    t.lineHeight = { unit: 'PIXELS', value: estilo.line };
    t.letterSpacing = { unit: 'PERCENT', value: 0 };
    t.textStyleId = TEXT_STYLE_IDS[estilo.name];
  });

  return selector;
}

/* ---------- los contenidos ---------- */

/**
 * El contenido de la pantalla de apuntar una deuda.
 *
 * Las dos pantallas llevan lo mismo: el selector de la dirección, la sección
 * «¿Quién?», el importe, la nota y (a veces) el aviso. Solo cambian las
 * personas que salen, cuál de ellas está elegida, el importe, la nota y si hay
 * aviso. Por eso el contenido se pinta con una función y se llama dos veces.
 *
 * @param {string} nombre  el nombre del componente («Contenido · …»)
 * @param {object} datos   las secciones de personas, el importe, la nota y el aviso
 */
function contenidoApuntarUnaDeuda(nombre, datos) {
  return contenido(nombre, ANCHO_FORMULARIO, (c) => {
    selectorDeDosOpcionesEn(c, 'Selector · Dirección', 'Me deben', 'Debo', 'Me deben');

    parrafo(c, 'Texto · Sección', '¿Quién?', 'Título/Sección', {
      width: ANCHO_FORMULARIO,
    });

    datos.secciones.forEach((seccion) => {
      parrafo(c, 'Texto · Subsección', seccion.titulo, 'Pequeño', {
        color: 'text/secondary',
        width: ANCHO_FORMULARIO,
      });
      seccion.personas.forEach((persona) => {
        /* Se elige una sola persona: la elegida lleva la casilla marcada y las
         * demás, sin marcar. El nombre y el avatar ya dicen de quién es la
         * fila, así que el detalle y el estado de arriba a la derecha no se
         * ven. */
        const fila = filaDePersonaEn(
          c,
          'Fila · ' + persona.nombre,
          persona.elegida ? 'Marcada' : 'Sin marcar',
          persona.nombre,
          null,
        );
        inicialesEn(fila, persona.iniciales);
      });
    });

    /* «Nuevo contacto» es una acción, no una persona: va sin avatar. */
    const nuevoContacto = filaEn(c, 'Fila · Nuevo contacto', 'Simple', 'Nuevo contacto', null);
    sinAvatar(nuevoContacto);

    /* El importe va en el estado «Lleno»: en el estado «Vacío» sale en gris,
     * como si no hubiera nada escrito. */
    campoImporteEn(c, '¿Cuánto?', { estado: 'Lleno', importe: datos.importe });
    campoEn(c, 'Nota (opcional)', { estado: 'Lleno', valor: datos.nota });

    /* El aviso solo sale cuando a quien se apunta hay que aceptarlo: con un
     * contacto no hay nada que aceptar. */
    if (datos.aviso) {
      avisoEn(c, 'Aviso · Información', 'Información', datos.aviso);
    }

    /* El contenido va apretado (8 px entre cosas, en vez de los 12 que usa
     * `contenido()`): con las cuatro filas de personas no cabía entero en el
     * hueco. El hueco de la ventana cambia después, al hacer la pantalla. */
    c.itemSpacing = ESPACIO_2;
  });
}

/* ---------- buildApuntarUnaDeuda ---------- */

/**
 * Crea los contenidos y las pantallas de apuntar una deuda: la de Ana (una
 * deuda a un contacto) y la de Bea (una deuda a alguien de su casa).
 *
 * @param {object} page  la página «03 · Pantallas»
 */
function buildApuntarUnaDeuda(page) {
  const paginaContenidos = paginaPorNombre('04 · Contenidos');
  figma.currentPage = paginaContenidos;

  /* Lo que lleva cada pantalla. Ana apunta una deuda a Marta, que es un
   * contacto (nadie tiene que aceptar nada); Bea apunta una deuda a Ana, que
   * es de su casa (y por eso hay que aceptarla). */
  const ana = {
    secciones: [
      {
        titulo: 'De tus casas',
        personas: [
          { nombre: 'Bea', iniciales: 'B', elegida: false },
          { nombre: 'Carlos', iniciales: 'C', elegida: false },
        ],
      },
      {
        titulo: 'Tus contactos',
        personas: [
          { nombre: 'Marta', iniciales: 'M', elegida: true },
        ],
      },
    ],
    importe: '45,00 €',
    nota: 'Cena del sábado',
    aviso: null,
  };
  const bea = {
    secciones: [
      {
        titulo: 'De tus casas',
        personas: [
          { nombre: 'Ana', iniciales: 'A', elegida: true },
          { nombre: 'Carlos', iniciales: 'C', elegida: false },
        ],
      },
    ],
    importe: '20,00 €',
    nota: 'Entradas del concierto',
    aviso: 'Ana tendrá que aceptarlo.',
  };

  /* Cada pantalla, su ventana, su contenido, sus textos y la pestaña que va
   * activa. */
  const pantallas = [
    ['Ventana · Formulario', 'Apuntar una deuda', 'Contenido · Apuntar una deuda', ana],
    [
      'Ventana · Formulario',
      'Apuntar una deuda (lo ve Bea)',
      'Contenido · Apuntar una deuda (lo ve Bea)',
      bea,
    ],
  ];

  /* Los contenidos, uno por pantalla. */
  const piezas = pantallas.map(([, , nombreContenido, datos]) =>
    contenidoApuntarUnaDeuda(nombreContenido, datos)
  );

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

  pantallas.forEach(([ventana, nombre], indice) => {
    const instancia = pantalla(page, ventana, nombre, piezas[indice], {
      'Título': 'Apuntar una deuda',
    }, { 'pestana': 'Cuenta' });
    /* El hueco deja libre abajo el sitio de la barra de acciones (88 px, como
     * en el resto de formularios) y va apretado (8 px entre cosas): el hueco
     * conserva su propio `itemSpacing` de 12 y, con él, el campo de la nota
     * quedaba debajo de la barra de acciones. */
    const hueco = huecoDe(instancia);
    if (hueco) {
      hueco.itemSpacing = ESPACIO_2;
      hueco.paddingBottom = MARGEN_FORMULARIO;
    }
    instancia.x = x;
    instancia.y = 0;
    x += ANCHO_PANTALLA + ESPACIO_8;
  });

  /* Los contenidos se colocan al final: al cambiar el hueco, el formulario
   * deja libre abajo la barra de acciones y su alto crece. */
  figma.currentPage = paginaContenidos;
  piezas.forEach((pieza) => {
    pieza.x = 0;
    pieza.y = y;
    y += pieza.height + ESPACIO_8;
  });
}

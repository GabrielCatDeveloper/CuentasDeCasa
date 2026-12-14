/* =============================================================================
 * CuentasDeCasa — generador del prototipo en OpenPencil
 * 10-tokens.js — fundamentos: variables de color (claro y oscuro), espaciado,
 * radios y estilos de texto, y la página «00 · Fundamentos» que los documenta.
 * ========================================================================== */

/* ---------- color ---------- */

/* La tabla de colores del brief, tal cual. Es la verdad del sistema: el
 * resto del prototipo no escribe ningún color a mano, todo sale de tok(...). */
const TOK = {
  light: {
    'bg/base': '#F7F8F7',
    'bg/surface': '#FFFFFF',
    'bg/raised': '#FFFFFF',
    'bg/inset': '#EEF1EF',
    'border/subtle': '#DDE3E0',
    'border/strong': '#8A9792',
    'text/primary': '#121816',
    'text/secondary': '#4A5652',
    'text/on-accent': '#FFFFFF',
    'accent': '#0F766E',
    'accent/soft': '#E0F2EF',
    'paid': '#15803D',
    'paid/soft': '#E3F4E8',
    'partial': '#1D4ED8',
    'partial/soft': '#E4ECFB',
    'pending': '#B45309',
    'pending/soft': '#FBEFDF',
    'danger': '#B91C1C',
    'danger/soft': '#FBE5E5',
    'focus/ring-inner': '#FFFFFF',
    'focus/ring-outer': '#0F766E',
    /* El velo de los diálogos: negro con su propia transparencia, más
     * oscuro en modo oscuro. Va el último para que salga el último. */
    'overlay/scrim': '#0000007A',
  },
  dark: {
    'bg/base': '#0E1211',
    'bg/surface': '#161B1A',
    'bg/raised': '#1E2523',
    'bg/inset': '#0A0D0C',
    'border/subtle': '#26302D',
    'border/strong': '#5B6A65',
    'text/primary': '#EEF2F0',
    'text/secondary': '#A9B6B1',
    'text/on-accent': '#0E1211',
    'accent': '#2DD4BF',
    'accent/soft': '#123430',
    'paid': '#4ADE80',
    'paid/soft': '#14301E',
    'partial': '#60A5FA',
    'partial/soft': '#16263F',
    'pending': '#FBBF24',
    'pending/soft': '#3A2A10',
    'danger': '#F87171',
    'danger/soft': '#3B1717',
    'focus/ring-inner': '#0E1211',
    'focus/ring-outer': '#2DD4BF',
    'overlay/scrim': '#000000A3',
  },
};

/* Orden en que se muestran las muestras: el de la tabla, que ya agrupa por
 *familia (fondos, bordes, texto, acento, estados y foco). */
const COLOR_ORDEN = Object.keys(TOK.light);

/* ---------- espaciado y radios ---------- */

const SPACE = {
  'space/1': 4,
  'space/2': 8,
  'space/3': 12,
  'space/4': 16,
  'space/5': 20,
  'space/6': 24,
  'space/7': 32,
  'space/8': 40,
};

const RADIUS = {
  'radius/sm': 6,
  'radius/md': 12,
  'radius/lg': 16,
  'radius/pill': 9999,
};

/* ---------- tipografía ---------- */

/* Los estilos de texto de la tabla. Cada uno lleva su medida, su interlineado
 * y su peso; los ejemplos de la página usan el estilo, no medidas sueltas. */
const TEXT_STYLES = [
  { name: 'Título/Pantalla', size: 24, line: 32, weight: 'Bold' },
  { name: 'Título/Sección', size: 18, line: 24, weight: 'SemiBold' },
  { name: 'Cuerpo', size: 16, line: 24, weight: 'Regular' },
  { name: 'Cuerpo/Fuerte', size: 16, line: 24, weight: 'SemiBold' },
  { name: 'Pequeño', size: 14, line: 20, weight: 'Regular' },
  { name: 'Etiqueta', size: 14, line: 20, weight: 'Medium' },
  { name: 'Importe/Grande', size: 32, line: 40, weight: 'Bold' },
  { name: 'Importe', size: 16, line: 24, weight: 'SemiBold' },
];

/* Mapa canónico de tipos que usa el ayudante text() de 00-lib: la clave es
 * «tamaño|peso» y de ahí sale el interlineado con el que se dibuja el texto.
 * Dos estilos con las mismas medidas («Cuerpo/Fuerte» e «Importe») comparten
 * clave: el interlineado es el mismo y solo cambia para qué se usan. */
const TYPE_CANON = {
  '32|Bold': { line: 40, style: 'Importe/Grande' },
  '24|Bold': { line: 32, style: 'Título/Pantalla' },
  '18|SemiBold': { line: 24, style: 'Título/Sección' },
  '16|Regular': { line: 24, style: 'Cuerpo' },
  '16|SemiBold': { line: 24, style: 'Cuerpo/Fuerte' },
  '14|Regular': { line: 20, style: 'Pequeño' },
  '14|Medium': { line: 20, style: 'Etiqueta' },
};

/* Ningún estilo lleva tracking: el texto de esta app se lee a lo normal. */
const TYPE_TRACKING = {};

/* ---------- registros ---------- */

/* Registro: nombre del token -> id de variable. */
const VARS = {};
/* Registro: nombre del estilo de texto -> id de estilo. */
const TEXT_STYLE_IDS = {};

let colorColl = null;
/* Modo «Claro» y modo «Oscuro» de la colección «Color». */
let MODO_CLARO = null;
let MODO_OSCURO = null;

/* ---------- variables ---------- */

function buildVariables() {
  /* ---- color: los dos modos, claro y oscuro ---- */
  colorColl = figma.variables.createVariableCollection('Color');
  MODO_CLARO = colorColl.defaultModeId;
  colorColl.renameMode(MODO_CLARO, 'Claro');
  MODO_OSCURO = colorColl.addMode('Oscuro');

  Object.keys(TOK.light).forEach((name) => {
    const v = figma.variables.createVariable(name, colorColl, 'COLOR');
    /* El valor de la variable lleva el alfa del modo cuando el token lo
     * tiene (el velo): así puede ser más oscuro en modo oscuro. Los demás
     * tokens son opacos y guardan el valor de siempre, sin alfa. */
    const claro = hexToRgb(TOK.light[name]);
    const oscuro = hexToRgb(TOK.dark[name]);
    v.setValueForMode(MODO_CLARO, claro.a === 1 ? { r: claro.r, g: claro.g, b: claro.b } : claro);
    v.setValueForMode(MODO_OSCURO, oscuro.a === 1 ? { r: oscuro.r, g: oscuro.g, b: oscuro.b } : oscuro);
    v.scopes = ['ALL_SCOPES'];
    v.description = 'Color semántico — ' + name;
    VARS[name] = v.id;
  });

  /* ---- espaciado ---- */
  const espacioColl = figma.variables.createVariableCollection('Espacio');
  const modoEspacio = espacioColl.defaultModeId;
  espacioColl.renameMode(modoEspacio, 'Base');
  Object.keys(SPACE).forEach((name) => {
    const v = figma.variables.createVariable(name, espacioColl, 'FLOAT');
    v.setValueForMode(modoEspacio, SPACE[name]);
    v.scopes = ['ALL_SCOPES'];
    v.description = 'Espaciado — ' + name;
    VARS[name] = v.id;
  });

  /* ---- radios ---- */
  const radioColl = figma.variables.createVariableCollection('Radio');
  const modoRadio = radioColl.defaultModeId;
  radioColl.renameMode(modoRadio, 'Base');
  Object.keys(RADIUS).forEach((name) => {
    const v = figma.variables.createVariable(name, radioColl, 'FLOAT');
    v.setValueForMode(modoRadio, RADIUS[name]);
    v.scopes = ['ALL_SCOPES'];
    v.description = 'Radio de esquina — ' + name;
    VARS[name] = v.id;
  });
}

/* ---------- estilos de texto ---------- */

function buildTextStyles() {
  TEXT_STYLES.forEach((s) => {
    const st = figma.createTextStyle();
    st.name = s.name;
    st.fontName = { family: 'Inter', style: s.weight };
    st.fontSize = s.size;
    st.lineHeight = { unit: 'PIXELS', value: s.line };
    st.letterSpacing = { unit: 'PERCENT', value: 0 };
    TEXT_STYLE_IDS[s.name] = st.id;
  });
}

/* ---------- pinturas ligadas a variables ---------------------------------- */

/**
 * Relleno sólido ligado a la variable de color `name`.
 *
 * El color que se guarda es el del modo «Claro» (el modo por defecto), pero
 * la pintura va ligada a la variable: quien ponga el marco en modo «Oscuro»
 * verá el valor de ese modo, sin tener que escribir el color a mano.
 *
 * @param {string} name  nombre del token de color
 */
function tok(name) {
  const id = VARS[name];
  const hex = TOK.light[name];
  if (!id || !hex) throw new Error('token desconocido: ' + name);
  const { r, g, b, a } = hexToRgb(hex);
  const p = { type: 'SOLID', color: { r, g, b } };
  /* La transparencia del token va en la opacidad de la pintura, no en el
   * nodo: la variable ligada ya lleva el alfa de cada modo, así que el velo
   * cambia de opacidad solo al cambiar de modo. */
  if (a !== 1) p.opacity = a;
  p.boundVariables = { color: { type: 'VARIABLE_ALIAS', id } };
  return p;
}

/* ---------- contraste ------------------------------------------------------ */

/** Luminancia relativa de un color (WCAG 2.1). */
function luminancia(hex) {
  const c = hexToRgb(hex);
  const canal = (v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
  return 0.2126 * canal(c.r) + 0.7152 * canal(c.g) + 0.0722 * canal(c.b);
}

/** Ratio de contraste entre dos colores (1:1 es igual, 21:1 es el máximo). */
function contraste(hexA, hexB) {
  const la = luminancia(hexA);
  const lb = luminancia(hexB);
  const alto = Math.max(la, lb);
  const bajo = Math.min(la, lb);
  return (alto + 0.05) / (bajo + 0.05);
}

/** El ratio como se escribe en el prototipo: con coma decimal. */
function formatoContraste(ratio) {
  return ratio.toFixed(2).replace('.', ',') + ':1';
}

/* ---------- la página «00 · Fundamentos» ------------------------------------ */

/* Ancho del lienzo de documentación: esta página es el sistema, no una
 * pantalla de la app (las pantallas llegan en D4, a 390 × 844). */
const ANCHO = 1440;
const CONTENIDO = ANCHO - 80; /* el lienzo quita 40 de margen a cada lado */

/** Texto con un estilo de texto de la tabla aplicado (no solo sus medidas). */
function texto(parent, props, estilo) {
  const t = text(parent, props);
  if (!estilo) return t;
  const id = TEXT_STYLE_IDS[estilo];
  if (!id) throw new Error('estilo de texto desconocido: ' + estilo);
  t.textStyleId = id;
  return t;
}

function buildFundamentos(page) {
  figma.currentPage = page;

  const lienzo = stack(page, {
    name: 'Lienzo · Fundamentos',
    layoutMode: 'VERTICAL',
    itemSpacing: 40,
    padding: 40,
    width: ANCHO,
    fills: [tok('bg/base')],
  });

  /* ---------- cabecera ---------- */
  const cabecera = row(lienzo, {
    name: 'Cabecera · Fundamentos',
    layoutMode: 'HORIZONTAL',
    itemSpacing: 24,
    primaryAxisAlignItems: 'SPACE_BETWEEN',
    counterAxisAlignItems: 'CENTER',
    width: CONTENIDO,
    fills: [],
  });
  const titulos = stack(cabecera, {
    name: 'Títulos · Cabecera',
    layoutMode: 'VERTICAL',
    itemSpacing: 8,
    fills: [],
  });
  texto(titulos, {
    name: 'Título · Fundamentos',
    characters: 'CuentasDeCasa · Fundamentos',
    size: 24,
    weight: 'Bold',
    fills: [tok('text/primary')],
  }, 'Título/Pantalla');
  texto(titulos, {
    name: 'Subtítulo · Fundamentos',
    characters: 'Variables de color (claro y oscuro), espaciado, radios y estilos de texto.',
    size: 16,
    weight: 'Regular',
    fills: [tok('text/secondary')],
  }, 'Cuerpo');
  const distintivo = row(cabecera, {
    name: 'Distintivo · Modo por defecto',
    layoutMode: 'HORIZONTAL',
    itemSpacing: 8,
    paddingLeft: 12,
    paddingRight: 12,
    paddingTop: 4,
    paddingBottom: 4,
    cornerRadius: RADIUS['radius/pill'],
    fills: [tok('accent/soft')],
  });
  texto(distintivo, {
    name: 'Texto · Modo por defecto',
    characters: 'Claro por defecto · Oscuro completo',
    size: 14,
    weight: 'Medium',
    fills: [tok('accent')],
  }, 'Etiqueta');

  /* ---------- color, un bloque por modo ---------- */
  bloqueColor(lienzo, 'Claro', 'light');
  bloqueColor(lienzo, 'Oscuro', 'dark');

  /* ---------- espacio ---------- */
  bloqueEspacio(lienzo);

  /* ---------- radios ---------- */
  bloqueRadios(lienzo);

  /* ---------- textos ---------- */
  bloqueTextos(lienzo);
}

/** Bloque de color de un modo: una muestra de cada variable con su nombre y
 * su contraste sobre bg/surface. */
function bloqueColor(padre, nombreModo, claveModo) {
  const bloque = stack(padre, {
    name: 'Color · ' + nombreModo,
    layoutMode: 'VERTICAL',
    itemSpacing: 24,
    padding: 24,
    width: CONTENIDO,
    cornerRadius: RADIUS['radius/lg'],
    fills: [tok('bg/surface')],
    strokes: [tok('border/subtle')],
    strokeWeight: 1,
  });
  /* En el bloque del modo oscuro, todo lo que hay dentro se resuelve con los
   * valores oscuros: el marco fija el modo y las pinturas ligadas a variable
   * lo heredan. */
  if (claveModo === 'dark') bloque.setExplicitVariableModeForCollection(colorColl.id, MODO_OSCURO);

  const titulo = stack(bloque, {
    name: 'Títulos · Color ' + nombreModo,
    layoutMode: 'VERTICAL',
    itemSpacing: 4,
    fills: [],
  });
  texto(titulo, {
    name: 'Título · Color ' + nombreModo,
    characters: 'Color · ' + nombreModo,
    size: 18,
    weight: 'SemiBold',
    fills: [tok('text/primary')],
  }, 'Título/Sección');
  texto(titulo, {
    name: 'Subtítulo · Color ' + nombreModo,
    characters:
      'Colección «Color» · modo ' + nombreModo + ' · ' + COLOR_ORDEN.length +
      ' variables · el contraste de cada color es sobre bg/surface',
    size: 14,
    weight: 'Regular',
    fills: [tok('text/secondary')],
  }, 'Pequeño');

  const muestras = row(bloque, {
    name: 'Muestras · Color ' + nombreModo,
    layoutMode: 'HORIZONTAL',
    layoutWrap: 'WRAP',
    itemSpacing: 16,
    counterAxisSpacing: 16,
    width: CONTENIDO - 48,
    fills: [],
  });

  COLOR_ORDEN.forEach((nombre) => {
    const celda = stack(muestras, {
      name: 'Color · ' + nombre,
      layoutMode: 'VERTICAL',
      itemSpacing: 8,
      width: 160,
      fills: [],
    });
    frame(celda, {
      name: 'Muestra · ' + nombre,
      width: 160,
      height: 88,
      cornerRadius: RADIUS['radius/md'],
      fills: [tok(nombre)],
      strokes: [tok('border/subtle')],
      strokeWeight: 1,
    });

    /* El nombre va con su contraste al lado, y debajo el valor en hexadecimal. */
    const linea = row(celda, {
      name: 'Nombre y contraste · ' + nombre,
      layoutMode: 'HORIZONTAL',
      itemSpacing: 8,
      primaryAxisAlignItems: 'SPACE_BETWEEN',
      width: 160,
      fills: [],
    });
    texto(linea, {
      name: 'Nombre · ' + nombre,
      characters: nombre,
      size: 14,
      weight: 'Medium',
      fills: [tok('text/primary')],
    }, 'Etiqueta');
    texto(linea, {
      name: 'Contraste · ' + nombre,
      characters: formatoContraste(contraste(TOK[claveModo][nombre], TOK[claveModo]['bg/surface'])),
      size: 14,
      weight: 'Regular',
      fills: [tok('text/secondary')],
    }, 'Pequeño');
    texto(celda, {
      name: 'Hex · ' + nombre,
      characters: TOK[claveModo][nombre],
      size: 14,
      weight: 'Regular',
      fills: [tok('text/secondary')],
    }, 'Pequeño');
  });
}

/** Bloque de la escala de espacio. */
function bloqueEspacio(padre) {
  const bloque = stack(padre, {
    name: 'Espacio · Escala',
    layoutMode: 'VERTICAL',
    itemSpacing: 24,
    padding: 24,
    width: CONTENIDO,
    cornerRadius: RADIUS['radius/lg'],
    fills: [tok('bg/surface')],
    strokes: [tok('border/subtle')],
    strokeWeight: 1,
  });

  const titulo = stack(bloque, {
    name: 'Títulos · Espacio',
    layoutMode: 'VERTICAL',
    itemSpacing: 4,
    fills: [],
  });
  texto(titulo, {
    name: 'Título · Espacio',
    characters: 'Espacio',
    size: 18,
    weight: 'SemiBold',
    fills: [tok('text/primary')],
  }, 'Título/Sección');
  texto(titulo, {
    name: 'Subtítulo · Espacio',
    characters: 'Colección «Espacio» · múltiplos de 4',
    size: 14,
    weight: 'Regular',
    fills: [tok('text/secondary')],
  }, 'Pequeño');

  const escala = stack(bloque, {
    name: 'Escala · Espacio',
    layoutMode: 'VERTICAL',
    itemSpacing: 12,
    width: CONTENIDO - 48,
    fills: [],
  });

  Object.keys(SPACE).forEach((nombre) => {
    const fila = row(escala, {
      name: nombre,
      layoutMode: 'HORIZONTAL',
      itemSpacing: 16,
      counterAxisAlignItems: 'CENTER',
      width: CONTENIDO - 48,
      fills: [],
    });
    texto(fila, {
      name: 'Nombre · ' + nombre,
      characters: nombre,
      size: 14,
      weight: 'Medium',
      fills: [tok('text/secondary')],
      width: 120,
    }, 'Etiqueta');
    frame(fila, {
      name: 'Barra · ' + nombre,
      width: SPACE[nombre],
      height: 16,
      cornerRadius: RADIUS['radius/sm'],
      fills: [tok('accent')],
    });
    texto(fila, {
      name: 'Medida · ' + nombre,
      characters: SPACE[nombre] + ' px',
      size: 14,
      weight: 'Regular',
      fills: [tok('text/secondary')],
    }, 'Pequeño');
  });
}

/** Bloque de la escala de radios. */
function bloqueRadios(padre) {
  const bloque = stack(padre, {
    name: 'Radios · Escala',
    layoutMode: 'VERTICAL',
    itemSpacing: 24,
    padding: 24,
    width: CONTENIDO,
    cornerRadius: RADIUS['radius/lg'],
    fills: [tok('bg/surface')],
    strokes: [tok('border/subtle')],
    strokeWeight: 1,
  });

  const titulo = stack(bloque, {
    name: 'Títulos · Radios',
    layoutMode: 'VERTICAL',
    itemSpacing: 4,
    fills: [],
  });
  texto(titulo, {
    name: 'Título · Radios',
    characters: 'Radios',
    size: 18,
    weight: 'SemiBold',
    fills: [tok('text/primary')],
  }, 'Título/Sección');
  texto(titulo, {
    name: 'Subtítulo · Radios',
    characters: 'Colección «Radio»',
    size: 14,
    weight: 'Regular',
    fills: [tok('text/secondary')],
  }, 'Pequeño');

  const escala = stack(bloque, {
    name: 'Escala · Radios',
    layoutMode: 'VERTICAL',
    itemSpacing: 12,
    width: CONTENIDO - 48,
    fills: [],
  });

  Object.keys(RADIUS).forEach((nombre) => {
    const fila = row(escala, {
      name: nombre,
      layoutMode: 'HORIZONTAL',
      itemSpacing: 16,
      counterAxisAlignItems: 'CENTER',
      width: CONTENIDO - 48,
      fills: [],
    });
    texto(fila, {
      name: 'Nombre · ' + nombre,
      characters: nombre,
      size: 14,
      weight: 'Medium',
      fills: [tok('text/secondary')],
      width: 120,
    }, 'Etiqueta');
    frame(fila, {
      name: 'Muestra · ' + nombre,
      width: 96,
      height: 48,
      cornerRadius: RADIUS[nombre],
      fills: [tok('accent/soft')],
      strokes: [tok('accent')],
      strokeWeight: 1,
    });
    texto(fila, {
      name: 'Medida · ' + nombre,
      characters: RADIUS[nombre] + ' px',
      size: 14,
      weight: 'Regular',
      fills: [tok('text/secondary')],
    }, 'Pequeño');
  });
}

/* Cada estilo con su ejemplo. Los textos de ejemplo son de la propia app
 * (la casa, sus gastos y el dinero como lo formatea el núcleo). */
const EJEMPLOS_TEXTO = {
  'Título/Pantalla': 'Cuentas de la casa',
  'Título/Sección': 'Gastos de la casa',
  'Cuerpo': 'El total de la casa se reparte entre sus miembros.',
  'Cuerpo/Fuerte': 'Total pendiente: 1.234,56 €',
  'Pequeño': 'Tres personas · reparto equitativo',
  'Etiqueta': 'Pendiente',
  'Importe/Grande': '1.234,56 €',
  'Importe': '1.234,56 €',
};

/** Bloque con un ejemplo de cada estilo de texto. */
function bloqueTextos(padre) {
  const bloque = stack(padre, {
    name: 'Textos · Estilos',
    layoutMode: 'VERTICAL',
    itemSpacing: 24,
    padding: 24,
    width: CONTENIDO,
    cornerRadius: RADIUS['radius/lg'],
    fills: [tok('bg/surface')],
    strokes: [tok('border/subtle')],
    strokeWeight: 1,
  });

  const titulo = stack(bloque, {
    name: 'Títulos · Textos',
    layoutMode: 'VERTICAL',
    itemSpacing: 4,
    fills: [],
  });
  texto(titulo, {
    name: 'Título · Textos',
    characters: 'Textos',
    size: 18,
    weight: 'SemiBold',
    fills: [tok('text/primary')],
  }, 'Título/Sección');
  texto(titulo, {
    name: 'Subtítulo · Textos',
    characters: 'Inter · estilos de texto',
    size: 14,
    weight: 'Regular',
    fills: [tok('text/secondary')],
  }, 'Pequeño');

  const lista = stack(bloque, {
    name: 'Lista · Textos',
    layoutMode: 'VERTICAL',
    itemSpacing: 8,
    width: CONTENIDO - 48,
    fills: [],
  });

  TEXT_STYLES.forEach((s) => {
    const fila = row(lista, {
      name: 'Estilo · ' + s.name,
      layoutMode: 'HORIZONTAL',
      itemSpacing: 24,
      padding: 16,
      primaryAxisAlignItems: 'SPACE_BETWEEN',
      counterAxisAlignItems: 'CENTER',
      width: CONTENIDO - 48,
      fills: [tok('bg/raised')],
      strokes: [tok('border/subtle')],
      strokeWeight: 1,
    });
    const ficha = stack(fila, {
      name: 'Ficha · ' + s.name,
      layoutMode: 'VERTICAL',
      itemSpacing: 4,
      width: 320,
      fills: [],
    });
    texto(ficha, {
      name: 'Nombre · ' + s.name,
      characters: s.name,
      size: 14,
      weight: 'Medium',
      fills: [tok('text/primary')],
    }, 'Etiqueta');
    texto(ficha, {
      name: 'Medidas · ' + s.name,
      characters: s.size + ' / ' + s.line + ' · ' + s.weight,
      size: 14,
      weight: 'Regular',
      fills: [tok('text/secondary')],
    }, 'Pequeño');
    texto(fila, {
      name: 'Ejemplo · ' + s.name,
      characters: EJEMPLOS_TEXTO[s.name],
      size: s.size,
      weight: s.weight,
      fills: [tok('text/primary')],
      width: 960,
    }, s.name);
  });
}

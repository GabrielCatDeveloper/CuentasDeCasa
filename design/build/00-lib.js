/* =============================================================================
 * CuentasDeCasa — generador del prototipo en OpenPencil
 * 00-lib.js — primitivas, colores y ayudas de maquetación (de la librería de gordifit)
 * ========================================================================== */

/* ---------- color ---------- */

function hexToRgb(hex) {
  const h = hex.replace('#', '').trim();
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  /* En un hex de 8 dígitos (RRGGBBAA) los dos últimos son el alfa: hay tokens
   * que llevan su propia transparencia, y distinta en cada modo. Con 6
   * dígitos el color es opaco (a = 1), como hasta ahora. */
  const n = parseInt(full.slice(0, 6), 16);
  const a = full.length === 8 ? parseInt(full.slice(6, 8), 16) / 255 : 1;
  return {
    r: ((n >> 16) & 255) / 255,
    g: ((n >> 8) & 255) / 255,
    b: (n & 255) / 255,
    a,
  };
}

function rgba(hex, a) {
  return Object.assign(hexToRgb(hex), { a });
}

/* ---------- node factories -------------------------------------------------
 * Every factory creates the node and immediately re-parents it under `parent`
 * (OpenPencil/Figma appends to the current page on creation).
 * ---------------------------------------------------------------------- */

function frame(parent, props = {}) {
  const f = figma.createFrame();
  f.name = props.name || 'Frame';
  f.fills = props.fills || [];
  f.strokes = props.strokes || [];
  if (props.strokeWeight != null) f.strokeWeight = props.strokeWeight;
  if (props.strokeAlign) f.strokeAlign = props.strokeAlign;
  if (props.cornerRadius != null) f.cornerRadius = props.cornerRadius;
  if (props.effects) f.effects = props.effects;
  if (props.opacity != null) f.opacity = props.opacity;
  if (props.clipsContent != null) f.clipsContent = props.clipsContent;

  if (props.layoutMode) {
    f.layoutMode = props.layoutMode;
    f.primaryAxisSizingMode = props.primaryAxisSizingMode || 'AUTO';
    f.counterAxisSizingMode = props.counterAxisSizingMode || 'AUTO';
    f.itemSpacing = props.itemSpacing != null ? props.itemSpacing : 0;
    if (props.padding != null) {
      f.paddingTop = props.padding;
      f.paddingBottom = props.padding;
      f.paddingLeft = props.padding;
      f.paddingRight = props.padding;
    }
    ['paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft'].forEach((k) => {
      if (props[k] != null) f[k] = props[k];
    });
    if (props.primaryAxisAlignItems) f.primaryAxisAlignItems = props.primaryAxisAlignItems;
    if (props.counterAxisAlignItems) f.counterAxisAlignItems = props.counterAxisAlignItems;
    if (props.layoutWrap) f.layoutWrap = props.layoutWrap;
    if (props.counterAxisSpacing != null) f.counterAxisSpacing = props.counterAxisSpacing;
  }

  if (props.width != null) f.resize(props.width, props.height != null ? props.height : 100);
  else if (props.height != null) f.resize(f.width, props.height);
  if (props.x != null) f.x = props.x;
  if (props.y != null) f.y = props.y;

  if (parent) parent.appendChild(f);
  return f;
}

function text(parent, props = {}) {
  const t = figma.createText();
  const chars = props.characters != null ? props.characters : '';
  const size = props.size != null ? props.size : 14;
  const weight = props.weight || 'Regular';

  /* Snap to the canonical type map so every node lands on a shared style. */
  const key = size + '|' + weight;
  const canon = TYPE_CANON[key];
  const line = canon ? canon.line : props.lineHeight != null ? props.lineHeight : Math.round(size * 1.4);

  t.characters = chars;
  t.name = props.name || deriveTextName(chars);
  t.fontName = { family: 'Inter', style: weight };
  t.fontSize = size;
  t.lineHeight = { unit: 'PIXELS', value: line };
  t.letterSpacing = { unit: 'PERCENT', value: props.letterSpacing != null ? props.letterSpacing : TYPE_TRACKING[key] || 0 };
  if (props.align) t.textAlignHorizontal = props.align;
  if (props.valign) t.textAlignVertical = props.valign;
  t.fills = props.fills || [];
  if (props.width != null) {
    t.textAutoResize = 'NONE';
    t.resize(props.width, props.height != null ? props.height : t.height);
    /* Con ancho, el texto crece hacia abajo (el alto que se pase es solo de
     * partida): con NONE se quedaba en una línea o en un alto fijo, y los
     * textos largos se cortaban o se pisaban (B13). */
    t.textAutoResize = 'HEIGHT';
  }
  if (props.x != null) t.x = props.x;
  if (props.y != null) t.y = props.y;
  if (parent) parent.appendChild(t);
  return t;
}

/** Build a descriptive layer name from the text content. */
function deriveTextName(chars) {
  const clean = String(chars)
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 48);
  return clean || 'Empty label';
}

function rect(parent, props = {}) {
  const r = figma.createRectangle();
  r.name = props.name || 'Rect';
  r.fills = props.fills || [];
  r.strokes = props.strokes || [];
  if (props.strokeWeight != null) r.strokeWeight = props.strokeWeight;
  if (props.cornerRadius != null) r.cornerRadius = props.cornerRadius;
  if (props.effects) r.effects = props.effects;
  if (props.width != null) r.resize(props.width, props.height != null ? props.height : 20);
  if (props.x != null) r.x = props.x;
  if (props.y != null) r.y = props.y;
  /* La rotación va al final: se aplica sobre el centro del rectángulo, así
   * que si se pusiera antes, las medidas de arriba se irían de sitio. Los
   * iconos de la librería están dibujados con el giro de OpenPencil, así que
   * aquí no se le da la vuelta. */
  if (props.rotation != null) r.rotation = props.rotation;
  if (parent) parent.appendChild(r);
  return r;
}

function ellipse(parent, props = {}) {
  const e = figma.createEllipse();
  e.name = props.name || 'Ellipse';
  e.fills = props.fills || [];
  e.strokes = props.strokes || [];
  if (props.strokeWeight != null) e.strokeWeight = props.strokeWeight;
  if (props.dashPattern) e.dashPattern = props.dashPattern;
  if (props.arcData) e.arcData = props.arcData;
  if (props.rotation != null) e.rotation = props.rotation;
  if (props.width != null) e.resize(props.width, props.height != null ? props.height : props.width);
  if (props.x != null) e.x = props.x;
  if (props.y != null) e.y = props.y;
  if (parent) parent.appendChild(e);
  return e;
}

function section(parent, props = {}) {
  const s = figma.createSection();
  s.name = props.name || 'Section';
  if (props.x != null) s.x = props.x;
  if (props.y != null) s.y = props.y;
  if (props.fills) s.fills = props.fills;
  if (parent) parent.appendChild(s);
  return s;
}

/* ---------- layout helpers ------------------------------------------------ */

/** Fixed-size wrapper used to build free-form (non auto-layout) compositions. */
function canvas(parent, props = {}) {
  return frame(parent, Object.assign({ name: props.name || 'Canvas', layoutMode: 'NONE' }, props));
}

/** Vertical stack helper: returns the auto-layout frame. */
function stack(parent, props = {}) {
  return frame(
    parent,
    Object.assign(
      {
        name: props.name || 'Stack',
        layoutMode: 'VERTICAL',
        itemSpacing: props.itemSpacing != null ? props.itemSpacing : 0,
        padding: props.padding != null ? props.padding : 0,
        fills: props.fills || [],
      },
      props
    )
  );
}

/** Horizontal row helper. */
function row(parent, props = {}) {
  return frame(
    parent,
    Object.assign(
      {
        name: props.name || 'Row',
        layoutMode: 'HORIZONTAL',
        itemSpacing: props.itemSpacing != null ? props.itemSpacing : 0,
        padding: props.padding != null ? props.padding : 0,
        fills: props.fills || [],
      },
      props
    )
  );
}

/* ---------- effects ---------- */

function shadow(y, blur, alpha, hexColor = '#000000') {
  return {
    type: 'DROP_SHADOW',
    color: rgba(hexColor, alpha),
    offset: { x: 0, y },
    radius: blur,
    spread: 0,
    visible: true,
    blendMode: 'NORMAL',
  };
}

function glow(hexColor, blur, alpha) {
  return {
    type: 'DROP_SHADOW',
    color: rgba(hexColor, alpha),
    offset: { x: 0, y: 0 },
    radius: blur,
    spread: 0,
    visible: true,
    blendMode: 'NORMAL',
  };
}

/* ---------- icon primitives ------------------------------------------------
 * A deliberately tiny geometric icon set. Everything is built from
 * primitives so the document has no external font or SVG dependencies.
 * Icons are drawn in a 24x24 box and placed via an absolute frame.
 * ---------------------------------------------------------------------- */

const ICONS = {
  home(parent, c) {
    const g = canvas(parent, { name: 'icon/home', width: 24, height: 24 });
    rect(g, {
      name: 'roof',
      x: 3,
      y: 3,
      width: 18,
      height: 18,
      cornerRadius: 6,
      fills: [],
      strokes: [c],
      strokeWeight: 2,
    });
    rect(g, {
      name: 'door',
      x: 9.5,
      y: 13,
      width: 5,
      height: 8,
      cornerRadius: 2,
      fills: [c],
    });
    return g;
  },
  history(parent, c) {
    const g = canvas(parent, { name: 'icon/history', width: 24, height: 24 });
    ellipse(g, {
      name: 'ring',
      x: 3,
      y: 3,
      width: 18,
      height: 18,
      fills: [],
      strokes: [c],
      strokeWeight: 2,
    });
    rect(g, { name: 'hand', x: 11, y: 6, width: 2, height: 8, cornerRadius: 2, fills: [c] });
    rect(g, { name: 'hand2', x: 11, y: 11, width: 6, height: 2, cornerRadius: 2, fills: [c] });
    return g;
  },
  report(parent, c) {
    const g = canvas(parent, { name: 'icon/report', width: 24, height: 24 });
    rect(g, { name: 'b1', x: 4, y: 12, width: 4, height: 8, cornerRadius: 2, fills: [c] });
    rect(g, { name: 'b2', x: 10, y: 7, width: 4, height: 13, cornerRadius: 2, fills: [c] });
    rect(g, { name: 'b3', x: 16, y: 3, width: 4, height: 17, cornerRadius: 2, fills: [c] });
    return g;
  },
  settings(parent, c) {
    const g = canvas(parent, { name: 'icon/settings', width: 24, height: 24 });
    ellipse(g, {
      name: 'ring',
      x: 3,
      y: 3,
      width: 18,
      height: 18,
      fills: [],
      strokes: [c],
      strokeWeight: 2,
    });
    ellipse(g, { name: 'dot', x: 9.5, y: 9.5, width: 5, height: 5, fills: [c] });
    return g;
  },
  camera(parent, c) {
    const g = canvas(parent, { name: 'icon/camera', width: 24, height: 24 });
    rect(g, {
      name: 'body',
      x: 2,
      y: 6,
      width: 20,
      height: 15,
      cornerRadius: 4,
      fills: [],
      strokes: [c],
      strokeWeight: 2,
    });
    ellipse(g, {
      name: 'lens',
      x: 8.5,
      y: 10,
      width: 8,
      height: 8,
      fills: [],
      strokes: [c],
      strokeWeight: 2,
    });
    return g;
  },
  plus(parent, c) {
    const g = canvas(parent, { name: 'icon/plus', width: 24, height: 24 });
    rect(g, { name: 'v', x: 10.5, y: 4, width: 3, height: 16, cornerRadius: 2, fills: [c] });
    rect(g, { name: 'h', x: 4, y: 10.5, width: 16, height: 3, cornerRadius: 2, fills: [c] });
    return g;
  },
  send(parent, c) {
    const g = canvas(parent, { name: 'icon/send', width: 24, height: 24 });
    rect(g, {
      name: 'plane',
      x: 3,
      y: 5,
      width: 18,
      height: 14,
      cornerRadius: 8,
      fills: [c],
    });
    rect(g, { name: 'notch', x: 9, y: 9, width: 8, height: 6, cornerRadius: 4, fills: [] });
    return g;
  },
  chevronLeft(parent, c) {
    const g = canvas(parent, { name: 'icon/chevron-left', width: 24, height: 24 });
    rect(g, { name: 'a', x: 9, y: 4, width: 3, height: 10, cornerRadius: 2, rotation: -45, fills: [c] });
    rect(g, { name: 'b', x: 7, y: 12, width: 3, height: 9, cornerRadius: 2, rotation: 45, fills: [c] });
    return g;
  },
  chevronRight(parent, c) {
    const g = canvas(parent, { name: 'icon/chevron-right', width: 24, height: 24 });
    /* La flecha: dos trazos que se juntan en la punta (16, 12), como el ✓
     * (misma razón: el giro en crudo salía torcido). */
    trazoGirado(g, 'a', 12.5, 9, 10, 3, -45, c);
    trazoGirado(g, 'b', 13.5, 16.5, 9, 3, 45, c);
    return g;
  },
  check(parent, c) {
    const g = canvas(parent, { name: 'icon/check', width: 24, height: 24 });
    /* El ✓ son dos trazos: uno corto que baja de (5, 12) a (10, 17) y otro
     * largo que sube de (10, 17) a (19, 7), de grosor 3 y con las puntas
     * redondeadas. Los dos se juntan en (10, 17) y no se salen del cuadro.
     *
     * En OpenPencil el giro de un rectángulo es sobre su esquina superior
     * izquierda (en Figma, sobre el centro): por eso los trazos se colocan
     * con `trazoGirado` (de 20-componentes.js), que ya los deja donde tienen
     * que estar. Con el giro en crudo el icono salía como un garabato. */
    trazoGirado(g, 'a', 7.5, 14.5, Math.sqrt(50), 3, -45, c);
    trazoGirado(g, 'b', 14.5, 12, Math.sqrt(181), 3, (Math.atan2(10, 9) * 180) / Math.PI, c);
    return g;
  },
  close(parent, c) {
    const g = canvas(parent, { name: 'icon/close', width: 24, height: 24 });
    /* La cruz: dos trazos que se cruzan en el centro (12, 12). Con el giro
     * en crudo (como el ✓) los dos trazos salían de una esquina y la cruz
     * parec una flecha. */
    trazoGirado(g, 'a', 12, 12, 16, 3, -45, c);
    trazoGirado(g, 'b', 12, 12, 16, 3, 45, c);
    return g;
  },
  eye(parent, c) {
    const g = canvas(parent, { name: 'icon/eye', width: 24, height: 24 });
    /* El ojo: la «lente» (un óvalo, dibujado con un rectángulo de esquinas
     * redondeadas y solo con el trazo, como el anillo del «home») y la pupila
     * dentro, rellena. El trazo va por `strokes` para que el ojo se lea
     * como un hueco, no como una mancha. */
    rect(g, {
      name: 'lens',
      x: 2,
      y: 6,
      width: 20,
      height: 12,
      cornerRadius: 6,
      fills: [],
      strokes: [c],
      strokeWeight: 2,
    });
    ellipse(g, { name: 'pupil', x: 9, y: 9, width: 6, height: 6, fills: [c] });
    return g;
  },
  flame(parent, c) {
    const g = canvas(parent, { name: 'icon/flame', width: 24, height: 24 });
    ellipse(g, { name: 'body', x: 6, y: 8, width: 12, height: 14, fills: [c] });
    rect(g, { name: 'tip', x: 10.5, y: 2, width: 3, height: 9, cornerRadius: 2, fills: [c] });
    return g;
  },
  clock(parent, c) {
    const g = canvas(parent, { name: 'icon/clock', width: 24, height: 24 });
    ellipse(g, {
      name: 'ring',
      x: 3,
      y: 3,
      width: 18,
      height: 18,
      fills: [],
      strokes: [c],
      strokeWeight: 2,
    });
    rect(g, { name: 'h', x: 11, y: 6, width: 2, height: 7, cornerRadius: 2, fills: [c] });
    rect(g, { name: 'm', x: 11, y: 11, width: 5, height: 2, cornerRadius: 2, fills: [c] });
    return g;
  },
  telegram(parent, c) {
    const g = canvas(parent, { name: 'icon/telegram', width: 24, height: 24 });
    ellipse(g, { name: 'disc', x: 2, y: 2, width: 20, height: 20, fills: [c] });
    rect(g, { name: 'plane', x: 7, y: 8, width: 12, height: 9, cornerRadius: 4, fills: [] });
    return g;
  },
  bolt(parent, c) {
    const g = canvas(parent, { name: 'icon/bolt', width: 24, height: 24 });
    rect(g, { name: 'b', x: 9, y: 3, width: 7, height: 18, cornerRadius: 2, rotation: 18, fills: [c] });
    return g;
  },
  target(parent, c) {
    const g = canvas(parent, { name: 'icon/target', width: 24, height: 24 });
    ellipse(g, {
      name: 'o1',
      x: 3,
      y: 3,
      width: 18,
      height: 18,
      fills: [],
      strokes: [c],
      strokeWeight: 2,
    });
    ellipse(g, {
      name: 'o2',
      x: 8,
      y: 8,
      width: 8,
      height: 8,
      fills: [],
      strokes: [c],
      strokeWeight: 2,
    });
    return g;
  },
  scale(parent, c) {
    const g = canvas(parent, { name: 'icon/scale', width: 24, height: 24 });
    rect(g, { name: 'stem', x: 11, y: 4, width: 2, height: 16, cornerRadius: 2, fills: [c] });
    rect(g, { name: 'base', x: 6, y: 19, width: 12, height: 2, cornerRadius: 2, fills: [c] });
    rect(g, { name: 'arm', x: 4, y: 7, width: 16, height: 2, cornerRadius: 2, fills: [c] });
    return g;
  },
};

/** Place an icon inside a parent at absolute coordinates. */
function icon(parent, name, x, y, colorFill, scale = 1) {
  const maker = ICONS[name];
  if (!maker) throw new Error('unknown icon: ' + name);
  const g = maker(parent, colorFill);
  g.x = x;
  g.y = y;
  if (scale !== 1) g.resize(24 * scale, 24 * scale);
  return g;
}

/* -------------------------------------------------------------------------- */

/**
 * Dibuja el anillo de foco de dos colores sobre un nodo.
 *
 * SC 2.4.13 pide un indicador de foco visible, de al menos 2 px de grosor
 * de perímetro y 3:1 de contraste con el componente. El truco de los dos
 * colores (2 px interiores + 2 px de separación + 2 px exteriores) es que
 * uno de los dos siempre supera 3:1 contra cualquier fondo, sin tener que
 * medir cada combinación posible.
 *
 * @param {object} node       el nodo al que se añade
 * @param {number} inset      separación desde el borde del componente
 * @param {number} thickness  grosor de cada banda
 */
function focusRing(node, inset = 2, thickness = 2) {
  const w = node.width;
  const h = node.height;
  if (!w || !h) return null;

  const outer = rect(node, {
    name: 'Foco · exterior',
    x: -inset - thickness,
    y: -inset - thickness,
    width: w + (inset + thickness) * 2,
    height: h + (inset + thickness) * 2,
    cornerRadius: (node.cornerRadius || 0) + inset + thickness,
    fills: [],
    strokes: [tok('focus/ring-outer')],
    strokeWeight: thickness,
  });

  const inner = rect(node, {
    name: 'Foco · interior',
    x: -inset,
    y: -inset,
    width: w + inset * 2,
    height: h + inset * 2,
    cornerRadius: (node.cornerRadius || 0) + inset,
    fills: [],
    strokes: [tok('focus/ring-inner')],
    strokeWeight: thickness,
  });

  return { outer, inner };
}

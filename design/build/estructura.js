/* Comprueba la estructura del prototipo (lo usa design/build/lint.sh, solo lee):
 * - cada pantalla es una instancia de una ventana base, con su hueco cambiado;
 * - cada ventana base tiene su hueco «Contenido»;
 * - nadie dibuja una pantalla como un marco suelto.
 * Devuelve la lista de problemas (vacía si todo está bien). */
const problemas = [];
const pagina = (nombre) => figma.root.children.find((p) => p.name === nombre);
// El hueco es la instancia de un «Contenido · …». Al guardar, OpenPencil le pone
// el nombre de su componente, así que se reconoce por el componente, no por el nombre.
const esHueco = (x) =>
  x.type === 'INSTANCE' && !!x.mainComponent && /^Contenido · /.test(x.mainComponent.name);
const huecos = (n) => n.findAll(esHueco);

const ventanas = pagina('02 · Ventanas');
const pantallas = pagina('03 · Pantallas');
if (!ventanas) problemas.push('falta la página «02 · Ventanas»');
if (!pantallas) problemas.push('falta la página «03 · Pantallas»');

if (ventanas) {
  for (const v of ventanas.children) {
    if (v.type !== 'COMPONENT' && v.type !== 'COMPONENT_SET') continue;
    if (!/^(Ventana|Diálogo) · /.test(v.name)) {
      problemas.push(`«${v.name}» en «02 · Ventanas» no se llama «Ventana · …» ni «Diálogo · …»`);
    }
    const variantes = v.type === 'COMPONENT_SET' ? v.children : [v];
    for (const c of variantes) {
      if (huecos(c).length !== 1) problemas.push(`«${c.name}» necesita exactamente un hueco «Contenido»`);
    }
  }
}

if (pantallas) {
  for (const p of pantallas.children) {
    if (!/^Pantalla · /.test(p.name)) continue;
    if (p.type !== 'INSTANCE') {
      problemas.push(`«${p.name}» no es una instancia de una ventana base (es ${p.type})`);
      continue;
    }
    const base = p.mainComponent;
    const nombreBase = base && base.parent && base.parent.type === 'COMPONENT_SET' ? base.parent.name : base && base.name;
    if (!nombreBase || !/^(Ventana|Diálogo) · /.test(nombreBase)) {
      problemas.push(`«${p.name}» no sale de una ventana base (sale de «${nombreBase}»)`);
    }
    const h = huecos(p);
    if (h.length !== 1) {
      problemas.push(`«${p.name}» necesita exactamente un hueco «Contenido» (tiene ${h.length})`);
    } else {
      const c = h[0].mainComponent;
      if (!c || !/^Contenido · /.test(c.name) || c.name === 'Contenido · vacío') {
        problemas.push(`«${p.name}»: su hueco no se ha cambiado por un «Contenido · …» propio`);
      }
    }
  }
}

for (const pg of figma.root.children) {
  for (const n of pg.findAll((x) => x.type === 'FRAME' && /^Pantalla · /.test(x.name))) {
    problemas.push(`«${n.name}» (página «${pg.name}») es un marco suelto: tiene que ser una instancia de una ventana base`);
  }
}

return problemas;

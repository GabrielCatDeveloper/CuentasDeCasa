---
id: F7
titulo: Prototipo: aire entre el avatar y el nombre, «Tú» al lado de la casilla y el interruptor de «Responsables» a la izquierda
estado: pendiente
quien: flash
depende: F6
intentos: 0
reintentos: 3
criterio: make diseno && make diseno-lint && openpencil eval design/ui.fig --code "const p = figma.root.children.find(p => p.name.startsWith('03')); const err = []; const bb = n => n.absoluteBoundingBox; const s = p.findAll(n => n.name === 'Pantalla · Responsables del gasto' && n.type === 'INSTANCE')[0]; if (!s) throw new Error('falta Responsables del gasto'); const ana = s.findAll(n => n.type === 'TEXT' && n.characters === 'Ana')[0]; const fila = ana && ana.parent && ana.parent.parent; const av = fila && fila.findAll(n => n.name === 'Avatar · Fila')[0]; if (!ana || !av) err.push('falta Ana o su avatar'); else { const hueco = bb(ana).x - (bb(av).x + bb(av).width); if (hueco < 10) err.push('entre avatar y nombre hay ' + Math.round(hueco) + ' px'); } const tu = s.findAll(n => n.type === 'TEXT' && n.characters === 'Tú')[0]; const cas = fila && fila.findAll(n => n.type === 'INSTANCE' && n.mainComponent && n.mainComponent.name.startsWith('Estado=Marcada'))[0]; if (!tu || !cas) err.push('falta Tú o la casilla de Ana'); else { const dy = Math.abs((bb(tu).y + bb(tu).height / 2) - (bb(cas).y + bb(cas).height / 2)); if (dy > 4) err.push('Tú y la casilla no están a la misma altura (' + Math.round(dy) + ')'); if (bb(tu).x + bb(tu).width > bb(cas).x) err.push('Tú no está a la izquierda de la casilla'); } const it = s.findAll(n => n.name === 'Interruptor · Todos los que participan')[0]; if (!it) err.push('falta el interruptor'); else if (bb(it).x - bb(s).x > 20) err.push('el interruptor empieza en x=' + Math.round(bb(it).x - bb(s).x)); if (err.length) throw new Error(err.join(' | '));" >/dev/null
---

# Detalles de la fila de persona y de «Responsables»

## Objetivo

Tras F6 quedan tres detalles en las pantallas de gastos (se ven en
`design/vistas/pantallas/responsables-del-gasto.png` y `gasto.png`):

1. **El nombre va pegado al avatar**: en la `Fila de persona` no hay aire entre `Avatar · Fila` y
   el nombre, aunque el componente pide `itemSpacing = ESPACIO_3`. Tiene que haber **12 px** (busca
   por qué se pierde: probablemente algo que F6 cambió en `Cuerpo · Fila` o en el avatar).
2. **«Tú» va encima de la casilla** en la fila de Ana: tiene que ir **a la izquierda** de la
   casilla, a la misma altura (centrados en vertical), con `ESPACIO_2` entre los dos. Se arregla en
   el componente (las variantes `Casilla=Marcada` y `Casilla=Sin marcar`: `Texto · Estado` y la
   casilla, en una fila horizontal), no en la pantalla.
3. **El interruptor «Todos los que participan» sale centrado**: tiene que empezar a la izquierda,
   alineado con el texto de arriba y con las filas (x = 16 en la pantalla), ocupando el ancho.

Lee `.opencode/skills/cdc-ejecutar/SKILL.md`, `cdc-prototipo` y `cdc-accesibilidad`.

## Ficheros

`design/build/20-componentes.js` (la `Fila de persona`), `design/build/44-responsables.js` (el
interruptor), `design/ui.fig`, las vistas (`make diseno-vistas`) y `ESTADO.md` (la nota).

## Cómo se comprueba

El criterio mide en «Responsables del gasto»: ≥ 10 px entre el avatar de Ana y su nombre, «Tú» a la
izquierda de la casilla y a su misma altura, y el interruptor empezando a ≤ 20 px del borde. Mira
además las miniaturas de «Responsables del gasto», «Gasto» y «Gasto por aceptar» y di en el informe
que las has mirado.

## Al terminar

Ficheros tocados y la salida del criterio.

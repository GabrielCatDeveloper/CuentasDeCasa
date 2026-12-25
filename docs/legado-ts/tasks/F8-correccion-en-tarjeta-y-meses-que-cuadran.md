---
id: F8
titulo: Prototipo: «Corrección por aprobar» en una tarjeta y «Corrección pendiente» con los tres meses pagados
estado: hecha
quien: flash
depende: F7
intentos: 0
reintentos: 3
criterio: make diseno && make diseno-lint && openpencil eval design/opendesign/figma/ --code "const p = figma.root.children.find(p => p.name.startsWith('03')); const err = []; const bb = n => n.absoluteBoundingBox; const dentro = (a, b) => bb(a).x >= bb(b).x - 1 && bb(a).y >= bb(b).y - 1 && bb(a).x + bb(a).width <= bb(b).x + bb(b).width + 1 && bb(a).y + bb(a).height <= bb(b).y + bb(b).height + 1; const a = p.findAll(n => n.name === 'Pantalla · Corrección por aprobar' && n.type === 'INSTANCE')[0]; if (!a) err.push('falta Corrección por aprobar'); else { const tx = a.findAll(n => n.type === 'TEXT' && n.characters.startsWith('Ana quiere cambiar'))[0]; const av = a.findAll(n => n.name === 'Avatar · Ana')[0]; const ap = a.findAll(n => n.type === 'TEXT' && n.characters === 'Aprobar')[0]; const re = a.findAll(n => n.type === 'TEXT' && n.characters === 'Rechazar')[0]; let tj = tx && tx.parent; while (tj && !(tj.strokes && tj.strokes.length)) tj = tj.parent; if (!tx || !av || !ap || !re) err.push('falta el texto, el avatar o los botones'); else if (!tj || bb(tj).width > 362 || bb(tj).height > 320) err.push('el texto no va en una tarjeta'); else { if (!dentro(av, tj) || !dentro(ap, tj) || !dentro(re, tj)) err.push('el avatar y los dos botones tienen que ir dentro de la tarjeta del texto'); if (bb(tx).x - (bb(av).x + bb(av).width) < 10) err.push('el texto no va a la derecha del avatar con aire'); if (bb(ap).y < bb(tx).y + bb(tx).height) err.push('los botones van debajo del texto'); } } const c = p.findAll(n => n.name === 'Pantalla · Corrección pendiente' && n.type === 'INSTANCE')[0]; if (!c) err.push('falta Corrección pendiente'); else { const t = c.findAll(n => n.type === 'TEXT').map(n => n.characters); for (const m of ['diciembre de 2026', 'noviembre de 2026', 'octubre de 2026', 'septiembre de 2026']) if (!t.includes(m)) err.push('Corrección pendiente: falta ' + m); const pag = c.findAll(n => n.type === 'INSTANCE' && n.mainComponent && n.mainComponent.name.startsWith('Estado=Pagado') && n.mainComponent.parent && n.mainComponent.parent.name === 'Fila de mes').length; if (pag !== 3) err.push('Corrección pendiente: hay ' + pag + ' meses pagados (tienen que ser 3)'); } if (err.length) throw new Error(err.join(' | '));" >/dev/null
---

# «Corrección por aprobar» en una tarjeta y «Corrección pendiente» con los tres meses pagados

## Objetivo

Al mirar las vistas de F5 (`design/opendesign/referencia/correccion-por-aprobar.png` y
`correccion-pendiente.png`) quedan dos cosas:

1. **«Corrección por aprobar» está suelta**: el avatar de Ana va solo en una línea, el texto debajo
   y los botones debajo, sin tarjeta. Tiene que ser **una tarjeta** (fondo `bg/surface`, borde
   `border/subtle`, `RADIO_MD`, relleno `ESPACIO_4`), como la de «Por aceptar» de «Mis deudas»
   después de F7:
   - arriba, una fila con `Avatar · Ana` a la izquierda y el texto «Ana quiere cambiar «Jabon» por
     «Jabón de manos» en 3 meses ya pagados.» a la derecha (`ESPACIO_3` entre los dos, el texto se
     estira y se parte en líneas);
   - debajo, **dentro de la misma tarjeta**, la fila de botones «Aprobar» y «Rechazar», que se
     reparten el ancho.

   Los textos no cambian ni una coma.

2. **«Corrección pendiente» no cuadra**: el texto habla de los meses pagados («Los meses pagados
   siguen como «Jabon» hasta que otra persona lo apruebe.») y el aviso de «Editar «Jabón»» dice que
   son **3**, pero la lista solo enseña uno pagado. La sección «Meses» lleva **cuatro** filas
   (`filaDeMesEn`), en este orden:

   | Capa | Estado | Mes | Importe |
   |---|---|---|---|
   | `Fila · Diciembre` | `Pendiente` | `diciembre de 2026` | `4,50 €` |
   | `Fila · Noviembre` | `Pagado` | `noviembre de 2026` | `3,00 €` |
   | `Fila · Octubre` | `Pagado` | `octubre de 2026` | `3,00 €` |
   | `Fila · Septiembre` | `Pagado` | `septiembre de 2026` | `3,00 €` |

   El resto de la pantalla (el distintivo «Cambio de nombre por aprobar», el texto, el título
   «Meses») no cambia.

Lee `.opencode/skills/cdc-ejecutar/SKILL.md`, `cdc-prototipo` y `cdc-accesibilidad`.

## Ficheros

`design/opendesign/pantallas/`, `design/opendesign/figma/`, las vistas (`make diseno-vistas`) y
`ESTADO.md` (la nota).

## Cómo se comprueba

El criterio mide en «Corrección por aprobar» que el avatar, el texto y los dos botones van dentro de
la misma tarjeta (el texto a la derecha del avatar, con al menos 10 px, y los botones debajo), y en
«Corrección pendiente» que salen los cuatro meses y que tres filas de mes llevan `Estado=Pagado`. Mira además las
dos miniaturas y di en el informe que las has mirado (que no se corte ningún texto y que la pantalla
no se salga por abajo).

## Al terminar

Ficheros tocados y la salida del criterio.

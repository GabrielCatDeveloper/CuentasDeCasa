---
id: F11
titulo: Prototipo: los plazos dentro de la tarjeta de la casa y «Cambiar meses» al lado del título de la temporada
estado: hecha
quien: flash
depende: D11.7
intentos: 1
reintentos: 3
criterio: make diseno && make diseno-lint && openpencil eval design/opendesign/figma/ --code "const p = figma.root.children.find(p => p.name.startsWith('03')); const err = []; const bb = n => n.absoluteBoundingBox; const dentro = (a, b) => bb(a).x >= bb(b).x - 1 && bb(a).y >= bb(b).y - 1 && bb(a).x + bb(a).width <= bb(b).x + bb(b).width + 1 && bb(a).y + bb(a).height <= bb(b).y + bb(b).height + 1; const s = p.findAll(x => x.name === 'Pantalla · Casa con plan de pagos' && x.type === 'INSTANCE')[0]; if (!s) err.push('falta Casa con plan de pagos'); else { const t1 = s.findAll(x => x.type === 'TEXT' && x.characters === '40,00 € antes del 10 de diciembre')[0]; const t2 = s.findAll(x => x.type === 'TEXT' && x.characters === '50,00 € antes del 10 de enero')[0]; const imp = s.findAll(x => x.type === 'TEXT' && x.characters === '90,00 €')[0]; if (!t1 || !t2 || !imp) err.push('Casa con plan de pagos: faltan los textos de los plazos o el importe'); else { let tj = imp.parent; while (tj && !(tj.strokes && tj.strokes.length)) tj = tj.parent; if (!tj) err.push('Casa con plan de pagos: el importe no va en una tarjeta'); else { if (!dentro(t1, tj)) err.push('el plazo 1 no va dentro de la tarjeta'); if (!dentro(t2, tj)) err.push('el plazo 2 no va dentro de la tarjeta'); if (bb(t2).y < bb(t1).y + bb(t1).height - 1) err.push('el plazo 2 no va debajo del 1'); } } } const g = p.findAll(x => x.name === 'Pantalla · Gasto variable por temporadas' && x.type === 'INSTANCE')[0]; if (!g) err.push('falta Gasto variable por temporadas'); else { const ti = g.findAll(x => x.type === 'TEXT' && x.characters === 'De mayo a septiembre')[0]; const cm = g.findAll(x => x.type === 'TEXT' && x.characters === 'Cambiar meses')[0]; if (!ti || !cm) err.push('faltan «De mayo a septiembre» o «Cambiar meses»'); else { const cy = a => bb(a).y + bb(a).height / 2; if (Math.abs(cy(ti) - cy(cm)) > 6) err.push('«Cambiar meses» no va en la fila del título'); if (bb(cm).x < bb(ti).x + bb(ti).width) err.push('«Cambiar meses» no va a la derecha del título'); } } if (err.length) throw new Error(err.join(' | '));" >/dev/null
---

# Los plazos dentro de la tarjeta y «Cambiar meses» al lado del título

## Objetivo

Al mirar las vistas de D11.6 y D11.7 quedan dos fallos:

1. **`Casa con plan de pagos`** (`design/opendesign/pantallas/` o donde la dibujó D11.6): el segundo
   plazo, «50,00 € antes del 10 de enero», sale **fuera** de la tarjeta, debajo de ella, suelto. Los
   dos plazos van **dentro** de la tarjeta «Aún tienes que poner en el bote», debajo del importe,
   uno por línea («40,00 € antes del 10 de diciembre» y debajo «50,00 € antes del 10 de enero»), con
   el mismo estilo los dos. La tarjeta crece lo que haga falta.
2. **`Gasto variable por temporadas`** (D11.7): en la tarjeta «De mayo a septiembre», el botón
   «Cambiar meses» sale en una línea propia debajo del título. Va **en la misma fila que el título**,
   a su derecha (el título a la izquierda, el botón a la derecha), como dice la épica D11
   (sección 9).

Los textos no cambian ni una coma. Lee `.opencode/skills/cdc-ejecutar/SKILL.md`, `cdc-prototipo` y
`cdc-accesibilidad`.

## Ficheros

Los de las pantallas de D11.6 y D11.7 en `design/build/`, `design/opendesign/figma/`, las vistas (`make
diseno-vistas`) y `ESTADO.md` (la nota).

## Al terminar

Ficheros tocados, la salida del criterio y que has mirado las miniaturas de `casa-con-plan-de-pagos`
y `gasto-variable-por-temporadas` (que no se corte ningún texto y nada se salga).

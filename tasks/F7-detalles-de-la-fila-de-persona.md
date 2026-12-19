---
id: F7
titulo: Prototipo: aire entre el avatar y el nombre, «Tú» al lado de la casilla, el interruptor de «Responsables» a la izquierda, botones de diálogo con margen y la cuota del mes en tono neutro, y en las deudas: los botones dentro de la tarjeta y la balanza en «Sin deudas»; «Crear código» al invitar
estado: hecha
quien: flash
depende: F6
intentos: 2
reintentos: 3
criterio: make diseno && make diseno-lint && openpencil eval design/opendesign/figma/ --code "const p = figma.root.children.find(p => p.name.startsWith('03')); const err = []; const bb = n => n.absoluteBoundingBox; const s = p.findAll(n => n.name === 'Pantalla · Responsables del gasto' && n.type === 'INSTANCE')[0]; if (!s) throw new Error('falta Responsables del gasto'); const ana = s.findAll(n => n.type === 'TEXT' && n.characters === 'Ana')[0]; const fila = ana && ana.parent && ana.parent.parent; const av = fila && fila.findAll(n => n.name === 'Avatar · Fila')[0]; if (!ana || !av) err.push('falta Ana o su avatar'); else { const hueco = bb(ana).x - (bb(av).x + bb(av).width); if (hueco < 10) err.push('entre avatar y nombre hay ' + Math.round(hueco) + ' px'); } const tu = s.findAll(n => n.type === 'TEXT' && n.characters === 'Tú')[0]; const cas = fila && fila.findAll(n => n.type === 'INSTANCE' && n.mainComponent && n.mainComponent.name.startsWith('Estado=Marcada'))[0]; if (!tu || !cas) err.push('falta Tú o la casilla de Ana'); else { const dy = Math.abs((bb(tu).y + bb(tu).height / 2) - (bb(cas).y + bb(cas).height / 2)); if (dy > 4) err.push('Tú y la casilla no están a la misma altura (' + Math.round(dy) + ')'); if (bb(tu).x + bb(tu).width > bb(cas).x) err.push('Tú no está a la izquierda de la casilla'); } const it = s.findAll(n => n.name === 'Interruptor · Todos los que participan')[0]; if (!it) err.push('falta el interruptor'); else if (bb(it).x - bb(s).x > 20) err.push('el interruptor empieza en x=' + Math.round(bb(it).x - bb(s).x)); const e = p.findAll(n => n.name === 'Pantalla · Eliminar el pago' && n.type === 'INSTANCE')[0]; const txt = e && e.findAll(n => n.type === 'TEXT' && n.characters === 'Este y los siguientes')[0]; let btn = txt && txt.parent; while (btn && btn.type !== 'INSTANCE') btn = btn.parent; if (!txt || !btn) err.push('falta el botón «Este y los siguientes»'); else { const izq = bb(txt).x - bb(btn).x; const der = (bb(btn).x + bb(btn).width) - (bb(txt).x + bb(txt).width); if (izq < 12 || der < 12) err.push('«Este y los siguientes» va justo: ' + Math.round(izq) + ' / ' + Math.round(der) + ' px'); } const cu = p.findAll(n => n.name === 'Pantalla · Tu cuota' && n.type === 'INSTANCE')[0]; const tj = cu && cu.findAll(n => n.type === 'INSTANCE' && n.mainComponent && n.mainComponent.name.startsWith('Tono='))[0]; if (!tj) err.push('Tu cuota: falta la tarjeta'); else if (!tj.mainComponent.name.startsWith('Tono=Neutro')) err.push('Tu cuota: la tarjeta es ' + tj.mainComponent.name); const md = p.findAll(n => n.name === 'Pantalla · Mis deudas' && n.type === 'INSTANCE')[0]; if (!md) err.push('falta Mis deudas'); else { const mt = md.findAll(n => n.type === 'TEXT' && n.characters === 'Marta te debe')[0]; let f = mt && mt.parent; while (f && !f.findAll(n => n.name === 'Avatar · Fila').length) f = f.parent; const av2 = f && f.findAll(n => n.name === 'Avatar · Fila')[0]; if (!mt || !av2) err.push('Mis deudas: falta Marta o su avatar'); else { const h2 = bb(mt).x - (bb(av2).x + bb(av2).width); if (h2 < 10) err.push('Mis deudas: entre avatar y nombre hay ' + Math.round(h2) + ' px'); } const bt = md.findAll(n => n.type === 'TEXT' && n.characters.startsWith('Bea dice'))[0]; const ac = md.findAll(n => n.type === 'TEXT' && n.characters === 'Aceptar')[0]; let tj2 = bt && bt.parent; while (tj2 && !(tj2.strokes && tj2.strokes.length)) tj2 = tj2.parent; if (!bt || !ac || !tj2) err.push('Mis deudas: falta la tarjeta de Bea o «Aceptar»'); else if (bb(ac).y < bb(tj2).y || bb(ac).y + bb(ac).height > bb(tj2).y + bb(tj2).height) err.push('Mis deudas: «Aceptar» va fuera de la tarjeta de Bea'); } const ev = p.findAll(n => n.name === 'Estado vacío · Sin deudas')[0]; const vis = n => { while (n && n !== ev) { if (n.visible === false) return false; n = n.parent; } return true; }; if (!ev) err.push('falta el estado vacío de Sin deudas'); else { if (ev.findAll(n => n.name === 'b3' && vis(n)).length) err.push('Sin deudas: el icono sigue siendo el de gastos'); if (!ev.findAll(n => n.name === 'arm' && vis(n)).length) err.push('Sin deudas: falta el icono de la balanza'); } const iv = p.findAll(n => n.name === 'Pantalla · Invitar con un código' && n.type === 'INSTANCE')[0]; const vis2 = n => { while (n && n !== iv) { if (n.visible === false) return false; n = n.parent; } return true; }; if (!iv) err.push('falta Invitar con un código'); else { const tv = iv.findAll(n => n.type === 'TEXT' && vis2(n)).map(n => n.characters); if (!tv.includes('Crear código')) err.push('Invitar con un código: falta «Crear código»'); if (tv.includes('Guardar')) err.push('Invitar con un código: sigue diciendo «Guardar»'); } if (err.length) throw new Error(err.join(' | '));" >/dev/null
---

# Detalles de la fila de persona y de «Responsables»

## Objetivo

Tras F6 quedan tres detalles en las pantallas de gastos (se ven en
`design/opendesign/referencia/responsables-del-gasto.png` y `gasto.png`):

1. **El nombre va pegado al avatar**: en la `Fila de persona` no hay aire entre `Avatar · Fila` y
   el nombre, aunque el componente pide `itemSpacing = ESPACIO_3`. Tiene que haber **12 px** (busca
   por qué se pierde: probablemente algo que F6 cambió en `Cuerpo · Fila` o en el avatar).
2. **«Tú» va encima de la casilla** en la fila de Ana: tiene que ir **a la izquierda** de la
   casilla, a la misma altura (centrados en vertical), con `ESPACIO_2` entre los dos. Se arregla en
   el componente (las variantes `Casilla=Marcada` y `Casilla=Sin marcar`: `Texto · Estado` y la
   casilla, en una fila horizontal), no en la pantalla.
3. **El interruptor «Todos los que participan» sale centrado**: tiene que empezar a la izquierda,
   alineado con el texto de arriba y con las filas (x = 16 en la pantalla), ocupando el ancho.

4. **Los botones de la fila de un diálogo van justos**: en «Eliminar el pago» el texto «Este y los
   siguientes» toca los bordes de su botón. Los botones de la `Tarjeta · Diálogo` tienen que dejar
   **al menos 16 px** a cada lado del texto (que el botón crezca con su texto, o que los dos botones
   se repartan el ancho de la fila si no cabe). Se arregla en la tarjeta del diálogo
   (`30-ventanas.js`) o en el `Botón`, no en la pantalla.

5. **La cuota del mes no es una deuda**: en «Tu cuota» (D8.2, `design/opendesign/pantallas/`) la
   `Tarjeta de importe` «Este mes te toca poner» «38,94 €» va en `Tono=Debe` (rojo). Pero lo que
   toca poner este mes no es deber nada («lo que no se ha pagado no ha pasado»): va en
   **`Tono=Neutro`** (mismo tamaño, mismos textos). El rojo queda para un saldo que de verdad se
   debe.

6. **El avatar también va pegado en las deudas**: las filas de «Mis deudas» (D9.2,
   `design/opendesign/pantallas/`) son `Fila de persona`, así que el arreglo del punto 1 las
   tiene que dejar bien también a ellas (≥ 10 px entre el avatar de Marta y «Marta te debe»).

7. **«Aceptar» y «Rechazar» van fuera de la tarjeta**: en «Mis deudas», en «Por aceptar», la fila
   de Bea es una tarjeta y los dos botones quedan debajo, sueltos. Tienen que ir **dentro** de la
   misma tarjeta que «Bea dice que le debes 20,00 €», debajo del texto: el borde y el fondo de
   tarjeta los lleva `Item · Por aceptar` (y la fila de dentro, sin borde ni fondo propios), con
   el mismo relleno que el resto de las filas.

8. **«Sin deudas» lleva el icono de los gastos**: el `Estado vacío` dibuja siempre el icono
   `report` (las barras, el de la pestaña «Gastos»). En «Sin deudas» tiene que ir el icono
   **`scale`** (la balanza); «Sin gastos» sigue con `report`. Como dentro de una instancia no se
   puede añadir una capa, haz que el componente lo permita (por ejemplo, el conjunto
   `Estado vacío` con una propiedad `Icono=Gastos|Deudas`), no un icono pintado encima.

9. **«Invitar con un código» no guarda nada: crea un código**. El botón principal de la barra de
   acciones dice «Guardar» (el de la `Ventana · Formulario`); en esta pantalla tiene que decir
   **«Crear código»** («Cancelar» se queda). Se cambia en la pantalla (`design/opendesign/pantallas/`,
   en la instancia), **no** en el componente: el resto de formularios siguen con «Guardar».

Lee `.opencode/skills/cdc-ejecutar/SKILL.md`, `cdc-prototipo` y `cdc-accesibilidad`.

## Ficheros

`design/opendesign/components.html` (la `Fila de persona`), `design/opendesign/pantallas/` (el
interruptor), `design/opendesign/components.html` (los botones del diálogo), `design/opendesign/pantallas/` (la tarjeta de «Tu cuota»), `design/opendesign/pantallas/` (la tarjeta de «Por aceptar» y el estado vacío de «Sin deudas»), `design/opendesign/pantallas/` (el botón «Crear código»), `design/opendesign/figma/`, las vistas (`make diseno-vistas`) y `ESTADO.md` (la nota).

## Cómo se comprueba

El criterio mide en «Responsables del gasto»: ≥ 10 px entre el avatar de Ana y su nombre, «Tú» a la
izquierda de la casilla y a su misma altura, el interruptor empezando a ≤ 20 px del borde , ≥ 12 px a cada lado de «Este y los siguientes» y la tarjeta de «Tu cuota» en `Tono=Neutro`; en «Mis deudas», ≥ 10 px entre el avatar de Marta y su texto y «Aceptar» dentro de la tarjeta de Bea; en «Sin deudas», la balanza y no las barras; en «Invitar con un código», «Crear código» y no «Guardar». Mira
además las miniaturas de «Responsables del gasto», «Gasto», «Gasto por aceptar», «Mis deudas» y «Sin deudas» y di en el informe
que las has mirado.

## Al terminar

Ficheros tocados y la salida del criterio.

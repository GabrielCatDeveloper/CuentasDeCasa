# Notas de D6 · Para el principal

Decisiones que la épica D6 **no da** y que hubo que tomar para poder escribir los briefs. Están
elegidas de forma que no se note, pero si prefieres otra cosa, se cambian en los briefs (y en las
pantallas).

## 1 · El «Selector» de D2 se queda como está, y hay otro para más de tres opciones

El `Selector` de D2 tiene **tres** segmentos fijos («Fijo», «Variable», «Asignado»). D6 lo necesita
con **tres** opciones («Fijo · Variable · Puntual»), con **cuatro** («Todos · Fijos · Variables ·
Puntuales») y con **cinco** («Cada mes · Cada dos meses · Cada tres meses · Cada seis meses · Cada
año»).

**Lo que se ha hecho**: el `Selector` de D2 **no se toca** (lo usan `Añadir a alguien` y `Miembro`, de
D5) y se añade un conjunto nuevo, `Selector de opciones`, con cuatro variantes (`Cantidad=4` y
`Cantidad=5`, cada una cerrada y abierta). Los segmentos se llaman `Segmento · 1` … `Segmento · N` y
sus textos `Texto · 1` … `Texto · N`, porque el texto cambia en cada pantalla.

**Lo que hay que confirmar**: que el `Selector` de D2 siga con tres opciones y que el nuevo sea otro
conjunto. La otra opción era ampliar el de D2 y que el `Segmento · 1` de D5 quedara con tres huecos
vacíos.

## 2 · Los segmentos del desplegable se reparten en dos filas

Un desplegable de cuatro o cinco opciones **no cabe** en una fila de 358 px con segmentos de 100 px
(caben tres: 3 × 100 + 2 × 4 = 308). Lo que se ha hecho: los segmentos **se reparten en dos filas**
(`layoutWrap: 'WRAP'`) y su ancho **es el que necesita el texto**, no 100 fijos (para que «Cada dos
meses» quepa). En `Todos · Fijos · Variables · Puntuales` se ven tres arriba y uno abajo.

**Lo que hay que confirmar**: que el alto del desplegable pueda ser de dos filas. La alternativa era
un desplegable que se abre a pantalla completa.

## 3 · En los formularios, el desplegable de periodo va cerrado

«¿Cada cuánto?» tiene **cinco** opciones. Si el desplegable se dibuja **abierto** (con las cinco
opciones a la vista), ocupa **tres filas** (~140 px) y el formulario de «Nuevo gasto variable» se va
a **724 px**, y el hueco visible de la `Ventana · Formulario` son **652 px** (724 del hueco menos los
72 de la barra de acciones). La fila de «Responsables» se escondería detrás de la barra.

**Lo que se ha hecho**: en los tres formularios de «Nuevo gasto» y en «Editar gasto», el desplegable
de periodo va **cerrado** (se ve el periodo elegido: «Cada año», «Cada mes»). El desplegable **de
tipo** (Fijo · Variable · Puntual) sí va **abierto**, que es lo que muestra la épica.

**Lo que hay que confirmar**: que en los formularios el desplegable vaya cerrado. Si prefieres verlo
abierto, hay que quitar cosas de los formularios (el aviso de «Editar gasto», el selector de tipo) o
hacer la pantalla más alta.

## 4 · «Editar gasto» no lleva el selector de tipo

Al editar un gasto **no se cambia su tipo** (fijo, variable o puntual): el tipo ya se ve en la
pantalla `Gasto» («3,00 € · Cada mes · Variable»). Además, el `Selector` abierto son 104 px y el
formulario **no cabía** con él: la fila de «Responsables» se escondía detrás de la barra de acciones.

Por lo mismo, «Editar gasto» **no lleva** el título de sección «¿Cuánto suele ser?» ni la ayuda
«Mejor con margen: si sobra, se descuenta el mes siguiente.» (esa es del gasto **nuevo**, donde
explica una decisión que se está tomando) y el aviso va **arriba**, no abajo: explica qué va a
cambiar antes de cambiarlo.

**Lo que hay que confirmar**: que al editar no se cambie el tipo del gasto.

## 5 · Las partes del jabón: 1,00 € cada uno

La pantalla `Gasto` dice «responsables con sus partes» y `Gasto pagado` dice «las partes de cada
uno», pero **la épica no da las cifras**. El jabón de 3,00 € es de los tres de «Piso Gràcia» (Ana,
Bea y Carlos) a partes iguales: **1,00 €** cada uno (300 céntimos / 3 = 100).

## 6 · El rango del jabón en «Editar gasto»

`Editar gasto` dice «Los campos del gasto con «Importe» «4,50 €»», pero **no dice qué pasa con el
rango** de un gasto variable. Lo que se ha hecho: el rango es **«Desde» 3,00 €** y **«Hasta»
4,50 €** (el máximo del rango es lo que se prevé, y lo previsto pasa a 4,50 €) y el «Se prevé» en
4,50 €.

**Lo que hay que confirmar**: si al editar un gasto variable también se edita su rango, o si el
rango se queda como estaba.

## 7 · «Pintura del salón» y el mes de los puntuales

El gasto puntual «Pintura del salón» (180,00 €) **no tiene mes** en las pantallas de D6: solo
aparece en la lista de `Gastos`, con el detalle «Una vez». En el formulario, el campo es «¿Cuándo?»
con «diciembre de 2026».

**Lo que hay que confirmar**: si el puntual lleva un «¿Cuándo?» con un mes (como está) o con una
fecha concreta.

## 8 · «Sin gastos» y «Rechazar el gasto» no salen en ningún recorrido

Las dos pantallas están en la tabla de la épica, pero **no** en `design/opendesign/recorridos.json` (que no se
toca): «Sin gastos» y «Rechazar el gasto» se dibujan y existen, pero salen en la sección «Sin
recorrido» de «03 · Pantallas» y en el apartado «Pantallas que no están en ningún recorrido» de
`design/opendesign/indice.html`.

**Lo que hay que confirmar**: si quieres que entren en algún recorrido, hay que tocar
`design/opendesign/recorridos.json` (eso es cosa del principal, no de las subtareas).

## 9 · El texto de la casilla y el del interruptor

El `Interruptor` de D2 pone el interruptor **antes** del texto (pista a la izquierda, etiqueta a la
derecha). En «Responsables del gasto» eso da «No · Todos los que participan», con el texto de la
etiqueta a la derecha del interruptor. La épica lo describe como «opción «Todos los que participan»
con `Interruptor` No», que es lo mismo.

La `Casilla` nueva **no lleva texto**: el nombre de la persona ya dice de quién es la casilla, y el
texto «Marcada» **no cabía** en el hueco de 24 px y se cortaba («irca»).

## 10 · Las cifras de «Te tocaría»

En `Te toca aceptar`, Bea paga **6,50 €** de los 12,99 € de «Netflix» (la épica lo da). El reparto es
a partes iguales entre Ana y Bea: 1299 céntimos / 2 = 649,5, así que **Ana paga 6,49 €** y **Bea
6,50 €** (el céntimo que sobra va a Bea, por el reparto por resto mayor del servidor).

## 11 · En «Gasto por aceptar» el texto va solo en el distintivo

El distintivo de estado ya lleva icono **y** texto («Aceptado» / «Por aceptar»), así que la fila
**no** repite ese texto en un `Texto · Estado` aparte: salía dos veces («Aceptado» dos veces en la
misma fila).

## 12 · Tres componentes nuevos, porque no había casilla ni filas de gasto ni de mes

En `20-componentes.js` (D2) **no hay** ninguna casilla, ni una fila con avatar **y** casilla, ni una
fila con importe **y** distintivo, ni una fila de mes, ni un selector con más de tres opciones. D6.1
los añade: `Casilla`, `Fila de persona`, `Fila de gasto`, `Fila de mes` y `Selector de opciones`.

**Lo que hay que confirmar**: los nombres de esos conjuntos y de sus variantes, y que la
`Fila de persona` traiga el distintivo de estado **ya puesto** (dentro de una instancia no se puede
añadir una capa, solo cambiarla).

## Respuestas del principal (06/12/2026)

- **1–7 y 9–12**: aceptadas tal como están. Al editar no se cambia el tipo del gasto; el rango de
  un variable sí se edita; el puntual lleva «¿Cuándo?» con un mes.
- **8**: «Sin gastos» y «Rechazar el gasto» entran en el recorrido «8 · Añadir un gasto»: empieza en
  «Sin gastos» (en lugar de «Gastos») y, tras «Te toca aceptar», sale «Rechazar el gasto» (lo que
  pasaría si Bea lo rechazara). `design/opendesign/recorridos.json` y el brief de D6.6 ya lo dicen.

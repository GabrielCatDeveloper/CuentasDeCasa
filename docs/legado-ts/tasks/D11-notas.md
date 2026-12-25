# Notas de D11 · Las ideas de la revisión del prototipo

Decisiones que la épica **no** da y que son del principal. Lo que sí da, se copia letra por letra.

## 1 · El botón «+» flotante: el «+» ya era un icono

La épica dice: «**Componente nuevo en D2: `Botón flotante`**: un círculo de 56 × 56 con el fondo del botón
Primario, el icono «+» (**nuevo en D2 si no está**, del mismo trazo)».

En `design/opendesign/scripts/regenerar-pantallas.py` **ya está** el icono `plus` (línea 319): dos barras, una vertical de 3 × 16
y otra horizontal de 16 × 3, con las puntas redondeadas (`cornerRadius: 2`). **Se reutiliza ese** y no
se dibuja otro «+»: el epic dice «nuevo en D2 **si no está**», y está.

## 2 · El «ojo» sí es un icono nuevo

El icono del botón de la contraseña **no existía**: en `ICONS` (`design/opendesign/scripts/regenerar-pantallas.py`) no hay ningún
ojo. Se añade uno con el mismo trazo que los demás (formas primitivas: un óvalo y una «lente»).

## 3 · El botón del ojo, sin texto visible

El `Botón` de D2 es un botón **con texto**. El botón del ojo es **solo un icono**, así que no puede ser
una instancia del `Botón` (su `Texto · Botón` es un texto de ejemplo, «Botón», que **no puede verse**).

**Lo que se ha dibujado**: un `frame` de **44 × 44** (el área pulsable mínima) con el icono dentro, y
con el **nombre de capa** `Botón · Ver la contraseña` / `Botón · Ocultar la contraseña`: ese nombre es el
**nombre accesible** («Ver la contraseña» / «Ocultar la contraseña»), que es lo que lee el frontend.

## 4 · El «Ojo tachado»

El icono de «Ocultar la contraseña» es el mismo ojo **con un trazo en diagonal encima**. No hay un icono
`eyeOff` aparte: el trazo se dibuja encima, con el ayudante `trazoGirado` de `20-componentes.js`
(línea 184), que ya coloca bien el giro en OpenPencil.

## 5 · «Está al día» es una `Tarjeta` con el ✓, no un `Aviso`

La épica dice «una tarjeta con la etiqueta «Estás al día» y el texto «No te queda nada por poner en el
bote.», con el icono de pagado de D2». Se usa el componente **`Tarjeta`** de D2 (que tiene `Texto ·
Título` y `Texto · Apoyo`), con el **✓** (`check`, el mismo trazo del `Distintivo de estado` «Pagado»)
en `tok('paid')` a la izquierda del título.

El `Aviso` de éxito de D2 también lleva el ✓, pero es un aviso, no una tarjeta: la épica dice «tarjeta».

## 6 · El chevron de las filas de «Miembros»

La `Fila de lista` de D2 solo puede llevar **una** cosa a la derecha: el importe, el distintivo o el
interruptor. El tipo `Simple` es el único con chevron, y **no** admite distintivo.

**Lo que se ha dibujado**: el chevron **dentro** de la fila, como una capa `Icono · Chevron` dibujada
con `chevronEn` (el mismo ayudante que usa el componente) y colocada en posición absoluta a 16 px del
borde derecho. El distintivo de rol se queda donde estaba.

**Lo que hay que confirmar**: que el chevron vaya **dentro** de la fila y no **al lado** de ella.

## 7 · «Sin casas» sin desplegable: una variante nueva de la `Barra superior`

La `Barra superior` de D2 tiene dos variantes (`Tipo=Principal` y `Tipo=Con volver`) y **no** hay
ninguna sin la zona de cambiar casa.

**Lo que se ha dibujado**: una tercera variante, **`Tipo=Sin casa`**, con la zona `Zona · Cambiar casa`
**sin el chevron dentro**. La zona **se queda** (para que la barra mida lo mismo), pero **sin** el
`Icono · Cambiar casa`.

**Lo que hay que confirmar**: que en «Sin casas» la barra diga «Mis casas» **sin** el chevron, y que el
resto de pantallas con casa **no** cambien.

## 8 · El botón «Cambiar» de «Archivo elegido»

La épica dice «un botón **Fantasma pequeño** «Cambiar»». El conjunto `Botón pequeño` de D9.1 **solo
tiene** los tipos `Primario` y `Peligro`, y **no se toca** en D11.

**Lo que se ha dibujado**: el `Botón` de D2 de tipo `Fantasma`, con `layoutSizingHorizontal = 'HUG'`
(que mida lo que su texto).

**Lo que hay que confirmar**: que el botón «Cambiar» sea el `Botón` de D2 y no el `Botón pequeño`.

## 9 · El texto de la nota de una deuda: «Las entradas del concierto»

La épica dice, para `Mis deudas` y `Deuda por aceptar», la nota **«Las entradas del concierto»** (con
«Las»), y para `Deuda`, **«La cena del sábado»**.

**Lo que se ha dibujado**: los textos **tal cual**, con «Las».

**Lo que NO se ha tocado**: el texto del **campo** «Nota (opcional)» de `Apuntar una deuda (lo ve Bea)`,
que sigue diciendo **«Entradas del concierto»** (sin «Las»): ese es lo que **escribe** la persona, no
lo que la app **enseña**.

**Lo que hay que confirmar**: que la app enseñe la nota con «Las» y que el campo de escribirla siga sin
«Las».

## 10 · «La cena del sábado · De 45,00 €»

En `Mis debts`, «Abiertas», el detalle de la fila de Marta pasa a ser **«La cena del sábado · De 45,00
€»**: la nota primero, el «De 45,00 €» después, con « · » (espacio, punto medio, espacio) en medio. Es
lo que dice la épica, literalmente.

## 11 · La nota de «Por aceptar» va en el detalle de la fila

La `Fila de persona` de D6.1 tiene un `Texto · Detalle` (el «@ana» del ejemplo), con el estilo
`Pequeño` y el color `text/secondary`: **exactamente** lo que la épica pide para la nota («`Pequeño`,
`text/secondary`»). Por eso la nota **no** es un texto suelto: es el detalle de la fila, y sale debajo
de «Bea dice que le debes 20,00 €» sin tocar nada más.

## 12 · El botón flotante, dentro de la pantalla y no del contenido

El botón flotante va **dentro de la pantalla** (la instancia de la ventana), con
`layoutPositioning = 'ABSOLUTE'`, a **16 px del borde derecho** y **16 px por encima de la barra de
pestañas** (la `x` = 318, la `y` = 708).

**Lo que se ha dibujado**: dentro de la pantalla, para que no dependa del contenido (que se comparte
entre pantallas).

**Lo que hay que confirmar**: que el botón flotante vaya en la pantalla y no en el «Contenido · …».

## Respuestas del principal (09/12/2026)

- **6**: el chevron dentro de la fila, sí, pero **sin pisar el distintivo**: la fila lleva 48 px de
  relleno a la derecha (16 + 24 del chevron + 8) y el distintivo acaba 8 px antes del chevron
  (D11.4 ya lo dice y su criterio lo mide).
- **9 y 10**: cambia (el error era de la épica). La app enseña la nota **tal como se escribió**: la
  de Bea es «Entradas del concierto» y la de Marta «Cena de cumpleaños» (la que ya sale en
  `Deuda`). En `Mis deudas`, la fila de Marta dice «Cena de cumpleaños · De 45,00 €». `Deuda` y
  `Deuda por aceptar` no cambian (como D11.8 ya estaba hecha con los textos de la épica, lo arregla F10).
- **1–5, 7, 8, 11 y 12**: aceptadas tal como están.

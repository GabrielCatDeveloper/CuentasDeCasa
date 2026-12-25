# Notas de D13 · Decisiones que la épica no da

Lo que la épica **sí** da se copia letra por letra en las subtareas. Aquí están las cosas que
**no** da y que son del principal.

## 1 · La opacidad del velo de los diálogos

La épica dice: «un rectángulo a pantalla completa con un token nuevo `overlay/scrim` (negro al 48 %
en claro y al 64 % en oscuro, en `10-tokens.js`)».

**Decisión de las subtareas**: el token `overlay/scrim` **lleva su propia transparencia**, y es
distinta en cada modo: `#0000007A` (48 %) en claro y `#000000A3` (64 %) en oscuro. Para eso,
`hexToRgb` (`design/opendesign/scripts/regenerar-pantallas.py`) acepta los hex de 8 dígitos y `tok()` pone ese alfa en la
**opacidad de la pintura** (no en el nodo), de modo que el velo **no** lleva `opacity` y cambia
solo con el modo.

> **Ojo**: una variable de color de OpenPencil guarda el color con su alfa, pero el generador solo
> escribía colores de 6 dígitos. Por eso se ha tenido que tocar `hexToRgb`. Si al final resultara
> que el generador no admite el alfa en la variable, **queda por decidir** si el velo lleva una
> opacidad fija (48 %) o si el token `overlay/scrim` se deja como dos variables distintas.

## 2 · El texto de la etiqueta «Tú» en las listas de personas

La épica dice: «en las listas de personas, la fila de quien mira lleva la etiqueta «Tú» (como ya
hace `Responsables del gasto`): Carlos en `Saldos` y `Ha sobrado` (es su saldo el de arriba), Ana en
`Miembros` y Carlos en `Miembros (lo ve Carlos)»».

**Decisión de las subtareas**: la etiqueta va en el **`Texto · Detalle`** de la fila (la línea de
abajo, debajo del nombre), y el detalle de ejemplo («@ana», «@carlos») **desaparece** de esa fila.

**Por qué no el `Texto · Estado`**, que es donde la pone `Responsables del gasto`:

- En `Responsables del gasto` las filas son de `Fila de persona` **con casilla**, y el
  `Texto · Estado` está **libre**.
- En `Saldos` y `Ha sobrado` las filas **también** son de `Fila de persona`, pero el
  `Texto · Estado` **está ocupado por el importe** («+2,56 €»), así que no cabe ahí.
- En `Miembros` y `Miembros (lo ve Carlos)` las filas son de **`Fila de lista`**, que **no** tiene
  `Texto · Estado` en absoluto.

**Lo que queda por decidir** (si al principal le parece mejor otro sitio): añadir una variante
nueva a la `Fila de lista` (un «Tipo=Con distintivo y tú») o un distintivo nuevo para la etiqueta
«Tú». Eso **tocaría** el componente `Fila de lista`, que es de D2.

## 3 · «Gastos» y las otras filas de la casa

La épica dice: «Se quita la fila **«Gastos»**: ya está en la pestaña de abajo» y «El resto de filas
(Saldos, Reservas del bote, Miembros, Reparto) se queda en su orden».

**Decisión de las subtareas**: la fila `Fila · Gastos` **se borra** de `Casa`, `Casa al día`,
`Casa con saldos` y `Casa con plan de pagos`, y **ninguna otra fila se toca ni se mueve**.

**Ojo**: la lista de filas de la épica («Saldos, Reservas del bote, Miembros, Reparto») **no
menciona** la fila «Aún tienes que poner en el bote», que en `Casa` y `Casa con plan de pagos` es
una **tarjeta** y en `Casa con saldos` es una **fila**. Esa **se queda**, en su sitio.

## 4 · El botón «Poner dinero» de la casa

La épica dice: «La tarjeta de arriba lleva, cuando hay algo por poner, un botón Primario
**«Poner dinero»** debajo del importe (y de los plazos, en la del plan de pagos)».

**Decisión de las subtareas**: el botón va **debajo de la tarjeta**, como **hijo del contenido**, no
**dentro** de ella. El motivo es técnico: dentro de una instancia de un componente no se pueden
añadir capas, así que un botón no puede meterse dentro de la `Tarjeta de importe` ni de la `Tarjeta
· Contenido`.

- En `Casa` y `Casa con plan de pagos` sale **debajo de la tarjeta**, y en la del plan de pagos
  **debajo de los plazos** (que están dentro de la tarjeta). Es lo que dice la épica.
- En `Casa con saldos` sale **debajo de la fila** `Fila · Aún tienes que poner` (que dice «38,94 €»).
  La tarjeta de `Casa` y la fila de `Casa con saldos` **no se unifican**: son cosas distintas y la
  épica no lo pide.

## 5 · Las filas de «Por pagar» de `Este mes`: el tipo nuevo

La épica dice: «las filas de «Por pagar» pierden el distintivo «Previsto» (la sección ya lo dice) y
llevan la flecha de que se pueden tocar».

**Decisión de las subtareas**: el conjunto `Fila de gasto` (que **no** tiene ninguna variante con
flecha) gana una variante nueva, **`Tipo=Con flecha`**: el cuerpo y el importe de la variante
`Normal`, **más** el chevron de la derecha, **sin** distintivo.

**Lo que queda por decidir**: si la flecha debería salir en **las cuatro** filas de «Por pagar» (la
del agua también), o solo en las tres que pierden el distintivo. La épica dice «las filas de «Por
pagar» pierden el distintivo «Previsto» y llevan la flecha», y el agua **no** tiene «Previsto»
(tiene «Aplazado de noviembre», que la épica dice que **se queda**). **Decisión de las subtareas**:
el agua **no** lleva flecha, porque es un cargo del mes pasado.

## 6 · El formulario de `Registro` con 16 de separación

La épica dice: «`Registro` y `Registro con errores`: 16 entre un campo (con su ayuda o su error) y
la etiqueta del siguiente; 4 entre la etiqueta, el campo y su ayuda; el título «Crear una cuenta»
con 16 por encima dentro de la tarjeta».

**Decisión de las subtareas**: `itemSpacing = 16`, `paddingTop = 16` y `paddingBottom = 8`. El
`Campo` conserva su `itemSpacing` interno de 4 (el de «entre la etiqueta, el campo y su ayuda»).

**Lo que pasa de verdad** (medido en `design/opendesign/figma/`): la tarjeta del acceso **siempre** mide lo
mismo (724 px, F2) y **recorta** lo que no cabe; con sus dos rellenos de 16 solo deja **692 px**.
Con 16 de separación, el contenido mide **756 px** en `Registro` y **848 px** en `Registro con
errores**: el botón «Crear la cuenta» queda **entero fuera de la tarjeta** en las dos pantallas, y
en `Registro con errores` el error del campo de ingresos se corta a media línea.

**Lo que se entrega**: 16 / 16 / **4** (el `paddingBottom` de 8 baja a 4, que es lo que la subtarea
deja bajar cuando el botón no cabe). No se baja la separación, no se toca la tarjeta y no se
cambia ningún texto. **Las subtareas no lo arreglan**: lo apuntan aquí.

**Lo que hay que decidir**: una tarjeta del acceso más alta, menos campos o menos separación.

## 7 · El texto de la capa del control segmentado

La épica dice: «cada segmento con nombre de capa `Opción · <texto>`».

**Decisión de las subtareas**: el marco del segmento dentro del componente `Control segmentado` se
llama **`Opción · <texto>`**, y su texto interior **`Texto · <texto>`**. El texto de ejemplo del
componente es «Uno», «Dos», «Tres» y «Cuatro», y cada pantalla cambia el texto y el nombre de las
capas.

## 8 · La variante de la `Fila de lista` con el icono del bote

La épica dice: «`Saldo de una persona`: las filas «Bote» llevan un icono de bote (nuevo en D2 si no
existe, del mismo trazo y tamaño que los demás) y las de gastos, sin icono».

**Decisión de las subtareas**: el icono del bote **no** existe en D2, así que se **crea** en
`design/opendesign/components.html` (función `boteEn`, la misma forma que `cruzEn` y `chevronEn`: un
marco con `trazoGirado`). La `Fila de lista` gana un tipo nuevo, **`Tipo=Con importe y bote`**: el
importe a la derecha y el icono del bote en vez del avatar.

**Lo que queda por decidir**: las filas de gastos de `Saldo de una persona` (`Fila · Luz` y `Fila ·
Internet`) **no llevan icono**, pero sí necesitan el avatar… **no**: la decisión de las subtareas es
que pasan al tipo `Simple` **sin avatar** (`sinAvatar`), porque en esas filas no hay ninguna
persona. Si al principal le parece mejor un tipo nuevo (`Tipo=Con importe sin icono`), habría que
añadirlo.

## 9 · El «Entendido» de `No puedes salir`

La épica dice: «`No puedes salir` igual: un solo botón «Entendido», Primario (hoy tiene «Cancelar» y
«Confirmar», y no hay nada que confirmar)».

**Decisión de las subtareas**: el `Botón · Cancelar` **se esconde** (como en los otros tres
diálogos) y el `Botón · Confirmar` se renombra a `Botón · Entendido`, con el texto «Entendido» y el
tipo `Primario`. El **nombre de la capa** pasa a ser `Botón · Entendido`, como en los otros tres.

## 10 · Lo que la pasada de `cdc-ux` ha visto en D13.8 y la épica no resuelve

Visto en las imágenes de `design/opendesign/referencia/` al cerrar D13.8. **No se arregla aquí**: lo
decide el principal.

- **`Sin casas`**: el icono de la casa se ve **cortado** (le faltan el lado derecho y el de abajo),
  y en **`Sin deudas`** el ✓ queda **desplazado**, sin centrar en su marco. Las dos cosas vienen de
  cómo dibuja el icono el `Estado vacío`: lo pone a 8 px dentro de su marco de 36 px y lo escala a
  36, así que el dibujo queda 8 px a la derecha y abajo y el marco recorta lo que se sale. Con las
  barras y la balanza (los dos iconos que ya había) apenas se notaba; la casa llega al borde de su
  cuadro y se corta, y el ✓ se ve descentrado.
- **`Mis deudas`**: hay **dos botones primarios** («Aceptar» en la tarjeta de «Por aceptar» y
  «Apuntar una deuda» abajo).
- **`Sin casas`**: el texto dice «pásale tu id» y en el resto de la app eso se llama «código de
  persona».
- **`Invitación no válida`**: el estado vacío queda **pegado arriba** de la tarjeta y debajo sobra
  media tarjeta.
- **`Saldo de una persona`**: las filas «Luz» e «Internet» se quedan **sin importe y con flecha**,
  porque el tipo `Simple` de la `Fila de lista` no lleva importe (la épica pide ese tipo y que los
  importes no cambien).

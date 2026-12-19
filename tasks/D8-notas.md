# Notas de D8 · Para el principal

Decisiones que la épica D8 **no da** y que hubo que tomar para poder escribir los briefs. Están
elegidas de forma que no se note, pero si prefieres otra cosa, se cambian en los briefs (y en las
pantallas).

## 1 · «Lo que me sobre» necesita un componente de radio, y no hay

La pantalla lleva «dos opciones con radio: «Descontarlo del mes siguiente» (marcada) y «Que me lo
devuelvan del bote a final de mes»». En `design/opendesign/components.html` **no hay ningún radio**:
lo más parecido es la `Casilla` (que es una casilla de marcar, con su ✓), y el `Selector` (que es un
desplegable segmentado, no un radio).

**Lo que se ha hecho**: se añade un conjunto nuevo `Opción`, con **dos** variantes
(`Estado=Marcada` y `Estado=Sin marcar`), que es el radio de verdad: un círculo de 24 × 24 con un
punto dentro cuando está marcada. El texto va **al lado** del círculo (no debajo, como en la
`Casilla`): las dos opciones son frases largas y abajo se saldrían del ancho.

**Lo que hay que confirmar**: que las dos opciones se Dibujen con un radio (no con una casilla) y que
el texto vaya al lado. La otra opción era reutilizar la `Casilla` (pero se vería como una casilla de
marcar, que es otra cosa) o el `Selector` de D2 (que es un desplegable, no dos radios).

## 2 · «Saldos» y «Casa con saldos» reutilizan filas que ya existen

La pantalla `Saldos` lleva «filas con avatar: «Ana» «+2,57 €», «Bea» «+12,57 €» con texto «Quiere
que se lo devuelvan», «Carlos» «+2,56 €»».

**Lo que se ha hecho**: se reutiliza el ayudante `filaDeResponsableEn(padre, nombre, persona, parte)`
(`design/opendesign/pantallas/`, línea 26), que ya existe: hace una `Fila de persona` (variante
`Casilla=Sin casilla`), le **tapa** el distintivo y pone el importe con signo en el `Texto · Estado`
(que es donde va el «+2,57 €»). Para lo de Bea («Quiere que se lo devuelvan») se usa el
`Texto · Detalle` de la fila, que `filaDeResponsableEn` deja tapado: en D8 se **enseña** y se le
pone ese texto.

**Lo que hay que confirmar**: que el importe con signo vaya en el `Texto · Estado` (la esquina
superior derecha) y que el texto «Quiere que se lo devuelvan» vaya en el `Texto · Detalle` (debajo
del nombre).

## 3 · El «—» de las filas que no son tuyas

En `Tu cuota`, las filas «Netflix» «—» y «IBI (reserva)» «—» no llevan importe: llevan una raya.
La épica solo dice que «Netflix» lleva «No eres responsable», pero **no dice** qué lleva la fila del
IBI.

**Lo que se ha hecho**: las dos filas llevan la raya «—» como importe, y el `Texto · Detalle` de cada
una lleva un texto: el de Netflix, **«No eres responsable»** (el de la épica, literal); el del IBI,
**«Es una reserva»** (elegido aquí: el IBI no lo paga nadie este mes porque el bote va apartando
para ello).

**Lo que hay que confirmar**: el texto de la fila del IBI («Es una reserva»). Si prefieres otro
 («No lo pagas este mes», «Lo paga el bote», o nada), se cambia en el brief de D8.2.

## 4 · La pantalla «Casa con saldos» no sale en ningún recorrido

La épica la pide («La pantalla `Casa` de D5 con tres filas más: «Este mes» con «Te toca poner
38,94 €», «Saldos» y «Reservas del bote»»), pero **no está** en `design/opendesign/recorridos.json`: el recorrido 11
no la nombra. `design/opendesign/recorridos.json` **no se toca** (los recorridos los decide el principal).

**Lo que se ha hecho**: se dibuja igualmente, con el nombre `Casa con saldos`, y sale en la sección
**«Sin recorrido»** de la página «03 · Pantallas» y en el apartado «Pantallas que no están en
ningún recorrido» de `design/opendesign/indice.html`.

**Lo que hay que confirmar**: que la pantalla existe aunque no salga en el recorrido 11, o que se
añada al recorrido (eso es cosa tuya: `design/opendesign/recorridos.json`).

## 5 · La «Tarjeta de importe» de «Tu cuota» y de «Saldos»

La épica dice «`Tarjeta de importe` Debe «Este mes te toca poner» «38,94 €» «Ya descontados 2,56 € a
tu favor»» y «`Tarjeta de importe` A favor «Tu saldo» «+2,56 €» «Lo tienes a favor»».

**Lo que se ha hecho**: la `Tarjeta de importe` ya tiene el eje `Tamaño` (de D7.1) y los tonos
`Neutro`, `A favor` y `Debe`. Se usan las variantes `Tono=Debe, Tamaño=Normal` y
`Tono=A favor, Tamaño=Normal`. El `Texto · Etiqueta` se cambia al texto de la épica («Este mes te
toca poner», «Tu saldo») y el `Texto · Apoyo` al segundo texto («Ya descontados 2,56 € a tu favor»,
«Lo tienes a favor»).

**Lo que hay que confirmar**: que en `Tu cuota` la etiqueta de la tarjeta sea «Este mes te toca
poner» (y no «Debe», que es el texto por defecto del tono) y que el apoyo «Ya descontados 2,56 € a
tu favor» vaya **debajo** del importe (es lo que hace el `Texto · Apoyo` del componente).

## 6 · «Saldo de una persona»: las filas son de lista, no de mes

La pantalla lleva «secciones «Ha puesto» («Bote · 1 de diciembre» «50,00 €») y «Su parte de lo
pagado» («Luz · diciembre» «27,43 €», «Internet · diciembre» «10,00 €»)».

**Lo que se ha hecho**: cada fila es una `Fila de lista` de tipo **`Con importe`** (que ya existe de
D2): el `Texto · Título` es «Bote» / «Luz» / «Internet», el `Texto · Detalle` es «1 de diciembre» /
«diciembre», y el `Texto · Importe` es el importe. La `Fila de mes` (de D6.1) **no** sirve: su
importe va debajo del mes, no a la derecha, y trae un distintivo de estado que aquí no significa
nada.

**Lo que hay que confirmar**: que el mes vaya en el `Texto · Detalle` (la línea de debajo del
nombre) y no en el título. La épica escribe «Bote · 1 de diciembre» con un punto medio, que es
justo el patrón «nombre · detalle» de la fila.

## 7 · «Devolver lo que sobra»: la ayuda va como texto aparte

La pantalla lleva «`Campo de importe` «¿Cuánto le devuelves?» «12,57 €» con ayuda «Tiene 12,57 € a
favor»; texto «Sale del bote.»».

**Lo que se ha hecho**: la ayuda va como un `parrafo` `Pequeño` de color `text/secondary` **debajo**
del campo, en la capa `Texto · Ayuda`, porque el componente `Campo de importe` **no tiene** capa de
ayuda (solo `Texto · Etiqueta` y `Texto · Importe`). Es lo mismo que se hizo en `Apartar dinero`
(D7.5, nota 6 de `tasks/D7-notas.md`).

**Lo que hay que confirmar**: que la ayuda vaya como texto suelto debajo del campo.

## 8 · Los botones de «Aportación por confirmar»

La pantalla lleva «botones Primario «Confirmar» y Peligro «Rechazar»».

**Lo que se ha hecho**: los dos botones van **dentro del contenido**, en una `filaDeBotones`
(`design/opendesign/pantallas/`, línea 78), cada uno con la mitad del ancho. Es lo que hace
«Te toca aceptar» (D6.4) con «Aceptar» y «Rechazar».

**Lo que hay que confirmar**: que los dos botones estén dentro del contenido y no en la barra de
acciones de la ventana (que es de los formularios, y esta pantalla es de detalle).

## 9 · La pantalla «Aportación por confirmar» es de Detalle, no de Formulario

La ventana es `Ventana · Detalle` (título «Aportación de Carlos»). Por eso **no** lleva la barra de
acciones con «Cancelar» y «Guardar»: los botones son los suyos («Confirmar» y «Rechazar»).

**Lo que hay que confirmar**: que la pantalla sea de Detalle (con la flecha de «volver») y no de
Formulario.

## 10 · El «hoy, 10:42» de «Aportación por confirmar»

La pantalla lleva ««38,94 €», «hoy, 10:42», «Bizum de diciembre», Pendiente».

**Lo que se ha hecho**: el importe va en un `parrafo` con el estilo `Importe` (16 px SemiBold, como
el importe de las filas) en la capa `Texto · Importe»; la fecha («hoy, 10:42») y la nota
(«Bizum de diciembre») van en dos `parrafo` `Pequeño` de color `text/secondary`, en las capas
`Texto · Fecha` y `Texto · Nota`; y el estado «Pendiente» va en un `Distintivo de estado` con la
variante `Estado=Pendiente` (el reloj y el texto «Pendiente»).

**Lo que hay que confirmar**: que «hoy, 10:42» y «Bizum de diciembre» sean dos líneas separadas
(fecha y nota) y no una sola.

## 11 · Las cifras de D8 cuadran

Para que se vea que los números de la épica son coherentes:

- **Carlos**: «Luz» 30,00 € + «Internet» 10,00 € + «Jabón» 1,50 € = **41,50 €**. Con los **2,56 €**
  que tenía a favor descontados: 41,50 − 2,56 = **38,94 €** (lo que pone en el bote).
- **Bea**: ha puesto **50,00 €**; su parte de lo pagado es «Luz» 27,43 € + «Internet» 10,00 € =
  **37,43 €**. 50,00 − 37,43 = **12,57 € a favor** (que es lo que hay que devolverle).
- **Los saldos de la casa**: Ana **+2,57 €**, Bea **+12,57 €**, Carlos **+2,56 €**. Los tres a favor.
- El **IBI** no lo paga nadie este mes: es una reserva del bote (150,00 € apartados de los 312,40 €,
  según D7.5), así que sale con «—».

## Respuestas del principal (06/12/2026)

- **1, 2 y 5–11**: aceptadas tal como están.
- **3**: la fila del IBI dice **«Lo va apartando el bote»** (no «Es una reserva»). Ya está en el
  brief de D8.2.
- **4**: `Casa con saldos` entra en el recorrido 11 como **primer paso** («Carlos entra en la casa:
  este mes le toca poner 38,94 €»). `design/opendesign/recorridos.json` y el brief de D8.6 ya lo dicen.

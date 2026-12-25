# Notas de D10 · Historial, avisos e invitaciones

Decisiones que la épica **no** da y que son del principal. Lo que sí da, se copia letra por letra.

## 1 · El «contador» de «¿Cuántas personas pueden usarlo?» es un stepper nuevo

La épica dice, en `Invitar con un código`: «`Selector` «Miembro · Editor · Admin»; «¿Cuántas personas
pueden usarlo?» con contador «1»; «Caduca en» «7 días»».

En D2 **no hay ningún contador**: lo más parecido es el `Campo` (un campo de texto) y el `Selector`
(un desplegable segmentado). Un campo de texto con el «1» no sería un «contador».

**Lo que se ha dibujado**: un componente nuevo, **`Contador`**, con el botón «−», el número en medio
y el botón «+», con los tres de **44 × 44** (el área pulsable mínima de `cdc-accesibilidad`). El
número que sale es el **1** de la épica.

**Lo que hay que confirmar**: que el contador sea un stepper con «−» y «+» y no un `Campo` de texto.

## 2 · La hora del historial va a la derecha, en su propia fila

La épica da las filas del `Historial` como ««Ana confirmó 50,00 € de Carlos» «10:58»», ««Carlos
puso 50,00 € en el bote» «10:42»», ««Se generaron los cargos de diciembre de 2026» «00:00»» y
««Bea añadió el gasto «Arena de los gatos»» «18:20»».

En D2 **no hay ninguna fila con una hora a la derecha**: la `Fila de lista` tiene el texto de arriba
y el de abajo (`Texto · Título` y `Texto · Detalle`), y la `Fila de mes` y la `Fila de gasto` llevan
el importe o el distintivo a la derecha, no una hora.

**Lo que se ha dibujado**: un componente nuevo, **`Fila de historial`**, con el texto del suceso a la
izquierda (`Texto · Suceso`) y la hora a la derecha (`Texto · Hora`, `Pequeño`, `text/secondary`).
El texto del suceso se estira para que la hora no se salga.

**Lo que hay que confirmar**: que la hora vaya a la derecha de la fila y no debajo del suceso.

## 3 · «Caduca en» «7 días» es un campo con su valor, no un desplegable

La épica nombra **un** `Selector` en `Invitar con un código` (el del rol: «Miembro · Editor · Admin»)
y, para «Caduca en», solo da el valor: «7 días». Un desplegable de caducidad necesitaría la lista de
opciones («1 día», «7 días», «30 días»…), que la épica **no** da.

**Lo que se ha dibujado**: una etiqueta «Caduca en» (`Etiqueta`) y, debajo, un `Campo` **lleno** con
el valor «7 días».

**Lo que hay que confirmar**: que la caducidad sea un campo editable con «7 días» y no un desplegable
con opciones.

## 4 · El código va dentro de la `Tarjeta` de D2, con su botón «Copiar» al lado

La épica dice «`Tarjeta` con «K7QM-PX3R-9T» en `Importe/Grande` y botón «Copiar»» (en `Código de
invitación`) y «`Tarjeta` con «/enlazar 482913» y botón «Copiar»» (en `Código de Telegram`).

La `Tarjeta` de D2 (`crearTarjeta`, línea 1233 de `design/opendesign/components.html`) tiene `Texto ·
Título` y `Texto · Apoyo`, pero **no** un hueco donde meter cosas: el `Tarjeta · Contenido` de D3
(`TARJETA`) sí lo tiene, pero su ranura solo admite **instancias**.

**Lo que se ha dibujado**: el mismo truco de `Perfil` (D4): un componente propio con el código y el
botón «Copiar», que se mete en la ranura del `Tarjeta · Contenido` con `tarjetaConRanuraEn` y
`enRanura`. El texto del código es un `parrafo` con el estilo `Importe/Grande` (en el código de
invitación) y `Cuerpo` (en el de Telegram, que no lleva estilo propio en la épica).

**Lo que hay que confirmar**: que el botón «Copiar» vaya **dentro** de la tarjeta, al lado del código,
y no debajo.

## 5 · Los «códigos vigentes» son filas con un botón «Anular» al lado

La épica dice, en `Código de invitación`: «abajo, sección «Códigos vigentes»: «Miembro · 0 de 1
usos · caduca el 12 de diciembre» con botón Fantasma «Anular»».

**Lo que se ha dibujado**: una `Fila de lista` de tipo `Simple` (con su chevron, como toda fila que
lleva a otra pantalla) y, **al lado**, el botón Fantasma «Anular», con el patrón de «Fila con
acción» de `Ayudar a recuperar` (D4, `design/opendesign/pantallas/`, líneas 545-559): una `row` con la
fila (a la que se le quita el chevron con `sinChevron`) y el botón.

**Lo que hay que confirmar**: que el botón «Anular» vaya **al lado** de la fila y no debajo.

## 6 · El `Historial` lleva un `Esqueleto` «Fila» al final

La épica dice «al final `Esqueleto` Fila (cargando más)». El conjunto `Esqueleto` de D2 tiene las
variantes `Tipo=Fila` y `Tipo=Tarjeta`; la que vale es **`Tipo=Fila`**.

**Lo que se ha dibujado**: una instancia de `Esqueleto` `Tipo=Fila` al final del contenido, con el
nombre de capa `Esqueleto · Cargando más`. **No** se le pone ningún texto: es un esqueleto (lo que se
ve son barras grises).

**Lo que hay que confirmar**: que la última fila sea un esqueleto de carga (y no un texto que diga
«cargando más»).

## 7 · `Precio sugerido` es una pantalla nueva, no una copia de `Gasto`

La épica dice: «`Precio sugerido` | Detalle (título «Saco de los gatos») | La pantalla `Gasto` de D6
con un `Aviso` de información «La última vez costó 16,00 € por mes. ¿Lo cambias?» y botón «Poner
16,00 €»».

La pantalla `Gasto` de D6 (`design/opendesign/pantallas/`, línea 72) es la del jabón: el resumen
«3,00 € · Cada mes · Variable», los responsables y los meses. **El gasto del que habla la épica es
otro**: el «Saco de los gatos» (16,00 € al mes).

**Lo que se ha dibujado**: un contenido **nuevo**, `Contenido · Precio sugerido`, que es el de
`Gasto` con estos cambios:

- El título de la barra es **«Saco de los gatos»** (lo da la épica).
- El `Aviso` de información **«La última vez costó 16,00 € por mes. ¿Lo cambias?»** va **arriba**,
  antes del resumen (un aviso arriba explica antes de ver nada más: es lo que hace `Editar gasto`).
- El botón **«Poner 16,00 €»** va **debajo** del aviso, **antes** del resumen.
- Los importes de los responsables y de los meses **no se tocan**: la épica no da otros números y no
  se inventan.

**Lo que hay que confirmar**: que el aviso y el botón «Poner 16,00 €» vayan arriba (antes del
resumen) y no abajo, y que los importes del reparto y de los meses se dejen los de `Gasto`.

## 8 · `Entrar con un código` y `Código no válido` llevan la pestaña «Inicio»

La regla de la épica: «el historial y las invitaciones de la casa, en `Inicio`». `Entrar con un
código` es una invitación (alguien entra en una casa), así que va en `Inicio`.

**Lo que se ha dibujado**: las dos con la pestaña **«Inicio»** activa, y con el título de la barra
**«Entrar en una casa»** (el que da la épica). La pantalla `Código no válido` **no lleva título
propio**: es la anterior con el campo en error, así que lleva el mismo.

## 9 · `Avisos por Telegram` y `Código de Telegram` y `Telegram enlazado` llevan la pestaña «Inicio»

Son ajustes de la casa (los avisos de la casa), no de la cuenta personal: van en `Inicio`.

**Lo que se ha dibujado**: las tres con la pestaña **«Inicio»** activa y el título de la barra
**«Avisos por Telegram»** (las tres: la épica lo dice así para las tres).

## 10 · La `Tarjeta` del código de invitación: el código va en `Importe/Grande`

La épica lo dice solo para el código de invitación («K7QM-PX3R-9T» en `Importe/Grande`) y no para el
de Telegram («/enlazar 482913», sin estilo).

**Lo que se ha dibujado**: `Importe/Grande` (32 px, negrita) para el código de invitación y `Cuerpo`
(16 px) para el de Telegram, que es más largo y con la barra «/enlazar» delante.

**Lo que hay que confirmar**: que el código de Telegram no vaya también en `Importe/Grande`.

## 11 · Las comillas del suceso de Bea

La épica escribe: ««Bea añadió el gasto «Arena de los gatos»»». Las comillas de fuera son las de la
épica; **las de dentro son del texto**: lo que dice la fila es

**«Bea añadió el gasto «Arena de los gatos»»**

(con comillas angulares dentro). Copiado tal cual, sin cambiar ni un signo.

## Respuestas del principal (06/12/2026)

- **1, 2 y 4–11**: aceptadas tal como están.
- **3**: ni campo de texto ni desplegable. El servidor (E11) acepta `days` de 1 a 30 (7 por
  defecto), así que la caducidad es **otro `Contador`**, como el de personas: etiqueta
  **«¿En cuántos días caduca?»** y el contador con **«7»**. D10.4 y D10.7 ya lo dicen (y el
  criterio de D10.4 cuenta dos contadores).

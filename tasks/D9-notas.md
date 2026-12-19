# Notas de D9 · Pantallas de la cuenta personal

Decisiones que la épica **no** da y que son del principal. Lo que sí da, se copia letra por letra.

## 1 · Los números de `Mis deudas` no cuadran entre sí

La épica dice, en `Mis deudas`:

- «Te deben» «45,00 €»
- «Debes» «20,00 €»
- «Por aceptar»: «Bea dice que le debes 20,00 €»
- «Abiertas»: «Marta te debe» «25,00 €» «De 45,00 €», «Debes a Carlos» «20,00 €»

Y en `Deuda`: «25,00 €», «Quedan de 45,00 €», con una devolución de «20,00 €» de «3 de diciembre».

Lo que no cuadra:

- Si a Marta le debes 45,00 € y ya te ha devuelto 20,00 €, lo que te deben es **25,00 €**, no
  45,00 €. La tarjeta «Te deben» dice 45,00 €.
- Si además «Debes a Carlos» 20,00 €, y hay otra deuda de 20,00 € por aceptar, lo que debes
  serían **40,00 €** (o 20,00 € si la que está por aceptar no cuenta). La tarjeta «Debes» dice
  20,00 €.
- «Quedan de 45,00 €» dice lo mismo que «De 45,00 €» pero con otra fórmula: uno es el detalle de
  la fila y el otro el apoyo de la tarjeta de importe.

**Lo que se ha dibujado**: los textos **exactamente** como los da la épica, sin recalcular nada. Si
el principal quiere que los totales cuadren, hay que cambiar los números de la épica (y entonces
las pantallas se cambian en las subtareas que las dibujaron).

## 2 · La pantalla `Apuntar una deuda` solo se dibuja con la versión de Bea

La pantalla sale en los dos recorridos de D9:

- Recorrido 15: «Marta le debe 45,00 € de una cena» (Marta es un **contacto**, no hay que aceptar).
- Recorrido 16: «Bea apunta que debe 20,00 € a Ana por las entradas del concierto» (Bea es de la
  casa, **hay que aceptar**).

La épica da **una sola versión** de la pantalla: selector «Me deben · Debo», «¿Quién?» con Bea y
Carlos («De tus casas») y Marta («Tus contactos»), nota «Entradas del concierto» y el aviso
«Bea tendrá que aceptarlo.».

**Lo que se ha dibujado**: esa versión, la de Bea, con el selector en «Me deben». La versión de
Marta (sin aviso de aceptación) **no se dibuja**: la épica no la describe.

## 3 · No se dice cómo se borra un contacto

La pantalla `Contactos` (según la épica) lleva: el texto «Gente que no usa la app. Solo los ves
tu.», las filas «Marta» «Te debe 25,00 €» y «Pablo» «Sin deudas», y el botón «Nuevo contacto».

Pero en el recorrido 15 el último paso es «No puede borrar a Marta mientras tenga deudas», con el
diálogo `No se puede borrar el contacto`. **La épica no dice cómo se borra un contacto**: no hay
botón de borrar en la fila, ni swipe, ni menú.

**Lo que se ha dibujado**: las filas sin botón de borrar (la tabla de la épica es exacta). El
diálogo se dibuja, porque la épica lo nombra. Si el principal quiere un botón de borrar en la
fila, hay que decirlo (y tocar la subtarea que dibuja `Contactos`).

## 4 · El «Nuevo contacto» de la sección «¿Quién?» es una fila, no un botón

En `Apuntar una deuda`, la sección «¿Quién?» lleva una fila «Nuevo contacto». La épica la llama
«fila», así que se ha dibujado como una `Fila de lista` (con su chevron), no como un botón.

## 5 · La ayuda del campo del importe («Quedan 20,00 €») es un texto, no parte del componente

El componente `Campo de importe` de D2 **no tiene** capa de ayuda (solo el `Campo` normal la tiene,
y el `Campo de importe` solo tiene la ayuda de error). Añadirle una capa de ayuda tocaría todas las
pantallas de D7 y D8 que lo usan.

**Lo que se ha dibujado**: la ayuda «Quedan 20,00 €» como un texto (`Pequeño`, `text/secondary`)
justo debajo del campo, con el nombre de capa `Texto · Ayuda`.

## 6 · Los «botones pequeños» de la sección «Por aceptar»

La épica dice «botones pequeños «Aceptar» y «Rechazar»» y no hay ningún botón pequeño en D2. La
primera subtarea (D9.1) añade a `20-componentes.js` el conjunto **`Botón pequeño`** (tipos `Primario`
y `Peligro`), con **44 px de alto** (el área pulsable mínima de `cdc-accesibilidad`) y texto de
14 px: «pequeño» es de texto y de relleno, no de área pulsable.

## 7 · `Mis deudas` y `Sin deudas` llevan la pestaña «Cuenta»

La regla de la épica manda: la cuenta personal va en `Cuenta`. Las dos pantallas son de la
`Ventana · App` con la pestaña `Cuenta` activa (las demás, `Inicio`).

## 8 · El campo del importe de `Apuntar una deuda` va vacío

La tabla de la épica da el valor de la nota («Entradas del concierto») pero **no** el del importe:
`Campo de importe` «¿Cuánto?», sin cifra.

**Lo que se ha dibujado**: el campo **vacío**, con su «0,00 €» en gris (el estado vacío del propio
componente `Campo de importe`). No se inventa ningún importe: si el principal quiere uno, que lo
diga y se cambia en D9.3.

## 9 · El `Selector` de `Apuntar una deuda» es el de D2, con dos opciones

El `Selector` de D2 tiene **tres** segmentos fijos (los del reparto de un gasto: «Fijo», «Variable»
y «Asignado»). La épica solo da dos opciones («Me deben» y «Debo»).

**Lo que se ha dibujado**: el `Selector` de D2 **abierto**, con los dos primeros segmentos
renombrados a «Me deben» y «Debo», el tercero **tapado** y el resaltado en «Me deben». Es el mismo
truco que usa `selectorDeDosEn` en `design/opendesign/pantallas/` (para «Del bote» y
«De alguien»).

## 10 · Las personas de «¿Quién?» no llevan nada a la derecha

La tabla de la épica dice «Bea, Carlos (con avatar)» y «Marta»: solo el avatar y el nombre. Las
filas son `Fila de persona` (`Sin casilla`) con el `Texto · Estado` y el `Distintivo · Estado`
**tapados**: si no, saldría un «Pendiente» que no va con lo que se ve.

## 11 · El importe de `Apuntar una devolución` es «20,00 €» (decisión de M3)

La tabla de la épica dice `Campo de importe` «¿Cuánto le devuelves?» (ayuda «Quedan 20,00 €») y
**no** da el valor del campo. Lo mismo con la pantalla siguiente, que es «el mismo con 30,00 €».

**Lo que se ha dibujado**: **«20,00 €»** en `Apuntar una devolución`. Los números de la propia
épica lo piden: la ayuda dice «Quedan 20,00 €», en `Mis deudas» «Debes a Carlos» son «20,00 €», y la
`Devolución por confirmar` (la que se ve al confirmar lo que se ha devuelto) dice «20,00 €». Con
«30,00 €» en el formulario normal, el error no se entendería (30 > 20 sí, pero entonces el ejemplo
normal no sería el que se devuelve).

Si el principal quiere otro valor, hay que decirlo y se cambia en D9.6.

## 12 · En `Devolución demasiado grande` el error sustituye a la ayuda

El `Campo de importe` en estado `Error` **no tiene** capa de ayuda (el componente solo trae
`Ayuda · Error`). Por eso, en esa pantalla **no** sale el texto «Quedan 20,00 €»: lo sustituye el
error «La devolución es mayor que lo que queda por pagar».

## Respuestas del principal (06/12/2026)

- **3–12**: aceptadas tal como están (el contacto no lleva botón de borrar por ahora).
- **1**: los totales cuadran: «Te deben» **25,00 €** (lo que le queda a Marta) y «Debes» 20,00 €
  (a Carlos; lo de Bea está por aceptar y no cuenta). Ya está en D9.2.
- **2**: son **dos** pantallas, contadas desde Ana: `Apuntar una deuda` (recorrido 15: Ana apunta
  que Marta le debe 45,00 € de la «Cena del sábado», sin aviso) y `Apuntar una deuda (lo ve Bea)`
  (recorrido 16: Bea compró las entradas y apunta que Ana le debe 20,00 €; aviso «Ana tendrá que
  aceptarlo.»). Así cuadra con «Bea dice que le debes 20,00 €» de `Mis deudas`. D9.3, D9.7 y
  `design/opendesign/recorridos.json` ya lo dicen.

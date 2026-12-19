# Notas de D12 · Decisiones que la épica no da

Lo que la épica **sí** da se copia letra por letra en las subtareas. Aquí están las cosas que
**no** da y que son del principal.

## 1 · El código de persona que se muestra en el perfil

La épica dice que la tarjeta de «Tu cuenta» lleva un **`Id · Cuenta`** con el título
«Tu código de persona», el texto «Pásalo a quien te quiera añadir a una casa.» y un `Botón`
secundario «Copiar el código». **No dice qué código se ve.**

**Decisión de las subtareas**: se enseña el código **`cdc1-9f2c…`**, que es el mismo que usa la
pantalla «Recuperar con un contacto» (el texto de la épica: «una fila con el código «cdc1-9f2c…»»).
Los dos son el **mismo** código de persona de Ana, así que tienen que verse iguales.

## 2 · El «+» de «Añadir a alguien» y el código de persona

La pantalla `Añadir a alguien` **no** cambia de ventana ni de botón flotante: sigue siendo la
`Ventana · Formulario` con el `Botón flotante` «Botón · Añadir a alguien» en la pantalla `Miembros`.
Lo que cambia es el **campo**: ahora se llama «Código de persona» en vez de «Id de la persona».

## 3 · «Copia de seguridad»: qué tipo de fila

La épica dice: «Fila nueva **«Copia de seguridad»**, con el detalle «Todo lo de tus casas en un
archivo» y chevron».

**Decisión de las subtareas**: es una **`Fila de lista` de tipo `Simple`** (el único tipo del
componente de D2 que lleva chevron), con el título **«Copia de seguridad»** y el detalle
**«Todo lo de tus casas en un archivo»**, en la capa **`Fila · Copia de seguridad`**. Sin avatar
(las filas de «Tu cuenta» no llevan foto, como las de «Nombre», «Edad»…).

## 4 · El «Bloquear la app» y la posición de «Archivo de recuperación»

La épica dice: «Fuera **«Cerrar la sesión en todos los dispositivos»**. En su sitio, el `Botón`
fantasma **«Bloquear la app»**».

**Decisión de las subtareas**: el botón fantasma va **al final** del contenido (donde estaba el de
cerrar la sesión), con el nombre de capa **`Botón · Bloquear la app`** y `layoutSizingHorizontal =
'FILL'`. La fila «Archivo de recuperación» se queda **en su sitio** (después de «Contacto de
confianza») y **encima** de la nueva fila «Copia de seguridad».

## 5 · «Archivo de recuperación» desactualizado: el distintivo

La épica dice: «La fila «Archivo de recuperación» gana el estado **«Desactualizado»**
(`Distintivo de estado` Pendiente)».

**Decisión de las subtareas**: el distintivo se cambia con `swapComponent` a la variante
`Estado=Pendiente` (el `Distintivo de estado` de D2 **no** tiene un estado «Desactualizado»: sus
estados son `Pagado`, `Parcial`, `Pendiente`, `Aplazado` y `No se paga`), y su texto se cambia de
«Pendiente» a **«Desactualizado»**. El texto de la capa sigue siendo `Texto · Pendiente` (es el
nombre del texto dentro de la variante), pero lo que **se ve** es «Desactualizado».

## 6 · «Guarda tu archivo»: en qué ventana

La épica dice: «**Pantalla nueva `Guarda tu archivo`** (ventana sin barra de pestañas, como
`Registro`)».

**Decisión de las subtareas**: es la **`Ventana · Acceso`** (la misma de `Registro`, `Entrar` y las
pantallas del archivo de recuperación). **Sin barra de pestañas**: la `Ventana · Acceso` no la
tiene.

## 7 · «Trayendo tus casas»: cómo se ve la lista

La épica dice: «la lista de casas con «Piso Gràcia», con el `Distintivo de estado` «Esperando»».

**Decisión de las subtareas**: la lista es una **`Fila de lista` de tipo `Con distintivo`**, con el
título **«Piso Gràcia»** y el detalle **«3 personas»** (el mismo detalle que la fila de «Mis casas»),
en la capa **`Fila · Piso Gràcia`**, con el avatar de ejemplo (`inicialesEn(fila, 'P')`, como en
`contenidoTeHanAnadido` de `design/opendesign/pantallas/`) y el distintivo de estado
cambiado a `Estado=Pendiente` con el texto **«Esperando»**.

## 8 · El «código de persona» de «Recuperar con un contacto»

La épica dice: «una fila con el código «cdc1-9f2c…» y `Botón` secundario «Copiar el código»».

**Decisión de las subtareas**: la fila es una **`Fila de lista` de tipo `Simple`** con el
**título** **«cdc1-9f2c…»** y **sin** detalle, en la capa **`Fila · Código de persona`**, **sin**
avatar y **sin** chevron (la fila no lleva a otra pantalla: lo que se hace con ella es copiarla). El
botón «Copiar el código» va **al lado**, en una `row` llamada **`Fila con acción`**, como en
`contenidoArchivoElegido`.

## 9 · «Esperando a que te acepten»: en qué ventana

La épica dice: «**Pantalla nueva `Esperando a que te acepten`**, después de `Entrar con un código`».

**Decisión de las subtareas**: es la **`Ventana · Detalle`**, con el título de la barra
**«Esperando a que te acepten»** y la pestaña **«Inicio»** activa (la misma que
`Entrar con un código`). **No** es un formulario: no hay barra de acciones.

## 10 · Lo que el principal tiene que decidir (sin decidirse aquí)

- **El campo «Nombre» y el campo «Edad» de `Registro`**: la épica dice «Fuera el campo **«Usuario»**.
  En su sitio, un `Campo` **«Tu nombre»**» y «Lo demás sigue igual: ¿Trabajas?, lo que cobra, «Crear
  la cuenta» y el error «Las contraseñas no coinciden»». Hoy `Registro` tiene **tres** campos de
  identidad: «Usuario» (el primero), «Nombre» y «Edad».

  **Lo que hacen las subtareas**: fuera «Usuario», «Nombre» y «Edad»; en su sitio, **«Tu nombre»**
  (el primero). La razón: si «Nombre» se quedara, la pantalla tendría **dos** campos de nombre
  («Tu nombre» y «Nombre») y la épica no lo dice; y lo que «sigue igual» lo enumera de forma
  explícita, y ahí **no** están ni «Nombre» ni «Edad».

  **Lo que hay que confirmar**: que «Nombre» y «Edad» **desaparecen** de `Registro` y
  `Registro con errores`. Si el principal quiere que «Nombre» se quede (y que «Tu nombre» sea otro
  campo), hay que rehacer la pantalla.

- **El texto de la fila «Archivo de recuperación»**: la épica dice que la fila **gana** el estado
  «Desactualizado» y que «En el ejemplo sale así, con la ayuda «Has entrado en una casa desde que
  lo descargaste.»». Lo que **no** dice es si la fila conserva su detalle actual (que hoy es
  ninguno) o si el texto «Has entrado en una casa desde que lo descargaste.» va **en el detalle de
  la fila** o como **texto de ayuda debajo**. Las subtareas lo ponen **como texto de ayuda
  debajo** (`parrafo(c, 'Texto · Ayuda', 'Has entrado en una casa desde que lo descargaste.',
  'Pequeño', { color: 'text/secondary', width: ANCHO_FORMULARIO })`), que es lo que hace el
  componente `Campo` con su ayuda: si al principal le parece mejor dentro de la fila, se cambia en
  la revisión.
- **La fecha del archivo en `Archivo elegido`**: la épica da el texto literal
  «Archivo de Bea · 3 de diciembre de 2026». Las subtareas lo ponen **tal cual**, en el título de la
  fila (con « · » en medio), y el detalle de la fila queda **tapado**. La épica no dice si el
  «Archivo de Bea» y la fecha van en el título o repartidos; se copia literal en el título.
- **La nota de `Restablecer con el enlace`**: la épica dice que la pantalla «va a la página
  **`05 · Descartado`**, con la nota «Ya no hay contraseñas en un servidor: se recupera con el
  archivo o con un contacto de confianza.»». Esa nota es **la descripción** que ya tiene el
  recorrido «Restablecer la contraseña con un enlace» en `design/opendesign/recorridos.json` (con otra redacción:
  «Descartado (09/12/2026): ya no hay contraseñas en un servidor. Se entra con el archivo o se
  recupera con un contacto de confianza.»). Como **`design/opendesign/recorridos.json` no se toca** (lo escribió
  el principal), las subtareas **no** escriben la nota en el `.fig`: la pone `vistas.py` en
  `design/opendesign/indice.html` y en `design/opendesign/indice.html` desde `flujos.json`. Si el principal quiere la nota
  **exacta** de la épica, hay que cambiar la `descripcion` de `design/opendesign/recorridos.json` (es suya).


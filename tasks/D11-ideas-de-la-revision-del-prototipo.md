---
id: D11
titulo: Épica · Prototipo: las ideas de la revisión (contraseñas, botón «+», recuperar con el archivo, plan de pagos, franjas de precio y la página «Descartado»)
estado: hecha
quien: m3
depende: D10
intentos: 0
reintentos: 2
criterio: bash ~/.local/share/catdev-bucle/tools/cola.sh hijas D11
---

# Épica D11 · Las ideas de la revisión del prototipo

La persona responsable ha recorrido el prototipo y ha dejado **15 comentarios** en `design/opendesign/figma/`
(08/12/2026). Esta épica los convierte en cambios. Cada cambio dice de qué comentario sale (entre
comillas, tal cual lo escribió). Los textos nuevos los ha decidido el principal: **son literales**.

> Los comentarios viven en `design/opendesign/figma/` y **se pierden** al regenerarlo con `make diseno`. Aquí
> está todo lo que dicen: no hace falta leerlos en el fichero.

## Reglas comunes de las épicas del prototipo

- Lee `design/opendesign/README.md` y haz como D4–D10: cada pantalla es `pantalla(...)` con su ventana base
  y su `Contenido · …` en `04 · Contenidos`; solo instancias de los componentes de D2; nada
  redibujado. Si falta un componente, la **primera** subtarea lo añade a D2 (`20-componentes.js`)
  como variante o componente nuevo, con el nombre que da esta épica.
- **Los textos son literales** (letra por letra, de esta épica); importes `1.234,56 €`; meses
  «diciembre de 2026». No inventes textos: si falta uno, va a `tasks/D11-notas.md`.
- Las subtareas tocan los ficheros de pantallas que ya existen (`design/build/4x-*.js`, `5x`, `6x`)
  o uno nuevo por subtarea, más `99-main.js` y `design/opendesign/figma/`.
- El criterio de cada subtarea: `make diseno && make diseno-lint` y que sus pantallas existan
  (`openpencil find ... --name "Pantalla · <nombre>" --type INSTANCE | grep -q Found`, como D6); y
  para lo que cambia en una pantalla que ya existía, un `openpencil eval` que lo mida (como F7 y
  F8). La **última** subtarea añade `python3 design/opendesign/scripts/navegacion.py --estricto D11`: los recorridos
  con `"tarea": "D11"` en `design/opendesign/recorridos.json` (ya escritos por el principal) tienen que salir
  enteros. `flujos.json` no se toca.
- Gente del ejemplo: Ana (admin y tesorera), Bea (editora), Carlos (miembro), en «Piso Gràcia».
- Cada pantalla con su pestaña (F6), como hasta ahora.
- Cada subtarea **mira las miniaturas** de lo que ha cambiado (`make diseno-vistas`) y lo dice en
  el informe: que no se corte ningún texto y que nada se salga de la pantalla.

## 1 · Las contraseñas: repetirla, verla y que no se borre

Comentarios: «me falta el confirmar la password» (Registro), «falta otro campo para que la repita y
así se compruebe la password» (Recuperar con el archivo), «en todas los campos de password debe
haber un botón para verla» y «si se equivoca no quiero que se le limpie el campo, quiero que el
usuario pueda si quiere verla y corregirla» (Entrar).

- **Componente nuevo en D2: `Campo de contraseña`**, igual que `Campo` (mismos estados: normal,
  foco, error, deshabilitado) con un botón de icono a la derecha **dentro** del marco de la
  entrada: el icono **`Ojo`** (nuevo en D2, del mismo trazo que los demás iconos), área pulsable de
  44 × 44, capa `Botón · Ver la contraseña`. Variante `Visible=No` (el valor sale con puntos
  «••••••••» y el icono es el ojo) y `Visible=Sí` (el valor sale en claro y el icono es el ojo
  tachado, capa `Botón · Ocultar la contraseña`). El nombre accesible del botón es «Ver la
  contraseña» / «Ocultar la contraseña».
- **Todos** los campos de contraseña del prototipo pasan a ser `Campo de contraseña`: `Registro`,
  `Registro con errores`, `Entrar`, `Entrar con error`, `Cambiar la contraseña` (los dos),
  `Recuperar con el archivo` / `Archivo elegido` / `Archivo no válido` (de la sección 3) y
  `Restablecer con el enlace`.
- **Repetir la contraseña** (un `Campo de contraseña` más, justo debajo):

  | Pantalla | Campo que se repite | Etiqueta del campo nuevo |
  |---|---|---|
  | `Registro`, `Registro con errores` | «Contraseña» | «Repite la contraseña» |
  | `Cambiar la contraseña` | «Contraseña nueva» | «Repite la contraseña nueva» |
  | `Archivo elegido`, `Archivo no válido` (sección 3) | «Contraseña nueva» | «Repite la contraseña nueva» |
  | `Restablecer con el enlace` | «Contraseña nueva» | «Repite la contraseña nueva» |

- **`Registro con errores`**: además del error de los ingresos que ya tiene, el campo «Repite la
  contraseña» sale **en error** con el texto **«Las contraseñas no coinciden»**.
- **`Entrar` y `Entrar con error` no se vacían**: los dos llevan escrito el usuario «ana» y la
  contraseña con puntos (`Visible=No`). En `Entrar con error`, el campo «Contraseña» va con
  `Visible=Sí` y el valor **«gatos2025»** en claro: Ana ha pulsado el ojo para ver la errata.
- Las tarjetas del acceso siguen midiendo lo mismo (F2): si con el campo de más no cabe, se ajusta
  el contenido, no la tarjeta. Si no hay forma, va a las notas.

## 2 · El aviso de error, abajo del todo

Comentario: «lo prefiero abajo del todo para que no baile la interfaz» (el aviso «Usuario o
contraseña incorrectos» de `Entrar con error`).

- En **todas** las pantallas de `Ventana · Acceso`, el `Aviso` de error va **el último** del
  contenido de la tarjeta (debajo del último botón o enlace), no arriba. Así, al salir, no empuja
  los campos hacia abajo.
- Pantallas: `Entrar con error` y `Archivo no válido` (sección 3). Si hay otra pantalla de acceso
  con un `Aviso` de error, también.

## 3 · Recuperar con el archivo: se elige el archivo, no se copia el código

Comentarios: «debe ser un selector de archivo de recuperación de cuenta...» (sobre «Código de
recuperación») y «este campo está en el archivo» (sobre «Usuario»).

El archivo que se descarga se llama `cuentasdecasa-recuperacion-<usuario>.txt` y ya lleva dentro
el usuario y el código: la app los lee de él (el núcleo, en N11). Fuera los campos «Usuario» y
«Código de recuperación».

| Pantalla | Ventana | Qué lleva (textos literales) |
|---|---|---|
| `Recuperar con el archivo` | Acceso (título «Recuperar la cuenta») | Texto «Elige el archivo de recuperación que descargaste en «Tu cuenta».»; botón Secundario «Elegir el archivo»; debajo, «Contraseña nueva» y «Repite la contraseña nueva» **deshabilitados**; botón «Poner la contraseña nueva» **deshabilitado** |
| `Archivo elegido` | Acceso (título «Recuperar la cuenta») | En lugar del botón, una `Fila de lista` con el título «cuentasdecasa-recuperacion-bea.txt» y el detalle «Cuenta de @bea», y a su derecha un botón Fantasma pequeño «Cambiar»; «Contraseña nueva» y «Repite la contraseña nueva» con puntos; botón «Poner la contraseña nueva» |
| `Archivo no válido` | Acceso (título «Recuperar la cuenta») | Como `Recuperar con el archivo`, con el `Aviso` de error **abajo del todo** (sección 2): «Ese archivo no es un archivo de recuperación de CuentasDeCasa.» |

## 4 · El botón «+» abajo a la derecha

Comentarios: «prefiero un + en la esquina de abajo a la derecha» (`Mis casas`, «Crear una casa») y
«prefiero un + abajo a la derecha» (`Miembros`, «Añadir a alguien»).

- **Componente nuevo en D2: `Botón flotante`**: un círculo de 56 × 56 con el fondo del botón
  Primario, el icono «+» (nuevo en D2 si no está, del mismo trazo) en el color del texto del botón
  Primario y una sombra suave. Estados: normal, pulsado, foco (con el anillo de foco de D2).
- Va **abajo a la derecha** de la pantalla, por encima de la barra de pestañas, a `ESPACIO_4` del
  borde derecho y de la barra. No tapa contenido: el contenido de la pantalla lleva margen abajo
  para que la última fila no quede debajo del botón.
- Su capa y su nombre accesible son los del botón al que sustituye:

  | Pantalla | Fuera | Dentro |
  |---|---|---|
  | `Mis casas` | el botón «Crear una casa» | `Botón flotante` con la capa `Botón · Crear una casa` |
  | `Miembros`, `Miembros (lo ve Carlos)` y las demás copias de `Miembros` | el botón «Añadir a alguien» | `Botón flotante` con la capa `Botón · Añadir a alguien` (en `Miembros (lo ve Carlos)` no sale: Carlos no puede añadir) |

- El estado vacío de `Sin casas` **no cambia**: su botón «Crear una casa» se queda.

## 5 · Cambiar el rol o quitar a alguien se ve en la lista

Comentario: «falta una forma de editar permisos y quitar gente» (`Miembros`).

La pantalla `Miembro` ya lo hace (rol, tesorero, «Quitar de la casa»), pero en la lista no se ve
que las filas se pueden pulsar. En `Miembros` (la que ve Ana, admin), cada fila de persona lleva
el **chevron a la derecha** (después del distintivo del rol), como las filas que abren otra
pantalla. En `Miembros (lo ve Carlos)` no: Carlos no puede cambiar nada.

## 6 · Sin casas, sin desplegable

Comentario: «no entiendo este desplegable...» (el chevron al lado de «Mis casas» en `Sin casas`).

Sin casas no hay nada que cambiar: en `Sin casas` la barra superior dice «Mis casas» **sin** el
chevron (una variante de `Barra superior` sin la zona de cambiar casa, si no la hay ya). En las
pantallas con casa, el chevron se queda.

## 7 · Lo que te queda por poner en el bote

Comentario: «más que 'este mes' pondria (en caso de que aun quede saldo por poner) aun tienes dinero
que poner al bote de la casa» (la tarjeta «Este mes debes · 90,00 €» de `Casa`).

- `Casa`: la etiqueta de la tarjeta pasa de «Este mes debes» a **«Aún tienes que poner en el
  bote»** (el importe, «90,00 €», no cambia). La capa pasa a `Tarjeta · Aún tienes que poner`.
- `Casa con saldos`: la fila «Este mes» con «Te toca poner 38,94 €» pasa a ser la fila **«Aún
  tienes que poner en el bote»** con el detalle **«38,94 €»** (capa `Fila · Aún tienes que poner`).
- Pantalla nueva **`Casa al día`** (como `Casa`): en lugar de la tarjeta del importe, una tarjeta
  con la etiqueta **«Estás al día»** y el texto **«No te queda nada por poner en el bote.»**, con
  el icono de pagado de D2 (nada solo por color).

## 8 · El plan de pagos

Comentario: «el admin podria hacerle un plan de pagos estilo este mes de lo que debes pagas 40€
antes del dia 10 y el resto el mes que viene».

Un admin parte lo que alguien tiene que poner en el bote en **plazos**, cada uno con su importe y
su fecha. (El servidor aún no lo tiene: el prototipo lo enseña para validarlo.)

- `Miembro` (la ficha de Bea que ve Ana): una fila más, debajo de «Ingresos»: título **«Plan de
  pagos»**, detalle **«Sin plan»**, con chevron.

| Pantalla | Ventana | Qué lleva (textos literales) |
|---|---|---|
| `Plan de pagos` | Formulario (título «Plan de pagos de Bea») | Texto «Bea tiene 90,00 € por poner en el bote.»; «Plazo 1»: importe «40,00 €» y «Antes del» «10 de diciembre»; «Plazo 2»: importe «50,00 €» y «Antes del» «10 de enero»; botón Fantasma «Añadir un plazo»; texto de ayuda «Los plazos tienen que sumar 90,00 €.» |
| `Casa con plan de pagos` | App (como `Casa`) | La tarjeta «Aún tienes que poner en el bote» «90,00 €» con, debajo del importe, «40,00 € antes del 10 de diciembre» y «50,00 € antes del 10 de enero» (una línea por plazo); el resto, como `Casa` |

Cada plazo de `Plan de pagos` es un grupo con su título («Plazo 1») y los dos campos en una fila
(`Campo de importe` y `Campo` de la fecha), como «Desde» y «Hasta» de `Nuevo gasto variable`.

## 9 · El precio de un gasto variable, por temporadas

Comentario: «poder poner por meses estilo mayo-septiembre y el resto del año, tendriamos dos franjas
de precios en este caso pero se podrian poner los que sean necesarios para que la estimación sea un
poco más acertada» (`Nuevo gasto variable`).

(El servidor aún no lo tiene: el prototipo lo enseña para validarlo.)

- `Nuevo gasto variable`: debajo de «Se prevé» y su texto de ayuda, un botón Fantasma **«Poner
  precios por temporada»**.
- Pantalla nueva **`Gasto variable por temporadas`** (como `Nuevo gasto variable`, mismo nombre
  «Luz», mismas «¿Cada cuánto?» y «Responsables»). En lugar de «Desde / Hasta / Se prevé», las
  **franjas**, una tarjeta por franja:

  | Franja | Meses (título de la tarjeta) | Desde | Hasta | Se prevé |
  |---|---|---|---|---|
  | 1 | «De mayo a septiembre» | «60,00 €» | «90,00 €» | «90,00 €» |
  | 2 | «El resto del año» | «30,00 €» | «50,00 €» | «50,00 €» |

  Cada tarjeta: el título, a su derecha un botón Fantasma pequeño «Cambiar meses» (en la franja 1;
  la 2 no lo lleva: es lo que queda), y la fila «Desde» / «Hasta» y el «Se prevé» de cada una.
  Debajo de las tarjetas, botón Fantasma **«Añadir una franja»** y el texto de ayuda de siempre:
  «Mejor con margen: si sobra, se descuenta el mes siguiente.»

## 10 · La descripción de una deuda, a la vista

Comentario: «si le han puesto descripción se tendria que ver» (`Mis deudas`).

Las deudas tienen una nota (`note`). Cuando la tienen, se ve:

- `Mis deudas`, «Por aceptar»: debajo de «Bea dice que le debes 20,00 €», la nota **«Entradas del concierto»** (`Pequeño`, `text/secondary`).
- `Mis deudas`, «Abiertas»: la fila de Marta pasa a tener el detalle **«Cena de cumpleaños · De
  45,00 €»**. La de Carlos no tiene nota: se queda igual.
- `Deuda por aceptar` y `Deuda` (si enseñan la deuda de Bea o la de Marta): la misma nota.

## 11 · La página «Descartado»: los avisos por Telegram

Comentario: «esta parte de avisos por telegram de momento no la quiero en desarrollo».

- Página nueva en `design/opendesign/figma/`: **`05 · Descartado`**, después de `04 · Contenidos`. Lleva
  arriba un texto (estilo del subtítulo de `00 · Fundamentos`): **«Lo que se ha dibujado y se ha
  dejado fuera de momento. No se desarrolla.»**
- Las tres pantallas de los avisos (`Avisos por Telegram`, `Código de Telegram`, `Telegram
  enlazado`) se construyen **en esa página** (y sus `Contenido · …` también, no en `04 ·
  Contenidos`), en la sección del recorrido «Avisos por Telegram» de `flujos.json` (que lleva
  `"descartado": true`). No salen en `03 · Pantallas`.
- `design/opendesign/pantallas/` y `vistas.py`: un recorrido con `"descartado": true` se ordena en
  `05 · Descartado` y no en `03 · Pantallas`; en `FLUJO.md` y `flujo.html` sale **al final**, bajo
  el título **«Descartado de momento»**, sin número.
- `Precio sugerido` sale ahora en su propio recorrido, «18 · El precio sugerido» (ya en
  `flujos.json`).

## Recorridos (ya en `flujos.json`)

Cambiados o nuevos, con `"tarea": "D11"`: «1 · Registro», «2 · Entrar», «4 · Recuperar el acceso
con el archivo», «6 · Añadir a alguien», «8 · Añadir un gasto», «11 · Lo que te toca y los
saldos», «13 · Roles, tesorero y salir de una casa», «16 · Una deuda con alguien de casa», «19 ·
Un plan de pagos» y «Avisos por Telegram» (descartado).

## Fuera de alcance

- El núcleo (`core/`): leer el archivo de recuperación va en **N11**.
- El servidor: el plan de pagos y los precios por temporada aún no existen; esta épica solo los
  dibuja.
- Los avisos por Telegram del servidor y del núcleo no se tocan (ya están hechos); solo salen del
  prototipo.

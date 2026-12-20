# Design System — Cuentas de Casa

> Categoría: Producto digital · Casa y dinero compartido
> App de reparto de gastos de una casa. Móvil primero (390 × 844). Clara por defecto, con un
> modo oscuro propio (no es una inversión). Acento verde azulado: se lee como hogar y como
> dinero en orden, sin ser el verde de «pagado».

Fuente: el diseño importado a OpenDesign (`design/opendesign/figma/`), las decisiones de diseño
(`design/opendesign/DECISIONES.md`) y los tokens que ya usa la app
(`app/src/estilos/tokens.css`).

## 1. Tema visual y atmósfera

Cuentas de Casa es una app de casa: se usa de pie, con el móvil en la mano, en el momento de
pagar o de apuntar un gasto. La interfaz tiene que **saber a casa**, no a banca. De ahí:

- **Quietud por defecto.** La pantalla es un papel blanco (`#F7F8F7`) con una tarjeta
  (`#FFFFFF`) encima y una barra de color muy al fondo. Nada compite con el dato.
- **El dinero manda.** El importe es lo más grande de la pantalla (`2rem`, tabular) y el color
  del estado es el segundo dato. El texto explicativo va en `text-secondary`.
- **Un solo acento.** El verde azulado `#0F766E` (claro) / `#2DD4BF` (oscuro) es el color de la
  marca: acción principal, foco, casa seleccionada. No se reparte.
- **Los estados del dinero tienen su propia voz**, no la del acento: pagado `#15803D`,
  parcial `#1D4ED8`, pendiente `#B45309`, error `#B91C1C`. Siempre **icono + texto + color**.
- **Cada estado tiene su versión suave** (`--paid-soft`, `--partial-soft`, `--pending-soft`,
  `--danger-soft`, `--accent-soft`): es el fondo de los distintivos, nunca un color saturado
  grande.
- **Móvil primero.** 390 × 844. El ancho máximo de la app es 390 px; el escritorio es una etapa
  posterior. No diseñes de escritorio y luego «bajes» a móvil: diseña de móvil y sube.
- **Modalidad clara por defecto** (es una app de casa, de día), con un **oscuro completo** y
  auditado: el oscuro tiene su propia paleta, no un filtro.

**Cómo suena:** cercana, directa, sin banking speak. «Aún tienes que poner en el bote» en
lugar de «Este mes debes». «Estás al día» si no queda nada.

## 2. Paleta y roles

### Claro (por defecto)

| Rol | Token | Valor | Uso |
|---|---|---|---|
| Base | `--bg-base` | `#F7F8F7` | Fondo de la app |
| Superficie | `--bg-surface` | `#FFFFFF` | Tarjetas, hojas, diálogos |
| Elevada | `--bg-raised` | `#FFFFFF` | Elementos por encima de una superficie |
| Hundida | `--bg-inset` | `#EEF1EF` | Campos, zonas de datos, wells |
| Borde sutil | `--border-subtle` | `#DDE3E0` | Separadores de 1 px, la hairline del sistema |
| Borde fuerte | `--border-strong` | `#8A9792` | Bordes de campo, focus, elementos activos |
| Texto principal | `--text-primary` | `#121816` | Todo el texto de contenido (≈ negro con tinte verde) |
| Texto secundario | `--text-secondary` | `#4A5652` | Metadatos, subtítulos, texto de apoyo |
| Texto sobre acento | `--text-on-accent` | `#FFFFFF` | Texto del botón primario y de las superficies de acento |
| Acento | `--accent` | `#0F766E` | Acción principal, casa activa, foco (5,4:1 sobre blanco) |
| Acento suave | `--accent-soft` | `#E0F2EF` | Fondo de distintivos de marca, zonasinformativas |
| Pagado | `--paid` | `#15803D` | Estado «pagado» (icono + texto + color) |
| Pagado suave | `--paid-soft` | `#E3F4E8` | Fondo del distintivo «pagado» |
| Parcial | `--partial` | `#1D4ED8` | Estado «parcial» (icono + texto + color) |
| Parcial suave | `--partial-soft` | `#E4ECFB` | Fondo del distintivo «parcial» |
| Pendiente | `--pending` | `#B45309` | Estado «pendiente» (icono + texto + color) |
| Pendiente suave | `--pending-soft` | `#FBEFDF` | Fondo del distintivo «pendiente» |
| Error | `--danger` | `#B91C1C` | Errores y acciones destructivas |
| Error suave | `--danger-soft` | `#FBE5E5` | Fondo del distintivo de error |
| Foco (interior) | `--focus-ring-inner` | `#FFFFFF` | Anillo interior del foco |
| Foco (exterior) | `--focus-ring-outer` | `#0F766E` | Anillo exterior del foco (doble anillo) |
| Velo | `--overlay-scrim` | `#0000007A` | Velo de diálogos (negro al 48 %) |

### Oscuro (paleta propia, no invertida)

| Rol | Token | Valor |
|---|---|---|
| Base | `--bg-base` | `#0E1211` |
| Superficie | `--bg-surface` | `#161B1A` |
| Elevada | `--bg-raised` | `#1E2523` |
| Hundida | `--bg-inset` | `#0A0D0C` |
| Borde sutil | `--border-subtle` | `#26302D` |
| Borde fuerte | `--border-strong` | `#5B6A65` |
| Texto principal | `--text-primary` | `#EEF2F0` |
| Texto secundario | `--text-secondary` | `#A9B6B1` |
| Texto sobre acento | `--text-on-accent` | `#0E1211` |
| Acento | `--accent` | `#2DD4BF` |
| Acento suave | `--accent-soft` | `#123430` |
| Pagado / suave | `--paid` / `--paid-soft` | `#4ADE80` / `#14301E` |
| Parcial / suave | `--partial` / `--partial-soft` | `#60A5FA` / `#16263F` |
| Pendiente / suave | `--pending` / `--pending-soft` | `#FBBF24` / `#3A2A10` |
| Error / suave | `--danger` / `--danger-soft` | `#F87171` / `#3B1717` |
| Foco (interior / exterior) | `--focus-ring-inner` / `--focus-ring-outer` | `#0E1211` / `#2DD4BF` |
| Velo | `--overlay-scrim` | `#000000A3` (negro al 64 %) |

**Reglas de color**

- Nada se distingue **solo** por color (WCAG 1.4.1): pagado, parcial y pendiente llevan
  **icono + texto + color**, siempre los tres.
- El acento se reserva para la acción principal y el foco. Si en una pantalla hay más de un
  botón primario, es que hay dos acciones principales: eso es un error de jerarquía.
- Texto: contraste **4,5:1**; componentes y bordes: **3:1**.
- Los importes usan **tabular-nums** para que las columnas de dinero cuadren.

## 3. Tipografía

Familia: **Inter**, con la pila del sistema como respaldo
(`"Inter", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`).

| Token | Tamaño | Estilo | Uso |
|---|---|---|---|
| `--text-2xl` | `2rem` | 700, interlineado 1,25, tabular | Importe grande (el dato principal) |
| `--text-xl` | `1.5rem` | 700, interlineado 1,333 | Título de pantalla |
| `--text-lg` | `1.125rem` | 600, interlineado 1,333 | Título de sección |
| `--text-md` | `1rem` | 400 / 600, interlineado 1,5 | Cuerpo, importe pequeño |
| `--text-sm` | `0.875rem` | 400 / 500, interlineado 1,4286 | Texto pequeño, etiquetas, metadatos |
| `--text-xs` | `0.75rem` | 400 | Texto legal, pie |

Estilos semánticos (usa el nombre del estilo, no el tamaño suelto):

- `t-titulo-pantalla` — título de la pantalla (xl / 700)
- `t-titulo-seccion` — título de sección (lg / 600)
- `t-cuerpo` / `t-cuerpo-fuerte` — cuerpo 400 / 600
- `t-pequeno` / `t-etiqueta` — pequeño 400 / etiqueta 500
- `t-importe-grande` / `t-importe` — importes con `font-variant-numeric: tabular-nums`
- `t-secundario` — color `text-secondary`

**Escalas de accesibilidad**: `--escala-texto`, `--escala-titulos`, `--escala-importes` y
`--escala-cuerpo` multiplican los tamaños (todas a 1 hoy). Todo tamaño va en `rem` para que el
ajuste de letra del navegador y del sistema lo cambien sin tocar el CSS.

## 4. Espaciado, layout y ritmo

Escala de espaciado (múltiplos de 4, sin excepciones):

`--space-1: 4px` · `--space-2: 8px` · `--space-3: 12px` · `--space-4: 16px` · `--space-5: 20px` ·
`--space-6: 24px` · `--space-7: 32px` · `--space-8: 40px`

Métricas fijas del armazón:

| Token | Valor | Qué es |
|---|---|---|
| `--ancho-max` | `390px` | Ancho máximo de la app (móvil primero) |
| `--ancho-columna` | `390px` | La columna de la app en el móvil (lo que hoy es `--ancho-max`) |
| `--ancho-columna-tablet` | `720px` | La columna a partir de `--bp-tablet` |
| `--ancho-columna-escritorio` | `960px` | La columna a partir de `--bp-escritorio` |
| `--bp-tablet` | `768px` | El corte de tablet (media query) |
| `--bp-escritorio` | `1024px` | El corte de escritorio (media query) |
| `--margen-lateral` | `16px` | El margen de la columna respecto al borde (sube con el ancho) |
| `--ancho-barra-lateral` | `240px` | La barra lateral de navegación (escritorio) |
| `--alto-barra` | `56px` | Barra de cabecera |
| `--alto-pestanas` | `64px` | Barra de pestañas (mínimo; crece con letra grande) |
| `--alto-acciones` | `72px` | Barra de acciones del formulario (fija) |
| `--alto-boton` | `44px` | Alto de botón (área pulsable mínima) |
| `--alto-fila` | `64px` | Alto de fila de lista |
| `--lado-flotante` | `56px` | Lado del botón flotante «+» (abajo a la derecha) |
| `--sitio-pestanas` | pestañas + `safe-area-inset-bottom` | Hueco que dejan las barras fijas |
| `--sitio-acciones` | acciones + `safe-area-inset-bottom` | Ídem para la barra de acciones |

**Armazón de pantalla** (5 arquetipos, reutilizables):

- `Ventana · Acceso` — tarjeta de acceso, **siempre del mismo tamaño** (que «las pantallas
  bailen»). Los errores van **abajo del todo** de la tarjeta, para que no se mueva el layout.
- `Ventana · App` — cabecera + pestañas + contenido.
- `Ventana · Detalle` — ficha de algo (casa, gasto, miembro).
- `Ventana · Formulario` — contenido + **barra de acciones fija** (72 px) encima de las
  pestañas; el contenido lleva un margen inferior de **72 + 16 px** para que la barra no tape el
  final.
- `Diálogo · Confirmar` — confirmación modal sobre el velo.

## 5. Anchos tablet y escritorio

**Móvil primero, siempre.** La app se diseña a 390 px y lo que hay a partir de ahí es la misma app
con más sitio: **nada cambia de forma por ser más ancha**, solo de sitio.

### Los tres anchos

| Ancho | Cuándo | Qué pasa |
|---|---|---|
| **Móvil** | hasta 767 px | lo de hoy: una columna de 390 px, las pestañas abajo, el diálogo a pantalla casi completa |
| **Tablet** | desde 768 px | la columna crece a 720 px y se centra, con 24 px de margen lateral; **las listas largas pasan a dos columnas**; el diálogo se estrecha a 420 px |
| **Escritorio** | desde 1024 px | la columna llega a 960 px; **la barra de pestañas pasa a barra lateral** a la izquierda (240 px) y el contenido se queda a la derecha; las listas a dos columnas; el diálogo a 480 px |

### Las reglas

- **Los cortes son `min-width`**, nunca `max-width`: lo que no cabe en el móvil sigue siendo lo que
  no cabe, y lo de arriba es lo que se adds encima.
- **La columna se estira, el contenido no.** Las filas de lista siguen con su alto (`--alto-fila`),
  los importes con su tamaño y los textos con su medida: una línea de 960 px de texto es ilegible.
  Lo que se estira es **el hueco**, no el texto.
- **Las listas a dos columnas** solo cuando la lista es larga y plana (gastos, miembros, deudas,
  contactos, el historial): cada columna es una lista completa, no la lista partida por la mitad.
- **La barra lateral** (escritorio) lleva lo que llevaba la barra de pestañas, en vertical, con el
  mismo orden y las mismas etiquetas. El botón flotante «+» se va con ella (arriba a la derecha de
  la barra lateral), porque abajo a la derecha se solapa con el contenido.
- **El diálogo** se estrecha y se centra; el velo no cambia.
- **La barra de acciones del formulario** sigue fija abajo en los tres anchos: es la que se usa con
  el pulgar.
- **A 320 px, con la letra al 200 % y con las escalas a 1,5**, nada se desborda (esto lo mide
  `RD5`): lo que no cabe baja de línea o se esconde; nunca se recorta.

### Los tokens del ancho grande

| Token | Valor | Para qué |
|---|---|---|
| `--ancho-columna` | `390px` | La columna en el móvil |
| `--ancho-columna-tablet` | `720px` | La columna desde `--bp-tablet` |
| `--ancho-columna-escritorio` | `960px` | La columna desde `--bp-escritorio` |
| `--bp-tablet` | `768px` | El corte de tablet |
| `--bp-escritorio` | `1024px` | El corte de escritorio |
| `--margen-lateral` | `16px` | El margen de la columna (24 en tablet, 32 en escritorio) |
| `--ancho-barra-lateral` | `240px` | La barra lateral de navegación |

Los tres anchos van **en el mismo artefacto**, marcados con `data-od-ancho="390"`,
`data-od-ancho="768"` y `data-od-ancho="1440"`.

## 6. Radios, bordes y elevación

Radios: `--radius-sm: 6px` (chips, distintivos) · `--radius-md: 12px` (campos, botones
secundarios) · `--radius-lg: 16px` (tarjetas) · `--radius-pill: 9999px` (píldoras, avatares).
En el prototipo se permiten `[0, 2, 4, 6, 8, 12, 16, 20, 24, 32]` y `9999`.

Bordes: 1 px `--border-subtle` para separar, `--border-strong` para campos y estados activos.
**Sin sombras como separador**: la separación es una línea o un cambio de superficie.

Foco: **doble anillo** (`--focus-ring-inner` + `--focus-ring-outer`), visible en todos los
elementos interactivos. Nunca se quita el contorno.

## 6. Vocabulario de componentes

Instancias, nunca copias: un componente nuevo se añade al catálogo, no se dibuja en la pantalla.

- **Botón** — `Tipo`: Primario / Secundario / Más / Menos / Estado vacío; `Estado`: Normal /
  Pulsado / Deshabilitado / Cargando. Alto 44 px,Icono a la izquierda o a la derecha.
- **Campo** — etiqueta, valor, ayuda, error; estado de foco con doble anillo.
- **Fila de lista** — icono/avatar a la izquierda, texto y valor, chevron a la derecha. Alto 64 px.
- **Distintivo · Estado** — pastilla de color suave con el color del estado (pagado, parcial,
  pendiente, error) y su icono. **Nunca solo color**.
- **Avatar · Fila** — iniciales sobre `--bg-inset`, forma de píldora.
- **Casilla · Persona** — casilla de marcar con nombre, rol y acciones.
- **Interruptor · Fila** — interruptor con etiqueta y descripción (p. ej. «Cada uno ve solo lo suyo»).
- **Esqueleto** — Avatar / Bloque / Líneas: los estados de carga se **dibujan**, no se describen.
- **Botón · Ver / Ocultar la contraseña** — con icono de ojo; la contraseña **no se borra** al
  fallar y se **repite** al ponerla nueva.
- **Botón · Estado vacío** — acción del estado vacío (no un «+» flotante).
- **Icono · Añadir / Aviso / Bote / Cambiar casa / Cargando / Casilla / Chevron / Desplegar /
  Editar / Error / Fila / Ojo / Pagado / Parcial / Vacío / Volver** — iconos de 1 trazo, con
  `Trazo · …` (Cruz, check, Chevron, Punta, Asa, Tapa, Tachado, Cuerpo, Vacío).
- **Texto · …** — Iniciales, Mes, Opción, Rol, Suceso, Texto, Título, Valor.
- **Zona · Volver / Editar / Cambiar casa** — acciones de la cabecera.
- **Cabecera · Estás al día** — la cabecera de la casa cuando no hay nada pendiente.
- **Cantidad · Estado** — la cantidad con su estado (importe + estado del dinero).
- **Anotación · Teclado numérico**, **Arco · Cargando**, **Ayuda · Error**, **Fijo · Casa**,
  **Etiqueta · Variante**, **Tipo · Estado**, **Visible · Estado**, **Contenido · vacío**.

## 7. Estados y feedback (se dibujan)

Toda pantalla define sus **cuatro estados** y el foco:

- **Vacío** — con su acción («Añadir un gasto» con su botón).
- **Cargando** — con esqueletos, nunca un spinner sobre contenido que ya se ve.
- **Error** — mensaje arriba del campo que falla y, en el acceso, **abajo del todo** de la
  tarjeta. El texto es el del servidor, literal.
- **Deshabilitado** — se ve, se explica, no se puede pulsar.
- **Foco** — doble anillo en todos los interactivos.

## 8. Accesibilidad (no negociable)

- Contraste AA: texto 4,5:1 (3:1 si es grande); componentes y bordes 3:1.
- **Área pulsable mínima 44 × 44 px**, también en los iconos de fila.
- Nada se distingue solo por color: **icono + texto + color** en cada estado del dinero.
- Todo tamaño de texto en `rem` y con escalas de accesibilidad.
- Foco visible en todos los interactivos (doble anillo).
- Etiquetas accesibles: el nombre detrás del punto en `Tipo · Qué es» es el nombre accesible
  («Botón · Guardar» → «Guardar»).
- Texto del servidor copiado literal; los datos se formatean como los formatea el núcleo:
  **`1.234,56 €`**.

## 9. Iconografía y movimiento

Iconos de un trazo, trazo de 1,5–2 px, `currentColor`, 20–24 px. Sin ilustraciones ni iconos
decorativos.

Movimiento: corto y funcional. Transiciones de 150–200 ms para estados (foco, pulsado, expansión),
sin rebotes. Nada se mueve por «ser más vivo»: la app se usa en sitios con prisa.

## 10. Qué hacer y qué no

**Hacer**

- Diseñar de móvil (390 × 844) y subir.
- Usar las variables de `tokens.css`; ningún hex ni tamaño a mano.
- Instanciar componentes del catálogo.
- Poner icono + texto + color en los estados del dinero.
- Formatear el dinero como `1.234,56 €`.
- Dejar hueco para las barras fijas (pestañas 64 px, acciones 72 px) y para el área segura.

**No hacer**

- No usar el color del acento para algo que no sea acción principal o foco.
- No distinguir por color solo.
- No meter sombras donde va una línea.
- No cambiar el tamaño de la tarjeta de acceso entre pantallas.
- No tapar el final del contenido con la barra de acciones (margen 72 + 16 px).
- No inventar un texto de error: se copia el del servidor.
- No diseñar de escritorio y luego escalar.

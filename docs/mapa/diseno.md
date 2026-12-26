# Mapa del diseño · el sistema de diseño de toda la app (F0.2)

> Mapa de **referencia**: decide el **sistema de diseño** que todas las fases
> (F1–F9) reutilizan, para que cada fase solo **crezca** y ninguna fase dibuje
> su propia manera de hacer un botón, una tarjeta o una pantalla.
>
> No dibuja pantallas: eso es de cada fase (`docs/diseno/<fase>/`). Aquí está
> **el lenguaje con el que se dibujan**.

## De dónde sale

| Fuente | Qué aporta |
|---|---|
| `design/opendesign/DESIGN.md` | El contrato de marca: la atmósfera, la paleta, la tipografía, las reglas de ancho. |
| `design/opendesign/tokens.css` | Los **tokens**, con sus nombres y sus valores. La fuente única. |
| `design/opendesign/components.html` | Los **componentes base**, con sus variantes y sus estados. |
| `design/opendesign/DECISIONES.md` | Las decisiones de diseño, con fecha y por qué. |
| `design/opendesign/pantallas/` | Las pantallas ya dibujadas: el **contrato de facto** (qué armazón usa cada una, qué estados tiene). |
| `app/src/estilos/tokens.css` | Los tokens **tal como los usa el frontend**: los mismos nombres. |
| `app/src/ui/componentes.tsx` | Los componentes base **ya implementados** en React. |
| `docs/mapa/dominio.md` §10 | Los **cinco estados** que tiene toda pantalla. |
| `docs/mapa/arquitectura.md` §3.3–3.4 | Los errores: el texto que se enseña es el del backend, literal. |

> **Una cosa, un sitio.** Este documento **no duplica** los valores de los
> tokens: los **enlaza** (`design/opendesign/tokens.css` y
> `app/src/estilos/tokens.css`, que tienen los mismos nombres a propósito). Si un
> valor cambia, cambia en el `tokens.css`; aquí solo se explica **para qué** sirve
> cada uno.
>
> Lo que sí **decide** este documento, y no estaba en el diseño anterior, es la
> **plantilla de pantalla** (el armazón) y la **gramática de navegación**
> (`docs/mapa/pantallas.md` §3). Esas dos cosas son nuevas: el diseño anterior
> las tenía implícitas, pantalla a pantalla.

---

## 1. Cómo leer este mapa

| § | Qué |
|---|---|
| §1 | Cómo leer este mapa |
| §2 | Los principios que no se negocian |
| §3 | Los tokens: los grupos y para qué sirve cada uno |
| §4 | Los componentes base: variantes y estados |
| §5 | Las **plantillas de pantalla** (el armazón) |
| §6 | Los patrones de formulario y de lista |
| §7 | Los estados de pantalla y sus reglas |
| §8 | Los tres anchos: móvil, tableta y escritorio |
| §9 | La accesibilidad, como contrato |
| §10 | Los textos: de dónde sale cada uno |
| §11 | Lo que este mapa **no** decide (las dudas) |

---

## 2. Los principios que no se negocian

Estos siete mandan sobre cualquier fase. Si una pantalla los incumple, es un
error de diseño, no una excepción.

| # | Principio | Por qué | Dónde se comprueba |
|---|---|---|---|
| **P1** | **Móvil primero.** Se dibuja a 390 px y se **sube**. Nunca se dibuja en escritorio y se «baja». | La app se usa de pie, con el móvil en la mano, en el momento de pagar. | Las tres variantes del artefacto (`data-od-ancho="390"`, `"768"`, `"1440"`). |
| **P2** | **La columna se estira, el contenido no.** | Una línea de 960 px de texto es ilegible. Lo que crece es el hueco. | `--ancho-columna` y `--ancho-columna-escritorio`. |
| **P3** | **Nada se distingue solo por color.** Cada estado del dinero lleva **icono + texto + color**. | WCAG 2.2 SC 1.4.1. | Los distintivos (`--paid`, `--partial`, `--pending`, `--danger`) y sus iconos. |
| **P4** | **Un solo acento, y solo para la acción principal y el foco.** | Si hay dos botones primarios, hay dos acciones principales: eso es un error de jerarquía. | `--accent`. |
| **P5** | **Sin sombras como separador.** La separación es una línea (`--border-subtle`) o un cambio de superficie. | Una app que se usa de día no necesita profundidad falsa. | `--border-subtle`. |
| **P6** | **El error va en el campo que lo provocó**, nunca en un banner genérico. | Y el texto es **el del backend, literal**. | §7.4. |
| **P7** | **Instancias, no copias.** Un componente nuevo se **añade al catálogo**; no se redibuja en la pantalla. | Un cambio en la base tiene que llegar a todas las pantallas. | §4. |

> **P1–P7 son la versión corta de `design/opendesign/DESIGN.md` §§1–10.** Si
> este documento y aquel se contradicen, **manda `DESIGN.md`**, que es el
> contrato de marca con fecha. Este documento lo **ordena** para las fases.

> **Y una regla que no es de diseño, pero lo parece**: la interfaz **solo
> presenta y llama** (`docs/mapa/arquitectura.md` §1.2). En el diseño eso
> significa una cosa concreta: **ningún componente calcula**. Un «total» de
> una lista, un «saldo», un «reparto» o un «%» **llega ya calculado** del
> backend (`Importe.cents` y `Importe.text`), y el componente lo pinta. Si un
> componente necesita un número que no le llega, **falta un comando**: no se
> calcula en la interfaz.

---

## 3. Los tokens: los grupos y para qué sirve cada uno

Los tokens viven en `design/opendesign/tokens.css` (OpenDesign) y en
`app/src/estilos/tokens.css` (el frontend), **con los mismos nombres**. Cada
fase **usa** los tokens; **no escribe hex ni medidas a mano**.

### 3.1 Los grupos

| Grupo | Prefijo | Qué decide | Ejemplos |
|---|---|---|---|
| **Superficies** | `--bg-*` | El plano del fondo y los planos de encima. | `--bg-base`, `--bg-surface`, `--bg-raised`, `--bg-inset` |
| **Bordes** | `--border-*` | La separación y el borde de los campos. | `--border-subtle`, `--border-strong` |
| **Texto** | `--text-*` | El color del texto según su importancia. | `--text-primary`, `--text-secondary`, `--text-on-accent` |
| **Acento** | `--accent`, `--accent-soft` | La marca: acción principal, foco, casa seleccionada. | `--accent`, `--accent-soft` |
| **Estados del dinero** | `--paid`, `--partial`, `--pending`, `--danger` (+ `-soft`) | El color **propio** de cada estado. Nunca el acento. | `--paid`, `--pending-soft` |
| **Foco** | `--focus-ring-*` | El doble anillo. | `--focus-ring-inner`, `--focus-ring-outer` |
| **Velo** | `--overlay-scrim` | El fondo de los diálogos. | `--overlay-scrim` |
| **Espaciado** | `--space-1..8` | La escala de espaciado: **múltiplos de 4, sin excepciones**. | `--space-4` = 16 px |
| **Radios** | `--radius-*` | Las tres formas de la app. | `--radius-sm`, `--radius-md`, `--radius-lg`, `--radius-pill` |
| **Métricas del armazón** | `--alto-*`, `--ancho-*`, `--bp-*`, `--margen-lateral`, `--lado-flotante`, `--sitio-*` | Los tamaños fijos de la estructura. | `--alto-barra`, `--alto-pestanas`, `--alto-acciones` |
| **Tipografía** | `--text-xs..2xl`, `--escala-*`, `--titulo-size`… | Los tamaños y las escalas de accesibilidad. | `--importe-size` |
| **Familia** | `--fuente` | Inter, con la pila del sistema como respaldo. | `--fuente` |

### 3.2 Las reglas de uso

1. **Un valor escrito a mano es un error.** Si no hay token, se añade al
   `tokens.css` (con su motivo) o se usa uno que ya existe.
2. **Las escalas de accesibilidad multiplican.** `--escala-texto`,
   `--escala-titulos`, `--escala-importes`, `--escala-cuerpo` están a `1` hoy;
   F9 las mueve (las sube la persona, no el sistema).
3. **Todo tamaño de texto va en `rem`.** Así el ajuste de letra del navegador y
   del sistema lo cambia sin tocar el CSS.
4. **Los importes usan `tabular-nums`** (`t-importe`, `t-importe-grande`), para
   que las columnas de dinero cuadren.
5. **El alto real de las barras fijas se publica en una variable aparte**
   (`--alto-pestanas-medido`, `--alto-acciones-medido`). El token es el
   **mínimo**; el real cambia con la letra del sistema, y el contenido tiene que
   reservarlo.

### 3.3 Los tokens de la altura: **dónde está cada uno**

El armazón con tres anchos necesita la altura real de las barras y la de la
pantalla dibujada. **Cada uno de estos tokens vive en un sitio distinto**, y
esa es la tabla que lo dice:

| Token | **Dónde vive de verdad** | Para qué |
|---|---|---|
| `--alto-pantalla` | **Solo en los artefactos**: lo definen **23** de los 99 de `design/opendesign/pantallas/` (los que tienen una altura de referencia fija). **No** está en `design/opendesign/tokens.css` ni en `app/src/estilos/tokens.css`. | La altura mínima de la pantalla dibujada en el artefacto. |
| `--alto-pantalla-compacta` | **Solo en los artefactos** (en esos mismos 23, como `--alto-pantalla`). | La altura mínima cuando la ventana es más baja que la de referencia (con la letra grande o en un móvil pequeño). |
| `--alto-pantalla-escritorio` | **Solo en los artefactos** (en esos mismos 23). | La altura mínima de la variante de escritorio. |
| `--alto-acciones-medido` | **Lo publica la app**: `app/src/ui/componentes.tsx:386` (`useAltoPublicado(acciones, "--alto-acciones-medido")`). **No** está en ningún `tokens.css` ni en ningún artefacto: es un valor **medido en tiempo de ejecución**. | El alto real de la barra de acciones, con la letra grande. |
| `--alto-pestanas-medido` | **Lo publica la app**: `app/src/ui/componentes.tsx:311`. **No** está en ningún `tokens.css` ni en ningún artefacto: también es un valor **medido en tiempo de ejecución**. | El alto real de la barra de pestañas, con la letra grande. |

> **Los tres primeros son de diseño, no de la app.** Sirven para que el
> artefacto dibujado tenga una altura coherente. Los **dos últimos son
> medidas**, no constantes: por eso el CSS los **consume con un valor de
> reserva** (`var(--alto-acciones-medido, var(--sitio-acciones))`) y por eso
> nunca se escriben a mano.
>
> **La regla para las fases**: un token que **no** está en un `tokens.css` **no
> se escribe a mano**. O se **añade** al `tokens.css` (los dos `tokens.css`, con
> el mismo nombre) o se **publica** en tiempo de ejecución, como hacen
> `--alto-pestanas-medido` y `--alto-acciones-medido`. Si un valor cambia,
> cambia en su sitio y en el artefacto, en el mismo commit.

---

## 4. Los componentes base: variantes y estados

El catálogo vive en `design/opendesign/components.html` (la referencia visual) y
en `app/src/ui/componentes.tsx` (la implementación React). **Las fases no
crean componentes nuevos sin pasarlos por aquí primero.**

### 4.1 El catálogo

| Componente | Variantes | Estados | Notas |
|---|---|---|---|
| **Botón** | `primario` · `secundario` · `fantasma` · `más` · `menos` · `estado vacío` | normal · pulsado · deshabilitado · cargando | Alto mínimo `--alto-boton` (44 px). Icono a la izquierda o a la derecha. **Un solo primario por pantalla.** El «más» y el «menos» son del contador de porcentajes. |
| **Campo** | texto · contraseña · número · selector · área · búsqueda | normal · foco · error · deshabilitado | Etiqueta, valor, ayuda, error. El error va **debajo**, con `--danger`. La contraseña **no se borra** al fallar y **se repite** al ponerla nueva. |
| **Fila de lista** (`ficha`) | con avatar · con icono · con valor · con distintivo | normal · foco · pulsado | Alto `--alto-fila` (64 px). Avatar a la izquierda, texto y valor, chevron a la derecha. |
| **Distintivo · Estado** | pagado · parcial · pendiente · error · acento | — | Pastilla con `--*-soft` de fondo y el color del estado. **Nunca solo color**: siempre icono + texto. |
| **Avatar · Fila** | — | — | Iniciales sobre `--bg-inset`, forma de píldora. |
| **Casilla · Persona** | — | marcado · desmarcado · deshabilitado | Con nombre, rol y acciones. |
| **Interruptor · Fila** | — | encendido · apagado · deshabilitado | Interruptor con etiqueta **y descripción**. El estado se dice con texto, no solo con la palanca. |
| **Segmentos** (control segmentado) | gastos · casas · pagos | opción activa · inactiva | Un solo valor, 2–4 opciones, todas visibles. |
| **Botón · Ver / Ocultar la contraseña** | — | — | Con icono de ojo. El campo **no** se borra al alternar. |
| **Botón · Estado vacío** | — | — | La acción del estado vacío. **No** es un «+» flotante. |
| **Esqueleto** | avatar · bloque · líneas | — | Los estados de carga se **dibujan**, no se describen. Nunca un spinner sobre contenido que ya se ve. |
| **Diálogo · Confirmar** | — | — | Sobre el velo. Con su botón destructivo (`--danger`). |
| **Aviso** | — | — | Un mensaje con salida. Nunca sustituye al error de un campo. |
| **Importes** | `t-importe` · `t-importe-grande` | — | Con `tabular-nums`. El grande (`--text-2xl`) es el dato principal de la pantalla. |
| **Cabecera · Estás al día** | — | — | La cabecera de la casa cuando no queda nada pendiente. |
| **Cantidad · Estado** | — | — | El importe con el estado del dinero: los dos, siempre juntos. |
| **Icono** | un trazo, 20–24 px, `currentColor` | — | El catálogo está en `design/opendesign/DESIGN.md` §6 y en `app/src/ui/iconos.tsx`. |
| **Texto** | iniciales · mes · opción · rol · suceso · texto · título · valor | — | Los estilos semánticos (`t-titulo-pantalla`, `t-cuerpo`, `t-pequeno`…), no tamaños sueltos. |

### 4.2 Las reglas de los componentes

- **Se instancian, no se dibujan** (P7). Si hace falta un componente que no
  está, **se añade al catálogo** con su variante y sus estados, y se usa en
  todas las pantallas.
- **El nombre accesible es lo que va detrás del punto**: `Botón · Guardar` →
  «Guardar». El punto separa el **tipo** del **nombre**.
- **Todo interactivo tiene foco visible** (el doble anillo) y **área pulsable
  de 44 × 44 px**, también los iconos de fila.
- **El botón flotante «+»** es de las pantallas *de listado* que tienen una
  acción de creación: `Mis casas`, `Gastos`. En el escritorio se va con la
  barra lateral (arriba a la derecha), porque abajo a la derecha se solapa con
  el contenido.
- **La barra de acciones del formulario es un marco del armazón**, no un
  componente (§5.4): solo existe dentro de una pantalla de formulario.

---

## 5. Las plantillas de pantalla (el armazón)

Esta es la parte **nueva** de este mapa: el diseño anterior tenía las ventanas,
pero no las tenía **fijadas como plantilla** con sus reglas. Hay **seis**, y
cada pantalla de todas las fases usa una.

> **Las plantillas son de `docs/mapa/diseno.md`, la navegación es de
> `docs/mapa/pantallas.md`.** Una plantilla dice **cómo se pinta** una
> pantalla; la navegación dice **a dónde lleva**. Las dos se necesitan: una
> pantalla sin ruta no existe, y una ruta sin plantilla «baila».

### 5.0 El catálogo de plantillas

| Plantilla | Qué es | Barra superior | Barra de pestañas | Barra de acciones | Diálogo |
|---|---|---|---|---|---|
| **P-A · Acceso** | La tarjeta de acceso. **Siempre del mismo tamaño.** | — | — | — | — |
| **P-B · App** | Una pantalla de la app, con pestañas. | ✅ | ✅ | — | — |
| **P-C · Detalle** | La ficha de algo (casa, gasto, miembro, deuda). | ✅ | ✅ | — | — |
| **P-D · Formulario** | Crear o cambiar algo. | ✅ | — | ✅ | — |
| **P-E · Diálogo** | Una confirmación o una pregunta corta, sobre el velo. | — | — | — | ✅ |
| **P-F · Lectura** | Un texto largo sin datos (legal, ayuda). | ✅ (con volver) | — | — | — |

### 5.1 P-A · Acceso

- Una **tarjeta centrada** (`--bg-surface`, radio `--radius-lg`), con el mismo
  tamaño en todas las pantallas de acceso. **El tamaño no cambia** al pasar de
  una a otra: por eso existe la decisión del 06/12/2026 («las pantallas bailan»).
- El **error va abajo del todo de la tarjeta**, para que no mueva el layout.
- **Sin barra de pestañas**: la persona aún no está dentro.
- **Sin barra de acciones**: los botones están dentro de la tarjeta.
- Contenido: título, campos, botón principal, y enlaces secundarios («¿Ya tengo
  cuenta aquí?», «Entrar con el archivo»).

### 5.2 P-B · App

- **Barra superior** (`--alto-barra`, 56 px): el título de la pantalla y, a la
  derecha, las **zonas de acción** (cambiar de casa, editar, añadir). La barra
  va **en el flujo**, no fija: así el contenido nunca queda debajo.
- **Barra de pestañas** abajo (`--alto-pestanas`, 64 px mínimo): Inicio ·
  Gastos · Pagos · Cuenta.
- **Contenido**: `--margen-lateral` a los lados.
- **Botón flotante «+»** opcional, abajo a la derecha (`--lado-flotante`).
- El contenido reserva el sitio de las barras: `--sitio-pestanas` abajo, y
  `--sitio-pestanas + --lado-flotante + --space-8` si hay botón flotante.

### 5.3 P-C · Detalle

- Igual que P-B, pero la barra superior lleva **«Volver»** a la izquierda y el
  título de **la cosa** (no de la sección).
- Las acciones de la cosa (editar, cambiar) están en la barra o en el
  contenido, según lo que prototipó la fase.

### 5.4 P-D · Formulario

- **Barra superior** con «Volver» y el título.
- Contenido con la **barra de acciones fija abajo** (`--alto-acciones`, 72 px):
  «Cancelar» (secundario) + el botón que dice **lo que hace** («Añadir gasto»,
  «Apartar», no «Guardar»).
- El contenido deja **72 + 16 px** libres abajo, para que la barra no tape el
  final.
- **Sin barra de pestañas**: con las pestañas encima, los botones quedaban
  encimados.
- Un formulario es una **tarea**: se acaba o se cancela. Por eso no lleva
  navegación.
- El botón de la derecha se **deshabilita** (con su motivo) mientras falte
  algo por rellenar, y se pone **ocupado** (`aria-busy`) mientras guarda.

### 5.5 P-E · Diálogo

- Sobre el **velo** (`--overlay-scrim`).
- Móvil: casi a pantalla completa. Tableta: 420 px. Escritorio: 480 px.
- Botones al **pie**, a la altura del pulgar.
- Se cierra con «Cancelar» y con la llave de escape.
- **Solo una acción destructiva** (la que borra o deja algo): es la que lleva
  `--danger`.

### 5.6 P-F · Lectura

- Barra superior con «Volver» y el título; el texto debajo.
- Sin pestañas, sin acciones.

### 5.7 El flujo de plantillas

```
        ┌──────────┐
        │  P-A    │  acceso: crear cuenta, entrar, entrar con el archivo
        │ Acceso  │
        └────┬─────┘
             │ la cuenta existe y está desbloqueada
             ▼
        ┌──────────┐        ┌─────────────┐
        │  P-B    │───────▶│  P-D        │  cualquier acción de crear
        │   App   │        │ Formulario  │  o de cambiar
        └──┬───┬───┘        └──────┬──────┘
           │   │                   │
           │   │  un elemento      │ confirmar / cancelar
           │   ▼                   ▼
           │ ┌──────────┐    ┌──────────┐
           │ │  P-C    │    │  P-E    │
           │ │ Detalle │    │ Diálogo │
           │ └──────────┘    └──────────┘
           │
           │  un texto largo
           ▼
        ┌──────────┐
        │  P-F    │
        │ Lectura │
        └──────────┘
```

> **Regla de las transiciones.** De P-B a P-C, a P-D o a P-E: la barra superior
> **no desaparece** (solo cambia el título y aparece «Volver»). De P-D a P-E
> (un diálogo de confirmación dentro de un formulario) el formulario **se queda
> debajo**: el diálogo va encima, no se sustituye.

---

## 6. Los patrones de formulario y de lista

No son plantillas: son **patrones** que se repiten en varias plantillas. Se
documentan aquí para que las fases los copien igual.

### 6.1 Los patrones de formulario

| Patrón | Qué es | Dónde se usa |
|---|---|---|
| **Campo con etiqueta y ayuda** | Etiqueta arriba, valor, ayuda debajo en `--text-secondary`. | Todos los formularios con un dato. |
| **Elección única en segmentos** | 2–4 opciones, todas visibles. | Tipo de gasto, reparto, mes, casas. |
| **Elección única en lista** | Filas con un radio; cada fila con su descripción. | Rol, frecuencia, quién paga. |
| **Importe con teclado numérico** | Campo con teclado numérico y el **símbolo de la moneda**; el importe se ve formateado (`1.234,56 €`), no en bruto. | Todo importe. |
| **Interruptor con descripción** | Para una opción que se enciende y se apaga, con su explicación debajo. | «Cada uno ve solo lo suyo». |
| **Contador − / +** | Para porcentajes; con «Fijar» y «Repartir por igual». | Porcentajes. |
| **Selección múltiple con personas** | Una fila por persona, con su casilla y su rol. | Responsables, participantes. |
| **Paso de confirmación** | Formulario en dos pasos cuando el segundo **no se puede deshacer** (un gasto nuevo, una invitación). | Nuevo gasto, invitación. |

### 6.2 Los patrones de lista

| Patrón | Qué es | Dónde se usa |
|---|---|---|
| **Lista de filas** | `ficha`: avatar/icono, nombre y matiz, valor o distintivo, chevron. | Todo. |
| **Lista agrupada** | Con un título de sección entre grupos. | Miembros por rol, meses por año. |
| **Lista de dos columnas** | En tableta y escritorio, para listas **largas y planas**. | Gastos, miembros, deudas, contactos, historial. |
| **Lista filtrada** | Con un control segmentado encima («Todos» · «Fijos» · «Variables» · «Puntuales»). | Gastos, deudas, historial. |
| **Lista de importes** | Con los importes alineados a la derecha y en `tabular-nums`. | Mes, saldos, pagos. |
| **Estado vacío con su acción** | Texto que explica y un botón que empieza. | Todo. |

> **La lista de dos columnas es de listas completas, no de la lista partida por
> la mitad.** Cada columna es una lista entera (con su cabecera y su final), y
> el orden se lee por columnas.

### 6.3 La cabecera del mes y de la casa

Dos cabeceras que se repiten:

- **La cabecera de la casa**: el nombre de la casa, el **estado del mes** («Aún
  tienes que poner en el bote» con el importe grande, o «Estás al día»), y el
  acceso a «Miembros», «Saldos» y «Reservas del bote».
- **La cabecera del mes**: el mes (con «Mes anterior» y «Mes siguiente»), y las
  tres cifras: previsto, pagado y falta.

---

## 7. Los estados de pantalla y sus reglas

Los **cinco** estados los fija `docs/mapa/dominio.md` §10 (y el diagrama 7 de
`docs/uml/F0/backend.md`). Aquí van las reglas **de dibujo** de cada uno.

### 7.1 Vacío

- Es **una lista que llega vacía**, no un error. El backend devuelve una lista
  vacía y la interfaz la pinta como vacío.
- Lleva **texto que explica** («Aún no hay gastos») y **su acción**
  («Añade los gastos de la casa para repartirlos» + botón).
- **Nunca** un error disfrazado de vacío, ni al revés.

### 7.2 Cargando

- Con **esqueletos** (`esq--avatar`, `esq--bloque`, `esq--linea`), con la forma
  real de lo que va a aparecer. **Nunca** un spinner encima de contenido que ya
  se ve.
- `role="status"` y `aria-live="polite"` en el texto «Cargando…».
- A los 15 s, si sigue cargando, un **aviso con salida** («Reintentar»): una
  carga eterna es un callejón sin salida. (Es lo que ya hace
  `app/src/pantallas/estados.tsx`.)

### 7.3 Deshabilitado

- **Se ve, se explica, no se puede pulsar.** El motivo va al lado, en
  `--text-secondary`.
- **Lo dice el backend**, no la interfaz: `acciones_disponibles` devuelve
  `habilitada: false` con su `motivo` (A-9 de `docs/mapa/arquitectura.md`).
- Nunca un botón invisible: si la acción no se puede hacer, se ve por qué.

### 7.4 Error

- **El texto es el del backend, literal** (`ErrorDeDominio.message`), y va **en el
  campo** que lo provocó, con `campos` apuntando a él.
- En la tarjeta de acceso, **abajo del todo**, para que el layout no baile.
- En una pantalla que no tiene campo (un listado), el error va en un **aviso**
  con salida («Reintentar»).
- Un error de la **maquinaria** (`unexpected`, `network`, `offline`,
  `book_requires`…) se reconoce **por su `code`** y **no se traduce**.

### 7.5 Foco

- El **doble anillo** (`--focus-ring-inner` + `--focus-ring-outer`) en todos los
  interactivos. Nunca se quita el contorno.
- El foco **se ve en el artefacto**: cada pantalla tiene su variante «Foco», con
  el elemento que lo tiene marcado.
- El recorrido de foco es **el orden de lectura**: la barra, el contenido, las
  barras fijas.

---

## 8. Los tres anchos: móvil, tableta y escritorio

Las reglas están en `design/opendesign/DESIGN.md` §5. Aquí se añade lo que hace
falta para que las fases **dibujen** los tres.

### 8.1 La tabla

| Ancho | Cuándo | La columna | Las pestañas | El diálogo | Las listas |
|---|---|---|---|---|---|
| **Móvil** | hasta 767 px | 390 px, centrada | abajo | casi a pantalla completa | una columna |
| **Tableta** | desde 768 px | 720 px, centrada, 24 px de margen | abajo | 420 px | dos columnas si son largas y planas |
| **Escritorio** | desde 1024 px | 960 px | **barra lateral** a la izquierda (240 px) | 480 px | dos columnas |

### 8.2 Las reglas

1. **Los cortes son `min-width`**, nunca `max-width`: lo que no cabe en el móvil
   sigue sin caber, y lo de arriba se **añade**.
2. **La columna se estira, el contenido no** (P2).
3. **La barra lateral lleva lo que llevaba la barra de pestañas**, en vertical,
   con el **mismo orden y las mismas etiquetas**. El «+» flotante se va con ella
   (arriba a la derecha), porque abajo a la derecha se solapa con el contenido.
4. **La barra de acciones del formulario sigue fija abajo en los tres anchos**:
   es la que se usa con el pulgar.
5. A 320 px, con la letra al 200 % y con las escalas a 1,5, **nada se
   desborda**: lo que no cabe baja de línea o se esconde; nunca se recorta.
6. Los tres anchos van **en el mismo artefacto**, marcados con
   `data-od-ancho="390"`, `"768"` y `"1440"`.

---

## 9. La accesibilidad, como contrato

No es una revisión final: es una condición de aceptación de cada fase.

| Regla | Medida |
|---|---|
| Contraste del texto | ≥ 4,5:1 (3:1 si es grande). |
| Contraste de componentes y bordes | ≥ 3:1. |
| Área pulsable | ≥ 44 × 44 px, **también los iconos de fila**. |
| Nada solo por color | **icono + texto + color** en cada estado del dinero. |
| Foco visible | doble anillo en todos los interactivos. |
| Tamaño de texto | todo en `rem`, con escalas de accesibilidad. |
| Movimiento | transiciones de 150–200 ms; con `prefers-reduced-motion`, sin movimiento. |
| Contraste forzado | con `forced-colors: active`, los bordes se adaptan. |
| Formularios | etiqueta asociada al campo; el error va con `aria-describedby`; el botón ocupado con `aria-busy`. |
| Diálogos | el foco entra, queda atrapado y vuelve al botón que los abrió. |
| Salto al contenido | el primer enlace de la página salta al contenido (ya está en `app/src/ui/componentes.tsx`). |

> **El modo oscuro es una paleta propia, no una inversión.** Se audita como
> cualquier otra: los tokens de `prefers-color-scheme: dark` tienen sus
> valores, no un filtro.

---

## 10. Los textos: de dónde sale cada uno

1. **Los errores**: del backend, **literal** (`ErrorDeDominio.message`). La
   interfaz no los reescribe.
2. **El resto de los textos**: del catálogo i18n (`app/src/i18n/es.ts` en el
   legado; el del port, en su sitio). El **catalogo** y el **idioma activo** los
   decide `docs/mapa/arquitectura.md` (A-5).
3. **El dinero**: `1.234,56 €`. **La interfaz no formatea**: el importe llega
   con su `text` (`Importe`).
4. **Los meses**: `diciembre de 2026` (en el texto) y `YYYY-MM` (en el dato).
5. **Los datos de ejemplo** del prototipo son de ejemplo, pero **los textos de
   los estados y de los errores son los reales**.

---

## 11. Lo que este mapa **no** decide (las dudas)

Estas dudas **estorban a las fases**. No se deciden aquí: se llevan a Gabriel.

> **Las dudas viven en `docs/mapa/pantallas.md` §8** (la lista `G-1`…`G-18`),
> que es el documento dueño de la navegación **y** de las dudas. Este documento
> **no repite ninguna**: solo dice **qué** de cada duda afecta al diseño.
>
> | Duda | Qué decide el diseño | Dónde se resuelve |
> |---|---|---|
> | **G-1** | Las **etiquetas** de la barra lateral del escritorio | `pantallas.md` §8, G-1 |
> | **G-2** | El **ancho de la columna** de los formularios en escritorio | `pantallas.md` §8, G-2 |
> | **G-7** | La **posición** del diálogo en el escritorio | `pantallas.md` §8, G-7 |
> | **G-8** | Si el **«+» flotante** se ancla en escritorio | `pantallas.md` §8, G-8 |
> | **G-10** | Si «Mis datos» y «Borrar todo» van en una **zona aparte** de la lista de «Cuenta» | `pantallas.md` §8, G-10 |
> | **G-13** | Cuál **esqueleto** va en cada lista | `pantallas.md` §8, G-13 |
> | **G-14** | Qué es «casi a pantalla completa» en el móvil | `pantallas.md` §8, G-14 |

> **Por qué aquí no hay texto de duda.** El texto de cada duda está **una sola
> vez**, en el documento que la posee (`pantallas.md` §8). Si estuviera aquí
> también, bastaría con que uno de los dos se cambiara para que los dos dijeran
> cosas distintas: un dato en dos sitios es un dato que se desincroniza.
>
> **Cómo se tratan.** Cada duda va a la lista de dudas de la fase (`F1.1`,
> `F1.2`…), con su número. Cuando Gabriel decida, se corrige **el documento
> dueño** (`pantallas.md`) **y** la fase, en el mismo commit. Si la decisión
> cambia el sistema de diseño, se corrige también este documento, para que la
> **forma** que se usa lo refleje.

---

## 12. Las referencias

| Documento | Qué aporta |
|---|---|
| `design/opendesign/DESIGN.md` | El contrato de marca. **Manda** si hay contradicción. |
| `design/opendesign/tokens.css` | Los tokens, con sus valores. |
| `design/opendesign/components.html` | Los componentes de referencia. |
| `design/opendesign/DECISIONES.md` | Las decisiones, con fecha y por qué. |
| `design/opendesign/pantallas/` | Las pantallas dibujadas: el contrato de facto. |
| `app/src/estilos/tokens.css` | Los tokens del frontend (los mismos nombres). |
| `app/src/ui/componentes.tsx` | Los componentes implementados. |
| `app/src/pantallas/` | Las pantallas implementadas de la versión anterior. |
| `docs/mapa/pantallas.md` | La navegación: qué pantalla lleva a cuál. |
| `docs/mapa/dominio.md` §10 | Los cinco estados de pantalla. |
| `docs/mapa/arquitectura.md` §3 | Los errores y los comandos. |
| `docs/roadmap.md` | Las fases. |

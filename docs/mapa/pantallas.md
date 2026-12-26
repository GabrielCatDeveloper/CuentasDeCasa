# Mapa de las pantallas · toda la app, de F1 a F9 (F0.2)

> Mapa de **referencia**: decide **qué pantallas existen**, **en qué fase
> aparece cada una**, **qué comandos del backend usan**, **a dónde llevan** y
> **cómo se navega** — para que cada fase solo **crezca** y ninguna obligue a
> rehacer la navegación de las anteriores.
>
> No dibuja pantallas ni inventa requisitos. Lo que no está en
> `docs/roadmap.md` ni en el mapa del dominio está anotado como **duda**
> (§8), no decidido aquí.

## De dónde sale

| Fuente | Qué aporta |
|---|---|
| `docs/mapa/dominio.md` | Las **entidades** y la fase en que aparece cada una (§4.0). Da la fase de cada pantalla. |
| `docs/mapa/arquitectura.md` §3.4 | Los **comandos** del backend, con sus errores, por fase. |
| `docs/mapa/diseno.md` | El **sistema de diseño**: las plantillas de pantalla, los componentes, los tokens, los tres anchos. |
| `design/opendesign/recorridos.json` | Los **recorridos** y sus pantallas (el orden en que se enseñan). |
| `design/opendesign/pantallas/` | Las pantallas ya dibujadas (el **contrato de facto**). |
| `app/src/App.tsx` | Las **rutas** reales de la app de la versión anterior. |
| `app/src/i18n/es.ts` | Los **textos** reales, por clave. |
| `docs/roadmap.md` | Las fases F1–F9. |

> **Una cosa, un sitio.** Este documento **no repite** la lista de comandos
> (está en `docs/mapa/arquitectura.md` §3.4): la **enlaza**, con el nombre
> literal del comando. Los errores de cada comando **no** se copian aquí: se
> consultan en §3.3 de la arquitectura. Lo que sí es propio de este documento
> es **qué pantalla usa qué comando** y **a dónde lleva**.

---

## 1. Cómo leer este mapa

- **Fase**: la fase en la que **aparece** la pantalla. La regla: la fase de la
  **entidad principal** que la pantalla muestra o cambia (`docs/mapa/dominio.md`
  §4.0); si la pantalla no tiene entidad (el acceso, la lista de casas), la
  fase es la del **comando** que la sirve. Y si la pantalla **sirve a una
  pestaña de la barra fija** (que existe desde F1), la fase es la de la
  **pestaña**: la pantalla tiene que existir desde que la pestaña existe, aunque
  esté vacía (§5.2). Es el caso de la fila **#59** («Cuenta», `/cuenta`), que
  está en **F1** y **crece** después (F2, F4, F5, F7, F9).
- **Comandos**: los que la pantalla **llama**. Se dan por su **nombre literal**
  (`crear_gasto`, `listar_casas`…), tal como están en `docs/mapa/arquitectura.md`
  §3.4. **Ningún comando nuevo se inventa aquí**: si una pantalla necesita uno
  que no está en el mapa, es una **duda** (§8).
- **Ruta**: la ruta de la URL de la pantalla. Se **mantiene** la de la versión
  anterior (`app/src/App.tsx`) cuando existe, para que ninguna fase rompa un
  enlace que ya existe; las nuevas se crean con el mismo criterio (§3.2).
- **Lleva a**: las pantallas a las que esa pantalla navega. Los enlaces del
  armazón (pestañas, barra lateral) van en §2.2; aquí están los enlaces **dentro**
  de la pantalla (los botones y las filas). Una sola excepción: la fila **#59**
  («Cuenta») no los escribe, porque su «Lleva a» es la **tabla de §2.4**, que es
  la lista única de secciones de «Cuenta».

### Estructura

| § | Qué |
|---|---|
| §1 | Cómo leer este mapa |
| §2 | El armazón: las cuatro zonas y la navegación principal |
| §3 | La navegación: las rutas, las reglas y los patrones |
| §4 | **El inventario de pantallas**, por fase |
| §5 | Cómo se ocultan las funciones que aún no existen |
| §6 | Los tres anchos: qué cambia en móvil, tableta y escritorio |
| §7 | Los recorridos, de punta a punta |
| §8 | Las dudas |

---

## 2. El armazón: las cuatro zonas y la navegación principal

### 2.0 La regla que no se rompe: la interfaz **solo presenta y llama**

Esta regla viene del `docs/roadmap.md` (§2) y de `docs/mapa/arquitectura.md`
§1.2, y este mapa la **aplica** a cada pantalla:

| Lo que la interfaz **sí** hace | Lo que la interfaz **no** hace |
|---|---|
| Pintar lo que el comando devuelve | **Recalcular** una cifra (el reparto, el saldo, la cuota, lo que sobra) |
| Enviar lo que la persona escribe | **Validar** una regla de negocio (que el nombre no sea largo, que la edad sea legal, que el importe cuadre) |
| Comparar lo que ya viene calculado | **Formatear** el dinero (`1.234,56 €` lo pone el backend, en `Importe.text`) |
| Decidir **qué se ve** según el `code` del error | **Decidir** qué se puede hacer (`acciones_disponibles` lo dice el backend) |
| Guardar lo escrito mientras se guarda | **Guardar** el dominio (eso es el libro de cambios, en el backend) |

**Cada cifra de esta app sale de un comando.** No hay ni una sola pantalla que
calcule un importe, un reparto o un saldo. Por eso el inventario de §4.2 lista
**qué comando** usa cada pantalla: es la columna que **comprueba** la regla.

> **Una fila que todavía no puede cumplirla.** Cada fila que **pinta datos
> existentes** tiene que citar el comando que los devuelve. Hoy **no puede**
> hacerlo un grupo pequeño de filas, y **cada una lo dice en su propia fila** y
> tiene su duda en §8:
>
> | Fila | Qué pinta | Duda |
> |---|---|---|
> | **#39** («Compras») | La lista de compras. | **G-18** |
> | **#59** («Cuenta») | El nombre, la edad y el estado del archivo de recuperación; y el contacto de confianza. | **G-16** y **G-15** |
> | **#69** («Entrar») | El nombre, para saludar. | **G-16** |
> | **#77** («Contacto de confianza») | Quién es el contacto de confianza. | **G-15** |
> | **#79** («Ayudar a recuperar») | La lista de personas que te han elegido. | **G-15** |
>
> Las demás filas que no citan un comando de lectura son las que **solo
> escriben** (un formulario de alta), las que son **diálogos** (P-E: los datos
> los pinta la pantalla de debajo, §4.2) o las que **no pintan datos del
> backend** (los textos legales, que son un fichero local).

> **La excepción, y es una sola**: la **interfaz** puede decidir **cómo se
> enseña** un dato (el orden de una lista, el texto de un botón, si un campo
> sale o no). Lo que **no** puede es decidir **qué es verdad** sobre el dinero.

### 2.1 Las cuatro zonas

Toda pantalla de la app vive en una de estas cuatro zonas. **Las zonas son el
armazón**: no hay una quinta.

| Zona | Qué es | Qué hay dentro | Plantilla (`docs/mapa/diseno.md` §5) |
|---|---|---|---|
| **Z1 · Acceso** | Antes de entrar. | Crear la cuenta, entrar, entrar con el archivo, recuperar la cuenta. | P-A · Acceso |
| **Z2 · Casa** | La vida de una casa: sus gastos, su mes, sus miembros, su dinero. | Inicio, gastos, mes, miembros, saldos, reservas, cargos, pagos, correcciones, tickets, invitaciones. | P-B · App, P-C · Detalle, P-D · Formulario |
| **Z3 · Cuenta** | Lo tuyo, que no es de ninguna casa: tu cuenta, tu cuenta personal, tus ajustes. | La pantalla de «Cuenta» y sus secciones (la lista única está en §2.4). | P-B · App, P-C · Detalle, P-D · Formulario |
| **Z4 · Global** | Por encima de todo, en cualquier estado del dispositivo. | Actualización necesaria, error de red, error de la maquinaria, textos legales. | P-F · Lectura |

**La regla de las zonas**: cada pantalla pertenece a **una** zona, y la zona
decide **qué navegación lleva**:

- **Z1 (Acceso)**: **sin barra de pestañas**. La persona todavía no está dentro.
  Se navega con los enlaces de la propia tarjeta (volver, entrar con el
  archivo, ya tengo cuenta).
- **Z2 y Z3 (Casa y Cuenta)**: **con barra de pestañas**. Son las dos zonas de
  «dentro».
- **Z4 (Global)**: **sin barra de pestañas y sin acciones**: es una pantalla
  que tapa todo lo demás.

> **Los textos legales (#27) son de Z4, no de Z1 ni de Z3.** Se leen **antes
> de entrar** (desde el aviso legal del registro, `app/src/pantallas/acceso.tsx`)
> y también **desde dentro** (desde «Cuenta»): es la misma pantalla en los dos
> sitios. Como se puede abrir **en cualquier estado del dispositivo**, es
> **Z4 (Global)**: sin barra de pestañas, con «Volver» en la barra superior
> (`VentanaLectura`, `app/src/pantallas/legal.tsx`). Por eso **no** aparece en
> la lista de secciones de «Cuenta» (§2.4): es un enlace **suelto** a un texto
> legal, no una sección de la cuenta.

> **La Z1 se entra por un acceso, no por una pantalla.** La tarjeta de acceso
> (P-A) es lo primero que se ve cuando el dispositivo **no tiene cuenta**. Es
> el **origen** de estas rutas, y por eso **no** es una fila del inventario
> (§4.2): no es una pantalla de la app, es la **puerta**. Desde ella se llega a:
>
> | Ruta | Qué es | Pantalla |
> |---|---|---|
> | `/registro` | Crear la cuenta. | **#67** |
> | `/entrar` | Desbloquear el dispositivo con la contraseña. | **#69** |
> | `/entrar-con-archivo` | Entrar con el archivo de recuperación. | **#71** |
> | `/entrar-en-casa` | Entrar en una casa con un código de invitación. | **#83** |
> | `/recuperar` | Recuperar la cuenta con un contacto de confianza. | **#78** |
> | `/restablecer` | Restablecer la contraseña con el enlace recibido. | **#80** |
>
> **La puerta, en una sola palabra**: la tarjeta de acceso es la **raíz de la
> navegación de Z1**. Las pantallas de Z1 **se enlazan entre sí** (por ejemplo,
> «Entrar» lleva a «Crear una cuenta»), y por eso el destino de cada una está
> en su fila de §4.2.

### 2.2 La navegación principal: las cuatro pestañas

La barra de pestañas (móvil y tableta) y la barra lateral (escritorio) llevan
**las mismas cuatro entradas, en el mismo orden y con las mismas etiquetas**:

| # | Pestaña | Etiqueta | Ruta | Zona | Qué es | Contenido desde |
|---|---|---|---|---|---|---|
| 1 | Inicio | «Inicio» | `/` | Z2 | La casa en la que estabas, o la lista de casas si no tienes ninguna. | F1 |
| 2 | Gastos | «Gastos» | `/gastos` | Z2 | El catálogo de gastos de la casa. | F1 |
| 3 | Pagos | «Pagos» | `/pagos` | Z2 | El mes: lo que toca, lo pagado y lo que falta. | F1 |
| 4 | Cuenta | «Cuenta» | `/cuenta` | Z3 | Tu cuenta: tus datos, tu código de persona, tus deudas, tus ajustes. | F1 (la pantalla, vacía); F2 (la primera sección) |

> **La pestaña «Cuenta» y su contenido van por separado.** La pestaña está en
> la barra **desde F1**, y su pantalla (`/cuenta`) es la **lista de secciones**
> (§2.4). La pantalla **nace en F1** (fila **#59**, en el bloque de F1) y
> **crece** con cada fase: en F1 está **vacía** (la «capacidad ausente», §5.2),
> en F2 tiene la copia de seguridad y «borrar todo» (roadmap
> [**D4**](https://github.com/GabrielCatDeveloper/CuentasDeCasa/blob/main/docs/roadmap.md#d4-copia-de-seguridad-cuándo),
> «Copia de seguridad: cuándo», **decidido** el 25/12/2026: «en F2, como
> recomienda M4»; su **recomendación** dice: «en F2, con una contraseña propia
> del archivo, junto con “borrar todo de este dispositivo”; en F4 se amplía a
> la cuenta»), en F4 tiene tus datos, en F5 tus deudas y tus contactos, en F7
> «Conectar por QR», en F9 los ajustes. La tabla de §2.4 dice **qué sección
> llega en cada fase**.
>
> La columna «Contenido desde» dice **cuándo aparece la primera sección**, no
> cuándo aparece la pantalla. Por eso la lista de secciones (§2.4) lleva el
> **comando** de cada una, no la pestaña: la pestaña se pinta siempre, y el
> comando decide si hay algo dentro.

**Por qué son cuatro y no más.** La barra de pestañas es el **nivel superior**
del armazón, y tiene un límite físico: a 390 px caben cuatro etiquetas con su
icono; cinco ya no caben (y con la letra del sistema al 200 %, tampoco cuatro
se leen bien). El diseño anterior ya lo resolvió así (`app/src/ui/componentes.tsx`,
`PESTANAS`), y **es la decisión que manda**.

**Por qué «Inicio» es la casa.** No es una pantalla de bienvenida: es **la casa
en la que estabas**. Cambiar de casa se hace desde la barra superior (la zona
«Cambiar de casa»), no desde las pestañas. Así las cuatro pestañas son
**cuatro secciones**, no «cuatro sitios».

> **Decisión de F0.2 (nueva).** La barra de pestañas **no crece** en las fases
> siguientes. Las funciones nuevas **entran dentro** de las cuatro zonas:
> el historial (F2) y las invitaciones (F4) dentro de la casa; la cuenta
> personal (F5) y los ajustes (F9) dentro de «Cuenta»; los tickets (F8) dentro
> de la casa; la sincronización sin servidor (F7) no tiene pantalla propia
> (§3.5). **Una quinta pestaña obligaría a rediseñar las cuatro pantallas de
> la barra** en la fase en que llegara, y el diseño ya está hecho.

### 2.3 La zona de la casa: qué hay dentro

La casa (Z2) tiene **cuatro entradas** de segundo nivel, todas en la pantalla
de inicio:

| Entrada | Ruta | Desde | Qué es |
|---|---|---|---|
| **Miembros** | `/casa/:id/miembros` | F1 | Quién está en la casa y qué rol tiene. |
| **Saldos** | `/casa/:id/saldos` | F2 | Quién ha puesto más y quién menos. |
| **Reservas del bote** | `/casa/:id/reservas` | F3 | El dinero apartado. |
| **Historial** | `/casa/:id/historial` | F2 | Qué ha pasado en la casa. |

Y **dos** más que llegan más tarde, en la misma pantalla o en la barra:

| Entrada | Ruta | Desde | Qué es |
|---|---|---|---|
| **Invitar** (en «Miembros») | `/casa/:id/invitar` | F4 | Un código para que otra persona entre. |
| **Leer un ticket** | `/casa/:id/ticket` | F8 | Apuntar una compra desde la foto del ticket. |

> **Los posibles duplicados no son de la casa: son del aparato.** El comando
> `descartar_duplicado` descarta «solo en este dispositivo» (§3.4 de la
> arquitectura), y los duplicados son **cambios propios** que se parecen. Por eso
> la pantalla **#124** vive en **Z3 (Cuenta)**, en `/cuenta/duplicados`, y se
> entra desde **«Mis dispositivos» (#63)**, que ya lista los grupos de cambios
> que se parecen. Es la entrada que le faltaba (§3.5, «los cambios rechazados»).
> Está en la tabla de secciones de «Cuenta» (§2.4).

> **El historial, en la casa.** Es la decisión más delicada de este mapa (§8,
> duda **G-4**): el historial es de **la casa** (quién entró, qué se cambió), no
> de la cuenta. Va en la pantalla de inicio de la casa, en la misma fila de
> «Miembros» · «Saldos» · «Reservas del bote».

Y **un** acceso desde la barra superior de las pantallas de la casa:

| Zona de la barra | Qué es | Desde |
|---|---|---|
| **Cambiar de casa** | El selector de casa. | F1 |
| **Editar la casa** (lápiz) | En «Miembros», abre «Editar la casa». | F1 |

### 2.4 La zona de la cuenta: qué hay dentro

La «Cuenta» (Z3) es la pantalla de una lista de secciones, cada una con su
pantalla.

> **Esta tabla es la lista única de secciones de «Cuenta».** No se repite en
> ningún otro sitio de este mapa: es el **«Lleva a»** de la fila **#59** (§4.2)
> y es la **mitad de «Cuenta» del mapa de capacidades** (§5.1, cuya tabla
> «Mitad» apunta aquí). Si una sección cambia, se cambia **aquí** y en su fila
> del inventario, y nada más.
>
> **Y las tres listas coinciden.** Cada sección de esta tabla está **también**
> en el «Lleva a» de la fila **#59** (§4.2) y **también** en el mapa de
> capacidades de §5.1. La comprobación que lo verifica es que **toda ruta de
> esta tabla tiene un camino desde el armazón** (§3.1): ninguna sección queda
> huérfana.
>
> Cómo se lee cada columna. **Fila**: la fila del inventario (§4.2) cuando la
> sección es una **pantalla** (tiene ruta); «—» cuando es una **fila de la
> propia pantalla** de «Cuenta» (un dato, sin ruta). **Desde**: la fase en que
> aparece. **Comando que la sirve**: la sección se pinta cuando su comando
> existe (§5.1); las filas que pintan datos sin comando de lectura se explican
> abajo. **Se entra desde**: por dónde se llega a ella.

| Sección | Ruta | Fila | Desde | Comando que la sirve | Se entra desde | Qué es |
|---|---|---|---|---|---|---|
| **Tus datos** | — *(fila de «Cuenta»)* | — | F4 | — *(el nombre y la edad no tienen comando de lectura: **G-16**)* | la lista de «Cuenta» | Nombre y edad. |
| **Tu código de persona** | — *(fila de «Cuenta»)* | — | F4 | `codigo_persona` | la lista de «Cuenta» | El código con el que te añaden a una casa. |
| **Archivo de recuperación** | — *(fila de «Cuenta»)* | — | F4 | — *(sin comando de lectura: **G-16**)* | la lista de «Cuenta» | Si el archivo está descargado. *(la pantalla que lo genera, **#75**, `/cuenta/archivo`, se abre desde «Contraseña»)* |
| **Contraseña** | `/cuenta/contrasena` | **#76** | F4 | `cambiar_contrasena` | la lista de «Cuenta» | Cambiarla. |
| **Trabajo e ingresos** | `/cuenta/ingresos` | **#66** | F4 | `mis_ingresos` | la lista de «Cuenta» | Tu trabajo y tus ingresos. |
| **Contacto de confianza** | `/cuenta/contacto` | **#77** | F4 | `contacto_confianza` *(no hay comando que lo **devuelva**: **G-15**)* | la lista de «Cuenta» | Elegir quién te ayuda a recuperar la cuenta. |
| **Mis dispositivos** | `/cuenta/dispositivos` | **#63** | F4 | `mis_dispositivos` | la lista de «Cuenta» | Tus dispositivos y qué les falta. |
| **Posibles duplicados** | `/cuenta/duplicados` | **#124** | F4 | `posibles_duplicados` | **«Mis dispositivos» (#63)** | Los cambios propios que se parecen y cuentan dos veces. |
| **Mis deudas** | `/cuenta/deudas` | **#97** | F5 | `listar_deudas` | la lista de «Cuenta» | La cuenta personal. |
| **Contactos** | `/cuenta/contactos` | **#105** | F5 | `listar_contactos` | la lista de «Cuenta» | Gente que no usa la app. |
| **Conectar por QR** | `/conectar` | **#115** | F7 | `crear_oferta_red_local` | la lista de «Cuenta» | Emparejar otro dispositivo en la misma red, sin servidor. |
| **Ajustes visuales** | `/cuenta/ajustes` | **#121** | F9 | `obtener_ajustes` | la lista de «Cuenta» | Tamaño de letra, contraste, menos movimiento. |
| **Idioma** | `/cuenta/idioma` *(solo si el backend lo guarda: **G-9**)* | **#127** *(mientras no se decida)* | F9 | — *(sin comando: **G-9**)* | la lista de «Cuenta» *(sin enlace hasta que se decida **G-9**)* | Castellano, catalán, inglés. |
| **Descargar mis datos** | `/cuenta/datos` | **#42** | F2 | `exportar_copia` | la lista de «Cuenta» | La copia de seguridad. *(su sitio en la lista, y si va con «Borrar todo» en una zona aparte, es la duda **G-10**)* |
| **Bloquear la app** | `/cuenta/bloquear` | **#125** | F4 | `bloquear` | la lista de «Cuenta» | Bloquear la cuenta en este aparato. |
| **Borrar todo de este dispositivo** | `/cuenta/borrar` | **#126** | F2 | `borrar_dispositivo` | la lista de «Cuenta» | Borrarlo todo. *(su sitio en la lista, y si va con «Descargar mis datos» en una zona aparte, es la duda **G-10**)* |

> **La cuenta es una lista, no un menú.** Una sección es **pantalla** (y tiene
> fila en el inventario) si tiene **lista o formulario**; es **fila** de la
> propia pantalla si es **un dato** o **una acción**. El idioma es el caso
> raro: es pantalla **solo si el backend lo guarda** (**G-9**), y mientras no
> esté decidido se cuenta como fila de «Cuenta» y su ruta no se enlaza.
>
> **Los textos legales no son una sección de «Cuenta».** Se llegan desde
> cualquier sitio (también antes de entrar) y son de **Z4 (Global)**, §2.1:
> **#27**. No están en la tabla porque no son una sección de la cuenta, sino un
> enlace a un texto.
>
> **Las filas que pintan datos sin comando de lectura** son «Tus datos»,
> «Archivo de recuperación» y «Contacto de confianza». No son funciones: son
> datos de la cuenta, y se pintan cuando la cuenta existe (F4). Lo que falta es
> el comando que los devuelva: son las dudas **G-16** y **G-15** (§8), y la
> tabla de §2.0 las lista con su fila.
>
> **Las dos secciones que no se enlazan desde «Cuenta».** En la tabla de arriba
> hay dos filas que **no** son un enlace de la lista de «Cuenta», y por eso no
> están en el «Lleva a» de la fila **#59**:
>
> | Sección | Por qué no se enlaza desde «Cuenta» | Dónde se entra |
> |---|---|---|
> | **Posibles duplicados** (**#124**) | Es una **decisión** sobre un cambio propio del aparato: entra desde «Mis dispositivos» (#63), que ya lista los cambios que se parecen. | «Mis dispositivos» (**#63**) |
> | **Idioma** (**#127**) | **No hay comando** que lo sirva: mientras no se decida **G-9**, la ruta **no** se enlaza (una ruta que no funciona no se ve, §5.1). | — *(hasta que se decida **G-9**)* |
>
> Las dos siguen estando en la tabla de §2.4 (es la lista de secciones) y en el
> mapa de capacidades de §5.1, así que **la fase que las trae sabe que
> existen**. Lo que no hacen es **enlazarse** desde la lista.
>
> **La pantalla de «Cuenta» nace en F1, vacía; sus secciones llegan por fases.**
> La **pantalla** (`/cuenta`) es la lista de secciones, y **existe desde F1**
> (fila **#59**, en el bloque de F1 del inventario §4.2): en F1 está **vacía**,
> porque la cuenta real (con claves, contraseña y código de persona) es de F4
> (`docs/mapa/dominio.md` §4.0) y en F1 no hay **ningún** comando de cuenta.
> Esa es la forma de la **capacidad ausente** (§5.2): la pantalla se ve, se
> explica y no lleva a ninguna parte. Las secciones llegan cuando llega su
> comando: la columna **Desde** de la tabla de arriba dice cuál en cada fase, y
> §2.2 resume el crecimiento de la pantalla.
>
> **«Conectar por QR» es una sección más de «Cuenta»**, y está en la tabla de
> arriba desde F7. Su ruta es `/conectar` y **no** cuelga de `/cuenta/`, porque
> **no es de la cuenta** sino del **aparato** (emparejar otro dispositivo en la
> misma red, sin servidor), igual que «Mis dispositivos». La sección **no se
> pinta** hasta que su comando existe (F7), como cualquier otra (§5.1); y el
> diálogo de F4 **#62** («No puedes dejar de ser admin») no la enlaza: solo
> tiene el botón «Entendido»
> (`design/opendesign/pantallas/no-puedes-dejar-de-ser-admin.html`).

---

## 3. La navegación: las rutas, las reglas y los patrones

### 3.1 Los niveles de navegación

| Nivel | Qué es | Cómo se ve | Cuándo aparece |
|---|---|---|---|
| **N0** | El **estado del dispositivo**: cargando, sin cuenta, bloqueada, con el archivo, abierta. | No es una pantalla: decide **qué zona** se pinta. | Siempre, antes de todo. |
| **N1** | Las **pestañas** (4). | Barra abajo (móvil/tableta), barra lateral (escritorio). | En Z2 y Z3. |
| **N2** | Las **entradas de zona**: Miembros, Saldos, Reservas, Historial; y las secciones de «Cuenta». | Filas y enlaces dentro de la pantalla de inicio / de cuenta. | En Z2 y Z3. |
| **N3** | La **ficha** de una cosa: un gasto, un miembro, un cargo, una deuda, un contacto. | Una pantalla de detalle, con «Volver». | Desde una lista. |
| **N4** | La **acción**: crear, cambiar, confirmar. | Un formulario (P-D) o un diálogo (P-E). | Desde una ficha o desde una lista. |

**La regla de la flecha**: cada nivel sube de nivel con un enlace explícito
 («Volver», «Atrás», el chevron de la fila) y **baja** con una acción concreta.
 Nunca se salta un nivel: desde «Gastos» (N1) se llega a un gasto (N3) pasando
 por la lista, no con un enlace directo a una ficha.

### 3.2 Las reglas de las rutas

1. **La ruta es la identidad de la pantalla.** La misma pantalla, con datos
   distintos, es la **misma ruta** con parámetros.
2. **Los identificadores van en la ruta**, no en el estado: `/casa/:id/gasto/:expenseId`.
   Un enlace se puede compartir y se puede recargar.
3. **La ruta de la app de la versión anterior se mantiene** (todas las de
   `app/src/App.tsx`), para que ninguna fase rompa un enlace que ya existe.
4. **Los patrones de ruta**:
   - `/casa/:id/…` para todo lo de una casa.
   - `/cuenta/…` para todo lo de la cuenta personal.
   - `/legal/:doc` para los textos.
   - La **acción** es el último segmento, en imperativo o en nombre de estado:
     `/casa/:id/gasto/nuevo`, `/casa/:id/gasto/:expenseId/editar`,
     `/casa/:id/cargo/:chargeId/pagar`.
5. **Una ruta, una pantalla.** Si dos pantallas comparten ruta, es un error: la
   ruta decide, y la pantalla decide qué se pinta **con los datos**.
6. **La ruta se puede volver a pintar.** Entrar en la misma ruta con datos
   distintos (el mismo gasto, pagado o no) **no** es otra ruta: es otro
   **estado** de la misma pantalla. Los estados están en el §7 de
   `docs/mapa/diseno.md`; en el inventario de §4.2, las pantallas que tienen
   más de un estado se distinguen por su **slug** (un diálogo de confirmación
   tiene el suyo).

### 3.3 Los patrones de navegación que se repiten

| Patrón | Qué es | Dónde | Ejemplo |
|---|---|---|---|
| **Volver** | La flecha de la barra superior. Vuelve a **la pantalla de la que se viene**. | Toda pantalla de N3 y N4. | De «Gasto» a «Gastos». |
| **Cambiar de casa** | El selector de la barra superior. Cambia la casa **actual** y **vuelve a Inicio**. | Toda pantalla de Z2. | De «Este mes» de «Piso Gràcia» a «Casa azul». |
| **Conmutar de mes** | «Mes anterior» / «Mes siguiente» en la cabecera del mes. | «Este mes» y las de cargo. | De «diciembre de 2026» a «enero de 2027». |
| **Confirmar antes de una acción irreversible** | Diálogo (P-E) con el motivo. | Borrar, dejar, quitar, salir. | «¿Dejar «Netflix»?». |
| **Avisar de que algo requiere atención** | Un **indicador** en la pestaña o en la fila (icono + texto + color), **nunca solo el color**. | «Te toca aceptar», «Te han añadido», «Por aprobar». | La fila «Luz» con el distintivo «Por aceptar». |
| **Abrir la cosa que falta** | El estado vacío lleva a la acción que lo llena. | Todos. | «Aún no hay gastos» → «Nuevo gasto». |

### 3.4 Lo que **no** es navegación

- **Un diálogo no es una pantalla**: no tiene ruta, no cambia la URL, no
  sobrevive a recargar. Si al cerrarlo hay que volver a pedir datos, es un
  formulario (P-D), no un diálogo.
- **El estado vacío no es una pantalla**: es un estado de la pantalla que lo
  tiene.
- **Un error no es una pantalla**: es un estado, y el texto es el del backend.
- **Un aviso no es una pantalla**: sale en la pantalla actual y se va.

### 3.5 Lo que **no** es una pantalla, y lo que sí lo es

Algunas cosas **no** son pantallas, y por eso **no** se inventan rutas para
ellas. Otras sí lo son, y su fila está en §4.2: aquí solo se dice **cuál**:

| Qué | ¿Es pantalla? | Por qué | Fila (§4.2) |
|---|---|---|---|
| **La sincronización** (F4, F7) | **No** | Es un proceso, no un sitio. | — |
| **El estado de la entrega** (F4) | **No** | Son datos, no un sitio. | — |
| **Los cambios rechazados** (F4) | **No** | Son avisos. | — |
| **La compatibilidad de versión** (F4) | **No** | Es un aviso. | — |
| **El reloj sospechoso** (F4) | **No** | Es un aviso. | — |
| **Los posibles duplicados** (F4) | **Sí** | Son una decisión, y una decisión tiene su sitio: «¿Cuál de estos dos es el bueno?». Son de **Z3** (del aparato, no de la casa): se entra desde «Mis dispositivos» (#63). | **#124** |
| **Los ajustes** (F9) | **Sí** | Los ajustes se guardan y se ven: tienen su propia pantalla. | **#121** |

> **Dónde se ven los que no son pantalla.** La sincronización es un
> **indicador** en la barra superior (icono + texto + color: «Sincronizando»,
> «Al día»). El estado de la entrega y los cambios rechazados, dentro de «Mis
> dispositivos» (#63) y con un aviso arriba. La compatibilidad de versión, en la
> pantalla global de actualización (§2.1, Z4). El reloj sospechoso, en un aviso
> arriba.

---

## 4. El inventario de pantallas

### 4.1 Las fases

| Fase | Qué trae | Entidades nuevas | Pantallas |
|---|---|---|---|
| **F1** | La casa y el reparto: cuánto paga cada persona. | Casa, persona virtual, gasto, reparto, cargo. | 28 |
| **F2** | Lo pagado. | Aportación, pago, compra, bote, saldo, historial, copia de seguridad. | 19 |
| **F3** | El mes. | Cuota, modo de excedente, devolución, reserva, saltar, aplazar. | 12 |
| **F4** | Personas con cuenta y sincronización. | Cuenta real, dispositivo, invitación, entrega, roles. | 37 |
| **F5** | La cuenta personal. | Contacto, deuda, devolución de deuda. | 14 |
| **F6** | Refinamientos del mes. | Plan de pagos, temporada, corrección de nombre. | 7 |
| **F7** | Sincronizar sin servidor. | Conexión por QR local. | 2 |
| **F8** | Tickets. | Ticket, nombre acortado. | 4 |
| **F9** | Ajustes visuales. | Ajustes visuales. | 4 |
| | | | **127** |

> **El recuento de pantallas** es el de las filas del inventario (§4.2): una
> pantalla cuenta **una vez**, aunque tenga dos o tres estados (el vacío y el
> «al día» son **el mismo** estado de la misma pantalla). Las **127** incluyen
> las que el diseño anterior no tiene todavía (las de F7 a F9, que el prototipo
> aún no dibujó, y las que de F4 a F6 tampoco), y las **cuatro** que se
> añadieron al cerrar la revisión (la **124** «Posibles duplicados», de F4; la
> **125** «Bloquear la app», de F4; la **126** «Borrar todo de este
> dispositivo», de F2; y la **127** «Idioma», de F9, que es la duda **G-9**).
>
> **La fila 59 («Cuenta») está en F1 y no en F4.** Su ruta (`/cuenta`) es la de
> la **pestaña «Cuenta»**, y la pestaña está en la barra **desde F1** (§2.2): la
> pantalla que la sirve tiene que existir desde F1, aunque en F1 esté **vacía**
> (la **capacidad ausente**, §5.2). El **número** de la fila es estable, pero su
> **bloque** es el de F1; su contenido llega por fases (la primera sección, en
> F2), y la columna «Se amplía en» de esa fila dice en cuáles. Por eso F1
> tiene **28** pantallas y F4 tiene **37**.
>
> **El «indicador de sincronización» no es una pantalla** y por eso **no** tiene
> fila: es un elemento de la barra superior (§3.5), no un sitio al que ir. Por
> eso F7 tiene **2** pantallas (las dos del QR) y no 3.
>
> **La fila 127 (el idioma) no tiene comando**: el idioma no es un comando
> hasta que se decida **A-5** de `docs/mapa/arquitectura.md`. Por eso F9 tiene
> **4** pantallas y una de ellas sin comando.
>
> **El recuento de comandos no se repite aquí**: es el de
> `docs/mapa/arquitectura.md` §3.4, con su fase. Lo que este mapa comprueba es
> que **cada comando lo usa al menos una pantalla**: **todos** los comandos que
> §3.4 enumera tienen fila en §4.2. Esa es la comprobación que hace que este
> mapa no deje huecos: si un comando no lo usa ninguna pantalla, o la pantalla
> falta, o el comando sobra.
>
> **Una pantalla puede usar comandos de fases posteriores.** «Añadir a alguien»
> (fila **#9**) es de F1 (la persona virtual es de F1) pero llama a
> `añadir_por_codigo_persona`, que es de F4: la pantalla **existe** en F1 y
> **crece** en F4. La columna «Se amplía en» de §4.2 lo dice.

### 4.2 El inventario

Cada fila: la pantalla, su **plantilla** (`docs/mapa/diseno.md` §5), la fase,
los **comandos** que llama, la **ruta** y a dónde **lleva**.

**Las columnas**

| Columna | Qué es |
|---|---|
| **#** | El número de la pantalla en el mapa (1…127). Es estable: no se renumera aunque una fase añada pantallas. |
| **Pantalla** | El nombre de la pantalla, como la llama la persona. |
| **Slug** | El nombre del artefacto en `design/opendesign/pantallas/<slug>.html`. **Es el identificador estable**: la fase dibuja ese fichero. |
| **Plantilla** | La plantilla de pantalla (`docs/mapa/diseno.md` §5): P-A Acceso, P-B App, P-C Detalle, P-D Formulario, P-E Diálogo, P-F Lectura. |
| **Ruta** | La URL de la pantalla. |
| **Comandos del backend** | Los comandos que llama, por su **nombre literal** (`docs/mapa/arquitectura.md` §3.4). Los errores de cada uno están allí, no aquí. Un **diálogo** (P-E) que se abre sobre otra pantalla **no necesita repetir** las lecturas de la de debajo: los datos que pinta son los que esa pantalla ya trae, y al recargar la ruta se pinta primero ella y luego el diálogo. Lo que sí lista es **lo que él añade** (su escritura). **Una pantalla que pinta datos existentes tiene que citar el comando que los devuelve**; si ese comando no existe, la fila lo dice y la duda va a §8. |
| **Textos (claves i18n)** | Las claves del catálogo de textos (`app/src/i18n/es.ts`) que la pantalla usa. Las **claves**, no los literales: el texto cambia de idioma, la clave no. |
| **Lleva a** | Las rutas a las que esa pantalla navega (los enlaces de dentro). Los enlaces del armazón están en §2. En la fila **#59** van **las secciones de «Cuenta»** de la tabla de §2.4 (esa tabla es su lista única: aquí se enumeran para que se pueda comprobar que **ninguna ruta queda huérfana**, pero el sitio donde se mantienen es §2.4). |
| **Se amplía en** | Las fases en las que la pantalla **crece** (le aparecen funciones nuevas). «—» = no crece. |

> **La fase es la de la primera aparición.** Una pantalla que ya existía se
> **amplía** en las fases siguientes, y eso va en la última columna. Por eso
> «Miembros» es de F1 (la persona virtual es de F1) pero **se amplía en F4**
> (los roles, el tesorero y la firma del nombre).
>
> **Los estados** de cada pantalla (vacío, cargando, error, deshabilitado,
> foco) son los del §7 de `docs/mapa/diseno.md`; no se repiten fila por fila.
> Lo que sí es propio de cada pantalla son sus **diálogos** de confirmación
> (que son P-E, con su propio slug) y su **estado vacío** (que es el estado
> vacío de la misma pantalla, no otra).

> **Dos filas pueden tener la misma ruta**: son **el mismo estado y otro** de
> la misma pantalla (la regla 6 de §3.2). Cada una tiene **su slug**, que es
> lo que la dibuja. Pasa con los diálogos (que no tienen ruta propia) y con
> los estados vacíos. **Una fila nueva nunca repite ruta**: si repite, es que
> es un estado de la fila que ya está, y lo que cambia es el **slug**.
>
> **Las dos pantallas de «apartar dinero» (#55 y #56) son rutas distintas**
> porque son **cosas distintas**: una crea la reserva (`/casa/:id/reservas/nueva`,
> la ruta viva de `app/src/App.tsx:202`) y la otra aparta dinero en una reserva
> que ya existe (`/casa/:id/reservas/:reserveId/apartar`). La lista de las
> reservas (#54) lleva a las dos.
>
> **«Compras» (#39) es una pantalla con el formulario dentro**: el roadmap
> (§F2) pide las compras puntuales «en un solo paso», así que **no hay** una
> ruta para una compra nueva. La ruta `/casa/:id/compras/nueva` **no existe**
> y no se inventa: la compra se apunta en la propia pantalla de «Compras».




#### F1 · La casa y el reparto

| # | Pantalla | Slug | Plantilla | Ruta | Comandos del backend | Textos (claves i18n) | Lleva a | Se amplía en |
|---|---|---|---|---|---|---|---|---|
| 1 | **Sin casas** | `sin-casas` | P-B · App | `/casas` | `listar_casas` | `casas.vacio.titulo`, `casas.vacio.texto`, `casas.crear` | `/crear-casa` | — |
| 2 | **Crear una casa** | `crear-una-casa` | P-D · Formulario | `/crear-casa` | `crear_casa` | `crearCasa.titulo`, `crearCasa.nombre`, `crearCasa.nota`, `crearCasa.crear` | `/` | — |
| 3 | **Casa (la pantalla de inicio de la casa)** | `casa` | P-B · App | `/casa/:id` | `obtener_casa`, `reparto_del_mes`, `listar_miembros`, `listar_gastos` | `casa.debes`, `casa.alDia`, `casa.miembros`, `casa.saldos`, `casa.reservas`, `casa.esteMes` | `/casa/:id/miembros`, `/casa/:id/saldos`, `/casa/:id/reservas`, `/casa/:id/historial`, `/gastos`, `/pagos`, `/casa/:id/ticket`, `/casa/:id/compras`, `/casa/:id/pagos` | — |
| 4 | **Mis casas** | `casas` | P-B · App | `/casas` | `listar_casas` | `casas.titulo`, `casas.vacio.titulo`, `casas.crear`, `casas.cambiar` | `/crear-casa`, `/casa/:id` | — |
| 5 | **Miembros** | `miembros` | P-B · App | `/casa/:id/miembros` | `listar_miembros`, `obtener_casa` | `miembros.titulo`, `miembros.editar` | `/casa/:id/miembro/:userId`, `/casa/:id/editar`, `/casa/:id/anadir`, `/casa/:id/mi-rol`, `/casa/:id/invitar`, `/casa/:id/salir` | F4 |
| 6 | **Miembro (la ficha)** | `miembro` | P-C · Detalle | `/casa/:id/miembro/:userId` | `listar_miembros`, `obtener_casa`, `listar_planes`, `actualizar_miembro`, `cambiar_participacion`, `quitar_miembro` | `miembro.rol`, `miembro.tesorero`, `miembro.participa`, `miembro.quitar` | `/casa/:id/miembro/:userId/plan` | F4, F6 |
| 7 | **Miembros (lo ve Carlos)** | `miembros-lo-ve-carlos` | P-B · App | `/casa/:id/miembros` | `listar_miembros` | `miembros.bajaAdmin` | `/casa/:id/miembro/:userId`, `/casa/:id/mi-rol` | — |
| 8 | **Editar la casa** | `editar-la-casa` | P-D · Formulario | `/casa/:id/editar` | `obtener_casa`, `listar_miembros`, `renombrar_casa`, `cambiar_reparto_casa`, `cambiar_solo_lo_suyo` | `editar.titulo`, `editar.fijos`, `editar.variables`, `editar.anadir`, `editar.soloLoSuyo` | `/casa/:id/porcentajes`, `/casa/:id/anadir` | F4 |
| 9 | **Añadir a alguien** | `anadir-a-alguien` | P-D · Formulario | `/casa/:id/anadir` | `añadir_miembro`, `añadir_por_codigo_persona` | `anadir.titulo`, `anadir.codigo`, `anadir.rol`, `anadir.aLaCasa` | `/casa/:id/miembros` | F4 |
| 10 | **Añadir: no existe** | `anadir-no-existe` | P-D · Formulario | `/casa/:id/anadir` | `añadir_miembro` | `anadir.codigo.malo` | `/casa/:id/miembros` | — |
| 11 | **Porcentajes** | `porcentajes` | P-D · Formulario | `/casa/:id/porcentajes` | `obtener_casa`, `listar_miembros`, `cambiar_porcentajes_casa` | `porcentajes.titulo`, `porcentajes.ayuda`, `porcentajes.fijar`, `porcentajes.suma`, `porcentajes.porIgual` | `/casa/:id/editar` | — |
| 12 | **Gastos** | `gastos` | P-B · App | `/casa/:id/gastos` | `listar_gastos` | `gastos.titulo`, `gastos.filtro`, `gastos.vacio.titulo`, `gastos.nuevo` | `/casa/:id/gasto/nuevo`, `/casa/:id/gasto/:expenseId` | — |
| 13 | **Sin gastos** | `sin-gastos` | P-B · App | `/casa/:id/gastos` | `listar_gastos` | `gastos.vacio.titulo`, `gastos.vacio.texto`, `gastos.nuevo` | `/casa/:id/gasto/nuevo` | — |
| 14 | **Catálogo (el listado sin casa)** | `catalogo` | P-B · App | `/gastos` | `listar_gastos` | `gastos.titulo` | `/casa/:id/gasto/nuevo` | — |
| 15 | **Nuevo gasto** | `nuevo-gasto` | P-D · Formulario | `/casa/:id/gasto/nuevo` | `obtener_casa`, `listar_miembros`, `crear_gasto`, `precio_sugerido` | `gastos.nuevo.titulo`, `gastos.nuevo.tipo`, `gastos.nuevo.nombre`, `gastos.nuevo.importe`, `gastos.nuevo.cadaCuanto` | `/casa/:id/gasto/nuevo/reparto`, `/casa/:id/gasto/:expenseId/precio-sugerido` | F6 |
| 16 | **Nuevo gasto variable** | `nuevo-gasto-variable` | P-D · Formulario | `/casa/:id/gasto/nuevo` | `obtener_casa`, `listar_miembros`, `crear_gasto` | `gastos.nuevo.rango`, `gastos.nuevo.preve`, `gastos.nuevo.preve.ayuda` | `/casa/:id/gasto/nuevo/reparto` | — |
| 17 | **Nuevo gasto puntual** | `nuevo-gasto-puntual` | P-D · Formulario | `/casa/:id/gasto/nuevo` | `obtener_casa`, `listar_miembros`, `crear_gasto` | `gastos.nuevo.unaVez`, `gastos.nuevo.cuando` | `/casa/:id/gasto/nuevo/reparto` | — |
| 18 | **Responsables del gasto** | `responsables-del-gasto` | P-D · Formulario | `/casa/:id/gasto/nuevo/reparto` | `listar_miembros`, `obtener_casa`, `crear_gasto`, `cambiar_reparto_gasto` | `responsables.explicacion`, `responsables.seccion`, `responsables.comoSeReparte` | `/casa/:id/gastos` | — |
| 19 | **Gasto (la ficha)** | `gasto` | P-C · Detalle | `/casa/:id/gasto/:expenseId` | `obtener_gasto`, `listar_cargos` | `gasto.editar`, `gasto.dejar`, `gasto.seccion.responsables`, `gasto.seccion.meses` | `/casa/:id/gasto/:expenseId/editar`, `/casa/:id/gasto/:expenseId/corregir-nombre`, `/casa/:id/gasto/:expenseId/pagado/:periodo`, `/casa/:id/gasto/:expenseId/corregir-nombre/pendiente` | F6 |
| 20 | **Mis casas (la pantalla con el selector de casa)** | `mis-casas` | P-B · App | `/casas` | `listar_casas`, `estado_compatibilidad` | `casas.titulo`, `casas.personas.other`, `casas.cambiar`, `casas.vacio.titulo` | `/crear-casa`, `/casa/:id` | F4 |
| 21 | **Editar gasto** | `editar-gasto` | P-D · Formulario | `/casa/:id/gasto/:expenseId/editar` | `obtener_gasto`, `listar_cargos`, `actualizar_gasto`, `temporadas_gasto` | `gasto.editar.titulo`, `gasto.editar.aviso`, `gasto.editar.aviso.soloPagado` | `/casa/:id/gasto/:expenseId` | F6 |
| 22 | **Dejar el gasto** | `dejar-el-gasto` | P-E · Diálogo | `/casa/:id/gasto/:expenseId` | `dejar_gasto` | `gasto.dejar.titulo`, `gasto.dejar.mensaje`, `gasto.dejar.confirmar` | — | — |
| 23 | **Este mes** | `este-mes` | P-B · App | `/pagos` | `listar_cargos`, `listar_pagos`, `reparto_del_mes`, `cuota_mes`, `saldo_casa` | `mes.titulo`, `mes.anterior`, `mes.siguiente`, `mes.previsto`, `mes.pagado`, `mes.falta` | `/casa/:id/cargo/:chargeId`, `/casa/:id/cuota`, `/casa/:id/poner-dinero`, `/casa/:id/mes/:periodo` | F2, F3 |
| 24 | **Qué hacemos con este pago** | `que-hacemos-con-este-pago` | P-E · Diálogo | `/casa/:id/cargo/:chargeId` | `obtener_cargo`, `saltar_cargo`, `aplazar_cargo`, `registrar_pago` | `pago.titulo`, `pago.pagado`, `pago.aplazar`, `pago.eliminar` | `/casa/:id/cargo/:chargeId/pagar`, `/casa/:id/cargo/:chargeId/pagar/sobra` | F2, F3 |
| 25 | **Casa al día** | `casa-al-dia` | P-B · App | `/casa/:id` | `obtener_casa`, `reparto_del_mes` | `casa.alDia`, `casa.alDia.texto` | `/casa/:id/miembros` | — |
| 26 | **Eliminar un gasto del catálogo** | `eliminar-un-gasto` | P-E · Diálogo | `/casa/:id/gasto/:expenseId` | `quitar_gasto` | `gasto.dejar.titulo`, `gasto.dejar.confirmar` | `/casa/:id/gastos` | — |
| 27 | **Legal (texto largo)** | `visor-legal` | P-F · Lectura | `/legal/:doc` | — *(los textos legales son un **fichero local** (`legal/`), no una llamada: no hay comando)* | `legal.privacidad`, `legal.aviso`, `legal.terminos`, `legal.licencias` | — *(vuelve a la pantalla de la que se viene: es de **Z4 (Global)**, §2.1)* | — |
| 59 | **Cuenta (la pantalla de la pestaña)** | `perfil` | P-B · App | `/cuenta` | — *(en F1 no hay ningún comando de cuenta: la pantalla es la **capacidad ausente** (§5.2), la lista de secciones vacía)*. En F4 su fila «Tu código de persona» llama a `codigo_persona`; el comando de cada sección, y las dudas de las filas que pintan datos sin comando de lectura (**G-15**, **G-16**), están en la tabla de §2.4 | `cuenta.titulo`, `cuenta.codigo`, `cuenta.nombre`, `cuenta.bloquear` | **las secciones de la tabla de §2.4**, que son: `/cuenta/datos`, `/cuenta/borrar`, `/cuenta/contrasena`, `/cuenta/ingresos`, `/cuenta/contacto`, `/cuenta/dispositivos`, `/cuenta/bloquear`, `/cuenta/deudas`, `/cuenta/contactos`, `/conectar`, `/cuenta/ajustes`; y `/legal/:doc` | F2, F4, F5, F7, F9 |

#### F2 · Lo pagado

| # | Pantalla | Slug | Plantilla | Ruta | Comandos del backend | Textos (claves i18n) | Lleva a | Se amplía en |
|---|---|---|---|---|---|---|---|---|
| 28 | **Gasto pagado (un mes ya pagado)** | `gasto-pagado` | P-C · Detalle | `/casa/:id/gasto/:expenseId/pagado/:periodo` | `obtener_gasto`, `listar_cargos`, `listar_pagos`, `estado_gastos` | `gasto.pagado.titulo`, `gasto.pagado.conBote`, `gasto.pagado.aviso` | `/casa/:id/gasto/:expenseId` | — |
| 29 | **Casa con saldos** | `casa-con-saldos` | P-B · App | `/casa/:id` | `obtener_casa`, `saldo_casa`, `reparto_del_mes` | `casa.debes`, `casa.saldos` | `/casa/:id/saldos` | — |
| 30 | **No puedes salir con saldo** | `no-puedes-salir-con-saldo` | P-E · Diálogo | `/casa/:id/salir` | `saldo_persona`, `salir_de_casa` | `salir.conSaldo.titulo` | `/casa/:id/saldos` | F4 |
| 31 | **Marcar como pagado** | `marcar-como-pagado` | P-D · Formulario | `/casa/:id/cargo/:chargeId/pagar` | `obtener_cargo`, `registrar_pago` | `pago.marcar.titulo`, `pago.marcar.confirmar` | `/casa/:id/cargo/:chargeId/pagar/origen` | — |
| 32 | **¿De dónde ha salido el dinero?** | `de-donde-ha-salido-el-dinero` | P-D · Formulario | `/casa/:id/cargo/:chargeId/pagar/origen` | `obtener_cargo`, `saldo_casa`, `obtener_casa`, `registrar_pago` | `pago.origen.titulo`, `pago.origen.bote`, `pago.origen.alguien`, `pago.origen.libre` | `/casa/:id/cargo/:chargeId/pagar/entre-varios` | — |
| 33 | **Pagado entre varios** | `pagado-entre-varios` | P-D · Formulario | `/casa/:id/cargo/:chargeId/pagar/entre-varios` | `obtener_cargo`, `listar_miembros`, `registrar_pago` | `pago.varios.aPartesIguales`, `pago.varios.sumando` | `/casa/:id` | — |
| 34 | **Ha sobrado** | `ha-sobrado` | P-D · Formulario | `/casa/:id/cargo/:chargeId/pagar/sobra` | `obtener_cargo`, `listar_pagos`, `cuota_mes`, `registrar_pago`, `modo_excedente` | `pago.sobra.aviso`, `pago.sobra.texto`, `pago.sobra.final` | `/casa/:id` | F3 |
| 35 | **Poner dinero** | `poner-dinero` | P-D · Formulario | `/casa/:id/poner-dinero` | `cuota_mes`, `saldo_casa`, `registrar_aportacion` | `aportar.titulo`, `aportar.importe`, `aportar.aviso`, `aportar.poner` | `/casa/:id/aportacion/:contributionId` | F3 |
| 36 | **Aportación por confirmar** | `aportacion-por-confirmar` | P-C · Detalle | `/casa/:id/aportacion/:contributionId` | `obtener_aportacion`, `listar_miembros`, `confirmar_aportacion`, `rechazar_aportacion` | `aportacion.titulo`, `aportacion.confirmar`, `aportacion.rechazar` | `/casa/:id` | — |
| 37 | **Aportación por confirmar (la lista de las que esperan)** | `aportar-por-confirmar` | P-D · Formulario | `/casa/:id/poner-dinero` | `listar_aportaciones`, `actualizar_aportacion`, `quitar_aportacion` | `aportar.titulo`, `aportar.importe`, `aportar.nota` | `/casa/:id/aportacion/:contributionId` | — |
| 38 | **Pagos (la lista de los pagos de la casa)** | `pagos` | P-B · App | `/casa/:id/pagos` | `listar_pagos`, `obtener_pago`, `confirmar_pago`, `rechazar_pago`, `quitar_pago` | `mes.pagado`, `mes.previsto` | `/casa/:id/cargo/:chargeId` | — |
| 39 | **Compras** | `compras` | P-B · App | `/casa/:id/compras` | `registrar_compra` *(no hay comando que devuelva **la lista** de compras: es la duda **G-18**, ver §8)* | `compras.titulo` *(clave por crear en F2)* | `/casa/:id` | — |
| 40 | **Estado de los gastos** | `estado-de-los-gastos` | P-B · App | `/casa/:id/gastos` | `estado_gastos` | `gastos.titulo`, `gastos.pendiente` | `/casa/:id/gasto/:expenseId` | — |
| 41 | **Resumen del mes** | `resumen-del-mes` | P-C · Detalle | `/casa/:id/mes/:periodo` | `resumen_mes`, `obtener_cargo` | `mes.titulo`, `mes.previsto`, `mes.pagado`, `mes.falta` | `/casa/:id/cargo/:chargeId` | — |
| 42 | **Copia de seguridad (descargar y restaurar)** | `copia-de-seguridad` | P-D · Formulario | `/cuenta/datos` | `exportar_copia`, `importar_copia`, `borrar_dispositivo` | `cuenta.descargar`, `cuenta.borrar`, `cuenta.borrar.titulo`, `cuenta.borrar.confirmar` | `/cuenta` | — |
| 43 | **Saldos** | `saldos` | P-B · App | `/casa/:id/saldos` | `saldo_casa`, `saldo_persona` | `saldos.titulo`, `saldos.tuSaldo`, `saldos.aFavor`, `saldos.explicacion` | `/casa/:id/saldo/:userId`, `/casa/:id/devolver/:userId`, `/casa/:id/devoluciones` | — |
| 44 | **Saldo de una persona** | `saldo-de-una-persona` | P-C · Detalle | `/casa/:id/saldo/:userId` | `saldo_persona` | `saldo.haPuesto`, `saldo.suParte`, `saldo.bote` | `/casa/:id/devolver/:userId` | — |
| 45 | **Historial** | `historial` | P-B · App | `/casa/:id/historial` | `historial_casa` | `historial.titulo` *(clave por crear en F2)* | `/casa/:id` | — |

#### F3 · El mes

| # | Pantalla | Slug | Plantilla | Ruta | Comandos del backend | Textos (claves i18n) | Lleva a | Se amplía en |
|---|---|---|---|---|---|---|---|---|
| 46 | **Tu cuota** | `tu-cuota` | P-C · Detalle | `/casa/:id/cuota` | `obtener_casa`, `listar_cargos`, `cuota_mes`, `saldo_persona` | `cuota.titulo`, `cuota.tarjeta`, `cuota.descontado`, `cuota.ponerDinero` | `/casa/:id/cuota/sobre`, `/casa/:id/poner-dinero` | — |
| 47 | **Lo que me sobre** | `lo-que-me-sobre` | P-D · Formulario | `/casa/:id/cuota/sobre` | `listar_miembros`, `modo_excedente` | `cuota.sobre.explicacion`, `cuota.sobre.descontarlo`, `cuota.sobre.devolverlo` | `/casa/:id/cuota` | — |
| 48 | **Devoluciones del bote** | `devoluciones` | P-B · App | `/casa/:id/devoluciones` | `listar_devoluciones` | `devoluciones.titulo` *(clave por crear en F3)* | `/casa/:id/devolver/:userId` | — |
| 49 | **Rehacer un cargo (volver a preverlo)** | `rehacer-un-cargo` | P-E · Diálogo | `/casa/:id/cargo/:chargeId` | `rehacer_cargo` | `mes.noSePaga`, `mes.aplazado` | — | — |
| 50 | **Quitar una reserva** | `quitar-una-reserva` | P-E · Diálogo | `/casa/:id/reservas` | `quitar_reserva` | `reservas.titulo`, `reservas.nota` | — | — |
| 51 | **Devolver lo que sobra** | `devolver-lo-que-sobra` | P-D · Formulario | `/casa/:id/devolver/:userId` | `saldo_persona`, `listar_miembros`, `registrar_devolucion` | `devolver.titulo`, `devolver.importe`, `devolver.aFavor`, `devolver.devolver` | `/casa/:id/saldos` | — |
| 52 | **Aplazar el pago** | `aplazar-el-pago` | P-E · Diálogo | `/casa/:id/cargo/:chargeId` | `aplazar_cargo` | `pago.aplazar.titulo`, `pago.aplazar.mensaje`, `pago.aplazar.confirmar` | — | — |
| 53 | **Eliminar el pago** | `eliminar-el-pago` | P-E · Diálogo | `/casa/:id/cargo/:chargeId` | `saltar_cargo`, `quitar_aplazamiento` | `pago.eliminar.titulo`, `pago.eliminar.mensaje`, `pago.eliminar.soloEsteMes`, `pago.eliminar.confirmar` | — | — |
| 54 | **Reservas del bote** | `reservas` | P-B · App | `/casa/:id/reservas` | `listar_reservas`, `saldo_casa` | `reservas.titulo`, `reservas.explicacion`, `reservas.nueva`, `reservas.libre` | `/casa/:id/reservas/nueva`, `/casa/:id/reservas/:reserveId/apartar`, `/casa/:id/reservas/:reserveId/emergencia` | — |
| 55 | **Apartar dinero (reserva nueva)** | `apartar-dinero-nueva` | P-D · Formulario | `/casa/:id/reservas/nueva` | `listar_reservas`, `saldo_casa`, `crear_reserva`, `apartar_dinero` | `reservas.apartar.titulo`, `reservas.importe`, `reservas.objetivo`, `reservas.apartar.confirmar` | `/casa/:id/reservas` | — |
| 56 | **Apartar dinero** | `apartar-dinero` | P-D · Formulario | `/casa/:id/reservas/:reserveId/apartar` | `listar_reservas`, `saldo_casa`, `crear_reserva`, `actualizar_reserva`, `apartar_dinero` | `reservas.apartar.titulo`, `reservas.importe`, `reservas.objetivo`, `reservas.apartar.confirmar` | `/casa/:id/reservas` | — |
| 57 | **Usar en una emergencia** | `usar-en-una-emergencia` | P-D · Formulario | `/casa/:id/reservas/:reserveId/emergencia` | `listar_reservas`, `saldo_casa`, `usar_reserva`, `emergencia_reserva` | `reservas.emergencia.titulo`, `reservas.emergencia.importe`, `reservas.emergencia.paraQue`, `reservas.emergencia.aviso` | `/casa/:id/reservas` | — |

#### F4 · Personas con cuenta y sincronización

| # | Pantalla | Slug | Plantilla | Ruta | Comandos del backend | Textos (claves i18n) | Lleva a | Se amplía en |
|---|---|---|---|---|---|---|---|---|
| 58 | **Mi rol (lo ve Bea)** | `mi-rol-lo-ve-bea` | P-C · Detalle | `/casa/:id/mi-rol` | `obtener_casa`, `listar_miembros`, `cancelar_baja_admin` | `miRol.titulo`, `miRol.aviso`, `miRol.seguirComoAdmin` | `/casa/:id/miembros` | — |
| 60 | **Salir de la casa** | `salir-de-la-casa` | P-E · Diálogo | `/casa/:id/salir` | `listar_miembros`, `obtener_casa`, `salir_de_casa` | `salir.titulo`, `salir.aviso`, `salir.boton` | `/` | — |
| 61 | **No puedes salir** | `no-puedes-salir` | P-E · Diálogo | `/casa/:id/salir` | `listar_miembros`, `obtener_casa`, `salir_de_casa` | `salir.noPuedes.titulo`, `salir.noPuedes.texto` | `/casa/:id/miembros` | — |
| 62 | **No puedes dejar de ser admin** | `no-puedes-dejar-de-ser-admin` | P-E · Diálogo | `/casa/:id/mi-rol` | `cambiar_rol` | `bajaAdmin.noPuedes.titulo`, `bajaAdmin.noPuedes.texto` | `/casa/:id/miembros` | — |
| 63 | **Mis dispositivos** | `mis-dispositivos` | P-B · App | `/cuenta/dispositivos` | `mis_dispositivos`, `dispositivos_casa`, `estado_entrega`, `mis_cambios_rechazados`, `marcar_rechazado_visto`, `posibles_duplicados`, `cambios_parecidos`, `descartar_duplicado` | `dispositivos.titulo` *(clave por crear en F4)*, `dispositivos.entrega` *(clave por crear en F4)* | `/cuenta`, `/cuenta/duplicados` | — |
| 64 | **Mi nombre (firmado)** | `mi-nombre-firmado` | P-D · Formulario | `/casa/:id/miembro/:userId` | `listar_miembros`, `obtener_casa`, `firmar_mi_nombre`, `vincular_cuenta` | `miembro.rol`, `cuenta.nombre` | `/casa/:id/miembros` | — |
| 65 | **Rol y tesorero** | `rol-y-tesorero` | P-D · Formulario | `/casa/:id/miembro/:userId` | `listar_miembros`, `obtener_casa`, `cambiar_rol`, `cambiar_tesorero`, `rotar_clave_casa` | `miembro.rol`, `miembro.tesorero` | `/casa/:id/miembros` | — |
| 66 | **Trabajo e ingresos** | `ingresos` | P-D · Formulario | `/cuenta/ingresos` | `actualizar_ingresos`, `mis_ingresos` | `cuenta.trabajo`, `cuenta.trabaja`, `cuenta.noTrabaja` | `/cuenta` | — |
| 67 | **Registro** | `registro` | P-A · Acceso | `/registro` | `crear_cuenta` | `registro.titulo`, `registro.nombre`, `registro.edad`, `registro.repite`, `registro.crear` | `/cuenta`, `/legal/:doc` | — |
| 68 | **Registro con errores** | `registro-con-errores` | P-A · Acceso | `/registro` | `crear_cuenta` | `registro.nombre.falta`, `registro.edad.falta`, `registro.contrasena.distintas`, `registro.legal` | — | — |
| 69 | **Entrar** | `entrar` | P-A · Acceso | `/entrar` | `desbloquear` *(el «Hola, Ana» lo pone la sesión: no hay comando que devuelva el nombre, es la duda **G-16**, ver §8)* | `acceso.hola`, `acceso.contrasena`, `acceso.entrar`, `acceso.yaTengoCuenta` | `/`, `/registro`, `/entrar-con-archivo` | — |
| 70 | **Entrar con error** | `entrar-con-error` | P-A · Acceso | `/entrar` | `desbloquear` *(el nombre, igual que en #69: **G-16**)* | `acceso.contrasenaMala` | — | — |
| 71 | **Entrar con el archivo** | `entrar-con-el-archivo` | P-A · Acceso | `/entrar-con-archivo` | `entrar_con_archivo` | `archivo.titulo`, `acceso.entrar` | `/`, `/entrar` | — |
| 72 | **Archivo no válido** | `archivo-no-valido` | P-A · Acceso | `/entrar-con-archivo` | `entrar_con_archivo` | `archivo.titulo`, `acceso.contrasenaMala` | — | — |
| 73 | **Archivo con la contraseña mala** | `archivo-con-la-contrasena-mala` | P-A · Acceso | `/entrar-con-archivo` | `entrar_con_archivo` | `acceso.contrasenaMala` | — | — |
| 74 | **Archivo elegido** | `archivo-elegido` | P-A · Acceso | `/entrar-con-archivo` | `entrar_con_archivo` | `acceso.entrar` | `/` | — |
| 75 | **Guarda tu archivo** | `guarda-tu-archivo` | P-A · Acceso | `/cuenta/archivo` | `archivo_recuperacion` | `archivo.titulo`, `archivo.explicacion`, `archivo.descargar`, `archivo.ahoraNo` | `/` | — |
| 76 | **Cambiar la contraseña** | `cambiar-la-contrasena` | P-D · Formulario | `/cuenta/contrasena` | `cambiar_contrasena`, `archivo_recuperacion` | `acceso.contrasena`, `registro.repite`, `comun.guardar` | `/cuenta/archivo` | — |
| 77 | **Contacto de confianza** | `contacto-de-confianza` | P-D · Formulario | `/cuenta/contacto` | `listar_miembros`, `contacto_confianza` *(no hay comando que lo **devuelva**: es la duda **G-15**, ver §8)* | `cuenta.titulo`, `cuenta.contactoConfianza` *(clave por crear en F4)* | `/cuenta` | — |
| 78 | **Recuperar con un contacto** | `recuperar-con-un-contacto` | P-D · Formulario | `/recuperar` | `recuperar_cuenta` | `recuperar.contacto` *(clave por crear en F4)* | `/`, `/ayudar-recuperar`, `/restablecer` | — |
| 79 | **Ayudar a recuperar** | `ayudar-a-recuperar` | P-D · Formulario | `/ayudar-recuperar` | `ayudar_recuperar` *(el artefacto `design/opendesign/pantallas/ayudar-a-recuperar.html` pinta la lista «Estas personas te han elegido como contacto de confianza», con sus estados vacío, cargando y error; **ningún comando la devuelve**: `ayudar_recuperar` solo firma el `person_rekeyed`. Es la duda **G-15**, ver §8)* | `ayudar.titulo` *(clave por crear en F4)* | `/` | — |
| 80 | **Restablecer con el enlace** | `restablecer-con-el-enlace` | P-D · Formulario | `/restablecer` | `recuperar_cuenta`, `cambiar_contrasena` | `registro.contrasena.corta` | `/`, `/recuperar` | — |
| 81 | **Invitar con un código** | `invitar-con-un-codigo` | P-D · Formulario | `/casa/:id/invitar` | `obtener_casa`, `listar_miembros`, `crear_invitacion` | `invitar.titulo` *(clave por crear en F4)* | `/casa/:id/invitaracion` | — |
| 82 | **Código de invitación** | `codigo-de-invitacion` | P-C · Detalle | `/casa/:id/invitaracion` | `crear_invitacion`, `listar_invitaciones`, `revocar_invitacion` | `invitar.codigo` *(clave por crear en F4)* | `/casa/:id/miembros` | — |
| 83 | **Entrar con un código** | `entrar-con-un-codigo` | P-D · Formulario | `/entrar-en-casa` | `entrar_en_casa` | `invitar.entrar` *(clave por crear en F4)* | `/esperando` | — |
| 84 | **Esperando a que te acepten** | `esperando-a-que-te-acepten` | P-B · App | `/esperando` | `listar_casas` | `esperando.titulo` *(clave por crear en F4)* | `/casas` | — |
| 85 | **Invitación no válida** | `invitacion-no-valida` | P-A · Acceso | `/entrar-en-casa` | `entrar_en_casa` | `invitar.codigoMalo` *(clave por crear en F4)* | `/casas` | — |
| 86 | **Código no válido** | `codigo-no-valido` | P-D · Formulario | `/entrar-en-casa` | `entrar_en_casa` | `invitar.codigoMalo` *(clave por crear en F4)* | — | — |
| 87 | **Te han añadido** | `te-han-anadido` | P-B · App | `/te-han-anadido/:id` | `listar_casas`, `listar_miembros`, `aceptar_entrada` | `teHanAnadido.titulo`, `teHanAnadido.aviso` | `/casas`, `/casa/:id` | — |
| 88 | **Trayendo tus casas** | `trayendo-tus-casas` | P-B · App | `/` | `listar_casas`, `estado_entrega` | `casas.titulo`, `compat.porVer.one` | `/casas`, `/te-han-anadido/:id`, `/actualizar` | — |
| 89 | **Te toca aceptar** | `te-toca-aceptar` | P-D · Formulario | `/casa/:id/gasto/:expenseId/aceptar` | `obtener_gasto`, `listar_cargos`, `aceptar_responsabilidad`, `rechazar_responsabilidad` | `responsables.titulo`, `responsables.teToca`, `responsables.aceptar`, `responsables.rechazar` | `/casa/:id/gasto/:expenseId` | — |
| 90 | **Gasto por aceptar** | `gasto-por-aceptar` | P-B · App | `/casa/:id/gastos` | `listar_gastos`, `acciones_disponibles` | `gastos.pendiente` | `/casa/:id/gasto/:expenseId/aceptar` | — |
| 91 | **Rechazar el gasto** | `rechazar-el-gasto` | P-E · Diálogo | `/casa/:id/gasto/:expenseId/aceptar` | `rechazar_responsabilidad` | `responsables.rechazar.mensaje` | `/casa/:id/gastos` | — |
| 92 | **Pagar desde el bote sin ser tesorero** | `pagar-desde-el-bote-sin-ser-tesorero` | P-E · Diálogo | `/casa/:id/cargo/:chargeId/pagar/origen` | `registrar_pago` | `pago.origen.avisoError` | `/casa/:id/cargo/:chargeId` | — |
| 93 | **Actualización necesaria** | `actualizacion-necesaria` | P-F · Lectura | `/actualizar` | `estado_compatibilidad` | `actualizar.necesaria.titulo`, `actualizar.necesaria.texto` | `/` | — |

#### F5 · La cuenta personal

| # | Pantalla | Slug | Plantilla | Ruta | Comandos del backend | Textos (claves i18n) | Lleva a | Se amplía en |
|---|---|---|---|---|---|---|---|---|
| 94 | **Renombrar un contacto** | `renombrar-un-contacto` | P-D · Formulario | `/cuenta/contactos/:contactId` | `listar_contactos`, `renombrar_contacto` | `contactos.nombre`, `contactos.añadir` | `/cuenta/contactos` | — |
| 95 | **Quitar una deuda** | `quitar-una-deuda` | P-E · Diálogo | `/cuenta/deudas/:debtId` | `quitar_deuda` | `deudas.titulo`, `contactos.borrar` | `/cuenta/deudas` | — |
| 96 | **Sin deudas** | `sin-deudas` | P-B · App | `/cuenta/deudas` | `listar_deudas`, `resumen_cuenta` | `deudas.sinDeudas.titulo`, `deudas.sinDeudas.texto`, `deudas.apuntar` | `/cuenta/deudas/nueva` | — |
| 97 | **Mis deudas** | `mis-deudas` | P-B · App | `/cuenta/deudas` | `listar_deudas`, `resumen_cuenta` | `deudas.titulo`, `deudas.teDeben`, `deudas.debes`, `deudas.porAceptar` | `/cuenta/deudas/:debtId`, `/cuenta/deudas/nueva`, `/cuenta/contactos` | — |
| 98 | **Apuntar una deuda** | `apuntar-una-deuda` | P-D · Formulario | `/cuenta/deudas/nueva` | `listar_casas`, `listar_miembros`, `listar_contactos`, `crear_deuda` | `deudas.apuntar`, `deudas.de` | `/cuenta/deudas` | — |
| 99 | **Apuntar una deuda (lo ve Bea)** | `apuntar-una-deuda-lo-ve-bea` | P-D · Formulario | `/cuenta/deudas/nueva` | `listar_casas`, `listar_miembros`, `listar_contactos`, `crear_deuda` | `deudas.diceQueTeDebes`, `deudas.diceQueTeDebe` | `/cuenta/deudas` | — |
| 100 | **Deuda** | `deuda` | P-C · Detalle | `/cuenta/deudas/:debtId` | `obtener_deuda`, `devolver_deuda`, `aceptar_deuda`, `rechazar_deuda` | `deudas.teDebe`, `deudas.debesA` | `/cuenta/deudas/:debtId/devolver` | — |
| 101 | **Deuda por aceptar** | `deuda-por-aceptar` | P-E · Diálogo | `/cuenta/deudas/:debtId` | `aceptar_deuda`, `rechazar_deuda` | `deudas.aceptar`, `deudas.rechazar`, `deudas.porAceptar` | `/cuenta/deudas` | — |
| 102 | **Apuntar una devolución** | `apuntar-una-devolucion` | P-D · Formulario | `/cuenta/deudas/:debtId/devolver` | `obtener_deuda`, `devolver_deuda` | `deudas.apuntar.devolucion` *(clave por crear en F5)* | `/cuenta/deudas/:debtId` | — |
| 103 | **Devolución por confirmar** | `devolucion-por-confirmar` | P-E · Diálogo | `/cuenta/deudas/:debtId` | `confirmar_devolucion_deuda`, `rechazar_devolucion_deuda` | `deudas.porAceptar` | `/cuenta/deudas` | — |
| 104 | **Devolución demasiado grande** | `devolucion-demasiado-grande` | P-D · Formulario | `/cuenta/deudas/:debtId/devolver` | `obtener_deuda`, `devolver_deuda` | `deudas.apuntar.devolucion` *(clave por crear en F5)* | `/cuenta/deudas/:debtId` | — |
| 105 | **Contactos** | `contactos` | P-B · App | `/cuenta/contactos` | `listar_contactos`, `resumen_cuenta` | `contactos.titulo`, `contactos.explicacion`, `contactos.nuevo` | `/cuenta/contactos/nuevo`, `/cuenta/contactos/:contactId` | — |
| 106 | **Nuevo contacto** | `nuevo-contacto` | P-D · Formulario | `/cuenta/contactos/nuevo` | `crear_contacto` | `contactos.nombre`, `contactos.añadir` | `/cuenta/contactos` | — |
| 107 | **No se puede borrar el contacto** | `no-se-puede-borrar-el-contacto` | P-E · Diálogo | `/cuenta/contactos` | `quitar_contacto` | `contactos.noBorrar.titulo`, `contactos.noBorrar.texto` | — | — |

#### F6 · Refinamientos del mes

| # | Pantalla | Slug | Plantilla | Ruta | Comandos del backend | Textos (claves i18n) | Lleva a | Se amplía en |
|---|---|---|---|---|---|---|---|---|
| 108 | **Casa con plan de pagos** | `casa-con-plan-de-pagos` | P-B · App | `/casa/:id` | `obtener_casa`, `listar_planes`, `reparto_del_mes` | `plan.enCasa`, `plan.detalle` | `/casa/:id/miembro/:userId/plan` | — |
| 109 | **Precio sugerido** | `precio-sugerido` | P-E · Diálogo | `/casa/:id/gasto/:expenseId/precio-sugerido` | `obtener_gasto`, `listar_cargos`, `precio_sugerido` | `precio.sugerido.titulo`, `precio.sugerido.aviso`, `precio.sugerido.poner` | `/casa/:id/gasto/:expenseId/editar` | — |
| 110 | **Gasto variable por temporadas** | `gasto-variable-por-temporadas` | P-D · Formulario | `/casa/:id/gasto/:expenseId/editar` | `obtener_gasto`, `listar_cargos`, `temporadas_gasto`, `actualizar_gasto` | `gastos.nuevo.rango`, `gastos.nuevo.preve` | `/casa/:id/gasto/:expenseId` | — |
| 111 | **Plan de pagos** | `plan-de-pagos` | P-D · Formulario | `/casa/:id/miembro/:userId/plan` | `cuota_mes`, `listar_planes`, `listar_miembros`, `poner_plan`, `cancelar_plan` | `plan.titulo.de`, `plan.resumen`, `plan.plazo`, `plan.antesDel`, `plan.añadir` | `/casa/:id/miembro/:userId` | — |
| 112 | **Corregir el nombre** | `corregir-el-nombre` | P-D · Formulario | `/casa/:id/gasto/:expenseId/corregir-nombre` | `obtener_gasto`, `listar_cargos`, `pedir_correccion_nombre` | `corregir.titulo`, `corregir.nombre.aviso`, `corregir.nombre.enLoPagado` | `/casa/:id/gasto/:expenseId` | — |
| 113 | **Corrección pendiente** | `correccion-pendiente` | P-C · Detalle | `/casa/:id/gasto/:expenseId/corregir-nombre/pendiente` | `obtener_gasto`, `listar_cargos`, `listar_correcciones` | `corregir.pendiente.titulo`, `corregir.pendiente.texto` | `/casa/:id/gasto/:expenseId`, `/casa/:id/correccion/:correctionId` | — |
| 114 | **Corrección por aprobar** | `correccion-por-aprobar` | P-E · Diálogo | `/casa/:id/correccion/:correctionId` | `listar_correcciones`, `aprobar_correccion_nombre`, `rechazar_correccion_nombre` | `corregir.porAprobar.titulo`, `corregir.texto.one`, `corregir.aprobar`, `corregir.rechazar` | `/casa/:id` | — |

#### F7 · Sincronizar sin servidor

| # | Pantalla | Slug | Plantilla | Ruta | Comandos del backend | Textos (claves i18n) | Lleva a | Se amplía en |
|---|---|---|---|---|---|---|---|---|
| 115 | **Conectar por QR (oferta)** | `conectar-por-qr` | P-B · App | `/conectar` | `crear_oferta_red_local`, `aceptar_oferta_red_local`, `leer_qr_red_local` | `conectar.titulo` *(clave por crear en F7)* | `/conectar/leer` | — |
| 116 | **Leer el QR** | `leer-qr` | P-B · App | `/conectar/leer` | `leer_qr_red_local` | `conectar.leer` *(clave por crear en F7)* | `/` | — |

#### F8 · Tickets

| # | Pantalla | Slug | Plantilla | Ruta | Comandos del backend | Textos (claves i18n) | Lleva a | Se amplía en |
|---|---|---|---|---|---|---|---|---|
| 117 | **Leer un ticket** | `leer-ticket` | P-B · App | `/casa/:id/ticket` | `leer_ticket` | `ticket.titulo` *(clave por crear en F8)* | `/casa/:id/ticket/revisar` | — |
| 118 | **Revisar el ticket** | `revisar-el-ticket` | P-D · Formulario | `/casa/:id/ticket/revisar` | `leer_ticket`, `registrar_compra_con_productos`, `guardar_nombre_producto`, `buscar_nombre_producto` | `ticket.revisar` *(clave por crear en F8)* | `/casa/:id` | — |
| 119 | **Nombre del producto** | `nombre-del-producto` | P-D · Formulario | `/casa/:id/ticket/revisar` | `leer_ticket`, `guardar_nombre_producto`, `buscar_nombre_producto` | `ticket.producto` *(clave por crear en F8)* | — | — |
| 120 | **Ticket no leible** | `ticket-no-leible` | P-B · App | `/casa/:id/ticket` | `leer_ticket` | `ticket.noLeible` *(clave por crear en F8)* | `/casa/:id` | — |

#### F9 · Ajustes visuales

| # | Pantalla | Slug | Plantilla | Ruta | Comandos del backend | Textos (claves i18n) | Lleva a | Se amplía en |
|---|---|---|---|---|---|---|---|---|
| 121 | **Ajustes visuales** | `ajustes` | P-B · App | `/cuenta/ajustes` | `obtener_ajustes`, `guardar_ajustes`, `restablecer_ajustes` | `ajustes.titulo` *(clave por crear en F9)* | `/cuenta`, `/cuenta/ajustes/texto` | — |
| 122 | **Ajustes · texto** | `ajustes-texto` | P-D · Formulario | `/cuenta/ajustes/texto` | `obtener_ajustes`, `guardar_ajustes` | `ajustes.texto` *(clave por crear en F9)* | `/cuenta/ajustes` | — |
| 123 | **Restablecer los ajustes** | `ajustes-restablecer` | P-E · Diálogo | `/cuenta/ajustes` | `obtener_ajustes`, `restablecer_ajustes` | `ajustes.restablecer` *(clave por crear en F9)* | `/cuenta/ajustes` | — |

#### F2, F4 y F9 · Las filas añadidas después

Estas cuatro filas se **añaden** al inventario (no renumeran las anteriores: el
número de cada pantalla es estable, §4.2). Las fase de cada una está en su
bloque original, así que el reparto por fase de §4.1 las cuenta allí.

| # | Pantalla | Slug | Plantilla | Fase | Ruta | Comandos del backend | Textos (claves i18n) | Lleva a | Se amplía en |
|---|---|---|---|---|---|---|---|---|---|
| 124 | **Posibles duplicados** | `posibles-duplicados` | P-B · App | **F4** | `/cuenta/duplicados` | `posibles_duplicados`, `cambios_parecidos`, `descartar_duplicado` | `dispositivos.duplicados` *(clave por crear en F4)* | `/cuenta/dispositivos` | — |
| 125 | **Bloquear la app** | `bloquear-la-app` | P-D · Formulario | **F4** | `/cuenta/bloquear` | `bloquear` | `cuenta.bloquear`, `comun.guardar` | `/cuenta` | — |
| 126 | **Borrar todo de este dispositivo** | `borrar-todo-de-este-dispositivo` | P-D · Formulario | **F2** | `/cuenta/borrar` | `borrar_dispositivo` | `cuenta.borrar.titulo`, `cuenta.borrar.texto`, `cuenta.borrar.confirmar` | `/cuenta` | — |
| 127 | **Idioma** | `idioma` | P-D · Formulario | **F9** | `/cuenta/idioma` | — *(sin comando: es la duda **G-9**, ver §8)* | `cuenta.idioma`, `idioma.nombre` | `/cuenta` | — |

> **La fila 127 no tiene comando, y por eso es una duda.** El idioma activo
> **no tiene comando todavía**: es lo que decide **A-5** de
> `docs/mapa/arquitectura.md` (§ «¿Dónde vive el idioma activo?»). Si el
> backend lo decide, esta fila gana su comando en F9; si lo decide el sistema
> operativo, **no es pantalla**: es una fila de «Cuenta» que abre los ajustes
> del sistema, y se borra de aquí. Está anotada en §8 como **G-9**.

### 4.2.1 Cómo se comprueba que el inventario no deja huecos

El inventario **no** se lee: se **comprueba**. Estas son las cuatro
comprobaciones, y se hacen **sobre el fichero**, no de memoria. Cuando una
fase añada una pantalla, las vuelve a pasar.

| # | Comprobación | Cómo se hace | Resultado de esta ronda |
|---|---|---|---|
| **C1** | **Toda ruta citada en «Lleva a» existe en el inventario.** | Se extraen las rutas de la columna «Lleva a» de las 127 filas y se buscan en la columna «Ruta». | **0** rutas que no existen. |
| **C2** | **Toda ruta del inventario es alcanzable desde el armazón.** | Se parte de las raíces (las 4 pestañas, la puerta de acceso, las entradas de la casa, lo global) y se sigue el «Lleva a» de cada fila. | **1** ruta sin camino: `/cuenta/idioma`, **declarada** (G-9: sin comando, la ruta no se enlaza). |
| **C3** | **Las tres listas de «Cuenta» coinciden.** | Se comparan la tabla de §2.4, el «Lleva a» de la fila **#59** y la mitad de «Cuenta» del mapa de capacidades (§5.1). | **Coinciden**, salvo las **dos excepciones declaradas** en §2.4. |
| **C4** | **Cada comando de §3.4 lo usa alguna pantalla.** | Se cruzan los **129** comandos de `docs/mapa/arquitectura.md` §3.4 con la columna «Comandos del backend» de las 127 filas. | **129 de 129**: ninguno queda sin pantalla. |

> **Las cuatro comprobaciones se hacen con un script**, como los recuentos de
> §4.1 y §4.3, no leyendo el documento. Un recuento a mano se desfasó dos
> rondas (F4 y F9); un recorrido a mano también (se encontraron once rutas
> huérfanas que un `grep` no ve).
>
> **Lo que la C2 corrige.** No basta con que **cada** «Lleva a» apunte a una
> ruta que existe: eso solo comprueba que **no se enlaza a la nada**. Falta lo
> otro: que **todo** sea alcanzable **desde el armazón**. Por eso C2 recorre
> el grafo entero desde las raíces, y por eso una pantalla que se queda
> **fuera** de la lista de secciones de «Cuenta» (que es el caso de
> `/cuenta/deudas/:debtId`, la ficha de una deuda: la lista «Mis deudas» la
> enlaza) sale como huérfana.

### 4.3 Qué hay ya dibujado y qué hay que dibujar

De las 127 pantallas del mapa, **94** tienen ya un artefacto en
`design/opendesign/pantallas/` (la referencia visual), y **33** no: son las de
F7 a F9 (que el prototipo no dibujó) y algunas de F1 a F6.

| Qué | Cuántas | De qué fase |
|---|---|---|
| **Ya dibujadas** (con artefacto) | 94 | F1 (25), F2 (12), F3 (8), F4 (30), F5 (12), F6 (7) |
| **Sin dibujar** (hay que dibujarlas) | 33 | F1 (3), F2 (7), F3 (4), F4 (7), F5 (2), F6 (0), F7 (2), F8 (4), F9 (4) |

> **Cómo sale este cuadro, para que no haya que recalcularlo a mano.** En
> `design/opendesign/pantallas/` hay **99** artefactos `.html`. **5** de ellos no
> son pantallas del mapa: `indice` y `visor` (las **herramientas** del
> prototipo) y `avisos-por-telegram`, `codigo-de-telegram` y
> `telegram-enlazado` (las **descartadas**). Quedan **94** pantallas con
> artefacto. Las **127** del inventario menos esas **94** son **33** sin
> dibujar, y su reparto por fase sale de la **columna «Fase»** de cada fila
> (no del bloque donde está escrita: las filas **124** a **127** están en un
> bloque propio y llevan su fase en una columna explícita).
>
> **Las cuatro filas añadidas después (124, 125, 126 y 127) también están sin
> dibujar**, y por eso el desglose es F2 (7) y no F2 (6), F4 (7) y no F4 (5), y
> F9 (4) y no F9 (3): sin ellas serían **29**, no **33**. Los totales de este
> cuadro y el de §4.1 tienen que cuadrar siempre: 94 + 33 = 127.

> **Los artefactos que no son pantallas de la app**: `indice.html` (el índice
> navegable) y `visor.html` (el visor de una pantalla) son **herramientas** del
> prototipo, no pantallas: no están en el mapa.
>
> **La fase de una pantalla es la de su bloque, y el bloque es el de su primera
> aparición** (§4.1). Por eso la fila **#59** («Cuenta», `perfil`, que **sí**
> tiene artefacto) cuenta como **dibujada de F1**, aunque su contenido real
> sea de F4: lo que decide el reparto de este cuadro es la **fase**, no el
> momento en que la pantalla tenga contenido. Por eso F1 tiene **25** dibujadas
> y F4 tiene **30**.

> **Los descartados**: `avisos-por-telegram`, `codigo-de-telegram` y
> `telegram-enlazado` **no están en el mapa**: los avisos por Telegram están
> **descartados** (decisión del 09/12/2026, `design/opendesign/DECISIONES.md`),
> y el backend no tiene ningún comando para ellos. Si algún día vuelven, son
> pantallas **nuevas** de F4, con su comando.

> **Las 33 sin dibujar** son el trabajo de las fases: cada una dibuja las
> suyas (y solo las suyas). La lista exacta sale de la **fase** de cada fila (el
> bloque de §4.2 en que está) y del slug: una fase dibuja los slugs que **no**
> tienen artefacto y cuya fase es la suya.

---

## 5. Cómo se ocultan las funciones que aún no existen

Una fase **añade** pantallas; no puede quitar las de las anteriores. Pero
mientras una función **no existe** (su comando no está), **no puede verse**: si
se ve, la persona pulse y no pasa nada, y eso es un error.

### 5.1 La regla: la función se ve **solo si su comando existe**

Una **función** es **visible** cuando **hay un comando que la sirve**. La fase
que **trae** el comando es la que **trae** la entrada de navegación. **La
pantalla** que sirve a una sección puede existir antes que su contenido: es la
**capacidad ausente** (§5.2), y es el caso de la pantalla de «Cuenta» (F1).

Esto se resuelve **en el código de la fase**: la navegación se construye a partir
de **una lista de capacidades**, no de una lista fija de enlaces. Así:

- La fase F1 **no pinta** «Saldos» (el comando `saldo_casa` no existe hasta F2).
- La fase F4 **no pinta** «Mis deudas» (el comando `listar_deudas` no existe
  hasta F5).
- Y al revés: cuando F5 llegue, **añade** la entrada, sin tocar las demás.

> **El mapa de capacidades** tiene **dos mitades**, y cada una vive en un solo
> sitio. Es una lista de pares `(entrada de navegación, comando que la sirve)`:
> la navegación la lee y **filtra**. Con eso, cada fase **solo añade** su par y
> **no toca** el armazón.
>
> | Mitad | Dónde está |
> |---|---|
> | Las **pestañas** y las entradas de la **casa** | la tabla de aquí abajo |
> | Las **secciones de «Cuenta»** | la tabla de **§2.4**, con su comando, su fase y por dónde se entra |
>
> Una mitad no se copia en la otra: si una entrada cambia, se cambia en su tabla
> y en ningún otro sitio.

| Entrada | Comando que la sirve | Fase |
|---|---|---|
| Inicio | `listar_casas` | F1 |
| Gastos | `listar_gastos` | F1 |
| Pagos | `reparto_del_mes` (después `cuota_mes`) | F1 (después F3) |
| Cuenta *(la pantalla de la pestaña)* | — *(en F1 está vacía: **capacidad ausente**, §5.2. Sus secciones están en §2.4)* | F1 |
| Casa · Miembros | `listar_miembros` | F1 |
| Casa · Saldos | `saldo_casa` | F2 |
| Casa · Reservas del bote | `listar_reservas` | F3 |
| Casa · Historial | `historial_casa` | F2 |
| Casa · Invitar | `crear_invitacion` | F4 |
| Casa · Leer un ticket | `leer_ticket` | F8 |
| Global · Textos legales | — *(los textos son un fichero local: no hay comando)* | F1 |

> **La mitad de «Cuenta» se lee en §2.4, no aquí.** La tabla de arriba es la
> mitad de las **pestañas, la casa y lo global**. La otra mitad — las
> **secciones de «Cuenta»** — está en la tabla de **§2.4**, y su fila dice
> **también** el comando que la sirve y la fase en que aparece. Las dos mitades
> son **una sola lista repartida en dos tablas**: la de §2.4 no repite nada de
> la de aquí, y la de aquí no repite nada de la de §2.4.
>
> **Lo que comprueba que las dos mitades están completas.** Cada sección de
> «Cuenta» de §2.4 tiene su comando y su fase **en esa misma tabla**, y su
> ruta está en el «Lleva a» de la fila **#59** (§4.2), menos las dos
> excepciones declaradas en §2.4 (los «Posibles duplicados», que se entran
> desde «Mis dispositivos», y el «Idioma», que no tiene comando). Así **ninguna
> sección de «Cuenta» queda huérfana**, y la fase que trae el comando es la
> que trae la fila.

> **La pestaña «Cuenta» es la excepción, y por qué.** Las **pestañas** (Inicio,
> Gastos, Pagos, Cuenta) son la **estructura fija** del armazón (§2.2): se
> pintan **siempre**, desde F1, aunque no haya nada detrás. Lo que **depende
> del comando** son las **secciones** de dentro de la pestaña, y por eso la
> tabla de §2.4 las lista una a una. La fila «Cuenta» de esta tabla no es una
> sección más: es la **pantalla** que sirve a la pestaña, y en F1 está **vacía**
> (la **capacidad ausente**, §5.2): se ve, se explica y no lleva a ninguna parte.
>
> **Por qué esto no rompe la regla.** La regla dice que **no se ve** una
> función que no funciona. La pestaña **no** es una función: es el sitio donde
> un día estarán tus ajustes y tus deudas. Lo que no puede pasar es que se vea
> **una sección** que no funciona: por eso cada sección tiene su comando en la
> tabla de §2.4, y la fase que lo trae es la que la pinta.

> **Las entradas sin comando.** Los «Textos legales» no tienen comando porque
> los textos legales son un **fichero local** (`legal/`), no una llamada. Las
> filas de «Cuenta» que pintan datos sin comando de lectura (el nombre, la edad,
> el archivo de recuperación, el contacto de confianza) y el «Idioma» están en
> la tabla de §2.4 con su duda (**G-16**, **G-15**, **G-9**): no son funciones,
> son datos, y lo que falta es el comando que los devuelva.

### 5.2 Las tres cosas que **no** se hacen

| Lo que no se hace | Por qué |
|---|---|
| **No se pinta una entrada que no funciona** (ni en gris, ni con «coming soon»). | Un enlace que no hace nada es una mentira. Si la función no existe, **no se ve**. |
| **No se deja un «Esta parte de la app llegará pronto»** en mitad de la navegación. | Es ruido: la persona no sabe qué es. (La versión anterior sí lo hace en `/cuenta/deudas/nueva`; en el port **no**: la ruta no existe hasta que la pantalla existe.) |
| **No se enseña una función a medio hacer** (por ejemplo, un botón que abre una pantalla sin comandos). | Si la **función** existe, su comando existe. La **pantalla** puede existir antes (§5.4), pero entonces **no muestra** ninguna función que no tenga comando. |

> **La «capacidad ausente», que sí se enseña.** Hay un caso aparte: la
> **sección** existe (la pestaña «Cuenta» está siempre ahí, porque la barra de
> pestañas es fija), pero su **contenido** todavía no. Entonces la sección se
> ve **vacía**, con su texto, y **sin enlaces**: no es un «pronto» (eso sería
> inventar una promesa), es un hueco honesto. Es el **estado vacío** de la
> pantalla, que es un estado real del modelo.
>
> **La pestaña y su contenido van por separado.** La pestaña «Cuenta» está en
> la barra desde F1 (la barra no crece, §2.2), y su **pantalla** (`/cuenta`,
> fila **#59**) **también** existe desde F1, **vacía**. Lo que llega por fases es
> su **contenido**: la tabla de §2.4 dice qué sección llega en cada fase. Por eso
> esa tabla lleva el **comando** de cada sección, no la pestaña: la pestaña se
> pinta siempre, y el comando decide si hay algo dentro.

### 5.3 La excepción: **las funciones que el backend ya dice que no están**

Hay un caso distinto: la función **existe** (su comando existe) pero el backend
dice que **aquí no se puede** (no eres admin, no eres el tesorero, ya está
pagado…). Eso **no** se oculta: se **enseña deshabilitada, con su motivo**.

- El **motivo** lo dice el backend: `acciones_disponibles` devuelve
  `habilitada: false` con su `motivo` (A-9 de `docs/mapa/arquitectura.md`).
- El patrón visual es el del §7.3 de `docs/mapa/diseno.md`: **se ve, se explica,
  no se puede pulsar**.
- Un error (`forbidden`, `not_treasurer`, `last_admin`…) sale **cuando se
  pulsa**, con el texto del backend, literal. **Nunca** se oculta el botón por
  un error: el botón se ve, se pulsa y el backend contesta.

### 5.4 Lo que sí se puede hacer durante el desarrollo

| Situación | Qué se hace |
|---|---|
| Una fase está **a medias** y su pantalla no está | La ruta **no existe** todavía: la entrada de navegación tampoco. |
| La pantalla está pero **falta un comando** | La pantalla **no entra** en la navegación (regla 5.1). Puede haber un artefacto de diseño, que no es lo mismo que una pantalla. |
| El comando existe pero **falta un dato** (el backend aún no lo devuelve) | La pantalla está, y **enseña el estado vacío** (que es un estado real, no un «todavía no»). |

> **El caso de la pantalla de «Cuenta» en F1, para que no se confunda con el
> de arriba.** La fila **#59** (`/cuenta`) **existe** en F1 y **no** tiene
> ningún comando: es la **capacidad ausente** (§5.2), la pantalla que sirve a
> una pestaña de la barra fija. No es el caso de «una pantalla a medias»: la
> pantalla está **completa** (enseña su lista de secciones, que en F1 está
> vacía) y **no** muestra ninguna función sin comando. Sus secciones aparecen
> cuando su comando existe (la tabla de §2.4 dice cuál y cuándo), y la columna
> «Se amplía en» de la fila **#59** (§4.2) dice en qué fases crece.

---

## 6. Los tres anchos: qué cambia

La navegación **no cambia de forma** con el ancho: **cambia de sitio** (P2 de
`docs/mapa/diseno.md`).

| Ancho | Las pestañas | El contenido | Los diálogos | Las listas |
|---|---|---|---|---|
| **Móvil** (≤ 767 px) | Abajo, 4 entradas. | Una columna de 390 px. | Casi a pantalla completa. | Una columna. |
| **Tableta** (≥ 768 px) | Abajo, 4 entradas. | Una columna de 720 px, centrada. | 420 px. | **Dos columnas** si son largas y planas. |
| **Escritorio** (≥ 1024 px) | **Barra lateral** a la izquierda (240 px), con las **mismas 4 entradas, en el mismo orden y con las mismas etiquetas**. | Una columna de 960 px a la derecha de la barra. | 480 px. | Dos columnas. |

**Las reglas de la navegación por ancho:**

1. **La barra lateral es la barra de pestañas girada.** Ni una entrada más, ni una
   menos, ni otro orden, ni otras etiquetas. El «+» flotante se va con ella
   (arriba a la derecha), porque abajo a la derecha se solapa con el contenido.
2. **El «Volver» de la barra superior no desaparece** en escritorio: sigue
   haciendo falta (el navegador también tiene atrás, pero la app es una
   aplicación de escritorio y su propia navegación manda).
3. **Las listas a dos columnas** solo cuando la lista es **larga y plana**
   (gastos, miembros, deudas, contactos, historial). Cada columna es una lista
   **completa**, no la lista partida por la mitad.
4. **El contenido se estira, el texto no.** Las filas de lista, los importes y
   los títulos **no** cambian de tamaño: lo que crece es el hueco.
5. **La barra de acciones de los formularios sigue fija abajo** en los tres
   anchos: es la que se usa con el pulgar.

---

## 7. Los recorridos

Los recorridos **completos** (pantalla a pantalla) están en
`design/opendesign/recorridos.json`, que es la referencia visual. Aquí va el
**índice** con la fase a la que pertenece cada uno, para que se sepa cuál
corresponde a qué fase.

| # | Recorrido | Fase | Qué comprueba |
|---|---|---|---|
| 1 | Registro | F4 | Crear la cuenta y guardar el archivo. |
| 2 | Entrar | F4 | Desbloquear el dispositivo. |
| 3 | Cambiar la contraseña | F4 | Cambiarla y regenerar el archivo. |
| 4 | Entrar en otro dispositivo con el archivo | F4 | El archivo como entrada. |
| 5 | Crear una casa | F1 | La primera casa. |
| 6 | Añadir a alguien | F1 / F4 | Un miembro virtual (F1) o con cuenta (F4). |
| 7 | Me añaden a una casa | F4 | Notificación y entrada. |
| 8 | Añadir un gasto | F1 | Fijo, variable (con rango y margen), puntual; responsables. |
| 9 | El mes: pagar, aplazar, eliminar y reservar | F2 / F3 | Pagar (F2), aplazar y reservar (F3). |
| 10 | Cambiar un gasto | F1 | Editar, dejar. |
| 10b | Corregir el nombre de algo pagado | F6 | La corrección por aprobar. |
| 11 | Lo que te toca y los saldos | F2 / F3 | La cuota (F3), los saldos (F2), el excedente (F3). |
| 12 | Recuperar la cuenta con un contacto de confianza | F4 | El contacto de confianza. |
| 13 | Roles, tesorero y salir de una casa | F4 | Los roles. |
| 14 | Una invitación que ya no vale | F4 | El error de la invitación. |
| 15 | Le presto dinero a alguien que no usa la app | F5 | Los contactos. |
| 16 | Una deuda con alguien de casa | F5 | La deuda por aceptar y la devolución. |
| 17 | Invitar a Carlos con un código | F4 | La invitación con código. |
| 18 | El precio sugerido | F6 | El precio de la vez anterior. |
| 19 | Un plan de pagos | F6 | El plan. |
| — | Avisos por Telegram | **Descartado** | No se desarrolla (decisión del 09/12/2026). |
| — | Restablecer la contraseña con un enlace | F4 | El enlace del contacto de confianza. **En `recorridos.json` está marcado como descartado**: es la duda **G-17**. |

> **El recorrido 9 mezcla fases.** Pagar un cargo es de F2 (el pago) y de F3
> (aplazar, reservar). El mapa de F0.1 lo divide así: la fase de una pantalla
> es la de su **entidad principal**. Los recorridos **no** son la unidad de
> trabajo de una fase: lo son las **pantallas**.

> **El último recorrido está descartado en el prototipo.** `recorridos.json`
> marca «Restablecer la contraseña con un enlace» como **descartado** (09/12/2026:
> «ya no hay contraseñas en un servidor»; la recuperación con contacto de
> confianza es el flujo 12 y no pasa por esa pantalla). El mapa **mantiene** su
> pantalla (**#80**) porque el artefacto existe y `recuperar_cuenta` y
> `cambiar_contrasena` la sirven, pero lo deja anotado como **duda G-17**: si se
> decide quitarla, hay que actualizar el inventario y los recuentos de §4.1 y §4.3.

---

## 8. Las dudas

Estas dudas **estorban a las fases**. No se deciden aquí: van a la lista de
dudas de la fase correspondiente (`F1.1`, `F1.2`…), con su número. Cuando
Gabriel decida, se corrige **este** documento **y** la fase, en el mismo commit.

| # | Duda | Por qué estorba | Fase en que estorba |
|---|---|---|---|
| **G-1** | **La barra lateral del escritorio**: ¿las mismas etiquetas de las pestañas («Inicio», «Gastos», «Pagos», «Cuenta») o nombres más largos? | Cambia el diseño de todas las pantallas del escritorio. | F1 (ver también `docs/mapa/diseno.md` §11) |
| **G-2** | **El ancho de la columna en el escritorio**: ¿los formularios se quedan a 720 px? | Afecta a todas las plantillas. | F1 (ídem `diseno.md` §11) |
| **G-3** | **La cuenta personal** («Mis deudas», «Contactos») ¿entra en la pestaña «Cuenta» o es una pestaña propia? | Si es una pestaña, la barra de pestañas cambia **en una fase ya hecha** (F4). | F5 |
| **G-4** | **El historial** (F2) ¿entra en la casa o en «Cuenta»? Aquí se decide **en la casa** (§2.3). | Es una entrada de navegación nueva. | F2 |
| **G-5** | **Los ajustes visuales** (F9) ¿en «Cuenta» y en qué sitio de la lista? | Añade una pantalla y quizá una sección. | F9 |
| **G-6** | **Los tickets** (F8) ¿entran por el «+» de la casa o por un botón propio? | El «+» es de las pantallas de listado; un lector de tickets es una tarea. | F8 |
| **G-7** | **El diálogo en el escritorio**: ¿centrado en la pantalla o pegado a la ventana? | Es la forma de todos los diálogos. | F1 (ídem `diseno.md` §11) |
| **G-8** | **El «+» flotante** en el escritorio: ¿sigue flotando o se ancla? | Afecta a P-B y a las listas. | F1 (ídem `diseno.md` §11) |
| **G-9** | **El idioma**: ¿es una sección de «Cuenta» o un ajuste del sistema? La decisión de dónde vive el idioma activo es **A-5** de `docs/mapa/arquitectura.md`, y no está decidida. | Si el idioma lo decide el backend, es una fila más de «Cuenta»; si lo decide el sistema operativo, no es una sección. | F4 |
| **G-10** | **«Mis datos» (descargar) y «Borrar todo»**: ¿son dos secciones de «Cuenta» o están al final, en una zona aparte («peligro»)? Las dos son secciones de «Cuenta» desde **F2** (roadmap [**D4**](https://github.com/GabrielCatDeveloper/CuentasDeCasa/blob/main/docs/roadmap.md#d4-copia-de-seguridad-cuándo), «Copia de seguridad: cuándo»: lo **decidido** el 25/12/2026 es «en F2, como recomienda M4», y la **recomendación** que lo acompaña dice «en F2, con una contraseña propia del archivo, junto con “borrar todo de este dispositivo”; en F4 se amplía a la cuenta»), y la pantalla de «Cuenta» (fila **#59**, `/cuenta`) **ya existe desde F1**, vacía (§2.4), así que **solo falta decidir si van en una zona aparte**. | Afecta al diseño de «Cuenta», que se hace en F1 y no se vuelve a tocar hasta F2. | F2 |
| **G-11** | **El indicador de sincronización**: ¿en la barra superior de todas las pantallas de Z2, o solo en «Inicio»? Si está en todas, se ve en 40 pantallas. | Es un elemento que aparece en todas las pantallas de la casa. | F4 |
| **G-12** | **El selector de casa**: ¿un diálogo (P-E) o una pantalla propia? En el escritorio cabe un diálogo de 480 px; en el móvil, un diálogo a pantalla completa. | Es un camino de navegación, y se usa desde toda la app. | F1 |
| **G-13** | **El esqueleto de carga**: ¿cada lista tiene su propio esqueleto (avatar, bloque, líneas) o hay uno único? | Es la regla de los estados de carga de todas las listas. | F1 (ídem `diseno.md` §11) |
| **G-14** | **El diálogo en el móvil**: «casi a pantalla completa» ¿es el 100 % con los bordes, o el 100 % con los botones abajo? | Es el diálogo de confirmación de todas las acciones destructivas. | F1 (ídem `diseno.md` §11) |
| **G-15** | **El contacto de confianza**: `contacto_confianza` (§3.4 de la arquitectura) **elige o quita** el contacto, pero **no hay comando que lo devuelva**. **Tres filas** lo necesitan: **#77** («Contacto de confianza») pinta el contacto actual, **#59** («Cuenta») pinta su nombre («Contacto de confianza: Bea»), y **#79** («Ayudar a recuperar») pinta la lista «Estas personas te han elegido como contacto de confianza» (que **tampoco** tiene comando de lectura: `ayudar_recuperar` solo firma el `person_rekeyed`). | Sin un comando que los devuelva, esas tres pantallas no pueden enseñar quién es el contacto de confianza ni quién te ha elegido: se ve el nombre pero no quién es, y la lista de #79 no se puede pintar. **Falta un comando de lectura** que devuelva a la vez el contacto de confianza y la lista de quienes te han elegido. | F4 |
| **G-16** | **Los datos de la cuenta**: las pantallas **#59** («Cuenta») y **#69** («Entrar») pintan el nombre, la edad y si el archivo de recuperación está descargado, y en `docs/mapa/arquitectura.md` §3.4 **no hay ningún comando que los devuelva** (en la versión anterior salen de la sesión: `app/src/sesion.tsx`, `core/src/local/account.ts`). | Sin un comando de lectura, la pantalla de «Cuenta» no puede enseñar quién eres ni la pantalla de entrada saludar por tu nombre. | F4 |
| **G-17** | **«Restablecer con el enlace» (#80)**: en `design/opendesign/recorridos.json` su recorrido está **descartado** (09/12/2026: «ya no hay contraseñas en un servidor»; la recuperación con contacto de confianza es el flujo 12 y no pasa por esa pantalla), y el roadmap de F4 no nombra el enlace. El mapa la mantiene porque su artefacto existe y `recuperar_cuenta` y `cambiar_contrasena` la sirven. ¿Se queda o se quita? **Recomendación**: quitarla; la recuperación ya está en #78 → #79. | Si se quita, cambian el inventario y los recuentos de §4.1 y §4.3 (su artefacto se queda en `design/`, como los de Telegram). | F4 |
| **G-18** | **La lista de compras (#39)**: una compra es un cargo suelto + su pago con `isPurchase: true` (`docs/mapa/dominio.md` §4.4), pero en `docs/mapa/arquitectura.md` §3.4 **no hay ningún comando que devuelva la lista de compras**: `listar_pagos` filtra «por gasto y por estado» (no por `isPurchase`) y `listar_cargos` no tiene ese filtro tampoco. ¿Se añade un filtro `isPurchase` a `listar_pagos`, un comando nuevo, o **«Compras» no es una lista** y es un formulario (P-D) para apuntar una compra en un solo paso (que es como lo pide el roadmap de F2: «Compras puntuales de la casa, en un solo paso»)? | La pantalla #39 está en el inventario como P-B · App (una lista) pero solo puede escribir con `registrar_compra`: sin un comando que la devuelva, no puede pintar sus filas, y no se puede cumplir la regla de §2.0 (cada cifra sale de un comando). | F2 |

> **Una sola lista.** Las dudas de navegación (**G-1**…**G-18**) viven **aquí**,
> que es el documento dueño de la navegación **y** de las dudas.
> `docs/mapa/diseno.md` §11 **no repite ninguna**: solo dice **qué** de cada
> duda afecta al sistema de diseño. Si una duda se decide, se corrige **este**
> documento y la fase, en el mismo commit; y si la decisión cambia el sistema de
> diseño, se corrige también `diseno.md`, para que la forma que se usa lo
> refleje.

---

## 9. Las referencias

| Documento | Qué aporta |
|---|---|
| `docs/mapa/dominio.md` | Las entidades y sus fases (§4.0); los estados de pantalla (§10). |
| `docs/mapa/arquitectura.md` | Los comandos y sus errores (§3.3, §3.4). |
| `docs/mapa/diseno.md` | El sistema de diseño: plantillas, componentes, tokens, anchos. |
| `design/opendesign/recorridos.json` | Los recorridos, pantalla a pantalla. |
| `design/opendesign/pantallas/` | Las pantallas dibujadas. |
| `design/opendesign/DESIGN.md` | El contrato de marca. |
| `app/src/App.tsx` | Las rutas de la versión anterior. |
| `app/src/ui/componentes.tsx` | Las pestañas y el armazón ya implementados. |
| `app/src/i18n/es.ts` | Los textos reales, por clave. |
| `docs/roadmap.md` | Las fases F1–F9. |

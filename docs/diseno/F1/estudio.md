# Estudio UX/UI · fase F1 · La casa y el reparto

> **Qué es este documento.** Las decisiones de UX/UI de F1 **antes** de dibujar nada:
> quién usa la app en esta fase, qué tiene que poder hacer paso a paso, por qué
> caminos, qué se decide en la interfaz y qué se descarta. Es la entrada de
> `F1.2` (prototipo interactivo) y `F1.3` (UML del backend).
>
> **El mapa manda.** `docs/mapa/` (F0) es la referencia: mismas entidades, mismo
> registro de cambios, mismos comandos y mismas pantallas. Este estudio **solo
> añade lo de F1**. Lo que no encaja en el mapa **no se improvisa**: está en
> §10 (las dudas para Gabriel).
>
> **Alcance.** El estudio **no dibuja** pantallas ni escribe UML: eso es F1.2 y
> F1.3. Aquí se decide *qué* y *por qué*; las dos tareas lo convierten en
> artefactos.
>
> **Un dato, un sitio.** Los **textos** de F1 están solo en §8 (los vacíos y
> los diálogos, en §8.2; **los títulos de las pantallas, en §8.2.1**; los motivos
> de obligatoriedad, en §8.3; **la auditoría de qué clave se pinta en qué fila,
> en §8.4**); los **estados** de cada pantalla, solo en §6.1;
> las **dudas**, solo en §10; los **recuentos**, en la tabla de abajo. Las demás
> secciones los **enlazan** por el nombre de su fila o por su clave de
> `app/src/i18n/es.ts` y **no escriben ningún literal**. Así ninguna tabla de
> este documento puede contradecir a otra.
>
> **Cómo se han comprobado las citas.** Cada `§` de `docs/mapa/` que sale aquí se
> ha comprobado **leyendo el contenido** de la sección citada, no solo su
> encabezado: es lo que falló en las rondas anteriores.
>
> **Los recuentos.** Este es el sitio donde se explica cada uno y de dónde sale:
> las demás secciones los citan, y §11 los repite para las dos tareas que siguen.
> Cada uno se ha sacado **contando**, no a ojo.
>
> | Recuento | Cuánto | De dónde sale |
> |---|---|---|
> | Filas del bloque de F1 del mapa | **28** | `docs/mapa/pantallas.md` §4.2, contadas |
> | De ellas, con artefacto en `design/opendesign/pantallas/` | **25** | `docs/mapa/pantallas.md` §4.3: «Ya dibujadas: F1 (25)» |
> | De ellas, sin artefacto: las que hay que dibujar de cero | **3** | `docs/mapa/pantallas.md` §4.3: «Sin dibujar: F1 (3)». Son **#4**, **#26** y **#27** (§7) |
> | Pantallas que F1 pinta | **24** | §6.1: las filas del bloque menos las cuatro de §6.4 (**#7**, **#10**, **#24** y **#25**), que tienen artefacto pero cuyo contenido es de otra fase |
> | Comandos de F1 | **22** | `docs/mapa/arquitectura.md` §3.4, contados; §3.5 los cuenta, con `acciones_disponibles` |
>
> **Por qué los tres recuentos de pantallas no son el mismo número.** El mapa
> cuenta **con artefacto** (25); F1 cuenta **las que dibuja** (24), porque cuatro
> de las que ya tienen artefacto no se vuelven a dibujar (§6.4); y el bloque de
> F1 tiene **28 filas** porque suma las tres que no tienen artefacto.

## De dónde sale

Esta es la **única** lista de fuentes del documento: lo que se cita en otra
sección es una de estas filas.

| Fuente | Qué aporta |
|---|---|
| `docs/roadmap.md` §4 (F1) y §5 (**D1**, **D4**, **D8**, **D9**) | El alcance, los criterios de aceptación y las decisiones de la fase. |
| `docs/mapa/dominio.md` §2.1, §4.1–4.3, §4.11, §5.2, §9, §10, §11 | Las identidades, las entidades de F1, las reglas del dinero, el registro de cambios, los errores, los estados y las dudas **D-B**, **D-C**, **D-I**, **D-L**, **D-R**, **D-V** y **D-W**. |
| `docs/mapa/arquitectura.md` §1.2, §2.6, §3.1, §3.3–3.5, §3.7, §8 | La regla de la interfaz, el módulo `session`, el contrato, los errores, los comandos de F1 (`docs/mapa/arquitectura.md` §3.4 los lista; §3.5 los cuenta) y la duda **A-9**. |
| `docs/mapa/pantallas.md` §2, §3, §4.1–4.3, §5, §6, §7, §8 | La navegación, las reglas de las rutas, las filas de F1, la ocultación de funciones, los tres anchos, los recorridos y las dudas **G-1**…**G-18**. |
| `docs/mapa/diseno.md` §2, §4–§9, §11 | El sistema de diseño completo: principios, componentes, plantillas, patrones, estados, anchos, accesibilidad y las dudas que le afectan. |
| `docs/mapa/seguridad.md` §5.1, §8.1 | Las amenazas de F1 (**T1.1**–**T1.9**) y los requisitos **F1-R1**–**F1-R9**. |
| `docs/legado-ts/tasks/L3-casas-miembros-y-gastos-en-local.md`, `L3.3-el-catalogo-de-gastos.md`, `L4-el-dinero-de-la-casa-en-local.md` | Las reglas de negocio del legado (la referencia de lo que hay que saber). |
| `design/opendesign/DESIGN.md`, `DECISIONES.md`, `tokens.css` | El contrato de marca, las decisiones con fecha y los tokens. |
| `design/opendesign/recorridos.json` | Los recorridos, con su fase. |
| `design/opendesign/pantallas/` | Las pantallas ya dibujadas: el contrato de facto. |
| `legal/` | Los textos legales que muestra la fila **#27**: un fichero local, no una llamada al backend. |
| `app/src/i18n/es.ts`, `app/src/App.tsx` | Los textos reales, por clave, y las rutas de la versión anterior. |

**Una cosa, un sitio.** Este documento **no repite** la lista de comandos, la de
pantallas ni los tokens: las **enlaza** con su nombre literal. Los errores que ve
una persona son los del backend, literales; aquí solo se dice *dónde* van.

---

## 1. La persona de esta fase

En F1 hay **una sola persona física por dispositivo**, y la app **solo vive en
ese dispositivo**: no hay cuentas, no hay red, no hay sincronización, no hay
copia de seguridad (D4 la sitúa en F2). Por eso el «usuario» de F1 no es una
identidad: es **la persona que lleva las cuentas de la casa en su móvil**, y es
la **única** que ve y la **única** que puede apuntar.

| Persona | Qué quiere en F1 | Qué le importa |
|---|---|---|
| **Ana · la que lleva las cuentas** | Apuntar lo que la casa gasta y saber qué le toca a cada persona. | Poder apuntar un gasto **de pie, con el móvil en la mano**, en el momento de pagar o de comprar. |
| **El resto de la casa · personas virtuales** | No usan la app en F1. Existen para que el reparto tenga destinatarios. | Que su nombre sea el correcto y que el reparto no se mueva solo. |

**Lo que esto implica para el diseño:**

1. **No hay «mi cuenta»: la identidad no se confunde con «la casa».** En F1 la
   identidad del aparato es local (`personId` + `deviceId`, §2.1 del mapa del
   dominio). En F1–F3 nadie lee los roles (D-C), así que **no hay botón
   deshabilitado por permisos** y no existen los errores de permisos que el mapa
   sitúa en F4 (`forbidden`, `not_treasurer`, `own_needs_other_treasurer`,
   `pot_needs_treasurer` y `last_admin`, arquitectura §3.4 y §3.4.1).
2. **Una casa, no un tablero.** La app se abre en *la* casa. Si hay más de una,
   se cambia con el selector de la barra superior (§2.3 del mapa de pantallas);
   **cómo** es ese selector —un diálogo o una pantalla— es la duda **G-12**
   (§10.1), y el mapa le da la fila **#20**.
3. **El móvil primero** (P1 del sistema de diseño): 390 px, y de ahí se sube a
   tableta y escritorio. La pantalla de referencia es `design/opendesign/pantallas/`.
4. **Quién crea la casa entra o no en ella.** `house_created` no escribe ningún
   `member_added` (dominio §5.2) y `crear_casa` solo «crea la casa y su libro»
   (arquitectura §3.4), pero **D-C** da por hecho que quien crea la casa tiene su
   `member_added` con `admin` por defecto. De eso depende que los estados vacíos
   de «Miembros», «Responsables» y «Porcentajes» se alcancen desde el primer
   minuto: es la duda **F1-D15**.

### 1.1 Contexto de uso

| Momento | Dispositivo | Qué pasa |
|---|---|---|
| **En el super** | Móvil | Ana paga 82,30 € de luz y quiere apuntarlo ya, sin pensar. |
| **En casa, con la confirmación de la factura** | Móvil o tableta | Mira el reparto del mes para ver qué toca. |
| **En el ordenador, para ordenar el catálogo** | Escritorio | Revisa los gastos del año y deja de prever el que ya no se paga. |

---

## 2. Las tareas de F1, paso a paso

Las **cuatro tareas** que el roadmap exige (criterios de aceptación de F1:
crear la casa, añadir personas, registrar un gasto y ver cuánto tiene que pagar
cada persona), **más una** que trae el mapa: cambiar un gasto (recorrido 10 y
filas **#19**, **#21**, **#22** y **#26**). Cada paso indica la **pantalla del
mapa** (número de fila de `docs/mapa/pantallas.md` §4.2) y el **comando literal**
de `docs/mapa/arquitectura.md` §3.4.

### T1 · Crear la casa

| # | Paso | Pantalla | Comandos | Qué ve la persona |
|---|---|---|---|---|
| 1 | Abre la app sin casa | **#1** `sin-casas` (`/casas`) | `listar_casas` | El estado vacío de §8.2, «Estado vacío de «Sin casas» y «Mis casas»», con el botón `casas.crear`. |
| 2 | Escribe el nombre | **#2** `crear-una-casa` (`/crear-casa`) | `crear_casa` | El campo `crearCasa.nombre` y el botón `crearCasa.crear`. |
| 3 | Entra | **#3** `casa` (`/casa/:id`) | `obtener_casa`, `listar_miembros`, `listar_gastos`, `reparto_del_mes` | La casa recién creada: la cabecera con el nombre, la fila `casa.miembros` y la fila `casa.esteMes`. |

> **El texto del estado vacío de F1 no es el del legado.** El legado usa
> `casa.debes`, que es dinero de F2 (§8.1). En F1 no hay bote ni pagos: la
> cabecera de la casa muestra **lo previsto del mes** (`reparto_del_mes`), no lo
> que falta por poner. El texto de F1 está en §8.2, «Estado vacío de la casa».

> **Las filas que la casa no tiene en F1.** Las entradas «Saldos»
> (`casa.saldos`), «Reservas del bote» (`casa.reservas`) e «Historial» no se
> pintan: sus comandos son de F2 y F3 (§5.1 del mapa de pantallas). En F1 la casa
> tiene `casa.miembros` y `casa.esteMes`.

> **La nota `crearCasa.nota` no se pinta en F1.** Habla del rol de admin, y en F1
> nadie lee los roles (D-C; §8.4). Si `crear_casa` añade o no a quien crea la casa
> como miembro es la duda **F1-D15**.

### T2 · Añadir a las personas de la casa

| # | Paso | Pantalla | Comandos | Qué ve la persona |
|---|---|---|---|---|
| 1 | Abre «Miembros» | **#5** `miembros` (`/casa/:id/miembros`) | `listar_miembros`, `obtener_casa` | La lista de la casa (sin nadie todavía: §8.2, «Estado vacío de «Miembros»»; F1-D15), con el lápiz `miembros.editar` arriba a la derecha. |
| 2 | Entra a editar | **#8** `editar-la-casa` (`/casa/:id/editar`) | `obtener_casa`, `listar_miembros`, `renombrar_casa` | El nombre de la casa, la fila de `porcentajes.titulo` (lleva a **#11**), el enlace `editar.anadir` y la nota de §8.2, «Nota de «Editar la casa»». |
| 3 | Escribe el nombre | **#9** `anadir-a-alguien` (`/casa/:id/anadir`) | `añadir_miembro` | En F1, **solo** el nombre (§8.2, «Campo del nombre de «Añadir a alguien»») y el botón `anadir.aLaCasa`. |
| 4 | Vuelve | **#5** `miembros` | `listar_miembros` | La persona nueva, en la lista. |

**Decisión propia de F1:** la fila **#9** («Añadir a alguien») es **de F1**, pero
el mapa la define con **dos** comandos: `añadir_miembro` (F1, por nombre) y
`añadir_por_codigo_persona` (F4, por código). En F1 la pantalla **existe** (es
de F1) pero **no se pinta el campo del código**: se pinta solo el nombre. La
forma de la pantalla de F4 (con el código) **crece** dentro de esta misma
pantalla; no es una pantalla nueva (§5.1 y §5.2 del mapa de pantallas: la
pantalla que sirve a una sección puede existir antes que su contenido).

> **Por qué no se pinta el campo del código.** La regla del mapa de pantallas
> §5.1 es «la función se ve solo si su comando existe». `añadir_por_codigo_persona`
> es de F4, así que el campo del código **no aparece**. Un campo visible que
> no hace nada es una mentira.

> **En #8 no se pinta el selector de modo de reparto.** `cambiar_reparto_casa`
> solo tiene un modo posible en F1 (`shares`): un selector con una sola opción no
> dice nada, y sus etiquetas (`editar.fijos`, `editar.variables`) tampoco. Es la
> duda **F1-D4**.

> **La pantalla de «Porcentajes» (#11) en F1.** Se llega desde la fila de
> `porcentajes.titulo` de **#8**. En F1 cada porcentaje se escribe y se envía tal
> cual: la pantalla no reparte la diferencia entre los demás ni calcula la suma
> (D-F1.16; duda **F1-D21**).

> **La ficha de una persona (#6) en F1.** Desde la lista se entra en la ficha: la
> casilla `miembro.participa` se cambia (`cambiar_participacion`) y
> `miembro.quitar` la quita de la casa (`quitar_miembro`, con la confirmación de
> §8.2, «Diálogo de «Quitar de la casa»»; duda **F1-D17**).
>
> **El nombre de una persona no se cambia en F1.** La referencia visual
> (`design/opendesign/pantallas/miembro.html`) **no tiene campo de nombre ni
> botón de guardar**: solo «Volver», el selector de rol, las palancas de
> tesorero y «Participa en los gastos» y «Quitar de la casa». La fila **#6** del
> mapa tampoco lista ninguna clave de nombre (las suyas son `miembro.rol`,
> `miembro.tesorero`, `miembro.participa` y `miembro.quitar`): el campo de
> nombre firmado es la fila **#64** («Mi nombre (firmado)»), que es de **F4** y
> firma el nombre (D-I). Y la versión anterior tampoco lo editaba
> (`app/src/pantallas/miembros.tsx`: solo el rol, el tesorero y la
> participación). Por eso, aunque `actualizar_miembro` sea un comando de F1
> (`docs/mapa/arquitectura.md` §3.4) y la fila **#6** del mapa lo liste, **en
> F1 ninguna pantalla lo llama**: es la duda **F1-D25** y la decisión
> **D-F1.17**. (En F1 sí hay campos de nombre, pero ninguno edita el nombre de
> una persona que ya está en la casa: la casa en **#2** y **#8**, la persona al
> añadirla en **#9**, el concepto en **#15** y **#21**.)

### T3 · Registrar un gasto

El camino es un **formulario en dos pasos** (patrón «Paso de confirmación» del
sistema de diseño §6.1): un gasto nuevo no se puede deshacer.

| # | Paso | Pantalla | Comandos | Qué ve la persona |
|---|---|---|---|---|
| 1 | Abre la pestaña «Gastos» | **#14** `catalogo` (`/gastos`) | `listar_gastos` | El catálogo de la casa en la que está, con el botón `gastos.nuevo`. |
| 2 | Elige tipo y concepto | **#15** `nuevo-gasto` (`/casa/:id/gasto/nuevo`) | `obtener_casa`, `listar_miembros`, `crear_gasto` | Los segmentos `gastos.nuevo.tipo`; `gastos.nuevo.nombre`; `gastos.nuevo.importe`; `gastos.nuevo.cadaCuanto`; `gastos.nuevo.desde`; y la fila `gastos.nuevo.reparto`, que lleva al paso 2. El botón es el de §8.2, «Botón del paso 1 de «Nuevo gasto»». |
| 3 | *(solo si es variable)* Rango | **#16** `nuevo-gasto-variable` | `crear_gasto` | `gastos.nuevo.rango` con mínimo y máximo, y `gastos.nuevo.preve` con su ayuda. |
| 4 | *(solo si es puntual)* Cuándo | **#17** `nuevo-gasto-puntual` | `crear_gasto` | `gastos.nuevo.cuando` y `gastos.nuevo.unaVez`. |
| 5 | Elige responsables y reparto | **#18** `responsables-del-gasto` (`/casa/:id/gasto/nuevo/reparto`) | `listar_miembros`, `obtener_casa`, `crear_gasto` | `responsables.seccion`, el interruptor `responsables.todos`, las casillas de las personas y `responsables.comoSeReparte`, que muestra el reparto de la casa (D-F1.10; el texto, en §8.2). El botón es `gastos.nuevo.añadir`. |
| 6 | Guardar | **#12** `gastos` (`/casa/:id/gastos`) | `listar_gastos` | El gasto, en el catálogo. |

> **Las dos rutas del catálogo.** La pestaña «Gastos» es `/gastos` (fila **#14**,
> «el listado sin casa»); la misma lista, con el id de la casa en la ruta, es
> `/casa/:id/gastos` (filas **#12** y **#13**), y a ella vuelven **#18** y **#26**.
> Las dos llaman al mismo comando (`listar_gastos`) y en la versión anterior son
> el mismo componente (`app/src/App.tsx`: `/gastos` y `/casa/:id/gastos`). El mapa
> les da slugs distintos, y la fila **#14** lista menos textos y menos destinos
> que la **#12**: es la duda **F1-D12** (§10.2).

> **En el paso 2 no se pinta el precio sugerido.** `precio_sugerido` es de F6
> (§3.4 de la arquitectura), así que su fila y su enlace no aparecen.

**El reparto en F1, que es lo importante de esta fase:**

| Qué decide | Cómo | Por qué |
|---|---|---|
| **Cuántas partes hay** | `responsables.todos` (todos los que participan) o una lista con casillas. | Es el `responsibleMode` (`all` / `chosen`) del mapa del dominio §4.2. |
| **Cómo se reparte** | **El de la casa**: a partes iguales, o por porcentajes. | D1: «reparto a partes iguales y por porcentajes». El reparto por ingresos está fuera (D8). |
| **El tipo `assigned` (reparto por pesos)** | **No está en F1.** | D-L: los porcentajes de la casa ya cubren el caso; el reparto por pesos necesita la aceptación de responsables, que es de F4. |

> **Los responsables no aceptan nada en F1.** El campo `responsibles` existe con
> `status: pending` desde F1 (mapa del dominio §4.2), pero **aceptar y rechazar
> el gasto es de F4**, cuando hay cuentas (D-L). En F1 el paso 5 es
> **elegir** quién responde, y su «aceptación» no se pide. La explicación
> `responsables.explicacion` **no es de F1** (§8.1): en F1 no hay nadie a quien
> pedirle que acepte, y la pantalla de «Te toca aceptar» es de F4.

### T4 · Ver cuánto tiene que pagar cada persona

Esta es **la** tarea de la fase: el reparto del mes, con el desglose por
concepto (D1).

| # | Paso | Pantalla | Comandos | Qué ve la persona |
|---|---|---|---|---|
| 1 | Abre «Pagos» | **#23** `este-mes` (`/pagos`) | `reparto_del_mes` | La cabecera del mes (`mes.titulo`, `mes.anterior`, `mes.siguiente`) con **una sola cifra**, `mes.previsto`, y el desglose por persona. |
| 2 | Mira el detalle de una persona | — *(dentro de **#23**)* | `reparto_del_mes` | Sus conceptos y lo que le toca de cada uno. |
| 3 | Vuelve a la casa | **#3** `casa` | `reparto_del_mes` | La fila `casa.esteMes` con el total previsto. |

**Decisión propia de F1:** el reparto del mes **solo se pinta en la pestaña
«Pagos»** (`#23`), no también en la ficha de cada miembro. El comando
`reparto_del_mes` ya devuelve el desglose por concepto de cada persona (D-B), así
que la ficha del miembro (`#6`) **no necesita una llamada extra**: se enlaza al
mismo reparto. Así el total de una persona **no aparece en dos sitios con dos
nombres distintos**.

> **En F1, #23 solo llama a `reparto_del_mes`.** El desglose por persona ya trae
> sus conceptos; `listar_cargos` es el que pinta los «Meses» de la ficha de un
> gasto (**#19** y **#21**). La fila **#23** del mapa lista los dos.

> **El «mes» que se ve.** `reparto_del_mes` es de **un periodo** (`YYYY-MM`). En
> F1 el periodo es **el mes en curso**: el de la sesión (`session`, el módulo de
> la arquitectura §2.6). Los botones `mes.anterior` y `mes.siguiente` **sí** se
> pintan: el backend calcula los cargos de cualquier mes y la interfaz le pasa el
> periodo. Lo que **no** hay en F1 es «lo pagado» (F2) ni la cuota (F3), así que
> las cifras de esa cabecera son **solo el previsto** y las otras dos **no se
> pintan** (no hay `pagado` ni `falta` que valgan cero: un campo que siempre vale
> cero no dice nada, D-B).

> **En F1 no hay pantalla de un cargo.** La fila **#24** («Qué hacemos con este
> pago») está en el bloque de F1 del mapa, pero sus acciones son de F2 y F3
> (§6.4), así que el enlace `/casa/:id/cargo/:chargeId` no se pinta.

### T5 · Cambiar un gasto

| # | Paso | Pantalla | Comandos | Qué ve la persona |
|---|---|---|---|---|
| 1 | Abre un gasto | **#19** `gasto` (`/casa/:id/gasto/:expenseId`) | `obtener_gasto`, `listar_cargos` | La ficha: importe, cada cuánto, desde cuándo, los responsables y los meses en que cae. |
| 2 | Lo edita | **#21** `editar-gasto` (`/casa/:id/gasto/:expenseId/editar`) | `obtener_gasto`, `listar_cargos`, `actualizar_gasto` | Los mismos campos, con el aviso de §8.2, «Aviso de «Editar gasto»». |
| 3 | Lo deja de prever | **#22** `dejar-el-gasto` (P-E) | `dejar_gasto` | El diálogo de §8.2, «Mensaje de «Dejar el gasto»». Su botón de confirmar es la acción destructiva del diálogo y lleva `--danger`, igual que el de **#26** (`docs/mapa/diseno.md` §5.5). |
| 4 | Lo quita del catálogo | **#26** `eliminar-un-gasto` (P-E) | `quitar_gasto` | Confirmación destructiva (una sola acción con `--danger`), con los textos de §8.2, «Diálogo de «Eliminar un gasto»» (duda **F1-D14**). |

> **«Dejar» y «quitar» son dos cosas y las dos caben en F1.** `dejar_gasto`
> (`expense_updated` con `active: false`) **deja de preverlo** y lo conserva
> inactivo; `quitar_gasto` (`expense_deleted`) **lo saca del catálogo**. En F1
> no hay pagos, así que las dos tienen el mismo efecto sobre las cifras — D-V
> solo importa en F2, cuando hay cargos pagados — pero **son dos comandos
> distintos** y el mapa les da dos pantallas distintas. Se dibujan las dos: la
> primera es una acción de todos los días («ya no pagamos Netflix»); la
> segunda es «este gasto estaba mal apuntado». Las dos son irreversibles y las
> dos llevan `--danger` (`docs/mapa/pantallas.md` §3.3: «Borrar, dejar, quitar,
> salir»).

> **Los avisos de «Editar gasto» y de «Dejar el gasto» hablan de lo pagado en el
> catálogo, y en F1 no hay pagos.** En F1 se pinta solo la frase que no habla de
> pagos: es el texto de §8.2 (§8.1 dice cuál se descarta).

---

## 3. Los recorridos de la fase

Los recorridos del prototipo (`design/opendesign/recorridos.json`, referencia
visual) que **son de F1** son el **5**, el **6** y el **8**, más el **10**
(«Cambiar un gasto», que el mapa de pantallas asigna a F1: fila **#21**
`editar-gasto`, fase F1). **Ninguno de los cuatro enseña el reparto del mes**,
que es la tarea principal de la fase: por eso F1 añade **un recorrido nuevo**.

| Recorrido | Qué es | Qué pasa en F1 |
|---|---|---|
| **5 · Crear una casa** | F1 entero | **#1** → **#2** → **#3**. |
| **6 · Añadir a alguien** | F1 **parcial**: el tramo del código es de F4 | **#3** → **#5** → **#8** → **#9** (solo el nombre) → **#5**. |
| **8 · Añadir un gasto** | F1 **parcial** | **#14** → **#15** → **#16** → **#17** → **#18** → **#12**. |
| **10 · Cambiar un gasto** | F1 | **#19** → **#21** → **#22** (y **#26**). |
| **Nuevo · Ver el reparto del mes** (T4) | F1 entero; no está en `recorridos.json` | **#3** → **#23** → **#3**. |

**Lo que se recorta de los recorridos 5, 6, 8 y 10, y por qué** (el prototipo de
F1 los dibuja **sin** esas partes; el recorrido nuevo no recorta nada):

| Recorrido | Parte que no está en F1 | Fila del mapa | De qué fase es | Por qué |
|---|---|---|---|---|
| **6** | «Añadir: no existe» (el código de persona que no vale) | **#10** | F4 | El campo del código es de F4 (`añadir_por_codigo_persona`); en F1 se añade por nombre (D-F1.4). |
| **8** | «Gasto variable por temporadas» | **#110** | F6 | Las temporadas son del campo `seasons`, de F6. |
| **8** | «Gasto por aceptar» · «Te toca aceptar» · «Rechazar el gasto» | **#90**, **#89**, **#91** | F4 | Aceptar y rechazar un gasto necesita cuentas: es de F4 (D-F1.6). |
| **10** | «Gasto pagado» (un mes ya pagado) | **#28** | F2 | En F1 no hay pagos. |

> **El recorrido 8 del prototipo empieza en «Sin gastos» (#13); el de F1 empieza
> en la pestaña «Gastos» (#14).** Es la misma pantalla: en una casa nueva la
> pestaña llega vacía, y ese vacío es el de **#13** (§6.1). Lo demás del
> recorrido es lo mismo, sin las partes que la tabla de arriba recorta.

**Los recorridos que no son de F1** (no se dibujan, y no se recortan: no son
suyos): el **7** («Me añaden a una casa»), que pasa por «Perfil» (la pantalla de
«Cuenta», fila **#59**, de donde se copia el código de persona) y por «Te han
añadido» (**#87**), es de **F4**: sin cuentas no hay código de persona ni nadie que
te añada.

> **Los recorridos de F1 en `flujos.json` (F1.2) serán nuevos y de F1**, no una
> copia de los del legado: cada paso tiene su pantalla del mapa y la capa que se
> pulsa.

> **Cómo se lee la columna «Comandos del backend» del mapa, en una pantalla que
> crece.** El mapa escribe en esa fila **todos** los comandos de la pantalla, de
> todas las fases, y la columna «Se amplía en» dice en qué fase llega cada uno
> (por eso la fila **#23** «Este mes» lista `listar_pagos`, `cuota_mes` y
> `saldo_casa`, que son de F2 y F3). En F1, de esa fila **solo existen**
> `listar_cargos` y `reparto_del_mes`, y **#23** llama solo al segundo (T4). Por
> eso este estudio dice siempre qué comando se llama **en F1**, y no la fila
> entera.

---

## 4. La casa, el reparto y el catálogo: lo que la interfaz **no** decide

La regla que manda en esta fase es la del roadmap §2: **la interfaz solo
presenta y llama**. Como F1 es la fase del **dinero**, esta regla se nota más
que en ninguna otra. Concretamente:

| Lo que se ve en pantalla | De dónde sale | Lo que **no** hace la interfaz |
|---|---|---|
| Lo que toca a cada persona | `reparto_del_mes` | No reparte, no redondea, no suma. |
| El desglose por concepto | `reparto_del_mes` | No agrupa ni ordena por su cuenta: el backend ya devuelve el desglose. |
| El importe y su texto | `Importe` (céntimos + `text`) | No formatea: ni `toFixed`, ni `Intl.NumberFormat`, ni `Math.round` (F1-R5). |
| Los cargos de un mes | `listar_cargos` | No sabe qué gastos caen en qué mes: lo calcula el backend al plegar. |
| Si un botón está deshabilitado | `acciones_disponibles` (A-9) | No deduce «no se puede» del estado. |
| El texto de un error | `ErrorDeDominio.message` | No lo reescribe: va **literal** y en el campo que lo provocó (P6). |

**Los tres puntos donde la tentación de calcular es mayor**, y cómo se cierran:

1. **La suma de los conceptos de una persona.** No se suma en la pantalla: el
   total llega en la respuesta de `reparto_del_mes`. Si el total no cuadra con
   los conceptos, es un bug **del backend**, y se ve en las pruebas unitarias,
   no en la interfaz.
2. **Los porcentajes de la casa.** La pantalla de «Porcentajes» (**#11**) no
   reparte la diferencia entre los demás al cambiar un contador, no calcula la
   suma y no enseña el 34 · 33 · 33 de la casa a partes iguales: eso lo hacía la
   versión anterior en la interfaz (`app/src/reparto/porcentajes.ts`, con
   `Math.round` y el resto mayor) y el mapa lo prohíbe (F1-R5). En F1 cada
   porcentaje se escribe y se envía tal cual (D-F1.16), el botón
   `porcentajes.porIgual` es
   el comando `cambiar_porcentajes_casa`, y la validez la dice el backend al
   guardar. Es la duda **F1-D21**.
3. **El reparto de la casa que se enseña en el formulario del gasto** (**#15**
   y **#18**). Si la casa está a partes iguales (`shares: null`), se pinta el
   texto que §8.2 le da; si hay porcentajes, se pintan los que devuelve
   `obtener_casa`. La interfaz no calcula el 34 · 33 · 33 de la versión
   anterior.

---

## 5. Lo que la pantalla de «Cuenta» enseña en F1: nada

La fila **#59** (`/cuenta`) **existe desde F1** porque la barra de pestañas es
fija («Inicio · Gastos · Pagos · Cuenta», §2.2 del mapa de pantallas). Pero **en
F1 no tiene ni un comando**: es la **capacidad ausente** (§5.2 del mapa de
pantallas).

**Decisión:** la pestaña «Cuenta» se pinta **siempre** (es la estructura del
armazón) y su pantalla es un **estado vacío honesto**: un texto que explica que
aquí vivirán tus datos, **sin enlaces** y **sin un «pronto»**. No es una
promesa: es un hueco. En F2 llegan las primeras secciones (la copia de
seguridad y «borrar todo», D4) y en F4 el resto.

> **El enlace a los textos legales es la duda F1-D23.** El mapa dice a la vez que
> los textos legales son una entrada de F1 que se llega desde «Cuenta» y que
> «Cuenta» en F1 no lleva a ninguna parte; el estudio se queda con la segunda
> lectura (§10.2).

> **El «nada» es del contenido, no de la pantalla.** La barra superior sí lleva
> el título de la pantalla, `cuenta.titulo` (el título está en §8.2.1), como
> cualquier P-B (`diseno.md` §5.2). Lo que está vacío es **la lista
> de secciones**: ni una fila, ni un enlace.

> **Por qué no se esconde la pestaña.** La barra de pestañas **no crece**
> (§2.2 del mapa de pantallas). Si F1 dibujara solo tres pestañas, F4 añadiría
> una y la barra **bailaría**: es el mismo principio que la decisión del
> 06/12/2026 de `design/opendesign/DECISIONES.md` («las pantallas bailan»: al
> pasar de una a otra, nada se mueve).

---

## 6. Las decisiones de UX/UI de la fase

Cada decisión dice **qué** se hace, **por qué** y **dónde** está el mapa que la
obliga. Las que no tienen mapa son decisiones **de esta fase**, y son las que
M4 y Gabriel revisan.

| # | Decisión | Por qué | De dónde sale |
|---|---|---|---|
| **D-F1.1** | **El reparto del mes vive solo en la pestaña «Pagos».** La ficha del miembro **enlaza** a ese reparto, no lo recalcula ni lo duplica. | Una cifra de dinero en dos sitios con dos nombres es la forma más fácil de que se desincronicen. Además, el comando ya devuelve el desglose por persona. | D-B, `reparto_del_mes` |
| **D-F1.2** | **La cabecera del mes de F1 enseña una sola cifra: el previsto.** «Pagado» y «Falta» **no se pintan**. | No hay pagos (F2) ni cuota (F3). Un campo que siempre vale cero no dice nada y ocupa sitio. | D-B, D1 |
| **D-F1.3** | **La cabecera de la casa dice «lo previsto de este mes», no «lo que falta por poner».** El texto del bote es de F2. | El texto de F1 tiene que ser real: `casa.debes` es de F2. | `casa.debes` es de F2 |
| **D-F1.4** | **«Añadir a alguien» en F1 es solo el nombre.** El campo del código no aparece hasta F4. | Regla del mapa: la función se ve solo si su comando existe. | `añadir_por_codigo_persona` es de F4 |
| **D-F1.5** | **El reparto por pesos (gasto `assigned`) no aparece.** El reparto de la casa (igual o por porcentajes) es el único. | D-L: los porcentajes de la casa ya cubren el caso; el reparto por pesos necesita la aceptación de responsables, que es de F4. | D-L, D1 |
| **D-F1.6** | **Los responsables se eligen, pero no se aceptan.** No hay pantalla «Te toca aceptar» ni texto que hable de aceptar (§8.4). | Aceptar necesita cuentas: es de F4 (**D-L**; `aceptar_responsabilidad` y `rechazar_responsabilidad` son de F4, arquitectura §3.4, y `responsibility_changed` también, dominio §5.2). En F1 el `status` de los responsables se queda en `pending` y no se ve. | D-L, arquitectura §3.4, dominio §5.2 |
| **D-F1.7** | **La pestaña «Cuenta» existe y está vacía**, con su texto y sin enlaces (el enlace a los textos legales es la duda **F1-D23**). | La barra de pestañas es fija desde F1. | `pantallas.md` §5.2 |
| **D-F1.8** | **«Dejar el gasto» (#22) y «Eliminar un gasto del catálogo» (#26) son dos acciones distintas**, con dos diálogos, y los dos llevan `--danger`. | Son dos comandos (`dejar_gasto`, `quitar_gasto`) y el mapa les da dos pantallas; las dos son irreversibles (`diseno.md` §5.5; `pantallas.md` §3.3). | `pantallas.md` filas **#22** y **#26** |
| **D-F1.9** | **El formulario de un gasto nuevo es de dos pasos** (concepto → responsables y reparto), y el segundo es el de confirmación. | Patrón «Paso de confirmación» del sistema de diseño: un gasto nuevo no se puede deshacer. | `diseno.md` §6.1 |
| **D-F1.10** | **En el paso 2, el reparto se explica con la fila de la casa**, no con porcentajes sueltos: si la casa está a partes iguales, el reparto lo está. | El reparto **es de la casa**, no del gasto: el gasto solo puede tener reparto propio si es `assigned`, que no está en F1. | `dominio.md` §4.2 |
| **D-F1.11** | **El filtro de «Gastos» es de tipo (Todos · Fijos · Variables · Puntuales)**, no de estado. | El filtro es un control segmentado del catálogo (`gastos.filtro.*`); el estado (activo/inactivo) se ve en la ficha. | `diseno.md` §6.2, i18n |
| **D-F1.12** | **Los tres anchos son el mismo artefacto**: 390 / 768 / 1440, con barra lateral en escritorio. La columna se estira, el contenido no. | P1 y P2 del sistema de diseño. Los detalles (las etiquetas de la barra lateral y el ancho de la columna) son las dudas **G-1** y **G-2**. | `diseno.md` §8 |
| **D-F1.13** | **Nada se distingue solo por color.** Cada estado del dinero lleva icono + texto + color, y el foco es el doble anillo. | P3 y el contrato de accesibilidad (WCAG 2.2 AA). | `diseno.md` §2, §9 |
| **D-F1.14** | **El error va en el campo que lo provocó**, con el texto del backend literal; en una lista, va en un aviso con `comun.reintentar`. | P6 y §7.4. | `diseno.md` §7.4 |
| **D-F1.15** | **Cada pantalla de la fase dibuja los estados que le corresponden** de los cinco del mapa; §6.1 dice cuáles son y por qué los que no están no pueden estar. | Es el contrato de §10 del mapa del dominio: hay pantallas a las que se llega con un dato (sin vacío) y pantallas sin comando (sin carga ni error). | `dominio.md` §10, `diseno.md` §7 |
| **D-F1.16** | **En «Porcentajes» (#11) cada porcentaje se escribe y se envía tal cual.** La pantalla no reparte la diferencia entre los demás, no calcula la suma y no enseña el 34 · 33 · 33 de la casa a partes iguales: si la casa está a partes iguales (`shares: null`), lo dice con el texto que §8.2 le da y los contadores quedan vacíos. El botón `porcentajes.porIgual` es el comando `cambiar_porcentajes_casa`, que quita los porcentajes, y solo se pinta cuando la casa los tiene. | La versión anterior lo calculaba todo en la interfaz (`app/src/reparto/porcentajes.ts`) y el mapa lo prohíbe (F1-R5). | `pantallas.md` §2.0, F1-R5; duda **F1-D21** |
| **D-F1.17** | **El nombre de una persona se escribe al añadirla y no se cambia en F1.** La ficha **#6** se dibuja como la de la referencia visual: sin campo de nombre ni botón de guardar. | La fila del mapa **#6** no lista ninguna clave de nombre y la referencia visual (`design/opendesign/pantallas/miembro.html`) tampoco tiene campo de nombre ni botón de guardar. En F1 **sí** hay campos de nombre en otras pantallas (la casa en **#2** y **#8**, la persona en **#9**, el concepto en **#15** y **#21**), pero ninguno edita el nombre de una persona que ya está en la casa: ese cambio es un comando de F1 (`actualizar_miembro`) que la fila **#6** del mapa lista sin clave de etiqueta; este estudio propone que en F1 ninguna pantalla lo llame (duda **F1-D25**). | `miembro.html`, filas **#2**, **#8**, **#9**, **#15**, **#21** y **#6** del mapa; duda **F1-D25** |
| **D-F1.18** | **El vacío de «Porcentajes» (#11) y el de «Responsables» (#18) son el mismo: «no hay nadie que participe».** | `cambiar_participacion` es un comando de F1: puede haber miembros que no participan. Un vacío que dijera «no hay nadie en la casa» sería falso, y su acción («Ir a Miembros») llevaría a una lista que no está vacía. | `cambiar_participacion` (`arquitectura.md` §3.4), §8.2 |

### 6.1 Los estados de cada pantalla de F1

Los estados **no** son una invención de la fase: son los cinco del mapa
(dominio §10) y su forma de dibujo es la del sistema de diseño (§7). Lo que este
estudio fija es **qué se ve en cada uno** para las pantallas de F1.

**Cómo se lee la tabla** (cada celda es **un** valor):

- **Vacío** es «no hay nada todavía». En una lista, la lista que llega vacía, con
  su texto y su acción (§8.2). En un formulario, el formulario con los campos sin
  escribir (así lo dibuja la referencia:
  `design/opendesign/pantallas/editar-gasto.html`, «Vacío · todavía no has
  escrito nada»). En una ficha a la que se llega con un dato, **no existe**: si el
  dato falta, es un `not_found` del backend, y eso es un error. Lo que sí puede
  estar vacío en una ficha es una **sección** suya (la referencia lo dibuja en
  `gasto.html`, «Vacío · el gasto todavía no tiene nada»): es un texto de sección
  (§8.2), no el estado vacío de la pantalla.
- **Cargando** tiene dos formas, y una pantalla puede tener las dos: mientras
  **pide** datos, un esqueleto con la forma real de lo que va a aparecer (cuál es
  esa forma es la duda **G-13**); mientras **guarda**, el botón de acción ocupado
  (`aria-busy`). Una pantalla que no pide nada no tiene esqueleto; una que no
  escribe no tiene botón ocupado.
- **Error**: el `message` del backend, **literal**. En un formulario, en el campo
  que `campos` señala; si el error no trae `campos`, en un aviso encima de la barra
  de acciones. En una lista o en un diálogo, en un aviso con `comun.reintentar`.
- **Deshabilitado**: solo hay dos casos, y están en §6.2 (el motivo del
  formulario, §8.3, o lo que dice `acciones_disponibles`).
- **Foco**: el elemento que tiene el foco al entrar.

| Pantalla | Vacío | Cargando | Error | Deshabilitado | Foco |
|---|---|---|---|---|---|
| **Sin casas** (#1) · **Mis casas** (#4) · **Mis casas con el selector** (#20) — las tres filas de `/casas` | §8.2, «Estado vacío de «Sin casas» y «Mis casas»» (el mismo en las tres: misma ruta, regla 6 de §3.2 del mapa de pantallas) | esqueleto de la lista de casas (el mismo en las tres) | aviso con `comun.reintentar` (aquí solo puede fallar la maquinaria: `listar_casas` no tiene errores de dominio) | — | #1: el botón `casas.crear`; #4 y #20: la primera fila de casa |
| **Crear una casa** (#2) | el formulario sin escribir nada | el botón `crearCasa.crear` ocupado | el `message` del backend en el campo que `campos` señala (`invalid_name` / `validation`) | el botón, con el motivo de §8.3 | el campo `crearCasa.nombre` |
| **Casa** (#3) | §8.2, «Estado vacío de la casa» | esqueleto de la cabecera y de las filas | aviso con `comun.reintentar` | — | la primera fila de la casa (`casa.miembros`) |
| **Miembros** (#5) | §8.2, «Estado vacío de «Miembros»» | esqueleto de filas | aviso con `comun.reintentar` | — | la primera fila |
| **Miembro** (#6) | — (se llega con una persona; sin ella, `member_not_found`) | esqueleto de la ficha; y el interruptor `miembro.participa` ocupado mientras se guarda | la lectura, en un aviso con `comun.reintentar`; la escritura, el `message` del backend junto al interruptor o en un aviso de la ficha | `miembro.quitar`, si lo dice `acciones_disponibles` | la casilla `miembro.participa` |
| **Editar la casa** (#8) | el formulario sin escribir nada | esqueleto del formulario; y el botón ocupado mientras guarda | el `message` del backend en el campo que `campos` señala | el botón, con el motivo de §8.3 | el campo del nombre de la casa |
| **Añadir a alguien** (#9) | el formulario sin escribir nada | el botón `anadir.aLaCasa` ocupado | el `message` del backend en el campo que `campos` señala | el botón, con el motivo de §8.3 | el campo del nombre |
| **Porcentajes** (#11) | §8.2, «Estado vacío de «Porcentajes»» (sin nadie **que participe**; la misma condición que el vacío de **#18**; D-F1.18) | esqueleto de las filas de porcentajes; y el botón ocupado mientras guarda | el `message` del backend en la fila que `campos` señala; si no trae `campos`, en un aviso del formulario | — (la interfaz **no** mira la suma: la validez la dice el backend al guardar; F1-D21) | el contador de la primera persona |
| **Catálogo** (#14, `/gastos`) · **Gastos** (#12, `/casa/:id/gastos`) · **Sin gastos** (#13) | §8.2, «Estado vacío de la pantalla de gastos» (el mismo en las tres) | esqueleto de filas | aviso con `comun.reintentar` | — | el botón `gastos.nuevo` (el «+» flotante en móvil; su sitio en escritorio es **G-8**) |
| **Nuevo gasto** (#15–17) | el formulario sin escribir nada | esqueleto del formulario; y el botón ocupado mientras guarda | el `message` del backend en el campo que `campos` señala | el botón, con el motivo de §8.3 | el campo `gastos.nuevo.nombre` |
| **Responsables del gasto** (#18) | §8.2, «Estado vacío de «Responsables»» | esqueleto de casillas; y el botón ocupado mientras guarda | la lectura, en un aviso con `comun.reintentar`; la escritura, el `message` del backend en el campo que `campos` señala o en un aviso del formulario | el botón, con el motivo de §8.3; y las casillas de las personas cuando `responsables.todos` está encendido (el campo no aplica) | la primera casilla |
| **Gasto** (#19) | — (se llega con un gasto; sin él, `expense_not_found`); sus secciones «Responsables» y «Meses» sí tienen texto de vacío (§8.2, «Secciones vacías de «Gasto»») | esqueleto de la ficha | aviso con `comun.reintentar` | `gasto.editar` y `gasto.dejar`, si lo dice `acciones_disponibles` | el botón `gasto.editar` |
| **Editar gasto** (#21) | el formulario sin escribir nada | esqueleto del formulario; y el botón ocupado mientras guarda | el `message` del backend en el campo que `campos` señala | el botón, con el motivo de §8.3; y lo que diga `acciones_disponibles` | el campo del nombre |
| **Dejar el gasto** (#22) · **Eliminar un gasto** (#26) | — (son diálogos sobre #19) | el botón de confirmar ocupado | el `message` del backend en un aviso del diálogo, con `comun.reintentar` | el botón de confirmar, si lo dice `acciones_disponibles` | el botón de confirmar |
| **Este mes** (#23) | §8.2, «Estado vacío de «Este mes»» | esqueleto de la cabecera y de las filas | aviso con `comun.reintentar` | — (la interfaz no decide si hay mes siguiente: el periodo lo elige la persona y lo calcula el backend) | la primera fila de persona |
| **Legal** (#27) | — (siempre hay un texto que leer) | — (los textos son un fichero local: no hay llamada que esperar) | — (no hay comando) | — | el `comun.volver` de la barra superior |
| **Cuenta** (#59) | §8.2, «Estado vacío de «Cuenta»» | — (no hay comando: no hay nada que pedir) | — (no hay nada que reintentar) | — | — (el contenido no tiene nada pulsable) |

**Lo que no se dibuja en ninguna pantalla de F1, y por qué:**

- El **deshabilitado por permisos**: en F1–F3 nadie lee los roles (D-C), así que
  no hay `forbidden` (arquitectura §3.4).
- El **deshabilitado que la interfaz deduce del estado** (por ejemplo, «la suma
  no llega al 100 %» o «no hay mes siguiente»): lo dice `acciones_disponibles`
  o no se dibuja (§6.2).
- Las **partes de una pantalla de F1 que son de otra fase**: el plan de pagos de
  **#6** (`listar_planes`, F6), el precio sugerido de **#15** (`precio_sugerido`,
  F6), las temporadas de **#21** (`temporadas_gasto`, F6) y la compatibilidad de
  **#20** (`estado_compatibilidad`, F4).
- El **reparto de la diferencia de «Porcentajes» (#11)**: la versión anterior lo
  calculaba en la interfaz; en F1 no se hace (D-F1.16, §4, duda **F1-D21**).
- Los **estados de las filas del bloque de F1 que F1 no vuelve a dibujar**: están
  en §6.4.
- **Cuatro de los comandos de F1, que la interfaz de F1 no llama**:
  `cambiar_reparto_casa` (F1-D4: solo hay un modo), `cambiar_reparto_gasto`
  (D-F1.5: no hay gastos `assigned`), `obtener_cargo` (§6.4: la fila **#24** no
  se dibuja) y `actualizar_miembro` (D-F1.17: en F1 no se cambia el nombre de
  nadie; duda **F1-D25**). Los cuatro van al UML de F1.3; la interfaz los llamará
  cuando se pinte lo que los usa (F1-D4, D-L, la fila **#24**, que llega en F2,
  y la fila **#64**, que llega en F4). Los demás sí los llama la interfaz de F1.

> **Las tres filas de `/casas` comparten estado vacío y estado de carga.** La
> lista que llega vacía **es** el estado vacío: no hay un «no hay casas» y un
> «no hay casas pero hay lista» distintos. Las tres llaman al mismo comando
> (`listar_casas`), así que piden una sola vez y muestran un solo esqueleto; el
> esqueleto tiene la forma real de lo que va a aparecer (diseno.md §7.2) y el
> texto `comun.cargando` con `role="status"` y `aria-live="polite"`; a los 15 s,
> si sigue cargando, un aviso con `comun.reintentar`. Los slugs de cada artefacto
> son la duda **F1-D7**.

### 6.2 El deshabilitado: los dos únicos casos

| Caso | Quién lo dice | Cómo se ve |
|---|---|---|
| El formulario: falta un dato obligatorio, o un campo no aplica | **La regla del formulario**, no el dominio (los textos, en §8.3) | El botón se ve, **se explica** el motivo al lado y no se puede pulsar. Al guardar, el error va a su campo. |
| Una acción que el backend no permite ahora | **El backend**: `acciones_disponibles` devuelve `habilitada: false` con su `motivo` (A-9; duda **F1-D5**) | Igual: se ve, se explica, no se puede pulsar. El `motivo` es **el texto del backend**, literal. |

> **Ojo con una tentación.** «No se puede guardar porque no hay nombre» parece
> una regla de negocio en la interfaz, y no lo es: es la validación de
> **obligatoriedad del formulario**, que no es una regla de dominio (el backend
> la repite, con `invalid_name` / `validation`, arquitectura §3.4.1). Lo que **no**
> puede hacer la interfaz es deducir reglas de dominio del estado (por ejemplo,
> «este gasto ya está pagado, así que no se puede editar»): eso lo dice
> `acciones_disponibles`.

> **Los dos mapas dicen cosas distintas, y así se leen aquí.** A-9 recomienda
> `acciones_disponibles` y añade que «los formularios no se deshabilitan: se
> validan al guardar»; `diseno.md` §5.4 dice que el botón del formulario «se
> deshabilita (con su motivo) mientras falte algo por rellenar». Aquí se lee así:
> lo que no se deshabilita es la **acción de dominio** (esa la dice
> `acciones_disponibles`); el botón del formulario sí se deshabilita por
> obligatoriedad. Si no es esa la lectura, es la duda **F1-D5**.

### 6.3 Accesibilidad: el contrato que se hereda

De `docs/mapa/diseno.md` §9, sin excepciones en F1:

| Regla | Cómo se cumple en F1 |
|---|---|
| Contraste ≥ 4,5:1 (texto) y ≥ 3:1 (componentes) | Solo con los tokens de `design/opendesign/tokens.css`, sin hex a mano. |
| Área pulsable ≥ 44 × 44 px, **también los iconos de fila** | El chevron de cada fila es un botón de 44 px. |
| Nada solo por color | Cada estado del dinero lleva **icono + texto + color**. |
| Foco visible | El doble anillo en todos los interactivos; **cada pantalla tiene su variante «Foco»**. |
| Tamaño en `rem` | Sin px en los tamaños de texto. |
| Formularios | Etiqueta asociada; el error con `aria-describedby`; el botón ocupado con `aria-busy`. |
| Diálogos | El foco entra, queda atrapado y vuelve al botón que los abrió; se cierran con «Cancelar» y con la llave de escape. |
| Salto al contenido | El primer enlace salta al contenido. |
| Con `prefers-reduced-motion` | Sin movimiento. |
| Con `forced-colors: active` | Los bordes se adaptan. |

**El recorrido de foco** es el **orden de lectura**: barra superior → contenido →
barra de acciones (en los formularios) → barra de pestañas.

### 6.4 Las filas del bloque de F1 que F1 no vuelve a dibujar

De las filas del bloque de F1 del mapa (el recuento está en la cabecera), F1
pinta las de §6.1 y estas **cuatro** quedan fuera de lo que F1 dibuja, porque su
contenido es de otra fase.

> **Estas cuatro sí tienen artefacto, y el mapa las cuenta como dibujadas de
> F1.** Lo que F1 no hace es **volverlas a dibujar**: su texto y sus acciones
> son de F2, F3 o F4, así que en F1 no se redibujan ni se amplían. Por eso el
> recuento del mapa no baja: cuenta pantallas **con artefacto**, no pantallas
> **dibujadas en F1**. Las que hay que producir de cero son las de §7.

| Fila | Qué es | Por qué F1 no la vuelve a dibujar | Dónde llega |
|---|---|---|---|
| **#7** «Miembros (lo ve Carlos)» | El estado de «Miembros» con la baja de admin a 24 h | Su texto es `miembros.bajaAdmin` (F4) y en F1 nadie lee los roles (D-C). | F4 |
| **#10** «Añadir: no existe» | El error del código de persona que no vale | El campo del código es de F4 (D-F1.4). | F4 |
| **#24** «Qué hacemos con este pago» | El diálogo de un cargo: pagado, aplazar, eliminar | Sus acciones son de F2 y F3 (`registrar_pago`, `saltar_cargo`, `aplazar_cargo`); en F1 solo existe `obtener_cargo`, que no pinta nada. | F2, F3 |
| **#25** «Casa al día» | El estado de la casa cuando no queda nada por poner | Su texto es `casa.alDia` (F2) y en F1 sería **el mismo estado** que el vacío de **#3**. | F2 (duda **F1-D16**) |

---

## 7. Las pantallas de F1 que hay que dibujar desde cero

`docs/mapa/pantallas.md` §4.3 dice que **94** de las **127** pantallas del mapa
tienen ya artefacto y **33** no. De F1 son las de la tabla de abajo; las otras
de F1 sí tienen artefacto, pero cuatro de ellas no se vuelven a dibujar (§6.4).
Los recuentos de F1 están en la cabecera:

| # | Pantalla | Slug | Qué hay que decidir en ella |
|---|---|---|---|
| **#4** | **Mis casas** | `casas` | La lista de casas: el título `casas.titulo`, una fila por casa con su nombre y el botón `casas.crear`. Es la pantalla **padre** de `/casas`, la misma ruta que **#1** y **#20** (regla 6 de §3.2 del mapa de pantallas). **Su estado vacío es el de §8.2** (el mismo en las tres). El selector de casa es de la fila **#20** (**G-12**). Esa fila lista además `casas.personas.other` (el número de personas por casa), que **F1 no pinta**: ningún comando de F1 devuelve ese número (duda **F1-D22**). |
| **#26** | **Eliminar un gasto del catálogo** | `eliminar-un-gasto` | Diálogo P-E con **una sola** acción destructiva (`--danger`). Hermano de **#22** («Dejar el gasto»), que también la lleva: las dos son irreversibles (`docs/mapa/diseno.md` §5.5: «la que borra o deja algo»; `docs/mapa/pantallas.md` §3.3: «Borrar, dejar, quitar, salir»). Sus textos están en §8.2 (duda **F1-D14**). |
| **#27** | **Legal (texto largo)** | `visor-legal` | P-F · Lectura: barra superior con «Volver», texto largo, sin pestañas ni acciones. Los textos son **un fichero local** (`legal/`), no una llamada al backend. En F1 se dibuja, pero **nada enlaza** con ella: el mapa lo dice de dos maneras distintas (duda **F1-D23**). |

> **El diálogo de «Eliminar un gasto» y el de «Dejar el gasto» se parecen mucho
> y no son lo mismo.** Por eso son dos artefactos y no dos estados del mismo:
> uno **deja de prever** y el otro **borra del catálogo**. Los dos son
> irreversibles y los dos llevan `--danger`. En F1 tienen el mismo efecto sobre
> las cifras (no hay pagos), pero la diferencia **se ve** y no debe desaparecer:
> qué pasa en F2 con los cargos ya pagados de un gasto que se deja o se borra es
> la duda **D-V**, y no se decide aquí.

> **Y una cuarta en la práctica: la fila #14.** El mapa le da el slug `catalogo`,
> pero `design/opendesign/pantallas/catalogo.html` es el **índice de pantallas del
> prototipo** («Catálogo de pantallas (101)») y no tiene `.artifact.json`, igual
> que `indice.html`: no es la pantalla «Catálogo (el listado sin casa)». El
> recuento de `docs/mapa/pantallas.md` §4.3 cuenta `catalogo` como pantalla
> dibujada; si no lo es, F1 tiene una fila más sin artefacto y el total de sin
> dibujar del mapa sube en una. Qué artefacto dibuja F1.2 para `/gastos` es
> la duda **F1-D12**.

---

## 8. Los textos de F1

Los textos **son reales**: los que ya existen salen del catálogo i18n
(`app/src/i18n/es.ts` es la referencia del legado) y **el backend los manda
literales** cuando son errores (`ErrorDeDominio.message`). Los que F1 necesita y
el legado no tiene —o tiene con una parte que es de otra fase— se escriben aquí,
y **F1.2 los usa tal cual**: son la única fuente.

### 8.1 Los textos del legado que en F1 no se pintan

| Clave del legado | De qué fase es | Por qué no en F1 |
|---|---|---|
| `casa.debes` | F2 | No hay bote ni pagos en F1. |
| `casa.alDia`, `casa.alDia.texto` | F2 | «Al día» es un estado de pagos. |
| `casa.saldos` | F2 | `saldo_casa` es de F2. |
| `casa.esteMes.detalle` | F2 | Habla de lo que falta por pagar. |
| `casa.reservas` | F3 | `listar_reservas` es de F3. |
| `casa.reparto`, `casa.reparto.detalle`, `editar.fijos`, `editar.variables` | F1-D4 | Son los textos del selector de modo de reparto de la casa, que F1 no pinta: `cambiar_reparto_casa` solo tiene un modo (`shares`). Si se decide pintarlo, se pintan con él. |
| `mes.pagado`, `mes.falta` | F2 / F3 | No hay pagos ni cuota. |
| `aportar.*`, `pago.*`, `saldo.*`, `cuota.*`, `reservas.*`, `devolver.*`, `plan.*`, `corregir.*`, `precio.sugerido.*`, `gasto.pagado.*` | F2–F6 | Fuera de fase. |
| `gasto.editar.aviso` | F2 | Su primera frase, «Lo pagado no cambia.», es de F2: en F1 se pinta solo la segunda, que es el texto de §8.2. |
| `gasto.editar.aviso.soloPagado` | F2 | En F1 no hay meses pagados. |
| `gasto.dejar.mensaje` | F2 | Su segunda frase, «Lo ya pagado se queda como está.», es de F2: en F1 se pinta solo la primera, que es el texto de §8.2. |
| `responsables.explicacion`, `responsables.aviso`, `responsables.porAceptar`, `responsables.aceptado`, `responsables.rechazado`, `responsables.titulo`, `responsables.teToca*`, `responsables.aceptar`, `responsables.rechazar*` | F4 | En F1 no hay aceptación (D-F1.6). |
| `gastos.pendiente` | F4 | Ídem. |
| `miembro.rol`, `miembro.tesorero`, `rol.*`, `editar.nota` (la parte del rol) | F4 | Sin cuentas nadie lee los roles (D-C). |
| `miembro.quitar.texto` | F4 | Dice «dejará de ver la casa», que es de F4: en F1 se pinta el de §8.2. |
| `miembros.bajaAdmin`, `miembros.bajaAdmin.propia`, `miembro.quitar.textoAdmin` | F4 | La baja de admin es de F4. |
| `anadir.codigo`, `anadir.codigo.ayuda`, `anadir.codigo.malo`, `anadir.rol` | F4 | El campo del código y el rol son de F4 (D-F1.4). |
| `editar.soloLoSuyo`, `editar.soloLoSuyo.ayuda`, `reparto.income*` | D8 (después de F4) | El reparto por ingresos y `ownOnly` son de D8. |
| `casas.vacio.texto` | F4 | Dice «pide a alguien de tu casa que te añada con tu código de persona»: en F1 no hay código de persona ni nadie que pueda añadirte. En F1 se pinta el de §8.2 (duda **F1-D13**). |
| `cuenta.*` (todas las claves de la cuenta, **menos `cuenta.titulo`**) | F2–F9 | En F1 la pantalla de «Cuenta» está vacía (D-F1.7). **Una clave sí se pinta en F1**: `cuenta.titulo`, el título de la pantalla **#59** (está en §8.2.1). Las demás —`cuenta.nombre`, `cuenta.codigo`, `cuenta.bloquear`, `cuenta.tusDatos`, `cuenta.descargar`, `cuenta.borrar*`, `cuenta.codigo.explicacion`, `cuenta.copiar`, `cuenta.copiado`, `cuenta.edad`, `cuenta.trabajo`, `cuenta.trabaja`, `cuenta.noTrabaja`, `cuenta.idioma`— son de F2, F4, F5, F7 o F9. |

### 8.2 Los textos de F1 (los que F1.2 usa tal cual)

| Dónde | Texto |
|---|---|
| Estado vacío de la casa (#3) | «Aún no hay nada previsto este mes.» |
| Estado vacío de «Miembros» (#5) | «Añade a las personas de la casa para poder repartir.» + acción `anadir.titulo` (el texto, en §8.2.1) |
| Estado vacío de «Responsables» (#18) | «No hay nadie que participe en la casa todavía.» + la acción de la fila siguiente |
| Estado vacío de «Porcentajes» (#11) | «No hay nadie que participe en la casa todavía.» + la acción de la fila siguiente (D-F1.18: los dos vacíos son el mismo) |
| Acción de esos dos estados vacíos | «Ir a Miembros» (texto nuevo: no está en el catálogo). La lista de «Miembros» puede **no** estar vacía (alguien puede haber salido del reparto con `cambiar_participacion`): la acción lleva allí igual, porque es donde se arregla (añadir gente, o volver a activar la participación). |
| Estado vacío de «Este mes» (#23) | «Este mes no hay nada previsto.» |
| Estado vacío de «Cuenta» (#59) | «Tu cuenta, tus datos y tus ajustes vivirán aquí.» (sin enlaces) |
| Estado vacío de «Sin casas» y «Mis casas» (#1, #4, #20) | «Crea una casa para apuntar los gastos y repartirlos.» + acción `casas.crear` (del catálogo) — el título de este vacío está en §8.2.1. **No** es `casas.vacio.texto`: el del catálogo habla del código de persona, que es de F4 (duda **F1-D13**) |
| Estado vacío de la pantalla de gastos (#12, #13, #14) | `gastos.vacio.texto` («Añade los gastos de la casa para repartirlos.» — del catálogo) + acción `gastos.nuevo` (del catálogo) — el título de este vacío está en §8.2.1 |
| Aviso de «Editar gasto» (#21) | «Lo previsto, desde {mes}, pasa a {importe}.» (la segunda frase de `gasto.editar.aviso`; la primera es de F2) |
| Mensaje de «Dejar el gasto» (#22) | «Desde este mes ya no se prevé.» (la primera frase de `gasto.dejar.mensaje`; la segunda es de F2; el título, en §8.2.1; el botón, `gasto.dejar.confirmar` = «Dejarlo», con `--danger`) |
| Diálogo de «Eliminar un gasto» (#26) | «¿Quitar «{nombre}» del catálogo?» + «Se quita del catálogo y deja de repartirse.» + botón «Quitarlo» con `--danger` (duda **F1-D14**) |
| Diálogo de «Quitar de la casa» (#6) | `miembro.quitar.titulo` («¿Quitar de la casa?») + «{nombre} sale de la casa. Su historial y sus importes se conservan.» + botón `miembro.quitar` con `--danger` (duda **F1-D17**) |
| Campo del nombre de «Añadir a alguien» (#9) | Etiqueta «Nombre de la persona» (el motivo, en §8.3) |
| Nota de «Editar la casa» (#8) | «Para quitar a alguien de la casa, pulsa en su nombre en «Miembros».» (el catálogo, `editar.nota`, dice lo mismo con la parte del rol delante, que es de F4) |
| Secciones vacías de «Gasto» (#19) | «Responsables»: «Este gasto todavía no tiene responsables: añádelos para que se reparta.» · «Meses»: «Todavía no hay meses previstos.» |
| Botón del paso 1 de «Nuevo gasto» (#15–17) | «Continuar» (el paso 2 es el que confirma, con `gastos.nuevo.añadir`) |
| El reparto de la casa en «Nuevo gasto» (#15), en «Responsables del gasto» (#18) y en «Porcentajes» (#11) | A partes iguales: «A partes iguales» (texto nuevo: el catálogo solo lo tiene en `pago.varios.aPartesIguales`, que es de F2). Con porcentajes: `reparto.shares.opcion` («Por porcentajes») y `porcentajes.detalle` con `porcentajes.detallePersona` (los que devuelve `obtener_casa`, «Ana 50 % · Bea 25 % · Carlos 25 %»; §4) |

> **Los textos vacíos no son «lorem ipsum».** Los de arriba son los que se
> usan en F1.2. Los que **vienen del backend** (los errores) son literales y no
> se inventan: son los de `docs/mapa/arquitectura.md` §3.3.

### 8.2.1 Los títulos de las pantallas de F1 (la lista única)

**Esta es la lista normativa de los títulos.** Cada pantalla de F1 que lleva
título en la barra superior lo toma de aquí, y de ningún otro sitio. Los
títulos que el mapa ya pone en su fila (`pantallas.md` §4.2, columna «Textos»)
son los que se usan; los que faltan, se avisan en §10.

| Fila | Pantalla | Título (clave i18n) | Texto |
|---|---|---|---|
| **#1** · **#4** · **#20** | Sin casas · Mis casas · Mis casas (con el selector) | `casas.vacio.titulo` (en el estado vacío) · `casas.titulo` (con la lista) | «Aún no tienes casa» · «Mis casas» |
| **#2** | Crear una casa | `crearCasa.titulo` | «Crear una casa» |
| **#3** | Casa | *(el nombre de la casa, no un título fijo)* | — |
| **#5** | Miembros | `miembros.titulo` | «Miembros» |
| **#6** | Miembro (la ficha) | *(el nombre de la persona, no un título fijo)* | — |
| **#8** | Editar la casa | `editar.titulo` | «Editar la casa» |
| **#9** | Añadir a alguien | `anadir.titulo` | «Añadir a alguien» |
| **#11** | Porcentajes | `porcentajes.titulo` | «Porcentajes» |
| **#12** · **#13** · **#14** | Gastos · Sin gastos · Catálogo | `gastos.vacio.titulo` (en el estado vacío) · `gastos.titulo` (con la lista) | «Aún no hay gastos» · «Gastos» |
| **#15** · **#16** · **#17** | Nuevo gasto · Nuevo gasto variable · Nuevo gasto puntual | `gastos.nuevo.titulo` | «Nuevo gasto» |
| **#18** | Responsables del gasto | `responsables.seccion` | «Responsables» |
| **#19** | Gasto (la ficha) | *(el nombre del gasto, no un título fijo)* | — |
| **#21** | Editar gasto | `gasto.editar.titulo` | «Editar «{nombre}»» |
| **#22** | Dejar el gasto | `gasto.dejar.titulo` | «¿Dejar «{nombre}»?» |
| **#23** | Este mes | `mes.titulo` | «Este mes» |
| **#26** | Eliminar un gasto del catálogo | *(claves propias: duda **F1-D14**)* | — |
| **#27** | Legal (texto longo) | `legal.titulo` | «Legal» (duda **F1-D20**: en la versión anterior el título de la barra es el del documento y `legal.titulo` es el encabezado del bloque «Legal» de «Cuenta») |
| **#59** | Cuenta | `cuenta.titulo` | «Tu cuenta» |

> **Por qué esta lista y no la fila del mapa.** El mapa escribe en cada fila
> **todas** las claves de la pantalla, de todas las fases (§3, «Cómo se lee la
> columna «Comandos del backend»»). El **título** es distinto: es la clave que
> va en la barra superior, y por eso tiene que estar en **un** sitio. Esta
> tabla es ese sitio: si el mapa cambia una clave de título, se cambia aquí.

### 8.3 Los motivos de obligatoriedad de los formularios (el estado «deshabilitado»)

Estos textos son **del formulario**, no del dominio: son el motivo que se ve al
lado del botón deshabilitado (§6.2). El error que sale al guardar es otro: el
`message` del backend.

| Pantalla | Clave | Texto |
|---|---|---|
| #2 Crear una casa y #8 Editar la casa (el nombre de la casa) | `crearCasa.nombre.falta` | «Pon un nombre a la casa» |
| #9 Añadir a alguien | `anadir.nombre.falta` *(nueva)* | «Pon un nombre» |
| #15–17 Nuevo gasto y #21 Editar gasto | `gastos.nuevo.nombre.falta` | «Pon un nombre» |
| #15–17 Nuevo gasto y #21 Editar gasto | `gastos.nuevo.importe.falta` | «Pon un importe» |
| #15–17 Nuevo gasto y #21 Editar gasto | `gastos.nuevo.desde.falta` | «Pon el mes en el que empieza» |
| #17 Nuevo gasto puntual | `gastos.nuevo.cuando.falta` | «Pon el mes» |
| #16 Nuevo gasto variable | `gastos.nuevo.rango.falta` | «Pon un rango válido» |
| #18 Responsables del gasto | `responsables.falta` *(nueva)* | «Elige quién se hace responsable» |

> **Claves que el mapa no lista en su fila y que F1 usa igual** (existen en el
> catálogo y son las de la referencia visual; la lista no es exhaustiva): en
> **#8**, `crearCasa.nombre`, `crearCasa.nombre.falta` y `comun.guardar`; en
> **#11**, `comun.guardar`; en **#15**, `gastos.nuevo.desde`,
> `gastos.nuevo.reparto` y `gastos.nuevo.reparto.todos`; en **#15** y **#18**,
> `gastos.nuevo.añadir`, `reparto.shares.opcion`, `porcentajes.detalle` y
> `porcentajes.detallePersona`; en **#18**, `responsables.todos`; en **#21**,
> `comun.guardar`; y en todas, `comun.volver`, `comun.cancelar`,
> `comun.cargando` y `comun.reintentar`. Si el mapa las quiere en sus filas, es
> un cambio del mapa, no de la fase. El botón de guardar de los formularios de
> edición es `comun.guardar`, como en la referencia visual: es la duda
> **F1-D24**.
>
> **En #6 no hay ni la etiqueta del nombre ni `comun.guardar`**, porque en F1
> esa pantalla no edita el nombre: no hay campo ni botón de guardar (§2, T2;
> duda **F1-D25**). De las claves que la nota enumera, **#6 sí** usa
> `comun.volver` (el «Volver» de la barra), `comun.cancelar` (el «Cancelar»
> del diálogo de «Quitar de la casa»), `comun.cargando` y `comun.reintentar`
> (el aviso con salida de §6.1). La etiqueta `cuenta.nombre` **no** se pinta
> en F1: es la de la fila **#64** («Mi nombre (firmado)»), que es de F4.

### 8.4 Auditoría de las filas que F1 pinta, clave por clave

**Esta es la lista normativa de las claves i18n de F1.** Va **fila por fila**
por las pantallas que F1 pinta (§6.1) y, para **cada** clave de la columna
«Textos» de su fila del mapa (`docs/mapa/pantallas.md` §4.2), decide una de
dos cosas: **se pinta** (y en qué parte de este documento está su texto) o
**no se pinta** (y por qué, con la duda si la hay).

> **Por qué esta tabla y no una lista suelta.** En las rondas anteriores se
> perdieron claves de título de pantallas de F1 porque se comprobaba que la clave
> existiera en el catálogo, pero no que **cada clave de cada fila** estuviera
> pintada o excluida. Con esta tabla no puede quedar ninguna: si una clave no
> está en la columna «Se pinta» ni en la de «No se pinta», está mal.

**Cómo se leen las dos columnas:**

- **Se pinta**: la clave aparece en la pantalla de F1. La segunda columna dice
  **dónde está su texto** (§8.2, §8.2.1 o §8.3), no lo repite: el texto vive
  en un solo sitio. Cuando el texto **es el del catálogo** (la clave ya trae su
  literal en `app/src/i18n/es.ts`), la celda dice **(del catálogo)**: no hace
  falta escribirlo otra vez, y así el estudio no duplica el catálogo.
- **No se pinta**: la clave **no** aparece en F1. La tercera columna dice por
  qué, y cita la duda si la exclusión es una decisión pendiente.

| Fila | Claves que **se pintan** | Claves que **no** se pintan (y por qué) |
|---|---|---|
| **#1** Sin casas | `casas.vacio.titulo` (§8.2.1) · `casas.vacio.texto` (§8.2, **con texto propio**: el del catálogo es de F4, duda **F1-D13**) · `casas.crear` (del catálogo, la acción; §8.2) | — |
| **#2** Crear una casa | `crearCasa.titulo` (§8.2.1) · `crearCasa.nombre` (del catálogo; §8.3) · `crearCasa.crear` (del catálogo, la acción del formulario) | `crearCasa.nota`: dice «Serás admin de la casa», y en F1 nadie lee los roles (D-C). Depende de **F1-D15**. |
| **#3** Casa | `casa.miembros` (del catálogo, la fila de la casa) · `casa.esteMes` (del catálogo, la fila del mes) | `casa.debes` y `casa.alDia`: son de F2 (hay pagos). `casa.saldos`: `saldo_casa` es de F2. `casa.reservas`: `listar_reservas` es de F3. |
| **#4** Mis casas | `casas.titulo` (§8.2.1) · `casas.vacio.titulo` (§8.2.1) · `casas.crear` (§8.2) | `casas.cambiar`: el cambio de casa vive en la barra superior (§2.3 del mapa de pantallas), no en el cuerpo de la lista. |
| **#5** Miembros | `miembros.titulo` (§8.2.1) · `miembros.editar` (del catálogo, el lápiz de la barra) | — |
| **#6** Miembro (la ficha) | `miembro.participa` (del catálogo, la casilla; §6.1) · `miembro.quitar` (del catálogo, el botón del diálogo; §8.2) | `miembro.rol` y `miembro.tesorero`: en F1 nadie lee los roles (D-C). El nombre **tampoco** se cambia: en F1 no hay campo para cambiar el nombre de una persona que ya está en la casa, ni botón de guardar (D-F1.17; duda **F1-D25**). |
| **#8** Editar la casa | `editar.titulo` (§8.2.1) · `editar.anadir` (del catálogo, el enlace a **#9**) | `editar.fijos` y `editar.variables`: son las etiquetas del selector de modo de reparto, que F1 no pinta (F1-D4). `editar.soloLoSuyo`: `ownOnly` es de D8. |
| **#9** Añadir a alguien | `anadir.titulo` (§8.2.1) · `anadir.aLaCasa` (del catálogo, el botón; §8.2) | `anadir.codigo`: el código de persona es de F4 (D-F1.4). `anadir.rol`: en F1 nadie lee los roles (D-C). |
| **#11** Porcentajes | `porcentajes.titulo` (§8.2.1) · `porcentajes.porIgual` (del catálogo, el botón; el comando es `cambiar_porcentajes_casa`, y solo se pinta cuando la casa tiene porcentajes, D-F1.16) | `porcentajes.ayuda` y `porcentajes.fijar`: describen el reparto de la diferencia que hacía la interfaz de la versión anterior, y que en F1 no se hace (D-F1.16, §4). `porcentajes.suma`: es la suma, y nadie la devuelve: ni el backend (`obtener_casa` devuelve la casa, sin suma) ni la interfaz, que no puede calcularla. Las tres, por la duda **F1-D21**. |
| **#12** Gastos | `gastos.titulo` (§8.2.1) · `gastos.filtro` (del catálogo, el control segmentado; D-F1.11) · `gastos.vacio.titulo` (§8.2.1) · `gastos.nuevo` (del catálogo, la acción; §8.2) | — |
| **#13** Sin gastos | `gastos.vacio.titulo` (§8.2.1) · `gastos.vacio.texto` (del catálogo; §8.2) · `gastos.nuevo` (del catálogo, la acción) | — |
| **#14** Catálogo (`/gastos`) | `gastos.titulo` (§8.2.1) · `gastos.vacio.titulo` (§8.2.1, el título del estado vacío, **igual que la fila #12**) · `gastos.vacio.texto` (del catálogo; §8.2) · `gastos.nuevo` (del catálogo, la acción) | La fila **#14** no lista ni `gastos.vacio.titulo` ni `gastos.filtro`: **es la misma pantalla que la #12** (duda **F1-D12**), así que en F1 pinta lo mismo. |
| **#15** Nuevo gasto | `gastos.nuevo.titulo` (§8.2.1) · `gastos.nuevo.tipo` (del catálogo; §2, T3) · `gastos.nuevo.nombre` (del catálogo; §8.3) · `gastos.nuevo.importe` (del catálogo; §8.3) · `gastos.nuevo.cadaCuanto` (del catálogo; §2, T3) | — |
| **#16** Nuevo gasto variable | `gastos.nuevo.rango` (del catálogo; §8.3) · `gastos.nuevo.preve` (del catálogo; §2, T3) · `gastos.nuevo.preve.ayuda` (del catálogo; §2, T3) | — |
| **#17** Nuevo gasto puntual | `gastos.nuevo.unaVez` (del catálogo; §2, T3) · `gastos.nuevo.cuando` (del catálogo; §8.3) | — |
| **#18** Responsables del gasto | `responsables.seccion` (§8.2.1, el título) · `responsables.comoSeReparte` (del catálogo, la fila de la casa; §8.2) | `responsables.explicacion`: dice «Tendrán que aceptarlo», y en F1 **no hay aceptación** (D-F1.6). |
| **#19** Gasto (la ficha) | `gasto.editar` (del catálogo, el botón; §6.1) · `gasto.dejar` (del catálogo, el botón; §6.1) · `gasto.seccion.responsables` y `gasto.seccion.meses` (del catálogo, los títulos de las dos secciones, con su texto de vacío en §8.2) | — |
| **#20** Mis casas (con el selector) | `casas.titulo` (§8.2.1) · `casas.vacio.titulo` (§8.2.1) · `casas.cambiar` (del catálogo, la acción de la barra) | `casas.personas.other`: es el número de personas por casa («{n} personas») y **ningún comando de F1 lo devuelve** (`listar_casas` devuelve «las casas de este dispositivo», `docs/mapa/arquitectura.md` §3.4), así que no se puede pintar. Duda **F1-D22**. |
| **#21** Editar gasto | `gasto.editar.titulo` (§8.2.1) | `gasto.editar.aviso` **entera**: su primera frase es de F2 (§8.1); en F1 se pinta solo la segunda (§8.2). `gasto.editar.aviso.soloPagado`: en F1 no hay meses pagados. |
| **#22** Dejar el gasto | `gasto.dejar.titulo` (§8.2.1) · `gasto.dejar.confirmar` (del catálogo, el botón, con `--danger`; §8.2) | `gasto.dejar.mensaje` **entera**: su segunda frase es de F2 (§8.1); en F1 se pinta solo la primera (§8.2). |
| **#23** Este mes | `mes.titulo` (§8.2.1) · `mes.anterior` y `mes.siguiente` (del catálogo; §2, T4, los botones del mes) · `mes.previsto` (del catálogo, la única cifra de la cabecera; D-F1.2) | `mes.pagado` y `mes.falta`: no hay pagos (F2) ni cuota (F3) (D-F1.2). |
| **#26** Eliminar un gasto | **Claves propias** (los textos de §8.2): no hay ninguna clave del mapa que sea la suya. | `gasto.dejar.titulo` y `gasto.dejar.confirmar`: el mapa da a **#26** las claves de **#22**, pero dicen «Dejar» en un diálogo que **quita** del catálogo. La exclusión es la duda **F1-D14**. |
| **#27** Legal | `legal.titulo` (§8.2.1, el título de la barra; **no** es una clave de la fila del mapa) | `legal.privacidad`, `legal.aviso`, `legal.terminos` y `legal.licencias`: son los **rótulos de los cuatro documentos** del bloque «Legal» de «Cuenta» en la versión anterior (`app/src/pantallas/cuenta.tsx:141`). En F1 **no hay** ese bloque (D-F1.7), así que no se pintan. Dudas **F1-D20** (el título de la barra) y **F1-D23** (por dónde se llega a **#27**). |
| **#59** Cuenta | `cuenta.titulo` (§8.2.1, el título de la barra) | `cuenta.codigo` y `cuenta.bloquear`: son de F4. `cuenta.nombre`: es la etiqueta del nombre de la fila **#64** («Mi nombre (firmado)»), que es de F4, no de la pantalla de «Cuenta». |

**Lo que la tabla deja claro, y que antes no estaba en ningún sitio:**

1. **Las cuatro claves `legal.*` de la fila #27 no se pintan en F1**, y la razón
   es que el bloque «Legal» de «Cuenta» (el que las usa como rótulos) **no existe
   en F1**. Eso son dos dudas: **F1-D20** (el título de la barra de **#27**) y
   **F1-D23** (por dónde se llega a **#27** en F1).
2. **`cuenta.nombre` no se pinta en F1.** No es de la ficha del miembro
   (**#6**): es la etiqueta del nombre de la fila **#64** («Mi nombre
   (firmado)»), que es de **F4**. En F1 sí hay campos de nombre —en **#2** y
   **#8** (`crearCasa.nombre`), en **#9** (el nombre de la persona, §8.3) y en
   **#15** y **#21** (`gastos.nuevo.nombre`)—, pero **ninguno** es para cambiar el nombre de una
   persona ya añadida (§2, T2; duda **F1-D25**).
3. **`casas.cambiar` sí se pinta en F1**, pero en la barra superior (§2.3 del
   mapa de pantallas), no en el cuerpo de la lista: por eso la fila **#4** no lo
   lista y la **#20** sí.
4. **`gastos.filtro` es de la fila #12** y la **#14** no lo lista, porque es la
   misma pantalla (F1-D12): la tabla dice lo que se pinta, y la tabla del mapa
   dice lo que hay que corregir en ella.

> **Las claves que F1 usa y el mapa no lista en su fila** son las de la nota de
> §8.3 (`comun.*`, `gastos.nuevo.desde`, `gastos.nuevo.reparto`,
> `gastos.nuevo.añadir`, `responsables.todos`, …). Esa
> nota es la lista normativa de esas claves; esta tabla no las repite: solo
> dice, para cada fila, **qué claves del mapa se pintan y cuáles no**.

---

## 9. Lo que se descarta en F1, y por qué

| Se descarta | Por qué | Dónde está decidido |
|---|---|---|
| **El reparto por ingresos** (`split: "income"`) | Si alguien sabe cuánto gana otro, ese dato no puede estar en un dispositivo único sin cuentas. Además, el mapa enciende `ownOnly` al cambiar el reparto a ingresos, y `ownOnly` solo tiene sentido cuando cada persona tiene su dispositivo. | D8 (pendiente, después de F4) |
| **«Cada uno ve solo lo suyo»** (`ownOnly`) | Ídem: sin cuentas, no hay a quién esconderle nada. | D8 |
| **El gasto `assigned` (reparto por pesos)** | Los porcentajes de la casa ya cubren el caso, y su mecanismo de aceptación de responsables necesita cuentas. | D-L |
| **La aceptación y el rechazo de un gasto** | Necesita cuentas: es de F4 (D-L; `aceptar_responsabilidad` y `rechazar_responsabilidad` son de F4, arquitectura §3.4). | D-L, arquitectura §3.4 |
| **Los pagos, el bote, las aportaciones y los saldos** | Son F2. En F1 no hay dinero real: solo lo previsto. | Roadmap §4 (F2) |
| **La cuota del mes, saltar y aplazar** | Son F3. | Roadmap §4 (F3) |
| **Los planes de pago y las temporadas** | F6. | Roadmap §4 (F6) |
| **Las invitaciones con código y el código de persona** | F4: necesitan una identidad con claves. | Roadmap §4 (F4) |
| **La copia de seguridad y el «borrar todo»** | D4 las sitúa en F2. | D4 |
| **El historial de la casa** | F2 (`historial_casa`). | Roadmap §4 (F2) |
| **Los roles (admin, editor, miembro) y la tesorería** | Los campos existen desde F1 para que F4 no reescriba la historia, pero **en F1 nadie los lee**. No hay por tanto botones deshabilitados por permisos ni la baja de admin a 24 h. | D-C |
| **La sincronización y la red** | F4. En F1 **la app no hace ninguna petición de red** (criterio de aceptación). | Roadmap §4 (F1) |
| **El idioma y los ajustes visuales** | D-R **propone** declarar desde F1 el tipo de suceso `settings_changed`, pero la pantalla es de F9. | D-R, F9 |
| **Los avisos por Telegram** | Descartados en el diseño del 09/12/2026 y sin comando en el backend. | `design/opendesign/DECISIONES.md` |
| **Las ideas del legado** (Mis gastos, grupos y planes, comunidades, vecinos y votaciones) | No entran en el roadmap. | D9 |

---

## 10. Las dudas para Gabriel

Estas **no** se deciden aquí. Van a la lista de dudas de la fase; cuando Gabriel
decida, se corrige el **documento dueño** (el mapa) y la fase, en el mismo
commit.

### 10.1 Las dudas del mapa que estorban en F1

El mapa dice que estas siete «estorban en F1» y «van a la lista de dudas de la
fase, con su número» (`docs/mapa/pantallas.md` §8; `docs/mapa/diseno.md` §11).
Este estudio **no las decide**: propone una opción y la deja anotada.

| # | Duda | Qué bloquea en F1 | Qué propone el estudio |
|---|---|---|---|
| **G-1** | Las etiquetas de la barra lateral del escritorio: ¿las mismas de las pestañas («Inicio», «Gastos», «Pagos», «Cuenta») o nombres más largos? | El dibujo de todas las pantallas de F1 a 1440 px. | Las **mismas cuatro etiquetas**, en el mismo orden (lo que ya dice el mapa: `pantallas.md` §2.2 y `diseno.md` §8.2). |
| **G-2** | El ancho de la columna en el escritorio: ¿los formularios se quedan a 720 px? | Las plantillas P-B y P-D a 1440 px. | La columna de 960 px con el contenido sin estirar (P2), y los formularios a 720 px centrados dentro de ella. |
| **G-7** | El diálogo en el escritorio: ¿centrado en la pantalla o pegado a la ventana? | Los diálogos de F1 (**#22** y **#26**) a 1440 px. | Centrado, a 480 px (el ancho ya lo dice `diseno.md` §5.5 y §8.1; **centrado** lo propone el estudio). |
| **G-8** | El «+» flotante en el escritorio: ¿sigue flotando o se ancla? | El foco y el sitio del botón de crear en «Mis casas» y en el catálogo. | Se va con la barra lateral, arriba a la derecha (lo que ya dice `diseno.md` §4.2 y §8.2). |
| **G-12** | El selector de casa: ¿un diálogo (P-E) o una pantalla propia? | La fila **#20** del mapa y la barra superior de todas las pantallas de la casa. | Lo que ya dice el mapa: el selector vive en la barra superior (`docs/mapa/pantallas.md` §2.3) y la fila **#20** es la pantalla de `/casas` a la que lleva. |
| **G-13** | El esqueleto de carga: ¿cada lista tiene su propio esqueleto (avatar, bloque, líneas) o hay uno único? | El estado «cargando» de todas las listas de F1. | Uno por lista, con la forma real de lo que va a aparecer (lo que ya dice `diseno.md` §7.2). |
| **G-14** | El diálogo en el móvil: «casi a pantalla completa» ¿es el 100 % con los bordes, o el 100 % con los botones abajo? | Los diálogos de F1 (**#22** y **#26**) a 390 px. | Casi a pantalla completa, con los botones al pie (lo que ya dice `diseno.md` §5.5). |

### 10.2 Las dudas de esta fase

| # | Duda | Qué bloquea | Qué propone el estudio |
|---|---|---|---|
| **F1-D1** | **¿Cómo se titula la cifra de la casa en F1?** El legado usa `casa.debes`, que es de F2. En F1 lo que hay es **lo previsto del mes**. | El texto de la cabecera de la casa (**#3**), su estado vacío y el del reparto. | El texto de §8.2, «Estado vacío de la casa», y `mes.previsto` como etiqueta de la cifra. |
| **F1-D2** | **La pestaña «Cuenta» vacía en F1.** ¿Se ve (hueco honesto, como propone `docs/mapa/pantallas.md` §5.2) o se esconde hasta F2? | La pantalla **#59** y la barra fija. | Se ve, vacía y sin enlaces (D-F1.7): esconderla obligaría a F4 a hacer crecer la barra. |
| **F1-D3** | **¿F1 pinta el reparto en la ficha del miembro (#6) o solo en «Pagos» (#23)?** El mapa da a la ficha `listar_miembros` y `obtener_casa`, y `reparto_del_mes` es de **#3** y **#23**. | La navegación y el número de llamadas de la ficha. | Solo en «Pagos»; la ficha **enlaza** a ese reparto (D-F1.1). |
| **F1-D4** | **El reparto de la casa en F1.** La fila **#3** del mapa no lista `casa.reparto`, y `cambiar_reparto_casa` solo tiene un modo posible en F1 (`shares`): un selector con una sola opción no dice nada. | La cabecera de la casa (**#3**) y «Editar la casa» (**#8**). | No pintar ni la fila «Reparto» de **#3** ni el selector de modo de **#8** (con sus etiquetas `editar.fijos` y `editar.variables`); en **#8** se pinta la fila de `porcentajes.titulo`, que lleva a **#11**. |
| **F1-D5** | **¿Se aprueba `acciones_disponibles` (A-9)?** Es la única fuente del estado «deshabilitado» de dominio y de su motivo, y la única forma de que la interfaz no deduzca reglas de negocio. A-9 añade que «los formularios no se deshabilitan», y `diseno.md` §5.4 dice que el botón se deshabilita con su motivo mientras falte algo: el estudio lo lee como en §6.2. | El estado «deshabilitado» de **#6**, **#19**, **#21**, **#22** y **#26**. | Sí. Si no se aprueba, F1 se queda sin ese estado y hay que decidir de qué otra fuente sale el motivo. |
| **F1-D6** | **Los límites de los nombres de F1** (D-W): el del gasto, el de la reserva y el de la corrección no tenían tope en el legado, y el nombre de la casa y el que pone el admin a un miembro tampoco. | Los mensajes de error de los formularios de F1. | La tabla de D-W, con un solo `code` (`invalid_name`) y `campos` señalando el campo. |
| **F1-D7** | **Las tres filas de `/casas`**: **#1** (`sin-casas`), **#4** (`casas`) y **#20** (`mis-casas`) comparten ruta y comando. ¿Se acepta que cada una tenga **slug** propio, como dice el mapa? | El nombre de los artefactos en F1.2. | Un slug por fila, y las tres con **el mismo estado vacío** (§8.2) y **el mismo estado de carga** (§6.1): la lista que llega vacía **es** ese vacío (diseno.md §7.1). |
| **F1-D8** | **¿El filtro de «Gastos» se queda en F1?** Es un control segmentado del catálogo (`gastos.filtro.*`), pero con pocos gastos sobra. | Las pantallas **#12** y **#14**. | Se dibuja (D-F1.11): es la forma del catálogo y no estorba con pocos gastos. |
| **F1-D9** | **La frecuencia «una vez» (puntual) y el mes en que empieza.** El gasto puntual tiene un mes (`startPeriod`) y el formulario pide `gastos.nuevo.cuando`. | La pantalla **#17** y el campo del mes. | Un selector de mes, el mismo control que `gastos.nuevo.desde`: el dato es un periodo `YYYY-MM`. |
| **F1-D10** | **¿El reparto de un gasto se explica en el formulario o en una fila aparte?** El paso 2 es «Responsables y reparto» (**#18**). | La pantalla **#18**. | En el formulario, con la fila de la casa (D-F1.10): el gasto solo elige responsables. |
| **F1-D11** | **La pantalla «Este mes» (#23) es la pestaña «Pagos» y en F1 solo enseña lo previsto.** ¿Se llama «Pagos» cuando no hay pagos? | El título de la pantalla **#23** y el de la barra. | El título de la pantalla es `mes.titulo` y la pestaña sigue diciendo «Pagos»: la barra no cambia. |
| **F1-D12** | **Las dos rutas del catálogo.** La pestaña «Gastos» es `/gastos` (fila **#14**) y la misma lista con el id de la casa es `/casa/:id/gastos` (filas **#12** y **#13**); en la versión anterior son el mismo componente. Pero la fila **#14** lista menos textos y menos destinos que la **#12**, y su slug (`catalogo`) apunta a `catalogo.html`, que es el **índice del prototipo**, no una pantalla. | El artefacto que F1.2 dibuja para la pestaña «Gastos» y el recuento de `docs/mapa/pantallas.md` §4.3, que cuenta `catalogo` como pantalla dibujada (si no lo es, F1 tiene una fila más sin dibujar). | **#14** y **#12** son la misma pantalla (un artefacto, dos rutas). El mapa decide si la fila se fusiona con **#12** o conserva su slug con los mismos textos y destinos. |
| **F1-D13** | **El texto del estado vacío de `/casas`.** `casas.vacio.texto` habla del código de persona, que es de F4, y de que alguien te añada, que en F1 no puede pasar. | El texto del estado vacío de **#1**, **#4** y **#20**. | El de §8.2. |
| **F1-D14** | **Los textos de «Eliminar un gasto» (#26).** El mapa le da las claves de **#22** (`gasto.dejar.titulo`, `gasto.dejar.confirmar`), que dicen «Dejar» en un diálogo que **quita** el gasto del catálogo. | Los textos del diálogo **#26**. | Claves propias para «quitar» (las de §8.2). |
| **F1-D15** | **¿`crear_casa` añade a quien crea la casa como miembro?** Los comandos del mapa no lo hacen: `house_created` no escribe ningún `member_added` y `crear_casa` solo «crea la casa y su libro». Pero **D-C** lo da por hecho («con `admin` por defecto para quien crea la casa»), y el legado añade a quien crea como admin y tesorera (la nota `crearCasa.nota` lo dice). | Los estados vacíos de **#5**, **#11** y **#18**, y el primer paso de T2. | Lo que dicen los comandos del mapa hoy: no la añade, y la casa nace sin miembros (los vacíos son alcanzables). Si se decide que sí, hace falta de dónde sacar su nombre en F1 (no hay cuenta). |
| **F1-D16** | **La fila #25 «Casa al día» está en el bloque de F1, pero su texto es de F2** (`casa.alDia`). En F1 sería el mismo estado que el vacío de **#3**. | Si F1.2 dibuja un artefacto para **#25**. | No dibujarla en F1 y mover la fila al bloque de F2 (cambian los recuentos de §4.1 y §4.3 de `docs/mapa/pantallas.md`). |
| **F1-D17** | **«Quitar de la casa» no tiene fila de diálogo.** `quitar_miembro` es de F1 y la fila **#6** lo llama, pero el inventario no tiene una fila P-E para esa confirmación, y §3.3 del mapa de pantallas pide confirmar antes de una acción irreversible (borrar, dejar, **quitar**, salir). | El diálogo de confirmación de **#6**. | Añadir una fila P-E al inventario, con los textos de §8.2. |
| **F1-D18** | **D-B · Qué devuelve F1 al calcular «cuánto tiene que pagar cada persona».** El mapa propone dos formas: la simple (por persona, su total y sus conceptos) o la de la cuota (con `pagado`, `crédito` y `falta` a cero). El estudio se posiciona en la simple (D-F1.2). | La forma de la respuesta de `reparto_del_mes`, que es lo que F1.2 tiene que dibujar en **#23** y lo que fija el UML de F1.3. | La **simple**: `total` y `conceptos` por persona. Si se elige la de la cuota, la cabecera de **#23** cambia y F1.2 se redibuja entera. |
| **F1-D19** | **D-L · El reparto por pesos (`assigned`): ¿entra en F1?** El estudio dice que **no** (D-F1.5): el reparto de la casa (igual o por porcentajes) ya cubre el caso, y la aceptación de responsables es de F4. | El **catálogo de tipos de gasto** que se ve en **#15** (`gastos.nuevo.tipo`), y el campo `allocations` de `expense_created`. | **No entra en F1**, pero el campo `allocations` **sí** tiene que estar en el evento desde F1 (lo dice D-L: si no, en F4 habría que reescribir un evento ya publicado). Es lo que dice D-F1.5. |
| **F1-D20** | **El título de la barra de la pantalla «Legal» (#27).** La fila del mapa da cuatro claves (`legal.privacidad`, `legal.aviso`, `legal.terminos`, `legal.licencias`) que en la versión anterior son los **rótulos de los cuatro enlaces** del bloque «Legal» de «Cuenta» (`app/src/pantallas/cuenta.tsx:141`), no el título de la pantalla: el título de la barra es el del documento (`app/src/pantallas/legal.tsx:58`). El mapa no pone `legal.titulo` en esa fila. | El título de la barra de **#27** (§8.2.1). | En F1 se pinta `legal.titulo` («Legal»), que es un texto real del catálogo, y las cuatro claves no se pintan (§8.4). Si se quiere el título del documento, el mapa pone las cuatro claves como **títulos de la barra** según el `:doc`. |
| **F1-D21** | **La pantalla de «Porcentajes» (#11) sin calcular en la interfaz.** Las claves de su fila (`porcentajes.ayuda`, `porcentajes.fijar`, `porcentajes.suma`) y el patrón «Contador − / +» del sistema de diseño (`docs/mapa/diseno.md` §6.1) describen la interacción de la versión anterior: al cambiar el porcentaje de alguien, **la interfaz** reparte la diferencia entre los demás y «Fijar» impide que uno se mueva (`app/src/reparto/porcentajes.ts`); y `porcentajes.suma` es un texto fijo del catálogo que la pantalla enseña como si fuera la suma, porque aquella versión mantenía el total en 100 por construcción (la referencia visual llega a pintarlo con «Suma: 0 %»). El mapa lo prohíbe (F1-R5) y no tiene ningún comando que lo haga: `cambiar_porcentajes_casa` «pone los porcentajes de la casa» y `obtener_casa` devuelve la casa, sin suma. | Las claves que se pintan en **#11** (§8.4) y lo que F1.2 dibuja en ella. | Lo de D-F1.16: contadores libres, sin reparto de la diferencia, sin suma y sin el 34 · 33 · 33 de la casa a partes iguales; el botón `porcentajes.porIgual` es `cambiar_porcentajes_casa`; la validez la dice el backend al guardar. Si el mapa quiere la interacción de la versión anterior, tiene que añadir lo que la pantalla no puede calcular: un comando que reparta la diferencia y devuelva los porcentajes nuevos, y la suma en la respuesta de `obtener_casa` y `cambiar_porcentajes_casa`. |
| **F1-D22** | **No hay comando que devuelva el número de personas por casa.** La fila **#20** del mapa lista `casas.personas.other` («{n} personas»), pero `listar_casas` devuelve «las casas de este dispositivo» (`docs/mapa/arquitectura.md` §3.4) y ningún otro comando de F1 da ese número. Es el mismo hueco que **G-15**, **G-16** y **G-18**. | Si la lista de casas puede enseñar cuántas personas hay en cada una. | No pintarlo en F1 (§8.4). Si el mapa quiere pintarlo, `listar_casas` tiene que devolver el número de personas de cada casa. |
| **F1-D23** | **Por dónde se llega en F1 a los textos legales (#27).** El mapa dice dos cosas: que los textos legales son una entrada de F1 a la que se llega «desde dentro (desde «Cuenta»)» (`docs/mapa/pantallas.md` §2.1 y la tabla de §5.1), y que «Cuenta» en F1 «se ve, se explica y no lleva a ninguna parte» (la nota de `docs/mapa/pantallas.md` §5.1). En F1 no hay registro (el otro origen), así que con la segunda lectura **#27** se dibuja pero nada enlaza con ella. | Si **#59** lleva un bloque «Legal» (y con él las cuatro claves `legal.*` de la fila **#27**) o no. | La segunda lectura: «Cuenta» vacía y sin enlaces (D-F1.7) y **#27** sin entrada en F1. Si el mapa prefiere la primera, el bloque «Legal» se añade a **#59** con las cuatro claves como rótulos, y **#27** se alcanza desde ahí. |
| **F1-D24** | **El botón de guardar de los formularios de edición.** `docs/mapa/diseno.md` §5.4 dice que el botón de la barra de acciones «dice lo que hace» («Añadir gasto», «Apartar», no «Guardar»), y la referencia visual usa `comun.guardar` en **#8**, **#11** y **#21**. Las filas del mapa de esas tres pantallas no dan ninguna otra clave para ese botón. | El texto del botón de esos tres formularios. | `comun.guardar`, como la referencia visual: es un texto real del catálogo. Si el mapa quiere que diga lo que hace, son tres textos nuevos. |
| **F1-D25** | **`actualizar_miembro` es un comando de F1 y la fila #6 del mapa lo lista, pero sin clave de nombre.** El comando «cambia su nombre, si participa» (`docs/mapa/arquitectura.md` §3.4) y la fila **#6** («Miembro (la ficha)», `docs/mapa/pantallas.md:544`) lo lista entre los comandos de la ficha: `listar_miembros`, `obtener_casa`, `listar_planes`, `actualizar_miembro`, `cambiar_participacion`, `quitar_miembro`. Pero los **textos** de esa fila son solo `miembro.rol`, `miembro.tesorero`, `miembro.participa` y `miembro.quitar`: **no hay ninguna clave de etiqueta del nombre**, así que la fila no dice de dónde sale el nombre ni dónde se escribe. La referencia visual (`design/opendesign/pantallas/miembro.html`) tampoco tiene campo de nombre ni botón de guardar, y la versión anterior tampoco lo editaba (`app/src/pantallas/miembros.tsx`: solo el rol, el tesorero y la participación). | Si en F1 se puede corregir el nombre de una persona, y en qué pantalla. | **En F1 no se corrige el nombre**: la pantalla **#6** se dibuja como la de la referencia visual, sin campo ni botón de guardar (§2, T2; §8.4). El nombre se escribe al añadir a la persona (**#9**, `añadir_miembro`) y, si se cambia, hay que quitar y volver a añadir. Si el mapa quiere editarlo en F1, lo que falta es **la clave de la etiqueta del nombre en la fila #6** (y el botón que la guarda); el comando y la ruta ya están: la ficha es `/casa/:id/miembro/:userId` y `actualizar_miembro` ya está en su lista de comandos. |
| **F1-D26** | **El `kind` que escribe `actualizar_miembro` en F1.** El comando existe en F1 y «cambia su nombre, si participa» (`docs/mapa/arquitectura.md` §3.4), pero **el mapa no dice qué suceso escribe**. `member_added` lleva el nombre **al añadir**; `member_profile` es la **firma** de la persona y solo puede poner **el nombre del autor** («nadie pone el nombre de otro», `core/src/local/house.ts`), así que **un admin no puede renombrar a otro** con él. Y `member_profile` tiene su comando propio en F4 (`firmar_mi_nombre`, **D-I**). | La forma del **registro de cambios** de F1, si hace falta un suceso nuevo para renombrar a un miembro. Lo escribe el UML de F1 (`docs/uml/F1/backend.md` §3.2, fila 9). | **No se inventa un `kind`**: la fila 9 del UML dice que no escribe ninguno, así que en F1 el comando no cambia nada. Si el mapa decide que el nombre lo renombra el admin, hace falta **un `kind` nuevo**, y entonces **nace en F1** (antes de publicarse), para no tener que reescribir un evento ya publicado. Ver `docs/uml/F1/backend.md` §7. |
| **F1-D27** | **⚠ El cifrado del almacén en F1: el mapa se contradice.** `docs/mapa/arquitectura.md` §2 dice que `cdc-crypto` **existe vacío en F1**, y `docs/mapa/arquitectura.md` §4.1 («Lo que NO se prepara (a propósito)») que en F1–F3 **no** se implementa la firma ni el cifrado («son código muerto hasta F4»). Pero `docs/mapa/seguridad.md` §7.1 (**C-1**) exige **cifrar desde F1** con una **clave de aparato** (derivada de la clave del sistema, en el almacén de credenciales del sistema), y de ahí sale el requisito **F1-R1** («el libro y el almacén **no están en claro**»). C-1 dice que eso «**se corrige antes de F1**» y que hay que «**usar** la columna `clave` de la tabla `libros` y **no** dejarla para F4». | El contenido de `cdc-crypto` en F1, la dependencia `cdc-store → cdc-crypto`, la columna `clave` de la tabla `libros` y el módulo `device_key`. Lo escribe el UML de F1 (`docs/uml/F1/backend.md` §2 y §5). | El UML **aplica C-1** (es lo que pide el requisito de seguridad de la fase, y por tanto lo que la revisión de seguridad exigirá) y **anota** la contradicción. La corrección la hace **Gabriel**, y el mapa se arregla en los dos sitios a la vez. Ver `docs/uml/F1/backend.md` §5 y §7, y `docs/uml/F1/crecimiento.md` §5.2. |
| **F1-D28** | **Qué hace válidos los porcentajes de la casa.** `cambiar_porcentajes_casa` devuelve `validation` (`docs/mapa/arquitectura.md` §3.4), pero el mapa no dice qué porcentaje vale: `docs/mapa/dominio.md` §4.1 y §4.11 solo dicen que quien no tiene porcentaje pesa 0. El legado sí lo dice: enteros entre 0 y 100 que suman 100 entre los que participan (`core/src/local/domain/shares.ts`, `validateShares`). **F1-D21** dice «la validez la dice el backend al guardar», y el backend no la tiene escrita. | El `validation` del comando y el texto de error de la pantalla **#11**. | La regla del legado, marcada como **propuesta** en `docs/uml/F1/backend.md` §4.1 y `docs/uml/F1/dominio.md` §4.1. Si el mapa no la quiere, tiene que decir qué comprueba `validation`. |
| **F1-D29** | **De dónde sale `Gasto.responsibleMode`.** Es campo de F1 (`docs/mapa/dominio.md` §4.2) y está en el tipo que cruza la interfaz (`docs/uml/F0/backend.md` §6), pero **ningún evento lo escribe** (`expense_created` no lo lleva: `docs/mapa/dominio.md` §5.2) y ninguna regla dice cómo se calcula. | El `Gasto` que devuelven `crear_gasto`, `actualizar_gasto`, `obtener_gasto` y `listar_gastos`: la interfaz no puede deducirlo (F1-R5). | Lo **deriva el plegado**: `chosen` si el gasto trae `responsibles`, `all` si no (lo que hace el legado: `core/src/local/expenses.ts`). `NuevoGasto` no lo recibe. Marcado como propuesta en `docs/uml/F1/dominio.md` §4.3. |
| **F1-D30** | **Cómo entra un importe en el backend.** El mapa dice que el dinero es `i64` de céntimos «de punta a punta… nunca texto» (`docs/mapa/arquitectura.md` §1.3) y que todo importe es `Importe` (regla 3 de §3.1), y a la vez **F1-R5** prohíbe que la interfaz calcule (`docs/mapa/seguridad.md` §8.1). Con un campo de texto, las dos cosas no caben: o la interfaz convierte «12,34» en `1234`, o el backend parsea el texto. El mapa no dice cuál. | La entrada de `crear_gasto` y `actualizar_gasto`: el importe y el rango del variable. | **Entra el texto tecleado y el backend lo parsea** (`cdc-domain::money`, que el mapa define con «el parseo»): la interfaz no convierte nada y la salida sigue siendo `Importe`. Si se prefiere `Importe` en la entrada, el mapa tiene que decir cómo se rellena `cents` sin calcular en la interfaz. Ver `docs/uml/F1/backend.md` §3.3. |
| **F1-D31** | **Los campos de `Miembro` que `member_added` no lleva.** El evento escribe `personId`, `role`, `name?` y las dos claves públicas (`docs/mapa/dominio.md` §5.2): no lleva `isTreasurer`, `surplus`, `participates` ni `joinedAt`. Y **ninguno de los 22 comandos de F1** escribe `member_role_changed`, `member_treasurer_changed` ni `member_surplus_changed`. A la vez, **D-C** propone guardar `isTreasurer` en `member_added` y **⚑5** (`docs/mapa/crecimiento.md` §F1.5) dice que el valor por defecto de `surplus` «viaja en el evento de F1». | El valor inicial de esos cuatro campos y quién escribe esos tres `kind` en F1. | El **plegado** les pone su valor por defecto al plegar `member_added` (`isTreasurer: false`, `surplus: "carry"`, `participates: true`, `joinedAt` = el `at` del evento; es lo que hace el legado, `core/src/local/house.ts`), y los tres `kind` quedan **declarados y sin escritor** en F1. Si el mapa quiere que viajen en un evento, hace falta un comando en F1 que lo escriba. Ver `docs/uml/F1/crecimiento.md` §2.1 y §5.2. |
| **F1-D32** | **Los cargos de un mes que todavía no ha llegado.** El mapa dice que los ids de cargo se generan «hasta el mes del `now` de la consulta» (`docs/mapa/dominio.md` §4.3) y que el `now` lo inyecta el comando (`docs/mapa/arquitectura.md` §4): con eso, un mes futuro no tiene cargos. Este estudio (T4) dice lo contrario: «el backend calcula los cargos de cualquier mes». | Lo que enseña **#23** con `mes.siguiente`: un mes vacío hasta que llega. | Lo que dice el mapa: hasta el mes del `now`; la frase de T4 habría que corregirla («cualquier mes hasta el mes en curso»). Si se quieren ver los cargos del mes que viene, el mapa tiene que cambiar la regla. |

> **Las dudas del mapa que F1 **no** decide, y por qué no estorban.** Se citan
> aquí para que se vea que están miradas y no se han dejado pasar:
>
> | Duda | Por qué no bloquea F1 |
> |---|---|
> | **D-C** (los roles en F1–F3) | En F1 nadie lee los roles: no hay permisos ni errores de permisos (§1, §6.1). |
> | **D-I** (el nombre firmado) | En F1 el nombre lo escribe quien usa el dispositivo (`member_added`); la firma es de F4. |
> | **D-R** (los ajustes visuales) | D-R propone declarar desde F1 el suceso `settings_changed`; la pantalla es de F9 (§9). |
> | **D-V** (lo ya pagado al dejar o borrar) | En F1 no hay pagos: las dos acciones tienen el mismo efecto sobre las cifras (§2, T5). |
> | **D-W** (los límites de cada nombre) | Se aplica tal cual: es la duda **F1-D6**. |
> | **G-15**, **G-16** (lecturas de la cuenta) | Son de F4: en F1 la pantalla de «Cuenta» no tiene comando (§5). |
> | **G-18** (la lista de compras) | Es de F2: en F1 no hay compras. |
> | **G-3**, **G-4**, **G-5**, **G-6**, **G-9**, **G-10**, **G-11** y **G-17** | El mapa las sitúa en F2, F4, F5, F8 o F9: no tocan nada de F1. |

> **Nada de esto se decide por cuenta propia.** Si una de estas dudas no se
> responde antes del prototipo (F1.2), el prototipo se dibuja **con la opción de
> la columna «Qué propone el estudio»** y la duda queda anotada en el
> `README.md` de la fase, visible para quien lo pruebe.

---

## 11. Qué tienen que entregar F1.2 y F1.3 con este estudio

Para que las dos tareas siguientes no tengan que decidir nada de lo que aquí
está decidido:

| Entregable | Qué le da este estudio |
|---|---|
| `docs/diseno/F1/diseno.fig` (F1.2) | Las **24 filas** que F1 pinta (§6.1; el recuento, en la cabecera), con los **tres anchos** (390/768/1440) y los estados de §6.1. Las **tres** que hay que dibujar desde cero son las de §7 (y **#14**, si el mapa no la fusiona con **#12**: duda **F1-D12**); las cuatro que F1 **no vuelve a dibujar**, las de §6.4. |
| `docs/diseno/F1/flujos.json` (F1.2) | Los **cinco recorridos** de §3 (el 5, el 6, el 8 y el 10 recortados a F1, y el nuevo del reparto), con la capa que se pulsa en cada paso. |
| `docs/diseno/F1/README.md` (F1.2) | El índice de pantallas, estados y recorridos, y **la lista de dudas de §10**, con la opción que se ha dibujado en cada una. |
| Los **textos** de cada pantalla (F1.2) | §8.2 (los vacíos y los diálogos), **§8.2.1** (los títulos), §8.3 (los motivos de obligatoriedad) y **§8.4** (qué clave se pinta en cada fila que F1 pinta, y cuáles no). **Ningún literal se inventa en F1.2.** |
| `docs/uml/F1/` (F1.3) | Los **22** comandos de F1 (el recuento, en la cabecera), sus errores y los contratos (los de `docs/mapa/arquitectura.md` §3.4), **sin inventar ninguno**. Lo que la interfaz no calcula, en §4. |

**Los criterios de aceptación de la fase** (roadmap §4, F1), que el diseño tiene
que poder cumplir, son:

1. Crear la casa, añadir personas, registrar un gasto y ver cuánto tiene que
   pagar cada persona **de punta a punta contra el backend real**.
2. El reparto de cada gasto **suma exactamente** su importe, y el total de cada
   persona es la suma de sus partes (**pruebas unitarias**).
3. El `personId` **no cambia** al cambiar el nombre ni se reutiliza, y su
   historial y sus importes se conservan.
4. El almacén guarda su versión; una versión desconocida **se rechaza sin
   escribir nada**; la prueba de migración está en verde.
5. **La interfaz no calcula importes**: todas las cifras salen de una llamada al
   backend.
6. **La app no hace ninguna petición de red.**

> El punto 5 es el que decide el diseño de las pantallas de importes: **la
> columna de dinero de «Este mes» y el total de cada persona son un dato
> pintado, no una suma de la columna** (§4). El punto 6 es el que decide que en
> F1 **no hay ninguna acción de red** en ninguna pantalla: no hay «sincronizar»,
> no hay «invitar», no hay «entrar con un archivo».


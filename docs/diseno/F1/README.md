# F1 · La casa y el reparto: cuánto paga cada persona

El índice del prototipo de la fase: qué pantallas hay, qué estados tiene cada
una, qué recorridos se pueden hacer y qué comando del backend llama cada
pantalla.

> **De dónde sale todo.** El estudio es `docs/diseno/F1/estudio.md` (F1.1): los
> textos, los estados, las decisiones de UX/UI y las dudas. Este README **no
> repite** nada de eso: lo enlaza. El UML es `docs/uml/F1/` (F1.3).

## Los ficheros

| Fichero | Qué es |
|---|---|
| `diseno.fig` | El diseño, con las tres páginas (`Mobile` 390, `Tablet` 768, `Desktop` 1440). |
| `flujos.json` | Los cinco recorridos de la fase, paso a paso, con la capa que se pulsa. |
| `prototipo/` | Lo que genera `/opt/ai/prototipo/navegable.mjs`: el HTML clicable y las capturas. **No se edita a mano.** |

**Para verlo:** `node /opt/ai/prototipo/navegable.mjs docs/diseno/F1/diseno.fig docs/diseno/F1/flujos.json docs/diseno/F1/prototipo` y abrir `docs/diseno/F1/prototipo/index.html`.

## Las pantallas

Las **24 filas** que F1 pinta (`estudio.md` §6.1) **más el diálogo de «Quitar
de la casa»** (que §2 y §8.2 mandan dibujar y que no tiene fila en el
inventario: duda **F1-D17**) **y las tres variantes «A partes iguales»** de las
pantallas que enseñan cómo se reparte la casa. Cada una es un marco
`Pantalla · <nombre>` en las tres páginas.

**La columna «Marco» es el nombre del marco del .fig**, no el nombre de la
pantalla del mapa: el mapa llama «Eliminar un gasto del catálogo» a **#26** y
«Mis casas (la pantalla con el selector de casa)» a **#20**, y aquí aparecen
como `Eliminar un gasto` y `Mis casas (con el selector)` para que se
distingan de `Gastos` y de `Mis casas` (**#12** y **#4**), que son las mismas
rutas con otro contenido. La **plantilla** y la **ruta** sí son las del mapa,
literal.

| Fila | Marco | Plantilla | Ruta | Comandos que llama en F1 |
|---|---|---|---|---|
| **#1** | `Sin casas` | P-B · App | `/casas` | `listar_casas` |
| **#2** | `Crear una casa` | P-D · Formulario | `/crear-casa` | `crear_casa` |
| **#3** | `Casa` | P-B · App | `/casa/:id` | `obtener_casa`, `listar_miembros`, `listar_gastos`, `reparto_del_mes` |
| **#4** | `Mis casas` | P-B · App | `/casas` | `listar_casas` |
| **#5** | `Miembros` | P-B · App | `/casa/:id/miembros` | `listar_miembros`, `obtener_casa` |
| **#6** | `Miembro` | P-C · Detalle | `/casa/:id/miembro/:userId` | `listar_miembros`, `obtener_casa`, `cambiar_participacion`, `quitar_miembro` |
| **#8** | `Editar la casa` | P-D · Formulario | `/casa/:id/editar` | `obtener_casa`, `listar_miembros`, `renombrar_casa` |
| **#9** | `Añadir a alguien` | P-D · Formulario | `/casa/:id/anadir` | `añadir_miembro` |
| **#11** | `Porcentajes` | P-D · Formulario | `/casa/:id/porcentajes` | `obtener_casa`, `listar_miembros`, `cambiar_porcentajes_casa` |
| **#12** | `Gastos` | P-B · App | `/casa/:id/gastos` | `listar_gastos` |
| **#13** | `Sin gastos` | P-B · App | `/casa/:id/gastos` | `listar_gastos` |
| **#14** | `Catálogo` | P-B · App | `/gastos` | `listar_gastos` |
| **#15** | `Nuevo gasto` | P-D · Formulario | `/casa/:id/gasto/nuevo` | `obtener_casa`, `listar_miembros`, `crear_gasto` |
| **#16** | `Nuevo gasto variable` | P-D · Formulario | `/casa/:id/gasto/nuevo` | `obtener_casa`, `listar_miembros`, `crear_gasto` |
| **#17** | `Nuevo gasto puntual` | P-D · Formulario | `/casa/:id/gasto/nuevo` | `obtener_casa`, `listar_miembros`, `crear_gasto` |
| **#18** | `Responsables del gasto` | P-D · Formulario | `/casa/:id/gasto/nuevo/reparto` | `listar_miembros`, `obtener_casa`, `crear_gasto` |
| **#19** | `Gasto` | P-C · Detalle | `/casa/:id/gasto/:expenseId` | `obtener_gasto`, `listar_cargos` |
| **#20** | `Mis casas (con el selector)` | P-B · App | `/casas` | `listar_casas` |
| **#21** | `Editar gasto` | P-D · Formulario | `/casa/:id/gasto/:expenseId/editar` | `obtener_gasto`, `listar_cargos`, `actualizar_gasto` |
| **#22** | `Dejar el gasto` | P-E · Diálogo | `/casa/:id/gasto/:expenseId` | `dejar_gasto` |
| **#23** | `Este mes` | P-B · App | `/pagos` | `reparto_del_mes` |
| **#26** | `Eliminar un gasto` | P-E · Diálogo | `/casa/:id/gasto/:expenseId` | `quitar_gasto` |
| **#27** | `Legal` | P-F · Lectura | `/legal/:doc` | — *(los textos son un fichero local)* |
| **#59** | `Cuenta` | P-B · App | `/cuenta` | — *(en F1 está vacía: la «capacidad ausente»)* |
| **—** *(F1-D17)* | `Quitar de la casa` | P-E · Diálogo | `/casa/:id/miembro/:userId` | `quitar_miembro` |

> La última fila **no tiene número**: el mapa no le da fila propia (es lo que
> dice la duda **F1-D17**). Se dibuja igualmente porque `estudio.md` §2 (T2) y
> `estudio.md` §8.2 mandan confirmar antes de quitar a alguien de la casa.

> **Tres filas más, que no son filas del mapa**: las **variantes `A partes
> iguales`** de **#11** (`Porcentajes · A partes iguales`), **#15** (`Nuevo
> gasto · A partes iguales`) y **#18** (`Responsables del gasto · A partes
> iguales`). No son pantallas nuevas: son las mismas con el reparto de la casa
> cuando esta **no tiene porcentajes** (`shares: null`). Los comandos que
> llama son los de su fila. El texto, «A partes iguales» (`estudio.md` §8.2,
> D-F1.16).

**Los cuatro comandos de F1 que la interfaz de F1 no llama** (van al UML de
F1.3; la interfaz los llamará cuando se pinte lo que los usa):
`cambiar_reparto_casa`, `cambiar_reparto_gasto`, `obtener_cargo` y
`actualizar_miembro`. El porqué, en `estudio.md` §6.1.

**`acciones_disponibles` no sale en la columna de arriba** porque no es el
comando de **una** pantalla: es el que dice si una acción de la casa se puede
hacer ahora y por qué (`estudio.md` §6.2). Lo leen las pantallas que tienen un
estado «deshabilitado» de dominio: **#6**, **#19**, **#21**, **#22** y **#26**.
Los botones de los formularios que se deshabilitan por **obligatoriedad** no
dependen de él: el motivo es el del formulario (`estudio.md` §8.3).

## Los estados

Cada estado es un marco con el sufijo en el nombre (`Pantalla · Casa ·
Cargando`), y está dibujado en **las tres páginas** (`Mobile`, `Tablet` y
`Desktop`), igual que las pantallas: los tres anchos son el mismo artefacto
(más abajo). Los estados de cada pantalla y por qué están o no están, en
`estudio.md` §6.1.

| Marco | Estados dibujados |
|---|---|
| `Sin casas` | Cargando · Error · Foco |
| `Mis casas` | Cargando · Error · Foco |
| `Mis casas (con el selector)` | Cargando · Error · Foco |
| `Crear una casa` | Cargando · Error · Deshabilitado · Foco |
| `Casa` | Vacío · Cargando · Error · Foco |
| `Miembros` | Vacío · Cargando · Error · Foco |
| `Miembro` | Cargando · Error · Deshabilitado · Foco |
| `Editar la casa` | Cargando · Error · Deshabilitado · Foco |
| `Añadir a alguien` | Cargando · Error · Deshabilitado · Foco |
| `Porcentajes` | Vacío · Cargando · Error · Foco |
| `Gastos` | Cargando · Error · Foco |
| `Sin gastos` | Cargando · Error · Foco |
| `Catálogo` | Cargando · Error · Foco |
| `Nuevo gasto` | Cargando · Error · Deshabilitado · Foco |
| `Nuevo gasto variable` | Cargando · Error · Deshabilitado · Foco |
| `Nuevo gasto puntual` | Cargando · Error · Deshabilitado · Foco |
| `Responsables del gasto` | Vacío · Cargando · Error · Deshabilitado · Foco |
| `Gasto` | Vacío *(las secciones «Responsables» y «Meses», no la pantalla)* · Cargando · Error · Deshabilitado · Foco |
| `Editar gasto` | Cargando · Error · Deshabilitado · Foco |
| `Dejar el gasto` | Cargando · Error · Deshabilitado · Foco |
| `Eliminar un gasto` | Cargando · Error · Deshabilitado · Foco |
| `Este mes` | Vacío · Cargando · Error · Foco |
| `Legal` | Foco |
| `Cuenta` | — (no tiene comando: no hay carga ni error) |
| `Quitar de la casa` | — (es un diálogo: solo se dibuja el diálogo, sin estados aparte) |
| `Porcentajes · A partes iguales` | — (la variante en que la casa reparte a partes iguales) |
| `Nuevo gasto · A partes iguales` | — (ídem) |
| `Responsables del gasto · A partes iguales` | — (ídem) |

**El estado vacío es un marco aparte** en las pantallas cuya lista **no**
llega vacía (el marco principal es el estado «normal»): `Casa`, `Miembros`,
`Porcentajes`, `Responsables del gasto` y `Este mes`. En las pantallas cuya
lista llega vacía, el marco principal **es** el estado vacío: `Sin casas` y
`Sin gastos` lo son.

**`Gasto · Vacío` no es el estado vacío de la pantalla #19.** La ficha de un
gasto **se llega con un gasto**: si no llega, es un `expense_not_found` del
backend, y eso es un error (`estudio.md` §6.1). Lo que ese marco pinta son las
**secciones vacías** de la ficha —«Responsables» y «Meses»— con su texto
(`estudio.md` §8.2, «Secciones vacías de «Gasto»»). Por eso el marco principal
de `Gasto` **sí** pinta el gasto (Luz), y su vacío son las secciones.

**El marco principal de `Gastos` (#12) pinta la lista** (Luz, IBI y Netflix);
su estado vacío es el de la pantalla **#13**, `Sin gastos`, que es la misma
ruta con la lista vacía (F1-D12).

**La pantalla «Cuenta» (#59) no tiene estado «Foco»**: su contenido no tiene
nada pulsable (`estudio.md` §6.1).

**Tres marcos más, que no son estados**: `Quitar de la casa` (el diálogo de
**#6**, la duda **F1-D17**), y las tres variantes `A partes iguales` de
`Porcentajes` (**#11**), `Nuevo gasto` (**#15**) y `Responsables del gasto`
(**#18**), que son las pantallas donde se enseña el reparto de la casa cuando
esta **no tiene porcentajes** (`shares: null`): «A partes iguales» (`estudio.md`
§8.2, D-F1.16).

**Los estados se dibujan en los tres anchos.** Los tres anchos son el mismo
artefacto (el mapa de diseño §8.2: «los tres anchos van en el mismo
artefacto»), y así es como los dibuja la referencia visual
(`design/opendesign/pantallas/*.html`: cada estado, en cada ancho). Por eso
las tres páginas tienen los mismos **113** marcos: las **25** pantallas (las
**24** del mapa y el diálogo de «Quitar de la casa»), sus **84** estados, el
marco de las **secciones vacías** de «Gasto» y las **3** variantes `A partes
iguales`.
El recuento, con una orden (`openpencil eval` sobre la página `Mobile`):

| Marco | Cuántos |
|---|---|
| Pantallas (una por fila del mapa, más el diálogo de «Quitar de la casa») | 25 |
| Estado «Cargando» | 22 |
| Estado «Error» | 22 |
| Estado «Foco» | 23 |
| Estado «Deshabilitado» | 12 |
| Estado «Vacío» | 5 |
| Secciones vacías de «Gasto» (no es un estado) | 1 |
| Variantes «A partes iguales» | 3 |
| **Total** | **113** |

> Los 25 de la primera fila son las **24** filas del mapa más el diálogo de
> «Quitar de la casa»; las **3** variantes van aparte porque no son filas del
> mapa. Los estados (22 + 22 + 23 + 12 + 5 = **84**) son de las 25: las tres
> variantes y el diálogo no tienen estados aparte. El marco de las secciones
> vacías de «Gasto» **no** es un estado: es la ficha de un gasto que existe,
> con sus dos secciones sin nada (`estudio.md` §6.1).

> El estado «Foco» son 23 y no 25: no lo tienen «Cuenta» (#59, su contenido no
> tiene nada pulsable, `estudio.md` §6.1) ni el diálogo de «Quitar de la casa»
> (se dibuja sin estados aparte). «Legal» (#27) sí lo tiene, en un marco aparte
> (`Legal · Foco`), que cuenta dentro de los 23.

> **Los doce «Deshabilitado»** son los de los formularios (#2, #8, #9, #15,
> #16, #17, #18 y #21), por **obligatoriedad** (el motivo es el del formulario,
> `estudio.md` §8.3), más los de **#6**, **#19**, **#22** y **#26**, que son de
> **dominio**: los da `acciones_disponibles` con su `motivo`, que es el
> `message` del comando si se llamara (`docs/mapa/arquitectura.md` §3.4, A-9).
> Es la duda **F1-D5**, cuya opción es «sí». En **#21** el marco que se dibuja
> es el de obligatoriedad (el del formulario): `estudio.md` §6.1 pide en esa
> misma celda «el botón, con el motivo de §8.3; y lo que diga
> `acciones_disponibles`», y las dos cosas no caben en un solo marco.

> **De los 25 marcos principales, 24 son filas del mapa y uno no.** Las **24**
> filas de `estudio.md` §6.1, más:
>
> - el **diálogo de «Quitar de la casa»**, que `estudio.md` §2 (T2) y
>   `estudio.md` §8.2 mandan dibujar y que **no tiene fila propia** en el
>   inventario del mapa: es justamente la duda **F1-D17**. Se dibuja como un
>   marco más (`Pantalla · Quitar de la casa`), con **un solo estado**: el
>   diálogo en sí. Sus textos son los de `estudio.md` §8.2.
> - las **tres variantes `A partes iguales`** de «Porcentajes» (**#11**),
>   «Nuevo gasto» (**#15**) y «Responsables del gasto» (**#18**): son el
>   reparto de la casa cuando **no tiene porcentajes** (`shares: null`), con el
>   texto «A partes iguales» (`estudio.md` §8.2, D-F1.16). No son estados del
>   mapa, sino **variantes del dato** que enseña la pantalla.

**Las cuatro filas de F1 que F1 no vuelve a dibujar.** El mapa da **28**
pantallas a F1 (`docs/mapa/pantallas.md` §4.1) y F1 dibuja **24**: las otras
**cuatro** son **#7** «Miembros (lo ve Carlos)», **#10** «Añadir: no existe»,
**#24** «Qué hacemos con este pago» y **#25** «Casa al día». Sus textos y sus
acciones son de otras fases, así que en F1 ni se redibujan ni se amplían: el
porqué de cada una está en `estudio.md` §6.4. Por eso **24 + 4 = 28**, y el
recuento de pantallas de F1 no baja.

Lo que cambia de un ancho a otro es **dónde** está cada cosa, no **qué** se ve:
el esqueleto y el aviso cubren la zona del contenido (no la barra lateral del
escritorio) y sus elementos se ajustan al ancho útil de la columna, que es de
680 px a partir de la tableta (el contenido no se estira: P2).

**El nombre de las capas es único dentro de la pantalla.** Es lo que necesita
`/opt/ai/prototipo/navegable.mjs`: busca la capa que se pulsa con
`findOne(x => x.name === capa)`, así que dos capas con el mismo nombre pondrían
la zona pulsable en el sitio equivocado. Por eso el botón del estado vacío se
llama `Botón · Estado vacío · Nuevo gasto` y el del flotante `Botón · Nuevo
gasto`.

**En el estado vacío, el título de la barra es el del vacío.** `Sin casas`
muestra «Aún no tienes casa» (`casas.vacio.titulo`) y `Sin gastos` muestra
«Aún no hay gastos» (`gastos.vacio.titulo`), no «Mis casas» ni «Gastos»: esos
dos se reservan para **con** la lista (`estudio.md` §8.2.1). Por eso, en esos
marcos, el título **no se repite** dentro del bloque del estado vacío.

**Los avisos de error llevan el literal del catálogo.** El `comun.error` («Algo
ha fallado. Vuelve a intentarlo.») va en **un solo texto**, y debajo el botón
`comun.reintentar` («Reintentar»). En los formularios, el error va **en el
campo** que lo provocó, con el `message` del backend literal (`estudio.md`
§6.1, D-F1.14).

**El doble anillo del foco son dos capas hermanas**, `Foco · Anillo exterior` y
`Foco · Anillo interior`, y van **en el marco de la pantalla**, no dentro de
la sub-capa del elemento: los marcos recortan su contenido, y un anillo que
se sale de su padre se pierde al guardar. Por eso los anillos van 4 px por
fuera del elemento con el foco y el marco de la pantalla siempre tiene sitio.
El de acento va por fuera y el blanco por dentro, como en la referencia visual
(`outline: 2px solid` con `outline-offset: 2px` más `box-shadow: 0 0 0 4px`).
El elemento con el foco de cada pantalla es el que dice el estudio
(`estudio.md` §6.1, la columna «Foco»).

**Una pantalla no tiene doble anillo**: `Cuenta` (#59), que está vacía y no
tiene nada pulsable.

**El anillo solo va en los marcos «· Foco».** Los marcos principales, los
«· Cargando», los «· Error» y los «· Deshabilitado» van **sin** anillo: en
ellos no hay ningún elemento con el foco (el esqueleto tapa el botón, el aviso
tapa la lista), así que un anillo ahí apuntaría a algo que no se pinta. Por eso
los **23** marcos «· Foco» son los únicos con anillo, y los otros **90** no
tienen ninguno.

**El chevron de las filas y de la barra es un texto** con el glifo `›`
(`Fila · <nombre> · Chevron`), no un dibujo: un solo nodo, sin rotaciones que
se calculen mal. En el `.fig` no queda ningún trazo vectorial de los que lo
formaban antes.

**La marca de la casilla marcada** (`Casilla · <nombre> · Marca`) es el glifo
`✓`, también un texto: el vector anterior dibujaba solo una diagonal y ya no
está. Las **iniciales** del avatar (`Avatar · <nombre> · Iniciales`) van
**centradas** dentro del círculo. **En el `.fig` no queda ninguna capa
oculta.**

**Un botón y su texto son dos capas hermanas**, y el texto va dentro del
botón: el botón es el rectángulo (el área pulsable, de 44 px de alto) y el
texto, un hermano suyo con el mismo nombre y ` · Texto` detrás. Cuando el
botón tiene que ser «pulsa», es **el rectángulo** el que se pulsa, no el
texto.

**Un detalle con dos líneas son dos capas**: `· Detalle` y
`· Detalle · Porcentajes`, la segunda debajo de la primera. Así, la fila de
reparto de «Nuevo gasto» (**#15**) y de «Responsables del gasto» (**#18**) dice
el modo («Por porcentajes») en una línea y los porcentajes de la casa
(«Ana 50 % · Bea 25 % · Carlos 25 %») en la otra.

**Cada marco es un estado, no una mezcla.** En «Responsables del gasto»
(**#18**) los estados son coherentes, y no se mezclan:

| Marco | Interruptor «Todos los que participan» | Las casillas | El botón |
|---|---|---|---|
| principal | **apagado** | Ana y Bea marcadas, Carlos no: **activas** | «Añadir gasto», **habilitado**, sin motivo |
| «· Deshabilitado» | **encendido** | las tres **apagadas** (gris): el campo no aplica; Ana y Bea con su marca en gris | «Añadir gasto», **deshabilitado** (gris), con el motivo «Elige quién se hace responsable» |
| «· Vacío» | — (no hay nadie) | — | «Añadir gasto», **deshabilitado**, con el motivo «Elige quién se hace responsable» |
| «· Cargando» | — (el esqueleto tapa el contenido) | — | «Añadir gasto», **ocupado**: `comun.cargando` («Cargando…») en gris |

**El marco principal de un formulario de crear es el formulario sin escribir,
con el botón habilitado** (como en la referencia visual, «nombre por poner»):
**#2**, **#9** y **#15–17**. Su marco «· Deshabilitado» es el mismo formulario
con el botón en gris y el motivo de obligatoriedad. En los formularios de
editar (**#8** y **#21**) el principal lleva los datos y el botón habilitado.

**El estado «Cargando» de los formularios y de los diálogos.** Las pantallas
que **solo escriben** (**#2** y **#9**) y los diálogos (**#22** y **#26**) no
piden datos: **no tienen esqueleto**, y su botón de acción se pinta
**ocupado**, con `comun.cargando` («Cargando…») en gris (`estudio.md` §6.1:
«el botón de acción ocupado»). Las que **sí los piden** (**#8**, **#11**,
**#15–17**, **#18** y **#21**) llevan un esqueleto **con la forma real del
formulario** —un bloque gris por cada bloque del contenido— y el mismo botón
ocupado. En las listas y en las fichas el esqueleto es el de lista (avatar,
dos líneas e importe).

**Los motivos de los estados «deshabilitados» de dominio.** En **#6**, **#19**,
**#22** y **#26** el motivo lo da `acciones_disponibles`, y es el `message` del
comando si se llamara (`docs/mapa/arquitectura.md` §3.4, A-9): «Esa persona no
es miembro de la casa» para `quitar_miembro`, y «Gasto no encontrado» para
`obtener_gasto`, `dejar_gasto` y `quitar_gasto`. Es la duda **F1-D5**, cuya
opción es «sí».

**Dónde va el error.** En un **formulario**, va **en el campo** que lo
provocó, con el borde en rojo y el `message` del backend **literal**
(D-F1.14): los textos son los del catálogo de errores del mapa
(`docs/mapa/arquitectura.md` §3.3), «El nombre no vale» (`invalid_name`) y
«Datos no válidos» (`validation`). En una **lista** o en un **diálogo**, va en
un aviso con `Reintentar` (`comun.reintentar`).

**El motivo de obligatoriedad y el error son cosas distintas.** El motivo
(`estudio.md` §8.3) va **junto al botón deshabilitado**, y solo se pinta en los
marcos en que el botón está deshabilitado: los «· Deshabilitado» de los
formularios y «Responsables del gasto · Vacío». En el principal, en «·
Cargando», en «· Error» y en «· Foco» **no** se pinta (`estudio.md` §6.2 lo ata
al botón deshabilitado). «Porcentajes» (**#11**) **no lleva** motivo en ningún
marco: su deshabilitado no viene del formulario (`estudio.md` §6.1: «la
interfaz **no** mira la suma»; F1-D21).

## Los recorridos

Los cinco de `estudio.md` §3, en `flujos.json`. El recorrido 6 y el 8 están
**recortados** a F1 (el código de persona es de F4; la aceptación de un gasto
también).

| # | Recorrido | Pantallas | Qué se ha recortado |
|---|---|---|---|
| 1 | Crear una casa | `Sin casas` → `Crear una casa` → `Casa` | — |
| 2 | Añadir a alguien | `Casa` → `Miembros` → `Editar la casa` → `Añadir a alguien` → `Miembros` | El campo del código de persona (F4). |
| 3 | Añadir un gasto | `Gastos` → `Nuevo gasto` → `Responsables del gasto` → `Gastos` | Las temporadas (F6) y la aceptación (F4). |
| 4 | Cambiar un gasto | `Gastos` → `Gasto` → `Editar gasto` → `Gasto` → `Dejar el gasto` → `Gasto` → `Eliminar un gasto` | El gasto pagado (F2). |
| 5 | Ver el reparto del mes | `Casa` → `Este mes` → `Casa` | — (es nuevo: no está en `recorridos.json` del diseño anterior). |

**Las capas que se pulsan.** El `pulsa` de cada paso es el nombre exacto de
la capa dentro del marco. El **último** paso de cada recorrido no lleva
`pulsa`: no lleva a ninguna parte (es el final del recorrido).

| Pantalla | La capa que se pulsa |
|---|---|
| `Sin casas` | `Botón · Crear una casa` |
| `Crear una casa` | `Botón · Crear la casa` |
| `Casa` | `Fila · Miembros` · `Fila · Este mes` |
| `Miembros` | `Botón · Editar la casa` (el lápiz de la barra) |
| `Editar la casa` | `Enlace · Añadir a alguien` |
| `Añadir a alguien` | `Botón · Añadir a la casa` |
| `Gastos` | `Botón · Nuevo gasto` (el «+» flotante) · `Fila · Luz` |
| `Nuevo gasto` | `Fila · Responsables y reparto` |
| `Responsables del gasto` | `Botón · Añadir gasto` |
| `Gasto` | `Botón · Editar` · `Botón · Dejar el gasto` · `Botón · Quitarlo` |
| `Editar gasto` | `Botón · Guardar` |
| `Dejar el gasto` | `Botón · Dejarlo` |
| `Este mes` | `Pestana · Inicio` (la pestaña que vuelve a la casa) |

**«Eliminar un gasto» no se pulsa en ningún recorrido**: es el **último** paso
del recorrido 4 («Cambiar un gasto»), el que cierra la acción de quitar. Su
botón es `Botón · Quitarlo`, y se llega a él desde la ficha «Gasto» con el
`Botón · Quitarlo` de la propia ficha (el paso 6).

**El «Quitarlo» de la ficha es la entrada al diálogo, no la acción
destructiva.** Por eso se dibuja como **botón de texto** (fondo transparente,
color de acento), no en `--danger`: la única acción destructiva en rojo sólido
de la ficha es «Dejar el gasto» (`gasto.dejar`), y la del diálogo **#26** es
«Quitarlo» (`docs/mapa/diseno.md` §5.5: «**solo** una acción destructiva»).
El mapa no da ninguna clave para este botón en la fila **#19**
(`docs/mapa/pantallas.md`, fila 19), así que el prototipo usa el literal de
`estudio.md` §8.2 para esa acción, **«Quitarlo»**, y lo apunta como la duda
**F1-D33**. La capa se llama como lo que pinta (`Botón · Quitarlo`), y el
botón de confirmación del diálogo **#26** se llama igual porque está en otro
marco. El diálogo **#26** tiene sus textos propios (**F1-D14**).

## Los tres anchos

Las tres páginas del `.fig` son **el mismo artefacto** en tres anchos
(`docs/mapa/diseno.md` §8.1): `Mobile` (390), `Tablet` (768) y `Desktop`
(1440). Lo que cambia entre ellos es **dónde** está cada cosa, **no qué** se
ve (P1: «diseña de móvil y sube»).

| Ancho | La navegación | La columna | El «+» flotante |
|---|---|---|---|
| **390** | Barra de pestañas abajo (64 px) | La columna ocupa los 390 px; dentro, el contenido va a **358 px** (x=16..374), con márgenes de 16 a cada lado | Abajo a la derecha, encima de las pestañas |
| **768** | Barra de pestañas abajo (64 px) | La columna de **720 px**, centrada (x=24..744, 24 px de margen); dentro, el contenido va a **680 px** (x=44..724), centrado | Abajo a la derecha, encima de las pestañas |
| **1440** | **Barra lateral** de 240 px a la izquierda, **debajo de la barra superior** (y=56), con las mismas cuatro etiquetas en el mismo orden (G-1) | La columna de **960 px**, centrada en el hueco que deja la barra lateral (x=360..1320); dentro, el contenido va a **680 px** (x=500..1180), porque el contenido no se estira (P2) | **Con la barra lateral**, arriba a la derecha (G-8) |

> **Una sola regla para los tres anchos: el contenido va centrado dentro de la
> columna.** En el móvil la columna son los 390 px enteros y el contenido deja
> 16 px a cada lado (`design/opendesign/pantallas/casa.html`: `.contenido
> { padding: var(--space-4) }`). En la tableta y en el escritorio el contenido
> se queda en **680 px** y se centra en la columna, porque «la columna se
> estira, el contenido no» (`docs/mapa/diseno.md` §8.2, P2).

> **El «+» del escritorio está DENTRO de la barra lateral** (x=168..224), y no
> es un error de maquetación: lo dice el mapa, `docs/mapa/diseno.md` §8.2,
> regla 3: «El «+» flotante **se va con ella** (arriba a la derecha), porque
> abajo a la derecha se solapa con el contenido». Es la duda **G-8** del
> estudio, dibujada con la opción que propone.

**La barra lateral va debajo de la barra superior**, como en la referencia
visual (`design/opendesign/pantallas/casa.html`: la cabecera es un `<header>`
anterior a la rejilla `cuerpo-escritorio`, que es la que lleva la barra
lateral). La barra superior ocupa los 1440 px de ancho, de y=0 a y=56; la
barra lateral, de x=0 a x=240 y de y=56 a y=844.

**Lo que no cambia.** La barra superior (56 px), la barra de acciones de los
formularios (72 px, **fija abajo en los tres anchos**: es la que se usa con el
pulgar) y el contenido: los mismos datos, los mismos textos y los mismos
botones. Lo que se estira es **el hueco**, no el texto.

**La barra de acciones ocupa la zona de contenido, nunca la de la barra
lateral.** En el escritorio (1440 px) ocupa la columna de 960 px (x=360), no los
1440 px de la página: si ocupara la página entera, sus botones quedarían **por
debajo de la barra lateral** de 240 px y no se verían ni se alcanzarían
(`docs/mapa/diseno.md` §5.4 y §8.2, regla 4).

**La barra de acciones usa la columna interior, y sus botones se anclan a
ella.** Una sola regla para los tres anchos y para todas las pantallas de
formulario:

| Ancho | La columna interior | El borde derecho del par de botones | El hueco entre los dos |
|---|---|---|---|
| **390** | x=16..374 (358 px) | **374** | 12 px |
| **768** | x=44..724 (680 px) | **724** | 12 px |
| **1440** | x=500..1180 (680 px) | **1180** | 24 px |

- El **motivo de obligatoriedad** (`Barra de acciones · Motivo`) ocupa
  **exactamente la columna interior**: mismo borde izquierdo y mismo ancho que
  los campos de arriba (16/358, 44/680 y 500/680).
- El **par de botones** («Cancelar» + el de la acción) se ancla a la **derecha**
  de esa misma columna: su borde derecho cae en 374, 724 y 1180, o sea, **el
  borde derecho de los campos de arriba**. Por eso los dos botones quedan
  alineados con el contenido, y no sueltos al final de una barra más ancha.

> **Por qué el par va a la derecha y no a la izquierda.** Con el contenido
> estirado, una barra con los botones pegados a la izquierda deja media
> pantalla vacía a su derecha (en la tableta, casi 500 px), y el formulario
> parece roto. Anclados a la columna interior, los botones quedan bajo el
> borde derecho de los campos, que es donde está la acción principal.

> **Una sola posición para todas las pantallas.** El estado «Vacío» de
> «Porcentajes» y de «Responsables del gasto» también lleva su barra de
> acciones con los botones en esa misma posición: la barra no «baila» entre
> estados de la misma pantalla (`docs/mapa/diseno.md` §5.1).

**El diálogo.** Móvil: casi a pantalla completa. Tableta: 420 px. Escritorio:
480 px, **centrado** (G-7). Los botones al pie, y una sola acción
destructiva, la que lleva `--danger` (`docs/mapa/pantallas.md` §3.3).

**El foco.** Es el **doble anillo** en todos los interactivos
(`--focus-ring-inner` + `--focus-ring-outer`), y cada pantalla con algo
pulsable tiene su estado «Foco».

**El botón «Volver» de la barra se pinta con su texto.** Es el literal
`comun.volver` («Volver»), que `estudio.md` §8.3 da como usado «en todas» y
§6.1 da como el elemento con el foco de **#27**. El botón es un marco
transparente de **61 × 44 px** (≥ 44 × 44: mapa de diseño §9) con el chevron
dentro (`Barra superior · Volver · Icono`) y su texto al lado
(`Barra superior · Volver · Texto`), y el título de la barra se desplaza a la
derecha para no solaparse.

**El área pulsable es de 44 × 44 px, también en los botones de texto.** Los
botones «Mes anterior» y «Mes siguiente» de «Este mes» (**#23**) llevan su texto
dentro de un botón transparente de 44 px de alto, con el texto donde estaba: lo
que se pulsa es el botón, no el texto suelto (`docs/mapa/diseno.md` §9: «área
pulsable ≥ 44 × 44 px, **también los iconos de fila**»).

**Las pestañas son zonas pulsables, y en el escritorio la barra lateral lleva
los mismos nombres.** Cada pestaña es un marco `Pestana · <nombre>` con el
icono y su texto dentro, y mide al menos 44 × 44 px. En el escritorio, donde
la barra lateral **sustituye** a la barra de pestañas («la barra lateral lleva
lo que llevaba la barra de pestañas, en vertical, con el mismo orden y las
mismas etiquetas», `docs/mapa/diseno.md` §8.2, regla 3), los cuatro ítems se
llaman igual (`Pestana · Inicio`, `Pestana · Gastos`, `Pestana · Pagos`,
`Pestana · Cuenta`): los tres anchos son el mismo artefacto, y así un recorrido
funciona en los tres.

**La pantalla «Legal» (#27) es la única cuyo marco no mide 844 px de alto.**
Es una P-F · Lectura con un **texto largo**: el marco crece hasta que el
documento entero cabe, como en la referencia visual
(`design/opendesign/pantallas/visor.html`, que calcula el alto del texto que
muestra). Mide 2293 px en el móvil y 1684 px en la tableta y el escritorio
(el texto cabe en menos líneas cuanto más ancho es el marco). El resto de
pantallas miden 844 px en los tres anchos. La razón es la regla 5 de
`docs/mapa/diseno.md` §8.2: «nada se desborda… **nunca se recorta**».

**El texto de «Legal» es el del fichero local, entero y tal cual.** Es
`legal/borradores/es/terminos.md`: el título «Términos de uso», la línea
«Última actualización: [[PENDIENTE: fecha de publicación]]» y sus **nueve**
apartados en el orden del fichero —con el párrafo de la edad y el apartado «El
servidor de sincronización» incluidos— (`estudio.md` §7). Las marcas
`[[PENDIENTE: …]]` del fichero se pintan **tal cual**, sin resolver: son
avisos del propio borrador, no textos de la app. El documento va dentro de una
tarjeta con 16 px de relleno, y el texto se mide al ancho útil de la columna
(326 px en el móvil, 648 px en la tableta y el escritorio).

## Las cifras y el reparto de la casa

**La casa reparte por porcentajes**: Ana 50 %, Bea 25 % y Carlos 25 %. Por eso
«Editar la casa» (**#8**), «Nuevo gasto» (**#15**) y «Responsables del gasto»
(**#18**) pintan la rama de **porcentajes** de `estudio.md` §8.2, y «Porcentajes»
(**#11**) enseña los tres contadores y el botón `porcentajes.porIgual`
(«Repartir por igual», el comando `cambiar_porcentajes_casa`), que
`estudio.md` §8.4 solo pinta cuando la casa **tiene** porcentajes.

**Las tres pantallas dicen los porcentajes, no solo el modo.** «Editar la casa»
(**#8**), «Nuevo gasto» (**#15**) y «Responsables del gasto» (**#18**) enseñan,
además del modo, los porcentajes de la casa («Ana 50 % · Bea 25 % · Carlos
25 %»), que es lo que devuelve `obtener_casa` (`estudio.md` §8.2). En **#15** la
fila dice «Todos los que participan · Por porcentajes» y, debajo, el detalle; en
**#18** la fila «Cómo se reparte» dice «Por porcentajes» y, debajo, el detalle.

**Las cifras del ejemplo.** Son las del mismo catálogo, repartidas con la regla
del resto mayor y los pesos 50 / 25 / 25 (`cdc-dinero`):

| Gasto | Importe | Ana (50 %) | Bea (25 %) | Carlos (25 %) |
|---|---|---|---|---|
| Luz | 82,30 € | 41,15 € | 20,58 € | 20,57 € |
| IBI | 50,00 € | 25,00 € | 12,50 € | 12,50 € |
| Netflix | 12,99 € | 6,49 € | 3,25 € | 3,25 € |
| **Total** | **145,29 €** | **72,64 €** | **36,33 €** | **36,32 €** |

**Las cifras cuadran** (`estudio.md` §4: si el total no cuadra con los
conceptos, es un bug del backend): el total de cada persona es la suma de sus
conceptos, y la suma de los tres es el total del catálogo. La cabecera de
«Casa» (**#3**) y la de «Este mes» (**#23**) pintan el mismo **145,29 €**, y
la fila «Este mes» de la casa, el mismo.

**La fila «Miembros» no dice cuántas personas hay.** `casas.personas.other`
(«{n} personas») no se pinta en F1: ningún comando de F1 devuelve ese número
(duda **F1-D22**). En su lugar, la fila enseña los nombres.

## Las dudas y la opción que se ha dibujado

Las dudas **no se deciden aquí**: las decide Gabriel. El prototipo se dibuja
**con la opción que propone el estudio**, y la duda queda anotada para quien
lo pruebe. La lista completa, con el qué bloquea y de dónde sale, está en
`estudio.md` §10.

### Las del mapa que estorban en F1

| # | Qué se ha dibujado |
|---|---|
| **G-1** | Las **mismas cuatro etiquetas** de las pestañas en la barra lateral del escritorio, en el mismo orden. |
| **G-2** | La columna de 960 px con el contenido sin estirar; los formularios a 720 px centrados dentro de ella. |
| **G-7** | El diálogo **centrado** en la pantalla, a 480 px. |
| **G-8** | El «+» se va con la barra lateral, arriba a la derecha. |
| **G-12** | El selector de casa vive en la barra superior; la fila **#20** es la pantalla de `/casas`. |
| **G-13** | En las listas y en las fichas, un esqueleto de lista (avatar, dos líneas e importe); en los formularios que piden datos, un esqueleto con la forma real del formulario; en las pantallas que solo escriben y en los diálogos, sin esqueleto y con el botón ocupado. |
| **G-14** | El diálogo en el móvil, **casi a pantalla completa**, con los botones al pie. |

### Las de esta fase

| # | Qué se ha dibujado |
|---|---|
| **F1-D1** | La cabecera de la casa dice **«Previsto»** y la cifra; su vacío es «Aún no hay nada previsto este mes.». |
| **F1-D2** | La pestaña «Cuenta» **se ve y está vacía**, sin enlaces. |
| **F1-D3** | El reparto **solo se pinta en «Pagos»**; la ficha del miembro no lo recalcula. |
| **F1-D4** | **Ni la fila «Reparto» de la casa ni el selector de modo** de «Editar la casa»: en F1 solo hay un modo. En «Editar la casa» se pinta la fila «Porcentajes». |
| **F1-D5** | **Sí** a `acciones_disponibles`: se dibuja el estado «deshabilitado» de dominio de las **cuatro** pantallas que lo tienen (#6, #19, #22 y #26), con el motivo que da el backend (el `message` del comando si se llamara). En los formularios el motivo es el de `estudio.md` §8.3 (obligatoriedad), y el marco «· Deshabilitado» de **#21** es ese. |
| **F1-D6** | Los mensajes de error de los formularios son los de `estudio.md` §8.3. |
| **F1-D7** | Un slug por fila: `Sin casas`, `Mis casas` y `Mis casas` (con el selector), con el mismo vacío y la misma carga. |
| **F1-D8** | El filtro de tipo **se dibuja** en el catálogo. |
| **F1-D9** | El mes es un **selector de mes**, el mismo control que «Desde». |
| **F1-D10** | El reparto se explica **en el formulario**, con la fila de la casa. |
| **F1-D11** | El título de la pantalla es «Este mes»; la pestaña sigue diciendo «Pagos». |
| **F1-D12** | **#14 y #12 son la misma pantalla**, con las mismas cuatro tarjetas y el mismo filtro. |
| **F1-D13** | El vacío de `/casas` es «Crea una casa para apuntar los gastos y repartirlos.». |
| **F1-D14** | El diálogo de **#26** tiene **textos propios** («¿Quitar «{nombre}» del catálogo?», «Quitarlo»), no los de «Dejar». |
| **F1-D15** | La casa nace **sin miembros**: los vacíos de «Miembros», «Porcentajes» y «Responsables» son alcanzables. |
| **F1-D16** | **#25 «Casa al día» no se dibuja** en F1 (su texto es de F2). |
| **F1-D17** | El diálogo de «Quitar de la casa» **se dibuja** como diálogo P-E sobre la ficha del miembro, en el marco `Pantalla · Quitar de la casa`, con los textos de `estudio.md` §8.2 («¿Quitar de la casa?», «{nombre} sale de la casa. Su historial y sus importes se conservan.») y el botón `miembro.quitar` con `--danger`. |
| **F1-D18** | La respuesta de `reparto_del_mes` es la **simple**: `total` y `conceptos` por persona. La cabecera de «Este mes» tiene **una sola cifra**. |
| **F1-D19** | El tipo `assigned` **no aparece** en el catálogo de tipos. |
| **F1-D20** | El título de la barra de **#27** es «Legal». |
| **F1-D21** | En «Porcentajes» **cada contador se escribe y se envía tal cual**: sin reparto de la diferencia, sin suma y sin el 34 · 33 · 33. Cuando la casa **no tiene porcentajes** (`shares: null`), los contadores quedan vacíos, el botón «Repartir por igual» no se pinta y las tres pantallas que enseñan el reparto de la casa («Porcentajes» **#11**, «Nuevo gasto» **#15** y «Responsables del gasto» **#18**) lo dicen con «A partes iguales», en el marco `… · A partes iguales`. |
| **F1-D22** | La lista de casas **no enseña** cuántas personas hay en cada una. |
| **F1-D23** | «Cuenta» vacía y sin enlaces: **#27 se dibuja pero nada enlaza con ella** en F1. |
| **F1-D24** | El botón de guardar de los formularios de edición es **«Guardar»**. |
| **F1-D25** | La ficha de la persona **no tiene campo de nombre ni botón de guardar**. |
| **F1-D26** | No se inventa ningún suceso nuevo: en F1 `actualizar_miembro` no cambia nada. |
| **F1-D27** | No afecta al prototipo (es del almacén y del UML). |
| **F1-D28** | No afecta al prototipo (es del backend). |
| **F1-D29** | «Todos» o las casillas elegidas: el prototipo no **calcula** el modo, solo lo pinta. |
| **F1-D30** | El importe se escribe como texto; el backend lo parsea. El prototipo no convierte. |
| **F1-D31** | No afecta al prototipo. |
| **F1-D32** | El botón «Mes siguiente» **se pinta**: el periodo lo elige la persona. |
| **F1-D33** | El botón que abre el diálogo de **#26** desde la ficha **#19** es un **botón de texto** (fondo transparente, color de acento) con el literal de `estudio.md` §8.2 para esa acción, **«Quitarlo»**; su capa se llama `Botón · Quitarlo`, como lo que pinta. El mapa no da ninguna clave para él en la fila **#19** (`docs/mapa/pantallas.md`, fila 19: solo `gasto.editar`, `gasto.dejar`, `gasto.seccion.responsables` y `gasto.seccion.meses`), y ningún literal se inventa (`estudio.md` §11). Si el mapa quiere una clave propia para ese botón, es un cambio del mapa. |
| **F1-D34** | En la lista de **«Miembros» (#5)** las tres filas llevan `miembro.participa` («Participa en los gastos»), que sí es del catálogo: los datos de ejemplo son coherentes con los porcentajes de la casa (`estudio.md` §8.2, «Ana 50 % · Bea 25 % · Carlos 25 %») y con el reparto del mes. El catálogo **no** tiene ningún literal para el estado «no participa» («No participa en los gastos» no existe en `app/src/i18n/es.ts` ni en `estudio.md` §8.2), así que **no se dibuja ninguna fila sin participar**: si el mapa quiere una clave para ese estado, es un cambio del mapa. |

## Lo que este prototipo **no** hace

- **No calcula nada.** Ni un importe, ni una suma de porcentajes, ni un
  reparto: todo lo que aparece es un dato pintado. Es lo que exige el
  criterio de aceptación 5 de la fase.
- **No hay red.** Ninguna pantalla hace una petición de red.
- **No hay pagos, ni bote, ni saldos, ni cuota, ni roles, ni código de
  persona, ni aceptación de gastos, ni temporadas, ni precio sugerido.** Son
  de otras fases; el porqué, en `estudio.md` §9.
- **Los textos de los errores** son los de `estudio.md` §8.3 y §8.2: los que
  vienen del backend son literales.
- **No inventa ningún literal.** Todos los textos que se ven son del catálogo
  (`app/src/i18n/es.ts`), de `estudio.md` §8.2/§8.3/§8.4, del fichero local
  `legal/borradores/es/terminos.md` o del catálogo de errores del mapa
  (`docs/mapa/arquitectura.md` §3.3). El hueco que queda (el botón de la ficha
  **#19**) es la duda **F1-D33**: mientras tanto se usa el literal que ya
  existe, y se avisa de que el mapa tiene que decidir. La duda **F1-D34** (el
  estado «no participa» de la lista **#5**) no se dibuja: el ejemplo tiene a
  las tres personas participando.

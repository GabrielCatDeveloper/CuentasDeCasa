---
id: D13
titulo: Épica · Prototipo: la pasada de UX (diálogos sobre su pantalla, un solo control para elegir, botones que dicen lo que hacen, rojo solo para el peligro y el inicio de la casa)
estado: hecha
quien: m3
depende: UI2
intentos: 0
reintentos: 2
criterio: bash ~/.local/share/catdev-bucle/tools/cola.sh hijas D13
---

# Épica D13 · La pasada de UX del prototipo

El principal ha recorrido las 96 pantallas del prototipo con la skill `cdc-ux` (14/12/2026). La
estructura es buena (capas, componentes, estados, textos), pero hay fallos de UX que se repiten y
que la app está copiando. Esta épica los arregla **en el prototipo**; después, la épica UIX lleva
los cambios a la app.

**Todas las subtareas llevan `modelo: m4`** (las hace MiniMax‑M4) y su informe incluye la pasada
de `cdc-ux` de las pantallas que tocan, mirando sus imágenes.

## Reglas comunes

- Lo de siempre (`design/opendesign/README.md`, `cdc-prototipo`): solo instancias de componentes, nada
  redibujado en las pantallas; si falta un componente o una variante, se añade a
  `20-componentes.js` (o la ventana a `30-ventanas.js`) en la **primera** subtarea que lo necesita.
- **Los textos nuevos son los de esta épica, letra por letra.** Ningún otro texto cambia. Si una
  pantalla pide un texto que no está aquí, va a `tasks/D13-notas.md`.
- Ninguna pantalla cambia de nombre ni desaparece: `flujos.json` no se toca y
  `python3 design/opendesign/scripts/navegacion.py --estricto` tiene que seguir pasando.
- El criterio de cada subtarea: `make diseno && make diseno-lint`, más un `openpencil eval` que
  mida lo que cambia (ejecútalo contra el `ui.fig` de antes: tiene que fallar). La última añade
  `python3 design/opendesign/scripts/navegacion.py --estricto`.
- Gente del ejemplo, como hasta ahora: Ana (admin y tesorera), Bea (editora), Carlos (miembro).

## 1 · Un solo control para elegir entre pocas opciones

Hoy, para elegir entre 2–4 opciones, las pantallas usan el `Selector` en `Estado=Abierto`, que
pinta **a la vez** la cabecera de un desplegable («Fijo ⌃») y las opciones debajo. Se ve como dos
controles para lo mismo, y en «Gastos» la cuarta opción («Puntuales») salta a otra línea.

- **Componente nuevo `Control segmentado`** (en `20-componentes.js`): una fila de 2 a 4 segmentos
  de igual ancho que ocupa todo el ancho del formulario, con un único seleccionado (fondo
  `bg/raised`, texto `text/primary` en semibold) y los demás con `text/secondary`; alto 44; cada
  segmento con nombre de capa `Opción · <texto>`. Variantes `Opciones=2|3|4`. Los textos nunca
  saltan de línea.
- Se cambia el `Selector` abierto por el `Control segmentado` (con las mismas opciones y la misma
  elegida) en: `Gastos` (Todos · Fijos · Variables · Puntuales), `Nuevo gasto`, `Nuevo gasto
  variable`, `Nuevo gasto puntual`, `Gasto variable por temporadas` (Fijo · Variable · Puntual),
  `Añadir a alguien`, `Añadir: no existe`, `Invitar con un código` (Miembro · Editor · Admin),
  `Apuntar una deuda`, `Apuntar una deuda (lo ve Bea)` (Me deben · Debo), `¿De dónde ha salido el
  dinero?`, `Pagado entre varios`, `Pagar desde el bote sin ser tesorero` (Del bote · De alguien).
  Usa los nombres de pantalla que haya en el `.fig` (`openpencil find`).
- El `Selector` se queda para las listas largas («¿Cada cuánto?», el rol en `Miembro`), siempre
  cerrado en las pantallas.

## 2 · Los diálogos, sobre su pantalla

Los diálogos (`Aplazar el pago`, `Eliminar el pago`, `Dejar el gasto`, `Rechazar el gasto`,
`Salir de la casa`, `No puedes salir`, `No puedes salir con saldo`, `No puedes dejar de ser
admin`, `No se puede borrar el contacto`) se ven flotando sobre una pantalla en blanco: no se sabe
de dónde salen.

- `Diálogo · Confirmar` (en `30-ventanas.js`) pasa a llevar detrás una instancia de `Ventana ·
  App` cubierta por un **velo**: un rectángulo a pantalla completa con un token nuevo
  `overlay/scrim` (negro al 48 % en claro y al 64 % en oscuro, en `10-tokens.js`). El diálogo va
  encima, centrado, como ahora.
- El velo no lleva texto ni se puede pulsar (capa `Velo`).

## 3 · El botón dice lo que hace

Casi todos los formularios acaban en «Guardar». En una pantalla de **editar** está bien; en una
que **hace algo**, el botón dice qué hace (el mismo verbo que el botón que la abrió). Cambia el
texto del botón primario de la barra de acciones del formulario, y nada más:

| Pantallas | Botón |
| --- | --- |
| `Marcar como pagado`, `¿De dónde ha salido el dinero?`, `Pagado entre varios`, `Pagar desde el bote sin ser tesorero` | `Marcar como pagado` |
| `Nuevo gasto`, `Nuevo gasto variable`, `Nuevo gasto puntual`, `Gasto variable por temporadas` | `Añadir gasto` |
| `Poner dinero` | `Poner dinero` |
| `Añadir a alguien`, `Añadir: no existe` | `Añadir a la casa` |
| `Entrar con un código`, `Código no válido` | `Entrar en la casa` |
| `Crear una casa` | `Crear la casa` |
| `Apuntar una deuda`, `Apuntar una deuda (lo ve Bea)` | `Apuntar la deuda` |
| `Apuntar una devolución`, `Devolución demasiado grande` | `Apuntar la devolución` |
| `Devolver lo que sobra` | `Devolver` |
| `Apartar dinero` | `Apartar` |
| `Usar en una emergencia` | `Usar la reserva` |
| `Nuevo contacto` | `Añadir contacto` |

Las de editar (`Editar gasto`, `Corregir el nombre`, `Editar la casa`, `Porcentajes`,
`Responsables del gasto`, `Lo que me sobre`, `Plan de pagos`, `Cambiar la contraseña`) se quedan
con «Guardar».

## 4 · Los formularios, sin la barra de pestañas

Un formulario es una tarea: se acaba o se cancela. `Ventana · Formulario` deja de enseñar la barra
de pestañas de abajo; la barra de acciones (Cancelar + el primario) baja hasta el borde inferior,
con el margen de abajo de la ventana. La flecha de volver de arriba se queda.

## 5 · El rojo, solo para el error y lo que no tiene vuelta atrás

- **Variante nueva de `Botón`: `Tipo=Peligro secundario`**: fondo transparente, borde y texto
  `danger`, con los mismos estados que los demás. Es para «decir que no», que no destruye nada.
- Pasan a `Peligro secundario`: «Rechazar» (`Aportación por confirmar`, `Corrección por
  aprobar`, `Deuda por aceptar`, `Te toca aceptar`, y el pequeño de `Mis deudas`
  —si `Botón pequeño` no tiene esa variante, se le añade igual—), «No lo he recibido»
  (`Devolución por confirmar`), «Dejar de avisarme» (`Telegram enlazado`) y «Quitar de la casa»
  (`Miembro`, que además va al final, separado de lo demás por 24).
- Los avisos que solo informan (`No puedes salir con saldo`, `No puedes dejar de ser admin`, `No
  se puede borrar el contacto`) llevan su único botón «Entendido» como **Primario**. `No puedes
  salir` igual: un solo botón «Entendido», Primario (hoy tiene «Cancelar» y «Confirmar», y no hay
  nada que confirmar).
- Siguen en `Peligro` (rojo lleno) los que destruyen: «Este y los siguientes», «Dejarlo»,
  «Confirmar» de `Rechazar el gasto` y de `Salir de la casa`.
- Los importes que **no** son un error van en `text/primary`: el de «Aún tienes que poner en el
  bote» (`Casa`, `Casa con plan de pagos`) y el de «Debes» en `Mis deudas`. El verde de lo que
  está a favor se queda (lleva su `+`).

## 6 · El inicio de la casa responde «¿qué me toca?»

En `Casa`, `Casa con plan de pagos`, `Casa con saldos` y `Casa al día`:

- La tarjeta de arriba lleva, cuando hay algo por poner, un botón Primario **«Poner dinero»**
  debajo del importe (y de los plazos, en la del plan de pagos). En `Casa al día`, no.
- Se quita la fila **«Gastos»**: ya está en la pestaña de abajo.
- Debajo de la tarjeta, una fila nueva **«Este mes»** con el detalle **«Falta por pagar 142,49 €
  de 172,49 €»** (los números de `Este mes`) y su flecha; en `Casa al día`, el detalle es
  **«Todo pagado»**.
- El resto de filas (Saldos, Reservas del bote, Miembros, Reparto) se queda en su orden.

## 7 · Listas que se leen de un vistazo

- `Este mes`: las filas de «Por pagar» pierden el distintivo «Previsto» (la sección ya lo dice) y
  llevan la flecha de que se pueden tocar; el «Aplazado de noviembre» se queda. Las de «Pagado» y
  «No se paga», como están.
- **«Tú»**: en las listas de personas, la fila de quien mira lleva la etiqueta «Tú» (como ya hace
  `Responsables del gasto`): Carlos en `Saldos` y `Ha sobrado` (es su saldo el de arriba), Ana en
  `Miembros` y Carlos en `Miembros (lo ve Carlos)`.

## 8 · La cabecera de la cuenta personal

`Mis deudas` y `Sin deudas` son de la cuenta personal, no de una casa: su cabecera es el título
**«Mis deudas»**, sin el selector de casa. La pestaña marcada sigue siendo «Cuenta».

## 9 · Los iconos que están de relleno

El icono de barras (el de la pestaña «Gastos») sale donde no es un gasto. Cambia:

- `Sin casas`: el icono de la casa (el de la pestaña «Inicio»).
- `Invitación no válida`: el icono de aviso que ya usan los errores.
- `Sin deudas`: hoy sale una cruz que parece una lápida; pon el icono de hecho (✓) de los
  distintivos.
- `Saldo de una persona`: las filas «Bote» llevan un icono de bote (nuevo en D2 si no existe, del
  mismo trazo y tamaño que los demás) y las de gastos, sin icono.

## 10 · Formularios con aire

- `Registro` y `Registro con errores`: 16 entre un campo (con su ayuda o su error) y la etiqueta
  del siguiente; 4 entre la etiqueta, el campo y su ayuda; el título «Crear una cuenta» con 16 por
  encima dentro de la tarjeta.
- El campo «¿Cuánto cobras al mes, más o menos?» de `Registro` sale **vacío** (no «0,00 €»).
- En todos los `Campo de importe`, el valor escrito va en `text/primary` (hoy parece un texto de
  ejemplo en gris); el gris queda para cuando está vacío.

## Cómo partir

1. Componentes y tokens: `Control segmentado`, `Botón` `Peligro secundario` (y el pequeño),
   `overlay/scrim`, el icono del bote, el valor del `Campo de importe` en `text/primary`.
2. Las ventanas: el velo del diálogo (2) y el formulario sin pestañas (4).
3. El control segmentado en sus pantallas (1).
4. Los botones (3) y el rojo (5).
5. El inicio de la casa (6) y las listas (7).
6. La cabecera de las deudas y los iconos (8, 9) y el registro (10); añade `vistas.py --estricto` al
   criterio y deja en `tasks/D13-notas.md` lo que la pasada de `cdc-ux` haya visto y no esté en
   esta épica (no lo arregles: lo decide el principal).

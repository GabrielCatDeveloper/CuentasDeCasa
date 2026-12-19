---
id: UIX
titulo: Épica · La app al día con la pasada de UX del prototipo (D13) - control segmentado, diálogos con velo, botones que dicen lo que hacen, formularios sin pestañas, rojo solo para el peligro y el inicio de la casa
estado: hecha
quien: m3
depende: D13
intentos: 0
reintentos: 2
criterio: bash ~/.local/share/catdev-bucle/tools/cola.sh hijas UIX
---

# Épica UIX · La app al día con la pasada de UX

D13 ha cambiado el prototipo (lee la épica `tasks/D13-pasada-de-ux-del-prototipo.md` y sus notas,
y mira las imágenes nuevas de `design/opendesign/referencia/`). Las pantallas que la app ya tiene
(UI1 y UI2: acceso, casas, miembros, gastos, nuevo gasto, responsables, porcentajes, el mes…) se
hicieron con el prototipo de antes. Esta épica las pone al día. Las de UI3 en adelante ya saldrán
del prototipo nuevo.

Manda `tasks/UI-diseno.md` (stack, dónde va cada cosa, textos, estados, comprobaciones) y la
skill `cdc-ux`.

## Lo que cambia

1. **Componentes** (`app/src/ui/componentes.tsx` y su CSS): `ControlSegmentado` (un grupo de
   radios accesible: `role="radiogroup"`, flechas para moverse, un único `tabindex=0`), la
   variante de botón `peligro-secundario`, el velo de los diálogos (`overlay/scrim` como variable
   CSS en claro y oscuro; el diálogo nativo `<dialog>` con `::backdrop`) y el valor del campo de
   importe en el color del texto principal.
2. **El control segmentado** en lugar del selector abierto, en las pantallas que ya existen y lo
   usan (filtro de «Gastos», tipo de «Nuevo gasto», rol de «Añadir a alguien», origen del dinero
   del pago).
3. **Formularios sin la barra de pestañas**: la vista de formulario no pinta la navegación de
   abajo; sus acciones quedan abajo del todo.
4. **Los botones y el rojo**: los textos de los botones primarios que cambió D13 (salen del
   prototipo, a `es.ts`; las claves viejas que queden sin uso se borran de `es.ts`, `ca.ts` y
   `en.ts`), «Rechazar» y los demás en `peligro-secundario`, los avisos que solo informan con
   «Entendido» primario, y los importes que no son error en el color normal.
5. **El inicio de la casa**: el botón «Poner dinero» en la tarjeta (lleva a la pantalla de poner
   dinero si ya existe; si no, el botón no sale todavía y se apunta en las notas), sin la fila
   «Gastos», con la fila «Este mes» y su detalle (de los mismos datos que la pantalla del mes).
6. **«Tú»** en las listas de personas que ya existen (miembros, responsables).
7. **El registro**: el espaciado de D13 y el campo de lo que cobras vacío.
8. **Textos que crecen sin romper nada.** Lo decide el principal (14/12/2026). Más adelante habrá
   ajustes de accesibilidad: el tamaño de letra de cada parte, más contraste…, y **ningún ajuste
   visual puede romper la app**. Hoy los tamaños de letra van en `px` fijos. Esto prepara la base,
   **sin cambiar cómo se ve hoy** (a escala 1, el mismo tamaño en píxeles):
   - **Tokens de texto** en `tokens.css`, en `rem`: `--text-xs`, `--text-sm`, `--text-md`,
     `--text-lg`, `--text-xl` y `--text-2xl`, con los tamaños de hoy (12, 14, 16, 18, 24 y 32 px).
   - **Escalas por parte**, multiplicadas en el token: `--escala-texto` (todo), `--escala-titulos`,
     `--escala-importes` y `--escala-cuerpo`. Todas valen 1. Por ejemplo,
     `--titulo-size: calc(var(--text-xl) * var(--escala-titulos))`.
     **Aún no hay pantalla para cambiarlas.**
   - **Todo `font-size` sale de un token.** Un test (`app/scripts/` o e2e) falla si hay un
     `font-size` en `px` fuera de `tokens.css`.
   - **Nada con texto tiene alto fijo**: `min-height` en vez de `height`, y nada de
     `overflow: hidden` que corte texto. Los iconos sí pueden tener tamaño fijo, o en `em` para
     crecer con su texto.
   - **e2e de estrés** (`app/e2e/estres-visual.spec.ts`), que recorre las pantallas que ya existen:
     - con la letra del sistema al **200 %** (`html { font-size: 200% }`);
     - con cada escala a **1,5**;
     - a **320 px** de ancho;
     - en claro y en oscuro.

     En cada caso comprueba que **no hay desplazamiento horizontal**
     (`scrollWidth <= clientWidth` del documento), que **ningún texto queda cortado** (ningún
     elemento con texto y `overflow` distinto de `visible` tiene `scrollHeight > clientHeight`) y
     que los botones siguen visibles y se pueden pulsar.

9. **La app es usable siempre.** Lo decide el principal (14/12/2026), a petición de la persona
   responsable: «si un cambio hace que no pueda entrar en un menú o acabar de leer algo, sería un
   problema». Nunca puede haber una pantalla a la que no se llega, un texto que no se termina de
   leer, un botón tapado ni un callejón sin salida.
   - **Una red de seguridad** (error boundary de React):
     - una alrededor de **cada pantalla** y otra alrededor de **toda la app**;
     - si algo falla al pintar, no se queda en blanco: sale un aviso con salida;
     - el error se apunta en la consola.

     Textos:
     - es: `Algo ha fallado al mostrar esta pantalla. Tus datos están bien.` y el botón
       `Volver al inicio`;
     - ca: `Alguna cosa ha fallat en mostrar aquesta pantalla. Les teves dades estan bé.` y
       `Tornar a l'inici`;
     - en: `Something went wrong showing this screen. Your data is safe.` y `Back to home`.

     Si falla el inicio mismo, el botón es `Recargar` (ca `Tornar a carregar`, en `Reload`).
   - **Todo se puede leer hasta el final**: las pantallas y los diálogos se desplazan cuando no
     caben. El pie fijo (los botones del formulario) y la barra de pestañas **reservan su sitio**:
     nunca tapan el final del contenido. Los diálogos tienen un alto máximo con desplazamiento por
     dentro, y sus botones siempre a la vista.
   - **Siempre hay salida**: cada pantalla que no es de primer nivel tiene «atrás». Cada diálogo
     se cierra con su botón y con Escape. Ningún estado de carga se queda para siempre: a los
     15 s sale un aviso con «Reintentar».
   - **El e2e de alcance** (`app/e2e/alcance.spec.ts`):
     - **Condiciones**: las mismas que el de estrés (punto 8) y, además, **640×360 en horizontal**.
     - **Cómo llega**: desde el inicio, **solo pulsando** (sin ir a una URL), llega a **cada
       pantalla** que existe y a **cada diálogo**.
     - **Qué comprueba en cada uno**:
       - que se puede desplazar hasta su **último elemento**;
       - que su acción principal **se puede pulsar de verdad**: `elementFromPoint` en su centro es
         el propio botón, no un pie ni una barra que lo tape;
       - que con el **teclado** (Tab) se llega a todos sus controles;
       - que se puede volver.

     La lista de pantallas sale de `rutas.tsx`: **una pantalla nueva sin recorrido hace fallar el
     test**.
   - Un e2e que fuerza un error al pintar una pantalla: sale el aviso y «Volver al inicio»
     funciona.

Cada cambio, con su prueba en `app/e2e` (el recorrido que ya pasa por esa pantalla comprueba el
texto nuevo del botón, que no hay barra de pestañas en un formulario y que el control segmentado
se maneja con flechas). axe sin fallos en claro y oscuro, en los tres idiomas.

## Cómo partir

1. Los componentes (1). 2. El control segmentado en sus pantallas (2). 3. Formularios sin
pestañas (3). 4. Botones y rojo (4). 5. El inicio de la casa, «Tú» y el registro (5, 6, 7).
6. Textos que crecen: tokens y escalas, todo `font-size` desde un token, sin altos fijos con texto (8).
7. El e2e de estrés visual (8), arreglando lo que falle.
8. La red de seguridad, leer hasta el final, salida siempre y la espera de 15 s (9).
9. El e2e de alcance (9), arreglando lo que falle.
10. `app/README.md` al día (las escalas, el test de estrés y el de alcance).

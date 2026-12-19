# Diseño · La interfaz de CuentasDeCasa (épicas UI2–UI7)

Lo decide el principal (13/12/2026; **plano en OpenDesign desde el 19/12/2026**). Las épicas UI2–UI7
lo siguen. Si algo de aquí no cuadra o falta, va a las notas de la épica (`tasks/UIx-notas.md`);
**no se improvisa**. UI1 ya está hecha: es el modelo (`app/src/pantallas/*.tsx`, `app/README.md`).

## La pila y dónde va cada cosa

- `app/`: Vite + React 19 + TypeScript, sin más dependencias que las que hay. **No se añaden
  paquetes** salvo que la épica lo diga con su nombre y su versión.
- `app/src/sesion.tsx`: el estado del dispositivo y el `LocalClient` del núcleo (`useSesion()`).
  Las pantallas **solo** hablan con el núcleo a través de él. La API está en `core/README.md`
  (secciones «El cliente local») y en `core/src/local/client.ts`.
- `app/src/ui/componentes.tsx`: los componentes del prototipo (`Boton`, `Campo`, `Fila`, `Aviso`,
  `Segmentos`, `Interruptor`, `Dialogo`, `Ventana`, `VentanaFormulario`, `BarraConVolver`,
  `BarraPrincipal`…). Un componente del prototipo que falte se añade **aquí**, con el mismo nombre y
  las mismas variantes que en `design/opendesign/components.html`, y su CSS en
  `app/src/estilos/componentes.css` con los tokens de `tokens.css` (nunca colores sueltos).
- `app/src/pantallas/<grupo>.tsx`: las pantallas, agrupadas como en el prototipo (una o varias por
  fichero; un fichero no pasa de ~400 líneas).
- `app/src/rutas.tsx` y `Dentro()` en `app/src/App.tsx`: las rutas, por el hash
  (`#/casa/<id>/gastos`). Cada pantalla nueva, su ruta.
- `app/src/reparto/`, y otras carpetas de lógica pura: cálculos de la interfaz que no son del núcleo,
  con sus tests `*_test.ts` (Deno, `make app-test`), como `porcentajes.ts`.

## El plano: OpenDesign

**Decisión del principal (19/12/2026):** el diseño de las pantallas pasa a **OpenDesign**.

- **Proyecto**: `cuentas-de-casa-cff0` (OpenDesign, en local). **Design system**:
  `user:cuentas-de-casa`, con la marca en `design/opendesign/DESIGN.md` y los tokens en
  `design/opendesign/tokens.css` (los mismos nombres y valores que los de
  `app/src/estilos/tokens.css`).
- **Cada pantalla** es un artefacto `<slug>.html` en la raíz del proyecto de OpenDesign, con sus
  cuatro estados, sus tokens y sus textos literales. El prototipo se recorre en
  `indice.html` (el índice del proyecto) y con los enlaces de una pantalla a otra.
- **Cómo se trabaja**: el artefacto es el plano → se **exporta a React** → se **adapta al backend**
  (la pantalla habla con `core/` por `useSesion()` y el `LocalClient`; nada de `fetch` directo, nada
  de lógica de dinero en la interfaz) → se comprueba (`make check && make app-check && make
  app-test` y el e2e).
- **La puerta**: cada tarea de interfaz depende de su tarea `OD` (épica «El diseño en
  OpenDesign»). Una tarea `OD` está hecha cuando sus artefactos existen en OpenDesign; se
  comprueba con `bash design/opendesign/scripts/artefactos.sh <slug>…`. Si falta alguno, se genera con
  `python3 design/opendesign/scripts/regenerar-pantallas.py --reparar`.
- **Lo que sigue siendo referencia y no plano**: el prototipo de OpenPencil
  (`design/build/<nn>-*.js`, `design/opendesign/referencia/<nombre>.png`, `design/opendesign/indice.html`) es la
  memoria de cómo se inventó y el detalle de los textos y los estados. **No se toca** en las épicas
  UI, salvo la pasada de UX (D13, que hace M4 tras UI2; UIX pone la app al día) y las pantallas
  nuevas de UI6 y UI7 (con los textos de la épica), que se añaden antes de hacerlas en la app.
- **Sin interfaz, en paralelo**: las épicas de núcleo (C, N, L, W) no esperan a ningún diseño, así
  que pueden ir en paralelo mientras la interfaz espera a OpenDesign.

## Los textos

- **Ningún texto escrito en una pantalla**: todo con `t("clave")` (o `tn` para plurales,
  `euros()` para el dinero). Las claves, en `app/src/i18n/es.ts`, con el prefijo de la pantalla
  (`gastos.nuevo.titulo`).
- **Flash y M3 escriben textos solo en castellano (`es.ts`)**, copiados **letra por letra** del
  prototipo (`design/build/*.js`) o de la épica. **Nunca** en `ca.ts` ni en `en.ts`: las
  traducciones las hace el principal por tandas. Mientras, la app enseña el castellano.
  `make app-textos` dice qué falta por traducir y falla si sobra una clave o cambian las `{variables}`.
- Lo que en el prototipo son **datos de ejemplo** (Ana, Bea, «Piso Gràcia», «600,00 €», «IBI») no
  son textos: salen del núcleo. Los textos con datos llevan `{variables}`:
  `"gastos.fila.detalle": "{importe} al año"`.
- ¿Hace falta un texto que no está en el prototipo ni en la épica? No se inventa: el elemento no se
  pinta y va a las notas de la épica. Excepción: los errores del núcleo, que se enseñan con
  `error(e)` (por su `code`; si el `code` no tiene texto en `es.ts`, el mensaje del núcleo).

## Cómo es cada pantalla (las reglas de UI1)

- **Cuatro estados** si tiene datos: cargando (`comun.cargando` o un esqueleto), vacío (el del
  prototipo), error (`Aviso` con `error(e)` y `comun.reintentar`) y listo.
- **Formularios**: `VentanaFormulario`; cada campo con su `<label>` (`Campo`); los errores debajo de
  su campo; el botón deshabilitado mientras se envía (sin doble envío). Los importes se escriben
  en euros («12,5», «1.234,56») y van al núcleo en **céntimos enteros**.
- **Dinero**: nunca decimales en la lógica; para enseñarlo, `euros(centimos)`. Repartos, saldos,
  cuotas y permisos **los calcula el núcleo**: la interfaz no reparte ni suma dinero (salvo lo que
  diga la épica, como los porcentajes, con su lógica pura y sus tests).
- **Accesibilidad (WCAG 2.2 AA)**: foco al `<h1>` al cambiar de pantalla; todo se usa con teclado;
  zonas pulsables de 44 px; lo que cambia solo se anuncia (`role="status"`); nada que dependa solo
  del color; los diálogos con `Dialogo` (atrapa el foco, Escape cierra).
- **Seguridad**: nunca `dangerouslySetInnerHTML` ni HTML de datos; nada de datos de la casa en la URL
  salvo los ids; nada sensible en `console`.
- **Privacidad**: los ingresos no se enseñan nunca (ni los propios fuera de «Tu cuenta»). Con
  «Cada uno ve solo lo suyo», la pantalla enseña lo que el núcleo devuelve, sin intentar
  reconstruir lo de los demás.

## Cómo se comprueba

- `make check` (formato, lint y tipos del núcleo y del repositorio, `deno fmt` incluye `app/`),
  `make app-check` (tipos de la app), `make app-test` (lógica pura), `make app-textos`.
- `make app-e2e`: el recorrido en un Chromium de verdad con axe (WCAG 2.2 AA), en es, ca y en, claro
  y oscuro (6 pasadas). Cada épica añade **su** recorrido en `app/e2e/<épica>.spec.ts` con las
  ayudas de `app/e2e/ayudas.ts` (`textos`, `vigilar`, `revisar`, `crearCuenta`, `crearCasa`): cada
  pantalla nueva se abre y se pasa por `revisar(page, "<nombre de la pantalla>")`, los botones se
  buscan por su texto (`t["clave"]`) y al final `sinErrores(errores)`. Una ayuda nueva que sirva a
  varias épicas va en `ayudas.ts`. Para probar un solo fichero: `make app-e2e E2E=gastos`.
- El criterio de una subtarea de interfaz es, como poco:
  `make check && make app-check && make app-test && make app-textos && make app-e2e`, más sus `test -f`
  y `grep -qF` de lo nuevo. Si toca el núcleo, también `make test`.

## Si al núcleo le falta algo

El núcleo está hecho (L1–L7), pero una pantalla puede necesitar algo que no da (p. ej. leer
`ownOnly` de la casa). Entonces, **antes** de la pantalla, una subtarea de núcleo con sus tests
(`make check && make test`), siguiendo `cdc-nucleo` y `cdc-nucleo-tests`, que solo **añade** (no
cambia lo que ya usan otros). Si la falta es de diseño (qué guardar, quién lo ve), a las notas.

## Lo que no se toca

`design/` (salvo en UI6 y UI7), `legal/`, `ca.ts` y `en.ts` (salvo que la épica lo diga), y los recorridos de otras épicas en
`app/e2e/` (salvo para arreglarlos si un cambio de pantalla los rompe, diciéndolo en el informe).

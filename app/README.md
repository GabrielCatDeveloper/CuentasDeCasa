# CuentasDeCasa · la interfaz (`app/`)

El frontend definitivo (Etapa 4). Vite + React + TypeScript, sobre el **núcleo local** (`../core`):
la app no habla con ningún servidor de cuentas; los datos viven en el dispositivo (IndexedDB).

```sh
make app-instalar   # dependencias (una vez)
make app-dev        # http://localhost:5173
make app-check      # tipos (los de la app y los del núcleo, tal como lo usa)
make app-build      # app/dist
```

## Cómo está hecho

- `src/sesion.tsx`: el estado del dispositivo (sin cuenta, bloqueado, recién creada, abierta), la
  cuenta y el `LocalClient` del núcleo.
- `src/almacen/indexeddb.ts`: el `Store` del núcleo sobre IndexedDB (se comporta igual que el
  `MemoryStore`), y lo que el núcleo no guarda: qué casas conoce el dispositivo y el nombre para
  saludar antes de desbloquear.
- `src/ui/`: los componentes y las ventanas del prototipo (`design/opendesign/components.html` y
  `30-ventanas.js`). Las pantallas solo usan esto.
- `src/estilos/tokens.css`: los fundamentos del prototipo (`10-tokens.js`), claro y oscuro, y los
  tokens de texto (los tamaños y las escalas).
- `src/pantallas/`: una por pantalla del prototipo.
- `src/reparto/`: la lógica pura de la interfaz que no es del núcleo (los porcentajes de la casa y
  el reparto de lo que sobra de un pago), con sus tests (`make app-test`).
- `src/rutas.tsx`: rutas por el hash (`#/casa/<id>/miembros`): la app es estática.

## Las pantallas que hay

Cada pantalla es una del diseño (`design/opendesign/pantallas/`): su artefacto en OpenDesign, con su
miniatura de referencia en `design/opendesign/referencia/`.

| Recorrido | Pantallas |
|---|---|
| 1–6 · La cuenta y las casas | Crear una cuenta, entrar, guarda tu archivo, mis casas, crear una casa, la casa, miembros, añadir a alguien, editar la casa, miembro, tu cuenta, legal |
| 7 · Me añaden a una casa | «Te han añadido» |
| 8 · Añadir un gasto | Sin gastos, nuevo gasto (fijo, variable y puntual), responsables y reparto, gasto por aceptar, te toca aceptar, rechazar el gasto, gastos |
| 9 · El mes | Este mes, qué hacemos con este pago, ¿de dónde ha salido el dinero?, pagado entre varios, ha sobrado, aplazar el pago, eliminar el pago, reservas, apartar dinero, usar en una emergencia |
| 10 · Cambiar un gasto | Gasto, editar gasto, dejar el gasto, gasto pagado |
| 10b · Corregir el nombre de algo pagado | Corregir el nombre, corrección pendiente, corrección por aprobar |
| 18 · El precio sugerido | Precio sugerido |
| 19 · Un plan de pagos | Plan de pagos, casa con plan de pagos |
| Porcentajes | Porcentajes |

Los formularios (crear una casa, nuevo gasto, añadir a alguien, los porcentajes, el plan de pagos…)
**no llevan la barra de pestañas** de abajo: son una tarea, y sus botones están al pie. Para elegir
entre pocas opciones (el tipo de gasto, el rol, el filtro de la lista, el origen del dinero) se usa
el **control segmentado**, que se maneja con las flechas.

Las dos pestañas de abajo son las de la casa actual:

- **La lista de gastos** es la pestaña «Gastos» (`src/pantallas/gastos.tsx`): los gastos de la casa
  actual, con su filtro por tipo («Todos», «Fijos», «Variables», «Puntuales») y el estado vacío
  («Aún no hay gastos»).
- **El mes de la casa** es la pestaña «Pagos» (`src/pantallas/mes.tsx`): «Este mes», con lo previsto,
  lo pagado y lo que falta, y las flechas para cambiar de mes.

## Los porcentajes

- El reparto por porcentajes es **de la casa**: lo pone un admin en «Editar la casa», en la fila
  «Porcentajes»; y **cada gasto puede cambiar el reparto** en «Responsables y reparto», con «Cómo
  se reparte» («Por porcentajes» o «Equitativo (por ingresos)»).
- Mientras nadie los cambie, el reparto es **exacto a partes iguales**.
- La lógica está en `app/src/reparto/porcentajes.ts` (`porIgual`, `maximo`, `sePuedeCambiar`,
  `cambiar`) y en `app/src/reparto/sobra.ts` (`reparteSobra`), con sus tests (`make app-test`).
- La opción **«Cada uno ve solo lo suyo»** (`ownOnly`): con ella, cada persona ve **solo lo suyo** y
  la caja del bote, **también a los admins**.

## Las escalas de texto

- Los tamaños de letra son **tokens**, no números: `--text-xs` (12 px), `--text-sm` (14 px),
  `--text-md` (16 px), `--text-lg` (18 px), `--text-xl` (24 px) y `--text-2xl` (32 px), en
  `src/estilos/tokens.css`.
- Las escalas por parte multiplican el token: `--escala-texto` (todo), `--escala-titulos`,
  `--escala-importes` y `--escala-cuerpo`. **Todas valen 1**: la app se ve como se ve hoy.
- **Todavía no hay pantalla para cambiarlas**: son la base para los ajustes de accesibilidad que
  vendrán, y ningún ajuste visual puede romper la app.
- **Ningún `font-size` va en `px`** fuera de `tokens.css`: lo comprueba `app/scripts/fuentes.ts`
  (`deno run --allow-read --no-config app/scripts/fuentes.ts`), que **falla** si aparece uno.
- Nada que lleva texto tiene un alto fijo: los `height` con texto son `min-height`, y nada de
  `overflow: hidden` corta texto.

## Idiomas

Castellano (la referencia), catalán e inglés, en `src/i18n/`. El de la página es el del navegador
hasta que se elige otro en «Tu cuenta». **Ningún texto va escrito en una pantalla**: todo sale de
`t("clave")`. Las claves las manda `es.ts`; a un idioma que le falte una, no compila. Los importes y
los plurales van con `Intl` del idioma; los errores del núcleo se traducen por su `code`.

## Accesibilidad (WCAG 2.2 AA)

- Todo campo con su `<label>`; los errores, unidos al campo (`aria-describedby`) y con texto, no
  solo color.
- Al cambiar de pantalla, el foco va al título (`<h1>`); el primer tabulador ofrece «Saltar al
  contenido».
- Foco visible de dos colores; zonas pulsables de 44 px; contraste AA en claro y oscuro (los colores
  del prototipo).
- Los avisos que llegan solos (copiado, cargando) se anuncian con `role="status"`.
- Se respetan «reducir movimiento» y el alto contraste del sistema.

Se comprobó con axe-core (WCAG 2.2 AA) en un recorrido entero (crear la cuenta → casa → miembros →
editar la casa → añadir a alguien → tu cuenta → bloquear y volver a entrar) en los tres idiomas y
en claro y oscuro: 0 fallos.

También se comprueban los recorridos de los gastos (`app/e2e/gastos.spec.ts`), del mes
(`app/e2e/mes.spec.ts`) y de los porcentajes (`app/e2e/porcentajes.spec.ts`), en los tres idiomas y
en claro y oscuro: 0 fallos.

Y dos recorridos más, que comprueban que la app **es usable siempre**:

- **`app/e2e/estres-visual.spec.ts`** (la app aguanta la letra grande): recorre las pantallas con
  la letra del sistema al **200 %**, con cada escala a **1,5** y a **320 px** de ancho, en claro y
  en oscuro, y comprueba que **no hay desplazamiento horizontal**, que **ningún texto queda
  cortado** y que **los botones se pueden pulsar** (nada los tapa).
- **`app/e2e/alcance.spec.ts`** (se llega a todas las pantallas pulsando): desde el inicio, y solo
  pulsando, llega a **cada pantalla** y a **cada diálogo**; comprueba que se puede **desplazar
  hasta el final**, que la **acción principal se puede pulsar**, que con el **teclado** se llega a
  todos los controles y que **se puede volver**. La lista de pantallas sale de `src/App.tsx`: una
  pantalla nueva sin recorrido **hace fallar el test**.

Y la **red de seguridad**: si algo falla al pintar, no se queda en blanco. Un error boundary
rodea cada pantalla y toda la app (`src/ui/limite-error.tsx`): sale un aviso con salida («Volver al
inicio», o «Recargar» si falla el inicio) y el error se apunta en la consola. Lo comprueba
`app/e2e/red-de-seguridad.spec.ts`.

## Lo legal

Los textos (privacidad, aviso legal y términos, en es, ca y en) salen de `../legal/borradores` y se
leen dentro de la app («Tu cuenta» → «Legal», y desde el registro). Los derechos del RGPD se ejercen
en la propia app: **descargar mis datos** y **borrar todo de este dispositivo**. El registro no deja
crear la cuenta con menos de 18 años (o 16 si estás emancipado o emancipada).
`public/licencias.txt` (las licencias de terceros) se genera
en cada build. Qué ley pide qué, y qué falta: [`../legal/README.md`](../legal/README.md).

## Lo que falta

- **Sincronizar**: la app trabaja en un dispositivo solo (popdata sin red). Juntar la cuenta con
  popdata es de **UI4**.
- **Los ingresos y el reparto por ingresos**: el núcleo los trae cifrados y **nadie los ve**; lo que
  falta es el cálculo de «lo que costó la última vez» (el precio sugerido) en el núcleo.
- **Entrar con el archivo de recuperación**, el contacto de confianza y las invitaciones con código
  (de **UI4**).
- **La cuenta personal** (deudas, contactos y devoluciones): es de **UI3**.
- **Los saldos y la cuota**: son de **UI3**.
- Los precios por temporada de los gastos variables: son de **UI3**.
- **Poner dinero** (aportar al bote): la pantalla es de **UI3**. Hasta que exista, la casa no
  muestra el botón «Poner dinero».

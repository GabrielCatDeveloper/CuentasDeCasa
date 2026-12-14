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
- `src/ui/`: los componentes y las ventanas del prototipo (`design/build/20-componentes.js` y
  `30-ventanas.js`). Las pantallas solo usan esto.
- `src/estilos/tokens.css`: los fundamentos del prototipo (`10-tokens.js`), claro y oscuro.
- `src/pantallas/`: una por pantalla del prototipo.
- `src/reparto/`: la lógica pura de la interfaz que no es del núcleo (los porcentajes de la casa y
  el reparto de lo que sobra de un pago), con sus tests (`make app-test`).
- `src/rutas.tsx`: rutas por el hash (`#/casa/<id>/miembros`): la app es estática.

## Las pantallas que hay

Cada pantalla es una del prototipo (`design/build/`): su imagen está en `design/vistas/pantallas/`.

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

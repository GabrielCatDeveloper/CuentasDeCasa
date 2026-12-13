---
id: UI2.7
titulo: La pantalla de «Nuevo gasto» (fijo, variable y puntual) con su fila de «Responsables y reparto»
estado: pendiente
quien: flash
padre: UI2
depende: UI2.2 UI2.3 UI2.5
intentos: 0
reintentos: 3
criterio: make check && make app-check && make app-test && make app-textos && test -f app/src/pantallas/nuevo-gasto.tsx && grep -qF 'export function NuevoGasto' app/src/pantallas/nuevo-gasto.tsx && grep -qF 'export function RepartoDelGasto' app/src/pantallas/nuevo-gasto.tsx && grep -qF 'gastos.nuevo.titulo' app/src/i18n/es.ts && grep -qF 'gastos.nuevo.reparto' app/src/i18n/es.ts && grep -qF 'gastos.nuevo.tipo.fijo' app/src/i18n/es.ts && grep -q 'se crea un gasto fijo' app/e2e/gastos.spec.ts
---

# La pantalla de «Nuevo gasto»

## Objetivo

La pantalla de **«Nuevo gasto»**, con sus **tres** versiones (fijo, variable y puntual), que es
**un solo formulario** cuyo tipo se elige arriba:

- El **nombre**, el **importe**, **cada cuánto se repite**, **desde cuándo** y la fila de
  **«Responsables y reparto»**.
- La versión **variable** añade el **rango** (desde / hasta) y lo que **se prevé**.
- La versión **puntual** pregunta **¿cuándo?** y avisa de que **solo ocurre una vez**.
- La fila **«Responsables y reparto»** lleva a la pantalla de repartos (que se hace en **UI2.8**):
  mientras esa ruta no exista, la fila **no** lleva a ningún sitio.

## Contexto

- **Skills que hay que leer antes de tocar nada**:
  - `.opencode/skills/cdc-frontend/SKILL.md` — la interfaz solo llama a `core/`; los **cuatro
    estados**; los **formularios** (`VentanaFormulario`, cada campo con su `<label>`, los errores
    debajo de su campo, el botón deshabilitado mientras se envía); el dinero.
  - `.opencode/skills/cdc-accesibilidad/SKILL.md` — **obligatoria**: foco visible, 44 px, cada
    control con nombre accesible.
  - `.opencode/skills/cdc-dinero/SKILL.md` — **céntimos enteros**: lo que escribe la persona se
    convierte con `parseEuros` y al núcleo va `amountCents` (un entero).
  - `.opencode/skills/cdc-textos/SKILL.md` — los textos salen de `t("clave")`, **letra por letra** del
    prototipo.
- **Lo que ya existe** (míralo antes de escribir):
  - `app/src/ui/componentes.tsx`: **`Campo`** (con `etiqueta`, `ayuda`, `error`), **`Fila`**,
    **`Segmentos`**, **`SelectorOpciones`** (de **UI2.3**), **`VentanaFormulario`**, **`Ventana`**,
    **`BarraConVolver`**, **`Aviso`**.
  - `app/src/carga.ts`: **`useCarga(cargar, deps)`**.
  - `app/src/pantallas/estados.tsx`: **`Cargando`**, **`ErrorDeCarga`**.
  - `app/src/pantallas/gastos.tsx`: la lista de gastos (**UI2.5**), de donde salen los botones
    «Nuevo gasto».
  - `app/src/App.tsx`: **`Dentro()`** (línea 42), donde se enrutan las pantallas.
  - `app/src/rutas.tsx`: **`volver(alternativa)`**.
  - `app/src/i18n/index.tsx`: **`useT()`** con `t`, `tn`, `euros` y `error`.
- **El núcleo** (`core/src/local/client.ts`):
  - **`expenses.create(houseId, input)`** con `input`:
    ```ts
    {
      category: "fixed" | "variable" | "assigned";
      name: string;
      amountCents: number;
      frequency: "monthly" | "bimonthly" | "quarterly" | "semiannual" | "yearly" | "once";
      startPeriod: string;                 // "YYYY-MM"
      allocations?: { userId: string; weight: number }[];
      responsibles?: string[];
      estimateMinCents?: number;
      estimateMaxCents?: number;
      seasons?: ExpenseSeason[];
      split?: ExpenseSplit;                // "income" | "shares"
    }
    ```
    - La `category` `"assigned"` **no** la usa esta pantalla (el prototipo solo tiene fijo, variable y
      puntual).
    - Si no se manda `split`, el gasto sale con el reparto **de la casa** para su categoría (lo
      resuelve el núcleo).
    - Si no se mandan `responsibles`, el gasto es **de todos los que participan** (`responsibleMode:
      "all"`).
  - **`members.list(houseId)`**: los miembros (para el reparto y para los responsables).
  - **`houses.get(houseId)`**: la casa (con `fixedSplit` y `variableSplit`: el reparto por defecto).
  - **`periodOf(new Date())`** y **`addMonths(periodo, n)`** de `core/src/period.ts`.
  - **`parseEuros(texto)`** y **`formatCents(centimos)`** de `core/src/money.ts`.
- **El prototipo** (`design/build/43-nuevo-gasto.js`):
  - **`contenidoNuevoGasto()`** (línea 294, el **fijo**):
    - el selector de tipo (abierto): `Fijo`, `Variable`, `Puntual`,
    - el campo `Nombre` («IBI»),
    - el campo de importe `Importe` («600,00 €»),
    - la etiqueta `¿Cada cuánto?` y el desplegable **cerrado** con `Cada año` (las cinco opciones
      del desplegable: `Cada mes`, `Cada dos meses`, `Cada tres meses`, `Cada seis meses`, `Cada
      año`),
    - el campo `Desde` («enero de 2026»),
    - la fila `Responsables y reparto` con el detalle `Todos · Por porcentajes`.
  - **`contenidoNuevoGastoVariable()`** (línea 318):
    - lo mismo, y además la sección `¿Cuánto suele ser?`, los campos `Desde` («60,00 €») y `Hasta`
      («90,00 €») **en una fila**, el campo `Se prevé` («90,00 €»), el texto de ayuda
      `Mejor con margen: si sobra, se descuenta el mes siguiente.`, el botón `Poner precios por
      temporada` y la fila `Responsables y reparto` con el detalle `Todos · Equitativo`.
  - **`contenidoNuevoGastoPuntual()`** (línea 414):
    - el selector de tipo en `Puntual`, el campo `Nombre` («Pintura del salón»), el campo `Importe`
      («180,00 €»), el campo `¿Cuándo?» («diciembre de 2026»), la fila `Responsables y reparto` con
      `Todos · Por porcentajes` y el aviso `Solo una vez: no se repite.`
  - El **detalle** de la fila «Responsables y reparto» es **`Todos`** (quiénes) **·** el **modo de
    reparto** (el `reparto.shares.opcion` = `Por porcentajes` o el `reparto.income.opcion` =
    `Equitativo (por ingresos)`).
- **La épica UI2** (`tasks/UI2-gastos-y-el-mes.md`):
  - «Cada gasto nuevo viene con el reparto de la casa para su tipo (`fixedSplit` o `variableSplit`) y
    se puede cambiar en el propio gasto: la fila «Responsables y reparto» del prototipo (`43`) con
    las dos opciones `reparto.shares.opcion` y `reparto.income.opcion` (ya están en `es.ts`). Va al
    núcleo como `split` de `expenses.create`/`update`.»

## Ficheros

- `app/src/pantallas/nuevo-gasto.tsx` — **nuevo**: la pantalla `NuevoGasto` y el `RepartoDelGasto`.
- `app/src/App.tsx` — **se toca**: se enruta `/casa/:id/gasto/nuevo`.
- `app/src/pantallas/gastos.tsx` — **se toca**: los botones «Nuevo gasto» **ya** pueden llevar a la
  ruta (que **ahora** existe).
- `app/src/i18n/es.ts` — **se toca**: las claves nuevas del contrato.
- `app/e2e/gastos.spec.ts` — **se toca**: se **añade** la parte del recorrido de esta subtarea (el
  fichero es de las varias subtareas de UI2: **no** reescribas lo que haya).

**No** se tocan: `app/src/ui/*`, `app/src/estilos/*`, `app/src/i18n/ca.ts`, `app/src/i18n/en.ts`,
`app/src/reparto/*`, ni nada de `core/` o `design/`.

## Contrato

### Las rutas

| Ruta | Pantalla |
|---|---|
| `/casa/:id/gasto/nuevo` | **Nuevo gasto** |
| `/casa/:id/gasto/nuevo/reparto` | **Responsables y reparto** (de **UI2.8**) |

### En `app/src/pantallas/nuevo-gasto.tsx` (nuevo)

**1. `NuevoGasto({ id }: { id: string })`** — el formulario:

- `VentanaFormulario` con el título **`Nuevo gasto`** y `atras` = `/casa/<id>/gastos`.
  - (La ruta de la lista de gastos de la casa es `/casa/<id>/gastos`: **añádela** en `App.tsx` como
    un `Enlace` a la pantalla de **UI2.5**; si esa ruta **todavía no existe**, `atras` es
    `/casa/<id>`.)
- **El tipo del gasto** (`useState`): `"fixed" | "variable" | "assigned"` (puntual), que empieza
  en `"fixed"`.
  - Se elige con un `Segmentos` (que ya existe) con la etiqueta **`Tipo de gasto`** y las **tres**
    opciones: `Fijo`, `Variable`, `Puntual`.
  - Al cambiar el tipo, los campos que **no** apliquen **se ocultan** (los del rango y del «Se
    prevé» solo en el variable; el de «¿Cuándo?» solo en el puntual).
- **El campo `Nombre`**: un `Campo` con la etiqueta **`Nombre`**. Si está vacío al guardar, el error
  es el de `gastos.nuevo.nombre.falta` (`Pon un nombre`), **debajo** de su campo.
- **El campo `Importe`**: un `Campo` (de texto) con la etiqueta **`Importe`** y `inputMode="decimal"`.
  - El valor se escribe en euros («12,5», «1.234,56») y **se convierte con `parseEuros`**.
  - Si `parseEuros` devuelve `null` (o el valor está vacío): el error es el de
    `gastos.nuevo.importe.falta` (`Pon un importe`), debajo de su campo.
  - Al núcleo va **`amountCents`** (el entero de `parseEuros`).
- **El campo `Desde`** (fijo y variable): un `Campo` con la etiqueta **`Desde`** y un `<input
  type="month">` (el mes en el que empieza: `"YYYY-MM"`).
  - El valor inicial es el mes en curso (`periodOf(new Date())`).
  - Si está vacío: el error es el de `gastos.nuevo.desde.falta` (`Pon el mes en el que empieza`).
- **El campo `¿Cuándo?`** (puntual): un `Campo` con la etiqueta **`¿Cuándo?`** y un `<input
  type="month">`, con el mismo valor inicial.
- **La versión variable**:
  - La sección `¿Cuánto suele ser?` (un `<h2>`).
  - Los campos `Desde` (el mínimo) y `Hasta` (el máximo): **dos campos** con sus etiquetas `Desde`
    y `Hasta`. Sus valores van con `euros()`.
    - Si el mínimo **no** se entiende o es mayor que el máximo: el error es el de
      `gastos.nuevo.rango.falta` (`Pon un rango válido`), debajo de su campo.
  - El campo `Se prevé`: un `Campo` con la etiqueta **`Se prevé`**. Su valor inicial es **el máximo
    del rango** (con margen: lo que sobra se descuenta el mes siguiente).
    - Al núcleo van **`estimateMinCents`**, **`estimateMaxCents`** y **`amountCents`** (lo que se
      prevé).
  - El texto de ayuda **`Mejor con margen: si sobra, se descuenta el mes siguiente.`**, debajo del
    campo «Se prevé».
  - El botón **`Poner precios por temporada`** (un `Boton` tipo `fantasma`): **no** hace nada todavía
    (los precios por temporada son de **UI3**): en esta subtarea **no se pinta** (o se pinta
    deshabilitado). **No inventes** la pantalla de temporadas.
- **La frecuencia** (`useState`): `"monthly" | "bimonthly" | "quarterly" | "semiannual" | "yearly" | "once"`.
  - Se elige con un `SelectorOpciones` con la etiqueta **`¿Cada cuánto?`** y las **cinco** opciones:
    `Cada mes`, `Cada dos meses`, `Cada tres meses`, `Cada seis meses`, `Cada año`.
  - En el **puntual** el selector **no** se pinta (el puntual ocurre una vez) y la frecuencia es
    `"once"`.
- **La fila «Responsables y reparto»**: una `Fila` con el título **`Responsables y reparto`** (la
  clave `gastos.nuevo.reparto`) y el detalle **`{quienes} · {modo}`**:
  - `{quienes}`: `Todos` (la clave `gastos.nuevo.reparto.todos`, si el gasto es de todos) o los
    nombres de los responsables elegidos, unidos por ` · `.
  - `{modo}`: el `reparto.shares.opcion` (`Por porcentajes`) o el `reparto.income.opcion`
    (`Equitativo (por ingresos)`), según el `split` del gasto.
  - **Lleva a** `/casa/<id>/gasto/nuevo/reparto` (que se hace en **UI2.8**): mientras esa ruta no
    exista, la fila **no** lleva a ningún sitio (pero su detalle **sí** se ve).
- **El aviso del puntual**: el texto **`Solo una vez: no se repite.`**, debajo de la fila (solo en
  el puntual).
- **Guardar** (`VentanaFormulario`, botón `Guardar`):
  - Valida los campos (los errores **debajo** de su campo).
  - Si todo está bien: `await cliente.expenses.create(id, { category, name, amountCents, frequency,
    startPeriod, estimateMinCents?, estimateMaxCents?, split? })`.
    - `category`: `"fixed"`, `"variable"` o `"assigned"` (el puntual).
    - `startPeriod`: el mes del campo (en el puntual, el de «¿Cuándo?»).
    - `estimateMinCents` / `estimateMaxCents`: solo en el variable (y solo si hay rango).
    - `split`: el reparto elegido en la fila (si el usuario lo ha cambiado; si no, **no se manda**:
      el núcleo pone el de la casa para su categoría).
  - El botón va **deshabilitado** mientras se envía (`ocupado`), para que no haya doble envío.
  - Si el núcleo lanza, el mensaje se enseña con `error(e)` (un `Aviso` **arriba** del formulario).
  - Si todo va bien: se vuelve a la lista de gastos (`volver("/casa/<id>/gastos")`).

**2. `RepartoDelGasto({ id }: { id: string })`** — la pantalla de repartos:

- Esta subtarea **solo la deja preparada**: la pantalla **se hace en UI2.8**.
- En esta subtarea, `RepartoDelGasto` **no se pinta** (no se enruta todavía): se **exporta** con
  esa firma para que **UI2.8** la rellene, y el cuerpo **lanza** un error si se llama
  (`throw new Error("la pantalla de reparto es de UI2.8")`).
  - La ruta `/casa/:id/gasto/nuevo/reparto` **no** se enruta todavía (la de **UI2.8**).

### Las claves de `app/src/i18n/es.ts`

**Se añaden** (estos textos, **letra por letra** del prototipo):

| Clave | Texto |
|---|---|
| `gastos.nuevo.titulo` | `Nuevo gasto` |
| `gastos.nuevo.tipo` | `Tipo de gasto` |
| `gastos.nuevo.tipo.fijo` | `Fijo` |
| `gastos.nuevo.tipo.variable` | `Variable` |
| `gastos.nuevo.tipo.puntual` | `Puntual` |
| `gastos.nuevo.nombre` | `Nombre` |
| `gastos.nuevo.nombre.falta` | `Pon un nombre` |
| `gastos.nuevo.importe` | `Importe` |
| `gastos.nuevo.importe.falta` | `Pon un importe` |
| `gastos.nuevo.desde` | `Desde` |
| `gastos.nuevo.desde.falta` | `Pon el mes en el que empieza` |
| `gastos.nuevo.cuando` | `¿Cuándo?` |
| `gastos.nuevo.cuando.falta` | `Pon el mes` |
| `gastos.nuevo.rango` | `¿Cuánto suele ser?` |
| `gastos.nuevo.rango.falta` | `Pon un rango válido` |
| `gastos.nuevo.preve` | `Se prevé` |
| `gastos.nuevo.preve.ayuda` | `Mejor con margen: si sobra, se descuenta el mes siguiente.` |
| `gastos.nuevo.cadaCuanto` | `¿Cada cuánto?` |
| `gastos.nuevo.reparto` | `Responsables y reparto` |
| `gastos.nuevo.reparto.todos` | `Todos` |
| `gastos.nuevo.unaVez` | `Solo una vez: no se repite.` |

**Las claves nuevas van **solo** en `es.ts`**: `ca.ts` y `en.ts` **no se tocan**.

## Requisitos

1. `NuevoGasto` y `RepartoDelGasto` están en `app/src/pantallas/nuevo-gasto.tsx`, y `NuevoGasto` se
   enruta en `/casa/:id/gasto/nuevo`.
2. El formulario tiene **un solo** camino: el **tipo** elige qué campos salen (fijo, variable,
   puntual).
3. Los importes se escriben en euros y **al núcleo van en céntimos enteros** (`parseEuros` →
   `amountCents`).
4. Cada campo tiene su `<label>` visible y su error **debajo** de su campo.
5. El botón «Guardar» va **deshabilitado** mientras se envía (sin doble envío) y el formulario
   **no** se manda si algún campo está mal.
6. La versión **variable** manda `estimateMinCents` y `estimateMaxCents`, y lo que se prevé es **el
   máximo** del rango.
7. El **puntual** manda `frequency: "once"` y enseña el aviso `Solo una vez: no se repite.`.
8. La fila «Responsables y reparto» tiene el detalle `{quienes} · {modo}`, con el modo
   `reparto.shares.opcion` o `reparto.income.opcion`.
9. El `split` que se manda es el elegido; si el usuario no lo cambia, **no se manda** (el núcleo
   pone el de la casa para su categoría).
10. Los **botones «Nuevo gasto»** de la lista de gastos (de **UI2.5**) **ahora sí** llevan a la ruta
    nueva (y la ruta `/casa/<id>/gastos` existe: la lista se ve desde ahí).
11. Los precios por temporada **no** se inventan: el botón **no** se pinta.
12. Las claves nuevas están **solo** en `es.ts`, con los textos **exactos** del contrato.
13. `ca.ts` y `en.ts` **no se tocan**; `make app-textos` **no falla**.
14. Los comentarios del código están en **castellano** y explican el porqué.

## Verificación

`make check && make app-check && make app-test && make app-textos && make app-e2e E2E=gastos`.

**El recorrido** (`app/e2e/gastos.spec.ts`), con el **nombre literal**: `se crea un gasto fijo`.

Lo que esta subtarea comprueba (al final del fichero, **añadido** a lo que haya):

- Se crea la cuenta (`crearCuenta`) y la casa (`crearCasa`).
- Desde la lista de gastos se pulsa «Nuevo gasto» y se llega al formulario; `revisar(page, "Nuevo
  gasto")`.
- Se escribe el nombre (`IBI`) y el importe (`600`), se elige `Cada año` y se guarda.
- Se vuelve a la lista de gastos y sale una fila con `IBI` y `600,00 €`; `revisar(page, "Gastos")`.
- Se puede **crear un variable**: se elige el tipo `Variable`, salen los campos `Desde`, `Hasta` y
  `Se prevé`, y el botón de guardar **no** se manda si el rango no vale.
- `sinErrores(errores)` al final.

## Fuera de alcance

- **La pantalla de «Responsables y reparto»** (y la de aceptar/rechazar): es de **UI2.8**.
- **Los precios por temporada**: son de **UI3**.
- **El detalle de un gasto** y su edición (cambiar el nombre, el importe, dejarlo): es de
  **UI2.9**.
- **La corrección del nombre de lo pagado**: es de **UI2.12**.
- **Los textos en `ca.ts` y `en.ts`**: los traduce el principal por tandas.
- **El `README` de la app**: es de **UI2.14**.

## Informe

Los ficheros tocados, las claves añadidas, y la salida de `make check`, `make app-check`,
`make app-test`, `make app-textos` y `make app-e2e E2E=gastos`.

## Revisión (MiniMax‑M3)

- [ ] `NuevoGasto` está en `app/src/pantallas/nuevo-gasto.tsx` y se enruta en
      `/casa/:id/gasto/nuevo`.
- [ ] El formulario tiene **un solo camino** y el tipo decide qué campos salen.
- [ ] Los importes van al núcleo en **céntimos enteros** (`parseEuros` → `amountCents`).
- [ ] Cada campo tiene su `<label>` y su error **debajo**; el botón «Guardar» va deshabilitado
      mientras se envía.
- [ ] El variable manda `estimateMinCents` y `estimateMaxCents`, y lo previsto es **el máximo**.
- [ ] El puntual manda `frequency: "once"` y enseña `Solo una vez: no se repite.`.
- [ ] La fila «Responsables y reparto» tiene el detalle `{quienes} · {modo}`.
- [ ] El `split` elegido se manda; si no se ha cambiado, **no** se manda.
- [ ] Los precios por temporada **no** se han inventado (el botón no se pinta).
- [ ] Las claves nuevas están **solo** en `es.ts`, con los textos exactos; `ca.ts` y `en.ts` **no se
      han tocado**.
- [ ] El recorrido tiene el nombre literal del brief y pasa con axe (0 fallos) y sin errores en la
      consola.

---
id: UI2.9
titulo: Cambiar un gasto: su detalle, su edición, dejarlo y el mes ya pagado
estado: pendiente
quien: flash
padre: UI2
depende: UI2.2 UI2.3 UI2.7
intentos: 0
reintentos: 3
criterio: make check && make app-check && make app-test && make app-textos && test -f app/src/pantallas/gasto.tsx && grep -qF 'export function Gasto' app/src/pantallas/gasto.tsx && grep -qF 'export function EditarGasto' app/src/pantallas/gasto.tsx && grep -qF 'export function GastoPagado' app/src/pantallas/gasto.tsx && grep -qF 'gasto.editar' app/src/i18n/es.ts && grep -qF 'gasto.dejar' app/src/i18n/es.ts && grep -q 'se cambia un gasto' app/e2e/gastos.spec.ts
---

# Cambiar un gasto

## Objetivo

Las pantallas del recorrido **10 · Cambiar un gasto**:

1. **«Gasto»**: el detalle de un gasto (su resumen, sus responsables con lo que les toca y sus
   meses), con los botones «Editar» y «Dejar el gasto».
2. **«Editar gasto»**: el formulario para cambiarlo (el nombre, el importe, el rango, cada cuánto y
   desde cuándo), con el aviso de qué va a cambiar.
3. **«Dejar el gasto»**: el diálogo de confirmación.
4. **«Gasto pagado»**: un mes ya pagado, que **no** se puede cambiar.

## Contexto

- **Skills que hay que leer antes de tocar nada**:
  - `.opencode/skills/cdc-frontend/SKILL.md` — la interfaz solo llama a `core/`; los **cuatro
    estados**; los formularios; el dinero.
  - `.opencode/skills/cdc-accesibilidad/SKILL.md` — **obligatoria**: el diálogo atrapa el foco y
    **Escape** lo cierra; el foco visible; 44 px; nada que dependa solo del color.
  - `.opencode/skills/cdc-dinero/SKILL.md` — **céntimos enteros**; la interfaz **no** reparte ni
    suma dinero.
  - `.opencode/skills/cdc-textos/SKILL.md` — los textos salen de `t("clave")`, **letra por letra** del
    prototipo.
- **Lo que ya existe** (míralo antes de escribir):
  - `app/src/ui/componentes.tsx`: **`Campo`**, **`Fila`**, **`FilaPersona`** y **`FilaMes`** (de
    **UI2.3**), **`DistintivoEstado`** (de **UI2.3**), **`TarjetaImporte`** (de **UI2.3**),
    **`SelectorOpciones`** (de **UI2.3**), **`Interruptor`**, **`Dialogo`**, **`Boton`**, **`Aviso`**,
    **`Ventana`**, **`VentanaFormulario`**, **`BarraConVolver`**.
  - `app/src/pantallas/responsables.tsx`: **`GastoPorAceptar`** (de **UI2.8**), que pinta el mismo
    detalle del gasto (el resumen, los responsables y los botones «Editar» y «Dejar el gasto»).
    En esta subtarea, la pantalla «Gasto» **reutiliza** ese contenido (o **lo mueve** aquí: elige
    **una** de las dos y **no** lo dejes duplicado en los dos ficheros).
  - `app/src/pantallas/nuevo-gasto.tsx`: **`NuevoGasto`** (de **UI2.7**), de donde sale el formulario
    de «Editar gasto» (es el **mismo formulario**, con los valores del gasto).
  - `app/src/pantallas/estados.tsx`: **`Cargando`**, **`ErrorDeCarga`**.
  - `app/src/carga.ts`: **`useCarga(cargar, deps)`**.
  - `app/src/App.tsx`: **`Dentro()`** (línea 42), donde se enrutan las pantallas.
  - `app/src/rutas.tsx`: **`volver(alternativa)`**.
  - `app/src/i18n/index.tsx`: **`useT()`** con `t`, `tn`, `euros` y `error`.
- **El núcleo** (`core/src/local/client.ts`):
  - **`expenses.get(houseId, expenseId)`**: el gasto.
  - **`expenses.update(houseId, expenseId, patch)`**: el patch admite `name?`, `amountCents?`,
    `frequency?`, `startPeriod?`, `active?`, `responsibles?: string[] | null`,
    `estimateMinCents?: number | null`, `estimateMaxCents?: number | null`, `seasons?: ExpenseSeason[]`,
    `split?: ExpenseSplit` y `correctPaid?: boolean`.
    - Con `active: false` se **deja** el gasto (deja de previzarse, pero lo ya pagado se queda).
    - Con `name` **y** `correctPaid: true`, si el gasto tiene cargos **pagados**, el núcleo **no**
      cambia el nombre de lo pagado: deja una **corrección pendiente** (es de **UI2.12**).
  - **`charges.list(houseId, { expenseId })`**: los cargos del gasto (sus meses, con su estado:
    `planned`, `paid` o `skipped`, y su `paymentId` / `paymentStatus`).
  - **`payments.list(houseId, { expenseId })`**: los pagos del gasto (para el «Gasto pagado»: cuándo se
    pagó y si salió del bote).
- **El prototipo** (`design/build/45-cambiar-gasto.js`):
  - **`contenidoGasto()`** (línea 72): el resumen `3,00 € · Cada mes · Variable`, la sección
    `Responsables` (una fila por persona con lo que le toca), la sección `Meses` (una fila por mes:
    el mes, lo que se prevé y su distintivo) y los botones `Editar` y `Dejar el gasto`.
  - **`contenidoEditarGasto()`** (línea 110): el aviso `Lo pagado no cambia. Lo previsto, desde
    diciembre de 2026, pasa a 4,50 €.`, el campo `Nombre`, los campos `Desde` y `Hasta` (el rango),
    el campo `Se prevé`, la etiqueta `¿Cada cuánto?` con su desplegable en `Cada mes`, el campo
    `Desde` (el mes) y la fila `Responsables` con el detalle `Todos`.
  - **`contenidoDejarElGasto()`** (línea 155): el mensaje del diálogo `Desde este mes ya no se
    prevé. Lo ya pagado se queda como está.`
  - **`contenidoGastoPagado()`** (línea 172): el importe `3,00 €`, el texto `Pagado el 3 de noviembre
    con el bote`, la sección `Responsables` (una fila por persona con lo que le toca) y el aviso
    `Ya está pagado: no se puede cambiar.`
- **La épica UI2** (`tasks/UI2-gastos-y-el-mes.md`): «**10 · Cambiar un gasto**: Gasto, Editar gasto,
  Dejar el gasto, Gasto pagado (`45`).»

## Ficheros

- `app/src/pantallas/gasto.tsx` — **nuevo**: `Gasto`, `EditarGasto` y `GastoPagado`.
- `app/src/pantallas/responsables.tsx` — **se toca**: `GastoPorAceptar` **delega** en la pantalla de
  «Gasto» (para no duplicar el contenido del gasto) — o **no se toca** si el contenido ya **no**
  está duplicado.
- `app/src/App.tsx` — **se toca**: se enrutan las pantallas.
- `app/src/i18n/es.ts` — **se toca**: las claves nuevas del contrato.
- `app/e2e/gastos.spec.ts` — **se toca**: se **añade** la parte del recorrido de esta subtarea (el
  fichero es de varias subtareas de UI2: **no** reescribas lo que haya).

**No** se tocan: `app/src/ui/*`, `app/src/estilos/*`, `app/src/i18n/ca.ts`, `app/src/i18n/en.ts`,
ni nada de `core/` o `design/`.

## Contrato

### Las rutas

| Ruta | Pantalla |
|---|---|
| `/casa/:id/gasto/:expenseId` | **Gasto** (el detalle) |
| `/casa/:id/gasto/:expenseId/editar` | **Editar gasto** |
| `/casa/:id/gasto/:expenseId/pagado/:periodo` | **Gasto pagado** |

**Ojo**: `/casa/:id/gasto/:expenseId` **ya existe** (la puso **UI2.8** para «Gasto por aceptar»): esta
subtarea **amplía** esa pantalla (o la **sustituye** por la de «Gasto», que pinte lo mismo). **No**
dejes dos pantallas distintas para la misma ruta.

### En `app/src/pantallas/gasto.tsx` (nuevo)

**1. `Gasto({ id, expenseId }: { id: string; expenseId: string })`** — el detalle del gasto:

- `Ventana` con `BarraConVolver` (título: el **nombre** del gasto) y `atras` = `/casa/<id>/gastos`.
- Carga: `cliente.expenses.get(id, expenseId)` y `cliente.charges.list(id, { expenseId })`.
- Los **cuatro** estados.
- El **resumen**: `{importe} · {frecuencia} · {categoría}` (con `euros()`).
- La sección **`Responsables`**: una fila por responsable (un `FilaPersona`), con **lo que le toca**:
  - la parte de esa persona en el cargo del mes (del `Charge.shares` del núcleo), con `euros()`.
  - si no hay cargo todavía: **no** se pinta la parte.
- La sección **`Meses`**: una fila por cargo (un `FilaMes`), con:
  - el **mes** (en minúscula con «de» y el año: `diciembre de 2026`),
  - lo que se prevé (`euros(cargo.amountCents)`),
  - el **distintivo**: `Previsto` (cargo previsto), `Pagado` (cargo pagado) o `No se paga` (cargo
    saltado).
- Los botones:
  - **`Editar`** (un `Boton` tipo `secundario`): lleva a `/casa/<id>/gasto/<expenseId>/editar`.
  - **`Dejar el gasto`** (un `Boton` tipo `fantasma`): abre un `Dialogo` con el mensaje
    `Desde este mes ya no se prevé. Lo ya pagado se queda como está.` y el botón de confirmar
    **`Dejarlo`**. Al confirmar: `await cliente.expenses.update(id, expenseId, { active: false })` y
    se vuelve a la lista.

**2. `EditarGasto({ id, expenseId }: { id: string; expenseId: string })`** — el formulario:

- `VentanaFormulario` con el título **`Editar «{nombre}»`** y `atras` =
  `/casa/<id>/gasto/<expenseId>`.
- Carga: `cliente.expenses.get(id, expenseId)`.
- El **aviso** (un `Aviso` tipo `info`) **arriba**:
  `Lo pagado no cambia. Lo previsto, desde {mes}, pasa a {importe}.`
  - El `{mes}` es el mes en curso (el primero que **no** está pagado), en minúscula con «de» y el
    año.
  - El `{importe}` es el importe **nuevo** (el que se está escribiendo), con `euros()`.
  - Si el importe **no** ha cambiado, el aviso dice `Lo pagado no cambia.` (solo esa parte).
- Los **campos** (los mismos que en «Nuevo gasto», con los valores del gasto):
  - `Nombre` (el nombre del gasto),
  - `Importe` (el importe, en euros),
  - `Desde` y `Hasta` (el rango, **solo** si el gasto es `variable` y tiene rango),
  - `Se prevé` (lo que se prevé, **solo** si el gasto es `variable`),
  - `¿Cada cuánto?` (el desplegable con las cinco opciones),
  - `Desde` (el mes en el que empieza: un `<input type="month">`).
  - Cada campo con su `<label>` y su error **debajo** (los mismos mensajes de **UI2.7**).
- **Guardar**: `await cliente.expenses.update(id, expenseId, { name, amountCents, frequency,
  startPeriod, estimateMinCents?, estimateMaxCents? })`.
  - El **nombre** del gasto, si el gasto tiene cargos **pagados**: el cambio del nombre **no** cambia
    lo pagado (el núcleo lo sabe). En esta subtarea, el campo «Nombre» se manda tal cual (sin
    `correctPaid`): el **núcleo** no cambia lo pagado, y la **corrección** de lo pagado es de
    **UI2.12**.
  - El botón va **deshabilitado** mientras se envía.
  - Si el núcleo lanza, el mensaje se enseña con `error(e)` (un `Aviso` arriba).

**3. `GastoPagado({ id, expenseId, periodo }: { id: string; expenseId: string; periodo: string })`** —
un mes ya pagado:

- `Ventana` con `BarraConVolver` (título: **`{gasto} · {mes}`**, por ejemplo `Jabón · noviembre de
  2026`) y `atras` = `/casa/<id>/gasto/<expenseId>`.
- Carga: `cliente.expenses.get(id, expenseId)`, `cliente.charges.list(id, { expenseId })` y
  `cliente.payments.list(id, { expenseId })`.
- El **importe** del mes (con `euros()`).
- El texto del pago: `Pagado el {fecha} {con o sin el bote}`:
  - la fecha es el `paidAt` del pago (el día, el mes y el año: `3 de noviembre de 2026`),
  - y, si el pago salió del **bote** (algún pagador con `userId === null`), el texto es
    `Pagado el {fecha} con el bote`; si no, `Pagado el {fecha}`.
- La sección **`Responsables`**: una fila por responsable con lo que le toca (del `Charge.shares`).
- El aviso: `Ya está pagado: no se puede cambiar.`
- **Sin botones**: lo pagado no se toca.

### Las claves de `app/src/i18n/es.ts`

**Se añaden** (estos textos, **letra por letra** del prototipo):

| Clave | Texto |
|---|---|
| `gasto.seccion.responsables` | `Responsables` |
| `gasto.seccion.meses` | `Meses` |
| `gasto.editar` | `Editar` |
| `gasto.dejar` | `Dejar el gasto` |
| `gasto.dejar.titulo` | `¿Dejar «{nombre}»?` |
| `gasto.dejar.mensaje` | `Desde este mes ya no se prevé. Lo ya pagado se queda como está.` |
| `gasto.dejar.confirmar` | `Dejarlo` |
| `gasto.editar.titulo` | `Editar «{nombre}»` |
| `gasto.editar.aviso` | `Lo pagado no cambia. Lo previsto, desde {mes}, pasa a {importe}.` |
| `gasto.editar.aviso.soloPagado` | `Lo pagado no cambia.` |
| `gasto.pagado.titulo` | `{gasto} · {mes}` |
| `gasto.pagado.conBote` | `Pagado el {fecha} con el bote` |
| `gasto.pagado.sinBote` | `Pagado el {fecha}` |
| `gasto.pagado.aviso` | `Ya está pagado: no se puede cambiar.` |
| `gasto.estado.previsto` | `Previsto` |

**Las claves nuevas van **solo** en `es.ts`**: `ca.ts` y `en.ts` **no se tocan**.

## Requisitos

1. `Gasto`, `EditarGasto` y `GastoPagado` están en `app/src/pantallas/gasto.tsx` y se enrutan con las
   rutas del contrato.
2. **No** hay dos pantallas para la misma ruta: el contenido del gasto **no** está duplicado en
   `responsables.tsx` y en `gasto.tsx`.
3. El resumen del gasto es `{importe} · {frecuencia} · {categoría}`.
4. La sección «Responsables» usa **la parte que da el núcleo** (`Charge.shares`), sin calcular nada.
5. La sección «Meses» tiene una fila por cargo, con el mes, lo previsto y su distintivo.
6. «Dejar el gasto» es un **diálogo** con el mensaje del prototipo y el botón `Dejarlo`, y manda
   `active: false`.
7. «Editar gasto» avisa **arriba** de qué va a cambiar, y los campos tienen sus `<label>` y sus
   errores debajo.
8. «Gasto pagado» **no** tiene botones y avisa `Ya está pagado: no se puede cambiar.`
9. Los **cuatro** estados están en las tres pantallas.
10. Las claves nuevas están **solo** en `es.ts`, con los textos **exactos** del contrato.
11. `ca.ts` y `en.ts` **no se tocan**; `make app-textos` **no falla**.
12. Los comentarios del código están en **castellano** y explican el porqué.

## Verificación

`make check && make app-check && make app-test && make app-textos && make app-e2e E2E=gastos`.

**El recorrido** (`app/e2e/gastos.spec.ts`), con el **nombre literal**: `se cambia un gasto`.

Lo que esta subtarea comprueba (al final del fichero, **añadido** a lo que haya):

- Se crea la cuenta (`crearCuenta`) y la casa (`crearCasa`).
- Se crea un gasto (como en **UI2.7**), se pulsa su fila y se ve el detalle: el resumen, la sección
  «Responsables» y la sección «Meses»; `revisar(page, "Gasto")`.
- Se pulsa «Editar»: se ve el formulario con el aviso arriba; se cambia el importe y se guarda; se
  vuelve al detalle y el importe **ha cambiado**.
- Se pulsa «Dejar el gasto»: sale el diálogo con su mensaje; se cancela (el botón «Cancelar»); se
  vuelve a abrir y se confirma con «Dejarlo»; se vuelve a la lista y el gasto **ya no sale** (está
  inactivo).
- `sinErrores(errores)` al final.

## Fuera de alcance

- **La corrección del nombre de lo pagado** (la casilla «Corregirlo también en lo pagado»): es de
  **UI2.12**.
- **Los precios por temporada**: son de **UI3**.
- **Aceptar y rechazar** un gasto: es de **UI2.8**.
- **Los textos en `ca.ts` y `en.ts`**: los traduce el principal por tandas.
- **El `README` de la app**: es de **UI2.14**.

## Informe

Los ficheros tocados, las claves añadidas, y la salida de `make check`, `make app-check`,
`make app-test`, `make app-textos` y `make app-e2e E2E=gastos`.

## Revisión (MiniMax‑M3)

- [ ] Las tres pantallas están en `app/src/pantallas/gasto.tsx` y se enrutan bien.
- [ ] El contenido del gasto **no** está duplicado en `responsables.tsx`.
- [ ] El resumen es `{importe} · {frecuencia} · {categoría}` y las partes de los responsables salen
      del **núcleo**.
- [ ] «Meses» tiene una fila por cargo, con el mes, lo previsto y su distintivo.
- [ ] «Dejar el gasto» es un diálogo con el mensaje exacto y el botón `Dejarlo`, y manda
      `active: false`.
- [ ] «Editar gasto» avisa **arriba** y guarda con `expenses.update`.
- [ ] «Gasto pagado» **no** tiene botones y avisa `Ya está pagado: no se puede cambiar.`
- [ ] Las claves nuevas están **solo** en `es.ts`, con los textos exactos; `ca.ts` y `en.ts` **no se
      han tocado**.
- [ ] El recorrido tiene el nombre literal del brief y pasa con axe (0 fallos) y sin errores en la
      consola.

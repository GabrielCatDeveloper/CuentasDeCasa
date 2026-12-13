---
id: UI2.13
titulo: Corregir el nombre de algo pagado: el formulario, la corrección pendiente y la que otra persona aprueba
estado: pendiente
quien: flash
padre: UI2
depende: UI2.3 UI2.9
intentos: 0
reintentos: 3
criterio: make check && make app-check && make app-test && make app-textos && test -f app/src/pantallas/corregir-nombre.tsx && grep -qF 'export function CorregirElNombre' app/src/pantallas/corregir-nombre.tsx && grep -qF 'export function CorreccionPendiente' app/src/pantallas/corregir-nombre.tsx && grep -qF 'export function CorreccionPorAprobar' app/src/pantallas/corregir-nombre.tsx && grep -qF 'corregir.nombre.titulo' app/src/i18n/es.ts && grep -qF 'corregir.nombre.ayuda' app/src/i18n/es.ts && grep -q 'se corrige el nombre de lo pagado' app/e2e/gastos.spec.ts
---

# Corregir el nombre de algo pagado

## Objetivo

Las pantallas del recorrido **10b · Corregir el nombre de algo pagado**:

1. **«Corregir el nombre»**: el nombre nuevo y si se corrige también en lo pagado.
2. **«Corrección pendiente»**: lo que ve quien la pidió (el nombre ya cambiado y los meses pagados
   esperando).
3. **«Corrección por aprobar»**: lo que ve **otra** persona de la casa, que la aprueba o la rechaza.

## Contexto

- **Skills que hay que leer antes de tocar nada**:
  - `.opencode/skills/cdc-frontend/SKILL.md` — la interfaz solo llama a `core/`; los **cuatro
    estados**; los formularios; el dinero.
  - `.opencode/skills/cdc-accesibilidad/SKILL.md` — **obligatoria**: el diálogo atrapa el foco y
    **Escape** lo cierra; el foco visible; 44 px.
  - `.opencode/skills/cdc-textos/SKILL.md` — los textos salen de `t("clave")`, **letra por letra** del
    prototipo.
- **Lo que ya existe** (míralo antes de escribir):
  - `app/src/ui/componentes.tsx`: **`Campo`**, **`Fila`**, **`FilaMes`** (de **UI2.3**),
    **`DistintivoEstado`** (de **UI2.3**), **`FilaPersona`** (de **UI2.3**), **`Avatar`**,
    **`Boton`**, **`Aviso`**, **`Ventana`**, **`VentanaFormulario`**, **`BarraConVolver`**.
  - `app/src/pantallas/gasto.tsx`: **`Gasto`**, **`EditarGasto`** y **`GastoPagado`** (de
    **UI2.9**), de donde se entra a esta pantalla.
  - `app/src/pantallas/estados.tsx`: **`Cargando`**, **`ErrorDeCarga`**.
  - `app/src/carga.ts`: **`useCarga(cargar, deps)`**.
  - `app/src/App.tsx`: **`Dentro()`** (línea 42), donde se enrutan las pantallas.
  - `app/src/rutas.tsx`: **`volver(alternativa)`**.
  - `app/src/i18n/index.tsx`: **`useT()`** con `t`, `tn`, `euros` y `error`.
- **El núcleo** (`core/src/local/client.ts`):
  - **`expenses.update(houseId, expenseId, patch)`**: con `name` **y** `correctPaid: true`, si el
    gasto tiene cargos **pagados**, el núcleo **no** cambia el nombre de lo pagado: deja una
    **corrección pendiente** (que otra persona de la casa tiene que aprobar). Si el gasto **no** tiene
    cargos pagados, el nombre se cambia **directamente** (y `correctPaid` da igual).
  - **`expenses.get(houseId, expenseId)`**: el gasto, con su `pendingNameCorrection`
    (`{ id, newName }` o `null`): la corrección **pendiente** que tiene.
  - **`nameCorrections.list(houseId, filter?)`**: las correcciones de la casa, con filtro
    `{ status?: "pending" | "approved" | "rejected" }`. Cada una es un `NameCorrection` con `id`,
    `target` (`"expense"` o `"charge"`), `expenseId`, `chargeId`, `oldName`, `newName`,
    **`chargesCount`** (a cuántos cargos pagados afecta), `status`, `requestedBy`, `decidedBy` y
    `createdAt`.
  - **`nameCorrections.approve(houseId, correctionId)`** y
    **`nameCorrections.reject(houseId, correctionId)`**: otra persona de la casa decide.
  - **`charges.list(houseId, { expenseId })`**: los meses del gasto (con su estado y su importe).
- **El prototipo** (`design/build/60-corregir-nombre.js`):
  - **`contenidoCorregirElNombre()`** (línea 22): el campo `Nombre` («Jabón de manos»), el aviso
    `Hay 3 meses ya pagados como «Jabon». Para corregirlo también ahí, otra persona de la casa tiene
    que aprobarlo.` y la fila con interruptor `Corregirlo también en lo pagado`.
  - **`contenidoCorreccionPendiente()`** (línea 52): el distintivo `Cambio de nombre por aprobar`, el
    texto `Los meses pagados siguen como «Jabon» hasta que otra persona lo apruebe.`, la sección
    `Meses` y las filas de los meses (el previsto y los pagados).
  - **`contenidoCorreccionPorAprobar()`** (línea 92): el avatar de quien la pidió, el texto
    `Ana quiere cambiar «Jabon» por «Jabón de manos» en 3 meses ya pagados.` y los botones `Aprobar` y
    `Rechazar`.
- **La épica UI2** (`tasks/UI2-gastos-y-el-mes.md`): «**10b · Corregir el nombre de algo pagado**
  (`60-corregir-nombre.js`).»

## Ficheros

- `app/src/pantallas/corregir-nombre.tsx` — **nuevo**: `CorregirElNombre`, `CorreccionPendiente` y
  `CorreccionPorAprobar`.
- `app/src/pantallas/gasto.tsx` — **se toca**: «Editar gasto» tiene el interruptor **«Corregirlo
  también en lo pagado»** (que lleva a esta pantalla).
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
| `/casa/:id/gasto/:expenseId/corregir-nombre` | **Corregir el nombre** |
| `/casa/:id/gasto/:expenseId/corregir-nombre/pendiente` | **Corrección pendiente** |
| `/casa/:id/correccion/:correctionId` | **Corrección por aprobar** |

### En `app/src/pantallas/corregir-nombre.tsx` (nuevo)

**1. `CorregirElNombre({ id, expenseId }: { id: string; expenseId: string })`**:

- `VentanaFormulario` con el título **`Editar «{nombre}»`** y `atras` =
  `/casa/<id>/gasto/<expenseId>`.
- Carga: `cliente.expenses.get(id, expenseId)` y `cliente.charges.list(id, { expenseId })`.
- Los **cuatro** estados.
- El campo `Nombre`: un `Campo` con el **nombre nuevo**.
  - Si está vacío: el error es el de `corregir.nombre.falta` (`Pon un nombre`), debajo de su campo.
- El **aviso** (un `Aviso` tipo `info`), **debajo** del campo:
  - Si el gasto tiene **meses pagados**: `Hay {n} meses ya pagados como «{nombreAntiguo}». Para
    corregirlo también ahí, otra persona de la casa tiene que aprobarlo.`
    - `{n}` es el número de cargos pagados del gasto (`charges.filter(c => c.status === "paid").length`).
    - `{nombreAntiguo}` es el nombre **actual** del gasto (el que tienen los meses pagados).
  - Si el gasto **no** tiene meses pagados: el aviso **no** se pinta.
- La **fila con interruptor** `Corregirlo también en lo pagado`: un `Interruptor` con la etiqueta
  **`Corregirlo también en lo pagado`**, con el valor inicial **encendido**.
- **Guardar**:
  - `await cliente.expenses.update(id, expenseId, { name: nombreNuevo, correctPaid: corregirEnLoPagado
    })`.
  - Si el gasto **tenía** meses pagados: se vuelve a `/casa/<id>/gasto/<expenseId>/corregir-nombre/pendiente`.
  - Si **no** tenía: se vuelve a `/casa/<id>/gasto/<expenseId>`.

**2. `CorreccionPendiente({ id, expenseId }: { id: string; expenseId: string })`** — lo que ve quien
pidió la corrección:

- `Ventana` con `BarraConVolver` (título: el **nombre nuevo** del gasto) y `atras` =
  `/casa/<id>/gasto/<expenseId>`.
- Carga: `cliente.expenses.get(id, expenseId)` y `cliente.charges.list(id, { expenseId })`.
- El **distintivo**: `Cambio de nombre por aprobar` (un `DistintivoEstado` de estado `pendiente`, con
  ese texto).
- El texto: `Los meses pagados siguen como «{nombreAntiguo}» hasta que otra persona lo apruebe.`
  - `{nombreAntiguo}`: el nombre que tenía el gasto **antes** del cambio. **Ojo**: el `Expense` **no**
    lo da: el `pendingNameCorrection` solo trae el `newName`. El nombre antiguo sale de
    **`nameCorrections.list(id, { status: "pending" })`**: la corrección de este gasto trae su
    `oldName`.
  - Si **no** hay ninguna corrección pendiente (porque otra persona ya la aprobó): el texto **no** se
    pinta y el distintivo **no** se pinta.
- La sección **`Meses`**: una fila por cargo (un `FilaMes`), con el mes, lo previsto y su distintivo.

**3. `CorreccionPorAprobar({ id, correctionId }: { id: string; correctionId: string })`** — lo que ve
**otra** persona de la casa:

- `Ventana` con `BarraConVolver` (título: **`Cambio de nombre`**) y `atras` = `/casa/<id>/gastos`.
- Carga: `cliente.nameCorrections.list(id, { status: "pending" })` y se busca la de `correctionId`.
  - Si **no** está (ya se decidió, o no existe): la pantalla pinta un `Aviso` con el mensaje de
    `error(e)` del núcleo y **no** los botones.
- El **avatar** de quien pidió la corrección (el `requestedBy.name`; si viene vacío,
  `t("comun.sinNombre")`) y, a su derecha, el texto:
  `{nombre} quiere cambiar «{nombreAntiguo}» por «{nombreNuevo}» en {n} meses ya pagados.`
  - `{n}` es el `chargesCount` de la corrección.
  - Si `{n}` es **1**, el texto es `{nombre} quiere cambiar «{nombreAntiguo}» por «{nombreNuevo}» en 1
    mes ya pagado.` (el **singular**): la clave del texto lleva una **variable** `{meses}` con el texto
    completo, y el plural se hace con `tn` (`correccion.texto.one` / `correccion.texto.other`).
- Los botones:
  - **`Aprobar`**: `await cliente.nameCorrections.approve(id, correctionId)` y se vuelve a
    `/casa/<id>/gastos`.
  - **`Rechazar`**: `await cliente.nameCorrections.reject(id, correctionId)` y se vuelve a
    `/casa/<id>/gastos`.
- **Quien pidió la corrección no puede aprobarla** (el núcleo lo rechaza con `own_correction`): la
  pantalla **no** le enseña el botón «Aprobar» (solo «Rechazar»). Se sabe quién la pidió con
  `correction.requestedBy.userId` y el id de quien mira (`cuenta.person.personId`).

### Las claves de `app/src/i18n/es.ts`

**Se añaden** (estos textos, **letra por letra** del prototipo):

| Clave | Texto |
|---|---|
| `corregir.titulo` | `Corregir el nombre` |
| `corregir.nombre` | `Nombre` |
| `corregir.nombre.falta` | `Pon un nombre` |
| `corregir.nombre.titulo` | `Editar «{nombre}»` |
| `corregir.nombre.aviso` | `Hay {n} meses ya pagados como «{nombre}». Para corregirlo también ahí, otra persona de la casa tiene que aprobarlo.` |
| `corregir.nombre.enLoPagado` | `Corregirlo también en lo pagado` |
| `corregir.pendiente.titulo` | `Cambio de nombre por aprobar` |
| `corregir.pendiente.texto` | `Los meses pagados siguen como «{nombre}» hasta que otra persona lo apruebe.` |
| `corregir.porAprobar.titulo` | `Cambio de nombre` |
| `corregir.texto.one` | `{nombre} quiere cambiar «{antiguo}» por «{nuevo}» en 1 mes ya pagado.` |
| `corregir.texto.other` | `{nombre} quiere cambiar «{antiguo}» por «{nuevo}» en {n} meses ya pagados.` |
| `corregir.aprobar` | `Aprobar` |
| `corregir.rechazar` | `Rechazar` |

**Las claves nuevas van **solo** en `es.ts`**: `ca.ts` y `en.ts` **no se tocan**.

## Requisitos

1. Las tres pantallas están en `app/src/pantallas/corregir-nombre.tsx` y se enrutan con las rutas del
   contrato.
2. «Corregir el nombre» avisa **solo** si el gasto tiene meses pagados, con el texto del prototipo y
   el número de meses.
3. El interruptor «Corregirlo también en lo pagado» manda **`correctPaid: true`** junto al nombre
   nuevo.
4. «Corrección pendiente» pinta el distintivo y el texto **solo** si la corrección **sigue
   pendiente** (el `pendingNameCorrection` del gasto).
5. El nombre antiguo sale de **`nameCorrections.list`**, no se inventa.
6. «Corrección por aprobar» pinta el texto con el **singular** si es un mes y con el **plural** si son
   varios, y **no** le enseña «Aprobar» a quien la pidió.
7. Los **cuatro** estados están.
8. Las claves nuevas están **solo** en `es.ts`, con los textos **exactos** del contrato.
9. `ca.ts` y `en.ts` **no se tocan**; `make app-textos` **no falla**.
10. Los comentarios del código están en **castellano** y explican el porqué.

## Verificación

`make check && make app-check && make app-test && make app-textos && make app-e2e E2E=gastos`.

**El recorrido** (`app/e2e/gastos.spec.ts`), con el **nombre literal**: `se corrige el nombre de lo
pagado`.

Lo que esta subtarea comprueba (al final del fichero, **añadido** a lo que haya):

- Se crea la cuenta (`crearCuenta`) y la casa (`crearCasa`).
- Se crea un gasto, se le paga un mes (desde el mes, como en **UI2.10**), se entra en el gasto y se
  pulsa «Editar»: el interruptor «Corregirlo también en lo pagado» está.
- Se pulsa el interruptor: se llega a «Corregir el nombre», con el aviso de los meses pagados;
  `revisar(page, "Corregir el nombre")`.
- Se escribe el nombre nuevo y se guarda: se llega a «Corrección pendiente», con el distintivo y el
  texto; `revisar(page, "Corrección pendiente")`.
- `sinErrores(errores)` al final.

**Lo que necesita dos personas** (que otra persona apruebe) **no** se comprueba aquí: es de **UI4**.

## Fuera de alcance

- **Que otra persona apruebe la corrección** (de verdad, en otro dispositivo): es de **UI4**.
- **El precio sugerido**: es de **UI2.14**.
- **El plan de pagos**: es de **UI2.15**.
- **Los textos en `ca.ts` y `en.ts`**: los traduce el principal por tandas.
- **El `README` de la app**: es de **UI2.16**.

## Informe

Los ficheros tocados, las claves añadidas, y la salida de `make check`, `make app-check`,
`make app-test`, `make app-textos` y `make app-e2e E2E=gastos`.

## Revisión (MiniMax‑M3)

- [ ] Las tres pantallas están en `app/src/pantallas/corregir-nombre.tsx` y se enrutan bien.
- [ ] El aviso sale **solo** si hay meses pagados, con el texto y el número exactos.
- [ ] El interruptor manda `correctPaid: true` con el nombre nuevo.
- [ ] «Corrección pendiente» pinta el distintivo y el texto **solo** si sigue pendiente.
- [ ] El nombre antiguo sale de `nameCorrections.list`.
- [ ] El texto del plural usa `tn` (1 mes / n meses), y **quien pidió** la corrección **no** ve
      «Aprobar».
- [ ] Las claves nuevas están **solo** en `es.ts`, con los textos exactos; `ca.ts` y `en.ts` **no se
      han tocado**.
- [ ] El recorrido tiene el nombre literal del brief y pasa con axe (0 fallos) y sin errores en la
      consola.

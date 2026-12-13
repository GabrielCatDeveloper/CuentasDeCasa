---
id: UI2.8
titulo: Los responsables y el reparto de un gasto: la pantalla de «Responsables y reparto» y el aceptar y el rechazar
estado: pendiente
quien: flash
padre: UI2
depende: UI2.2 UI2.3 UI2.7
intentos: 0
reintentos: 3
criterio: make check && make app-check && make app-test && make app-textos && test -f app/src/pantallas/responsables.tsx && grep -qF 'export function RepartoDelGasto' app/src/pantallas/responsables.tsx && grep -qF 'export function GastoPorAceptar' app/src/pantallas/responsables.tsx && grep -qF 'export function TeTocaAceptar' app/src/pantallas/responsables.tsx && grep -qF 'responsables.explicacion' app/src/i18n/es.ts && grep -qF 'responsables.aceptar' app/src/i18n/es.ts && grep -q 'se eligen los responsables de un gasto' app/e2e/gastos.spec.ts
---

# Los responsables y el reparto de un gasto

## Objetivo

Tres pantallas (y un diálogo) del recorrido **8 · Añadir un gasto**:

1. **«Responsables y reparto»**: quién se hace responsable del gasto (el interruptor «Todos los
   que participan» y la fila de cada persona con su casilla) y **cómo se reparte** (las dos
   opciones: `reparto.shares.opcion` y `reparto.income.opcion`).
2. **«Gasto por aceptar»**: el gasto que ya cuenta, con quién falta por aceptarlo.
3. **«Te toca aceptar»** (con su diálogo de **«Rechazar el gasto»**): lo que ve la persona a la
   que han puesto como responsable.

## Contexto

- **Skills que hay que leer antes de tocar nada**:
  - `.opencode/skills/cdc-frontend/SKILL.md` — la interfaz solo llama a `core/`; los **cuatro
    estados**; los formularios; el dinero.
  - `.opencode/skills/cdc-accesibilidad/SKILL.md` — **obligatoria**: el diálogo **atrapa el foco** y
    **Escape** lo cierra; el foco visible; 44 px; el estado **no** se dice solo con el color (el
    distintivo lleva icono y texto).
  - `.opencode/skills/cdc-dinero/SKILL.md` — **céntimos enteros**; la interfaz **no** reparte dinero:
    lo que le toca a cada uno lo dice el núcleo (el `Charge.shares`).
  - `.opencode/skills/cdc-textos/SKILL.md` — los textos salen de `t("clave")`, **letra por letra** del
    prototipo.
- **Lo que ya existe** (míralo antes de escribir):
  - `app/src/ui/componentes.tsx`: **`Campo`**, **`Fila`**, **`FilaPersona`** (de **UI2.3**),
    **`DistintivoEstado`** (de **UI2.3**), **`TarjetaImporte`** (de **UI2.3**), **`Interruptor`**,
    **`Segmentos`**, **`Dialogo`**, **`Boton`**, **`Aviso`**, **`Ventana`**, **`BarraConVolver`**.
  - `app/src/pantallas/nuevo-gasto.tsx`: **`NuevoGasto`** y **`RepartoDelGasto`** (de **UI2.7**). En
    esta subtarea, `RepartoDelGasto` **se mueve** aquí (de `nuevo-gasto.tsx`), y `nuevo-gasto.tsx` la
    **importa** de aquí.
  - `app/src/pantallas/estados.tsx`: **`Cargando`**, **`ErrorDeCarga`**.
  - `app/src/carga.ts`: **`useCarga(cargar, deps)`**.
  - `app/src/App.tsx`: **`Dentro()`** (línea 42), donde se enrutan las pantallas.
  - `app/src/rutas.tsx`: **`volver(alternativa)`**, **`Enlace`**.
  - `app/src/i18n/index.tsx`: **`useT()`** con `t`, `tn`, `euros` y `error`.
- **El núcleo** (`core/src/local/client.ts`):
  - **`expenses.get(houseId, expenseId)`**: el gasto, con su `responsibleMode` (`"all"` o
    `"chosen"`), sus `responsibles` (cada uno con `userId`, `name` y `status`: `"pending"`,
    `"accepted"` o `"rejected"`), su `split`, su `amountCents`, su `category`, su `frequency` y su
    `estimateMinCents` / `estimateMaxCents`.
  - **`expenses.update(houseId, expenseId, patch)`**: el patch admite `responsibles?: string[] |
    null` (los ids de los responsables; `null` = todos los que participan) y `split?: ExpenseSplit`.
  - **`expenses.accept(houseId, expenseId)`** y **`expenses.reject(houseId, expenseId)`**: aceptar o
    rechazar ser responsable del gasto.
  - **`charges.list(houseId, { expenseId })`**: los cargos del gasto, con sus `shares` (cada parte con
    `userId`, `name` y `amountCents`): es de ahí lo que le toca a cada uno.
  - **`members.list(houseId)`**: los miembros de la casa (para las filas de personas).
- **El prototipo** (`design/build/44-responsables.js`):
  - **`contenidoResponsables()`** (línea 102): el texto
    `¿Quién se hace responsable de este gasto? Tendrán que aceptarlo; mientras tanto, ya cuenta.`,
    el interruptor **`Todos los que participan`** y una fila por persona (con su casilla marcada o
    sin marcar). La fila de quien mira la pantalla lleva el estado **`Tú`**.
  - **`contenidoGastoPorAceptar()`** (línea 130): el resumen `12,99 € · Cada mes · Variable`, la
    sección `Responsables`, una fila por responsable con su distintivo (`Aceptado` o `Por aceptar`),
    el aviso `Ya cuenta: si Bea lo rechaza, sale del reparto.` y los botones `Editar` y `Dejar el
    gasto`.
  - **`contenidoTeTocaAceptar()`** (línea 161): el aviso `Ana te ha puesto como responsable de
    «Netflix».`, la tarjeta `Te tocaría` con el importe y el apoyo `Al mes, de 12,99 €`, y los
    botones `Aceptar` y `Rechazar`.
  - **`contenidoRechazarElGasto()`** (línea 188): el mensaje del diálogo
    `Saldrás del reparto y se repartirá entre los demás responsables.`
- **La épica UI2** (`tasks/UI2-gastos-y-el-mes.md`):
  - «Lo que necesite **dos personas** (aceptar o rechazar un gasto, correcciones por aprobar) se
    comprueba en el recorrido con lo que ve **quien lo crea**; lo de la otra persona, con tests de la
    lógica si la hay. Sincronizar dos dispositivos es de UI4.»

## Ficheros

- `app/src/pantallas/responsables.tsx` — **nuevo**: `RepartoDelGasto`, `GastoPorAceptar` y
  `TeTocaAceptar`.
- `app/src/pantallas/nuevo-gasto.tsx` — **se toca**: `RepartoDelGasto` **se mueve** a
  `responsables.tsx` (aquí solo se **importa** y se **re-exporta**, para no romper lo que importen
  los demás).
- `app/src/App.tsx` — **se toca**: se enrutan las tres pantallas.
- `app/src/i18n/es.ts` — **se toca**: las claves nuevas del contrato.
- `app/e2e/gastos.spec.ts` — **se toca**: se **añade** la parte del recorrido de esta subtarea (el
  fichero es de varias subtareas de UI2: **no** reescribas lo que haya).

**No** se tocan: `app/src/ui/*`, `app/src/estilos/*`, `app/src/i18n/ca.ts`, `app/src/i18n/en.ts`,
ni nada de `core/` o `design/`.

## Contrato

### Las rutas

| Ruta | Pantalla |
|---|---|
| `/casa/:id/gasto/nuevo/reparto` | **Responsables y reparto** |
| `/casa/:id/gasto/:expenseId` | **Gasto por aceptar** (o el detalle del gasto) |
| `/casa/:id/gasto/:expenseId/aceptar` | **Te toca aceptar** |

### En `app/src/pantallas/responsables.tsx` (nuevo)

**1. `RepartoDelGasto({ id }: { id: string })`** — los responsables y el reparto del gasto **nuevo**:

- `VentanaFormulario` con el título **`Responsables y reparto`** (la clave `gastos.nuevo.reparto`, la
  misma que usa la fila de «Nuevo gasto») y `atras` = `/casa/<id>/gasto/nuevo`.
- Carga: `cliente.members.list(id)` (las personas) y `cliente.houses.get(id)` (el reparto por defecto
  de la casa).
- El texto de arriba (un `<p>`):
  `¿Quién se hace responsable de este gasto? Tendrán que aceptarlo; mientras tanto, ya cuenta.`
- **El interruptor «Todos los que participan»**: un `Interruptor` con la etiqueta
  **`Todos los que participan`**.
  - **Encendido**: el gasto es de todos los que participan (`responsibleMode: "all"`): las filas de
    las personas salen **sin casilla** (no se puede elegir a quién) y el interruptor no se puede
    apagar.
  - **Apagado**: cada persona sale con su **casilla** (marcada si es responsable) y se puede marcar y
    desmarcar.
  - El interruptor **apagado** es el estado inicial **si** el usuario ha marcado a alguien
    explícitamente; si no ha marcado a nadie, el interruptor sale **encendido** (el gasto es de
    todos, que es el comportamiento del núcleo: sin `responsibles`, el gasto es de todos).
- **Una fila por persona** (un `FilaPersona`): el avatar, el **nombre** y, a la derecha, el estado
  **`Tú`** si es quien mira la pantalla.
  - Las personas son las que **participan** (`participates: true`), en el orden en que las da el
    núcleo.
- **El reparto del gasto**: un `Segmentos` con la etiqueta **`Cómo se reparte`** y las **dos**
  opciones:
  - `reparto.shares.opcion` (`Por porcentajes`),
  - `reparto.income.opcion` (`Equitativo (por ingresos)`).
  - El valor inicial es el de la casa para el tipo del gasto: `fixedSplit` si el gasto es fijo,
    `variableSplit` si es variable.
- **Guardar** (`VentanaFormulario`):
  - `await cliente.expenses.update(<id del gasto>, { responsibles, split })`.
    - `responsibles`: `null` si el interruptor está **encendido** (el gasto es de todos), o la lista
      de los ids de las personas marcadas si está **apagado**.
    - `split`: el modo elegido.
  - **Ojo**: el gasto **aún no existe** mientras se está eligiendo (la pantalla de «Nuevo gasto» aún
    no ha guardado). Por eso **el reparto se guarda en la pantalla de «Nuevo gasto»**, no aquí:
    esta pantalla **guarda en el `localStorage`** (la clave `cuentasdecasa.reparto`) el `split` y los
    responsables elegidos, y **vuelve** a `/casa/<id>/gasto/nuevo`, que **lee** esa clave al abrirse.
    - La clave del `localStorage` es **`cuentasdecasa.reparto`** y su valor es un **JSON** con
      `{ split: "income" | "shares"; responsibles: string[] | null }`.
    - Si la clave **no** está, «Nuevo gasto» usa el reparto por defecto de la casa y `responsibles`
      `null`.
    - La clave se **borra** cuando el gasto se **crea** (en `NuevoGasto`).
  - El botón va **deshabilitado** mientras se envía.

**2. `GastoPorAceptar({ id, expenseId }: { id: string; expenseId: string })`** — el gasto que ya
cuenta:

- `Ventana` con `BarraConVolver` (título: el **nombre** del gasto) y `atras` = `/casa/<id>/gastos`.
- Carga: `cliente.expenses.get(id, expenseId)` y `cliente.charges.list(id, { expenseId })`.
- El **resumen**: `{importe} · {frecuencia} · {categoría}` (por ejemplo `12,99 € · Cada mes ·
  Variable`), con el importe con `euros()`.
- La sección **`Responsables`**: una fila por responsable (un `FilaPersona` sin casilla), con su
  distintivo:
  - `status === "accepted"` → el distintivo **`Aceptado`** (estado `pagado`),
  - `status === "pending"` → el distintivo **`Por aceptar`** (estado `pendiente`),
  - `status === "rejected"` → el distintivo **`Rechazado`** (estado `noSePaga`… **no**: el estado
    que hay es `noSePaga` («No se paga»)). **Usa el distintivo de `pendiente`** con el texto
    **`Rechazado`**.
- El aviso (si queda alguien **por aceptar**): `Ya cuenta: si Bea lo rechaza, sale del reparto.`
  (con el nombre de esa persona).
- Los botones **`Editar`** y **`Dejar el gasto`** (los de **UI2.9**: mientras esa ruta no exista, el
  botón «Editar» **no** lleva a ningún sitio; «Dejar el gasto» **tampoco**).

**3. `TeTocaAceptar({ id, expenseId }: { id: string; expenseId: string })`** — lo que ve la persona a
la que la han puesto:

- `Ventana` con `BarraConVolver` (título **`Te toca aceptar`**) y `atras` = `/casa/<id>/gastos`.
- Carga: `cliente.expenses.get(id, expenseId)` y `cliente.charges.list(id, { expenseId })`.
- **Si quien mira la pantalla NO tiene el gasto pendiente de aceptar**: la pantalla **no** pinta el
  aviso ni los botones: solo el resumen y la lista de responsables (con sus distintivos). (Es lo que
  ve quien ya lo aceptó o lo rechazó.)
- El aviso: `{nombre} te ha puesto como responsable de «{gasto}».` (el nombre de quien lo puso: el
  que aparece en `responsibles` con `status: "pending"` y que **no** es quien mira… **no**: el aviso
  lo dice quien lo puso, y eso el núcleo **no lo da**: `Expense` **no** tiene el autor del gasto. Por
  eso el aviso es **`Te toca aceptar de «{gasto}».`** — con el texto de la clave
  `responsables.teToca`.)
- La tarjeta `Te tocaría`: un `TarjetaImporte` con la etiqueta **`Te tocaría`**, el importe (lo que
  le toca de verdad: la parte de esa persona en el cargo del mes, del `Charge.shares`) y el apoyo
  `Al mes, de {importe}` (el importe del gasto).
  - La parte sale del **núcleo**: `charges.list(id, { expenseId })` → el cargo → sus `shares` → la
    parte de quien mira (`share.amountCents`). **La interfaz no reparte nada.**
  - Si no hay cargo todavía (el gasto se acaba de crear), **no** se pinta la tarjeta.
- Los botones:
  - **`Aceptar`**: `await cliente.expenses.accept(id, expenseId)` y se vuelve a la lista.
  - **`Rechazar`**: abre un `Dialogo` con el mensaje
    `Saldrás del reparto y se repartirá entre los demás responsables.` y los botones `Rechazar` y
    `Cancelar`. Al confirmar: `await cliente.expenses.reject(id, expenseId)` y se vuelve a la lista.

### Las claves de `app/src/i18n/es.ts`

**Se añaden** (estos textos, **letra por letra** del prototipo):

| Clave | Texto |
|---|---|
| `responsables.explicacion` | `¿Quién se hace responsable de este gasto? Tendrán que aceptarlo; mientras tanto, ya cuenta.` |
| `responsables.todos` | `Todos los que participan` |
| `responsables.tu` | `Tú` |
| `responsables.comoSeReparte` | `Cómo se reparte` |
| `responsables.seccion` | `Responsables` |
| `responsables.aceptado` | `Aceptado` |
| `responsables.porAceptar` | `Por aceptar` |
| `responsables.rechazado` | `Rechazado` |
| `responsables.aviso` | `Ya cuenta: si {nombre} lo rechaza, sale del reparto.` |
| `responsables.teToca` | `Te toca aceptar de «{gasto}».` |
| `responsables.teToca.importe` | `Te tocaría` |
| `responsables.teToca.apoyo` | `Al mes, de {importe}` |
| `responsables.aceptar` | `Aceptar` |
| `responsables.rechazar` | `Rechazar` |
| `responsables.rechazar.mensaje` | `Saldrás del reparto y se repartirá entre los demás responsables.` |

**El título de la pantalla («Responsables y reparto») y el detalle «Todos»** son las claves
`gastos.nuevo.reparto` y `gastos.nuevo.reparto.todos` que **añadió UI2.7**: **no se añaden claves
nuevas** para esos dos textos (así los dos sitios usan la **misma** clave).

**Las claves nuevas van **solo** en `es.ts`**: `ca.ts` y `en.ts` **no se tocan**.

## Requisitos

1. `RepartoDelGasto`, `GastoPorAceptar` y `TeTocaAceptar` están en
   `app/src/pantallas/responsables.tsx` y se enrutan con las rutas del contrato.
2. `nuevo-gasto.tsx` **re-exporta** `RepartoDelGasto` (para no romper lo que importen los demás) y
   **no** la define.
3. La pantalla de repartos tiene el interruptor «Todos los que participan», una fila por persona
   (con casilla si el interruptor está apagado) y las **dos** opciones de reparto.
4. El reparto y los responsables se guardan en el **`localStorage`** (clave
   `cuentasdecasa.reparto`) y «Nuevo gasto» los lee y los manda en `expenses.create`; la clave se
   borra al crear el gasto.
5. El interruptor **encendido** guarda `responsibles: null` (el gasto es de todos).
6. El resumen del gasto es `{importe} · {frecuencia} · {categoría}`.
7. Cada responsable lleva su distintivo (`Aceptado`, `Por aceptar` o `Rechazado`): el estado **no**
   se dice solo con el color.
8. La tarjeta «Te tocaría» usa la parte que da el **núcleo** (`Charge.shares`), **no** un cálculo de
   la interfaz.
9. El diálogo de «Rechazar el gasto» **atrapa el foco** y **Escape** lo cierra (`Dialogo` ya lo
   hace).
10. Los cuatro estados están en las tres pantallas.
11. Las claves nuevas están **solo** en `es.ts`, con los textos **exactos** del contrato.
12. `ca.ts` y `en.ts` **no se tocan**; `make app-textos` **no falla**.
13. Los comentarios del código están en **castellano** y explican el porqué.

## Verificación

`make check && make app-check && make app-test && make app-textos && make app-e2e E2E=gastos`.

**El recorrido** (`app/e2e/gastos.spec.ts`), con el **nombre literal**: `se eligen los responsables
de un gasto`.

Lo que esta subtarea comprueba (al final del fichero, **añadido** a lo que haya):

- Se crea la cuenta (`crearCuenta`) y la casa (`crearCasa`).
- Se llega a «Nuevo gasto» y se pulsa la fila «Responsables y reparto»: sale la pantalla de
  responsables con el interruptor «Todos los que participan» y las filas de las personas;
  `revisar(page, "Responsables y reparto")`.
- Se **apaga** el interruptor, se marca a una persona y se guarda: se vuelve al formulario de «Nuevo
  gasto» y el detalle de la fila «Responsables y reparto» **cambia** (ya no dice «Todos»).
- Se guarda el gasto: sale en la lista, con el distintivo «{nombre} tiene que aceptarlo» (la fila
  de la lista de gastos de **UI2.5**).
- Se entra en el gasto (pulsando su fila): se ve el resumen, la sección «Responsables» y los
  distintivos; `revisar(page, "Gasto por aceptar")`.
- `sinErrores(errores)` al final.

**Lo que necesita dos personas** (aceptar o rechazar) **no** se comprueba aquí: es de **UI4**
(sincronizar dos dispositivos). Lo que sí se comprueba es **lo que ve quien lo crea**.

## Fuera de alcance

- **Sincronizar dos dispositivos** (aceptar y rechazar de verdad): es de **UI4**.
- **La pantalla de «Editar gasto»** y **«Dejar el gasto»** (los botones de «Gasto por aceptar»): es
  de **UI2.9**.
- **Los precios por temporada**: son de **UI3**.
- **Los textos en `ca.ts` y `en.ts`**: los traduce el principal por tandas.
- **El `README` de la app**: es de **UI2.14**.

## Informe

Los ficheros tocados, las claves añadidas, y la salida de `make check`, `make app-check`,
`make app-test`, `make app-textos` y `make app-e2e E2E=gastos`.

## Revisión (MiniMax‑M3)

- [ ] Las tres pantallas están en `app/src/pantallas/responsables.tsx` y se enrutan bien.
- [ ] `nuevo-gasto.tsx` **re-exporta** `RepartoDelGasto` y **no** la define.
- [ ] La pantalla de repartos tiene el interruptor, las filas con casilla y las **dos** opciones de
      reparto.
- [ ] El reparto y los responsables se guardan en el `localStorage` (clave
      `cuentasdecasa.reparto`), «Nuevo gasto» los lee y los manda, y la clave se borra al crear el
      gasto.
- [ ] El interruptor **encendido** guarda `responsibles: null`.
- [ ] El resumen es `{importe} · {frecuencia} · {categoría}` y cada responsable lleva su distintivo.
- [ ] La tarjeta «Te tocaría» usa la parte del **núcleo** (`Charge.shares`), sin calcular nada.
- [ ] El diálogo de rechazar **atrapa el foco** y **Escape** lo cierra.
- [ ] Las claves nuevas están **solo** en `es.ts`, con los textos exactos; `ca.ts` y `en.ts` **no se
      han tocado**.
- [ ] El recorrido tiene el nombre literal del brief y pasa con axe (0 fallos) y sin errores en la
      consola.

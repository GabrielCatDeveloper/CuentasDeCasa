---
id: UIX.2
titulo: El control segmentado en las pantallas que ya lo usan: el filtro de gastos, el tipo de gasto nuevo, el rol de añadir a alguien y el origen del dinero del pago
estado: pendiente
quien: flash
padre: UIX
depende: UIX.1
intentos: 0
reintentos: 3
criterio: make check && make app-check && make app-test && make app-textos && grep -qF 'ControlSegmentado' app/src/pantallas/gastos.tsx && grep -qF 'ControlSegmentado' app/src/pantallas/nuevo-gasto.tsx && grep -qF 'ControlSegmentado' app/src/pantallas/miembros.tsx && grep -qF 'ControlSegmentado' app/src/pantallas/origen-pago.tsx && grep -q 'las pestañas de gastos y de pagos' app/e2e/gastos.spec.ts && grep -q 'se crea un gasto fijo' app/e2e/gastos.spec.ts && grep -q 'un pago entre varios' app/e2e/mes.spec.ts
---

# El control segmentado en las pantallas que ya lo usan

## Objetivo

Sustituir el **desplegable abierto** (y, en algunos sitios, el `Segmentos` de los formularios de
editar) por el **control segmentado** de D13 en las **cuatro** pantallas de la app que hoy eligen
entre pocas opciones con un desplegable:

1. El **filtro por tipo** de la pantalla «Gastos» (hoy: `SelectorOpciones`, en
   `app/src/pantallas/gastos.tsx`, función `FiltroTipo`).
2. El **tipo de gasto** de «Nuevo gasto» (hoy: `Segmentos`, en
   `app/src/pantallas/nuevo-gasto.tsx`).
3. El **rol** de «Añadir a alguien» (hoy: `Segmentos`, en `app/src/pantallas/miembros.tsx`).
4. El **origen del dinero** del pago (hoy: `Segmentos`, en `app/src/pantallas/origen-pago.tsx`,
   en `DeDondeHaSalidoElDinero` y en `PagadoEntreVarios`).

**Lo que NO cambia**: las opciones, sus textos, sus valores y lo que hace cada una. Solo cambia
**cómo se elige**.

**Lo que NO se toca**: los `Segmentos` de **editar** (el rol de un miembro en `FichaMiembro`, el
reparto en `RepartoDelGasto`, el reparto de la casa en `EditarCasa`, el idioma en `TuCuenta`): en
el prototipo esos siguen siendo el `Selector` y el `Selector` **cerrado**, y no son el «Selector
abierto» que D13 cambia.

## Contexto

- **Skills que hay que leer antes de tocar nada**:
  - `.opencode/skills/cdc-frontend/SKILL.md` — los componentes del prototipo, los cuatro estados,
    la accesibilidad.
  - `.opencode/skills/cdc-accesibilidad/SKILL.md` — **obligatoria**: el control segmentado es un
    grupo de radios: `role="radiogroup"`, un solo tabulador, flechas, foco visible.
  - `.opencode/skills/cdc-textos/SKILL.md` — los textos no cambian: son los que ya hay.
  - `.opencode/skills/cdc-ux/SKILL.md` — «Un solo control para elegir entre pocas opciones».
- **El componente** (`ControlSegmentado`) lo deja **UIX.1** en `app/src/ui/componentes.tsx`: léete
  **su contrato** en `tasks/UIX.1-los-componentes-de-la-pasada-de-ux.md` antes de usarlo.
- **Lo que hay hoy** (léelo antes de escribir):
  - `app/src/pantallas/gastos.tsx`:
    - `FiltroTipo` (línea 125): un `SelectorOpciones` con la etiqueta `t("gastos.filtro")` y las
      **cuatro** opciones (`todos`, `fixed`, `variable`, `assigned`), con los textos
      `t("gastos.filtro.todos")`, `t("gastos.filtro.fijos")`, `t("gastos.filtro.variables")` y
      `t("gastos.filtro.puntuales")`.
    - El filtro se pinta en `Gastos` (línea 75) **y** en `SinGastos` (línea 115).
    - `categoriaDelFiltro` (línea 150): el filtro se aplica en la **vista** («Todos» no es una
      categoría).
  - `app/src/pantallas/nuevo-gasto.tsx`:
    - `FormularioNuevoGasto` (línea 97): el `Segmentos` del tipo (línea 253), con la etiqueta
      `t("gastos.nuevo.tipo")` y las **tres** opciones `fixed` / `variable` / `assigned` (con los
      textos `t("gastos.nuevo.tipo.fijo")`, `t("gastos.nuevo.tipo.variable")` y
      `t("gastos.nuevo.tipo.puntual")`).
    - El tipo decide qué campos salen (`esVariable`, `esPuntual`) y el reparto por defecto
      (`repartoPorDefecto`, línea 62) y el `useEffect` de las líneas 133–145.
  - `app/src/pantallas/miembros.tsx`:
    - `AnadirAlguien` (línea 100): el `Segmentos` del rol (línea 140), con la etiqueta
      `t("anadir.rol")` y las opciones de `opcionesDeRol(t)` (línea 95): `member`, `editor`,
      `admin` (con los textos `t("rol.member")`, `t("rol.editor")`, `t("rol.admin")`).
  - `app/src/pantallas/origen-pago.tsx`:
    - `DeDondeHaSalidoElDinero` (línea 50): el `Segmentos` del origen (línea 123), con la etiqueta
      `t("pago.origen.titulo")` y las **dos** opciones `bote` / `alguien` (con los textos
      `t("pago.origen.bote")` y `t("pago.origen.alguien")`).
    - `PagadoEntreVarios` (línea 169): **otro** `Segmentos` del mismo origen (línea 268), con
      `valor="alguien"` fijo y un `onCambio` que **lleva** a la pantalla del origen
      (`ir(rutaOrigen(id, chargeId))`).
- **El prototipo** (D13, ya hecho): el `Control segmentado` sustituye al `Selector` en `Gastos`,
  `Nuevo gasto`, `Añadir a alguien`, `¿De dónde ha salido el dinero?` y `Pagado entre varios`
  (epica D13, punto 1). El `Selector` **se queda** para las listas largas («¿Cada cuánto?», el
  rol en `Miembro`).
- **Lo que decide la épica** (`tasks/UIX-la-app-con-la-pasada-de-ux.md`, punto 2) y
  `tasks/UIX-notas.md`, punto 6.

## Ficheros

- `app/src/pantallas/gastos.tsx` — **se toca**: `FiltroTipo`.
- `app/src/pantallas/nuevo-gasto.tsx` — **se toca**: el `Segmentos` del tipo.
- `app/src/pantallas/miembros.tsx` — **se toca**: el `Segmentos` del rol de «Añadir a alguien».
- `app/src/pantallas/origen-pago.tsx` — **se toca**: los dos `Segmentos` del origen.
- `app/e2e/gastos.spec.ts` — **se toca**: el recorrido que pasa por el filtro y por el tipo.
- `app/e2e/mes.spec.ts` — **se toca**: el recorrido que pasa por el origen del dinero.

**No** se tocan: `app/src/ui/*` (el componente lo deja **UIX.1**), `app/src/pantallas/porcentajes.tsx`,
`app/src/pantallas/responsables.tsx`, `app/src/pantallas/gasto.tsx`, `app/src/pantallas/cuenta.tsx`,
`app/src/i18n/*`, `app/src/App.tsx`, ni nada de `core/` o `design/`.

## Contrato

### El cambio, en cada pantalla

**Es siempre el mismo**: se cambia el `Segmentos` o el `SelectorOpciones` por un
`ControlSegmentado`, **con las mismas opciones, los mismos valores, la misma etiqueta y el mismo
`onCambio`**.

| Pantalla | Fichero | Qué se sustituye | Etiqueta | Opciones (valor → texto) |
|---|---|---|---|---|
| Filtro de «Gastos» | `gastos.tsx` (`FiltroTipo`) | `SelectorOpciones` | `t("gastos.filtro")` | `todos` → `t("gastos.filtro.todos")` · `fixed` → `t("gastos.filtro.fijos")` · `variable` → `t("gastos.filtro.variables")` · `assigned` → `t("gastos.filtro.puntuales")` |
| Tipo de «Nuevo gasto» | `nuevo-gasto.tsx` | `Segmentos` | `t("gastos.nuevo.tipo")` | `fixed` → `t("gastos.nuevo.tipo.fijo")` · `variable` → `t("gastos.nuevo.tipo.variable")` · `assigned` → `t("gastos.nuevo.tipo.puntual")` |
| Rol de «Añadir a alguien» | `miembros.tsx` | `Segmentos` | `t("anadir.rol")` | `member` → `t("rol.member")` · `editor` → `t("rol.editor")` · `admin` → `t("rol.admin")` |
| Origen del dinero | `origen-pago.tsx` (`DeDondeHaSalidoElDinero`) | `Segmentos` | `t("pago.origen.titulo")` | `bote` → `t("pago.origen.bote")` · `alguien` → `t("pago.origen.alguien")` |
| Origen del dinero (ya elegido) | `origen-pago.tsx` (`PagadoEntreVarios`) | `Segmentos` | `t("pago.origen.titulo")` | las **mismas** dos, con `valor="alguien"` |

### `FiltroTipo` (en `app/src/pantallas/gastos.tsx`)

- **El tipo del valor**: `valor` y `onCambio` pasan de `string` a **`"todos" | "fixed" |
  "variable" | "assigned"`**. Los dos `useState("todos")` de `Gastos` (línea 28) y de `SinGastos`
  (línea 109) usan ese tipo nuevo.
- El componente:
  ```tsx
  function FiltroTipo(
    { valor, onCambio }: {
      valor: TipoFiltro;
      onCambio: (valor: TipoFiltro) => void;
    },
  ) {
    const { t } = useT();
    return (
      <ControlSegmentado
        etiqueta={t("gastos.filtro")}
        valor={valor}
        opciones={[
          { valor: "todos", texto: t("gastos.filtro.todos") },
          { valor: "fixed", texto: t("gastos.filtro.fijos") },
          { valor: "variable", texto: t("gastos.filtro.variables") },
          { valor: "assigned", texto: t("gastos.filtro.puntuales") },
        ]}
        onCambio={onCambio}
      />
    );
  }
  ```
- **`TipoFiltro` es un tipo exportado** del fichero (`export type TipoFiltro = "todos" | "fixed" |
  "variable" | "assigned";`), para que los dos `useState` lo usen.
- **`categoriaDelFiltro`**: pasa a recibir `TipoFiltro` (su firma cambia de `string` a `TipoFiltro`);
  **su comportamiento no cambia**: `fixed`, `variable` y `assigned` filtran por la categoría, y
  `todos` **no** filtra (`null`).

### Los `Segmentos` de `nuevo-gasto.tsx`, `miembros.tsx` y `origen-pago.tsx`

- Se sustituyen por `ControlSegmentado` **con las mismas opciones, valores, etiqueta y
  `onCambio`**.
- El `import` de `Segmentos` **se quita** de esos tres ficheros (si ya no se usa en ninguno: en
  `miembros.tsx` y `nuevo-gasto.tsx` **no queda** ningún `Segmentos`; en `origen-pago.tsx` tampoco).
- En `origen-pago.tsx`, `PagadoEntreVarios`: el `onCambio` **sigue** llevando a la pantalla del
  origen (`ir(rutaOrigen(id, chargeId))`) y el `valor` sigue siendo `"alguien"`.

### Los e2e

**`app/e2e/gastos.spec.ts`** (el nombre literal del test se **mantiene**: `las pestañas de gastos y
de pagos`):

- El bloque del **filtro** (líneas 24–30) **cambia**: hoy abre el desplegable y comprueba cuatro
  `role="option"`. Con el control segmentado:
  - el filtro es un grupo de radios: `page.getByRole("radiogroup", { name: t["gastos.filtro"] })`,
  - sus cuatro opciones son `page.getByRole("radio", { name: ... })` (una por texto),
  - la elegida (`Todos`) está marcada: `await expect(radioTodos).toBeChecked()`,
  - **se comprueba que se maneja con las flechas**: con el grupo enfocado (`radioTodos.focus()`),
    `await page.keyboard.press("ArrowRight")` → la opción «Fijos» queda **marcada**
    (`toBeChecked()`) y **enfocada** (`toBeFocused()`), y el filtro **filtra la lista**.
  - `revisar(page, "Gastos (filtro)")` **se queda**.
- El bloque del **tipo de gasto** (líneas 70–71, 90, 128–129): los `getByRole("radio", { name:
  ... })` **siguen valiendo** (ahora son radios del control segmentado, no del `Segmentos`):
  - `await expect(page.getByRole("radio", { name: t["gastos.nuevo.tipo.fijo"] })).toBeChecked()`,
  - `await page.getByRole("radio", { name: t["gastos.nuevo.tipo.variable"] }).check()`,
  - `await page.getByRole("radio", { name: t["gastos.nuevo.tipo.puntual"] }).check()`.
  - **Ojo**: `.check()` de Playwright hace clic en el `<input>`; con el control segmentado el
    `<input>` está **encima** del `<label>` (`position: absolute; inset: 0; opacity: 0`), así que el
    clic **sí** llega al input (es lo que hace `Segmentos` hoy). Si aun así fallara, usa
    `.check({ force: true })`.
  - **Se añade** la comprobación de las flechas en el tipo de gasto: con el radio «Fijo» enfocado,
    `ArrowRight` → «Variable» queda marcado.
- El botón de guardar del formulario de «Nuevo gasto» **sigue** diciendo `t("comun.guardar")`
  (lo cambia **UIX.4**): el e2e de esta subtarea **no** lo toca.

**`app/e2e/mes.spec.ts`** (el nombre literal del test se **mantiene**: `se marca un cargo como
pagado` y `un pago entre varios`):

- Los bloques que comprueban el origen del dinero (líneas 152–155 y 263–265) **siguen** usando
  `page.getByRole("radio", { name: t["pago.origen.bote"] })` y `... t["pago.origen.alguien"]`:
  - `await expect(page.getByRole("radio", { name: t["pago.origen.bote"] })).toBeChecked()`,
  - `await page.getByRole("radio", { name: t["pago.origen.alguien"] }).check()`.
- **Se añade** la comprobación de las flechas: con el radio «Del bote» enfocado, `ArrowRight` →
  «De alguien» queda marcado (en `DeDondeHaSalidoElDinero`).

**Los recorridos que NO se tocan**: `app/e2e/acceso-y-casas.spec.ts` y
`app/e2e/porcentajes.spec.ts` (no pasan por ninguno de estos cuatro controles).

## Requisitos

1. Los **cuatro** controles (filtro, tipo, rol y origen) son `ControlSegmentado`.
2. Las **opciones, sus valores, sus textos y sus etiquetas** son **exactamente** los de antes (tabla
   del contrato): ningún texto cambia.
3. El filtro de «Gastos» **sigue filtrando la lista** en la vista (los `useState` pasan a
   `TipoFiltro`; `categoriaDelFiltro` no cambia de comportamiento).
4. El tipo de «Nuevo gasto» **sigue decidiendo** qué campos salen (`esVariable`, `esPuntual`) y el
   reparto por defecto (`repartoPorDefecto` y su `useEffect`).
5. El rol de «Añadir a alguien» **sigue** mandando el rol al núcleo (`cliente.members.update` con
   `role`).
6. El origen del dinero **sigue** funcionando igual: `DeDondeHaSalidoElDinero` con `bote` paga
   desde el bote y con `alguien` lleva a la pantalla siguiente; `PagadoEntreVarios` sigue
   siendo fijo en `alguien` y su `onCambio` sigue llevando a la pantalla del origen.
7. Los **filtros que se quedan** (`SelectorOpciones` de «¿Cada cuánto?», en `nuevo-gasto.tsx` y en
   `gasto.tsx`) **no se tocan**.
8. Los `Segmentos` de **editar** (el rol de `FichaMiembro`, el reparto de `RepartoDelGasto`, el
   reparto de `EditarCasa`, el idioma de `TuCuenta`) **no se tocan**.
9. En `gastos.tsx`, `nuevo-gasto.tsx`, `miembros.tsx` y `origen-pago.tsx` **no queda** ningún
   `Segmentos` sin usar (el `import` se quita).
10. El e2e comprueba que el control segmentado **se maneja con las flechas** (al menos en el
    filtro de «Gastos» y en el tipo de gasto nuevo).
11. El e2e **sigue** comprobando los textos de las opciones (los `getByRole("radio", …)`).
12. `make app-e2e E2E=gastos` y `make app-e2e E2E=mes` **pasan** (con axe, 0 fallos).
13. **Ningún texto nuevo**: ni en `es.ts` ni en `ca.ts` ni en `en.ts`.
14. Los comentarios del código están en **castellano** y explican el porqué.

## Verificación

`make check && make app-check && make app-test && make app-textos && make app-e2e E2E=gastos && make app-e2e E2E=mes`.

- `make check` sale con **0**.
- `make app-check` sale con **0**.
- `make app-test` (la lógica pura de la interfaz) sale con **0** fallos.
- `make app-textos` **no falla** (no hay claves nuevas).
- `make app-e2e E2E=gastos` **pasa**: los tests con su nombre literal
  `las pestañas de gastos y de pagos` y `se crea un gasto fijo`.
- `make app-e2e E2E=mes` **pasa**: los tests con su nombre literal `se marca un cargo como pagado`
  y `un pago entre varios`.

## Fuera de alcance

- **El texto de los botones** que dicen lo que hacen («Añadir gasto», «Marcar como pagado»…): es
  de **UIX.4**.
- **El velo de los diálogos** y los diálogos con «Entendido»: es de **UIX.3** y **UIX.4**.
- **Los `Segmentos` de editar** y el `SelectorOpciones` de «¿Cada cuánto?»: **no cambian**.
- **El texto del «Tú»** en las listas de personas: es de **UIX.5**.
- **Los tokens de texto** y las escalas: son de **UIX.6**.

## Informe

Los ficheros tocados, los cuatro controles cambiados (con sus opciones antes y después), lo que han
cambiado en los dos e2e, y la salida de `make check`, `make app-check`, `make app-test`,
`make app-textos`, `make app-e2e E2E=gastos` y `make app-e2e E2E=mes`.

## Revisión (MiniMax‑M3)

- [ ] Los **cuatro** controles son `ControlSegmentado` (y **no** queda ningún `Segmentos` ni
      `SelectorOpciones` en esos cuatro ficheros, salvo el `SelectorOpciones` de «¿Cada cuánto?»).
- [ ] Las **opciones, valores, textos y etiquetas** son los de antes (tabla del contrato): ningún
      texto visible ha cambiado.
- [ ] El filtro **sigue filtrando** la lista; el tipo **sigue** decidiendo los campos; el rol
      **sigue** llegando al núcleo; el origen **sigue** funcionando.
- [ ] El e2e **comprueba las flechas** (al menos en el filtro y en el tipo de gasto nuevo): la
      opción siguiente queda **marcada** y **enfocada**.
- [ ] El e2e **sigue** buscando las opciones por `getByRole("radio", { name: … })`.
- [ ] Los **otros** `Segmentos` (los de editar) **no se han tocado**.
- [ ] **Ningún texto nuevo** en `es.ts`, `ca.ts` ni `en.ts`.
- [ ] `make check`, `make app-check`, `make app-test`, `make app-textos`, `make app-e2e E2E=gastos`
      y `make app-e2e E2E=mes` pasan.

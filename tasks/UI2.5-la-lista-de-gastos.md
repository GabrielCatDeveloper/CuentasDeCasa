---
id: UI2.5
titulo: La pestaña «Gastos»: la lista de gastos de la casa (con su filtro) y el estado vacío
estado: pendiente
quien: flash
padre: UI2
depende: UI2.3
intentos: 0
reintentos: 3
criterio: make check && make app-check && make app-test && make app-textos && test -f app/src/pantallas/gastos.tsx && grep -qF 'export function Gastos' app/src/pantallas/gastos.tsx && grep -qF 'export function SinGastos' app/src/pantallas/gastos.tsx && grep -qF 'gastos.vacio.titulo' app/src/i18n/es.ts && grep -qF 'gastos.nuevo' app/src/i18n/es.ts && grep -q 'las pestañas de gastos y de pagos' app/e2e/gastos.spec.ts
---

# La lista de gastos

## Objetivo

La pestaña **«Gastos»** deja de decir «llegará pronto» y **es la lista de gastos de la casa
actual**:

- La lista con el **filtro por tipo** («Todos · Fijos · Variables · Puntuales») y una fila por
  gasto.
- El **estado vacío** («Aún no hay gastos») con su botón «Nuevo gasto».
- El botón «Nuevo gasto» (el flotante, `+`) **lleva** a la pantalla de nuevo gasto (que es de
  **UI2.7**): en esta subtarea **solo** lleva a la ruta, aunque la pantalla **todavía no exista**
  (la ruta se añade en **UI2.7**). Si la ruta **no existe todavía**, el botón **no** se pinta (para
  no llevar a un sitio inexistente).

## Contexto

- **Skills que hay que leer antes de tocar nada**:
  - `.opencode/skills/cdc-frontend/SKILL.md` — la interfaz solo llama a `core/`; los **cuatro
    estados** de cada pantalla; los formularios; el dinero.
  - `.opencode/skills/cdc-accesibilidad/SKILL.md` — **obligatoria**: foco visible, zona pulsable de
    44 px, las listas como listas, nada que dependa solo del color.
  - `.opencode/skills/cdc-dinero/SKILL.md` — el dinero se enseña con `euros(centimos)`.
  - `.opencode/skills/cdc-textos/SKILL.md` — los textos salen de `t("clave")`, **letra por letra** del
    prototipo.
- **Lo que ya existe** (míralo antes de escribir):
  - `app/src/App.tsx`: **`Dentro()`** (línea 42). Hoy, la ruta `/gastos` (línea 54) pinta un `Pronto`:
    ```tsx
      if (ruta === "/gastos" || ruta === "/pagos") {
        const titulo = ruta === "/gastos" ? t("pestanas.gastos") : t("pestanas.pagos");
        return <Ventana barra={<BarraPrincipal titulo={titulo} />}><Pronto /></Ventana>;
      }
    ```
    Esa rama **se quita** (la de `/gastos`): la de `/pagos` **se queda** hasta que sea de **UI2.6**.
  - `app/src/pantallas/casas.tsx`: **`casaActual()`** (línea 26, lee `localStorage`), **`abrirCasa`**,
    **`MisCasas`**, **`CrearCasa`** y **`Casa`**.
  - `app/src/pantallas/estados.tsx`: **`Cargando`**, **`ErrorDeCarga`**, **`Pronto`**.
  - `app/src/ui/componentes.tsx`: **`Ventana`**, **`BarraPrincipal`**, **`BotonFlotante`**,
    **`Fila`**, **`FilaGasto`** (de **UI2.3**), **`SelectorOpciones`** (de **UI2.3**),
    **`DistintivoEstado`** (de **UI2.3**).
  - `app/src/carga.ts`: **`useCarga(cargar, deps)`**.
  - `app/src/i18n/index.tsx`: **`useT()`** con `t`, `tn`, `euros` y `error`.
- **El núcleo** (`core/src/local/client.ts`):
  - **`expenses.list(houseId, filter?)`**: los gastos de la casa, con filtro `{ category?: Category;
    active?: boolean }`. Salen **por categoría** (fijos, variables, asignados) y, dentro, **por
    nombre**. Cada gasto es un `Expense` con `id`, `category` (`"fixed" | "variable" | "assigned"`),
    `name`, `amountCents`, `frequency`, `startPeriod`, `active`, `responsibleMode`, `responsibles`,
    `estimateMinCents`, `estimateMaxCents`, `seasons`, `pendingNameCorrection`,
    `suggestedAmountCents` y **`split`** (lo añadió **UI2.2**).
  - **`houses.get(houseId)`**: la casa (con `ownOnly` y `shares`).
- **El prototipo** (`design/build/42-lista-de-gastos.js`):
  - **`contenidoGastos()`** (línea 105):
    - el **selector de tipo** arriba (abierto): la opción elegida `Todos` y los cuatro segmentos
      `Todos`, `Fijos`, `Variables`, `Puntuales`.
    - las **filas de gasto**:
      - `IBI` — detalle `Cada año` — `600,00 €`
      - `Luz` — detalle `Cada mes · entre 60,00 y 90,00 €` — `90,00 €`
      - `Netflix` — detalle `Cada mes` — `12,99 €` — con el distintivo `Bea tiene que aceptarlo`
        (la variante «Con estado»).
      - `Pintura del salón` — detalle `Una vez` — `180,00 €`
    - un botón `Nuevo gasto` al final.
  - **`contenidoSinGastos()`** (línea 127):
    - el estado vacío: título `Aún no hay gastos`, texto `Añade los gastos de la casa para
      repartirlos.` y el botón `Nuevo gasto`.
- **La épica UI2** (`tasks/UI2-gastos-y-el-mes.md`):
  - «Las pestañas «Gastos» y «Pagos» (hoy «llegará pronto», `Pronto` en `App.tsx`) pasan a ser la
    lista de gastos y el mes de la casa actual (`casaActual()`); sin casa, el estado vacío de «Mis
    casas».»
  - «Cada gasto nuevo viene con el reparto de la casa para su tipo (`fixedSplit` o `variableSplit`)»
    (de **UI2.7**).

## Ficheros

- `app/src/pantallas/gastos.tsx` — **nuevo**: la pantalla `Gastos` y el `SinGastos`.
- `app/src/App.tsx` — **se toca**: la rama `/gastos` pinta la pantalla nueva.
- `app/src/i18n/es.ts` — **se toca**: las claves nuevas del contrato.
- `app/e2e/gastos.spec.ts` — **nuevo**: el recorrido (esta subtarea pone **su parte**; las demás
  escriben en el **mismo** fichero, así que mira lo que haya antes de reescribirlo).

**No** se tocan: `app/src/ui/*`, `app/src/estilos/*`, `app/src/pantallas/casas.tsx`,
`app/src/pantallas/estados.tsx`, `app/src/i18n/ca.ts`, `app/src/i18n/en.ts`, ni nada de `core/` o
`design/`.

## Contrato

### Las rutas

| Ruta | Pantalla |
|---|---|
| `/gastos` | **Gastos** (la lista de gastos de la casa actual) |
| `/casa/:id/gastos` | **Gastos** (la lista de gastos de **esa** casa) |

**Las dos** pintan la misma pantalla: `Gastos` **acepta** una prop `id?: string`. Si no se le pasa
`id`, usa `casaActual()`; si se le pasa, usa ese (y **no** mira el `localStorage`).

**Sin casa** (`casaActual()` es `null` **y** no se ha pasado `id`): la pantalla **«Gastos»** pinta el
**estado vacío de «Mis casas»** (el de `MisCasas` en `app/src/pantallas/casas.tsx`, con el título
`Aún no tienes casa`, el texto `Crea una o pide a alguien de tu casa que te añada con tu código de
persona.` y el botón `Crear una casa`).

**Con casa**: la lista de los gastos de esa casa.

### En `app/src/pantallas/gastos.tsx` (nuevo)

**1. `Gastos({ id }: { id?: string })`** — la lista de gastos:

- La barra: `BarraPrincipal` con el título **`Gastos`** (`t("pestanas.gastos")`).
- Los **cuatro estados**:
  - **Cargando**: `Cargando`.
  - **Error**: `ErrorDeCarga` con `onReintentar`.
  - **Vacío** (no hay casa): el estado vacío de «Mis casas».
  - **Vacío** (hay casa pero **no hay gastos**): `SinGastos`.
  - **Listo**: la lista.
- La casa es `id ?? casaActual()`. Carga: `cliente.expenses.list(casaId)`.
  - Si la casa es `null`: **no** se llama al núcleo (no hay casa).
- **El filtro por tipo**: un `SelectorOpciones` con:
  - la etiqueta `Tipo de gasto` (el nombre accesible del control),
  - el valor elegido (`Todos`, `Fijos`, `Variables` o `Puntuales`),
  - las **cuatro** opciones: `Todos`, `Fijos`, `Variables`, `Puntuales`.
  - Al elegir una, la lista **se filtra en la interfaz** por la categoría:
    - `Todos` → todas,
    - `Fijos` → `category === "fixed"`,
    - `Variables` → `category === "variable"`,
    - `Puntuales` → `category === "assigned"`.
  - (El núcleo tiene `expenses.list(houseId, { category })`, pero `Todos` **no** es una categoría:
    por eso el filtro es de la **vista**, no del núcleo.)
  - El filtro **está encima** de la lista, como en el prototipo.
- **Cada fila** es un `FilaGasto`:
  - el **título**: el `name` del gasto,
  - el **detalle**: **cada cuánto se paga**, con el margen si lo tiene:
    - `Cada mes`, `Cada dos meses`, `Cada tres meses`, `Cada seis meses`, `Cada año` (según su
      `frequency`),
    - `Una vez` (si `frequency === "once"`),
    - y, **encima**, si el gasto es `variable` y tiene rango (`estimateMinCents` y
      `estimateMaxCents`), el rango: `Cada mes · entre 60,00 € y 90,00 €`.
  - el **importe**: `euros(gasto.amountCents)`.
  - el **estado** (el distintivo), cuando el gasto **está pendiente de que alguien lo acepte**:
    - si el gasto tiene algún responsable con `status === "pending"`, el distintivo dice
      **`{nombre} tiene que aceptarlo`** (con el nombre de esa persona; si hay más de uno, el
      **primero** en el orden en que los da el núcleo).
    - si no hay nadie pendiente, la fila **no** lleva distintivo.
- **El botón «Nuevo gasto»**:
  - un `BotonFlotante` con `a` = `/casa/<id>/gasto/nuevo` y la etiqueta (el nombre accesible)
    **`Nuevo gasto`**,
  - **y** un botón ancho «Nuevo gasto» al final de la lista (como en el prototipo).
  - Los dos **solo** se pintan si la ruta de nuevo gasto **ya existe** (es decir, si
    `app/src/App.tsx` tiene la ruta `/casa/:id/gasto/nuevo`). En esta subtarea **no** existe: así que
    **no** se pintan. **En UI2.7** (la pantalla de nuevo gasto) sí se pintan.

**2. `SinGastos({ id }: { id?: string })`** — el estado vacío:

- El texto vacío del prototipo, **letra por letra**:
  - título: `Aún no hay gastos`
  - texto: `Añade los gastos de la casa para repartirlos.`
  - botón: `Nuevo gasto` (con el mismo destino que el de la lista, y **solo** si la ruta existe).
- Va **centrado** (`Ventana` con `centrado`).

### Las claves de `app/src/i18n/es.ts`

**Se añaden** (estos textos, **letra por letra** del prototipo):

| Clave | Texto |
|---|---|
| `gastos.titulo` | `Gastos` |
| `gastos.filtro` | `Tipo de gasto` |
| `gastos.filtro.todos` | `Todos` |
| `gastos.filtro.fijos` | `Fijos` |
| `gastos.filtro.variables` | `Variables` |
| `gastos.filtro.puntuales` | `Puntuales` |
| `gastos.vacio.titulo` | `Aún no hay gastos` |
| `gastos.vacio.texto` | `Añade los gastos de la casa para repartirlos.` |
| `gastos.nuevo` | `Nuevo gasto` |
| `gastos.frecuencia.once` | `Una vez` |
| `gastos.frecuencia.monthly` | `Cada mes` |
| `gastos.frecuencia.bimonthly` | `Cada dos meses` |
| `gastos.frecuencia.quarterly` | `Cada tres meses` |
| `gastos.frecuencia.semiannual` | `Cada seis meses` |
| `gastos.frecuencia.yearly` | `Cada año` |
| `gastos.detalle.rango` | `{frecuencia} · entre {minimo} y {maximo}` |
| `gastos.pendiente` | `{nombre} tiene que aceptarlo` |

**Las claves nuevas van **solo** en `es.ts`**: `ca.ts` y `en.ts` **no se tocan** (las traduce el
principal por tandas; `make app-textos` dice qué falta y **no falla** por eso).

### En `app/src/App.tsx` (se toca)

La rama de `/gastos` **deja** de pintar `Pronto`:

```tsx
  if (ruta === "/gastos") return <Gastos />;
```

Y se **añade** la ruta de la casa (la misma pantalla, con su id):

```tsx
  if ((p = encaja("/casa/:id/gastos", ruta))) return <Gastos id={p.id} />;
```

La de `/pagos` **se queda** como está (es de **UI2.6**).

## Requisitos

1. `Gastos` y `SinGastos` están en `app/src/pantallas/gastos.tsx` y las rutas `/gastos` y
   `/casa/:id/gastos` las pintan.
2. `Gastos` **acepta** una prop `id?: string`: si no se le pasa, usa `casaActual()`.
2. La pestaña **«Gastos»** ya **no** dice «llegará pronto».
3. **Sin casa** (`casaActual()` es `null`): se pinta el **estado vacío de «Mis casas»** (con su
   título, su texto y el botón «Crear una casa»).
4. **Con casa y sin gastos**: se pinta el estado vacío `Aún no hay gastos` con su texto y su botón.
5. **Con casa y con gastos**: la lista, con el **filtro por tipo** encima (las cuatro opciones) y
   una fila por gasto.
6. El detalle de la fila es **cada cuánto se paga** (con `Una vez` para los puntuales) y, si el
   gasto es variable con rango, **el rango** detrás.
7. El importe se enseña con **`euros()`**.
8. El distintivo sale **solo** cuando hay alguien pendiente de aceptar, y su texto dice
   **`{nombre} tiene que aceptarlo`**.
9. Los **cuatro** estados están (cargando, error, vacío y listo).
10. Los botones «Nuevo gasto» **no** se pintan hasta que exista la ruta `/casa/:id/gasto/nuevo`
    (que es de **UI2.7**).
11. Las claves nuevas están **solo** en `es.ts`, con los textos **exactos** del contrato.
12. `ca.ts` y `en.ts` **no se tocan**.
13. `make app-textos` **no falla**.
14. Los comentarios del código están en **castellano** y explican el porqué.

## Verificación

`make check && make app-check && make app-test && make app-textos && make app-e2e E2E=gastos`.

**El recorrido** (`app/e2e/gastos.spec.ts`), con el **nombre literal**:
`las pestañas de gastos y de pagos` (lo comparten las subtareas de UI2 que escriben en ese
fichero: **añade** tu parte al final, **no** reescribas lo que haya).

Lo que esta subtarea comprueba:

- Se crea la cuenta (`crearCuenta`) y la casa (`crearCasa`).
- Se entra en la pestaña «Gastos» (pulsando la pestaña, no escribiendo la URL): se ve el estado
  vacío `Aún no hay gastos` y su texto; `revisar(page, "Gastos (vacío)")`.
- Se ve el **filtro** con sus cuatro opciones (`Todos`, `Fijos`, `Variables`, `Puntuales`);
  `revisar(page, "Gastos (filtro)")`.
- **Sin casa**: se borra la casa guardada (`localStorage.removeItem("cuentasdecasa.casa")`, con
  `page.evaluate`) y se vuelve a la pestaña «Gastos»: se ve el estado vacío de «Mis casas» (su
  título `Aún no tienes casa`).
- `sinErrores(errores)` al final.

## Fuera de alcance

- **La pantalla de «Nuevo gasto»** y la ruta `/casa/:id/gasto/nuevo`: son de **UI2.7**.
- **El detalle de un gasto** y su edición: son de **UI2.9**.
- **La pestaña «Pagos»** (el mes): es de **UI2.6**.
- **El filtro de los estados de aceptación** (el «Te toca aceptar»): es de **UI2.8**.
- **Los textos en `ca.ts` y `en.ts`**: los traduce el principal por tandas.
- **El `README` de la app**: es de **UI2.14**.

## Informe

Los ficheros tocados, las claves añadidas, y la salida de `make check`, `make app-check`,
`make app-test`, `make app-textos` y `make app-e2e E2E=gastos`.

## Revisión (MiniMax‑M3)

- [ ] La pestaña «Gastos» **no** dice «llegará pronto» y pinta la lista de la casa actual.
- [ ] **Sin casa** se ve el estado vacío de «Mis casas» (título, texto y botón «Crear una casa»).
- [ ] **Con casa y sin gastos** se ve `Aún no hay gastos` con su texto.
- [ ] El filtro tiene las **cuatro** opciones y **filtra** la lista.
- [ ] El detalle de la fila dice cada cuánto se paga (`Una vez` para los puntuales) y, si hay
      rango, el rango detrás.
- [ ] Los importes salen con `euros()`.
- [ ] El distintivo sale **solo** si alguien tiene que aceptar el gasto, con el texto
      `{nombre} tiene que aceptarlo`.
- [ ] Los **cuatro** estados están.
- [ ] Los botones «Nuevo gasto» **no** salen todavía (la ruta no existe).
- [ ] Las claves nuevas están **solo** en `es.ts`, con los textos exactos; `ca.ts` y `en.ts` **no se
      han tocado**.
- [ ] El recorrido tiene el nombre literal del brief y pasa con axe (0 fallos) y sin errores en la
      consola.

---
id: UI2.14
titulo: El precio sugerido: el aviso con lo que costó la última vez y el botón para ponerlo
estado: pendiente
quien: flash
padre: UI2
depende: UI2.3 UI2.9
intentos: 0
reintentos: 3
criterio: make check && make app-check && make app-test && make app-textos && test -f app/src/pantallas/precio-sugerido.tsx && grep -qF 'export function PrecioSugerido' app/src/pantallas/precio-sugerido.tsx && grep -qF 'precio.sugerido' app/src/i18n/es.ts && grep -q 'el precio sugerido' app/e2e/gastos.spec.ts
---

# El precio sugerido

## Objetivo

La pantalla del recorrido **18 · El precio sugerido**: el gasto que ha subido de precio, con el
aviso de **lo que costó la última vez** y el botón para poner ese importe.

**Si el núcleo no dice cuánto costó la última vez, la pantalla no pinta el aviso ni el botón**: el
núcleo local **siempre** devuelve `suggestedAmountCents: null` (`core/src/local/expenses.ts`, línea
215), así que **en local esta pantalla sale sin el aviso**. Está bien: la pantalla se pinta **con lo
que da el núcleo**, y si algún día el núcleo lo da, sale.

## Contexto

- **Skills que hay que leer antes de tocar nada**:
  - `.opencode/skills/cdc-frontend/SKILL.md` — la interfaz solo llama a `core/`; los **cuatro
    estados**; el dinero.
  - `.opencode/skills/cdc-accesibilidad/SKILL.md` — **obligatoria**: el foco visible; 44 px; el
    aviso se anuncia (`role="status"`, que `Aviso` ya hace).
  - `.opencode/skills/cdc-dinero/SKILL.md` — **céntimos enteros**; el importe se enseña con `euros()`.
  - `.opencode/skills/cdc-textos/SKILL.md` — los textos salen de `t("clave")`, **letra por letra** del
    prototipo.
- **Lo que ya existe** (míralo antes de escribir):
  - `app/src/ui/componentes.tsx`: **`Campo`**, **`Fila`**, **`FilaMes`** y **`FilaPersona`** (de
    **UI2.3**), **`DistintivoEstado`** (de **UI2.3**), **`Boton`**, **`Aviso`**, **`Ventana`**,
    **`BarraConVolver`**.
  - `app/src/pantallas/gasto.tsx`: **`Gasto`** (de **UI2.9**), que pinta el mismo detalle del gasto.
    Esta pantalla **reutiliza** ese contenido (no lo dupliques): lo que añade es el aviso y el botón
    **arriba**.
  - `app/src/pantallas/estados.tsx`: **`Cargando`**, **`ErrorDeCarga`**.
  - `app/src/carga.ts`: **`useCarga(cargar, deps)`**.
  - `app/src/App.tsx`: **`Dentro()`** (línea 42), donde se enrutan las pantallas.
  - `app/src/rutas.tsx`: **`volver(alternativa)`**.
  - `app/src/i18n/index.tsx`: **`useT()`** con `t`, `tn`, `euros` y `error`.
- **El núcleo** (`core/src/local/client.ts`):
  - **`expenses.get(houseId, expenseId)`**: el gasto, con **`suggestedAmountCents`** (`number |
    null`): lo que se sugiere como precio nuevo, o `null` si no hay nada que sugerir. **En local
    siempre es `null`** (lo pone `expenseOut` en `core/src/local/expenses.ts`, línea 215).
  - **`expenses.update(houseId, expenseId, patch)`**: el patch admite `amountCents`.
  - **`charges.list(houseId, { expenseId })`**: los meses del gasto (con su importe y su estado).
- **El prototipo** (`design/build/64-precio-sugerido.js`):
  - **`contenidoPrecioSugerido()`** (línea 24): el aviso `La última vez costó 16,00 € por mes. ¿Lo
    cambias?`, el botón `Poner 16,00 €` y, **debajo**, el gasto de siempre (el resumen, la sección
    «Responsables» con lo que le toca a cada uno, la sección «Meses» y los botones «Editar» y «Dejar
    el gasto»).
- **La épica UI2** (`tasks/UI2-gastos-y-el-mes.md`): «**18 · El precio sugerido**
  (`64-precio-sugerido.js`).»

## Ficheros

- `app/src/pantallas/precio-sugerido.tsx` — **nuevo**: `PrecioSugerido`.
- `app/src/App.tsx` — **se toca**: se enruta la pantalla.
- `app/src/i18n/es.ts` — **se toca**: las claves nuevas del contrato.
- `app/e2e/gastos.spec.ts` — **se toca**: se **añade** la parte del recorrido de esta subtarea (el
  fichero es de varias subtareas de UI2: **no** reescribas lo que haya).

**No** se tocan: `app/src/ui/*`, `app/src/estilos/*`, `app/src/i18n/ca.ts`, `app/src/i18n/en.ts`,
ni nada de `core/` o `design/`.

## Contrato

### Las rutas

| Ruta | Pantalla |
|---|---|
| `/casa/:id/gasto/:expenseId/precio-sugerido` | **Precio sugerido** |

### En `app/src/pantallas/precio-sugerido.tsx` (nuevo)

**`PrecioSugerido({ id, expenseId }: { id: string; expenseId: string })`**:

- `Ventana` con `BarraConVolver` (título: el **nombre** del gasto) y `atras` =
  `/casa/<id>/gastos`.
- Carga: `cliente.expenses.get(id, expenseId)` y `cliente.charges.list(id, { expenseId })`.
- Los **cuatro** estados.
- **Si el gasto tiene `suggestedAmountCents`** (`!== null`):
  - El **aviso** (un `Aviso` tipo `info`) **arriba**: `La última vez costó {importe} por mes. ¿Lo
    cambias?` (con `euros(suggestedAmountCents)`).
  - El **botón** **`Poner {importe}`** (un `Boton` tipo `primario`, ancho) **debajo** del aviso:
    - Al pulsarlo: `await cliente.expenses.update(id, expenseId, { amountCents:
      gasto.suggestedAmountCents })` y se vuelve a `/casa/<id>/gasto/<expenseId>`.
- **Si el gasto NO tiene `suggestedAmountCents`** (`null`): **no** se pintan el aviso ni el botón, y
  la pantalla es **exactamente** la de «Gasto» (el detalle del gasto, sin nada arriba).
- El contenido de abajo es el **mismo** que el de la pantalla «Gasto» (de **UI2.9**): el resumen, la
  sección «Responsables», la sección «Meses» y los botones «Editar» y «Dejar el gasto».
  - **No lo dupliques**: **reutiliza** el componente (o la función) que pinta el detalle del gasto.
    Si el detalle del gasto de **UI2.9** está en una función que se puede reutilizar, **úsala**; si
    no, **extrae** una función compartida a `app/src/pantallas/gasto.tsx` y **exporta** esa.

### Las claves de `app/src/i18n/es.ts`

**Se añaden** (estos textos, **letra por letra** del prototipo):

| Clave | Texto |
|---|---|
| `precio.sugerido.titulo` | `Precio sugerido` |
| `precio.sugerido.aviso` | `La última vez costó {importe} por mes. ¿Lo cambias?` |
| `precio.sugerido.poner` | `Poner {importe}` |

**Las claves nuevas van **solo** en `es.ts`**: `ca.ts` y `en.ts` **no se tocan**.

## Requisitos

1. `PrecioSugerido` está en `app/src/pantallas/precio-sugerido.tsx` y se enruta en
   `/casa/:id/gasto/:expenseId/precio-sugerido`.
2. El aviso y el botón **solo** se pintan si el gasto tiene `suggestedAmountCents` **distinto de
   `null`**.
3. El botón pone **`amountCents: gasto.suggestedAmountCents`** (el entero del núcleo, sin
   recalcularlo).
4. El contenido de abajo es el **mismo** que el de «Gasto»: **no está duplicado**.
5. Los **cuatro** estados están.
6. Las claves nuevas están **solo** en `es.ts`, con los textos **exactos** del contrato.
7. `ca.ts` y `en.ts` **no se tocan**; `make app-textos` **no falla**.
8. Los comentarios del código están en **castellano** y explican el porqué.

## Verificación

`make check && make app-check && make app-test && make app-textos && make app-e2e E2E=gastos`.

**El recorrido** (`app/e2e/gastos.spec.ts`), con el **nombre literal**: `el precio sugerido`.

Lo que esta subtarea comprueba (al final del fichero, **añadido** a lo que haya):

- Se crea la cuenta (`crearCuenta`) y la casa (`crearCasa`).
- Se crea un gasto, se entra en él y se llega a «Precio sugerido» (la ruta): se ve el detalle del
  gasto y, **como en local el núcleo no sugiere ningún precio**, **no** hay aviso ni botón de
  «Poner …»; `revisar(page, "Precio sugerido")`.
- `sinErrores(errores)` al final.

## Fuera de alcance

- **Que el núcleo calcule el precio sugerido** (que es lo que falta de verdad: en local
  `suggestedAmountCents` **siempre** es `null`): es una subtarea de **núcleo** que el principal tiene
  que decidir (está en `tasks/UI2-notas.md`).
- **El plan de pagos**: es de **UI2.15**.
- **«Te han añadido»**: es de **UI2.16**.
- **Los textos en `ca.ts` y `en.ts`**: los traduce el principal por tandas.
- **El `README` de la app**: es de **UI2.17**.

## Informe

Los ficheros tocados, las claves añadidas, y la salida de `make check`, `make app-check`,
`make app-test`, `make app-textos` y `make app-e2e E2E=gastos`.

## Revisión (MiniMax‑M3)

- [ ] `PrecioSugerido` está en `app/src/pantallas/precio-sugerido.tsx` y se enruta bien.
- [ ] El aviso y el botón **solo** salen con `suggestedAmountCents` **distinto de `null`**.
- [ ] El botón manda `amountCents: gasto.suggestedAmountCents` (sin recalcular).
- [ ] El detalle del gasto **no** está duplicado (se reutiliza lo de **UI2.9**).
- [ ] Las claves nuevas están **solo** en `es.ts`, con los textos exactos; `ca.ts` y `en.ts` **no se
      han tocado**.
- [ ] El recorrido tiene el nombre literal del brief y pasa con axe (0 fallos) y sin errores en la
      consola.

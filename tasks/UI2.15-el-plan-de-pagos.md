---
id: UI2.15
titulo: El plan de pagos de una persona: el formulario de los plazos y lo que ve la casa
estado: pendiente
quien: flash
padre: UI2
depende: UI2.3
intentos: 0
reintentos: 3
criterio: make check && make app-check && make app-test && make app-textos && test -f app/src/pantallas/plan-pagos.tsx && grep -qF 'export function PlanDePagos' app/src/pantallas/plan-pagos.tsx && grep -qF 'plan.titulo' app/src/i18n/es.ts && grep -qF 'plan.plazo' app/src/i18n/es.ts && grep -q 'el plan de pagos de una persona' app/e2e/mes.spec.ts
---

# El plan de pagos de una persona

## Objetivo

Las pantallas del recorrido **19 · Un plan de pagos**:

1. **«Plan de pagos»**: el formulario donde un **admin** parte en plazos lo que una persona tiene
   que poner en el bote.
2. **La casa con plan de pagos**: la pantalla de «Casa» (la de la pestaña «Inicio») enseña los
   plazos debajo de lo que falta por poner.

## Contexto

- **Skills que hay que leer antes de tocar nada**:
  - `.opencode/skills/cdc-frontend/SKILL.md` — la interfaz solo llama a `core/`; los **cuatro
    estados**; los formularios; el dinero.
  - `.opencode/skills/cdc-accesibilidad/SKILL.md` — **obligatoria**: cada campo con su `<label>`
    visible; el foco visible; 44 px.
  - `.opencode/skills/cdc-dinero/SKILL.md` — **céntimos enteros**; los plazos van al núcleo en enteros
    y **tienen que sumar** lo que la persona tiene que poner.
  - `.opencode/skills/cdc-textos/SKILL.md` — los textos salen de `t("clave")`, **letra por letra** del
    prototipo.
- **Lo que ya existe** (míralo antes de escribir):
  - `app/src/ui/componentes.tsx`: **`Campo`**, **`Fila`**, **`TarjetaImporte`** (de **UI2.3**),
    **`Boton`**, **`Aviso`**, **`Ventana`**, **`VentanaFormulario`**, **`BarraConVolver`**.
  - `app/src/pantallas/casas.tsx`: **`Casa({ id })`** (línea 131), la pantalla de la casa (la de la
    pestaña «Inicio»): pinta la tarjeta de lo que debe y las filas de «Miembros», «Gastos» y
    «Reparto».
  - `app/src/pantallas/miembros.tsx`: **`FichaMiembro({ id, userId })`** (línea 220), la ficha de una
    persona de la casa: de ahí se entra al plan de pagos.
  - `app/src/pantallas/estados.tsx`: **`Cargando`**, **`ErrorDeCarga`**.
  - `app/src/carga.ts`: **`useCarga(cargar, deps)`**.
  - `app/src/App.tsx`: **`Dentro()`** (línea 42), donde se enrutan las pantallas.
  - `app/src/rutas.tsx`: **`volver(alternativa)`**.
  - `app/src/i18n/index.tsx`: **`useT()`** con `t`, `tn`, `euros` y `error`.
- **El núcleo** (`core/src/local/client.ts`):
  - **`members.paymentPlan(houseId, userId)`**: el plan de pagos de una persona (`null` si no tiene
    uno). Cada plan es un `PaymentPlan` con `id`, `userId`, `name`, `totalCents`, `paidCents`,
    `status` (`"active"` o `"completed"`), `createdAt`, `createdBy` e `installments` (cada plazo con
    `position`, `amountCents`, `dueOn` (`"YYYY-MM-DD"`), `paidCents` y `status`).
  - **`members.setPaymentPlan(houseId, userId, installments)`**: pone un plan de pagos (un **admin**).
    Los `installments` son `{ amountCents: number; dueOn: string }[]`.
    - **El núcleo exige** que los plazos **sumen exactamente** lo que esa persona tiene que poner en
      el bote (su cuota del mes en curso): si no, lanza `ApiError` con `code`
      **`installments_total`**.
    - Si esa persona **no tiene nada por poner**, lanza `ApiError` con `code` **`nothing_due`**.
    - Si ya tiene un plan, lanza `ApiError` con `code` **`payment_plan_exists`**.
  - **`members.cancelPaymentPlan(houseId, userId)`**: cancela el plan.
  - **`quota.get(houseId, period?)`**: la cuota de la casa en un mes. Cada persona tiene su línea con
    `userId`, `plannedCents`, `paidCents`, `creditCents` y **`dueCents`** (lo que le queda por poner).
    - El mes es el **en curso**: `periodOf(new Date())`.
- **El prototipo** (`design/build/65-plan-de-pagos.js`):
  - **`contenidoPlanDePagos()`** (línea 24): el texto `Bea tiene 90,00 € por poner en el bote.`, y por
    cada plazo un título `Plazo 1`, `Plazo 2`… con dos campos en una fila: el importe (`Importe`) y
    la fecha (`Antes del`), el botón `Añadir un plazo` y el texto de abajo `Los plazos tienen que sumar
    90,00 €.`
  - **`contenidoCasaConPlanDePagos()`** (línea 70): la tarjeta de «Aún tienes que poner en el bote»
    con el importe y, **debajo**, los plazos (`40,00 € antes del 10 de diciembre`), y las tres filas
    de la casa («Miembros», «Gastos» y «Reparto»).
- **La épica UI2** (`tasks/UI2-gastos-y-el-mes.md`): «**19 · Un plan de pagos**
  (`65-plan-de-pagos.js`).»

## Ficheros

- `app/src/pantallas/plan-pagos.tsx` — **nuevo**: `PlanDePagos`.
- `app/src/pantallas/casas.tsx` — **se toca**: la pantalla `Casa` enseña los plazos (si los hay).
- `app/src/pantallas/miembros.tsx` — **se toca**: la ficha de un miembro tiene la fila **«Plan de
  pagos»**, que lleva a esta pantalla.
- `app/src/App.tsx` — **se toca**: se enruta la pantalla.
- `app/src/i18n/es.ts` — **se toca**: las claves nuevas del contrato.
- `app/e2e/mes.spec.ts` — **se toca**: se **añade** la parte del recorrido de esta subtarea (el
  fichero es de varias subtareas de UI2: **no** reescribas lo que haya).

**No** se tocan: `app/src/ui/*`, `app/src/estilos/*`, `app/src/i18n/ca.ts`, `app/src/i18n/en.ts`,
ni nada de `core/` o `design/`.

## Contrato

### Las rutas

| Ruta | Pantalla |
|---|---|
| `/casa/:id/miembro/:userId/plan` | **Plan de pagos** |

### En `app/src/pantallas/plan-pagos.tsx` (nuevo)

**`PlanDePagos({ id, userId }: { id: string; userId: string })`**:

- `VentanaFormulario` con el título **`Plan de pagos de {nombre}`** (por ejemplo `Plan de pagos de
  Bea`) y `atras` = `/casa/<id>/miembro/<userId>`.
- Carga: `cliente.quota.get(id)` (la cuota del mes en curso) y `cliente.members.paymentPlan(id,
  userId)` (el plan que ya hay, si lo hay).
- Los **cuatro** estados.
- **El texto de arriba**: `{nombre} tiene {importe} por poner en el bote.`
  - `{importe}` es el `dueCents` de esa persona en la cuota del mes en curso (con `euros()`).
  - Si esa persona **no tiene nada por poner** (`dueCents` es **0**): la pantalla **no** se pinta
    (no hay nada que repartir en plazos) y se avisa en el informe.
- **Los plazos**: una lista de plazos (en el estado de la pantalla). Cada plazo tiene:
  - un título `Plazo 1`, `Plazo 2`… (un `<h2>` de sección),
  - el campo `Importe` (un `Campo` de importe, `inputMode="decimal"`),
  - el campo `Antes del` (un `Campo` con un `<input type="date">`, `"YYYY-MM-DD"`).
  - Los dos campos **en una fila** (como en el prototipo).
  - **El primer plazo** viene con el importe **completo** (todo lo que tiene que poner) y la fecha de
    **hoy** (o el día de hoy).
- El botón **`Añadir un plazo`**: un `Boton` tipo `fantasma` que **añade** un plazo vacío (importe
  `0,00 €` y la fecha de hoy).
- El texto de abajo: `Los plazos tienen que sumar {importe}.` (con `euros()`).
  - Si la suma de los plazos **no** es el importe, el texto se pinta en el color de `danger` y el
    botón «Guardar» queda **deshabilitado**.
- **Guardar**:
  - `await cliente.members.setPaymentPlan(id, userId, plazos.map((p) => ({ amountCents: p.amountCents,
    dueOn: p.dueOn })))`.
  - Si el núcleo lanza (por ejemplo `installments_total`), el mensaje se enseña con `error(e)` (un
    `Aviso` arriba).
  - Si todo va bien, se vuelve a `/casa/<id>/miembro/<userId>`.
- **Si esa persona ya tiene un plan**: el formulario **no** se pinta (el núcleo no deja poner otro:
  `payment_plan_exists`). Se pinta el **plan que hay**:
  - cada plazo, con su importe y su fecha (`dueOn` en el formato del prototipo: `10 de diciembre`),
  - y el botón **`Quitar el plan`** (que manda `members.cancelPaymentPlan(id, userId)`).

### En `app/src/pantallas/casas.tsx` (se toca)

La pantalla `Casa` **gana** los plazos en la tarjeta de «Aún tienes que poner en el bote»:

- Carga **además** `cliente.members.paymentPlan(id, cuenta.person.personId)` (el plan de **quien
  mira**): el plan de otra persona **no** lo ve quien no es admin, y aquí solo sale el de uno mismo.
- Si **quien mira** tiene un plan, en la tarjeta de «Aún tienes que poner en el bote» **debajo** del
  importe salen sus plazos: `{importe} antes del {fecha}` (uno por línea).
  - El `{importe}` con `euros()`.
  - La `{fecha}` en el formato del prototipo: `10 de diciembre` (el día y el mes; el año, solo si no
    es este año).

### En `app/src/pantallas/miembros.tsx` (se toca)

La ficha de un miembro (`FichaMiembro`) **gana** la fila **«Plan de pagos»**:

- Una `Fila` con el título `Plan de pagos` y el detalle:
  - `Sin plan` si no tiene plan,
  - o `{importe} en {n} plazos` (con `euros()` y `tn`).
- La fila **lleva** a `/casa/<id>/miembro/<userId>/plan`.
- Solo se pinta si quien mira es **admin** (el plan de otra persona solo lo ven los admins y ella
  misma).

### Las claves de `app/src/i18n/es.ts`

**Se añaden** (estos textos, **letra por letra** del prototipo):

| Clave | Texto |
|---|---|
| `plan.titulo` | `Plan de pagos` |
| `plan.titulo.de` | `Plan de pagos de {nombre}` |
| `plan.resumen` | `{nombre} tiene {importe} por poner en el bote.` |
| `plan.plazo` | `Plazo {n}` |
| `plan.importe` | `Importe` |
| `plan.antesDel` | `Antes del` |
| `plan.añadir` | `Añadir un plazo` |
| `plan.sumando` | `Los plazos tienen que sumar {importe}.` |
| `plan.quitar` | `Quitar el plan` |
| `plan.sinPlan` | `Sin plan` |
| `plan.detalle` | `{importe} en {n} plazos` |
| `plan.enCasa` | `{importe} antes del {fecha}` |

**Las claves nuevas van **solo** en `es.ts`**: `ca.ts` y `en.ts` **no se tocan**.

## Requisitos

1. `PlanDePagos` está en `app/src/pantallas/plan-pagos.tsx` y se enruta en
   `/casa/:id/miembro/:userId/plan`.
2. El importe que hay que repartir sale de **`quota.get`** (el `dueCents` de esa persona), **no** de
   un cálculo de la interfaz.
3. Los plazos van al núcleo con `amountCents` (entero) y `dueOn` (`"YYYY-MM-DD"`).
4. El botón «Guardar» está **deshabilitado** mientras los plazos **no sumen** lo que tiene que poner.
5. Si la persona **ya tiene** un plan, se pinta el plan que hay (y el botón «Quitar el plan»), no el
   formulario.
6. La pantalla de «Casa» enseña los plazos **de quien mira** en la tarjeta de lo que debe.
7. La ficha de un miembro tiene la fila «Plan de pagos», y solo la ven los admins.
8. Los **cuatro** estados están.
9. Las claves nuevas están **solo** en `es.ts`, con los textos **exactos** del contrato.
10. `ca.ts` y `en.ts` **no se tocan**; `make app-textos` **no falla**.
11. Los comentarios del código están en **castellano** y explican el porqué.

## Verificación

`make check && make app-check && make app-test && make app-textos && make app-e2e E2E=mes`.

**El recorrido** (`app/e2e/mes.spec.ts`), con el **nombre literal**: `el plan de pagos de una
persona`.

Lo que esta subtarea comprueba (al final del fichero, **añadido** a lo que haya):

- Se crea la cuenta (`crearCuenta`) y la casa (`crearCasa`).
- Se llega a la ficha de **Ana** (el único miembro) desde «Miembros»: sale la fila «Plan de pagos»
  con el detalle `Sin plan`; `revisar(page, "Miembro")`.
- Se pulsa la fila: se ve el formulario. **Como la casa está vacía, Ana no tiene nada por poner**, así
  que la pantalla **no** se pinta: el recorrido **comprueba** que al volver de la ficha **no** hay
  ningún error en la consola y que la fila «Plan de pagos» sigue ahí.
- `sinErrores(errores)` al final.

## Fuera de alcance

- **La corrección del nombre de lo pagado**: es de **UI2.13**.
- **El precio sugerido**: es de **UI2.14**.
- **«Te han añadido»**: es de **UI2.16**.
- **Los textos en `ca.ts` y `en.ts`**: los traduce el principal por tandas.
- **El `README` de la app**: es de **UI2.17**.

## Informe

Los ficheros tocados, las claves añadidas, y la salida de `make check`, `make app-check`,
`make app-test`, `make app-textos` y `make app-e2e E2E=mes`.

## Revisión (MiniMax‑M3)

- [ ] `PlanDePagos` está en `app/src/pantallas/plan-pagos.tsx` y se enruta bien.
- [ ] El importe sale de `quota.get` (el `dueCents` de esa persona), sin calcularlo en la interfaz.
- [ ] Los plazos van con `amountCents` entero y `dueOn` en `"YYYY-MM-DD"`.
- [ ] «Guardar» está **deshabilitado** mientras los plazos no sumen lo que tiene que poner.
- [ ] Si ya hay un plan, se pinta el plan y el botón «Quitar el plan».
- [ ] La pantalla de «Casa» enseña los plazos **de quien mira**.
- [ ] La ficha de un miembro tiene la fila «Plan de pagos» (solo la ven los admins).
- [ ] Las claves nuevas están **solo** en `es.ts`, con los textos exactos; `ca.ts` y `en.ts` **no se
      han tocado**.
- [ ] El recorrido tiene el nombre literal del brief y pasa con axe (0 fallos) y sin errores en la
      consola.

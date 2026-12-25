---
id: UI2.6
titulo: La pestaña «Pagos»: la pantalla de «Este mes» (lo previsto, lo pagado y lo que falta)
estado: hecha
quien: flash
padre: UI2
depende: UI2.3
intentos: 0
reintentos: 3
criterio: make check && make app-check && make app-test && make app-textos && test -f app/src/pantallas/mes.tsx && grep -qF 'export function EsteMes' app/src/pantallas/mes.tsx && grep -qF 'mes.porPagar' app/src/i18n/es.ts && grep -qF 'mes.pagado' app/src/i18n/es.ts && grep -qF 'mes.noSePaga' app/src/i18n/es.ts && grep -q 'el mes de la casa' app/e2e/mes.spec.ts
---

# El mes de la casa

## Objetivo

La pestaña **«Pagos»** deja de decir «llegará pronto» y **es el mes de la casa actual** (la
pantalla «Este mes» del prototipo):

- La cabecera con el **mes** y las flechas para ir al mes anterior y al siguiente.
- Las **tres cifras** del mes: lo previsto, lo pagado y lo que falta.
- Los cargos del mes en **tres secciones**: **Por pagar**, **Pagado** y **No se paga**.

## Contexto

- **Skills que hay que leer antes de tocar nada**:
  - `.opencode/skills/cdc-frontend/SKILL.md` — la interfaz solo llama a `core/`; los **cuatro
    estados** de cada pantalla; el dinero.
  - `.opencode/skills/cdc-accesibilidad/SKILL.md` — **obligatoria**: foco visible, zona pulsable de
    44 px, las listas como listas, nada que dependa solo del color (un cargo pagado **no** puede
    distinguirse solo por el color: lleva su distintivo con icono y texto).
  - `.opencode/skills/cdc-dinero/SKILL.md` — el dinero: **céntimos enteros**; **la interfaz no
    reparte ni suma dinero**: las cifras salen del núcleo.
  - `.opencode/skills/cdc-textos/SKILL.md` — los textos salen de `t("clave")`, **letra por letra** del
    prototipo.
- **Lo que ya existe** (míralo antes de escribir):
  - `app/src/App.tsx`: **`Dentro()`** (línea 42). La rama de `/pagos` (línea 54) **pinta `Pronto`**:
    esa rama **se quita** en esta subtarea.
  - `app/src/pantallas/casas.tsx`: **`casaActual()`** (línea 26).
  - `app/src/pantallas/estados.tsx`: **`Cargando`**, **`ErrorDeCarga`**.
  - `app/src/ui/componentes.tsx`: **`Ventana`**, **`BarraPrincipal`**, **`FilaGasto`**,
    **`DistintivoEstado`**, **`TarjetaImporte`** (los tres últimos, de **UI2.3**).
  - `app/src/ui/iconos.tsx`: **`IconoChevron`** (el chevron).
  - `app/src/carga.ts`: **`useCarga(cargar, deps)`**.
  - `app/src/i18n/index.tsx`: **`useT()`** con `t`, `tn`, `euros` y `error`.
- **El núcleo** (`core/src/local/client.ts`):
  - **`charges.list(houseId, filter?)`**: los cargos de la casa, con filtro `{ period?, expenseId?,
    status? }`. El filtro de mes mira el mes **efectivo** (al que está aplazado, o el suyo). Cada
    cargo es un `Charge` con `id`, `expenseId`, `period`, `name`, `category`, `amountCents`,
    `shares`, `paymentId`, `paymentStatus`, **`status`** (`"planned" | "paid" | "skipped"`),
    `plannedAmountCents` y **`postponedTo`** (`"YYYY-MM"` o `null`).
  - **`balances.month(houseId, period)`**: el resumen de la casa en un mes: `period`,
    `chargedCents` (lo cargado), `contributedCents` (lo aportado), `paidCents` (lo pagado),
    `unpaidChargesCents` (lo que falta) y `refundsDue`.
  - **`periodOf(new Date())`** y **`addMonths(periodo, n)`** de `core/src/period.ts` (exportados por
    `core/mod.ts`): el mes en curso y el siguiente. **El mes en curso se calcula con `periodOf(new
    Date())`**, nunca escrito a mano.
- **El prototipo** (`design/opendesign/pantallas/`):
  - **`contenidoEsteMes()`** (línea 25):
    - la **cabecera**: la flecha del mes anterior, el **mes** (`diciembre de 2026`, en minúscula con
      «de» y el año) y la flecha del mes siguiente.
    - las **tres tarjetas** (pequeñas, en una fila): `Previsto`, `Pagado` y `Falta`.
    - las **tres secciones**:
      - `Por pagar`: los cargos previstos, con el distintivo `Previsto` (o `Aplazado de <mes>` si el
        cargo está aplazado).
      - `Pagado`: los cargos pagados, con el distintivo `Pagado` (o `Pagado con el bote` si el pago
        salió del bote: el pagador con `userId === null`).
      - `No se paga`: los cargos saltados, con el distintivo `No se paga`.
- **La épica UI2** (`tasks/UI2-gastos-y-el-mes.md`): «Las pestañas «Gastos» y «Pagos» […] pasan a
  ser la lista de gastos y el mes de la casa actual (`casaActual()`); sin casa, el estado vacío de
  «Mis casas».»

## Ficheros

- `app/src/pantallas/mes.tsx` — **nuevo**: la pantalla `EsteMes`.
- `app/src/App.tsx` — **se toca**: la rama `/pagos` pinta la pantalla nueva.
- `app/src/i18n/es.ts` — **se toca**: las claves nuevas del contrato.
- `app/e2e/mes.spec.ts` — **nuevo**: el recorrido (esta subtarea pone **su parte**; las demás
  escriben en el **mismo** fichero: mira lo que haya antes de reescribirlo).

**No** se tocan: `app/src/ui/*`, `app/src/estilos/*`, `app/src/pantallas/casas.tsx`,
`app/src/pantallas/gastos.tsx`, `app/src/i18n/ca.ts`, `app/src/i18n/en.ts`, ni nada de `core/` o
`design/`.

## Contrato

### Las rutas

| Ruta | Pantalla |
|---|---|
| `/pagos` | **Este mes** (el mes de la casa actual) |

**Sin casa** (`casaActual()` es `null`): la pantalla **«Este mes»** pinta el **estado vacío de «Mis
casas»** (el de `MisCasas`: título `Aún no tienes casa`, texto `Crea una o pide a alguien de tu casa
que te añada con tu código de persona.` y el botón `Crear una casa`).

### En `app/src/pantallas/mes.tsx` (nuevo)

**1. `EsteMes()`** — la pantalla del mes:

- La barra: `BarraPrincipal` con el título **`Pagos`** (`t("pestanas.pagos")`).
- Los **cuatro estados**:
  - **Cargando**: `Cargando`.
  - **Error**: `ErrorDeCarga` con `onReintentar`.
  - **Vacío** (no hay casa): el estado vacío de «Mis casas».
  - **Listo**: el mes.
- **El mes** se guarda en el **estado de la pantalla** (`useState`), con el valor inicial
  **`periodOf(new Date())`** (el mes en curso). Se puede cambiar con las dos flechas:
  `addMonths(mes, 1)` y `addMonths(mes, -1)`.
- Carga (con `useCarga` y `mes` en las dependencias):
  - `cliente.charges.list(casaId, { period: mes })` — los cargos del mes,
  - `cliente.balances.month(casaId, mes)` — las cifras del mes.
- **La cabecera**: el mes **en minúscula, con «de» y el año** (`diciembre de 2026`), con las dos
  flechas a los lados (cada una en una zona pulsable de **44 × 44**, con su nombre accesible:
  `Mes anterior` y `Mes siguiente`).
  - El texto del mes se arma con `Intl.DateTimeFormat` en el idioma de la pasada (el de `useT()`,
  `idioma`), con el mes en minúscula: `new Intl.DateTimeFormat(locale, { month: "long", year:
  "numeric" })` sobre el primer día de ese mes, y en minúscula (`toLocaleLowerCase`).
- **Las tres cifras** (`TarjetaImporte` de tamaño pequeño, en una fila):
  - **Previsto**: `mes.chargedCents` (lo cargado del mes).
  - **Pagado**: `mes.paidCents` (lo pagado).
  - **Falta**: `mes.unpaidChargesCents` (lo que falta).
  - Los tres importes con `euros()`.
- **Las tres secciones** (con un `<h2>` de sección cada una):
  - **Por pagar**: los cargos con `status === "planned"`.
    - El distintivo: `Aplazado de <mes>` si el cargo tiene `postponedTo` (el mes al que está
      aplazado, en minúscula con «de» y el año: `Aplazado de enero de 2027`), y si no, `Previsto`.
    - La fila **lleva a** la pantalla de qué hacer con el pago (es de **UI2.10**): mientras esa ruta
      no exista, la fila **no** lleva a ningún sitio (pero **sí** es pulsable si hay ruta; en esta
      subtarea no la hay).
  - **Pagado**: los cargos con `status === "paid"`.
    - El distintivo: `Pagado con el bote` si el pago salió del bote, y `Pagado` si no.
    - Para saber si salió del bote: `cliente.payments.list(casaId)` y se mira si algún pago tiene
      un pagador con `userId === null` y cubre ese cargo (`payment.charges` trae los
      `{ id, period, name, amountCents }` de los cargos que cubre). Si el núcleo **no** lo dice, el
      distintivo es `Pagado`.
  - **No se paga**: los cargos con `status === "skipped"`, con el distintivo `No se paga`.
- **El detalle de cada fila**: el nombre del cargo y el importe (`euros(cargo.amountCents)`). El
  detalle de la fila (cada cuánto se paga) **no** sale en el mes (en el prototipo el detalle está
  oculto: `detalleAgua.visible = false`).
- Si **no hay cargos** en el mes: las tres secciones **no** se pintan (solo las tres cifras).

### Las claves de `app/src/i18n/es.ts`

**Se añaden** (estos textos, **letra por letra** del prototipo):

| Clave | Texto |
|---|---|
| `mes.titulo` | `Este mes` |
| `mes.anterior` | `Mes anterior` |
| `mes.siguiente` | `Mes siguiente` |
| `mes.previsto` | `Previsto` |
| `mes.pagado` | `Pagado` |
| `mes.falta` | `Falta` |
| `mes.porPagar` | `Por pagar` |
| `mes.noSePaga` | `No se paga` |
| `mes.previsto.estado` | `Previsto` |
| `mes.aplazado` | `Aplazado de {mes}` |
| `mes.pagado.conBote` | `Pagado con el bote` |

**Las claves nuevas van **solo** en `es.ts`**: `ca.ts` y `en.ts` **no se tocan**.

## Requisitos

1. `EsteMes` está en `app/src/pantallas/mes.tsx` y la ruta `/pagos` la pinta.
2. La pestaña **«Pagos»** ya **no** dice «llegará pronto».
3. **Sin casa**: se pinta el **estado vacío de «Mis casas»**.
4. El mes sale de **`periodOf(new Date())`** (nunca escrito a mano) y las flechas lo cambian con
   **`addMonths`**.
5. El texto del mes va **en minúscula con «de» y el año** (`diciembre de 2026`).
6. Las **tres cifras** (Previsto, Pagado, Falta) salen del **núcleo**
   (`balances.month`), con `euros()`; **la interfaz no suma ni reparte dinero**.
7. Los cargos del mes salen de **`charges.list(casaId, { period: mes })`** y se reparten en las tres
   secciones según su `status`: `planned` → **Por pagar**, `paid` → **Pagado**, `skipped` → **No se
   paga**.
8. El distintivo de un cargo **aplazado** dice **`Aplazado de <mes>`**; el de uno previsto,
   `Previsto`; el de uno pagado, `Pagado` o `Pagado con el bote`; el de uno saltado, `No se paga`.
9. Los **cuatro** estados están.
10. Si el mes **no tiene cargos**, solo salen las tres cifras (las secciones **no**).
11. Las claves nuevas están **solo** en `es.ts`, con los textos **exactos** del contrato.
12. `ca.ts` y `en.ts` **no se tocan**; `make app-textos` **no falla**.
13. Los comentarios del código están en **castellano** y explican el porqué.

## Verificación

`make check && make app-check && make app-test && make app-textos && make app-e2e E2E=mes`.

**El recorrido** (`app/e2e/mes.spec.ts`), con el **nombre literal**: `el mes de la casa`.

Lo que esta subtarea comprueba:

- Se crea la cuenta (`crearCuenta`) y la casa (`crearCasa`).
- Se entra en la pestaña «Pagos» (pulsando la pestaña): se ve el **mes en curso** (con el texto del
  mes en minúscula), las **tres cifras** y las tres secciones (aunque no haya cargos, las cifras
  **sí** salen); `revisar(page, "Este mes")`.
- Se pulsa la flecha del **mes siguiente** y el mes cambia (el texto del mes es otro); se pulsa la
  del mes anterior y vuelve al de antes.
- **Sin casa**: se borra la casa guardada (`localStorage.removeItem("cuentasdecasa.casa")`, con
  `page.evaluate`) y se vuelve a la pestaña «Pagos»: se ve el estado vacío de «Mis casas».
- `sinErrores(errores)` al final.

## Fuera de alcance

- **«Qué hacemos con este pago»**, **«Marcar como pagado»**, **«¿De dónde ha salido el dinero?»**,
  **«Pagado entre varios»**, **«Ha sobrado»**, **«Aplazar el pago»** y **«Eliminar el pago»**: son de
  **UI2.10**.
- **Las reservas** del bote: son de **UI2.11**.
- **La pantalla de «Nuevo gasto»**: es de **UI2.7**.
- **Los textos en `ca.ts` y `en.ts`**: los traduce el principal por tandas.
- **El `README` de la app**: es de **UI2.14**.

## Informe

Los ficheros tocados, las claves añadidas, y la salida de `make check`, `make app-check`,
`make app-test`, `make app-textos` y `make app-e2e E2E=mes`.

## Revisión (MiniMax‑M3)

- [ ] La pestaña «Pagos» **no** dice «llegará pronto» y pinta el mes de la casa actual.
- [ ] **Sin casa** se ve el estado vacío de «Mis casas».
- [ ] El mes sale de `periodOf(new Date())` y las flechas lo cambian con `addMonths`.
- [ ] El texto del mes va en **minúscula** con «de» y el año.
- [ ] Las tres cifras salen de `balances.month` (no se suman en la interfaz) y con `euros()`.
- [ ] Los cargos se reparten en las tres secciones según su `status`, con los distintivos
      correctos (incluido `Aplazado de <mes>`).
- [ ] Los **cuatro** estados están.
- [ ] Las claves nuevas están **solo** en `es.ts`, con los textos exactos; `ca.ts` y `en.ts` **no se
      han tocado**.
- [ ] El recorrido tiene el nombre literal del brief y pasa con axe (0 fallos) y sin errores en la
      consola.

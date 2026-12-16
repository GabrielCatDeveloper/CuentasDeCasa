---
id: UI3.2
titulo: La cuota del mes: lo que te toca poner y qué hacer con lo que te sobra
estado: pendiente
quien: flash
padre: UI3
depende: UI3.1
intentos: 0
reintentos: 3
criterio: make check && make app-check && make app-textos && test -f app/src/pantallas/cuota.tsx && grep -qF 'export function TuCuota' app/src/pantallas/cuota.tsx && grep -qF 'export function LoQueMeSobre' app/src/pantallas/cuota.tsx && grep -qF 'cuota.titulo' app/src/i18n/es.ts && grep -qF 'cuota.sobre.explicacion' app/src/i18n/es.ts && grep -q 'tu cuota' app/e2e/saldos.spec.ts
---

# La cuota del mes y lo que sobra

## Objetivo

Las dos primeras pantallas del recorrido **11 · Lo que te toca y los saldos**:

1. **«Tu cuota»**: lo que le toca poner a quien mira este mes, con el desglose de los cargos del
   mes y los dos botones («Poner dinero» y «Lo que me sobre»).
2. **«Lo que me sobre»**: qué hacer con el dinero que sobra en el bote (descontarlo del mes
   siguiente o que se lo devuelvan a final de mes).

## Contexto

- **Skills que hay que leer antes de tocar nada**:
  - `.opencode/skills/cdc-frontend/SKILL.md` — la interfaz solo llama a `core/`; los **cuatro
    estados**; los formularios; el dinero.
  - `.opencode/skills/cdc-accesibilidad/SKILL.md` — **obligatoria**: cada campo con su `<label>`
    visible; el foco visible; 44 px; el estado no se dice solo con el color.
  - `.opencode/skills/cdc-dinero/SKILL.md` — **céntimos enteros**; la interfaz **no** reparte ni suma
    dinero: las partes de cada uno las dice el núcleo.
  - `.opencode/skills/cdc-textos/SKILL.md` — los textos salen de `t("clave")`, **letra por letra** del
    prototipo.
- **Lo que ya existe** (míralo antes de escribir):
  - `app/src/ui/componentes.tsx`: **`Campo`**, **`Fila`**, **`FilaGasto`** (de **UI2.3**),
    **`TarjetaImporte`** (de **UI2.3**), **`Opcion`** (de **UI3.1**), **`Segmentos`**,
    **`ControlSegmentado`**, **`Boton`**, **`BotonEnlace`**, **`Aviso`**, **`Ventana`**,
    **`VentanaFormulario`**, **`BarraConVolver`**, **`BarraPrincipal`**.
  - `app/src/pantallas/estados.tsx`: **`Cargando`**, **`ErrorDeCarga`**.
  - `app/src/carga.ts`: **`useCarga(cargar, deps)`**.
  - `app/src/App.tsx`: **`Dentro()`** (la función `pantallaDe(ruta)`), donde se enrutan las pantallas.
  - `app/src/rutas.tsx`: **`volver(alternativa)`** e **`ir(ruta)`**.
  - `app/src/i18n/index.tsx`: **`useT()`** con `t`, `tn`, `euros` y `error`.
  - `app/src/pantallas/mes.tsx`: **`EsteMes`**, el modelo de una pantalla de la casa con cifras.
- **El núcleo** (`core/src/local/client.ts`):
  - **`quota.get(houseId, period?)`**: la cuota de la casa en un mes. Devuelve `Quota`, que tiene
    `period` y `people` (una `QuotaPersonLine` por persona: `userId`, `username`, `name`,
    **`plannedCents`** (sus partes de los cargos previstos del mes), **`paidCents`** (sus partes de
    los cargos pagados), **`creditCents`** (lo que tenía a favor al acabar el mes anterior) y
    **`dueCents`** (lo que le queda por poner este mes)).
    Si no se pasa `period`, es el mes en curso.
  - **`charges.list(houseId, { period })`**: los cargos del mes. Cada `Charge` tiene su `name`, su
    `amountCents`, su `category` (`"fixed"`, `"variable"` o `"assigned"`), su `status`
    (`"planned"`, `"paid"` o `"skipped"`) y sus **`shares`** (las partes: cada una con `userId`,
    `name`, `weight` y **`amountCents`**).
  - **`members.setSurplus(houseId, mode)`**: el modo de excedente de **quien llama**: `"carry"`
    (descontarlo del mes siguiente) o `"refund"` (que se lo devuelvan del bote a final de mes).
  - **`members.list(houseId)`**: los miembros (para saber el nombre de cada persona).
  - **`periodOf(fecha)`** y **`addMonths(periodo, n)`**: los periodos (`"YYYY-MM"`), en
    `core/src/period.ts`.
- **El prototipo** (`design/build/50-cuota.js`):
  - **`contenidoTuCuota()`** (línea 25): la tarjeta de importe con la etiqueta `Este mes te toca
    poner`, el importe y el apoyo `Ya descontados {importe} a tu favor`; las **cinco filas** de los
    cargos (la luz, el internet, el jabón, el Netflix —`No eres responsable`— y el IBI —`Lo va
    apartando el bote`—); y los dos botones `Poner dinero` (primario) y `Lo que me sobre` (fantasma).
    La pantalla es una «Ventana · App» con la pestaña `Pagos` activa.
  - **`contenidoLoQueMeSobre()`** (línea 111): el texto `Cuando un gasto sale por menos de lo
    previsto, te sobra dinero en el bote.` y las **dos opciones** (la primera marcada):
    `Descontarlo del mes siguiente` y `Que me lo devuelvan del bote a final de mes`. Es una
    «Ventana · Formulario» con el título `Lo que me sobre`.
- **La épica UI3** (`tasks/UI3-saldos-cuota-y-cuenta-personal.md`): «Saldos, cuota, excedente y
  deudas **los calcula el núcleo**; la interfaz los enseña con `euros()` y el signo del prototipo
  (`+` y `−`, el menos U+2212).»
- **El recorrido**: `app/e2e/saldos.spec.ts` (**nuevo**, lo crea esta subtarea).

## Ficheros

- `app/src/pantallas/cuota.tsx` — **nuevo**: `TuCuota` y `LoQueMeSobre`.
- `app/src/App.tsx` — **se toca**: se enrutan las dos pantallas.
- `app/src/i18n/es.ts` — **se toca**: las claves nuevas del contrato.
- `app/e2e/saldos.spec.ts` — **nuevo**: la parte del recorrido de esta subtarea (el fichero es de
  varias subtareas de UI3: **no** reescribas lo que haya).
- `app/e2e/alcance.spec.ts` — **se toca**: las dos pantallas nuevas (`cuota` y `sobre`) salen en su
  lista `PANTALLAS` y en su recorrido `RECORRIDO`.

**No** se tocan: `app/src/ui/*`, `app/src/estilos/*`, `app/src/i18n/ca.ts`, `app/src/i18n/en.ts`,
`app/src/pantallas/casas.tsx` (la tarjeta de la casa es de **UI3.4**), ni nada de `core/` o
`design/`.

## Contrato

### Las rutas

| Ruta | Pantalla |
|---|---|
| `/casa/:id/cuota` | **Tu cuota** |
| `/casa/:id/cuota/sobre` | **Lo que me sobre** |

### En `app/src/pantallas/cuota.tsx` (nuevo)

**1. `TuCuota({ id }: { id: string })`**:

- `Ventana` con `BarraPrincipal` (título: el nombre de la casa, como la pantalla `Casa` de
  `app/src/pantallas/casas.tsx`) y `pantalla="cuota"`.
- Carga: `cliente.houses.get(id)`, `cliente.quota.get(id)` (el mes en curso) y
  `cliente.charges.list(id, { period: <el mes de la cuota> })`.
- **La línea de quien mira**: la de `quota.people` cuya `userId` sea el de `cuenta.person.personId`.
  - Si **no** está (no debería pasar: quien mira es de la casa), la pantalla se pinta con la
    carga de error (`ErrorDeCarga`).
- **La tarjeta de la cuota**: un `TarjetaImporte` con:
  - la etiqueta **`Este mes te toca poner`**,
  - el importe **`euros(mia.dueCents)`**,
  - y el apoyo **`Ya descontados {importe} a tu favor`** (`euros(mia.creditCents)`) **solo si**
    `creditCents > 0`.
  - El tono es el **neutro** (`tono="neutro"`): la cuota no es una deuda (lo que no se ha pagado no
    ha pasado; el rojo es para lo que de verdad se debe).
- **Las filas de los cargos del mes**: una por cargo de `charges.list`, **en el orden en que los
  da el núcleo** (no los reordenes). Cada fila es un `FilaGasto` con:
  - el nombre del cargo (`cargo.name`),
  - **sin detalle** (el prototipo no enseña el detalle en estas filas),
  - el importe: **la parte de ese cargo que le toca a quien mira**
    (`cargo.shares.find((s) => s.userId === mia.userId)?.amountCents`), con `euros()`.
  - Si **no** hay parte de ese cargo para quien mira (no es responsable, o el cargo lo paga el
    bote), el importe es **`—`** (la raya del prototipo, U+2014) y el detalle es:
    - **`No eres responsable`** si el cargo tiene alguna parte y quien mira no está en ella
      (es decir: `shares.length > 0` y no hay parte suya),
    - y **`Lo va apartando el bote`** si el cargo **no tiene ninguna parte** (`shares.length === 0`).
    - En los dos casos el detalle **se pinta** (el `FilaGasto` lo acepta en `detalle`).
- **Los dos botones**, en una fila (el `FilaGasto` no los lleva: ponlos en un `div` con la clase
  `fila-reparto`, que ya existe en `app/src/estilos/componentes.css` y reparte en una fila):
  - **`Poner dinero`** (primario, ancho): lleva a `/casa/<id>/poner-dinero` (la pantalla es de
    **UI3.3**: la ruta **se crea** aquí, aunque la pantalla todavía no exista).
  - **`Lo que me sobre`** (fantasma, ancho): lleva a `/casa/<id>/cuota/sobre`.
- Los **cuatro estados**: cargando (`Cargando`), error (`ErrorDeCarga` con `recargar`), y listo.
  - El **vacío**: si `charges.list` no devuelve ningún cargo, la tarjeta de la cuota se sigue
    pintando (con `dueCents` a 0) y **no** hay filas: no hay un estado vacío aparte (el prototipo
    no lo tiene).

**2. `LoQueMeSobre({ id }: { id: string })`**:

- `VentanaFormulario` con el título **`Lo que me sobre`**, `atras` = `/casa/<id>/cuota` y
  `pantalla="sobre"`.
- Carga: `cliente.members.list(id)` (para saber el modo de excedente de quien mira).
- El **texto de explicación**: `Cuando un gasto sale por menos de lo previsto, te sobra dinero en
  el bote.` (un `p` con la clase `t-cuerpo`).
- **Las dos opciones**, con el componente `Opcion` de **UI3.1**:
  - **`Descontarlo del mes siguiente`** (el valor `"carry"`),
  - **`Que me lo devuelvan del bote a final de mes`** (el valor `"refund"`).
- La opción marcada es la del **modo de excedente de quien mira**: se lee de `Member.surplus`
  (el `members.list(id)` lo trae: `surplus: "carry" | "refund"`). Si no está en la lista, es
  `"carry"`.
- **Guardar**: `await cliente.members.setSurplus(id, modo)` y se vuelve a `/casa/<id>/cuota`.
  - El botón de la barra de acciones dice **`Guardar`** (el `comun.guardar` de siempre): lo que se
    guarda es una **preferencia**, no algo que se crea. **No** pongas un texto propio.
  - El botón está **deshabilitado** mientras se guarda (`ocupado`).
- **Los cuatro estados**: cargando, error, y listo. El **vacío** no se da (siempre hay dos
  opciones).

### Las claves de `app/src/i18n/es.ts`

**Se añaden** (estos textos, **letra por letra** del prototipo):

| Clave | Texto |
|---|---|
| `cuota.titulo` | `Tu cuota` |
| `cuota.tarjeta` | `Este mes te toca poner` |
| `cuota.descontado` | `Ya descontados {importe} a tu favor` |
| `cuota.noResponsable` | `No eres responsable` |
| `cuota.apartandoBote` | `Lo va apartando el bote` |
| `cuota.ponerDinero` | `Poner dinero` |
| `cuota.sobre` | `Lo que me sobre` |
| `cuota.sobre.explicacion` | `Cuando un gasto sale por menos de lo previsto, te sobra dinero en el bote.` |
| `cuota.sobre.descontarlo` | `Descontarlo del mes siguiente` |
| `cuota.sobre.devolverlo` | `Que me lo devuelvan del bote a final de mes` |

**Las claves nuevas van **solo** en `es.ts`**: `ca.ts` y `en.ts` **no se tocan**.

## Requisitos

1. Las dos pantallas están en `app/src/pantallas/cuota.tsx` y se enrutan con las rutas del
   contrato.
2. La cuota la da **el núcleo** (`quota.get`): la pantalla **no calcula** ni `dueCents` ni
   `creditCents`.
3. La tarjeta de la cuota es un `TarjetaImporte` **neutro** (no rojo), con el apoyo solo si hay
   crédito.
4. Las filas de los cargos sale **una por cargo** del núcleo, **en su orden**, con la parte de
   quien mira (`shares`) y la raya `—` cuando no le toca (con su detalle: `No eres responsable` o
   `Lo va apartando el bote`).
5. Los dos botones de «Tu cuota» llevan a `/casa/<id>/poner-dinero` y `/casa/<id>/cuota/sobre`.
6. «Lo que me sobre» usa el componente `Opcion` de **UI3.1**, con las dos opciones y la marcada
   según `Member.surplus`.
7. «Lo que me sobre» guarda con `members.setSurplus(id, "carry" | "refund")` y vuelve a «Tu cuota».
8. Los importes se enseñan con `euros()`; el **menos es U+2212** (`−`), no un guion.
9. Los **cuatro** estados están en las dos pantallas.
10. Las claves nuevas están **solo** en `es.ts`, con los textos **exactos** del contrato.
11. `ca.ts` y `en.ts` **no se tocan**; `make app-textos` **no falla**.
12. Los comentarios del código están en **castellano** y explican el porqué.

13. Las pantallas nuevas de esta subtarea (`cuota` y `sobre`) están en `app/e2e/alcance.spec.ts`: su `data-pantalla` sale en la lista `PANTALLAS` y en el
    recorrido `RECORRIDO` (si no, el recorrido de alcance **falla** con «pantallas de la
    app sin recorrer»).
## Verificación

`make check && make app-check && make app-textos && make app-e2e E2E=saldos`.

**El recorrido** (`app/e2e/saldos.spec.ts`), con el **nombre literal**: `tu cuota`.

Lo que esta subtarea comprueba (al final del fichero, **añadido** a lo que haya):

- Se crea la cuenta (`crearCuenta`) y la casa (`crearCasa`).
- Se llega a «Tu cuota» por su ruta (`/#/casa/<id>/cuota`): se ve la tarjeta con la etiqueta
  `Este mes te toca poner` y el importe `0,00 €` (la casa está vacía: no hay cargos).
  `revisar(page, "Tu cuota")`.
- Se crea un gasto (como en `app/e2e/mes.spec.ts`: se rellenan `gastos.nuevo.nombre` y
  `gastos.nuevo.importe` y se pulsa `gastos.nuevo.añadir`) y se vuelve a «Tu cuota»: ahora sale
  **una fila** con el nombre del gasto y el importe de la parte de Ana.
- Se pulsa «Poner dinero»: la ruta es `/#/casa/<id>/poner-dinero` (la pantalla es de **UI3.3**:
  en esta subtarea **no** hay que pintarla; el recorrido **no** llega a esa pantalla: solo se
  comprueba el enlace con `expect(page).toHaveURL(...)` y se vuelve atrás).
- Se vuelve a «Tu cuota» y se pulsa «Lo que me sobre»: sale la pantalla con las dos opciones y la
  marcada es `Descontarlo del mes siguiente` (el modo por defecto). `revisar(page, "Lo que me
  sobre")`.
- Se marca la otra opción (`Que me lo devuelvan del bote a final de mes`) y se guarda: se vuelve a
  «Tu cuota».
- `sinErrores(errores)` al final.

## Fuera de alcance

- **«Poner dinero»** (la pantalla y el recorrido de la aportación): es de **UI3.3**.
- **«Aportación por confirmar»**: es de **UI3.3**.
- **La tarjeta de la casa** (la fila «Aún tienes que poner en el bote»): es de **UI3.4**.
- **Los saldos** y **el saldo de una persona**: son de **UI3.4** y **UI3.5**.
- **«Devolver lo que sobra»**: es de **UI3.5**.
- Los textos en `ca.ts` y `en.ts`: los traduce el principal por tandas.
- El `README` de la app: es de **UI3.12**.

## Informe

Los ficheros tocados, las claves añadidas, y la salida de `make check`, `make app-check`,
`make app-textos` y `make app-e2e E2E=saldos`.

## Revisión (MiniMax‑M3)

- [ ] Las dos pantallas están en `app/src/pantallas/cuota.tsx` y se enrutan bien.
- [ ] La cuota la da `quota.get` del núcleo: no hay sumas de dinero en la pantalla.
- [ ] La tarjeta es **neutra** (no roja) y el apoyo sale solo si hay crédito.
- [ ] Las filas son una por cargo, **en el orden del núcleo**, con la parte de quien mira y la
      raya `—` con su detalle (`No eres responsable` / `Lo va apartando el bote`).
- [ ] Los dos botones de «Tu cuota» llevan a las rutas del contrato.
- [ ] «Lo que me sobre» usa `Opcion` y guarda con `members.setSurplus` (vuelve a «Tu cuota»).
- [ ] Los importes usan `euros()` y el menos es **U+2212**.
- [ ] Las claves nuevas están **solo** en `es.ts`, con los textos exactos; `ca.ts` y `en.ts` **no se
      han tocado**.
- [ ] El recorrido tiene el nombre literal del brief y pasa con axe (0 fallos) y sin errores en la
      consola.

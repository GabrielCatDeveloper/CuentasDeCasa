---
id: UI3.3
titulo: Poner dinero en el bote y confirmar (o rechazar) una aportación
estado: pendiente
quien: flash
padre: UI3
depende: UI3.2
intentos: 0
reintentos: 3
criterio: make check && make app-check && make app-textos && test -f app/src/pantallas/aportar.tsx && grep -qF 'export function PonerDinero' app/src/pantallas/aportar.tsx && grep -qF 'export function AportacionPorConfirmar' app/src/pantallas/aportar.tsx && grep -qF 'aportar.titulo' app/src/i18n/es.ts && grep -qF 'aportacion.titulo' app/src/i18n/es.ts && grep -q 'una aportación por confirmar' app/e2e/saldos.spec.ts
---

# Poner dinero y confirmar una aportación

## Objetivo

Las dos pantallas siguientes del recorrido **11 · Lo que te toca y los saldos**:

1. **«Poner dinero en el bote»**: cuánto pone quien mira en el bote y la nota que lo explica (una
   aportación no cuenta hasta que el tesorero la confirma).
2. **«Aportación por confirmar»**: lo que el tesorero tiene que confirmar o rechazar.

## Contexto

- **Skills que hay que leer antes de tocar nada**:
  - `.opencode/skills/cdc-frontend/SKILL.md` — la interfaz solo llama a `core/`; los **cuatro
    estados**; los formularios; el dinero.
  - `.opencode/skills/cdc-accesibilidad/SKILL.md` — **obligatoria**: cada campo con su `<label>`
    visible; el foco visible; 44 px; el estado no se dice solo con el color.
  - `.opencode/skills/cdc-dinero/SKILL.md` — **céntimos enteros**; los importes se escriben en
    euros («12,5», «1.234,56») y van al núcleo en **céntimos enteros**.
  - `.opencode/skills/cdc-textos/SKILL.md` — los textos salen de `t("clave")`, **letra por letra** del
    prototipo.
- **Lo que ya existe** (míralo antes de escribir):
  - `app/src/ui/componentes.tsx`: **`Campo`** (con `importe`, `ayuda` y `error`), **`Fila`**,
    **`FilaGasto`**, **`DistintivoEstado`**, **`Boton`**, **`Aviso`**, **`Ventana`**,
    **`VentanaFormulario`**, **`BarraConVolver`**, **`BarraPrincipal`**.
  - `app/src/pantallas/estados.tsx`: **`Cargando`**, **`ErrorDeCarga`**.
  - `app/src/carga.ts`: **`useCarga(cargar, deps)`**.
  - `app/src/App.tsx`: **`Dentro()`** (la función `pantallaDe(ruta)`), donde se enrutan las pantallas.
  - `app/src/rutas.tsx`: **`volver(alternativa)`** e **`ir(ruta)`**.
  - `app/src/i18n/index.tsx`: **`useT()`** con `t`, `tn`, `euros` y `error`.
  - `app/src/pantallas/reservas.tsx`: **`ApartarDinero`**, el modelo de un formulario con un
    `Campo` de importe (`importe`), un `Campo` de texto y un `Aviso`.
  - `app/src/pantallas/mes.tsx`: **`EsteMes`**.
- **El núcleo** (`core/src/local/client.ts`):
  - **`contributions.create(houseId, input)`**: registra una aportación. El `ContributionInput` es
    `{ amountCents: number; note?: string; userId?: string; paidBy?: PaidBy }`. Sin `userId`, la
    aportación es **de quien la registra**.
  - **`contributions.list(houseId, filter?)`**: las aportaciones de la casa. Filtros: `userId` y
    `status` (`"pending"`, `"confirmed"` o `"rejected"`). La `Contribution` trae `id`, `userId`,
    `username`, `name` (de quien aporta), `amountCents`, `note`, `status`, `createdById`,
    `createdAt` (una **cadena ISO**), `decidedById` y `decidedAt`.
  - **`contributions.get(houseId, contributionId)`**: una aportación.
  - **`contributions.confirm(houseId, contributionId)`**: la confirma (un tesorero).
  - **`contributions.reject(houseId, contributionId)`**: la rechaza (un tesorero).
  - **`members.list(houseId)`**: los miembros (cada uno con `userId`, `name`, `role` e
    **`isTreasurer`**).
  - **`parseEuros(texto)`**: en `core/src/money.ts`: el texto en euros → céntimos enteros (o `null`
    si no vale).
- **El prototipo** (`design/build/51-aportar-dinero.js`):
  - **`contenidoPonerDinero()`** (línea 21): el campo de importe **`¿Cuánto has puesto?`** (con
    `38,94 €` escrito), el campo **`Nota (opcional)`** (con `Bizum de diciembre`) y el aviso
    `El tesorero tiene que confirmarlo. Hasta entonces no cuenta.` (tipo **Información**). Es una
    «Ventana · Formulario» con el título `Poner dinero en el bote` y el botón de la barra de
    acciones que dice `Poner dinero`.
  - **`contenidoAportacionPorConfirmar()`** (línea 45): el **importe** arriba (`38,94 €`, con el
    estilo de los importes de las filas), la **fecha** (`hoy, 10:42`) y la **nota**
    (`Bizum de diciembre`) debajo (pequeñas, en `text/secondary`), el **distintivo de estado**
    `Pendiente` (con su reloj y su texto: el estado no se dice solo con el color) y los dos
    botones `Confirmar` (primario) y `Rechazar` (peligro secundario). Es una «Ventana · Detalle»
    con el título `Aportación de {nombre}`.
- **La épica UI3**: «Lo que necesita a otra persona (aceptar una deuda, confirmar una aportación) se
  comprueba con lo que ve quien lo crea».
- **El recorrido**: `app/e2e/saldos.spec.ts` (lo crea **UI3.2**: **añade** tu parte, no lo
  reescribas).

## Ficheros

- `app/src/pantallas/aportar.tsx` — **nuevo**: `PonerDinero` y `AportacionPorConfirmar`.
- `app/src/App.tsx` — **se toca**: se enrutan las dos pantallas.
- `app/src/i18n/es.ts` — **se toca**: las claves nuevas del contrato.
- `app/e2e/saldos.spec.ts` — **se toca**: se **añade** la parte del recorrido de esta subtarea.

**No** se tocan: `app/src/ui/*`, `app/src/estilos/*`, `app/src/i18n/ca.ts`, `app/src/i18n/en.ts`, ni
nada de `core/` o `design/`.

## Contrato

### Las rutas

| Ruta | Pantalla |
|---|---|
| `/casa/:id/poner-dinero` | **Poner dinero en el bote** |
| `/casa/:id/aportacion/:contributionId` | **Aportación por confirmar** |

### En `app/src/pantallas/aportar.tsx` (nuevo)

**1. `PonerDinero({ id }: { id: string })`**:

- `VentanaFormulario` con el título **`Poner dinero en el bote`**, `atras` = `/casa/<id>/cuota` y
  `pantalla="poner-dinero"`.
- El botón de la barra de acciones dice **`Poner dinero`** (la clave `aportar.poner`): lo que se
  hace es poner dinero, no «Guardar».
- Carga: `cliente.quota.get(id)` y `cliente.balances.house(id)` (para el aviso y para el importe
  por defecto).
- El **campo del importe**: un `Campo` con `importe` (así el valor va en el color del texto), la
  etiqueta **`¿Cuánto has puesto?`** y el valor inicial:
  - el **`dueCents`** de la línea de quien mira en `quota.get(id)` (lo que le toca poner), escrito
    en euros: el importe en céntimos dividido entre 100, con **coma** decimal y sin el símbolo
    `€` (el campo **no** lleva el euro: el importe se escribe «38,94»).
  - Con `dueCents` a 0, el campo sale **vacío**.
  - El botón está **deshabilitado** si el campo no tiene un importe válido (un `parseEuros` que
    devuelva `null` o un importe `<= 0`).
- El **campo de la nota**: un `Campo` con la etiqueta **`Nota (opcional)`**. Si se deja vacío, la
  nota es `null` (no `""`).
- El **aviso** (tipo `info`): `El tesorero tiene que confirmarlo. Hasta entonces no cuenta.`
- **Guardar**: `await cliente.contributions.create(id, { amountCents, note })` (sin `userId`: la
  aportación es de quien la registra), y se vuelve a `/casa/<id>/cuota`.
- Los **cuatro** estados: cargando (`Cargando`), error (`ErrorDeCarga`), listo y —el vacío— **no se
  da** (siempre hay un campo que rellenar).

**2. `AportacionPorConfirmar({ id, contributionId }: { id: string; contributionId: string })`**:

- `Ventana` con `BarraConVolver` (título: **`Aportación de {nombre}`**, donde `{nombre}` es el
  `name` de la aportación: el de **quien aporta**, no el de quien la registró) y `atras` =
  `/casa/<id>/cuota`, y `pantalla="aportacion"`.
- Carga: `cliente.contributions.get(id, contributionId)` y `cliente.members.list(id)`.
- Si **quien mira no es tesorero** (`members.list` no tiene ningún miembro con `isTreasurer`),
  la pantalla se pinta **igual** pero **sin los dos botones**: solo el contenido (el importe, la
  fecha, la nota y el distintivo). No se avisa de nada más.
- El **contenido**, en este orden:
  1. El **importe**: `euros(aportacion.amountCents)`, en grande. Usa el `Campo` con `importe`? **No**:
     es un texto, no un campo. Pinta un `p` con la clase `t-importe-grande` (la que usa la tarjeta
     de la casa, en `app/src/pantallas/casas.tsx`).
  2. La **fecha**: `hoy, 10:42` (el **día y la hora** de `createdAt`). Como `createdAt` es una
     cadena ISO, se parsea con `new Date(aportacion.createdAt)` y se escribe con `Intl`:
     - la fecha, con `Intl.DateTimeFormat` en el `locale` del idioma de la pasada
       (`LOCALE[idioma]`, como en `app/src/pantallas/mes.tsx`), en formato `dateStyle: "medium"`
       (por ejemplo «16/12/2026» en castellano),
     - y la hora, con `Intl.DateTimeFormat` en `hour: "2-digit", minute: "2-digit"` (por ejemplo
       «10:42»),
     - **separadas por una coma y un espacio**: `, `.
     - **Si la fecha es la de hoy**, la parte de la fecha se escribe **`hoy`** (en minúscula) en
     lugar de la fecha; la hora, igual.
  3. La **nota**: `aportacion.note` (si la hay; si no, **no se pinta**).
  4. El **distintivo**: `DistintivoEstado estado="pendiente"` (el de **UI2.3**): el reloj y el
     texto «Pendiente». Sale a la izquierda (no estirado).
  5. Los **dos botones**, en una fila (el `div` con la clase `fila-reparto`):
     - **`Confirmar`** (primario, ancho): `await cliente.contributions.confirm(id, contributionId)`
       y se vuelve a `/casa/<id>/cuota`.
     - **`Rechazar`** (peligro secundario, ancho): `await cliente.contributions.reject(id,
       contributionId)` y se vuelve a `/casa/<id>/cuota`.
     - Los dos botones están **deshabilitados** mientras se guarda.
- Los **cuatro** estados: cargando, error, listo. El vacío no se da (una aportación siempre
  existe).

### Las claves de `app/src/i18n/es.ts`

**Se añaden** (estos textos, **letra por letra** del prototipo):

| Clave | Texto |
|---|---|
| `aportar.titulo` | `Poner dinero en el bote` |
| `aportar.importe` | `¿Cuánto has puesto?` |
| `aportar.nota` | `Nota (opcional)` |
| `aportar.aviso` | `El tesorero tiene que confirmarlo. Hasta entonces no cuenta.` |
| `aportar.poner` | `Poner dinero` |
| `aportacion.titulo` | `Aportación de {nombre}` |
| `aportacion.hoy` | `hoy` |
| `aportacion.confirmar` | `Confirmar` |
| `aportacion.rechazar` | `Rechazar` |

**Las claves nuevas van **solo** en `es.ts`**: `ca.ts` y `en.ts` **no se tocan**.

## Requisitos

1. Las dos pantallas están en `app/src/pantallas/aportar.tsx` y se enrutan con las rutas del
   contrato.
2. «Poner dinero» usa `contributions.create` **sin `userId`** (la aportación es de quien la
   registra) y vuelve a «Tu cuota».
3. El importe del campo se escribe en **euros con coma decimal y sin `€`**, y va al núcleo en
   **céntimos enteros** (`parseEuros`).
4. El botón de «Poner dinero» está **deshabilitado** si el importe no es válido o es `<= 0`.
5. El botón de la barra de acciones de «Poner dinero» dice `Poner dinero` (no «Guardar»).
6. «Aportación por confirmar» pinta el importe, la fecha (con `hoy` si es la de hoy), la nota (si la
   hay) y el distintivo `Pendiente`.
7. Los dos botones (`Confirmar` y `Rechazar`) **solo** salen si quien mira es tesorero, y llaman a
   `contributions.confirm` / `contributions.reject`.
8. Los **cuatro** estados están en las dos pantallas.
9. Las claves nuevas están **solo** en `es.ts`, con los textos **exactos** del contrato.
10. `ca.ts` y `en.ts` **no se tocan**; `make app-textos` **no falla**.
11. Los comentarios del código están en **castellano** y explican el porqué.

12. Las pantallas nuevas de esta subtarea (`poner-dinero` y `aportacion`) están en `app/e2e/alcance.spec.ts`: su `data-pantalla` sale en la lista `PANTALLAS` y en el
    recorrido `RECORRIDO` (si no, el recorrido de alcance **falla** con «pantallas de la
    app sin recorrer»).
## Verificación

`make check && make app-check && make app-textos && make app-e2e E2E=saldos`.

**El recorrido** (`app/e2e/saldos.spec.ts`), con el **nombre literal**: `una aportación por
confirmar`.

Lo que esta subtarea comprueba (al final del fichero, **añadido** a lo que haya):

- Se crea la cuenta (`crearCuenta`) y la casa (`crearCasa`).
- Se llega a «Poner dinero en el bote» por su ruta (`/#/casa/<id>/poner-dinero`): se ven el campo
  `¿Cuánto has puesto?`, el campo `Nota (opcional)` y el aviso.
  `revisar(page, "Poner dinero")`.
- Se rellena el importe (`20`) y se guarda: se vuelve a «Tu cuota».
- Se comprueba que en el libro de la casa hay **una aportación pendiente**: se llega a la pantalla
  `/#/casa/<id>/aportacion/<id-de-la-aportacion>` por su ruta. El id de la aportación se saca del
  almacén del dispositivo (como hace `idDeCorreccion` en `app/e2e/alcance.spec.ts`: se abre la base
  de datos `cuentasdecasa`, se lee el almacén `eventos` con la clave `house:<id-de-la-casa>` y se
  busca el suceso `contribution_created`, de cuyo `data.contributionId` sale).
- En esa pantalla se ven el importe (`20,00 €`), el distintivo `Pendiente` y los dos botones
  (`Confirmar` y `Rechazar`). `revisar(page, "Aportación por confirmar")`.
- Se pulsa `Confirmar`: se vuelve a «Tu cuota».
- `sinErrores(errores)` al final.

## Fuera de alcance

- **La tarjeta de la casa** (la fila «Aún tienes que poner en el bote»): es de **UI3.4**.
- **Los saldos** y **el saldo de una persona**: son de **UI3.4** y **UI3.5**.
- **«Devolver lo que sobra»**: es de **UI3.5**.
- **La lista de las aportaciones pendientes** de la casa (de dónde se llega a «Aportación por
  confirmar» pulsando): la pantalla de «Saldos» (**UI3.4**) y la casa (**UI3.4**) las muestran; el
  recorrido de esta subtarea **llega por la ruta** (no por un enlace).
- Los textos en `ca.ts` y `en.ts`: los traduce el principal por tandas.
- El `README` de la app: es de **UI3.12**.

## Informe

Los ficheros tocados, las claves añadidas, y la salida de `make check`, `make app-check`,
`make app-textos` y `make app-e2e E2E=saldos`.

## Revisión (MiniMax‑M3)

- [ ] Las dos pantallas están en `app/src/pantallas/aportar.tsx` y se enrutan bien.
- [ ] «Poner dinero» llama a `contributions.create` **sin `userId`** y vuelve a «Tu cuota».
- [ ] El importe se escribe en euros (coma, sin `€`) y va al núcleo en céntimos enteros.
- [ ] El botón está deshabilitado con el importe inválido o `<= 0`, y dice `Poner dinero`.
- [ ] «Aportación por confirmar» pinta el importe, la fecha (con `hoy` si es hoy), la nota y el
      distintivo `Pendiente`.
- [ ] Los botones `Confirmar` / `Rechazar` **solo** salen si quien mira es tesorero.
- [ ] Las claves nuevas están **solo** en `es.ts`, con los textos exactos; `ca.ts` y `en.ts` **no se
      han tocado**.
- [ ] El recorrido tiene el nombre literal del brief y pasa con axe (0 fallos) y sin errores en la
      consola.

# Notas de C1 · Decisiones que la épica no da

Lo que la épica **sí** da se copia letra por letra en las subtareas. Aquí están las cosas que
**no** da y que son del principal (o que se puntúan aquí para que el principal lo decida).

## 1 · La pantalla de «Actualización necesaria» y el `version.json`: quién lo consulta

La épica dice: «Va con la app un `version.json`: `{ version, proto, required, note }`. La app lo
consulta al arrancar y cada hora, si hay conexión».

**Decisión de las subtareas**:

- El `version.json` se sirve desde **`app/public/version.json`** (la carpeta `public/` de Vite: lo
  que hay en ella sale en la raíz del sitio, así que se pide con `fetch("/version.json")`).
- **El contenido de `app/public/version.json` en esta versión** es:

  ```json
  { "version": "0.1.0", "proto": 1, "required": false, "note": "" }
  ```

  - `version`: la de `app/package.json` (la de la app que se está publicando).
  - `proto`: el `CORE_PROTOCOL` del núcleo (1).
  - `required`: `false` (esta versión **no** es de cuentas: no obliga a actualizar).
  - `note`: `""` (no hay nota: `required` es `false`).

- **Cómo se compara la versión**: con el **número de versión** de `app/package.json`, comparado
  **por partes** (no como texto): `"0.2.0" > "0.1.0"`. La comparación es de **números separados por
  puntos**, de tres partes como máximo; una parte que no es un número vale `0`. Así `"0.10.0"` es
  **mayor** que `"0.9.0"` (que es lo que pasa si se comparan como texto).
- **Cada cuánto se consulta**: al arrancar la app y **cada hora** (un `setInterval` de
  `3_600_000` ms). Solo si hay conexión: si el `fetch` falla, **no pasa nada** (sin conexión no se
  sabe, y para eso está `book_requires`).
- **Dónde vive**: en el **`ProveedorSesion`** (`app/src/sesion.tsx`), que ya es el que abre el
  almacén y sabe si la sesión está abierta. El estado se expone como `actualizacionRequerida:
  { version: string } | null`.

> **Ojo**: el `version.json` es del **sitio donde se publica la app** (el `public/` de la build), no
> del repositorio de la app: quien publica la app es quien lo cambia (y pone `required: true` si la
> versión es de cuentas).

## 2 · El botón «Actualizar la app»: qué hace **hasta UI5**

La épica dice: «Hasta UI5, recarga la página. Con UI5, aplica la versión nueva del service worker y
recarga. Deja la nota en `tasks/C1-notas.md` para UI5».

**Decisión de las subtareas (hasta UI5)**: el botón **recarga la página**: `window.location.reload()`.

**Lo que hay que hacer en UI5** (nota para UI5, no para estas subtareas):

- Con el service worker (la PWA de UI5), el botón **no** puede ser un `reload` a secas: hay que
  **pedir la versión nueva del service worker** y, cuando la tenga, recargar. La idea:

  ```ts
  // En UI5: registrar el service worker, esperar a que haya uno activo y
  // pedir la actualización; cuando el service worker nuevo esté activo, recargar.
  const registro = await navigator.serviceWorker.getRegistration();
  await registro?.update();
  await registro?.waiting?.postMessage({ type: "SKIP_WAITING" });
  window.location.reload();
  ```

- **El botón «Actualizar la app» de la app instalable** (el `prompt` del `beforeinstallprompt`) es
  **otro** botón, en otro sitio: **no** es este. Este es el de «hay una versión nueva».
- La pantalla de «Actualización necesaria» (punto 1) **también** usa este botón: con `required: true`
  **no** se puede seguir usando la app, así que el botón es el único.

## 3 · Los avisos de `olderPeers` y la pantalla de dispositivos

La épica dice: «En la pantalla de dispositivos y sincronización, por cada persona de `olderPeers`:
… Si esa pantalla aún no existe (llega con UI4), la nota va a `tasks/C1-notas.md` para UI4, y aquí
solo el aviso de arriba».

**Decisión de las subtareas**: **la pantalla de dispositivos y sincronización no existe todavía**
(llega con **UI4**, `tasks/UI4-otro-dispositivo-invitaciones-y-sincronizar.md`). Así que **estas
subtareas no la crean**: solo:

- El **aviso suave** (`newerVersion`), que va en las pantallas de **casa** y de **cuenta** (las dos
  que existen), y
- El **dato**: `client.compat.status()` devuelve `olderPeers` (con `personId`, `name` y
  `deviceName`), para que UI4 lo use cuando llegue.

**Nota para UI4** (lo que falta hacer allí):

- En la pantalla de dispositivos y sincronización, por cada persona de `olderPeers`, una fila (o un
  aviso) con el texto:
  - es: `{persona} usa una versión antigua de la app: puede que no vea lo último.`
  - ca: `{persona} fa servir una versió antiga de l'app: potser no veu el més recent.`
  - en: `{persona} is using an older version of the app and may not see the latest changes.`
- `{persona}` es el **nombre** de la persona (`olderPeers[].name`), no su id: si no hay nombre, sale
  «Alguien» (como en el historial, `core/src/local/history.ts`).

## 4 · Los textos de los avisos: las claves de `es.ts`, `ca.ts` y `en.ts`

La épica da los textos **letra por letra** (es, ca y en). Las subtareas los ponen en los **tres**
idiomas (`app/src/i18n/es.ts`, `ca.ts` y `en.ts`), porque la épica los da en los tres.

- **Los chia y el inglés**: `cdc-textos` dice que los traduce el principal, pero **la épica da
  los tres** y son **textos nuevos** (que no salen del prototipo). Aquí **sí** se escriben los
  tres, **letra por letra** como los da la épica: la épica manda sobre el resto de la regla.
- Las claves nuevas (las de esta épica) son:

  | Clave | Para qué |
  |---|---|
  | `actualizar.boton` | El botón «Actualizar la app». |
  | `actualizar.necesaria.titulo` | El título de la pantalla «Actualización necesaria». |
  | `actualizar.necesaria.texto` | El texto de esa pantalla. |
  | `actualizar.aviso` | El aviso suave de `newerVersion`. |
  | `actualizar.casa` | El aviso fijo de una casa que hay que actualizar (`{casa}` y `{fecha}`). |
  | `actualizar.casa.cuentas` | El aviso fijo de una casa con `needsUpdate` por `"accounts"` (`{casa}`). |
  | `actualizar.espacio` | El subtítulo del espacio nuevo (`Actualiza la app para abrirlo`). |
  | `actualizar.espacio.titulo` | El título del espacio nuevo (`Un espacio nuevo`). |
  | `error.update_required` | El mensaje de `update_required` (`Actualiza la app para hacer cambios aquí.`). |

- Los **textos con variables** (`{casa}`, `{fecha}`) se rellenan con el `t("clave", { … })` de
  `app/src/i18n/index.tsx` (que sustituye `{casa}` y `{fecha}` por su valor).
- El **`update_required`** también llega como **`ApiError`** del núcleo (con `code`
  `update_required`): la app enseña su `message` (como todos los errores del núcleo).

## 5 · El aviso de una casa que hay que actualizar: la fecha

La épica dice: «Para ver {casa} al día, actualiza la app. Mientras, ves cómo estaba el {fecha}.»

**Decisión de las subtareas**:

- `{casa}` es el **nombre** de la casa (el `name` del estado de la casa; si no hay nombre, el id).
- `{fecha}` es **la fecha del `book_requires`** (el `at` del suceso), escrita como **día, «de», mes**
  (el formato de `cdc-textos`: «5 de diciembre»; con el año si no es este año).
- La fecha sale del **`client.compat.status().booksNeedingUpdate`**: cada fila lleva `since` (el
  `at` del `book_requires`, en milisegundos). La app lo pasa a texto.

## 6 · Los textos del `version.json` y el `note`

La épica dice que el `version.json` lleva `{ version, proto, required, note }`. **No** dice qué se
enseña del `note`.

**Decisión de las subtareas**: el `note` **no** se enseña en ningún sitio (el texto de la pantalla
de «Actualización necesaria» es el **literal** de la épica, no el `note`). El `note` queda en el
`version.json` para quien publica la app, por si algún día hace falta.

## 7 · El aviso suave de `newerVersion`: en qué pantallas

La épica dice: «Si `newerVersion`, un aviso arriba, en las pantallas de casa y de cuenta, que no tapa
nada».

**Decisión de las subtareas**: el aviso sale en:

- La pantalla de **la casa** (`app/src/pantallas/casas.tsx`, la función `Casa`).
- La pantalla de **tu cuenta** (`app/src/pantallas/cuenta.tsx`, la función `TuCuenta`).

**No** sale en «Mis casas» (la lista): la épica dice «casa y de cuenta», y son esas dos.

- «que no tapa nada»: es un bloque **normal** del contenido (debajo de la barra, antes de lo demás),
  **no** un `position: fixed` ni un `overlay`. Sale en su sitio en el flujo, así que no tapa nada.
- El aviso **no** lleva botón («Actualizar la app»): la épica dice «El botón para actualizar lo
  pone UI5 (la app instalable). Aquí, solo el texto.»

## 8 · El «espacio nuevo» en la lista de casas: cómo se guarda

La épica dice: «Libros de un tipo desconocido (punto 1) salen en la lista de espacios como un hueco»
y «Un espacio de un tipo desconocido, en la lista de casas: es: `Un espacio nuevo` /
`Actualiza la app para abrirlo`… Al pulsarlo, se actualiza».

**Decisión de las subtareas**:

- El hueco sale en la **lista de casas** (`MisCasas`), como una **fila más** de la lista, con:
  - **título**: `Un espacio nuevo` (es) / `Un espai nou` (ca) / `A new space` (en).
  - **detalle**: `Actualiza la app para abrirlo` (es) / `Actualitza l'app per obrir-lo` (ca) /
    `Update the app to open it` (en).
- **Al pulsarlo se actualiza**: `window.location.reload()` (igual que el botón «Actualizar la app»
  hasta UI5).
- La fila **no** lleva avatar (no hay nombre) ni chevron (no lleva a otro sitio: se recarga).

## 9 · Lo que el `LocalClient` gana: `compat`

La épica dice: `client.compat.status()` devuelve `{ newerEvents, unknownBooks, storedMessages,
olderPeers }` (y `newerVersion`).

**Decisión de las subtareas**:

- `compat` es **una propiedad más** del `LocalClient`: `readonly compat: LocalCompatApi`, con
  `status(): Promise<CompatStatus>`.
- La forma de `CompatStatus` (en `core/src/local/client.ts`):

  ```ts
  export interface CompatStatus {
    /** Si hay algo de una versión más nueva (los tres primeros o la lista de libros). */
    newerVersion: boolean;
    /** Los eventos de tipos que esta versión no conoce (en libros que sí conoce). */
    newerEvents: number;
    /** Los libros de tipos que esta versión no conoce. */
    unknownBooks: number;
    /** Los mensajes del buzón o del canal guardados sin entender. */
    storedMessages: number;
    /** Las personas con las que se comparte algún libro y cuya versión es más antigua. */
    olderPeers: { personId: string; name: string; deviceName: string }[];
    /** Los libros que necesitan una versión más nueva para plegarse bien. */
    booksNeedingUpdate: { book: string; name: string | null; since: number }[];
  }
  ```

- `newerVersion` es `true` si `newerEvents > 0` **o** `unknownBooks > 0` **o** `storedMessages > 0`
  **o** `booksNeedingUpdate` **no está vacía**.

## 10 · `CORE_PROTOCOL` y el `app` (la versión de la app) en el resumen

La épica dice: «El resumen (`"v2|<libro>|<json>"`) gana dos campos opcionales en su JSON: `app`, la
versión de la app (`app/package.json`), que el núcleo recibe al crear el cliente; `proto`, el
`CORE_PROTOCOL`. Un resumen sin ellos es de una versión anterior a esta: `proto` 0.»

**Decisión de las subtareas**:

- El `createLocalClient` (de `core/src/local/client.ts`) gana **una** opción nueva:
  `appVersion?: string` (la versión de la app: la de `app/package.json`, que **la app** le pasa).
  - Si no se pasa, el resumen **no lleva** `app` (o lleva `""`): da igual, porque un resumen sin
    `app` es de una versión anterior (y su `proto` es 0 si tampoco lleva `proto`).
- El resumen lleva siempre `proto` (el `CORE_PROTOCOL` del núcleo, que es 1).
- El `parseSummary` **acepta campos de más** (no los rechaza): el test lo comprueba (la épica lo
  pide: «Comprueba que el `parseSummary` actual acepta campos de más, con un test»).

## 11 · Los libros congelados: la carpeta y el script

La épica dice: «`core/tests/congelados/v0.1/` contiene: un libro de casa que use **todos** los
`kind` de `house`; uno `me` con todos los suyos; uno `pair` con los suyos. Se generan con un script
determinista (reloj y aleatorio fijos): `make congelar`. Junto a cada uno, el **estado esperado**
en JSON (lo que dan los `*Out` del cliente) y un `LEEME.md`».

**Decisión de las subtareas**:

- La carpeta es **`core/tests/congelados/v0.1/`**, con **tres** libros y **cuatro** ficheros por
  libro, más el `LEEME.md`:
  - `casa.json` — el **libro** (la lista de eventos) de la casa.
  - `casa.esperado.json` — el **estado esperado** (lo que da el cliente).
  - `me.json`, `me.esperado.json`.
  - `pair.json`, `pair.esperado.json`.
  - `LEEME.md` — cómo se congeló y que **no se cambian nunca**.
- El script es **`core/tests/congelar.ts`** (un programa de Deno, en la carpeta de los tests: así
  `deno test` **no** lo ejecuta, porque no acaba en `_test.ts`).
- La orden es **`make congelar`**, que corre el script en el contenedor de desarrollo (como las
  demás órdenes del `Makefile`): `$(RUN) deno run --allow-read --allow-write=core/tests/congelados
  core/tests/congelar.ts`.
- El script es **determinista**: reloj fijo (`new Date("2026-01-15T10:00:00Z").getTime()`), aleatorio
  fijo (un generador con semilla, o una lista de números) y **personas fijas** (ids fijos, no
  `crypto.randomUUID()`).
- **Los ficheros congelados no se cambian nunca**: el test `core/tests/local_congelados_test.ts` los
  compara con lo que da el plegado, así que si una versión nueva cambia el estado, **el test
  falla**.

## 12 · El `book_requires`: quién lo firma y cómo se sabe que es crítico

La épica dice: «Lo puede firmar cualquier miembro, y cuenta el mayor `proto`.» y «El registro de
tipos lleva, por cada `kind`, el `proto` en el que apareció y si es **crítico**: si cambia dinero,
saldos, miembros o permisos, y una versión que no lo conoce enseñaría algo falso.»

**Decisión de las subtareas**:

- **Crítico** es una propiedad **del `kind`** en el registro (no del suceso): la lista de los
  `kind` críticos de esta versión son los que cambian **dinero, saldos, miembros o permisos**:
  - `house` (miembros, roles, permisos): `member_added`, `member_joined`, `invite_used`,
    `member_removed`, `member_left`, `member_role_changed`, `member_treasurer_changed`,
    `member_participation_changed`, `member_surplus_changed`, `demotion_scheduled`,
    `demotion_cancelled`, `key_rotated`, `person_rekeyed`, `income_updated`,
    `house_shares_changed`, `house_split_changed`, `house_own_only_changed`.
  - Dinero (cargos, aportaciones, pagos, compras, saldos): `expense_created`, `expense_updated`,
    `expense_deleted`, `allocations_updated`, `charge_created`, `charge_skipped`,
    `charge_unskipped`, `charge_postponed`, `charge_unpostponed`, `contribution_created`,
    `contribution_updated`, `contribution_deleted`, `contribution_confirmed`,
    `contribution_rejected`, `payment_created`, `payment_deleted`, `payment_confirmed`,
    `payment_rejected`, `purchase_created`, `refund_created`, `reserve_created`,
    `reserve_updated`, `reserve_deleted`, `reserve_deposit`, `reserve_emergency`, `reserve_use`,
    `payment_plan_created`, `payment_plan_cancelled`, `name_correction_requested`,
    `name_correction_approved`, `name_correction_rejected`, `responsibility_changed`.
  - Los `kind` que **no** son críticos (los que no cambian nada que sea dinero o permiso): los de
    las fotos, las votaciones, los planes, etc. (los que aún no existen).
- **Todos** los `kind` de esta versión son de **`proto` 1** (la épica: «En esta versión todos los
  `kind` son `proto` 1»).
- **La emisión automática**: el núcleo emite `book_requires { proto, reason: "feature" }` **antes**
  del **primer** evento crítico de un `proto` mayor que el último `book_requires` del libro. En esta
  versión **no se emite nunca** (todos son de `proto` 1), pero la **mecánica y sus tests** tienen
  que estar: el test usa **un registro de prueba** con un `kind` crítico de `proto` 2.
- **`PROTOCOL_HISTORY`**: `{ proto, accounts, note }[]`. En esta versión hay **una** entrada:
  `{ proto: 1, accounts: false, note: "La primera versión: los datos de siempre." }`.
  - `accounts: true` significa que ese `proto` **arregla cómo se calculan** cargos, repartos,
    saldos o pagos: la versión es **necesaria**.
  - Una versión cuyo `CORE_PROTOCOL` sea de cuentas (es decir: la **última** entrada de
    `PROTOCOL_HISTORY` con `accounts: true` tiene un `proto` **mayor** que el de la versión anterior)
    emite `book_requires { proto, reason: "accounts" }` en **cada libro compartido que abre**.

## 13 · `update_required`: el `code` y el mensaje

La épica da el `code` (`update_required`) y el mensaje
(`Actualiza la app para hacer cambios aquí.`). **El estado HTTP no lo dice**.

**Decisión de las subtareas**: el `ApiError` del núcleo lleva el estado **409** (`Conflict`), como
los demás errores de negocio del cliente local (`core/src/local/client.ts`, la tabla `ERRORES`:
`not_pending: 409`, `charge_already_paid: 409`…).

> **Ojo**: `errorDe` (el helper del cliente local) **exige** que el `code` esté en la tabla `ERRORES`:
> si no está, lanza un `ApiError` 500 con el texto `Error inesperado (… )`. Así que `update_required`
> **tiene que estar** en esa tabla, con su mensaje.

## 14 · `backup_newer_version`: el `code` y el mensaje

La épica da el `code` (`backup_newer_version`) y el mensaje
(`Esta copia es de una versión más nueva de la app. Actualiza la app para abrirla.`). **El estado
HTTP no lo dice**.

**Decisión de las subtareas**: **409** (como `update_required`).

> **Ojo**: la copia de seguridad (`core/src/local/backup.ts`) hoy lanza `Error` con un **texto**, no
> un `ApiError`. Para este `code` hay dos caminos: (a) lanzar un `ApiError` de verdad, o (b) lanzar un
> `Error` con el texto del `code`. La **épica** da `code` y mensaje, así que lo natural es un
> **`ApiError`** con `code: "backup_newer_version"`, `status: 409` y ese mensaje. La app lo enseña
> con `t("error.backup_newer_version")` (una clave nueva en los tres idiomas) o con el `message` del
> `ApiError` (como los demás).

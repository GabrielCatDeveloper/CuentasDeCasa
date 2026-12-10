# Notas de L3 · Decisiones que la épica no da

Lo que la épica **sí** da se copia letra por letra en las subtareas. Aquí están las cosas que **no** da
y que son del principal (o que he decidido para que Flash no se atasque, y que el principal puede
cambiar).

## 1 · Los `kind` de los eventos de la casa

La épica dice que «cada acción es un evento (`kind` en inglés y en pasado, como los del historial del
servidor: `house_renamed`, `member_role_changed`, `expense_created`, …)» y da cuatro ejemplos, pero
**no** da la lista completa. Los `kind` del servidor que ya existían (`house_created`, `house_updated`,
`member_added`, `member_updated`, `member_removed`, `demotion_scheduled`, `demotion_cancelled`,
`expense_created`, `expense_updated`, `expense_deleted`, `allocations_updated`,
`responsibility_accepted`, `responsibility_rejected`) **se conservan tal cual**.

**Decisión de las subtareas (L3.2, L3.3, L3.4)**: los `kind` **nuevos** son:

| `kind` | Para qué |
|---|---|
| `member_role_changed` | Cambiar el rol de un miembro (que **no** es una baja). |
| `member_treasurer_changed` | Cambiar quién es la tesorera. |
| `member_participation_changed` | Cambiar si alguien participa en el reparto. |
| `house_split_changed` | Cambiar el modo de reparto de la casa (`fixedSplit` / `variableSplit`). |
| `house_renamed` | Cambiar el nombre de la casa (lo nombra la épica; **no** es `house_updated`). |
| `invite_revoked` | Revocar una invitación. |
| `responsibility_changed` | Aceptar o rechazar ser responsable de un gasto. |

**Para confirmar**: que `house_renamed` (de la épica) sustituya a `house_updated` (del servidor) en
local, y que `responsibility_changed` sustituya a `responsibility_accepted` /
`responsibility_rejected` (que en el servidor son **dos** `kind` distintos).

## 2 · Los textos de los `kind` nuevos que la épica NO da

La épica da el texto de `member_added`, `member_joined`, `key_rotated` (que no sale) y
`person_rekeyed`. **No** da el de estos, y **no se han inventado** (el texto sale **vacío**):

| `kind` | Texto (decidido) |
|---|---|
| `member_role_changed` | *(vacío)* |
| `member_treasurer_changed` | *(vacío)* |
| `member_participation_changed` | *(vacío)* |
| `house_split_changed` | *(vacío)* |
| `house_renamed` | *(vacío)* |
| `invite_revoked` | *(vacío)* |
| `responsibility_changed` | *(vacío)* |

**Para confirmar**: los textos que la interfaz quiere enseñar para estos sucesos. Los de
`member_role_changed` y `member_treasurer_changed`Probably sean algo como «{actor} cambió el rol de
{persona}» y «{actor} nombró a {persona} tesorera», pero **no se han puesto**: la épica no los da.

## 3 · `member_added` y `member_joined`: el texto

La épica dice: «Si un `kind` del servidor ya tenía texto para «añadir» o «entrar con un código», se usa
ese y esta tabla no cuenta para él: apúntalo en las notas.»

- **`member_added`**: el servidor **ya tenía** texto (`{actor} añadió a {persona}`, y el caso especial de
  la invitación: `{persona} entró con una invitación`). Se usa ese: **la tabla de la épica no cuenta para
  `member_added`**.
- **`member_joined`**: el servidor **no** tenía ese `kind` (el servidor usaba `member_added` con
  `data.via = "invite"`). Así que **sí** cuenta la tabla: el texto es **`{persona} entró con un código`**.

**Nota**: en local hay **las dos** formas de entrar (el código de persona → `member_added`, y el código de
invitación → `member_joined`), así que los dos textos conviven.

## 4 · `key_rotated` no sale en el historial

Como dice la épica, `key_rotated` **no sale en el historial** (su texto es la cadena vacía). La razón es
que es una cosa de la **maquinaria** (la rotación de la clave), no un suceso que la gente quiera ver.

## 5 · El estado de la casa y las bajas de admin

El servidor guarda la baja pendiente en la **base de datos** (`demoteTo`, `demoteAt`, `demoteById`). En
local **no hay base de datos**: la baja pendiente se guarda en el **estado de la casa**, y sale de plegar
el libro.

**Decisión de las subtareas (L3.2)**: `HouseMember.pendingDemotion` es
`{ to, effectiveAt, requestedAt, requestedBy } | null`, con los tiempos **en milisegundos desde 1970**
(el `at` de los eventos), y el `requestedBy` es el `personId` de quien pidió la baja.

**Para confirmar**: que `requestedAt` no haga falta (el `effectiveAt` ya dice cuándo se pidió) y que
pueda quitarse.

## 6 · El `now` de la consulta y el `at` del evento

La épica dice: «**Bajas de admin a 24 h**, con el `at` del evento y el `now` de la consulta».

**Decisión de las subtareas (L3.2)**: el `effectiveAt` de la baja es **`demotionDate(at)`**, donde `at`
es el `at` del evento `demotion_scheduled` (o sea, `at + 86_400_000`). La baja se aplica cuando
`effectiveAt <= now`, y el `now` lo pasa quien **consulta** (`applyDueDemotions(state, now)`).

**Para confirmar**: que la baja **no** se aplique por el paso del tiempo (el plegado **no** mira el reloj:
el reductor es puro), sino solo cuando alguien **consulta** con un `now`. Es lo que hace el servidor (las
bajas vencidas se aplican al vuelo, en la primera petición que toca la casa).

## 7 · Los gastos: `responsibility_changed` y el «nace aceptado»

El servidor crea el gasto con **quien lo crea aceptado** y los demás pendientes. En local eso **no** es
posible sin complicar el reductor (el que crea el gasto es quien firma el evento, así que su `status`
dependería de quién mira).

**Decisión de las subtareas (L3.3)**: **todos** los responsables nacen **`pending`**. El que crea el
gasto también tiene que **aceptar**.

**Para confirmar**: si se quiere que el creador nazca aceptado, hay que meterlo en el `data` del evento
(`responsibles: [{ personId, status }]` con el `status` de cada uno), y entonces el reductor no puede
cambiar el `status` de quien creó el gasto.

## 8 · Los `code` y los `status` de los errores

La épica dice: «Cada regla del servidor es una validación del reductor, que devuelve el **mismo código
de error** (`ApiError` con `code`)». No da los `status` ni los `message`.

**Decisión de las subtareas (L3.6)**: los `status` son los del servidor de Deno (`409` para los
conflictos, `404` para lo que no existe, `403` para lo que no tiene permiso, `422` para la validación) y
los `message` son **los del servidor de Deno**, **letra por letra** (por ejemplo `La casa necesita al
menos un admin` para `last_admin`).

**Para confirmar**: que el `message` importa (la interfaz los enseña) y que hay que copiarlos del
servidor, no inventarlos.

## 9 · Lo que **no** tiene sentido en local y se quita

La épica lo pide («las que ya no tienen sentido (las que solo eran del servidor) se quitan, y se dice en el
README»).

**Decisión de las subtareas (L3.6)**: en el `LocalClient` **no** existen:

| Función | Por qué |
|---|---|
| `members.add(houseId, userId, role?)` | Pasa a ser `members.addByPersonCode(houseId, code)` (la de L2.7). |
| `houses.quota(houseId, period?)` | La cuota del mes es de **L5** (necesita los cargos). |
| `members.setSurplus(houseId, mode)` | El modo de excedente es de **L5**. |
| `houses.remove(houseId)` | Borrar la casa entera: en local la casa es un libro que queda en los dispositivos de sus miembros. |

**Para confirmar**: que `houses.remove` no vuelva nunca (en local «borrar una casa» sería algo que hay
que decidir en la interfaz: ¿borrar el libro en este dispositivo? ¿avisar a los demás?).

## 10 · `surplus` en el `Member` local

El `Member` de `core/src/types.ts` tiene `surplus: "carry" | "refund"`, que es el modo de excedente (L5).

**Decisión de las subtareas (L3.6)**: en local el `Member` sale **siempre** con `surplus: "carry"` (el de
por defecto), porque el modo de excedente todavía no existe (es de L5).

## 11 · `works` y `monthlyIncomeCents` en el `Member` local

El `Member` del servidor trae `works` y `monthlyIncomeCents` (solo para los admins y la propia persona).
En local los ingresos son **de la cuenta** (L2.5), no de la casa.

**Decisión de las subtareas (L3.6)**: el `Member` local **no** trae `works` ni `monthlyIncomeCents` (son
opcionales en el tipo).

**Para confirmar**: que el reparto por ingresos (el modo `"income"`) los necesite: en ese caso, el estado
de la casa tendría que llevar los ingresos de cada miembro (o leerlos del libro `me`).

## 12 · El `userId` es el `personId` (ya lo dice el diseño)

El diseño dice: «El **`userId` de la API sigue existiendo y es el `personId`**». En local, el `userId` del
`Member` y del `Allocation` es el `personId`, y el `username` es la **cadena vacía** (en local no hay
nombre de usuario).

## 13 · El gancho de «no se puede salir con saldo pendiente»

La épica lo dice: «Lo de «no puede salir con dinero pendiente» se comprueba cuando L4 tenga los saldos:
deja el gancho y un test pendiente apuntado en las notas».

**Decisión de las subtareas (L3.6)**: el `LocalClient` **no** comprueba el saldo al quitar a alguien ni
al salir (no hay saldos todavía). **El gancho** es el `remove`/`leave` de `members`, que es donde
comprobaba el servidor (`memberHasBalance`, `409 member_has_balance`).

**Test pendiente** (para L4): «nadie se va de la casa con saldo pendiente»: quitar a un miembro con
saldo distinto de cero → `ApiError` `409` `member_has_balance`; y una baja programada de un admin que
tiene saldo se **cancela** al aplicarse.

## 14 · El límite de intentos de entrar con un código

El servidor tiene un límite de tasa (`POST /houses/join`: `429 too_many_attempts` al pasarse **10
intentos por usuario cada 15 minutos**). Es una cosa del **servidor de Deno** (su middleware de límite de
tasa), y en local **no hay servidor**: no hay a quién preguntar si se ha pasado.

**Decisión de las subtareas (L3.4)**: **no** hay límite de intentos en local.

**Para confirmar**: si en local se quiere un límite (por ejemplo, para no gastar el CPU probando
invitaciones), tendría que ir en el **dispositivo**, y hay que decidirlo.

## 15 · Los `kind` del catálogo de gastos y la responsabilidad

El servidor tiene **dos** `kind` (`responsibility_accepted` y `responsibility_rejected`); en local hay
**uno** (`responsibility_changed`), con el `status` en el `data`.

**Para confirmar**: si en el historial tiene que salir el texto del servidor (`{persona} aceptó ser
responsable de «{gasto}»` / `{persona} no aceptó ser responsable de «{gasto}»`), el `kind` local debería
ser **uno** (para que el texto se pueda poner en el `data` o calcularse con el `status`). Como el texto
depende del `status`, **el texto se Pondrá en el `data` del evento** cuando el principal lo dé.

## 16 · El `expenseId` y el `random` inyectable

La épica dice que el `LocalClient` se crea con `createLocalClient({ store, popdata, now, random })`. El
`random` es el generador de números aleatorios (`() => number`).

**Decisión de las subtareas (L3.6)**: el `random` se usa para los **ids** de los gastos (para que dos
dispositivos no elijan el mismo); el `houseId` es un **UUID v4** de `crypto.randomUUID()` (no sale del
`random`), y el `inviteId` también (así lo hace L2.7).

**Para confirmar**: que el `random` sea `() => number` (entre 0 y 1) y no `() => Uint8Array`.

## 17 · El `Member` del `houses.join` en local

El `join` del servidor devuelve **el miembro recién creado** (201). En local, quien entra con un código
de invitación **queda esperando** hasta que el admin lo acepta (el diseño: «Mientras, quien entra ve que
está esperando»).

**Decisión de las subtareas (L3.6)**: `houses.join(code)` devuelve el `Member` **pendiente** (con el rol
de la invitación), que es lo que se enseña mientras espera.

## 18 · El actor del historial y el `username` vacío

El `HouseEvent` del servidor trae `actor: { userId, username, name }`. En local no hay nombre de
usuario.

**Decisión de las subtareas (L3.5)**: el `username` del `actor` (y el de los `data`) es la **cadena
vacía**, y el `name` es el del miembro (o `""` si no se sabe). Si el **autor del evento** ya **no es
miembro** de la casa, el `actor` es **`null`** (como cuando lo hizo el servidor).

# El núcleo (core/)

El núcleo de la WebApp: TypeScript puro, sin DOM ni framework, que habla con la API del servidor y
sabe lo de la sesión, los errores, el dinero y los periodos.

## Cómo se usa

Se crea un cliente con `createClient({ baseUrl })` y se llama a lo que tiene: `client.auth`,
`client.me`, `client.contacts`, `client.debts`, `client.recovery`, `client.houses`,
`client.members`, `client.expenses`, `client.charges`, `client.contributions`, `client.payments`,
`client.purchases`, `client.balances`, `client.nameCorrections`, `client.refunds`, `client.reserves`
y `client.invites`. La interfaz solo usa estas funciones; el núcleo no sabe de pantallas.

## La base local

La app en local: la identidad, el cifrado, los libros de eventos, el almacén y el cliente de
popdata-server (el único servidor: señalización WebRTC y buzón cifrado). Todo en `core/src/local/`,
sin DOM y sin red (salvo el cliente de popdata).

### El cifrado

`core/src/local/crypto.ts`

| Función                                 | Qué hace                                                                                        |
| --------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `seal(key, plaintext, aad?)`            | Cierra un texto en el **sobre v1**: `[0x01][nonce 24][cifrado + etiqueta]`, XChaCha20-Poly1305. |
| `open(key, envelope, aad?)`             | Abre un sobre v1. Si la clave no es o el sobre está tocado, **lanza**: nunca devuelve basura.   |
| `hkdfSha256(ikm, length, salt?, info?)` | HKDF-SHA256.                                                                                    |
| `canonicalJson(value)`                  | El JSON canónico: claves ordenadas, sin espacios.                                               |
| `deriveKey(password, salt?)`            | La clave de una contraseña: PBKDF2-SHA256 de WebCrypto, 600 000 iteraciones, sal de 16 bytes.   |
| `openWithPassword(password, salt, key)` | Vuelve a sacar la clave de una contraseña. Lanza si no es la misma.                             |
| `randomBytes(length)`                   | Bytes aleatorios (WebCrypto).                                                                   |

`core/src/local/sealedbox.ts`: `sealForPerson(secret, recipientPublicKey, info)` deja una clave
cifrada para una sola persona (X25519 efímera + HKDF + el sobre) y
`openForPerson(box, privateKey,
info)` la abre. La caja es de los dos lados.

### La identidad

`core/src/local/identity.ts`

| Función                                 | Qué hace                                                                                                       |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `createPerson()`                        | Una persona: su `personId` (UUID v4) y sus dos claves (Ed25519 para firmar, X25519 para cifrar a esa persona). |
| `createDeviceId()`                      | El `deviceId` de este dispositivo (un UUID v4).                                                                |
| `sign(privateKey, message)`             | Firma con Ed25519. Devuelve la firma en base64url.                                                             |
| `verify(publicKey, message, signature)` | Comprueba una firma. Da `false` si no vale; nunca lanza.                                                       |
| `encodePersonCode(personId, keys)`      | El **código de persona**: el `personId` y las dos claves públicas, en base64url.                               |
| `decodePersonCode(code)`                | Lee un código de persona. Da `null` si no vale.                                                                |

### Los eventos

`core/src/local/events.ts`

Un evento es `{ v, id, book, author, device, seq, lamport, at, kind, data, sig }`. La `sig` es
Ed25519 del autor sobre el **JSON canónico** del evento **sin** `sig`. El orden de todos es
**`(lamport, author, id)`**.

El `device` es el `deviceId` del aparato que escribió el evento, y va **dentro de lo firmado**. El
`seq` es **por autor, dispositivo y libro** (1, 2, 3… sin huecos): así dos dispositivos de la misma
persona, sin conexión, nunca chocan. Un evento **es el mismo** si coinciden `(author, device, seq)`:
da igual que llegue por el buzón, por el canal directo o por un resumen, y cuántas veces.

| Función                         | Qué hace                                                         |
| ------------------------------- | ---------------------------------------------------------------- |
| `unsignedJson(event)`           | El JSON canónico del evento sin `sig`: lo que se firma.          |
| `signEvent(event, privateKey)`  | Firma un evento y devuelve el evento con `sig`.                  |
| `verifyEvent(event, publicKey)` | Comprueba la firma. Da `false` si no vale.                       |
| `compareEvents(a, b)`           | Compara dos eventos por `(lamport, author, id)`.                 |
| `sortEvents(events)`            | Los eventos en ese orden (copia: no cambia el array que recibe). |

### Los libros

`core/src/local/book.ts`

Un libro es un registro de eventos: `append` añade los **propios** (con el `seq` sin huecos y el
`lamport` uno más que el mayor visto), `merge` mete los **ajenos** (comprueba la firma, **descarta
sin error** los repetidos y **no acepta huecos de `seq`**: los guarda aparte hasta que llega lo que
falta), `versions()` da el último `seq` **sin huecos** de cada autor **y dispositivo** (con la clave
`"<autor>/<dispositivo>"`) y `missingFor(versions)` lo que le falta al otro (un autor o un
dispositivo que **no está** en las versiones cuenta como `0`: le falta todo lo suyo).
`fold(reducer, initial, ctx)` pliega en orden: un evento que el reductor rechaza (lanza `Rejected`
con su `code`) **no cuenta** y se apunta en `book.rejected`.

`known()` son los eventos que **cuentan** (los que el plegado usa) y `all()` todos los que tiene,
**incluidos los que esperan a que se llene un hueco** (que no cuentan todavía, pero no se pierden:
siguen en el libro y en el almacén). Si llegan dos eventos **distintos** con la misma
`(author, device, seq)`, se queda el que ya estaba, el otro **no entra** y se apunta en
`book.conflictos` (no lanza).

### Las claves de los eventos (interno)

`core/src/local/eventkey.ts`

Este módulo es **interno**: no sale por `core/mod.ts`. Lo usan el libro, el buzón y el motor de
sincronización, que son los que tienen que entender lo mismo (un suceso es el mismo en todos ellos).
Ahí están la clave de un suceso (`author`/`device`/`seq`), la de las versiones (`author`/`device`) y
las versiones de una lista de eventos (el **último `seq` sin huecos** de cada autor y dispositivo).

`mismoSuceso(a, b)` es si dos eventos son **el mismo suceso entero**: la misma clave **y** el mismo
`id` (que va dentro de lo firmado). Dos sucesos con la misma clave y distinto `id` son la clave
comprometida: el que ya estaba se queda y el otro no entra (pero se apunta, no lanza).

### El almacén

`core/src/local/store.ts`

La interfaz `Store` guarda la identidad propia, las claves por libro y época, los eventos por libro
y las popdatas pendientes de confirmar. **Todos sus métodos son `async`**, para que más adelante el
mismo interfaz sirva con IndexedDB. `MemoryStore` es la implementación en memoria (la de los tests).

### El cliente de popdata

`core/src/local/popdata.ts`

El único servidor: `popdata-server` (señalización WebRTC y buzón cifrado). El cliente habla su
protocolo por WebSocket: el saludo (`hello` con el `personId`, la clave de persona y el `device`; la
`invite` **solo la primera vez**), `signal`, `put`, `fetch`, `ack`, `turn` y `ping`. Los avisos
(`mail_available`, `signal`, `ready`, `pong`) salen por `events()`. Los errores del servidor salen
como `PopdataError` con su `code` (`invite_required`, `offline`, `mailbox_full`, `app_full`,
`too_many_devices`…). Si se cae la conexión, reconecta solo con **espera creciente**; el reloj y la
espera se le pueden inyectar.

Los tests contra el servidor de verdad (en Docker) están en
`core/tests/local_popdata_servidor_test.ts`; el helper que firma las invitaciones, en
`core/tests/popdata.ts`.

## La sincronización y el acceso

La sincronización entre dispositivos y el acceso a la cuenta: los libros con clave (de casa, propios
y de pareja), los eventos de la casa y sus épocas, el canal directo, el buzón y los resúmenes, la
cuenta con su archivo de recuperación, el contacto de confianza y entrar en una casa.

### Los libros con clave

`core/src/local/books.ts`

Los tres libros: `house:<houseId>` (una clave aleatoria de 32 bytes, con **épocas**),
`me:<personId>` (derivada de la clave de persona con HKDF e `info` `"cdc-me-v1"`) y `pair:<a>:<b>`
(el secreto compartido X25519 + HKDF, `info` `"cdc-pair-v1"`).

| Función                                  | Qué hace                                                    |
| ---------------------------------------- | ----------------------------------------------------------- |
| `houseBookName(houseId)`                 | El nombre del libro de una casa.                            |
| `meBookName(personId)`                   | El nombre del libro propio de una persona.                  |
| `pairBookName(a, b)`                     | El nombre del libro de pareja (el menor primero).           |
| `meBookKey(person)`                      | La clave del libro propio, derivada de su clave de persona. |
| `pairBookKey(person, other)`             | La clave del libro de pareja, con el secreto compartido.    |
| `newHouseKey()`                          | Una clave de casa nueva (32 bytes).                         |
| `packageAad(book, epoch)`                | El AAD del paquete: `"cdc-v1\|<book>\|<epoch>"`.            |
| `sealPackage(pkg, key)`                  | Cierra un paquete.                                          |
| `openPackage(sobre, key, book, epoch)`   | Abre un paquete.                                            |
| `openPackageWithKeys(sobre, keys, book)` | Abre un paquete probando claves (la más nueva primero).     |

### La casa y sus eventos

`core/src/local/house.ts`

El estado plegado de una casa (sus miembros y su época de clave) y las reglas de quién puede emitir
cada evento: solo un **admin** añade, quita, rota la clave y crea invitaciones; el único admin no se
puede quitar (`last_admin`); `member_left` lo puede hacer un miembro; `person_rekeyed` lo puede
firmar un admin o el contacto de confianza.

| Función                                               | Qué hace                                                    |
| ----------------------------------------------------- | ----------------------------------------------------------- |
| `emptyHouseState()`                                   | El estado de una casa antes de plegar nada.                 |
| `foldHouse(book)`                                     | Plega el libro de la casa y devuelve su estado.             |
| `canEmit(state, kind, author, data, trustedContact?)` | Si quien firma puede emitir ese evento: `true` o su `code`. |
| `needsRotation(lastRotationAt, now)`                  | Si la clave hay que rotarla (cada 30 días).                 |
| `sealHouseKeyFor(key, member)`                        | La clave de casa, sellada para un miembro.                  |

### El canal directo

`core/src/local/channel.ts`

El canal entre dos dispositivos: `send`, `onMessage` y `close`. En el navegador será un
`RTCDataChannel`; en los tests, un canal **en memoria**.

| Función                    | Qué hace                      |
| -------------------------- | ----------------------------- |
| `createMemoryChannel()`    | Un canal en memoria (suelto). |
| `connectChannels(a, b)`    | Conecta dos canales.          |
| `disconnectChannels(a, b)` | Los desconecta.               |

### La sincronización directa

`core/src/local/sync.ts`

Al abrirse el canal, cada lado dice sus `versions()` por libro y el otro le manda lo que le falta.

| Función                      | Qué hace                    |
| ---------------------------- | --------------------------- |
| `createSyncEngine(options?)` | El motor de sincronización. |

### El buzón y los resúmenes

`core/src/local/mailbox.ts`

Al crear eventos, un paquete para **todos los miembros** del libro y **para sí mismo** (sus otros
dispositivos), troceado a **50 destinatarios** y **1 MiB**. Al recibir: abrir, `merge`, guardar y
**luego** `ack`; lo que no abre ninguna clave se guarda aparte **sin `ack`**. Los **resúmenes** van
al conectarse, al crear eventos y al guardar los que llegan: como mucho **uno por libro cada 30 s**
(el reloj es inyectado).

| Función                       | Qué hace                                  |
| ----------------------------- | ----------------------------------------- |
| `splitRecipients(recipients)` | Trocea los destinatarios en trozos de 50. |
| `createMailbox(options)`      | El buzón.                                 |

### La cuenta

`core/src/local/account.ts`

La cuenta vive en el dispositivo: la contraseña cifra en el dispositivo la clave de persona
(PBKDF2 + sobre) y el **archivo de recuperación**; no viaja a ningún sitio.

| Función                                      | Qué hace                                                    |
| -------------------------------------------- | ----------------------------------------------------------- |
| `createAccount(input, deps)`                 | Crea la persona y el dispositivo, y se registra en popdata. |
| `unlock(password, deps)`                     | Desbloquea el dispositivo con la contraseña.                |
| `lock(deps)`                                 | Bloquea el dispositivo.                                     |
| `changePassword(current, next, deps)`        | Cambia la contraseña (el archivo viejo sigue valiendo).     |
| `personCode(deps)`                           | El código de persona de este dispositivo.                   |
| `recoveryFile(password, houses, deps)`       | El texto del archivo de recuperación.                       |
| `parseRecoveryFile(text)`                    | Lee el archivo de recuperación (o `null`).                  |
| `recoveryFileIsStale(downloadedAt, changes)` | Si el archivo se ha quedado viejo.                          |
| `enterWithFile(text, password, deps)`        | Entra en un dispositivo nuevo con el archivo.               |

### El contacto de confianza

`core/src/local/trusted.ts`

Solo se puede elegir a alguien **con quien se comparte casa** (`not_housemate`). Quien ayuda firma
`person_rekeyed` en las casas compartidas y, si es admin, en las demás.

| Función                             | Qué hace                                               |
| ----------------------------------- | ------------------------------------------------------ |
| `createMemoryVault()`               | Dónde se guarda el contacto de confianza (en memoria). |
| `setTrustedContact(personId, deps)` | Elige (o quita) el contacto de confianza.              |
| `trustedContactOf(deps)`            | Quién es el contacto de confianza.                     |
| `helpRecover(personCode, deps)`     | Ayuda a recuperar la cuenta: firma `person_rekeyed`.   |

### Entrar en una casa

`core/src/local/join.ts`

Con el **código de persona** (solo un admin: `member_added`) o con un **código de invitación**
(`invite_created`, `invite_used`, `member_joined`): quien entra queda **esperando** hasta que el
primer dispositivo del admin lo acepta.

| Función                                 | Qué hace                                             |
| --------------------------------------- | ---------------------------------------------------- |
| `normalizeInviteCode(code)`             | Normaliza el código de invitación.                   |
| `addByPersonCode(houseId, code, deps)`  | Añade a alguien con su código de persona.            |
| `createInvite(houseId, options?, deps)` | Crea una invitación (el código sale una sola vez).   |
| `joinWithInvite(code, deps)`            | Entra con un código de invitación (queda esperando). |

Los tests contra el servidor de verdad (en Docker) están en `core/tests/local_escenario_test.ts`.

## Las casas, los miembros y los gastos en local

Las casas, los miembros y el catálogo de gastos, sobre el **libro de la casa**: cada acción es un
evento, cada regla del servidor de Deno es una validación del reductor (con el mismo código de
error) y las consultas pliegan el libro.

El libro de la casa se llama `house:<houseId>` y tiene su clave (32 bytes) con **épocas**: se rota
al **salir o echar** a alguien y **cada 30 días**. Los eventos se ordenan por
`(lamport, author, id)`, así que todos los dispositivos pliegan el mismo estado; un evento que no
vale **se queda en el libro, pero no cuenta**.

### El reparto por pesos

`core/src/local/domain/split.ts` y `core/src/local/domain/charge-weights.ts`

La lógica pura del reparto, portada del servidor de Deno: el método del resto mayor y los pesos con
que se reparte un cargo (según el modo de la casa, los que participan y los que han rechazado).

| Función                                                              | Qué hace                                           |
| -------------------------------------------------------------------- | -------------------------------------------------- |
| `split(amountCents, weights)`                                        | Reparte un importe entre unos pesos (resto mayor). |
| `chargeWeights(category, mode, members, allocations, responsibles?)` | Los pesos con que se reparte un cargo.             |

### La casa y sus miembros

`core/src/local/house.ts`

El estado plegado de una casa (sus miembros, su época de clave, sus modos de reparto) y las reglas
de quién puede emitir cada evento: solo un **admin** añade, quita, degrada, rota la clave y crea
invitaciones; el único admin no se puede quitar (`last_admin`); `member_left` lo puede hacer un
miembro; `person_rekeyed` lo puede firmar un admin o el contacto de confianza.

Los **roles** de la casa son `admin`, `editor` y `member`, y el rol dice quién puede tocar cada
cosa.

Degradar a un admin, echarlo o salir de la casa siendo admin **no es inmediato**: la baja se
**programa** para dentro de **24 h** (`demotionDate`) y se **aplica** al plegar
(`applyDueDemotions`), midiendo con el `at` del evento y el `now` de la consulta. Si la baja dejaría
la casa sin admins, se **cancela**. Y solo **quien decidió su propia baja** puede cancelarla: otro
admin recibe `own_decision`.

| Función                                               | Qué hace                                                    |
| ----------------------------------------------------- | ----------------------------------------------------------- |
| `emptyHouseState()`                                   | El estado de una casa antes de plegar nada.                 |
| `foldHouse(book)`                                     | Plega el libro de la casa y devuelve su estado.             |
| `canEmit(state, kind, author, data, trustedContact?)` | Si quien firma puede emitir ese evento: `true` o su `code`. |
| `needsRotation(lastRotationAt, now)`                  | Si la clave hay que rotarla (cada 30 días).                 |
| `sealHouseKeyFor(key, member)`                        | La clave de casa, sellada para un miembro.                  |
| `demotionDate(at)`                                    | El instante en que se aplica una baja de admin (24 h).      |
| `applyDueDemotions(state, now)`                       | Aplica las bajas vencidas y devuelve el estado nuevo.       |

### El catálogo de gastos

`core/src/local/expenses.ts`

Los conceptos que se gastan y, en los `assigned`, quién paga qué parte. Consultarlos puede
cualquiera de la casa; crearlos, cambiarlos, borrarlos y repartirlos es de los **editor** y los
**admin**.

Solo los `assigned` llevan reparto (`allocations`: quién y con qué peso), y en el reparto solo puede
haber **gente de la casa** y cada persona **una sola vez**. Los **responsables** solo van con los
`fixed` y los `variable`: mientras no aceptan **ya cuentan**, y quien rechaza **sale del reparto**
(con peso `0`).

| Función                                          | Qué hace                                                    |
| ------------------------------------------------ | ----------------------------------------------------------- |
| `emptyExpenseState()`                            | El estado del catálogo antes de plegar nada.                |
| `foldExpenses(book, houseState)`                 | Plega el catálogo y devuelve su estado.                     |
| `expenseOut(expense, houseState)`                | Un gasto tal y como lo ve quien pregunta.                   |
| `canEmitExpense(houseState, kind, author, data)` | Si quien firma puede tocar el catálogo: `true` o su `code`. |

### Las invitaciones a una casa

`core/src/local/join.ts`

Con el **código de persona** (`member_added`, solo un admin) o con un **código de invitación**
(`invite_created`, `invite_used`, `member_joined`): el admin acepta a quien entró y le manda la
clave de casa y el libro. Las invitaciones se **listan** (las vigentes), se **revocan** (no se
borran) y su código sale **una sola vez**.

Solo un **admin** las crea y las ve, y una invitación **caducada**, **revocada** o **gastada** no
vale.

| Función                                     | Qué hace                                             |
| ------------------------------------------- | ---------------------------------------------------- |
| `normalizeInviteCode(code)`                 | Normaliza el código de invitación.                   |
| `addByPersonCode(houseId, code, deps)`      | Añade a alguien con su código de persona.            |
| `createInvite(houseId, options?, deps)`     | Crea una invitación (el código sale una sola vez).   |
| `joinWithInvite(code, deps)`                | Entra con un código de invitación (queda esperando). |
| `listInvites(houseId, deps)`                | Las invitaciones vigentes de la casa.                |
| `revokeInvite(houseId, inviteId, deps)`     | Revoca una invitación.                               |
| `acceptJoin(houseId, code, deps)`           | El admin admite a quien entró con un código.         |
| `inviteCodeOf(houseId, hash, secret, deps)` | El código en claro de una invitación.                |

### El historial de la casa

`core/src/local/history.ts`

El historial es el **libro**: sus **eventos válidos**, del más nuevo al más antiguo. Los textos son
los mismos que da `describeEvent`, más los de la maquinaria local (`member_joined`,
`person_rekeyed`).

Lo ve cualquiera de la casa.

| Función                     | Qué hace                                                     |
| --------------------------- | ------------------------------------------------------------ |
| `history(houseId, deps)`    | Los sucesos válidos del libro, del más nuevo al más antiguo. |
| `describeHouseEvent(event)` | El texto corto de un suceso del historial.                   |

### El cliente local

`core/src/local/client.ts`

La API de las casas, los miembros, los gastos y las invitaciones **sobre el libro**, con los mismos
nombres y tipos que la del servidor. Se crea con
`createLocalClient({ store, popdata, now, random, person, deviceId })`.

El `deviceId` es el de este dispositivo (si no se pasa, se lee del almacén, donde está la
identidad): es lo que va en sus eventos, dentro de lo firmado.

| Función                      | Qué hace          |
| ---------------------------- | ----------------- |
| `createLocalClient(options)` | El cliente local. |

En local **no tienen sentido** cuatro funciones del cliente HTTP: `members.add(houseId, userId)`
(quien entra, entra con su **código de persona**: `members.addByPersonCode(houseId, code)`, la de
L2.7), `houses.quota(houseId, period?)` (la cuota del mes es de L5),
`members.setSurplus(houseId, mode)` (el modo de excedente es de L5) y `houses.remove(houseId)` (en
local la casa es un libro de sus miembros, y se queda en los dispositivos de los que están en ella).

El **cliente HTTP** (`createClient`) **sigue existiendo** hasta L7, pero estas funciones **ya no lo
usan**: en local no hay servidor de Deno, todo pasa por el libro de la casa.

## El dinero de la casa en local

El dinero de la casa, sobre el **libro de la casa**: cada acción es un evento, cada regla del
servidor de Deno es una validación del reductor (con el mismo código de error) y las consultas
pliegan el libro.

### La lógica pura del dinero

`core/src/local/domain/balance.ts` y `core/src/local/domain/period.ts`

El saldo de una persona, la caja del bote, el reparto de lo que alguien ha puesto entre sus partes,
y los periodos (`YYYY-MM`).

En local **no hay ingresos** de los miembros: el reparto por ingresos **cae a partes iguales** (los
ingresos son de la cuenta del dispositivo, no de la casa).

| Función                                          | Qué hace                                           |
| ------------------------------------------------ | -------------------------------------------------- |
| `saldoDePersona(persona)`                        | El saldo de una persona (regla 8).                 |
| `cajaDelBote(contributions, payments, refunds?)` | La caja del bote.                                  |
| `repartirPartes(shares, disponibleCents)`        | Reparte lo que alguien ha puesto entre sus partes. |
| `parsePeriod(text)`                              | `'YYYY-MM'` → `Period` (o `null`).                 |
| `formatPeriod(p)`                                | `Period` → `'YYYY-MM'`.                            |
| `monthsSince(p, from)`                           | Los meses de `from` a `p`.                         |
| `isDue(frequency, start, period)`                | Si un gasto toca en ese mes.                       |
| `addMonthsToPeriod(period, months)`              | Un periodo más `months` meses.                     |

### Los cargos de la casa

`core/src/local/charges.ts`

Los cargos **se calculan al plegar**: del catálogo de gastos sale un cargo por cada mes que toca,
con el id **`<expenseId>:<YYYY-MM>`** (determinista: todos los dispositivos hablan del mismo cargo).
Lo que un pago les hace (pasar a `paid` con el importe real y el reparto congelado) también se
calcula.

| Función                                            | Qué hace                                      |
| -------------------------------------------------- | --------------------------------------------- |
| `emptyChargeState()`                               | El estado de los cargos antes de plegar nada. |
| `foldCharges(book, houseState, expenseState, now)` | Plega los cargos y devuelve su estado.        |
| `chargeOut(charge, houseState)`                    | Un cargo tal y como lo ve quien pregunta.     |
| `chargeIdOf(expenseId, period)`                    | El id de un cargo: `<expenseId>:<YYYY-MM>`.   |
| `effectivePeriod(charge)`                          | El mes efectivo de un cargo.                  |
| `looseChargeIdOf(period)`                          | El id de un cargo suelto: `suelto:<YYYY-MM>`. |

### Las aportaciones al bote

`core/src/local/contributions.ts`

Lo que cada persona pone en el dinero común. Verlas puede cualquiera de la casa; registrarlas,
cambiarlas y borrarlas es de quien las registra; confirmarlas y rechazarlas, de un tesorero. Lo tuyo
lo decide **otro** tesorero si hay más de uno.

| Función                                               | Qué hace                                                         |
| ----------------------------------------------------- | ---------------------------------------------------------------- |
| `emptyContributionState()`                            | El estado de las aportaciones antes de plegar nada.              |
| `foldContributions(book, houseState)`                 | Plega las aportaciones y devuelve su estado.                     |
| `contributionOut(contribution, houseState)`           | Una aportación tal y como la ve quien pregunta.                  |
| `canEmitContribution(houseState, kind, author, data)` | Si quien firma puede tocar las aportaciones: `true` o su `code`. |

### Los pagos de gastos

`core/src/local/payments.ts`

Lo que se pagó de verdad por uno o varios cargos del mismo gasto. Registrarlos puede cualquiera de
la casa; borrarlos, solo quien los registró; confirmarlos o rechazarlos, solo un tesorero. Si paga
**el bote**, solo un tesorero lo registra y el pago **nace confirmado**.

| Función                                                       | Qué hace                                                  |
| ------------------------------------------------------------- | --------------------------------------------------------- |
| `emptyPaymentState()`                                         | El estado de los pagos antes de plegar nada.              |
| `foldPayments(book, houseState, chargeState)`                 | Plega los pagos y devuelve su estado.                     |
| `paymentOut(payment, houseState, chargeState)`                | Un pago tal y como lo ve quien pregunta.                  |
| `canEmitPayment(houseState, chargeState, kind, author, data)` | Si quien firma puede tocar los pagos: `true` o su `code`. |

### Las compras de la casa

`core/src/local/purchases.ts`

Una compra puntual se registra en un paso: el cargo suelto y su pago. Los pagadores **suman** el
importe de la compra.

| Función                                                      | Qué hace                                                    |
| ------------------------------------------------------------ | ----------------------------------------------------------- |
| `emptyPurchaseState()`                                       | El estado de las compras antes de plegar nada.              |
| `foldPurchases(book, houseState, chargeState, paymentState)` | Plega las compras y devuelve su estado.                     |
| `purchaseOut(purchase, houseState, chargeState)`             | Una compra tal y como la ve quien pregunta.                 |
| `canEmitPurchase(houseState, kind, author, data)`            | Si quien firma puede tocar las compras: `true` o su `code`. |
| `looseChargeWeights(houseState, category, allocations)`      | Los pesos con que se reparte un cargo suelto.               |

### Los saldos de la casa

`core/src/local/balances.ts`

Lo que debe cada persona y cuánto hay en el bote. **Solo lo pagado** es deuda de nadie: lo previsto
y lo saltado no cuentan. Lo pendiente va aparte (`pendingCents`) y **nadie se va de la casa con
saldo pendiente**.

| Función                                                                            | Qué hace                                       |
| ---------------------------------------------------------------------------------- | ---------------------------------------------- |
| `foldBalances(houseState, chargeState, contributionState, paymentState)`           | Calcula los saldos.                            |
| `houseBalance(balanceState)`                                                       | El saldo de la casa y la caja del bote.        |
| `personBalance(balanceState, userId)`                                              | El detalle del saldo de una persona.           |
| `expensesStatus(houseState, chargeState, paymentState, period?)`                   | El estado de los gastos.                       |
| `monthSummary(balanceState, chargeState, contributionState, paymentState, period)` | El resumen de un mes.                          |
| `hasPendingBalance(balanceState, userId)`                                          | Si esa persona tiene saldo o pagos pendientes. |

### El cliente local

`core/src/local/client.ts`

La API de las casas, los miembros, los gastos, las invitaciones **y el dinero** **sobre el libro**,
con los mismos nombres y tipos que la del servidor. Se crea con
`createLocalClient({ store, popdata, now, random, person, deviceId })`.

El `deviceId` es el de este dispositivo (si no se pasa, se lee del almacén, donde está la
identidad): es lo que va en sus eventos, dentro de lo firmado.

| Función                      | Qué hace          |
| ---------------------------- | ----------------- |
| `createLocalClient(options)` | El cliente local. |

En local **no tienen sentido** las funciones de los cargos del cliente HTTP (todo eso es de **L5**):

- `charges.generate(houseId, period)`: los cargos **se calculan** al plegar, nadie los genera.
- `charges.create(houseId, input)`: un cargo **suelto** solo lo crea una **compra**.
- `charges.update(houseId, chargeId, patch)`: cambiar un cargo.
- `charges.remove(houseId, chargeId)`: borrar un cargo.
- `charges.skip(houseId, chargeId, scope)`: no pagar un cargo.
- `charges.unskip(houseId, chargeId)`: volver a prever un cargo.
- `charges.postpone(houseId, chargeId)`: aplazar un cargo.
- `charges.unpostpone(houseId, chargeId)`: devolver el cargo a su mes.

Y en local `payments.create(houseId, input)` **no** tiene `reserveId`: las reservas son de L5.
Tampoco `paidBy`: las deudas de la cuenta personal son de L6.

## Lo previsto y lo pagado en local

Lo previsto y lo pagado de la casa, sobre el **libro de la casa**: los cargos se pueden saltar y
aplazar, el nombre de lo pagado se puede corregir, la casa tiene cuota, devoluciones y reservas, y
cada persona puede tener un plan de pagos.

### La lógica pura de lo previsto y lo pagado

`core/src/local/domain/plan-pago.ts`, `core/src/local/domain/shares.ts`,
`core/src/local/domain/income.ts` y `core/src/local/domain/own-only.ts`

El previsto de un mes con temporadas, la suma de los plazos de un plan de pagos, los porcentajes de
la casa, el cifrado de los ingresos y el modo «cada uno ve solo lo suyo».

| Función                                                | Qué hace                                                                              |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------- |
| `plannedAmountFor(seasons, month, plannedCents)`       | El previsto de un mes: el de su temporada o el del gasto.                             |
| `seasonsOverlap(seasons)`                              | Si dos temporadas comparten un mes.                                                   |
| `installmentsTotal(installments)`                      | La suma de los plazos de un plan.                                                     |
| `planState(installments, paidCents, totalCents, hoy)`  | Cómo va un plan de pagos: lo puesto, lo cubierto y lo atrasado.                       |
| `mesesDeLaTemporada(temporada)`                        | Los meses que cubre una temporada.                                                    |
| `sharesWeights(shares, participantes)`                 | Los pesos del reparto por porcentajes.                                                |
| `validateShares(shares, participantes)`                | Si los porcentajes de la casa valen.                                                  |
| `sharesOfMembers(previos, participantes)`              | Los porcentajes tal y como están hoy (vuelven a ser iguales si alguien entra o sale). |
| `sealIncome(key, houseId, personId, income)`           | Cifra los ingresos de una persona con la clave de la casa.                            |
| `openIncome(key, houseId, personId, sealed)`           | Abre los ingresos (o `null` si el sobre no vale).                                     |
| `incomesToWeights(members)`                            | Los pesos del reparto por ingresos.                                                   |
| `visibleTo(ownOnly, viewerId, ownerId)`                | Si alguien puede ver los datos de otra persona.                                       |
| `visibleToDecider(ownOnly, viewerId, ownerId, status)` | Si alguien puede ver lo que tiene que confirmar.                                      |

El **reparto de cada gasto**: cada gasto elige el suyo (`"income"` o `"shares"`); la casa solo pone
el **por defecto** de los gastos nuevos (el de su categoría).

Los porcentajes son **de la casa**, los pone un admin y **mientras nadie los cambie el reparto es
exacto a partes iguales** (no 34 · 33 · 33).

Los **ingresos no los ve nadie**: viajan **cifrados** con la clave de la casa (para que la app
calcule el reparto por ingresos) y el `LocalClient` **no** los devuelve nunca de nadie más.

El modo «**cada uno ve solo lo suyo**» (`ownOnly`): con él, cada persona ve **solo lo suyo** y la
caja del bote, **también a los admins**.

### Los cargos: no pagar y aplazar

`core/src/local/charges.ts`

Los cargos **se calculan al plegar** (como en L4) y además se pueden **saltar** (no pagar) y
**aplazar** (pagarlos el mes que viene). Un cargo pagado no se mueve: lo pagado se congela.

### El nombre de lo pagado

`core/src/local/name-corrections.ts`

Lo ya pagado no se cambia, pero el **nombre** sí: lo pide alguien y lo aprueba otra persona de la
casa (salvo que la casa tenga una sola persona). Quien lo pidió no puede aprobarlo, pero sí puede
rechazarlo.

### La cuota y las devoluciones

`core/src/local/quota.ts` y `core/src/local/refunds.ts`

La cuota dice lo que le toca poner a cada persona este mes (lo previsto, lo pagado, el crédito y lo
que falta). Las devoluciones son las que le devuelve el bote a alguien que ha puesto de más: las
registra el tesorero y nacen hechas.

### Las reservas del bote

`core/src/local/reserves.ts` y `core/src/local/domain/reserve-totals.ts`

Lo que se aparta para los gastos anuales (el IBI). Apartar dinero **no** baja la caja del bote: solo
lo deja de estar libre. Una emergencia saca dinero de la reserva y queda **por reponer**.

### El plan de pagos

`core/src/local/payment-plans.ts`

Lo que alguien tiene que poner, repartido en plazos. Lo pone un admin y lo ven el admin o la propia
persona. El plan **no cambia ninguna cuenta**: solo dice cuánto y para cuándo.

### El cliente local

`core/src/local/client.ts`

La API completa de las casas, los miembros, los gastos, las invitaciones, el dinero y **lo previsto
y lo pagado**: `charges.skip`/`unskip`/`postpone`/`unpostpone`, `nameCorrections`, `quota`,
`members.setSurplus`, `refunds`, `reserves`, `members.paymentPlan`/`setPaymentPlan`/
`cancelPaymentPlan` y `houses.paymentPlans`.

En local **no tienen sentido** `charges.generate` (los cargos se calculan al plegar) ni
`charges.create` (un cargo suelto solo lo crea una **compra**).

El **cliente HTTP** (`createClient`) **sigue existiendo** hasta L7, pero estas funciones ya no lo
usan: en local no hay servidor de Deno, todo pasa por el libro de la casa.

## La cuenta personal en local

La cuenta personal es lo que una persona debe o le deben **por fuera de la casa**: los contactos,
las deudas con otras personas y las deudas que nacen en la casa. Vive en **libros propios** y
**libros de pareja**: cada persona tiene el suyo (`me:<personId>`), y cada deuda con otra persona
vive en el de las dos (`pair:<a>:<b>`).

### Los contactos y las deudas con un contacto

En el libro **propio** (`me`), que **solo ven sus dispositivos**: los contactos (la gente sin
cuenta, «Mamá») y las deudas con ellos (que **nacen abiertas**, porque un contacto no puede
aceptarlas).

Un contacto **con deudas no se puede borrar**.

### Las deudas con otra persona

En el libro de **pareja** (`pair`), que ven **las dos** partes y nadie más. La deuda **nace
pendiente de que la otra parte la acepte**, y la acepta o la rechaza **la otra parte**. Las
devoluciones van por partes: las registra el acreedor y cuentan al momento, las registra el deudor y
quedan **pendientes** hasta que el acreedor las confirme.

El libro `pair` **se crea la primera vez que hace falta**, con las claves públicas de la otra
persona (de una casa compartida o de su código de persona).

Cuando lo que queda por pagar llega a cero, la deuda queda **saldada**.

### Las deudas que vienen de la casa

**No se copian**: se **calculan** del estado de la casa. Cuando alguien paga la parte de otro (el
`paidBy`), nace una deuda de quien debe la parte a quien puso el dinero. Si en la casa se rechaza,
la deuda sale **`rejected`**.

### El resumen

`account.summary()` junta los **tres** sitios (el libro propio, los libros de pareja y las deudas de
la casa) y sale con la misma forma que el servidor: `owedToMeCents`, `iOweCents`, `netCents` y
`people`.

La **privacidad** es de la cuenta: cada persona ve **la suya** y nadie más ve la de otra.

### La lógica pura

`core/src/local/personal.ts`

| Función                   | Qué hace                                                  |
| ------------------------- | --------------------------------------------------------- |
| `remainingOf(debt)`       | Lo que queda por pagar de una deuda.                      |
| `summaryOf(debts)`        | Lo que te deben y lo que debes, con las deudas abiertas.  |
| `accountOf(debts, names)` | El resumen de la cuenta, con el desglose por contraparte. |

### El plegado

`core/src/local/personal.ts`

| Función                                             | Qué hace                                                                   |
| --------------------------------------------------- | -------------------------------------------------------------------------- |
| `foldMe(book)`                                      | Pliega el libro propio: los contactos y las deudas con un contacto.        |
| `foldPair(book)`                                    | Pliega el libro de pareja: las deudas con otra persona y sus devoluciones. |
| `canEmitPersonal(state, kind, author, data)`        | Quién puede escribir cada suceso del libro propio.                         |
| `canEmitPair(state, kind, author, data)`            | Quién puede escribir cada suceso del libro de pareja.                      |
| `contactOut(contact)`                               | Un contacto, tal y como lo ve la API.                                      |
| `debtOut(debt, viewerId, names)`                    | Una deuda, con la dirección según quién pregunta.                          |
| `repaymentOut(repayment)`                           | Una devolución, tal y como la ve la API.                                   |
| `debtsOfHouse(houseState, contributions, payments)` | Las deudas que nacen en la casa (se calculan).                             |

### El cliente local

`core/src/local/client.ts`

La API de la cuenta personal: `contacts.list/create/rename/remove`,
`debts.list/get/create/accept/reject/remove/repay/confirmRepayment/rejectRepayment` y
`account.summary()`.

El **cliente HTTP** (`createClient`) **sigue existiendo** hasta L7: la API de la cuenta personal
también está en `core/src/contacts.ts` y `core/src/debts.ts`, contra el servidor de Deno.

### Lo que se recupera y lo que no

El libro **propio** (`me`) **solo estaba** en los dispositivos de su dueño: si los pierde todos,
**no se recupera** (ni sus contactos, ni sus deudas con ellos).

Las deudas con **otras personas** **sí** se recuperan: están en los libros de **pareja**, que
también tienen las otras personas.

## Hasta dónde ha llegado cada cambio

Cada cambio dice **dos cosas por separado**: si ya lo tienen **tus dispositivos** y si ya lo tiene
**la casa** (el resto de integrantes). Y si ya es **definitivo** (si no puede cambiar ni contar ni
estar rechazado). Todo sale de los **resúmenes**: cada dispositivo manda el suyo (con su `deviceId`,
su nombre, a qué persona pertenece y cuándo lo mandó) y quien lo recibe guarda lo último que supo de
él en el `Store`.

Un dispositivo **cuenta** (es activo) si es de alguien que **es miembro** de la casa ahora y ha dado
señales en los **últimos 60 días** (el mismo plazo que usa popdata). Uno que lleva 60 días sin dar
señales, o de alguien que ya no es miembro, **no bloquea** nada.

Y un dispositivo del que **nunca** ha llegado un resumen **no se conoce**: se sabe que existe (ha
escrito algo), pero no se sabe qué tiene, así que no cuenta (ni sale en las columnas ni bloquea el
«definitivo»). Es el **límite** del «definitivo»: de un dispositivo desconocido todavía puede llegar
un suceso anterior.

Lo que se guarda de cada dispositivo es **lo último que se sabe** de él: un resumen puede llegar con
menos información del que ya se sabía (una petición, que no lleva versiones, o uno viejo que llega
tarde), y eso no borra lo que ya se tenía.

El resumen va en un formato **versionado**: `"v2|<libro>|<json>"`, donde el JSON lleva el
`deviceId`, el nombre, la `personId` y el `at` de quien lo manda. El formato viejo
(`"<libro>|<versiones>"`) **se sigue entendiendo** (las versiones se leen), pero como no dice de qué
dispositivo es **no crea fila** de dispositivo: de ese resumen no se sabe de quién es.

El texto se parte **solo por las dos primeras barras**: el nombre del dispositivo es texto libre (lo
elige quien instala) y puede llevar barras, y el JSON del resumen también puede llevarlas dentro.
Así lo que escribe `formatSummary` siempre se puede volver a leer con `parseSummary`.

El `deviceId` de un dispositivo es **siempre el mismo**: el que busca el cliente (en el almacén, o
uno nuevo si el dispositivo todavía no tiene cuenta) se cachea **con su promesa**, así que dos
llamadas a la vez no pueden buscarlo dos veces. Y el buzón se crea **una** vez, con ese mismo
`deviceId`: si no, el resumen que sale llevaría un `deviceId` distinto del que firman los eventos, y
los demás no lo contarían como el mismo dispositivo (lo que tiene no llegaría nunca a la casa).

### En el cliente local

| Función                                | Qué hace                                                              |
| -------------------------------------- | --------------------------------------------------------------------- |
| `client.history.delivery(houseId, id)` | Hasta dónde ha llegado un cambio (y si ya es definitivo).             |
| `client.history.similar(houseId, …)`   | Los cambios parecidos al borrador (antes de guardar otro).            |
| `client.history.possibleDuplicates(…)` | Los grupos de cambios que se parecen (los posibles duplicados).       |
| `client.devices.mine()`                | Tus dispositivos: lo que tienen y lo que te falta (`ahead`).          |
| `client.devices.house(houseId)`        | Los dispositivos de las otras personas de la casa.                    |
| `client.dismissDuplicate(ids)`         | Descarta un grupo de duplicados (se guarda solo en este dispositivo). |

### Los dispositivos

`core/src/local/devices.ts`

| Función                    | Qué hace                                                                   |
| -------------------------- | -------------------------------------------------------------------------- |
| `knownDevices(estados, …)` | Los dispositivos que se conocen de un libro.                               |
| `activeDevices(…)`         | Los que están activos (miembro, con señales en los 60 días y con resumen). |
| `delivery(…)`              | Hasta dónde ha llegado un cambio (tus dispositivos y la casa).             |
| `behindAhead(mías, suyas)` | Cuántos eventos le faltan a un dispositivo y cuáles te faltan.             |

### Los posibles duplicados

`core/src/local/duplicates.ts`

Dos cambios se parecen cuando son del **mismo tipo**, con la **misma cantidad**, el **mismo concepto
o nota** (normalizado: minúsculas, sin tildes y sin espacios de sobra), afectan a las **mismas
personas** y se hicieron con **menos de 24 h** de diferencia.

Solo se comparan los cambios que **cuentan**: los que el reductor rechazó y los que ya no están (un
gasto, una aportación o un pago **borrado**) no salen ni como posible duplicado ni como parecidos.

| Función                 | Qué hace                                                   |
| ----------------------- | ---------------------------------------------------------- |
| `formaDeEvento(evento)` | La forma de un evento (lo que se compara).                 |
| `formaDeBorrador(…)`    | La forma de un borrador (lo que se va a guardar).          |
| `sonParecidos(a, b)`    | Si dos cambios se parecen.                                 |
| `gruposParecidos(…)`    | Los grupos de cambios parecidos (los posibles duplicados). |

### Lo que no tiene efecto

Un cambio que **fija un estado** y que ya está como el evento quiere (lo mismo hecho dos veces, por
la misma persona o por otra) se pliega como **`noop`**: no cuenta, no es un error y **no sale entre
los cambios rechazados** (van aparte, en `book.noops`). Lo que **choca** (confirmar lo que otra ya
ha rechazado) sigue siendo un rechazo con su `code`.

También es un `noop` **salir de la casa dos veces** (el `member_left` de quien ya no está) y
**añadir a alguien dos veces** (el `member_added` o el `member_joined` de quien ya está en la casa
con las mismas claves): lo que **choca** sigue siendo el rechazo (`not_member` de quien intenta
salir de una casa en la que nunca estuvo, y el `member_added` con unas claves distintas: un cambio
de claves es `person_rekeyed`).

### Las pruebas

La escena de **L4.10** (siete personas y diez dispositivos haciendo cambios a la vez, sin conexión,
con las entregas desordenadas y repetidas) está en `core/tests/escena_convergencia.ts`, en su propio
módulo: la usan **las dos** pruebas (la de convergencia y la de «hasta dónde ha llegado cada
cambio»).

La prueba del «definitivo» recorre esa escena con sus cinco semillas y comprueba, en cada ronda y en
cada dispositivo, que un evento que alguna vez fue definitivo **no cambia** de estado. Con dos
excepciones, que son los **límites** del «definitivo»: un dispositivo del que nunca ha llegado un
resumen (no se conoce) y un dispositivo cuyo resumen está viejo (su resumen es lo que se compara).
El **conflicto forzado** de la escena (dos tesoreras que confirman la misma aportación: una cuenta y
la otra no) se comprueba **sin excusas**: si el «definitivo» es el de verdad, el cambio que gana no
puede llegar después.

## Las funciones del cliente

Todas las funciones del cliente, agrupadas como en la app, con la ruta del servidor de cada una.

### La cuenta

El registro, las invitaciones, la entrada y la cuenta propia: `client.auth` y `client.me`.

| Función                                           | Qué hace                                                        | Ruta del servidor          |
| ------------------------------------------------- | --------------------------------------------------------------- | -------------------------- |
| `auth.registration()`                             | Cómo se registra la cuenta: con invitación o abierto.           | `GET /auth/registration`   |
| `auth.checkInvite(token)`                         | Si una invitación vale, y si no, por qué no.                    | `GET /auth/invites/:token` |
| `auth.register(input)`                            | Crea la cuenta y deja la sesión hecha.                          | `POST /auth/register`      |
| `auth.login(username, password)`                  | Entra y deja la sesión hecha.                                   | `POST /auth/login`         |
| `me.get()`                                        | La cuenta propia.                                               | `GET /me`                  |
| `me.update(patch)`                                | Cambia el perfil y devuelve la cuenta con los cambios.          | `PATCH /me`                |
| `me.changePassword(currentPassword, newPassword)` | Cambia la contraseña y deja la sesión hecha con el token nuevo. | `PATCH /me/password`       |
| `me.logoutAll()`                                  | Cierra las sesiones de todos los dispositivos.                  | `POST /me/logout-all`      |

Y la lógica pura, que no toca la red: `parseRecoveryKit(text)` lee el archivo de recuperación y
devuelve el usuario y el código (o `null` si el archivo no es de recuperación), y
`passwordsMatch(password, repeated)` dice si la contraseña repetida es la misma.

### Recuperar la cuenta

Con un contacto de confianza o con el archivo de recuperación: `client.recovery`.

| Función                                                 | Qué hace                                                               | Ruta del servidor                    |
| ------------------------------------------------------- | ---------------------------------------------------------------------- | ------------------------------------ |
| `recovery.housemates()`                                 | La gente con la que se comparte casa.                                  | `GET /me/housemates`                 |
| `recovery.setTrustedContact(userId)`                    | Elige el contacto de confianza.                                        | `PUT /me/trusted-contact`            |
| `recovery.clearTrustedContact()`                        | Quita el contacto de confianza.                                        | `DELETE /me/trusted-contact`         |
| `recovery.trustedBy()`                                  | Quién te ha elegido como contacto de confianza.                        | `GET /me/trusted-by`                 |
| `recovery.createResetLink(userId)`                      | El enlace de un solo uso para restablecer la contraseña de esa cuenta. | `POST /users/:userId/password-reset` |
| `recovery.checkResetToken(token)`                       | Si el enlace de restablecimiento vale.                                 | `GET /auth/password-reset/:token`    |
| `recovery.resetPassword(token, password)`               | Contraseña nueva con el enlace, y deja la sesión hecha.                | `POST /auth/password-reset`          |
| `recovery.downloadKit(password)`                        | Descarga el archivo de recuperación.                                   | `POST /me/recovery-kit`              |
| `recovery.recover(username, recoveryCode, newPassword)` | Contraseña nueva con el código del archivo, y deja la sesión hecha.    | `POST /auth/recover`                 |

### Las casas

Crearlas, verlas, cambiarlas y borrarlas, ver su historial y entrar en ellas con un código:
`client.houses`.

| Función                            | Qué hace                                                       | Ruta del servidor              |
| ---------------------------------- | -------------------------------------------------------------- | ------------------------------ |
| `houses.list()`                    | Las casas de las que soy miembro.                              | `GET /houses`                  |
| `houses.create(name)`              | Crea la casa; quien la crea queda `admin`.                     | `POST /houses`                 |
| `houses.get(houseId)`              | La casa.                                                       | `GET /houses/:houseId`         |
| `houses.update(houseId, patch)`    | Cambia el nombre o el modo de reparto.                         | `PATCH /houses/:houseId`       |
| `houses.remove(houseId)`           | Borra la casa.                                                 | `DELETE /houses/:houseId`      |
| `houses.quota(houseId, period?)`   | Lo que le toca poner a cada persona este mes.                  | `GET /houses/:houseId/quota`   |
| `houses.history(houseId, filter?)` | Una página de sucesos de la casa. Filtros: `before` y `limit`. | `GET /houses/:houseId/history` |
| `houses.join(code)`                | Entra en una casa con el código de una invitación.             | `POST /houses/join`            |

### Las invitaciones con código

Los códigos con los que se entra en una casa: `client.invites`.

| Función                             | Qué hace                                               | Ruta del servidor                           |
| ----------------------------------- | ------------------------------------------------------ | ------------------------------------------- |
| `invites.create(houseId, input?)`   | Crea una invitación. Aquí sale el código, y solo aquí. | `POST /houses/:houseId/invites`             |
| `invites.list(houseId)`             | Las invitaciones vigentes de la casa.                  | `GET /houses/:houseId/invites`              |
| `invites.revoke(houseId, inviteId)` | Revoca una invitación (no la borra).                   | `DELETE /houses/:houseId/invites/:inviteId` |

### Los miembros

Quién está en la casa, con qué rol y quién es tesorero: `client.members`.

| Función                                   | Qué hace                                                         | Ruta del servidor                                          |
| ----------------------------------------- | ---------------------------------------------------------------- | ---------------------------------------------------------- |
| `members.list(houseId)`                   | Los miembros de la casa.                                         | `GET /houses/:houseId/members`                             |
| `members.add(houseId, userId, role?)`     | Añade a alguien ya registrado.                                   | `POST /houses/:houseId/members`                            |
| `members.update(houseId, userId, patch)`  | Cambia el rol, el cargo de tesorero o si participa.              | `PATCH /houses/:houseId/members/:userId`                   |
| `members.remove(houseId, userId)`         | Quita a alguien de la casa (si es `admin`, la baja se programa). | `DELETE /houses/:houseId/members/:userId`                  |
| `members.leave(houseId)`                  | Sale de la casa.                                                 | `POST /houses/:houseId/leave`                              |
| `members.cancelDemotion(houseId, userId)` | Cancela la baja de `admin` pendiente.                            | `DELETE /houses/:houseId/members/:userId/pending-demotion` |
| `members.setSurplus(houseId, mode)`       | Cambia el modo de excedente de quien llama: `carry` o `refund`.  | `PUT /houses/:houseId/me/surplus`                          |

### Los gastos

El catálogo de gastos de la casa y el reparto de los asignados: `client.expenses`.

| Función                                                    | Qué hace                                               | Ruta del servidor                                      |
| ---------------------------------------------------------- | ------------------------------------------------------ | ------------------------------------------------------ |
| `expenses.list(houseId, filter?)`                          | Los gastos de la casa. Filtros: `category` y `active`. | `GET /houses/:houseId/expenses`                        |
| `expenses.get(houseId, expenseId)`                         | Un gasto.                                              | `GET /houses/:houseId/expenses/:expenseId`             |
| `expenses.create(houseId, input)`                          | Crea un gasto.                                         | `POST /houses/:houseId/expenses`                       |
| `expenses.update(houseId, expenseId, patch)`               | Cambia un gasto.                                       | `PATCH /houses/:houseId/expenses/:expenseId`           |
| `expenses.remove(houseId, expenseId)`                      | Borra un gasto.                                        | `DELETE /houses/:houseId/expenses/:expenseId`          |
| `expenses.setAllocations(houseId, expenseId, allocations)` | Cambia el reparto del gasto.                           | `PUT /houses/:houseId/expenses/:expenseId/allocations` |
| `expenses.accept(houseId, expenseId)`                      | Aceptar ser responsable del gasto.                     | `POST /houses/:houseId/expenses/:expenseId/accept`     |
| `expenses.reject(houseId, expenseId)`                      | Rechazar ser responsable del gasto.                    | `POST /houses/:houseId/expenses/:expenseId/reject`     |

### Los cargos

Lo que se debe cada mes en una casa: `client.charges`.

| Función                                    | Qué hace                                                          | Ruta del servidor                                    |
| ------------------------------------------ | ----------------------------------------------------------------- | ---------------------------------------------------- |
| `charges.list(houseId, filter?)`           | Los cargos de la casa. Filtros: `period`, `expenseId` y `status`. | `GET /houses/:houseId/charges`                       |
| `charges.get(houseId, chargeId)`           | Un cargo.                                                         | `GET /houses/:houseId/charges/:chargeId`             |
| `charges.generate(houseId, period)`        | Genera los cargos que tocan en ese periodo.                       | `POST /houses/:houseId/charges/generate`             |
| `charges.create(houseId, input)`           | Crea un cargo suelto.                                             | `POST /houses/:houseId/charges`                      |
| `charges.update(houseId, chargeId, patch)` | Cambia el nombre o el importe de un cargo.                        | `PATCH /houses/:houseId/charges/:chargeId`           |
| `charges.remove(houseId, chargeId)`        | Borra un cargo.                                                   | `DELETE /houses/:houseId/charges/:chargeId`          |
| `charges.skip(houseId, chargeId, scope)`   | No pagar un cargo. `scope` es `this_month` o `cancel_recurring`.  | `POST /houses/:houseId/charges/:chargeId/skip`       |
| `charges.unskip(houseId, chargeId)`        | Volver a prever un cargo.                                         | `POST /houses/:houseId/charges/:chargeId/unskip`     |
| `charges.postpone(houseId, chargeId)`      | Aplazar un cargo al mes siguiente.                                | `POST /houses/:houseId/charges/:chargeId/postpone`   |
| `charges.unpostpone(houseId, chargeId)`    | Devolver el cargo a su mes.                                       | `POST /houses/:houseId/charges/:chargeId/unpostpone` |

### El bote, los pagos y las compras

El dinero común de la casa: `client.contributions`, `client.payments` y `client.purchases`.

| Función                                                | Qué hace                                                    | Ruta del servidor                                             |
| ------------------------------------------------------ | ----------------------------------------------------------- | ------------------------------------------------------------- |
| `contributions.create(houseId, input)`                 | Registra una aportación al bote.                            | `POST /houses/:houseId/contributions`                         |
| `contributions.list(houseId, filter?)`                 | Las aportaciones de la casa. Filtros: `userId` y `status`.  | `GET /houses/:houseId/contributions`                          |
| `contributions.get(houseId, contributionId)`           | Una aportación.                                             | `GET /houses/:houseId/contributions/:contributionId`          |
| `contributions.update(houseId, contributionId, patch)` | Cambia el importe o la nota de una aportación.              | `PATCH /houses/:houseId/contributions/:contributionId`        |
| `contributions.remove(houseId, contributionId)`        | Borra una aportación.                                       | `DELETE /houses/:houseId/contributions/:contributionId`       |
| `contributions.confirm(houseId, contributionId)`       | Confirma una aportación (tesorero).                         | `POST /houses/:houseId/contributions/:contributionId/confirm` |
| `contributions.reject(houseId, contributionId)`        | Rechaza una aportación (tesorero).                          | `POST /houses/:houseId/contributions/:contributionId/reject`  |
| `payments.create(houseId, input)`                      | Registra un pago: lo que se pagó de verdad por unos cargos. | `POST /houses/:houseId/expense-payments`                      |
| `payments.list(houseId, filter?)`                      | Los pagos de la casa. Filtros: `expenseId` y `status`.      | `GET /houses/:houseId/expense-payments`                       |
| `payments.get(houseId, paymentId)`                     | Un pago.                                                    | `GET /houses/:houseId/expense-payments/:paymentId`            |
| `payments.remove(houseId, paymentId)`                  | Borra un pago.                                              | `DELETE /houses/:houseId/expense-payments/:paymentId`         |
| `payments.confirm(houseId, paymentId)`                 | Confirma un pago (tesorero).                                | `POST /houses/:houseId/expense-payments/:paymentId/confirm`   |
| `payments.reject(houseId, paymentId)`                  | Rechaza un pago (tesorero).                                 | `POST /houses/:houseId/expense-payments/:paymentId/reject`    |
| `purchases.create(houseId, input)`                     | Registra una compra: crea el cargo y su pago en un paso.    | `POST /houses/:houseId/purchases`                             |

### La cuenta personal

Lo que se debe por fuera de la casa: `client.contacts` y `client.debts`. Y los avisos por Telegram
de la cuenta propia: `client.me`.

| Función                                       | Qué hace                                                                     | Ruta del servidor                                        |
| --------------------------------------------- | ---------------------------------------------------------------------------- | -------------------------------------------------------- |
| `contacts.list()`                             | Los contactos de la cuenta personal (gente sin cuenta).                      | `GET /me/contacts`                                       |
| `contacts.create(name)`                       | Crea un contacto.                                                            | `POST /me/contacts`                                      |
| `contacts.rename(contactId, name)`            | Le cambia el nombre a un contacto.                                           | `PATCH /me/contacts/:contactId`                          |
| `contacts.remove(contactId)`                  | Borra un contacto.                                                           | `DELETE /me/contacts/:contactId`                         |
| `debts.list(filter?)`                         | Las deudas de la cuenta personal. Filtros: `status`, `contactId` y `userId`. | `GET /me/debts`                                          |
| `debts.get(debtId)`                           | Una deuda.                                                                   | `GET /me/debts/:debtId`                                  |
| `debts.create(input)`                         | Apunta una deuda: con una persona o con un contacto.                         | `POST /me/debts`                                         |
| `debts.accept(debtId)`                        | Acepta la deuda (la otra parte).                                             | `POST /me/debts/:debtId/accept`                          |
| `debts.reject(debtId)`                        | Rechaza la deuda (la otra parte).                                            | `POST /me/debts/:debtId/reject`                          |
| `debts.remove(debtId)`                        | Borra la deuda.                                                              | `DELETE /me/debts/:debtId`                               |
| `debts.repay(debtId, input)`                  | Registra una devolución: lo que se va pagando de la deuda.                   | `POST /me/debts/:debtId/repayments`                      |
| `debts.confirmRepayment(debtId, repaymentId)` | Confirma una devolución pendiente (el acreedor).                             | `POST /me/debts/:debtId/repayments/:repaymentId/confirm` |
| `debts.rejectRepayment(debtId, repaymentId)`  | Rechaza una devolución pendiente (el acreedor).                              | `POST /me/debts/:debtId/repayments/:repaymentId/reject`  |
| `me.account()`                                | El resumen de la cuenta personal: lo que te deben y lo que debes.            | `GET /me/account`                                        |
| `me.responsibilities(status?)`                | Lo que esta persona tiene por aceptar.                                       | `GET /me/responsibilities`                               |
| `me.telegramLinkCode()`                       | Pide el código de 6 cifras para enlazar Telegram.                            | `POST /me/telegram/link-code`                            |
| `me.unlinkTelegram()`                         | Quita el Telegram enlazado.                                                  | `DELETE /me/telegram`                                    |

### Los saldos

Lo que debe cada persona de la casa, lo que hay en el bote y el estado de los gastos:
`client.balances`.

| Función                                     | Qué hace                                              | Ruta del servidor                      |
| ------------------------------------------- | ----------------------------------------------------- | -------------------------------------- |
| `balances.house(houseId)`                   | El saldo de toda la casa y la caja del bote.          | `GET /houses/:houseId/balance`         |
| `balances.person(houseId, userId)`          | El detalle del saldo de una persona.                  | `GET /houses/:houseId/balance/:userId` |
| `balances.expensesStatus(houseId, period?)` | El estado de los gastos de la casa. Filtro: `period`. | `GET /houses/:houseId/expenses-status` |
| `balances.month(houseId, period)`           | El resumen de la casa en un mes.                      | `GET /houses/:houseId/months/:period`  |

### Las correcciones del nombre

Lo que alguien pidió cambiar del nombre de lo pagado y que decide la casa: `client.nameCorrections`.

| Función                                          | Qué hace                                                 | Ruta del servidor                                              |
| ------------------------------------------------ | -------------------------------------------------------- | -------------------------------------------------------------- |
| `nameCorrections.list(houseId, filter?)`         | Las correcciones de nombre de la casa. Filtro: `status`. | `GET /houses/:houseId/name-corrections`                        |
| `nameCorrections.approve(houseId, correctionId)` | Aprueba una corrección (otra persona de la casa).        | `POST /houses/:houseId/name-corrections/:correctionId/approve` |
| `nameCorrections.reject(houseId, correctionId)`  | Rechaza una corrección.                                  | `POST /houses/:houseId/name-corrections/:correctionId/reject`  |

### Las devoluciones

Lo que el bote le devuelve a alguien porque ha puesto de más: `client.refunds`.

| Función                          | Qué hace                            | Ruta del servidor               |
| -------------------------------- | ----------------------------------- | ------------------------------- |
| `refunds.create(houseId, input)` | Registra una devolución (tesorero). | `POST /houses/:houseId/refunds` |
| `refunds.list(houseId)`          | Las devoluciones de la casa.        | `GET /houses/:houseId/refunds`  |

### Las reservas del bote

Lo que se aparta del bote para los gastos anuales: `client.reserves`.

| Función                                         | Qué hace                                         | Ruta del servidor                                       |
| ----------------------------------------------- | ------------------------------------------------ | ------------------------------------------------------- |
| `reserves.list(houseId)`                        | Las reservas del bote.                           | `GET /houses/:houseId/reserves`                         |
| `reserves.create(houseId, input)`               | Crea una reserva.                                | `POST /houses/:houseId/reserves`                        |
| `reserves.update(houseId, reserveId, patch)`    | Cambia el nombre o el objetivo de una reserva.   | `PATCH /houses/:houseId/reserves/:reserveId`            |
| `reserves.remove(houseId, reserveId)`           | Borra una reserva (solo si está vacía).          | `DELETE /houses/:houseId/reserves/:reserveId`           |
| `reserves.deposit(houseId, reserveId, input)`   | Apartar dinero del bote en una reserva.          | `POST /houses/:houseId/reserves/:reserveId/deposits`    |
| `reserves.emergency(houseId, reserveId, input)` | Sacar dinero de una reserva para una emergencia. | `POST /houses/:houseId/reserves/:reserveId/emergencies` |

## Cargos

Los cargos son lo que se debe cada mes en una casa: qué gasto los genera, cuánto es y qué parte le
toca a cada persona.

| Función                                    | Qué hace                                                         |
| ------------------------------------------ | ---------------------------------------------------------------- |
| `charges.list(houseId, filter?)`           | Los cargos de la casa. Filtros: `period` y `expenseId`.          |
| `charges.get(houseId, chargeId)`           | Un cargo.                                                        |
| `charges.generate(houseId, period)`        | Genera los cargos que tocan en ese periodo.                      |
| `charges.create(houseId, input)`           | Crea un cargo suelto.                                            |
| `charges.update(houseId, chargeId, patch)` | Cambia el nombre o el importe de un cargo.                       |
| `charges.remove(houseId, chargeId)`        | Borra un cargo.                                                  |
| `charges.skip(houseId, chargeId, scope)`   | No pagar un cargo. `scope` es `this_month` o `cancel_recurring`. |
| `charges.unskip(houseId, chargeId)`        | Volver a prever un cargo.                                        |
| `charges.postpone(houseId, chargeId)`      | Aplazar un cargo al mes siguiente.                               |
| `charges.unpostpone(houseId, chargeId)`    | Devolver el cargo a su mes.                                      |

Y la lógica pura, que no toca la red:

| Función                              | Qué hace                                                    |
| ------------------------------------ | ----------------------------------------------------------- |
| `myShare(charge, userId)`            | Los céntimos que le tocan a esa persona en el cargo.        |
| `totalsByPeriod(charges)`            | Lo que se debe en cada periodo, del más nuevo al más viejo. |
| `monthTotals(charges)`               | Lo previsto, lo pagado y lo saltado de un mes.              |
| `surplusOf(plannedCents, paidCents)` | Lo que sobra de un variable (nunca negativo).               |

Ver los cargos puede cualquiera de la casa; generarlos, crearlos, cambiarlos y borrarlos es de los
`editor` y los `admin`.

Los tipos de los cargos son `Charge`, `ChargeShare`, `ChargeInput` y `GenerateResult`, y están en
`core/src/types.ts`.

Toda respuesta no 2xx llega como `ApiError`, con el `status`, el `code` y el `message` del servidor:
el núcleo no los traduce.

## Bote, pagos y compras

El bote es el dinero común de la casa: lo que cada persona aporta y lo que se paga de verdad por los
cargos. Las **aportaciones** son lo que cada persona echa en el bote, los **pagos de gastos** son lo
que se pagó de verdad por unos cargos, y las **compras** son las compras puntuales de la casa, que
crean su cargo y su pago en un paso.

Quien pone dinero en un pago es un **pagador**: una persona de la casa o el bote, que es el pagador
con `userId: null` (el dinero recogido de todos).

Ver las aportaciones y los pagos puede cualquiera de la casa; registrarlos es de cualquiera;
cambiarlos y borrarlos es de quien los registró; confirmarlos y rechazarlos es de un tesorero.

Los tipos que salen son `PaymentStatus`, `Contribution`, `ContributionInput`, `Payer`,
`ExpensePayment`, `ExpensePaymentInput`, `Purchase` y `PurchaseInput`, y están en
`core/src/types.ts`.

### Aportaciones

| Función                                                | Qué hace                                                   |
| ------------------------------------------------------ | ---------------------------------------------------------- |
| `contributions.create(houseId, input)`                 | Registra una aportación al bote.                           |
| `contributions.list(houseId, filter?)`                 | Las aportaciones de la casa. Filtros: `userId` y `status`. |
| `contributions.get(houseId, contributionId)`           | Una aportación.                                            |
| `contributions.update(houseId, contributionId, patch)` | Cambia el importe o la nota de una aportación.             |
| `contributions.remove(houseId, contributionId)`        | Borra una aportación.                                      |
| `contributions.confirm(houseId, contributionId)`       | Confirma una aportación (tesorero).                        |
| `contributions.reject(houseId, contributionId)`        | Rechaza una aportación (tesorero).                         |

### Pagos de gastos

| Función                                | Qué hace                                                    |
| -------------------------------------- | ----------------------------------------------------------- |
| `payments.create(houseId, input)`      | Registra un pago: lo que se pagó de verdad por unos cargos. |
| `payments.list(houseId, filter?)`      | Los pagos de la casa. Filtros: `expenseId` y `status`.      |
| `payments.get(houseId, paymentId)`     | Un pago.                                                    |
| `payments.remove(houseId, paymentId)`  | Borra un pago.                                              |
| `payments.confirm(houseId, paymentId)` | Confirma un pago (tesorero).                                |
| `payments.reject(houseId, paymentId)`  | Rechaza un pago (tesorero).                                 |

### Compras

| Función                            | Qué hace                                                 |
| ---------------------------------- | -------------------------------------------------------- |
| `purchases.create(houseId, input)` | Registra una compra: crea el cargo y su pago en un paso. |

### La lógica pura

| Función                             | Qué hace                                                   |
| ----------------------------------- | ---------------------------------------------------------- |
| `payersTotal(payers)`               | Los céntimos que ponen los pagadores, sumados.             |
| `splitEvenly(amountCents, userIds)` | Reparte un importe a partes iguales entre varias personas. |
| `unpaidCharges(charges)`            | Los cargos que ningún pago cubre.                          |

## Cuenta personal

La cuenta personal es lo que una persona debe o le deben **por fuera de la casa**: lo que se debe
con otras personas y con los contactos.

Es **privada**: cada persona ve la suya y nadie más ve la de otra.

Un **contacto** es alguien **sin cuenta** («Mamá») que solo existe en la cuenta personal de quien lo
crea.

Una deuda **con otra persona** nace **pendiente de que la acepte**, y solo la otra parte puede
aceptarla o rechazarla. Una deuda **con un contacto** nace **abierta**: un contacto no puede
aceptarla.

Las **devoluciones** van por partes: si las registra el acreedor cuentan al momento, y si las
registra el deudor quedan **pendientes** hasta que el acreedor las confirme. Cuando lo que queda
llega a cero, la deuda queda **saldada**.

### Contactos

| Función                            | Qué hace                                |
| ---------------------------------- | --------------------------------------- |
| `contacts.list()`                  | Los contactos de la cuenta personal.    |
| `contacts.create(name)`            | Crea un contacto (la gente sin cuenta). |
| `contacts.rename(contactId, name)` | Le cambia el nombre a un contacto.      |
| `contacts.remove(contactId)`       | Borra un contacto.                      |

### Deudas

| Función                | Qué hace                                                                     |
| ---------------------- | ---------------------------------------------------------------------------- |
| `debts.list(filter?)`  | Las deudas de la cuenta personal. Filtros: `status`, `contactId` y `userId`. |
| `debts.get(debtId)`    | Una deuda.                                                                   |
| `debts.create(input)`  | Apunta una deuda: con una persona o con un contacto.                         |
| `debts.accept(debtId)` | Acepta la deuda (la otra parte).                                             |
| `debts.reject(debtId)` | Rechaza la deuda (la otra parte).                                            |
| `debts.remove(debtId)` | Borra la deuda.                                                              |

### Devoluciones

| Función                                       | Qué hace                                                   |
| --------------------------------------------- | ---------------------------------------------------------- |
| `debts.repay(debtId, input)`                  | Registra una devolución: lo que se va pagando de la deuda. |
| `debts.confirmRepayment(debtId, repaymentId)` | Confirma una devolución pendiente (el acreedor).           |
| `debts.rejectRepayment(debtId, repaymentId)`  | Rechaza una devolución pendiente (el acreedor).            |

### El resumen

| Función        | Qué hace                                                          |
| -------------- | ----------------------------------------------------------------- |
| `me.account()` | El resumen de la cuenta personal: lo que te deben y lo que debes. |

### La lógica pura

| Función           | Qué hace                                                 |
| ----------------- | -------------------------------------------------------- |
| `remaining(debt)` | Lo que queda por pagar de una deuda.                     |
| `summary(debts)`  | Lo que te deben y lo que debes, con las deudas abiertas. |

Los tipos que salen son `DebtStatus`, `RepaymentStatus`, `Party`, `Contact`, `Debt`, `DebtInput`,
`Repayment`, `Account`, `AccountParty` y `PaidBy`, y están en `core/src/types.ts`.

## Saldos

Los saldos son lo que debe cada persona de la casa, lo que ha puesto cada una y cuánto hay en el
bote.

**No se guardan**: se calculan a partir de los cargos, las aportaciones y los pagos de la casa.

El saldo es **sobre lo pagado**: lo previsto y lo saltado no son deuda de nadie.

El saldo de una persona son **seis cifras**:

- `chargedCents`: lo que se le ha cargado (sus partes de los cargos pagados).
- `contributedCents`: lo que ha aportado al bote (sus aportaciones confirmadas).
- `paidOutOfPocketCents`: lo que ha pagado de su bolsillo (en pagos confirmados).
- `refundedCents`: lo que la casa le ha devuelto del bote.
- `pendingCents`: lo que tiene pendiente de confirmar (sus aportaciones y sus pagos sin confirmar).
- `balanceCents`: el saldo. **Positivo = debe**, **negativo = está a favor**.

La **caja del bote** (`potCents`) es lo que hay en el dinero común: puede ser **negativa** y se
enseña tal cual. Trae también `potReservedCents` (lo apartado en las reservas) y `potFreeCents` (lo
libre).

Ver los saldos puede cualquiera de la casa: todos ven los saldos de todos. Los **ingresos** de cada
uno siguen siendo **privados**.

El **estado de los gastos** dice, de cada gasto, lo previsto (`plannedCents`), lo real (`paidCents`)
y lo que queda por comprar (`pendingChargesCents`). Los cargos sueltos van en su propio grupo, con
su `expenseId` a `null`.

El **resumen de un mes** dice lo cargado, lo aportado, lo pagado y lo que falta, y a quién hay que
devolverle dinero (`refundsDue`).

Los tipos que salen son `ShareStatus`, `PersonLine`, `Balance`, `ShareOut`, `PersonPayment`,
`PersonBalance`, `ChargeStatusOut`, `ExpenseStatusOut` y `Month`, y están en `core/src/types.ts`.

### El saldo de la casa y el de una persona

| Función                            | Qué hace                                     |
| ---------------------------------- | -------------------------------------------- |
| `balances.house(houseId)`          | El saldo de toda la casa y la caja del bote. |
| `balances.person(houseId, userId)` | El detalle del saldo de una persona.         |

Cada parte de cargo de una persona lleva su estado (`ShareStatus`): `paid`, `partial` o `pending`.

### El estado de los gastos y el resumen del mes

| Función                                     | Qué hace                                              |
| ------------------------------------------- | ----------------------------------------------------- |
| `balances.expensesStatus(houseId, period?)` | El estado de los gastos de la casa. Filtro: `period`. |
| `balances.month(houseId, period)`           | El resumen de la casa en un mes.                      |

### La lógica pura

| Función              | Qué hace                                         |
| -------------------- | ------------------------------------------------ |
| `balanceOf(persona)` | El saldo de una persona.                         |
| `pendingOf(persona)` | Lo que una persona tiene pendiente de confirmar. |

## Lo previsto y lo pagado

Lo que la casa ha decidido sobre cada cargo: lo que se paga, lo que no se paga, lo que se aplaza y
lo que se corrige.

Cada cargo tiene un **estado**: `planned` (previsto), `paid` (pagado) o `skipped` (saltado). El
**mes efectivo** de un cargo es el mes al que está aplazado (`postponedTo`), o el suyo.

**Lo pagado no se deshace**: un cargo que ya cubre un pago no se puede cambiar ni borrar. Lo único
que se puede cambiar es el **nombre**, y para eso hace falta que otra persona de la casa lo apruebe.

### No pagar un cargo

| Función                                  | Qué hace                                                         |
| ---------------------------------------- | ---------------------------------------------------------------- |
| `charges.skip(houseId, chargeId, scope)` | No pagar un cargo. `scope` es `this_month` o `cancel_recurring`. |
| `charges.unskip(houseId, chargeId)`      | Volver a prever un cargo.                                        |

### Aplazar un cargo

| Función                                 | Qué hace                           |
| --------------------------------------- | ---------------------------------- |
| `charges.postpone(houseId, chargeId)`   | Aplazar un cargo al mes siguiente. |
| `charges.unpostpone(houseId, chargeId)` | Devolver el cargo a su mes.        |

### Corregir el nombre de lo pagado

La corrección la pide alguien y la aprueba **otra persona de la casa**: quien pidió la corrección
**no puede aprobarla**, sí puede rechazarla.

| Función                                          | Qué hace                                                 |
| ------------------------------------------------ | -------------------------------------------------------- |
| `nameCorrections.list(houseId, filter?)`         | Las correcciones de nombre de la casa. Filtro: `status`. |
| `nameCorrections.approve(houseId, correctionId)` | Aprueba una corrección (otra persona de la casa).        |
| `nameCorrections.reject(houseId, correctionId)`  | Rechaza una corrección.                                  |

### La cuota del mes y las devoluciones

La **cuota del mes** dice lo previsto, lo pagado, lo que tenía a favor y lo que le queda por poner a
cada persona. Un cargo **saltado** no cuenta: no es deuda de nadie.

El **modo de excedente** decide qué pasa con lo que sobra: con `carry` se compensa el mes siguiente
y con `refund` se devuelve del bote. Las **devoluciones** las registra el tesorero y **nacen
hechas**: no hay que confirmarlas.

| Función                             | Qué hace                                                        |
| ----------------------------------- | --------------------------------------------------------------- |
| `houses.quota(houseId, period?)`    | Lo que le toca poner a cada persona este mes.                   |
| `members.setSurplus(houseId, mode)` | Cambia el modo de excedente de quien llama: `carry` o `refund`. |
| `refunds.create(houseId, input)`    | Registra una devolución (tesorero).                             |
| `refunds.list(houseId)`             | Las devoluciones de la casa.                                    |

### Los responsables de un gasto

Los responsables de un gasto son `all` (todos los que participan) o `chosen` (los elegidos).
Mientras no aceptan, **ya cuentan**: están en el reparto. Quien rechaza **sale** del reparto.

| Función                               | Qué hace                               |
| ------------------------------------- | -------------------------------------- |
| `expenses.accept(houseId, expenseId)` | Aceptar ser responsable del gasto.     |
| `expenses.reject(houseId, expenseId)` | Rechazar ser responsable del gasto.    |
| `me.responsibilities(status?)`        | Lo que esta persona tiene por aceptar. |

### La lógica pura

| Función                              | Qué hace                                       |
| ------------------------------------ | ---------------------------------------------- |
| `monthTotals(charges)`               | Lo previsto, lo pagado y lo saltado de un mes. |
| `surplusOf(plannedCents, paidCents)` | Lo que sobra de un variable (nunca negativo).  |

Los tipos que salen son `SurplusMode`, `NameCorrection`, `QuotaPersonLine`, `Quota`, `Refund`,
`Responsibility` y `ResponsibilityStatus`, y están en `core/src/types.ts`.

## Las reservas del bote

Las reservas del bote son lo que se aparta para los gastos anuales: las hace **a mano el tesorero**,
que va guardando dinero para lo que toca a final de año.

Cada reserva tiene **tres cifras**: `reservedCents` (lo apartado), `toReplenishCents` (lo que hay
que reponer) y `missingCents` (lo que falta para el objetivo).

Los movimientos de una reserva son de **tres tipos**: `deposit` (apartar), `use` (pagar con ella) y
`emergency` (sacar para una emergencia).

**Apartar dinero no baja la caja del bote**: el dinero sigue en el bote, pero deja de estar
**libre** (`potFreeCents`).

| Función                                         | Qué hace                                         |
| ----------------------------------------------- | ------------------------------------------------ |
| `reserves.list(houseId)`                        | Las reservas del bote.                           |
| `reserves.create(houseId, input)`               | Crea una reserva.                                |
| `reserves.update(houseId, reserveId, patch)`    | Cambia el nombre o el objetivo de una reserva.   |
| `reserves.remove(houseId, reserveId)`           | Borra una reserva (solo si está vacía).          |
| `reserves.deposit(houseId, reserveId, input)`   | Apartar dinero del bote en una reserva.          |
| `reserves.emergency(houseId, reserveId, input)` | Sacar dinero de una reserva para una emergencia. |

Y el pago que puede usar una de esas reservas:

| Función                           | Qué hace                                                                                                   |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `payments.create(houseId, input)` | Registra un pago: lo que se pagó de verdad por unos cargos. Con `reserveId` el dinero sale de una reserva. |

Un pago puede **usar una reserva** (`reserveId`), pero **solo si paga desde el bote**. Al
confirmarse, de la reserva sale `min(reservedCents, lo que pagó el bote)`.

Los tipos que salen son `Reserve` y `ReserveMovement`, y están en `core/src/types.ts`.

## Historial, avisos e invitaciones

Lo que ha pasado en la casa, los avisos por Telegram y las invitaciones con código.

### El historial de la casa

El historial son los sucesos de la casa: lo que ha pasado en ella. **Lo ve cualquiera de la casa** y
los sucesos salen **del más nuevo al más antiguo**.

La página se pide con `before` (el `next` de la página anterior) y con `limit`. Cuando ya no hay más
páginas, `next` es `null`.

| Función                            | Qué hace                                                       |
| ---------------------------------- | -------------------------------------------------------------- |
| `houses.history(houseId, filter?)` | Una página de sucesos de la casa. Filtros: `before` y `limit`. |
| `historyPages(client, houseId)`    | Todos los sucesos, uno a uno, del más nuevo al más antiguo.    |

`historyPages` va pidiendo páginas hasta que no hay más. Y el texto de cada suceso sale de una
función pura:

| Función                | Qué hace                                   |
| ---------------------- | ------------------------------------------ |
| `describeEvent(event)` | El texto corto de un suceso del historial. |

`describeEvent` da **un texto corto** por suceso: a quién, qué y con qué importe. El mes va dicho de
otra manera («diciembre de 2026») y los importes en euros.

Un suceso que hizo **el servidor** (los cargos que se generan solos) **no tiene actor**: el texto
pone entonces «Alguien».

### Los avisos por Telegram

Los avisos por Telegram son los que llegan al chat de la persona: para recibirlos, su cuenta se
enlaza con el bot.

El código de enlace son **6 cifras** y caduca a los **10 minutos**. Se manda al bot con
`/enlazar 123456`. Y **desenlazar no es un error** aunque no esté enlazado.

| Función                 | Qué hace                                          |
| ----------------------- | ------------------------------------------------- |
| `me.telegramLinkCode()` | Pide el código de 6 cifras para enlazar Telegram. |
| `me.unlinkTelegram()`   | Quita el Telegram enlazado.                       |

### Las invitaciones con código

Las invitaciones con código son los códigos con los que se entra en una casa.

El código son **10 caracteres** y sale **una sola vez**: en la respuesta que lo crea. Se acepta **en
minúsculas** y **con espacios o guiones**. Las tres rutas de invitación son **de los admins** de la
casa.

**Revocar no es borrar**: la invitación se queda con la hora de la revocación. Y un código
**gastado** ya no vale.

| Función                             | Qué hace                                               |
| ----------------------------------- | ------------------------------------------------------ |
| `invites.create(houseId, input?)`   | Crea una invitación. Aquí sale el código, y solo aquí. |
| `invites.list(houseId)`             | Las invitaciones vigentes de la casa.                  |
| `invites.revoke(houseId, inviteId)` | Revoca una invitación (no la borra).                   |
| `houses.join(code)`                 | Entra en una casa con el código de una invitación.     |

Y el código, antes de mandarlo:

| Función                     | Qué hace                                                                 |
| --------------------------- | ------------------------------------------------------------------------ |
| `normalizeInviteCode(code)` | Limpia el código de invitación: sin espacios ni guiones y en mayúsculas. |

Un código que no vale sale como cadena vacía. Y su alfabeto no tiene `0`, `O`, `1`, `I` ni `L`, que
se confunden con otros.

Los tipos que salen son `HouseEventKind`, `HouseEvent`, `HistoryPage`, `HouseInvite`,
`HouseInviteCreated` y `TelegramLinkCode`, y están en `core/src/types.ts`.

## Los tipos

Los tipos que devuelve la API están en `core/src/types.ts`, copiados campo por campo de las formas
del servidor: `Charge`, `ChargeShare`, `ChargeInput` y `GenerateResult` son los de los cargos.

Y del historial, los avisos por Telegram y las invitaciones con código son `HouseEventKind`,
`HouseEvent`, `HistoryPage`, `HouseInvite`, `HouseInviteCreated` y `TelegramLinkCode`, que también
están en `core/src/types.ts`.

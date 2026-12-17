# El núcleo (core/)

El núcleo de la WebApp: TypeScript puro, sin DOM ni framework. Es todo lo que la interfaz necesita,
sin saber de pantallas: la API sobre los libros del dispositivo, la sincronización entre
dispositivos y la lógica sin estética (sesión, errores, formatos de dinero y de periodos).

## Cómo se usa

El núcleo de la WebApp: TypeScript puro, sin DOM ni framework. **No hay servidor**: los datos viven
en los dispositivos y se sincronizan entre ellos (por popdata-server, el único servidor).

Se crea un cliente con `createLocalClient` y se le pasan sus opciones:

```ts
createLocalClient({ store, popdata, now, random, person, deviceId, deviceName, accountName });
```

Y se llama a lo que tiene: `client.houses`, `client.members`, `client.expenses`, `client.invites`,
`client.charges`, `client.contributions`, `client.payments`, `client.purchases`, `client.balances`,
`client.history`, `client.devices`, `client.quota`, `client.nameCorrections`, `client.refunds`,
`client.reserves`, `client.contacts`, `client.debts` y `client.account`, además de
`client.dismissDuplicate`, `client.dismissRejected` y `client.setName`.

- `store` es el almacén del dispositivo (la interfaz `Store`; en los tests, `createMemoryStore()`).
- `popdata` es el cliente de **popdata-server** (para el buzón y la señalización). Es **opcional**:
  sin él el cliente funciona igual, pero no manda nada a los demás dispositivos.
- `now` es el reloj (`() => Date.now()`) y `random` es el generador de números aleatorios
  (`() => number`, entre 0 y 1): se usa para los **ids** de los gastos (para que dos dispositivos no
  salga con el mismo).
- `person` es la persona de este dispositivo (si no se pasa, se lee del almacén).
- `deviceId` es el `deviceId` de este dispositivo (si no se pasa, se lee del almacén): es lo que va
  en los eventos que escribe este dispositivo (dentro de lo firmado).
- `deviceName` es el nombre de este dispositivo (el que ven los demás: «Móvil», «PC»…).
- `accountName` es el nombre de la persona en su cuenta: lo **firma en cada casa** (con un
  `member_profile`).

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

La interfaz `Store` guarda la identidad propia, las claves por libro y época, los eventos por libro,
las popdatas pendientes de confirmar, lo que se sabe de cada dispositivo y los ids de los cambios
descartados. **Todos sus métodos son `async`**, para que más adelante el mismo interfaz sirva con
IndexedDB. `MemoryStore` es la implementación en memoria (la de los tests) y `createMemoryStore()`
la crea.

Dos métodos que la interfaz necesita:

| Función                                     | Qué hace                                                          |
| ------------------------------------------- | ----------------------------------------------------------------- |
| `listBooks()`                               | Los nombres de **todos** los libros del dispositivo, ordenados.   |
| `saveIncoming(book, events, pendingAckIds)` | Guarda lo que **llega** en **una sola operación**: o todo o nada. |

`listBooks()` da la **unión** de los libros que tienen eventos y los que tienen clave (un libro
puede estar en uno o en los dos, o en los dos), y los nombres no se repiten.

`saveIncoming(book, events, pendingAckIds)` es la **guarda atómica**: guarda los eventos del libro
**y** los ids de las popdatas que quedan pendientes de confirmar en **una sola operación**. Si la
app se corta a mitad, el almacén **no** queda a medias: o están los dos, o no está ninguno (y lo que
faltaba vuelve a llegar).

### La hora

`core/src/local/clock.ts`

La hora del dispositivo **puede estar muy mal**: hay ordenadores con la pila de la BIOS gastada que
arrancan en el año 2000 (o en el 2010, o en un año del futuro), y hay móviles con la hora cambiada a
mano. **Una hora mala no puede descuadrar las cuentas, ni saltarse un plazo, ni romper la app.**

La hora buena es la del **servidor** (la cabecera `Date` de sus respuestas: el `version.json` y las
respuestas de popdata) y el dispositivo guarda el **desfase** con su reloj:

| Función                                | Qué hace                                                                |
| -------------------------------------- | ----------------------------------------------------------------------- |
| `createTrustedClock(store, deviceNow)` | El reloj fiable: el del dispositivo corregido con la hora del servidor. |
| `reloj.now()`                          | La hora buena (milisegundos desde 1970).                                |
| `reloj.isSuspect()`                    | Si la hora del dispositivo **no** es de fiar.                           |
| `reloj.serverAt()`                     | La hora del servidor que se sabe (o `null`).                            |
| `reloj.setServerAt(serverAt)`          | Pone la hora del servidor (y guarda el desfase).                        |
| `reloj.cargar()`                       | Carga el desfase guardado (hay que llamarlo al arrancar).               |

- **Con desfase**: `now()` es la hora del dispositivo con el desfase (la del servidor).
- **Sin desfase** (el dispositivo todavía no ha hablado con el servidor): la hora del dispositivo,
  pero **nunca menor** que la última hora buena que se sabe: el `at` más alto de los sucesos **de
  este dispositivo** (los de los demás no sirven de referencia: su reloj también puede estar mal) ni
  que la fecha en que se construyó la app (`BUILD_TIME`: un dispositivo con la fecha en el año 2000
  no puede escribir sucesos de antes de que la app existiera).
- **`isSuspect()`**: es `true` si el desfase pasa de **cinco minutos**, o si (sin desfase) la fecha
  del dispositivo es imposible: anterior a la construcción de la app (`BUILD_TIME`, que Vite pone
  como constante al compilar) o más de cinco años después.

El desfase se guarda en el `Store` (`saveClockOffset` / `loadClockOffset`: en memoria y en
IndexedDB, con la versión 6 del esquema).

**Todo** lo que escribe sucesos o decide el mes en curso usa `reloj.now()`: el reloj del dispositivo
**solo** se le pasa a `createTrustedClock`. Y los sucesos llevan además un campo nuevo y opcional
`period` (`"AAAA-MM"`): el mes de la aportación, con la hora buena (un `period` que no vale se
ignora, como si no estuviera; los sucesos viejos no lo tienen y siguen usando su `createdAt`).

Al plegar, la **hora que cuenta** de un suceso es la mayor entre su `at` y la del suceso anterior
**de su dispositivo**: una hora atrasada no hace que algo parezca más viejo (los otros dispositivos
no sirven de referencia).

Y los plazos con hora **no se adelantan** con una hora mala:

| Plazo                                   | Qué hace                                                                                                                                                                                          |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| La baja de admin (24 h)                 | Con la hora sospechosa, hace falta que **otro** la confirme: un suceso de otra persona (ni la degradada ni quien la pidió, y con una hora de fiar) o una lectura del servidor posterior al plazo. |
| La caducidad de una invitación (7 días) | Con la hora sospechosa, la invitación **no caduca** por eso.                                                                                                                                      |
| La rotación de la clave (30 días)       | Con la hora sospechosa, **no** se rota (se rotará cuando la hora sea de fiar).                                                                                                                    |
| Los dispositivos activos (60 días)      | Con la hora sospechosa, no se descarta ninguno (se espera más).                                                                                                                                   |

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

#### Qué hace popdata-server y qué no sabe

Hace **dos** cosas, y ninguna más:

- **Señalización** WebRTC entre los dispositivos que están **conectados**: les pasa el uno al otro
  lo que necesitan para hablarse directamente (la oferta, la respuesta y los candidatos).
- **Buzón**: guarda **cifrado** lo que un dispositivo deja para otro que **no** está conectado,
  hasta que lo descargan **todos** sus dispositivos o pasan **7 días**.

**Lo que no sabe**: nada de casas, gastos ni nombres. Solo ve **UUIDs y bytes cifrados**: el
`personId` del destinatario y un `blob` que no puede abrir.

El **id** con el que se entra es el `personId` y la **clave**, la de la persona: **todos los
dispositivos de una persona entran con el mismo id**, cada uno con su **`deviceId`** (que va en el
saludo, en el campo `device`). Por eso se manda a **personas**, no a dispositivos: nadie tiene que
saber cuántos dispositivos tiene otra. Cada dispositivo manda también a su **propio** `personId`,
para que sus otros dispositivos reciban lo que escribe.

**Nada viaja en claro**: lo que va por el buzón va **cifrado con la clave del libro** (y el que lo
deja tampoco lo puede abrir); el canal directo lo cifra el propio WebRTC.

El **código de persona** (`encodePersonCode`, en `core/src/local/identity.ts`) es el `personId` y
las **dos claves públicas** (la de firma y la de cifrado), en base64url: es lo que sustituye al «id»
que se pasaba para entrar en una casa.

## Las versiones

Cada versión publicada se queda instalada en algún móvil que no actualiza, y esa versión vieja va a
recibir datos de las nuevas. Por eso lo que permite crecer tiene que ir en la **primera** versión
que se publica: los **datos** no se rehacen, solo se añaden. Las reglas completas están en
[`tasks/E-diseno.md`](../tasks/E-diseno.md) («Crecer sin rehacer»).

### El registro de tipos

`core/src/local/registry.ts`

El **registro** es la lista de los `kind` de suceso que **conoce esta versión**, por **tipo de
libro** (`house`, `me` y `pair`): de cada uno dice el `proto` (el nivel de los formatos de datos) en
el que apareció y si es **crítico** (si una versión que no lo conoce enseñaría algo falso: dinero,
saldos, miembros o permisos).

Un suceso de un `kind` que **no** está en el registro **no es un rechazo**: **se guarda**, **no
cuenta** en el estado y se cuenta como «de una versión más nueva». Un **campo** que no se conoce se
**ignora**: ningún suceso se rechaza por traer un campo de más.

| Función                       | Qué hace                                                            |
| ----------------------------- | ------------------------------------------------------------------- |
| `bookType(name)`              | El tipo de libro de un nombre: `null` si esta versión no lo conoce. |
| `knowsKind(type, kind)`       | Si esta versión conoce ese `kind` en ese tipo de libro.             |
| `isNewerKind(type, kind)`     | Si ese `kind` es **de una versión más nueva** en ese tipo de libro. |
| `newerEventsOf(book, events)` | Los ids de los sucesos del libro que son de una versión más nueva.  |
| `unknownBooksOf(books)`       | Los libros de un tipo que esta versión no conoce.                   |
| `kindsOf(type)`               | Los `kind` que esta versión conoce en un tipo de libro.             |
| `criticalKinds(type)`         | Los `kind` **críticos** de un tipo de libro.                        |
| `maxProto(type)`              | El `proto` mayor que esta versión conoce de un tipo de libro.       |

El `book_requires` (el suceso que pide una versión más nueva) también está en este módulo, con el
nivel del protocolo (abajo).

### El nivel del protocolo

`CORE_PROTOCOL` (en `core/src/local/registry.ts`) es el **nivel de los formatos de datos** de esta
versión: ahora es **1**.

**Cuándo sube**: cada vez que una versión **añade un tipo de evento, de libro o de mensaje**. Las
subidas están en `PROTOCOL_HISTORY` (de la más antigua a la más nueva), con si cada una es **de
cuentas** (`accounts: true`: si arregla cómo se calculan cargos, repartos, saldos o pagos) y su
`note`.

| Función                | Qué hace                                                                     |
| ---------------------- | ---------------------------------------------------------------------------- |
| `accountsProto()`      | El `proto` mayor que es una subida **de cuentas** (`0` si no hay ninguna).   |
| `isAccountsProtocol()` | Si el nivel de esta versión es **de cuentas** (si esta versión los arregla). |

**Qué pasa cuando sube**:

- **Si es de cuentas** (arregla cómo se calculan cargos, repartos, saldos o pagos): la versión
  **marca los libros** con `book_requires { proto, reason: "accounts" }` y el `version.json` que va
  con la app (`app/public/version.json`) lleva `required: true`: las versiones viejas **no dejan
  seguir** hasta actualizar.
- **Si no es de cuentas**: la versión marca los libros con
  `book_requires { proto, reason: "feature" }` **antes** del primer evento crítico del `proto` nuevo
  (`necesitaBookRequires`, en `core/src/local/client.ts`).

El suceso **`book_requires`**:

- **Qué dice**: «desde este evento, este libro solo se pliega bien con `CORE_PROTOCOL` ≥ `proto`».
- **Quién lo firma**: el **núcleo** (nunca la persona).
- **Qué pasa en una versión vieja que lo encuentra**: **pliega solo hasta ese evento** (el libro se
  ve **como estaba**), marca el libro con `needsUpdate` y **no deja escribir** en él (el error
  `update_required`).

| Función                     | Qué hace                                                            |
| --------------------------- | ------------------------------------------------------------------- |
| `bookRequiresOf(events)`    | El `book_requires` que **manda** en un libro (el de mayor `proto`). |
| `bookRequiresAt(events)`    | La fecha (el `at`) del `book_requires` que manda.                   |
| `needsUpdate(book, events)` | Si el libro **necesita** una versión más nueva para plegarse bien.  |
| `necesitaBookRequires(…)`   | El aviso que hay que escribir antes de unos sucesos nuevos.         |
| `bookRequiresDeCuentas(…)`  | El aviso de una versión **de cuentas** al abrir un libro.           |

### La compatibilidad de las versiones

`client.compat.status()` (en `core/src/local/client.ts`) dice qué hay de una versión más nueva en
este dispositivo y quién tiene una versión más antigua.

| Campo                | Qué significa                                                                                                                                                                           |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `newerVersion`       | Si hay algo de una versión más nueva (los tres que siguen o la lista de libros).                                                                                                        |
| `newerEvents`        | Los eventos de tipos que esta versión no conoce (en libros que sí conoce).                                                                                                              |
| `unknownBooks`       | Los libros de tipos que esta versión no conoce.                                                                                                                                         |
| `storedMessages`     | Los mensajes del buzón o del canal guardados sin entender.                                                                                                                              |
| `olderPeers`         | Las personas con las que se comparte algún libro y cuya versión es más antigua.                                                                                                         |
| `booksNeedingUpdate` | Los libros que necesitan una versión más nueva para plegarse bien.                                                                                                                      |
| `pendingChanges`     | Los **cambios por ver**: lo que esta versión **no puede enseñar** (los eventos de una versión más nueva, los mensajes guardados sin entender y los libros de un tipo que no se conoce). |
| `upToDate`           | La confirmación de que la app está **al día** (`{ version, proto, at }`), o `null` si no la hay o no vale.                                                                              |
| `discarded`          | Cuántos mensajes están **apartados** (los que se descartaron sin borrarlos: se pueden recuperar).                                                                                       |
| `purged`             | Cuántos apartados se han **borrado de verdad** (los que ya no se pueden recuperar).                                                                                                     |
| `foreignSaveErrors`  | Cuántos mensajes **no** se pudieron guardar (los que están en la cola de reintentos del canal directo).                                                                                 |

`olderPeers` son filas `{ personId, name, deviceName }` y `booksNeedingUpdate` son filas
`{ book, name, since }` (el `since` es la fecha del `book_requires`, en milisegundos). Los
`olderPeers` salen de los **resúmenes**: cada dispositivo dice su nivel de protocolo (el `proto`) en
su resumen (`core/src/local/devices.ts`), y si el último resumen de una persona es de un nivel menor
que el de esta, esa persona usa una versión más antigua.

**La regla 5b**: un dato que la app **no entiende** solo se **aparta** si se ha comprobado que la
app está **al día** y, aun así, no lo entiende. Mientras no se sepa, puede ser de una versión más
nueva: apartarlo lo perdería para siempre. Por eso:

- **No hay límite**: lo que no se entiende se guarda **siempre** (y se vuelve a leer al actualizar
  la app). `recortaForeign` solo aparta lo que, comprobado que la app está al día, sigue sin
  entenderse. **Nada se borra** por tamaño, ni por número, ni por estar mucho tiempo guardado.
- **Apartar no es borrar**: lo apartado se puede recuperar (va en la **copia de seguridad** y se
  relee al arrancar una versión nueva). Solo se **borra de verdad** a los **90 días** de
  **servidor** y con la app **al día** en ese momento.
- **Los eventos de un libro no se apartan nunca**, aunque no se entiendan: son la historia firmada
  de otra persona. Tampoco los libros de un tipo que esta versión no conoce.
- **Si guardar falla**, el mensaje no se da por recibido: se reintenta, no se pierde (el buzón no lo
  confirma y el canal directo lo guarda en su cola de reintentos).

**Para qué lo usa la app**:

- el aviso de «hay una versión más nueva» (con `newerVersion`), en las pantallas de casa y de
  cuenta;
- el aviso fijo de la casa que necesita una versión más nueva (con `booksNeedingUpdate`);
- el «espacio nuevo» de la lista de casas (los libros de un tipo que esta versión no conoce: lo que
  cuenta `unknownBooks`);
- el número de **cambios por ver** (con `pendingChanges`): lo que esta versión no puede enseñar.

### El «al día»

El «al día» es la **confirmación** de que la app ha comprobado su `version.json` y de que la versión
publicada no es mayor que la suya: solo con esa comprobación se puede **apartar** lo que no se
entiende. La guarda el dispositivo (`core/src/local/store.ts`) y la confirma o la borra el cliente
(`core/src/local/client.ts`).

| Función                                             | Qué hace                                                                                                                                          |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `saveUpToDate(datos)`                               | Guarda la confirmación de que la app está al día (la versión publicada y el `proto`; el `CORE_PROTOCOL` de ahora y la hora los pone el cliente).  |
| `loadUpToDate()`                                    | La confirmación, o `null`.                                                                                                                        |
| `clearUpToDate()` (del `Store`)                     | Borra la confirmación (ya no está: hay una versión mayor).                                                                                        |
| `confirmUpToDate({ version, proto, serverAt })`     | Confirma que la app está al día (con **dos** lecturas separadas una hora de servidor).                                                            |
| `confirmaUpToDate(store, datos)`                    | Confirma (o no) el «al día»: la primera lectura guarda un **candidato** y la segunda (separada **1 hora** de servidor) confirma.                  |
| `clearUpToDate()` (de `client.compat`)              | Borra la confirmación desde el cliente (y **también** el candidato).                                                                              |
| `saveUpToDateCandidate(datos)`                      | Guarda el **candidato** del «al día» (la primera de las dos lecturas).                                                                            |
| `loadUpToDateCandidate()`                           | El candidato, o `null`.                                                                                                                           |
| `clearUpToDateCandidate()`                          | Borra el candidato (una lectura distinta, o una versión mayor publicada).                                                                         |
| `contradicciones(store, serverAt?)`                 | Si hay alguna **contradicción** que quite el «al día» (un dispositivo o un libro con un protocolo más nuevo, o la hora del servidor hacia atrás). |
| `serverAtEsAdelante(serverAt, anterior)`            | Si la **hora del servidor** nueva no va hacia atrás (si es menor que la que ya se sabía).                                                         |
| `descartaLoQueNoEsDelFuturo(store, entiende, now?)` | **Aparta** (no borra) los mensajes guardados que esta versión, al día, sigue sin entender, y dice cuántos ha apartado.                            |

Las reglas del «al día» (las mira `alDiaValido` y `contradicciones`, en
`core/src/local/foreign.ts`):

1. **Solo vale si el `CORE_PROTOCOL` guardado es el de ahora**: si la app se ha actualizado desde
   que se confirmó, no vale (hay que volver a comprobarlo).
2. **Hacen falta dos lecturas**: la primera guarda un **candidato**
   (`{ version, proto, coreProto, serverAt }`) y la segunda, con la **misma `version`** y el **mismo
   `proto`** y una `serverAt` **al menos 1 hora mayor** (3 600 000 ms), confirma. Con una sola
   lectura **no** se confirma nada.
3. **Una lectura distinta** (otra `version` u otro `proto`) **borra** el candidato: se empieza de
   nuevo. Y `clearUpToDate` (una versión mayor publicada) borra **también** el candidato.
4. **La hora es la del servidor** (la cabecera `Date` de la respuesta del `version.json`):
   **ningún** plazo de esta regla depende del reloj del dispositivo (que puede estar muy mal: hay
   ordenadores con la pila de la BIOS gastada que arrancan en el año 2000).
5. **Una contradicción lo anula**: `contradicciones(store)` da `true` si algún dispositivo guardado
   tiene un `proto` mayor que el de esta versión, si algún libro tiene un `book_requires` con un
   `proto` mayor, o si la hora del servidor va hacia atrás (un `serverAt` menor que el de la lectura
   anterior: entonces se borran **el candidato y la confirmación**).
6. **Sin conexión**, con un error o con un `version.json` que **no** se entiende, **no** se confirma
   nada (y no se borra lo que ya estaba confirmado).
7. Si el `version.json` dice que hay una **versión mayor** (la `version` **o** el `proto`), se borra
   la confirmación (ya no está al día).

Quien lo comprueba es la **app**: al abrir la sesión lee su `version.json` **sin caché** (con un
`?t=` al azar, porque el service worker **no** puede guardarlo en caché), saca la **hora del
servidor** de la **cabecera `Date`** y solo llama a `confirmUpToDate` si la `version` **y** el
`proto` **coinciden** con los de la app (si la publicada es más **vieja**, no hace nada: es una
caché o una publicación a medias).

### Los mensajes que no se entienden

`core/src/local/foreign.ts`

Los mensajes que este dispositivo **no entiende** (los de una versión más nueva) se guardan tal cual
en el almacén, para que al actualizar la app se vuelvan a leer. **No hay límite**: todo lo que no se
entiende se guarda siempre. Lo único que se **aparta** es lo que, **comprobado que la app está al
día**, sigue sin entenderse; lo demás puede ser de una versión más nueva (y apartarlo lo perdería
para siempre).

| Función                                             | Qué hace                                                                                                                               |
| --------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `recortaForeign(store, now?)`                       | Aparta lo que esta versión, al día, sigue sin entender (si hay un «al día» válido): sin él, no aparta nada.                            |
| `descartaLoQueNoEsDelFuturo(store, entiende, now?)` | **Aparta** (no borra) los mensajes guardados que esta versión, al día, sigue sin entender, y dice cuántos ha apartado.                 |
| `apartaLosQueNoEntiende(store, entiende, now?)`     | Aparta los mensajes guardados que esta versión, al día, sigue sin entender (los guarda en **apartados** y los quita de los guardados). |
| `borraLosApartadosViejos(store, serverAt)`          | Borra de verdad los apartados que tienen **90 días de servidor** (o más) y solo si el «al día» es **válido**.                          |
| `alDiaValido(confirmacion, now?)`                   | Si la confirmación de «al día» vale (su `CORE_PROTOCOL` es el de ahora: **no caduca**).                                                |

Quién los guarda:

- el **buzón** (`core/src/local/mailbox.ts`): lo que no se entiende **se guarda siempre** y **se
  confirma** (después de guardar). Si el **almacén falla**, no se confirma (se vuelve a intentarlo
  en la siguiente recogida).
- el **canal directo** (`core/src/local/sync.ts`): si guardar falla, el mensaje se queda en la
  **cola de reintentos** (se reintenta al siguiente mensaje o al cerrar el motor) y
  `compat.status().foreignSaveErrors` dice cuántos hay.

### Los apartados

Los **apartados** son lo que se descartó **sin borrarlo**: se pueden recuperar. **Descartar es
apartar**, no borrar.

- **Dónde se guardan**: en `core/src/local/store.ts`, con `saveSetAside`, `loadSetAside` y
  `removeSetAside`.
- **Cada apartado lleva su `setAsideAt`**: la **hora del servidor** de la lectura que lo apartó
  (nunca la del reloj del dispositivo, que puede estar muy mal).
- **Al arrancar una versión nueva** se **releen** (como los guardados): lo que ahora se entiende se
  procesa y **se quita de apartados**; lo que no se puede procesar **se queda**.
- **Borrar de verdad**: solo **después** de una confirmación (una lectura buena **en ese momento**)
  y si la hora del servidor de esa lectura es **90 días** (7 776 000 000 ms, la constante
  `NOVENTA_DIAS` de `core/src/local/foreign.ts`) mayor que su `setAsideAt`. **Nunca** con la hora
  del dispositivo.
- Van en la **copia de seguridad** (con la `v` del formato **sin** subir: el campo es **opcional**
  al leer, así que una copia sin apartados sigue valiendo).
- Los **eventos de un libro** y los **libros de un tipo desconocido** **no** se apartan ni se borran
  nunca.

### Los libros de ejemplo congelados

Los **libros congelados** son unos **libros de ejemplo** con el **estado que deben dar**, guardados
en el repositorio: cada versión publicada deja los suyos en su carpeta y **no toca** las de antes.

- **Dónde**: `core/tests/congelados/v0.1/` (y la carpeta de cada versión publicada).
- **Qué hay en cada carpeta**: el libro de la casa, el propio y el de pareja (`casa.json`, `me.json`
  y `pair.json`), el estado que tienen que dar (`*.esperado.json`) y su `LEEME.md`.
- **El test** (`core/tests/local_congelados_test.ts`) pliega cada libro de cada carpeta y lo compara
  con su estado esperado: **falla** si una versión nueva da otro estado.

**Cómo se congela una versión nueva** (al publicar):

1. Se copia la carpeta de la versión anterior a la nueva (`v0.1` → `v0.2`).
2. Se corre `make congelar` (que regenera la carpeta **de esta versión**: el script tiene apuntada
   la suya, la `VERSION` de `core/tests/congelar.ts`).
3. Se **revisa** el diff: si el estado ha cambiado, **algo se ha roto**: no se publica.
4. Los ficheros de las versiones anteriores **no se tocan nunca**.

`make congelar` corre `core/tests/congelar.ts`, que es **determinista** (el reloj, las personas y
los ids de los sucesos están escritos en el código): al correrlo dos veces los ficheros salen
**idénticos**.

## La sincronización y el acceso

La sincronización entre dispositivos y el acceso a la cuenta: los libros con clave (de casa, propios
y de pareja), los eventos de la casa y sus épocas, el canal directo, el buzón y los resúmenes, la
cuenta con su archivo de recuperación, el contacto de confianza y entrar en una casa.

### Los libros con clave

`core/src/local/books.ts`

Los tres libros: `house:<houseId>` (una clave aleatoria de 32 bytes, con **épocas**),
`me:<personId>` (derivada de la clave de persona con HKDF e `info` `"cdc-me-v1"`) y `pair:<a>:<b>`
(el secreto compartido X25519 + HKDF, `info` `"cdc-pair-v1"`).

Quién ve cada uno: el libro de la casa lo tienen los dispositivos de los miembros de la casa; el
**`me` es privado** (solo lo ven los dispositivos de su dueño) y el **`pair` lo ven las dos partes**
(y nadie más).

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

En local **no tienen sentido** cuatro funciones que tenía el cliente de la API:

- `members.add(houseId, userId)`: quien entra, entra con su **código de persona**
  (`members.addByPersonCode(houseId, code)`).
- `houses.quota(houseId, period?)`: la cuota del mes va en `client.quota`.
- `members.setSurplus(houseId, mode)`: el modo de excedente se pone con `client.members`.
- `houses.remove(houseId)`: en local la casa es un libro de sus miembros, y se queda en los
  dispositivos de los que están en ella.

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

En local **no tienen sentido** las funciones de los cargos que tenía el cliente de la API:

- `charges.generate(houseId, period)`: los cargos **se calculan** al plegar, nadie los genera.
- `charges.create(houseId, input)`: un cargo **suelto** solo lo crea una **compra**.
- `charges.update(houseId, chargeId, patch)`: cambiar un cargo.
- `charges.remove(houseId, chargeId)`: borrar un cargo.

Y en local `payments.create(houseId, input)` **no** tiene `reserveId`: el dinero de un pago sale del
bote entero. Tampoco `paidBy`: las deudas de la cuenta personal se calculan.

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
`debts.list/get/create/accept/reject/remove/repay/confirmRepayment/rejectRepayment`,
`account.summary()` y `account.myRejected()`.

### Lo que se recupera y lo que no

El libro **propio** (`me`) **solo estaba** en los dispositivos de su dueño: si los pierde todos,
**no se recupera** (ni sus contactos, ni sus deudas con ellos).

Las deudas con **otras personas** **sí** se recuperan: están en los libros de **pareja**, que
también tienen las otras personas.

Y lo que hay en **este** dispositivo se puede copiar entero: la copia de seguridad (abajo).

## La copia de seguridad

`core/src/local/backup.ts`

La copia de seguridad es **todo** lo que tiene el dispositivo, en un texto que **solo se abre con la
contraseña**. Es para **quien vive solo** en una casa: no tiene a nadie más con sus datos, así que
tiene que poder guardarlos en un sitio aparte.

No es lo mismo que el **archivo de recuperación** (`core/src/local/account.ts`): aquel lleva las
claves de la persona y una foto de las casas (para entrar en un dispositivo nuevo y que los demás le
manden lo que tienen); este lleva los **datos enteros**. Los dos usan la contraseña, pero son cosas
distintas y no se mezclan.

| Función                              | Qué hace                                                     |
| ------------------------------------ | ------------------------------------------------------------ |
| `exportBackup(password, deps)`       | La copia de este dispositivo, **cifrada con la contraseña**. |
| `importBackup(text, password, deps)` | Deja este dispositivo con **lo mismo** que había.            |
| `BACKUP_HEADER`                      | La cabecera legible del archivo de copia.                    |

La copia lleva: **todos los libros** del dispositivo (cada uno con sus **claves** de cada época y
sus **eventos**), la **identidad** (la persona y este dispositivo), los **estados de los
dispositivos** (lo que se sabe de cada uno), los **descartados** (los ids de los cambios que esta
persona ya ha descartado) y los **apartados** (los mensajes que se descartaron sin borrarlos: se
pueden recuperar).

Los **apartados** van en la copia (como los mensajes que no entendía) para que, al restaurarla en
otro dispositivo, **no se pierdan**. El campo es **opcional** al leer: una copia de una versión
anterior (sin apartados) **sigue valiendo** (se restaura con la lista vacía), así que la `v` del
formato **no** sube.

El archivo tiene una cabecera legible (la fecha y cuántos libros hay) y el bloque cifrado: **lo
único que va en claro es la cabecera**. El bloque va cifrado con la contraseña (como el archivo de
recuperación), con PBKDF2 y el sobre v1.

Importar una copia **no se aplica a medias**: primero se abre y se entiende **todo**, y solo
entonces se escribe en el almacén. Si la contraseña no es la misma, no se cambia nada.

Un dispositivo **sin cuenta** no puede hacer la copia (no hay persona que copiar), y un libro **sin
clave** (que solo tiene eventos) se copia con la época 0 y sin clave, para que sus eventos no se
pierdan.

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

### Los cambios propios que no han contado

Un cambio tuyo puede **no contar**: el reductor lo rechazó (alguien se adelantó, la casa cambió o la
regla no se cumplía). El cambio **se queda en el libro**, pero no cuenta: y quien lo hizo (esta
persona, en este dispositivo) tiene que enterarse, con el **código** del error de siempre.

| Función                              | Qué hace                                                              |
| ------------------------------------ | --------------------------------------------------------------------- |
| `client.history.myRejected(houseId)` | Los cambios **propios** de esa casa que **no han contado**.           |
| `client.account.myRejected()`        | Los cambios **propios** de la cuenta personal que **no han contado**. |
| `client.dismissRejected(eventId)`    | Marca uno como **visto**: la interfaz no lo vuelve a enseñar.         |

Cada uno sale con su `kind` (el tipo de suceso), su `code` (el del error de siempre) y el **mensaje
de siempre** (el del `ApiError`). El tipo `RejectedChange` es
`{ eventId, kind, code, message, at }`.

Los que la persona ya ha **descartado** **no salen**: y el descarte se guarda **solo en este
dispositivo** (nadie más se entera), igual que el de los duplicados.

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

Todas las funciones del cliente local, agrupadas como en la app. Cada una va **al libro** de la casa
(o al libro propio o al de pareja): no hay peticiones a ningún servidor, solo la escritura de un
suceso firmado y la lectura del libro plegado.

### Las casas

| Función                         | Qué hace                                                                       |
| ------------------------------- | ------------------------------------------------------------------------------ |
| `houses.list()`                 | Las casas de las que soy miembro.                                              |
| `houses.create(name)`           | Crea la casa; quien la crea queda `admin` y tesorero.                          |
| `houses.get(houseId)`           | La casa.                                                                       |
| `houses.update(houseId, patch)` | Cambia el nombre, el reparto, los porcentajes o el «cada uno ve solo lo suyo». |
| `houses.join(code)`             | Entra en una casa con el código de una invitación.                             |
| `houses.paymentPlans(houseId)`  | Los planes de pagos de la casa (los vigentes).                                 |

### Los miembros

| Función                                      | Qué hace                                                         |
| -------------------------------------------- | ---------------------------------------------------------------- |
| `members.list(houseId)`                      | Los miembros de la casa.                                         |
| `members.addByPersonCode(houseId, code)`     | Añade a alguien con su **código de persona**.                    |
| `members.update(houseId, userId, patch)`     | Cambia el rol, el cargo de tesorero o si participa.              |
| `members.remove(houseId, userId)`            | Quita a alguien de la casa (si es `admin`, la baja se programa). |
| `members.leave(houseId)`                     | Sale de la casa.                                                 |
| `members.cancelDemotion(houseId, userId)`    | Cancela la baja de `admin` pendiente.                            |
| `members.setSurplus(houseId, mode)`          | Cambia el modo de excedente de quien llama: `carry` o `refund`.  |
| `members.paymentPlan(houseId, userId)`       | El plan de pagos de una persona (null si no tiene).              |
| `members.setPaymentPlan(houseId, userId, …)` | Pone un plan de pagos a una persona (un admin).                  |
| `members.cancelPaymentPlan(houseId, userId)` | Cancela el plan de pagos de una persona (un admin).              |
| `members.setIncome(houseId, income)`         | Pone los ingresos de **quien llama** (cifrados).                 |
| `members.myIncome(houseId)`                  | Los ingresos de **quien llama**, descifrados.                    |

### Los gastos

| Función                                          | Qué hace                                               |
| ------------------------------------------------ | ------------------------------------------------------ |
| `expenses.list(houseId, filter?)`                | Los gastos de la casa. Filtros: `category` y `active`. |
| `expenses.get(houseId, expenseId)`               | Un gasto.                                              |
| `expenses.create(houseId, input)`                | Crea un gasto.                                         |
| `expenses.update(houseId, expenseId, patch)`     | Cambia un gasto.                                       |
| `expenses.remove(houseId, expenseId)`            | Borra un gasto.                                        |
| `expenses.setAllocations(houseId, expenseId, …)` | Cambia el reparto del gasto.                           |
| `expenses.accept(houseId, expenseId)`            | Aceptar ser responsable del gasto.                     |
| `expenses.reject(houseId, expenseId)`            | Rechazar ser responsable del gasto.                    |

### Las invitaciones con código

| Función                             | Qué hace                                               |
| ----------------------------------- | ------------------------------------------------------ |
| `invites.create(houseId, input?)`   | Crea una invitación. Aquí sale el código, y solo aquí. |
| `invites.list(houseId)`             | Las invitaciones vigentes de la casa.                  |
| `invites.revoke(houseId, inviteId)` | Revoca una invitación (no la borra).                   |

### Los cargos

| Función                                         | Qué hace                                                          |
| ----------------------------------------------- | ----------------------------------------------------------------- |
| `charges.list(houseId, filter?)`                | Los cargos de la casa. Filtros: `period`, `expenseId` y `status`. |
| `charges.get(houseId, chargeId)`                | Un cargo.                                                         |
| `charges.skip(houseId, chargeId, scope)`        | No pagar un cargo. `scope` es `this_month` o `cancel_recurring`.  |
| `charges.unskip(houseId, chargeId)`             | Volver a prever un cargo.                                         |
| `charges.postpone(houseId, chargeId, toPeriod)` | Aplazar el cargo a otro mes.                                      |
| `charges.unpostpone(houseId, chargeId)`         | Quitarle el aplazamiento al cargo.                                |

Los cargos **se calculan al plegar** el libro: no hay quien los genere, ni los cree, ni los borre.

### El bote, los pagos y las compras

| Función                                            | Qué hace                                                    |
| -------------------------------------------------- | ----------------------------------------------------------- |
| `contributions.create(houseId, input)`             | Registra una aportación al bote.                            |
| `contributions.list(houseId, filter?)`             | Las aportaciones de la casa. Filtros: `userId` y `status`.  |
| `contributions.get(houseId, contributionId)`       | Una aportación.                                             |
| `contributions.update(houseId, contributionId, …)` | Cambia el importe o la nota de una aportación.              |
| `contributions.remove(houseId, contributionId)`    | Borra una aportación.                                       |
| `contributions.confirm(houseId, contributionId)`   | Confirma una aportación (tesorero).                         |
| `contributions.reject(houseId, contributionId)`    | Rechaza una aportación (tesorero).                          |
| `payments.create(houseId, input)`                  | Registra un pago: lo que se pagó de verdad por unos cargos. |
| `payments.list(houseId, filter?)`                  | Los pagos de la casa. Filtros: `expenseId` y `status`.      |
| `payments.get(houseId, paymentId)`                 | Un pago.                                                    |
| `payments.remove(houseId, paymentId)`              | Borra un pago.                                              |
| `payments.confirm(houseId, paymentId)`             | Confirma un pago (tesorero).                                |
| `payments.reject(houseId, paymentId)`              | Rechaza un pago (tesorero).                                 |
| `purchases.create(houseId, input)`                 | Registra una compra: crea el cargo y su pago en un paso.    |

### Los saldos

| Función                                     | Qué hace                                              |
| ------------------------------------------- | ----------------------------------------------------- |
| `balances.house(houseId)`                   | El saldo de toda la casa y la caja del bote.          |
| `balances.person(houseId, userId)`          | El detalle del saldo de una persona.                  |
| `balances.expensesStatus(houseId, period?)` | El estado de los gastos de la casa. Filtro: `period`. |
| `balances.month(houseId, period)`           | El resumen de la casa en un mes.                      |

### El historial

| Función                               | Qué hace                                                        |
| ------------------------------------- | --------------------------------------------------------------- |
| `history.delivery(houseId, eventId)`  | Hasta dónde ha llegado un cambio (y si ya es definitivo).       |
| `history.similar(houseId, draft)`     | Los cambios parecidos al borrador (antes de guardar otro).      |
| `history.possibleDuplicates(houseId)` | Los grupos de cambios que se parecen (los posibles duplicados). |
| `history.myRejected(houseId)`         | Los cambios **propios** de esa casa que **no han contado**.     |

### Los dispositivos

| Función                  | Qué hace                                                     |
| ------------------------ | ------------------------------------------------------------ |
| `devices.mine()`         | Tus dispositivos: lo que tienen y lo que te falta (`ahead`). |
| `devices.house(houseId)` | Los dispositivos de las otras personas de la casa.           |

### La cuota, las correcciones, las devoluciones y las reservas

| Función                                          | Qué hace                                                 |
| ------------------------------------------------ | -------------------------------------------------------- |
| `quota.get(houseId, period?)`                    | Lo que le toca poner a cada persona este mes.            |
| `nameCorrections.list(houseId, filter?)`         | Las correcciones de nombre de la casa. Filtro: `status`. |
| `nameCorrections.approve(houseId, correctionId)` | Aprueba una corrección (otra persona de la casa).        |
| `nameCorrections.reject(houseId, correctionId)`  | Rechaza una corrección.                                  |
| `refunds.create(houseId, input)`                 | Registra una devolución (tesorero).                      |
| `refunds.list(houseId)`                          | Las devoluciones de la casa.                             |
| `reserves.list(houseId)`                         | Las reservas del bote.                                   |
| `reserves.create(houseId, input)`                | Crea una reserva.                                        |
| `reserves.update(houseId, reserveId, patch)`     | Cambia el nombre o el objetivo de una reserva.           |
| `reserves.remove(houseId, reserveId)`            | Borra una reserva (solo si está vacía).                  |
| `reserves.deposit(houseId, reserveId, input)`    | Apartar dinero del bote en una reserva.                  |
| `reserves.emergency(houseId, reserveId, input)`  | Sacar dinero de una reserva para una emergencia.         |

### La cuenta personal

| Función                                       | Qué hace                                                                     |
| --------------------------------------------- | ---------------------------------------------------------------------------- |
| `contacts.list()`                             | Los contactos de la cuenta personal (gente sin cuenta).                      |
| `contacts.create(name)`                       | Crea un contacto.                                                            |
| `contacts.rename(contactId, name)`            | Le cambia el nombre a un contacto.                                           |
| `contacts.remove(contactId)`                  | Borra un contacto.                                                           |
| `debts.list(filter?)`                         | Las deudas de la cuenta personal. Filtros: `status`, `contactId` y `userId`. |
| `debts.get(debtId)`                           | Una deuda.                                                                   |
| `debts.create(input)`                         | Apunta una deuda: con una persona o con un contacto.                         |
| `debts.accept(debtId)`                        | Acepta la deuda (la otra parte).                                             |
| `debts.reject(debtId)`                        | Rechaza la deuda (la otra parte).                                            |
| `debts.remove(debtId)`                        | Borra la deuda.                                                              |
| `debts.repay(debtId, input)`                  | Registra una devolución: lo que se va pagando de la deuda.                   |
| `debts.confirmRepayment(debtId, repaymentId)` | Confirma una devolución pendiente (el acreedor).                             |
| `debts.rejectRepayment(debtId, repaymentId)`  | Rechaza una devolución pendiente (el acreedor).                              |
| `account.summary()`                           | El resumen de la cuenta personal: lo que te deben y lo que debes.            |
| `account.myRejected()`                        | Los cambios **propios** de la cuenta personal que **no han contado**.        |

### Lo que se decide en el dispositivo

| Función                    | Qué hace                                                              |
| -------------------------- | --------------------------------------------------------------------- |
| `dismissDuplicate(ids)`    | Descarta un grupo de duplicados (se guarda solo en este dispositivo). |
| `dismissRejected(eventId)` | Marca un cambio rechazado como **visto** (solo en este dispositivo).  |
| `setName(name)`            | Cambia el nombre de la persona y lo **firma en todas sus casas**.     |

### Los errores

Un cambio que no vale **no se pierde**: se queda en el libro y sale con su `code`, que es el del
error de siempre (el del `ApiError` de `core/src/errors.ts`). El cliente local lanza ese mismo
`ApiError`, con su `code` y su mensaje, para que la interfaz no cambie al pasar a local.

## Cargos

Los cargos son lo que se debe cada mes en una casa: qué gasto los genera, cuánto es y qué parte le
toca a cada persona.

En local **no se generan**: se **calculan al plegar** el libro de la casa, uno por cada mes que
toca, con el id **`<expenseId>:<YYYY-MM>`** (determinista: todos los dispositivos hablan del mismo
cargo). Los cargos **sueltos** (los de una compra) tienen el id `suelto:<YYYY-MM>`. Y lo que un pago
les hace (pasar a `paid` con el importe real y el reparto congelado) también se calcula.

Cada cargo tiene un **estado**: `planned` (previsto), `paid` (pagado) o `skipped` (saltado). El
**mes efectivo** de un cargo es el mes al que está aplazado (`postponedTo`), o el suyo.

**Lo pagado no se deshace**: un cargo que ya cubre un pago no se puede cambiar ni borrar. Lo único
que se puede cambiar es el **nombre**, y para eso hace falta que otra persona de la casa lo apruebe.

Ver los cargos puede cualquiera de la casa. Lo que se puede hacer con ellos es **no pagarlos**
(`skip`), **volver a preverlos** (`unskip`), **aplazarlos** (`postpone`) y **quitarles el
aplazamiento** (`unpostpone`).

Y la lógica pura, que no toca la red (`core/src/charges.ts` y `core/src/plan.ts`):

| Función                              | Qué hace                                                    |
| ------------------------------------ | ----------------------------------------------------------- |
| `myShare(charge, userId)`            | Los céntimos que le tocan a esa persona en el cargo.        |
| `totalsByPeriod(charges)`            | Lo que se debe en cada periodo, del más nuevo al más viejo. |
| `monthTotals(charges)`               | Lo previsto, lo pagado y lo saltado de un mes.              |
| `surplusOf(plannedCents, paidCents)` | Lo que sobra de un variable (nunca negativo).               |

Los tipos de los cargos son `Charge`, `ChargeShare` y `ChargeInput`, y están en `core/src/types.ts`.

## Bote, pagos y compras

El bote es el dinero común de la casa: lo que cada persona aporta y lo que se paga de verdad por los
cargos. Las **aportaciones** son lo que cada persona echa en el bote, los **pagos de gastos** son lo
que se pagó de verdad por unos cargos, y las **compras** son las compras puntuales de la casa, que
crean su cargo y su pago en un paso.

Quien pone dinero en un pago es un **pagador**: una persona de la casa o el bote, que es el pagador
con `userId: null` (el dinero recogido de todos).

Ver las aportaciones y los pagos puede cualquiera de la casa; registrarlos es de cualquiera;
cambiarlos y borrarlos es de quien los registró; confirmarlos y rechazarlos es de un tesorero. Y lo
tuyo lo decide **otro** tesorero si hay más de uno.

Y la lógica pura, que no toca la red (`core/src/payments.ts`):

| Función                             | Qué hace                                                   |
| ----------------------------------- | ---------------------------------------------------------- |
| `payersTotal(payers)`               | Los céntimos que ponen los pagadores, sumados.             |
| `splitEvenly(amountCents, userIds)` | Reparte un importe a partes iguales entre varias personas. |
| `unpaidCharges(charges)`            | Los cargos que ningún pago cubre.                          |

Los tipos que salen son `PaymentStatus`, `Contribution`, `ContributionInput`, `Payer`,
`ExpensePayment`, `ExpensePaymentInput`, `Purchase` y `PurchaseInput`, y están en
`core/src/types.ts`.

## Cuenta personal

La cuenta personal es lo que una persona debe o le deben **por fuera de la casa**: lo que se debe
con otras personas y con los contactos.

Es **privada**: cada persona ve **la suya** y nadie más ve la de otra.

Un **contacto** es alguien **sin cuenta** («Mamá») que solo existe en la cuenta personal de quien lo
crea.

Una deuda **con otra persona** nace **pendiente de que la acepte**, y solo la otra parte puede
aceptarla o rechazarla. Una deuda **con un contacto** nace **abierta**: un contacto no puede
aceptarla.

Las **devoluciones** van por partes: si las registra el acreedor cuentan al momento, y si las
registra el deudor quedan **pendientes** hasta que el acreedor las confirme. Cuando lo que queda
llega a cero, la deuda queda **saldada**.

Y la lógica pura, que no toca la red (`core/src/debts.ts`):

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

Cada parte de cargo de una persona lleva su estado (`ShareStatus`): `paid`, `partial` o `pending`.

Y la lógica pura, que no toca la red (`core/src/balances.ts`):

| Función              | Qué hace                                         |
| -------------------- | ------------------------------------------------ |
| `balanceOf(persona)` | El saldo de una persona.                         |
| `pendingOf(persona)` | Lo que una persona tiene pendiente de confirmar. |

Los tipos que salen son `ShareStatus`, `PersonLine`, `Balance`, `ShareOut`, `PersonPayment`,
`PersonBalance`, `ChargeStatusOut`, `ExpenseStatusOut` y `Month`, y están en `core/src/types.ts`.

## Lo previsto y lo pagado

Lo que la casa ha decidido sobre cada cargo: lo que se paga, lo que no se paga, lo que se aplaza y
lo que se corrige.

**No pagar un cargo** (`skip`) lo deja saltado; `unskip` vuelve a preverlo. **Aplazarlo**
(`postpone`) lo pasa al mes siguiente; `unpostpone` lo devuelve a su mes. Un cargo pagado no se
mueve: lo pagado se congela.

La **corrección del nombre** la pide alguien y la aprueba **otra persona de la casa**: quien pidió
la corrección **no puede aprobarla**, sí puede rechazarla. Y lo que ya está pagado no se cambia:
solo el **nombre**.

La **cuota del mes** dice lo previsto, lo pagado, lo que tenía a favor y lo que le queda por poner a
cada persona. Un cargo **saltado** no cuenta: no es deuda de nadie.

El **modo de excedente** decide qué pasa con lo que sobra: con `carry` se compensa el mes siguiente
y con `refund` se devuelve del bote. Las **devoluciones** las registra el tesorero y **nacen
hechas**: no hay que confirmarlas.

Los **responsables de un gasto** son `all` (todos los que participan) o `chosen` (los elegidos).
Mientras no aceptan, **ya cuentan**: están en el reparto. Quien rechaza **sale del reparto.

El **plan de pagos** dice lo que alguien tiene que poner, repartido en plazos: lo pone un admin y lo
ven el admin o la propia persona. El plan **no cambia ninguna cuenta**: solo dice cuánto y para
cuándo.

Y la lógica pura, que no toca la red (`core/src/plan.ts`):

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

Los movimientos de una reserva son **de tres tipos**: `deposit` (apartar), `use` (pagar con ella) y
`emergency` (sacar para una emergencia).

**Apartar dinero no baja la caja del bote**: el dinero sigue en el bote, pero deja de estar
**libre** (`potFreeCents`).

Y la lógica pura, que no toca la red (`core/src/local/domain/reserve-totals.ts`):

| Función            | Qué hace                        |
| ------------------ | ------------------------------- |
| `reserveTotals(…)` | Las tres cifras de una reserva. |

Los tipos que salen son `Reserve` y `ReserveMovement`, y están en `core/src/types.ts`.

## Historial e invitaciones

Lo que ha pasado en la casa y los códigos con los que se entra en ella.

### El historial de la casa

El historial es el **libro**: sus **eventos válidos** (los que cuentan), del más nuevo al más
antiguo. Los textos son los mismos que da `describeEvent`, más los de la maquinaria local
(`member_joined`, `person_rekeyed`).

Lo ve cualquiera de la casa. En local **no hay páginas**: el historial es el libro entero (el
`history(houseId, deps)` de `core/src/local/history.ts`).

| Función                     | Qué hace                                                     |
| --------------------------- | ------------------------------------------------------------ |
| `history(houseId, deps)`    | Los sucesos válidos del libro, del más nuevo al más antiguo. |
| `describeHouseEvent(event)` | El texto corto de un suceso del historial.                   |
| `describeEvent(event)`      | El texto corto de un suceso (el del `core/src/events.ts`).   |

`describeEvent` da **un texto corto** por suceso: a quién, qué y con qué importe. El mes va dicho de
otra manera («diciembre de 2026») y los importes en euros.

Un suceso que **no cuenta** (el reductor lo rechazó) **no sale** del historial: va a
`client.history.myRejected(houseId)`, con su `code` y el mensaje de siempre.

### Las invitaciones con código

Las invitaciones con código son los códigos con los que se entra en una casa.

El código son **10 caracteres** y sale **una sola vez**: en la respuesta que lo crea. Se acepta **en
minúsculas** y **con espacios o guiones**. Las tres funciones de las invitaciones son **de los
admins** de la casa.

**Revocar no es borrar**: la invitación se queda con la hora de la revocación. Y un código
**gastado** ya no vale.

| Función                             | Qué hace                                               |
| ----------------------------------- | ------------------------------------------------------ |
| `invites.create(houseId, input?)`   | Crea una invitación. Aquí sale el código, y solo aquí. |
| `invites.list(houseId)`             | Las invitaciones vigentes de la casa.                  |
| `invites.revoke(houseId, inviteId)` | Revoca una invitación (no la borra).                   |
| `houses.join(code)`                 | Entra en una casa con el código de una invitación.     |

Y el código, antes de mandarlo (`core/src/invites.ts`):

| Función                     | Qué hace                                                                 |
| --------------------------- | ------------------------------------------------------------------------ |
| `normalizeInviteCode(code)` | Limpia el código de invitación: sin espacios ni guiones y en mayúsculas. |

Un código que no vale sale como cadena vacía. Y su alfabeto no tiene `0`, `O`, `1`, `I` ni `L`, que
se confunden con otros.

Los tipos que salen son `HouseEventKind`, `HouseEvent`, `HouseInvite` y `HouseInviteCreated`, y
están en `core/src/types.ts`.

## Los tipos

Los tipos que devuelve el cliente local están en `core/src/types.ts`: `House`, `Member`,
`HouseShare`, `PendingDemotion`, `MemberIncome`, `Expense`, `ExpenseSeason`, `ExpenseSplit`,
`Allocation`, `Charge`, `ChargeShare`, `ChargeInput`, `Contribution`, `ContributionInput`,
`ExpensePayment`, `ExpensePaymentInput`, `Purchase`, `PurchaseInput`, `Debt`, `DebtInput`,
`Repayment`, `Contact`, `Party`, `Account`, `AccountParty`, `PaidBy`, `Balance`, `ShareOut`,
`PersonLine`, `PersonPayment`, `PersonBalance`, `ChargeStatusOut`, `ExpenseStatusOut`, `Month`,
`Quota`, `QuotaPersonLine`, `Refund`, `Reserve`, `ReserveMovement`, `NameCorrection`,
`Responsibility`, `PaymentPlan`, `PaymentPlanInstallment`, `HouseEvent`, `HouseEventKind`,
`HouseEventActor`, `HouseInvite` y `HouseInviteCreated`.

Y los del núcleo local, en sus propios ficheros: el `RejectedChange` (un cambio propio que no ha
contado) en `core/src/local/client.ts`, el `Event` (un suceso firmado) y el `Book` (el registro de
sucesos) en `core/src/local/events.ts` y `core/src/local/book.ts`, y el `Store` (el almacén del
dispositivo) en `core/src/local/store.ts`.

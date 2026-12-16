# Diseño · CuentasDeCasa en local (épicas L1–L7)

Lo decide el principal (09/12/2026). Las épicas L1–L7 lo siguen; si algo de aquí no cuadra o falta,
va a las notas de la épica (`tasks/Lx-notas.md`), **no se improvisa**.

## La decisión

- La app **vive en los dispositivos**. Los datos de cada casa están en los dispositivos de sus
  miembros y se sincronizan entre ellos. El servidor de Deno (`../Server`) **nunca se ha desplegado**: al acabar L7 deja de usarse y se archiva.
- El único servidor es **popdata-server** (repositorio `WebRTC-PopData-Server`, al lado de
  `CuentasDeCasa`: `../../WebRTC-PopData-Server` desde `WebApp`). Su protocolo está en su
  `PROTOCOL.md` y es el **contrato**, letra por letra. Hace dos cosas:
  - **señalización** WebRTC entre dispositivos conectados;
  - **buzón**: guarda **cifrado** lo que un dispositivo deja para otro que no está conectado, hasta que
    lo descargan todos o pasan 7 días.
  El servidor **no sabe nada** de casas, gastos ni nombres: solo ve UUIDs y bytes cifrados.
- **De golpe**: no hay convivencia con el servidor de Deno. **Se empieza de cero**: no se importan los
  datos de la beta.
- **Una clave por persona**: la identidad de una persona es la misma en todos sus dispositivos (va en
  el archivo de recuperación).

## Las piezas

### Identidad

- **Persona**: `personId` (UUID v4) y dos claves: **Ed25519** (firma) y **X25519** (para cifrar a esa
  persona). Las privadas no salen del dispositivo salvo en el archivo de recuperación (cifrado).
- **En popdata, el id es el `personId`** y la clave, la de persona: **todos los dispositivos de una
  persona entran con el mismo id**, cada uno con su **`deviceId`** (un UUID que crea al instalarse y
  guarda), que manda en el `hello` (campo `device`). popdata entrega cada popdata a **todos los
  dispositivos** del destinatario y no la borra hasta que la han confirmado todos (o caduca). Ver su
  `PROTOCOL.md`, «Varios dispositivos».
- Por eso **se manda a personas, no a dispositivos**: nadie tiene que saber cuántos dispositivos tiene
  otro. Para que lo vean sus otros dispositivos, cada dispositivo manda también **a su propio
  `personId`** (popdata no se lo devuelve a él).
- Solo el primer dispositivo de una persona necesita invitación; los demás entran con su clave.
- **El `userId` de la API sigue existiendo y es el `personId`.**

### Libros (registros de eventos)

Todo cambio es un **evento firmado** que se añade a un **libro**. El estado se calcula **plegando** los
eventos en orden. Hay tres tipos de libro, con la misma maquinaria:

| libro | quién lo tiene | clave |
|---|---|---|
| `house:<houseId>` | los dispositivos de los miembros | **clave de casa** aleatoria (32 bytes), con **épocas** |
| `me:<personId>` | los dispositivos de la persona | derivada de su clave de persona (HKDF, `info` `"cdc-me-v1"`) |
| `pair:<a>:<b>` | los dispositivos de dos personas (`a` < `b`) | X25519(a, b) + HKDF (`info` `"cdc-pair-v1"`) |

Un **evento**:

```
{ v: 1, id: <uuid>, book: "house:…", author: <personId>, device: <deviceId>, seq: <n>, lamport: <n>,
  at: <ms desde 1970, reloj del autor>, kind: "...", data: {...}, sig: <base64> }
```

- `device`: el `deviceId` que lo crea (firmado). `seq`: 1, 2, 3… **por autor, dispositivo y libro** (sin
  huecos): así dos dispositivos de la misma persona sin conexión no chocan nunca (lo encontró la prueba
  de L4.10). Un evento es el mismo si coinciden `(author, device, seq)`; las versiones van por
  `"<author>/<device>"` y dan el último `seq` sin huecos; quien no sale en unas versiones cuenta como 0.
  `lamport`: uno más que el mayor que ha visto el
  autor en ese libro.
- `sig`: Ed25519 de la persona sobre el **JSON canónico** (claves ordenadas, sin espacios) del evento
  sin `sig`.
- **Orden**: `(lamport, author, id)`. Todos los dispositivos ordenan igual y llegan al mismo estado.
- **Validación al plegar**: cada evento se comprueba con las **reglas del servidor de Deno** con el
  estado de ese momento (quién puede qué, importes, estados). Un evento que no vale **se queda en el
  libro, pero no cuenta** (se apunta por qué, para depurar). Así, aunque dos dispositivos hagan a la
  vez cosas incompatibles, todos acaban igual.
- Un evento que llega tarde (con `lamport` menor) obliga a replegar desde el principio. Para las
  casas pequeñas sobra; si hace falta, instantáneas más adelante, no ahora.
- **Lo que dependía del reloj del servidor** se decide con el `at` del evento y con un `now` que se
  pasa al consultar (p. ej. las bajas de admin a 24 h). Lo que el servidor generaba solo (los cargos de
  cada mes) se **calcula al plegar**, con **ids deterministas** (`<expenseId>:<YYYY-MM>`), para que
  todos los dispositivos hablen del mismo cargo.
- **El historial de la casa** sale del libro: son sus eventos válidos.

### Cifrado

- Librerías permitidas (**y solo estas**, versiones fijadas en `deno.json`): `npm:@noble/ciphers`,
  `npm:@noble/curves` y `npm:@noble/hashes`. Para la contraseña, **PBKDF2-SHA256** de WebCrypto con
  600 000 iteraciones.
- **Sobre** (el formato que exige popdata): `[0x01][nonce 24][texto cifrado + etiqueta 16]` con
  **XChaCha20-Poly1305**.
- Un **paquete** es un sobre con `{ book, epoch, events: [...] }` en JSON dentro, cifrado con la clave
  del libro, y con AAD `"cdc-v1|<book>|<epoch>"`. Quien lo recibe **prueba sus claves** (la más nueva
  primero) hasta que una lo abre.
- **Caja sellada** (para mandar una clave a una persona): X25519 efímera + HKDF + el mismo sobre.
- **Épocas de la clave de casa**: al **salir o echar** a alguien, el primer dispositivo de un admin que
  lo pliega crea la época siguiente con un evento `key_rotated` que lleva la clave nueva **sellada para
  cada miembro que queda**. Además, la clave se rota **cada 30 días** (la primera vez que un admin
  pliega y le toca). Quien se va no puede leer nada desde su salida.

### Sincronización

- **Directa** (los dos conectados): por un canal (`PeerChannel`: mandar y recibir mensajes). Al abrirse,
  cada lado dice lo que tiene (por libro, el último `seq` de cada autor) y el otro le manda lo que le
  falta. En el navegador el canal será un `RTCDataChannel` con la señalización de popdata (se hace con la
  interfaz, más adelante); **en los tests es un canal en memoria**.
- **Por el buzón**: al crear eventos, el dispositivo deja **un paquete** para **todos los miembros** del
  libro, **él incluido** (sus otros dispositivos), con `put` (máximo 50 destinatarios y 1 MiB por
  popdata: si hace falta, varios). Al conectarse, cada dispositivo hace `fetch`, abre lo suyo, lo
  guarda y **después** hace `ack`.
- Un miembro nuevo recibe **el libro entero** (en varios paquetes si no cabe).
- **Mandar otra vez no hace daño**: un evento que ya se tiene (mismo autor, dispositivo y `seq`) se descarta sin
  más, venga por donde venga. Así **todo se puede reenviar** cuando haga falta, y la sincronización
  no depende de que el buzón no pierda nada.
- **Resúmenes** (para que no falle nunca, aunque un dispositivo pase más de 7 días apagado o caduque
  algo): al conectarse, y después **una vez al día**, cada dispositivo manda por cada libro un
  **resumen** (sus `versions()`, en un paquete pequeño) a los miembros del libro y a sí mismo. Quien lo
  recibe y tiene algo que al otro le falta, se lo manda; quien ve que le falta algo, pide un resumen.
  Por el canal directo es lo mismo, al abrirse.
- **En la misma red**: WebRTC ya va **directo por la red local** cuando los dos dispositivos están en la
  misma wifi (el servidor solo pasa los mensajes cortos para conectar; los datos no salen de casa).
  **Sin internet**, conectar escaneando un QR (la oferta y la respuesta de WebRTC en el QR, sin
  servidor) queda para la interfaz, más adelante.
- **Almacén**: una interfaz (`Store`) con eventos por libro, claves, identidad. En los tests, en
  memoria. El de IndexedDB es de la interfaz (más adelante); la interfaz lo tiene que permitir.

### Cuentas y acceso

- **Crear la cuenta**: nombre, ingresos (como ahora), contraseña dos veces y la **invitación** de
  popdata (la da el bot de Telegram de popdata; la app la recibe en el enlace). Se crean las claves de
  persona y de dispositivo, y el dispositivo se registra en popdata con la invitación.
- **La contraseña** cifra en el dispositivo la clave de persona (PBKDF2 + sobre) y cifra el **archivo de
  recuperación**. No viaja a ningún sitio. **Entrar** en este dispositivo = desbloquear con la
  contraseña.
- **Archivo de recuperación** (`cuentasdecasa-recuperacion-<nombre>.txt`): texto con una cabecera
  legible y un bloque cifrado con la contraseña que lleva: claves de persona y una **foto** de sus casas
  (ids, nombres y `personId`s de los miembros) del momento de descargarlo. No lleva invitación: los
  dispositivos de una persona ya registrada entran sin ella. La app avisa cuando la foto se
  ha quedado vieja (ha entrado o salido de alguna casa desde la descarga).
- **Entrar en otro dispositivo**: el archivo y su contraseña. El dispositivo nuevo entra en popdata con
  el `personId` y un `deviceId` nuevo, recibe lo que haya en el buzón de los últimos 7 días y manda
  **resúmenes vacíos** («no tengo nada») a sí mismo (sus otros dispositivos) y a la gente de sus casas
  (de la foto). **El primero que los recibe** le manda su libro `me` y las claves y los libros de sus
  casas.
- **Cambiar la contraseña**: vuelve a cifrar la clave en el dispositivo y pide descargar el archivo
  nuevo. El archivo viejo **sigue abriéndose con la contraseña vieja** (no se puede anular un archivo):
  la app lo dice.
- **Contacto de confianza** (quien lo ha perdido todo): crea una cuenta nueva y pasa su **código de
  persona** a su contacto de confianza; este firma `person_rekeyed` (el `personId` de siempre con las
  claves nuevas) en **las casas que comparten**. En las demás casas lo puede firmar **un admin**. El
  libro `me` de lo perdido no se recupera (solo estaba en sus dispositivos); las deudas con personas sí,
  porque están en los libros `pair`, que también tiene la otra persona.
- **Código de persona**: `personId` y claves públicas, en base64url (para copiar o en QR).
  Es lo que sustituye al «id» que se pasaba para entrar en una casa.

### Entrar en una casa

- **Con el código de persona** (flujos 6 y 7): un admin lo pega, se añade al miembro
  (`member_added`) y se le manda la clave de casa sellada y el libro.
- **Con un código de invitación** (flujo 17): el admin crea la invitación (`invite_created` con el
  **hash** de un secreto, caducidad y usos); el código lleva `houseId`, el `personId` del admin y el
  secreto. Quien entra manda al admin, por el buzón y cifrado con una clave sacada del secreto, su código
  de persona; **el primer dispositivo del admin que lo lee** (le llega a todos) lo comprueba, añade al miembro
  (`member_joined`) y le manda la clave y el libro. Mientras, quien entra ve que está esperando.

### Los nombres

- **Cada persona firma su propio nombre en cada casa** con `member_profile { name }` (autor: ella misma;
  1 a 60 caracteres; cuenta el último en el orden). El código de persona no lleva el nombre.
- El `LocalClient` lo firma **al crear la casa**, **al llegarle el libro de una casa** donde su nombre no
  es el de su cuenta y **al cambiar su nombre** (en todas sus casas).
- Los textos con `{persona}` usan el nombre **actual** de la persona en la casa; si aún no ha llegado,
  **«Alguien»**. Lo hace L5.16 (decisión del principal, 11/12/2026).

## Coherencia: por qué no se rompe con muchas personas a la vez

Lo decide el principal (10/12/2026), por la pregunta de la persona responsable: «si hay 7 personas
haciendo cambios, cuando se mezclen quizás haya problemas».

- **No se sincronizan bases de datos, se sincronizan eventos.** Nadie manda «así está la tabla»: cada
  dispositivo manda **lo que ha hecho** (eventos firmados, que no se cambian nunca). La base de datos
  de cada dispositivo (el `Store`, y más adelante IndexedDB o SQLite) guarda **el libro**, y el estado
  (miembros, gastos, saldos…) **sale de plegarlo**. El estado es una caché: si algo se estropea o se
  duda, se tira y se vuelve a plegar.
- **Mismo libro → mismo estado.** El orden de los eventos es `(lamport, author, id)`, el mismo en todos
  los dispositivos, y no depende de cuándo ni por dónde llegó cada uno. Con los mismos eventos, el
  plegado da exactamente lo mismo en todos.
- **Lo incompatible se decide igual en todos.** Si dos personas hacen a la vez algo que choca (las dos
  tesoreras confirman y rechazan la misma aportación; una paga un cargo que otra acaba de borrar), cuenta
  el que va **primero en el orden**, y el otro queda **rechazado** con su `code`: en todos los
  dispositivos el mismo. No hay «fusiones» a mano ni último-que-escribe-gana por reloj.
- **A quien le rechazan un cambio, se le dice.** Un cambio puede valer en su dispositivo al hacerlo y
  quedar rechazado al llegar lo de los demás. El núcleo da **los cambios propios que no han contado**,
  con su motivo, para que la interfaz lo avise (L7).
- **Lo repetido no cuenta dos veces y lo que falta se pide.** Cada evento es único (autor, dispositivo y `seq`): da
  igual que llegue por el buzón, por el canal directo o por un resumen, y cuántas veces. Los resúmenes
  hacen que, al final, todos tengan todo.
- **Guardar es todo o nada.** Lo que llega se guarda en una sola transacción (los eventos y lo pendiente
  de `ack`), y el `ack` va **después**. Si la app se cierra a medias, como mucho se recibe otra vez.
- **Se prueba**: L4.10 (y L7 con todo) prueba siete personas y diez dispositivos con cambios al azar,
  desconexiones y entregas desordenadas y repetidas, con semillas fijas.
- **Lo que no arregla esto**: si dos personas hacen dos cosas **compatibles** que no querían a la vez
  (las dos apuntan la misma compra), quedan las dos. Eso no es un fallo de sincronización: se ve en el
  historial y se borra una, como ahora.
- **El reloj**: las reglas que dependen del tiempo (las bajas de admin a 24 h) usan el `at` del
  dispositivo del autor. Un reloj muy desajustado puede adelantar o retrasar eso, pero **todos los
  dispositivos deciden igual**, porque usan el mismo `at`.

## Hasta dónde ha llegado cada cambio

Lo pide la persona responsable (10/12/2026). Si en el PC no ves un cambio que hiciste en el móvil,
crees que ha fallado y lo repites. Para que no pase:

- **Dos columnas por separado** en cada cambio propio:
  - **tus dispositivos**: si ya lo tienen todos los tuyos;
  - **la casa**: si ya lo tiene el resto de integrantes; una persona lo tiene si lo tiene al menos uno de
    sus dispositivos.
- Se sabe por **los resúmenes**, que ahora dicen de qué dispositivo vienen (`deviceId`, nombre, `at`) y
  se mandan también después de recibir o crear eventos, como mucho uno cada 30 s por libro.
- Cuentan los dispositivos **activos**: de alguien que es miembro y con señales en los últimos 60 días.
- **Tus otros dispositivos**: cada uno sabe cuándo supo por última vez de los otros y si tienen cambios
  que aquí aún no han llegado (`ahead`). La interfaz lo enseña arriba, con «Sincronizar ahora».
- **Definitivo**: cuando el resumen de todos los dispositivos activos lo cubre y este tiene todo lo que
  esos resúmenes dicen. Ya no puede llegar nada anterior de un dispositivo conocido, así que no cambia si
  cuenta o si está rechazado.
  - **Límite**: un dispositivo que nunca ha mandado un resumen no se conoce, así que no cuenta.
- **Repetir un cambio de estado no hace nada**: lo que ya estaba así se pliega como `noop`, no como
  rechazo.
- **Lo que suma** (gastos, aportaciones, pagos, compras): antes de guardar se avisa si hay uno parecido,
  y si dos parecidos acaban contando se marcan como **posible duplicado**. Nunca se borra nada solo.
- Lo hace L4.11. La interfaz va en L7.

## Las épicas

| épica | qué |
|---|---|
| **L1** | Base: identidad, cifrado, eventos y libros, almacén en memoria, cliente de popdata (contra el servidor de verdad en Docker) |
| **L2** | Sincronización y acceso: libros `house`/`me`/`pair`, claves y épocas, sincronizar directo y por el buzón, dispositivos, cuenta, archivo, otro dispositivo, contacto de confianza, entrar en una casa |
| **L3** | Casas, miembros y gastos en local (lo de W3, W4, invitaciones a una casa, historial y `describeEvent`) |
| **L4** | El dinero de la casa: cargos, aportaciones, pagos, compras y saldos (N6 y N8) |
| **L5** | Lo previsto y lo pagado, cuota, devoluciones, responsables, reservas (N10), plan de pagos y temporadas (E15 del servidor) |
| **L6** | La cuenta personal: contactos, deudas y devoluciones (N7), con las deudas entre personas en libros `pair` |
| **L7** | Cierre: fuera el cliente HTTP y el servidor de Deno de la WebApp, escenario de punta a punta con tres dispositivos, README y ESTADO |

## Reglas comunes de las épicas L

- **La API del núcleo no cambia de forma** donde no hace falta: los mismos módulos, nombres de funciones,
  tipos de `core/src/types.ts` y **códigos de error** (`ApiError` con su `code`), para que el prototipo
  y la interfaz futura sigan valiendo. Lo que cambia (cuenta, acceso, entrar en una casa) lo dice cada
  épica.
- **Las reglas de negocio** son las del servidor de Deno: su `README.md` (las «reglas» numeradas y cada
  sección), sus esquemas en `src/modules/**`, su lógica pura en `src/domain/**` (se puede **portar**
  casi tal cual) y sus tests en `tests/**` (los escenarios se convierten en tests del núcleo). Si el
  servidor y esto se contradicen, manda este documento; si no está claro, a las notas.
- **Los tests**: los de lógica y los de varios dispositivos, **en memoria** (sin red) y deterministas
  (reloj y aleatorio inyectables). Los del cliente de popdata y uno de punta a punta por épica, **contra
  popdata-server de verdad** en Docker (lo monta L1).
- Sin DOM. Sin más dependencias que las tres de `@noble`.
- Los textos que enseña la app los da el principal en cada épica; si falta uno, a las notas.
- La **última** subtarea de cada épica pone al día `core/README.md` y `ESTADO.md`.

## Versiones

Cada versión publicada se queda instalada en algún móvil que no actualiza, y esa versión vieja va a
recibir datos de las nuevas. Por eso lo que permite crecer tiene que ir en la **primera** versión que
se publica: los **datos** no se rehacen, solo se añaden. Las reglas completas están en
[E-diseno.md](E-diseno.md), en «Crecer sin rehacer».

Las de los **datos** (las 1 a 8), resumidas:

1. **Los eventos no se cambian nunca**: para hacer algo nuevo, un **tipo de evento nuevo** o un
   **campo nuevo opcional**.
2. Un **campo que no se conoce se ignora**, no se rechaza.
3. Un **tipo de evento que no se conoce se guarda y no cuenta**: se marca «de una versión más
   nueva». Si es **crítico** (cambia dinero, saldos, miembros o permisos), la versión nueva marca
   antes el libro con `book_requires`.
4. Un **libro de un tipo que no se conoce** se guarda sin plegar: al actualizar, aparece.
5. Un **mensaje del buzón que no se entiende** se guarda tal cual y se confirma: al actualizar, se
   vuelve a leer.
5b. **Solo se descarta algo que no se entiende cuando se ha comprobado que la app está al día y, aun
   así, no lo entiende.** Mientras no se sepa, no se borra nada: sin conexión no se sabe, y los
   límites (1.000 mensajes, 20 MiB) no borran lo antiguo si no se sabe que la app está al día. Pasado
   el límite, el buzón deja los mensajes nuevos en la popdata, sin confirmarlos, y la app pide
   actualizar. Los eventos de un libro no se descartan nunca. Si guardar falla, el mensaje no se da
   por recibido: se reintenta, no se pierde.
6. Las **reglas de un tipo de evento no cambian** una vez publicado. La **única excepción** es
   arreglar un error en las cuentas: esa versión sube `CORE_PROTOCOL` marcada **de cuentas** y es una
   **actualización necesaria**.
7. **Cada dispositivo dice su versión** en sus resúmenes.
8. **Libros de ejemplo congelados**: cada versión publicada deja unos libros de ejemplo con el
   estado que deben dar, y toda versión nueva los tiene que plegar igual.

Dónde está puesto en el código:

- El **registro** de los tipos de suceso que conoce cada versión y el `CORE_PROTOCOL`:
  `core/src/local/registry.ts`.
- El `book_requires` (el suceso que pide una versión más nueva): en ese mismo módulo, y lo firma el
  **núcleo** (`core/src/local/client.ts`), nunca la persona.
- El «al día» (`saveUpToDate` / `loadUpToDate` / `clearUpToDate`) y el contador de descartados: en
  `core/src/local/store.ts`.
- El descarte de lo que se sabe que no es del futuro (`descartaLoQueNoEsDelFuturo`) y el recorte que
  no borra (`recortaForeign`): en `core/src/local/foreign.ts`.
- La confirmación desde el cliente (`confirmUpToDate` / `clearUpToDate`) y el estado
  (`compat.status()`): en `core/src/local/client.ts`.

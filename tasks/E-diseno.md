# Diseño · Más allá de la casa: Mis gastos, grupos y planes, comunidades y la comunidad de vecinos

Lo propone el principal (14/12/2026), a partir de lo que pide la persona responsable. **Es un
borrador para decidir**: las decisiones abiertas están al final. Hasta que se cierren, ninguna épica
sale de aquí.

**Lee antes `tasks/L-diseno.md`.** Todo lo de aquí usa su maquinaria sin cambiarla:

- identidad;
- eventos firmados en libros;
- plegado con orden `(lamport, author, id)`;
- claves con épocas;
- paquetes cifrados;
- sincronización por WebRTC, con el buzón de popdata cuando no hay conexión directa;
- resúmenes;
- «hasta dónde ha llegado cada cambio».

**No hay servidor de lógica.** popdata sigue sin saber nada: solo ve UUIDs y bytes cifrados.

## La idea en una frase

**Un libro es un espacio con su gente.** La casa es un tipo de espacio y aquí se añaden tres más.

**Quién ve qué lo decide quién tiene la clave del libro**, no una regla. Por eso, cuando algo solo
lo deben ver algunos, va en **otro libro** con menos gente.

| espacio | libro | quién lo tiene | para qué |
|---|---|---|---|
| Mi cuenta (ya existe) | `me:<personId>` | los dispositivos de la persona | contactos, nombres de tickets… y ahora **Mis gastos** y **grupos** |
| Deudas entre dos (ya existe) | `pair:<a>:<b>` | las dos personas | deudas y devoluciones |
| Casa (ya existe) | `house:<id>` | sus miembros | el día a día compartido |
| **Plan** (nuevo) | `plan:<id>` | sus participantes con la app | una acampada, una cena: gastos repartidos entre quien va |
| **Comunidad** (nuevo) | `community:<id>` | sus miembros con la app | AMPA, peña, equipo, familia, vecinos…: cuotas, bote, actividades, avisos |
| **Unidad** (nuevo) | `unit:<communityId>:<unitId>` | la gente de esa unidad y la junta | lo que paga una familia, un jugador o una vivienda |

## Crecer sin rehacer (las reglas que valen siempre)

Lo pide la persona responsable (14/12/2026): **preparar la lógica para crecer sin rehacer cada vez**.

**La idea clave.** Cada versión publicada se queda instalada en algún móvil que no actualiza. Esa
versión vieja va a recibir datos de las nuevas. Por eso, **lo que permite crecer tiene que ir en la
primera versión que se publica**: la épica **C1**, en la fase 1. Después, el código se puede
reorganizar cuanto haga falta; **los datos no**.

### Los datos: se diseñan una vez y no se rompen

1. **Los eventos no se cambian nunca.** Para hacer algo nuevo:
   - se añade un **tipo de evento nuevo**;
   - o un **campo nuevo opcional** en uno que ya existe.

   Nunca se cambia lo que significa un campo que ya existe.
2. **Un campo que no se conoce se ignora**, no se rechaza. Así un `expense_created` con
   `category` o `photos` sigue valiendo en una versión que no sabe qué son.
3. **Un tipo de evento que no se conoce se guarda y no cuenta.** Se marca **«de una versión más
   nueva»**: no es un rechazo. Al actualizar, se vuelve a plegar y cuenta.
   - **Si es crítico** (cambia dinero, saldos, miembros o permisos), la versión nueva marca antes el
     libro con `book_requires`.
   - La versión vieja enseña el libro **como estaba** hasta ahí, no deja cambiar nada y pide
     **actualizar la app**. Así nunca enseña un saldo falso, y la persona tiene un motivo para
     actualizar. Ver C1, punto 1b.
4. **Un libro de un tipo que no se conoce** (`plan:…` en una versión que no tiene planes) se guarda
   sin plegar. Al actualizar, aparece.
5. **Un mensaje del buzón que no se entiende se guarda tal cual** y se confirma. Al actualizar, se
   vuelve a leer. Hoy se descarta, y eso perdería datos del futuro.
5b. **Solo se descarta algo que no se entiende cuando se ha comprobado que la app está al día y,
   aun así, no lo entiende** (decisión del 16/12/2026). Mientras no se sepa, no se borra nada:
   - **sin conexión** o sin haber podido leer `version.json`, no se sabe si está al día, y nada se
     borra;
   - lo que se descarta es lo que **la última versión no sabe leer** porque no es de la app (algo
     que alguien se ha inventado o manipulado): eso sí se borra;
   - **no hay límite** de lo que se guarda (decisión del 16/12/2026, C3): nada se borra por ocupar
     mucho. La app avisa: «Tienes N cambios por ver» y pide actualizar;
   - **los eventos de un libro** no se descartan nunca, aunque no se entiendan: son la historia
     firmada de otra persona. Tampoco los libros de un tipo desconocido;
   - **si guardar falla**, el mensaje no se da por recibido: se reintenta, no se pierde. Ver C2 y C3.
   - **ante la duda, no está al día** (C5): `version.json` se lee sin caché, tiene que coincidir con
     la app, dos lecturas separadas una hora, y cualquier contradicción (otro dispositivo o un libro
     con un protocolo más nuevo, el reloj hacia atrás) lo anula;
   - **la hora del dispositivo puede estar mal** (pila de la BIOS, cambios a mano): ningún plazo
     que borre o que cambie cuentas, miembros o permisos depende de ella; se usa la hora del
     servidor, y ante la duda se espera más (C5 y C6);
   - **descartar es apartar** (C5): lo descartado se guarda aparte, va en la copia de seguridad, se
     relee al actualizar y solo se borra a los 90 días y con la app al día.
6. **Las reglas de un tipo de evento no cambian** una vez publicado.
   - Si hace falta otra regla, va con **un campo o un tipo nuevo**, y solo afecta a lo nuevo.
   - Si no, dos versiones plegarían distinto el mismo libro, y la gente vería cosas diferentes.
   - **La única excepción es arreglar un error en las cuentas.** Esa versión sube `CORE_PROTOCOL`
     marcada **de cuentas**, y es una **actualización necesaria**:
     - marca los libros con `book_requires { reason: "accounts" }`;
     - su `version.json` lleva `required: true`;
     - las versiones viejas no dejan seguir hasta actualizar (C1, punto 1b).
7. **Cada dispositivo dice su versión** en sus resúmenes. Así la app sabe, por ejemplo, que «Bea
   tiene una versión antigua: puede no ver lo último».
8. **Libros de ejemplo congelados.** Cada versión publicada deja en el repositorio unos libros de
   ejemplo con el estado que deben dar. **Toda versión nueva los tiene que plegar igual**, y si no,
   los tests fallan. Es la prueba de que no se ha roto nada de lo publicado.

### El código: piezas que se enchufan

9. **Un espacio es un tipo registrado.** Cada tipo dice:
   - su prefijo de libro;
   - quién tiene la clave;
   - sus roles y permisos;
   - qué **módulos** lleva.

   Añadir un espacio = registrar uno nuevo, **sin tocar** la maquinaria (libros, cifrado,
   sincronización, almacén, copia de seguridad).
10. **Un módulo es una pieza con todo lo suyo**:
    - sus tipos de evento;
    - sus reglas, con sus `code`;
    - su plegado;
    - su parte del cliente;
    - cómo se describe en el historial (`describeEvent`);
    - sus textos.

    Los módulos que comparten espacios (gastos, bote, fotos, votaciones) se escriben **una vez** y
    se enchufan en cada tipo de espacio que los lleve.
11. **El dinero, con las mismas piezas siempre**:
    - `split` para repartir;
    - cargos con id determinista;
    - pagos que confirma otra persona;
    - saldos y pagos mínimos.

    Un espacio nuevo no inventa su propia forma de contar.
12. **La app, igual**. Cada tipo de espacio registra:
    - sus pestañas;
    - sus pantallas;
    - lo que sale en el «+»;
    - sus textos (con prefijo propio en `es.ts`, `ca.ts` y `en.ts`).

    El selector, la navegación y los componentes son los mismos para todos.

13. **Ningún ajuste visual rompe la app** (lo pide la persona responsable, 14/12/2026). Los ajustes
    de accesibilidad (tamaño de letra de cada parte, contraste, menos movimiento) **solo cambian
    variables CSS** (tokens y escalas, desde UIX).
    - Todo `font-size` sale de un token.
    - Nada con texto tiene alto fijo.
    - El e2e de estrés (200 %, escalas a 1,5, 320 px, claro y oscuro) pasa en **cada pantalla
      nueva**.

14. **La app es usable siempre** (lo pide la persona responsable, 14/12/2026). Nunca puede haber:
    - una pantalla a la que no se llega;
    - un texto que no se termina de leer;
    - un botón tapado;
    - un callejón sin salida;
    - una pantalla en blanco.

    Lo vigilan la red de seguridad de cada pantalla y **el e2e de alcance**, que llega a todo solo
    pulsando, también con letra grande y en pantallas pequeñas. Una pantalla nueva sin recorrido
    hace fallar el test. Un ajuste visual futuro tendrá además un **«Restablecer ajustes»** que
    siempre se alcanza, aunque el ajuste lo haya estropeado todo.

### Cada módulo nuevo, con esta lista

1. Sus tipos de evento y campos, que valen para siempre (reglas 1 a 6).
2. Sus reglas y `code`.
3. Plegado y tests.
4. Su parte del cliente.
5. Su descripción en el historial.
6. Sus libros de ejemplo congelados.
7. Su prototipo (con cdc-ux).
8. Su pantalla.
9. Sus textos en es, ca y en, y los e2e de estrés visual y de alcance pasando en sus pantallas.
10. **Revisar los textos legales** si guarda o envía algo nuevo.
11. Su e2e.

## 0. Lo común: una sola maquinaria para todos los espacios

Antes de los espacios nuevos, se **saca de la casa lo que no es de la casa**, sin cambiar la API de
la casa (regla de L: la API no cambia de forma donde no hace falta).

- **Gente y claves**:
  - quién es miembro, con su rol y su nombre (`member_profile`);
  - entrar con código de persona o con invitación;
  - salir o echar a alguien;
  - rotar la clave con épocas;
  - mandar el libro entero a quien entra.

  Hoy está en `house.ts`, `join.ts` e `invites.ts`; pasa a valer para cualquier libro compartido,
  con el tipo de libro como parámetro.
- **Dinero**:
  - `split` (`domain/split.ts`, resto mayor) para todo reparto;
  - los cargos calculados al plegar, con ids deterministas;
  - pagos que confirma otra persona;
  - saldos.

  Cada espacio usa lo que le toca.
- **Lo que puede hacer cada tipo de espacio** va en una tabla de capacidades. Por ejemplo: un plan
  no tiene bote, y una comunidad no tiene «cada uno ve solo lo suyo».

  Plegar un evento que el tipo no admite = **rechazado** con `code` `not_supported_here`. Así un error
  en la app no puede meter un bote en un plan.
- **Instantáneas locales** (las pide la comunidad: años de eventos y cientos de miembros):
  - Cada dispositivo guarda, por libro, el estado plegado hasta un evento.
  - Si llega un evento que va **después** en el orden, se pliega desde ahí. Si va antes, se vuelve a
    plegar desde la instantánea anterior a él (o desde el principio).
  - **No se comparten ni se firman**: son caché, y se pueden tirar en cualquier momento.
- **Destinatarios**: popdata deja 50 por `put`. Con más gente se hacen varios `put`, como ya dice
  L-diseno.

- **Fotos** (lo decide la persona responsable, 14/12/2026: **sí, en WebP y como mucho 1080p**):
  - **Para qué**:
    - el justificante de un gasto o de una compra (el ticket, la factura);
    - las incidencias;
    - la portada de un plan o de una comunidad.
  - **Cómo se preparan**, en el dispositivo antes de guardarlas:
    - Se reescalan para que quepan en 1920×1080 en su orientación: una foto vertical queda en
      1080×1920 como mucho. No se amplían nunca.
    - Se convierten a **WebP**, con calidad 0,8, que baja hasta que la foto ocupe **menos de 900 KB**.
      Así cada foto cabe en un popdata (1 MiB), contando el cifrado.
    - **Al volver a dibujarla se pierden los metadatos** (EXIF), y con ellos **la ubicación GPS** de
      la foto. Es a propósito: no se comparte dónde vive nadie.
    - Si el navegador no sabe hacer WebP (hay que comprobarlo en Safari), se usa JPEG con los mismos
      límites.
  - **Cómo viajan**:
    - La foto **no va dentro del evento**. El evento lleva una referencia:
      `photo_added { photoId, sha256, bytes, width, height, type, attachedTo }`.
    - La foto va aparte, como un **blob** cifrado con la clave del libro y con el AAD
      `"cdc-v1|<book>|<epoch>|photo|<photoId>"`. Viaja por WebRTC directo o, si no hay conexión, por el
      buzón: un popdata por foto.
    - Quien la recibe comprueba el `sha256`. Si no coincide, la descarta y la vuelve a pedir.
    - Los **resúmenes** dicen también qué fotos tiene cada dispositivo. A quien le falta una (por
      ejemplo, porque estuvo más de 7 días apagado) se la pide a otro que la tenga.
    - **Solo se descargan solas las fotos recientes** (los últimos 90 días). Las viejas se piden al
      abrirlas. Así un móvil nuevo no se baja años de fotos de la comunidad.
  - **Límites**:
    - como mucho 4 fotos por cosa (gasto, compra o incidencia);
    - borrar una foto (`photo_removed`) la quita de la vista y del almacén de cada dispositivo. Quien
      ya la vio pudo guardarla: la app no puede impedirlo, y lo dice.
  - **Validar un justificante y borrar su foto para liberar espacio** (lo decide la persona
    responsable, 14/12/2026). Un ticket o una factura, una vez comprobado que **lo apuntado coincide
    con la foto**, no necesita la foto.
    - **Validar**: `photo_validated { photoId, recordHash }`.
      - `recordHash` es el hash de lo apuntado del gasto o la compra en ese momento: importe, fecha,
        tienda o proveedor y productos.
      - Lo firma **la tesorería** del espacio. Si no hay tesorería: en una casa, un admin; en un plan,
        un organizador; en Mis gastos, la propia persona.
    - **Si después se cambia lo apuntado**, la validación deja de valer: su `recordHash` ya no
      coincide. La foto vuelve a «sin validar».
    - **Validada = borrable.** Validar no borra nada: marca la foto como **que se puede borrar**.
      **Cada persona decide** en sus dispositivos (lo pide la persona responsable, 14/12/2026).
      - **Conservarla**: no hace nada, y la foto sigue ahí.
      - **Borrarla**: «Borrar la foto (está validada)». La borra del almacén de **sus**
        dispositivos. No es un evento del libro compartido: no cambia nada a los demás.
      - **Borrar en cuanto esté validada**: un ajuste de la persona, «Borrar las fotos de los
        justificantes cuando estén validadas». Va en su libro `me` (`photo_prefs_set { autoPrune }`),
        así que vale en todos sus dispositivos. Se puede elegir para todo o por espacio («en el
        AMPA sí, en Mis gastos no»).
      - Lo que se borra en un dispositivo se apunta en su almacén local. Así no la vuelve a pedir en
        los resúmenes, y si le llega, la descarta.
      - **Las fotos sin validar no se pueden borrar así.** Solo se quitan con `photo_removed`, que es
        quitarla para todos, como ya se dijo.
    - **Para que no se pierda del todo**, los resúmenes dicen qué fotos tiene cada dispositivo, y la
      app lo enseña antes de borrar.
      - Si la tienen más personas: «La tienen 3 personas más».
      - Si es la última: «Eres la última persona que tiene esta foto: si la borras, no se podrá
        recuperar».
      - Con «Borrar en cuanto esté validada», **la última copia no se borra sola**: se queda hasta
        que alguien la borre a mano.
    - **Lo que queda en el libro** aunque nadie tenga ya la foto:
      - la referencia;
      - su `sha256`;
      - quién la validó y cuándo.

      El historial dice «Ticket validado por Ana el 3 de marzo».
    - **Liberar espacio**: en los ajustes, cada persona ve sus fotos validadas, con lo que ocupan, y
      las borra de una vez («Liberar 34 MB»).
    - **Comunidad de vecinos**: las facturas se suelen tener que **conservar varios años**. Por eso
      ahí, por defecto, la tesorería y la administración **no** tienen activado «Borrar en cuanto esté
      validada». Antes de borrar, la app les ofrece **descargarlas** (un ZIP con las fotos y lo
      apuntado).
  - **Almacén**: aparte de los eventos (en IndexedDB, su propio almacén). La copia de seguridad puede
    llevarlas o no («con fotos» u «sin fotos», porque pesan).

## 1. Mis gastos (en el libro `me`)

Los gastos de la persona sola, con lo mismo que la casa: fijos, variables por temporadas, puntuales,
tickets y PDF. **No necesita espacio nuevo**: el libro `me` ya es privado por construcción, porque
nadie más tiene su clave.

**Eventos nuevos en `me`**: `personal_expense_created`, `_updated` y `_deleted`.

- **Los datos** son los de un gasto de la casa **sin**:
  - responsables;
  - reparto;
  - «cada uno ve solo lo suyo»;
  - nada del bote.

  Llevan una `category` opcional (ver decisiones).
- **Cargos**: se calculan al plegar como en la casa, con id `<expenseId>:<YYYY-MM>`.
- **Marcar como pagado**: un evento propio, sin confirmación de nadie.
- **Tickets** (L8): el destino de cada producto pasa de `houseId | null` a uno de estos:
  - una casa;
  - **«Mis gastos»**;
  - un plan;
  - «No apuntar».

  Lo de «Mis gastos» se apunta como una compra en `me`, con sus productos.
- **Fase 2, sin eventos nuevos**: «tu parte de cada casa». Se calcula leyendo los libros de las
  casas que ya tiene el dispositivo, por ejemplo: «este mes: 320 € tuyos + 180 € de tu parte del
  piso».

## 2. Grupos y planes

Lo decide la persona responsable (14/12/2026):

- **los grupos solo agrupan personas**;
- **un plan** incluye grupos enteros, parte de ellos o personas sueltas.

### Grupos (en el libro `me`, privados: ver decisiones)

- `group_created { groupId, name }`, `group_renamed`, `group_deleted`.
- `group_member_added` y `group_member_removed`, con `{ groupId, contactId }`: los miembros son
  **contactos** de la persona.
- El contacto puede tener `personId`, si tiene la app y te ha pasado su código, o ser solo un nombre.
  `contact_linked { contactId, personId }` lo une más tarde.
- Un grupo no tiene dinero, ni libro compartido, ni permisos. Es una lista para no elegir a la
  gente una a una.

### El plan (libro `plan:<id>`, clave aleatoria con épocas, como la casa)

- `plan_created { name, emoji, from?, to?, currency }`. Lo firma quien lo crea, que es su primer
  organizador.
- **Participantes**: `participant_added { participantId, name, personId? }`.
  - **Con `personId`**: alguien con la app. Recibe la clave sellada y el libro, como al entrar en
    una casa.
  - **Sin `personId`**: **alguien sin la app**. Es solo un nombre; cualquier participante con la
    app puede apuntar gastos por él.
  - **Elegir un grupo copia a sus personas** en ese momento. Si después alguien entra en el grupo,
    no aparece en planes viejos.
  - **Una persona solo está una vez**: si sale en dos de los grupos elegidos, se une por `personId`
    o por `contactId`.
- **Reclamar un nombre**: la invitación al plan puede ir **para un participante concreto**, con su
  `participantId`. Quien entra con ella firma `participant_claimed { participantId }`: ese nombre ya
  es él, con todos sus gastos.

  Sin invitación concreta se entra como participante nuevo, y un organizador puede unirlo a un
  nombre con `participant_merged`.
- **Gastos**: `plan_expense_created { payers, amountCents, among, split, note?, items? }`.
  - `payers`: quién pagó y cuánto. Puede ser más de uno («lo pagamos Ana y yo»).
  - `among`: entre quién se reparte. Por defecto, todos los participantes.
  - `split`:
    - `equal`, a partes iguales;
    - `amounts`, con un importe por persona;
    - `weights`, con pesos («Bea cuenta doble»).

    Siempre con `split()` (resto mayor; los empates, por `participantId`).
  - `items` (el ticket de la cena): cada producto con su `among` propio. El gasto es la suma de
    todo. **Cada uno marca lo suyo** con `plan_item_claimed { expenseId, itemIndex }`; lo que nadie
    marca se reparte entre todos los del gasto.
- **Tesorería y bote del plan** (opcional; lo pide la persona responsable el 14/12/2026). Es lo de
  la acampada: «Ana guarda el dinero de todos».
  - `plan_treasurer_set { participantId | null }`: lo nombra un organizador.
    - Tiene que ser alguien con la app, porque confirma cosas.
    - Puede haber **uno solo**; `null` quita la tesorería. Solo se quita con el bote a 0.
  - **Poner dinero**: `plan_contribution_created { participantId, amountCents }`.
    - Lo firma quien pone, o la tesorería por alguien sin la app.
    - `plan_contribution_confirmed` lo firma la tesorería.
    - Es la misma maquinaria que las aportaciones de la casa (`contribution_*`).
  - **Pedir dinero**: `plan_contribution_requested { amountCents, among }`, por ejemplo «50 € cada
    uno para la compra». Lo firma la tesorería. Cada participante ve lo que le falta por poner.
  - **Pagar desde el bote**: un gasto con `payers: [{ pot: true, amountCents }]`.
    - Solo lo puede firmar la tesorería.
    - Solo si el bote tiene bastante (`plan_pot_insufficient`).
    - El reparto es como cualquier gasto: `among` y `split`. Si la gasolina es solo de los del coche,
      se reparte solo entre ellos, aunque saliera del bote de todos.
  - **Las cuentas con bote** (sin casos especiales):
    - Poner dinero en el bote **suma** al saldo de quien lo pone, como pagar.
    - Un gasto pagado desde el bote **no suma** a nadie, pero **resta** a cada uno lo que le toca.
    - El bote es un participante más **solo para cerrar cuentas**. Su saldo es lo que queda en él, y
      se devuelve con los mismos pagos mínimos: «Ana (tesorería) devuelve 12 € a Carlos».
    - Se puede mezclar: alguien paga algo de su bolsillo aunque haya bote, y cuenta igual.
- **Cerrar cuentas**:
  - **El saldo** de cada participante es lo que ha pagado o puesto en el bote menos lo que le toca.
  - **Pagos propuestos**: los mínimos, con un algoritmo **determinista**: el mayor deudor paga al
    mayor acreedor; los empates, por `participantId`. Todos los dispositivos proponen lo mismo.
  - **Pagos hechos**: `settlement_paid` lo firma quien paga y `settlement_confirmed` quien cobra.
    Por alguien sin la app, lo confirma cualquier organizador.
- **Estados del plan**:
  0. «Planificando» (`plan_created` con `planning: true`). Se decide **dónde, cuándo y qué se hace**
     con las votaciones del apartado 6, y aún no hay gastos. `plan_started` lo pasa a «En marcha».
     Un plan que ya está decidido empieza directamente «En marcha».
  1. «En marcha».
  2. «Cerrando cuentas» (`plan_closing`): no se añaden gastos.
  3. «Cerrado» (`plan_closed`): todos los saldos están a 0, o un organizador lo cierra.
- **Al cerrar con algo pendiente** entre dos personas con la app, se ofrece pasarlo a sus deudas
  (`pair`): un `debt_created` normal con nota «De: Acampada en Gredos».
- **Reglas**:
  - no se quita a un participante que sale en gastos o pagos (`participant_has_activity`);
  - `among` solo con participantes del plan;
  - el importe repartido tiene que cuadrar al céntimo.

## 3. Comunidades

Una comunidad es **un colectivo organizado que dura**. Tiene:

- gente con cargos;
- cuotas;
- un bote con su tesorería;
- gastos comunes;
- actividades;
- avisos.

Lo pide la persona responsable (14/12/2026). Ejemplos: el AMPA del colegio, la peña, el equipo de
fútbol del niño, la familia que pone dinero para los abuelos, una asociación… y **la comunidad de
vecinos, que es un tipo más**, con lo suyo (apartado 4).

**En qué se diferencia de lo demás:**

- **De un plan**: el plan es algo puntual entre quienes van. La comunidad dura años, tiene cuotas
  y cargos, y **organiza planes dentro** (las actividades).
- **De una casa**: la casa es la convivencia diaria. La comunidad es más formal: hay
  responsables y la gente paga cuotas a una tesorería.

### El tipo de comunidad

- `community_created { name, template }`. La plantilla es una de estas:
  - `neighbors`, vecinos;
  - `school`, AMPA o colegio;
  - `team`, equipo o actividad;
  - `family`, familia;
  - `association`, asociación;
  - `other`, otra.
- La plantilla **solo pone valores por defecto**: los nombres de los cargos y de la unidad, y qué
  módulos vienen encendidos.
- Lo que hay por debajo es **el mismo modelo** para todas. Los módulos se encienden o apagan con
  `community_modules_set { modules }`.

| plantilla | quién paga (la «unidad») | cargos por defecto | módulos encendidos |
|---|---|---|---|
| vecinos | vivienda (con coeficiente) | presidencia, administración, tesorería, secretaría | cuotas, gastos, derramas, incidencias, avisos, votaciones |
| AMPA / colegio | familia | presidencia, tesorería, secretaría, vocalías | cuotas, gastos, actividades, avisos, votaciones |
| equipo / actividad | jugador o jugadora (pagan sus tutores) | coordinación, tesorería, entrenador o entrenadora | cuotas, actividades, avisos |
| familia | persona | tesorería | bote, gastos, actividades |
| asociación / otra | persona | presidencia, tesorería, secretaría | cuotas, gastos, actividades, avisos |

### Miembros, unidades y cargos

- **Miembros**: la gente de la comunidad, con la misma maquinaria que la casa (apartado 0).
  - Se puede apuntar a **gente sin la app**, que luego reclama su nombre, como en los planes.
  - Hay muchas familias de un AMPA que no la instalarán.
- **Unidad**: lo que **paga** una cuota. Así un mismo modelo sirve para todo:
  - en vecinos, una vivienda («3º B»);
  - en un AMPA, una familia («Familia García»);
  - en un equipo, un jugador o jugadora («Leo», que pagan sus padres);
  - en una familia o asociación, una persona.
- **Eventos de las unidades**:
  - `unit_created { unitId, label, weight }`, `unit_updated` y `unit_deleted`.
  - El `weight` es cuánto pesa la unidad al repartir: 1 por defecto. En vecinos es el coeficiente.
  - `unit_person_added { unitId, memberId, relation }`, con `relation` uno de estos:
    - `owner`, propietario;
    - `tenant`, inquilino;
    - `guardian`, tutor o tutora;
    - `member`, miembro.

    **Una persona puede estar en varias unidades**: dos hijos en el mismo equipo son dos jugadores
    con los mismos tutores.
  - `unit_payer_set { unitId, memberId }`: quién paga de esa unidad.
- **Cargos**: los permisos son **fijos**, y el nombre que se ve lo pone cada comunidad
  (`role_label_set`). Así «Entrenador» puede tener los permisos de `secretary`.

| permiso | qué puede |
|---|---|
| `admin` (presidencia, coordinación…) | miembros, unidades, cargos, módulos, todo lo de abajo |
| `treasurer` | cuotas, derramas, gastos, confirmar pagos, el bote |
| `secretary` | avisos, actividades, incidencias, votaciones |
| `member` | ver, pagar lo suyo, apuntarse a actividades, abrir incidencias, votar |

**La junta** es quien tiene algún permiso por encima de `member`.

### Lo que ve cada uno (por libros)

- **`community:<id>`, todos los miembros con la app**:
  - miembros, unidades y cargos;
  - cuotas y derramas;
  - gastos comunes;
  - actividades;
  - avisos;
  - incidencias;
  - votaciones;
  - **los totales** de lo cobrado.
- **`unit:<communityId>:<unitId>`, la gente de esa unidad y la junta**: los pagos de esa unidad y lo
  que debe. **Nadie ve lo que debe otra familia o vivienda**, salvo la junta.
- **Los totales** del libro común los publica la tesorería: `collection_summary`, firmado. Los demás
  no ven los libros de las unidades, así que no pueden calcularlos.
- Una comunidad puede decidir que **todo sea de todos**, por ejemplo una familia: con
  `community_transparency_set { open: true }`, los pagos van al libro común y no hay libros de
  unidad.

### El dinero (módulos)

- **Cuotas** (`fees`): `fee_set { name, amountCents, period, split, from, to? }`.
  - `period` es uno de estos: `monthly`, `quarterly`, `yearly` u `once` (la matrícula).
  - `split` es uno de estos:
    - `per_unit`: lo mismo cada unidad, «20 € por familia».
    - `by_weight`: el total se reparte por el peso de cada unidad (los vecinos).
  - De ella salen los **cargos** de cada unidad, al plegar, con id `<feeId>:<unitId>:<periodo>`.
  - Puede haber varias cuotas a la vez, por ejemplo «Cuota anual» y «Equipación».
- **Bote y tesorería** (`pot`):
  - El dinero cobrado va al bote de la comunidad.
  - La tesorería paga desde él.
  - Es la misma maquinaria que el bote de la casa y del plan.
- **Gastos comunes** (`expenses`): `common_expense_created { amountCents, date, note, category?, provider? }`.
  - Salen del bote.
  - No generan cargos a nadie, porque ya se pagan con las cuotas.
- **Derramas** (`levies`), lo extraordinario: arreglar el ascensor, la excursión de fin de curso.
  - `levy_created { name, amountCents, split, installments, among? }`.
  - De ella salen los cargos de cada unidad, en sus plazos.
  - Puede ser solo para algunas unidades (`among`), por ejemplo las familias de 3º.
- **Pagos de una unidad** (en su libro):
  - `unit_payment_created` lo firma quien paga, o la tesorería por alguien sin la app.
  - `unit_payment_confirmed` lo firma la tesorería.
  - Lo confirmado salda los cargos más viejos primero.
  - Hay **exenciones** y descuentos: `unit_waiver { chargeId, amountCents, reason }`, por ejemplo
    «Segundo hermano: −50 %». Lo firma la tesorería.

### Actividades (planes dentro de la comunidad)

- Una actividad **es un plan** (apartado 2) con `communityId`: la excursión del AMPA, el torneo del
  equipo, la cena de la peña.
- `activity_announced { planId, title, date, priceCents?, perUnit? }` en el libro común. Todos la
  ven y se pueden apuntar.
  - Apuntarse = entrar en el plan.
  - Con precio, es **un cargo para quien se apunta** que cobra la tesorería de la comunidad. En un
    equipo, `perUnit` apunta al jugador y lo pagan sus tutores.
- Los gastos de la actividad van en su plan, con todo lo del plan: repartos, ticket compartido y
  cerrar cuentas. Lo que sobra o falta puede pasar al bote de la comunidad.

### Avisos, incidencias y votaciones (módulos)

- **Avisos** (`notices`): `notice_posted { title, text, from?, to?, pinned? }` y `notice_deleted`.
  - Por ejemplo: «El martes cortan el agua», «Mañana entreno a las 18:00».
  - Los firma la junta. Desaparecen solos tras `to`.
- **Incidencias** (`incidents`), lo que se rompe o hay que arreglar:
  - `incident_reported { incidentId, title, place?, description }`.
  - `incident_affects_me`: «a mí también». La app sugiere las abiertas parecidas antes de crear
    otra.
  - `incident_comment` y `incident_status_changed`. Los estados son:
    1. abierta;
    2. avisado;
    3. en marcha;
    4. resuelta;
    5. cerrada.
  - Al resolverla se puede enlazar su coste: un gasto común o una derrama.
  - Encendido por defecto en vecinos. En un AMPA sirve para «la valla del patio está rota».
- **Votaciones**: las de todos los espacios (apartado 6). En una comunidad, además:
  - Se puede votar **por unidad**: una familia, un voto.
  - Se puede votar **con peso**: en vecinos, el coeficiente.
  - Las reglas legales de las juntas de vecinos van en el apartado 4.

## 4. La comunidad de vecinos

Una comunidad con la plantilla `neighbors`. Lo de arriba vale tal cual. Esto es **lo que añade**:

- **Unidad = vivienda o local**, y su peso es el **coeficiente de participación** en diezmilésimas
  (1.250 = 12,50 %).
  - Mientras no sumen 10.000, la comunidad avisa: «los coeficientes suman 98,75 %». No bloquea,
    porque se dan de alta poco a poco.
- **Presupuesto anual**: `budget_set { year, lines: [{ name, amountCents }], period }`.
  - Crea la cuota ordinaria `by_weight`.
  - Los gastos comunes se comparan con sus partidas: lo **gastado frente a lo presupuestado**.
- **Fondo de reserva**: una reserva del bote. La ley pide al menos el **10 %** del presupuesto
  ordinario; si es menor, la comunidad avisa (no bloquea).
- **Propietario e inquilino**: la cuota la debe el propietario aunque pague el inquilino, si así lo
  acuerdan (`unit_payer_set`).
- **Proveedores**: un directorio sencillo (`provider_added { name, service, phone? }`), por ejemplo
  el del ascensor o la limpieza, para enlazarlo en gastos e incidencias.
- **Juntas** (fase posterior):
  - convocatoria con orden del día;
  - votaciones ponderadas por coeficiente;
  - acta.

  Las mayorías y los plazos tienen reglas de la Ley de Propiedad Horizontal: **se estudian aparte
  antes de diseñarlas**.
- **Morosidad**: la lista con nombres solo la ve la junta, que tiene los libros de las viviendas.
  La normativa de protección de datos limita dónde se puede publicar.

## 5. La app: de «mis casas» a «mis espacios»

Hoy la app gira alrededor de una casa:

- un selector de casa arriba;
- las pestañas Inicio, Gastos, Pagos y Cuenta.

Con cuatro tipos de espacio, eso cambia, y **es lo más delicado de todo** para que siga siendo fácil.

- **Arriba, el selector pasa a ser de espacios**, agrupados por tipo:
  - Mis gastos;
  - Casas;
  - Planes (los en marcha primero; los cerrados, en «Anteriores»);
  - Comunidades.

  Quien solo tiene una casa ve lo de siempre: el resto no aparece hasta que exista.
- **Las pestañas dependen del espacio**:
  - casa: como hoy;
  - Mis gastos: Inicio, Gastos, Pagos;
  - plan: Gastos, Cuentas, Gente;
  - comunidad: Inicio, Cuotas, Actividades, Avisos (y las que tenga encendidas).

  «Cuenta» se queda siempre.
- **«Nuevo» es uno solo** («+», arriba), con estas opciones:
  - apuntar un gasto aquí;
  - leer un ticket;
  - crear un plan;
  - crear una comunidad;
  - crear una casa.
- **El lector de tickets** pregunta el destino de cada producto entre todos los espacios.
- Antes de nada de esto, **un prototipo de la navegación (D14)**, con la guía cdc-ux. Se mira
  con la persona responsable antes de tocar la app.

## 6. Votaciones en cualquier espacio

Lo pide la persona responsable (14/12/2026): **votar cualquier cosa, en cualquier espacio**.

- **En una casa**: «¿Ponemos Netflix?».
- **En un plan**: decidir dónde se va, cuándo y qué se hace.
- **En una comunidad**: qué se compra, a dónde se va de excursión o qué se hace en la fiesta.

**Es un módulo común**, como las fotos. Vale en cualquier libro compartido: casa, plan y comunidad.
En Mis gastos no, porque no hay con quién votar.

### Qué se vota

`poll_opened { pollId, question, kind, options, allowNewOptions, closesAt?, topic?, linkedTo? }`

| `kind` | para | se vota con |
|---|---|---|
| `yes_no` | «¿Ponemos Netflix?» | sí / no |
| `one` | «¿A dónde vamos?»: Gredos, Picos, la playa | una opción |
| `many` | «¿Qué compramos para la fiesta?» | varias opciones |
| `dates` | «¿Cuándo?»: 12–14 de julio, 19–21 de julio… (como un Doodle) | en cada fecha: **me va bien**, **si no hay más remedio** o **no puedo** |

- **Las opciones** van con un texto y, si hace falta, algo más:
  - un precio («Netflix: 12,99 € al mes»);
  - fechas;
  - un enlace;
  - una foto (con las fotos del apartado 0).
- **`allowNewOptions`**: cualquiera puede **proponer** opciones mientras está abierta
  (`poll_option_added`). Es lo normal en un plan: «yo propongo la Sierra de Cazorla».
- **`topic`** dice de qué trata la votación en un plan: `where`, `when`, `what` u `other`. Así el
  plan sabe qué votación decide su sitio y cuál sus fechas.

### Votar

- `vote_cast { pollId, choices }`.
  - Se puede **cambiar el voto** mientras está abierta: cuenta el último de cada persona.
  - `vote_withdrawn` quita el voto.
- **Quién vota**:
  - en una casa, sus miembros;
  - en un plan, sus participantes con la app;
  - en una comunidad, sus miembros, o una vez por unidad si la votación es `perUnit`.

  Por alguien sin la app **no se vota**.
- **Con peso** (`weighted`): solo en comunidades, con el peso de la unidad (el coeficiente en
  vecinos). Si no, una persona, un voto.
- **No es secreto**: cada voto es un evento firmado en el libro, y los demás miembros lo pueden
  leer. La app lo dice al votar: «Los demás verán lo que votas».

  Un voto secreto de verdad necesita otra criptografía (firmas ciegas o de anillo), así que queda
  fuera por ahora.

### Cerrar y decidir

- **Se cierra**:
  - cuando quien la abrió (o un admin u organizador) firma `poll_closed`;
  - o sola en `closesAt`. Un voto con un `at` posterior no cuenta: todos los dispositivos deciden
    igual, como las bajas de admin a 24 h.
- **El resultado** se calcula al plegar.
  - `yes_no` y `one`: gana la que más votos tiene.
  - `many`: un ranking.
  - `dates`: la fecha con más «me va bien», y en el desempate, menos «no puedo».
- **Empate**: quien la abrió elige entre las empatadas (`poll_tie_broken`). Hasta entonces sale
  «Empate entre Gredos y Picos».
- **Llevarlo a cabo** (lo que hace que votar sirva para algo). Al cerrar, la app ofrece el siguiente
  paso, ya relleno:
  - **casa**: «¿Ponemos Netflix?» → sí → **«Añadir gasto: Netflix, 12,99 €, cada mes»** con el
    formulario relleno.
  - **plan**:
    - `where` → el sitio del plan (`plan_details_set { place }`);
    - `when` → sus fechas (`plan_details_set { from, to }`);
    - `what` → una lista de cosas por hacer o comprar del plan (`plan_todo_added`), donde cada uno se
      apunta a lo que lleva («yo llevo la tienda»).
  - **comunidad**: → crear la actividad, el gasto común o la derrama, relleno con la opción ganadora.
  - El paso **siempre lo confirma una persona**. Votar no crea gastos solo, porque un gasto tiene
    responsables y reparto.

### Reglas

- Entre 2 y 30 opciones, con textos de 1 a 80 caracteres.
- En `one` y `yes_no`, una opción por voto; en `many`, al menos una.
- No se vota en una votación cerrada (`poll_closed_already`).
- No se borra una opción que ya tiene votos (`option_has_votes`).

### Las juntas de vecinos (aparte)

Se construyen **sobre esto**, pero llevan más: convocatoria con orden del día, quórum, mayorías de
la Ley de Propiedad Horizontal, delegar el voto y acta. **Se estudian antes de diseñarlas.**

## Orden

**Lo decide la persona responsable (14/12/2026): primero la casa, luego Mis gastos y lo último lo
demás.**

**Las fases para publicar por etapas, con lo que hace falta antes de cada una, están en
`tasks/fases.md`.**

1. **La casa**: terminar lo que ya hay en cola (D13, UIX, UI3–UI7 y L8). Después, la beta cerrada.
2. **Mis gastos**: va en el libro `me`, así que **no necesita L9** (lo común de los libros
   compartidos). Sí necesita las fotos de los justificantes, que van con él.
3. **Lo demás**: lo común, los grupos y planes, las comunidades y la de vecinos.

| épica | qué | depende |
|---|---|---|
| — | **1. La casa**: D13, UIX, UI3, UI4, UI5, UI6, L8, UI7 (ya en cola) | — |
| **L10** | Núcleo de Mis gastos (libro `me`), el destino «Mis gastos» de los tickets y las fotos de los justificantes (validar y borrar) | UI7 |
| **D14** | Prototipo de la navegación con Mis gastos y las casas (apartado 5), pensada para que luego quepan planes y comunidades. Se revisa con la persona responsable | UI7 |
| **D15 → UI8** | Prototipo de Mis gastos (con cdc-ux, lo dirige el principal) y la app, con la navegación nueva | L10 D14 |
| **L9** | Lo común: la gente y las claves de cualquier libro compartido, la tabla de capacidades, instantáneas locales, las fotos en los libros compartidos | UI8 |
| **L11** | Núcleo de grupos y planes | L9 |
| **D16 → UI9** | Prototipo de grupos y planes, revisado con la persona responsable antes de la app | L11 |
| **L12** | Núcleo de comunidades: plantillas, miembros, unidades, cargos y permisos, cuotas, bote, gastos, derramas, pagos por unidad, exenciones | L9 |
| **L13** | Actividades (planes de la comunidad) y avisos | L11 L12 |
| **D17 → UI10** | Prototipo de comunidades y la app, empezando por un AMPA o un equipo | L13 |
| **L14** | La comunidad de vecinos: coeficientes, presupuesto y partidas, fondo de reserva, proveedores, incidencias | L12 |
| **D18 → UI11** | Prototipo y app de la comunidad de vecinos | L14 |
| **L15** | Votaciones en cualquier espacio (apartado 6): núcleo y «llevarlo a cabo» en casa, plan y comunidad | L9 |
| **D19 → UI12** | Prototipo de las votaciones y la app; en los planes, el estado «Planificando» | L15 |
| más adelante | Juntas de vecinos (con su estudio legal) | L15 L14 |

**El prototipo de cada parte va antes de su interfaz**, y se ve con la persona responsable hasta que
le guste: ella quiere que los planes sean «orgánicos y bonitos». El núcleo puede ir antes o en
paralelo, porque no depende de cómo se vea.

## Decisiones abiertas (las toma la persona responsable)

1. **Grupos: ¿privados o compartidos?** Recomendado: **privados**, en el libro `me`.
   - Es sencillo y no hay permisos.
   - Lo que se comparte es el plan.
   - Los compartidos se pueden añadir después sin romper nada.
2. **Categorías en Mis gastos.** Recomendado: **sí, opcionales**, una lista corta fija:
   - comida;
   - casa;
   - transporte;
   - ocio;
   - salud;
   - ropa;
   - otros.

   Más adelante, las propias.
3. **¿«Tu parte de cada casa» en Mis gastos ya en la primera fase?** Recomendado: **después**.
4. **Moneda de los planes** (viajes): recomendado **una por plan**. Varias monedas con cambio, más
   adelante.
5. ~~¿Bote en los planes?~~ **Decidido (14/12/2026): sí**, con una tesorería opcional (ver «Tesorería
   y bote del plan»). Queda por decidir **qué pasa con lo que sobra al cerrar**. Recomendado: que
   **se devuelva según los saldos**: cada uno recupera lo que puso de más. No sería a partes iguales,
   que es injusto si alguien puso más.
6. **¿Planes sin grupo?** Recomendado: **sí**. El plan es lo principal, y elegir un grupo es un
   atajo.
7. **Comunidad: lo que debe cada unidad (familia, jugador, vivienda), ¿solo para la junta?**
   Recomendado: **sí por defecto**: libro por unidad y totales en el común. Cada comunidad puede
   abrirlo (`community_transparency_set`), por ejemplo una familia.
8. ~~Fotos~~ **Decidido (14/12/2026): sí, en WebP y como mucho 1080p** (ver «Fotos» en el
   apartado 0). Queda por confirmar el límite de **4 fotos por cosa** y si **la portada de un plan**
   lleva foto o solo un emoji (recomendado: las dos opciones).
9. **Gente nueva sin invitación de popdata.** Hoy cada persona nueva necesita una invitación de
   popdata (la da el bot de Telegram). En un AMPA de 200 familias o una comunidad de 40 viviendas
   eso frena.

   Hay que decidir si la persona que gestiona la comunidad podrá **repartir invitaciones**, por
   ejemplo un lote por comunidad. Esto toca a popdata y al plan de la beta cerrada.
10. **¿Qué comunidad va primero?** Recomendado: **un AMPA o un equipo**. Es el modelo general sin lo
    legal de los vecinos. La de vecinos va después, como una plantilla con sus extras.
11. **Cargos con nombre propio**: ¿basta con los cuatro permisos fijos (`admin`, `treasurer`,
    `secretary`, `member`) con el nombre que quiera cada comunidad? Recomendado: **sí**. Permisos a
    medida, solo si se echan de menos.

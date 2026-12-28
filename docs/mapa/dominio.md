# Mapa del dominio · todas las fases (F0)

> Mapa de **referencia**: decide el modelo entero de la app (F1–F9) antes de
> diseñar F1, para que cada fase solo **crezca** y ninguna obligue a rehacer lo
> de las anteriores.
>
> Fuentes: `docs/roadmap.md` (fases y decisiones D1–D9), `docs/legado-ts/tasks/L-diseno.md`
> (decisiones del diseño del legado), `docs/legado-ts/tasks/E-diseno.md`
> («Crecer sin rehacer», reglas 1–14) y el código del núcleo TypeScript
> (`core/src/`, `core/src/local/`), que es la **referencia de las reglas de
> negocio**.
>
> Lo que aquí se decide y **no** está en el roadmap va apartado en
> [«Dudas para Gabriel»](#11-dudas-para-gabriel).

---

## 1. Cómo leer este mapa

- **Fase** de cada entidad: la fase en la que la entidad **aparece** por primera
  vez. La columna «Fase» de cada tabla.
- **Libro**: el registro de eventos donde vive la entidad (ver §3). Tres
  prefijos: `house:`, `me:`, `pair:`.
- **Regla**: invariante que el backend debe cumplir siempre. Si una fase la
  rompe, es un bug, no una fase nueva.
- **Núcleo**: la parte del modelo que es estable desde F1 y no se toca después.
  Lo que se toca es la **evolución** (eventos nuevos, campos nuevos opcionales).

Estructura:

| § | Qué |
|---|---|
| §2 | Las identidades y sus reglas (lo que no puede cambiar) |
| §3 | Los libros de eventos y el estado derivado |
| §4 | Las entidades, por bloque, con su fase (y §4.0, la tabla resumen de todas; y §4.13, el «quién» de cada cosa) |
| §5 | El catálogo del registro de cambios: tipos de evento, campos, versión |
| §6 | Cómo se añade un tipo nuevo o un campo sin romper los anteriores |
| §7 | El orden común entre dispositivos |
| §8 | Cómo trata una versión antigua lo que no entiende |
| §9 | Los errores del dominio (los `code` que hereda del legado) |
| §10 | Los estados de la interfaz (los cuatro + foco) por pantalla |
| §11 | Dudas para Gabriel |
| §12 | Las referencias (de dónde sale cada cosa) |

---

## 2. Las identidades y sus reglas

### 2.1 Las tres identidades

| Identidad | Qué es | Id | Aparece | Notas |
|---|---|---|---|---|
| **Persona virtual** (`member`) | Alguien de la casa sin cuenta propia | `personId` (UUID v4) | **F1** | Es el `memberId`/`userId` de la API. **No** cambia al cambiar el nombre. |
| **Cuenta real** (`account`) | La identidad propia de una persona con sus claves y su contraseña | `personId` (el mismo UUID) + claves Ed25519/X25519 | **F4** | Es **la misma persona**: vincular no crea una identidad nueva. |
| **Dispositivo** (`device`) | Una instalación de la app | `deviceId` (UUID v4) | **F1** (el `deviceId`, local) / **F4** (el dispositivo como entidad: sus resúmenes y qué le falta) | Lo crea al instalarse. Distingue los sucesos de dos dispositivos de la misma persona. |

> **El id de una persona se llama siempre `personId`.** En el legado el mismo
> identificador aparecía con dos nombres (`memberId` en la API de la casa y
> `userId` en la de la cuenta), y el mapa los ha mezclado entre tablas. Aquí hay
> **un solo nombre** para la misma cosa: **`personId`**, en las entidades, en los
> eventos del registro y en los comandos. La API del legado lo llama `userId` en
> algunos sitios: es el **mismo** id, con otro nombre.

> **Un campo que es un id lleva el sufijo `Id`.** `personId`, `createdById`,
> `decidedById`, `requestedById`, `expenseId`, `chargeId`…: el sufijo dice que el
> valor **es un id** y no otra cosa. Un campo que **guarda quién** es (`createdById`,
> `decidedById`, `requestedById`) lleva el `Id` aunque su valor sea un `personId`.
> **De dónde sale ese «quién»**: del `author` del evento (§4.13).

### 2.2 Reglas de identidad (invariantes de por vida)

1. **El id de una persona no depende de su nombre** y **no se reutiliza**.
   Renombrar a una persona **no** cambia su `personId`.
2. **El historial y los importes no se borran**: ni al quitar a alguien de la
   casa, ni al vincularla a una cuenta real. Quitar a alguien es un
   `member_removed`/suceso de salida; su historia sigue en el libro.
3. **Vincular una persona virtual a una cuenta real conserva su `personId`**, su
   historial y sus importes. La cuenta real **añade** identidad (claves,
   contraseña, firma), no sustituye.
4. Un `personId` **no se reutiliza** jamás, aunque la persona se vaya de la casa.
5. Un evento es único por `(author, device, seq)`: **el mismo** suceso, llegue
   como llegue.
6. El **id de un gasto** (`expenseId`) no cambia; el de un **cargo** es
   determinista: `<expenseId>:<YYYY-MM>` (ver §4.3), para que todos los
   dispositivos hablen del mismo cargo sin coordinarse.
7. El **id de un pago** y el de una **aportación** no se reutilizan; una
   aportación o un pago rechazado **no se borra**: queda con su estado.

### 2.3 El vínculo futuro persona ↔ cuenta

| Aspecto | Decisión | Fase |
|---|---|---|
| ¿Es la misma identidad? | **Sí**: la cuenta real usa el mismo `personId`. | F4 |
| ¿Dónde vive la cuenta? | **Sin decidir**: en el libro `me:<personId>` de la persona, cifrado con la clave derivada de su clave de persona, **o** en el almacén del aparato. Ver **D-M**. | F4 |
| ¿Qué pasa con los datos anteriores? | Se quedan: la persona virtual ya tenía `personId`, nombre e importes; al vincular, pasa a ser la persona con cuenta. | F4 |
| ¿Puede haber más de una cuenta por persona? | No: una persona, una cuenta, muchos dispositivos. | F4 |
| ¿Qué pasa si se pierde la cuenta? | El **contacto de confianza** firma un `person_rekeyed` en las casas compartidas: el `personId` **sigue siendo el mismo** con claves nuevas. | F4 |
| ¿Cómo se deja constancia del vínculo? | Con un **suceso** del libro de la casa, `person_linked { personId, signingPublicKey, encryptionPublicKey }`: un campo que cambia sin suceso no se puede replicar entre dispositivos. La cuenta **no tiene id propio**: su id es el `personId`. Ver **D-N**. | F4 |

> **Punto de extensión (F1–F3 → F4).** Desde F1, todo evento lleva ya
> `author` (persona) y `device` (dispositivo) en su estructura, aunque en F1–F3
> el valor sea siempre el mismo y el `device` se genere al instalar. Así F4 no
> cambia el formato de ningún evento: solo pasa a usar valores distintos y a
> firmar. Ver §5.1 de este documento y §4 de `docs/mapa/arquitectura.md`.

---

## 3. Los libros de eventos y el estado derivado

Decisión **D2** (Gabriel, 25/12/2026): el registro de cambios (b), no las tablas.

- Cada cambio es un **evento firmado** que se **añade** a un **libro**. Un
  evento **no se reescribe nunca** (salvo por una migración explícita).
- El estado (miembros, gastos, saldos…) **se deriva** de plegar los eventos en
  orden.
- El **almacén** guarda los libros (los eventos). Es una **caché**: si algo se
  estropea, se tira y se vuelve a plegar.

### 3.1 Los tres tipos de libro

| Libro | Nombre | Quién lo tiene | Clave | Contenido | Fases |
|---|---|---|---|---|---|
| **Casa** | `house:<houseId>` | Los dispositivos de los miembros | Clave de casa aleatoria (32 bytes) con **épocas** | Casa, miembros, gastos, cargos, bote, saldos, cuotas, reservas, planes | F1 (F1–F4, F6) |
| **Propio** | `me:<personId>` | Los dispositivos de la persona | Derivada de su clave de persona (HKDF, `info` `cdc-me-v1`) | Contactos, deudas, devoluciones, nombres acortados, ajustes | F1 (vacío) → F5 → F8, F9 |
| **Pareja** | `pair:<a>:<b>` (`a < b`) | Los dispositivos de dos personas | X25519(a,b) + HKDF (`info` `cdc-pair-v1`) | Deudas y devoluciones entre dos personas | F5 |

El **libro propio** existe desde F1 (aunque vacío): su tipo y su clave se
registran en el **registro de tipos** desde el principio, para que añadirlo en
F5 no obligue a cambiar la maquinaria.

> **El libro `pair:` no existe antes de F5**, aunque su tipo sí esté registrado desde
> F1. Se **crea la primera vez que hace falta** (cuando hay una deuda entre dos
> personas), porque un libro `pair:` **vacío no tiene a quién pertenecer**: sus dos
> partes son las que lo tienen. Lo que sí existe desde F1 es el **tipo** de libro
> (`pair:`), para que el motor de libros no cambie en F5.

> **Las claves son de F4.** La tabla de arriba dice **qué clave** tendrá cada libro
> **cuando exista**. En F1–F3 **no hay claves ni cifrado** (no hay cuentas: ver
> **D-O**), pero el **formato del paquete** —lo que se cifrará en F4— está diseñado
> desde F1, para que F4 no toque el formato del cambio.

### 3.2 El formato del evento

```
{ v: 1, id: <uuid v4>, book: "house:…", author: <personId>, device: <deviceId>,
  seq: <n>, lamport: <n>, at: <ms desde 1970>, kind: "...", data: {...}, sig: <base64url> }
```

| Campo | Qué es | Regla |
|---|---|---|
| `v` | Versión del **formato** del evento | Siempre `1` hasta que el formato cambie entero (no ha pasado). |
| `id` | Id del evento (UUID v4) | Único. |
| `book` | Nombre del libro | `house:` / `me:` / `pair:`. |
| `author` | `personId` de quien lo escribió | Firmado. **Es también el «quién» de las entidades**: el `author` del evento que creó algo es su `createdById`, y el del que lo decidió es su `decidedById` (ver §4.13). |
| `device` | `deviceId` del dispositivo que lo escribió | **Va dentro de lo firmado**: distingue los sucesos de dos dispositivos de la misma persona. |
| `seq` | Orden del autor **en este dispositivo** y en este libro: 1, 2, 3… | Sin huecos. Por autor, dispositivo y libro: dos dispositivos de la misma persona sin conexión nunca chocan. |
| `lamport` | Reloj lógico | Uno más que el mayor visto por el autor en ese libro. |
| `at` | Cuándo lo escribió el autor (ms desde 1970) | Reloj del **autor**, no del servidor. |
| `kind` | Qué pasó | Ver §5. |
| `data` | Los datos del suceso | Campos opcionales; un campo desconocido se **ignora**. |
| `sig` | Firma Ed25519 del autor | Sobre el JSON canónico (claves ordenadas, sin espacios) del evento **sin** `sig`. |

### 3.3 Reglas del plegado

1. **Validación al plegar**: cada evento se comprueba con las reglas de
   negocio (quién puede qué, importes, estados) **contra el estado de ese
   momento**.
2. Un evento que **no vale** **se queda en el libro pero no cuenta**; se anota
   el motivo (`code`) para poder depurar. Así, si dos dispositivos hacen a la
   vez cosas incompatibles, **todos acaban igual**.
3. Un evento que llega tarde (con `lamport` menor) obliga a **replegar** desde
   el principio. Para casas pequeñas sobra.
4. Lo que dependía del reloj del servidor se decide con el `at` del evento y
   con un `now` **inyectado** en la consulta (p. ej. la baja de admin a 24 h).
5. Lo que el servidor generaba solo (los cargos de cada mes) se **calcula al
   plegar**, con **ids deterministas** (`<expenseId>:<YYYY-MM>`).

---

## 4. Las entidades

### 4.0 El índice: qué entidad aparece en qué fase

Esta tabla es el índice del apartado. La **fase** es la de **primera
aparición**: la entidad existe desde esa fase y **no se borra** en las
siguientes (si no, el id no sería estable).

| Entidad | Fase | Qué es | Se guarda |
|---|---|---|---|
| **Casa** | F1 | El espacio compartido: un piso, una pareja, una familia. | Cambio `house_created` |
| **Persona virtual** | F1 | Alguien que participa en el reparto, sin cuenta. | Cambio `member_added` |
| **Gasto** | F1 | Lo que la casa gasta: concepto, importe, tipo, cada cuánto. | Cambio `expense_created` |
| **Reparto** | F1 | Quién paga qué de un gasto, con su peso. | Cambio `allocations_updated` |
| **Cargo** | F1 (derivado) | Lo que **toca pagar en un mes**. Se **calcula** al plegar. | Derivado; su estado sí, vía cambios |
| **Parte de cargo** | F1 (derivado) | La parte que le toca a una persona de un cargo. | Derivada |
| **Mes / periodo** | F1 | La unidad natural del cálculo: `YYYY-MM`. | Valor, no entidad |
| **Rol / tesorería** | F1 (el campo) / F4 (la regla) | Qué puede hacer alguien: admin, editor, miembro; y quién es tesorera. | Cambios de rol |
| **Cuenta real** | F4 | Identidad con claves, contraseña, archivo de recuperación y edad (`age`). **No tiene id propio**: su id es el `personId` de la persona virtual que vincula. | Cambio `person_linked` (ver **D-N**) + almacén local |
| **Vínculo** | F4 | La constancia de que una persona virtual ya tiene cuenta real en una casa. **No tiene id propio**: lo identifica el par `(houseId, personId)`. | Cambio `person_linked` |
| **Dispositivo** | F1 (el `deviceId`) / F4 (la entidad) | Un aparato de una persona, con lo que tiene y lo que le falta. | Almacén local + resumen |
| **Invitación con código** | F4 | Código `<houseId>\|<personId del admin>\|<secreto>` para entrar en una casa. | Cambio `invite_created` |
| **Entrega** | F4 | Hasta dónde ha llegado un cambio. | Derivada de los resúmenes |
| **Aportación al bote** | F2 | Lo que alguien echa en el dinero común. | Cambio `contribution_created` |
| **Pago** | F2 | Lo que se pagó de verdad por unos cargos, y quién puso el dinero. | Cambio `payment_created` |
| **Compra** | F2 | Una compra puntual: crea su cargo y su pago a la vez. | Cambios `charge_created` + `payment_created` (`isPurchase: true`). No hay `purchase_created` (§5.7) |
| **Bote (caja)** | F2 (derivado) | El dinero común: caja, reservado, libre. | Derivada |
| **Saldo** | F2 (derivado) | Lo que debe cada persona. Seis cifras. | Derivado |
| **Historial** | F2 | Los cambios de la casa, del más nuevo al más antiguo. | Es el libro |
| **Copia de seguridad** | F2 | Archivo cifrado con el estado del dispositivo. | Fichero, no entidad |
| **No pagar (saltar)** | F3 | Saltar un cargo en un mes. | Cambio `charge_skipped` |
| **Aplazar** | F3 | Mover un cargo al mes siguiente. | Cambio `charge_postponed` |
| **Cuota del mes** | F3 (derivado) | Previsto, pagado, crédito y lo que falta, por persona. | Derivada |
| **Modo de excedente** | F1 (el campo) / F3 (el efecto) | Qué pasa con lo que sobra: compensar o devolver del bote. | Cambio `member_surplus_changed` (F1) |
| **Devolución** | F3 | El bote devuelve dinero a quien puso de más. | Cambio `refund_created` |
| **Reserva** | F3 | Dinero apartado para gastos anuales, con sus movimientos. | Cambios `reserve_*` |
| **Contacto** | F5 | Gente sin cuenta en la cuenta personal. | Cambio `contact_created` |
| **Deuda** | F5 | Lo que se debe por fuera de la casa, con una persona o un contacto. | Cambio `debt_created` |
| **Devolución de deuda** | F5 | Lo que se va pagando de una deuda, con confirmación de la otra parte. | Cambio `repayment_created` |
| **Resumen de la cuenta personal** | F5 (derivado) | Lo que me deben, lo que debo, el neto, el desglose. | Derivado |
| **Plan de pagos** | F6 | Lo que alguien tiene que poner, repartido en plazos. **No cambia ninguna cuenta.** | Cambio `payment_plan_created` |
| **Temporada** | F6 | Un tramo de meses con su propio previsto (gastos variables). | Campo `seasons` |
| **Corrección de nombre** | F6 | Corregir el nombre de algo ya pagado; lo pide uno, lo aprueba otro. | Cambio `name_correction_requested` |
| **Precio sugerido** | F2 (el dato) / F6 (el comando) | Lo que costó la última vez, para proponer el importe. | Derivado |
| **Conexión por QR local** | F7 | WebRTC directo en la misma red, con oferta y respuesta en un QR. | Estado local del aparato |
| **Ticket** | F8 | La compra leída de una foto o un PDF: tienda, fecha, total, productos. | Compra + productos |
| **Nombre acortado** | F8 | Lo que la persona llama a cada producto. **Solo** en la cuenta personal. | Cambio en el libro `me:` |
| **Ajustes visuales** | F9 | Tamaño de letra por partes, contraste, menos movimiento. | Cambio `settings_changed` (el tipo existe desde F1: **D-R**) |

**Lo que NO está en el mapa** (del roadmap, apartado): el **reparto por ingresos**
y **«cada uno ve solo lo suyo»** (D8: pendientes los dos, y si entran es después de
F4; el mapa solo les guarda sitio, y siempre marcado como condicional), y las
ideas del legado (D9: «Mis gastos», grupos y planes, comunidades, vecinos,
votaciones, fotos de justificantes), que **no se modelan aquí**.

### 4.1 La casa y sus personas

#### Casa — F1

| Campo | Tipo | Notas |
|---|---|---|
| `houseId` | UUID | Sale del nombre del libro `house:<houseId>`. |
| `name` | texto | |
| `createdById` | `personId` | Quién la creó. |
| `epoch` | entero | La época de la clave de casa vigente. La escribe `house_created` (con el valor `1`) y la rota `key_rotated` (F4). |
| `fixedSplit` / `variableSplit` | `"shares"` \| `"income"` | Modo de reparto de fijos y de variables. |
| `ownOnly` | booleano | «Cada uno ve solo lo suyo». **Solo si entra D8** (igual que el reparto por ingresos). Por defecto `false` en una casa nueva. |
| `shares` | `[{personId, percent}] \| null` | Porcentajes de la casa. `null` = a partes iguales exactas (pesos 1). |
| `pendingInviteId` | id \| null | Invitación pendiente más reciente. |

**Reglas de `ownOnly` (solo si entra D8).** `ownOnly` **no** oculta: la caja del
bote, la lista de miembros, el nombre y el importe previsto de los gastos. **Sí**
oculta: los cargos de los demás, los pagos de los demás, los ingresos de los
demás. Con `ownOnly` encendido, **los admins tampoco** ven lo de los demás (si
vieran lo que paga cada uno, con una regla de tres saldrían los ingresos de los
demás). Al cambiar el reparto a `"income"`, `ownOnly` se **enciende** salvo que el
admin lo haya puesto explícitamente en el mismo cambio.

**Reglas de `shares`.** Si alguien entra o sale de la casa, `shares` vuelve a
`null` (reparto exacto a partes iguales). El `house_shares_changed` escribe esa
**misma forma** (`shares: null \| [{personId, percent}]`): volver a partes iguales es
un cambio de `shares`, **no** un evento aparte.

#### Miembro (persona virtual) — F1

| Campo | Tipo | Fase | Notas |
|---|---|---|---|
| `personId` | UUID | F1 | Estable de por vida. |
| `name` | texto | F1 | Cambia sin problema; el id no. En F1–F3 lo escribe el admin (`member_added`); en F4 lo **firma** la persona (`member_profile`). Ver **D-I**. |
| `role` | `"admin"` \| `"editor"` \| `"member"` | F1 (el campo) / F4 (la regla) | En F1–F3 todo el mundo es `admin` (o el rol por defecto) y **nadie lo lee**: el campo existe para que F4 no tenga que reescribir la historia. Ver **D-C**. |
| `isTreasurer` | booleano | F1 (el campo) / F4 (la regla) | Quién confirma aportaciones y pagos. En F2, sin cuentas, **confirma quien usa el dispositivo**; el rol de tesorero llega en F4. Ver **D-C**. |
| `participates` | booleano | F1 | Si participa en el reparto. |
| `surplus` | `"carry"` \| `"refund"` | F1 (el campo) / F3 (el efecto) | Qué quiere hacer con lo que le sobra. Por defecto `"carry"`. El **campo** y su valor por defecto viajan en el `member_surplus_changed` desde F1; lo que llega en F3 es la **regla** (cómo se aplica al saldo). |
| `joinedAt` | fecha | F1 | |
| `pendingDemotion` | `{to, effectiveAt}` \| null | F4 | Baja de admin programada a 24 h. |
| `demotionRequestedBy` | persona \| null | F4 | Quién pidió la baja; si la pidió la propia persona, solo ella la cancela. |
| `works` / `monthlyIncomeCents` | booleano / céntimos | **Solo si entra D8**, en una fase posterior a F4 | **Cifrados** con la clave de casa. Solo los admins y la propia persona los ven. Los escribe `income_updated` (§5.2), que se declara en F4 **sin escritor ni regla** hasta que D8 se decida. |

**Reglas.** Una persona con **saldo pendiente no se puede quitar de la casa**
(regla del legado). La casa necesita **al menos un admin**. Nadie puede decidir
lo suyo: el que pide la corrección de nombre no puede aprobarla; el que
registra una aportación la confirma **otro** tesorero.

> **El límite de cada nombre** no es el mismo en todos los sitios: el de la persona
> es de 1 a 60, el del contacto de 1 a 80, y el del gasto, la reserva y la corrección
> solo exigen que no esté vacío. Cada límite, y de dónde viene, está en la duda
> **D-W** (§11), que es la **única** tabla con los límites por comando. La
> arquitectura solo dice qué `code` usa cada uno: `docs/mapa/arquitectura.md`
> §3.4.2 **enlaza** con **D-W** en vez de repetirla.

#### Invitación — F4

`inviteId`, `role`, `expiresAt`, `revokedAt`, `uses`, `maxUses`, `createdAt`.
El **código** es `<houseId>|<personId del admin>|<secreto>`, con un secreto de
**32 bytes** al azar en base64url: **solo** sale al crearla, y en el libro solo
se guarda el **hash** del secreto (SHA-256). De 1 a 20 usos y de 1 a 30 días.
El código de **10 caracteres** era el del servidor de Deno
(`core/src/invites.ts`), que no existe en el port: aquí no se usa.

### 4.2 El gasto y su reparto

#### Gasto (`expense`) — F1

| Campo | Tipo | Fase | Notas |
|---|---|---|---|
| `expenseId` | UUID | F1 | Estable. |
| `category` | `"fixed"` \| `"variable"` \| `"assigned"` | F1 | Los **tres de D1** son fijo, variable y **puntual**: el puntual del legado no es una categoría, es `frequency: "once"`. `assigned` (el cuarto tipo, con reparto por pesos) **entra después** (ver **D-L**). |
| `name` | texto | F1 | Lo que se gasta. |
| `amountCents` | entero | F1 | **Céntimos enteros**, nunca decimales. |
| `frequency` | `"monthly"` \| `"bimonthly"` \| `"quarterly"` \| `"semiannual"` \| `"yearly"` \| `"once"` | F1 | Cada cuánto se repite. |
| `startPeriod` | `"YYYY-MM"` | F1 | Desde cuándo. |
| `active` | booleano | F1 | `false` = dejado de prever (`dejar_gasto`, un `expense_updated`). Sacarlo del catálogo es `expense_deleted` (`quitar_gasto`). Qué pasa con sus cargos ya pagados: ver **D-V**. |
| `split` | `"shares"` \| `"income"` | F1 | Los `assigned` llevan su propio reparto: su `split` sale siempre `"shares"`. En F1 solo hay `shares`; el reparto por ingresos, **solo si entra D8, en una fase posterior a F4**. |
| `allocations` | `[{personId, weight}]` | F1 | **El campo existe desde F1 aunque F1 no lo use** (D-L): si no, al llegar el reparto por pesos habría que reescribir un evento publicado. Solo lo llevan los `assigned`. |
| `responsibleMode` | `"all"` \| `"chosen"` | F1 | Quién responde del gasto. |
| `responsibles` | `[{personId, name?, status}]` | F1 | `status`: `pending` / `accepted` / `rejected`. Los responsables **aceptan** su reparto; hasta que aceptan ya cuentan, y quien rechaza sale del reparto. El `pending` lo pone el **gasto** al crearse (o al cambiar los responsables); el `accepted` y el `rejected` los pone `responsibility_changed`. |
| `estimateMinCents` / `estimateMaxCents` | entero \| null | F1 | Margen orientativo del variable. |
| `seasons` | `[{fromMonth, toMonth, amountCents, estimateMinCents, estimateMaxCents}]` | F6 | Temporadas de precios (solo variables). |
| `pendingNameCorrection` | `{id, newName}` \| null | F6 | Corrección de nombre pendiente. |
| `suggestedAmountCents` | entero \| null | F2 (el campo) / F6 (el comando) | Lo real del último pago confirmado, si difiere > 5 % de lo previsto. El **campo** existe desde F2 (en F2 ya hay pagos de los que derivarlo); lo que llega en F6 es el **comando** `precio_sugerido` que lo devuelve. La fórmula del 5 % es una propuesta de **D-Q**: en el legado este campo siempre vale `null`. |

**Reglas.**

- El reparto de un gasto suma **exactamente** su importe (método del resto
  mayor, §4.11).
- Los `assigned` **no** reparten por ingresos: llevan sus propios pesos.
- En un reparto, todos los `personId` tienen que ser **miembros** de la casa.
- Los **responsables** tienen que ser **miembros** de la casa.
- Un gasto `assigned` **solo** tiene reparto propio: sobre otro, error
  `not_assigned`.
- El **previsto** de un mes con temporadas es el de la temporada que cubre ese
  mes; **dos temporadas no comparten meses** (error al solaparse).
- Solo los gastos **variables** admiten temporadas (`seasons_only_variable`).

#### Modos de reparto

| Modo | Peso de cada persona | Fase |
|---|---|---|
| A partes iguales (`shares` sin porcentajes) | 1 | F1 |
| Por porcentajes (`shares` con porcentajes) | su porcentaje (quien no tenga, 0) | F1 (D1) |
| Por ingresos (`income`) | sus ingresos mensuales | **Solo si entra D8, en una fase posterior a F4** |

### 4.3 El cargo (lo que se debe en un mes)

| Campo | Tipo | Fase | Notas |
|---|---|---|---|
| `chargeId` | `"<expenseId>:<YYYY-MM>"` o `"suelto:<paymentId>"` | F1 | El de un gasto es **determinista**: todos los dispositivos generan el mismo sin coordinarse. El **suelto** (el de una compra) lo trae su evento y lleva el id del pago de esa compra, para que dos compras del mismo mes no se pisen. **Ese segundo id es el que propone D-U y está sin decidir**: si D-U se decide en contra, el cargo suelto vuelve a ser `suelto:<YYYY-MM>` (el del legado) y se acepta **una compra por mes y casa**. **La forma de la compra se decide antes de F2** (la escribe `charge_created`), y **F1 no la hereda**: la forma del `Cargo` de F1 no depende de ella. |
| `expenseId` | id \| null | F1 | `null` = cargo suelto (de una compra puntual). |
| `period` | `"YYYY-MM"` | F1 | El mes al que pertenece. |
| `name` | texto | F1 | |
| `category` | categoría | F1 | |
| `amountCents` | entero | F1 | |
| `plannedAmountCents` | entero \| null | F3 | Lo previsto antes de pagar; `null` si está previsto. |
| `postponedTo` | `"YYYY-MM"` \| null | F3 | El mes al que está aplazado. |
| `status` | `"planned"` \| `"paid"` \| `"skipped"` | F1 | |
| `shares` | `[{personId, weight, amountCents}]` | F1 | El peso **congelado** al crearse el cargo. |
| `paymentId` | id \| null | F2 | El pago que lo cubre. |
| `paymentStatus` | `"pending"` \| `"confirmed"` \| null | F2 | |

**Reglas.**

- Un cargo se genera por **frecuencia** desde su `startPeriod`:
  `monthly` = todos los meses; `bimonthly`/`quarterly`/`semiannual`/`yearly` =
  cada 2/3/6/12 meses contando desde `startPeriod`; `once` = solo en
  `startPeriod`. **Nunca antes** de `startPeriod`.
- El **mes efectivo** de un cargo es el mes al que está **aplazado**, o el
  suyo.
- Un cargo **saltado** sale del previsto del mes y **no es deuda**.
- Un cargo **aplazado** sale del previsto del mes original y **no es deuda** en
  el original; aparece en el mes al que se aplazó.
- Un cargo **ya pagado no se mueve** aunque cambie el gasto. Si el gasto se
  **deja de prever** o se **borra**, qué pasa con sus cargos pagados es **D-V**
  (el legado los hace desaparecer).
- Los ids de cargo se generan al plegar, hasta el mes del `now` de la consulta.
- El cargo **suelto** de una compra no se genera al plegar: lo escribe su
  `charge_created`. Su id es `suelto:<paymentId>` **si se acepta D-U** (si no,
  es el `suelto:<YYYY-MM>` del legado) y el `payment_created` de la
  compra lo cubre con `chargeIds: [chargeId]` e `isPurchase: true`.

### 4.4 El dinero de la casa

#### Aportación al bote (`contribution`) — F2

`contributionId`, `personId` (quién aporta), `amountCents`, `note`,
`status` (`pending`/`confirmed`/`rejected`), `createdById` (quién la
registró), `createdAt`, `decidedById`, `decidedAt`, `period` (opcional),
`paidBy` (opcional: quién puso el dinero de verdad, si no es `personId`).

**Reglas.** Solo lo **confirmado** baja el saldo. Lo pendiente va aparte; lo
rechazado no cuenta en nada. Sin cuentas (F1–F3) **confirma quien usa el
dispositivo**; desde F4, **otra persona** (el tesorero) y nunca el mismo que
la registró (`own_needs_other_treasurer`).

#### Pago de gastos (`expensePayment`) — F2

`paymentId`, `expenseId` (o `null` si es compra o cargo suelto),
`isPurchase`, `paidAt` (`"YYYY-MM-DD"`), `note`, `status`,
`amountCents` (la suma de los pagadores), `plannedCents` (la suma de los
cargos que cubre), `differenceCents` (con signo), `payers`
(`[{personId, amountCents, paidBy?}]`, `personId: null` = **el bote**;
`paidBy` = quién puso el dinero de verdad, si no es el propio `personId`), `charges`,
`createdById`, `createdAt`, `decidedById`, `decidedAt`, `reserveId` (de qué
reserva sale, solo si paga desde el bote).

**Reglas.**

- Un pago cubre **cargos del mismo gasto** (o uno suelto): si no, error
  `charges_mixed`.
- Si algún cargo cubierto **ya estaba pagado**: error `charge_already_paid`.
- Quien paga tiene que ser **miembro de la casa** (`payer_not_member`).
- Solo un **tesorero** puede pagar desde el bote (`pot_needs_treasurer`).
- El bote solo puede pagar con lo que hay **libre** (`pot_insufficient`).
- Un pago **marca el cargo como pagado** y cambia el saldo de quien paga.

#### Compra puntual (`purchase`) — F2

Una **compra** = un cargo suelto + su pago, creados **a la vez**, en un solo
paso. La API devuelve `{ charge, payment }`.

#### Saldo (`balance`) — F2

| Cifra | Fórmula |
|---|---|
| `chargedCents` | Suma de las partes de cargo **pagadas** (y las de estado desconocido, que cuentan como deuda). |
| `contributedCents` | Suma de las aportaciones **confirmadas**. |
| `paidOutOfPocketCents` | Suma de lo pagado **de su bolsillo** en pagos **confirmados**. |
| `refundedCents` | Suma de las devoluciones **recibidas** del bote. |
| `pendingCents` | Aportaciones y pagos **pendientes** de confirmar. |
| `balanceCents` | `charged − contributed − paidOutOfPocket + refunded`. **Positivo = debe**; negativo = está a favor. |

**Caja del bote:** `potCents = aportaciones confirmadas − pagado desde el bote − devoluciones`.
`potReservedCents` = lo apartado en reservas. `potFreeCents = potCents − potReservedCents`.
La caja **puede ser negativa**.

**Regla central (la más importante del dinero).** **Solo lo pagado es deuda.**
Lo previsto y lo saltado **no** son deuda de nadie. Los saldos de todas las
personas **más la caja del bote suman cero**.

**Reparto de lo pagado entre las partes.** Las partes se ordenan por
`(period, createdAt, chargeId)` — el desempate por `chargeId` hace que el
resultado no dependa del orden en que lleguen. Lo pagado se reparte de la
parte más antigua a la más nueva, sin pasar de su importe: `status` de la parte
= `paid` (cubierta entera, 0 de 0 también), `partial` (cubierta a medias) o
`pending` (sin cubrir).

### 4.5 Lo previsto y lo pagado (F3)

#### No pagar / aplazar — F3

| Qué | Campo | Regla |
|---|---|---|
| Saltar un cargo | `status = "skipped"` | Sale del previsto del mes y no es deuda. Solo un cargo **previsto** se salta (`charge_not_planned`). |
| Aplazar un cargo | `postponedTo = "<YYYY-MM>"` | Sale del previsto del mes original; cuenta en el mes destino. Solo un cargo **previsto** se aplaza (`charge_not_planned`), y el mes destino tiene que ser **posterior** al original (`validation`). |
| Quitar un aplazamiento | `postponedTo = null` | El cargo vuelve a su mes. Solo un cargo **aplazado** se puede quitar de aplazamiento (`charge_not_postponed`). |

El `charge_skipped` lleva un **alcance** (`scope`), como en el legado:

| `scope` | Qué hace |
|---|---|
| `this_month` | Salta **ese** cargo: sale del previsto del mes y no es deuda. |
| `cancel_recurring` | Salta ese cargo y además se van los cargos **previstos** de ese gasto desde el **mes en curso** en adelante (los meses anteriores se quedan; lo pagado y lo ya saltado no se mueven). En un cargo suelto (el de una compra) es igual que `this_month`. |

Volver a prever (`charge_unskipped`) devuelve **ese** cargo al previsto, con los
pesos de ahora; **no** reactiva lo cancelado: los previstos que se fueron con
el gasto no vuelven.

> **El plegado depende del `now` de la consulta.** Los cargos se generan hasta
> el mes de `now`, y `cancel_recurring` mide el «mes en curso» con ese mismo
> `now`: el estado es una función de `(eventos, now)`. Con el mismo `now` todos
> los dispositivos dan el mismo estado; con `now` distintos, cada uno ve lo
> previsto hasta su mes. Lo pagado y las deudas **no** dependen de `now`.

#### Cuota del mes (`quota`) — F3

Por persona, en un mes:

| Cifra | Fórmula |
|---|---|
| `plannedCents` | Suma de sus partes de cargos **previstos** del mes. |
| `paidCents` | Suma de sus partes de cargos **pagados** del mes. |
| `creditCents` | `max(0, −saldo)` del mes anterior (lo que tenía **a favor**). |
| `dueCents` | `max(0, planned + paid − credit − contributed − paidOutOfPocket)`. |

**Regla.** La cuota cuadra: **lo que falta es lo previsto más lo pagado menos el
crédito menos lo ya puesto en el mes**, y nunca sale negativo. Es la misma cuenta
que hace el legado (`core/src/local/quota.ts`: `plannedCents + paidCents −
creditCents − contributedCents − paidOutOfPocketCents`, con `max(0, …)`). El texto
del criterio de F3 en `docs/roadmap.md` dice «lo previsto **menos** lo pagado»,
que daría otra cuenta: ver la duda **D-X**.

#### Modo de excedente — F3

`surplus` por persona: `"carry"` (se le compensa el mes siguiente) o
`"refund"` (se lo devuelven del bote). Por defecto `"carry"`.

#### Devolución del bote (`refund`) — F3

`refundId`, `personId` (quién recibe), `amountCents`, `note`, `createdById`,
`createdAt`.

**Reglas.** Una devolución **baja** el saldo de quien la recibe y **baja** la
caja del bote. No se puede devolver más de lo que tiene a favor
(`refund_too_big`). Al acabar el mes, hay que devolverle a quien tiene
crédito.

#### Reserva del bote (`reserve`) — F3

`reserveId`, `expenseId` (el gasto para el que se aparta; `null` = reserva
libre), `name`, `targetCents` (el objetivo), `reservedCents` (lo apartado
ahora), `toReplenishCents` (lo que se sacó por una urgencia y hay que
reponer), `missingCents` (`max(0, target − reserved)`), `movements`.

| Movimiento | Qué hace |
|---|---|
| `deposit` | Repone lo que se deba (hasta donde llega) y el importe entero queda apartado. |
| `use` | Lo apartado se gasta para pagar lo reservado. |
| `emergency` | Lo apartado se saca para otra cosa y queda **por reponer**. |

**Reglas.** Apartar dinero en una reserva **no baja la caja del bote**: solo
deja de estar libre. Ni un `use` ni una `emergency` pueden gastar más de lo
que hay apartado (`reserve_insufficient`). Una reserva con dinero o algo por
reponer **no se borra** (`reserve_not_empty`). El desglose de la caja:
`potFree = pot − reservado`.

### 4.6 La cuenta personal (F5)

#### Contacto — F5

`contactId`, `name`, `createdAt`. Gente **sin cuenta**. Un contacto **con deudas
no se puede borrar** (`contact_has_debts`). Dos contactos no pueden tener el
mismo nombre (`contact_exists`).

#### Deuda (`debt`) — F5

`debtId`, `direction` (`"i_owe"` | `"owes_me"`), `counterparty`
(`{kind: "user"|"contact", id, name, username}`), `amountCents`, `repaidCents`
(solo devoluciones **confirmadas**), `remainingCents` (`amount − repaid`),
`note`, `status` (`pending_acceptance` | `open` | `settled` | `rejected`),
`createdById`, `createdAt`, `decidedAt`, `origin`
(`{kind: "contribution"|"expense_payment", houseId, houseName}` | null),
`repayments`.

**Reglas.**

- Con un **contacto**: la deuda nace **abierta**.
- Con una **persona con cuenta**: la deuda nace **pendiente** de que la acepte
  o la rechace.
- La **otra parte** decide: no puede decidir el mismo que la creó
  (`cannot_decide`).
- Solo se **borra** (`debt_deleted`) una deuda **sin decidir**, o una con un
  **contacto** que no tenga ninguna devolución; y solo quien la creó. Las que
  **nacen en la casa** no se borran nunca. Todo lo demás es
  `cannot_delete_debt`.
- Una deuda **abierta** se **salda** sola cuando lo devuelto confirmado cubre su
  importe (`status: "settled"`, derivado: no hay un `kind` para saldar).
- Resumen de la cuenta personal: `owedToMeCents`, `iOweCents`,
  `netCents = owedToMe − iOwe`, con el desglose por contraparte.

#### Devolución de una deuda (`repayment`) — F5

`repaymentId`, `amountCents`, `paidAt` (`"YYYY-MM-DD"`), `note`, `status`
(`pending` | `confirmed` | `rejected`), `createdById`.

**Reglas.** Las registra quien **cobra** y **cuentan**; las registra quien
**debe** y quedan **pendientes** hasta que la otra parte las confirma. No se
puede devolver más de lo que queda por pagar (`repayment_too_big`).

#### Deudas que nacen en la casa — F5

Cuando alguien paga la parte de **otra** persona, nace una deuda entre las dos
(la otra parte la acepta o la rechaza). Vive en el libro `pair:<a>:<b>`.

### 4.7 El mes, los planes y las temporadas (F6)

#### Plan de pagos (`paymentPlan`) — F6

`planId`, `personId` (a quién es el plan), `totalCents` (lo que tenía que
poner), `paidCents` (lo que ha puesto), `status` (`active` | `completed`),
`createdAt`, `createdById`, `installments`.

Cada plazo: `position` (1, 2, 3…), `amountCents`, `dueOn` (`"YYYY-MM-DD"`),
`paidCents` (lo cubierto), `status` (`paid` | `pending` | `late`).

**Reglas.**

- Los plazos tienen que **sumar lo que la persona tiene que poner**
  (`installments_total`).
- Una persona solo puede tener **un plan** a la vez (`payment_plan_exists`).
- El lo puesto se reparte entre los plazos **en orden**, sin pasar del importe
  de cada uno. Un plazo está `paid` cuando lo puesto llega a la suma
  acumulada de ese plazo y los anteriores; `late` si no está cubierto y su día
  **ya pasó** (comparación por día de calendario, no por instante); si no,
  `pending`.
- Un plan **no cambia ninguna cuenta**: solo dice cuánto y para cuándo. Lo
  pone un admin; lo ven el admin y la persona.

#### Temporadas (`season`) — F6

`fromMonth` (1–12), `toMonth` (1–12), `amountCents`, `estimateMinCents`,
`estimateMaxCents`.

**Reglas.** Si `toMonth < fromMonth`, la temporada **pasa por enero**
(noviembre–febrero: 11, 12, 1, 2). **Dos temporadas no comparten meses**. El
previsto de un mes es el de la temporada que lo cubre, o el del gasto si ese
mes no está en ninguna.

#### Corrección de nombre — F6

`correctionId`, `target` (`"expense"` | `"charge"`), `expenseId`, `chargeId`,
`oldName`, `newName`, `chargesCount`, `status`
(`pending` | `approved` | `rejected`), `requestedById`, `decidedById`,
`createdAt`, `decidedAt`.

**Reglas.** Lo pide alguien y **lo aprueba otra persona de la casa**: quien
pide no puede aprobar (`own_correction`). Solo una corrección pendiente a la
vez (`correction_pending`). Lo **pagado no se cambia**: se cambia **el
nombre** del gasto o del cargo, y de los cargos **pagados** que le
corresponden.

#### Precio sugerido — F2 (el dato) / F6 (el comando)

`suggestedAmountCents`: lo real por cargo, según el **último pago confirmado**
del gasto, cuando se diferencia en **más del 5 %** de lo previsto. `null` si
no hay nada que sugerir.

### 4.8 El historial y los avisos (F2)

#### Suceso de historial — F2

`eventId`, `kind` (ver §5), `actor` (quien lo hizo; `null` = el servidor), `data`
(campos opcionales: `name`, `amountCents`, `period`, `category`, `role`,
`count`, …), `createdAt`.

El historial sale **del libro**: son sus eventos válidos, del más nuevo al más
antiguo. **En local no hay páginas**: es el libro entero (en el legado, tampoco). La
paginación era del servidor de Deno, que ya no existe; si alguna vez hace falta
(casas muy grandes), se pagina en la **interfaz**, no en el backend.

#### Cambio propio no contado — F2 (el dato), F4 (el aviso)

Fila con el `eventId`, el `kind` y el `code` del rechazo. Solo los **propios**:
lo de otra persona no se le enseña a esta. La interfaz avisa y puede
descartarlo.

**Fase.** El **dato** existe desde que hay un plegado que rechaza (F1: un evento
inválido se queda en el libro con su `code`). Lo que el roadmap entrega en **F4** es
el **aviso** («avisos de los cambios propios que no han contado»): hasta F3 no hay
varias personas escribiendo a la vez, así que casi nunca hay un rechazo propio, y por
eso la pantalla de aviso no hace falta antes.

#### Posible duplicado — F2 (el cálculo), F4 (el aviso)

Dos sucesos parecidos que acaban contando. **Nunca se borra nada solo**: se
marcan y la persona decide.

**Fase.** Igual que el anterior: la **comparación** se puede hacer en F2 (es una
función pura de los eventos), pero el roadmap la entrega en **F4**, porque es un
aviso sobre lo que hacen **varias personas a la vez**.

### 4.9 La sincronización y la cuenta (F4)

#### Estado de un cambio (hasta dónde ha llegado) — F4

Dos columnas por cambio propio:

| Columna | Significado |
|---|---|
| **Tus dispositivos** | Si ya lo tienen **todos** tus dispositivos. |
| **La casa** | Si ya lo tiene **al menos uno** de los dispositivos de cada miembro. |

Un cambio es **definitivo** cuando el resumen de todos los dispositivos
**activos** lo cubre y este dispositivo tiene todo lo que esos resúmenes
dicen. Un dispositivo **activo** es de alguien que es miembro y con señales en
los últimos **60 días**. Un dispositivo que **nunca** ha mandado un resumen no
se conoce, así que no cuenta.

#### Dispositivo (la entidad) — F4

`deviceId`, `personId` (de quién es), `lastSeenAt` (cuándo se le vio por última
vez: es lo que decide si está **activo**, con la regla de los 60 días), y lo que
tiene y lo que le falta (lo que el mapa llama «los resúmenes»).

En F1–F3 el dispositivo **solo existe como `deviceId` local** (el del `Event.device`):
no hay cuentas ni resúmenes. La entidad llega en F4.

#### Resumen (`versions`) — F4

Por libro, el último `seq` de cada `(author, device)`, con su `deviceId` y su
`at`. Se mandan al abrirse y luego **una vez al día** (y tras recibir o crear
eventos, como mucho uno cada **30 s** por libro).

#### Cuenta real — F4

`personId`, `signingPublicKey` (clave de firma Ed25519), `encryptionPublicKey`
(clave de cifrado X25519), `passwordHash` (contraseña: PBKDF2-SHA256, 600 000
iteraciones), `recoveryFile` (archivo de recuperación), `personCode` (código de
persona), `trustedContact` (contacto de confianza), `age` (años, entero; ver
«Comprobación de edad»).

**Comprobación de edad.** La cuenta guarda `age` (años, entero), como el legado
(`core/src/local/account.ts`: va en el sobre de la cuenta, cifrado con la
contraseña). La **recibe el comando `crear_cuenta`** y la **valida el backend**:
18 o más, o 16 y 17 con `emancipado: true`; con menos, `validation` con el campo.
`emancipado` es un dato de entrada: no se guarda. En el legado esta regla vive en
la interfaz (`app/src/pantallas/acceso.tsx`); en el port no puede, porque la
interfaz no valida reglas de negocio. El archivo de recuperación no lleva la edad
(como en el legado): si la cuenta vive en el almacén del aparato, un dispositivo
nuevo que entra con el archivo no la sabe (**D-M**).

#### Entrada en la casa — F4

Con **código de persona** (el admin lo pega) o con **código de invitación**
(también en QR). Roles: `admin`, `editor`, `member`; tesorero aparte. Más de
una casa por persona.

#### Compatibilidad — F4

`status()`: el estado de compatibilidad (al día, hay cambios de una versión más
nueva, necesita actualizar). `book_requires` (§8).

### 4.10 Los tickets (F8)

#### Ticket — F8

`ticketId`, `shop` (tienda), `date`, `totalCents`, `items`
(`[{name, amountCents, target}]`).

El array se llama **`items`**, como en el legado y como recomienda **A-6**: es el
campo opcional del evento de la compra, no una entidad aparte. **Cada `item`
lleva su `target`** (a qué casa va), que es lo que permite partir el ticket en
una compra por casa.

`target` de cada producto: una **casa**, **«Lo mío»** (la cuenta personal) o
**«Fuera»**. Al guardar, **cada casa recibe una compra con la suma de sus
productos y solo sus productos**: ninguna casa ve lo que se puso en otra.

**Reglas.** La suma de los productos tiene que cuadrar con el `totalCents` leído, o la
app **avisa antes de guardar** (`purchase_items_mismatch`). La imagen **no sale del
dispositivo**. Los PDF con texto se leen **sin OCR**.

**Dónde se guarda.** El ticket **no es una entidad del libro**: es un **campo
opcional** `ticket` del `charge_created` de la compra (F8), con la tienda, la fecha
y **solo** los productos de esa casa. El **nombre acortado** va en el libro `me:`
(`short_name_saved`, F8). **La foto nunca se guarda**: sale del dispositivo y no
entra en ningún libro (ver **D-G**).

> **El destino «Lo mío»**: un producto apuntado a «Lo mío» es una compra de la
> **cuenta personal**, no de una casa. Como el libro `me:` no tiene eventos de
> compra, **hay que decidir** si «Lo mío» genera una compra en el libro `me:` (con su
> propio `kind`, como `personal_purchase_created`) o si en F8 «Lo mío» **solo**
> guarda los nombres acortados y **no** crea una compra. Ver **D-T**.

#### Nombre acortado — F8

Lo que la persona llama a cada producto, recordado **en su cuenta personal**
(en todos sus dispositivos, **nunca** en las casas), con la **última casa
elegida**. Vive en el libro `me:`.

### 4.11 Las reglas del dinero, en una tabla

| Regla | Dónde | Fase |
|---|---|---|
| El dinero va en **céntimos enteros** | todos los módulos | F1 |
| El reparto por pesos suma **exactamente** el importe (resto mayor) | `split` | F1 |
| El reparto es por **resto mayor**: los céntimos sobran van **de uno en uno** a las partes con **mayor resto**; a igual resto, a la que va **antes en la lista** | `split` | F1 |
| Los pesos y los importes tienen que ser enteros seguros ≥ 0 | `split` | F1 |
| Si todos los pesos son 0, o no hay participantes, el reparto **no se puede calcular** | `split` | F1 |
| El mes es `"YYYY-MM"`, el día es `"YYYY-MM-DD"` | `period` | F1 |
| El mes de un gasto variable es el de la **temporada** que lo cubre | `plan-pago` | F6 |
| **Solo lo pagado es deuda** | `balance` | F2 |
| Los saldos + la caja del bote = **cero** | `balance` | F2 |
| La caja del bote **puede ser negativa** | `balance` | F2 |
| Apartar en una reserva **no baja la caja**, solo la deja de estar libre | `reserve-totals` | F3 |
| La cuota: lo que falta = previsto + pagado − crédito − lo ya puesto en el mes (`max(0, …)`, nunca negativo) | `quota` | F3 |
| Un plan de pagos **no cambia ninguna cuenta** | `payment-plans` | F6 |
| Dos temporadas **no comparten meses** | `plan-pago` | F6 |
| La devolución **baja** el saldo de quien la recibe y la caja del bote | `refunds` | F3 |
| Lo pagado no se cambia; **el nombre sí** | `charges` | F6 |
| Un **contacto** con deudas no se puede borrar | `personal` | F5 |
| Un **miembro** con saldo pendiente no se puede quitar de la casa | `house` | F2 |

### 4.12 Los ajustes visuales (F9)

Tamaño de letra **por partes** (títulos, importes, texto), contraste, y menos
movimiento.

**Dónde se guardan.** En el **libro `me:`** (el `kind` `settings_changed`), que
existe desde F1: así valen en **todos los dispositivos de la persona** sin
migración, y si F9 va antes de F4, el libro `me:` del aparato **es** el de la
cuenta cuando esta llegue. Ver **D-F** (dónde) y **D-R** (cuándo se declara el
tipo).

**«Restablecer ajustes»** siempre alcanzable, aunque un ajuste lo haya dejado
todo inservible.

### 4.13 El «quién» de cada cosa: el autor del evento

Varias entidades llevan campos de «quién» y de «cuándo»:

| Entidad | Quién (el `author` del evento) | Cuándo (el `at` del evento) |
|---|---|---|
| Aportación | `createdById` (`contribution_created`), `decidedById` (`contribution_confirmed` / `contribution_rejected`) | `createdAt`, `decidedAt` |
| Pago | `createdById` (`payment_created`), `decidedById` (`payment_confirmed` / `payment_rejected`) | `createdAt`, `decidedAt` |
| Reserva | `createdById` (`reserve_created`) | — |
| Devolución | `createdById` (`refund_created`) | `createdAt` |
| Deuda | `createdById` (`debt_created`) | `createdAt`, `decidedAt` (`debt_accepted` / `debt_rejected`) |
| Plan de pagos | `createdById` (`payment_plan_created`) | `createdAt` |
| Corrección de nombre | `requestedById` (`name_correction_requested`), `decidedById` (`name_correction_approved` / `name_correction_rejected`) | `createdAt`, `decidedAt` |
| Casa | `createdById` (`house_created`) | — |

**Regla.** Los campos de «quién» **no se guardan aparte**: **son el `author` del
evento** que creó la cosa o que la decidió (§3.2); los de «cuándo» son el `at` de ese
mismo evento. El plegado los saca de ahí.

**Por qué está escrito.** Las reglas «nadie decide lo suyo» —`not_creator`,
`own_needs_other_treasurer`, `own_correction`— **necesitan** saber quién creó lo que
se está decidiendo. Si el «quién creó» no estuviera en el evento, esas reglas no se
podrían aplicar en F2, F4 ni F6 sin **reescribir** los eventos ya publicados (que no
se reescriben nunca). Por eso el `author` está en el formato del evento **desde F1**
(§3.2) y por eso **ningún evento lleva un campo `createdById`**: no hace falta.

---

## 5. El catálogo del registro de cambios

El **registro de tipos** (`REGISTRY`) es la lista de los `kind` de suceso que
**conoce esta versión**, por tipo de libro, con el **nivel de protocolo** en el
que apareció cada uno y si es **crítico**.

- **Nivel de protocolo** (`CORE_PROTOCOL`): sube cada vez que una versión añade
  un tipo de evento, de libro o de mensaje.
- **Crítico**: si una versión que no lo conoce **enseñaría algo falso**
  (cambia dinero, saldos, miembros o permisos). Un tipo no crítico se puede
  **ignorar** sin más.

> **Cómo se lee la columna «Fase» de las tablas de este §5.** Es la fase en la que
> el `kind` **existe en el formato** (la primera vez que se puede escribir), que no
> siempre es la fase en la que **se usa**. Por eso hay dos matices:
>
> - **`F1 (se aplica en F4)`**: el `kind` y su campo existen desde F1, pero **la regla
>   que lo hace valer** entra más tarde. Es la decisión **D-C**: si el `member_added`
>   de F1 no llevara el rol, al llegar a F4 habría que **reescribir un evento ya
>   publicado**, y los eventos no se reescriben nunca.
> - **`F4`**: el `kind` **nace** en esa fase y no existe antes.
>
> El `kind` se **declara** en el registro desde la fase en que nace; si nace en F1,
> una versión de F1 ya lo conoce y no lo trata como «de una versión más nueva».

**La columna `proto` es una propuesta de este mapa, no un valor heredado.** En el
legado **todos** los `kind` valen `1`: `unKind()` los crea con `proto: 1`
(`core/src/local/registry.ts`) y `CORE_PROTOCOL` es `1`, así que no hay ningún
`kind` del legado con `proto` 2..7. Lo que propone el mapa es que el `proto` de
cada `kind` sea **el nivel de la fase en la que nace**: **F1 = 1, F2 = 2, F3 = 3,
F4 = 4, F5 = 5, F6 = 6 y F8 = 7**. **F7 no añade ningún `kind`** (es un canal más) y
**F9 tampoco** (`settings_changed` se declara en F1, D-R): se quedan en 6 y en 7.
Es el nivel del protocolo en el que se declara el `kind`, que ya no cambia. Si D-A no
se acepta, esta columna no cambia: lo que se separa es la versión del esquema del
almacén.

Un `kind` con `proto` **mayor** que el nivel de la app es «de una versión más
nueva»: se guarda y no cuenta (§8). Un `kind` con `proto` **menor o igual** se
conoce, aunque la regla que lo hace valer llegue en una fase posterior.

### 5.1 Los tipos de libro

| Prefijo | Contenido | Fases |
|---|---|---|
| `house:` | La casa y todo lo suyo | F1 |
| `me:` | La cuenta personal de la persona | F1 (vacío) → F5 (relleno) → F8, F9 |
| `pair:` | La deuda entre dos personas | F1 (el **tipo**; el libro se crea en F5, la primera vez que hace falta) |

### 5.2 Los `kind` del libro `house:`

La columna **datos** es lo que se escribe **de verdad** en el evento (no lo que
se lee): si un campo no aparece ahí, no existe en el port.

| `kind` | Qué pasa | Datos que se escriben | Crítico | Fase | `proto` |
|---|---|---|---|------|
| `house_created` | Se crea la casa | `name`, `epoch` (la época inicial de la clave: `1`), `signingPublicKey`, `encryptionPublicKey` | no | F1 | 1 |
| `house_renamed` | Cambia el nombre de la casa | `name` | no | F1 | 1 |
| `house_split_changed` | Cambia el modo de reparto | `fixedSplit?`, `variableSplit?` (`income` \| `shares`) | **sí** | F1 | 1 |
| `house_shares_changed` | Cambian los porcentajes de la casa | `shares: null \| [{personId, percent}]` (`null` = a partes iguales exactas) | **sí** | F1 | 1 |
| `house_own_only_changed` | Cambia «cada uno ve solo lo suyo» | `ownOnly: boolean` | **sí** | F4 (D8: solo si entra; el efecto es posterior a F4) | 4 |
| `member_added` | Se añade un miembro | `personId`, `role`, `name?`, `signingPublicKey`, `encryptionPublicKey` | **sí** | F1 (el admin lo escribe por nombre; en F4 también con el código de persona. `name` es de D-I: en F1–F3 lo escribe el admin; en F4 lo firma la persona con `member_profile`) | 1 |
| `member_joined` | Alguien entra con un código | `personId`, `role`, `signingPublicKey`, `encryptionPublicKey` | **sí** | F4 | 4 |
| `invite_used` | Se usa una invitación | `inviteId`, `personId` | **sí** | F4 | 4 |
| `member_removed` | Se quita a un miembro | `personId` | **sí** | F1 | 1 |
| `member_left` | Alguien sale de la casa | `personId` | **sí** | F1 (la acción es de F4: sin cuentas, «salir» es quitarse y ya) | 1 |
| `member_role_changed` | Cambia el rol | `personId`, `role` | **sí** | F1 (se aplica en F4) | 1 |
| `member_treasurer_changed` | Cambia el tesorero | `personId`, `isTreasurer` | **sí** | F1 (se aplica en F4) | 1 |
| `member_participation_changed` | Cambia si participa | `personId`, `participates` | **sí** | F1 | 1 |
| `member_surplus_changed` | Cambia el modo de excedente | `personId`, `mode` (`carry` \| `refund`) | **sí** | F1 (el efecto es de F3) | 1 |
| `member_profile` | Cada persona **firma su nombre** en cada casa | `name` | no | F1 (el firma es de F4) | 1 |
| `demotion_scheduled` | Baja de admin programada (24 h) | `personId`, `to`, `effectiveAt` | **sí** | F1 (la regla es de F4) | 1 |
| `demotion_cancelled` | Se cancela la baja | `personId` | **sí** | F1 (la regla es de F4) | 1 |
| `key_rotated` | Rota la clave de casa (época nueva) | `epoch` (y `sealed{}` **solo si** en F4 se decide que la clave sellada va en el evento; ver §5.8) | **sí** | F4 | 4 |
| `person_rekeyed` | Se recupera la cuenta con el contacto de confianza | `personId`, `signingPublicKey`, `encryptionPublicKey` | **sí** | F4 | 4 |
| `person_linked` | Se vincula una persona virtual con su cuenta real (mismo `personId`) | `personId`, `signingPublicKey`, `encryptionPublicKey` | **sí** | F4 (a añadir, ver **D-N**) | 4 |
| `invite_created` | Se crea una invitación | `inviteId`, `role`, `expiresAt`, `maxUses`, `hash` | no | F4 | 4 |
| `invite_revoked` | Se revoca una invitación | `inviteId`, `revokedAt` | no | F4 | 4 |
| `income_updated` | Se actualizan los ingresos (cifrados) | `personId`, `sealed` | **sí** | F4 (D8: el valor `income` es posterior) | 4 |
| `expense_created` | Se añade un gasto | `expenseId`, `category`, `name`, `amountCents`, `frequency`, `startPeriod`, `allocations?`, `responsibles[] {personId, name?, status}` (`status`: `pending`), `estimateMinCents?`, `estimateMaxCents?`, `seasons?`, `split` | **sí** | F1 (`seasons` es de F6) | 1 |
| `expense_updated` | Se cambia un gasto | `expenseId` + los opcionales que cambian (`seasons?` entre ellos, desde F6) | **sí** | F1 | 1 |
| `expense_deleted` | Se borra un gasto | `expenseId` | **sí** | F1 | 1 |
| `allocations_updated` | Cambia el reparto de un gasto | `expenseId`, `allocations[] {personId, weight}` | **sí** | F1 | 1 |
| `responsibility_changed` | Cambian los responsables | `expenseId`, `personId`, `status` (`accepted` \| `rejected`) | **sí** | F4 | 4 |
| `charge_created` | Se crea el **cargo suelto** de una compra | `chargeId`, `name`, `category`, `amountCents`, `period`, `allocations?`, `ticket?` (`shop`, `date`, `totalCents`, `items[] {name, amountCents, target}`) | **sí** | F2 (`ticket` es de F8) | 2 |
| `charge_skipped` | Se salta un cargo | `chargeId`, `scope` (`this_month` \| `cancel_recurring`) | **sí** | F3 | 3 |
| `charge_unskipped` | Se vuelve a poner un cargo | `chargeId` | **sí** | F3 | 3 |
| `charge_postponed` | Se aplaza un cargo | `chargeId`, `toPeriod` | **sí** | F3 | 3 |
| `charge_unpostponed` | Se quita el aplazamiento | `chargeId` | **sí** | F3 | 3 |
| `payment_created` | Se registra un pago | `paymentId`, `isPurchase`, `paidAt`, `chargeIds[]`, `payers[] {personId\|null, amountCents, paidBy?}`, `note?`, `reserveId?` (de qué reserva sale, solo si paga desde el bote), `shares[]?` (las partes congeladas de cada cargo que cubre, solo si se acepta **D-V**) | **sí** | F2 (`reserveId` es de F3) | 2 |
| `payment_confirmed` | Se confirma un pago | `paymentId` | **sí** | F2 | 2 |
| `payment_rejected` | Se rechaza un pago | `paymentId` | **sí** | F2 | 2 |
| `payment_deleted` | Se borra un pago | `paymentId` | **sí** | F2 | 2 |
| `contribution_created` | Se pone dinero en el bote | `contributionId`, `personId`, `amountCents`, `period`, `note?`, `paidBy?` | **sí** | F2 | 2 |
| `contribution_updated` | Se cambia una aportación | `contributionId`, `amountCents?`, `note?` | **sí** | F2 | 2 |
| `contribution_confirmed` | Se confirma una aportación | `contributionId` | **sí** | F2 | 2 |
| `contribution_rejected` | Se rechaza una aportación | `contributionId` | **sí** | F2 | 2 |
| `contribution_deleted` | Se quita una aportación | `contributionId` | **sí** | F2 | 2 |
| `refund_created` | Se devuelve dinero a alguien | `refundId`, `personId`, `amountCents`, `note?` | **sí** | F3 | 3 |
| `reserve_created` | Se crea una reserva | `reserveId`, `expenseId?`, `name?`, `targetCents?` | **sí** | F3 | 3 |
| `reserve_updated` | Se cambia una reserva | `reserveId`, `name?`, `targetCents?` | **sí** | F3 | 3 |
| `reserve_deleted` | Se borra una reserva | `reserveId` | **sí** | F3 | 3 |
| `reserve_deposit` | Se aparta dinero en una reserva | `reserveId`, `movementId`, `amountCents`, `note?` | **sí** | F3 | 3 |
| `reserve_use` | Se paga con una reserva | `reserveId`, `movementId`, `amountCents`, `note?` | **sí** | F3 | 3 |
| `reserve_emergency` | Se saca dinero de una reserva por una urgencia | `reserveId`, `movementId`, `amountCents`, `note?` | **sí** | F3 | 3 |
| `payment_plan_created` | Se pone un plan de pagos | `planId`, `personId`, `totalCents`, `installments[] {amountCents, dueOn}` | **sí** | F6 | 6 |
| `payment_plan_cancelled` | Se quita un plan de pagos | `planId` | **sí** | F6 | 6 |
| `name_correction_requested` | Se pide corregir un nombre | `correctionId`, `target`, `expenseId`, `chargeId`, `oldName`, `newName` | **sí** | F6 | 6 |
| `name_correction_approved` | Se aprueba la corrección | `correctionId` | **sí** | F6 | 6 |
| `name_correction_rejected` | Se rechaza la corrección | `correctionId` | **sí** | F6 | 6 |

> **Las claves de F1–F3.** `signingPublicKey`, `encryptionPublicKey` y `sealed`
> van **vacías** hasta F4: no hay claves ni cifrado (D-O). Los campos están en el
> formato desde F1 para que F4 no tenga que reescribir ningún evento.

> **Las dos filas de D8** (`house_own_only_changed` e `income_updated`) están
> **condicionales**. D8 deja pendientes el reparto por ingresos y «cada uno ve solo
> lo suyo», y dice que, si entran, sería **en una fase posterior a F4**. El `kind` se
> declara en F4 (con su `proto` 4), pero **no tiene escritor ni regla** hasta que D8
> se decida: si D8 se descarta, la fila sale del registro y no pasa nada; si entra,
> el escritor y la regla son de la fase en que entre.

### 5.3 Los `kind` del libro `me:`

| `kind` | Qué pasa | Datos que se escriben | Crítico | Fase | `proto` |
|---|---|---|---|------|
| `contact_created` | Se crea un contacto | `contactId`, `name` | no | F5 | 5 |
| `contact_renamed` | Se renombra un contacto | `contactId`, `name` | no | F5 | 5 |
| `contact_deleted` | Se borra un contacto | `contactId` | no | F5 | 5 |
| `debt_created` | Se crea una deuda **con un contacto** | `debtId`, `counterpartyId`, `direction`, `amountCents`, `note?` | no | F5 | 5 |
| `debt_deleted` | Se borra una deuda | `debtId` | no | F5 | 5 |
| `repayment_created` | Se registra una devolución | `repaymentId`, `debtId`, `amountCents`, `paidAt`, `note?` | no | F5 | 5 |
| `short_name_saved` | Se recuerda un nombre acortado | `key`, `name`, `lastHouseId?` | no | F8 | 7 |
| `settings_changed` | Se cambian los ajustes visuales | `titles`, `amounts`, `text`, `contrast`, `lessMotion` | no | F1 (el tipo) / F9 (el uso). Ver **D-R** | 1 |

> **Los campos van en inglés**, como todos los del registro (`contactId`,
> `name`, `amountCents`…): son formato de datos, no textos de la interfaz
> (A-3 de `docs/mapa/arquitectura.md`).

### 5.4 Los `kind` del libro `pair:`

| `kind` | Qué pasa | Datos que se escriben | Crítico | Fase | `proto` |
|---|---|---|---|------|
| `debt_created` | Se crea una deuda **con una persona** | `debtId`, `counterpartyId`, `direction`, `amountCents`, `note?` | no | F5 | 5 |
| `debt_accepted` | La otra parte la acepta | `debtId` | no | F5 | 5 |
| `debt_rejected` | La otra parte la rechaza | `debtId` | no | F5 | 5 |
| `repayment_created` | Se registra una devolución | `repaymentId`, `debtId`, `amountCents`, `paidAt`, `note?` | no | F5 | 5 |
| `repayment_confirmed` | Se confirma la devolución | `debtId`, `repaymentId` | no | F5 | 5 |
| `repayment_rejected` | Se rechaza la devolución | `debtId`, `repaymentId` | no | F5 | 5 |
| `debt_deleted` | Se borra la deuda | `debtId` | no | F5 | 5 |

> **La misma forma de `datos` sirve para los dos libros**; lo que cambia es el
> **estado inicial**: en `me:` la deuda con un contacto nace `abierta`; en
> `pair:` nace `pendiente_aceptacion`. La `direction` del libro `pair` es la
> **del autor del suceso** (el acreedor la ve invertida).

### 5.5 Lo de la maquinaria que **no** son eventos de libro

| Qué es | Dónde vive | Fase |
|---|---|---|
| `book_requires` | **Sí es un suceso**: va dentro del libro que lo necesita, con `{proto, reason}`. **Lo firma el núcleo**, nunca la persona. **No** está en el `REGISTRY` de tipos (ningún reductor lo pliega, y así no sale en el historial): el motor de libros lo reconoce por su `kind`. | F1 (el motor lo reconoce) / F4 (se usa) |
| La confirmación de «estoy al día» | **En el almacén**, no en un libro: es del **dispositivo**, no de la casa. Dos lecturas separadas una hora (la hora del servidor). | F4 |
| Los mensajes que no se entienden | **En el almacén** (y en los «apartados»), no en un libro: son mensajes del buzón o del canal, no sucesos. | F4 |
| Los mensajes de popdata (`mail_available`, `challenge`, `pong`, `ready`, `signal`, `stored`, `turn`) | **No son eventos de libro**: son mensajes del protocolo. | F4 |

> **Por qué importa la diferencia**: un suceso va **dentro** de un libro, se **firma** y
> se **plica**; lo de la maquinaria va en el **almacén**, es **del aparato** y **no se
> sincroniza**. Meter lo segundo en el registro de sucesos haría que una versión vieja
> creyera que hay un tipo de suceso que no existe.

### 5.6 Lo que **no** necesita un evento propio

Estas cosas del roadmap **no son eventos**: se **derivan** del estado. Es
importante saberlo, porque un evento de más es un evento que hay que mantener.

| Qué | Fase | Por qué no es un evento |
|---|---|---|
| **Los cargos de cada mes** | F1 | Se **calculan** al plegar, con id determinista `<expenseId>:<YYYY-MM>`. |
| **El saldo de cada persona** | F2 | Se **deriva** de los cargos pagados, las aportaciones y los pagos. |
| **La caja del bote** | F2 | Se **deriva** de las aportaciones, los pagos y las devoluciones. |
| **La cuota del mes** | F3 | Se **deriva** de los cargos del mes y del crédito anterior. |
| **El precio sugerido** | F2 (el dato) / F6 (el comando) | Se **deriva** de los pagos confirmados (en el legado siempre es `null`). El dato se puede derivar desde F2; lo que llega en F6 es el comando que lo devuelve. |
| **Las deudas que nacen en la casa** | F5 | Se **derivan** de `contribution_created` / `payment_created` con `paidBy`. Ver las dudas **D-K** (si nace pendiente o hecha) y **D-H** (dónde vive). |
| **La sincronización por QR en red local** | F7 | Es **un canal más**: el modelo no cambia. |
| **«Ids quemados»** (no reutilizar ids) | F1 | No es un evento: es una tabla del almacén. |

### 5.6.1 El almacén del dispositivo (F1) y su versión de esquema

El roadmap entrega en F1 «el almacén local con esquema versionado (versión 1), el
mecanismo de migración con su prueba y un almacén de ejemplo congelado». Eso **no** es
un evento: es el **almacén**, y su detalle está en `docs/mapa/arquitectura.md` §2 y en
`docs/uml/F0/backend.md` §4. Lo que el **modelo** fija es:

| Qué | Regla | Fase |
|---|---|---|
| La versión del esquema | El almacén guarda su número (`SCHEMA_VERSION`). Al abrirlo se aplican **en orden** las migraciones que falten; si una falla, **no se cambia nada**. Un almacén **más nuevo** que la de la app **se rechaza sin escribir**. | F1 |
| El **libro** es el estado | El almacén guarda **libros** (eventos), no tablas de negocio. El estado se **deriva**; si algo se estropea, se tira y se vuelve a plegar. | F1 |
| Los **libros congelados** | Cada versión publicada deja en el repositorio un libro de ejemplo con el estado que debe dar. Toda versión nueva lo tiene que **plegar igual**. | F1 |

> **La versión del esquema y el nivel del protocolo (`CORE_PROTOCOL`)**: ver **D-A**,
> que propone que sean **la misma cosa** (el almacén guarda libros, no tablas).

### 5.7 Los `kind` del servidor de Deno que **no** existen en el port

La lista `HouseEventKind` del legado está copiada del servidor de Deno. Estos
`kind` **no existen** en el port, y su sustituto es:

| Kind del servidor | Sustituto en el port | Fase |
|---|---|---|
| `house_updated` | `house_renamed` + `house_split_changed` + `house_shares_changed` + `house_own_only_changed` (D8) | F1/F4 |
| `member_updated` | `member_role_changed` + `member_treasurer_changed` + `member_participation_changed` + `member_surplus_changed` + `demotion_*` | F1/F4 |
| `charges_generated` | **ninguno**: los cargos se calculan al plegar | F1 |
| `charge_updated` | `charge_postponed` / `charge_unpostponed` | F3 |
| `charge_deleted` | **ninguno**: `charge_skipped` marca, no borra | F3 |
| `purchase_created` | **ninguno**: una compra = `charge_created` + `payment_created` con `isPurchase: true` | F2 |
| `responsibility_accepted` / `responsibility_rejected` | `responsibility_changed` (con `status`) | F4 |

**Y al revés**: estos **19** `kind` del registro local del legado
(`core/src/local/registry.ts`) **no** están en la lista del servidor
(`HouseEventKind`, `core/src/types.ts`) y **sí** existen en el port. Son **todos**
y solo estos:

| `kind` | Tipo de libro en el legado | Fase |
|---|---|---|
| `invite_used` | `house:` | F4 |
| `member_left` | `house:` | F1 (la acción es de F4) |
| `invite_created` | `house:` | F4 |
| `member_surplus_changed` | `house:` | F1 |
| `house_own_only_changed` | `house:` | F4 (D8) |
| `contribution_updated` | `house:` | F2 |
| `reserve_updated` | `house:` | F3 |
| `reserve_deleted` | `house:` | F3 |
| `reserve_use` | `house:` | F3 |
| `debt_deleted` | `house:`, `me:`, `pair:` | F5 |
| `contact_created` | `me:` | F5 |
| `contact_renamed` | `me:` | F5 |
| `contact_deleted` | `me:` | F5 |
| `debt_created` | `me:`, `pair:` | F5 |
| `repayment_created` | `me:`, `pair:` | F5 |
| `debt_accepted` | `pair:` | F5 |
| `debt_rejected` | `pair:` | F5 |
| `repayment_confirmed` | `pair:` | F5 |
| `repayment_rejected` | `pair:` | F5 |

> **Los 19, sin excepción.** El registro local tiene **63** `kind` distintos
> repartidos en `house:` (54), `me:` (6) y `pair:` (7); de ellos, **44** están
> también en `HouseEventKind` (52 nombres) y estos **19** son la diferencia. Los
> nombres y el recuento se comprobaron con un script sobre
> `core/src/local/registry.ts` y `core/src/types.ts`; no están escritos a mano.

> **Por qué 19 y no 23**: tres de ellos (`debt_deleted`, `debt_created` y
> `repayment_created`) viven **en dos o tres libros** a la vez, así que el
> registro tiene 23 *entradas* que el servidor no conoce, pero solo **19**
> *nombres* distintos. La tabla cuenta **nombres**.

> **`debt_deleted` en el libro `house:`**: sobrante del legado (las deudas no
> viven ahí y no hay escritor). En el port **se limpia** del registro del libro
> `house`; vive solo en `me:` y `pair:` (ver §5.8).

**Y los que no están en ninguno de los dos**: `short_name_saved` (F8) y
`settings_changed` (F9) **no existen en el legado** (ni en `core/`, ni en `app/`,
ni en `docs/legado-ts/`): son nuevos del port, como dice **D-R**.

### 5.8 Los huecos del legado que el port tiene que cerrar

| Hueco | Qué hay que decidir |
|---|---|
| `reserve_use` está en el registro y lo pliega el reductor, pero **nadie lo escribe** (no hay API). | **Cerrado en el port**: en F3 lo escribe el comando `usar_reserva` (§5.2 de este documento y §3.4 de `docs/mapa/arquitectura.md`). |
| `debt_deleted` está en el registro del libro `house`, pero **las deudas no viven ahí** y no hay escritor. | Sobrante del legado: se limpia del registro del port. |
| `responsibility_changed` lo aplica el cliente, no un reductor. | En Rust es un **reductor de verdad**: el estado se deriva solo. |
| `key_rotated` no tiene escritor de producción: el reductor solo lee `epoch`. | En F4, ¿la clave sellada va **en el evento** (cifrada con la clave de casa) o en el almacén? **La época inicial sí la escribe `house_created`** (§4.1), desde F1: sin eso, F4 no sabría la época de la casa sin reescribir el evento ya publicado. |
| El `payment_created` **no lleva `reserveId`** (el servidor sí). | **Cerrado en el port**: se añade como campo opcional desde F3 (§5.2), y solo cuando el pago sale del bote y de una reserva (§4.4). |

---

## 6. Cómo se añade un tipo nuevo o un campo sin romper los anteriores

Las reglas son del legado (`E-diseno.md`, «Crecer sin rehacer») y **se aplican
desde F1**.

### 6.1 Para hacer algo nuevo

| Se hace | Cómo | Regla |
|---|---|---|
| Una **acción nueva** | Un **tipo de evento nuevo** | El evento viejo **no se reescribe nunca**. |
| Un **dato nuevo** de algo que ya existe | Un **campo nuevo opcional** en un evento que ya existe | Un evento con el campo nuevo **sigue valiendo** en una versión que no lo sabe. |
| Una **regla** nueva | Con un campo o un tipo **nuevo**, que **solo afecta a lo nuevo** | Las reglas de un tipo de evento **no cambian** una vez publicado. |

### 6.2 Reglas de compatibilidad

1. **Un campo que no se conoce se ignora**, no se rechaza. Un `expense_created`
   con `category` o `photos` sigue valiendo en una versión que no sabe qué son.
2. **Un tipo de evento que no se conoce se guarda y no cuenta.** Se marca
   «de una versión más nueva»: **no** es un rechazo.
3. **Un libro de un tipo que no se conoce** se guarda **sin plegar**. Al
   actualizar, aparece.
4. **Un mensaje del buzón que no se entiende** se guarda tal cual y se
   confirma; al actualizar se vuelve a leer.
5. **Un `period` mal formado se ignora** (como si no estuviera): un suceso con un
   `period` inválido no puede romper el plegado ni las cuentas.

### 6.3 La excepción: arreglar un error en las cuentas

Es la **única** excepción a la regla 6. Esa versión:

- sube `CORE_PROTOCOL` marcada **de cuentas** (`accounts: true` en el historial
  del protocolo);
- marca los libros afectados con `book_requires { reason: "accounts" }`;
- su `version.json` lleva `required: true`;
- las versiones viejas **no dejan seguir** hasta actualizar (`update_required`).

> **Una fase nueva NO es una excepción.** Añadir un `kind` (saltar un cargo, un rol,
> una deuda) es el caso **normal**: el nivel sube, el libro se marca con
> `reason: "feature"` y la versión vieja avisa y no deja escribir en él, **pero no
> bloquea la app**. Solo lo bloquea si además la versión vieja **calculaba mal** lo
> que ya existía (ver **D-P**).

### 6.4 El procedimiento para añadir un tipo nuevo

1. Añadir el `kind` al **registro** (`REGISTRY`) con su `proto` y si es
   crítico.
2. Si el `kind` es nuevo, **subir `CORE_PROTOCOL`** (el nivel sube cada vez que
   una versión añade un tipo de evento, de libro o de mensaje).
3. Si el `kind` es **crítico**, añadir también su **libro** al registro de
   libros que necesitan versión nueva.
4. Escribir su **regla** (su `code` de error) y su **plegado** con **tests**.
5. Escribir su **descripción en el historial** (`describeEvent`).
6. Dejar un **libro de ejemplo congelado** con el estado que debe dar.

### 6.5 Los libros de ejemplo congelados

Cada versión publicada deja en el repositorio unos libros de ejemplo con el
estado que deben dar. **Toda versión nueva los tiene que plegar igual**, y si
no, los tests fallan. Es la prueba de que no se ha roto nada de lo publicado.

El roadmap lo pide por fase: «el almacén congelado de F1 se abre en F2 con las
mismas personas, los mismos gastos, los mismos importes y los mismos ids».

---

## 7. El orden común entre dispositivos

### 7.1 El orden total

Los eventos se comparan por **`(lamport, author, id)`**:

1. Primero el **reloj lógico**: los sucesos de un autor van en su orden.
2. Luego el **autor**: dos personas pueden escribir con el mismo reloj, y su
   orden entre ellas **no lo decide nadie** (así todos los dispositivos ordenan
   igual).
3. Y si es la misma persona, por su **id**.

**El mismo libro con los mismos eventos → el mismo estado en todos los
dispositivos.** El orden no depende de cuándo ni por dónde llegó cada uno.

### 7.2 El desempate dentro de un cálculo

Para que un cálculo **no dependa del orden de llegada**, cada lista tiene su
desempate:

| Lista | Orden | Desempate |
|---|---|---|
| Partes de cargo | `(period, createdAt, chargeId)` | `chargeId` |
| Movimientos de reserva | `(createdAt, id)` | `id` |
| Participantes del reparto | `personId` | — |
| Líneas de personas | `personId` | — |
| Partes de un plan de pagos | `position` | — |

### 7.3 Lo que decide el tiempo

- Lo que dependía del reloj del servidor se decide con el **`at` del evento**
  (el reloj del **autor**) y con un `now` **inyectado** en la consulta. Como todos los
  dispositivos usan el mismo `at`, **todos deciden igual**: un reloj mal no hace que
  dos dispositivos opinen distinto.
- **Ningún plazo que borre o que cambie cuentas, miembros o permisos depende del reloj
  del dispositivo.** Se usa la hora del **servidor** (con su desfase guardado) y, ante
  la duda, **se espera más, nunca menos**.
- **La excepción de la baja de admin (24 h)**: el plazo se mide desde el `at` del
  evento que la pide (el reloj del autor), pero **si esa hora es sospechosa**, la baja
  **no se aplica sola**: hace falta que **otra persona** la confirme (un suceso suyo,
  de alguien que ni es el degradado ni el que la pidió, y con hora de fiar) **o** una
  lectura del servidor posterior al plazo. Es la regla del legado y evita que un
  reloj adelantado degrade a alguien antes de tiempo.

> **En F1–F3 no hay ningún plazo**: no hay servidor, no hay hora de fiar. El único
> «plazo» (la baja de admin) es de F4.

### 7.4 La convergencia

La prueba de referencia (la del legado, L4.10): **siete personas y diez
dispositivos**, con cambios simultáneos, desconexiones y entregas desordenadas y
repetidas, acaban con el **mismo estado**, con **semillas fijas**. El roadmap la
hereda para F4.

### 7.5 Lo que no lo arregla

Si dos personas hacen dos cosas **compatibles** que no querían a la vez (las
dos apuntan la misma compra), **quedan las dos**. No es un fallo de
sincronización: se ve en el historial y se borra una.

---

## 8. Cómo trata una versión antigua lo que no entiende

Este es el contrato de F4, pero **se decide en F1** (el nivel de protocolo y
el registro de tipos nacen en F1).

### 8.1 Los cuatro casos

| Lo que no entiende | Qué hace la versión antigua |
|---|---|
| Un **campo** desconocido | Lo **ignora**. El evento sigue valiendo. |
| Un **tipo de evento** desconocido | Lo **guarda y no cuenta**. Se marca «de una versión más nueva». **No** es un rechazo. |
| Un **libro de un tipo** desconocido | Lo **guarda sin plegar**. Al actualizar, aparece. |
| Un **mensaje del buzón** que no entiende | Lo **guarda tal cual y lo confirma**. Al actualizar se vuelve a leer. |

### 8.2 El tipo de evento desconocido, en detalle

1. Se guarda en el libro (el libro **no** se descarta nunca: es la historia
   firmada de otra persona).
2. **No cuenta** en el estado: no cambia ni un céntimo ni un miembro.
3. Se marca como «de una versión más nueva».
4. Si el `kind` es **crítico**, la versión nueva marca **antes** el libro con
   `book_requires { proto, reason }`.
5. La versión vieja **enseña el libro como estaba** hasta ahí, **no deja
   cambiar nada** y pide **actualizar la app**. Así nunca enseña un saldo
   falso, y la persona tiene un motivo para actualizar.

### 8.3 El libro que necesita una versión más nueva

`book_requires` es un suceso de la **maquinaria** (lo firma el núcleo, nunca la
persona). Lleva `{proto, reason}`:

- `reason: "feature"` — falta una función.
- `reason: "accounts"` — **arregla cómo se calculan las cuentas**: es el caso
  grave.

Si hay varios `book_requires`, **manda el de mayor `proto`**; a igual `proto`,
manda el de `reason: "accounts"`; si también empatan, el primero que se
encuentre. Un `book_requires` con datos **inválidos** (sin `proto`, con un
`proto` que no es entero, con un `reason` que no es ninguno de los dos) **se
ignora**: no puede bloquear el libro.

Un libro de un **tipo que esta versión no conoce** no necesita nada: no se
pliega y no se bloquea.

### 8.4 «Solo se descarta cuando se sabe que la app está al día»

Regla 5b del legado. **Ante la duda, no está al día**:

- **Sin conexión** o sin haber podido leer `version.json`, no se sabe si está
  al día, y **nada se borra**.
- Lo que se descarta es lo que **la última versión no sabe leer** porque no es
  de la app (algo inventado o manipulado): eso sí se borra.
- **No hay límite** de lo que se guarda: nada se borra por ocupar mucho. La app
  avisa: «Tienes N cambios por ver» y pide actualizar.
- **Los eventos de un libro no se descartan nunca**, aunque no se entiendan.
- **Si guardar falla**, el mensaje no se da por recibido: se reintenta, no se
  pierde.
- **Descartar es apartar**: lo descartado se guarda aparte, va en la **copia de
  seguridad**, se relee al actualizar y **solo se borra a los 90 días** y con la
  app al día.

### 8.5 El estado de compatibilidad

`status()` devuelve el estado: si hay cambios de una versión más nueva, cuántos
son, y si hace falta actualizar. La interfaz lo representa; **no decide**.

---

## 9. Los errores del dominio

La interfaz **no inventa errores**: el backend devuelve un `code` y la interfaz
lo enseña. Se reutilizan **tal cual** los `code` del legado
(`core/src/local/client.ts`, tabla `ERRORES`), con su **mismo texto**, para que la
interfaz del port sea la misma que la de la versión anterior y los textos no haya
que rehacerse.

> **Dónde vive la lista (para que no se desincronice).** La tabla de abajo es la
> **misma lista** que la de `docs/mapa/arquitectura.md` §3.3, ordenada por
> **familia** en vez de por fase; allí están además los `code` **nuevos** del port
> y los de la maquinaria. **§3.3 es la fuente única** de qué error devuelve qué
> comando. Las dos tablas tienen que decir lo mismo: si un `code` cambia de
> nombre o de texto, se cambia en **las dos**, en el mismo commit. Los dos UML de
> `docs/uml/F0/` **no repiten** la lista: la enlazan.

El error es siempre el mismo tipo, `ErrorDeDominio` (su forma exacta, en Rust, está
en §3.1 de `docs/mapa/arquitectura.md`):

```
ErrorDeDominio { code, message, campos: Option<Vec<DetalleDeCampo>> }
DetalleDeCampo { campo, mensaje }
```

`campos` es una **lista opcional** de `{campo, mensaje}` (como el `details` del
`ApiError` del legado): `None` cuando el error no es de un formulario, y con uno o
varios elementos cuando lo es. Un error de validación puede señalar **varios**
campos a la vez, y la interfaz pone cada mensaje en su campo. El error **no lleva
`status`**: la columna «`status` en el legado» de la tabla es el estado HTTP que
tenía cada `code` en la versión anterior, y se conserva solo como **referencia de
origen** (en el port no hay HTTP).

| `code` | `status` en el legado | Texto | Familia |
|---|---|---|---|
| `not_found` | 404 | Casa no encontrada | no encontrado |
| `forbidden` | 403 | No tienes permiso para esto | permisos |
| `unauthorized` | 401 | No autenticado | permisos |
| `validation` | 422 | Datos no válidos | validación |
| `not_creator` | 403 | Solo quien lo registró puede cambiarlo | permisos |
| `not_treasurer` | 403 | Solo el tesorero puede hacer esto | permisos |
| `own_decision` | 403 | Solo quien decidió dejar de ser admin puede cancelarlo | permisos |
| `own_needs_other_treasurer` | 403 | Lo tuyo lo tiene que confirmar otro tesorero | permisos |
| `own_correction` | 403 | Lo tiene que aprobar otra persona de la casa | permisos |
| `pot_needs_treasurer` | 403 | Solo un tesorero puede pagar desde el bote | permisos |
| `last_admin` | 409 | La casa necesita al menos un admin | estado |
| `already_member` | 409 | Esa persona ya es miembro de la casa | estado |
| `member_has_balance` | 409 | No se puede salir de la casa con saldo pendiente | estado |
| `no_pending_demotion` | 404 | No hay ningún cambio de admin pendiente | estado |
| `not_pending` | 409 | Ya está confirmado o rechazado: no se puede cambiar | estado |
| `not_assigned` | 409 | Solo los gastos asignados tienen reparto propio | estado |
| `responsibility_not_pending` | 409 | No tienes este gasto pendiente de aceptar | estado |
| `charge_not_planned` | 409 | Ese cargo ya está pagado o saltado | estado |
| `charge_not_skipped` | 409 | Ese cargo no está saltado | estado |
| `charge_not_postponed` | 409 | Ese cargo no está aplazado | estado |
| `charge_already_paid` | 409 | Alguno de esos cargos ya está pagado | estado |
| `charges_mixed` | 409 | Los cargos de un pago tienen que ser del mismo gasto | estado |
| `correction_pending` | 409 | Ya hay un cambio de nombre por aprobar | estado |
| `correction_not_pending` | 409 | Esa corrección ya está decidida | estado |
| `payment_plan_exists` | 409 | Esta persona ya tiene un plan de pagos. Quítalo antes de poner otro | estado |
| `installments_total` | 409 | Los plazos tienen que sumar {importe} | estado |
| `nothing_due` | 409 | Esta persona no tiene nada por poner en el bote | estado |
| `reserve_not_empty` | 409 | La reserva tiene dinero o algo por reponer | estado |
| `purchase_mismatch` | 409 | El pago de la compra no cubre el cargo de la compra | estado |
| `invite_code_invalid` | 409 | Ese código no vale. Pide otro a quien te invitó. | estado |
| `contact_exists` | 409 | Ya tienes un contacto con ese nombre | estado |
| `contact_has_debts` | 409 | Ese contacto tiene deudas: no se puede borrar | estado |
| `cannot_decide` | 409 | No puedes aceptar ni rechazar esto | estado |
| `cannot_delete_debt` | 409 | Esa deuda ya no se puede borrar | estado |
| `debt_not_open` | 409 | Esa deuda no está abierta | estado |
| `member_not_found` | 404 | Esa persona no es miembro de la casa | no encontrado |
| `expense_not_found` | 404 | Gasto no encontrado | no encontrado |
| `charge_not_found` | 404 | Cargo no encontrado | no encontrado |
| `contribution_not_found` | 404 | Aportación no encontrada | no encontrado |
| `payment_not_found` | 404 | Pago no encontrado | no encontrado |
| `purchase_not_found` | 404 | La compra no existe | no encontrado |
| `reserve_not_found` | 404 | Reserva no encontrada | no encontrado |
| `correction_not_found` | 404 | Corrección no encontrada | no encontrado |
| `payment_plan_not_found` | 404 | Esta persona no tiene un plan de pagos | no encontrado |
| `contact_not_found` | 404 | Contacto no encontrado | no encontrado |
| `debt_not_found` | 404 | Deuda no encontrada | no encontrado |
| `repayment_not_found` | 404 | Devolución no encontrada | no encontrado |
| `invite_not_found` | 404 | Invitación no encontrada | no encontrado |
| `allocation_not_member` | 409 | En el reparto hay alguien que no es miembro de la casa | validación |
| `responsible_not_member` | 409 | Entre los responsables hay alguien que no es miembro de la casa | validación |
| `payer_not_member` | 409 | Quien paga tiene que ser de la casa | validación |
| `no_participants` | 409 | No hay nadie en la casa entre quien repartir este cargo | validación |
| `pot_insufficient` | 409 | En el bote no hay tanto dinero libre | validación |
| `reserve_insufficient` | 409 | En la reserva no hay tanto dinero | validación |
| `refund_too_big` | 409 | No se puede devolver más de lo que tiene a favor | validación |
| `invalid_counterparty` | 409 | No puedes tener una deuda con esa persona | validación |
| `repayment_too_big` | 409 | La devolución es mayor que lo que queda por pagar | validación |
| `seasons_only_variable` | 409 | Solo los gastos variables tienen precios por temporada | validación |
| `update_required` | 409 | Actualiza la app para hacer cambios aquí. | compatibilidad |

**Los `code` que no están en esta tabla** son de dos clases. Los **nuevos del
port** (los de las fases que el legado no llegó: `invalid_name`, `bad_file`,
`already_linked`, `not_housemate`, `invite_expired`, `invite_required`,
`not_supported`, `bad_qr`, `bad_offer`, `unreadable_ticket`,
`purchase_items_mismatch`, `purchase_too_many_items`; están en
`docs/mapa/arquitectura.md`, §3.3). Y los de la
**maquinaria** (`unknown_kind`, `noop`, `offline`, `closed`, `network`,
`mailbox_full`, `not_encrypted`, `unexpected`, `book_requires`): no son fallos de
una acción de la persona, sino de la propia maquinaria. **No se traducen**: la
interfaz los reconoce por su nombre. Qué es cada uno está en
`docs/mapa/arquitectura.md`, §3.7.

> **`backup_newer_version` no está en los dos grupos.** No es un `code` nuevo del
> port: **se hereda** del legado, que lo tiene en `core/src/local/backup.ts` con
> ese mismo `code` y ese mismo texto (no está en la tabla `ERRORES` de
> `client.ts`). Está en la tabla de **heredados** de `docs/mapa/arquitectura.md`,
> §3.3.

> **Los rechazos del reductor son `code` de la interfaz.** El reductor (el plegado)
> rechaza con el **mismo `code`** de la tabla de arriba: en el port **no hay un
> vocabulario interno**. Los cuatro del legado que sí lo eran (`not_admin`,
> `not_editor` y `not_trusted_contact` → `forbidden`; `not_member` →
> `member_not_found`) **no existen** en Rust: el reductor devuelve directamente el
> `code` de la API. Así lo que se guarda de un evento que no cuenta (su
> `Rejected.code`) es un `code` que la interfaz ya conoce, y `mis_cambios_rechazados`
> lo enseña sin traducir nada. La equivalencia con el legado está en
> `docs/mapa/arquitectura.md`, §3.8. `unknown_kind` no es un rechazo: es «de una
> versión más nueva» (§8.2).

> **El detalle de los comandos y sus errores** está en
> `docs/mapa/arquitectura.md`, §3.

---

## 10. Los estados de la interfaz por pantalla

La interfaz **solo presenta y llama**: cada pantalla tiene sus estados y el
backend devuelve el resultado o el error.

| Estado | Qué es | De dónde sale |
|---|---|---|
| **Vacío** | No hay nada todavía | La lista llega vacía, no un error. |
| **Cargando** | Se está pidiendo | La interfaz lo muestra mientras espera. |
| **Error** | El backend ha fallado | El `code` del error. **La interfaz no decide nada.** |
| **Deshabilitado** | La acción no se puede hacer ahora | Lo dice el backend: `acciones_disponibles` devuelve `habilitada: false` con su `motivo` (A-9 de `docs/mapa/arquitectura.md`). |
| **Foco** | El foco está en un elemento | La interfaz. |

Los **textos son los reales**, no «lorem ipsum». El **error** va en el **campo**
que lo provocaron, no en un banner genérico. Nada se distingue **solo por el
color**: cada estado tiene su texto o su icono además.

> El detalle de las pantallas por fase es de **F0.2** (mapa de pantallas y
> navegación); aquí solo se fija el **contrato de estados**, que no cambia de
> fase en fase.

---

## 11. Dudas para Gabriel

Lo que este mapa decide y **no** está en `docs/roadmap.md`. Cada punto necesita
una decisión antes de que la fase correspondiente empiece.

### D-A · El nivel de protocolo y el esquema del almacén son **la misma cosa**

**Qué decido.** El roadmap dice «el almacén guarda el número de versión de su
esquema» y «cada versión publicada deja un almacén de ejemplo congelado»,
mientras que D2 y el legado dicen «registro de cambios» con `CORE_PROTOCOL` y
libros de ejemplo congelados.

**Qué propongo.** **Un solo número**: el `CORE_PROTOCOL` es la versión del
esquema del almacén. El almacén guarda los **libros** (eventos), no tablas;
por eso su versión y la del protocolo coinciden. La copia de seguridad tiene
**su** versión (`BACKUP_VERSION`), aparte, porque es un archivo que viaja.

**Y cómo sube.** Una fase publicada es un nivel: F1 = 1, F2 = 2, F3 = 3, F4 = 4,
F5 = 5, F6 = 6 y F8 = 7 (el `kind` `short_name_saved`); F7 y F9 no añaden ningún
`kind` y se quedan en 6 y en 7. Con un solo número, F8 necesita una migración
`6 → 7` que **solo sube el número**: no cambia ninguna tabla.

**Por qué.** Dos números que suben a la vez se desincronizan. Uno solo hace que
«una versión más nueva se rechaza» y «este libro necesita una versión más
nueva» sean la misma regla.

**Fase en que estorba.** F1 (el almacén versionado nace ahí).

### D-B · Qué devuelve F1 al calcular «cuánto tiene que pagar cada persona»

**Qué decido.** En F1 hay **gasto** (`expense`, la plantilla: concepto, importe,
reparto, frecuencia) y **cargo** (`charge`, lo que se debe **en un mes**). Los
cargos se **generan** al plegar, con id determinista. Lo que F1 calcula es **lo
previsto del mes en curso, con el desglose por concepto**: eso ya lo deciden el
roadmap (F1) y **D1**, no este mapa.

**Lo que no es.** Eso **no** es la cuota. La cuota (F3) añade lo pagado, el
crédito del mes anterior y lo que falta; el modo de excedente también es de F3.
El desglose por concepto es solo la lista de `(gasto, importe)` de cada persona.

**Qué propongo.** El comando de F1 `reparto_del_mes` devuelve, por persona, su
**total** y sus **conceptos** (lo previsto). El de F3 `cuota_mes` devuelve la
cuota entera. Así F3 **añade** un comando y no cambia la forma del de F1.

**Duda.** ¿F1 devuelve ya la forma de la cuota (con `pagado`, `crédito` y
`falta` a cero, para que la interfaz no cambie en F3), o la forma simple y F3
añade `cuota_mes`? Propongo lo segundo: en F1 no hay pagos, y un campo que
siempre vale cero no dice nada.

### D-C · Los roles en F1–F3

**Qué decido.** El roadmap pone los roles (admin, editor, miembro, tesorero) en
**F4**, y F2 dice «sin cuentas todavía no hay roles: confirma quien usa el
dispositivo».

**Qué propongo.** Guardar el campo `role` desde el **origen** en el evento
`member_added` (con `admin` por defecto para quien crea la casa), aunque la
interfaz de F1–F3 **no lo enseñe** y no haya permisos que lo miren. Lo mismo
con `isTreasurer`.

**Por qué.** Si el `member_added` de F1 no lleva el rol, al llegar a F4 hay que
**reescribir** un evento ya publicado, y los eventos no se reescriben nunca.
Es exactamente el tipo de deuda que este mapa quiere evitar.

**Fase en que estorba.** F1.

### D-D · El `treasurer` y el rol `admin` son una cosa o dos

**Qué propongo.** **Dos cosas**, como en el legado: `role` ∈ {admin, editor,
member} y `isTreasurer` aparte. Es lo que ya hace el legado y lo que el
roadmap describe («roles y permisos (admin, editor, miembro y tesorero)»).

**Duda.** Confirmar que el **tesorero puede ser cualquiera**, no hace falta que
sea admin.

### D-E · La copia de seguridad de F2: ¿qué pasa con la **identidad**?

**Qué decido.** En F2 no hay cuenta real (eso es F4), así que **no hay
identidad** que copiar. Pero la copia de F2 tiene que **reconstruir** la casa.

**Qué propongo.** La copia de F2 copia **los libros y sus claves**, y **no** la
identidad (no existe). Al restaurarla en un dispositivo vacío se recupera la
casa; las **personas virtuales** siguen siendo virtuales (sin cuentas), como
en F1–F3.

**Duda.** ¿La copia de F2 tiene que llevar además la **identidad de persona**
(claves) para que en F4 las personas pueda firmar? Si la lleva, el archivo
contiene claves antes de que existan las cuentas: hay que decidir **cómo se
protege** (la contraseña de la copia, como ya está).

### D-F · Los **ajustes visuales** de F9: ¿en el libro `me:` o en el dispositivo?

**Qué decido.** El roadmap dice «guardados en la cuenta personal para que valgan
en todos los dispositivos de la persona», y también «Puede ir antes si los
ajustes se guardan solo en el dispositivo».

**Qué propongo.** **En el libro `me:`, siempre.** Es decir: el `kind`
`settings_changed` **existe en el registro desde F1** (ver **D-R**), y el libro `me:`
—que en F1–F3 está vacío pero **ya existe**— es su sitio. Así:

- Si F9 va **después** de F4, los ajustes van a la cuenta y valen en todos sus
  dispositivos, como pide el roadmap. **Sin migración.**
- Si F9 va **antes** de F4, los ajustes van al libro `me:` **de este dispositivo**
  (que es privado por construcción: solo lo ve su dueño). Cuando llegue F4 y el
  dispositivo entre en una cuenta, el mismo libro `me:` **se convierte** en el de la
  cuenta: los ajustes **siguen siendo los mismos**, sin reescribir nada.

**Por qué el libro `me:` y no el almacén local**: el almacén local es del **aparato**
y no se sincroniza; un ajuste que la persona quiere en todos sus dispositivos no
puede vivir solo ahí. Y el libro `me:` **ya está en el formato** desde F1, así que no
hay que preparar nada.

**Duda.** Queda una: si F9 va **antes** de F4 y el dispositivo **cambia de dueño**
(la cuenta se recupera con el contacto de confianza), el libro `me:` cambia de
persona… ¿los ajustes visuales son **de la persona** (y viajan con ella) o **del
aparato** (y se pierden)? El roadmap dice «de la persona», pero la **comprobación de
edad** y el «restablecer ajustes» apuntan a que el aparato puede resetearlos.

### D-G · El **formato del ticket** (F8) y su copia de seguridad

**Qué decido.** El ticket se lee **en el dispositivo** y la imagen **no sale**.
Los **nombres acortados** van en el libro `me:`.

**Duda.** ¿El **ticket ya guardado** (la compra resultante) se copia en la
**copia de seguridad** como cualquier otro libro, o el ticket se guarda en un
formato aparte (la foto no está en el libro, solo los datos leídos)? Lo
natural es que el libro de la casa guarde **solo los datos leídos** (compra +
productos) y que la foto **no se guarde nunca**.

### D-H · La **página** de los libros, en el libro `house:` y en `me:`

**Qué decido.** El `pair:` es un libro **por pareja**, no por persona: las
deudas entre dos personas con cuenta se guardan en `pair:<a>:<b>`, para que las
dos tengan la misma historia.

**Duda.** En F5, ¿la deuda entre dos personas **con cuenta** vive en `pair:` o
en el `house:` de una casa? El legado usa `pair:`. Si la deuda nace **en una
casa** (alguien paga la parte de otra persona), el `origin` apunta a esa casa,
pero el registro de la deuda vive en `pair:`.

### D-I · El **nombre firmado** (`member_profile`) y su orden

**Qué decido.** Cada persona **firma su propio nombre en cada casa**
(`member_profile { name }`), con 1 a 60 caracteres, y cuenta el **último** en
el orden. El `LocalClient` lo firma al crear la casa, al llegarle el libro de
una casa donde su nombre no es el de su cuenta, y al cambiar su nombre (en
todas sus casas).

**Duda.** En F1–F3, sin cuenta, **¿quién firma el nombre?** Propongo: el
`member_added` lleva el nombre que el admin escribió (F1), y el `member_profile`
solo aparece cuando hay cuenta (F4). Si no, el mismo nombre se firmaría dos
veces.

### D-J · La **base de datos** del backend en Rust

**Qué decido.** El almacén es **el libro de eventos**. En Rust, la opción
natural es **SQLite** (una tabla de eventos, una de claves, una de estados de
dispositivo). La alternativa es un archivo append-only por libro.

**Duda.** ¿Se usa SQLite (con su migración de esquema, que es la que pide el
roadmap: «el almacén con migraciones») o un archivo propio? La **decisión es
de la arquitectura**, no del dominio, pero condiciona el UML de los
componentes: ver `docs/mapa/arquitectura.md` §2.

### D-K · Las deudas que nacen dentro de la casa (F5)

**Qué decido.** El roadmap dice: «Deudas que nacen en la casa cuando alguien
paga la parte de otra persona». El legado lo **deriva** de
`contribution_created` / `payment_created` con `paidBy` (quién puso el dinero
de verdad), **pero**: en el legado esas deudas **nacen pendientes y nadie las
acepta nunca** (el cliente se niega a decidir deudas de la casa). O sea: el
legado tiene el dato pero no cierra el círculo.

**Qué propongo.** Que en el port la deuda **nazca en el libro `pair:`** entre
las dos personas (si las dos tienen cuenta) o en el libro `me:` (si la otra es
un contacto), con `origin` apuntando a la casa y al pago. El **saldo de la casa
no cambia** (el pago ya está contado); lo que cambia es que ese dinero está
«en la casa» hasta que se devuelva.

**Duda.** ¿La deuda **nace pendiente** (como toda deuda entre personas, y la otra
parte tiene que aceptar) o **nace hecha** (el pago ya ocurrió, no se puede
deshacer)? Lo segundo es más simple, pero entonces «quien paga la parte de
otro» es una decisión unilateral. Ver también D-H.

### D-L · El reparto por pesos (`assigned`): ¿entra en F1?

**Qué decido.** D1 (aprobada el 25/12/2026) dice que los **tipos de gasto** de
F1 son los del legado: fijo, variable y **puntual**. El legado tiene además un
cuarto tipo, `assigned`, con **reparto por pesos propio** y **responsables que
tienen que aceptar**.

**Qué propongo.** **F1 tiene los tres de D1** (fijo, variable, puntual) y el
reparto es el **de la casa** (a partes iguales o por porcentajes). El tipo
`assigned` y su reparto por pesos **entran después**, porque su mecanismo de
aceptación de responsables necesita cuentas (F4).

**Por qué.** Los porcentajes de la casa ya cubren el caso de «este gasto lo
paga Ana y Bea a partes iguales dentro de la casa». El reparto por pesos es un
caso raro.

**Impacto en los datos.** Como F1 es la **primera** versión publicada, quitar
`assigned` del catálogo es un **recorte**, no un cambio de un evento ya
publicado. Pero el campo `allocations` **sí** tiene que estar en
`expense_created` desde F1, aunque F1 no lo use: si no, al llegar F4 habría que
reescribir un evento publicado.

### D-M · ¿Qué se guarda en el libro y qué en el almacén?

**Qué decido.** El **libro** guarda lo que es **compartido y firmado**: la casa,
sus miembros, los gastos, los pagos. El **almacén** guarda lo que es **de este
aparato**: la identidad, las claves, lo que se sabe de cada aparato, el desfase
del reloj, lo que está apartado por no entenderlo.

**Duda.** ¿La cuenta real (las claves de la persona, su contraseña) vive en el
libro `me:` (cifrado con la clave de persona) o **fuera**, en el almacén del
aparato, protegida con la contraseña? El legado la tiene en el libro `me:` (con
la clave derivada de la clave de persona), y así puede viajar a los otros
aparatos de la persona. Pero entonces **la contraseña** tendría que viajar
también, o la cuenta solo se «desbloquea» en el aparato donde se creó.

**Duda (los ids quemados).** Los ids que ya se han usado (para no volver a
darlos) viven en F1-F3 en el **almacén local** del aparato. En F4, para que
**todos** los dispositivos coincidan, tienen que pasar al **libro de la casa**
(un suceso que los declara). **Duda:** ¿los ids quemados se declaran **por
casa** (y se comparten con ella) o **por persona** (y viajan con la persona)?
Lo primero es más simple; lo segundo evita que el mismo id se use en dos casas
distintas de la misma persona.

### D-N · ¿La cuenta real tiene id propio?

**Qué decido.** El `personId` se genera **en el dispositivo** (F1, sin ninguna
infraestructura) y la cuenta real (F4) le **añade** claves, contraseña, archivo
de recuperación y código de persona. La cuenta **no tiene id propio**: su id es
el `personId` de la persona virtual que vincula (§2.3). Es lo que hace el
legado, donde la persona **es** su `personId` con sus dos claves.

**Cómo se deja constancia.** Con un `kind` nuevo del libro de la casa,
`person_linked { personId, signingPublicKey, encryptionPublicKey }`: un campo
que cambia sin suceso no se puede replicar entre dispositivos. Como es
**crítico** (cambia los permisos), el libro queda marcado con `book_requires`
si lo emite una versión más nueva. No se llama `person_rekeyed`: ese nombre es
del legado y significa **otra** cosa (recuperar la cuenta con el contacto de
confianza).

**Duda.** ¿Una persona puede tener **más de una cuenta** (por ejemplo, una
personal y otra de trabajo)? Con una sola cuenta por persona, el modelo de §2
vale entero. Si fueran varias, el vínculo deja de ser 1:1 y haría falta una
entidad aparte (`vinculos`, con su propio historial) a la que apunta el
`personId`: eso cambiaría §2.3 y el diagrama de clases.

**Fase en que estorba.** F4 (el vínculo).

### D-O · ¿El libro se cifra en F1–F3?

**Qué decido.** **No, hasta F4.** En F1–F3 no hay claves ni cuentas (lo dice D2:
«sin claves ni cifrado, porque no hay cuentas»). El formato del **paquete** (lo
que se cifrará en F4) está diseñado desde F1, así que F4 no toca el formato del
cambio.

**Duda.** ¿Se acepta que los datos de F1–F3 estén **en claro** en el SQLite del
dispositivo? En Android el sistema ya cifra el almacenamiento de la app; en
escritorio, no. La alternativa es cifrar ya en F1 con una clave local del
aparato (derivada, sin contraseña), lo que obliga a decidir su rotación **antes**
de que exista el modelo de cuentas.

**Por qué importa.** Es una decisión de **seguridad** de los datos de F1–F3, y
no se puede «cifrar después» sin una migración.

### D-P · ¿Qué cambios obligan a subir el nivel del protocolo?

**Qué decido.** El nivel del protocolo (`CORE_PROTOCOL`) sube **cada vez que una
versión añade un tipo de evento, de libro o de mensaje** (así lo define
`core/src/local/registry.ts`; en `E-diseno.md` la regla 6 es otra: la que
prohíbe cambiar las reglas de un tipo de evento ya publicado). Eso
es lo que marca el libro con `book_requires { reason: "feature" }`: la versión vieja
lo pliega **hasta donde puede**, avisa y **no deja escribir** en él, pero **no
bloquea la app** (no lleva `required: true`).

**Lo que NO es «de cuentas»**. `reason: "accounts"` es **una sola cosa**: que la
versión **arregla un error en cómo se calculan los cargos, los repartos, los saldos o
los pagos** (la única excepción a la regla 6, en `E-diseno.md`). Esa versión sí lleva
`required: true` y las versiones viejas **no dejan seguir** hasta actualizar.

> **Una fase nueva no es «de cuentas» por el hecho de cambiar lo que se calcula.**
> F3 (saltar y aplazar) y F4 (roles) **cambian** lo que es deuda, pero lo hacen
> **añadiendo** eventos nuevos: la versión vieja, que no conoce esos `kind`, los
> **guarda y no cuenta**, y el libro queda marcado con `reason: "feature"`. Si además
> la versión vieja **calculaba mal** lo que ya existía, entonces sí es un arreglo de
> cuentas y sí lleva `required: true`.

**Duda.** ¿Una versión vieja con `reason: "feature"` **bloquea la edición** (no deja
continuar hasta actualizar) o solo **avisa**? Bloquear es más seguro pero más molesto:
si una casa tiene a alguien con una versión vieja, esa persona no puede apuntar nada.
El legado **bloquea la escritura** (`update_required`) pero **no** bloquea la app.

---

### D-Q · El **precio sugerido**: ¿cómo se calcula el 5 %?

**Qué he comprobado.** En el legado el campo `suggestedAmountCents` **existe**
en el tipo de la API, pero **siempre vale `null`**: no hay ninguna fórmula ni
ninguna constante del 5 % en el código. Es decir: **la regla del 5 % que dice
el roadmap no está escrita en ninguna parte**, y su entrega es de F6.

**Qué propongo.** Fijarla aquí, antes de que la use F6: el sugerido es el
**último pago confirmado** del gasto; se ofrece cuando

```
|sugerido − previsto| > previsto × 5 / 100
```

y el importe que se propone es el **sugerido** (no el previsto), con la
diferencia a la vista. Si no hay ningún pago confirmado, **no hay sugerido**
(`null`).

**Duda.** ¿El sugerido se calcula con **el último pago confirmado** (el más
reciente) o con **la media** de los últimos *n*? ¿Y qué pasa si el gasto no
tiene margen (`estimateMinCents`/`estimateMaxCents` vacíos): se ofrece igual?

### D-R · Los **ajustes visuales** de F9 no tienen ningún precedente

*(Se continúa en D-F: allí se decide **dónde** se guardan; aquí, **cuándo** se
declara el tipo de suceso.)*

**Qué he comprobado.** En el legado **no existe nada** de F9 en el núcleo: ni
entidad, ni tipo de suceso, ni estado, ni texto. No hay ni `settings`, ni
`contrast`, ni `fontSize`, ni `motion` en ninguna parte de `core/`. Solo se
nombra en `E-diseno.md`, reglas 13 y 14 (los ajustes solo cambian variables
CSS, y «Restablecer ajustes» siempre se alcanza), que son del frontend. El
roadmap los pide «guardados en la cuenta personal», así que **F9 es
enteramente nuevo** para el núcleo.

**Qué propongo.** Por eso, y por la idea clave de «Crecer sin rehacer»
(`E-diseno.md`: lo que permite crecer tiene que ir en la primera versión que se
publica), el tipo de suceso de los ajustes tiene que existir **desde F1** en el
registro, aunque no se implemente hasta F9. Un `kind` que se añade más tarde es
legal (regla 1: lo nuevo es un tipo de evento nuevo), pero **rompe** ese
principio.

**Duda.** ¿Se declara desde F1 el tipo `settings_changed` en el libro `me:` (que
en F1–F3 está vacío), o se espera a F9 y se acepta que ese `kind` sea el
primero que se añada a un libro ya publicado?

> **Mi recomendación es la primera** (declararlo desde F1), y por eso **D-F** ha
> quedado escrito de forma que no la contradiga: los ajustes viven en el libro
> `me:` desde el principio. Lo que decide F9 es **cuándo se implementa** la
> pantalla, no **dónde viven** los datos.

### D-S · Dos listas de tipos de suceso distintas en el legado

**Qué he comprobado.** El legado tiene **dos catálogos distintos** de tipos de
suceso: el de la API del servidor (52 `kind`) y el del **registro local**
(los que el libro conoce). Difieren: el registro local **no** incluye
`house_updated`, `member_updated`, `charges_generated`, `charge_updated`,
`charge_deleted`, `purchase_created`, `responsibility_accepted` ni
`responsibility_rejected`.

**Qué propongo.** **Un solo catálogo**, el del registro, como fuente de
verdad: el que se publica y el que se pliega son el mismo. Los `kind` que
sólo existen en el API (los del servidor de Deno, que ya no existe) **no**
entran: en el port no hay servidor, así que sus sucesos no se emiten.

**Duda.** ¿Se conservan igual, o el `member_updated` del legado se **descompone**
en los `kind` que ya hay (`member_role_changed`, `member_treasurer_changed`,
`member_participation_changed`, `member_surplus_changed`)? Lo segundo es más
fino pero más `kind`.

### D-T · El destino «Lo mío» de un ticket (F8)

**Qué he comprobado.** El roadmap dice que cada producto de un ticket va a «una
casa, a «Lo mío» (la cuenta personal) o a «Fuera»», y que al guardar **cada casa
recibe una compra** con sus productos. Pero **el libro `me:` no tiene ningún evento
de compra**: sus `kind` son solo de contactos, deudas, devoluciones y nombres
acortados.

**Qué propongo.** «Lo mío» genera una **compra en la cuenta personal**, con su
propio `kind` en el libro `me:` (`personal_purchase_created`), que es la misma
maquinaria que la compra de una casa (un cargo suelto + su pago) pero **sin reparto**
y **sin bote**. La alternativa más simple es que en F8 «Lo mío» **solo** guarde los
nombres acortados y **no** cree ninguna compra: entonces «Lo mío» sería una opción
que no apunta a nada, lo que parece un error de la interfaz.

**Duda.** ¿«Lo mío» es una compra de verdad (con su `kind` en `me:`) o solo un
recuerdo del nombre? Si es una compra, ¿lleva también `ticket` (tienda, fecha,
productos)? Y en ese caso, ¿necesita **F5** (la cuenta personal) o puede entrar en
F8 sin la cuenta personal?

### D-U · El id del cargo de una compra: `suelto:<YYYY-MM>` se pisa

**Qué he comprobado.** En el legado el cargo suelto de una compra se llama
`suelto:<YYYY-MM>` (`looseChargeIdOf`, en `core/src/local/charges.ts`), y el
`charge_created` se rechaza si no lleva exactamente ese id. Dos compras de la
misma casa en el mismo mes **se pisan**: la segunda ocupa el sitio de la primera.

**Qué propongo.** `suelto:<paymentId>`: el id del cargo lleva el del pago de su
compra (un UUID v4). Dos compras del mismo mes conviven, y F8 (un ticket que deja
una compra en cada casa) no depende de que no haya otra compra ese mes. El par se
sigue reconociendo igual: el pago lleva `isPurchase: true` y su `chargeIds` es
`[chargeId]`. No hace falta que sea determinista: el cargo de una compra no se
genera al plegar, lo escribe su evento.

**Duda.** ¿Se cambia el id (el port deja de coincidir con el formato del legado
en este punto) o se deja `suelto:<YYYY-MM>` y se acepta **una compra por mes y
casa**? El roadmap no dice nada; el legado hace lo segundo.

**Fase en que estorba.** F2 (la compra puntual).

### D-V · Qué pasa con lo **ya pagado** cuando se deja un gasto o se borra

**Qué he comprobado.** En el legado, un gasto desactivado **no da ningún cargo,
aunque toque** (`cargosCalculados`, en `core/src/local/charges.ts`; lo afirma el
test de `core/tests/local_cargos_test.ts`), y `expense_deleted` lo saca del
catálogo. Como los cargos se calculan del catálogo, **los cargos ya pagados de
ese gasto desaparecen del estado**: baja lo que se le había cargado a cada
persona y su saldo cambia, aunque los pagos sigan en el libro. La interfaz del
legado dice lo contrario: «Desde este mes ya no se prevé. Lo ya pagado se queda
como está» (`app/src/i18n/es.ts`).

**Qué dice el roadmap.** F3: «un cargo ya pagado no se mueve aunque cambie el
gasto». El roadmap manda sobre el legado, así que el port no puede heredar el
comportamiento sin decidirlo.

**Qué propongo.** Lo pagado **no se mueve**: un cargo cubierto por un pago se
sigue derivando aunque el gasto esté inactivo o borrado; lo que deja de existir
son sus cargos **previstos**. Como el pago no guarda las partes del cargo (el
`payment_created` solo lleva `chargeIds` y `payers`), hace falta un **campo
opcional nuevo** en `payment_created` con las partes congeladas de cada cargo que
cubre (un campo nuevo opcional no rompe lo anterior, §6.2). Es un cambio respecto
al legado: con los mismos eventos, el plegado del port da un estado distinto, y
hay que decirlo antes de escribir el reductor de F2.

**Duda.** ¿Se adopta lo propuesto (lo pagado se queda, con ese campo nuevo) o se
hereda el comportamiento del legado (dejar un gasto se lleva sus cargos, también
los pagados)? Y si se adopta, ¿los cargos pagados de un gasto borrado **siguen
viendo** el nombre y la categoría que tenían (se congelan)?

**Fase en que estorba.** F2 (los pagos). En F1 no hay pagos: `dejar_gasto` y
`quitar_gasto` solo quitan previstos.

### D-W · Los límites de cada nombre: el legado no usa los mismos

**Qué he comprobado.** El legado valida **cada nombre con sus propias reglas**, y
no hay uno común: el de la persona va de 1 a 60, el del contacto de 1 a 80, el del
gasto, el de la reserva y el de una corrección de nombre solo tienen que **no
estar vacíos**, y el de la casa y el que el admin pone a un miembro **no tienen
ningún tope** (el reductor solo comprueba que sea texto).

| Nombre | Regla en el legado | Dónde | `code` del legado |
|---|---|---|---|
| El de la **persona** (`member_profile`) | 1 a 60, sin espacios de sobra | `core/src/local/house.ts:666` (`nombreValido`) | `invalid_name` (no sale en la tabla `ERRORES`: el reductor lo lanza como `unexpected`) |
| El del **contacto** | 1 a 80, sin espacios de sobra | `core/src/local/personal.ts:972` (`nombreValido`) | `invalid_name` |
| El del **gasto** | solo «no vacío» | `core/src/local/expenses.ts:332` | `expense_not_found` |
| El de la **reserva** | solo «no vacío» | `core/src/local/reserves.ts:283` | `validation` |
| El **nuevo** de una corrección de nombre | solo «no vacío» | `core/src/local/name-corrections.ts:140` | `validation` |
| El de la **casa** | **sin tope** | `core/src/local/house.ts:404` (si no es texto, se ignora) | (ninguno) |
| El que el **admin** pone a un miembro | **sin tope** | `core/src/local/house.ts` (`member_added`) | (ninguno) |

**Por qué importa.** Unificar en 60 **estrecha** los contactos (el legado
aceptaba hasta 80) y **amplía** los gastos, las reservas y las correcciones (que
el legado solo exigía no vacíos). El resultado es que el port **rechazaría**
nombres que la versión anterior aceptaba: un cambio de comportamiento que **no
está en el roadmap**.

**Qué propongo.** **Heredar el límite de cada comando del legado** (la tabla
completa, con la de cada comando, está **aquí**, más abajo) y
usar **un solo `code`**, `invalid_name`, para todos, con `campos` señalando cuál
es el campo. Solo los que el legado **no limitaba** (el nombre de la casa, el que
el admin pone a un miembro y los dos que son nuevos del port) reciben el de 60 (el
de la persona, el único que el legado limitaba de verdad):

| Comando | Límite | `code` |
|---|---|---|
| `firmar_mi_nombre` (el de la persona) | 1 a 60 | `invalid_name` |
| `crear_contacto`, `renombrar_contacto` | 1 a 80 | `invalid_name` |
| `crear_gasto`, `actualizar_gasto` | solo «no vacío» (heredado) | `invalid_name` |
| `crear_reserva`, `actualizar_reserva` | solo «no vacío» (heredado) | `invalid_name` |
| `pedir_correccion_nombre` | solo «no vacío» (heredado) | `invalid_name` |
| `guardar_nombre_producto` | 1 a 60 (nuevo del port) | `invalid_name` |
| `crear_casa`, `renombrar_casa` | 1 a 60 (el legado no ponía tope) | `invalid_name` |
| `añadir_miembro`, `actualizar_miembro` | 1 a 60 (el legado no ponía tope) | `invalid_name` |

**Duda.** ¿Se unifica todo en 60 (y se estrecha el contacto de 80 a 60, que es un
cambio visible), o se mantiene el de cada comando como en la tabla? Y si se
mantienen, ¿el nombre de la casa, que el legado no limitaba, recibe el de 60 o se
queda sin tope?

> **Esta es la tabla buena.** Los **límites por comando** y el `code` que usa cada uno
> están **aquí**, y no en otro sitio: `docs/mapa/arquitectura.md` §3.4.2 y su duda
> **A-10** **enlazan** con esta en vez de repetirla. Lo único que es de la
> arquitectura es el `code`: `invalid_name` para todos, con `campos` señalando el
> campo.
**Fase en que estorba.** F1 (ya están `firmar_mi_nombre`, `crear_casa`,
`renombrar_casa`, `añadir_miembro`, `crear_gasto` y `actualizar_gasto`).

### D-X · La cuota del mes: ¿«previsto + pagado» o «previsto − pagado»?

**Qué he comprobado.** El mapa usa **una sola** cuenta para la cuota (§4.5,
`plannedCents + paidCents − creditCents − contributedCents − paidOutOfPocketCents`,
con `max(0, …)`), que es **la del legado** (`core/src/local/quota.ts`, con su
propio comentario: «lo previsto más lo pagado, menos el crédito y menos lo que ya
ha puesto este mes»). Pero el **criterio de aceptación de F3** en
`docs/roadmap.md` está escrito con la cuenta contraria: «lo que falta es lo previsto
**menos** lo pagado menos el crédito».

**Por qué importa.** Las dos cuentas **dan números distintos** y F3 lo prueba con
pruebas unitarias: con un cargo previsto de 3000 que la persona **ya ha pagado**,
la cuenta del mapa deja la cuota en **3000** (`planned 3000 + paid 3000`), y la del
roadmap la deja en **0** (`planned 3000 − paid 3000`).

**Qué decido.** El mapa sigue **la del legado** (previsto **más** pagado), porque
es la que la versión anterior usa y la que «la cuota cuadra» quiere decir (lo que
falta por poner, después de lo ya puesto). Con esa cuenta, pagar un cargo antes de
tiempo **no** reduce lo que falta (ya está pagado: no hay que ponerlo otra vez),
sino que se refleja en `paidCents` y en el saldo.

**Duda.** ¿Se corrige el texto del criterio de F3 en `docs/roadmap.md` para que
diga «previsto **más** lo pagado», o es la cuenta del roadmap la buena y hay que
cambiar el mapa (y entonces el legado cambia de comportamiento)? **Fase en que
estorba.** F3.

## 12. Referencias

| Documento | Qué aporta |
|---|---|
| `docs/roadmap.md` | Las fases F1–F9 y las decisiones D1–D9. |
| `docs/legado-ts/tasks/L-diseno.md` | Las decisiones del diseño del legado: identidad, libros, cifrado, sincronización, cuentas, coherencia. |
| `docs/legado-ts/tasks/E-diseno.md` | «Crecer sin rehacer»: las reglas 1–14 que valen siempre. |
| `core/src/types.ts` | Las formas de la API, campo por campo. |
| `core/src/local/registry.ts` | El registro de tipos de suceso y el nivel de protocolo. |
| `core/src/local/events.ts` | El formato del evento, la firma y el orden. |
| `core/src/local/domain/balance.ts` | La regla del saldo y el reparto de lo pagado. |
| `core/src/local/domain/split.ts` | El reparto por resto mayor. |
| `core/src/local/quota.ts` | La cuota del mes. |
| `core/src/local/domain/reserve-totals.ts` | Las tres cifras de una reserva. |
| `core/src/local/domain/plan-pago.ts` | Las temporadas y los plazos de un plan de pagos. |
| `core/src/local/client.ts` | La tabla de errores (`ERRORES`) y los rechazos del reductor (`RECHAZOS`). |
| `docs/mapa/arquitectura.md` | Los crates, los módulos y la lista de comandos. |
| `docs/mapa/seguridad.md` | El modelo de amenazas de toda la app: qué se protege, de quién y con qué medida; y lo que hay que corregir **antes de F1**. |
| `docs/uml/F0/` | Los diagramas de clases y de componentes. |

# UML · F1 · Cómo crece cada pieza de la fase

Estado: para revisión de M3 y aprobación de Gabriel.
Fecha: 28 de diciembre de 2026.
Complemento de `docs/uml/F1/backend.md` (los contratos) y `docs/uml/F1/dominio.md` (el modelo).

Esta es la tabla que responde a la pregunta que se hace en cada fase: **¿qué le
van a añadir las fases siguientes a cada pieza que nace en F1, y cabe sin cambiar
lo que F1 ha dejado?**

**De dónde sale.** La columna «Lo que añaden las fases siguientes» **no se
decide aquí**: se copia de `docs/mapa/crecimiento.md` (§F1.1 a §F1.4), que es la
fuente única de cómo crece cada pieza de toda la app. Esta tabla **comprueba** que
esa fila cabe en el diseño de F1 y **explica cómo**.

**Una pieza, una fila.** Las **74** filas son **74** piezas: **10** entidades,
**19** eventos, **22** comandos y **23** módulos. Los recuentos se sacan con
`grep -c`, no a ojo.

```bash
# Los cuatro recuentos de este documento (74 filas en total).
sed -n '/^## 1\. Las entidades/,/^### 1\.1/p' docs/uml/F1/crecimiento.md | grep -c '^| \*\*'   # 10
sed -n '/^## 2\. Los eventos/,/^### 2\.1/p'     docs/uml/F1/crecimiento.md | grep -c '^| `'      # 19
sed -n '/^## 3\. Los comandos/,/^### 3\.1/p'    docs/uml/F1/crecimiento.md | grep -c '^| `'      # 22
sed -n '/^## 4\. Los módulos/,/^### 4\.1/p'     docs/uml/F1/crecimiento.md | grep -c '^| `'      # 23
```

> **Los cuatro bloques.** Las entidades (§1), los eventos (§2), los comandos
> (§3) y los módulos (§4). Cada fila tiene **seis** columnas: la pieza, **nace en**,
> **la amplían**, qué le añaden, **si cabe** (la columna que decide) y **dónde se
> comprueba**. Las **tres primeras** son **las del mapa**, palabra por palabra; las
> **tres últimas** son de este documento.

## Las seis columnas y qué significan

Las **tres primeras** son **las del mapa**, palabra por palabra
(`docs/mapa/crecimiento.md` §F1.1 a §F1.4: «Pieza | Nace en | La amplían | Qué le
añaden | ¿Solo añadir?»): este documento **no las reescribe**, las copia, para que
se puedan comparar línea a línea. Las **tres últimas** son de este documento.

> **⚑ Una sola celda se aparta del mapa, y a propósito.** La celda «Qué le añaden»
> de la fila `books` (`cdc-store`): el mapa dice «la clave cifrada y la época se
> **usan** de verdad (en F1–F3 van vacías)», y eso **contradice C-1**, que exige
> cifrar desde F1 (duda **F1-D27**). La fila **copia el texto del mapa** y lo
> **corrige al lado**, para que se vea el cambio. **Todas las demás** celdas de las
> cuatro tablas son **idénticas** al mapa (se comprueba con un script).

| Columna | Qué dice | De dónde sale | Por qué importa |
|---|---|---|---|
| **La pieza** | La entidad, el evento, el comando o el módulo. | Del mapa. | Su nombre es el del mapa; no se renombra nunca. |
| **Nace en** | La fase en que aparece (a veces con un matiz: «F1 (se aplica en F4)»). | Del mapa. | El matiz dice **qué** está ya en la forma y **qué** no. |
| **La amplían** | Las fases que la amplían. | Del mapa. | La lista de quién la toca. |
| **Qué le añaden** | Lo que esa fase escribe **dentro** de la pieza. | Del mapa. | Si es un campo nuevo, un evento nuevo o una regla nueva. |
| **¿Cabe?** | **Sí** / **Sí, con una condición** / **No cabe**. | **De este documento.** | La decisión: si la fase posterior cabe **sin** cambiar lo de F1. |
| **Dónde se comprueba** | La prueba (o el sitio) que demuestra que cabe. | **De este documento.** | Un «sí» sin prueba no vale. |

**Las tres respuestas posibles de la columna «¿Cabe?»**:

- **Sí**: la fase posterior **añade** algo y **no toca** lo que F1 dejó. La forma,
  el tipo y el significado se quedan.
- **Sí, con una condición**: cabe **si** se cumple una condición que está
  escrita. La condición se nombra en la fila.
- **No cabe**: hay que **rediseñar ahora** (esta tabla lo dice) o es una **duda**
  para Gabriel (la lista de §5).

**La regla de la casa** (`docs/mapa/crecimiento.md` §F1.5): una fase posterior
**añade**; no renombra, no cambia tipos ni significados, no parte entidades, no
cambia identidades y no reescribe datos guardados. Una fila que no cabe es una
corrección, no una opinión.

---

## 1. Las entidades que nacen en F1 (10)

| La pieza | Nace en | La amplían | Qué le añaden | ¿Cabe? | Dónde se comprueba |
|---|---|---|---|---|---|---|
| **Casa** | F1 | F4; D8 (una fase posterior a F4, sin decidir) | F4: `pendingInviteId` (la invitación pendiente más reciente) y `epoch` **en uso** (lo rota `key_rotated`). D8: el escritor y la regla de `ownOnly` y del valor `income`. | **Sí**: campos opcionales y un evento nuevo. ⚑ El `epoch` tiene que escribirse ya (`docs/mapa/dominio.md` §4.1). | `house_created` escribe `epoch: 1` desde F1 (`docs/mapa/dominio.md` §5.2): el campo ya viaja, así que F4 lo **rellena**, no lo añade. `pendingInviteId` nace `null`. La prueba: el evento de F1 con `epoch` se pliega sin tocarlo (F1-R2) y `key_rotated` de F4 solo lo cambia. |
| **Persona virtual** (Miembro) | F1 | F3, F4 | F3: la **regla** de `surplus` (el campo es de F1). F4: `pendingDemotion` y `demotionRequestedBy`; `role` e `isTreasurer` **se aplican**; el nombre lo firma la persona (`member_profile`, **D-I**). | **Sí**: campos opcionales y reglas nuevas. `role`, `isTreasurer` y `surplus` nacen en F1 con su valor por defecto. | El `role` viaja en `member_added` (`role: "admin"`). `isTreasurer`, `surplus` y `participates` **no** van en ese evento (`docs/mapa/dominio.md` §5.2): el **plegado** les pone `false`, `"carry"` y `true`. La prueba: un `member_added` de F1 se pliega con esos valores y F4 los lee sin reescribir nada (§4 de `docs/mapa/arquitectura.md`). Duda **F1-D31**. |
| **Gasto** | F1 | F2, F4, F6 | F2: `suggestedAmountCents` (el campo; el comando es de F6). F4: los responsables aceptan o rechazan (`responsibility_changed`). F6: `seasons` y `pendingNameCorrection`. | **Sí**: campos opcionales y un evento nuevo. El campo `allocations` ya está desde F1 (**D-L**). | `allocations` viaja en `expense_created` desde F1 aunque F1 no lo use: la prueba es que un evento de F1 con `allocations` se pliega sin cambios. `suggestedAmountCents` y `seasons` son opcionales (`Option`), así que un evento de F1 sin ellos se pliega igual (F1-R2). `responsibility_changed` es un `kind` **nuevo**, no un cambio de forma. |
| **Reparto** | F1 | — | — | **Sí**: en F1 solo hay `shares` (a partes iguales o por porcentajes). El modo `income` es **D8**: una fase posterior a F4, sin decidir (`docs/mapa/crecimiento.md` §4.8, G8). | El enum `split` **ya tiene** el valor `income` desde F1 (`"shares" \| "income"` en `docs/mapa/dominio.md` §4.1) y `house_split_changed` lo escribe desde F1 (`docs/mapa/dominio.md` §5.2). La prueba: `house_split_changed` con `income` es un evento **conocido** en F1, aunque la regla del valor todavía no exista; F4 la rellena sin tocar la forma. |
| **Cargo** | F1 (derivado) | F2, F3, F8 | F2: `paymentId` y `paymentStatus`, y el cargo **suelto** de una compra. F3: `plannedAmountCents`, `postponedTo` y el estado `skipped`. F8: el campo `ticket` de la compra. | **Sí**, con una condición: ⚑ la forma del `chargeId` suelto depende de **D-U**, sin decidir (`docs/mapa/dominio.md` §4.3). | El `Cargo` **no se guarda**: se calcula al plegar (`charges_of`), con id determinista `<expenseId>:<YYYY-MM>`. F2, F3 y F8 **no cambian el tipo**: F2 y F3 **cambian el estado** (que sí se guarda, vía `charge_skipped` / `charge_postponed` / `payment_created`) y F8 añade un **campo** al cargo suelto, que lo escribe `charge_created` (F2). La condición: el `chargeId` del cargo suelto es `suelto:<paymentId>` si se acepta D-U, o `suelto:<YYYY-MM>` si no. **F1 no lo hereda**: el `Cargo` de F1 solo conoce el cargo de gasto. La prueba: el cargo de F1 tiene su id determinista y F2 no lo cambia. |
| **Parte de cargo** | F1 (derivado) | F2 | F2: el `status` (`paid` / `partial` / `pending`), al repartir lo pagado entre las partes. | **Sí**: el estado se calcula; no se guarda. | La `Parte` se calcula con el **resto mayor** (`split`), y sus partes suman exactamente el importe del cargo. La prueba: la suma de las partes de un cargo es su importe, al céntimo (criterio 2 del roadmap de F1). F2 **añade** un campo calculado, no cambia el tipo. |
| **Mes / periodo** | F1 | — | — | **Sí**: es un valor (`YYYY-MM`), no una entidad. | El `period` viaja como `String` con la forma `YYYY-MM` (regla 4 del contrato, `docs/mapa/arquitectura.md` §3.1). La prueba: un evento con un `period` inválido **se ignora** y no rompe el plegado (F1-R2). |
| **Rol / tesorería** | F1 (el campo) / F4 (la regla) | F4 | F4: los roles **se aplican** (`admin`, `editor`, `member`) e `isTreasurer` pasa a ser un permiso real. | **Sí**: es **D-C**. El campo existe en F1 con su valor por defecto y F4 **lo rellena**, no lo cambia. | El `role` se guarda en el evento (`member_added`, con `admin`); el `isTreasurer` **no viaja en ningún evento de F1**: el plegado lo deja en `false` (duda **F1-D31**). En F1 **nadie los lee** (por eso F1 no tiene errores de permisos). La prueba: un `member_added` de F1 se pliega con esos valores; F4 los aplica sin reescribir el evento. |
| **Dispositivo** | F1 (el `deviceId`) / F4 (la entidad) | F4, F7 | F4: la **entidad** (`personId`, `lastSeenAt`, lo que tiene y lo que le falta). F7: el emparejamiento por QR en la misma red (un canal más). | **Sí**: en F1 solo existe el `deviceId` local y el tipo `DeviceId` ya es el definitivo. | El `deviceId` viaja en el `device` del evento desde F1, con el tipo definitivo (`DeviceId`, un UUID). F4 lo convierte en entidad **añadiendo** campos. La prueba: el evento de F1 lleva su `device` y F4 lo lee. |
| **Modo de excedente** | F1 (el campo) / F3 (el efecto) | F3 | F3: la **regla** (qué pasa con lo que sobra: compensar o devolver del bote). | **Sí**: el campo `Miembro.surplus` y su evento `member_surplus_changed` son de F1; lo que llega en F3 es la regla (`docs/mapa/dominio.md` §4.1). | El `kind` `member_surplus_changed` y su `mode` (`carry` \| `refund`) están **declarados** desde F1 (`docs/mapa/dominio.md` §5.2), pero **ningún comando de F1 lo escribe**: el valor por defecto (`carry`) lo pone el plegado. La prueba: un `member_surplus_changed` se pliega en F1 (el `kind` se conoce) y F3 le añade el efecto sin reescribirlo. ⚑5 dice que el valor por defecto viaja en el evento: es la duda **F1-D31**. |

### 1.1 Las tres entidades que son **derivadas** y por qué no se guardan

| La pieza | Por qué no se guarda | Qué pasa en F2/F3/F8 |
|---|---|---|
| **Cargo** | Sale del catálogo de gastos y del mes (`charges_of`). Su **estado** sí se guarda, pero en **cambios** (`charge_skipped`, `charge_postponed`, `payment_created`), no en el cargo. | F2 y F3 **cambian el estado** (que ya tiene su sitio en el libro); F8 añade un campo al cargo suelto. |
| **Parte de cargo** | Sale del reparto del cargo (el **resto mayor**). | F2 añade un `status` calculado. |
| **Saldo** (nace en F2) | Se **deriva** de los cargos pagados, las aportaciones y los pagos. | No es de F1. |

> **Por qué importa que el `Cargo` no se guarde.** Si se guardara, F2 y F3
> tendrían que **reescribir** un registro ya guardado cuando un pago llega tarde.
> Al derivarlo, un pago de F2 **añade** un evento y el cargo se rehace al plegar.

---

## 2. Los eventos que nacen en F1 (19)

Todos son del libro `house:`, salvo `settings_changed`, que es del libro `me:`
(el **tipo** nace en F1; el uso es de F9).

> **Los datos que escribe cada evento no se repiten aquí.** Son los de
> `docs/mapa/dominio.md` §5.2 (los del libro `house:`) y §5.3 (los del libro `me:`),
> que es la fuente única. Esta tabla dice **qué le añade cada fase** y **si cabe**;
> los datos concretos se leen allí. Cuando una fila nombra un campo, es porque **ese
> campo es el que la fase posterior tiene que rellenar**, no porque los demás no
> existan.

| La pieza | Nace en | La amplían | Qué le añaden | ¿Cabe? | Dónde se comprueba |
|---|---|---|---|---|---|---|
| `house_created` | F1 | F4 | F4: **rellena** `signingPublicKey` y `encryptionPublicKey` (van vacías en F1–F3, **D-O**); la época que escribe la rota `key_rotated`. | **Sí**: los campos ya están en el evento. ⚑ El `epoch` tiene que viajar ya (`docs/mapa/dominio.md` §4.1). | `house_created` escribe `name`, `epoch` (con el valor `1`), `signingPublicKey` y `encryptionPublicKey` desde F1 (`docs/mapa/dominio.md` §5.2). La prueba: el evento de F1 se pliega con `epoch = 1` y las claves vacías; F4 las rellena **sin cambiar la forma del evento**. |
| `house_renamed` | F1 | — | — | **Sí**. | Escribe `name`. La prueba: un `house_renamed` de F1 cambia el nombre al plegar. |
| `house_split_changed` | F1 | D8 (una fase posterior a F4, sin decidir) | D8: el escritor y la regla del valor `income`. | **Sí**: el valor ya está en el enum del evento desde F1 (`docs/mapa/crecimiento.md` §4.8, G8). | El evento escribe `fixedSplit?` y `variableSplit?` con los valores `income \| shares` **desde F1**. La prueba: el enum del evento tiene los dos valores aunque F1 solo use `shares`. |
| `house_shares_changed` | F1 | — | — | **Sí**: escribe `shares: null \| [{personId, percent}]`, la misma forma que el campo (`docs/mapa/dominio.md` §4.1, y `docs/mapa/dominio.md` §5.2 para el evento). | La forma es **la misma** que la del campo `Casa.shares`, y `null` significa «a partes iguales» (`docs/mapa/dominio.md` §4.1). La prueba: `house_shares_changed` con `shares: null` deja la casa a partes iguales, y con la lista deja los porcentajes. ⚑ **Esta es la forma que no se puede cambiar**: por eso ⚑3. |
| `member_added` | F1 | F4 | F4: se usa también con el código de persona (`añadir_por_codigo_persona`); las claves públicas dejan de ir vacías; el `name` lo firma la persona con `member_profile` (**D-I**). | **Sí**. | Escribe `personId`, `role`, `name?`, `signingPublicKey` y `encryptionPublicKey` desde F1. La prueba: el evento de F1 con las claves vacías se pliega; F4 lo usa con el mismo `kind`. |
| `member_removed` | F1 | F2, F4 | F2: la regla de que nadie se va con saldo pendiente (`member_has_balance`). F4: las reglas de rol (`forbidden`, `last_admin`). | **Sí**: el evento no cambia; lo que se añade son reglas que lo rechazan. | El `kind` y sus datos (`personId`) **no cambian**: lo que crece es la **lista de errores** del comando (`docs/mapa/arquitectura.md` §3.4.1). La prueba: `quitar_miembro` en F1 devuelve `member_not_found` y el mismo comando en F2 devuelve además `member_has_balance`. |
| `member_left` | F1 | F4 | F4: la acción (`salir_de_casa`). | **Sí**: el evento ya existe con su forma desde F1. | En F1 el `kind` existe en el registro de tipos pero **nadie lo escribe** (sin cuentas, «salir» es quitarse y ya). La prueba: el registro de tipos de F1 lo conoce; F4 le añade el escritor. |
| `member_role_changed` | F1 (se aplica en F4) | F4 | F4: la regla (quién puede cambiar un rol) y la baja a 24 h. | **Sí** (**D-C**). | El `kind` y sus datos (`personId`, `role`) están **declarados** desde F1, pero **ningún comando de F1 lo escribe**: el rol inicial lo lleva `member_added`. En F1 **nadie lo lee**: F1 no tiene errores de permisos. La prueba: un `member_role_changed` se pliega en F1 (el `kind` se conoce) y F4 decide quién puede escribirlo. |
| `member_treasurer_changed` | F1 (se aplica en F4) | F4 | F4: la regla (quién es tesorero). | **Sí** (**D-C**). | El `kind` y sus datos (`personId`, `isTreasurer`) están **declarados** desde F1, pero **ningún comando de F1 lo escribe**: `isTreasurer` nace `false` por el plegado (duda **F1-D31**). Igual que el anterior: en F1 no se lee. |
| `member_participation_changed` | F1 | — | — | **Sí**. | Escribe `personId` y `participates`. La prueba: cambiar la participación **cambia el reparto del mes** (los que no participan no reparten), y ese cambio sale de `reparto_del_mes`, no de la interfaz. |
| `member_surplus_changed` | F1 (el efecto es de F3) | F3 | F3: el **efecto** (cómo se aplica el modo de excedente al saldo). | **Sí**: el campo `Miembro.surplus` y su valor por defecto viajan en este evento desde F1 (`docs/mapa/dominio.md` §4.1). | ⚑5. El `kind` y sus datos (`personId`, `mode`: `carry` \| `refund`) están **declarados** desde F1, pero **ningún comando de F1 lo escribe** (`modo_excedente` es de F3): el valor por defecto lo pone el plegado (duda **F1-D31**). La prueba: un `member_surplus_changed` con `mode: "carry"` se pliega en F1 y F3 le añade el efecto. |
| `member_profile` | F1 (el firma es de F4) | F4 | F4: lo **firma** la persona (`firmar_mi_nombre`, **D-I**). | **Sí**. | Sus datos son `name`, declarados desde F1. En F1 el nombre lo escribe el admin con `member_added`; el `kind` existe para que F4 no tenga que añadirlo. La prueba: el `kind` está en el registro de tipos de F1 y el **plegado lo reduce** (cambia el nombre del `author`, no su `personId`): es lo que prueba el criterio 3 del roadmap. |
| `demotion_scheduled` | F1 (la regla es de F4) | F4 | F4: la regla (baja a 24 h). | **Sí**. | Sus datos (`personId`, `to`, `effectiveAt`) están declarados desde F1. En F1 nadie lo escribe (§2.1), así que `pendingDemotion` queda `null` y la regla no se aplica. |
| `demotion_cancelled` | F1 (la regla es de F4) | F4 | F4: la regla. | **Sí**. | Sus datos: `personId`. En F1 nadie lo escribe (§2.1). |
| `expense_created` | F1 | F6 | F6: el campo `seasons` (las temporadas). | **Sí**: campo opcional. | ⚑ **El campo `allocations` tiene que estar en este evento desde F1** (D-L): si no, al llegar el reparto por pesos habría que reescribir un evento publicado. `seasons` es opcional (`Option`), así que el evento de F1 (sin él) se pliega igual. |
| `expense_updated` | F1 | F6 | F6: el campo `seasons`. | **Sí**. | Escribe `expenseId` + **los opcionales que cambian**. `seasons` entra como opcional en F6; la forma de F1 sigue valiendo. |
| `expense_deleted` | F1 | — | — | **Sí**. ⚑ Lo que pasa con sus cargos ya pagados es **D-V** (`docs/mapa/dominio.md` §4.5). | Escribe `expenseId`. En F1 no hay pagos, así que **dejar** y **quitar** tienen el mismo efecto sobre las cifras (D-V solo importa en F2). |
| `allocations_updated` | F1 | D-L (sin decidir) | **D-L**: los gastos `assigned` con reparto por pesos. El **campo** ya está desde F1; lo que falta es el uso. | **Sí**: es lo que **D-L** deja escrito. | Sus datos (`expenseId`, `allocations[] {personId, weight}`) están declarados desde F1. En F1 nadie lo escribe: `cambiar_reparto_gasto` siempre devuelve `not_assigned` (no hay gastos `assigned`). |
| `settings_changed` (libro `me:`) | F1 (el tipo) / F9 (el uso) | F9 | F9: el escritor (`guardar_ajustes`) y la regla. | **Sí** (**D-R**): el **tipo** está declarado desde F1 y el libro `me:` **existe** desde F1, vacío. | El `kind` está en el registro de tipos del libro `me:` desde F1; el libro `me:` se registra en el tipo de libro desde F1 (vacío). La prueba: F1 abre un libro `me:` sin eventos y no lo confunde con un libro desconocido. |

### 2.1 Los nueve `kind` que F1 declara y que **nadie escribe** en F1

De los **19** eventos de F1, **10** los escribe un comando de F1 y **9** no. Los nueve
están en el registro de tipos, con su forma exacta, para que la fase que los usa los
**rellene** y no tenga que **añadir** un `kind`.

| El `kind` | Quién lo escribirá | Por qué en F1 no lo escribe nadie |
|---|---|---|
| `member_left` | F4 (`salir_de_casa`) | Sin cuentas, «salir» es quitarse y ya. |
| `member_profile` | F4 (`firmar_mi_nombre`, **D-I**) | En F1 el nombre lo escribe `member_added`. |
| `demotion_scheduled` | F4 (`cambiar_rol`) | La baja a 24 h es de F4. |
| `demotion_cancelled` | F4 (`cancelar_baja_admin`) | Ídem. |
| `member_role_changed` | F4 (`cambiar_rol`) | No hay comando de rol en F1: el rol inicial lo lleva `member_added`. |
| `member_treasurer_changed` | F4 (`cambiar_tesorero`) | No hay comando de tesorero en F1: `isTreasurer` nace `false` (duda **F1-D31**). |
| `member_surplus_changed` | F3 (`modo_excedente`) | No hay comando de excedente en F1: `surplus` nace `carry` (duda **F1-D31**). |
| `allocations_updated` | F4, si **D-L** se aprueba | Su comando existe (`cambiar_reparto_gasto`) y su `kind` le corresponde, pero en F1 **siempre** devuelve `not_assigned` y **no escribe**: no hay gastos `assigned`. Ver `docs/uml/F1/backend.md` §3.2 (fila 16) y §3.6. |
| `settings_changed` (libro `me:`) | F9 (`guardar_ajustes`) | El tipo se declara en F1; el uso es de F9 (**D-R**). |

> **Por qué un `kind` declarado sin escritor no es código muerto que estorba:** el
> registro de tipos es una **lista**, y el plegado **no rompe** con un `kind` que
> nadie escribe. Lo que sí sería un problema es que una fase posterior **cambiara** el
> `kind`; por eso los nueve están con su forma exacta desde F1.
>
> **Los tres `kind` de rol, tesorero y excedente.** `member_added` no lleva `isTreasurer`
> ni `surplus` (`docs/mapa/dominio.md` §5.2) y ningún comando de F1 escribe esos tres
> `kind`: el valor por defecto lo **pone el plegado** (§1, «Persona virtual»). El mapa
> dice lo contrario en dos sitios: **D-C** propone guardar `isTreasurer` en `member_added`
> y **⚑5** (`docs/mapa/crecimiento.md` §F1.5) que el valor por defecto de `surplus` «viaja
> en el evento de F1». Es la duda **F1-D31**.

---

## 3. Los comandos que nacen en F1 (22)

Un comando **no cambia de forma**: cuando una fase posterior necesita más cosas,
**añade un comando** o **añade errores** a la lista del comando que ya existe
(`docs/mapa/arquitectura.md` §3.4.1). Nunca cambia su firma ni lo que devuelve.

| La pieza | Nace en | La amplían | Qué le añaden | ¿Cabe? | Dónde se comprueba |
|---|---|---|---|---|---|---|
| `crear_casa` | F1 | F4 | F4: `update_required` (escribe en un libro). | **Sí**. | Escribe `house_created`. La prueba: crear una casa y releerla da el mismo `houseId` y el mismo `epoch: 1`. |
| `listar_casas` | F1 | F4 | F4: más de una casa por persona (el listado crece, no la forma). | **Sí**. | Devuelve `Vec~Casa~`. La prueba: con una casa devuelve una lista de uno; F4 devuelve más y la forma no cambia. |
| `obtener_casa` | F1 | — | — | **Sí**. | Devuelve `Casa`. |
| `renombrar_casa` | F1 | F4 | F4: `forbidden` (es de admin) y `update_required`. | **Sí**: es una fila de §3.4.1 de `docs/mapa/arquitectura.md`. | La **lista de errores crece**, la firma no. La prueba: en F1 devuelve `not_found` o `validation`; en F4, además, `forbidden`. |
| `cambiar_reparto_casa` | F1 | F4; D8 (una fase posterior a F4, sin decidir) | F4: `forbidden` y `update_required`. D8: el valor `income`. | **Sí**. | El enum del valor (`shares` \| `income`) **ya está en el evento desde F1** (`house_split_changed`). La prueba: el evento acepta `income` en F1 aunque la regla todavía no exista. |
| `cambiar_porcentajes_casa` | F1 | F4 | F4: `forbidden` y `update_required`. | **Sí**. | Escribe `house_shares_changed` con `shares: null \| [{personId, percent}]`. La prueba: `null` **vuelve a partes iguales** (⚑3) y la lista se guarda tal cual. |
| `listar_miembros` | F1 | — | — | **Sí**. | Devuelve `Vec~Miembro~`. |
| `añadir_miembro` | F1 | F4 | F4: `forbidden` y `update_required`. | **Sí**. | En F1 añade **por nombre** (el campo `name` del evento). El comando de F4 (con el código de persona) es **otro** (§F4.3), no este. La prueba: el `personId` generado **no se reutiliza** (criterio 3 del roadmap de F1). |
| `actualizar_miembro` | F1 | F4 | F4: `forbidden` y `update_required`; el nombre lo **firma** la persona con otro comando (`firmar_mi_nombre`, **D-I**). | **Sí**: el comando **no** cambia de forma; lo que se añade es otro comando (§F4.3). | ⚑ En F1 el comando **no cambia nada**: el `kind` que escribe **no está decidido** (duda **F1-D26** de `docs/uml/F1/backend.md`), y sin `kind` no hay cambio que registrar. `member_added` lleva el nombre al añadir y `member_profile` solo puede poner **el nombre del autor**. Además, **ninguna pantalla de F1 lo llama** (duda **F1-D25** del estudio). El contrato está escrito para que F4 no tenga que inventarlo. |
| `cambiar_participacion` | F1 | F4 | F4: `update_required`. | **Sí**. | Escribe `member_participation_changed`. La prueba: quien deja de participar **sale del reparto del mes**, y eso lo dice `reparto_del_mes`. |
| `quitar_miembro` | F1 | F2, F4 | F2: `member_has_balance`. F4: `forbidden`, `last_admin` y `update_required`. | **Sí**: **la lista de errores crece**, la forma no (`docs/mapa/arquitectura.md` §3.4.1). | La persona quitada **conserva su historial y sus importes**: el `personId` no se borra ni se reutiliza (criterio 3). La prueba: quitar a alguien y volver a mirar el reparto del mes deja sus importes donde estaban. |
| `listar_gastos` | F1 | — | — | **Sí**. | Devuelve `Vec~Gasto~`, con filtro por tipo y por activo. La prueba: un gasto **dejado** (`active: false`) sale del filtro de activos y **sigue** en el de inactivos. |
| `obtener_gasto` | F1 | F4, F6 | F4: el `status` de los responsables (aceptado o rechazado). F6: `seasons`. | **Sí**: campos del `Gasto` que devuelve. | Devuelve `Gasto`. La prueba: el gasto de F1 se devuelve con `responsibles` con `status: "pending"` y **sin** `seasons` (que es de F6). |
| `crear_gasto` | F1 | F4, F6 | F4: `forbidden` y `update_required`. F6: `seasons_only_variable`. | **Sí**. | Escribe `expense_created` **con `allocations`** aunque F1 no lo use (D-L). La prueba: el evento de F1 lleva el campo `allocations` vacío. |
| `actualizar_gasto` | F1 | F4, F6 | F4: `forbidden` y `update_required`. F6: `seasons_only_variable`. | **Sí**. | Escribe `expense_updated`. |
| `cambiar_reparto_gasto` | F1 | F4 | F4: `forbidden` y `update_required`; y el tipo de gasto `assigned`, si **D-L** se aprueba. | **Sí**: el **campo** `allocations` ya está en el formato desde F1. **Condicional**: hasta que **D-L** traiga los `assigned`, el comando no tiene efecto (`not_assigned`). | En F1 **siempre** devuelve `not_assigned`: no hay gastos `assigned` (D-F1.5 del estudio). La prueba: el comando existe en el catálogo del mapa desde F1 y su error es `not_assigned`. |
| `dejar_gasto` | F1 | F4 | F4: `forbidden` y `update_required`. | **Sí**. ⚑ Lo que pasa con sus cargos pagados es **D-V** (`docs/mapa/dominio.md` §4.5). | Escribe `expense_updated` con `active: false`: el gasto **queda inactivo, con su historial**. La prueba: el gasto sigue en `obtener_gasto` y ya no da cargos. |
| `quitar_gasto` | F1 | F4 | F4: `forbidden` y `update_required`. | **Sí**. ⚑ Ídem **D-V**. | Escribe `expense_deleted`: el gasto **sale del catálogo**. La prueba: `obtener_gasto` devuelve `expense_not_found` y `listar_gastos` ya no lo devuelve. |
| `listar_cargos` | F1 | F3 | F3: los cargos saltados y aplazados. | **Sí**. | Devuelve `Vec~Cargo~` de un mes. La prueba: los cargos se calculan al plegar, con id determinista `<expenseId>:<YYYY-MM>`. |
| `obtener_cargo` | F1 | F3, F8 | F3: el estado `skipped` y `postponedTo`. F8: el `ticket` de la compra. | **Sí**. | Devuelve `Cargo`. En F1 la fila **#24** del mapa de pantallas **no se dibuja**, así que **ninguna pantalla de F1 lo llama** (§6.1 del estudio). La prueba: el comando existe y devuelve el cargo con su id determinista. |
| `reparto_del_mes` | F1 | F3 | F3: la cuota entera, que llega **otro** comando (`cuota_mes`). | **Sí** (**D-B**): F1 devuelve lo previsto con el desglose por concepto, y F3 **añade** `cuota_mes` sin tocar esta forma. | Devuelve `RepartoDelMes`: el **`total` del mes** (opcional), por persona su `total` y sus `conceptos`. El campo `total` **nace en F1** (aquí no lo amplía nadie): es el previsto del mes, calculado por el backend, y F3 lo deja como está. La prueba: **la suma de los conceptos de una persona es su total**, **la suma de los totales de todos es la suma de los importes de los cargos del mes** (criterio 2 del roadmap de F1), y **el `total` del mes es esa misma suma** (`calc::el_total_del_mes_es_el_total_de_los_cargos`). |
| `acciones_disponibles` | F1 | F2–F9 | Cada fase **añade** sus acciones a la lista. | **Sí**, con una condición: es la recomendación de **A-9**, no una fila firme. Si no se aprueba, la fila **desaparece**, el total baja a 128 y **F1 baja de 22 a 21**. | Devuelve `Vec~AccionDisponible~`, con `habilitada` y su `motivo`. La prueba: el `motivo` es **el texto del backend**, literal, y la interfaz no deduce la regla. Es la única fuente del estado «deshabilitado» de dominio (duda **F1-D5** del estudio). |

### 3.1 Los cuatro comandos de F1 que **ninguna pantalla de F1 llama**

| El comando | Por qué no lo llama nadie en F1 | Quién lo llamará |
|---|---|---|
| `cambiar_reparto_casa` | Solo hay un modo posible en F1 (`shares`): un selector con una sola opción no dice nada (duda **F1-D4** del estudio). | Cuando se pinte el selector de modo (**#8**). |
| `cambiar_reparto_gasto` | No hay gastos `assigned` en F1 (D-L, D-F1.5). | F4, si D-L se aprueba. |
| `obtener_cargo` | La fila **#24** del mapa de pantallas no se dibuja en F1 (sus acciones son de F2 y F3). | F2. |
| `actualizar_miembro` | En F1 el nombre de una persona **no se cambia** (duda **F1-D25** del estudio), y el comando **no puede cambiar nada** (duda **F1-D26**). | F4: el mapa le añade `forbidden` y `update_required`. El nombre lo firma la persona con `firmar_mi_nombre`, que es **otro** comando (D-I). |

> **Que un comando no lo llame nadie no lo hace muerto:** los cuatro están en el
> catálogo del mapa, y las fases siguientes los llaman. Lo que **no** puede pasar es
> que una fase posterior los **cambie**: por eso el contrato está escrito aquí.

---

## 4. Los módulos que nacen en F1 (23)

Un módulo de F1 **no cambia**: lo que hacen las fases posteriores es **añadir
reglas, eventos y módulos**, nunca tocar lo que el módulo ya hace.

| La pieza | Nace en | La amplían | Qué le añaden | ¿Cabe? | Dónde se comprueba |
|---|---|---|---|---|---|---|
| `money` (`cdc-domain`) | F1 | — | — | **Sí**: los céntimos enteros, de punta a punta. | Es el `i64` de céntimos, con un **tope** en la validación de entrada (F1-R3). La prueba: un importe `i64::MAX` o negativo se rechaza con `validation` y **no se escribe nada**. |
| `period` (`cdc-domain`) | F1 | — | — | **Sí**: `YYYY-MM`. | Es un `String` con la forma `YYYY-MM` (regla 4 del contrato). La prueba: un `period` inválido se ignora y no rompe el plegado (F1-R2). |
| `split` (`cdc-domain`) | F1 | — | — | **Sí**: el resto mayor. | Es la regla del dinero del mapa (`docs/mapa/dominio.md` §4.11). La prueba: las partes suman **exactamente** el importe, y a igual resto el céntimo va a la parte que va antes en la lista. |
| `ids` (`cdc-domain`) | F1 | F4 | F4: los ids quemados **migran** al libro de la casa. | **Sí**: la tabla `burned_ids` del almacén ya existe en F1 (**D-M**). | Los ids quemados son una **tabla del almacén**, no un evento (§5.6 del mapa del dominio). La prueba: un id quemado no se vuelve a dar, y F4 lo migra al libro. |
| `event` (`cdc-domain`) | F1 | F4 | F4: la **firma** Ed25519. | **Sí**: el campo `sig` **existe** desde F1, vacío. | El `sig` es `Option` desde F1 y la forma del evento no cambia. La prueba: un evento sin firmar se pliega; F4 lo firma sin tocar la forma (§4 de `docs/mapa/arquitectura.md`). |
| `book` (`cdc-domain`) | F1 | F4, F5 | F4: `book_requires` se **emite** de verdad (el motor ya lo reconoce desde F1). F5: los libros `me:` y `pair:` se llenan. | **Sí**: el tipo de libro es una cadena opaca con prefijo, no un enum, y los tres tipos ya están registrados desde F1. | ⚑7. La prueba: F1 abre un libro `me:` (vacío) y un `pair:` sin quejarse: los tres prefijos están registrados en el tipo de libro desde F1. |
| `house` (`cdc-domain`) | F1 | F3, F4 | F3: la **regla** del modo de excedente (el campo y el evento son de F1). F4: las reglas de los roles y de la baja a 24 h, y el vínculo `person_linked`. | **Sí**: un módulo de F1 **no cambia**; lo que se añade son reglas, eventos y módulos. | Los eventos de la casa son de F1 y sus formas no cambian. La prueba: un `member_added` de F1 se pliega con las reglas de F1 y F4 le añade las suyas. |
| `expense` (`cdc-domain`) | F1 | F4, F6 | F4: el evento `responsibility_changed`. F6: el campo `seasons` en `expense_created` / `expense_updated`. | **Sí**. | `seasons` es opcional; `responsibility_changed` es un `kind` nuevo. La prueba: el evento de F1 (sin `seasons`) se pliega igual. |
| `charge` (`cdc-domain`) | F1 | F2, F3, F8 | F2: el cargo suelto de la compra (`charge_created`). F3: saltar y aplazar. F8: el campo `ticket`. | **Sí**. | El cargo suelto lo escribe un evento **nuevo** de F2, no se cambia el de F1. La condición de **D-U** (la forma del `chargeId` suelto) es de F2, no de F1. |
| `error` (`cdc-domain`) | F1 | F2, F4, F7, F8 | F2: `bad_file`. F4: `already_linked`, `not_housemate`, `invite_expired`, `invite_required`. F7: `not_supported`, `bad_qr`, `bad_offer`. F8: `unreadable_ticket`, `purchase_items_mismatch`, `purchase_too_many_items`. | **Sí**: un `code` **nuevo** por fase (§3.3 de `docs/mapa/arquitectura.md`). Los que ya existen **no cambian de nombre ni de texto**. | El `code` es **estable**: no cambia de nombre ni de significado (§3.1, regla 1). La prueba: el texto de cada `code` es el del catálogo, literal, y la interfaz lo enseña tal cual. |
| `fold_house` (`cdc-calc`) | F1 | F4 | F4: los roles, las invitaciones y los vínculos. | **Sí**. | Es una **función pura**: recibe los eventos y devuelve el estado. La prueba: no lee el reloj, no lee el almacén y no depende del orden de llegada. |
| `fold_expenses` (`cdc-calc`) | F1 | F4, F6 | F4: los responsables. F6: las temporadas (el campo `seasons`). | **Sí**. | Igual: una función pura. La prueba: el mismo libro plegado dos veces da el mismo estado. |
| `charges_of` (`cdc-calc`) | F1 | F3, F6 | F3: los cargos saltados y aplazados. F6: el previsto de la temporada. | **Sí**. | El **mes y el `now` son parámetros**: el mes lo pasa la interfaz y el `now` lo inyecta el comando; el dominio **no lee el reloj** (regla 4 de §3.3 del mapa del dominio). La prueba: `charges_of(…, "2026-03", now)` da los cargos de marzo generados hasta el mes de `now`, y con otro `now` da otro resultado sin mirar la hora. |
| `schema` (`cdc-store`) | F1 | — | — | **Sí**: la versión del esquema (`SCHEMA_VERSION`) y «más nueva ⇒ se rechaza». | La versión del esquema es el `PRAGMA user_version` del SQLite, **no** una columna de `meta` (§3.2 de `docs/uml/F0/backend.md`). La prueba: un almacén con `user_version` más nuevo **no se abre ni se modifica** (el `mtime` no cambia) (F1-R9). |
| `migrations` (`cdc-store`) | F1 | F2–F6, F8 | Cada versión nueva añade su migración: `1→2` (F2), `2→3` (F3), `3→4` (F4), `4→5` (F5), `5→6` (F6) y `6→7` (F8, **solo si se acepta D-A**: solo sube el número). | **Sí**: las migraciones van **en orden**, una por versión. | En F1 solo hay la versión 1: **no hay migración que aplicar**. La prueba: un almacén de la versión 1 se abre **sin cambiarlo** (criterio 4 del roadmap de F1), y si una migración falla, el `user_version` no avanza. |
| `books` (`cdc-store`) | F1 | F4 | ⚑ **La celda del mapa dice** «F4: la clave cifrada y la época se **usan** de verdad (en F1–F3 van vacías)», pero **eso contradice C-1** (duda **F1-D27**): la **clave** se usa **desde F1**. **Lo único que llega en F4** es la época (la rota `key_rotated`). | **Sí**: la **clave** ya se usa en F1 (⚑ C-1, duda **F1-D27**) y la época se usa en F4. | La tabla `libros` tiene su `clave` (blob) y su `epoch` desde F1. La **clave** se guarda **cifrada con la clave del aparato** desde F1 (C-1: «hay que **usar** esa columna y **no** dejarla para F4»): en F1 la clave de casa es una clave **de casa** sin sincronización, y lo que F4 cambia es **con qué** se sella, no el hecho de que se cifre. La época la rota F4. |
| `events` (`cdc-store`) | F1 | F4 | F4: **un evento por fila** (con su migración). | **Sí**: la migración está prevista desde el diseño del esquema v1. | En F1 la tabla `eventos` guarda **un registro por libro** con todos sus eventos. La prueba: F4 lo migra a un evento por fila con la migración `3→4`, sin cambiar el formato del evento. |
| `meta` (`cdc-store`) | F1 | F4 | F4: el desfase con el servidor y el estado de «al día». | **Sí**: la fila ya existe; la versión del esquema **no** está en `meta`, es el `PRAGMA user_version` (§3.2 de `docs/uml/F0/backend.md`). | En F1 se guardan `person_id` y `device_id`; `clock_offset` y `up_to_date` nacen vacíos. La prueba: F4 los rellena sin tocar la tabla. |
| `burned_ids` (`cdc-store`) | F1 | F4 | F4: los ids quemados **se migran** al libro de la casa. | **Sí** (**D-M**). | La tabla `ids_quemados` existe en F1 con su `motivo`. La prueba: un id quemado no se reutiliza; F4 lo migra al libro. |
| `commands` (`cdc-tapi`) | F1 | F2–F9 | Cada fase **añade** sus comandos (un módulo por recurso). | **Sí**: la forma del comando (§3.1 de `docs/mapa/arquitectura.md`) no cambia nunca. | Los **22** comandos de F1 están en módulos por recurso: `houses`, `members`, `expenses`, `charges`. La prueba: todos tienen la misma firma, la de §3.1 del mapa (`pub fn <nombre>(<entradas>) -> Result<<salida>, ErrorDeDominio>;`), y la salida es siempre un `Result` de un tipo entero o un `ErrorDeDominio`. |
| `errors` (`cdc-tapi`) | F1 | F2–F9 | Los `code` nuevos de cada fase. | **Sí**. | El `ErrorDeDominio` es el **único** tipo de error que cruza la interfaz. La prueba: su `code`, su `message` (en castellano) y su `campos` son los del contrato. |
| `session` (`cdc-tapi`) | F1 | F4, F9 | F4: la persona que pregunta (la real). F9: los ajustes. | **Sí**. | En F1 guarda el **periodo en curso**, el idioma y el `personId` local. La prueba: el periodo de cada consulta lo pasa la interfaz y el `now` lo inyecta el comando; el dominio **no lee el reloj** (regla 4 de `docs/mapa/dominio.md` §3.3). |
| `boot` (`cdc-tapi`) | F1 | — | — | **Sí**. | Abre el almacén, aplica las migraciones y comprueba la versión del esquema. La prueba: un almacén más nuevo se rechaza **sin escribir nada** (F1-R9). |

### 4.1 Los crates que **nacen** en F1, y los que nacen vacíos

| El crate | Qué pasa en F1 | Por qué |
|---|---|---|
| `cdc-crypto` | ⚑ **No está vacío**: por **C-1** tiene en F1 el mínimo de **XChaCha20-Poly1305 + HKDF**, y `cdc-store` **depende** de él desde F1 para cifrar el almacén. | **Duda F1-D27**: el mapa **se contradice** aquí (§5.2). `docs/mapa/arquitectura.md` §2 dice «F4 (el crate existe vacío en F1)», pero `docs/mapa/seguridad.md` §7.1 (C-1) — **«Cifrar desde F1»** — dice lo contrario: hay que **cifrar desde F1** con una **clave de aparato**, y eso obliga a que `cdc-crypto` **tenga contenido en F1** y a que `cdc-store` dependa de él. El mapa se corrige antes de F1 (`docs/mapa/seguridad.md` §7.1 dice «la decisión que hay que tomar **antes de F1**»). |
| `cdc-sync` | **Vacío**: no lo usa nadie. | Para que el *workspace* no cambie de forma cuando llegue (F4). Un crate vacío con su `Cargo.toml` y su módulo raíz cuesta dos ficheros. |
| `cdc-fixtures` | Solo guarda el **almacén de ejemplo congelado** de la versión 1 (datos, no lógica). | El roadmap de F1 pide «un almacén de ejemplo congelado de esta versión». |
| `cdc-app` | El esqueleto de la app de Tauri: la app llama a `cdc-tapi` y nada más. | La interfaz no es un crate: no depende de ningún crate, y los crates no dependen de ella. |

> **Un crate vacío no es «API para luego»**: es **machinery** que el mapa ya
> cuenta (§2.1 del mapa de la arquitectura: «Por qué `cdc-crypto` y `cdc-sync` se
> crean vacíos en F1»). Se cumple el principio **VI. Lo justo** de la constitución del
> proyecto (`.specify/memory/constitution.md`): no se implementa nada
> que el mapa no pida.
>
> **⚑ `cdc-crypto` es la excepción, y por eso lleva la duda F1-D27.** La razón que
> el mapa da para crear ese crate vacío («que el *workspace* no cambie de forma
> cuando llegue») sigue valiendo, pero **C-1 le pide contenido en F1**, y las dos
> cosas no pueden ser verdad a la vez. No lo decide este documento: lo decide
> Gabriel, y el mapa se corrige (una sola vez, en los dos sitios) antes de
> programar F1.

---

## 5. Lo que **no** cabe, y las dudas para Gabriel

### 5.1 Las tres filas que **caben con una condición**

| La pieza | La condición | Qué pasa si no se cumple |
|---|---|---|
| **Cargo** (el `chargeId` del cargo suelto) | **D-U**: el id del cargo suelto de una compra es `suelto:<paymentId>` o `suelto:<YYYY-MM>`. | **No toca a F1**: el `Cargo` de F1 solo conoce el cargo de gasto, cuyo id es determinista (`<expenseId>:<YYYY-MM>`) y no depende de D-U. La decisión es **antes de F2**. Duda **G1** de `docs/mapa/crecimiento.md` §4.8. |
| **Gasto** (el campo `allocations`) | **D-L**: el reparto por pesos (los gastos `assigned`) entra después. | **No toca a F1**: el campo **viaja desde F1** aunque F1 no lo use. Si D-L se decide en contra (no hay `assigned`), el campo se queda **vacío** y no se reescribe nada. |
| **`acciones_disponibles`** | **A-9**: es una recomendación, no una fila firme. | Si no se aprueba, la **fila desaparece** del catálogo del mapa, el total de comandos baja de **129** a **128** y **F1 baja de 22 a 21** (`docs/mapa/arquitectura.md` §3.5), y F1 se queda sin la fuente del estado «deshabilitado» de dominio (duda **F1-D5** del estudio). |

### 5.2 Las dudas que esta tabla **anota** (y no decide)

| # | La duda | Qué bloquea en F1 | Qué es lo que **esta** tabla hace |
|---|---|---|---|
| **F1-DU** | **D-U · El id del cargo suelto de una compra**: `suelto:<paymentId>` o `suelto:<YYYY-MM>`. | La forma del `Cargo` de F1 **no** (el cargo de F1 tiene id determinista); **la de F2**, que escribe `charge_created`. | Anotada. **F1 no la hereda**: el `Cargo` de F1 no tiene cargo suelto. La decisión es **antes de F2**. |
| **F1-DL** | **D-L · El reparto por pesos (`assigned`)**: ¿entra en F1? | El **tipo** de gasto del catálogo y el campo `allocations`. | Anotada. El campo **viaja desde F1** en cualquier caso: por eso la decisión no estorba. |
| **F1-DA** | **A-9 · `acciones_disponibles`**: ¿es un comando? | La fuente del estado «deshabilitado» de dominio. | Anotada. El **contrato** está escrito (`docs/uml/F1/backend.md` §3.2, fila 22), para que si se aprueba no haya que inventarlo; si no, la fila desaparece. |
| **F1-DC** | **D-C · Los roles en F1–F3**: ¿quién es admin? | Nada en F1: **nadie lee los roles** (§6.1 del estudio), así que F1 no tiene errores de permisos. | Anotada. El `role` lo escribe `member_added`; el `isTreasurer` lo pone el plegado (duda **F1-D31**). F4 los **rellena**. |
| **F1-DI** | **D-I · El nombre firmado** (`member_profile`). | Nada en F1: el nombre lo escribe el admin con `member_added`. | Anotada. El `kind` `member_profile` **está declarado desde F1**. |
| **F1-DV** | **D-V · Lo ya pagado al dejar o borrar un gasto**. | Nada en F1: **no hay pagos**. | Anotada. En F1, `dejar_gasto` y `quitar_gasto` tienen el mismo efecto sobre las cifras. |
| **F1-DR** | **D-R · Los ajustes visuales**: ¿en el libro `me:` o en el dispositivo? | Nada en F1: la pantalla es de F9. | Anotada. El **tipo** `settings_changed` está declarado desde F1 y el libro `me:` **existe** desde F1, vacío. |
| **F1-DW** | **D-W · Los límites de cada nombre**. | Los mensajes de error de los formularios de F1. | Anotada. El `code` es **uno** (`invalid_name`) con `campos` señalando el campo; **el límite de cada uno es el suyo** (la opción que D-W propone: persona 1–60, casa 1–60, gasto «no vacío») (duda **F1-D6** del estudio). |
| **F1-DB** | **D-B · Qué devuelve F1 al calcular el reparto del mes**. | La **forma** de la respuesta de `reparto_del_mes`. | Anotada. La forma **simple** (el `total` del mes, opcional, y por persona su `total` y sus `conceptos`) es la del §6 del `docs/uml/F0/backend.md`; F3 **añade** `cuota_mes`, que es **otro** comando. |
| **F1-D27** | **⚠ El cifrado del almacén en F1: el mapa se contradice.** `docs/mapa/arquitectura.md` §2 dice que `cdc-crypto` **existe vacío en F1**, y `docs/mapa/arquitectura.md` §4.1 («Lo que NO se prepara (a propósito)») que en F1–F3 **no** se implementa la firma ni el cifrado («son código muerto hasta F4»). Pero `docs/mapa/seguridad.md` §7.1 (**C-1**) exige **cifrar desde F1** con una **clave de aparato** (derivada de la clave del sistema, en el almacén de credenciales del sistema), y de ahí sale el requisito **F1-R1** («el libro y el almacén **no están en claro**»). C-1 dice que eso «**se corrige antes de F1**» y que hay que «**usar** la columna `clave` de la tabla `libros` y **no** dejarla para F4». | La columna `clave` de la tabla `libros`, el módulo `device_key`, el contenido de `cdc-crypto` en F1, y la dependencia `cdc-store → cdc-crypto` (que el mapa ya declara, pero con un crate vacío). | Anotada, y **no** se decide aquí. Este documento **aplica C-1** (que es lo que pide el requisito de seguridad de la fase, y por tanto lo que la revisión de seguridad exigirá) y **anota** la contradicción con `docs/mapa/arquitectura.md` §2 y con §4.1 del mismo documento. Cuando Gabriel decida, se corrige el mapa **en los dos sitios** y se ajustan estos tres documentos. Ver `docs/uml/F1/backend.md` §5 y §7. |
| **F1-D26** | **El `kind` que escribe `actualizar_miembro` en F1**. | El registro de cambios, **si** hace falta un suceso nuevo para renombrar a un miembro. | Anotada, y **no** se inventa un `kind` (en F1 el comando **no cambia nada**): `member_added` lleva el nombre al añadir y `member_profile` solo puede poner **el nombre del autor** («nadie pone el nombre de otro»: `core/src/local/house.ts`). Si el mapa decide que el admin renombra, hace falta un `kind` **nuevo**, y entonces **nace en F1** (antes de publicar), para no tener que reescribir un evento ya publicado. Ver `docs/uml/F1/backend.md` §7. |
| **F1-D28** | **Qué hace válidos los porcentajes de la casa**: el mapa no lo dice (`docs/mapa/dominio.md` §4.1 y §4.11). | El `validation` de `cambiar_porcentajes_casa` y la regla de la fila **Casa** de §1. | Anotada, y **propuesta**: la regla del legado (enteros entre 0 y 100 que suman 100 entre los que participan). Ver `docs/uml/F1/backend.md` §4.1 y §7. |
| **F1-D29** | **De dónde sale `Gasto.responsibleMode`**: es campo de F1, pero ningún evento lo escribe y ninguna regla dice cómo se calcula. | El `Gasto` que devuelven los comandos (fila **Gasto** de §1). | Anotada, y **propuesta**: lo deriva el plegado (`chosen` si trae `responsibles`, `all` si no). Ver `docs/uml/F1/dominio.md` §4.3. |
| **F1-D30** | **Cómo entra un importe en el backend**: el mapa dice «nunca texto» (`docs/mapa/arquitectura.md` §1.3) y «todo importe es `Importe`» (regla 3), y F1-R5 prohíbe que la interfaz calcule. | La entrada de `crear_gasto` y `actualizar_gasto` (filas de §3). | Anotada, y **propuesta**: entra el texto tecleado y lo parsea `cdc-domain::money`; la salida sigue siendo `Importe`. Ver `docs/uml/F1/backend.md` §3.3 y §7. |
| **F1-D31** | **Los campos de `Miembro` que `member_added` no lleva** (`isTreasurer`, `surplus`, `participates`, `joinedAt`), y los tres `kind` de rol, tesorero y excedente, que ningún comando de F1 escribe. **D-C** propone guardar `isTreasurer` en `member_added` y **⚑5** dice que el valor por defecto de `surplus` «viaja en el evento de F1». | Las filas **Persona virtual**, **Rol / tesorería** y **Modo de excedente** de §1, las de los tres `kind` de §2 y la lista de §2.1. | Anotada, y **propuesta**: el plegado les pone su valor por defecto y los tres `kind` quedan declarados y sin escritor. |
| **F1-D32** | **Los cargos de un mes que todavía no ha llegado**: el mapa los genera «hasta el mes del `now` de la consulta» (`docs/mapa/dominio.md` §4.3); el estudio (T4) dice que el backend calcula los de cualquier mes. | La fila `charges_of` de §4 y lo que devuelve `reparto_del_mes` para un mes posterior al de `now`. | Anotada. Se aplica el mapa: hasta el mes del `now`. Ver `docs/uml/F1/backend.md` §3.4 y §7. |

> **Ninguna de estas dudas se decide aquí.** Cuando Gabriel decida, se corrige el
> **documento dueño** (el mapa) y esta tabla, en el mismo commit. La tabla de
> arriba **no** es la lista de dudas de la fase: es **la parte que toca a este
> documento**; la lista de dudas de la fase está en `docs/diseno/F1/estudio.md`
> §10 (las de esta tabla están **allí** con su número: `F1-D26` a `F1-D32` en
> `docs/diseno/F1/estudio.md` §10.2, las del mapa en `docs/diseno/F1/estudio.md`
> §10.1).

### 5.3 Lo que **no** se prepara a propósito

Mandan aquí los principios **VI. Lo justo** y **I. El diseño se piensa entero y cada
fase solo añade** de la constitución del proyecto (`.specify/memory/constitution.md`).
F1 **no** prepara:

- La **firma** (Ed25519): es código muerto hasta F4 (el campo `sig` existe y va
  vacío). **El cifrado no**: ese sí se prepara en F1, por **C-1** (duda
  **F1-D27**).
- El **buzón** ni los **canales**: son de F4 y F7.
- Los libros `me:` y `pair:` **más allá del nombre opaco**: su contenido es de F5.
- El **reparto por ingresos** (`income`): es **D8**, una fase posterior a F4.
- Los **ingresos** (`works`, `monthlyIncomeCents`): son de D8.
- El **`ownOnly`**: es de D8.

> **La diferencia entre «no se prepara» y «no cabe».** «No se prepara» es una
> decisión **deliberada** que el mapa ya tomó (`docs/mapa/arquitectura.md` §4.1:
> «Lo que NO se prepara (a propósito)»). «No cabe» sería un fallo de diseño. En
> esta tabla **no hay ninguna fila que no quepa**: las tres que tienen condición
> están explicadas, y las dudas son de F2 o posteriores.
>
> **⚠ El cifrado del almacén es la excepción, y es una contradicción del mapa.**
> `docs/mapa/arquitectura.md` §4.1 («Lo que NO se prepara (a propósito)») dice que en
> F1–F3 **no** se implementa el cifrado («son código muerto hasta F4»). Pero
> `docs/mapa/seguridad.md` §7.1 (**C-1**) exige **cifrar desde F1** con la **clave del
> aparato**, porque es «la única medida que protege los datos de F1–F3», y el requisito
> **F1-R1** lo pide. Los dos no pueden ser verdad: la corrección la hace **Gabriel**, y
> el mapa se arregla en los dos sitios a la vez (duda **F1-D27**).

---

## 6. Lo que se comprueba de esta tabla

| Qué | Cómo |
|---|---|
| Los **cuatro recuentos** (10, 19, 22, 23) | Los dice la cabecera y salen con `grep`. |
| Que **cada pieza de F1** tenga fila | Las cuatro tablas cubren lo que declara `docs/mapa/crecimiento.md` §F1.1 a §F1.4. |
| Que **no haya fila de una pieza que no sea de F1** | Las piezas son las del mapa; ninguna se ha inventado. |
| Que **cada fila diga cómo cabe** | La columna «¿Cabe?» no tiene celdas vacías. |
| Que **cada fila diga dónde se comprueba** | La columna «Dónde se comprueba» no tiene celdas vacías. |
| Que **las fases posteriores no cambien nada** | Las **74** filas dicen «Sí», «Sí, con una condición» o la duda. |

> **El recuento de filas.** Las **74** filas de piezas están en las cuatro
> tablas: §1 (10), §2 (19), §3 (22) y §4 (23). La suma se comprueba con la orden
> de la cabecera.

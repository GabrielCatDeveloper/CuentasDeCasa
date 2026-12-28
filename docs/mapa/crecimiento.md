# Mapa del crecimiento · cada pieza de la app, de F1 a F9 (F0.4)

Estado: propuesta de MiniMax-M4 para revisar con M3 y aprobar con Gabriel.
Fecha: 28 de diciembre de 2026.
Alcance: **todas** las fases del port a Rust + Tauri V2 (`docs/roadmap.md`, §4).

Este documento dice **cómo crece cada pieza** de la app: qué nace en qué fase, qué le
añaden las fases siguientes y **si eso es solo añadir** o si obliga a cambiar lo ya
publicado.

> **La regla que manda** (Constitución, I): una fase posterior **añade** (un evento,
> un campo opcional con valor por defecto, un comando, un error, un módulo); **no**
> renombra, cambia tipos o significados, parte entidades, cambia identidades ni
> reescribe datos guardados.

## De dónde sale

| Documento | Qué aporta (y es la **fuente única**) |
|---|---|
| `docs/mapa/dominio.md` | Las entidades (§4), el catálogo de cambios (§5) y las dudas (§11). |
| `docs/mapa/arquitectura.md` | Los crates, los módulos (§2) y los comandos (§3.4). |
| `docs/roadmap.md` | Las fases (§4) y las decisiones D1–D9 (§5). |
| `docs/uml/F0/` | Los diagramas: lo que el UML de cada fase **no puede contradecir**. |

**Una cosa, un sitio.** Este documento **no repite** las tablas de los mapas: las
**enlaza**. Si una fila cambia, cambian la tabla del mapa y esta en el mismo commit.
Los recuentos se sacan con un script (ver §5), no a ojo.

## Cómo se leen las tablas

Cada sección es una **fase de nacimiento** (`## F1` … `## F9`): el UML de cada fase
lee **solo la suya**. Dentro, cuatro tablas con **una fila por pieza**: las entidades
(`.1`), los eventos del registro (`.2`), los comandos (`.3`) y los módulos (`.4`). El
número del título es el recuento de filas, y es el de §1.

| Columna | Qué dice |
|---|---|
| **Pieza** | La entidad, el evento, el comando o el módulo. Con su nombre **exacto**, el del mapa. |
| **Nace en** | La fase en que aparece por primera vez. |
| **La amplían** | Las fases posteriores que le añaden algo. |
| **Qué le añaden** | **Qué** exactamente: el campo, el evento, el comando, el error, la regla. |
| **¿Solo añadir?** | **Sí**: solo campos, eventos, comandos, errores o reglas nuevos. **No**: lo que obliga a cambiar lo ya publicado, y por qué. |

**Lo que no es una ampliación.** `invalid_name` y `validation` valen desde F1 para
todo comando que reciba un nombre o datos, y `unauthorized` lo reciben todos los
comandos de F4 en adelante **desde que nacen** (§3.4.1 de
`docs/mapa/arquitectura.md`): ninguno de los tres es una ampliación de una fila.

**Qué marca ⚑.** Lo que hay que decidir **antes** de la fase que lo usa: las decisiones
que F1 deja cerradas por una fase posterior están en §F1.5, y las dudas sin decidir, en
§4.8.

## Las tres clases de fila

| Clase | Qué es | Qué obliga |
|---|---|---|
| **Añadir** | Un campo opcional, un evento, un comando, un error o un módulo nuevo. | Nada: la versión vieja lo ignora (§6.2 de `docs/mapa/dominio.md`). |
| **Rellenar** | Un campo que ya existe en el formato y que una fase posterior **empieza a usar**. | Nada: el valor por defecto ya estaba. |
| **Cambiar** | Renombrar, cambiar un tipo o un significado, partir una entidad, cambiar una identidad o reescribir eventos guardados. | **Corrige el mapa antes** (§4 de este documento). |

> **Una fila «Cambiar» es un defecto del mapa, no una fase.** O se corrige el mapa
> para que sea «Añadir» o «Rellenar», o se anota como **duda para Gabriel** (§4), que
> es lo único que este documento decide: **no decide las dudas**.

---

## 1. El resumen: qué nace en cada fase

| Fase | Entidades | Eventos | Comandos | Módulos | Total de filas |
|---|---|---|---|---|---|
| **F1** | 10 | 19 | 22 | 23 | 74 |
| **F2** | 8 | 10 | 22 | 5 | 45 |
| **F3** | 5 | 11 | 15 | 5 | 36 |
| **F4** | 4 | 10 | 37 | 8 | 59 |
| **F5** | 4 | 13 | 14 | 4 | 35 |
| **F6** | 3 | 5 | 9 | 5 | 22 |
| **F7** | 1 | 0 | 3 | 1 | 5 |
| **F8** | 2 | 1 | 4 | 2 | 9 |
| **F9** | 1 | 0 | 3 | 2 | 6 |
| **Total** | **38** | **69** | **129** | **55** | **291** |

> **De dónde salen los recuentos.** Los **sacó un script** (§5), no a ojo: los
> comandos con la tabla de `docs/mapa/arquitectura.md` §3.4 (129), los eventos con el
> catálogo de `docs/mapa/dominio.md` §5 (69 **filas**, 66 **nombres** distintos: tres
> `kind` viven en dos libros), los módulos con §2.2–§2.6 de la arquitectura (55) y las
> entidades con §4.0 del mapa del dominio (38). Si el script y esta tabla no
> coinciden, **manda el script**.

**Lo que hay que leer con cuidado en estos números.**

- **Una fila por pieza.** Cada entidad, evento, comando y módulo tiene **una** fila,
  en la sección de la fase en que nace: son las **291** de la tabla. Lo que una fase
  posterior le añade está en la columna «La amplían» de esa fila.
- **Los eventos (69 filas, 66 nombres).** `debt_created`, `repayment_created` y
  `debt_deleted` viven **en dos libros** a la vez (`me:` y `pair:`), así que el
  catálogo tiene 69 filas pero solo 66 nombres distintos.
- **Los eventos de F1 (19)** son los que nacen en el libro `house:` más el
  `settings_changed` del libro `me:` (que se declara en F1, aunque su uso sea de F9).
- **Los eventos de F5 (13)** son 6 del libro `me:` y 7 del libro `pair:`.
- **Los eventos de F9 (0).** F9 **no añade ningún `kind`**: usa el `settings_changed`
  que ya está declarado desde F1 (**D-R**). Por eso su fila está en la sección de F1.
- **Los módulos de F9 (2)**: el de `cdc-domain` (`settings`) y el de `cdc-tapi`
  (`settings`).
- **Las entidades de F1 (10)**: casa, persona virtual, gasto, reparto, cargo, parte
  de cargo, mes/periodo, rol/tesorería, dispositivo (el `deviceId`) y modo de
  excedente (el campo `surplus`). El **vínculo** nace en **F4**.

---

## F1 · La casa y el reparto

**Lo que F1 tiene que dejar decidido ya por culpa de una fase posterior** está en
§F1.5 (⚑1 a ⚑7). Son decisiones que, si se aplazan, obligan a **reescribir un evento
ya publicado** (que está prohibido) o a **cambiar un tipo** (que rompe lo publicado).

### F1.1 Las entidades que nacen en F1 (10)

| Pieza | Nace en | La amplían | Qué le añaden | ¿Solo añadir? |
|---|---|---|---|---|
| **Casa** | F1 | F4; D8 (una fase posterior a F4, sin decidir) | F4: `pendingInviteId` (la invitación pendiente más reciente) y `epoch` **en uso** (lo rota `key_rotated`). D8: el escritor y la regla de `ownOnly` y del valor `income`. | **Sí**: campos opcionales y un evento nuevo. ⚑ El `epoch` tiene que escribirse ya (§4.1). |
| **Persona virtual** (Miembro) | F1 | F3, F4 | F3: la **regla** de `surplus` (el campo es de F1). F4: `pendingDemotion` y `demotionRequestedBy`; `role` e `isTreasurer` **se aplican**; el nombre lo firma la persona (`member_profile`, **D-I**). | **Sí**: campos opcionales y reglas nuevas. `role`, `isTreasurer` y `surplus` nacen en F1 con su valor por defecto. |
| **Gasto** | F1 | F2, F4, F6 | F2: `suggestedAmountCents` (el campo; el comando es de F6). F4: los responsables aceptan o rechazan (`responsibility_changed`). F6: `seasons` y `pendingNameCorrection`. | **Sí**: campos opcionales y un evento nuevo. El campo `allocations` ya está desde F1 (**D-L**). |
| **Reparto** | F1 | — | — | **Sí**: en F1 solo hay `shares` (a partes iguales o por porcentajes). El modo `income` es **D8**: una fase posterior a F4, sin decidir (§4.8, G8). |
| **Cargo** | F1 (derivado) | F2, F3, F8 | F2: `paymentId` y `paymentStatus`, y el cargo **suelto** de una compra. F3: `plannedAmountCents`, `postponedTo` y el estado `skipped`. F8: el campo `ticket` de la compra. | **Sí**, con una condición: ⚑ la forma del `chargeId` suelto depende de **D-U**, sin decidir (§4.3). |
| **Parte de cargo** | F1 (derivado) | F2 | F2: el `status` (`paid` / `partial` / `pending`), al repartir lo pagado entre las partes. | **Sí**: el estado se calcula; no se guarda. |
| **Mes / periodo** | F1 | — | — | **Sí**: es un valor (`YYYY-MM`), no una entidad. |
| **Rol / tesorería** | F1 (el campo) / F4 (la regla) | F4 | F4: los roles **se aplican** (`admin`, `editor`, `member`) e `isTreasurer` pasa a ser un permiso real. | **Sí**: es **D-C**. El campo existe en F1 con su valor por defecto y F4 **lo rellena**, no lo cambia. |
| **Dispositivo** | F1 (el `deviceId`) / F4 (la entidad) | F4, F7 | F4: la **entidad** (`personId`, `lastSeenAt`, lo que tiene y lo que le falta). F7: el emparejamiento por QR en la misma red (un canal más). | **Sí**: en F1 solo existe el `deviceId` local y el tipo `DeviceId` ya es el definitivo. |
| **Modo de excedente** | F1 (el campo) / F3 (el efecto) | F3 | F3: la **regla** (qué pasa con lo que sobra: compensar o devolver del bote). | **Sí**: el campo `Miembro.surplus` y su evento `member_surplus_changed` son de F1; lo que llega en F3 es la regla (§4.2). |

### F1.2 Los eventos que nacen en F1 (19)

| Evento | Nace en | La amplían | Qué le añaden | ¿Solo añadir? |
|---|---|---|---|---|
| `house_created` | F1 | F4 | F4: **rellena** `signingPublicKey` y `encryptionPublicKey` (van vacías en F1–F3, **D-O**); la época que escribe la rota `key_rotated`. | **Sí**: los campos ya están en el evento. ⚑ El `epoch` tiene que viajar ya (§4.1). |
| `house_renamed` | F1 | — | — | **Sí**. |
| `house_split_changed` | F1 | D8 (una fase posterior a F4, sin decidir) | D8: el escritor y la regla del valor `income`. | **Sí**: el valor ya está en el enum del evento desde F1 (§4.8, G8). |
| `house_shares_changed` | F1 | — | — | **Sí**: escribe `shares: null \| [{personId, percent}]`, la misma forma que el campo (§4.4). |
| `member_added` | F1 | F4 | F4: se usa también con el código de persona (`añadir_por_codigo_persona`); las claves públicas dejan de ir vacías; el `name` lo firma la persona con `member_profile` (**D-I**). | **Sí**. |
| `member_removed` | F1 | F2, F4 | F2: la regla de que nadie se va con saldo pendiente (`member_has_balance`). F4: las reglas de rol (`forbidden`, `last_admin`). | **Sí**: el evento no cambia; lo que se añade son reglas que lo rechazan. |
| `member_left` | F1 | F4 | F4: la acción (`salir_de_casa`). | **Sí**: el evento ya existe con su forma desde F1. |
| `member_role_changed` | F1 (se aplica en F4) | F4 | F4: la regla (quién puede cambiar un rol) y la baja a 24 h. | **Sí** (**D-C**). |
| `member_treasurer_changed` | F1 (se aplica en F4) | F4 | F4: la regla (quién es tesorero). | **Sí** (**D-C**). |
| `member_participation_changed` | F1 | — | — | **Sí**. |
| `member_surplus_changed` | F1 (el efecto es de F3) | F3 | F3: el **efecto** (cómo se aplica el modo de excedente al saldo). | **Sí**: el campo `Miembro.surplus` y su valor por defecto viajan en este evento desde F1 (§4.2). |
| `member_profile` | F1 (el firma es de F4) | F4 | F4: lo **firma** la persona (`firmar_mi_nombre`, **D-I**). | **Sí**. |
| `demotion_scheduled` | F1 (la regla es de F4) | F4 | F4: la regla (baja a 24 h). | **Sí**. |
| `demotion_cancelled` | F1 (la regla es de F4) | F4 | F4: la regla. | **Sí**. |
| `expense_created` | F1 | F6 | F6: el campo `seasons` (las temporadas). | **Sí**: campo opcional. |
| `expense_updated` | F1 | F6 | F6: el campo `seasons`. | **Sí**. |
| `expense_deleted` | F1 | — | — | **Sí**. ⚑ Lo que pasa con sus cargos ya pagados es **D-V** (§4.5). |
| `allocations_updated` | F1 | D-L (sin decidir) | **D-L**: los gastos `assigned` con reparto por pesos. El **campo** ya está desde F1; lo que falta es el uso. | **Sí**: es lo que **D-L** deja escrito. |
| `settings_changed` (libro `me:`) | F1 (el tipo) / F9 (el uso) | F9 | F9: el escritor (`guardar_ajustes`) y la regla. | **Sí** (**D-R**): el **tipo** está declarado desde F1 y el libro `me:` **existe** desde F1, vacío. |

### F1.3 Los comandos que nacen en F1 (22)

| Comando | Nace en | La amplían | Qué le añaden | ¿Solo añadir? |
|---|---|---|---|---|
| `crear_casa` | F1 | F4 | F4: `update_required` (escribe en un libro). | **Sí**. |
| `listar_casas` | F1 | F4 | F4: más de una casa por persona (el listado crece, no la forma). | **Sí**. |
| `obtener_casa` | F1 | — | — | **Sí**. |
| `renombrar_casa` | F1 | F4 | F4: `forbidden` (es de admin) y `update_required`. | **Sí**: es una fila de §3.4.1 de `docs/mapa/arquitectura.md`. |
| `cambiar_reparto_casa` | F1 | F4; D8 (una fase posterior a F4, sin decidir) | F4: `forbidden` y `update_required`. D8: el valor `income`. | **Sí**. |
| `cambiar_porcentajes_casa` | F1 | F4 | F4: `forbidden` y `update_required`. | **Sí**. |
| `listar_miembros` | F1 | — | — | **Sí**. |
| `añadir_miembro` | F1 | F4 | F4: `forbidden` y `update_required`. | **Sí**. |
| `actualizar_miembro` | F1 | F4 | F4: `forbidden` y `update_required`; el nombre lo **firma** la persona con otro comando (`firmar_mi_nombre`, **D-I**). | **Sí**: el comando **no** cambia de forma; lo que se añade es otro comando (§F4.3). |
| `cambiar_participacion` | F1 | F4 | F4: `update_required`. | **Sí**. |
| `quitar_miembro` | F1 | F2, F4 | F2: `member_has_balance`. F4: `forbidden`, `last_admin` y `update_required`. | **Sí**: **la lista de errores crece**, la forma no (§3.4.1 de `docs/mapa/arquitectura.md`). |
| `listar_gastos` | F1 | — | — | **Sí**. |
| `obtener_gasto` | F1 | F4, F6 | F4: el `status` de los responsables (aceptado o rechazado). F6: `seasons`. | **Sí**: campos del `Gasto` que devuelve. |
| `crear_gasto` | F1 | F4, F6 | F4: `forbidden` y `update_required`. F6: `seasons_only_variable`. | **Sí**. |
| `actualizar_gasto` | F1 | F4, F6 | F4: `forbidden` y `update_required`. F6: `seasons_only_variable`. | **Sí**. |
| `cambiar_reparto_gasto` | F1 | F4 | F4: `forbidden` y `update_required`; y el tipo de gasto `assigned`, si **D-L** se aprueba. | **Sí**: el **campo** `allocations` ya está en el formato desde F1. **Condicional**: hasta que **D-L** traiga los `assigned`, el comando no tiene efecto (`not_assigned`). |
| `dejar_gasto` | F1 | F4 | F4: `forbidden` y `update_required`. | **Sí**. ⚑ Lo que pasa con sus cargos pagados es **D-V** (§4.5). |
| `quitar_gasto` | F1 | F4 | F4: `forbidden` y `update_required`. | **Sí**. ⚑ Ídem **D-V**. |
| `listar_cargos` | F1 | F3 | F3: los cargos saltados y aplazados. | **Sí**. |
| `obtener_cargo` | F1 | F3, F8 | F3: el estado `skipped` y `postponedTo`. F8: el `ticket` de la compra. | **Sí**. |
| `reparto_del_mes` | F1 | F3 | F3: la cuota entera, que llega **otro** comando (`cuota_mes`). | **Sí** (**D-B**): F1 devuelve lo previsto con el desglose por concepto, y F3 **añade** `cuota_mes` sin tocar esta forma. |
| `acciones_disponibles` | F1 | F2–F9 | Cada fase **añade** sus acciones a la lista. | **Sí**, con una condición: es la recomendación de **A-9**, no una fila firme. Si no se aprueba, la fila **desaparece** y el total baja a 128. |

### F1.4 Los módulos que nacen en F1 (23)

| Módulo (crate) | Nace en | La amplían | Qué le añaden | ¿Solo añadir? |
|---|---|---|---|---|
| `money` (`cdc-domain`) | F1 | — | — | **Sí**: los céntimos enteros, de punta a punta. |
| `period` (`cdc-domain`) | F1 | — | — | **Sí**: `YYYY-MM`. |
| `split` (`cdc-domain`) | F1 | — | — | **Sí**: el resto mayor. |
| `ids` (`cdc-domain`) | F1 | F4 | F4: los ids quemados **migran** al libro de la casa. | **Sí**: la tabla `burned_ids` del almacén ya existe en F1 (**D-M**). |
| `event` (`cdc-domain`) | F1 | F4 | F4: la **firma** Ed25519. | **Sí**: el campo `sig` **existe** desde F1, vacío. |
| `book` (`cdc-domain`) | F1 | F4, F5 | F4: `book_requires` se **emite** de verdad (el motor ya lo reconoce desde F1). F5: los libros `me:` y `pair:` se llenan. | **Sí**: el tipo de libro es una cadena opaca con prefijo, no un enum, y los tres tipos ya están registrados desde F1. |
| `house` (`cdc-domain`) | F1 | F3, F4 | F3: la **regla** del modo de excedente (el campo y el evento son de F1). F4: las reglas de los roles y de la baja a 24 h, y el vínculo `person_linked`. | **Sí**: un módulo de F1 **no cambia**; lo que se añade son reglas, eventos y módulos. |
| `expense` (`cdc-domain`) | F1 | F4, F6 | F4: el evento `responsibility_changed`. F6: el campo `seasons` en `expense_created` / `expense_updated`. | **Sí**. |
| `charge` (`cdc-domain`) | F1 | F2, F3, F8 | F2: el cargo suelto de la compra (`charge_created`). F3: saltar y aplazar. F8: el campo `ticket`. | **Sí**. |
| `error` (`cdc-domain`) | F1 | F2, F4, F7, F8 | F2: `bad_file`. F4: `already_linked`, `not_housemate`, `invite_expired`, `invite_required`. F7: `not_supported`, `bad_qr`, `bad_offer`. F8: `unreadable_ticket`, `purchase_items_mismatch`, `purchase_too_many_items`. | **Sí**: un `code` **nuevo** por fase (§3.3 de `docs/mapa/arquitectura.md`). Los que ya existen **no cambian de nombre ni de texto**. |
| `fold_house` (`cdc-calc`) | F1 | F4 | F4: los roles, las invitaciones y los vínculos. | **Sí**. |
| `fold_expenses` (`cdc-calc`) | F1 | F4, F6 | F4: los responsables. F6: las temporadas (el campo `seasons`). | **Sí**. |
| `charges_of` (`cdc-calc`) | F1 | F3, F6 | F3: los cargos saltados y aplazados. F6: el previsto de la temporada. | **Sí**. |
| `schema` (`cdc-store`) | F1 | — | — | **Sí**: la versión del esquema (`SCHEMA_VERSION`) y «más nueva ⇒ se rechaza». |
| `migrations` (`cdc-store`) | F1 | F2–F6, F8 | Cada versión nueva añade su migración: `1→2` (F2), `2→3` (F3), `3→4` (F4), `4→5` (F5), `5→6` (F6) y `6→7` (F8, **solo si se acepta D-A**: solo sube el número). | **Sí**: las migraciones van **en orden**, una por versión. |
| `books` (`cdc-store`) | F1 | F4 | F4: la clave cifrada y la época se **usan** de verdad (en F1–F3 van vacías). | **Sí**. |
| `events` (`cdc-store`) | F1 | F4 | F4: **un evento por fila** (con su migración). | **Sí**: la migración está prevista desde el diseño del esquema v1. |
| `meta` (`cdc-store`) | F1 | F4 | F4: el desfase con el servidor y el estado de «al día». | **Sí**: la fila ya existe; la versión del esquema **no** está en `meta`, es el `PRAGMA user_version` (§3.2 de `docs/uml/F0/backend.md`). |
| `burned_ids` (`cdc-store`) | F1 | F4 | F4: los ids quemados **se migran** al libro de la casa. | **Sí** (**D-M**). |
| `commands` (`cdc-tapi`) | F1 | F2–F9 | Cada fase **añade** sus comandos (un módulo por recurso). | **Sí**: la forma del comando (§3.1 de `docs/mapa/arquitectura.md`) no cambia nunca. |
| `errors` (`cdc-tapi`) | F1 | F2–F9 | Los `code` nuevos de cada fase. | **Sí**. |
| `session` (`cdc-tapi`) | F1 | F4, F9 | F4: la persona que pregunta (la real). F9: los ajustes. | **Sí**. |
| `boot` (`cdc-tapi`) | F1 | — | — | **Sí**. |

### F1.5 Lo que F1 tiene que dejar decidido ya (⚑)

Estas son las decisiones que **no se pueden aplazar** a su fase, porque hacerlo obliga
a **reescribir un evento ya publicado** o a **cambiar un tipo**. Cada una dice qué
pasa si se aplaza y en qué queda.

| # | Qué tiene que decidir F1 | Por qué no se puede aplazar | En qué queda |
|---|---|---|---|
| **⚑1** | **El autor de cada cambio**: el `author` del evento es **quien lo escribió**, y de ahí salen las reglas «nadie decide lo suyo» (`not_creator`, `own_needs_other_treasurer`, `own_correction`). | Esas reglas nacen en F2 (confirmar una aportación) y en F6 (aprobar una corrección). Si F2 y F6 no dejaran escrito **quién creó** la aportación, el pago o la corrección, F4–F6 no podrían aplicarlas sin **reescribir** los eventos ya publicados. | **Ya está escrito en el mapa**: el `author` del evento (§3.2 de `docs/mapa/dominio.md`) y los campos «quién» de las entidades, que **se derivan** de él (§4.13 de `docs/mapa/dominio.md`). F1 solo tiene que **usarlo**: el `author` es el `personId` local del dispositivo (§4 de `docs/mapa/arquitectura.md`). |
| **⚑2** | **La época de la clave de casa** (`epoch`), que viaja en `house_created`. | `key_rotated` (F4) lleva `epoch`. Si `house_created` (F1) no lo llevara, F4 no sabría la época inicial sin **reescribir** el evento de la casa ya publicado. | **Resuelto**: `house_created` escribe `epoch: 1` (§5.2 de `docs/mapa/dominio.md`). |
| **⚑3** | **El reparto por porcentajes** tiene que poder volver a «a partes iguales». | La regla de §4.1 de `docs/mapa/dominio.md` («si alguien entra o sale, `shares` vuelve a `null`») y el comando `cambiar_porcentajes_casa` («o los quita: a partes iguales») necesitan **expresar** `shares = null`. | **Resuelto**: `house_shares_changed` escribe `shares: null \| [{personId, percent}]`, la misma forma que el campo (§4.1 y §5.2 de `docs/mapa/dominio.md`). |
| **⚑4** | **El id del cargo suelto** de una compra (`suelto:<paymentId>` o `suelto:<YYYY-MM>`). | `Cargo.chargeId` es un campo **F1** y el `charge_created` que lo escribe es de **F2**. Si **D-U** se decide **después** de F2, el `Cargo` de F1 ya declara una forma que no vale. | **Sin decidir**: el mapa marca la forma como condicional y dice que **se decide antes de F2** y que **F1 no la hereda** (§4.3 de `docs/mapa/dominio.md`). Es una duda para Gabriel (§4.8, G1). |
| **⚑5** | **El modo de excedente** (`surplus`) de la persona: el campo y su evento son de **F1**; la regla es de F3. | El valor por defecto (`carry`) viaja en el evento de F1: si el campo no existiera en F1, F3 tendría que **reescribir** el evento ya publicado. | **Resuelto**: la columna «Fase» de `Miembro.surplus` dice «F1 (el campo) / F3 (el efecto)» y el catálogo «F1 (el efecto es de F3)» (§4.1 y §5.2 de `docs/mapa/dominio.md`). |
| **⚑6** | **La forma del reparto del mes** que devuelve F1: lo **previsto**, con el desglose por concepto. | La cuota de F3 añade lo pagado, el crédito y lo que falta. Si F1 devolviera ya la forma de la cuota, la interfaz quedaría atada a una forma provisional. | Es **D-B**, ya escrito así en el mapa: F1 devuelve la forma simple y F3 añade `cuota_mes`. |
| **⚑7** | **El tipo de libro como cadena opaca** con prefijo, y el prefijo `plan:` reservado. | F5 añade `me:` y `pair:`; si el motor tuviera un enum cerrado, F5 **cambiaría** el motor y con él el formato del evento ya publicado. | **Ya está escrito**: §3.2 de `docs/mapa/dominio.md` y §4 de `docs/mapa/arquitectura.md`. **A-7** deja `plan:` reservado. |

---

## F2 · Lo pagado

### F2.1 Las entidades que nacen en F2 (8)

| Pieza | Nace en | La amplían | Qué le añaden | ¿Solo añadir? |
|---|---|---|---|---|
| **Aportación al bote** | F2 | F5 | F5: la **regla** de las deudas que nacen en la casa (**D-K**), que se derivan de `paidBy`. | **Sí**: la regla es nueva; el campo `paidBy?` ya viaja en el evento desde F2. ⚑ El **autor** (quién la registró, quién la confirmó) se deriva del `author` del evento (§F1.5, ⚑1). |
| **Pago** | F2 | F3, F5 | F3: `reserveId` (de qué reserva sale el dinero). F5: la **regla** de las deudas que nacen en la casa (**D-K**). | **Sí**: campo opcional y regla nueva; el campo `paidBy?` ya viaja en el evento desde F2. ⚑ El **autor** igual que el de la aportación (§F1.5, ⚑1). |
| **Compra** | F2 | F8 | F8: el `ticket` (la compra leída de una foto o un PDF). | **Sí**: es un `charge_created` + un `payment_created` con `isPurchase: true`. **No hay** `purchase_created` (§5.7 de `docs/mapa/dominio.md`). |
| **Bote (caja)** | F2 (derivado) | F3 | F3: las reservas **usan** `potReservedCents` y `potFreeCents` (apartar no baja la caja, solo deja de estar libre). | **Sí**: las tres cifras ya están en F2, con el reservado a cero; F3 las **rellena**. |
| **Saldo** | F2 (derivado) | F3 | F3: las devoluciones **usan** `refundedCents`. | **Sí**: la cifra ya está en la fórmula de F2, con cero; F3 la **rellena**. |
| **Historial** | F2 | F4 | F4: el `actor` de cada suceso pasa a ser la persona real (en F1–F3 es el `personId` local del dispositivo). | **Sí**: el historial **es** el libro, no un evento nuevo. |
| **Copia de seguridad** | F2 | F4, F8 | F4: la copia **viaja con la cuenta** (la identidad y las claves). F8: el ticket guardado. | **Sí**, con una condición: **D-E** y **D-G** siguen **sin decidir** (§4.8). |
| **Precio sugerido** | F2 (el dato) / F6 (el comando) | F6 | F6: el **comando** `precio_sugerido`, que devuelve el dato. | **Sí**: el dato (`Gasto.suggestedAmountCents`) se deriva de los pagos confirmados desde F2. La fórmula del 5 % es **D-Q**, sin decidir. |

### F2.2 Los eventos que nacen en F2 (10)

| Evento | Nace en | La amplían | Qué le añaden | ¿Solo añadir? |
|---|---|---|---|---|
| `charge_created` | F2 | F8 | F8: el campo `ticket`. | **Sí**: campo opcional. ⚑ La forma del `chargeId` depende de **D-U** (§4.3). |
| `payment_created` | F2 | F3 | F3: el campo `reserveId`. | **Sí**: campos opcionales. `shares[]?` (las partes congeladas) también es de F2, **solo si se acepta D-V** (§4.5). |
| `payment_confirmed` | F2 | F4 | F4: la regla de quién confirma (un tesorero, y nunca el que lo registró). | **Sí**: el evento no cambia. |
| `payment_rejected` | F2 | F4 | F4: la misma regla que `payment_confirmed`. | **Sí**. |
| `payment_deleted` | F2 | — | — | **Sí**. |
| `contribution_created` | F2 | F5 | F5: la **regla** de las deudas que nacen en la casa (**D-K**), que lee `paidBy?`. | **Sí**: la regla es nueva; el campo `paidBy?` ya viaja en el evento desde F2. |
| `contribution_updated` | F2 | — | — | **Sí**. |
| `contribution_confirmed` | F2 | F4 | F4: la regla de quién confirma (un tesorero, y nunca el que la registró). | **Sí**. |
| `contribution_rejected` | F2 | F4 | F4: la misma regla que `contribution_confirmed`. | **Sí**. |
| `contribution_deleted` | F2 | — | — | **Sí**. |

### F2.3 Los comandos que nacen en F2 (22)

| Comando | Nace en | La amplían | Qué le añaden | ¿Solo añadir? |
|---|---|---|---|---|
| `registrar_aportacion` | F2 | F4 | F4: `update_required` (escribe en un libro). | **Sí**. |
| `listar_aportaciones` | F2 | — | — | **Sí**. |
| `obtener_aportacion` | F2 | — | — | **Sí**. |
| `actualizar_aportacion` | F2 | F4 | F4: `update_required`. | **Sí**. |
| `confirmar_aportacion` | F2 | F4 | F4: `not_treasurer`, `own_needs_other_treasurer` y `update_required`. | **Sí**: la lista de errores crece; la forma del comando no (§3.4.1 de `docs/mapa/arquitectura.md`). |
| `rechazar_aportacion` | F2 | F4 | F4: `not_treasurer`, `own_needs_other_treasurer` y `update_required`. | **Sí**. |
| `quitar_aportacion` | F2 | F4 | F4: `update_required`. | **Sí**. |
| `registrar_pago` | F2 | F3, F4 | F3: el campo `reserveId` (pagar desde una reserva). F4: `pot_needs_treasurer` y `update_required`. | **Sí**. |
| `listar_pagos` | F2 | — | — | **Sí**. |
| `obtener_pago` | F2 | — | — | **Sí**. |
| `confirmar_pago` | F2 | F4 | F4: `not_treasurer`, `own_needs_other_treasurer` y `update_required`. | **Sí**. |
| `rechazar_pago` | F2 | F4 | F4: `not_treasurer`, `own_needs_other_treasurer` y `update_required`. | **Sí**. |
| `quitar_pago` | F2 | F4 | F4: `update_required`. | **Sí**. |
| `registrar_compra` | F2 | F4 | F4: `pot_needs_treasurer` y `update_required`. | **Sí**. En F8, cuando el ticket trae productos, se usa `registrar_compra_con_productos` (§F8.3): este comando no cambia. |
| `saldo_casa` | F2 | F3 | F3: lo que devuelve: las reservas (lo reservado deja de estar libre) y las devoluciones. | **Sí**: cambia el dato, no la forma. |
| `saldo_persona` | F2 | F3 | F3: lo que devuelve: las devoluciones. | **Sí**: cambia el dato, no la forma. |
| `estado_gastos` | F2 | — | — | **Sí**. |
| `resumen_mes` | F2 | — | — | **Sí**. |
| `historial_casa` | F2 | — | — | **Sí**: el historial es el libro; los avisos de F4 son **otros** comandos (§F4.3). |
| `exportar_copia` | F2 | F4, F8 | F4: la identidad y las claves, si **D-E** lo decide. F8: el ticket guardado, si **D-G** lo decide. | **Sí**, condicional: las dos dudas siguen sin decidir (§4.8). |
| `importar_copia` | F2 | F4, F8 | F4 y F8: lo mismo que `exportar_copia`. | **Sí**, condicional. |
| `borrar_dispositivo` | F2 | — | — | **Sí**. |

### F2.4 Los módulos que nacen en F2 (5)

| Módulo (crate) | Nace en | La amplían | Qué le añaden | ¿Solo añadir? |
|---|---|---|---|---|
| `payment` (`cdc-domain`) | F2 | F3 | F3: el campo `reserveId` del pago. | **Sí**. |
| `contribution` (`cdc-domain`) | F2 | F5 | F5: la **regla** de las deudas que nacen en la casa (**D-K**). | **Sí**: el campo `paidBy?` ya está en el evento desde F2. |
| `balance` (`cdc-domain`) | F2 | F3 | F3: las reservas (lo reservado deja de estar libre) y las devoluciones. | **Sí**. |
| `fold_payments` (`cdc-calc`) | F2 | F3, F8 | F3: el `reserveId` de los pagos. F8: el campo `ticket` de la compra. | **Sí**. |
| `fold_balance` (`cdc-calc`) | F2 | F3 | F3: las reservas y las devoluciones. | **Sí**. |

---

## F3 · El mes

### F3.1 Las entidades que nacen en F3 (5)

| Pieza | Nace en | La amplían | Qué le añaden | ¿Solo añadir? |
|---|---|---|---|---|
| **No pagar (saltar)** | F3 | — | — | **Sí**: el alcance (`this_month` / `cancel_recurring`) es de F3. |
| **Aplazar** | F3 | — | — | **Sí**. |
| **Cuota del mes** | F3 (derivado) | — | — | **Sí**. ⚑ La **cuenta** de la cuota tiene una contradicción pendiente: **D-X** (§4.7). Un plan de pagos (F6) no cambia ninguna cuenta. |
| **Devolución** | F3 | — | — | **Sí**. |
| **Reserva** | F3 | — | — | **Sí**. |

### F3.2 Los eventos que nacen en F3 (11)

| Evento | Nace en | La amplían | Qué le añaden | ¿Solo añadir? |
|---|---|---|---|---|
| `charge_skipped` | F3 | — | — | **Sí**. |
| `charge_unskipped` | F3 | — | — | **Sí**. |
| `charge_postponed` | F3 | — | — | **Sí**. |
| `charge_unpostponed` | F3 | — | — | **Sí**. |
| `refund_created` | F3 | F4 | F4: la regla de quién devuelve del bote (`not_treasurer`). | **Sí**: el evento no cambia. |
| `reserve_created` | F3 | — | — | **Sí**. |
| `reserve_updated` | F3 | — | — | **Sí**. |
| `reserve_deleted` | F3 | — | — | **Sí**. |
| `reserve_deposit` | F3 | — | — | **Sí**. |
| `reserve_use` | F3 | — | — | **Sí**. |
| `reserve_emergency` | F3 | — | — | **Sí**. |

### F3.3 Los comandos que nacen en F3 (15)

| Comando | Nace en | La amplían | Qué le añaden | ¿Solo añadir? |
|---|---|---|---|---|
| `saltar_cargo` | F3 | F4 | F4: `update_required` (escribe en un libro). | **Sí**. |
| `rehacer_cargo` | F3 | F4 | F4: `update_required`. | **Sí**. |
| `aplazar_cargo` | F3 | F4 | F4: `update_required`. | **Sí**. |
| `quitar_aplazamiento` | F3 | F4 | F4: `update_required`. | **Sí**. |
| `cuota_mes` | F3 | — | — | **Sí**. ⚑ No se puede implementar hasta que Gabriel decida **D-X** (§4.7). |
| `modo_excedente` | F3 | F4 | F4: `update_required`. | **Sí**: el campo y el evento son de F1 (§F1.1, §F1.2); el comando nace en F3. |
| `registrar_devolucion` | F3 | F4 | F4: `not_treasurer` y `update_required`. | **Sí**: es el único comando de F3 al que §3.4.1 de `docs/mapa/arquitectura.md` añade un error de rol. |
| `listar_devoluciones` | F3 | — | — | **Sí**. |
| `listar_reservas` | F3 | — | — | **Sí**. |
| `crear_reserva` | F3 | F4 | F4: `update_required`. | **Sí**. |
| `actualizar_reserva` | F3 | F4 | F4: `update_required`. | **Sí**. |
| `quitar_reserva` | F3 | F4 | F4: `update_required`. | **Sí**. |
| `apartar_dinero` | F3 | F4 | F4: `update_required`. | **Sí**. |
| `usar_reserva` | F3 | F4 | F4: `update_required`. | **Sí**. |
| `emergencia_reserva` | F3 | F4 | F4: `update_required`. | **Sí**. |

### F3.4 Los módulos que nacen en F3 (5)

| Módulo (crate) | Nace en | La amplían | Qué le añaden | ¿Solo añadir? |
|---|---|---|---|---|
| `quota` (`cdc-domain`) | F3 | — | — | **Sí**. ⚑ **D-X** (§4.7). F6 lo **usa** (`plan` depende de `quota`), no le añade nada. |
| `reserve` (`cdc-domain`) | F3 | — | — | **Sí**. |
| `refund` (`cdc-domain`) | F3 | — | — | **Sí**. |
| `fold_quota` (`cdc-calc`) | F3 | — | — | **Sí**. |
| `fold_reserves` (`cdc-calc`) | F3 | — | — | **Sí**. |

---

## F4 · Personas con cuenta y sincronización

### F4.1 Las entidades que nacen en F4 (4)

| Pieza | Nace en | La amplían | Qué le añaden | ¿Solo añadir? |
|---|---|---|---|---|
| **Cuenta real** | F4 | — | — | **Sí**, con una condición: **no tiene id propio** (su id es el `personId` de la persona virtual, **D-N**). **D-M** (si vive en el libro `me:` o en el almacén) sigue **sin decidir**. |
| **Vínculo** | F4 | — | — | **Sí**. ⚑ Si una persona tuviera **más de una cuenta**, el vínculo dejaría de ser 1:1 y habría que **partir** la entidad (**D-N**, sin decidir). |
| **Invitación con código** | F4 | — | — | **Sí**. |
| **Entrega** | F4 (derivado) | — | — | **Sí**: derivada de los resúmenes. |

### F4.2 Los eventos que nacen en F4 (10)

| Evento | Nace en | La amplían | Qué le añaden | ¿Solo añadir? |
|---|---|---|---|---|
| `house_own_only_changed` | F4 (condicional, D8) | D8 (una fase posterior a F4, sin decidir) | D8: el escritor y la regla. | **Sí**, pero **condicional**: si D8 se descarta, la fila **sale del registro** y no pasa nada (§5.2 de `docs/mapa/dominio.md`). |
| `member_joined` | F4 | — | — | **Sí**. |
| `invite_used` | F4 | — | — | **Sí**. |
| `key_rotated` | F4 | — | — | **Sí**. Si la clave sellada va en el evento, es un campo opcional más (`sealed{}`); la decisión es de F4 (§5.8 de `docs/mapa/dominio.md`). |
| `person_rekeyed` | F4 | — | — | **Sí**. |
| `person_linked` | F4 | — | — | **Sí**. ⚑ **D-N** (§4.8, G4). |
| `invite_created` | F4 | — | — | **Sí**. |
| `invite_revoked` | F4 | — | — | **Sí**. |
| `income_updated` | F4 (condicional, D8) | D8 (una fase posterior a F4, sin decidir) | D8: el escritor y la regla. | **Sí**, **condicional** (igual que el anterior). |
| `responsibility_changed` | F4 | — | — | **Sí**. |

### F4.3 Los comandos que nacen en F4 (37)

| Comando | Nace en | La amplían | Qué le añaden | ¿Solo añadir? |
|---|---|---|---|---|
| `crear_cuenta` | F4 | — | — | **Sí**. La edad (`age`) la recibe el comando y la valida el backend. |
| `desbloquear` | F4 | — | — | **Sí**. |
| `bloquear` | F4 | — | — | **Sí**. |
| `cambiar_contrasena` | F4 | — | — | **Sí**. |
| `archivo_recuperacion` | F4 | — | — | **Sí**. |
| `entrar_con_archivo` | F4 | — | — | **Sí**. |
| `codigo_persona` | F4 | — | — | **Sí**. |
| `contacto_confianza` | F4 | — | — | **Sí**. |
| `recuperar_cuenta` | F4 | — | — | **Sí**. |
| `ayudar_recuperar` | F4 | — | — | **Sí**. |
| `vincular_cuenta` | F4 | — | — | **Sí**. ⚑ **D-N** (§4.8, G4). |
| `firmar_mi_nombre` | F4 | — | — | **Sí** (**D-I**). |
| `crear_invitacion` | F4 | — | — | **Sí**. |
| `listar_invitaciones` | F4 | — | — | **Sí**. |
| `revocar_invitacion` | F4 | — | — | **Sí**. |
| `entrar_en_casa` | F4 | — | — | **Sí**. |
| `aceptar_entrada` | F4 | — | — | **Sí**. |
| `añadir_por_codigo_persona` | F4 | — | — | **Sí**. |
| `cambiar_rol` | F4 | — | — | **Sí**. |
| `cambiar_tesorero` | F4 | — | — | **Sí**. |
| `cancelar_baja_admin` | F4 | — | — | **Sí**. |
| `cambiar_solo_lo_suyo` | F4 (condicional, D8) | — | — | **Sí**, **condicional**: solo si entra **D8**; sin escritor ni regla hasta que se decida (§4.8, G8). |
| `aceptar_responsabilidad` | F4 | — | — | **Sí**. |
| `rechazar_responsabilidad` | F4 | — | — | **Sí**. |
| `salir_de_casa` | F4 | — | — | **Sí**. |
| `rotar_clave_casa` | F4 | — | — | **Sí**. |
| `actualizar_ingresos` | F4 (condicional, D8) | — | — | **Sí**, **condicional** (igual que `cambiar_solo_lo_suyo`). |
| `mis_ingresos` | F4 (condicional, D8) | — | — | **Sí**, **condicional** (igual que `cambiar_solo_lo_suyo`). |
| `mis_dispositivos` | F4 | — | — | **Sí**. |
| `dispositivos_casa` | F4 | — | — | **Sí**. |
| `estado_entrega` | F4 | — | — | **Sí**. |
| `mis_cambios_rechazados` | F4 | — | — | **Sí**. |
| `marcar_rechazado_visto` | F4 | — | — | **Sí**. |
| `posibles_duplicados` | F4 | — | — | **Sí**. |
| `cambios_parecidos` | F4 | — | — | **Sí**. |
| `descartar_duplicado` | F4 | — | — | **Sí**. |
| `estado_compatibilidad` | F4 | — | — | **Sí**. |

### F4.4 Los módulos que nacen en F4 (8)

| Módulo (crate) | Nace en | La amplían | Qué le añaden | ¿Solo añadir? |
|---|---|---|---|---|
| `account` (`cdc-domain`) | F4 | — | — | **Sí**. |
| `invite` (`cdc-domain`) | F4 | — | — | **Sí**. |
| `clock` (`cdc-domain`) | F4 | — | — | **Sí**: nace en F4; en F1–F3 el `now` lo inyecta el comando (§3 bis). |
| `channel` (`cdc-sync`) | F4 | F7 | F7: el emparejamiento por QR en la misma red usa el mismo canal. | **Sí**. |
| `mailbox` (`cdc-sync`) | F4 | — | — | **Sí**. |
| `summary` (`cdc-sync`) | F4 | — | — | **Sí**. |
| `delivery` (`cdc-sync`) | F4 | — | — | **Sí**. |
| `duplicates` (`cdc-sync`) | F4 | — | — | **Sí**. |

---

## F5 · La cuenta personal

### F5.1 Las entidades que nacen en F5 (4)

| Pieza | Nace en | La amplían | Qué le añaden | ¿Solo añadir? |
|---|---|---|---|---|
| **Contacto** | F5 | — | — | **Sí**. |
| **Deuda** | F5 | — | — | **Sí**: con `origin` apuntando a la casa cuando nace en la casa (**D-K**). |
| **Devolución de deuda** | F5 | — | — | **Sí**. |
| **Resumen de la cuenta personal** | F5 (derivado) | — | — | **Sí**. |

### F5.2 Los eventos que nacen en F5 (13)

| Evento | Nace en | La amplían | Qué le añaden | ¿Solo añadir? |
|---|---|---|---|---|
| `contact_created` (libro `me:`) | F5 | — | — | **Sí**. |
| `contact_renamed` (libro `me:`) | F5 | — | — | **Sí**. |
| `contact_deleted` (libro `me:`) | F5 | — | — | **Sí**. |
| `debt_created` (libro `me:`) | F5 | — | — | **Sí**: con un contacto, la deuda nace abierta. |
| `debt_deleted` (libro `me:`) | F5 | — | — | **Sí**. |
| `repayment_created` (libro `me:`) | F5 | — | — | **Sí**. |
| `debt_created` (libro `pair:`) | F5 | — | — | **Sí**: con una persona, la deuda nace pendiente de aceptación. |
| `debt_accepted` (libro `pair:`) | F5 | — | — | **Sí**. |
| `debt_rejected` (libro `pair:`) | F5 | — | — | **Sí**. |
| `repayment_created` (libro `pair:`) | F5 | — | — | **Sí**. |
| `repayment_confirmed` (libro `pair:`) | F5 | — | — | **Sí**. |
| `repayment_rejected` (libro `pair:`) | F5 | — | — | **Sí**. |
| `debt_deleted` (libro `pair:`) | F5 | — | — | **Sí**. |

### F5.3 Los comandos que nacen en F5 (14)

| Comando | Nace en | La amplían | Qué le añaden | ¿Solo añadir? |
|---|---|---|---|---|
| `listar_contactos` | F5 | — | — | **Sí**. |
| `crear_contacto` | F5 | — | — | **Sí**. |
| `renombrar_contacto` | F5 | — | — | **Sí**. |
| `quitar_contacto` | F5 | — | — | **Sí**. |
| `listar_deudas` | F5 | — | — | **Sí**. |
| `obtener_deuda` | F5 | — | — | **Sí**. |
| `crear_deuda` | F5 | — | — | **Sí**. |
| `aceptar_deuda` | F5 | — | — | **Sí**. |
| `rechazar_deuda` | F5 | — | — | **Sí**. |
| `quitar_deuda` | F5 | — | — | **Sí**. |
| `devolver_deuda` | F5 | — | — | **Sí**. |
| `confirmar_devolucion_deuda` | F5 | — | — | **Sí**. |
| `rechazar_devolucion_deuda` | F5 | — | — | **Sí**. |
| `resumen_cuenta` | F5 | — | — | **Sí**. |

### F5.4 Los módulos que nacen en F5 (4)

| Módulo (crate) | Nace en | La amplían | Qué le añaden | ¿Solo añadir? |
|---|---|---|---|---|
| `contact` (`cdc-domain`) | F5 | — | — | **Sí**. |
| `debt` (`cdc-domain`) | F5 | — | — | **Sí**. |
| `fold_me` (`cdc-calc`) | F5 | F8, F9 | F8: los nombres acortados. F9: los ajustes. | **Sí**. |
| `fold_pair` (`cdc-calc`) | F5 | — | — | **Sí**. |

---

## F6 · Refinamientos del mes

### F6.1 Las entidades que nacen en F6 (3)

| Pieza | Nace en | La amplían | Qué le añaden | ¿Solo añadir? |
|---|---|---|---|---|
| **Plan de pagos** | F6 | — | — | **Sí**: **no cambia ninguna cuenta** (solo dice cuánto y para cuándo). |
| **Temporada** | F6 | — | — | **Sí**: es el campo `seasons` del gasto. |
| **Corrección de nombre** | F6 | — | — | **Sí**. ⚑ El **autor** (quién la pidió, quién la aprobó) se deriva del `author` del evento (§F1.5, ⚑1). |

### F6.2 Los eventos que nacen en F6 (5)

| Evento | Nace en | La amplían | Qué le añaden | ¿Solo añadir? |
|---|---|---|---|---|
| `payment_plan_created` | F6 | — | — | **Sí**. |
| `payment_plan_cancelled` | F6 | — | — | **Sí**. |
| `name_correction_requested` | F6 | — | — | **Sí**. |
| `name_correction_approved` | F6 | — | — | **Sí**. |
| `name_correction_rejected` | F6 | — | — | **Sí**. |

### F6.3 Los comandos que nacen en F6 (9)

| Comando | Nace en | La amplían | Qué le añaden | ¿Solo añadir? |
|---|---|---|---|---|
| `listar_correcciones` | F6 | — | — | **Sí**. |
| `listar_planes` | F6 | — | — | **Sí**. |
| `poner_plan` | F6 | — | — | **Sí**. |
| `cancelar_plan` | F6 | — | — | **Sí**. |
| `precio_sugerido` | F6 | — | — | **Sí**. ⚑ La fórmula del 5 % es **D-Q**, sin decidir (§4.8, G9). |
| `temporadas_gasto` | F6 | — | — | **Sí**: solo las **lee**; las escriben `crear_gasto` y `actualizar_gasto`. |
| `pedir_correccion_nombre` | F6 | — | — | **Sí**. |
| `aprobar_correccion_nombre` | F6 | — | — | **Sí**. |
| `rechazar_correccion_nombre` | F6 | — | — | **Sí**. |

### F6.4 Los módulos que nacen en F6 (5)

| Módulo (crate) | Nace en | La amplían | Qué le añaden | ¿Solo añadir? |
|---|---|---|---|---|
| `plan` (`cdc-domain`) | F6 | — | — | **Sí**. |
| `season` (`cdc-domain`) | F6 | — | — | **Sí**. |
| `name_correction` (`cdc-domain`) | F6 | — | — | **Sí**. |
| `fold_plans` (`cdc-calc`) | F6 | — | — | **Sí**. |
| `fold_name_corrections` (`cdc-calc`) | F6 | — | — | **Sí**. |

---

## F7 · Sincronizar sin servidor

### F7.1 Las entidades que nacen en F7 (1)

| Pieza | Nace en | La amplían | Qué le añaden | ¿Solo añadir? |
|---|---|---|---|---|
| **Conexión por QR local** | F7 | — | — | **Sí**: es un **canal más**; no cambia el modelo. El estado es del aparato, no una entidad. |

### F7.2 Los eventos que nacen en F7 (0)

F7 **no añade ningún `kind`**: es un canal más de `cdc-sync`.

### F7.3 Los comandos que nacen en F7 (3)

| Comando | Nace en | La amplían | Qué le añaden | ¿Solo añadir? |
|---|---|---|---|---|
| `crear_oferta_red_local` | F7 | — | — | **Sí**: el `code` `not_supported` es **nuevo** de esta fase. |
| `aceptar_oferta_red_local` | F7 | — | — | **Sí**: el `code` `bad_offer` es **nuevo** de esta fase. |
| `leer_qr_red_local` | F7 | — | — | **Sí**: el `code` `bad_qr` es **nuevo** de esta fase. |

### F7.4 Los módulos que nacen en F7 (1)

| Módulo (crate) | Nace en | La amplían | Qué le añaden | ¿Solo añadir? |
|---|---|---|---|---|
| `local_net` (`cdc-sync`) | F7 | — | — | **Sí**. |

---

## F8 · Tickets

### F8.1 Las entidades que nacen en F8 (2)

| Pieza | Nace en | La amplían | Qué le añaden | ¿Solo añadir? |
|---|---|---|---|---|
| **Ticket** | F8 | — | — | **Sí**: es un **campo opcional** `ticket` del `charge_created`, no una entidad. ⚑ El destino «Lo mío» es **D-T**, sin decidir (§4.8, G6). |
| **Nombre acortado** | F8 | — | — | **Sí**: vive en el libro `me:`, **nunca** en las casas. |

### F8.2 Los eventos que nacen en F8 (1)

| Evento | Nace en | La amplían | Qué le añaden | ¿Solo añadir? |
|---|---|---|---|---|
| `short_name_saved` (libro `me:`) | F8 | — | — | **Sí**: es el `kind` que sube el nivel del protocolo a 7. |

### F8.3 Los comandos que nacen en F8 (4)

| Comando | Nace en | La amplían | Qué le añaden | ¿Solo añadir? |
|---|---|---|---|---|
| `leer_ticket` | F8 | — | — | **Sí**: el `code` `unreadable_ticket` es **nuevo** de esta fase. |
| `guardar_nombre_producto` | F8 | — | — | **Sí**. |
| `buscar_nombre_producto` | F8 | — | — | **Sí**. |
| `registrar_compra_con_productos` | F8 | — | — | **Sí**: los `code` `purchase_items_mismatch` y `purchase_too_many_items` son **nuevos** de esta fase. **Sustituye** a `registrar_compra` (F2) cuando el ticket trae productos; sin productos se usa `registrar_compra`. |

### F8.4 Los módulos que nacen en F8 (2)

| Módulo (crate) | Nace en | La amplían | Qué le añaden | ¿Solo añadir? |
|---|---|---|---|---|
| `ticket` (`cdc-domain`) | F8 | — | — | **Sí**. |
| `tickets` (`cdc-tapi`) | F8 | — | — | **Sí**. |

---

## F9 · Ajustes visuales y de accesibilidad

### F9.1 Las entidades que nacen en F9 (1)

| Pieza | Nace en | La amplían | Qué le añaden | ¿Solo añadir? |
|---|---|---|---|---|
| **Ajustes visuales** | F9 (el uso; el **tipo** es de F1) | — | — | **Sí**: el `kind` `settings_changed` **está declarado desde F1** (**D-R**) y el libro `me:` **existe** desde F1. Su fila de evento está en §F1.2. |

### F9.2 Los eventos que nacen en F9 (0)

F9 **no añade ningún `kind`**: usa el `settings_changed` que se declara en F1 (§F1.2).

### F9.3 Los comandos que nacen en F9 (3)

| Comando | Nace en | La amplían | Qué le añaden | ¿Solo añadir? |
|---|---|---|---|---|
| `obtener_ajustes` | F9 | — | — | **Sí**. |
| `guardar_ajustes` | F9 | — | — | **Sí**: es el escritor de `settings_changed`. |
| `restablecer_ajustes` | F9 | — | — | **Sí**. |

### F9.4 Los módulos que nacen en F9 (2)

| Módulo (crate) | Nace en | La amplían | Qué le añaden | ¿Solo añadir? |
|---|---|---|---|---|
| `settings` (`cdc-domain`) | F9 | — | — | **Sí**: son **datos**, no reglas. |
| `settings` (`cdc-tapi`) | F9 | — | — | **Sí**. |

---

## 3. Lo que **no** crece (y por qué está bien)

| Qué | Por qué no crece |
|---|---|
| Los **`code` de error** que ya existen | Un `code` **no cambia de nombre ni de significado** (§3.1 de `docs/mapa/arquitectura.md`). Lo que crece es la **lista de errores** de un comando (§3.4.1 de `docs/mapa/arquitectura.md`). |
| La **forma de un comando** | `Result<T, ErrorDeDominio>` y el `Importe { cents, text }` no cambian en ninguna fase (§3.1 de `docs/mapa/arquitectura.md`). |
| La **forma del evento** | `{ v, id, book, author, device, seq, lamport, at, kind, data, sig }` (§3.2 de `docs/mapa/dominio.md`). F4 **rellena** `sig`; F5 **añade** prefijos de libro. |
| La **identidad** (`personId`) | Estable de por vida; vincular una cuenta **no** la cambia (§2.2 de `docs/mapa/dominio.md`). |
| Los **eventos ya publicados** | Nunca se reescriben, salvo una migración explícita (§3 de `docs/mapa/dominio.md`). |
| La **fórmula del reparto** | El resto mayor, siempre (§4.11 de `docs/mapa/dominio.md`). |
| El **patrón de `period`** | Un campo opcional, el mismo en todas las fases. |
| La **regla de dependencias** de los crates | `cdc-tapi → cdc-sync → cdc-store → cdc-domain`, en todas las fases. |

---

## 3 bis. La revisión del UML de F0, elemento por elemento

El UML de `docs/uml/F0/` es el plano de todo el port: cada fase recorta su trozo
**sin contradecirlo**. Esta tarea lo ha revisado contra `docs/mapa/dominio.md` y
`docs/mapa/arquitectura.md`, elemento por elemento (entidades, campos, nombres,
cardinalidades, dependencias, comandos y tipos que cruzan la interfaz).

| Qué se ha corregido en el UML | Por qué |
|---|---|
| El **diagrama de clases** se rehizo con los campos **exactos** del mapa: `Gasto` (le faltaban `split`, `allocations`, `responsibleMode`, `estimateMin/MaxCents`, `seasons`, `pendingNameCorrection`, `suggestedAmountCents`), `Cargo` (`name`, `category`, `amountCents`, `plannedAmountCents`, `shares`, `paymentId`, `paymentStatus`), `Pago` (`payers`, `charges`, `plannedCents`, `differenceCents`, `status`, `note`, `reserveId`), `Casa` (`epoch`, `pendingInviteId`), `Miembro` (`isTreasurer`, `participates`, `pendingDemotion`, `demotionRequestedBy`), `Saldo` (`pendingCents`), `Deuda` (`counterparty` con su estructura, `origin`, `repaidCents`, `repayments`), `CorreccionDeNombre` (`target`, `expenseId`, `chargeId`, `chargesCount`), `Plazo` (`paidCents`), `Reserva` (`name`, `missingCents`, `movements`), `Temporada` (`estimateMin/MaxCents`), `Ticket` (`ticketId`, `items`), `CuentaReal` (la contraseña, el archivo de recuperación y el código de persona). | El diagrama **no era una fuente utilizable**: le faltaban unos 60 campos y tenía 8 nombres que no existían en el mapa (`participa`, `isTesorero`, `claveFirma`, `claveCifrado`, `contactoConfianza`, `ultimaSenal`, `modo`, `porcentajes`). |
| Los **elementos de un array** (`Allocation`, `Responsable`, `Pagador`, `Counterparty`, `Origin`, `Demotion`, `MovimientoReserva`, `Plazo`, `Producto`) se marcan **`<<valor Fn>>`**: son **campos** de su entidad, no entidades con id propio. | El mapa lo dice del ticket («**no es una entidad aparte**») y de los repartos. |
| La **nota** «`createdById`/`decidedById`: el `author` del evento» se quita del diagrama de clases. | Colgaba de `Miembro`, que no tiene esos campos, y la leyenda (§1.1 de `docs/uml/F0/dominio.md`) ya dice de dónde salen. |
| La tabla **«Las fases de cada entidad»** (§1.2 de `docs/uml/F0/dominio.md`) recupera la fila de **Vínculo** (F4) y saca **Modo de excedente** de F3: §4.0 de `docs/mapa/dominio.md` lo da como «F1 (el campo) / F3 (el efecto)». | La fila de Vínculo se había perdido al separar «Invitación con código», y el modo de excedente seguía contado como si naciera en F3. |
| El `Gasto` que cruza la interfaz lleva `estimateMin` y `estimateMax` como **`Importe?`**, no como importes sueltos. | La regla 3 del contrato (§3.1 de `docs/mapa/arquitectura.md`) dice que todo importe es `Importe` (`cents` + `text`), nunca un número suelto. |
| La fila **«El reloj»** de los puntos de extensión dice lo mismo que el mapa: en F1–F3 el `now` lo inyecta el comando y el módulo `clock` nace en F4. | El mapa decía dos cosas: §2.2 y §5 de `docs/mapa/arquitectura.md` lo dan por nacido en F4; §1.4 y §4 lo describían como si existiera en F1–F3 con la implementación del aparato. |
| La máquina de estados del **gasto** tiene la transición `responsibility_changed`. | Es el suceso que acepta o rechaza un reparto: sin él, la transición no estaba en el UML. |
| La máquina de estados de la **deuda** tiene la transición `repayment_rejected`. | Una devolución **se puede rechazar**: es la tercera transición. |
| El diagrama de **componentes** de `docs/uml/F0/dominio.md` §5 ya no mete los almacenes congelados dentro de `cdc-store`, ya no invierte la flecha del `trait Store`, y **añade `cdc-crypto`**. | `cdc-fixtures` es un crate aparte, y `cdc-store` **depende** de `cdc-crypto`. |
| El grafo de **crates** (en `docs/uml/F0/backend.md` §1 y en `backend-componentes.mmd`) tiene las **tres flechas que faltaban** (`cdc-crypto → cdc-domain`, `cdc-app → cdc-tapi`, `cdc-tapi → cdc-crypto`) y separa `cdc-tapi` de `cdc-app`. | Sin ellas, la prueba que avisa de que el grafo se invierte **no podía detectar** una inversión en `cdc-crypto`. |
| Los **dos diagramas** de `cdc-domain` ya **dicen lo mismo** sobre `error`: no llevan flecha, y lo dicen con una nota («lo usan todos; `error` no depende de nadie»). | Se habían dibujado subconjuntos **distintos** (uno, `payment`; el otro, `house`/`expense`/`charge`): el mismo grafo, dos veces, de dos maneras. |
| El `trait Store` tiene los **cinco métodos que le faltaban**: los **apartados**, la **confirmación de «al día»**, el **tipo** del libro (`BookInfo`), las **`versions`** por libro y el **`up_to_date`** de `Meta`. | El mapa los pide (§5.5 de `docs/mapa/dominio.md`: lo que no se entiende y lo que se aparta **están en el almacén**). |
| El **esquema v1**: `meta` ya **no** tiene la columna `schema_version` (es el `PRAGMA user_version`), y la relación `LIBROS`–`EVENTOS` es **`\|\|--\|\|`**, no `\|\|--o{`. | Con `book_id` como clave primaria hay **como mucho una** fila de eventos por libro, y la versión del esquema estaba **en dos sitios**. |
| Los **tipos que cruzan la interfaz** tienen `Casa`, `Cargo` y `AccionDisponible`, y el `Period` **ya no** cruza (el periodo es un `String`). | El contrato dice que todo periodo es `String` (§3.1 de `docs/mapa/arquitectura.md`), y sin `Casa` y `Cargo` los tipos de F1 no estaban completos. |
| El **gantt** de `docs/uml/F0/backend.md` §10 ya no encadena F6 con F5 ni F7 con F6, lleva la **tabla de dependencias** del roadmap, y el texto de debajo ya no dice que el diagrama los encadena. | El roadmap deja F6, F7 y F9 libres después de F4. |
| El diagrama de la **compatibilidad** tiene los **cuatro casos** del §8.1 de `docs/mapa/dominio.md` (el campo, el tipo de evento, el libro y el mensaje del buzón). | Solo estaban los dos primeros. |

**Lo que se ha corregido en el mapa** para que el UML cuadre con él:

| Qué | Por qué |
|---|---|
| §4.13 de `docs/mapa/dominio.md`: los campos de «quién» son solo los `*ById` (el `author` del evento) y las **fechas** (`createdAt`, `decidedAt`) van aparte, como el `at` del evento. | La fila de la Deuda metía `decidedAt` entre los campos «quién», y la regla de debajo decía que esos campos son el `author` del evento: eso no puede ser para una fecha. |
| §4.4 de `docs/mapa/dominio.md`: `paidBy` en la Aportación y en los `payers` del Pago. | El catálogo (§5.2) lo escribe en `contribution_created` y en `payment_created` desde F2, y la regla de **D-K** lo necesita para derivar las deudas; la entidad no lo tenía. |
| §4.9 de `docs/mapa/dominio.md`: los nombres de los campos de la Cuenta real (`signingPublicKey`, `encryptionPublicKey`, `passwordHash`, `recoveryFile`, `personCode`, `trustedContact`). | El diagrama de clases ya los usaba, y el mapa los describía solo en prosa: el mapa es la fuente única de los nombres. |
| §1.4 y §4 de `docs/mapa/arquitectura.md`: el módulo `clock` nace en F4; en F1–F3 el `now` lo inyecta el comando. | Es la misma contradicción que la fila «El reloj» del UML: el módulo no puede existir en F1–F3 y nacer en F4. |

**Lo que no se ha tocado**, porque ya cuadraba: el grafo de los **37 módulos** de
`cdc-domain` (coincide una a una con la columna «Depende de» de §2.2 de
`docs/mapa/arquitectura.md`, sin ciclos), las **máquinas de estado** (sus `kind` y sus
estados existen todos), el **`ErrorDeDominio`** (mismos nombres y mismas formas que el
contrato), los **cinco estados de la interfaz**, y el **esquema v1** frente a los seis
módulos de `cdc-store`.

---

## 4. Las filas que **no** eran solo añadir, y qué se ha corregido

Estas son las filas en las que una fase posterior **no** podía limitarse a añadir: o
obligaban a **reescribir** algo ya publicado, o a **cambiar un tipo**, o a **partir**
una entidad. Cada una dice qué se ha corregido en el mapa.

### 4.1 El `epoch` de la casa: un campo de F1 que su evento no escribía

- **Qué pasa.** `Casa.epoch` es un campo **F1** (§4.1 de `docs/mapa/dominio.md`), y
  `key_rotated` (F4) lo lleva. Pero `house_created` (F1) **no** lo escribía: su
  catálogo era `name`, `signingPublicKey`, `encryptionPublicKey`.
- **Por qué es un problema.** F4 no sabría la época inicial de la casa sin
  **reescribir** el `house_created` ya publicado, o sin adivinar.
- **Qué se ha corregido.** `house_created` escribe también `epoch` (el valor inicial,
  `1`). Es un campo más en el evento: **añade**, y a partir de ahí **F4 rellena**.

### 4.2 El modo de excedente: un campo marcado F3 con su evento en F1

- **Qué pasa.** `Miembro.surplus` estaba en la tabla de campos con la fase **F3**,
  pero su evento `member_surplus_changed` es **F1** (§5.2 de `docs/mapa/dominio.md`): el
  valor por defecto (`carry`) tiene que viajar en el evento de F1.
- **Por qué es un problema.** La columna «Fase» del campo y la fase del evento no
  pueden discrepar: quien implemente F1 no sabría si el campo existe.
- **Qué se ha corregido.** `Miembro.surplus` pasa a **F1 (el campo) / F3 (el efecto)**,
  y el índice de entidades (§4.0 de `docs/mapa/dominio.md`) dice lo mismo. Es la misma
  forma que `role` e `isTreasurer`: el campo antes, la regla después.

### 4.3 El id del cargo suelto: un tipo de F1 que depende de una duda de F2

- **Qué pasa.** `Cargo.chargeId` (campo **F1**) declara dos formas:
  `"<expenseId>:<YYYY-MM>"` o `"suelto:<paymentId>"`. La segunda es la propuesta de
  **D-U**, **sin decidir**, y la escribe `charge_created`, que es de **F2**.
- **Por qué es un problema.** Si **D-U** se decide en contra (la forma del legado,
  `suelto:<YYYY-MM>`), el `Cargo` declarado en F1 ya nombra una forma que no existe, y
  además **F8** (un ticket que deja una compra en cada casa) depende de que dos
  compras del mismo mes no se pisen.
- **Qué se ha corregido.** La tabla de `Cargo.chargeId` se marca como **condicional**
  en la forma de **D-U**, y el mapa deja escrito que **la decisión se toma antes de
  F2** y que **F1 no la hereda**. **Es una duda para Gabriel** (§4.8, G1).

### 4.4 El reparto por porcentajes: una forma que no podía decir «a partes iguales»

- **Qué pasa.** `Casa.shares` es `[{personId, percent}] | null`, donde `null` = a
  partes iguales exactas. Pero `house_shares_changed` escribía `shares[]
  {personId, percent}`: **un array**, sin la forma `null`. Y hay **dos** sitios que
  necesitan volver a `null`: la regla de §4.1 de `docs/mapa/dominio.md` («si alguien
  entra o sale de la casa, `shares` vuelve a `null`») y el comando
  `cambiar_porcentajes_casa` («pone los porcentajes **o los quita**: a partes
  iguales»).
- **Por qué es un problema.** Con un array, «volver a partes iguales» **no se puede
  expresar**: habría que **cambiar el tipo** de un evento ya publicado, o inventar un
  evento nuevo (que es lo que este documento evita).
- **Qué se ha corregido.** `house_shares_changed` escribe
  `shares: null \| [{personId, percent}]`: la misma forma que el campo del mapa. Con
  eso, el evento y el campo **dicen lo mismo** y la regla se cumple sin tocar nada.

### 4.5 Lo ya pagado cuando se deja o se borra un gasto (**D-V**)

- **Qué pasa.** El roadmap de F3 dice que «un cargo ya pagado no se mueve aunque
  cambie el gasto»; el legado hace lo contrario (los cargos pagados **desaparecen**
  del estado). El mapa lo tiene abierto como **D-V**.
- **Por qué es un problema.** La propuesta del mapa (que lo pagado se queda) **exige**
  un **campo nuevo opcional** en `payment_created`: las partes congeladas de cada
  cargo que cubre (`shares[]`). Sin ese campo, el plegado de F2 **no puede** saber
  qué se le cobró a cada persona cuando el gasto desaparece.
- **Qué se ha corregido.** El mapa ya lo dice en §5.2 de `docs/mapa/dominio.md`
  (`shares[]?`, «solo si se acepta **D-V**») y en §4.4. Lo que faltaba era dejarlo
  **marcado en la fila de crecimiento**: el campo es **nuevo y opcional**, o sea
  **añade**; pero **D-V** hay que decidirla **antes de F2**, porque si se decide en
  contra hay que **cambiar** el plegado de F2 (que es un cambio de comportamiento, no
  de formato). **Es una duda para Gabriel** (§4.8, G2).

### 4.6 El autor de cada cambio: los campos «quién» de las entidades

- **Qué pasa.** Varias entidades llevan campos de «quién»:
  `Aportación.createdById` / `decidedById`, `Pago.createdById` / `decidedById`,
  `Reserva.createdById`, `Devolución.createdById`, `Deuda.createdById`,
  `PlanDePagos.createdById`, `CorrecciónDeNombre.requestedById` / `decidedById`.
  Pero **ningún evento del catálogo escribe esos campos**: el `contribution_created`
  escribe `contributionId`, `personId`, `amountCents`, `period`, `note?`, `paidBy?`; y
  el `payment_created` escribe `paymentId`, `isPurchase`, `paidAt`, `chargeIds[]`,
  `payers[]`, `note?`, `reserveId?`, `shares[]?`. **Ninguno lleva `createdById`.**
- **Por qué es un problema.** Los errores `not_creator`, `own_needs_other_treasurer` y
  `own_correction` («nadie decide lo suyo») **necesitan** saber quién creó lo que se
  está decidiendo. Si el «quién creó» no está en ningún sitio, F2 y F6 no pueden
  aplicar la regla: habría que **reescribir** los eventos de F2 y F6 ya publicados
  para añadirles un campo, y eso está prohibido.
- **Qué se ha corregido.** El mapa dice ahora, de forma explícita, que **el autor de
  un cambio es el `author` del evento** (§3.2 de `docs/mapa/dominio.md`), y que los campos
  «quién» de las entidades (`createdById`, `decidedById`, `requestedById`) son
  **derivados**: el `author` del evento que creó la aportación, el del que la confirmó,
  el del que pidió la corrección. **No se guardan aparte**, y **no hay que añadir
  ningún campo a ningún evento** (§4.13 de `docs/mapa/dominio.md`). Las **fechas**
  (`createdAt`, `decidedAt`) salen del `at` del evento. Con eso, F1 ya deja decidido lo
  que F2, F4 y F6 necesitan (§F1.5, ⚑1).

### 4.7 La cuenta de la cuota del mes (**D-X**)

- **Qué pasa.** La cuota del mes se calcula con
  `plannedCents + paidCents − creditCents − contributedCents − paidOutOfPocketCents`
  (el mapa y el legado) o con `plannedCents − paidCents − creditCents` (el texto del
  criterio de aceptación de F3 en el roadmap). Las dos **dan números distintos**.
- **Por qué es un problema.** No es un problema de forma, sino de **significado**: la
  cifra «lo que falta» **cambia de significado** según la cuenta, y la interfaz
  muestra esa cifra. Es la clase de cosa que este documento tiene que señalar.
- **Qué se ha corregido.** El mapa ya lo tiene abierto como **D-X**, con la cuenta
  del legado escrita en §4.5 y §4.11 de `docs/mapa/dominio.md`. Lo que faltaba era
  **marcarlo en la fila**: la `Cuota` de F3 y el comando `cuota_mes` de F3 **no** se
  pueden implementar hasta que Gabriel decida la cuenta, porque la decisión **cambia
  el significado** de una cifra que F1 **ya devuelve** (lo previsto). **Es una duda
  para Gabriel** (§4.8, G3).

### 4.8 Las dudas que quedan para Gabriel

Estas **no** se deciden aquí: se anotan, con lo que el mapa necesita para poder
aplicarlas.

| # | La duda | Qué tiene que decidir Gabriel | Qué bloquea | Dónde |
|---|---|---|---|---|
| **G1** | **D-U** · El id del cargo suelto de una compra | ¿`suelto:<paymentId>` (propuesta) o `suelto:<YYYY-MM>` (el legado)? | La **forma** del `Cargo.chargeId` y el **`charge_created`** de F2, y **F8** (que una compra por casa no se pise). | §4.3 y §11 D-U de `docs/mapa/dominio.md` |
| **G2** | **D-V** · Lo ya pagado cuando se deja o se borra un gasto | ¿Lo pagado se queda (con el campo nuevo `shares[]` en `payment_created`) o se hereda el comportamiento del legado? | El **plegado de F2** y el `Cargo` de los gastos borrados. | §4.4 y §11 D-V de `docs/mapa/dominio.md` |
| **G3** | **D-X** · La cuenta de la cuota | ¿«previsto **más** pagado» (el mapa y el legado) o «previsto **menos** pagado» (el texto del roadmap)? | El **significado** de `dueCents` en F3 y el texto del criterio de F3. | §4.5 y §11 D-X de `docs/mapa/dominio.md` |
| **G4** | **D-N** · Una persona, una cuenta o varias | ¿Una persona puede tener más de una cuenta? | Si puede, el `Vinculo` deja de ser 1:1 y hay que **partir** la entidad: el UML de F4 cambiaría. | §2.3 y §11 D-N de `docs/mapa/dominio.md` |
| **G5** | **D-M** · Dónde vive la cuenta real | ¿En el libro `me:` o en el almacén del aparato? Y lo mismo para los **ids quemados**: ¿por casa o por persona? | La **copia de seguridad** de F2 y de F4, y la forma en que los ids quemados migran en F4. | §2.3 y §11 D-M de `docs/mapa/dominio.md` |
| **G6** | **D-T** · El destino «Lo mío» de un ticket | ¿«Lo mío» genera una compra en el libro `me:` (con su `kind` propio) o solo guarda nombres acortados? | El **libro `me:`** de F8 y el comando `registrar_compra_con_productos`. | §4.10 y §11 D-T de `docs/mapa/dominio.md` |
| **G7** | **A-9** · De dónde sale el «esto no se puede hacer y por qué» | ¿Se aprueba el comando `acciones_disponibles`? | La **forma** de la lista de comandos de F1 (22 o 21) y el estado «deshabilitado» de §10 de `docs/mapa/dominio.md`. | §8 A-9 de `docs/mapa/arquitectura.md` |
| **G8** | **D8** · El reparto por ingresos y «cada uno ve solo lo suyo» | ¿Entran, y en qué fase posterior a F4? | El **valor `income`** de `house_split_changed` y `house_own_only_changed`, y los **ingresos cifrados**. | §5.2 de `docs/mapa/dominio.md`, §5 D8 de `docs/roadmap.md` |
| **G9** | **D-Q** · La fórmula del precio sugerido | ¿El último pago confirmado o la media? ¿Y qué pasa sin margen estimado? | El **comando `precio_sugerido`** de F6. | §4.7 y §11 D-Q de `docs/mapa/dominio.md` |
| **G10** | **D-E** · La identidad en la copia de seguridad | ¿La copia de F2 lleva también la **identidad de persona** (las claves), o solo los libros? Y si las lleva, **cómo se protegen**. | La **copia de seguridad** de F2 y de F4, y el archivo de recuperación de F4. | §11 D-E de `docs/mapa/dominio.md` |
| **G11** | **D-G** · El ticket en la copia de seguridad | ¿El ticket ya guardado va en la copia **como cualquier otro libro**, o en un formato aparte? Lo natural: el libro guarda **solo los datos leídos** y la foto **no se guarda nunca**. | La **copia de seguridad** de F2 y de F8. | §4.10 y §11 D-G de `docs/mapa/dominio.md` |

> **Las dudas no se contestan con «se decide luego».** Cada una dice **qué
> bloquea** y **dónde está escrita**, para que la fase que la encuentre sepa que no
> puede empezar sin ella.

---

## 5. Cómo se comprueban los recuentos

Los recuentos **no se escriben a mano**: los saca un script que compara este
documento con los mapas. Este es el que se usó para la tabla de §1 (los números que
salen son los de §1):

```bash
python3 - <<'PY'
import re
from collections import Counter

dom = open('docs/mapa/dominio.md').read()
arq = open('docs/mapa/arquitectura.md').read()

def seccion(t, a, b):
    i = t.index(a); j = t.index(b, i)
    return t[i:j]

def fase(celda):
    m = re.search(r'F\d', celda)
    return m.group(0) if m else '?'

# 1. Comandos: las filas de §3.4, por bloque de fase.
comandos = Counter()
for bloque in re.split(r'\n#### ', seccion(arq, '### 3.4 La lista por fase', '### 3.4.1'))[1:]:
    titulo = bloque.split('\n')[0]
    m = re.match(r'(F\d)', titulo)
    for fila in bloque.split('\n'):
        if re.match(r'\| `[a-z_\u00e1\u00e9\u00ed\u00f3\u00fa\u00fc\u00f1]+` \|', fila):
            comandos[m.group(1)] += 1

# 2. Eventos: las filas de §5.2, §5.3 y §5.4, por su columna «Fase».
eventos = Counter()
nombres = set()
for a, b in [('### 5.2 Los `kind` del libro `house:`', '### 5.3'),
              ('### 5.3 Los `kind` del libro `me:`', '### 5.4'),
              ('### 5.4 Los `kind` del libro `pair:`', '### 5.5')]:
    for fila in seccion(dom, a, b).split('\n'):
        m = re.match(r'\| `([a-z_]+)` \| (.*)$', fila)
        if m and m.group(1) != 'kind':
            nombres.add(m.group(1))
            f = re.search(r'\| (\*\*)?(F\d)', m.group(2))
            eventos[f.group(2) if f else '?'] += 1

# 3. Módulos: las filas de §2.2 a §2.6, por su columna «Fase».
modulos = Counter()
for a, b in [('### 2.2 Los módulos de `cdc-domain`', '### 2.3'),
              ('### 2.3 Los módulos de `cdc-calc`', '### 2.4'),
              ('### 2.4 Los módulos de `cdc-store`', '### 2.5'),
              ('### 2.5 Los módulos de `cdc-sync`', '### 2.6'),
              ('### 2.6 Los módulos de `cdc-tapi`', '\n---\n\n## 3.')]:
    for fila in seccion(arq, a, b).split('\n'):
        if fila.startswith('| `'):
            m = re.search(r'\| (F\d)\b', fila)
            if m:
                modulos[m.group(1)] += 1

# 4. Entidades: las filas de §4.0, por su columna «Fase».
entidades = Counter()
for fila in seccion(dom, '### 4.0 El índice', '**Lo que NO está en el mapa**').split('\n'):
    if fila.startswith('| **'):
        entidades[fase(fila.split('|')[2])] += 1

for nombre, c in [('comandos', comandos), ('eventos', eventos),
                  ('modulos', modulos), ('entidades', entidades)]:
    print(nombre, dict(sorted(c.items())), 'total', sum(c.values()))
print('nombres de kind distintos:', len(nombres))
PY
```

| Qué | De dónde sale | Cómo se comprueba |
|---|---|---|
| **129 comandos** | §3.4 de `docs/mapa/arquitectura.md` (una fila por comando) | El script cuenta las filas de §3.4; cada nombre tiene **una** fila en la tabla `.3` de su fase. |
| **69 eventos** (66 nombres) | §5.2, §5.3 y §5.4 de `docs/mapa/dominio.md` | El script cuenta las filas de las tres tablas; cada fila tiene **una** fila en la tabla `.2` de su fase. |
| **55 módulos** | §2.2 a §2.6 de `docs/mapa/arquitectura.md` | El script cuenta las filas; cada módulo tiene **una** fila en la tabla `.4` de su fase. El grafo del UML de F0 (`docs/uml/F0/dominio.md` §12) tiene las **37** flechas de la columna «Depende de», una por una. |
| **38 entidades** | §4.0 de `docs/mapa/dominio.md` | El script cuenta las filas; cada entidad tiene **una** fila en la tabla `.1` de su fase. |

> **Si el script y una cifra de este documento no coinciden, manda el script** y la
> cifra es lo que hay que arreglar (es lo que ya hace §3.5 de
> `docs/mapa/arquitectura.md`).

---

## 6. Las referencias

| Documento | Qué aporta |
|---|---|
| `docs/mapa/dominio.md` | Las entidades (§4), el catálogo de cambios (§5) y las dudas (§11). |
| `docs/mapa/arquitectura.md` | Los crates, los módulos (§2) y los comandos (§3.4). |
| `docs/roadmap.md` | Las fases (§4) y las decisiones D1–D9 (§5). |
| `docs/uml/F0/` | Los diagramas: lo que el UML de cada fase **no puede contradecir**. |
| `docs/diseno/F1/estudio.md` | El estudio UX/UI de F1 (lo que consume los comandos de F1). |

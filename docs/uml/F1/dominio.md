# UML · F1 · El dominio de la fase: las clases y sus reglas

Estado: para revisión de M3 y aprobación de Gabriel.
Fecha: 28 de diciembre de 2026.
Complemento de `docs/uml/F1/backend.md` (los contratos) y `docs/uml/F1/crecimiento.md` (cómo
crece cada pieza). Recorta `docs/uml/F0/dominio.md`, sin contradecirlo.

Los diagramas son **Mermaid** (`classDiagram`, `flowchart`): texto, revisable en el diff y
dibujable en GitHub, sin ninguna herramienta.

**De dónde sale.** Los **campos** de las entidades son los de `docs/mapa/dominio.md` §4.1,
§4.2 y §4.3; los `kind` y sus datos, los de §5.2 y §5.3. **Este documento no repite
esas tablas**: las **enlaza**. Lo que sí repite es el **diagrama de clases**, porque es lo
que el diagrama **es** (la excepción declarada en `docs/uml/F0/README.md`).

---

## 1. Las clases de F1

```mermaid
classDiagram
    direction LR

    class Casa {
        <<F1>>
        +houseId : UUID
        +name : String
        +createdById : PersonId
        +epoch : i64
        +fixedSplit : enum
        +variableSplit : enum
        +ownOnly : bool
        +shares : Vec~Porcentaje~?
        +pendingInviteId : UUID?
    }

    class Miembro {
        <<F1>>
        +personId : UUID
        +name : String
        +role : enum
        +isTreasurer : bool
        +participates : bool
        +surplus : enum
        +joinedAt : Date
        +pendingDemotion : Demotion?
        +demotionRequestedBy : PersonId?
    }

    class Gasto {
        <<F1>>
        +expenseId : UUID
        +name : String
        +category : enum
        +amountCents : i64
        +frequency : enum
        +startPeriod : Period
        +active : bool
        +split : enum
        +allocations : Vec~Allocation~
        +responsibleMode : enum
        +responsibles : Vec~Responsable~
        +estimateMinCents : i64?
        +estimateMaxCents : i64?
    }

    class Allocation {
        <<valor F1>>
        +personId : UUID
        +weight : i64
    }

    class Reparto {
        <<F1>>
        +modo : enum
        +participantes : Vec~PersonId~
        +porcentajes : Vec~Porcentaje~
        +pesos : Vec~Peso~
    }

    class Responsable {
        <<valor F1>>
        +personId : UUID
        +name : String?
        +status : enum
    }

    class Cargo {
        <<derivado F1>>
        +chargeId : String
        +expenseId : UUID?
        +period : Period
        +name : String
        +category : enum
        +amountCents : i64
        +status : enum
        +shares : Vec~Parte~
    }

    class Parte {
        <<derivado F1>>
        +personId : UUID
        +weight : i64
        +amountCents : i64
    }

    class Porcentaje {
        <<valor F1>>
        +personId : UUID
        +percent : i64
    }

    Casa "1" o-- "*" Miembro : contiene
    Casa "1" o-- "*" Gasto : registra
    Miembro "*" --> "1" PersonaVirtual : es
    Casa "1" *-- "*" Porcentaje : reparte
    Gasto "1" *-- "1" Reparto : reparte
    Gasto "1" *-- "*" Allocation : reparte por pesos
    Gasto "1" *-- "*" Responsable : responde
    Gasto "1" --> "*" Cargo : genera
    Cargo "1" *-- "*" Parte : reparte

    note for Casa "ownOnly: solo si entra D8 (igual que el reparto por ingresos)"
    note for Gasto "allocations: el campo existe desde F1 aunque F1 no lo use (D-L)"
    note for Miembro "role e isTreasurer: los campos nacen en F1, nadie los lee hasta F4 (D-C)"
    note for Reparto "es el reparto propio de un gasto; en F1 solo hay 'shares' (el modo 'income' es D8)"
```

### 1.1 La leyenda

La leyenda **no** se repite aquí: es la de `docs/uml/F0/dominio.md` §1.1. Lo que **sí**
dice esta tabla es lo que **cambia** en F1 respecto al diagrama completo.

| Marca | Qué significa **en F1** |
|---|---|
| `<<F1>>` | Nace en F1 y **se queda**. |
| `<<derivado F1>>` (`Cargo`, `Parte`) | **No se guarda**: se calcula al plegar. Su **estado** sí se guarda, pero en **cambios**, no en ellos. |
| `<<valor F1>>` (`Allocation`, `Responsable`, `Porcentaje`) | **No es una entidad**: es un campo de otra, dentro de un array. |
| `PersonaVirtual` | La **identidad** (su `personId`). En F1 es **la misma** que `Miembro`: no hay cuentas. Se dibuja para dejar claro que el `personId` **no** cambia. |
| `ownOnly` (en `Casa`) | **Solo si entra D8**: el mapa le guarda sitio, pero no está decidido. |
| `responsibleMode` (en `Gasto`) | **No lo escribe ningún evento**: lo **deriva el plegado** — `chosen` si el gasto trae `responsibles`, `all` si no (duda **F1-D29**). |
| `isTreasurer` / `surplus` / `participates` (en `Miembro`) | **No van en `member_added`**: el plegado les pone `false`, `carry` y `true` (duda **F1-D31**). El `role` sí va en el evento. |
| `works` / `monthlyIncomeCents` | **No están**: son de D8, en una fase posterior a F4. |
| `seasons` / `pendingNameCorrection` / `suggestedAmountCents` | **No están**: son de F6 y F2. |
| `pendingDemotion` / `demotionRequestedBy` | **Están** como campos (`Option`, vacíos): F4 los rellena. |
| `epoch` | **Está** y lo escribe `house_created` con el valor `1` (⚑2): F4 lo rota. |

> **Las clases que el diagrama de F0 tiene y este no.** El diagrama de F0 tiene **38**
> clases (de F1 a F9) y este tiene **9**: las que nacen en F1. Las de otras fases **no
> están** en el diagrama de F1, y cada una es de la fase que dice el diagrama de F0:
> `Pago` y `Aportacion` son de **F2**; `Devolucion` y `Reserva` (con
> `MovimientoReserva`) son de **F3**; `Contacto`, `Deuda` (con `Counterparty` y
> `DevolucionDeuda`) son de **F5**; `PlanDePagos`, `Temporada` y `CorreccionDeNombre`
> son de **F6**; `Ticket` (el valor, no una entidad) es de **F8**; `NombreAcortado` es de
> **F8**; `AjustesVisuales` es de **F9**; y `CuentaReal`, `Vinculo` e `Invitacion` son de
> **F4**. `PersonaVirtual` y `Demotion` se
> nombran pero **no se dibujan** como clase:
> `PersonaVirtual` es la **identidad**, que en F1 es la misma cosa que `Miembro`
> (no hay cuentas), y `Demotion` es un **campo** de `Miembro` (`pendingDemotion`),
> no una entidad.
>
> **⚑ Una clase que este diagrama tiene y el de F0 no.** `Porcentaje` (la fila de
> `Casa.shares`). En el diagrama de clases de F0 **no** está declarada: allí los
> porcentajes son un **campo** de `Casa` (`Vec~Porcentaje~?`) y de `Reparto`, y el
> tipo `Porcentaje` se declara en el **UML del backend** de F0
> (`docs/uml/F0/backend.md` §6, entre los tipos que cruzan la interfaz). Aquí se
> dibuja porque **el mapa** la da por estructura con nombre (`docs/mapa/dominio.md`
> §4.1: `shares` es `[{personId, percent}] | null`) y porque
> `cambiar_porcentajes_casa` la **recibe** con esa forma. **No contradice al mapa**:
> es la misma fila de la casa, dibujada.
>
> **El tipo `Peso`, en cambio, no se dibuja** (como en el diagrama de F0, que tampoco
> lo declara): es el `{personId, weight}` de `allocations`, y en el diagrama de F1 lo
> lleva la clase `Allocation`. Por eso `Reparto` usa `Vec~Peso~` **y** `Gasto` usa
> `Vec~Allocation~`: son **las dos caras del mismo reparto**, la del peso bruto y la del
> reparto por pesos.

### 1.2 Los enums de F1 y sus valores

| El enum | Sus valores | Fases |
|---|---|---|
| `Casa.fixedSplit` / `Casa.variableSplit` | `shares` \| `income` | El enum tiene los dos valores **desde F1**; el valor `income` solo se usa si entra D8. |
| `Casa.ownOnly` | `true` \| `false` | El campo existe con `false` por defecto; la regla es de D8. |
| `Miembro.role` | `admin` \| `editor` \| `member` | Lo escribe `member_added` (`admin`); **nadie lo lee** hasta F4 (D-C). |
| `Miembro.isTreasurer` | `true` \| `false` | `false` por defecto, y lo pone el **plegado** (duda **F1-D31**); nadie lo lee hasta F4. |
| `Miembro.surplus` | `carry` \| `refund` | `carry` por defecto, y lo pone el **plegado** (duda **F1-D31**); el **efecto** es de F3. |
| `Gasto.category` | `fixed` \| `variable` \| `assigned` | El enum tiene los tres valores desde F1, pero en F1 **solo se usan `fixed` y `variable`**: los **tres de D1** son fijo, variable y **puntual**, y el puntual **no es una categoría**, es `frequency: "once"`. `assigned` (el cuarto tipo, con reparto por pesos) entra con **D-L**, después de F1. |
| `Gasto.frequency` | `monthly` \| `bimonthly` \| `quarterly` \| `semiannual` \| `yearly` \| `once` | Los seis. |
| `Gasto.split` | `shares` \| `income` | Como el de la casa. |
| `Gasto.responsibleMode` | `all` \| `chosen` | Los dos. **Derivado**: no lo escribe ningún evento (duda **F1-D29**). |
| `Responsable.status` | `pending` \| `accepted` \| `rejected` | En F1 **siempre `pending`**: el `accepted` y el `rejected` los pone `responsibility_changed`, que es de F4. |
| `Cargo.status` | `planned` \| `paid` \| `skipped` | En F1 **siempre `planned`**: `paid` es de F2 y `skipped` de F3. |

> **Por qué los enums tienen los valores de las fases posteriores desde F1.** Es el
> patrón de §4 de `docs/mapa/arquitectura.md` («Los puntos de extensión: qué deja F1
> preparado para F4»): «todo lo que F4 necesita está **ya en la forma**, con un valor
> neutro. F4 **rellena**, no **cambia**». Cambiar el enum más
> adelante obligaría a **reescribir** un evento ya publicado.

### 1.3 Las entidades de F1 y lo que se guarda de ellas

| La entidad | Fase | Libro | Se guarda |
|---|---|---|---|
| Casa, Miembro, Gasto | F1 | `house:` | **Sí**, como cambios. |
| Reparto | F1 | `house:` | **Sí**, como cambios: es lo que escribe `allocations_updated`. En F1 solo hay `shares` (el modo `income` es D8). |
| Cargo, Parte de cargo | F1 | `house:` | **No**: se calculan al plegar. Su **estado** sí, vía cambios. |
| Mes / periodo | F1 | — | **No**: es un valor (`YYYY-MM`). |
| Rol / tesorería | F1 (el campo) / F4 (la regla) | `house:` | El **rol** sí (`member_added`); la **tesorería** no hay cambio en F1: el plegado la deja en `false` (duda **F1-D31**). |
| Modo de excedente | F1 (el campo) / F3 (el efecto) | `house:` | **No** hay cambio en F1: el plegado lo deja en `carry` (duda **F1-D31**). El `kind` `member_surplus_changed` está declarado desde F1. |
| Dispositivo | F1 (el `deviceId`) / F4 (la entidad) | almacén del aparato | **Sí** (en `meta`). |

> **La fila de las entidades de F0 que aquí cambia:** «Precio sugerido» y «Ajustes
> visuales» son de F2 y F9. La tabla completa está en `docs/uml/F0/dominio.md` §1.2.

---

## 2. Las relaciones y lo que significan

| La relación | Qué significa | La regla que la sostiene |
|---|---|---|
| `Casa "1" o-- "*" Miembro` | Una casa tiene miembros; un miembro es de **una** casa en F1 (en F4, una persona puede ser de varias). | El `personId` **no cambia** ni se reutiliza. |
| `Miembro "*" --> "1" PersonaVirtual` | La identidad de la persona es la **misma** en todas las casas en las que esté. | En F1 es la misma clase: no hay cuentas. |
| `Casa "1" *-- "*" Porcentaje` | Los porcentajes **son** el reparto de la casa. | `null` = a partes iguales exactas (pesos 1). |
| `Gasto "1" *-- "1" Reparto` | Cada gasto tiene **un** reparto propio: quién paga qué de él, con su peso. | En F1 solo hay `shares`; el modo `income` es D8. Lo escribe `allocations_updated`, que en F1 no escribe nadie (D-L). |
| `Gasto "1" *-- "*" Allocation` | El reparto por pesos **propio** del gasto. | Solo los `assigned` lo llevan; en F1 el campo está **vacío** (D-L). |
| `Gasto "1" *-- "*" Responsable` | Quién responde del gasto. | Todos tienen que ser **miembros** de la casa. |
| `Gasto "1" --> "*" Cargo` | Un gasto genera cargos, uno por mes en que toca, **hasta el mes del `now`** (§4.4). | El `chargeId` es **determinista**: `<expenseId>:<YYYY-MM>`. |
| `Cargo "1" *-- "*" Parte` | El cargo se reparte entre las personas. | Las partes **suman exactamente** el importe (resto mayor). |

**Las tres relaciones que no se dibujan** (y por qué):

| Relación | Por qué no se dibuja |
|---|---|
| `Gasto --> Miembro` (los que reparten) | No hay una lista de personas en el gasto: **los que reparten son los que participan** en la casa, o los responsables elegidos. Es una **regla**, no un vínculo guardado. |
| `Casa --> Casa` (el bote) | El bote es de F2. |
| `Miembro --> Miembro` (las deudas) | Es de F5. |

---

## 3. De dónde sale cada cifra: el diagrama del estado derivado

```mermaid
flowchart TD
    EV["Los eventos del libro<br/>(ordenados por lamport, author, id)"]
    EV --> FH["fold_house<br/>→ HouseState"]
    EV --> FE["fold_expenses<br/>→ ExpenseState"]
    FH --> CH["charges_of<br/>(expenses, house, period, now)"]
    FE --> CH
    CH --> RM["reparto_del_mes<br/>por persona y por concepto"]
    FH --> UI["La interfaz pinta<br/>lo que devuelve el backend"]
    RM --> UI

    style EV fill:#E0F2EF,stroke:#0F766E
    style UI fill:#E0F2EF,stroke:#0F766E
```

**Las tres reglas que fija el diagrama**:

1. **El plegado es la única puerta de entrada** del estado.
2. **`charges_of` no lee eventos**: deriva del catálogo, del mes pedido y del `now`
   inyectado. El **mes es un parámetro** (lo pasa la interfaz) y el `now` **también** (lo
   inyecta el comando): el dominio **no lee el reloj**.
3. **La interfaz solo está al final**: no calcula nada.

> **Qué decide el `now` y qué decide el `period`.** El `period` es el mes que se
> consulta. El `now` decide **hasta dónde** se generan los cargos: hasta el mes de `now`
> (§4.4). Un mes posterior al de `now` no tiene cargos (duda **F1-D32**).
>
> **Por qué aquí aparecen cuatro parámetros.** `docs/uml/F0/dominio.md` §2 dibuja
> `charges_of` con tres y dice en §2.1 que «el `now` también se inyecta»; aquí se escribe
> el cuarto, para que la firma sea exacta.

> **El diagrama completo, con F2 y F3**, está en `docs/uml/F0/dominio.md` §2. Este
> diagrama es **el recorte de F1**: en F1 no hay pagos, ni cuota, ni saldos.

### 3.1 Lo que **no** hay en F1

| Lo que no está | De qué fase | Por qué |
|---|---|---|
| `fold_payments` | F2 | No hay pagos. |
| `fold_balance` (saldo, bote) | F2 | No hay pagos ni aportaciones. |
| `fold_quota` (la cuota) | F3 | No hay crédito ni cuota. |
| `fold_reserves` | F3 | No hay reservas. |
| `fold_me`, `fold_pair` | F5 | Los libros `me:` y `pair:` están **vacíos** en F1. |
| `fold_plans`, `fold_name_corrections` | F6 | No hay planes ni correcciones. |

---

## 4. Las reglas de F1, pieza por pieza

Cada regla dice **dónde** la comprueba el backend. Las pruebas que las cubren están en
`docs/uml/F1/backend.md` §4.

### 4.1 La casa

| La regla | Dónde se comprueba |
|---|---|
| La casa nace con la **época 1** (`house_created` la escribe). | `cdc-domain::house` |
| La casa nace **sin miembros**, salvo que se decida lo contrario (duda **F1-D15** del estudio): la fila de `crear_casa` en el mapa dice «crea la casa y su libro», y no escribe ningún `member_added`. | `cdc-domain::house` |
| Los porcentajes son `null` **al nacer** (a partes iguales exactas). | `cdc-domain::house` |
| Los porcentajes son **enteros entre 0 y 100** y **suman 100 entre los que participan** (los que no participan no cuentan). ⚑ **Propuesta pendiente de la duda F1-D28**: el mapa no lo dice; es la regla del legado (`core/src/local/domain/shares.ts`). | `cdc-domain::house` |
| Si alguien **entra o sale**, los porcentajes **vuelven a `null`**. | `cdc-domain::house` (al plegar `member_added` y `member_removed`) |
| Volver a partes iguales es un **cambio de `shares`**, no un evento aparte (`house_shares_changed` con `shares: null`). | `cdc-domain::house` |
| El nombre de la casa: **1 a 60** (D-W; ⚑ el valor es la propuesta de D-W, el legado no limitaba este nombre: duda **F1-DW**). | `cdc-domain::house` |
| `ownOnly` es `false` al nacer; **nadie lo lee** en F1 (D8). | `cdc-domain::house` |
| `fixedSplit` y `variableSplit` son `shares` al nacer; el valor `income` **existe en el enum** aunque no se use. | `cdc-domain::house` |

### 4.2 Las personas

| La regla | Dónde se comprueba |
|---|---|
| El `personId` es **estable de por vida** y **no se reutiliza**. | `cdc-domain::ids` + `cdc-store::burned_ids` |
| El nombre se escribe **al añadir**; en F1 **no se cambia** (duda **F1-D25** del estudio): ningún comando de F1 escribe `member_profile`, aunque el plegado sí lo reduce (el `kind` es de F1). | `cdc-domain::house` |
| El nombre: **1 a 60** (D-W; ⚑ el valor es la **propuesta de D-W**: en F1 lo escribe el admin (`añadir_miembro`, `actualizar_miembro`) y ese nombre **no tenía tope** en el legado — el 1 a 60 del legado es el de `firmar_mi_nombre`, de **F4**. Duda **F1-DW**). | `cdc-domain::house` |
| El `role` lo escribe **`member_added`** (`admin`). `isTreasurer`, `surplus` y `participates` **no van en ese evento** (`docs/mapa/dominio.md` §5.2): el **plegado** les pone `false`, `carry` y `true` al plegarlo, y `joinedAt` es el `at` del evento (lo que hace el legado: `core/src/local/house.ts`). **Nadie los lee** en F1. Duda **F1-D31**. | `cdc-domain::house` |
| `pendingDemotion` nace `null`: la baja a 24 h es de F4. | `cdc-domain::house` |
| Quitar a una persona **no borra su historial ni sus importes**. | `cdc-domain::house` (`member_removed`) |

### 4.3 El gasto

| La regla | Dónde se comprueba |
|---|---|
| El importe es un **entero de céntimos** con un **tope**. | `cdc-domain::money` |
| La categoría es `fixed` o `variable` (los **tres** de D1 son fijo, variable y **puntual**, y el puntual es `frequency: "once"`, no una categoría). El enum declara además `assigned`, que en F1 **no se usa** (entra con **D-L**). | `cdc-domain::expense` |
| La frecuencia es una de las **seis**. | `cdc-domain::expense` |
| El `startPeriod` es un `YYYY-MM` **válido**. | `cdc-domain::period` |
| Un gasto **no activo** no da cargos. | `cdc-calc::charges_of` |
| Los `responsibles` tienen que ser **miembros** de la casa. | `cdc-domain::expense` |
| El `status` de un responsable lo pone el **gasto** al crearse: `pending`. | `cdc-domain::expense` |
| El `responsibleMode` **no lo escribe ningún evento**: lo **deriva el plegado** — `chosen` si el gasto trae `responsibles`, `all` si no (lo que hace el legado: `core/src/local/expenses.ts`). ⚑ El mapa no dice cómo se deriva: duda **F1-D29**. | `cdc-domain::expense` (al plegar `expense_created` y `expense_updated`) |
| El campo `allocations` **existe** desde F1 aunque **no se use** (D-L). | `cdc-domain::expense` |
| Un gasto que no es `assigned` **no tiene reparto propio**: `not_assigned`. | `cdc-domain::expense` |
| El nombre del gasto: **solo no vacío** (D-W, heredado del legado). | `cdc-domain::expense` |
| `estimateMinCents` y `estimateMaxCents`: los dos o ninguno, y `min ≤ max`. | `cdc-domain::expense` |

### 4.4 El cargo

| La regla | Dónde se comprueba |
|---|---|
| El `chargeId` es **determinista**: `<expenseId>:<YYYY-MM>`. | `cdc-domain::charge` |
| El cargo se genera por **frecuencia** desde su `startPeriod`, y **nunca antes**. | `cdc-domain::period` (`is_due`) + `cdc-calc::charges_of` |
| Las **partes suman exactamente** el importe (resto mayor). | `cdc-domain::split` |
| Sin participantes, o con todos los pesos a 0, **no hay cargo** ese mes. | `cdc-domain::split` |
| El **nombre y la categoría** del cargo son **los del gasto** (los copia el cargo al crearse: el legado los congela así). El mapa solo declara **congelado** el **peso** (`shares`), pero es lo mismo para el nombre. | `cdc-domain::charge` |
| Los ids se generan **hasta el mes del `now` inyectado** en la consulta; un gasto que empieza después de ese mes todavía no da cargos. | `cdc-calc::charges_of` |

### 4.5 El reparto del mes

| La regla | Dónde se comprueba |
|---|---|
| Solo reparten las personas **que participan** (`participates: true`). | `cdc-domain::house` + `cdc-calc::charges_of` |
| Los pesos de la casa: sin porcentajes, **todos 1**; con porcentajes, **el suyo** (quien no tiene, **0**). | `cdc-domain::house` |
| El **total** de una persona es la **suma de sus conceptos**. | `cdc-calc` (el reparto del mes) |
| La **suma de los totales** es la **suma de los importes de los cargos del mes**. | `cdc-calc` (el reparto del mes) |
| El **`total` del mes** (el campo `total` de `RepartoDelMes`) es **la suma de los importes de los cargos del mes**, que es lo mismo que la suma de los totales de las personas; **lo calcula el backend** y la interfaz lo pinta. | `cdc-calc` (el reparto del mes), con la misma regla del invariante (`calc::el_total_de_las_personas_es_el_total_de_los_cargos`) |
| El **`total` del mes es `None`** cuando el mes **no tiene cargos**: no es un error, es el estado vacío de la pantalla. | `cdc-calc` (el reparto del mes) |
| Sin participantes, el reparto **no se puede calcular**: `no_participants`. | `cdc-domain::split` |
| El **desglose** es **por concepto** (por gasto), no por otro criterio. | `cdc-calc` (el reparto del mes) |

---

## 5. Los estados de las entidades en F1

| La entidad | Su estado en F1 | Quién lo cambia | Cuándo |
|---|---|---|---|
| **Casa** | `shares: null`, `ownOnly: false`, `fixedSplit: "shares"`, `variableSplit: "shares"`, `epoch: 1`, `pendingInviteId: null` | `renombrar_casa`, `cambiar_reparto_casa`, `cambiar_porcentajes_casa` | F4 añade `pendingInviteId` y rota `epoch`. |
| **Miembro** | `role: "admin"` (lo escribe `member_added`), `isTreasurer: false`, `surplus: "carry"`, `participates: true` (los tres los pone el plegado: duda **F1-D31**), `pendingDemotion: null`, `demotionRequestedBy: null` | `añadir_miembro`, `cambiar_participacion`, `quitar_miembro`; `actualizar_miembro` **no cambia nada** en F1 (duda **F1-D26**) | F3 rellena el **efecto** de `surplus`; F4 los roles. |
| **Gasto** | `active: true`, `allocations: []`, `responsibles[].status: "pending"`, `split: "shares"`, `responsibleMode` derivado (`all` si no trae `responsibles`, `chosen` si trae alguno: duda **F1-D29**) | `crear_gasto`, `actualizar_gasto`, `dejar_gasto`, `quitar_gasto` (`cambiar_reparto_gasto` no tiene efecto en F1: `not_assigned`) | F4 acepta y rechaza responsables; F6 añade `seasons`. |
| **Cargo** | `status: "planned"` (el único valor de F1) | *(nadie en F1: se **calcula**)* | F2 pone el pago (`paymentId`, `paymentStatus`) y F3 salta y aplaza (`plannedAmountCents`, `postponedTo`): esos cuatro campos **no existen** en F1. |
| **Parte** | `status` **no existe** en F1 | *(nadie: se **calcula**)* | F2 lo añade (calculado). |

> **Por qué el diagrama de clases tiene menos campos que el de F0.** El `Cargo` de
> F0 tiene además `plannedAmountCents`, `postponedTo`, `paymentId` y
> `paymentStatus`: son **de F2 y F3**, y por eso **no** están en el diagrama de F1
> (aún no existen). El diagrama de F1 los nombra en la columna «Cuándo» de la tabla
> de arriba, para que se vea de dónde salen.

---

## 6. Lo que este documento **no** decide

| # | La duda | Qué bloquea | Qué hace este documento |
|---|---|---|---|
| **F1-DB** | **D-B · La forma del reparto del mes**. | La forma de `RepartoDelMes`. | Se usa la forma **simple** (el `total` del mes, opcional, y por persona su `total` y sus `conceptos`), la del UML de F0. |
| **F1-DL** | **D-L · El reparto por pesos**. | El tipo `assigned`. | El campo `allocations` **existe** desde F1, **vacío**. |
| **F1-DW** | **D-W · Los límites de cada nombre**. | Los mensajes de error. | El `code` es uno (`invalid_name`); el límite de cada uno es el suyo (la opción que D-W propone): persona 1–60, casa 1–60, gasto «no vacío». |
| **F1-D15** | **`crear_casa` ¿añade a quien crea la casa como miembro?** | Los estados vacíos de **#5**, **#11** y **#18**. | Se sigue la fila del mapa: `crear_casa` «crea la casa y su libro» y **no** escribe ningún `member_added`, así que la casa nace **sin miembros** (los vacíos son alcanzables). **D-C** dice «con `admin` por defecto para quien crea la casa», lo que **no** aclara si esa persona es miembro; si se decide que sí, hay que corregir este documento y el de F0. |
| **F1-D25** | **En F1, ¿se cambia el nombre de una persona?** | La ficha **#6**. | En F1 **no**: el nombre se escribe al añadir y, si cambia, hay que quitar y volver a añadir. |
| **F1-D26** | **El `kind` que escribe `actualizar_miembro` en F1**. | La regla «el nombre cambia sin problema; el id no» de §4.2: **cómo** se registra ese cambio. | Anotada, y **no** se inventa un `kind`. `member_added` lleva el nombre al añadir; `member_profile` solo puede poner **el nombre del autor**, así que un admin no puede renombrar a otro con él. Ver `docs/uml/F1/backend.md` §7. |
| **F1-D27** | **⚠ El cifrado del almacén en F1: el mapa se contradice.** | El `Cargo` y la `Parte` no se guardan, pero **el libro sí**: y el libro tiene que ir **cifrado** en reposo desde F1 (F1-R1, C-1). | Anotada, y **no** se decide aquí. `docs/mapa/arquitectura.md` §2 dice que `cdc-crypto` **existe vacío en F1**; `docs/mapa/seguridad.md` §7.1 (**C-1**) exige **cifrar desde F1** con una clave de aparato. Este documento **aplica C-1**. Ver `docs/uml/F1/backend.md` §7. |
| **F1-D28** | **Qué hace válidos los porcentajes de la casa.** El mapa no lo dice (`docs/mapa/dominio.md` §4.1 y §4.11). | La regla de §4.1. | Anotada, y **propuesta**: la regla del legado (enteros entre 0 y 100 que suman 100 entre los que participan), marcada como pendiente en §4.1. Ver `docs/uml/F1/backend.md` §7. |
| **F1-D29** | **De dónde sale `Gasto.responsibleMode`.** Es campo de F1, pero ningún evento lo escribe y ninguna regla dice cómo se calcula. | El `Gasto` que devuelven los comandos. | Anotada, y **propuesta**: lo deriva el plegado (`chosen` si trae `responsibles`, `all` si no). §4.3. Ver `docs/uml/F1/backend.md` §7. |
| **F1-D31** | **Los campos de `Miembro` que `member_added` no lleva** (`isTreasurer`, `surplus`, `participates`, `joinedAt`), y los tres `kind` de rol, tesorero y excedente, que ningún comando de F1 escribe. | El valor inicial de esos cuatro campos (§4.2 y §5). | Anotada, y **propuesta**: el plegado les pone su valor por defecto y los tres `kind` quedan declarados y sin escritor. Ver `docs/uml/F1/crecimiento.md` §2.1 y §5.2. |
| **F1-D32** | **Los cargos de un mes que todavía no ha llegado.** El mapa los genera «hasta el mes del `now`»; el estudio (T4) dice que el backend calcula los de cualquier mes. | Lo que devuelve `reparto_del_mes` para un mes posterior al de `now`. | Anotada. Se aplica el mapa: hasta el mes del `now` (§3 y §4.4). Ver `docs/uml/F1/backend.md` §7. |

> **Las dudas del estudio** están en `docs/diseno/F1/estudio.md` §10. Las **siete dudas
> nuevas de este UML** (`F1-D26` a `F1-D32`) están en `docs/diseno/F1/estudio.md` §10.2,
> con su número: esa es la lista de dudas de la fase. Aquí solo están las que **tocan
> este documento** (la entrada del importe, **F1-D30**, es del contrato: está en
> `docs/uml/F1/backend.md` §3.3 y §7).

---

## 7. El índice de los diagramas de este documento

| # | Diagrama | Tipo | Para qué |
|---|---|---|---|
| 1 | Las clases de F1 | Clases | Qué hay en F1 y cómo se relaciona |
| 2 | De dónde sale cada cifra | Flujo | La cadena que va del libro a la pantalla |

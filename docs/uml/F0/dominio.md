# UML · F0 · El dominio completo

Estado: para revisión de M4 y aprobación de Gabriel.
Fecha: 25 de diciembre de 2026.
Complemento de `docs/mapa/dominio.md` (el texto) y `docs/mapa/arquitectura.md` (los crates).

Los diagramas son **Mermaid** (`classDiagram`, `erDiagram`, `flowchart`): son texto, se
revisan en el diff y se dibujan en GitHub, en la vista previa de Markdown, sin ninguna
herramienta. Cada diagrama lleva su **leyenda** y sus **fases** marcadas.

---

## 1. Las entidades y sus relaciones (diagrama de clases)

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
        +works : bool?
        +monthlyIncomeCents : i64?
    }

    class Demotion {
        <<valor F4>>
        +to : enum
        +effectiveAt : Date
    }

    class PersonaVirtual {
        <<F1>>
        +personId : UUID
        +name : String
    }

    class CuentaReal {
        <<F4>>
        +personId : UUID
        +signingPublicKey : PublicKey
        +encryptionPublicKey : PublicKey
        +passwordHash : bytes
        +recoveryFile : bytes
        +personCode : String
        +trustedContact : PersonId?
        +age : u16
    }

    class Vinculo {
        <<F4>>
        +houseId : UUID
        +personId : UUID
        +signingPublicKey : PublicKey
        +encryptionPublicKey : PublicKey
    }

    class Dispositivo {
        <<F1 el id, F4 la entidad>>
        +deviceId : UUID
        +personId : UUID
        +lastSeenAt : Date
    }

    class Invitacion {
        <<F4>>
        +inviteId : UUID
        +role : enum
        +expiresAt : Date
        +revokedAt : Date?
        +uses : u32
        +maxUses : u32
        +createdAt : Date
    }

    class Entrega {
        <<derivado F4>>
        +eventId : UUID
        +tusDispositivos : bool
        +laCasa : bool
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
        +seasons : Vec~Temporada~
        +pendingNameCorrection : NameCorrection?
        +suggestedAmountCents : i64?
    }

    class Allocation {
        <<valor F1>>
        +personId : UUID
        +weight : i64
    }

    class Responsable {
        <<valor F1>>
        +personId : UUID
        +name : String?
        +status : enum
    }

    class Reparto {
        <<F1>>
        +modo : enum
        +participantes : Vec~PersonId~
        +porcentajes : Vec~Porcentaje~
        +pesos : Vec~Peso~
    }

    class Temporada {
        <<F6>>
        +fromMonth : u8
        +toMonth : u8
        +amountCents : i64
        +estimateMinCents : i64?
        +estimateMaxCents : i64?
    }

    class Cargo {
        <<F1>>
        +chargeId : String
        +expenseId : UUID?
        +period : Period
        +name : String
        +category : enum
        +amountCents : i64
        +plannedAmountCents : i64?
        +postponedTo : Period?
        +status : enum
        +shares : Vec~Parte~
        +paymentId : UUID?
        +paymentStatus : enum?
    }

    class Parte {
        <<F1>>
        +personId : UUID
        +weight : i64
        +amountCents : i64
        +status : enum
    }

    class Pago {
        <<F2>>
        +paymentId : UUID
        +expenseId : UUID?
        +isPurchase : bool
        +paidAt : Date
        +note : String?
        +status : enum
        +amountCents : i64
        +plannedCents : i64
        +differenceCents : i64
        +payers : Vec~Pagador~
        +charges : Vec~ChargeId~
        +createdById : PersonId
        +createdAt : Date
        +decidedById : PersonId?
        +decidedAt : Date?
        +reserveId : UUID?
    }

    class Pagador {
        <<valor F2>>
        +personId : UUID?
        +amountCents : i64
        +paidBy : UUID?
    }

    class Aportacion {
        <<F2>>
        +contributionId : UUID
        +personId : UUID
        +amountCents : i64
        +note : String?
        +status : enum
        +createdById : PersonId
        +createdAt : Date
        +decidedById : PersonId?
        +decidedAt : Date?
        +period : Period?
        +paidBy : UUID?
    }

    class Bote {
        <<derivado F2>>
        +potCents : i64
        +potReservedCents : i64
        +potFreeCents : i64
    }

    class Saldo {
        <<derivado F2>>
        +chargedCents : i64
        +contributedCents : i64
        +paidOutOfPocketCents : i64
        +refundedCents : i64
        +pendingCents : i64
        +balanceCents : i64
    }

    class Cuota {
        <<derivado F3>>
        +plannedCents : i64
        +paidCents : i64
        +creditCents : i64
        +dueCents : i64
    }

    class Devolucion {
        <<F3>>
        +refundId : UUID
        +personId : UUID
        +amountCents : i64
        +note : String?
        +createdById : PersonId
        +createdAt : Date
    }

    class Reserva {
        <<F3>>
        +reserveId : UUID
        +expenseId : UUID?
        +name : String?
        +targetCents : i64?
        +reservedCents : i64
        +toReplenishCents : i64
        +missingCents : i64
        +movements : Vec~MovimientoReserva~
    }

    class MovimientoReserva {
        <<valor F3>>
        +movementId : UUID
        +tipo : enum
        +amountCents : i64
        +note : String?
    }

    class Contacto {
        <<F5>>
        +contactId : UUID
        +name : String
        +createdAt : Date
    }

    class Deuda {
        <<F5>>
        +debtId : UUID
        +direction : enum
        +counterparty : Counterparty
        +amountCents : i64
        +repaidCents : i64
        +remainingCents : i64
        +note : String?
        +status : enum
        +createdById : PersonId
        +createdAt : Date
        +decidedAt : Date?
        +origin : Origin?
        +repayments : Vec~DevolucionDeuda~
    }

    class Counterparty {
        <<valor F5>>
        +kind : enum
        +id : UUID
        +name : String
        +username : String?
    }

    class Origin {
        <<valor F5>>
        +kind : enum
        +houseId : UUID
        +houseName : String
    }

    class DevolucionDeuda {
        <<F5>>
        +repaymentId : UUID
        +amountCents : i64
        +paidAt : Date
        +note : String?
        +status : enum
        +createdById : PersonId
    }

    class ResumenPersonal {
        <<derivado F5>>
        +owedToMeCents : i64
        +iOweCents : i64
        +netCents : i64
    }

    class PlanDePagos {
        <<F6>>
        +planId : UUID
        +personId : UUID
        +totalCents : i64
        +paidCents : i64
        +status : enum
        +createdAt : Date
        +createdById : PersonId
        +installments : Vec~Plazo~
    }

    class Plazo {
        <<valor F6>>
        +position : u32
        +amountCents : i64
        +dueOn : Date
        +paidCents : i64
        +status : enum
    }

    class CorreccionDeNombre {
        <<F6>>
        +correctionId : UUID
        +target : enum
        +expenseId : UUID?
        +chargeId : String?
        +oldName : String
        +newName : String
        +chargesCount : i64
        +status : enum
        +requestedById : PersonId
        +decidedById : PersonId?
        +createdAt : Date
        +decidedAt : Date?
    }

    class Ticket {
        <<valor F8>>
        +ticketId : UUID
        +shop : String
        +date : Date
        +totalCents : i64
        +items : Vec~Producto~
    }

    class Producto {
        <<valor F8>>
        +name : String
        +amountCents : i64
        +target : enum
    }

    class NombreAcortado {
        <<F8>>
        +key : String
        +name : String
        +lastHouseId : UUID?
    }

    class AjustesVisuales {
        <<F9>>
        +titles : enum
        +amounts : enum
        +text : enum
        +contrast : bool
        +lessMotion : bool
    }

    Casa "1" o-- "*" Miembro : contiene
    Miembro "*" --> "1" PersonaVirtual : es
    PersonaVirtual "1" --> "0..1" CuentaReal : tiene la cuenta, mismo personId
    Casa "1" o-- "*" Vinculo : registra
    Vinculo "*" --> "1" PersonaVirtual : de
    Dispositivo "*" --> "1" PersonaVirtual : de
    Casa "1" o-- "*" Invitacion : ofrece
    Entrega ..> Dispositivo : se deriva de
    Casa "1" o-- "*" Gasto : registra
    Gasto "1" *-- "1" Reparto : reparte
    Gasto "1" *-- "*" Allocation : reparte por pesos
    Gasto "1" *-- "*" Responsable : responde
    Gasto "1" o-- "*" Temporada : tiene
    Gasto "1" --> "*" Cargo : genera
    Cargo "1" *-- "*" Parte : reparte
    Pago "1" --> "*" Cargo : cubre
    Aportacion "*" --> "1" PersonaVirtual : de
    Bote ..> Aportacion : se deriva de
    Bote ..> Pago : se deriva de
    Bote ..> Devolucion : se deriva de
    Bote ..> Reserva : se deriva de
    Saldo ..> Cargo : se deriva de
    Saldo ..> Aportacion : se deriva de
    Saldo ..> Pago : se deriva de
    Saldo ..> Devolucion : se deriva de
    Cuota ..> Cargo : se deriva de
    Cuota ..> Saldo : se deriva de
    Reserva "1" *-- "*" MovimientoReserva : mueve
    Reserva "*" --> "0..1" Gasto : para
    Devolucion "*" --> "1" PersonaVirtual : recibe
    Deuda "1" --> "0..1" Contacto : con
    Deuda "1" --> "0..1" PersonaVirtual : con
    Deuda "1" *-- "*" DevolucionDeuda : se devuelve con
    ResumenPersonal ..> Deuda : se deriva de
    PlanDePagos "1" *-- "*" Plazo : reparte
    PlanDePagos "*" --> "1" Miembro : de
    CorreccionDeNombre "*" --> "0..1" Gasto : corrige
    CorreccionDeNombre "*" --> "0..1" Cargo : corrige
    Cargo "1" o-- "0..1" Ticket : guarda
    NombreAcortado "*" --> "0..1" Casa : última casa
    AjustesVisuales "*" --> "1" PersonaVirtual : de

    note for Casa "ownOnly: solo si entra D8 (igual que el reparto por ingresos)"
    note for CuentaReal "age: la recibe crear_cuenta y la valida el backend"
```

### 1.1 La leyenda

| Marca | Qué significa |
|---|---|
| `<<F1>>` … `<<F9>>` | La **fase** en la que aparece la entidad. Después sigue ahí: no se borra. |
| `<<derivado Fn>>` | **No se guarda.** Se calcula a partir de otras entidades. |
| `<<valor Fn>>` | **No es una entidad**: es un campo de otra (el ticket va dentro de la compra). |
| `Casa`, `Miembro`, `Gasto`… | Una **entidad**: tiene un id estable y se guarda (en el registro de cambios). |
| `Cargo`, `Parte` | **No se guardan enteros**: se calculan del catálogo de gastos y del mes. El id del cargo es **determinista** (`<expenseId>:<YYYY-MM>`). La `Parte` se calcula con el método del resto mayor. **Pero su estado sí se guarda**, vía los cambios (se salta, se aplaza, se paga). |
| `PersonaVirtual` | La **identidad** (su `personId`); `Miembro` es esa identidad dentro de una casa. Desde F4, una persona puede ser miembro de varias casas (por eso `Miembro` es `*` → `1`). |
| `CuentaReal` | **No** es otra identidad: es la misma persona con claves y contraseña, y **no tiene id propio** (su id es el `personId`). |
| `Vinculo` | El suceso `person_linked` del libro de una casa: deja constancia de que esa persona ya tiene cuenta (sus claves públicas). **No tiene id propio**: lo que lo identifica es el par `(houseId, personId)`. |
| `Allocation`, `Responsable`, `Pagador`, `Counterparty`, `Origin`, `Demotion` | **Un campo de otra entidad**, no una entidad: son los elementos de un array o de una estructura dentro de la entidad que los contiene. |
| `MovimientoReserva`, `Plazo`, `Producto` | También son **campos** (`Reserva.movements`, `PlanDePagos.installments`, `Ticket.items`): no tienen id propio. |
| `Dispositivo` | Un aparato de una persona. En F1–F3 existe solo su `deviceId` (local, sin cuenta); desde F4 es una entidad con sus resúmenes y lo que le falta. |
| `ownOnly` (en `Casa`) | **Solo si entra D8**, igual que el reparto por ingresos: el mapa le guarda sitio, pero no está decidido. |
| `age` (en `CuentaReal`) | La **comprobación de edad**: la recibe `crear_cuenta` y la valida el backend (18 o más, o 16–17 con `emancipado`). |
| `createdById` / `decidedById` (en las entidades) | **Se derivan**: son el `author` del evento que creó la cosa o que la decidió (§4.13 del mapa del dominio). No se guardan aparte. |
| `1` / `*` | Cuántos hay de cada lado. `o` es «opcional». |
| `..>` | Una **dependencia de cálculo**: A necesita a B para existir, pero B no sabe de A. |

### 1.2 Las fases de cada entidad

| Entidad | Fase | Libro | Se guarda |
|---|---|---|---|
| Casa, Miembro, Persona virtual, Gasto, Reparto | F1 | `house:` | sí, como cambios |
| Cargo, Parte de cargo | F1 | `house:` | no: se calculan al plegar (su **estado** sí, vía cambios) |
| Mes / periodo | F1 | — | no: es un valor (`YYYY-MM`) |
| Rol / tesorería | F1 (el campo) / F4 (la regla) | `house:` | sí, como cambios de rol |
| Modo de excedente | F1 (el campo) / F3 (el efecto) | `house:` | sí (`member_surplus_changed`) |
| Pago, Aportación al bote | F2 | `house:` | sí |
| Compra | F2 | `house:` | no: es un cargo (`charge_created`) + un pago (`payment_created` con `isPurchase: true`) |
| Historial | F2 | `house:` | no: es el libro, leído al revés |
| Copia de seguridad | F2 | — | no: es un fichero del aparato |
| Bote, Saldo | F2 | — | derivados |
| No pagar (saltar), Aplazar, Devolución, Reserva | F3 | `house:` | sí |
| Cuota del mes | F3 | — | derivada |
| Cuenta real | F4 | **sin decidir**: `me:` o almacén del aparato (D-M) | sí |
| Vínculo | F4 | `house:` | sí (`person_linked`) |
| Dispositivo | F1 (el `deviceId`) / F4 (la entidad) | almacén del aparato | sí |
| Invitación con código | F4 | `house:` | sí |
| Entrega | F4 | — | derivada de los resúmenes |
| Contacto, Deuda, Devolución de deuda | F5 | `me:` / `pair:` | sí |
| Resumen de la cuenta personal | F5 | — | derivado |
| Plan de pagos, Temporada, Corrección de nombre | F6 | `house:` | sí |
| Precio sugerido | F2 (el dato) / F6 (el comando) | — | derivado de los pagos confirmados |
| Conexión por QR local | F7 | — | no: es un canal más; su estado es del aparato |
| Ticket | F8 | `house:` | no: es un campo de la compra (`ticket`) |
| Nombre acortado | F8 | `me:` | sí |
| Ajustes visuales | F9 (el uso; el **tipo** es de F1) | `me:` | sí |

**Lo que no es una entidad.** El **mes** (`YYYY-MM`) es un valor: entra como
parámetro en las consultas y no se guarda. La **conexión por QR en red local** (F7)
tampoco es una entidad: es un canal más, y su estado es del aparato. Las **deudas
que nacen en la casa** (F5) son una `Deuda` más, con `origin` apuntando a la casa.
Los **elementos de un array** (`Allocation`, `Responsable`, `Pagador`,
`MovimientoReserva`, `Plazo`, `Producto`) tampoco son entidades: son campos de su
entidad.

---

## 2. Los estados que se derivan (diagrama de flujo)

```mermaid
flowchart TD
    E["Eventos del libro<br/>(ordenados por lamport, author, id)"]
    E --> F1["fold_house<br/>→ HouseState"]
    E --> F2["fold_expenses<br/>→ ExpenseState"]
    F1 --> CH["charges_of<br/>(expenses, house, period)"]
    F2 --> CH
    CH --> RE["Reparto del mes<br/>por persona y por concepto"]
    F1 --> QU["fold_quota<br/>(F3)"]
    CH --> QU
    F2 --> BA["fold_balance<br/>(F2)"]
    EV2["Eventos de pagos,<br/>aportaciones y reservas"] --> BA
    BA --> SA["Saldos y caja del bote"]
    BA --> QU
    QU --> CU["Cuota del mes"]
    RE --> UI["La interfaz pinta<br/>lo que devuelve el backend"]
    SA --> UI
    CU --> UI
    BA --> UI

    style E fill:#E0F2EF,stroke:#0F766E
    style UI fill:#E0F2EF,stroke:#0F766E

```

### 2.1 Lo que el diagrama dice

- **El plegado es la única puerta de entrada** del estado. Todo lo demás son funciones
  puras sobre el resultado.
- **`charges_of` no lee eventos**: deriva del catálogo y del mes. Por eso el **mes es un
  parámetro** y no un reloj (regla 4 de §3.3 del mapa del dominio: el `now` también se
  inyecta).
- **El saldo no se guarda**: sale de `charges`, `payments`, `contributions` y `refunds`.
- **`fold_quota` (F3) usa el saldo** (`fold_balance`): el crédito sale de lo que la
  persona tenía a favor al acabar el mes anterior.
- **La interfaz solo está al final**: no calcula nada.

## 3. El registro de cambios (diagrama de secuencia)

```mermaid
sequenceDiagram
    autonumber
    participant I as Interfaz
    participant T as Comando Tauri
    participant C as cdc-domain + cdc-calc
    participant S as Store

    I->>T: crear_gasto({ house_id, gasto })
    T->>C: validar_gasto(datos)
    C-->>T: Ok(Evento sin firmar)
    T->>T: darle seq y lamport (y firmarlo, desde F4)
    T->>S: append_events(book, [evento])
    S-->>T: Ok (una transacción: todo o nada)
    T->>C: fold_house(eventos)
    C-->>T: HouseState
    T->>C: fold_expenses(eventos)
    C-->>T: ExpenseState
    T->>C: charges_of(expenses, house, periodo)
    C-->>T: Vec~Cargo~
    T-->>I: Gasto + RepartoDelMes
    I-->>I: pinta lo que vuelve (no calcula)

    Note over C: el reloj NUNCA se lee aquí:<br/>el periodo lo pasa quien llama

```

### 3.1 Las tres cosas que el diagrama fija

1. **Guardar es todo o nada**: los eventos se escriben en una transacción, y el `ack` va
   **después** (F4).
2. **El plegado ocurre en el backend**, antes de responder.
3. **El reloj no aparece**: el `periodo` entra por la interfaz. Es la regla que hace que la
   hora del dispositivo no pueda descuadrar las cuentas.

## 4. La compatibilidad entre versiones (diagrama de estados)

```mermaid
stateDiagram-v2
    direction LR
    [*] --> Conocido: El evento es de un tipo que esta versión entiende
    [*] --> Desconocido: El evento es de un tipo de una versión más nueva
    [*] --> CampoDesconocido: El evento es de un tipo conocido con un campo nuevo

    Conocido --> Conocido: Se pliega y cuenta
    Conocido --> Rechazado: No cumple la regla de su tipo
    Rechazado --> Conocido: Se actualiza la app y se vuelve a plegar

    Desconocido --> Guardado: Se guarda tal cual, no cuenta
    CampoDesconocido --> Conocido: Se ignora el campo; el evento cuenta igual
    Guardado --> Conocido: Se actualiza la app y se vuelve a plegar

    state "Lo que no es un evento de libro" as MAQ {
        [*] --> LibroDesconocido: Un libro de un tipo que esta versión no conoce
        LibroDesconocido --> SinPlegar: Se guarda sin plegar; al actualizar, aparece
        SinPlegar --> Conocido: Se actualiza la app y se vuelve a plegar

        [*] --> MensajeDesconocido: Un mensaje del buzón que no se entiende
        MensajeDesconocido --> Confirmado: Se guarda tal cual y se confirma
        Confirmado --> Conocido: Al actualizar se vuelve a leer
    }

    note right of Rechazado
        NO se borra nunca.
        Se apunta con su code,
        para depurar.
    end note

    note right of Guardado
        Si es crítico (dinero,
        miembros o permisos),
        el libro queda marcado
        con book_requires y la
        versión vieja pide
        actualizar la app.
    end note

    note right of MAQ
        Lo que no se entiende no
        se pierde: se guarda y se
        relee al actualizar.
    end note
```

### 4.1 Las dos reglas del diagrama

| Regla | Qué significa |
|---|---|
| **Un evento que no vale no cuenta** | Se queda en el libro, se apunta con su `code`. No se borra nunca. |
| **Un evento que no se entiende no se pierde** | Se guarda tal cual. Al actualizar la app, se vuelve a plegar y cuenta. |

**Los cuatro casos del §8.1 del mapa del dominio** están los cuatro en el diagrama:
un **campo** desconocido (se ignora), un **tipo de evento** desconocido (se guarda y
no cuenta), un **libro de un tipo** desconocido (se guarda sin plegar) y un **mensaje
del buzón** que no se entiende (se guarda tal cual y se confirma).

## 5. Las fases y el modelo (diagrama de componentes del backend)

```mermaid
flowchart LR
    subgraph APP["crates/cdc-tapi + cdc-app — Tauri + React"]
        UI["Interfaz React<br/>solo presenta y llama"]
        CMD["Comandos de Tauri<br/>Result&lt;T, ErrorDeDominio&gt;"]
    end

    subgraph SYNC["crates/cdc-sync — F4"]
        CHAN["Canal directo (WebRTC)"]
        BUZ["Buzón de popdata"]
        RES["Resúmenes"]
    end

    subgraph CRYPTO["crates/cdc-crypto — F4"]
        KEYS["Ed25519 · X25519<br/>XChaCha20-Poly1305<br/>HKDF · PBKDF2"]
    end

    subgraph STORE["crates/cdc-store"]
        TRAIT["trait Store"]
        SQL["SQLite + WAL"]
        MIG["Migraciones<br/>una por versión"]
    end

    subgraph FIXES["crates/cdc-fixtures — solo datos"]
        FROZEN["Almacenes congelados<br/>de cada versión publicada"]
    end

    subgraph CORE["crates/cdc-domain — puro, sin E/S, sin reloj, sin red"]
        DOMAIN["money · period · split · ids"]
        EVENT["event · book (los libros)"]
        MODULES["house · expense · charge<br/>payment · contribution · balance<br/>quota · reserve · contact · debt · plan"]
        ERR["error (los code)"]
    end

    subgraph CALC["crates/cdc-calc — el plegado"]
        FOLD["fold_house · fold_expenses · fold_payments"]
        CHARGES["charges_of (id determinista)"]
        BALANCE["fold_balance · fold_quota"]
    end

    UI -->|"invoke"| CMD
    CMD -->|"llama"| CORE
    CMD -->|"llama"| CALC
    CMD -->|"lee y escribe"| TRAIT
    SQL -.->|"implementa"| TRAIT
    SQL --> MIG
    FROZEN -.->|"datos"| SQL
    CALC -->|"usa"| CORE
    STORE -.->|"usa los tipos"| CORE
    STORE -.->|"cifra con"| CRYPTO
    SYNC -.->|"usa"| STORE
    SYNC -.->|"cifra con"| CRYPTO
    SYNC -.->|"reenvía eventos"| CORE

    style CORE fill:#E0F2EF,stroke:#0F766E
    style CALC fill:#E0F2EF,stroke:#0F766E
    style UI fill:#FBEFDF,stroke:#B45309
    style SYNC fill:#EEF1EF,stroke:#8A9792
    style CRYPTO fill:#EEF1EF,stroke:#8A9792

```

**Este diagrama y el de `docs/uml/F0/backend.md` §1 son el mismo grafo**, escrito con
más detalle: las flechas van **del que depende al del que depende de**. Los
almacenes congelados están en su **propio crate** (`cdc-fixtures`, solo datos), no
dentro de `cdc-store`. El `trait Store` **lo implementa** SQLite, no al revés.

### 5.1 La leyenda

| Color | Qué es |
|---|---|
| Verde azulado | El **dominio** (`cdc-domain`) y el **cálculo** (`cdc-calc`): puros, sin E/S, sin reloj, sin red. Es lo que se prueba más. |
| Naranja | La **interfaz** (`cdc-tapi` + `cdc-app`): solo presenta y llama. No calcula. |
| Gris | Lo que **todavía no existe**: `cdc-sync` entra en F4 (el crate se crea vacío en F1 para que el workspace no cambie). |

### 5.2 Las reglas del diagrama

1. **Las dependencias van en un solo sentido**: `cdc-tapi → cdc-sync → cdc-store → cdc-domain`, y `cdc-domain` no
   depende de nadie. Ninguna flecha vuelve hacia `cdc-domain`.
2. **`cdc-domain` no lee el reloj**: todo lo que depende del exterior (el reloj, el almacén, un
   generador de ids) **se le inyecta**.
3. **La interfaz no toca `cdc-store` ni `cdc-domain`**: habla con los comandos, y nada más.
4. **`cdc-sync` habla con `cdc-domain`**, no al revés: la sincronización **reenvía eventos**; no sabe
   nada de cuentas.

## 6. Los puntos de extensión para F4

```mermaid
flowchart LR
    subgraph F1["F1 — lo que ya existe"]
        A1["Event.author = personId local"]
        A2["Event.device = deviceId local"]
        A3["Event.sig = vacío"]
        A4["Event.book = solo house:"]
        A5["Store: un libro por registro"]
        A6["Miembro.role se guarda, nadie lo lee"]
        A7["Miembro.isTreasurer = false"]
        A8["Miembro.participates"]
        A9["El reloj: el del aparato"]
        A10["El period: opcional"]
        A11["book_requires: el motor lo reconoce"]
        A12["El registro de kind"]
        A13["Los ids quemados: en el almacén"]
        A14["El almacén: trait Store"]
        A15["CORE_PROTOCOL = 1"]
    end

    subgraph F4["F4 — lo que entra"]
        B1["Event.author = personId real"]
        B2["Event.device = deviceId real"]
        B3["Event.sig = firma Ed25519"]
        B4["Event.book = house: me: pair:"]
        B5["Store: un evento por fila"]
        B6["Miembro.role se aplica"]
        B7["book_requires se emite"]
        B8["El reloj con el desfase del servidor"]
        B9["Miembro.isTreasurer = permiso"]
        B10["Miembro.participates: sigue decidiendo"]
        B11["El period: el patrón de los meses"]
        B12["El registro de kind: decide qué es nuevo"]
        B13["Los ids quemados: al libro de la casa"]
        B14["El almacén: la misma interfaz + sincronización"]
        B15["CORE_PROTOCOL sube con cada kind o libro"]
    end

    A1 -.->|"cambia el valor"| B1
    A2 -.->|"cambia el valor"| B2
    A3 -.->|"se rellena"| B3
    A4 -.->|"más variantes"| B4
    A5 -.->|"migración"| B5
    A6 -.->|"se aplica"| B6
    A11 -.-> B7
    A9 -.-> B8
    A7 -.-> B9
    A8 -.-> B10
    A10 -.-> B11
    A12 -.-> B12
    A13 -.-> B13
    A14 -.-> B14
    A15 -.-> B15

    style F1 fill:#E0F2EF,stroke:#0F766E
    style F4 fill:#FBEFDF,stroke:#B45309

```

### 6.1 Lo que esta tabla obliga

| Punto | Regla |
|---|---|
| `author`, `device` | Los **tipos** ya son los definitivos en F1 (`PersonId`, `DeviceId`). Solo cambia el **valor** cuando hay cuentas. |
| `sig` | El campo **existe** en F1 (con el tipo de la firma), aunque va vacío. La forma del evento no cambia en F4. |
| `book` | Es una **cadena opaca** con un prefijo, no un enum cerrado: `house:`, `me:`, `pair:`. El prefijo `plan:` está **reservado y sin usar** (A-7). |
| La rejilla de eventos | Cambia en F4, pero **la migración está prevista** desde el diseño del esquema. |
| `role` | El campo **existe** en F1 con su valor por defecto, para que F4 no tenga que reescribir la historia. |
| `book_requires` | Es un **evento más** (`kind`), no un cambio del formato. Va fuera del `REGISTRY` de sucesos: lo reconoce el motor de libros. |
| `isTreasurer` | El campo **existe** en F1 con su valor por defecto (`false`); en F4 pasa a ser un permiso real. |
| `participates` | El campo existe desde F1 y lo cambia `cambiar_participacion` (F1); en F4 sigue decidiendo quién entra en el reparto. |
| El reloj | En F1–F3 no hay módulo `clock`: el `now` lo inyecta el comando (el reloj del aparato). En F4 nace el módulo `clock`, con la implementación del servidor con desfase. **El dominio no cambia.** |
| El `period` | Los eventos que lo necesitan lo llevan **opcional**: es el patrón para que ningún mes dependa de la hora. |
| El registro de `kind` | La tabla de `kind` que conoce esta versión, por **tipo de libro**: es lo que decide si lo que llega es «de una versión más nueva». |
| Los ids quemados | Viven en el **almacén local** en F1–F3; en F4 se **migran** al libro de la casa, para que todos los dispositivos coincidan. |
| El almacén | Un `trait Store` con dos implementaciones (`SqliteStore` y `MemoryStore`); en F4 la misma interfaz, con la sincronización por encima. |
| `CORE_PROTOCOL` | Empieza en **1**, con su tabla de subidas; sube con cada `kind` o libro nuevo. |

Los **quince** puntos y su tabla completa están en `docs/mapa/arquitectura.md` §4:
este diagrama es la **misma lista**, dibujada.

## 7. La máquina de estados de un gasto

```mermaid
stateDiagram-v2
    direction LR
    [*] --> Creado: expense_created
    Creado --> Creado: expense_updated (nombre, importe, frecuencia)
    Creado --> Creado: responsibility_changed (un responsable acepta o rechaza)
    Creado --> Inactivo: expense_updated con active = false (dejar de prever)
    Inactivo --> Creado: expense_updated con active = true (vuelve a prever)
    Creado --> Borrado: expense_deleted
    Inactivo --> Borrado: expense_deleted

    note right of Inactivo
        Sigue en el catálogo,
        pero ya no se prevé.
    end note

    note right of Borrado
        Sale del catálogo. El libro
        guarda la historia: sus
        eventos y sus pagos.
    end note

    note right of Creado
        Cambiar el catálogo de gastos
        es de los admin y los editor
        (forbidden). No es un estado:
        es un rechazo del plegado.
    end note

```

**Dejar de prever y borrar son dos cosas.** «Dejar el gasto» es un
`expense_updated` con `active: false`: el gasto sigue en el catálogo y no vuelve
a prever cargos (es lo que hace la interfaz del legado). `expense_deleted` lo
**saca del catálogo** (es `expenses.remove`, que la interfaz del legado no
llama). En los dos casos el **libro guarda la historia**: los eventos y los
pagos no se borran nunca.

**Los responsables no son un estado del gasto, sino del reparto.** El gasto se
crea con sus responsables en `pending` (`expense_created`), y cada uno acepta o
rechaza con `responsibility_changed` (F4): **hasta que aceptan ya cuentan**, y
quien rechaza **sale del reparto**. Por eso esa transición va de `Creado` a
`Creado`, y no a otro estado.

Lo que el port tiene que decidir es qué pasa con los **cargos ya pagados** de un
gasto que se deja o se borra: en el legado desaparecen del estado (un gasto
desactivado no da ningún cargo), y el roadmap de F3 dice que lo pagado no se
mueve. Es la duda **D-V** de `docs/mapa/dominio.md`.

## 8. La máquina de estados de un pago y de una aportación (F2)

```mermaid
stateDiagram-v2
    direction LR
    state "Pago" as P {
        [*] --> Pendiente: payment_created
        Pendiente --> Confirmado: payment_confirmed
        Pendiente --> Rechazado: payment_rejected
        Pendiente --> Borrado: payment_deleted
    }

    state "Aportación" as A {
        [*] --> Pendiente: contribution_created
        Pendiente --> Confirmada: contribution_confirmed
        Pendiente --> Rechazada: contribution_rejected
        Pendiente --> Borrada: contribution_deleted
    }

```

**Por qué el estado «pendiente»**: sin cuentas (F1-F3), **quien usa el dispositivo confirma**
(la decisión del roadmap para F2). Con cuentas (F4), lo confirma el tesorero.

## 9. La máquina de estados de una deuda (F5)

```mermaid
stateDiagram-v2
    direction LR
    [*] --> Pendiente: debt_created (la apunta una de las dos partes)
    Pendiente --> Abierta: debt_accepted (la acepta la otra)
    Pendiente --> Rechazada: debt_rejected (la otra)
    Pendiente --> Borrada: debt_deleted (quien la creó)
    Abierta --> Saldada: las devoluciones confirmadas cubren el importe
    Abierta --> Abierta: repayment_created → repayment_confirmed
    Abierta --> Abierta: repayment_created → repayment_rejected (la otra parte la rechaza)
    Abierta --> Borrada: debt_deleted (con un contacto y sin devoluciones)
    Rechazada --> [*]
    Saldada --> [*]

```

**Regla**: una deuda **abierta** no se borra (`cannot_delete_debt`): se **salda** con
devoluciones, y «saldada» es un estado **derivado** (no hay un `kind` para saldar). Solo
se borra una deuda **sin decidir** —o una con un **contacto** que no tenga devoluciones—
y solo quien la creó. Con un **contacto** (libro `me:`) la deuda nace **abierta**, sin
paso por «pendiente». Las que **nacen en la casa** no se borran nunca. El saldo pendiente
de una persona **no puede** salir de la casa (criterio de aceptación de F2).

**Una devolución se puede rechazar.** `repayment_created` la registra quien cobra
(cuenta de inmediato) o quien debe (queda pendiente); la otra parte la confirma
(`repayment_confirmed`) o **la rechaza** (`repayment_rejected`). Rechazada, la deuda
sigue abierta y sin saldar: por eso esa transición va de `Abierta` a `Abierta`.

## 10. El diagrama de despliegue

```mermaid
flowchart TB
    subgraph DISP["El dispositivo (Android, Windows o Linux)"]
        subgraph PROC["El proceso de la app"]
            R["Interfaz React"]
            TA["Comandos de Tauri"]
            CORE["cdc-domain + cdc-calc"]
            STORE["store (SQLite)"]
        end
        FS[("El archivo del almacén<br/>en el directorio de datos de la app")]
    end

    subgraph OTRO["Un segundo dispositivo de la misma casa (F4)"]
        R2["Interfaz"]
        CORE2["cdc-domain + cdc-calc"]
    end

    subgraph POP["El servidor de popdata (F4)"]
        BZ["Buzón cifrado"]
        SE["Señalización WebRTC"]
    end

    R --> TA --> CORE
    TA --> STORE --> FS
    CORE2 -.->|"WebRTC, directo"| SE
    CORE2 -.->|"por el buzón, cifrado"| BZ
    CORE -.->|"por el buzón, cifrado"| BZ

    style PROC fill:#E0F2EF,stroke:#0F766E
    style POP fill:#EEF1EF,stroke:#8A9792
    style OTRO fill:#FBEFDF,stroke:#B45309

```

### 10.1 Las tres cosas que fija

1. **En F1 a F3 no sale nada del dispositivo**: no hay flecha hacia fuera. Es el criterio de
   aceptación de F1 («La app no hace ninguna petición de red»).
2. **El servidor de popdata solo ve bytes cifrados**: no sabe de casas, de gastos ni de
   nombres.
3. **El canal directo va de par a par**: los datos no salen de la red local.

## 11. Los errores del dominio

```mermaid
classDiagram
    direction TB
    class ErrorDeDominio {
        +code : String
        +message : String
        +campos : Option~Vec~DetalleDeCampo~~
    }

    class DetalleDeCampo {
        +campo : String
        +mensaje : String
    }

    class Rejected {
        +eventId : UUID
        +code : String
        +kind : String
    }

    ErrorDeDominio "1" *-- "0..*" DetalleDeCampo : señala
    note for Rejected "Un evento que no vale NO cuenta, pero NO se borra:<br/>se apunta con su code, para depurar."

```

**La regla de los errores**:

| Error | Quién lo produce | Qué hace la interfaz |
|---|---|---|
| `ErrorDeDominio` | El **comando** (la escritura) | Enseña el `message` tal cual, y cada `mensaje` en su `campo` |
| `Rejected` | El **plegado** (la lectura) | No lo ve: el backend lo guarda para depurar |

El `code` es **estable** y se hereda del legado: la tabla completa está en
`docs/mapa/dominio.md`, §9, y **la fuente única** de qué error devuelve qué
comando es `docs/mapa/arquitectura.md`, §3.3. **Este diagrama no repite la
lista** (para que no se desincronice): la enlaza. **La interfaz no inventa
errores**: si necesita un texto que el backend no da, es que falta un `code` en
el backend.

## 12. Las fases y los módulos del `cdc-domain`

> `crypto` **no** está en este diagrama: es un crate aparte (`cdc-crypto`), porque lo
> usan también el almacén y la sincronización, y porque el dominio **no** debe saber de
> claves.

```mermaid
flowchart LR
    subgraph F1["F1"]
        M1["money"]
        M2["period"]
        M3["split"]
        M4["ids"]
        M5["event"]
        M5b["book"]
        M6["house"]
        M7["expense"]
        M8["charge"]
        M9["error"]
    end
    subgraph F2["F2"]
        M10["payment"]
        M11["contribution"]
        M12["balance"]
    end
    subgraph F3["F3"]
        M13["quota"]
        M14["reserve"]
        M15["refund"]
    end
    subgraph F4["F4"]
        M16["account"]
        M17["invite"]
        M18["clock"]
    end
    subgraph F5["F5"]
        M19["contact"]
        M20["debt"]
    end
    subgraph F6["F6"]
        M21["plan"]
        M22["season"]
        M23["name_correction"]
    end
    subgraph F8["F8"]
        M24["ticket"]
    end
    subgraph F9["F9"]
        M25["settings"]
    end

    M3 -.-> M1
    M5 -.-> M4
    M5b -.-> M5
    M6 -.-> M5b
    M6 -.-> M1
    M6 -.-> M2
    M7 -.-> M5b
    M7 -.-> M1
    M7 -.-> M2
    M8 -.-> M6
    M8 -.-> M7
    M8 -.-> M2
    M8 -.-> M3
    M8 -.-> M1
    M10 -.-> M6
    M10 -.-> M8
    M11 -.-> M6
    M12 -.-> M6
    M12 -.-> M8
    M12 -.-> M10
    M12 -.-> M11
    M13 -.-> M12
    M14 -.-> M12
    M15 -.-> M12
    M16 -.-> M5
    M16 -.-> M5b
    M17 -.-> M6
    M19 -.-> M5b
    M20 -.-> M5b
    M21 -.-> M13
    M21 -.-> M11
    M22 -.-> M7
    M22 -.-> M2
    M23 -.-> M7
    M23 -.-> M8
    M24 -.-> M8
    M24 -.-> M5b

    style F1 fill:#E0F2EF,stroke:#0F766E
    style F2 fill:#E4ECFB,stroke:#1D4ED8
    style F3 fill:#FBEFDF,stroke:#B45309
    style F4 fill:#E3F4E8,stroke:#15803D
    style F5 fill:#F3E8FF,stroke:#7E22CE
    style F6 fill:#FBE5E5,stroke:#B91C1C
    style F8 fill:#E0E7FF,stroke:#4338CA
    style F9 fill:#FDE68A,stroke:#B45309

```

**La regla**: un módulo **nunca** depende de uno de una fase posterior, y uno de una fase
posterior **nunca** cambia lo que hace uno anterior. Solo se **añaden** módulos.

**Las flechas punteadas** van de quien usa a lo que usa, y son **todas** las
dependencias entre módulos que declara `docs/mapa/arquitectura.md` §2.2 (la columna
«Depende de»): las de F1, `split` usa `money`; `event` usa `ids`; `book` usa `event`;
`house` usa `book`, `money` y `period`; `expense` usa `book`, `money` y `period`;
`charge` usa `house`, `expense`, `period`, `split` y `money`; y las de las fases
posteriores: `payment` usa `house` y `charge`; `contribution` usa `house`;
`balance` usa `house`, `charge`, `payment` y `contribution`; `quota` usa `balance`;
`reserve` y `refund` usan `balance`; `account` usa `event` y `book`; `contact` y
`debt` usan `book`; `invite` usa `house`; `plan` usa `quota` y `contribution`;
`season` usa `expense` y `period`; `name_correction` usa `expense` y `charge`;
`ticket` usa `charge` y `book`. Son **37 flechas**: las **37** de la columna
«Depende de», una por una.

**El módulo `error` no lleva flecha.** El mapa dice que sus `code` **los usan
todos**, pero **nadie lo usa a él**: dibujarlo con flechas hacia él obligaría a
elegir **qué** módulos se dibujan, y esa elección sería arbitraria (y los dos
diagramas de `cdc-domain` acabarían dibujando subconjuntos distintos). Por eso se
dice aquí, una sola vez, y los dos diagramas lo dicen igual:

> **`error` lo usan todos los módulos; `error` no depende de nadie.**

**F7 no añade ningún módulo**: es un canal más
de `cdc-sync`.

## 13. El índice de los diagramas

| # | Diagrama | Tipo | Para qué |
|---|---|---|---|
| 1 | Las entidades y sus relaciones | Clases | Qué hay y cómo se relacionan |
| 2 | Los estados que se derivan | Flujo | De dónde sale cada cifra |
| 3 | El registro de cambios | Secuencia | Cómo se guarda un cambio |
| 4 | La compatibilidad entre versiones | Estados | Qué pasa con lo que no se entiende |
| 5 | Los componentes del backend | Componentes | Cómo está repartido el código |
| 6 | Los puntos de extensión para F4 | Flujo | Qué se deja preparado |
| 7 | La máquina de estados de un gasto | Estados | |
| 8 | La máquina de estados de un pago y una aportación | Estados | |
| 9 | La máquina de estados de una deuda | Estados | |
| 10 | El despliegue | Despliegue | Dónde vive cada cosa |
| 11 | Los errores del dominio | Clases | Los `code` |
| 12 | Las fases y los módulos | Flujo | Qué entra en cada fase |

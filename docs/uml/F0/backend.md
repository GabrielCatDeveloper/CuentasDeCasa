# UML · F0 · El backend: componentes, módulos y contratos

Estado: para revisión de M4 y aprobación de Gabriel.
Fecha: 25 de diciembre de 2026.
Complemento de `docs/uml/F0/dominio.md` (las entidades) y `docs/mapa/arquitectura.md` (el texto).

Los diagramas son **Mermaid**, como en el documento del dominio: texto, revisable en el diff y
dibujable en GitHub sin herramientas.

---

## 1. El workspace de Cargo

```mermaid
flowchart TB
    WS["cuentasdecasa (workspace)"]

    subgraph CRATES["crates/"]
        CORE["cdc-domain<br/>dominio puro"]
        CALC["cdc-calc<br/>plegar libros -> estado"]
        CRYPTO["cdc-crypto<br/>firmas, sellados, HKDF"]
        STORE["cdc-store<br/>el almacén"]
        SYNC["cdc-sync<br/>F4"]
        TAPI["cdc-tapi<br/>la capa de comandos"]
        APP["cdc-app<br/>la app de Tauri"]
        FIX["cdc-fixtures<br/>almacenes congelados"]
        UI["ui/<br/>la interfaz React"]
    end

    WS --> CORE
    WS --> CALC
    WS --> CRYPTO
    WS --> STORE
    WS --> SYNC
    WS --> TAPI
    WS --> APP
    WS --> FIX
    WS --> UI

    APP -->|"depende"| TAPI
    TAPI -->|"depende"| SYNC
    TAPI -->|"depende"| STORE
    TAPI -->|"depende"| CALC
    TAPI -->|"depende"| CRYPTO
    TAPI -->|"depende"| CORE
    SYNC -->|"depende"| STORE
    SYNC -->|"depende"| CRYPTO
    SYNC -->|"depende"| CORE
    CALC -->|"depende"| CORE
    STORE -->|"depende"| CRYPTO
    STORE -->|"depende"| CORE
    FIX -->|"depende"| STORE

    style CORE fill:#E0F2EF,stroke:#0F766E
    style APP fill:#FBEFDF,stroke:#B45309
    style TAPI fill:#FBEFDF,stroke:#B45309
    style SYNC fill:#EEF1EF,stroke:#8A9792
```

**La regla de dependencias**: `cdc-app → cdc-tapi → cdc-sync → cdc-store → cdc-domain`,
y `cdc-domain` no depende de nadie. `cdc-fixtures` solo contiene datos: **depende** de
`cdc-store` (de donde saca el tipo de los almacenes congelados) y **no** al revés.
`cdc-crypto` depende de `cdc-domain`, y `cdc-tapi` de **todos** (los usa a todos:
`docs/mapa/arquitectura.md` §2).

> **Las flechas van del que depende al del que depende de.** `FIX --> STORE` quiere
> decir «`cdc-fixtures` depende de `cdc-store`», como las otras.

**La interfaz (`ui/`) no es un crate**: no depende de ningún crate, y los crates no
dependen de ella. Habla con `cdc-tapi` por el `invoke` de Tauri, y nada más.

**Cómo se comprueba**: una prueba del CI (o `cargo-modules`) que falla si el grafo se invierte.
Es la regla que protege el «que cada fase solo crezca».

## 2. Los crates, con su contenido

```mermaid
flowchart LR
    subgraph CORE["crates/cdc-domain"]
        direction TB
        C1["money<br/>Cents(i64), parseo, formato"]
        C2["period<br/>Period, frecuencias, is_due"]
        C3["split<br/>el método del resto mayor"]
        C4["ids<br/>UUID v4, ids quemados"]
        C5["event<br/>Event, EventKind, orden, firma"]
        C6["book<br/>append, merge, versions, Rejected"]
        C7["house"]
        C8["expense"]
        C9["charge"]
        C10["error<br/>ErrorDeDominio"]
    end

    C3 --> C1
    C5 --> C4
    C6 --> C5
    C7 --> C6
    C7 --> C1
    C7 --> C2
    C8 --> C6
    C8 --> C1
    C8 --> C2
    C9 --> C7
    C9 --> C8
    C9 --> C2
    C9 --> C3
    C9 --> C1

    style CORE fill:#E0F2EF,stroke:#0F766E

```

**Cómo se lee el grafo**: cada flecha va **del módulo que depende al módulo del que
depende** (`A --> B` es «A depende de B»), el mismo sentido que en §1 (`APP --> STORE` es
«la app depende del almacén»). Las **catorce** flechas son las de la columna «Depende de»
de la tabla 2.1, una por una.

**El módulo `error` no lleva flecha.** El mapa dice que sus `code` **los usan
todos**, pero **nadie lo usa a él**: dibujarlo con flechas hacia él obligaría a
elegir **qué** módulos se dibujan, y esa elección sería arbitraria. Se dice aquí, una
sola vez, y los dos diagramas de `cdc-domain` lo dicen igual:

> **`error` lo usan todos los módulos; `error` no depende de nadie.**

### 2.1 El grafo interno de `cdc-domain`

| Módulo | Depende de | Por qué |
|---|---|---|
| `money` | — | No depende de nada. Los céntimos enteros. |
| `period` | — | El mes y las frecuencias. |
| `split` | `money` | Reparte un importe. |
| `ids` | — | Los ids y los quemados. |
| `event` | `ids` | La forma de un evento. |
| `book` | `event` | Los libros: `append`, `merge`, `versions` y los rechazos. El `fold()` **no** está aquí: está en `cdc-calc`. |
| `house` | `book`, `money`, `period` | La casa. |
| `expense` | `book`, `money`, `period` | Los gastos. |
| `charge` | `house`, `expense`, `period`, `split`, `money` | Los cargos del mes. |
| `error` | — | Los `code`. Lo usan todos, pero **nadie** lo usa a él. |

**Ninguna flecha vuelve hacia atrás**: un módulo de F1 **nunca** depende de uno de F2 o
posterior. Un módulo de F2 **nunca** cambia lo que hace uno de F1.

## 3. El `trait Store`

```mermaid
classDiagram
    direction TB
    class Store {
        <<trait>>
        +meta() Meta
        +set_meta(Meta)
        +list_books() Vec~BookInfo~
        +save_book_key(BookId, u32, bytes)
        +load_book_key(BookId, u32) Option~bytes~
        +load_events(BookId) Vec~Event~
        +append_events(BookId, Vec~Event~)
        +burned_ids() Vec~Uuid~
        +burn_ids(Vec~Uuid~)
        +set_up_to_date(bool)
        +up_to_date() Option~UpToDate~
        +apartar(BookId, Vec~Event~)
        +apartados() Vec~Apartado~
        +quitar_apartado(ApartadoId)
        +versions(BookId) Vec~Version~
    }

    class SqliteStore {
        -db : Pool
        +abrir(Path) Result~Self~
    }

    class MemoryStore {
        -datos : Mutex~HashMap~
    }

    class Meta {
        +person_id : Uuid
        +device_id : Uuid
        +clock_offset : Option~i64~
        +up_to_date : Option~UpToDate~
    }

    class BookInfo {
        +book_id : BookId
        +tipo : String
        +epoch : u32
    }

    class UpToDate {
        +hasta : Date
    }

    class Apartado {
        +apartado_id : UUID
        +book_id : BookId
        +eventos : Vec~Event~
        +apartado_at : Date
    }

    class Version {
        +author : PersonId
        +device_id : DeviceId
        +seq : u32
        +at : Date
    }

    Store <|.. SqliteStore : «implementa»
    Store <|.. MemoryStore : «implementa»
    SqliteStore ..> Meta : guarda

```

### 3.1 Las dos implementaciones y por qué dos

| Implementación | Dónde | Por qué |
|---|---|---|
| `SqliteStore` | La app de verdad (F1) | El almacén de producción (propuesta de **A-2**). |
| `MemoryStore` | Las pruebas de `cdc-store`, de `cdc-calc` y de los comandos | Las pruebas **no tocan disco**: son rápidas y deterministas. |

**Ni `cdc-domain` ni `cdc-calc` conocen el almacén**: el plegado es una función pura sobre
eventos, y el `trait Store` vive en `cdc-store` (lo usan `cdc-tapi` y `cdc-sync`). Por eso
las pruebas del dominio no necesitan base de datos.

### 3.2 `Meta`: lo que no es un evento

| Campo | Qué es | Fases |
|---|---|---|
| `person_id` | La persona de **este** dispositivo. | F1 (F4 es el real) |
| `device_id` | El aparato de **este** dispositivo. | F1 (F4 es el real) |
| `clock_offset` | El desfase con la hora del servidor. | F4 |
| `up_to_date` | La confirmación de «estoy al día» (§5.5 del mapa del dominio). | F4 |

**Por qué están en `meta` y no en un evento**: son del **dispositivo**, no de la casa. No se
sincronizan y no se pliegan.

**La versión del esquema no está en `meta`.** Es el `PRAGMA user_version` del propio
SQLite, que es lo que se lee y lo que se avanza en cada migración (§4): una **sola**
fuente, no dos. La constante de la app es `SCHEMA_VERSION` (`docs/mapa/arquitectura.md`
§2.4, módulo `schema`).

### 3.3 Lo que el almacén guarda además de los libros

| Qué | Para qué | Fases |
|---|---|---|
| Los **apartados** (`apartar` / `apartados` / `quitar_apartado`) | Lo que **no se entiende** o lo que se **descarta**: se guarda aparte, va en la **copia de seguridad**, se relee al actualizar y solo se borra a los 90 días (§8.4 del mapa del dominio). | F1 (la tabla) / F4 (lo que se aparta) |
| La **confirmación de «al día»** (`set_up_to_date` / `up_to_date`) | Dos lecturas separadas una hora (la del servidor): es del **dispositivo**, no de una casa (§5.5 del mapa del dominio). | F4 |
| Las **`versions`** por libro (`versions`) | El resumen por libro: el último `seq` de cada `(author, device)`, que es lo que manda `cdc-sync` (§4.9 del mapa del dominio). | F4 |
| El **tipo** del libro (`list_books` → `BookInfo`) | Para saber si un libro es `house:`, `me:` o `pair:` sin abrirlo. | F1 |

## 4. El almacén: el esquema y las migraciones

```mermaid
flowchart TB
    OPEN["abrir el almacén"]
    OPEN --> LEER{"¿PRAGMA user_version<br/>es mayor que la de la app?"}
    LEER -->|sí| RECHAZAR["Rechazar con un aviso<br/>Y NO ESCRIBIR NADA"]
    LEER -->|no| MIGRAR["Aplicar las migraciones<br/>que falten, EN ORDEN"]
    MIGRAR --> TX["Cada migración,<br/>en su propia transacción"]
    TX --> OK{"¿Ha ido bien?"}
    OK -->|no| ROLLBACK["No se cambia nada<br/>(el user_version no avanza)"]
    OK -->|sí| SIGUE["Siguiente migración"]
    SIGUE --> TX
    SIGUE --> LISTO["Abierto y migrado"]

    style RECHAZAR fill:#FBE5E5,stroke:#B91C1C
    style ROLLBACK fill:#FBE5E5,stroke:#B91C1C
    style LISTO fill:#E3F4E8,stroke:#15803D

```

### 4.1 Las tres reglas

1. **Un almacén más nuevo se rechaza sin escribir.** Nunca se degrada a la baja.
2. **Las migraciones van en orden**, una por versión del esquema.
3. **Si una migración falla, no se cambia nada**: el `user_version` no avanza y el almacén
   queda como estaba.

### 4.2 El esquema de la versión 1 (F1)

```mermaid
erDiagram
    META {
        uuid person_id
        uuid device_id
        int clock_offset
        int up_to_date
    }
    LIBROS {
        text book_id PK
        text tipo
        int epoch
        blob clave
    }
    EVENTOS {
        text book_id PK
        text eventos
        int lamport_max
    }
    IDS_QUEMADOS {
        uuid id PK
        text motivo
    }

    LIBROS ||--|| EVENTOS : "los eventos de"

```

**La versión del esquema no es una columna**: es el `PRAGMA user_version` del propio
SQLite (§4). `meta` guarda lo del **dispositivo**, que no se sincroniza.

| Tabla | Contenido | Nota |
|---|---|---|
| `meta` | Una fila: el `personId` y el `deviceId`, el desfase del reloj y el estado de «al día». | La **versión del esquema** no está aquí: es el `PRAGMA user_version`. |
| `libros` | Un registro por libro: su tipo, su clave cifrada y su **época**. | La clave se cifra con la clave del dispositivo. |
| `eventos` | **Un registro por libro** con todos sus eventos (el libro entero). | En F4 pasa a **un evento por fila** (con migración). |
| `ids_quemados` | Los ids que **no** se pueden volver a dar. | Se migra al libro en F4 (duda D-M del mapa del dominio). |

**Una tabla por libro, no una por evento**: por eso la relación es `||--||` (un libro,
**como mucho**, una fila de eventos). En F4 la tabla `eventos` pasa a **un evento por
fila** y la relación se vuelve `||--o{`.

**Por qué el libro entero en un registro**: en F1-F3 hay **un** libro por dispositivo y cada
libro es pequeño. Guardarlo entero hace que **append** sea una operación trivial (una fila) y
que la copia de seguridad sea una copia del fichero. En F4 se cambia.

## 5. Los comandos de Tauri: la anatomía de uno

```mermaid
sequenceDiagram
    autonumber
    participant I as Interfaz
    participant T as crear_gasto
    participant D as cdc-domain::expense
    participant C as cdc-calc
    participant S as SqliteStore

    I->>T: crear_gasto({ house_id, gasto })
    T->>D: validar(datos, house_state)
    D-->>T: Err(validation) | Ok(Evento)
    alt El evento no vale
        T-->>I: Err { code: "validation", message: "Datos no válidos", campos: [...] }
    else Vale
        T->>T: darle seq y lamport (y firmarlo, desde F4)
        T->>S: append_events(book, [evento])
        alt La escritura falla
            S-->>T: Err(unexpected)
            T-->>I: Err { code: "unexpected", message: "…" }
        else Se guarda
            S-->>T: Ok
            T->>C: fold_house + fold_expenses + charges_of
            C-->>T: (HouseState, ExpenseState, Vec~Cargo~)
            T-->>I: Ok(Gasto { amount: Importe })
        end
    end

```

### 5.1 Las cuatro cosas que fija el diagrama

1. **El comando valida y devuelve el error**, o **no hace nada**: no escribe un evento
   inválido.
2. **La escritura es una transacción**: o se guarda todo, o no se guarda nada.
3. **El comando devuelve el estado ya calculado**: la interfaz no pliega nada.
4. **El error sale con su `code` y su `message`**, y la interfaz lo enseña tal cual.

**Quién hace qué.** `cdc-domain` **valida** (las reglas de negocio) y `cdc-calc`
**plica** (el estado): los dos son puros, sin reloj ni almacén. El diagrama de
`docs/uml/F0/dominio.md` §3 dice lo mismo con un solo participante
(`cdc-domain + cdc-calc`).

**`crear_gasto` devuelve el `Gasto`, no el reparto del mes.** El reparto del mes lo
devuelve **`reparto_del_mes`**, que es otro comando
(`docs/mapa/arquitectura.md` §3.4): son dos preguntas distintas, «¿qué he creado?» y
«¿cuánto toca a cada persona?».

## 6. Los tipos que cruzan la interfaz

```mermaid
classDiagram
    direction TB
    class Importe {
        +cents : i64
        +text : String
    }
    class Gasto {
        +expenseId : String
        +name : String
        +category : String
        +amount : Importe
        +frequency : String
        +startPeriod : String
        +active : bool
        +split : String
        +allocations : Vec~RepartoItem~
        +responsibleMode : String
        +responsibles : Vec~Responsable~
        +estimateMin : Importe?
        +estimateMax : Importe?
    }
    class RepartoItem {
        +personId : String
        +weight : i64
    }
    class Responsable {
        +personId : String
        +name : String?
        +status : String
    }
    class Casa {
        +houseId : String
        +name : String
        +fixedSplit : String
        +variableSplit : String
        +shares : Vec~Porcentaje~?
        +ownOnly : bool
    }
    class Porcentaje {
        +personId : String
        +percent : i64
    }
    class Miembro {
        +personId : String
        +name : String
        +role : String
        +participates : bool
        +isTreasurer : bool
        +joinedAt : String
    }
    class Cargo {
        +chargeId : String
        +expenseId : String?
        +period : String
        +name : String
        +category : String
        +amount : Importe
        +status : String
        +shares : Vec~ParteCargo~
    }
    class ParteCargo {
        +personId : String
        +weight : i64
        +amount : Importe
    }
    class RepartoDelMes {
        +period : String
        +total : Importe?
        +personas : Vec~LineaPersona~
    }
    class LineaPersona {
        +personId : String
        +name : String
        +total : Importe
        +conceptos : Vec~LineaConcepto~
    }
    class LineaConcepto {
        +expenseId : String
        +name : String
        +amount : Importe
    }
    class AccionDisponible {
        +accion : String
        +habilitada : bool
        +motivo : String?
    }
    class ErrorDeDominio {
        +code : String
        +message : String
        +campos : Option~Vec~DetalleDeCampo~~
    }
    class DetalleDeCampo {
        +campo : String
        +mensaje : String
    }

    Gasto --> Importe
    Gasto --> RepartoItem
    Gasto --> Responsable
    Casa --> Porcentaje
    Cargo --> Importe
    Cargo --> ParteCargo
    ParteCargo --> Importe
    RepartoDelMes --> Importe
    RepartoDelMes --> LineaPersona
    LineaPersona --> Importe
    LineaPersona --> LineaConcepto
    LineaConcepto --> Importe
    ErrorDeDominio "1" *-- "0..*" DetalleDeCampo : señala
```

**El `Period` no cruza la interfaz.** El **periodo es un `String`** con la forma
`YYYY-MM` (regla 4 del contrato, `docs/mapa/arquitectura.md` §3.1): por eso
`startPeriod`, `period` y `joinedAt` son `String` en todos estos tipos. El tipo
`Period` del **dominio** (`cdc-domain`, módulo `period`) es otra cosa, y no sale del
backend.

**Todo importe cruza como `Importe`** (regla 3 del contrato): `amount`, `estimateMin`
y `estimateMax` son `Importe` (el sufijo `Cents` es del dominio, donde el importe es
un entero suelto).

**Los tipos que cruzan y de quién son.** `Importe`, `Gasto`, `Casa`, `Miembro`,
`Cargo`, `RepartoDelMes` (con `LineaPersona` y `LineaConcepto`),
`AccionDisponible` y `ErrorDeDominio` (con `DetalleDeCampo`). Los nombres
`RepartoDelMes`, `LineaPersona` y `LineaConcepto` son los del **contrato de la
interfaz**; la forma de `RepartoDelMes` es la de la duda **D-B** (lo previsto del mes,
por persona, con el desglose por concepto).

**El `total` de `RepartoDelMes` es el total del mes, y lo calcula el backend.**
Es un campo **opcional** (`Importe?`): vale `None` cuando el mes **no tiene cargos**
(la lista `personas` llega vacía y la pantalla pinta su estado vacío, sin cifra), y
`Some` con el importe cuando **sí** hay previsto. La regla que lo define es la del
invariante de la fase: **es la suma de los importes de los cargos del mes**, que es lo
mismo que **la suma de los `total` de las personas** (con el reparto por resto mayor,
las dos sumas coinciden al céntimo). El **nombre** es `total` en el cable (camelCase,
como los demás campos) y `total` en el dominio. La regla y la prueba que la cubren
están en `docs/uml/F1/backend.md` §3.4 y §4.4.

**Lo que devuelve cada comando de F1.** `crear_gasto` y `actualizar_gasto` devuelven
el `Gasto`; `obtener_casa` y `listar_casas` devuelven `Casa`; `listar_miembros`
devuelve `Miembro`; `listar_cargos` y `obtener_cargo` devuelven `Cargo`;
`reparto_del_mes` devuelve `RepartoDelMes`; `acciones_disponibles` devuelve
`AccionDisponible`. Cada comando devuelve **el dato entero o un error**, nunca una
parte (regla 6 del contrato).

**El `Gasto` de la interfaz lleva el reparto entero**, no una parte: por eso
`cambiar_reparto_gasto` (los `allocations`) y `crear_gasto` (los `responsibles`,
con su `status`) pueden entrar y salir por la interfaz, y por eso los errores
`allocation_not_member` y `responsible_not_member` tienen dónde señalarse.

### 6.1 La regla de `Importe`

**Qué es `RepartoDelMes` en F1** (duda **D-B**): lo **previsto** del mes por persona, con su
desglose por concepto (D1), y **el total del mes** en el campo `total` (opcional). La
**cuota** de F3 (`cuota_mes`) es **otro** comando, con otra
forma: `previsto`, `pagado`, `crédito` y `falta` por persona.

**El backend devuelve las dos cosas**: el número (`cents`) y el texto (`text`).

- La interfaz **pinta** `text`.
- La interfaz **compara** `cents`.
- La interfaz **nunca formatea**: no hay un `formatEuros()` en el frontend.

**Por qué las dos**: si solo devolviera el número, la interfaz tendría que formatearlo (y
eso es calcular). Si solo devolviera el texto, no podría comparar ni ordenar (y el «total» de
la lista de personas sería una cadena).

**El `message` del error** es el texto final, en castellano. El catalán y el inglés los
traduce Gabriel al cerrar la fase, como en el legado: el backend guarda **el texto y su
clave** (`code`), y la traducción se hace de la clave, no del mensaje.

**`ErrorDeDominio` es el único error que cruza la interfaz**: `code` (estable), `message`
(el texto que se enseña) y `campos` (una lista **opcional** de `DetalleDeCampo`: `None`
cuando el error no es de un formulario). No lleva `status`: sin HTTP no aporta nada.

**La lista de `code` no está aquí, y es a propósito**: la fuente única es
`docs/mapa/arquitectura.md`, §3.3 (con la misma lista ordenada por familia en
`docs/mapa/dominio.md`, §9). Este documento **la enlaza** para que no se
desincronice.

## 7. Los estados de la interfaz

```mermaid
stateDiagram-v2
    direction LR
    [*] --> Cargando: Se llama al comando
    Cargando --> Listo: Ok(con datos)
    Cargando --> Vacio: Ok(lista vacía)
    Cargando --> Error: Err(ErrorDeDominio)
    Listo --> Guardando: Se llama a un comando de escritura
    Vacio --> Guardando: Se llama a un comando de escritura
    Guardando --> Listo: Ok
    Guardando --> Error: Err(ErrorDeDominio)
    Error --> Cargando: «Reintentar»
    Listo --> Deshabilitado: acciones_disponibles con habilitada = false
    Listo --> Foco: El elemento con el foco del teclado
    Foco --> Listo: Se mueve el foco

    note right of Vacio
        NO es un error: el backend
        devuelve una lista vacía.
    end note

    note right of Deshabilitado
        El backend lo dice:
        acciones_disponibles devuelve
        habilitada = false con su motivo.
        La interfaz NO lo decide.
    end note

```

### 7.1 Los cinco estados que el roadmap exige

| Estado | De dónde sale |
|---|---|
| **Vacío** | El backend devuelve una lista vacía. |
| **Cargando** | El comando está en vuelo. |
| **Error** | El comando devuelve `Err` → se pinta el `message` del backend. |
| **Deshabilitado** | El backend lo dice: `acciones_disponibles` devuelve `habilitada: false` con su `motivo` (A-9 de `docs/mapa/arquitectura.md`). |
| **Foco** | El elemento con el foco del teclado. |

**«Vacío» y «error» son cosas distintas** y el diagrama los separa: el vacío **no** es un
error, y la interfaz no lo disfraza de error ni al revés.

## 8. La sincronización de F4 (preparada, no implementada)

```mermaid
flowchart TB
    subgraph LOCAL["Este dispositivo"]
        EVL["Eventos locales"]
        EVF["Eventos foráneos"]
        ALL["Todos los eventos,<br/>ordenados por (lamport, author, id)"]
        ST["Estado plegado"]
        EVL --> ALL
        EVF --> ALL
        ALL --> ST
    end

    subgraph RECIBIR["De dónde vienen"]
        CANAL["Canal directo (WebRTC)"]
        BUZ["Buzón de popdata"]
        RES["Resúmenes"]
    end

    CANAL --> EVF
    BUZ --> EVF
    RES -->|"«me faltan estos»"| CANAL

    subgraph CORTAR["Lo que se puede cortar"]
        R1["Un evento repetido<br/>→ se ignora"]
        R2["Un evento con lamport menor<br/>→ se replega desde el principio"]
    end

    EVF --> R1
    EVF --> R2

    style LOCAL fill:#E0F2EF,stroke:#0F766E
    style CORTAR fill:#FBEFDF,stroke:#B45309

```

### 8.1 Las tres reglas

1. **Un evento repetido se ignora**: el mismo `(author, device, seq)` es el mismo evento,
   venga de donde venga. **No se borra**: los eventos de un libro no se descartan nunca
   (§8.4 del mapa del dominio).
2. **Un evento que llega tarde obliga a replegar**: para las casas pequeñas sobra; si hace
   falta, instantáneas más adelante (no ahora).
3. **El estado es una caché**: si algo se estropea o se duda, se tira y se vuelve a plegar.

### 8.2 Lo que la sincronización **no** hace

- No manda «el estado»: manda **eventos**.
- No resuelve «último que escribe gana»: manda el **orden lógico**.
- No sabe de cuentas: el `cdc-sync` habla con `cdc-domain`, no al revés.

## 9. La copia de seguridad de F2

```mermaid
flowchart LR
    subgraph EXP["Exportar"]
        E1["Recoger el libro entero,<br/>sus claves y lo apartado"]
        E2["Cifrarlo con la contraseña<br/>(PBKDF2 + el sobre)"]
        E3["Escribir el archivo"]
    end
    subgraph IMP["Importar"]
        I1["Abrir el archivo"]
        I2["Descifrarlo"]
        I3["¿La versión del esquema<br/>es la de la app?"]
        I4["Migrarlo"]
        I5["Escribirlo, todo o nada"]
    end
    E1 --> E2 --> E3
    I1 --> I2 --> I3
    I3 -->|"más nueva"| ERR["Rechazar: no se<br/>cambia nada"]
    I3 -->|"más vieja"| I4 --> I5

```

**La copia es del registro de cambios**, no del estado: así una copia de la versión 1 se
importa en la versión 9 **migrando**, y no con una tabla de conversiones.

**La copia incluye lo apartado** (lo que no se entiende y lo que se ha descartado):
§8.4 del mapa del dominio dice que lo descartado «va en la copia de seguridad, se relee
al actualizar y solo se borra a los 90 días». Sin eso, al restaurar en un dispositivo
vacío se perderían los cambios que una versión vieja no entendía.

## 10. La línea de tiempo de las fases

```mermaid
gantt
    title Las fases del port
    dateFormat YYYY-MM-DD
    axisFormat %Y-%m

    section Diseño
    F0 Mapa completo (dominio y arquitectura)   :active, f0, 2026-12-25, 3d
    F0.2 Mapa de pantallas y navegación            :f02, after f0, 3d
    F0.3 Modelo de amenazas y seguridad            :f03, after f0, 3d
    F1 Diseño de F1 (prototipo y UML)              :f1d, after f03, 5d

    section Desarrollo
    F1 La casa y el reparto                        :f1, after f1d, 20d
    F2 Lo pagado                                   :f2, after f1, 20d
    F3 El mes                                      :f3, after f2, 15d
    F4 Cuentas y sincronización                    :f4, after f3, 30d
    F5 La cuenta personal                          :f5, after f4, 15d
    F6 Refinamientos del mes                       :f6, after f4, 15d
    F7 Sincronizar sin servidor                    :f7, after f4, 10d
    F8 Tickets                                     :f8, after f5, 12d
    F9 Ajustes visuales                            :f9, after f4, 8d

```

**Las dependencias son las del roadmap** (§4 de `docs/roadmap.md`), no una cadena:

| Fase | Depende de |
|---|---|
| F1 | — |
| F2 | F1 |
| F3 | F2 |
| F4 | F3 |
| F5 | F4 |
| F6 | F3 y F4 |
| F7 | F4 |
| F8 | F4 y F5 |
| F9 | F4 |

**F6, F7 y F9 no dependen de F5**: pueden ir en cuanto llegue F4, sin esperar a la
cuenta personal. **F7 y F8 no dependen el uno del otro** (se pueden cambiar de
orden). El diagrama dibuja F5, F6, F7 y F9 **en paralelo, a partir de F4**, y F8
después de F5, que es su dependencia real: el orden de la lista no es una dependencia.

## 11. El índice de los diagramas de este documento

| # | Diagrama | Tipo | Para qué |
|---|---|---|---|
| 1 | El workspace de Cargo | Componentes | Cómo están repartidos los crates |
| 2 | Los crates, con su contenido | Flujo | El grafo interno de `cdc-domain` |
| 3 | El `trait Store` | Clases | La interfaz del almacén |
| 4 | El almacén: esquema y migraciones | Flujo | Cómo se migra |
| 5 | La anatomía de un comando | Secuencia | Cómo se guarda un cambio |
| 6 | Los tipos que cruzan la interfaz | Clases | Lo que viaja por el cable |
| 7 | Los estados de la interfaz | Estados | Vacío, cargando, error, deshabilitado, foco |
| 8 | La sincronización de F4 | Flujo | Cómo se reciben los eventos |
| 9 | La copia de seguridad de F2 | Flujo | Exportar e importar |
| 10 | La línea de tiempo de las fases | Gantt | El orden y las dependencias |

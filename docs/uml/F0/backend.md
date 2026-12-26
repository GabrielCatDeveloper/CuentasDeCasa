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
        APP["cdc-tapi + cdc-app<br/>Tauri + React"]
        FIX["cdc-fixtures<br/>almacenes congelados"]
    end

    WS --> CORE
    WS --> CALC
    WS --> CRYPTO
    WS --> STORE
    WS --> SYNC
    WS --> APP
    WS --> FIX

    APP -->|"depende"| STORE
    APP -->|"depende"| SYNC
    APP -->|"depende"| CALC
    APP -->|"depende"| CORE
    SYNC -->|"depende"| STORE
    SYNC -->|"depende"| CRYPTO
    SYNC -->|"depende"| CORE
    CALC -->|"depende"| CORE
    STORE -->|"depende"| CRYPTO
    STORE -->|"depende"| CORE
    FIX -->|"datos"| STORE

    style CORE fill:#E0F2EF,stroke:#0F766E
    style APP fill:#FBEFDF,stroke:#B45309
    style SYNC fill:#EEF1EF,stroke:#8A9792
```

**La regla de dependencias**: `cdc-app → cdc-tapi → cdc-sync → cdc-store → cdc-domain`,
y `cdc-domain` no depende de nadie. `cdc-fixtures` solo contiene datos.
(`cdc-tapi` es la capa de comandos y `cdc-app` la app de Tauri que los registra; `cdc-tapi`
usa además `cdc-calc` y `cdc-store` directamente, como enseña el diagrama, y `cdc-calc` solo
depende de `cdc-domain`.)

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
    C7 --> C10
    C8 --> C10
    C9 --> C10

    style CORE fill:#E0F2EF,stroke:#0F766E

```

**Cómo se lee el grafo**: cada flecha va **del módulo que depende al módulo del que
depende** (`A --> B` es «A depende de B»), el mismo sentido que en §1 (`APP --> STORE` es
«la app depende del almacén»). Las **diecisiete** flechas son las de la tabla 2.1: las
catorce de su columna «Depende de» y las tres que van a `error`, que la tabla resume en
«lo usan todos».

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
        +list_books() Vec~BookId~
        +save_book_key(BookId, u32, bytes)
        +load_book_key(BookId, u32) Option~bytes~
        +load_events(BookId) Vec~Event~
        +append_events(BookId, Vec~Event~)
        +burned_ids() Vec~Uuid~
        +burn_ids(Vec~Uuid~)
    }

    class SqliteStore {
        -db : Pool
        +abrir(Path) Result~Self~
    }

    class MemoryStore {
        -datos : Mutex~HashMap~
    }

    class Meta {
        +schema_version : u32
        +person_id : Uuid
        +device_id : Uuid
        +clock_offset : Option~i64~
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
| `schema_version` | La versión del esquema del almacén. | F1 |
| `person_id` | La persona de **este** dispositivo. | F1 (F4 es el real) |
| `device_id` | El aparato de **este** dispositivo. | F1 (F4 es el real) |
| `clock_offset` | El desfase con la hora del servidor. | F4 |

**Por qué están en `meta` y no en un evento**: son del **dispositivo**, no de la casa. No se
sincronizan y no se pliegan.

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
        int schema_version
        uuid person_id
        uuid device_id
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

    LIBROS ||--o{ EVENTOS : "los eventos de"

```

| Tabla | Contenido | Nota |
|---|---|---|
| `meta` | Una fila: la versión del esquema, el `personId` y el `deviceId`, el desfase del reloj. | En F4, también el estado de «al día». |
| `libros` | Un registro por libro: su tipo, su clave cifrada y su **época**. | La clave se cifra con la clave del dispositivo. |
| `eventos` | **Un registro por libro** con todos sus eventos (el libro entero). | En F4 pasa a **un evento por fila** (con migración). |
| `ids_quemados` | Los ids que **no** se pueden volver a dar. | Se migra al libro en F4 (duda D-M del mapa del dominio). |

**Por qué el libro entero en un registro**: en F1-F3 hay **un** libro por dispositivo y cada
libro es pequeño. Guardarlo entero hace que **append** sea una operación trivial (una fila) y
que la copia de seguridad sea una copia del fichero. En F4 se cambia.

## 5. Los comandos de Tauri: la anatomía de uno

```mermaid
sequenceDiagram
    autonumber
    participant I as Interfaz
    participant T as crear_gasto
    participant C as core::expense
    participant S as SqliteStore

    I->>T: crear_gasto({ house_id, gasto })
    T->>C: validar(datos, house_state)
    C-->>T: Err(validation) | Ok(Evento)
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
            T-->>I: Ok(Gasto { amount: Importe }, RepartoDelMes)
        end
    end

```

### 5.1 Las cuatro cosas que fija el diagrama

1. **El comando valida y devuelve el error**, o **no hace nada**: no escribe un evento
   inválido.
2. **La escritura es una transacción**: o se guarda todo, o no se guarda nada.
3. **El comando devuelve el estado ya calculado**: la interfaz no pliega nada.
4. **El error sale con su `code` y su `message`**, y la interfaz lo enseña tal cual.

## 6. Los tipos que cruzan la interfaz

```mermaid
classDiagram
    direction TB
    class Importe {
        +cents : i64
        +text : String
    }
    class Period {
        +year : u16
        +month : u8
    }
    class Gasto {
        +expenseId : String
        +name : String
        +category : String
        +amount : Importe
        +frequency : String
        +startPeriod : String
        +active : bool
    }
    class Miembro {
        +personId : String
        +name : String
        +role : String
        +participa : bool
    }
    class RepartoDelMes {
        +period : String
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
    RepartoDelMes --> Importe
    RepartoDelMes --> LineaPersona
    LineaPersona --> Importe
    LineaPersona --> LineaConcepto
    LineaConcepto --> Importe
    ErrorDeDominio "1" *-- "0..*" DetalleDeCampo : señala

```

### 6.1 La regla de `Importe`

**Qué es `RepartoDelMes` en F1** (duda **D-B**): lo **previsto** del mes por persona, con su
desglose por concepto (D1). La **cuota** de F3 (`cuota_mes`) es **otro** comando, con otra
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
        R1["Un evento repetido<br/>→ se descarta"]
        R2["Un evento con lamport menor<br/>→ se replega desde el principio"]
    end

    EVF --> R1
    EVF --> R2

    style LOCAL fill:#E0F2EF,stroke:#0F766E
    style CORTAR fill:#FBEFDF,stroke:#B45309

```

### 8.1 Las tres reglas

1. **Un evento repetido se descarta**: el mismo `(author, device, seq)` es el mismo evento,
   venga de donde venga.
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
        E1["Recoger el libro entero<br/>y sus claves"]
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
    F6 Refinamientos del mes                       :f6, after f5, 15d
    F7 Sincronizar sin servidor                    :f7, after f6, 10d
    F8 Tickets                                     :f8, after f5, 12d
    F9 Ajustes visuales                            :f9, after f4, 8d

```

**F7 y F8 no dependen el uno del otro** (se pueden cambiar de orden) y **F9 puede ir antes**
que F7 y F8 (depende solo de F4).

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

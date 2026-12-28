# Mapa de la arquitectura · toda la app, de F1 a F9

Estado: para revisión de M4 y aprobación de Gabriel.
Fecha: 25 de diciembre de 2026.
Alcance: **todas** las fases del port a Rust + Tauri V2 (`docs/roadmap.md`, §4).

Este documento decide **dónde vive cada cosa** (los crates y módulos de Rust), **qué
comandos** llamará la interfaz (con sus errores) y **qué deja preparado cada fase**
para la siguiente. No programa nada: es el plano.

> **La regla que manda en todo el documento**: la interfaz (React) **solo presenta y
> llama**. Ningún cálculo, ninguna validación de negocio, ninguna persistencia del
> dominio y ninguna sincronización viven en el frontend (`docs/roadmap.md`, §2).

Los diagramas están en `docs/uml/F0/`:

| Fichero | Qué enseña |
|---|---|
| `docs/uml/F0/dominio.md` | Las entidades, los estados derivados, el registro de cambios, la compatibilidad entre versiones, los puntos de extensión y las máquinas de estado. |
| `docs/uml/F0/backend.md` | El workspace, los crates, el `trait Store`, las migraciones, la anatomía de un comando, los tipos que cruzan la interfaz, los estados de la interfaz, la sincronización, la copia de seguridad y la línea de tiempo. |
| `docs/uml/F0/dominio-clases.mmd` | El diagrama de clases del dominio, en Mermaid suelto (para editarlo aparte). |
| `docs/uml/F0/backend-componentes.mmd` | El diagrama de componentes del backend, en Mermaid suelto. |
| `docs/uml/F0/registro-cambios-estados.mmd` | La máquina de estados del registro de cambios (D2), en Mermaid suelto. |
| `docs/uml/F0/README.md` | El índice de los diagramas y cómo se leen. |

El **modelo** (las entidades, las identidades, el catálogo de eventos y las dudas)
está en `docs/mapa/dominio.md`. Este documento **no lo repite**: describe la
arquitectura.

---

## 1. Las cuatro decisiones que condicionan la arquitectura

### 1.1 El estado se deriva (D2, ya decidido)

No hay tablas de estado: hay un **registro de cambios**. El estado es `plegar(eventos)`.

**Consecuencia para los crates.** El plegado es una **función pura** (`cdc-calc`,
sobre las reglas de `cdc-domain`; ver **A-8**): no lee ficheros, no habla con la
red, no depende del reloj (el reloj, el almacén y el generador de ids **se le
inyectan**). Es la unidad de prueba central del port.

### 1.2 La interfaz no decide

Todo comando devuelve o bien un **dato** o bien un **error con `code`**. La interfaz
muestra lo que viene; **nunca** recalcula, nunca deduce, nunca «arregla» un importe.

**Consecuencia para los crates.** No hay un crate de «reglas de negocio para la
interfaz». `cdc-domain` expone funciones que devuelven **cifras ya calculadas**.

### 1.3 El dinero es entero, y viaja con su texto

`i64` de céntimos, de punta a punta: en el almacén, en el registro, en la interfaz.
Nunca `f64`, nunca `Decimal`, nunca texto.

**Consecuencia para los crates.** El tipo `Importe` lleva **las dos cosas**:

```rust
pub struct Importe {
    /// El número, en céntimos enteros. La interfaz lo **compara** con este.
    pub cents: i64,
    /// El texto ya formateado («1.234,56 €»). La interfaz lo **pinta** con este.
    pub text: String,
}
```

- Si solo devolviera el número, la interfaz tendría que formatearlo (y **formatear es
  calcular**).
- Si solo devolviera el texto, no podría comparar ni ordenar (y el «total» de la lista
  de personas sería una cadena).

**La interfaz nunca formatea**: no hay un `formatEuros()` en el frontend.

### 1.4 La hora no decide

El backend **nunca** decide con la hora del aparato. Los plazos (que son de F4) usan
la hora del servidor, con el desfase guardado; ante la duda, **se espera más**.

**Consecuencia para los crates.** El módulo `clock` es una **abstracción** con dos
implementaciones: la del dispositivo y la del servidor con desfase. El dominio no la
usa para decidir: la recibe como dato. El módulo nace en **F4** (§2.2): en F1–F3 no hay
reloj en el dominio, el `now` lo inyecta el comando (§3.3 del mapa del dominio).

---

## 2. Los crates

Un **workspace** de Cargo con ocho crates:

```
cuentasdecasa/
├── crates/
│   ├── cdc-domain/    # el dominio puro: entidades, eventos, reglas, dinero, periodos
│   ├── cdc-calc/      # el cálculo: plegar libros -> estado (separado del dominio)
│   ├── cdc-crypto/    # firmas, sellados, HKDF, PBKDF2  (F4)
│   ├── cdc-store/     # el almacén del dispositivo y sus migraciones
│   ├── cdc-sync/      # F4: los canales, el buzón, los resúmenes
│   ├── cdc-tapi/      # la capa de comandos de Tauri
│   ├── cdc-app/       # la app de Tauri que registra los comandos (y monta la UI)
│   └── cdc-fixtures/  # solo datos: los almacenes congelados
└── ui/                # la interfaz React (no es un crate)
```

| Crate | Qué es | Depende de | Fases |
|---|---|---|---|
| `cdc-domain` | El **dominio puro**: entidades, el evento y el libro, las reglas de negocio, el dinero, los periodos, los ids y los errores. **Sin E/S, sin reloj, sin red.** | — | F1 |
| `cdc-calc` | El **cálculo**: plegar libros y obtener el estado. Separado del dominio para que el plegado se pueda probar (y cachear) por separado. | `cdc-domain` | F1 |
| `cdc-crypto` | El cifrado: Ed25519, X25519, XChaCha20-Poly1305, HKDF, PBKDF2. | `cdc-domain` | F4 (el crate existe vacío en F1) |
| `cdc-store` | El almacén: el `trait Store`, la implementación SQLite, las migraciones, la versión del esquema. | `cdc-domain`, `cdc-crypto` | F1 |
| `cdc-sync` | La sincronización: el canal directo (WebRTC), el buzón de popdata, los resúmenes, el reloj del servidor. | `cdc-domain`, `cdc-store`, `cdc-crypto` | F4 (el crate existe vacío en F1) |
| `cdc-tapi` | La **capa de comandos**: los `#[tauri::command]`, uno por recurso. | todos | F1 |
| `cdc-app` | La app de Tauri que registra los comandos y monta la interfaz React. | `cdc-tapi` | F1 |
| `cdc-fixtures` | **Solo datos**: los almacenes de ejemplo congelados de cada versión publicada. | `cdc-store` | F1 |

### 2.1 La regla de dependencias

**`cdc-tapi → cdc-sync → cdc-store → cdc-domain`, y `cdc-domain` no depende de nadie.**

- **Ninguna flecha vuelve hacia `cdc-domain`.**
- **`cdc-domain` no lee el reloj** (ni el almacén, ni la red): todo lo que depende del
  exterior **se le inyecta**.
- **La interfaz no toca `cdc-store` ni `cdc-domain`**: habla con los comandos, y nada más.
- **`cdc-sync` habla con `cdc-domain`**, no al revés: la sincronización **reenvía
  eventos**; no sabe nada de cuentas.
- **`cdc-fixtures` solo contiene datos**: no tiene lógica.

**Cómo se comprueba**: una prueba del CI (o `cargo-modules`) que falla si el grafo se
invierte. Es la regla que protege el «que cada fase solo crezca».

**Por qué el dominio va aparte del almacén**: el plegado tiene que ser **una función
pura** para poder probar las reglas de las cuentas sin base de datos. Si el dominio
preguntara al almacén por datos, cada prueba de reglas sería una prueba de integración
y la suite se volvería lenta e inestable.

**Por qué `cdc-crypto` y `cdc-sync` se crean vacíos en F1**: para que el *workspace* no
cambie de forma cuando lleguen. Un crate vacío con su `Cargo.toml` y su módulo raíz
cuesta dos ficheros.

### 2.2 Los módulos de `cdc-domain`

Cada módulo es **una pieza con todo lo suyo**: sus tipos de evento, sus reglas (con su
`code`), su estado y sus funciones puras (el reparto, el periodo…). El **plegado** de
ese estado vive en el módulo homónimo de `cdc-calc` (§2.3). Los módulos que comparten
datos (especialmente el dinero) se escriben **una vez** y se enchufan.

| Módulo | Depende de | Qué tiene | Fase |
|---|---|---|---|
| `money` | — | `Cents(i64)`, el parseo, el formato, el tipo `Importe`. | F1 |
| `period` | — | `Period` (`YYYY-MM`), las frecuencias, `is_due`. | F1 |
| `split` | `money` | El reparto por **resto mayor**. | F1 |
| `ids` | — | UUID v4, los **ids quemados**. | F1 |
| `event` | `ids` | `Event`, `EventKind`, el orden `(lamport, autor, id)`, la firma. | F1 (la firma, F4) |
| `book` | `event` | `Book`, `Rejected`, `append`, `merge`, `versions`. El `fold()` **no** está aquí: está en `cdc-calc`. | F1 |
| `house` | `book`, `money`, `period` | Casa, miembros, roles, invitaciones, la baja de admin a 24 h. | F1 (los roles, F4) |
| `expense` | `book`, `money`, `period` | El catálogo de gastos, los tipos, las frecuencias, los responsables. | F1 |
| `charge` | `house`, `expense`, `period`, `split`, `money` | El cálculo de los cargos del mes (id determinista) y sus estados. | F1 (saltar/aplazar, F3) |
| `error` | — | Los `code`. Lo usan todos, pero **nadie** lo usa a él. | F1 |
| `payment` | `house`, `charge` | Los pagos de gastos y las compras. | F2 |
| `contribution` | `house` | Lo que se pone en el bote y quién lo confirma. | F2 |
| `balance` | `house`, `charge`, `payment`, `contribution` | El saldo de cada persona, la caja del bote, el resumen del mes. | F2 |
| `quota` | `balance` | Lo que le toca poner a cada persona. | F3 |
| `reserve` | `balance` | Lo que se aparta del bote y sus movimientos. | F3 |
| `refund` | `balance` | Lo que el bote devuelve. | F3 |
| `account` | `event`, `book` | La cuenta real: claves, contraseña, archivo de recuperación, contacto de confianza, edad. | F4 |
| `invite` | `house` | Las invitaciones a una casa y sus códigos. | F4 |
| `clock` | — | La abstracción del reloj (dispositivo / servidor con desfase). | F4 |
| `contact` | `book` | Los contactos de la cuenta personal. | F5 |
| `debt` | `book` | Las deudas y sus devoluciones; los libros `me` y `pair`. | F5 |
| `plan` | `quota`, `contribution` | El plan de pagos y sus plazos. | F6 |
| `season` | `expense`, `period` | Las temporadas de precios y el previsto del mes. | F6 |
| `name_correction` | `expense`, `charge` | La corrección del nombre de lo pagado. | F6 |
| `ticket` | `charge`, `book` | Los productos de una compra y los nombres acortados. | F8 |
| `settings` | — | Los ajustes visuales (datos, no reglas). | F9 |

**La regla**: un módulo **nunca** depende de uno de una fase posterior, y uno de una
fase posterior **nunca** cambia lo que hace uno anterior. Solo se **añaden** módulos.

### 2.3 Los módulos de `cdc-calc`

`cdc-calc` es **el plegado**: convierte un libro de eventos en **estado**. Está
separado de `cdc-domain` por dos razones: el plegado es lo **más caro** de la
app (se puede cachear aparte) y es lo que se **repite** cuando llega un evento
tarde (hay que replegar).

| Módulo | Qué tiene | Fase |
|---|---|---|
| `fold_house` | Pliega el libro de una casa: miembros, roles, invitaciones, porcentajes. | F1 |
| `fold_expenses` | Pliega el catálogo de gastos y sus repartos. | F1 |
| `charges_of` | Los cargos de un mes, con el **id determinista**. | F1 |
| `fold_payments` | Los pagos, las aportaciones y las compras. | F2 |
| `fold_balance` | El saldo de cada persona y la caja del bote. | F2 |
| `fold_quota` | La cuota del mes (previsto, pagado, crédito, lo que falta). | F3 |
| `fold_reserves` | Las reservas y sus movimientos. | F3 |
| `fold_me` | El libro propio: contactos, deudas, devoluciones, nombres acortados (F8) y ajustes (F9). | F5 |
| `fold_pair` | El libro de pareja: las deudas entre dos personas. | F5 |
| `fold_plans` | Los planes de pagos y el reparto de lo puesto entre sus plazos. | F6 |
| `fold_name_corrections` | Las correcciones de nombre pedidas y decididas. | F6 |

Las **temporadas** no tienen plegado propio: son un campo de `expense_created` /
`expense_updated` y las lee `charges_of` (F6).

**El plegado es una función pura**: recibe los eventos (ya ordenados) y devuelve
el estado. No lee el reloj, no lee el almacén y no habla con nadie. Por eso sus
pruebas **no tocan disco** y **no dependen del orden de llegada**.

### 2.4 Los módulos de `cdc-store`

| Módulo | Qué tiene | Fase |
|---|---|---|
| `schema` | La versión del esquema (`SCHEMA_VERSION`) y la comprobación «más nueva ⇒ se rechaza». | F1 |
| `migrations` | Las migraciones, cada una en su fichero, en orden: `1→2` … `5→6` (y `6→7` si se acepta **D-A**). | F1 |
| `books` | La tabla de libros (tipo, clave cifrada, época). | F1 |
| `events` | La rejilla de eventos (un registro por evento desde F4). | F1 |
| `meta` | La identidad del dispositivo, el desfase con el servidor, el estado de «al día». | F1 |
| `burned_ids` | Los ids que no se pueden volver a dar. | F1 |

El `trait Store` vive en `cdc-store` y lo usan los comandos (`cdc-tapi`) y la
sincronización (`cdc-sync`); **`cdc-domain` no lo conoce**: el plegado es una función
pura sobre eventos. Tiene **dos** implementaciones: `SqliteStore` (la de verdad, en la
app; SQLite es la propuesta de **A-2**) y `MemoryStore` (la de las pruebas de `cdc-calc`,
de `cdc-store` y de los comandos, para que **no toquen disco**).

### 2.5 Los módulos de `cdc-sync` (F4)

| Módulo | Qué tiene | Fase |
|---|---|---|
| `channel` | El canal directo entre dos dispositivos (WebRTC). El `trait Canal` con una implementación de prueba en memoria. | F4 |
| `mailbox` | El cliente de popdata: `put`, `fetch`, `ack`, los troceos (50 destinatarios, 1 MiB). | F4 |
| `summary` | El resumen por libro (las versiones de cada autor y dispositivo) y el `proto` de quien lo manda. | F4 |
| `delivery` | «Hasta dónde ha llegado cada cambio»: tus dispositivos y la casa. | F4 |
| `duplicates` | Los cambios que se parecen (posibles duplicados). | F4 |
| `local_net` | El emparejamiento por QR en la misma red (oferta y respuesta en el QR). | F7 |

### 2.6 Los módulos de `cdc-tapi`

| Módulo | Qué tiene | Fase |
|---|---|---|
| `commands` | Un módulo por recurso: `houses`, `members`, `expenses`, `charges`, … Cada función es `#[tauri::command]`. | F1 |
| `errors` | El `ErrorDeDominio` que ve la interfaz: el `code`, su texto y sus campos. | F1 |
| `session` | El estado de la app: el periodo en curso, el idioma, la persona que pregunta. | F1 |
| `boot` | Abre el almacén, aplica las migraciones, comprueba la versión del esquema. | F1 |
| `tickets` | La lectura local del ticket (PDF y foto) y las reglas de los productos. | F8 |
| `settings` | Los ajustes visuales y «restablecer». | F9 |

---

## 3. Los comandos que llamará la interfaz

### 3.1 El contrato

Todo comando tiene esta forma:

```rust
#[tauri::command]
pub fn crear_gasto(
    house_id: Uuid,
    input: NuevoGasto,
) -> Result<Gasto, ErrorDeDominio>;
```

Y `ErrorDeDominio` es:

```rust
pub struct ErrorDeDominio {
    /// El código estable del error. La interfaz lo usa para decidir, no para enseñar.
    pub code: String,
    /// El texto que la interfaz enseña tal cual (en castellano).
    pub message: String,
    /// Los campos a los que se refiere, si el error es de un formulario.
    /// Es una **lista** (como el `details` del `ApiError` del legado): un error de
    /// validación puede señalar varios campos a la vez.
    pub campos: Option<Vec<DetalleDeCampo>>,
}

pub struct DetalleDeCampo {
    pub campo: String,
    pub mensaje: String,
}
```

Es el **único** tipo de error que cruza la interfaz: el mismo nombre y la misma
forma en `docs/mapa/dominio.md` §9 y en los dos UML de `docs/uml/F0/`. No lleva
`status`: sin HTTP no aporta nada (§7).

**Reglas del contrato** (no se rompen nunca; si hacen falta más datos, se **añaden**
campos):

1. El `code` es **estable**: no cambia de nombre ni de significado. Se **hereda** del
   legacy (`core/src/local/client.ts`, tabla `ERRORES`), con el mismo nombre y el mismo
   texto.
2. El `message` está **en castellano** y es el texto que la interfaz enseña. El catalán
   y el inglés los traduce la interfaz **por la clave**, no por el mensaje (ver
   **A-5**).
3. Todo importe es `Importe` (`cents` + `text`), nunca un número suelto.
4. Todo periodo es `String` con la forma `YYYY-MM`.
5. Las consultas que dependen del mes **reciben el periodo como parámetro**
   (regla 4 de §3.3 de `docs/mapa/dominio.md`): el backend no mira el reloj.
6. Un comando **nunca** devuelve un dato parcial «por si acaso»: o el dato entero, o un
   error.
7. **La interfaz no inventa errores**: si necesita un texto que el backend no da, es que
   falta un `code` en el backend.
8. Un comando de escritura **valida antes de escribir**: si el evento no vale, **no
   escribe nada** y devuelve el error.

### 3.2 Los dos tipos de error

| Error | Quién lo produce | Qué hace la interfaz |
|---|---|---|
| `ErrorDeDominio` | El **comando** (la escritura) | Enseña el `message` tal cual. |
| `Rejected` | El **plegado** (la lectura) | No lo ve: el backend lo guarda para depurar y lo expone como «cambio propio que no ha contado». |

### 3.3 El catálogo de los códigos de error

El `code` es **estable**: no cambia de nombre ni de significado. La interfaz
decide **por el `code`**, nunca por el texto.

> **Dónde vive la lista (para que no se desincronice).** Esta tabla de §3.3 es la
> **fuente única** de los `code`: es la que hay que leer para saber qué error
> devuelve qué comando. `docs/mapa/dominio.md` §9 tiene **la misma lista** de los
> heredados, ordenada por **familia** y no por fase, y añade la columna «Familia»;
> los dos `code` nuevos y los de la maquinaria están aquí. **Las dos tablas
> tienen que decir lo mismo**: si un `code` cambia de texto o de nombre, se
> cambia **aquí** y en `docs/mapa/dominio.md` §9, en el mismo commit. Los dos UML
> de `docs/uml/F0/` **no repiten** la lista: la enlazan.

**Se heredan del legado** (`core/src/local/client.ts`, tabla `ERRORES`), con el
mismo nombre y el mismo texto. La columna «Texto» es **literalmente** el `message`
del legado: no se le añade ni se le quita nada. La columna «`status` en el legado»
es el estado HTTP que tenía cada `code`: se conserva como **referencia de origen**,
pero **no** es un campo de `ErrorDeDominio` (aquí no hay HTTP, §7).

| `code` | `status` en el legado | Texto |
|---|---|---|
| `not_found` | 404 | Casa no encontrada |
| `forbidden` | 403 | No tienes permiso para esto |
| `unauthorized` | 401 | No autenticado |
| `validation` | 422 | Datos no válidos |
| `last_admin` | 409 | La casa necesita al menos un admin |
| `already_member` | 409 | Esa persona ya es miembro de la casa |
| `member_not_found` | 404 | Esa persona no es miembro de la casa |
| `member_has_balance` | 409 | No se puede salir de la casa con saldo pendiente |
| `no_pending_demotion` | 404 | No hay ningún cambio de admin pendiente |
| `own_decision` | 403 | Solo quien decidió dejar de ser admin puede cancelarlo |
| `own_correction` | 403 | Lo tiene que aprobar otra persona de la casa |
| `own_needs_other_treasurer` | 403 | Lo tuyo lo tiene que confirmar otro tesorero |
| `not_creator` | 403 | Solo quien lo registró puede cambiarlo |
| `not_treasurer` | 403 | Solo el tesorero puede hacer esto |
| `pot_needs_treasurer` | 403 | Solo un tesorero puede pagar desde el bote |
| `expense_not_found` | 404 | Gasto no encontrado |
| `not_assigned` | 409 | Solo los gastos asignados tienen reparto propio |
| `allocation_not_member` | 409 | En el reparto hay alguien que no es miembro de la casa |
| `responsible_not_member` | 409 | Entre los responsables hay alguien que no es miembro de la casa |
| `responsibility_not_pending` | 409 | No tienes este gasto pendiente de aceptar |
| `charge_not_found` | 404 | Cargo no encontrado |
| `charge_not_planned` | 409 | Ese cargo ya está pagado o saltado |
| `charge_not_skipped` | 409 | Ese cargo no está saltado |
| `charge_not_postponed` | 409 | Ese cargo no está aplazado |
| `charge_already_paid` | 409 | Alguno de esos cargos ya está pagado |
| `charges_mixed` | 409 | Los cargos de un pago tienen que ser del mismo gasto |
| `contribution_not_found` | 404 | Aportación no encontrada |
| `payment_not_found` | 404 | Pago no encontrado |
| `not_pending` | 409 | Ya está confirmado o rechazado: no se puede cambiar |
| `payer_not_member` | 409 | Quien paga tiene que ser de la casa |
| `no_participants` | 409 | No hay nadie en la casa entre quien repartir este cargo |
| `pot_insufficient` | 409 | En el bote no hay tanto dinero libre |
| `purchase_not_found` | 404 | La compra no existe |
| `purchase_mismatch` | 409 | El pago de la compra no cubre el cargo de la compra |
| `refund_too_big` | 409 | No se puede devolver más de lo que tiene a favor |
| `reserve_not_found` | 404 | Reserva no encontrada |
| `reserve_insufficient` | 409 | En la reserva no hay tanto dinero |
| `reserve_not_empty` | 409 | La reserva tiene dinero o algo por reponer |
| `payment_plan_exists` | 409 | Esta persona ya tiene un plan de pagos. Quítalo antes de poner otro |
| `payment_plan_not_found` | 404 | Esta persona no tiene un plan de pagos |
| `installments_total` | 409 | Los plazos tienen que sumar {importe} |
| `nothing_due` | 409 | Esta persona no tiene nada por poner en el bote |
| `seasons_only_variable` | 409 | Solo los gastos variables tienen precios por temporada |
| `correction_pending` | 409 | Ya hay un cambio de nombre por aprobar |
| `correction_not_pending` | 409 | Esa corrección ya está decidida |
| `correction_not_found` | 404 | Corrección no encontrada |
| `contact_not_found` | 404 | Contacto no encontrado |
| `contact_exists` | 409 | Ya tienes un contacto con ese nombre |
| `contact_has_debts` | 409 | Ese contacto tiene deudas: no se puede borrar |
| `debt_not_found` | 404 | Deuda no encontrada |
| `debt_not_open` | 409 | Esa deuda no está abierta |
| `repayment_not_found` | 404 | Devolución no encontrada |
| `repayment_too_big` | 409 | La devolución es mayor que lo que queda por pagar |
| `invalid_counterparty` | 409 | No puedes tener una deuda con esa persona |
| `cannot_decide` | 409 | No puedes aceptar ni rechazar esto |
| `cannot_delete_debt` | 409 | Esa deuda ya no se puede borrar |
| `invite_not_found` | 404 | Invitación no encontrada |
| `invite_code_invalid` | 409 | Ese código no vale. Pide otro a quien te invitó. |
| `update_required` | 409 | Actualiza la app para hacer cambios aquí. |
| `backup_newer_version` | 409 | Esta copia es de una versión más nueva de la app. Actualiza la app para abrirla. |

> **De dónde sale `backup_newer_version`.** No está en la tabla `ERRORES` de
> `core/src/local/client.ts`, sino en `core/src/local/backup.ts`, con el mismo
> `code` y el mismo texto: se hereda de allí.

**Los de la maquinaria** (`unexpected`, `network`, `offline`, `unknown_kind`, `noop`,
`book_requires`…) **no son fallos de una acción de la persona**, sino de la propia
maquinaria: **no tienen fila aquí**, pero **algunos comandos los devuelven** (por
ejemplo `unexpected` en `leer_ticket` o en los de F7). Los tiene todos, con su
significado, en **§3.7**, y la interfaz los reconoce **por su nombre**.

**Los nuevos** (el legado no los tenía; son de las fases que el legado no llegó):

| `code` | `status` de referencia | Qué es | Fase |
|---|---|---|---|
| `invalid_name` | 422 | El nombre no vale (el límite depende del nombre: ver **D-W**). | F1 |
| `bad_file` | 422 | Ese archivo no es una copia de seguridad (o está tocado). | F2, F4 |
| `already_linked` | 409 | Esa persona virtual ya está vinculada a una cuenta. | F4 |
| `not_housemate` | 404 | Esa persona no es de esta casa. | F4 |
| `invite_expired` | 409 | La invitación ha caducado. | F4 |
| `invite_required` | 403 | Hace falta una invitación de popdata para entrar por primera vez. | F4 |
| `not_supported` | 409 | Esta versión no sabe hacer esto: hace falta una versión más nueva. | F7 |
| `bad_qr` | 422 | Ese QR no vale. | F7 |
| `bad_offer` | 422 | Esa oferta o respuesta de WebRTC no vale. | F7 |
| `unreadable_ticket` | 422 | No se ha podido leer el ticket. | F8 |
| `purchase_items_mismatch` | 409 | La suma de los productos no cuadra con el total del ticket. | F8 |
| `purchase_too_many_items` | 422 | El ticket tiene demasiados productos. | F8 |

> **`not_supported` y `update_required` no son lo mismo.** `update_required` es lo
> que devuelve **un libro** que necesita una versión más nueva (§3.7,
> `book_requires`): el dato es de una versión más nueva, así que hay que
> actualizar para **no calcular mal**. `not_supported` es lo que devuelve **un
> comando** cuya **función** esta versión no tiene (hoy, la red local de F7): no
> hay nada que leer mal, solo que esta versión no sabe hacerlo.

> **Por qué `invalid_name` es nuevo.** En el legado el nombre inválido se
> devuelve como `unexpected` (500) porque `invalid_name` **no está** en su tabla
> `ERRORES`: es un **fallo real** del legado. En el port es un `code` **nuevo**,
> con su `details` apuntando al campo.

> **Duda (para la revisión).** `invite_expired` y `not_housemate` existen en el
> legado, pero **no como `code` de la API**: son **motivos internos** que el
> legado traduce a `invite_code_invalid` y `member_not_found`. Aquí se proponen
> como `code` propios, para que la interfaz pueda decir «ha caducado» en vez de
> «el código no vale». Si se prefieren los del legado, se quitan.

### 3.4 La lista por fase

#### F1 · La casa y el reparto

| Comando | Qué hace | Errores |
|---|---|---|
| `crear_casa` | Crea la casa y su libro. | `validation` |
| `listar_casas` | Las casas de este dispositivo. | — |
| `obtener_casa` | Una casa. | `not_found` |
| `renombrar_casa` | Cambia el nombre. | `not_found`, `validation` |
| `cambiar_reparto_casa` | Cambia el modo de reparto de los gastos fijos y de los variables. En F1 solo existe `shares`; `income`, **solo si entra D8, en una fase posterior a F4**. | `not_found`, `validation` |
| `cambiar_porcentajes_casa` | Pone los porcentajes de la casa (o los quita: a partes iguales). | `not_found`, `validation`, `allocation_not_member` |
| `listar_miembros` | Las personas de una casa. | `not_found` |
| `añadir_miembro` | Añade una persona virtual (por nombre). | `validation` |
| `actualizar_miembro` | Cambia su nombre, si participa. En F4 el nombre lo firma la persona (`firmar_mi_nombre`, duda **D-I**). | `member_not_found`, `validation` |
| `cambiar_participacion` | Cambia si una persona participa en el reparto (escribe `member_participation_changed`). | `member_not_found`, `validation` |
| `quitar_miembro` | La quita de la casa, sin borrar su historial ni sus importes. | `member_not_found` |
| `listar_gastos` | Los gastos de una casa, con filtro por tipo y por activo. | `not_found` |
| `obtener_gasto` | Un gasto. | `expense_not_found` |
| `crear_gasto` | Crea un gasto. | `validation`, `allocation_not_member`, `responsible_not_member` |
| `actualizar_gasto` | Lo cambia. | `expense_not_found`, `validation`, `allocation_not_member`, `responsible_not_member` |
| `cambiar_reparto_gasto` | Cambia el reparto por pesos de un gasto. Solo tiene efecto en los gastos `assigned`, que entran con **D-L**; el comando existe desde F1 porque el campo ya está en el formato. | `expense_not_found`, `not_assigned`, `allocation_not_member`, `validation` |
| `dejar_gasto` | Deja de preverlo: `expense_updated` con `active: false` (queda inactivo, con su historial). Qué pasa con sus cargos ya pagados: **D-V**. | `expense_not_found` |
| `quitar_gasto` | Lo saca del catálogo (`expense_deleted`). El legado lo tiene en la API (`expenses.remove`); su interfaz no lo llama. | `expense_not_found` |
| `listar_cargos` | Los cargos de un mes. | `not_found`, `validation` |
| `obtener_cargo` | Un cargo. | `not_found`, `charge_not_found` |
| `reparto_del_mes` | Lo que le toca a cada persona en un mes, con el desglose por concepto (D1). En F1 es **solo lo previsto**; la cuota (previsto, pagado, crédito y lo que falta) llega en F3 con `cuota_mes` (duda **D-B**). | `not_found`, `validation`, `no_participants` |
| `acciones_disponibles` | Qué se puede hacer con una cosa de la casa y qué no, con el motivo (ver **A-9**). | `not_found`, `validation` |

**F1 no tiene red, no tiene cuentas y no tiene reloj que mande.** Por eso no hay
ningún error de tiempo en esta fase. **Tampoco hay errores de permisos**: en F1–F3
nadie lee los roles (D-C de `docs/mapa/dominio.md`), así que `forbidden`,
`not_treasurer`, `own_needs_other_treasurer` y `pot_needs_treasurer` llegan en F4
(§3.4.1).

#### F2 · Lo pagado

| Comando | Qué hace | Errores |
|---|---|---|
| `registrar_aportacion` | Registra lo que alguien pone en el bote. | `member_not_found`, `validation` |
| `listar_aportaciones` | Las aportaciones, con filtro por persona y por estado. | `not_found` |
| `obtener_aportacion` | Una aportación. | `contribution_not_found` |
| `actualizar_aportacion` | Cambia el importe o la nota. | `contribution_not_found`, `not_creator`, `not_pending` |
| `confirmar_aportacion` | La confirma. | `contribution_not_found`, `not_pending` |
| `rechazar_aportacion` | La rechaza. | `contribution_not_found`, `not_pending` |
| `quitar_aportacion` | La borra. | `contribution_not_found`, `not_creator` |
| `registrar_pago` | Registra un pago de gastos (de quién y de dónde sale el dinero). | `member_not_found`, `charge_not_found`, `charges_mixed`, `payer_not_member`, `charge_already_paid`, `pot_insufficient` |
| `listar_pagos` | Los pagos, con filtro por gasto y por estado. | `not_found` |
| `obtener_pago` | Un pago. El legado lo tiene en la API (`payments.get`); su interfaz no lo llama. | `payment_not_found` |
| `confirmar_pago` | Lo confirma. | `payment_not_found`, `not_pending` |
| `rechazar_pago` | Lo rechaza. | `payment_not_found`, `not_pending` |
| `quitar_pago` | Lo borra. | `payment_not_found`, `not_creator` |
| `registrar_compra` | Una compra puntual: crea su cargo y su pago a la vez. | `member_not_found`, `validation`, `no_participants`, `purchase_mismatch`, `purchase_not_found`, `pot_insufficient` |
| `saldo_casa` | El saldo de la casa y la caja del bote. | `not_found` |
| `saldo_persona` | El detalle del saldo de una persona. | `not_found`, `member_not_found` |
| `estado_gastos` | Lo previsto, lo pagado y lo que queda, por gasto. | `not_found` |
| `resumen_mes` | El resumen de un mes. | `not_found`, `validation` |
| `historial_casa` | Los cambios de la casa, del más nuevo al más antiguo. | `not_found` |
| `exportar_copia` | Exporta todo lo del dispositivo a un archivo cifrado con una contraseña. | `not_found`, `validation` |
| `importar_copia` | Lo restaura (todo o nada). | `bad_file`, `backup_newer_version`, `validation` |
| `borrar_dispositivo` | Borra todo lo del dispositivo. | `validation` |

> **Por qué `borrar_dispositivo` no devuelve `not_found`.** El comando es **nuevo**
> (el legado no lo tiene: su copia de seguridad solo sabe exportar e importar).
> No hay «casa» que buscar: el dispositivo **siempre existe**, así que `not_found`
> («Casa no encontrada») no diría nada. Lo único que puede fallar es que la
> persona **no confirme** el borrado, y eso es `validation`. Si al final hace falta
> un `code` propio («no se puede borrar porque la cuenta está bloqueada»), es un
> `code` **nuevo** y se añade a §3.3.

#### F3 · El mes

| Comando | Qué hace | Errores |
|---|---|---|
| `saltar_cargo` | No pagar un cargo. | `charge_not_found`, `charge_not_planned` |
| `rehacer_cargo` | Volver a prever un cargo saltado. | `charge_not_found`, `charge_not_skipped` |
| `aplazar_cargo` | Aplazarlo a otro mes. | `charge_not_found`, `charge_not_planned`, `validation` |
| `quitar_aplazamiento` | Quitarle el aplazamiento. | `charge_not_found`, `charge_not_postponed` |
| `cuota_mes` | La cuota de cada persona en un mes. | `not_found`, `validation` |
| `modo_excedente` | Cambia qué pasa con lo que sobra (`carry` o `refund`). | `member_not_found`, `validation` |
| `registrar_devolucion` | El bote devuelve a quien puso de más. | `member_not_found`, `refund_too_big` |
| `listar_devoluciones` | Las devoluciones de la casa. | `not_found` |
| `listar_reservas` | Las reservas del bote, con sus movimientos. | `not_found` |
| `crear_reserva` | Crea una reserva del bote. | `validation` |
| `actualizar_reserva` | Cambia su nombre o su objetivo. | `reserve_not_found`, `validation` |
| `quitar_reserva` | La borra (solo si está vacía). | `reserve_not_found`, `reserve_not_empty` |
| `apartar_dinero` | Aparta dinero del bote en una reserva. | `reserve_not_found`, `pot_insufficient` |
| `usar_reserva` | Paga con la reserva. | `reserve_not_found`, `reserve_insufficient` |
| `emergencia_reserva` | Saca dinero de la reserva para una urgencia (queda por reponer). | `reserve_not_found`, `reserve_insufficient` |

#### F4 · Personas con cuenta y sincronización

| Comando | Qué hace | Errores |
|---|---|---|
| `crear_cuenta` | Crea la cuenta real: claves, contraseña, comprobación de edad (`age`), archivo de recuperación. | `validation`, `invite_required` |
| `desbloquear` | Entra en el dispositivo con la contraseña. | `not_found`, `validation` |
| `bloquear` | Sale del dispositivo (bloquea la cuenta en este aparato). | `not_found`, `validation` |
| `cambiar_contrasena` | Cambia la contraseña. | `not_found`, `validation` |
| `archivo_recuperacion` | Genera el archivo de recuperación. | `not_found`, `validation` |
| `entrar_con_archivo` | Entra en otro dispositivo con el archivo. | `bad_file`, `validation` |
| `codigo_persona` | El código de persona (id + claves públicas). | `not_found` |
| `contacto_confianza` | Elige o quita el contacto de confianza. | `not_housemate`, `validation` |
| `recuperar_cuenta` | Quien perdió la cuenta crea una nueva y pide la ayuda de su contacto de confianza. | `not_found`, `validation` |
| `ayudar_recuperar` | El contacto de confianza firma el `person_rekeyed` en las casas que comparte con la persona perdida. | `forbidden`, `not_found`, `validation` |
| `vincular_cuenta` | Vincula una persona virtual con una cuenta real. | `member_not_found`, `already_linked`, `validation` |
| `firmar_mi_nombre` | La persona firma su nombre en esta casa (`member_profile`). | `not_found`, `invalid_name` |
| `crear_invitacion` | Crea un código de invitación (sale una sola vez). | `forbidden`, `validation` |
| `listar_invitaciones` | Las vigentes. | `forbidden` |
| `revocar_invitacion` | Revoca una (no la borra). | `invite_not_found`, `forbidden` |
| `entrar_en_casa` | Entra con un código de invitación (queda esperando). Escribe `invite_used` (y `member_joined` al ser admitido). | `invite_code_invalid`, `invite_expired`, `already_member` |
| `aceptar_entrada` | El admin admite a quien entró (escribe `member_joined`). | `member_not_found`, `forbidden` |
| `añadir_por_codigo_persona` | El admin mete en la casa a alguien con su código de persona (escribe `member_added`). | `forbidden`, `validation`, `already_member` |
| `cambiar_rol` | Cambia el rol de una persona; degradar a un admin se programa a 24 h. | `member_not_found`, `forbidden`, `last_admin`, `validation` |
| `cambiar_tesorero` | Pone o quita a alguien de tesorero. | `member_not_found`, `forbidden` |
| `cancelar_baja_admin` | Cancela una baja de admin programada. | `member_not_found`, `forbidden`, `no_pending_demotion`, `own_decision` |
| `cambiar_solo_lo_suyo` | Enciende o apaga «cada uno ve solo lo suyo». **Solo si entra D8.** | `not_found`, `forbidden`, `validation` |
| `aceptar_responsabilidad` | Acepta ser responsable de un gasto. | `expense_not_found`, `responsibility_not_pending` |
| `rechazar_responsabilidad` | Rechaza ser responsable de un gasto. | `expense_not_found`, `responsibility_not_pending` |
| `salir_de_casa` | Sale de la casa. | `member_not_found`, `member_has_balance`, `last_admin` |
| `rotar_clave_casa` | Rota la clave de la casa. | `not_found`, `forbidden` |
| `actualizar_ingresos` | Guarda los ingresos de quien pregunta (cifrados). **Solo si entra D8.** | `not_found`, `validation` |
| `mis_ingresos` | Los ingresos de quien pregunta. **Solo si entra D8.** | `not_found` |
| `mis_dispositivos` | Los dispositivos de esta persona y qué les falta. | — |
| `dispositivos_casa` | Los dispositivos de las otras personas de la casa. | `not_found` |
| `estado_entrega` | «Hasta dónde ha llegado cada cambio». | — |
| `mis_cambios_rechazados` | Los cambios propios que no han contado, con su `code`. | — |
| `marcar_rechazado_visto` | Marca un cambio rechazado como visto (no se vuelve a enseñar). | `not_found` |
| `posibles_duplicados` | Los grupos de cambios que se parecen y cuentan. | `not_found` |
| `cambios_parecidos` | Los cambios que se parecen al borrador, antes de guardar. | `not_found`, `validation` |
| `descartar_duplicado` | Descarta un grupo de posibles duplicados (solo en este dispositivo). | `not_found` |
| `estado_compatibilidad` | Qué hay de una versión más nueva en este dispositivo. | — |

#### F5 · La cuenta personal

| Comando | Qué hace | Errores |
|---|---|---|
| `listar_contactos` | Los contactos de la cuenta personal. | — |
| `crear_contacto` | Crea un contacto. | `validation`, `contact_exists` |
| `renombrar_contacto` | Le cambia el nombre. | `contact_not_found`, `contact_exists` |
| `quitar_contacto` | Lo borra. | `contact_not_found`, `contact_has_debts` |
| `listar_deudas` | Las deudas, con filtro por estado, contacto o persona. | — |
| `obtener_deuda` | Una deuda con sus devoluciones. | `debt_not_found` |
| `crear_deuda` | Apunta una deuda (con una persona o con un contacto). | `validation`, `invalid_counterparty` |
| `aceptar_deuda` | La acepta (la otra parte). | `debt_not_found`, `cannot_decide` |
| `rechazar_deuda` | La rechaza. | `debt_not_found`, `cannot_decide` |
| `quitar_deuda` | La borra. | `debt_not_found`, `cannot_delete_debt` |
| `devolver_deuda` | Registra una devolución de la deuda. | `debt_not_found`, `debt_not_open`, `repayment_too_big` |
| `confirmar_devolucion_deuda` | La confirma (el acreedor). | `repayment_not_found`, `not_pending`, `cannot_decide` |
| `rechazar_devolucion_deuda` | La rechaza (el acreedor). | `repayment_not_found`, `not_pending`, `cannot_decide` |
| `resumen_cuenta` | Lo que me deben, lo que debo y el neto, con el desglose. | — |

#### F6 · Refinamientos del mes

| Comando | Qué hace | Errores |
|---|---|---|
| `listar_correcciones` | Las correcciones de nombre de la casa, con filtro por estado. | `not_found` |
| `listar_planes` | Los planes de pagos de la casa (con filtro por persona). | `not_found` |
| `poner_plan` | Pone un plan de pagos a una persona (un admin). | `forbidden`, `member_not_found`, `nothing_due`, `payment_plan_exists`, `installments_total`, `validation` |
| `cancelar_plan` | Cancela el plan de una persona. | `forbidden`, `payment_plan_not_found` |
| `precio_sugerido` | Lo que costó la última vez (para proponer un importe). | `expense_not_found` |
| `temporadas_gasto` | Las temporadas de un gasto variable (las **escriben** `crear_gasto` y `actualizar_gasto`, con su campo `seasons`; este comando solo las lee). | `expense_not_found`, `seasons_only_variable`, `validation` |
| `pedir_correccion_nombre` | Pide corregir el nombre de algo ya pagado. | `correction_pending`, `member_not_found`, `validation`, `invalid_name` |
| `aprobar_correccion_nombre` | La aprueba (otra persona). | `correction_not_found`, `correction_not_pending`, `own_correction` |
| `rechazar_correccion_nombre` | La rechaza. | `correction_not_found`, `correction_not_pending` |

#### F7 · Sincronizar sin servidor

| Comando | Qué hace | Errores |
|---|---|---|
| `crear_oferta_red_local` | Genera la oferta de WebRTC para el QR. | `not_supported`, `unexpected` |
| `aceptar_oferta_red_local` | Acepta la oferta y genera la respuesta. | `bad_offer`, `unexpected` |
| `leer_qr_red_local` | Lee el QR con la respuesta. | `bad_qr`, `unexpected` |

#### F8 · Tickets

| Comando | Qué hace | Errores |
|---|---|---|
| `leer_ticket` | Lee un ticket (foto o PDF) en el dispositivo: tienda, fecha, total y productos. | `bad_file`, `unreadable_ticket`, `unexpected` |
| `guardar_nombre_producto` | Recuerda el nombre que la persona pone a un producto (en su libro personal). | `validation`, `invalid_name` |
| `buscar_nombre_producto` | El nombre recordado de un producto. | — |
| `registrar_compra_con_productos` | Guarda el ticket: una compra por casa, con solo sus productos. **Sustituye a `registrar_compra` (F2) cuando el ticket trae productos**: sin productos se usa `registrar_compra`; con productos, esta. | `purchase_items_mismatch`, `purchase_too_many_items`, `not_found` |

#### F9 · Ajustes visuales y de accesibilidad

| Comando | Qué hace | Errores |
|---|---|---|
| `obtener_ajustes` | Los ajustes de esta persona. | — |
| `guardar_ajustes` | Los guarda (en la cuenta personal: valen en todos sus dispositivos). | `validation` |
| `restablecer_ajustes` | Vuelve a los de por defecto. | — |

### 3.4.1 Los errores que se añaden a un comando que ya existe

Un comando no cambia de forma, pero su **lista de errores crece** cuando una fase
posterior añade la regla que lo hace fallar. Así no se duplican comandos ni se miente
en la tabla de la fase en que nace.

| Comando (fase en que nace) | Errores que añade | Fase | Por qué |
|---|---|---|---|
| `crear_gasto`, `actualizar_gasto` (F1) | `seasons_only_variable` | F6 | Las temporadas se escriben con el gasto (campo `seasons`) y solo caben en los variables. |
| `quitar_miembro` (F1) | `member_has_balance` | F2 | Con pagos ya hay saldo: nadie se va de la casa con deuda. |
| `renombrar_casa`, `cambiar_reparto_casa`, `cambiar_porcentajes_casa`, `añadir_miembro`, `actualizar_miembro`, `quitar_miembro` (F1) | `forbidden` | F4 | Los roles se aplican en F4 (**D-C**): la casa y sus miembros son de admin. En el legado, `member_added` exige admin (`core/src/local/house.ts`, `canEmit`). |
| `quitar_miembro` (F1) | `last_admin` | F4 | La casa no puede quedarse sin admin. |
| `crear_gasto`, `actualizar_gasto`, `cambiar_reparto_gasto`, `dejar_gasto`, `quitar_gasto` (F1) | `forbidden` | F4 | El catálogo de gastos es de admin y de editor. |
| `confirmar_aportacion`, `rechazar_aportacion`, `confirmar_pago`, `rechazar_pago` (F2) | `not_treasurer`, `own_needs_other_treasurer` | F4 | En F2–F3 confirma quien usa el dispositivo; el tesorero llega con las cuentas. |
| `registrar_pago`, `registrar_compra` (F2) | `pot_needs_treasurer` | F4 | Pagar desde el bote con roles. |
| `registrar_devolucion` (F3) | `not_treasurer` | F4 | Devolver del bote con roles. |
| Todos los de F4 en adelante | `unauthorized` | F4 | Si la cuenta está bloqueada en este aparato. |
| Todos los que **escriben** en un libro | `update_required` | F4 | Si el libro necesita una versión más nueva (`book_requires`, §3.7). |

**Y dos que valen desde F1** y no se repiten en cada fila:

- **`invalid_name`** lo devuelven todos los comandos que reciben un nombre
  (`crear_casa`, `renombrar_casa`, `añadir_miembro`, `actualizar_miembro`,
  `crear_gasto`, `actualizar_gasto`, `crear_reserva`, `actualizar_reserva`,
  `crear_contacto`, `renombrar_contacto`, `firmar_mi_nombre`,
  `pedir_correccion_nombre`, `guardar_nombre_producto`), con `campos`
  apuntando al campo. **El límite de cada uno es el suyo** (**D-W**).
- **`validation`** lo devuelven todos los comandos que reciben datos: es el código
  genérico de «Datos no válidos», con `campos` por campo.

### 3.4.2 El límite de cada nombre

**El límite de un nombre no es el mismo en todos los sitios**, y el mapa **no puede
unificarlo por su cuenta**: en el legado cada comando tiene el suyo, y si el port
aplicara uno solo **rechazaría nombres que la versión anterior sí aceptaba**.

Por eso el límite **no se pone aquí**: vive **en el modelo**, en la duda **D-W** de
`docs/mapa/dominio.md` §11, que es donde está la tabla **comando por comando** (con
el límite heredado del legado, de dónde sale y qué `code` usa cada uno).

Lo que sí es de esta arquitectura:

- **El `code` es uno solo para todos**: `invalid_name`, con `campos` señalando **qué
  campo** es el que no vale. Los que el legado devolvía con otro `code`
  (`expense_not_found`, `validation`) usan aquí `invalid_name`, porque es **nuevo**
  (§3.3).
- **Los límites que propone D-W**: los de la persona (1 a 60) y del contacto (1 a 80)
  **conservan** el del legado, y los del gasto, la reserva y la corrección de nombre
  **heredan** el suyo («solo no vacío»); los que el legado no limitaba (el nombre de
  la casa, el que el admin pone a un miembro) y los nuevos del port (el producto)
  reciben el de 60. **Si D-W se decide en contra, cambia aquí lo que hace el
  comando, no el nombre del `code`.**

### 3.5 El total

**129 comandos** repartidos así: F1 → 22, F2 → 22, F3 → 15, F4 → 37, F5 → 14,
F6 → 9, F7 → 3, F8 → 4, F9 → 3.

Cada fila de §3.4 es **un** comando (uno solo, con su nombre solo): así la lista se
puede contar con un script y no hay filas que esconden dos nombres.

> **De dónde sale el total.** Las **129** filas son las que hay en §3.4, contando
> las que dependen de una decisión pendiente (se marcan en su fila y en el punto
> siguiente). Si alguna de esas se decide en contra, el total baja en uno y en la
> fase que le toca: son **5** las que dependen de algo pendiente —
> `cambiar_reparto_gasto` (F1, hasta que **D-L** traiga los gastos `assigned`),
> `acciones_disponibles` (F1, la recomendación de **A-9**), y
> `actualizar_ingresos`, `mis_ingresos` y `cambiar_solo_lo_suyo` (F4, solo si
> entra **D8**). Con las cinco: **129** (F1 → 22, F4 → 37). Sin `acciones_disponibles`:
> **128** (F1 → 21). Sin las tres de D8: **126** (F4 → 34). Sin ninguna: **124**
> (F1 → 20, F4 → 34).
>
> **Cómo se comprueba.** Las filas de §3.4 se cuentan con un script, no a mano:
> una fila por comando, con la fase en la cabecera de su bloque. Si el script y
> esta cifra no coinciden, **manda el script** y esta línea es la que hay que
> arreglar.

**Todo `kind` del catálogo de cambios** (`docs/mapa/dominio.md`, §5) tiene un comando
que lo escribe, salvo **`book_requires`**, que lo firma el núcleo y no la persona
(§3.7). **La correspondencia es por convención**, y así se puede comprobar con un
script: `crear_gasto` → `expense_created`, `actualizar_gasto` → `expense_updated`,
`quitar_gasto` → `expense_deleted`, `cambiar_rol` → `member_role_changed`,
`cambiar_participacion` → `member_participation_changed`, `saltar_cargo` →
`charge_skipped`, `rehacer_cargo` → `charge_unskipped`, `aplazar_cargo` →
`charge_postponed`, `quitar_aplazamiento` → `charge_unpostponed`,
`registrar_aportacion` → `contribution_created`, `confirmar_aportacion` →
`contribution_confirmed`, `registrar_pago` → `payment_created`, `confirmar_pago` →
`payment_confirmed`, `crear_deuda` → `debt_created`, `aceptar_deuda` → `debt_accepted`,
`devolver_deuda` → `repayment_created`, `crear_reserva` → `reserve_created`,
`apartar_dinero` → `reserve_deposit`, `usar_reserva` → `reserve_use`,
`emergencia_reserva` → `reserve_emergency`, `crear_contacto` → `contact_created`,
`renombrar_contacto` → `contact_renamed`, `quitar_contacto` → `contact_deleted`,
`pedir_correccion_nombre` → `name_correction_requested`, `aprobar_correccion_nombre` →
`name_correction_approved`, `rechazar_correccion_nombre` → `name_correction_rejected`,
`poner_plan` → `payment_plan_created`, `cancelar_plan` → `payment_plan_cancelled`,
`crear_cuenta` → `house_created` (la cuenta crea la casa), `renombrar_casa` →
`house_renamed`, `cambiar_porcentajes_casa` → `house_shares_changed`,
`cambiar_reparto_casa` → `house_split_changed`, `cambiar_solo_lo_suyo` →
`house_own_only_changed`, `crear_invitacion` → `invite_created`, `revocar_invitacion`
→ `invite_revoked`, `rotar_clave_casa` → `key_rotated`, `salir_de_casa` →
`member_left`, `quitar_miembro` → `member_removed`, `vincular_cuenta` →
`person_linked`, `ayudar_recuperar` → `person_rekeyed`, `actualizar_ingresos` →
`income_updated`, `cambiar_tesorero` → `member_treasurer_changed`,
`cambiar_rol` → `demotion_scheduled` (al degradar a un admin), `cancelar_baja_admin`
→ `demotion_cancelled`, `registrar_devolucion` → `refund_created`,
`registrar_compra` → `charge_created`, `cambiar_reparto_gasto` →
`allocations_updated`, `guardar_nombre_producto` → `short_name_saved`,
`quitar_deuda` → `debt_deleted`, `aceptar_responsabilidad` → `responsibility_changed`
(lo mismo `rechazar_responsabilidad`),
`guardar_ajustes` → `settings_changed`, `modo_excedente` →
`member_surplus_changed`, `actualizar_aportacion` → `contribution_updated`,
`rechazar_aportacion` → `contribution_rejected`, `quitar_aportacion` →
`contribution_deleted`, `rechazar_pago` → `payment_rejected`, `quitar_pago` →
`payment_deleted`, `rechazar_deuda` → `debt_rejected`, `confirmar_devolucion_deuda` →
`repayment_confirmed`, `rechazar_devolucion_deuda` → `repayment_rejected`,
`actualizar_reserva` → `reserve_updated`, `quitar_reserva` → `reserve_deleted`.
Y los que su fila dice de otra manera: `añadir_miembro` → `member_added`,
`entrar_en_casa` → `invite_used`, `aceptar_entrada` → `member_joined`,
`firmar_mi_nombre` → `member_profile`. Los tres últimos, además, lo dicen **en su
propia fila** de §3.4. Los que dependen de una decisión pendiente van marcados en su fila:
`cambiar_reparto_gasto` (hasta que **D-L** traiga los gastos `assigned`),
`actualizar_ingresos`, `mis_ingresos` y `cambiar_solo_lo_suyo` (solo si entra
**D8**, que los deja pendientes y dice que, si entran, sería en una fase posterior
a F4), y **`acciones_disponibles`** (una **propuesta** que hay que aprobar: es la
recomendación de **A-9**, y sin ella la interfaz no puede saber por qué una acción
está deshabilitada).

**Los seis que faltaban del API del legado**: `obtener_cargo`, `obtener_aportacion`,
`listar_reservas` y `listar_correcciones` los llama la interfaz de la versión anterior
(`app/src/`) y no estaban en la lista; `quitar_gasto` y `obtener_pago` están en su API
y su interfaz no los llama (van marcados en su fila).

**Lo que la interfaz NO tiene**: ningún comando de cálculo suelto. No hay
`calcular_reparto`, ni `sumar_saldo`, ni `formatear_importe`. La interfaz pide lo que
quiera ver y el backend se lo da **ya calculado**.

### 3.6 Los huecos del legado: comandos que no tienen equivalente

Al inventariar la API del núcleo TypeScript (`core/src/local/client.ts`) salen
cinco cosas que el roadmap **exige** y que el legado **no expone** por el
`LocalClient` (o que exponía de otra manera). En Rust hay que escribirlas (o sacarlas
de donde están):

| Qué | Dónde está en el legado | Qué hay que hacer |
|---|---|---|
| **El listado del historial de la casa** | `core/src/local/history.ts` → `history(houseId, deps)`, que devuelve `HistoryPage`. **No** está en `LocalHistoryApi` (que solo tiene `delivery`, `similar`, `possibleDuplicates` y `myRejected`, los cuatro de F4). | El comando `historial_casa` de F2 es **nuevo**: no hay equivalente que portar. |
| **La copia de seguridad** | `core/src/local/backup.ts` → `exportBackup` / `importBackup`, con su `BACKUP_VERSION` y el error `backup_newer_version`. Es un módulo aparte. | Los comandos `exportar_copia` / `importar_copia` / `borrar_dispositivo` de F2 son **nuevos**. |
| **La cuenta real y el acceso** | `core/src/local/account.ts` (`createAccount`, `unlock`, `lock`, `changePassword`, `personCode`, `recoveryFile`, `enterWithFile`) y `core/src/local/trusted.ts` (`setTrustedContact`, `helpRecover`). **No** están en el `LocalClient`. | Los comandos de F4 son **nuevos**. |
| **El reloj con desfase** | `core/src/local/clock.ts` → `createTrustedClock`, con `now`, `isSuspect`, `serverAt`, `setServerAt`, `cargar`. | En Rust es un módulo (`clock`), no un sub-objeto de la API. |
| **«Estoy al día» y la hora del servidor** | `core/src/local/client.ts` → `compat.confirmUpToDate` / `compat.clearUpToDate` y `reloj.setServerAt`, a los que llama la **interfaz** del legado después de leer `version.json` por su cuenta (`app/src/sesion.tsx`). | **No hay comando**: en el port la red vive en el backend. `cdc-sync` lee `version.json`, guarda la hora del servidor (el desfase) y confirma o quita el «al día» en el almacén. La interfaz solo ve `estado_compatibilidad`. |

### 3.7 Los `code` de la maquinaria (no son errores de una acción)

Los ve la interfaz, pero **no son fallos de lo que la persona ha pedido**: son
fallos de la propia maquinaria. La interfaz los reconoce **por su nombre** y
**no los traduce**.

| `code` | Qué es |
|---|---|
| `unknown_kind` | El reductor no conoce ese tipo de suceso. **No** es un rechazo: el suceso se guarda y no cuenta (es «de una versión más nueva»). |
| `noop` | El suceso **no tuvo efecto** (lo mismo hecho dos veces). Va a la lista de «noops», no a la de rechazos. |
| `network` | Fallo de red (no hubo respuesta). |
| `unexpected` | Error no clasificable (también, que no se haya podido guardar). |
| `offline`, `closed`, `mailbox_full`, `not_encrypted` | Errores del cliente de popdata. |
| `book_requires` | El libro necesita una versión más nueva: **no se puede escribir** en él. |

### 3.8 Los rechazos del plegado: un solo vocabulario

En el legado, el reductor rechazaba con un `code` **interno** y la tabla
`RECHAZOS` lo traducía al `code` de la API. En Rust **no hay dos vocabularios**:
el reductor usa **el mismo `code` de la API** desde el principio, y el `Rejected`
que deja (§3.2) lleva ese `code`. Los cuatro internos del legado **no existen** en
Rust; esta es su equivalencia, por si se porta una regla suya:

| `code` interno del legado | `code` de la API (el que ve la interfaz) |
|---|---|
| `not_admin` | `forbidden` |
| `not_editor` | `forbidden` |
| `not_trusted_contact` | `forbidden` |
| `not_member` | `member_not_found` |

Los demás rechazos **ya usan** el `code` de la API directamente (`not_creator`,
`last_admin`, `own_decision`, `not_pending`, `not_treasurer`,
`own_needs_other_treasurer`, `own_correction`, `not_assigned`,
`expense_not_found`, `charge_not_found`, `payment_not_found`,
`contribution_not_found`, `allocation_not_member`, `responsible_not_member`,
`charges_mixed`, `charge_already_paid`, `payer_not_member`,
`pot_needs_treasurer`, `no_participants`, `purchase_not_found`,
`purchase_mismatch`, `charge_not_planned`, `charge_not_skipped`,
`charge_not_postponed`, `correction_pending`, `correction_not_pending`,
`correction_not_found`, `refund_too_big`, `reserve_not_found`,
`reserve_insufficient`, `pot_insufficient`, `reserve_not_empty`,
`payment_plan_exists`, `installments_total`, `payment_plan_not_found`,
`seasons_only_variable`, `contact_not_found`, `contact_exists`,
`contact_has_debts`, `debt_not_found`, `repayment_not_found`, `cannot_decide`,
`debt_not_open`, `repayment_too_big`, `validation`).

---

## 4. Los puntos de extensión: qué deja F1 preparado para F4

Esta es la parte que evita que F4 obligue a reescribir F1. **No se implementan en
F1-F3**: se dejan los **huecos** y los **tipos**, con valores por defecto.

| Punto | Cómo queda en F1-F3 | Cómo lo usa F4 |
|---|---|---|
| **`Event.author`** | Es el `personId` **local** del dispositivo (un UUID v4 cualquiera). El **tipo** ya es el definitivo (`PersonId`). | Es el `personId` de la persona real. |
| **`Event.device`** | Es el `deviceId` local. El **tipo** ya es el definitivo (`DeviceId`). | El `deviceId` real, que va **dentro de lo firmado**. |
| **`Event.sig`** | El campo **existe**, con el tipo de la firma, pero va **vacío** (`Option`). | Firma Ed25519 del JSON canónico del evento sin `sig`. **La forma del evento no cambia.** |
| **`Event.book`** | Es una **cadena opaca** con un prefijo (`house:`), **no** un enum cerrado. | Se añaden `me:` y `pair:` sin tocar el motor. |
| **La rejilla de eventos** | Un libro = **un** registro con todos sus eventos. | Un evento por fila: la **migración** está prevista desde el diseño del esquema v1. |
| **`Miembro.role`** | Se guarda con su valor por defecto. Nadie lo lee. | Se aplica: F4 no reescribe la historia de las casas de F1. |
| **`Miembro.isTreasurer`** | Se guarda con `false`. | Pasa a ser un permiso real. |
| **`Miembro.participates`** | El campo existe desde F1 y lo cambia `cambiar_participacion` (F1). | Sigue siendo lo que decide si alguien entra en el reparto. |
| **El reloj** | No hay módulo `clock`: el `now` lo **inyecta** el comando (el reloj del aparato). | Nace el módulo `clock`, con la implementación del servidor con desfase. **El dominio no cambia.** |
| **El `period`** | Los eventos que lo necesitan llevan `period` opcional. | Es el patrón para que ningún mes dependa de la hora. |
| **`book_requires`** | El motor de libros **reconoce el `kind`** desde F1 (no está en el `REGISTRY` de sucesos: ningún reductor lo pliega y así no sale en el historial, como en el legado). | F4 lo emite de verdad. |
| **El registro de `kind`** | La tabla de `kind` que conoce esta versión, por **tipo de libro**. | Es lo que decide si lo que llega es «de una versión más nueva». |
| **Los ids quemados** | Viven en el **almacén local** (F1-F3). | Se **migran** al libro de la casa, para que todos los dispositivos coincidan. |
| **El almacén** | Un `trait Store` con dos implementaciones. | La misma interfaz + la sincronización por encima. |
| **El `CORE_PROTOCOL`** | Empieza en **1**, con su tabla de subidas. | Sube con cada `kind` o libro nuevo. |

**El patrón común**: todo lo que F4 necesita está **ya en la forma**, con un valor
neutro. F4 **rellena**, no **cambia**.

### 4.1 Lo que NO se prepara (a propósito)

- **No** se implementa la firma ni el cifrado en F1-F3: son código muerto hasta F4, y el
  código muerto se pudre.
- **No** se implementa el buzón ni los canales.
- **No** se preparan los libros `me:` y `pair:` más allá del **nombre opaco**: su
  contenido es de F5, y adelantarlo sería inventar requisitos.

---

## 5. Las fases y los crates

| Fase | `cdc-domain` | `cdc-calc` | `cdc-store` | `cdc-crypto` | `cdc-sync` | `cdc-tapi` | Versión del esquema | Nivel del protocolo (`proto`) |
|---|---|---|---|---|---|---|---|---|
| **F1** | ✅ (money, period, split, ids, event, book, house, expense, charge, error) | ✅ | ✅ (v1) | ⬜ (vacío) | ⬜ (vacío) | ✅ | 1 | 1 |
| **F2** | ✅ (+payment, contribution, balance) | ✅ | ✅ (v2) | ⬜ | ⬜ | ✅ | 2 | 2 |
| **F3** | ✅ (+quota, reserve, refund) | ✅ | ✅ (v3) | ⬜ | ⬜ | ✅ | 3 | 3 |
| **F4** | ✅ (+account, invite, clock) | ✅ | ✅ (v4, rejilla de eventos) | ✅ | ✅ | ✅ | 4 | 4 |
| **F5** | ✅ (+contact, debt) | ✅ | ✅ (v5) | ✅ | ✅ | ✅ | 5 | 5 |
| **F6** | ✅ (+plan, season, name_correction) | ✅ | ✅ (v6) | ✅ | ✅ | ✅ | 6 | 6 |
| **F7** | ✅ (nada nuevo) | ✅ | ✅ (sin cambio) | ✅ | ✅ (+local_net) | ✅ | 6 | 6 |
| **F8** | ✅ (+ticket) | ✅ | ✅ (sin cambio; v7 con **D-A**, solo el número) | ✅ | ✅ | ✅ (+tickets) | 6 | 7 |
| **F9** | ✅ (+settings) | ✅ | ✅ (sin cambio) | ✅ | ✅ | ✅ (+settings) | 6 | 7 |

**F7 no toca el dominio**: es un canal más en `cdc-sync`. **F8 no cambia el
esquema**: el ticket se lee en el dispositivo y lo que sale es una compra
(como cualquier otra). **F9 no toca las cuentas**: son ajustes de
presentación, y si van en el dispositivo, tampoco cambian el esquema.

**Las dos últimas columnas.** El **nivel del protocolo** sube cuando una versión
añade un `kind` (F8: `short_name_saved`); la **versión del esquema** solo sube
cuando cambia el almacén. Con la propuesta de **D-A** (un solo número) **son la
misma columna**: el esquema sube a 7 en F8 con una migración `6 → 7` que solo
sube el número, y F9 se queda en 7. Si D-A no se acepta, la versión del esquema
se queda en 6 desde F6 y el nivel sube a 7 en F8. El `proto` de cada `kind`
está en el catálogo de `docs/mapa/dominio.md`, §5.

---

## 6. Las reglas de las pruebas

Cada fase, al cerrarse, tiene que tener en verde:

1. **Pruebas unitarias del dominio**: el plegado y los cálculos, sin almacén y sin red.
   La regla del dinero se comprueba con las cifras **calculadas a mano**.
2. **Pruebas del almacén**: la migración desde la versión anterior, con un almacén de
   ejemplo **congelado** (`cdc-fixtures`).
3. **Pruebas de la interfaz contra el backend real**: cada pantalla consume un comando
   de verdad (no un mock).
4. **Pruebas de extremo a extremo** de los recorridos de la fase.
5. **El grafo de dependencias**: una prueba que falla si un crate de una fase
   posterior se importa desde uno anterior.
6. **En F4**, además: las pruebas del cliente de popdata contra el **servidor de
   verdad** (la imagen fijada, D5), y la **prueba de convergencia** (siete personas,
   diez dispositivos, semillas fijas).

**El dinero se comprueba con las cifras a mano**, nunca con el propio código: un test
que calcula lo esperado con la función que prueba no prueba nada.

---

## 7. Lo que se descarta del legado y por qué

| Se descarta | Por qué |
|---|---|
| El **servidor de Deno** y su API HTTP | El port es local (F1-F3) y con popdata (F4). El backend es Rust, no una API REST. |
| La **base de datos relacional** (Prisma) | El estado se deriva de un registro de cambios (D2). |
| Los **puntos de la API** (`/api/houses/:id/expenses`…) | Se sustituyen por **comandos de Tauri**. |
| El `Store` en **IndexedDB** | En Tauri el almacén es **SQLite** en el disco del aparato. |
| El **OCR en el navegador** (`tesseract.js`) | En F8 el OCR es **nativo** (Rust), no JavaScript en un `canvas`. |
| Los **`ApiError` con su `status` HTTP** | El port define `ErrorDeDominio` con su `code` estable. El `status` no aporta nada sin HTTP. |
| El **`instanceId`** del servidor | No hay servidor de cuentas. |
| La **cola de la interfaz** (`loading` en React) | La gestiona la interfaz, pero **el estado de carga no es un dato del dominio**: no hay comando para eso. |
| El **libro `plan:`** | El plan de pagos **vive en el libro de la casa** (es de una casa, no un espacio compartido aparte). |

**Lo que se hereda tal cual**: los `code` de error y sus textos, las reglas de quién
puede qué, el método del resto mayor, la máquina de estados del registro de cambios y
las reglas 1 a 8 de «Crecer sin rehacer» (`docs/legado-ts/tasks/E-diseno.md`).

---

## 8. Las dudas para Gabriel

Las dudas del **modelo** están en `docs/mapa/dominio.md`, §11 (D-A a D-X). Las de la
**arquitectura**, aquí (A-1 en adelante).

### A-1 · ¿Ocho crates desde F1 o menos?

**La duda.** Con ocho crates desde F1 se cumple la arquitectura, pero el primer día hay
mucho andamiaje para un producto que aún no existe. Con un solo crate se empieza más
rápido y se divide cuando el crate pese.

**Lo que hay que decidir.** ¿Se levanta el workspace con los ocho crates desde F1, o se
empieza con `cdc-domain` + `cdc-store` + `cdc-calc` + `cdc-tapi` y se añaden `cdc-crypto`
y `cdc-sync` en F4?

**Mi recomendación**: **los ocho desde F1**, pero `cdc-crypto` y `cdc-sync` **vacíos de
contenido** (solo el `Cargo.toml` y el módulo raíz), con su contenido en su fase. El
coste es de dos ficheros; el beneficio es que **los límites ya existen** cuando se
muevan los módulos, y que la regla «el dominio no depende del almacén» se cumple por
estructura y no por goodwill. `cdc-fixtures` es solo datos: también se crea en F1,
porque los almacenes congelados nacen con F1.

### A-2 · ¿SQLite o un almacén de eventos propio?

**La duda.** El estado no son tablas, así que SQLite parece sobrado. Pero SQLite da
**transacciones** (el «todo o nada» del guardado), que es un requisito de la
sincronización. Es la duda **D-J** de `docs/mapa/dominio.md`, vista desde el lado de
la arquitectura.

**Lo que hay que decidir.** ¿Se usa SQLite (con `rusqlite` o `sqlx`) desde F1, o se
escribe un almacén de ficheros propio (como el `Store` del legacy, con el libro entero
en un JSON) y se migra a SQLite en F4?

**Mi recomendación**: **SQLite desde F1**, con la tabla de eventos como un **texto**
(JSON canónico) en F1-F3, y una fila por evento en F4. Así se aprovechan las
transacciones desde el principio (que es lo que F4 necesita) sin comprometerse con el
modelo de datos antes de tiempo. El `trait Store` permite cambiar la implementación
sin tocar el dominio, y la prueba de migración del roadmap pide «un almacén con
migraciones»: eso **es** SQLite.

### A-3 · ¿Los comandos, en castellano o en inglés?

**La duda.** Tauri expone los comandos por su nombre de función. La interfaz es
TypeScript; el legacy usaba `houses.list` (inglés).

**Lo que hay que decidir.** ¿`crear_gasto` o `create_expense`?

**Mi recomendación**: **castellano**, como el resto del proyecto (los módulos de
`cdc-domain`, los `code` heredados del legacy y los textos). El coste es que la
interfaz y el backend hablan un idioma raro para el ecosistema; la ventaja es que los
dos lados del proyecto usan el mismo vocabulario, y **el vocabulario es lo primero que se
equivoca cuando hay dos**. Los nombres de los crates y de los tipos que **son formato**
(`Event`, `BookId`, `PersonId`, `DeviceId`) sí van en inglés, como el legacy; los tipos
que **cruzan la interfaz** van en castellano, como los comandos (`ErrorDeDominio`,
`Importe`, `DetalleDeCampo`, `Gasto`). Lo que se habla con la persona va en castellano.

### A-4 · ¿Los comandos devuelven estructuras anidadas o «planas»?

**La duda.** El legacy devolvía tipos anidados (`Balance` con `people` dentro).
Tauri serializa a JSON: anidar es cómodo, pero obliga a la interfaz a leer campos
anidados.

**Lo que hay que decidir.** ¿`saldo_casa` devuelve `{ pot_cents, pot_reserved_cents,
people: [...] }` (anidado) o una lista plana de líneas?

**Mi recomendación**: **anidado**, como el legacy. La forma de la respuesta es la misma
que la del dominio, y no obliga a la interfaz a aplanar y reagrupar.

### A-5 · ¿Dónde vive el idioma activo?

**La duda.** Los mensajes de error del backend están en castellano (el contrato). El
catalán y el inglés los traduce la interfaz.

**Lo que hay que decidir.** ¿El backend tiene una lista de mensajes por idioma (y
traduce), o el backend responde en castellano y la interfaz traduce por su cuenta?

**Mi recomendación**: **el backend responde en castellano y la interfaz traduce por
`code`**, no por texto. La interfaz tiene un mapa `code → texto` por idioma, con el
castellano del backend como valor por defecto. Si el backend tradujera, habría que
volver a publicar el binario para cambiar un texto, y el catálogo de traducciones
quedaría partido en dos.

### A-6 · ¿Los datos del ticket se guardan como campo de la compra o como entidad aparte?

**La duda.** El ticket mixto reparte sus productos entre casas. Cada casa recibe una
compra con sus productos. El nombre acortado va en el libro personal de quien lo
nombró.

**Lo que hay que decidir.** ¿Los productos de una compra son un **campo opcional** del
evento de la compra (como propone el legacy, `items`), o una **entidad aparte** con su
propio `kind` de evento?

**Mi recomendación**: **campo opcional** del evento de la compra (`items`), como en el
legacy (`L8`). Es una lista pequeña (máximo 200) que solo tiene sentido junto a la
compra. Una entidad aparte obligaría a plegar dos cosas que siempre van juntas.

### A-7 · ¿El `plan:` es un libro o no?

**La duda.** El roadmap y el legado tienen el plan de pagos **dentro** del libro de la
casa (es de una casa: lo pone un admin de esa casa y lo ven el admin y la persona).
Pero `E-diseno.md` habla de un «espacio» `plan:` para otros usos (una acampada, una
cena), que **no** están en el roadmap.

**Lo que hay que decidir.** ¿Se reserva el prefijo `plan:` para el futuro, o se elimina
del modelo?

**Mi recomendación**: **se reserva el prefijo, sin usarlo**. El campo `Event.book` es una
**cadena opaca** con prefijo: reservar `plan:` cuesta una línea y evita que, si algún día
aparece un espacio de ese tipo, haya que cambiar el formato del evento. En el catálogo de
`docs/mapa/dominio.md` §5 **no** hay ningún `kind` de libro `plan:`: está reservado, no
usado.

### A-8 · ¿`cdc-calc` es un crate aparte o un módulo de `cdc-domain`?

**La duda.** El plegado es lógica pura: podría vivir en `cdc-domain` (como hace el
legacy, donde `fold*` está junto al estado) o en un crate aparte.

**Lo que hay que decidir.** ¿`cdc-calc` existe, o el plegado va dentro de `cdc-domain`?

**Mi recomendación**: **crate aparte**. Tres razones: (1) el plegado es lo **más caro**
de probar (convergencia, siete personas y diez dispositivos) y conviene poderlo
compilar y medir aparte; (2) permite **cachear** el estado plegado sin tocar el dominio;
(3) hace explícita la frontera «las reglas viven en `cdc-domain`; el cálculo de sus
resultados, en `cdc-calc`». **Contra**: son casi la misma cosa y la separación es
discutible. Si Gabriel prefiere menos crates, `cdc-calc` puede ser un módulo de
`cdc-domain` sin cambiar nada más de este documento.

### A-9 · ¿De dónde sale el «esto no se puede hacer y por qué»?

**La duda.** El contrato de estados (`docs/mapa/dominio.md`, §10) dice que el estado
«deshabilitado» lo decide el backend con su motivo, y `docs/uml/F0/backend.md` §7 lo
dibuja. En los comandos que ya están decididos **no hay ninguno que lo devuelva**:
con lo que hay, la interfaz tendría que deducirlo del estado (`status: "paid"` → no
se puede saltar), y eso es decidir una regla de negocio en el frontend, que el roadmap
prohíbe.

**Lo que hay que decidir.** De dónde sale el «no se puede y por qué».

**Mi recomendación**: **un comando**, `acciones_disponibles` (F1), que devuelve por cada
cosa su lista de `{ accion, habilitada, motivo }`, con el `motivo` **igual al `message`**
que daría el comando si se llamara. Cada fase añade las suyas a la lista; los formularios
no se deshabilitan: se validan al guardar y el error va a su campo.

**Cómo queda en el mapa mientras tanto.** El comando **está escrito** en la lista de
§3.4 (la fila `acciones_disponibles`, con sus errores) y **marcado** en §3.5 como
dependiente de esta decisión: es una **propuesta por aprobar**, no una fila firme. Si
se aprueba, se queda; si no, **se borra la fila de §3.4** y el total de §3.5 pasa de
**129** a **128** (y F1 de 22 a 21). Hasta que se decida, el mapa asume que se
aprueba, porque si no el estado «deshabilitado» de §10 no tiene de dónde salir.
**Contra**: es una llamada más por pantalla y hay que mantener la lista de acciones junto
a las reglas. La alternativa —que la interfaz lo deduzca del estado— está prohibida.

### A-10 · ¿El límite de un nombre es el mismo en todas partes?

**La duda.** Un `code` nuevo del port es `invalid_name` («el nombre no vale»), pero
**el legado no tiene un solo límite de nombre**: cada comando usa el suyo. El mapa
no puede unificarlos por su cuenta, porque unificar **estrecharía** los contactos
(de 80 a 60) y **ampliaría** los gastos, las reservas y las correcciones (que el
legado solo exigía no vacíos).

**Lo que hay que decidir.** ¿Se **heredan** los límites del legado (que es lo que
propone **D-W**, en `docs/mapa/dominio.md` §11, donde está la tabla **comando por
comando**) o se **unifican** en uno solo?

**Mi recomendación**: **heredarlos**, y ponerles a los que el legado no limitaba
el límite del nombre de la persona (1 a 60). Unificar es más simple de explicar y
de mantener; heredar es lo que **no rompe** a nadie, y el roadmap dice que donde el
legado y el roadmap no coincidan **manda el roadmap**… pero aquí no hay contradicción:
el roadmap no habla de los límites de los nombres. Como no está en el roadmap, es
**duda**, no decisión.

**Lo que cambia si se decide por unificar.** El `code` no cambia (`invalid_name`): lo
que cambia es el **número** de la tabla de **D-W** y el texto del `message`
(«El nombre no vale (1 a 60 caracteres)»).

---

## 9. El resumen para quien apruebe

1. **Ocho crates**: `cdc-domain` (puro), `cdc-calc`, `cdc-crypto`, `cdc-store`,
   `cdc-sync`, `cdc-tapi`, `cdc-app` y `cdc-fixtures`. Las dependencias van en un solo
   sentido (`cdc-tapi → cdc-sync → cdc-store → cdc-domain`) y **`cdc-domain` no lee el
   reloj, ni el almacén, ni la red**: todo se le inyecta.
2. **El estado se deriva**: el plegado es una función pura, la unidad de prueba central.
3. **129 comandos** de Tauri, repartidos por fase, todos con `Result<T, ErrorDeDominio>`
   y un `code` estable heredado del legacy. Los errores de un comando **crecen** con las
   fases sin cambiar el comando (§3.4.1).
4. **El dinero viaja con su texto**: `Importe { cents, text }`. La interfaz **pinta** el
   texto y **compara** el número, y **nunca formatea**.
5. **La interfaz no calcula nada**: no hay ningún comando de cálculo suelto.
6. **F1 deja preparado F4** con quince puntos de extensión (autor, aparato, firma,
   tipo de libro, rejilla de eventos, rol, tesorero, participación, reloj, `period`,
   `book_requires`, registro de `kind`, ids quemados, `trait Store`, `CORE_PROTOCOL`):
   todos con la **forma** puesta y el valor **neutro**.
7. **Quedan 10 dudas** de arquitectura (§8) y 24 del modelo (`docs/mapa/dominio.md`, §11).
   Las que más cambian el código: **D-A** (un solo número de versión o dos), **D-B** (la
   forma que devuelve F1: total y conceptos, o ya la cuota), **D-U** (el id del
   cargo de una compra), **D-V** (qué pasa con lo pagado al dejar o borrar un gasto) y
   **A-2** (SQLite desde el principio).

## 10. Los documentos que siguen

- `docs/mapa/dominio.md`: las entidades, las identidades estables, el catálogo del
  registro de cambios y las dudas del modelo.
- `docs/mapa/seguridad.md`: el modelo de amenazas de toda la app — qué se
  protege, de quién y con qué medida — y las **siete cosas que hay que corregir
  en este documento antes de F1** (§7 de ese mapa).
- `docs/uml/F0/`: los diagramas.

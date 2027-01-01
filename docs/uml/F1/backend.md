# UML · F1 · El backend de la fase: componentes, contratos y reglas

Estado: para revisión de M3 y aprobación de Gabriel.
Fecha: 28 de diciembre de 2026.
Complemento de `docs/uml/F1/dominio.md` (el modelo) y `docs/uml/F1/crecimiento.md` (cómo
crece cada pieza). Recorta `docs/uml/F0/backend.md`, sin contradecirlo.

Los diagramas son **Mermaid**, como en el UML de F0: texto, revisable en el diff y
dibujable en GitHub sin ninguna herramienta.

**De dónde sale.** La lista de comandos y sus errores es la de
`docs/mapa/arquitectura.md` §3.4 (la fuente única); las formas de las entidades, la de
`docs/mapa/dominio.md` §4 y §5.2; los requisitos de seguridad, los de
`docs/mapa/seguridad.md` §5.1 y §8.1. **Este documento no repite esas listas**: las
**enlaza**, para que no se desincronicen.

---

## 1. Lo que F1 es y lo que F1 no es

| | |
|---|---|
| **F1 es** | Una casa, sus personas, el catálogo de gastos, el reparto del mes y el almacén local con esquema versionado (versión 1). **Todo en el aparato**: sin red, sin cuentas y sin reloj que mande. |
| **F1 no es** | Lo pagado (F2), la cuota del mes (F3), las cuentas y la sincronización (F4). |
| **F1 no tiene** | **Red.** **Cuentas.** **Errores de permisos** (en F1–F3 nadie lee los roles: D-C). **Errores de tiempo** (el periodo lo pasa la interfaz). **Reloj que mande**: el dominio no lee el reloj; el comando inyecta el `now` del aparato, y ese `now` solo decide hasta qué mes se generan los cargos (duda **F1-D32**). |
| **La regla de la interfaz** | La interfaz **presenta y llama**. Ni una cifra se calcula en el frontend (F1-R5). |

> **Por qué no hay `forbidden` en F1.** `docs/mapa/arquitectura.md` §3.4 lo dice:
> «en F1–F3 nadie lee los roles (D-C), así que `forbidden`, `not_treasurer`,
> `own_needs_other_treasurer` y `pot_needs_treasurer` llegan en F4». El `role` lo escribe
> `member_added` y el `isTreasurer` lo pone el plegado (duda **F1-D31**): **nadie los
> lee** en F1.

## 2. Los componentes: los crates y los módulos de F1

```mermaid
flowchart TB
    subgraph APP["cdc-app · la app de Tauri"]
        A1["ui/ (React)<br/>presenta y llama"]
    end
    subgraph TAPI["cdc-tapi · la capa de comandos"]
        T1["commands<br/>houses · members · expenses · charges"]
        T2["errors<br/>ErrorDeDominio"]
        T3["session<br/>periodo · idioma · persona"]
        T4["boot<br/>abrir · migrar · comprobar"]
    end
    subgraph CALC["cdc-calc · el plegado"]
        C1["fold_house"]
        C2["fold_expenses"]
        C3["charges_of"]
    end
    subgraph STORE["cdc-store · el almacén"]
        S1["schema"]
        S2["migrations"]
        S3["books"]
        S4["events"]
        S5["meta"]
        S6["burned_ids"]
    end
    subgraph CORE["cdc-domain · el dominio puro"]
        D1["house"]
        D2["expense"]
        D3["charge"]
        D4["split"]
        D5["money"]
        D6["period"]
        D7["book"]
        D8["event"]
        D9["ids"]
        D10["error"]
    end

    A1 -->|"invoke"| T1
    T1 --> T2
    T1 --> T3
    T4 --> STORE
    T1 --> CALC
    T1 --> STORE
    CALC --> CORE
    STORE --> CORE
    T1 --> CORE
    STORE -.->|"⚑ F1-D27"| CRYPTO["cdc-crypto<br/>XChaCha20-Poly1305 + HKDF<br/>(C-1)"]

    style CORE fill:#E0F2EF,stroke:#0F766E
    style TAPI fill:#FBEFDF,stroke:#B45309
    style STORE fill:#EEF1EF,stroke:#8A9792
    style CRYPTO fill:#EEF1EF,stroke:#8A9792
```

**Las flechas van del que depende al del que depende de.** `CALC --> CORE` quiere decir
«`cdc-calc` depende de `cdc-domain`». La regla completa es la de
`docs/mapa/arquitectura.md` §2.1: `cdc-tapi → cdc-sync → cdc-store → cdc-domain`, y
`cdc-domain` no depende de nadie.

> **La flecha punteada `STORE -.-> CRYPTO` es la duda F1-D27.** `cdc-store`
> **depende de `cdc-crypto`** desde F1 (el mapa lo dice en su §2), pero `cdc-crypto`
> **existe vacío** en F1 según el mismo mapa, y **C-1** (`docs/mapa/seguridad.md`
> §7.1) exige **cifrar desde F1**, lo que necesita `cdc-crypto` **con contenido**.
> La flecha es **de verdad** si se aplica C-1 (que es lo que pide el requisito
> **F1-R1**): por eso es punteada, y por eso `cdc-crypto` no tiene nada más dentro.
> Ver §7.

**Los crates que no están dibujados, y por qué.** `cdc-sync` y `cdc-fixtures` **no**
aparecen: `cdc-sync` está **vacío** en F1 (nadie lo usa) y `cdc-fixtures` solo guarda
**datos** (el almacén de ejemplo congelado), sin lógica. `cdc-crypto` **sí** está
dibujado, con la flecha punteada de la duda **F1-D27**: por **C-1** se usa desde F1
(§5). `cdc-app` **sí** aparece, arriba: es la app que llama a `cdc-tapi`.

> **El diagrama de F0 (`docs/uml/F0/backend.md` §1 y §2) tiene los ocho crates** del
> *workspace* (`docs/mapa/arquitectura.md` §2): `cdc-domain`, `cdc-calc`, `cdc-crypto`,
> `cdc-store`, `cdc-sync`, `cdc-tapi`, `cdc-app` y `cdc-fixtures`. La **`ui/` no es un
> crate** (habla con `cdc-tapi` por el `invoke` de Tauri). Este diagrama **recorta** los
> que F1 usa. Los que no se dibujan se explican en
> `docs/uml/F1/crecimiento.md` §4.1.

### 2.1 El grafo interno de `cdc-domain` en F1

```mermaid
flowchart LR
    M3["split"] --> M5["money"]
    M8["event"] --> M9["ids"]
    M7["book"] --> M8
    M1["house"] --> M7
    M1 --> M5
    M1 --> M6["period"]
    M2["expense"] --> M7
    M2 --> M5
    M2 --> M6
    M3b["charge"] --> M1
    M3b --> M2
    M3b --> M6
    M3b --> M3
    M3b --> M5
    M10["error"]

    style M10 fill:#E0F2EF,stroke:#0F766E
```

**Catorce flechas**, las mismas de `docs/uml/F0/backend.md` §2.1. **Ninguna vuelve hacia
atrás**: un módulo de F1 **nunca** depende de uno de F2 o posterior.

> **El módulo `error` no lleva flecha.** Lo usan todos los módulos, pero **nadie** lo
> usa a él: dibujarlo con flechas obligaría a elegir **qué** módulos se dibujan, y esa
> elección sería arbitraria. Se dice aquí, **una sola vez**, y lo dicen igual los dos
> diagramas de F0.

### 2.2 Los veintitrés módulos de F1 y de qué fase es cada uno

| El módulo | De qué crate | Qué hace en F1 | La fase que lo amplía |
|---|---|---|---|
| `money` | `cdc-domain` | Los céntimos enteros, su **tope** y el **parseo** del texto tecleado (propuesta de la duda **F1-D30**). | — |
| `period` | `cdc-domain` | El mes (`YYYY-MM`) y las frecuencias. | — |
| `split` | `cdc-domain` | El **resto mayor**. | — |
| `ids` | `cdc-domain` | Los ids (UUID v4) y los quemados. | F4 |
| `event` | `cdc-domain` | La forma de un evento. | F4 (la firma) |
| `book` | `cdc-domain` | Los libros: `append`, `merge`, `versions`, `Rejected`. | F4, F5 |
| `house` | `cdc-domain` | La casa y sus personas. | F3, F4 |
| `expense` | `cdc-domain` | Los gastos y sus repartos. | F4, F6 |
| `charge` | `cdc-domain` | Los cargos del mes. | F2, F3, F8 |
| `error` | `cdc-domain` | Los `code`. | F2, F4, F7, F8 |
| `fold_house` | `cdc-calc` | Plega el libro de una casa. | F4 |
| `fold_expenses` | `cdc-calc` | Plega el catálogo de gastos. | F4, F6 |
| `charges_of` | `cdc-calc` | Los cargos de un mes. | F3, F6 |
| `schema` | `cdc-store` | `SCHEMA_VERSION` y «más nueva ⇒ se rechaza». | — |
| `migrations` | `cdc-store` | Las migraciones, en orden. | F2–F6, F8 |
| `books` | `cdc-store` | La tabla `libros`. | F4 |
| `events` | `cdc-store` | La tabla `eventos`. | F4 |
| `meta` | `cdc-store` | La fila `meta` (lo del aparato). | F4 |
| `burned_ids` | `cdc-store` | La tabla `ids_quemados`. | F4 |
| `commands` | `cdc-tapi` | Los **22** comandos, un módulo por recurso. | F2–F9 |
| `errors` | `cdc-tapi` | El `ErrorDeDominio`. | F2–F9 |
| `session` | `cdc-tapi` | El periodo en curso, el idioma, la persona. | F4, F9 |
| `boot` | `cdc-tapi` | Abre el almacén, migra, comprueba la versión. | — |

> **La lista completa, con lo que le añade cada fase, está en
> `docs/uml/F1/crecimiento.md` §4.** Aquí solo está el reparto por crate, que es lo que
> el diagrama enseña.

---

## 3. Los comandos de F1: los veintidós contratos

### 3.1 La forma de todos

```rust
#[tauri::command]
pub fn <nombre>(
    <entradas>,
) -> Result<<salida>, ErrorDeDominio>;
```

`ErrorDeDominio` es el **único** tipo de error que cruza la interfaz:

```rust
pub struct ErrorDeDominio {
    /// El código estable del error. La interfaz lo usa para decidir, no para enseñar.
    pub code: String,
    /// El texto que la interfaz enseña tal cual (en castellano).
    pub message: String,
    /// Los campos a los que se refiere, si el error es de un formulario.
    pub campos: Option<Vec<DetalleDeCampo>>,
}
```

**Las ocho reglas del contrato** (`docs/mapa/arquitectura.md` §3.1) no se rompen nunca:

1. El `code` es **estable**: no cambia de nombre ni de significado.
2. El `message` está **en castellano** y es el texto que la interfaz enseña.
3. Todo importe es `Importe` (`cents` + `text`), nunca un número suelto.
4. Todo periodo es `String` con la forma `YYYY-MM`.
5. Las consultas que dependen del mes **reciben el periodo como parámetro**.
6. Un comando **nunca** devuelve un dato parcial: o el dato entero, o un error.
7. **La interfaz no inventa errores**: si le falta un texto, falta un `code` aquí.
8. Un comando de escritura **valida antes de escribir**: si el evento no vale, **no
   escribe nada**.

### 3.2 Los veintidós comandos, uno por uno

Cada fila dice: **qué entra**, **qué sale**, **qué escribe** (el `kind` del registro de
cambios) y **todos** sus errores. Los errores son los de `docs/mapa/arquitectura.md`
§3.4: **ni uno más ni uno menos**.

> **Los dos errores que valen en todos los comandos de datos.** `validation` lo
> devuelven todos los que reciben datos (con `campos` por campo), e `invalid_name` lo
> devuelven todos los que reciben un nombre (con `campos` señalando el campo). Cada
> fila los nombra **solo** si le tocan: la lista de §3.4 es la que manda.
>
> **De dónde sale la columna de errores.** La fila de cada comando en
> `docs/mapa/arquitectura.md` §3.4 da sus errores, y sus **dos filas globales** de
> §3.4.1 añaden los que **no se repiten** en cada una: `validation` (todos los que
> reciben datos) e `invalid_name` (todos los que reciben un nombre). **Esta tabla
> los nombra en la fila del comando**, para que se pueda leer sin ir a
> `arquitectura.md` §3.4.1: los
> **seis** comandos de F1 que reciben un nombre (`crear_casa`, `renombrar_casa`,
> `añadir_miembro`, `actualizar_miembro`, `crear_gasto` y `actualizar_gasto`) llevan
> `invalid_name`, y son exactamente los que `arquitectura.md` §3.4.1 nombra.

| # | El comando | Qué entra | Qué sale | Qué escribe | Todos sus errores |
|---|---|---|---|---|---|
| 1 | `crear_casa` | `name` | `Casa` | `house_created` | `validation`, `invalid_name` |
| 2 | `listar_casas` | — | `Vec~Casa~` | — | — |
| 3 | `obtener_casa` | `house_id` | `Casa` | — | `not_found` |
| 4 | `renombrar_casa` | `house_id`, `name` | `Casa` | `house_renamed` | `not_found`, `validation`, `invalid_name` |
| 5 | `cambiar_reparto_casa` | `house_id`, `fixed_split?`, `variable_split?` | `Casa` | `house_split_changed` | `not_found`, `validation` |
| 6 | `cambiar_porcentajes_casa` | `house_id`, `shares: null \| [{personId, percent}]` | `Casa` | `house_shares_changed` | `not_found`, `validation`, `allocation_not_member` |
| 7 | `listar_miembros` | `house_id` | `Vec~Miembro~` | — | `not_found` |
| 8 | `añadir_miembro` | `house_id`, `name` | `Miembro` | `member_added` | `validation`, `invalid_name` |
| 9 | `actualizar_miembro` | `house_id`, `person_id`, `name` | `Miembro` | **⚑ Ninguno**: el `kind` no está decidido (duda **F1-D26**), así que en F1 **no cambia nada** | `member_not_found`, `validation`, `invalid_name` |
| 10 | `cambiar_participacion` | `house_id`, `person_id`, `participates` | `Miembro` | `member_participation_changed` | `member_not_found`, `validation` |
| 11 | `quitar_miembro` | `house_id`, `person_id` | — | `member_removed` | `member_not_found` |
| 12 | `listar_gastos` | `house_id`, `categoria?`, `activo?` | `Vec~Gasto~` | — | `not_found` |
| 13 | `obtener_gasto` | `house_id`, `expense_id` | `Gasto` | — | `expense_not_found` |
| 14 | `crear_gasto` | `house_id`, `gasto` | `Gasto` | `expense_created` | `validation`, `allocation_not_member`, `responsible_not_member`, `invalid_name` |
| 15 | `actualizar_gasto` | `house_id`, `expense_id`, `gasto` | `Gasto` | `expense_updated` | `expense_not_found`, `validation`, `allocation_not_member`, `responsible_not_member`, `invalid_name` |
| 16 | `cambiar_reparto_gasto` | `house_id`, `expense_id`, `allocations[]` | `Gasto` | `allocations_updated` (el `kind` que le corresponde), **pero en F1 no escribe nada**: siempre devuelve `not_assigned` (no hay gastos `assigned`: D-L) | `expense_not_found`, `not_assigned`, `allocation_not_member`, `validation` |
| 17 | `dejar_gasto` | `house_id`, `expense_id` | `Gasto` | `expense_updated` con `active: false` | `expense_not_found` |
| 18 | `quitar_gasto` | `house_id`, `expense_id` | — | `expense_deleted` | `expense_not_found` |
| 19 | `listar_cargos` | `house_id`, `period` | `Vec~Cargo~` | — | `not_found`, `validation` |
| 20 | `obtener_cargo` | `house_id`, `charge_id` | `Cargo` | — | `not_found`, `charge_not_found` |
| 21 | `reparto_del_mes` | `house_id`, `period` | `RepartoDelMes` | — | `not_found`, `validation`, `no_participants` |
| 22 | `acciones_disponibles` | `house_id`, `objeto`, `accion` | `Vec~AccionDisponible~` | — | `not_found`, `validation` |

**Los veintidós**, ni uno más ni uno menos: es la fila de F1 de `docs/mapa/arquitectura.md`
§3.4, y su recuento está en `docs/mapa/arquitectura.md` §3.5 (F1 → 22).

> **El veintidós depende de una decisión que aún no está tomada.** La fila 22
> (`acciones_disponibles`) es la recomendación de **A-9**, no una fila firme: si no se
> aprueba, la fila **desaparece** del catálogo y F1 baja de **22 a 21**
> (`docs/mapa/arquitectura.md` §3.5). El **contrato** de la fila 22 está escrito aquí
> para que, si se aprueba, no haya que inventarlo; si no, lo único que hay que borrar
> es la fila 22 de esta tabla. Ver `docs/uml/F1/crecimiento.md` §5.1.

> **El `allocation_not_member` de `cambiar_porcentajes_casa`.** La fila del mapa le da
> ese `code` a un comando de **porcentajes**: no es un reparto de gasto, pero cada
> fila de `shares` es una **persona**, y esa persona tiene que ser **miembro de la
> casa**. Si no lo es, el `code` es `allocation_not_member` (el mismo de los repartos
> de gasto), con `campos` señalando la fila que no vale. Es el `code` que dice el
> mapa: **aquí no se decide nada nuevo**, solo se explica qué señala.

### 3.3 Las formas de las entradas y de las salidas

```bash
# Los dos recuentos de este documento, con órdenes (no a ojo):
# 22 comandos y 10 `code` distintos. (Se ejecuta desde la raíz del repositorio.)
# Se cuenta en Python porque las celdas llevan `\|` escapados, que en la shell
# se comen las barras. Por eso el script **no usa barras invertidas**.
python3 -c "
import re
t = open('docs/uml/F1/backend.md').read()
s = t[t.index('| # | El comando |'):]
s = s[:s.index(chr(10)+chr(10))]
n = 0; codes = set()
for l in s.split(chr(10)):
    if not re.match(r'^\| [0-9]+ ', l): continue
    n += 1
    partes = l.split(chr(124))
    errores = partes[-2] if partes[-1].strip() == '' else partes[-1]
    for e in errores.split(','):
        e = e.strip().strip(chr(96))
        if e and e != chr(8212): codes.add(e)
print('comandos:', n, '| code:', len(codes))
"
```

Las formas de las **salidas** son las de `docs/uml/F0/backend.md` §6 (los tipos que
cruzan la interfaz): `Casa`, `Miembro`, `Gasto`, `Cargo`, `RepartoDelMes`,
`AccionDisponible`, `ErrorDeDominio`. **No se repiten aquí**: se enlazan.

Las formas de las **entradas** que **no** son un tipo de la interfaz:

| La entrada | Dónde está | Qué es |
|---|---|---|
| `NuevoGasto` | La entrada de `crear_gasto` y `actualizar_gasto` | Los campos del gasto **que se escriben**: `expenseId?`, `category`, `name`, `importe` (el texto tecleado), `frequency`, `startPeriod`, `allocations?`, `responsibles[]`, `estimateMin?` y `estimateMax?` (textos tecleados), `split`. **No** lleva `responsibleMode`: lo deriva el plegado (duda **F1-D29**). |
| `allocations[]` | La entrada de `cambiar_reparto_gasto` | `{personId, weight}` por persona. |
| `responsibles[]` | Dentro de `NuevoGasto` | `{personId, name?, status}` por persona; el `status` lo pone el **gasto** al crearse (`pending`). |
| `shares` | La entrada de `cambiar_porcentajes_casa` | `null \| [{personId, percent}]`: **la misma forma que el campo** `Casa.shares` y que la que escribe `house_shares_changed`. |

> **El importe entra como texto y sale como `Importe`** (duda **F1-D30**). La interfaz
> envía **el texto que la persona ha tecleado** y no lo convierte en céntimos: el parseo
> (`«12,34»` → `1234`) lo hace `cdc-domain::money`, que es el módulo al que el mapa le da
> «el parseo» (`docs/mapa/arquitectura.md` §2.2). Si el texto no se puede parsear o el
> importe pasa del tope, `validation` con `campos` señalando el campo. La **salida** es
> `Importe` (`cents` + `text`), como manda la regla 3 del contrato, y el texto que `money`
> formatea lo vuelve a aceptar al parsear (`money::el_texto_formateado_se_vuelve_a_parsear`).
>
> **Por qué es una duda y no una decisión.** El mapa dice que el dinero es `i64` de
> céntimos «de punta a punta… nunca texto» (`docs/mapa/arquitectura.md` §1.3) y que todo
> importe es `Importe` (regla 3); y **F1-R5** prohíbe que la interfaz calcule. Con un campo
> de texto, o la interfaz convierte, o el backend parsea: el mapa no dice cuál. Aquí se
> propone lo segundo, que es lo único que cumple F1-R5.

### 3.4 El comando que se lee: `reparto_del_mes`

Este es **el** comando de la fase: es lo que el estudio dice que la interfaz pinta sin
calcular (§4 del estudio).

```rust
#[tauri::command]
pub fn reparto_del_mes(
    house_id: Uuid,
    period: String,          // "YYYY-MM", lo pasa la interfaz (regla 5)
) -> Result<RepartoDelMes, ErrorDeDominio>;
```

**El `period` lo pasa la interfaz; el `now` lo inyecta el comando.** El dominio no lee
el reloj: los cargos se generan **hasta el mes del `now`** del aparato (§4.2), así que un
mes posterior al de `now` no tiene cargos y la lista `personas` llega vacía (duda
**F1-D32**).

La salida, con la forma de la duda **D-B** (la simple):

| Campo | Tipo | Qué es |
|---|---|---|
| `period` | `String` | El mes del reparto (`YYYY-MM`). |
| `total` | `Importe?` | El **total del mes**: lo previsto, ya calculado. Es la suma de los importes de los cargos del mes. **Opcional**: `None` cuando el mes **no tiene cargos** (la lista `personas` llega vacía y la pantalla pinta su estado vacío, sin cifra). |
| `personas` | `Vec~LineaPersona~` | Una línea por persona **que participa**; si el mes no tiene cargos, la lista llega **vacía**. |
| `LineaPersona.personId` | `String` | La persona. |
| `LineaPersona.name` | `String` | Su nombre (el que hay en el libro). |
| `LineaPersona.total` | `Importe` | **Lo que le toca**: la suma de sus conceptos. |
| `LineaPersona.conceptos` | `Vec~LineaConcepto~` | El desglose. |
| `LineaConcepto.expenseId` | `String` | El gasto del que viene el concepto. |
| `LineaConcepto.name` | `String` | Su nombre (el del gasto: el cargo lo copia al crearse). |
| `LineaConcepto.amount` | `Importe` | Lo que le toca de ese concepto. |

**El `total`, o sea el total del mes, y de dónde sale.** La cabecera de «Casa» (**#3**)
y la de «Este mes» (**#23**) pintan **una sola cifra**: el previsto del mes
(`mes.previsto`). Esa cifra **no se calcula en la interfaz**: la pinta el campo
`total` de esta respuesta, que **el backend calcula** con la misma regla del
invariante (`calc::el_total_de_las_personas_es_el_total_de_los_cargos`, §4.4).

- **De qué es**: **la suma de los importes de los cargos del mes**. Con el reparto por
  resto mayor, esa suma **es también la suma de los `total` de las personas** (al
  céntimo): las dos reglas dan el mismo número, y por eso el backend puede tomar la
  que ya usa para el invariante.
- **El nombre**: `total`, en el **cable** (camelCase, como los demás campos) y en el
  **dominio** (snake_case): el mismo nombre en los dos.
- **Cuándo vale `None`**: cuando el mes **no tiene cargos**. No es un error: la lista
  `personas` llega vacía, `total` llega `None`, y la pantalla **no pinta cifra** (pinta
  su estado vacío: «Este mes no hay nada previsto.»). **No** vale `Some(0,00 €)`: un
  importe de cero no dice que no hay nada previsto.
- **El `code`**: **no hace falta ningún `code` nuevo**. La ausencia de cifra es un
  estado normal de la respuesta (un campo opcional), no un error, así que no hay nada
  que inventar (regla 7 del contrato).

**Las tres reglas que la salida tiene que cumplir siempre** (criterio 2 del roadmap de
F1, en pruebas unitarias):

1. **La suma de los conceptos de una persona es su `total`.**
2. **La suma de los `total` de todas las personas es la suma de los importes de los
   cargos del mes.**
3. **El `total` de la salida es esa misma suma** (la de los importes de los cargos del
   mes), y es `None` cuando el mes no tiene cargos.

> **El `total` es un dato, no una suma que hace la interfaz.** La interfaz **pinta**
> el `total` que viene. Si no cuadra, es un bug **del backend**, y se ve en las
> pruebas unitarias (F1-R5). Lo mismo vale para el `total` **del mes**: la interfaz
> **no suma** los `total` de las personas ni los importes de los cargos para sacarlo.

**Los tres errores**:

| El `code` | Cuándo | Qué señala |
|---|---|---|
| `not_found` | La casa no está en este dispositivo. | — |
| `validation` | El `period` no tiene la forma `YYYY-MM`. | El campo `period`. |
| `no_participants` | **No hay nadie en la casa entre quien repartir** (el texto literal del `code` es «No hay nadie en la casa entre quien repartir este cargo»: `docs/mapa/dominio.md` §9). | — |

> **`no_participants` y el vacío de la pantalla.** El backend **no devuelve una lista
> vacía** cuando no hay participantes: devuelve `no_participants`. La pantalla «Este
> mes» (#23) **sí** tiene estado vacío (§6.1 del estudio): es el caso de «no hay
> nada previsto este mes» —la casa tiene participantes pero ningún cargo en el mes—,
> que **no** es un error: entonces `personas` **llega vacía** y `total` **llega
> `None`**. El `no_participants` es el caso de «no hay nadie que reparta», que sí es
> un error del backend.

### 3.5 El comando que escribe: `crear_gasto`

```mermaid
sequenceDiagram
    autonumber
    participant I as Interfaz
    participant T as crear_gasto
    participant D as cdc-domain::expense
    participant S as SqliteStore
    participant C as cdc-calc

    I->>T: crear_gasto({ house_id, gasto })
    T->>D: validar(gasto, house_state)
    D-->>T: Err(code) | Ok(Evento)
    alt El evento no vale
        T-->>I: Err { code, message, campos }
        Note over T,S: NO se escribe nada
    else Vale
        T->>T: darle seq y lamport
        T->>S: append_events(book, [evento])
        S-->>T: Ok (una transacción: todo o nada)
        T->>C: fold_house + fold_expenses
        C-->>T: (HouseState, ExpenseState)
        T->>C: charges_of(expenses, house, periodo, now)
        C-->>T: Vec~Cargo~
        T-->>I: Ok(Gasto)
    end
```

**Las cuatro cosas que fija el diagrama**:

1. El comando **valida y devuelve el error**, o **no hace nada**: no escribe un evento
   inválido.
2. La escritura es **una transacción**: o se guarda todo, o no se guarda nada.
3. El comando devuelve el estado **ya calculado**: la interfaz no pliega nada.
4. El error sale con su `code` y su `message`, y la interfaz lo enseña tal cual.

> **Quién hace qué.** `cdc-domain` **valida** (las reglas de negocio) y `cdc-calc`
> **pliega** (el estado): los dos son **puros**, sin reloj ni almacén. El diagrama
> completo está en `docs/uml/F0/backend.md` §5.

### 3.6 La anatomía de un comando de escritura, paso a paso

Los **nueve** pasos que tienen los **once** comandos de escritura de F1 (`crear_casa`,
`renombrar_casa`, `cambiar_reparto_casa`, `cambiar_porcentajes_casa`, `añadir_miembro`,
`cambiar_participacion`, `quitar_miembro`, `crear_gasto`, `actualizar_gasto`,
`dejar_gasto`, `quitar_gasto`):

> **Los once que escriben, los nueve que leen, y los dos que no escriben nada.** De los
> **22** comandos de F1:
>
> - **11 escriben** en el libro (escriben un suceso): los de arriba.
> - **9 leen** (`listar_casas`, `obtener_casa`, `listar_miembros`, `listar_gastos`,
>   `obtener_gasto`, `listar_cargos`, `obtener_cargo`, `reparto_del_mes`,
>   `acciones_disponibles`).
> - **2 no escriben nada**:
>   - `actualizar_miembro` **no puede cambiar nada**: su `kind` no está decidido
>     (**F1-D26**).
>   - `cambiar_reparto_gasto` tiene su `kind` (`allocations_updated`), pero en F1
>     **siempre** devuelve `not_assigned` (no hay gastos `assigned`: D-L), así que
>     **no escribe**. Los nueve pasos los tiene **cuando** D-L traiga los `assigned`.
>
> Los **9** lectores no pasan por los pasos 5 a 7: no construyen un suceso ni escriben nada.
>
> > **Por qué `cambiar_reparto_gasto` no está en la lista de los once.** Su `kind` está
> > **declarado** desde F1 y su contrato está escrito (§3.2, fila 16), pero un comando
> > que **siempre falla** con `not_assigned` no escribe ningún suceso: si lo escribiera,
> > dejaría un `allocations_updated` en un gasto que no es `assigned`, y el plegado
> > tendría que rechazarlo. Por eso está en la lista de §2.1 de
> > `docs/uml/F1/crecimiento.md` (los `kind` que nadie escribe en F1).

| # | El paso | Qué pasa | Dónde |
|---|---|---|---|
| 1 | **El reloj** | **El dominio no lo lee.** El comando lee el reloj del aparato e **inyecta** `now` en `charges_of` (y sella el `at` del evento); el `period` lo pasa la interfaz (regla 5). | `cdc-tapi` |
| 2 | **La casa** | Se busca la casa en el libro de este dispositivo; si no está, `not_found`. | `cdc-tapi` |
| 3 | **El estado** | Se pliega el libro: `fold_house` + `fold_expenses`. | `cdc-calc` |
| 4 | **La validación** | El módulo de dominio comprueba las reglas **contra ese estado**. | `cdc-domain` |
| 5 | **El evento** | Se construye el evento con su `kind`, su `author` (el `personId` local), su `device`, su `at` (el `now` del paso 1) y su `sig` **vacío**. | `cdc-domain` |
| 6 | **El `seq` y el `lamport`** | El comando los da: el `seq` del autor en ese libro, el `lamport` mayor + 1. | `cdc-tapi` |
| 7 | **La escritura** | `append_events`, en **una transacción**. | `cdc-store` |
| 8 | **El estado nuevo** | Se vuelve a plegar y a calcular los cargos del mes, con el `now` inyectado. | `cdc-calc` |
| 9 | **La respuesta** | El dato entero, o el error. | `cdc-tapi` |

**El `author` es el `personId` local del dispositivo** (⚑1): en F1 no hay cuentas, así
que el `author` es un UUID v4 cualquiera, y ya es **el tipo definitivo**
(`PersonId`). F4 lo rellena con la persona real.

> **Cómo se leen a la vez las dos frases del mapa sobre el reloj.** La regla 5 del
> contrato dice «Las consultas que dependen del mes reciben el periodo como parámetro…
> el backend no mira el reloj» (`docs/mapa/arquitectura.md` §3.1), y §4 del mismo
> documento dice que «el `now` lo inyecta el comando (el reloj del aparato)». Aquí valen
> las dos: el **dominio** no lee el reloj y el **mes** lo decide la interfaz; el `now`
> del aparato lo inyecta el comando y solo decide **hasta dónde** se generan los cargos
> (duda **F1-D32**).

### 3.7 Los errores: de dónde sale la lista

**La lista de `code` no se repite aquí, y es a propósito**: la fuente única es
`docs/mapa/arquitectura.md` §3.3 (con la misma lista ordenada por familia en
`docs/mapa/dominio.md` §9). **Este documento la enlaza** para que no se desincronice.

Los `code` que **devuelven** los comandos de F1 son **diez**:

| `code` | Su familia (la de `docs/mapa/dominio.md` §9) |
|---|---|
| `not_found` | no encontrado |
| `member_not_found` | no encontrado |
| `expense_not_found` | no encontrado |
| `charge_not_found` | no encontrado |
| `validation` | validación |
| `allocation_not_member` | validación |
| `responsible_not_member` | validación |
| `no_participants` | validación |
| `not_assigned` | estado |
| `invalid_name` | **nuevo** de F1: está en `docs/mapa/arquitectura.md` §3.3, no en la tabla de §9 |

> **Son diez, y la cuenta sale con una orden.** El §3.3 los enumera y el §3.2 los
> reparte por comando; el recuento se comprueba con el **script** de §3.3, no a ojo.
>
> **La columna «familia» es la del mapa** (`docs/mapa/dominio.md` §9, la tabla
> ordenada por familia): no se inventa ninguna. `invalid_name` es la **única**
> excepción, y es porque **es nuevo** en el port (`docs/mapa/arquitectura.md` §3.3,
> «Por qué `invalid_name` es nuevo»): el legado lo devolvía como `unexpected`.

> **Los que F1 **no** tiene, y por qué.** `forbidden`, `not_treasurer`,
> `own_needs_other_treasurer` y `pot_needs_treasurer` llegan en F4 (los roles se
> aplican entonces: D-C). `member_has_balance` llega en F2 (en F1 no hay pagos, y por
> lo tanto no hay saldo). `update_required` llega en F4 (es lo que devuelve un libro
> que necesita una versión más nueva). `last_admin` llega en F4 (los roles se aplican
> entonces).

---

## 4. Las reglas del dominio de F1: dónde se comprueba cada una

Cada invariante dice **dónde** la comprueba el backend y **qué prueba** la cubre. La
prueba se escribe en la fase de desarrollo (F1), pero **el nombre de la prueba se
decide aquí**, porque es parte del contrato.

### 4.1 Las reglas del dinero

| La regla | Dónde se comprueba | Qué prueba la cubre |
|---|---|---|
| El dinero va en **céntimos enteros** (`i64`), nunca decimales. El mapa lo da para **todos los módulos**; el que lo **garantiza** es `money`. | `cdc-domain::money` (el tipo `Cents` y su parseo). | `money::los_céntimos_son_enteros`: un `12.34` no se puede construir como `Cents`. |
| El importe tiene un **tope** (el legado usaba `max(100_000_000)`). | `cdc-domain::money` (la validación de entrada). | `money::un_importe_disparado_no_entra`: `i64::MAX` y un negativo → `validation`, **nada escrito** (F1-R3). |
| El reparto por pesos suma **exactamente** el importe (resto mayor). | `cdc-domain::split`. | `split::las_partes_suman_el_importe`: un importe de 100 entre 3 partes da 34 · 33 · 33 y suma 100. |
| El reparto es por **resto mayor**: los céntimos sobran van **de uno en uno** a las partes con **mayor resto**; a igual resto, a la que va **antes en la lista**. | `cdc-domain::split`. | `split::el_resto_mayor_va_al_que_mas_resta`: y `split::a_igual_resto_manda_el_orden`. |
| Los pesos y los importes tienen que ser **enteros seguros ≥ 0**. | `cdc-domain::split`. | `split::un_peso_negativo_no_entra`. |
| Si todos los pesos son 0, o no hay participantes, el reparto **no se puede calcular**. | `cdc-domain::split` (devuelve el motivo). | `split::sin_participantes_no_se_reparte` (y el `code` `no_participants`). |
| El mes es `"YYYY-MM"`, el día es `"YYYY-MM-DD"`. | `cdc-domain::period`. | `period::un_periodo_invalido_no_entra`: un `2026-13` no es un periodo. |
| Los pesos de la casa: sin porcentajes, **todos pesan 1**; con porcentajes, cada uno pesa el suyo, y quien no tiene, **0**. | `cdc-domain::house` (los pesos de la casa). | `house::sin_porcentajes_pesa_a_partes_iguales` (pesos 1 · 1 · 1, **no** 34 · 33 · 33) y `house::quien_no_tiene_porcentaje_pesa_cero`. |
| Los porcentajes tienen que ser **enteros entre 0 y 100** y **sumar 100 entre los que participan** (los que no participan no cuentan). ⚑ **Propuesta pendiente de la duda F1-D28**: el mapa no lo dice (`docs/mapa/dominio.md` §4.1 y §4.11); es la regla del legado (`core/src/local/domain/shares.ts`, `validateShares`). Lo que sí es del mapa: el `percent` es un entero ≥ 0 (T1.3). | `cdc-domain::house` (la validación de los porcentajes). | `house::los_porcentajes_suman_100_entre_los_que_participan`: con 3 participantes al 50 % + 25 % + 25 % vale; al 60 % no. |
| Si alguien entra o sale de la casa, los porcentajes **vuelven a `null`** (a partes iguales). | `cdc-domain::house` (al plegar `member_added` y `member_removed`). | `house::al_entrar_o_salir_los_porcentajes_vuelven_a_iguales`. |
| Los **responsables** tienen que ser **miembros** de la casa. | `cdc-domain::expense` (la validación del gasto). | `expense::un_responsable_que_no_es_miembro_no_entra` (`responsible_not_member`). |
| En un reparto, todos los `personId` tienen que ser **miembros** de la casa. | `cdc-domain::expense`. | `expense::una_parte_que_no_es_miembro_no_entra` (`allocation_not_member`). |
| Un gasto `assigned` **solo** tiene reparto propio: sobre otro, `not_assigned`. | `cdc-domain::expense`. | `expense::un_gasto_no_asignado_no_tiene_reparto_propio` (`not_assigned`). |
| Solo los gastos **variables** admiten temporadas (`seasons_only_variable`). | `cdc-domain::expense`. | Es de F6: la prueba la escribe F6, pero **la regla ya está aquí**. |

### 4.2 Las reglas de la casa y de las personas

| La regla | Dónde se comprueba | Qué prueba la cubre |
|---|---|---|
| El `personId` de una persona **no cambia** al cambiar su nombre, y **no se reutiliza**. | `cdc-domain::ids` (el `personId` se genera una vez y se quema); `cdc-store::burned_ids` (los ids quemados); `cdc-domain::house` (el plegado de `member_profile`). | `ids::un_id_quemado_no_se_vuelve_a_dar` y `house::el_id_no_cambia_al_cambiar_el_nombre` (criterio 3 del roadmap de F1): se pliega un `member_added` (la persona P, con el nombre «A») y después un `member_profile` **del propio P** (con el nombre «B»), y el `personId` sigue siendo P. En F1 **ningún comando** escribe `member_profile` (duda **F1-D26**): la prueba es del **plegado**, no de un comando. |
| Quitar a una persona **no borra su historial ni sus importes**. | `cdc-domain::house` (`member_removed` **no** borra nada más). | `house::quitar_a_una_persona_conserva_sus_importes`. |
| La casa necesita **al menos un admin**. | `cdc-domain::house`. | Es de F4 (los roles se aplican entonces: D-C); la prueba la escribe F4. En F1 **nadie lee el rol**. |
| El nombre de una persona: **1 a 60** (D-W). ⚑ El **valor** es la **propuesta de D-W** (`docs/mapa/dominio.md` §11): en F1 el nombre lo escribe el admin (`añadir_miembro`, `actualizar_miembro`), y ese nombre **no tenía ningún tope** en el legado. El 1 a 60 del legado es el de `firmar_mi_nombre` (`member_profile`), que es de **F4**: no lo hereda F1. Así que este 60 es nuevo y depende de la misma duda **F1-DW** que el de la casa. | `cdc-domain::house` (la validación del nombre). | `house::un_nombre_de_mas_de_60_no_entra` (`invalid_name`). |
| El nombre de la casa: **1 a 60** (D-W). ⚑ El **valor** es la propuesta de D-W: el legado **no ponía tope** al nombre de la casa, así que este 60 es nuevo (duda **F1-DW**). | `cdc-domain::house`. | `house::un_nombre_de_casa_no_válido_no_entra` (`invalid_name`). |
| El nombre de un gasto: **solo no vacío** (D-W, heredado del legado). | `cdc-domain::expense`. | `expense::un_nombre_de_gasto_vacío_no_entra` (`invalid_name`). |
| Los **responsables** que han rechazado **salen del reparto**; los que están `pending` **ya cuentan**. | `cdc-domain::expense` (los pesos del gasto). | Es de F4 (el rechazo es de F4): la prueba la escribe F4. En F1 el `status` es siempre `pending`. |
| Los gastos que **no están activos** no dan cargos. | `cdc-calc::charges_of`. | `charges_of::un_gasto_dejado_no_da_cargos`. |
| Un cargo se genera por **frecuencia** desde su `startPeriod`, y **nunca antes**. | `cdc-domain::period` (`is_due`) y `cdc-calc::charges_of`. | `charges_of::un_gasto_mensual_da_un_cargo_al_mes` y `charges_of::un_gasto_no_toca_ese_mes`. |
| El **mes efectivo** de un cargo es el mes al que está **aplazado**, o el suyo. | `cdc-domain::charge`. | Es de F3 (el aplazamiento es de F3); la prueba la escribe F3. |
| Un cargo **ya pagado no se mueve** aunque cambie el gasto. | `cdc-calc::charges_of`. | Es de F2 (no hay pagos en F1). |
| Los ids de cargo se generan al plegar, **hasta el mes del `now` que inyecta el comando**; un gasto que empieza después de ese mes todavía no da cargos. | `cdc-calc::charges_of`. | `charges_of::el_id_del_cargo_es_determinista` (`<expenseId>:<YYYY-MM>`) y `charges_of::un_gasto_que_empieza_despues_del_mes_de_now_no_da_cargos`. |

### 4.3 Las reglas de la identidad y del almacén

| La regla | Dónde se comprueba | Qué prueba la cubre |
|---|---|---|
| El `author` de un evento es el `personId` **local** del dispositivo; el `device`, su `deviceId` local. | `cdc-tapi::session` (los dos los saca de `meta`). | `session::el_author_es_el_person_id_local`. |
| La **época** de la casa la escribe `house_created` con el valor `1`. | `cdc-domain::house` (el evento). | `house::la_casa_nace_con_la_epoca_uno` (⚑2). |
| Un libro es una **cadena opaca con prefijo** (`house:`, `me:`, `pair:`), **no** un enum. | `cdc-domain::book`. | `book::un_libro_me_se_abre_sin_quejarse` (⚑7). |
| Todo lo que entra se **valida en Rust antes de escribir**. | `cdc-domain` (los `kind` del registro de tipos y las reglas de cada uno). | `book::un_evento_con_un_periodo_inválido_no_rompe_el_plegado` (F1-R2). |
| Un `kind` **desconocido** no rompe el plegado: se guarda y no cuenta. | `cdc-domain::book`. | `book::un_kind_desconocido_no_rompe_el_plegado` (F1-R2). |
| Un almacén **más nuevo se rechaza sin escribir**. | `cdc-store::schema` (el `PRAGMA user_version`). | `schema::un_almacen_mas_nuevo_no_se_abre` (el `mtime` del fichero no cambia) (F1-R9). |
| Las migraciones van **en orden**, una por versión; si una falla, **no se cambia nada**. | `cdc-store::migrations`. | `migrations::si_una_migracion_falla_no_cambia_nada` (el `user_version` no avanza). |
| La versión del esquema es el `PRAGMA user_version`, **no** una columna de `meta`. | `cdc-store::schema`. | `schema::la_version_del_esquema_no_esta_en_meta`. |
| Un almacén de la versión 1 se abre **sin cambiarlo** (en F1 no hay versión anterior). | `cdc-tapi::boot` (el módulo `boot` es de `cdc-tapi`; el del almacén es `cdc-store::schema`). | `boot::un_almacen_de_la_version_uno_se_abre_sin_cambiarlo` (criterio 4 del roadmap de F1). |
| Los ids quemados **no** se reutilizan. | `cdc-store::burned_ids`. | `burned_ids::un_id_quemado_no_se_vuelve_a_dar`. |

### 4.4 El invariante que resume la fase

> **La suma de los conceptos de una persona es su total, y la suma de los totales es
> la suma de los importes de los cargos del mes.**

Es el criterio 2 del roadmap de F1, y lo cubren **tres** pruebas (más una, la del
`total` del mes, que va justo después):

| La prueba | Qué comprueba |
|---|---|
| `split::las_partes_suman_el_importe` | El **reparto** de un cargo suma su importe, al céntimo. |
| `calc::el_reparto_del_mes_cuadra_con_los_cargos` | El **total de cada persona** es la suma de sus partes. |
| `calc::el_total_de_las_personas_es_el_total_de_los_cargos` | La **suma de todos los totales** es la suma de los importes de los cargos del mes. |

**Ninguna de las tres está en la interfaz.** Si alguna falla, el bug es **del
backend** (F1-R5).

**El `total` del mes lo cubre la misma regla, con su propia prueba.** El campo
`total` de `RepartoDelMes` (§3.4) es **la suma de los importes de los cargos del mes**,
que es lo mismo que la suma de los `total` de las personas (con el resto mayor, las
dos coinciden al céntimo). La prueba que lo fija es:

| La prueba | Qué comprueba |
|---|---|
| `calc::el_total_del_mes_es_el_total_de_los_cargos` | El **total del mes** de la salida es la suma de los importes de los cargos del mes, y es `None` cuando el mes **no tiene cargos**. |

Es **una** prueba más de la misma regla, no una regla nueva: `cdc-calc` ya sabe
sumar los cargos del mes. Y **tampoco está en la interfaz**: la cifra de la cabecera
de «Casa» (**#3**) y la de «Este mes» (**#23**) se **pinta**, no se calcula.

---

## 5. Los requisitos de seguridad de F1: qué elemento los cumple

Los requisitos son de `docs/mapa/seguridad.md` §8.1 (F1-R1 a F1-R9). Cada uno dice
**qué elemento de este diseño lo cumple**, para que se pueda comprobar en la fase de
desarrollo.

**De dónde sale la columna de la amenaza.** Las **nueve** amenazas de la fase son las de
`docs/mapa/seguridad.md` §5.1 (**T1.1** a **T1.9**): cada una dice qué la provoca y qué
requisito la cubre. Esa columna va **aquí**, en la primera, para que cada requisito se
vea **de qué amenaza lo protege**. La lista de amenazas **no se repite**: se enlaza.

| Amenaza | El requisito | Qué hay que comprobar | Qué elemento de este diseño lo cumple | Qué prueba |
|---|---|---|---|---|
| **T1.1** (otra app lee el almacén) | **F1-R1** | El libro y el almacén **no están en claro** en el disco del aparato. | **C-1** (`docs/mapa/seguridad.md` §7.1): se **cifra desde F1**, con una **clave de aparato** derivada de la **clave del sistema** (Keychain en macOS, Credential Manager en Windows, `secret-service` en Linux, Keystore en Android) y guardada en el **almacén de credenciales del sistema**, nunca en el mismo SQLite que los datos. Con ella se cifran **las claves de los libros** (la tabla `libros` guarda su `clave` cifrada) y, por debajo, **el contenido del libro** (la tabla `eventos`). **No** es lo mismo que la cuenta de F4: esta clave **no sale del aparato** y no migra con la persona. En F1–F3 **no hay claves de cuenta** (D-O), así que el cifrado es con la **clave del aparato**, no con la contraseña. ⚑ **Esto contradice** `docs/mapa/arquitectura.md` §2 («`cdc-crypto` existe vacío en F1») y `docs/mapa/arquitectura.md` §4.1 («Lo que NO se prepara (a propósito)»: «no se implementa… el cifrado»): es la **duda F1-D27**, y se anota en §7. | Prueba de integración: se crea una casa, se cierra la app, se **lee el fichero del almacén a pelo** y se comprueba que **no** aparece el nombre del gasto ni el importe. |
| **T1.2** (un evento mal formado rompe el plegado) | **F1-R2** | Todo evento con un campo mal formado **no rompe el plegado**. | `cdc-domain::book` (el `kind` desconocido se guarda y no cuenta) y `cdc-domain::period` (un `period` inválido se ignora). | Prueba unitaria: eventos con `period` inválido, `kind` desconocido y `data` de tipo raro → el plegado **no entra en pánico** y el estado es el esperado. |
| **T1.3** (un importe disparado descuadra los saldos) | **F1-R3** | Un importe disparado **no** entra. | `cdc-domain::money` (el tope) y `cdc-domain::split` (pesos e importes enteros ≥ 0). | Prueba unitaria: importe `i64::MAX`, importe negativo, peso 0, `NaN` (si el tipo lo permite) → `validation` con el `campo` señalado, y **nada** escrito. |
| **T1.4** (un nombre con HTML o enorme se inyecta al pintarlo) | **F1-R4** | Un nombre con HTML o enorme **no** se guarda. | `cdc-domain::house` y `cdc-domain::expense` (los límites de D-W) y el `code` `invalid_name` con `campos` señalando el campo. | Prueba unitaria de los límites (D-W, comando por comando): cada comando rechaza lo que pasa de su límite. Y prueba de la interfaz: un nombre con `<script>` sale **literal** en pantalla, no interpretado. |
| **T1.5** (un comando de la interfaz hace de más) | **F1-R5** | La interfaz **no calcula**. | Todo importe que la interfaz pinta sale de un comando (§3.4): `reparto_del_mes` devuelve el `total` **ya calculado**, y `Cargo.shares` (las partes) traen su importe **ya calculado**. Y el importe de un gasto **entra como el texto tecleado**, que parsea `cdc-domain::money` (§3.3, duda **F1-D30**): la interfaz no convierte céntimos. | La prueba de integración de la fase: todas las cifras de la pantalla salen de un comando. **Un `grep` al frontend** que falla si aparece `toFixed`, `Intl.NumberFormat`, `Math.round` o una suma de importes en `app/src/`. |
| **T1.6** (el permiso de Tauri es demasiado ancho) | **F1-R6** | Los permisos de Tauri son **mínimos**. | `capabilities/*.json` con la lista explícita de permisos (sin `core:default` amplio, sin `shell`, sin `process`, sin `http` libre) y `build.rs` con el `AppManifest::commands` de lo que queda expuesto. | **(manual)** Se lee `capabilities/*.json` y `tauri.conf.json`: la lista de permisos, **plugin por plugin**; **no** hay `shell`, `process`, `http`, `sql`, `store`, `os`, `protocol`, `notification`, `clipboard`; el `fs` no tiene `$HOME/*` ni `**`; y `appDirectoriesOverride` **no** es `"./"`. Y en `build.rs`, el `AppManifest::commands` declara **qué** comandos de la app quedan expuestos (por defecto, Tauri los deja **todos**). **La prueba**: una app de prueba con la capability de `fs` denegada **no** puede leer un fichero fuera de la carpeta de la app. |
| **T1.7** (un error escribe el importe o el nombre en el log) | **F1-R8** | **Nada sensible en los logs**. | Los logs llevan `code` y un **id de correlación**, nunca un nombre, un importe ni una clave. Los errores del backend llevan `code` y `message`, y el `message` **no** lleva datos de la persona (los `campos` llevan el **nombre del campo**, no su valor). | **(manual)** Se provocan errores de cada comando y se mira el log. Prueba automática: un filtro de logs que **falla** si encuentra un texto de los datos de ejemplo. |
| **T1.8** (un temporal con datos se queda en el disco) | **F1-R6** (y **F2-R3** en F2) | Los permisos de Tauri son **mínimos**, y los ficheros que escribe la app van al **directorio de la app** y sus temporales se **borran al terminar**. | La misma capability de `fs` (escritura **solo** en el directorio de la app) y los módulos `cdc-store::books` y `cdc-store::events`, que solo escriben en la carpeta del store. En F1 **no hay** copia de seguridad (es de F2) ni ticket (es de F8): los temporales de F1 son los del propio SQLite, y los borra el `boot` al cerrar. | **(manual)** La misma de F1-R6, más: la app **no** deja ficheros sueltos en el directorio de la app al terminar (prueba: el directorio solo tiene el almacén y su `-wal`/`-shm`). |
| — (el navegador carga código remoto) | **F1-R7** | La **CSP** está puesta y es restrictiva. | `app.security.csp` en `tauri.conf.json` (el valor por defecto de Tauri es `null`, es decir, **no hay CSP**). | **(manual)** Se lee `app.security.csp`: está **puesta**, con `default-src 'self'`, `script-src` sin `data:` ni `blob:` ni `unsafe-eval`, sin `dangerousDisableAssetCspModification` y con `connect-src` incluyendo `ipc: http://ipc.localhost`. Y una prueba de la interfaz: **cero** peticiones a hosts remotos, y **cero** scripts o estilos remotos. |
| **T1.9** (un almacén más nuevo se abre y se corrompe) | **F1-R9** | Un almacén más nuevo **no** se abre ni se modifica. | `cdc-store::schema` (la comprobación «más nueva ⇒ se rechaza») y `cdc-tapi::boot` (que **no abre** el almacén antes de comprobar; `boot` es de `cdc-tapi`, y el del almacén es `cdc-store::schema`). | Prueba unitaria: se sube el `user_version` de un almacén de prueba y se comprueba que al abrirlo **no** se escribe nada (el `mtime` del fichero **no** cambia). |

### 5.1 Las nueve amenazas de `docs/mapa/seguridad.md` §5.1, una por una

La tabla de arriba las sitúa. Esta es la lista completa, para que se vea que **no
falta ninguna**: la **columna de la amenaza** de la tabla de arriba y esta son la misma
cosa.

| La amenaza | Qué es | Qué requisito la cubre | Dónde está el elemento que la cumple |
|---|---|---|---|
| **T1.1** | Otra app del dispositivo lee el almacén y ve los gastos, los nombres y los importes en claro. | **F1-R1** | `cdc-crypto` (XChaCha20-Poly1305 + HKDF) y `cdc-store::books` (la clave del libro, cifrada) — la flecha punteada del §2. Duda **F1-D27**. |
| **T1.2** | Un evento mal formado rompe el plegado y deja la app sin estado (DoS local). | **F1-R2** | `cdc-domain::book` y `cdc-domain::period` (§4.3). |
| **T1.3** | Un importe disparado (un `i64` enorme, un negativo) descuadra los saldos o desborda. | **F1-R3** | `cdc-domain::money` (el tope) y `cdc-domain::split` (§4.1). |
| **T1.4** | Un nombre con HTML o con 10 000 caracteres se guarda y luego se inyecta al pintarlo. | **F1-R4** | `cdc-domain::house` y `cdc-domain::expense` (los límites de D-W) y la interfaz sin `dangerouslySetInnerHTML`. |
| **T1.5** | Un comando de la interfaz hace de más: la interfaz valida o calcula, y alguien la engaña. | **F1-R5** | `cdc-tapi::commands` (los **22** comandos validan antes de escribir) y §3.4 (`reparto_del_mes` devuelve el total ya calculado). |
| **T1.6** | El permiso de Tauri es demasiado ancho: la interfaz puede leer el disco entero o lanzar un proceso. | **F1-R6** | `capabilities/*.json` y `build.rs` (`AppManifest::commands`). |
| **T1.7** | Un error de la app escribe el importe o el nombre en el log (y el log se sube a un servidor de errores). | **F1-R8** | `cdc-tapi::errors` (el `ErrorDeDominio`: `code` y `message` sin datos de la persona) y el filtro de logs. |
| **T1.8** | Un fichero temporal con datos se queda en el disco. | **F1-R6** y **F2-R3** | `cdc-store::books`/`events` (escriben solo en el directorio de la app) y `cdc-tapi::boot` (borra los temporales al cerrar). La copia de seguridad es de F2. |
| **T1.9** | Un almacén más nuevo se abre y se corrompe (DoS y pérdida de datos). | **F1-R9** | `cdc-store::schema` (`SCHEMA_VERSION`) y `cdc-tapi::boot` (§4.3). |

> **F1-R7 no viene de una amenaza de la tabla de §5.1.** El mapa lo lista entre los
> requisitos de la fase (`docs/mapa/seguridad.md` §8.1) sin una fila propia en la tabla
> de amenazas: es la **CSP**, que es lo que impide que el navegador cargue código
> remoto. En la tabla de arriba sale con la amenaza **en blanco**, para que quede claro
> que es el único requisito sin amenaza propia.

### 5.2 Las tres medidas de seguridad que **no** son de F1 (y por qué)

| La medida | De qué fase | Por qué no en F1 |
|---|---|---|
| `forbidden` (permisos por rol) | F4 | En F1–F3 **nadie lee los roles** (D-C). |
| `member_has_balance` (nadie se va con saldo pendiente) | F2 | En F1 **no hay pagos**, y por lo tanto no hay saldo. |
| `update_required` (el libro necesita una versión más nueva) | F4 | En F1 no hay sincronización: no llegan libros de otras versiones. |

> **La revisión de seguridad de la fase** (`<fase>.SEG`) es un entregable aparte, de
> la fase de desarrollo. Este documento **solo** dice qué elemento cumple cada
> requisito.

---

## 6. Los estados del registro de cambios en F1

El registro de cambios (decisión D2) es **la** fuente del estado: los eventos se
**añaden** a un libro y el estado se **deriva** de plegarlos. El diagrama completo (con
los cuatro casos de la compatibilidad entre versiones) está en
`docs/uml/F0/registro-cambios-estados.mmd` y en `docs/uml/F0/dominio.md` §4.

Lo que **F1** pone es **qué** se escribe y **en qué** libro:

```mermaid
flowchart LR
    subgraph L1["libro house:"]
        E1["house_created<br/>house_renamed<br/>house_split_changed<br/>house_shares_changed"]
        E2["member_added<br/>member_removed<br/>member_left<br/>member_role_changed<br/>member_treasurer_changed<br/>member_participation_changed<br/>member_surplus_changed<br/>member_profile<br/>demotion_scheduled<br/>demotion_cancelled"]
        E3["expense_created<br/>expense_updated<br/>expense_deleted<br/>allocations_updated"]
        E1 --> E2 --> E3
    end
    subgraph L2["libro me:"]
        E4["settings_changed"]
    end
    subgraph DERIVADO["Lo que NO es un evento"]
        D1["Los cargos de cada mes<br/>(charges_of)"]
        D2["El reparto del mes<br/>(reparto_del_mes)"]
        D3["Los ids quemados<br/>(tabla del almacén)"]
    end
    L1 --> DERIVADO
    E4 --> DERIVADO

    style L1 fill:#E0F2EF,stroke:#0F766E
    style L2 fill:#E0F2EF,stroke:#0F766E
    style DERIVADO fill:#FBEFDF,stroke:#B45309
```

**Los diecinueve** eventos de F1: **dieciocho** en el libro `house:` y **uno** en el
libro `me:` (`settings_changed`, cuyo **uso** es de F9). Los **datos** que escribe cada
uno son los de `docs/mapa/dominio.md` §5.2 y §5.3; **no se repiten aquí**.

> **Diez los escribe un comando de F1; nueve no.** Los nueve están declarados, con su
> forma exacta, y **nadie los escribe en F1**: la lista y el motivo de cada uno están en
> `docs/uml/F1/crecimiento.md` §2.1.

> **El libro `me:` existe desde F1 y está vacío.** Su **tipo** y su **clave** se
> registran en el registro de tipos desde el principio, para que añadirlo en F5 no
> obligue a cambiar la maquinaria (⚑7, D-R).

### 6.1 Lo que **no** es un evento en F1

| Qué | Dónde vive | Por qué |
|---|---|---|
| Los **cargos** de cada mes | Se **calculan** al plegar (`charges_of`), con id determinista `<expenseId>:<YYYY-MM>`. | Un evento de más es un evento que hay que mantener. |
| El **reparto del mes** | Se **deriva** de los cargos (`reparto_del_mes`). | Es una pregunta, no un cambio. |
| Los **ids quemados** | Una **tabla del almacén** (`ids_quemados`). | No es un cambio de la casa: es del aparato. |

### 6.2 El estado de un cargo y el de un gasto

| El estado | Los valores | Dónde se guarda |
|---|---|---|
| `Cargo.status` | `planned` \| `paid` \| `skipped` | En F1, **solo `planned`**: `paid` es de F2 y `skipped` de F3. El estado se guarda vía cambios (`charge_skipped`, `payment_created`), **no** en el cargo, que no se guarda. |
| `Gasto.active` | `true` \| `false` | En el **libro**, en `expense_created` / `expense_updated`. |
| `Miembro.participates` | `true` \| `false` | En el **libro**, en `member_participation_changed`; el valor inicial (`true`) lo pone el **plegado** (duda **F1-D31**). |

---

## 7. Lo que este documento **no** decide

| # | La duda | Qué bloquea | Qué hace este documento |
|---|---|---|---|
| **F1-D27** | **⚠ El cifrado del almacén en F1: el mapa se contradice.** `docs/mapa/arquitectura.md` §2 dice que `cdc-crypto` **existe vacío en F1**, y `docs/mapa/arquitectura.md` §4.1 («Lo que NO se prepara (a propósito)») que en F1–F3 **no** se implementa la firma ni el cifrado («son código muerto hasta F4»). Pero `docs/mapa/seguridad.md` §7.1 (**C-1**) exige **cifrar desde F1** con una **clave de aparato**, y de ahí sale el requisito **F1-R1** («el libro y el almacén **no están en claro**»). C-1 dice que eso «**se corrige antes de F1**» y que hay que «**usar** la columna `clave` de la tabla `libros` y **no** dejarla para F4». | La columna `clave` de la tabla `libros`, el módulo `device_key`, el contenido de `cdc-crypto` en F1, y la dependencia `cdc-store → cdc-crypto` (que el mapa ya declara, pero con un crate vacío). | **Anotada, y no decidida.** Este documento **aplica C-1** (es lo que pide el requisito de seguridad de la fase, y por tanto lo que la revisión de seguridad exigirá) y **anota** la contradicción con `docs/mapa/arquitectura.md` §2 y con §4.1 del mismo documento. Cuando Gabriel decida, se corrige el mapa **en los dos sitios** y se ajustan los tres documentos de este UML. Ver `docs/uml/F1/crecimiento.md` §5.2. |
| **F1-D26** | **El `kind` que escribe `actualizar_miembro` en F1.** El comando existe en F1 y «cambia su nombre, si participa» (`docs/mapa/arquitectura.md` §3.4), pero **el mapa no dice qué suceso escribe**. `member_added` lleva el nombre **al añadir**; `member_profile` es la **firma** de la persona y solo puede poner **el nombre del autor** («nadie pone el nombre de otro», `core/src/local/house.ts`), así que **un admin no puede renombrar a otro** con él. Y `member_profile` tiene su comando propio en F4 (`firmar_mi_nombre`, **D-I**). | El `kind` de la fila 9 de §3.2, y **la forma del registro de cambios** si hace falta un suceso nuevo. | **Anotada, y no decidida.** El documento **no inventa** un `kind`: la fila 9 dice que no escribe ninguno, así que en F1 el comando **no cambia nada** (§3.6). Lo que sí hace F1 es **plegar** `member_profile` (el `kind` es de F1; lo que es de F4 es quién lo firma), y por eso el criterio 3 del roadmap se prueba en el plegado (§4.2). Si el mapa decide que el nombre lo renombra el admin, hace falta **un `kind` nuevo** (y entonces nace en F1, **antes** de que se publique, para no tener que reescribir un evento ya publicado). |
| **F1-D28** | **Qué hace válidos los porcentajes de la casa.** `cambiar_porcentajes_casa` devuelve `validation` (`docs/mapa/arquitectura.md` §3.4), pero el mapa no dice qué porcentaje vale: `docs/mapa/dominio.md` §4.1 y §4.11 solo dicen que quien no tiene porcentaje pesa 0. | El `validation` del comando (fila 6 de §3.2) y la regla de §4.1. | **Anotada, y propuesta.** Se propone la regla del legado (enteros entre 0 y 100 que suman 100 entre los que participan), marcada como **pendiente** en §4.1. Lo que sí es del mapa: el `percent` es un entero ≥ 0 (T1.3). |
| **F1-D29** | **De dónde sale `Gasto.responsibleMode`.** Es campo de F1 (`docs/mapa/dominio.md` §4.2) y está en el tipo que cruza la interfaz (`docs/uml/F0/backend.md` §6), pero **ningún evento lo escribe** (`expense_created` no lo lleva: `docs/mapa/dominio.md` §5.2) y ninguna regla dice cómo se calcula. | El `Gasto` que devuelven `crear_gasto`, `actualizar_gasto`, `obtener_gasto` y `listar_gastos`. | **Anotada, y propuesta.** Lo **deriva el plegado**: `chosen` si el gasto trae `responsibles`, `all` si no (lo que hace el legado: `core/src/local/expenses.ts`). `NuevoGasto` no lo recibe: la interfaz no lo deduce. Ver `docs/uml/F1/dominio.md` §4.3. |
| **F1-D30** | **Cómo entra un importe en el backend.** El mapa dice que el dinero es `i64` de céntimos «de punta a punta… nunca texto» (`docs/mapa/arquitectura.md` §1.3) y que todo importe es `Importe` (regla 3), y **F1-R5** prohíbe que la interfaz calcule: con un campo de texto, o la interfaz convierte «12,34» en `1234`, o el backend parsea el texto. El mapa no dice cuál. | La forma de `NuevoGasto` (§3.3). | **Anotada, y propuesta.** Entra el **texto tecleado** y lo parsea `cdc-domain::money`; la salida sigue siendo `Importe`. |
| **F1-D31** | **Los campos de `Miembro` que `member_added` no lleva.** El evento escribe `personId`, `role`, `name?` y las dos claves públicas (`docs/mapa/dominio.md` §5.2): no lleva `isTreasurer`, `surplus`, `participates` ni `joinedAt`. Y **ninguno de los 22 comandos de F1** escribe `member_role_changed`, `member_treasurer_changed` ni `member_surplus_changed`. A la vez, **D-C** propone guardar `isTreasurer` en `member_added` y **⚑5** dice que el valor por defecto de `surplus` «viaja en el evento de F1». | El valor inicial de esos cuatro campos y quién escribe esos tres `kind` en F1. | **Anotada, y propuesta.** El **plegado** les pone su valor por defecto al plegar `member_added` (`isTreasurer: false`, `surplus: "carry"`, `participates: true`, `joinedAt` = el `at` del evento), y los tres `kind` quedan **declarados y sin escritor**. Ver `docs/uml/F1/crecimiento.md` §2.1. |
| **F1-D32** | **Los cargos de un mes que todavía no ha llegado.** El mapa dice que los ids de cargo se generan «hasta el mes del `now` de la consulta» (`docs/mapa/dominio.md` §4.3) y que el `now` lo inyecta el comando (`docs/mapa/arquitectura.md` §4): con eso, un mes futuro no tiene cargos. El estudio (T4) dice lo contrario: «el backend calcula los cargos de cualquier mes». | Lo que devuelve `reparto_del_mes` (§3.4) para un mes posterior al de `now`. | **Anotada.** Se aplica el mapa: los cargos se generan hasta el mes del `now`, y un mes posterior devuelve la lista vacía (el estado vacío de **#23**). |
| **F1-DB** | **D-B · Qué devuelve F1 al calcular el reparto del mes**: la forma simple (el `total` del mes, opcional, y por persona su `total` y sus `conceptos`) o la de la cuota (con `pagado`, `crédito` y `falta`). | La forma de la salida de `reparto_del_mes` (§3.4). | El documento usa la **forma simple**, que es la del UML de F0 (§6.1). F3 **añade** `cuota_mes`, que es **otro** comando: no cambia esta forma. Si se elige la de la cuota, hay que corregir este documento y el UML de F0. |
| **F1-DL** | **D-L · El reparto por pesos (`assigned`)**: ¿entra en F1? | El tipo de gasto y el campo `allocations`. | El campo `allocations` **viaja desde F1** en `expense_created` en cualquier caso. En F1 `cambiar_reparto_gasto` devuelve `not_assigned`. |
| **F1-DU** | **D-U · El id del cargo suelto de una compra**. | **Nada en F1**: el cargo de F1 es el de gasto, con id determinista. | Anotada. La decisión es **antes de F2**. |
| **F1-DA** | **A-9 · `acciones_disponibles`**: ¿es un comando? | La fuente del estado «deshabilitado» de dominio. | El **contrato** está escrito (§3.2, fila 22), para que si se aprueba no haya que inventarlo. Si no se aprueba, la fila desaparece del mapa. |
| **F1-DW** | **D-W · Los límites de cada nombre**. La tabla de D-W (`docs/mapa/dominio.md` §11) da un límite por comando y pregunta si se **unifican** en 60 o se mantienen los de cada uno. | Los mensajes de error de los formularios de F1. | El `code` es **uno** (`invalid_name`) con `campos` señalando el campo; **el límite de cada uno es el suyo** (§4.2), que es la opción que D-W propone. Los **valores** de F1: persona 1–60, casa 1–60, gasto «no vacío». |
| **F1-DV** | **D-V · Lo ya pagado al dejar o borrar un gasto**. | **Nada en F1**: no hay pagos. | En F1, `dejar_gasto` y `quitar_gasto` tienen el mismo efecto sobre las cifras. |
| **F1-DC** | **D-C · Los roles en F1–F3**. | **Nada en F1**: nadie lee los roles. | El `role` lo escribe `member_added`; el `isTreasurer` lo pone el plegado (duda **F1-D31**). |
| **F1-DI** | **D-I · El nombre firmado**. | **Nada en F1**. | El `kind` `member_profile` está declarado desde F1. |

> **Las dudas del estudio** están en `docs/diseno/F1/estudio.md` §10. Las **siete dudas
> nuevas de este UML** (`F1-D26` a `F1-D32`) están en `docs/diseno/F1/estudio.md` §10.2,
> con su número: esa es la lista de dudas de la fase. Aquí solo están las que **tocan
> este documento**.

---

## 8. El índice de los diagramas de este documento

| # | Diagrama | Tipo | Para qué |
|---|---|---|---|
| 1 | Los componentes: los crates y los módulos de F1 | Componentes | Cómo está repartido el código de F1 |
| 2 | El grafo interno de `cdc-domain` en F1 | Flujo | Las catorce flechas de los módulos del dominio |
| 3 | El comando que se lee: `reparto_del_mes` | Tabla | La forma de la salida de la fase |
| 4 | El comando que escribe: `crear_gasto` | Secuencia | Cómo se guarda un cambio |
| 5 | Los estados del registro de cambios en F1 | Flujo | Qué se escribe y en qué libro |

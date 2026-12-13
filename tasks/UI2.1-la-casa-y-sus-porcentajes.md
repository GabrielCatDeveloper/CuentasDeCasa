---
id: UI2.1
titulo: Núcleo: la casa enseña su opción «cada uno ve solo lo suyo» y sus porcentajes
estado: pendiente
quien: flash
padre: UI2
depende:
intentos: 0
reintentos: 3
criterio: make check && make test && test -f core/tests/local_casa_shares_test.ts && grep -qF 'ownOnly: boolean;' core/src/types.ts && grep -qF 'shares: HouseShare[] | null;' core/src/types.ts && grep -qF 'house_shares_changed' core/src/local/house.ts && grep -qF 'shares: HouseShare[] | null;' core/src/local/house.ts && grep -q 'los porcentajes de la casa se guardan y se ven' core/tests/local_casa_shares_test.ts && grep -q 'la casa dice si cada uno ve solo lo suyo' core/tests/local_casa_shares_test.ts && grep -q 'si entra o sale alguien los porcentajes vuelven a ser iguales' core/tests/local_casa_shares_test.ts
---

# La casa: «cada uno ve solo lo suyo» y los porcentajes

## Objetivo

Que el `House` que devuelve el núcleo diga las dos cosas que la interfaz necesita y que hoy no
puede saber:

1. **`ownOnly: boolean`** — si la casa está en modo «cada uno ve solo lo suyo».
2. **`shares: HouseShare[] | null`** — los porcentajes de la casa **si alguien los ha cambiado**;
   **`null`** mientras sean iguales para todos (el reparto exacto a partes iguales).

Y que los porcentajes **se guarden de verdad**: hoy el `LocalClient` escribe el suceso
`house_shares_changed`, pero **`foldHouse` no lo conoce** (el suceso cae en el `default` y se
rechaza con el `code` `unknown_kind`), así que los porcentajes **se pierden**. Además, el estado
de la casa **no tiene** un campo `shares` (`HouseState`), y `chargeWeights` **no recibe** los
porcentajes (los llama sin el último argumento, así que `shares ?? null` → `null` → **el reparto
sale siempre a partes iguales**, aunque la casa tenga porcentajes puestos).

Esta subtarea **solo añade**: no cambia lo que ya usan otros.

## Contexto

- **Skills que hay que leer antes de tocar nada**:
  - `.opencode/skills/cdc-nucleo/SKILL.md` — las reglas del núcleo (TypeScript puro, sin DOM, sin
    `console`; lo que depende del entorno se le **inyecta**; nada de dependencias nuevas).
  - `.opencode/skills/cdc-nucleo-tests/SKILL.md` — cómo se escriben los tests del núcleo.
  - `.opencode/skills/cdc-dinero/SKILL.md` — el dinero: **céntimos enteros** y las cifras de los
    tests **escritas a mano**.
  - `.opencode/skills/cdc-seguridad/SKILL.md` — los secretos nunca en un log ni en un mensaje.
- **Lo que ya existe** (míralo antes de escribir):
  - `core/src/types.ts`: la interfaz **`House`** (líneas 22–34: `id`, `name`, `fixedSplit`,
    `variableSplit`, `createdAt`, `memberCount`, `myRole`, `isTreasurer`) y la interfaz
    **`HouseShare`** (líneas 36–41: `{ userId: string; percent: number }`).
  - `core/src/local/house.ts`: **`HouseState`** (líneas 79–114: ya tiene `fixedSplit`, `variableSplit`
    y **`ownOnly: boolean`**), **`emptyHouseState()`** (línea 133), **`foldHouse(book)`** (línea 154)
    y **`canEmit(state, kind, author, data, trustedContact?)`** (línea 527).
    - El reductor de `foldHouse` **ya** tiene el caso `"house_own_only_changed"` (línea 408) y
      `canEmit` **ya** lo autoriza (línea 573, solo un **admin**).
    - El reductor **no** tiene el caso `"house_shares_changed"`: por eso el suceso se rechaza.
  - `core/src/local/domain/shares.ts`: **`SharesDeLaCasa`** (`HouseShare[] | null`),
    **`sharesWeights(shares, participantes)`**, **`validateShares(shares, participantes)`** y
    **`sharesOfMembers(previos, participantes)`** (esta última **no la usa nadie** hoy: está hecha y
    es la que hay que usar en el reductor de la casa).
  - `core/src/local/client.ts`: **`LocalHousesApi`** (líneas 415–439: `update` **ya** acepta
    `shares?: { userId: string; percent: number }[]` y `ownOnly?: boolean`), la función privada
    **`casaDeSalida(casa)`** (línea 1474, la que arma el `House` que sale) y la función privada
    **`porcentajesDe(casa, shares)`** (línea 3738, la que **comprueba** los porcentajes con
    `validateShares` y **filtra** a los que participan).
  - `core/src/local/charges.ts`: **`pesosDe(gasto, houseState, ingresos)`** (línea 499) y
    **`modoDe(houseState, categoria)`** (línea 523).
  - `core/src/local/domain/charge-weights.ts`: **`chargeWeights(category, mode, members,
    allocations, responsibles?, shares?)`** (línea 80). El último parámetro es **opcional** y es
    donde van los porcentajes de la casa.
  - `core/tests/local_shares_logica_test.ts`: **el modelo** de los tests de la lógica pura de los
    porcentajes (sin servidor, sin red).
  - `core/tests/local_previsto_test.ts`: **el modelo** de los tests del `LocalClient` (con
    `createMemoryStore`, `createPerson`, `guardaLaIdentidad`, `pasaElLibro` y el reloj fijo
    `AHORA = new Date("2026-03-15T12:00:00Z").getTime()`).
- **Ojo**: `core/src/local/client.ts` es **un solo fichero grande**: todo va en el mismo fichero
  (como hasta ahora).

## Ficheros

- `core/src/types.ts` — **se toca**: `House` gana `ownOnly` y `shares`.
- `core/src/local/house.ts` — **se toca**: `HouseState` gana `shares`, `emptyHouseState` lo pone en
  `null`, `foldHouse` pliega el suceso `house_shares_changed` y **`sharesOfMembers`** se aplica
  cuando entra o sale alguien.
- `core/src/local/charges.ts` — **se toca**: `pesosDe` **pasa** los porcentajes de la casa a
  `chargeWeights`.
- `core/src/local/client.ts` — **se toca**: `casaDeSalida` devuelve los dos campos nuevos.
- `core/tests/local_casa_shares_test.ts` — **nuevo**: los tests.

**No** se tocan: `core/src/local/domain/shares.ts`, `core/src/local/domain/charge-weights.ts`,
`core/src/local/expenses.ts`, `core/README.md` (esto es de **UI2.14**), ni nada de `app/`.

## Contrato

### En `core/src/types.ts` (se toca)

La interfaz `House` **gana dos campos**, al final (después de `isTreasurer`):

```ts
  /**
   * Si la casa está en modo «cada uno ve solo lo suyo».
   *
   * Con él, el `LocalClient` de cada persona devuelve **solo lo suyo** (sus
   * cargos, sus pagos y su saldo) y la caja del bote, **también a los admins**.
   */
  ownOnly: boolean;
  /**
   * Los porcentajes de la casa **si alguien los ha cambiado**; `null` mientras
   * sean iguales para todos (el reparto exacto a partes iguales).
   */
  shares: HouseShare[] | null;
```

**`HouseShare`** ya existe y **no se toca**: `{ userId: string; percent: number }`.

### En `core/src/local/house.ts` (se toca)

**1. `HouseState` gana un campo** (después de `ownOnly`):

```ts
  /**
   * Los porcentajes de la casa: `null` mientras sean iguales para todos.
   *
   * Si alguien entra o sale de la casa, vuelven a ser `null` (el reparto
   * exacto a partes iguales) hasta que un admin los vuelva a poner.
   */
  shares: HouseShare[] | null;
```

- `emptyHouseState()` lo pone en **`null`**.
- El tipo es **`HouseShare[] | null`** (el mismo de `core/src/types.ts`): hay que **importar**
  `HouseShare` en `core/src/local/house.ts` (hoy importa `SplitMode` y `SurplusMode` de
  `"../types.ts"`).

**2. El suceso `house_shares_changed`** lo pliega `foldHouse`, con `data: { shares: { userId:
string; percent: number }[] }`:

- **Quién puede**: **solo un admin** (`not_admin`). Ojo: `canEmit` **ya** autoriza
  `"house_shares_changed"` (está en la lista de la línea 573 con `"house_own_only_changed"`), así que
  **no hay que tocar `canEmit`** para esto.
- Los porcentajes tienen que ser **enteros entre 0 y 100** (`Number.isInteger`, `>= 0`, `<= 100`):
  si no, un rechazo con el `code` **`validation`**.
- Los porcentajes tienen que **sumar 100 entre los que participan** en el reparto de la casa (los
  miembros con `participates: true`): si no, un rechazo con el `code` **`validation`**.
  - Los que **no** participan **no** cuentan para la suma (el admin puede mandar la lista entera).
- Si los porcentajes **ya** son esos (la misma lista de `{ userId, percent }`, en **cualquier
  orden**): el cambio **no tiene efecto** (`NOOP`).
- Si los porcentajes **sí** cambian: `HouseState.shares` pasa a ser la lista **nueva**.
- Si `data.shares` **no** es una lista: un rechazo con el `code` **`validation`**.

**3. Cuando entra o sale alguien, los porcentajes vuelven a ser iguales** (`null`):

- En el reductor de `foldHouse`, los casos **`"member_added"`, `"member_joined"` e
  `"invite_used"`** (que en el código actual comparten **un solo** `case`, con `conMiembro(estado,
  evento)`) y los casos **`"member_removed"`** y **`"member_left"`**, el estado sale con:

  ```ts
  shares: sharesOfMembers(estado.shares, participantesDe(estado)),
  ```

  donde `participantesDe(estado)` son los `personId` de los miembros con `participates: true` **después**
  del cambio.
- Ojo con el **orden**: en `"member_added"` (y los otros dos de añadir), `participantesDe` se calcula
  **después** de `conMiembro(estado, evento)` (la persona nueva **ya** está). En `"member_removed"` y
  `"member_left"`, se calcula **después** de quitar a la persona del estado.
- `sharesOfMembers` (de `core/src/local/domain/shares.ts`) ya hace exactamente eso: si el grupo de
  personas **ha cambiado**, devuelve `null`; si es el mismo grupo, devuelve los porcentajes de antes.
- Se **importa** `sharesOfMembers` de `"./domain/shares.ts"`.
- El helper `participantesDe` es **nuevo** y **privado** de `core/src/local/house.ts` (junto a los
  otros ayudantes privados del fichero, como `esAdmin` o `esLaUnicaAdmin`):

  ```ts
  /** Los `personId` de los miembros que participan en el reparto de la casa. */
  function participantesDe(estado: HouseState): string[];
  ```

  (Ordenados como los devuelve `Object.keys` del estado: el orden **no** importa, porque
  `sharesOfMembers` solo mira **quiénes** son.)

**4. `canEmit` NO se toca** (ya autoriza `"house_shares_changed"` para los admins).

### En `core/src/local/charges.ts` (se toca)

`pesosDe` **pasa** los porcentajes de la casa a `chargeWeights`, como **último argumento**:

```ts
  return chargeWeights(
    gasto.category,
    modoDe(houseState, gasto.category),
    miembrosDe(houseState, ingresos),
    gasto.allocations.map((parte) => ({ userId: parte.personId, weight: parte.weight })),
    {
      mode: gasto.responsibleMode,
      responsibles: gasto.responsibles.map((responsable) => ({
        userId: responsable.personId,
        status: responsable.status,
      })),
    },
    houseState.shares,
  );
```

**Nada más** de este fichero se toca: `modoDe` **no** se cambia en esta subtarea (el reparto de cada
gasto es de **UI2.2**).

### En `core/src/local/client.ts` (se toca)

`casaDeSalida` **gana los dos campos**, al final del objeto que arma:

```ts
      ownOnly: casa.estado.ownOnly,
      shares: casa.estado.shares,
```

**Nada más** de este fichero se toca.

### Los `code` de error (los **nuevos** de esta subtarea)

| `code` | `status` | Mensaje |
|---|---|---|
| `validation` | 422 | `Datos no válidos` |

(El `validation` **ya existe** en la tabla `ERRORES` de `core/src/local/client.ts` (línea 3892) y en
la de `RECHAZOS` (línea 3995): **no se añade nada**.)

## Requisitos

1. `House` (en `core/src/types.ts`) tiene los dos campos nuevos: **`ownOnly: boolean`** y
   **`shares: HouseShare[] | null`**, y **los dos son obligatorios** (no opcionales).
2. `HouseState` (en `core/src/local/house.ts`) tiene **`shares: HouseShare[] | null`** y
   `emptyHouseState()` lo pone en **`null`**.
3. `foldHouse` pliega el suceso **`house_shares_changed`**: solo un **admin** lo puede hacer, los
   porcentajes tienen que ser enteros entre 0 y 100 (`validation` si no), tienen que **sumar 100
   entre los que participan** (`validation` si no), y repetir los mismos no tiene efecto (`NOOP`).
4. Cuando **entra o sale** alguien de la casa, los porcentajes **vuelven a ser `null`** (con
   `sharesOfMembers`).
5. `casaDeSalida` devuelve **`ownOnly`** y **`shares`** en el `House`.
6. `pesosDe` (en `core/src/local/charges.ts`) **pasa** `houseState.shares` a `chargeWeights`: con
   porcentajes puestos, **el reparto de un cargo sale por porcentajes** (y no a partes iguales).
7. **Los ingresos no salen en ninguno de los dos**: el `House` **no** gana ningún campo de
   ingresos, y los `Member` **no** cambian (siguen con `works?` y `monthlyIncomeCents?`
   opcionales, y el `LocalClient` **no** los devuelve).
8. **Solo se añade**: no se quita nada de los tipos, ni se cambia la firma de ninguna función
   pública del núcleo.
9. Sin dependencias nuevas: `deno.json` y `deno.lock` **no se tocan**.
10. Los comentarios del código están en **castellano** y explican el porqué.

## Verificación

Tests (`core/tests/local_casa_shares_test.ts`), **sin servidor** y **sin red** (solo el libro en
memoria), con los **nombres literales** (sin tildes ni eñes).

**El reloj**: `AHORA = new Date("2026-03-15T12:00:00Z").getTime()`, como en
`core/tests/local_previsto_test.ts`.

**El patrón**: copia el de `core/tests/local_previsto_test.ts`: `createMemoryStore()`,
`createPerson()`, `guardaLaIdentidad(store, persona)`, `pasaElLibro(desde, hacia, houseId)` y
`createLocalClient({ store, now: () => AHORA })`. **Cada test monta su propia casa**: la base de
datos no se vacía entre tests (aquí no hay base de datos: cada test hace su `store`).

### `los porcentajes de la casa se guardan y se ven`

- Ana (la que crea la casa: admin y tesorera) y Bea (editor) en la casa «Piso».
  - `await clientAna.houses.update(house.id, { shares: [{ userId: ana.personId, percent: 50 },
    { userId: bea.personId, percent: 50 }] })` **no** lanza.
  - `await clientAna.houses.get(house.id)` sale con **`shares`** de **dos** filas: la de Ana con
    `percent` **`50`** y la de Bea con `percent` **`50`**.
  - Y `await clientAna.houses.list()` sale con **la misma** casa y el **mismo** `shares` (no `null`).
  - Y `await clientBea.houses.get(house.id)` (el otro dispositivo, con el libro pasado con
    `pasaElLibro`) sale con el **mismo** `shares`: los porcentajes **se guardan en el libro**, no
    solo en la memoria del dispositivo que los puso.
- **Los repartos salen por porcentajes** (esto es lo que **antes** no pasaba):
  - Bea crea un gasto `fixed` «Luz» de **`9000`**, `frequency: "monthly"`, `startPeriod:
    "2026-03"`, con la casa en reparto **por porcentajes** (el de por defecto es `"shares"`).
  - El cargo de `"2026-03"` sale con `amountCents` **`9000`** y sus partes: Ana **`4500`** y Bea
    **`4500`** (9000 × 50/100 = 4500: es exacto, así que no hay resto que repartir).
- **Los porcentajes que no valen no se guardan**:
  - `await clientAna.houses.update(house.id, { shares: [{ userId: ana.personId, percent: 50 },
    { userId: bea.personId, percent: 40 }] })` **lanza** `ApiError` con `status` **`422`** y `code`
    **`validation`** (no suman 100).
  - Y lo mismo con un porcentaje que **no** es entero (`{ userId: ana.personId, percent: 50.5 }`):
    `status` **`422`**, `code` **`validation`**.
  - Y la casa se queda con los porcentajes de antes (los del 50/50).
- **Repetir los mismos porcentajes no cambia nada** (no lanza, y la casa sigue igual).

### `la casa dice si cada uno ve solo lo suyo`

- Ana crea la casa: `await clientAna.houses.get(house.id)` sale con **`ownOnly`** **`false`**.
- `await clientAna.houses.update(house.id, { ownOnly: true })` **no** lanza, y
  `await clientAna.houses.get(house.id)` sale con **`ownOnly`** **`true`**.
- Y `await clientBea.houses.get(house.id)` (el otro dispositivo) sale con **`ownOnly`** **`true`**.
- Y **con la opción apagada** (`{ ownOnly: false }`) sale con **`ownOnly`** **`false`**.
- **Los ingresos no salen**: el `House` **no** tiene ninguna clave que suene a ingresos: se
  comprueba con `assertEquals(Object.keys(casa).some((k) => k.toLowerCase().includes("income")), false)`
  y lo mismo para el `Member` de `await clientAna.members.list(house.id)` (ningún miembro sale con
  `works` ni con `monthlyIncomeCents`: los dos campos **no** están en el objeto).

### `si entra o sale alguien los porcentajes vuelven a ser iguales`

- Ana y Bea en la casa, con los porcentajes **`50`/`50`** puestos (con
  `clientAna.houses.update(house.id, { shares: [...] })`).
- `await clientAna.houses.get(house.id)` sale con `shares` de **dos** filas.
- Entra Carlos (`await clientAna.members.addByPersonCode(house.id, encodePersonCode(carlos.personId,
  carlos))`): `await clientAna.houses.get(house.id)` sale con **`shares`** **`null`** (vuelven a ser
  iguales para todos: el reparto exacto a partes iguales).
- Y salen de nuevo los **`50`/`50`**: `await clientAna.houses.update(house.id, { shares: [
  { userId: ana.personId, percent: 50 }, { userId: bea.personId, percent: 50 }] })` **no** lanza, y
  `await clientAna.houses.get(house.id)` sale con `shares` de **dos** filas.
- Sale Bea (`await clientAna.members.remove(house.id, bea.personId)`): `shares` vuelve a ser
  **`null`**.

**El criterio entero** (`make check && make test && test -f … && …`) tiene que salir con **0**.

## Fuera de alcance

- **El reparto de cada gasto** (el `split` del gasto, que es de **UI2.2**): aquí `modoDe` sigue
  usando el modo de la **casa** para la categoría del gasto.
- **Los tipos del `Expense`** y el `split`: son de **UI2.2**.
- **`core/README.md`**: lo actualiza **UI2.14**.
- **La interfaz** (la pantalla de porcentajes y la de «Editar la casa»): son de **UI2.4**.
- **`app/src/i18n/ca.ts` y `app/src/i18n/en.ts`**: no se tocan (los textos los traduce el
  principal por tandas).

## Informe

Los ficheros tocados, la salida final de `make check` y de `make test` (tests y resumen), y si
`deno fmt` ha tocado algo de `core/src/local/client.ts`.

## Revisión (MiniMax‑M3)

- [ ] `House` tiene **`ownOnly: boolean`** y **`shares: HouseShare[] | null`**, los dos
      obligatorios.
- [ ] `HouseState` tiene `shares` y `emptyHouseState()` lo pone en `null`.
- [ ] El suceso `house_shares_changed` se pliega: solo un **admin**, enteros entre 0 y 100
      (`validation`), suma 100 entre los que participan (`validation`), y repetir los mismos no
      tiene efecto (`NOOP`).
- [ ] Cuando entra o sale alguien, los porcentajes vuelven a ser `null`.
- [ ] `casaDeSalida` devuelve los dos campos, y **otro dispositivo** ve lo mismo (está en el libro).
- [ ] `pesosDe` pasa los porcentajes a `chargeWeights`: **con porcentajes puestos, el reparto de un
      cargo sale por porcentajes** (4500 / 4500 en el caso del brief), no a partes iguales.
- [ ] **Los ingresos no salen** en el `House` ni en los `Member`.
- [ ] No se ha quitado nada: ni tipos, ni firmas de funciones públicas.
- [ ] El test tiene los **tres** nombres literales del brief, las cifras están **escritas a mano**
      y el reloj es el fijo.
- [ ] No se ha tocado ningún otro fichero.

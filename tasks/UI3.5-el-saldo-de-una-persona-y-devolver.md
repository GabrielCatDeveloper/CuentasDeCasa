---
id: UI3.5
titulo: El saldo de una persona y la devolución de lo que sobra a una persona de la casa
estado: pendiente
quien: flash
padre: UI3
depende: UI3.4
intentos: 0
reintentos: 3
criterio: make check && make app-check && make app-textos && test -f app/src/pantallas/saldos.tsx && grep -qF 'export function SaldoDeUnaPersona' app/src/pantallas/saldos.tsx && test -f app/src/pantallas/devolver.tsx && grep -qF 'export function DevolverLoQueSobra' app/src/pantallas/devolver.tsx && grep -qF 'devolver.titulo' app/src/i18n/es.ts && grep -q 'el saldo de una persona' app/e2e/saldos.spec.ts
---

# El saldo de una persona y devolver lo que sobra

## Objetivo

Las dos últimas pantallas del recorrido **11 · Lo que te toca y los saldos**:

1. **«Saldo de una persona»**: de dónde sale el saldo de una persona de la casa (lo que ha puesto
   y su parte de lo pagado).
2. **«Devolver lo que sobra»**: cuánto se le devuelve a una persona de la casa, y de dónde sale el
   dinero.

## Contexto

- **Skills que hay que leer antes de tocar nada**:
  - `.opencode/skills/cdc-frontend/SKILL.md` — la interfaz solo llama a `core/`; los **cuatro
    estados**; los formularios; el dinero.
  - `.opencode/skills/cdc-accesibilidad/SKILL.md` — **obligatoria**: cada campo con su `<label>`
    visible; el foco visible; 44 px; el estado no se dice solo con el color.
  - `.opencode/skills/cdc-dinero/SKILL.md` — **céntimos enteros**; los importes se escriben en
    euros («12,5», «1.234,56») y van al núcleo en **céntimos enteros**; el saldo **con signo**
    (`+` o `−` U+2212).
  - `.opencode/skills/cdc-textos/SKILL.md` — los textos salen de `t("clave")`, **letra por letra** del
    prototipo.
- **Lo que ya existe** (míralo antes de escribir):
  - `app/src/ui/componentes.tsx`: **`Campo`** (con `importe`, `ayuda` y `error`), **`Fila`**,
    **`FilaGasto`**, **`TarjetaImporte`**, **`Boton`**, **`Aviso`**, **`Ventana`**,
    **`VentanaFormulario`**, **`BarraConVolver`**.
  - `app/src/pantallas/saldos.tsx`: **`Saldos`** (de **UI3.4**), con la **regla del signo** que
    también se usa aquí.
  - `app/src/pantallas/reservas.tsx`: **`ApartarDinero`**, el modelo de un formulario con un `Campo`
    de importe (`importe`), un `Campo` de texto y un `Aviso`.
  - `app/src/pantallas/estados.tsx`: **`Cargando`**, **`ErrorDeCarga`**.
  - `app/src/carga.ts`: **`useCarga(cargar, deps)`**.
  - `app/src/App.tsx`: **`Dentro()`** (la función `pantallaDe(ruta)`).
  - `app/src/rutas.tsx`: **`volver(alternativa)`** e **`ir(ruta)`**.
  - `app/src/i18n/index.tsx`: **`useT()`** con `t`, `tn`, `euros` y `error`.
  - `app/src/pantallas/mes.tsx`: **`EsteMes`** (y su `LOCALE`, el `locale` de cada idioma, y su
    función `textoDelMes`).
- **El núcleo** (`core/src/local/client.ts`):
  - **`balances.person(houseId, userId)`**: el detalle del saldo de una persona. Devuelve un
    `PersonBalance` (o `null` si esa persona nunca estuvo en la casa):
    - su línea (`PersonLine`: `userId`, `name`, `balanceCents` —**positivo = debe**, negativo = a
      favor—, `chargedCents`, `contributedCents`, `paidOutOfPocketCents`, `refundedCents`,
      `pendingCents`),
    - **`shares`**: sus partes de cargo **pagadas** (de la más nueva a la más antigua), cada una con
      `chargeId`, `period`, `name`, **`amountCents`** (su parte), `coveredCents` y `status`,
    - **`contributions`**: sus aportaciones (de la más nueva a la más antigua), cada una con
      `amountCents`, `note`, `status` y `createdAt`,
    - **`payments`**: sus pagos de bolsillo (del más reciente al más antiguo), cada uno con
      `paymentId`, `expenseId`, `name`, `paidAt`, `amountCents` y `status`.
  - **`refunds.create(houseId, input)`**: registra una devolución (el **tesorero**). El
    `RefundInput` es `{ userId: string; amountCents: number; note?: string }`.
  - **`refunds.list(houseId)`**: las devoluciones de la casa (de la más reciente a la más antigua),
    cada una con `id`, `userId`, `name`, `amountCents`, `note`, `createdById` y `createdAt`.
  - **`members.list(houseId)`**: los miembros (con su `name`, su `role` e `isTreasurer`).
  - **`parseEuros(texto)`**: en `core/src/money.ts`: el texto en euros → céntimos enteros (o `null`).
- **El prototipo** (`design/build/52-saldos.js` y `design/build/53-devolver-y-casa.js`):
  - **`contenidoSaldoDeUnaPersona()`** (línea 122 de `52-saldos.js`): la tarjeta con el importe
    `+12,57 €` (la etiqueta y el apoyo **no** se ven: el importe ya lleva el signo); la sección
    `Ha puesto` y la fila `Bote` (con la fecha `1 de diciembre` de detalle y el importe `50,00 €` de
    la fila); la sección `Su parte de lo pagado` y las filas `Luz` (`27,43 €`) e `Internet`
    (`10,00 €`) (sin avatar: en estas filas no hay ninguna persona). Es una «Ventana · Detalle» con
    el título `Bea` (el **nombre** de la persona).
  - **`contenidoDevolverLoQueSobra()`** (línea 23 de `53-devolver-y-casa.js`): el campo de importe
    **`¿Cuánto le devuelves?`** (con `12,57 €`), el texto de ayuda **`Tiene 12,57 € a favor`**
    (pequeño, en `text/secondary`) y la nota **`Sale del bote.`** (pequeña, en `text/secondary`).
    Es una «Ventana · Formulario» con el título `Devolver a Bea` y el botón de la barra de acciones
    que dice `Devolver`.
- **La épica UI3**: «Saldos, cuota, excedente y deudas **los calcula el núcleo**; la interfaz los
  enseña con `euros()` y el signo del prototipo (`+` y `−`, el menos U+2212).»
- **El recorrido**: `app/e2e/saldos.spec.ts` (lo crea **UI3.2**: **añade** tu parte).

## Ficheros

- `app/src/pantallas/saldos.tsx` — **se toca**: `SaldoDeUnaPersona`.
- `app/src/pantallas/devolver.tsx` — **nuevo**: `DevolverLoQueSobra`.
- `app/src/App.tsx` — **se toca**: se enrutan las dos pantallas.
- `app/src/i18n/es.ts` — **se toca**: las claves nuevas del contrato.
- `app/e2e/saldos.spec.ts` — **se toca**: se **añade** la parte del recorrido de esta subtarea.
- `app/e2e/alcance.spec.ts` — **se toca**: las pantallas nuevas de esta subtarea (`saldo` y `devolver`) salen en su
  lista `PANTALLAS` y en su recorrido `RECORRIDO`.
**No** se tocan: `app/src/ui/*`, `app/src/estilos/*`, `app/src/i18n/ca.ts`, `app/src/i18n/en.ts`, ni
nada de `core/` o `design/`.

## Contrato

### Las rutas

| Ruta | Pantalla |
|---|---|
| `/casa/:id/saldo/:userId` | **Saldo de una persona** |
| `/casa/:id/devolver/:userId` | **Devolver lo que sobra** |

### En `app/src/pantallas/saldos.tsx` (se toca)

**`SaldoDeUnaPersona({ id, userId }: { id: string; userId: string })`**:

- `Ventana` con `BarraConVolver` (título: el **nombre** de la persona, `atras` = `/casa/<id>/saldos`)
  y `pantalla="saldo"`.
- Carga: `cliente.balances.person(id, userId)`.
  - Si el núcleo devuelve `null` (esa persona nunca estuvo en la casa), la pantalla se pinta con el
    **estado de error** (`ErrorDeCarga` con un `Error` nuevo: `new Error("no está")`, como hace
    `FichaMiembro` en `app/src/pantallas/miembros.tsx`).
- **La tarjeta del saldo**: un `TarjetaImporte` con:
  - el importe: **el saldo con el signo delante** (la misma regla que en `Saldos`, de **UI3.4**:
    negativo del núcleo = a favor = `+`),
  - **sin etiqueta** y **sin apoyo**: el `TarjetaImporte` los pinta si se los pasan, así que
    **no** se los pases (no hay una forma de «no pintar» la etiqueta: **pinta la tarjeta con el
    `etiqueta` vacía** `""` —la etiqueta vacía no se ve—).
  - El tono: `aFavor` si el saldo es negativo y `neutro` si es `0` o positivo. **Nunca** `debe`.
- **La sección «Ha puesto»**: un título de sección (`h2` con la clase `t-titulo-seccion`) y la lista
  de sus **`contributions`** (de `balances.person`), **en el orden del núcleo**:
  - una `Fila` por aportación, con:
    - el título: **`Bote`** (la aportación **siempre** va al bote),
    - el detalle: la **fecha** de la aportación (`createdAt`), con el formato `1 de diciembre`
      (día, «de», mes; con el año si no es este año), usando `Intl.DateTimeFormat` con el `locale`
      del idioma de la pasada (el `LOCALE` de `app/src/pantallas/mes.tsx`) y las opciones
      `{ day: "numeric", month: "long" }` (y `year: "numeric"` si no es el año actual). Con el
      `createdAt` de una aportación, el texto sale de `new Date(createdAt)`,
    - y el importe: `euros(aportacion.amountCents)` (el `Campo` no: es una `Fila`, así que el
      importe va en la prop `derecha`, dentro de un `span` con la clase `t-cuerpo-fuerte`).
- **La sección «Su parte de lo pagado»**: un título de sección y la lista de sus **`shares`**
  (de `balances.person`), **en el orden del núcleo**:
  - una `Fila` por parte, con:
    - el título: el **nombre del gasto** (`parte.name`),
    - el detalle: el **mes** de la parte (`parte.period`, en el formato de `textoDelMes` de
      `app/src/pantallas/mes.tsx`: «diciembre de 2026»),
    - y el importe: `euros(parte.amountCents)` (en la prop `derecha`).
  - **Ojo**: los `shares` del núcleo son **solo las partes pagadas**: es exactamente lo que quiere
    decir «Su parte de lo pagado».
- Los **cuatro** estados: cargando (`Cargando`), error (`ErrorDeCarga`), listo.
- El **vacío**: si la persona no tiene aportaciones ni `shares`, la tarjeta sale con `0,00 €` y las
  dos secciones **se pintan vacías** (con sus títulos). No hay un estado vacío aparte (el prototipo
  no lo tiene).

### En `app/src/pantallas/devolver.tsx` (nuevo)

**`DevolverLoQueSobra({ id, userId }: { id: string; userId: string })`**:

- `VentanaFormulario` con el título **`Devolver a {nombre}`** (el nombre de la persona), `atras` =
  `/casa/<id>/saldo/<userId>` y `pantalla="devolver"`.
- El botón de la barra de acciones dice **`Devolver`** (la clave `devolver.devolver`): lo que se
  hace es devolver, no «Guardar».
- Carga: `cliente.balances.person(id, userId)` y `cliente.members.list(id)`.
- El **campo del importe**: un `Campo` con `importe`, la etiqueta **`¿Cuánto le devuelves?`** y el
  valor inicial:
  - **el importe que tiene a favor** (el saldo del núcleo, que es negativo cuando está a favor): el
    valor absoluto en euros (con coma decimal y **sin** `€`).
  - Si **no** tiene nada a favor (el saldo es `0` o positivo), el campo sale **vacío**.
- El **texto de ayuda** (debajo del campo, como en «Apartar dinero»): **`Tiene {importe} a
  favor`**, con `importe` = `euros(Math.abs(saldo.balanceCents))`. **Solo si** tiene algo a favor.
- La **nota**: **`Sale del bote.`** (un `p` con las clases `t-pequeno t-secundario`).
- **Guardar**: `await cliente.refunds.create(id, { userId, amountCents })` y se vuelve a
  `/casa/<id>/saldo/<userId>`.
  - El botón está **deshabilitado** si el importe no es válido (`parseEuros` devuelve `null`) o es
    `<= 0`.
  - Si **quien mira no es tesorero** (`members.list` no tiene ningún miembro con `isTreasurer`), el
    botón de la barra de acciones **no** se pinta (solo el «Cancelar»): solo un tesorero devuelve
    dinero del bote (el núcleo lo negaría con `not_treasurer`).
- Los **cuatro** estados: cargando (`Cargando`), error (`ErrorDeCarga`), listo.
- El **vacío** no se da (siempre hay un campo).

### Las claves de `app/src/i18n/es.ts`

**Se añaden** (estos textos, **letra por letra** del prototipo):

| Clave | Texto |
|---|---|
| `saldo.haPuesto` | `Ha puesto` |
| `saldo.suParte` | `Su parte de lo pagado` |
| `saldo.bote` | `Bote` |
| `devolver.titulo` | `Devolver a {nombre}` |
| `devolver.importe` | `¿Cuánto le devuelves?` |
| `devolver.aFavor` | `Tiene {importe} a favor` |
| `devolver.delBote` | `Sale del bote.` |
| `devolver.devolver` | `Devolver` |

**Las claves nuevas van **solo** en `es.ts`**: `ca.ts` y `en.ts` **no se tocan**.

## Requisitos

1. `SaldoDeUnaPersona` está en `app/src/pantallas/saldos.tsx` y `DevolverLoQueSobra` en
   `app/src/pantallas/devolver.tsx`; las dos se enrutan con las rutas del contrato.
2. Los datos los da **el núcleo** (`balances.person`): la pantalla **no calcula** saldos ni partes.
3. El saldo se enseña **con el signo** (la misma regla que en `Saldos`: negativo del núcleo = a
   favor = `+`; el menos es **U+2212**).
4. Las secciones «Ha puesto» y «Su parte de lo pagado» listan las `contributions` y los `shares`
   del núcleo, **en su orden**.
5. «Devolver lo que sobra» guarda con `refunds.create(id, { userId, amountCents })` y vuelve al
   saldo de esa persona.
6. El botón de «Devolver lo que sobra» **no se pinta** si quien mira no es tesorero, y está
   deshabilitado con el importe inválido o `<= 0`.
7. Los **cuatro** estados están en las dos pantallas.
8. Las claves nuevas están **solo** en `es.ts`, con los textos **exactos** del contrato.
9. `ca.ts` y `en.ts` **no se tocan**; `make app-textos` **no falla**.
10. Los comentarios del código están en **castellano** y explican el porqué.

11. Las pantallas nuevas de esta subtarea (`saldo` y `devolver`) están en `app/e2e/alcance.spec.ts`: su `data-pantalla` sale en la lista `PANTALLAS` y en el
    recorrido `RECORRIDO` (si no, el recorrido de alcance **falla** con «pantallas de la
    app sin recorrer»).
## Verificación

`make check && make app-check && make app-textos && make app-e2e E2E=saldos`.

**El recorrido** (`app/e2e/saldos.spec.ts`), con el **nombre literal**: `el saldo de una persona`.

Lo que esta subtarea comprueba (al final del fichero, **añadido** a lo que haya):

- Se crea la cuenta (`crearCuenta`) y la casa (`crearCasa`).
- Se llega a «Saldos» (por la ruta `/#/casa/<id>/saldos`) y se pulsa la fila de `Ana`: se llega a
  `/#/casa/<id>/saldo/<userId>`; se ven las secciones `Ha puesto` y `Su parte de lo pagado` y la
  tarjeta con `0,00 €`. `revisar(page, "Saldo de una persona")`.
- Se vuelve atrás y, desde «Saldos», se llega a «Devolver lo que sobra» por la ruta
  `/#/casa/<id>/devolver/<userId>`: se ven el campo `¿Cuánto le devuelves?` y el texto `Sale del
  bote.`. `revisar(page, "Devolver lo que sobra")`.
  - **Ojo**: Ana es la única de la casa y **es tesorera** (quien crea la casa es admin y tesorera),
    así que el botón `Devolver` **sí** se pinta.
- `sinErrores(errores)` al final.

## Fuera de alcance

- **Los roles** (salir de la casa, dejar de ser admin): son de **UI3.6**.
- **La cuenta personal** (deudas, contactos, devoluciones): son de **UI3.7** en adelante.
- **El detalle «Quiere que se lo devuelvan»** de «Saldos»: el núcleo no lo da; **no se pinta**.
- **La lista de las devoluciones de la casa**: no hay pantalla para ella en el prototipo; no la
  hagas.
- Los textos en `ca.ts` y `en.ts`: los traduce el principal por tandas.
- El `README` de la app: es de **UI3.12**.

## Informe

Los ficheros tocados, las claves añadidas, y la salida de `make check`, `make app-check`,
`make app-textos` y `make app-e2e E2E=saldos`.

## Revisión (MiniMax‑M3)

- [ ] Las dos pantallas están en los ficheros del contrato y se enrutan bien.
- [ ] Los datos vienen de `balances.person` (no hay sumas de dinero en la pantalla).
- [ ] El saldo va con el signo de la regla (`+` a favor, `−` U+2212 debe).
- [ ] Las dos secciones listan lo del núcleo, en su orden, con la fecha de la aportación y el mes
      de la parte.
- [ ] «Devolver lo que sobra» guarda con `refunds.create` y vuelve al saldo.
- [ ] El botón `Devolver` no se pinta si quien mira no es tesorero, y está deshabilitado con el
      importe inválido.
- [ ] Las claves nuevas están **solo** en `es.ts`, con los textos exactos; `ca.ts` y `en.ts` **no se
      han tocado**.
- [ ] El recorrido tiene el nombre literal del brief y pasa con axe (0 fallos) y sin errores en la
      consola.

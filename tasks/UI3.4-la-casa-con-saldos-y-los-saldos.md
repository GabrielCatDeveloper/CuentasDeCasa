---
id: UI3.4
titulo: La casa con saldos (la fila de lo que falta por poner) y la pantalla de saldos
estado: pendiente
quien: flash
padre: UI3
depende: UI3.3
intentos: 0
reintentos: 3
criterio: make check && make app-check && make app-textos && test -f app/src/pantallas/saldos.tsx && grep -qF 'export function Saldos' app/src/pantallas/saldos.tsx && grep -qF 'saldos.titulo' app/src/i18n/es.ts && grep -qF 'casa.saldos' app/src/i18n/es.ts && grep -q 'los saldos de la casa' app/e2e/saldos.spec.ts
---

# La casa con saldos y la pantalla de saldos

## Objetivo

Dos pantallas del recorrido **11 · Lo que te toca y los saldos**:

1. **La tarjeta de la casa**: la fila «Aún tienes que poner en el bote» (que **hoy** dice `casa.debes`
   y usa el saldo) pasa a usar la **cuota del núcleo** (`client.quota`), y salen la fila «Saldos» y
   la fila «Reservas del bote» (la de las reservas **ya existe** en la pantalla del mes).
2. **«Saldos»**: el saldo de cada persona de la casa y el de quien mira la pantalla.

## Contexto

- **Skills que hay que leer antes de tocar nada**:
  - `.opencode/skills/cdc-frontend/SKILL.md` — la interfaz solo llama a `core/`; los **cuatro
    estados**; los formularios; el dinero.
  - `.opencode/skills/cdc-accesibilidad/SKILL.md` — **obligatoria**: el estado no se dice solo con
    el color (el saldo lleva **signo**); 44 px; foco visible.
  - `.opencode/skills/cdc-dinero/SKILL.md` — **céntimos enteros**; el saldo **con signo**: `+` o `−`
    (signo menos **U+2212**, no un guion).
  - `.opencode/skills/cdc-textos/SKILL.md` — los textos salen de `t("clave")`, **letra por letra** del
    prototipo.
- **Lo que ya existe** (míralo antes de escribir):
  - `app/src/ui/componentes.tsx`: **`Fila`**, **`FilaSaldo`** (de **UI3.1**), **`TarjetaImporte`**,
    **`Boton`**, **`BotonEnlace`**, **`Aviso`**, **`Ventana`**, **`BarraConVolver`**,
    **`BarraPrincipal`**.
  - `app/src/pantallas/casas.tsx`: **`Casa`** (la pantalla de la casa, con la tarjeta de «La casa»
    y las filas «Este mes», «Miembros» y «Reparto»), **`casaActual()`** y **`detalleReparto()`**.
  - `app/src/pantallas/estados.tsx`: **`Cargando`**, **`ErrorDeCarga`**.
  - `app/src/carga.ts`: **`useCarga(cargar, deps)`**.
  - `app/src/App.tsx`: **`Dentro()`** (la función `pantallaDe(ruta)`).
  - `app/src/i18n/index.tsx`: **`useT()`** con `t`, `tn`, `euros` y `error`.
- **El núcleo** (`core/src/local/client.ts`):
  - **`quota.get(houseId, period?)`**: la cuota de la casa en un mes (`Quota`: `period` y `people`,
    con `plannedCents`, `paidCents`, `creditCents` y **`dueCents`** por persona).
  - **`balances.house(houseId)`**: el saldo de la casa. Devuelve `Balance` con `potCents`,
    `potReservedCents`, `potFreeCents` y **`people`** (una `PersonLine` por persona: `userId`,
    `username`, `name`, `isMember`, `chargedCents`, `contributedCents`, `paidOutOfPocketCents`,
    `refundedCents`, `pendingCents` y **`balanceCents`**, que es **positivo = debe** y **negativo =
    está a favor**).
  - **`members.list(houseId)`**: los miembros (con su `name` y su rol).
- **El prototipo** (`design/build/53-devolver-y-casa.js` y `design/build/52-saldos.js`):
  - **`contenidoCasaConSaldos()`** (línea 53 de `53-devolver-y-casa.js`): la fila `Aún tienes que
    poner en el bote` (con el importe `38,94 €` de detalle), el botón `Poner dinero` (primario,
    debajo de la fila), la fila `Este mes` (con `Falta por pagar 142,49 € de 172,49 €`), la fila
    `Saldos`, la fila `Reservas del bote` y las de D5 (`Miembros` y `Reparto`). Las tres primeras
    son **nuevas**: las de D5 se quedan al final, igual que están.
  - **`contenidoSaldos()`** (línea 50 de `52-saldos.js`): la tarjeta de importe con la etiqueta
    `Tu saldo`, el importe `+2,56 €` y el apoyo `Lo tienes a favor`; las **filas de cada persona**
    (con su avatar y su saldo con signo: `+2,57 €`, `+12,57 €`…; la de quien mira lleva `Tú` en el
    detalle y la que quiere que se lo devuelvan lleva `Quiere que se lo devuelvan`); y el texto de
    abajo `Lo que ha puesto cada uno menos su parte de lo que ya se ha pagado.` (pequeño, en
    `text/secondary`). Es una «Ventana · Detalle» con el título `Saldos` y la pestaña `Pagos`
    activa.
- **La épica UI3**:
  - «La tarjeta de «La casa» que hoy dice `casa.debes` / `casa.alDia` pasa a usar la cuota del
    núcleo (`client.quota`).»
  - «Con «Cada uno ve solo lo suyo» (`House.ownOnly`, de UI2), «Saldos» enseña lo que da el núcleo
    (solo lo propio): nada de totales calculados con lo de los demás.»
- **El recorrido**: `app/e2e/saldos.spec.ts` (lo crea **UI3.2**: **añade** tu parte).

## Ficheros

- `app/src/pantallas/saldos.tsx` — **nuevo**: `Saldos`.
- `app/src/pantallas/casas.tsx` — **se toca**: la tarjeta de la casa usa la cuota; y salen las filas
  «Aún tienes que poner en el bote», «Poner dinero», «Saldos» y «Reservas del bote».
- `app/src/App.tsx` — **se toca**: se enruta la pantalla «Saldos».
- `app/src/i18n/es.ts` — **se toca**: las claves nuevas del contrato.
- `app/e2e/saldos.spec.ts` — **se toca**: se **añade** la parte del recorrido de esta subtarea.
- `app/e2e/alcance.spec.ts` — **se toca**: las pantallas nuevas de esta subtarea (`saldos`) salen en su
  lista `PANTALLAS` y en su recorrido `RECORRIDO`.
**No** se tocan: `app/src/ui/*`, `app/src/estilos/*`, `app/src/i18n/ca.ts`, `app/src/i18n/en.ts`, ni
nada de `core/` o `design/`.

## Contrato

### Las rutas

| Ruta | Pantalla |
|---|---|
| `/casa/:id/saldos` | **Saldos** |

### En `app/src/pantallas/saldos.tsx` (nuevo)

**`Saldos({ id }: { id: string })`**:

- `Ventana` con `BarraConVolver` (título: **`Saldos`**, `atras` = `/casa/<id>`) y
  `pantalla="saldos"`.
- Carga: `cliente.balances.house(id)` (los saldos) y `cliente.members.list(id)` (los nombres).
- **La tarjeta de tu saldo**: un `TarjetaImporte` con:
  - la etiqueta **`Tu saldo`**,
  - el importe: **el saldo de quien mira con el signo delante** (ver «El signo» más abajo),
  - el apoyo **`Lo tienes a favor`** **solo si** el saldo de quien mira es **negativo** (está a
    favor). Si el saldo es `0` o positivo, **no** hay apoyo.
  - El tono: **`aFavor`** si el saldo es negativo (está a favor) y **`neutro`** si es `0` o
    positivo (debe). **Nunca** el tono `debe` (rojo): el saldo de la casa no es un error.
- **Las filas de las personas**: una por persona de `saldo.people`, **en el orden del núcleo** (no
  las reordenes), con el componente `FilaSaldo` de **UI3.1**:
  - el nombre (`persona.name`; si está vacío, `comun.sinNombre`),
  - el saldo **con el signo delante**,
  - el detalle:
    - **`Tú`** si la persona es quien mira,
    - y **solo una cosa a la vez**: si la persona es quien mira, el detalle es `Tú`; si no, **no**
      hay detalle (el detalle «Quiere que se lo devuelvan» del prototipo **no se puede saber**: el
      núcleo no dice si alguien quiere que se lo devuelvan, así que **no se pinta**).
- **El texto de abajo**: `Lo que ha puesto cada uno menos su parte de lo que ya se ha pagado.` (un
  `p` con las clases `t-pequeno t-secundario`).
- Los **cuatro** estados: cargando (`Cargando`), error (`ErrorDeCarga`), listo.
- El **vacío**: si `saldo.people` está vacío, sale la tarjeta de tu saldo con `0,00 €` y el texto de
  abajo: no hay un estado vacío aparte (el prototipo no lo tiene).

#### «El signo» (la regla del saldo con signo)

El `PersonLine.balanceCents` del núcleo es **positivo = debe** y **negativo = está a favor**. La
interfía lo enseña **al revés** (como el prototipo: «+2,56 €» es estar a favor):

- Si `balanceCents < 0`: el importe es **`+{euros(-balanceCents)}`** (por ejemplo `+2,56 €`).
- Si `balanceCents > 0`: el importe es **`−{euros(balanceCents)}`** (signo menos **U+2212**, por
  ejemplo `−12,57 €`).
- Si `balanceCents === 0`: el importe es **`euros(0)`** (sin signo): `0,00 €`.

**El signo va pegado al importe, sin espacio**: `+2,56 €`.

### En `app/src/pantallas/casas.tsx` (se toca)

En la pantalla `Casa`:

1. La **tarjeta de la casa** (la de `tarjeta--debe` / `tarjeta--al-dia`) pasa a usar la **cuota**:
   - La carga añade `cliente.quota.get(id)` (el mes en curso).
   - La línea de quien mira es la de `quota.people` cuya `userId` sea el de
     `cuenta.person.personId`.
   - El importe de la tarjeta es **`euros(mia.dueCents)`** (no el saldo): es lo que le falta por
     poner en el bote este mes.
   - Si `dueCents > 0`: la tarjeta es la de `tarjeta--debe` (con la etiqueta `casa.debes`).
   - Si `dueCents === 0`: la tarjeta es la de `tarjeta--al-dia` (con `casa.alDia` y
     `casa.alDia.texto`).
   - **El saldo (`saldo.people`) ya no se usa para la tarjeta**: la carga de `Casa` sigue trayendo
     `cliente.balances.house(id)` (lo usa el plan de pagos y… **no**: quítalo si no se usa para
     nada más; si lo usas, dévalo). **Ojo**: `debe` era `Math.max(0, mio?.balanceCents ?? 0)`:
     esa línea **desaparece** (la cuota la da el núcleo).
2. **La fila «Aún tienes que poner en el bote»**: una `Fila` con:
   - el título `casa.debes` (`Aún tienes que poner en el bote`),
   - el detalle: `euros(mia.dueCents)`,
   - y **solo si `dueCents > 0`** (si es 0, la fila **no** se pinta: no hay nada que poner).
   - **Va la primera** de la lista de filas de la casa.
3. **El botón «Poner dinero»**: un `Boton` primario y **ancho**, **debajo** de esa fila (no dentro:
   la `Fila` no admite un botón). Lleva a `/casa/<id>/poner-dinero`.
   - **Solo si `dueCents > 0`**.
4. **La fila «Saldos»**: una `Fila` con el título `casa.saldos` (`Saldos`), **sin** detalle, que
   lleva a `/casa/<id>/saldos`.
5. **La fila «Reservas del bote»**: una `Fila` con el título `casa.reservas` (`Reservas del bote`),
   **sin** detalle, que lleva a `/casa/<id>/reservas` (la pantalla de las reservas **ya existe**:
   `app/src/pantallas/reservas.tsx`).
6. El **orden** de las filas de la casa es este (como en el prototipo):
   1. `Aún tienes que poner en el bote` (+ el botón «Poner dinero», debajo)
   2. `Este mes`
   3. `Saldos`
   4. `Reservas del bote`
   5. `Miembros`
   6. `Reparto`
7. La casa que hay que actualizar (`bloqueada`): las filas que llevan a otro sitio siguen con
   `propsDeFila(...)` (la misma deshabilitación que ahora). **La fila «Saldos» y la de
   «Reservas del bote»** también usan `propsDeFila(...)`.

### Las claves de `app/src/i18n/es.ts`

**Se añaden** (estos textos, **letra por letra** del prototipo):

| Clave | Texto |
|---|---|
| `casa.saldos` | `Saldos` |
| `casa.reservas` | `Reservas del bote` |
| `saldos.titulo` | `Saldos` |
| `saldos.tuSaldo` | `Tu saldo` |
| `saldos.aFavor` | `Lo tienes a favor` |
| `saldos.tu` | `Tú` |
| `saldos.explicacion` | `Lo que ha puesto cada uno menos su parte de lo que ya se ha pagado.` |

**Las claves nuevas van **solo** en `es.ts`**: `ca.ts` y `en.ts` **no se tocan**.

**Las claves que ya existen y **no** se tocan**: `casa.debes`, `casa.alDia`, `casa.alDia.texto`,
`casa.esteMes`, `casa.esteMes.detalle`, `casa.esteMes.todoPagado`, `casa.miembros`,
`casa.reparto`, `casa.reparto.detalle`, `cuota.ponerDinero` (de **UI3.2**).

## Requisitos

1. La pantalla «Saldos» está en `app/src/pantallas/saldos.tsx` y se enruta con la ruta del
   contrato.
2. Los saldos los da **el núcleo** (`balances.house`): la pantalla **no calcula** saldos ni totales.
3. El saldo se enseña **con el signo** (`+` / `−` U+2212) y la regla del signo es la del contrato
   (negativo del núcleo = a favor = `+`).
4. El apoyo `Lo tienes a favor` sale **solo** si el saldo de quien mira es negativo.
5. Las filas de las personas van **en el orden del núcleo** y la de quien mira lleva `Tú`.
6. La tarjeta de la casa usa **`quota.get`** (el `dueCents`), **no** el saldo.
7. La fila «Aún tienes que poner en el bote» y el botón «Poner dinero» salen **solo** si hay algo
   que poner (`dueCents > 0`).
8. Las filas de la casa están en el orden del contrato.
9. Los **cuatro** estados están en «Saldos».
10. Las claves nuevas están **solo** en `es.ts`, con los textos **exactos** del contrato.
11. `ca.ts` y `en.ts` **no se tocan**; `make app-textos` **no falla**.
12. Los comentarios del código están en **castellano** y explican el porqué.

13. Las pantallas nuevas de esta subtarea (`saldos`) están en `app/e2e/alcance.spec.ts`: su `data-pantalla` sale en la lista `PANTALLAS` y en el
    recorrido `RECORRIDO` (si no, el recorrido de alcance **falla** con «pantallas de la
    app sin recorrer»).
## Verificación

`make check && make app-check && make app-textos && make app-e2e E2E=saldos`.

**El recorrido** (`app/e2e/saldos.spec.ts`), con el **nombre literal**: `los saldos de la casa`.

Lo que esta subtarea comprueba (al final del fichero, **añadido** a lo que haya):

- Se crea la cuenta (`crearCuenta`) y la casa (`crearCasa`).
- En la casa (la pantalla de `/#/casa/<id>`) se ven la fila `Saldos` y la fila `Reservas del bote`.
  `revisar(page, "La casa")`.
- Se pulsa la fila `Saldos`: se llega a `/#/casa/<id>/saldos`; se ve la tarjeta `Tu saldo` con
  `0,00 €` y la fila de `Ana` (la de quien mira) con el detalle `Tú`.
  `revisar(page, "Saldos")`.
- Se vuelve a la casa (con el botón de «Volver») y se comprueba que la fila
  `Aún tienes que poner en el bote` **no** está (la casa está vacía: no hay nada que poner).
- `sinErrores(errores)` al final.

## Fuera de alcance

- **«Saldo de una persona»** y **«Devolver lo que sobra»**: son de **UI3.5**.
- **Los roles** (salir de la casa, dejar de ser admin): son de **UI3.6**.
- **La cuenta personal** (deudas, contactos, devoluciones): son de **UI3.7** en adelante.
- El **detalle «Quiere que se lo devuelvan»**: el núcleo no lo da; **no se pinta** (y va anotado en
  `tasks/UI3-notas.md`).
- Los textos en `ca.ts` y `en.ts`: los traduce el principal por tandas.
- El `README` de la app: es de **UI3.12**.

## Informe

Los ficheros tocados, las claves añadidas, y la salida de `make check`, `make app-check`,
`make app-textos` y `make app-e2e E2E=saldos`.

## Revisión (MiniMax‑M3)

- [ ] «Saldos» está en `app/src/pantallas/saldos.tsx` y se enruta bien.
- [ ] Los saldos vienen de `balances.house` (no hay sumas de dinero en la pantalla).
- [ ] El signo es el del contrato (`+` para el que está a favor, `−` U+2212 para el que debe) y va
      pegado al importe.
- [ ] El apoyo `Lo tienes a favor` sale solo con el saldo negativo.
- [ ] Las filas van en el orden del núcleo y la de quien mira lleva `Tú`.
- [ ] La tarjeta de la casa usa `quota.get` (`dueCents`), no el saldo.
- [ ] La fila «Aún tienes que poner en el bote» y el botón «Poner dinero» salen solo si hay algo
      que poner.
- [ ] Las filas de la casa están en el orden del contrato.
- [ ] Las claves nuevas están **solo** en `es.ts`, con los textos exactos; `ca.ts` y `en.ts` **no se
      han tocado**.
- [ ] El recorrido tiene el nombre literal del brief y pasa con axe (0 fallos) y sin errores en la
      consola.

---
id: UI3.7
titulo: La cuenta personal: «Mis deudas» (lo que te deben, lo que debes y lo que está por aceptar) y «Sin deudas»
estado: pendiente
quien: flash
padre: UI3
depende: UI3.1
intentos: 0
reintentos: 3
criterio: make check && make app-check && make app-textos && test -f app/src/pantallas/cuenta-personal.tsx && grep -qF 'export function MisDeudas' app/src/pantallas/cuenta-personal.tsx && grep -qF 'export function SinDeudas' app/src/pantallas/cuenta-personal.tsx && grep -qF 'deudas.titulo' app/src/i18n/es.ts && grep -qF 'deudas.sinDeudas.titulo' app/src/i18n/es.ts && grep -q 'mis deudas' app/e2e/cuenta-personal.spec.ts
---

# La cuenta personal: «Mis deudas» y «Sin deudas»

## Objetivo

Las dos primeras pantallas de la **cuenta personal** (el recorrido **15 · Le presto dinero a alguien
que no usa la app** y **16 · Una deuda con alguien de casa**):

1. **«Mis deudas»**: lo que te deben, lo que debes, lo que está **por aceptar** y las deudas
   **abiertas**.
2. **«Sin deudas»**: el estado vacío (no hay ni lo que debes ni lo que te deben).

La cuenta personal va en la **pestaña «Cuenta»**, como en el prototipo: es una pantalla **sibling**
de «Tu cuenta», no una sección dentro de ella.

## Contexto

- **Skills que hay que leer antes de tocar nada**:
  - `.opencode/skills/cdc-frontend/SKILL.md` — la interfaz solo llama a `core/`; los **cuatro
    estados**; el dinero.
  - `.opencode/skills/cdc-accesibilidad/SKILL.md` — **obligatoria**: 44 px; foco visible; el estado
    no se dice solo con el color; nada que dependa solo del color.
  - `.opencode/skills/cdc-dinero/SKILL.md` — **céntimos enteros**; los importes con `euros()`.
  - `.opencode/skills/cdc-textos/SKILL.md` — los textos salen de `t("clave")`, **letra por letra** del
    prototipo.
  - `.opencode/skills/cdc-seguridad/SKILL.md` — la **cuenta personal es privada**: solo la ve quien la
    lleva; nunca `innerHTML` con datos.
- **Lo que ya existe** (míralo antes de escribir):
  - `app/src/ui/componentes.tsx`: **`EstadoVacio`** (de **UI3.1**), **`Fila`**, **`FilaPersona`**,
    **`FilaSaldo`**, **`TarjetaImporte`**, **`Boton`**, **`BotonPequeno`** (de **UI3.1**),
    **`BotonEnlace`**, **`Aviso`**, **`Ventana`**, **`BarraConVolver`**, **`BarraPrincipal`**.
  - `app/src/pantallas/cuenta.tsx`: **`TuCuenta`** (la pantalla de la pestaña «Cuenta»).
  - `app/src/pantallas/estados.tsx`: **`Cargando`**, **`ErrorDeCarga`**.
  - `app/src/carga.ts`: **`useCarga(cargar, deps)`**.
  - `app/src/App.tsx`: **`Dentro()`** (la función `pantallaDe(ruta)`).
  - `app/src/rutas.tsx`: **`volver(alternativa)`** e **`ir(ruta)`**.
  - `app/src/i18n/index.tsx`: **`useT()`** con `t`, `tn`, `euros` y `error`.
- **El núcleo** (`core/src/local/client.ts`):
  - **`account.summary()`**: el resumen de la cuenta personal. Devuelve `Account`:
    - **`owedToMeCents`**: lo que te deben en total,
    - **`iOweCents`**: lo que debes en total,
    - **`netCents`**: `owedToMeCents − iOweCents`,
    - **`people`**: el desglose por contraparte (ordenado por nombre), cada uno con `party`
      (`kind`: `"user"` o `"contact"`; `id`; `name`; `username`), **`owesMeCents`**,
      **`iOweCents`** y `netCents`.
  - **`debts.list(filter?)`**: las deudas de la cuenta personal (las más nuevas primero). Filtros:
    `status` (`"pending_acceptance"`, `"open"`, `"settled"` o `"rejected"`), `contactId` y `userId`.
    Cada `Debt` trae:
    - `id`,
    - **`direction`**: `"i_owe"` (quien pregunta debe) o `"owes_me"` (le deben a quien pregunta),
    - **`counterparty`**: la otra parte (`Party`: `kind`, `id`, `name`, `username`),
    - `amountCents` (el importe original),
    - `repaidCents` (lo ya devuelto),
    - **`remainingCents`** (lo que queda por pagar: `amountCents − repaidCents`),
    - `note`,
    - **`status`**: `"pending_acceptance"`, `"open"`, `"settled"` o `"rejected"`,
    - `createdById`, `createdAt`, `decidedAt`,
    - `origin` (`{ kind, houseId, houseName }` o `null`),
    - y **`repayments`**: las devoluciones (de más antigua a más reciente), cada una con `id`,
      `amountCents`, `paidAt`, `note`, `status` y `createdById`.
  - **`debts.accept(debtId)`** y **`debts.reject(debtId)`**: acepta o rechaza una deuda (la **otra**
    parte).
  - **`contacts.list()`**: los contactos (gente sin cuenta).
- **El prototipo** (`design/build/55-cuenta-personal.js`):
  - **`contenidoMisDeudas()`** (línea 85): las **dos tarjetas pequeñas** en una fila (`Te deben`
    con `25,00 €` y el apoyo `De 45,00 €`; `Debes` con `20,00 €`, sin apoyo); el texto `Solo lo ves
    tú.`; la sección `Por aceptar` con una **tarjeta** que lleva dentro la fila de la persona (`Bea
    dice que le debes 20,00 €`, con el detalle `Entradas del concierto`) y los **dos botones
    pequeños** `Aceptar` y `Rechazar`; la sección `Abiertas` con las filas `Marta te debe` (con
    `25,00 €` y el detalle `Cena de cumpleaños · De 45,00 €`) y `Debes a Carlos` (con `20,00 €`); y
    los **dos botones** de abajo `Apuntar una deuda` (primario, ancho) y `Contactos` (fantasma,
    ancho). La barra es la de **Tipo=Cuenta** (el título y **sin** el selector de casa).
  - **`contenidoSinDeudas()`** (línea 246): el **estado vacío** con el icono del check (`Hecho`), el
    título `No debes nada ni te deben nada`, el texto `Apunta lo que prestas o lo que te prestan,
    con gente de tus casas o con quien quieras.` y el botón `Apuntar una deuda`. La pantalla va
    **centrada**.
- **La épica UI3**: «La cuenta personal va en la pestaña «Cuenta» como en el prototipo (mira
  `55-cuenta-personal.js`: dónde se entra y qué la separa de «Tu cuenta»). Su API es la de «La
  cuenta personal en local» de `core/README.md` (`client.contacts`, `client.debts`, el resumen).»
- **El recorrido**: `app/e2e/cuenta-personal.spec.ts` (**nuevo**, lo crea esta subtarea).

## Ficheros

- `app/src/pantallas/cuenta-personal.tsx` — **nuevo**: `MisDeudas` y `SinDeudas`.
- `app/src/pantallas/cuenta.tsx` — **se toca**: la fila que lleva a la cuenta personal.
- `app/src/App.tsx` — **se toca**: se enrutan las dos pantallas.
- `app/src/i18n/es.ts` — **se toca**: las claves nuevas del contrato.
- `app/e2e/cuenta-personal.spec.ts` — **nuevo**: la parte del recorrido de esta subtarea (el fichero
  es de varias subtareas de UI3: **no** reescribas lo que haya).

**No** se tocan: `app/src/ui/*`, `app/src/estilos/*`, `app/src/i18n/ca.ts`, `app/src/i18n/en.ts`, ni
- `app/e2e/alcance.spec.ts` — **se toca**: las pantallas nuevas de esta subtarea (`mis-deudas` y `sin-deudas`) salen en su
  lista `PANTALLAS` y en su recorrido `RECORRIDO`.
nada de `core/` o `design/`.

## Contrato

### Las rutas

| Ruta | Pantalla |
|---|---|
| `/cuenta/deudas` | **Mis deudas** (o **Sin deudas**) |
| `/cuenta/deudas/:debtId` | **Deuda** / **Deuda por aceptar** (son de **UI3.10**) |

### En `app/src/pantallas/cuenta-personal.tsx` (nuevo)

**1. `MisDeudas()`**:

- `Ventana` con `BarraPrincipal` (título: **`Mis deudas`**, **sin** la acción de «Cambiar de
  casa»: la cuenta personal no es una casa) y `pantalla="mis-deudas"`.
- Carga: `cliente.account.summary()` y `cliente.debts.list()`.
- **Si no hay ninguna deuda** (las de `debts.list()` están vacías, o el resumen tiene los dos
  totales a 0 **y** no hay ninguna deuda por aceptar): se pinta **`SinDeudas`** (la pantalla de
  abajo) en vez de esta. La condición es: **`debts.list()` está vacío**.
- **Las dos tarjetas** (en una fila: el `div` con la clase `fila-reparto`), cada una un
  `TarjetaImporte` con `tamano="pequeno"`:
  - **`Te deben`**: el importe `euros(resumen.owedToMeCents)`, el tono **`aFavor`**, y el apoyo
    **`De {importe}`** **solo si** hay alguna deuda abierta de la que te deben y **el importe
    original** de esa deuda es **mayor** que lo que queda (`amountCents > remainingCents`): el
    apoyo dice de cuánto era la deuda antes de las devoluciones (el mismo dato que va en el detalle
    de la fila).
    - **Ojo**: el apoyo es **uno**: el de la **primera** deuda de las que te deben (en el orden del
      núcleo) que tenga devoluciones. Si ninguna tiene devoluciones, **no hay apoyo**.
  - **`Debes`**: el importe `euros(resumen.iOweCents)`, el tono **neutro** (`neutro`: deber no es un
    error), y **sin apoyo**.
- **El texto**: `Solo lo ves tú.` (un `p` con las clases `t-pequeno t-secundario`).
- **La sección «Por aceptar»** (un `h2` con la clase `t-titulo-seccion`): **solo si** hay alguna
  deuda con `status === "pending_acceptance"`.
  - Cada una va en una **tarjeta** (un `div` con las clases `tarjeta` —la de
    `app/src/estilos/componentes.css`—; **no** hay una clase nueva: usa `tarjeta`).
  - Dentro de la tarjeta:
    - la **fila de la persona**: un `FilaPersona` (de `app/src/ui/componentes.tsx`) con:
      - el nombre: **`{nombre} dice que le debes {importe}`**, donde `{nombre}` es el
        `counterparty.name` y `{importe}` es `euros(deuda.remainingCents)`. **Si la dirección es
        `"owes_me"`** (es decir, **te deben** a ti, pero está **por aceptar**), el texto es
        **`{nombre} dice que te debe {importe}`**.
      - **Ojo**: el `FilaPersona` de la app **no** acepta un importe aparte: el texto va en el
        `nombre` (que es el `nombre` del componente, aunque no sea un nombre). El `FilaPersona`
        **pinta** el avatar con la inicial de ese texto: **no** uses el `FilaPersona` para esto;
        usa el `Fila` (con `izquierda={<Avatar letra={...}/>}`) para que el avatar sea la inicial
        del **nombre de la persona**, y pon el texto completo en el `titulo`.
      - el detalle: la **nota** de la deuda (`deuda.note`), si la hay.
    - los **dos botones pequeños** (`BotonPequeno` de **UI3.1**), uno al lado del otro:
      - **`Aceptar`** (primario): `await cliente.debts.accept(deuda.id)` y se **recarga** la
        pantalla (la deuda sale de «Por_acceptar» y pasa a «Abiertas»).
      - **`Rechazar`** (peligro secundario): `await cliente.debts.reject(deuda.id)` y se recarga.
- **La sección «Abiertas»** (un `h2` con la clase `t-titulo-seccion`): **solo si** hay alguna deuda
  con `status === "open"`.
  - Cada una es un `Fila` (con `izquierda={<Avatar letra={...}/>}`) con:
    - el título:
      - si `direction === "owes_me"` (te deben): **`{nombre} te debe`**,
      - si `direction === "i_owe"` (debes): **`Debes a {nombre}`**,
    - el importe: `euros(deuda.remainingCents)` (en la prop `derecha`).
    - el detalle: la **nota** (`deuda.note`) y, si la deuda **ya tiene devoluciones** (su
      `amountCents` es **mayor** que su `remainingCents`), el texto **`De {importe}`** con el
      importe original. Los dos textos van **separados por ` · `** (un punto medio con espacios):
      `Cena de cumpleaños · De 45,00 €`.
      - Si no hay nota, solo el `De {importe}`; si no hay devoluciones, solo la nota.
- **Los dos botones de abajo** (en una fila, el `div` con la clase `fila-reparto`):
  - **`Apuntar una deuda`** (primario, ancho): lleva a `/cuenta/deudas/nueva` (la pantalla es de
    **UI3.9**: la ruta **se crea** aquí, aunque la pantalla todavía no exista).
  - **`Contactos`** (fantasma, ancho): lleva a `/cuenta/contactos` (la pantalla es de **UI3.8**: la
    ruta **se crea** aquí).
- Los **cuatro** estados: cargando (`Cargando`), error (`ErrorDeCarga`), listo.

**2. `SinDeudas()`**:

- `Ventana` con `BarraPrincipal` (título: **`Mis deudas`**) y `centrado`, y `pantalla="sin-deudas"`.
- No carga nada del núcleo (es el estado vacío): se pinta directamente.
- El contenido: un `EstadoVacio` (de **UI3.1**) con:
  - el icono **`hecho`** (el ✓: sin deudas es una buena noticia),
  - el título **`No debes nada ni te deben nada`**,
  - el texto **`Apunta lo que prestas o lo que te prestan, con gente de tus casas o con quien
    quieras.`**,
  - y la acción: el botón **`Apuntar una deuda`** (que lleva a `/cuenta/deudas/nueva`).
- **Ojo**: el `EstadoVacio` de **UI3.1** recibe la acción como `{ texto, onClick }`: aquí el
  `onClick` es `() => ir("/cuenta/deudas/nueva")`.

### En `app/src/pantallas/cuenta.tsx` (se toca)

- En la pantalla «Tu cuenta», **al principio** (después de la sección del código de persona y
  **antes** de la lista de «Nombre», «Edad», «Trabajo»…; el orden exacto es el que tú veas mejor,
  pero **tiene que estar en la parte de arriba**), se añade una **fila** en la lista (la
  `<ul className="lista">`):
  - el título: **`Mis deudas`** (la clave `deudas.titulo`),
  - y **sin** detalle.
  - La fila lleva a `/cuenta/deudas`.
- **Lo demás de «Tu cuenta» no se toca**.

### Las claves de `app/src/i18n/es.ts`

**Se añaden** (estos textos, **letra por letra** del prototipo):

| Clave | Texto |
|---|---|
| `deudas.titulo` | `Mis deudas` |
| `deudas.teDeben` | `Te deben` |
| `deudas.debes` | `Debes` |
| `deudas.de` | `De {importe}` |
| `deudas.privado` | `Solo lo ves tú.` |
| `deudas.porAceptar` | `Por aceptar` |
| `deudas.aceptar` | `Aceptar` |
| `deudas.rechazar` | `Rechazar` |
| `deudas.abiertas` | `Abiertas` |
| `deudas.teDebe` | `{nombre} te debe` |
| `deudas.debesA` | `Debes a {nombre}` |
| `deudas.diceQueTeDebes` | `{nombre} dice que le debes {importe}` |
| `deudas.diceQueTeDebe` | `{nombre} dice que te debe {importe}` |
| `deudas.apuntar` | `Apuntar una deuda` |
| `deudas.contactos` | `Contactos` |
| `deudas.sinDeudas.titulo` | `No debes nada ni te deben nada` |
| `deudas.sinDeudas.texto` | `Apunta lo que prestas o lo que te prestan, con gente de tus casas o con quien quieras.` |

**Las claves nuevas van **solo** en `es.ts`**: `ca.ts` y `en.ts` **no se tocan**.

## Requisitos

1. `MisDeudas` y `SinDeudas` están en `app/src/pantallas/cuenta-personal.tsx` y se enrutan con las
   rutas del contrato.
2. Los totales y el desglose los da **`account.summary()`**: la pantalla **no suma** importes.
3. La fila de «Mis deudas» está en «Tu cuenta» y lleva a `/cuenta/deudas`.
4. La barra de «Mis deudas» **no** tiene la acción de «Cambiar de casa».
5. La pantalla «Sin deudas» se pinta cuando `debts.list()` está vacío, y es un `EstadoVacio`
   **centrado** con el icono del check.
6. Las secciones «Por aceptar» y «Abiertas» salen **solo si** hay deudas de ese tipo, y las filas
   van **en el orden del núcleo**.
7. El apoyo `De {importe}` sale **solo** si la deuda tiene devoluciones (el importe original es
   mayor que lo que queda).
8. «Aceptar» y «Rechazar» llaman a `debts.accept` / `debts.reject` y **recargan** la pantalla.
9. Los **cuatro** estados están en «Mis deudas».
10. Las claves nuevas están **solo** en `es.ts`, con los textos **exactos** del contrato.
11. `ca.ts` y `en.ts` **no se tocan**; `make app-textos` **no falla**.
12. Los comentarios del código están en **castellano** y explican el porqué.

13. Las pantallas nuevas de esta subtarea (`mis-deudas` y `sin-deudas`) están en `app/e2e/alcance.spec.ts`: su `data-pantalla` sale en la lista `PANTALLAS` y en el
    recorrido `RECORRIDO` (si no, el recorrido de alcance **falla** con «pantallas de la
    app sin recorrer»).
## Verificación

`make check && make app-check && make app-textos && make app-e2e E2E=cuenta-personal`.

**El recorrido** (`app/e2e/cuenta-personal.spec.ts`), con el **nombre literal**: `mis deudas`.

Lo que esta subtarea comprueba (al final del fichero, **añadido** a lo que haya):

- Se crea la cuenta (`crearCuenta`).
- Se llega a la pestaña «Cuenta» (`/#/cuenta`) y se ve la fila `Mis deudas`.
  `revisar(page, "Tu cuenta")`.
- Se pulsa la fila `Mis deudas`: se llega a `/#/cuenta/deudas` y se ve el **estado vacío**
  (`No debes nada ni te deben nada`), con el botón `Apuntar una deuda`.
  `revisar(page, "Sin deudas")`.
- `sinErrores(errores)` al final.

## Fuera de alcance

- **«Apuntar una deuda»**: es de **UI3.9** (la ruta `/cuenta/deudas/nueva` **se crea** aquí).
- **«Contactos»**, **«Nuevo contacto»** y **«No se puede borrar el contacto»**: son de **UI3.8** (la
  ruta `/cuenta/contactos` **se crea** aquí).
- **«Deuda»** y **«Deuda por aceptar»**: son de **UI3.10**.
- **«Apuntar una devolución»**, **«Devolución demasiado grande»** y **«Devolución por
  confirmar»**: son de **UI3.11**.
- Los textos en `ca.ts` y `en.ts`: los traduce el principal por tandas.
- El `README` de la app: es de **UI3.12**.

## Informe

Los ficheros tocados, las claves añadidas, y la salida de `make check`, `make app-check`,
`make app-textos` y `make app-e2e E2E=cuenta-personal`.

## Revisión (MiniMax‑M3)

- [ ] `MisDeudas` y `SinDeudas` están en `app/src/pantallas/cuenta-personal.tsx` y se enrutan bien.
- [ ] La fila `Mis deudas` está en «Tu cuenta» y lleva a `/cuenta/deudas`.
- [ ] La barra de «Mis deudas» no tiene la acción de «Cambiar de casa».
- [ ] Los totales salen de `account.summary()` (no hay sumas de importes en la pantalla).
- [ ] «Sin deudas» es un `EstadoVacio` centrado con el icono del check y los textos exactos.
- [ ] Las secciones salen solo si hay deudas de ese tipo, y en el orden del núcleo.
- [ ] El apoyo `De {importe}` sale solo si la deuda tiene devoluciones.
- [ ] «Aceptar» y «Rechazar» llaman al núcleo y recargan.
- [ ] Las claves nuevas están **solo** en `es.ts`, con los textos exactos; `ca.ts` y `en.ts` **no se
      han tocado**.
- [ ] El recorrido tiene el nombre literal del brief y pasa con axe (0 fallos) y sin errores en la
      consola.

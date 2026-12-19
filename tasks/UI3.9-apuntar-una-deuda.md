---
id: UI3.9
titulo: Apuntar una deuda: con un contacto o con alguien de casa
estado: pendiente
quien: flash
padre: UI3
depende: UI3.8 OD16 RD
intentos: 0
reintentos: 3
criterio: make check && make app-check && make app-textos && test -f app/src/pantallas/apuntar-deuda.tsx && grep -qF 'export function ApuntarUnaDeuda' app/src/pantallas/apuntar-deuda.tsx && grep -qF 'deuda.nueva.titulo' app/src/i18n/es.ts && grep -qF 'deuda.nueva.quien' app/src/i18n/es.ts && grep -q 'apuntar una deuda' app/e2e/cuenta-personal.spec.ts
---

# Apuntar una deuda

## Objetivo

La pantalla de **apuntar una deuda** (el recorrido **15 · Le presto dinero a alguien que no usa la
app** y **16 · Una deuda con alguien de casa**):

- El **control de la dirección** (quién debe: «Me deben» o «Debo»),
- la sección **«¿Quién?»** con las personas de tus casas y tus contactos (más la fila «Nuevo
  contacto»),
- el **importe** y la **nota**,
- y el aviso (solo cuando a quien se apunta hay que aceptarlo).

## El plano (OpenDesign)

El diseño de estas pantallas vive en **OpenDesign** (proyecto `cuentas-de-casa-cff0`, design system
`user:cuentas-de-casa`):
  - `apuntar-una-deuda-lo-ve-bea.html`
  - `mis-deudas.html`
  - `deuda-por-aceptar.html`
  - `apuntar-una-devolucion.html`
  - `devolucion-demasiado-grande.html`
  - `devolucion-por-confirmar.html`

- **El artefacto es el plano.** Se exporta a React y se adapta al backend: la pantalla habla con
  `core/` por `useSesion()` y el `LocalClient`; **nada de `fetch` directo** y **nada de lógica de
  dinero en la interfaz**.
- **La marca y los tokens** están en `design/opendesign/DESIGN.md` y `design/opendesign/tokens.css`
  (los mismos nombres y valores que los de `app/src/estilos/tokens.css`).
- **El prototipo de OpenPencil** (`design/build/*.js` y `design/opendesign/referencia/*.png`) queda como
  la memoria de cómo se inventó y como referencia de detalle: **el diseño que manda es el de
  OpenDesign**.
- **Esta tarea no empieza hasta que su tarea `OD` está hecha** (el artefacto existe en
  OpenDesign). Se comprueba con `bash design/opendesign/scripts/artefactos.sh <slug>…`.

## Contexto

- **Skills que hay que leer antes de tocar nada**:
  - `.opencode/skills/cdc-frontend/SKILL.md` — la interfaz solo llama a `core/`; los **cuatro
    estados**; los formularios; el dinero.
  - `.opencode/skills/cdc-accesibilidad/SKILL.md` — **obligatoria**: cada campo con su `<label>`
    visible; el foco visible; 44 px; el estado no se dice solo con el color.
  - `.opencode/skills/cdc-dinero/SKILL.md` — **céntimos enteros**; los importes se escriben en
    euros («12,5», «1.234,56») y van al núcleo en **céntimos enteros**.
  - `.opencode/skills/cdc-textos/SKILL.md` — los textos salen de `t("clave")`, **letra por letra** del
    prototipo.
  - `.opencode/skills/cdc-seguridad/SKILL.md` — la **cuenta personal es privada**.
- **Lo que ya existe** (míralo antes de escribir):
  - `app/src/ui/componentes.tsx`: **`Campo`** (con `importe`), **`Fila`**, **`FilaPersona`**,
    **`Opcion`** (de **UI3.1**), **`ControlSegmentado`**, **`Boton`**, **`Aviso`**, **`Ventana`**,
    **`VentanaFormulario`**, **`BarraConVolver`**, **`BarraPrincipal`**.
  - `app/src/pantallas/cuenta-personal.tsx`: **`MisDeudas`**, **`SinDeudas`** (de **UI3.7**).
  - `app/src/pantallas/contactos.tsx`: **`Contactos`**, **`NuevoContacto`** (de **UI3.8**).
  - `app/src/pantallas/estados.tsx`: **`Cargando`**, **`ErrorDeCarga`**.
  - `app/src/carga.ts`: **`useCarga(cargar, deps)`**.
  - `app/src/App.tsx`: **`Dentro()`** (la función `pantallaDe(ruta)`).
  - `app/src/rutas.tsx`: **`volver(alternativa)`** e **`ir(ruta)`**.
  - `app/src/i18n/index.tsx`: **`useT()`** con `t`, `tn`, `euros` y `error`.
- **El núcleo** (`core/src/local/client.ts`):
  - **`contacts.list()`**: los contactos (la gente sin cuenta).
  - **`debts.create(input)`**: apunta una deuda. El `DebtInput` es una unión: exactamente uno de
    `userId` o `contactId`:
    - con un **contacto** (`{ direction, contactId, amountCents, note? }`): la deuda nace
      **abierta** (un contacto no puede aceptarla) y va al libro propio,
    - con una **persona** (`{ direction, userId, amountCents, note? }`): la deuda nace **pendiente
      de que la acepte** la otra parte y va al libro de pareja de los dos.
    - La `direction` es `"i_owe"` (debes tú) o `"owes_me"` (te deben a ti).
    - Si la otra parte es la propia persona, el núcleo lanza el error `invalid_counterparty`.
  - **`members.list(houseId)`**: los miembros de **cada** casa de quien mira (para la sección «De
    tus casas»).
  - **`houses.list()`**: las casas de quien mira.
  - **`parseEuros(texto)`**: en `core/src/money.ts`: el texto en euros → céntimos enteros (o `null`).
- **El plano: OpenDesign** (artefactos de este recorrido en el proyecto
  `cuentas-de-casa-cff0`): el de arriba. **El diseño que manda es el de OpenDesign.**
- **El prototipo de OpenPencil** (`design/opendesign/pantallas/`):
  - **`contenidoApuntarUnaDeuda(nombre, datos)`** (línea 25): el **control segmentado** de la
    dirección (`Me deben` / `Debo`, con `Me deben` elegida); la sección `¿Quién?`; las secciones de
    personas (con su título: `De tus casas` y `Tus contactos`) y las filas de personas (con su
    avatar y su casilla: la elegida, marcada); la fila `Nuevo contacto` (sin avatar); el campo de
    importe `¿Cuánto?`; el campo `Nota (opcional)`; y el aviso (solo cuando a quien se apunta hay
    que aceptarlo): `Ana tendrá que aceptarlo.` (en la versión de Ana, con un contacto, **no hay
    aviso**).
    - Es una «Ventana · Formulario» con el título `Apuntar una deuda` y el botón de la barra de
    acciones que dice `Apuntar la deuda`.
- **La épica UI3**: «Lo que necesita a otra persona (aceptar una deuda, confirmar una aportación)
  se comprueba con lo que ve quien lo crea».
- **El recorrido**: `app/e2e/cuenta-personal.spec.ts` (lo crea **UI3.7**: **añade** tu parte).

## Ficheros

- `app/src/pantallas/apuntar-deuda.tsx` — **nuevo**: `ApuntarUnaDeuda`.
- `app/src/App.tsx` — **se toca**: se enruta la pantalla.
- `app/src/i18n/es.ts` — **se toca**: las claves nuevas del contrato.
- `app/e2e/cuenta-personal.spec.ts` — **se toca**: se **añade** la parte del recorrido de esta
  subtarea.

**No** se tocan: `app/src/ui/*`, `app/src/estilos/*`, `app/src/i18n/ca.ts`, `app/src/i18n/en.ts`, ni
- `app/e2e/alcance.spec.ts` — **se toca**: las pantallas nuevas de esta subtarea (`apuntar-deuda`) salen en su
  lista `PANTALLAS` y en su recorrido `RECORRIDO`.
nada de `core/` o `design/`.

## Contrato

### Las rutas

| Ruta | Pantalla |
|---|---|
| `/cuenta/deudas/nueva` | **Apuntar una deuda** |

### En `app/src/pantallas/apuntar-deuda.tsx` (nuevo)

**`ApuntarUnaDeuda()`**:

- `VentanaFormulario` con el título **`Apuntar una deuda`**, `atras` = `/cuenta/deudas` y
  `pantalla="apuntar-deuda"`.
- El botón de la barra de acciones dice **`Apuntar la deuda`** (la clave `deuda.nueva.apuntar`): lo
  que se hace es apuntar una deuda, no «Guardar».
- Carga: `cliente.contacts.list()`, `cliente.houses.list()` y, para cada casa,
  `cliente.members.list(casaId)`.
- **El control de la dirección**: un `ControlSegmentado` (de `app/src/ui/componentes.tsx`) con:
  - la etiqueta **`¿Quién te debe?`** (la clave `deuda.nueva.direccion`),
  - las dos opciones: **`Me deben`** (la clave `deuda.nueva.meDeben`, valor `"owes_me"`) y
    **`Debo`** (la clave `deuda.nueva.debo`, valor `"i_owe"`),
  - y **`Me deben`** elegida por defecto.
  - **Ojo**: el `ControlSegmentado` de la app ya existe y **no** hay que añadirlo.
- **La sección «¿Quién?»** (un `h2` con la clase `t-titulo-seccion`): el texto **`¿Quién?`** (la
  clave `deuda.nueva.quien`).
  - **La sección «De tus casas»** (un `p` con las clases `t-pequeno t-secundario`): por cada casa de
    quien mira, sus miembros (menos **quien mira**): una fila por persona.
    - La fila es un `FilaPersona` con la casilla (`casilla` y `marcada`): la casilla es la que elige
      a quién se le apunta (el `FilaPersona` de la app pinta la `Casilla` con el nombre como
      etiqueta).
    - La casilla es **de radio** (una sola persona): al marcar una, **se desmarcan las demás**. La
      casilla marcada es la elegida.
    - El `onCambio` de la casilla pone la persona elegida.
  - **La sección «Tus contactos»** (un `p` con las clases `t-pequeno t-secundario`): una fila por
    contacto (también con casilla).
  - **La fila «Nuevo contacto»** (sin casilla, **sin** avatar): un `Fila` con el título
    **`Nuevo contacto`** (la clave `contactos.nuevo`, que **ya existe**) que lleva a
    `/cuenta/contactos/nuevo`.
    - **Ojo**: la fila de «Nuevo contacto» **no** es una opción: si se pulsa, se sale de la pantalla.
- **El campo del importe**: un `Campo` con `importe`, la etiqueta **`¿Cuánto?`** (la clave
  `deuda.nueva.importe`) y el valor inicial **vacío**.
  - Si el importe no es válido (`parseEuros` devuelve `null`) o es `<= 0`, el error del campo es
    **`Pon un importe`** (la clave `deuda.nueva.importe.falta`) y el botón está **deshabilitado**.
- **El campo de la nota**: un `Campo` con la etiqueta **`Nota (opcional)`** (la clave
  `deuda.nueva.nota`). Vacío = sin nota.
- **El aviso** (tipo `info`): **solo si** la persona elegida es de una casa (no un contacto):
  **`{nombre} tendrá que aceptarlo.`** (la clave `deuda.nueva.aviso`).
  - Con un contacto **no** hay aviso (un contacto no puede aceptarla).
- **Guardar**: `await cliente.debts.create({ direction, amountCents, note, ...la contraparte })`:
  - si la elegida es un **contacto**: `{ direction, contactId: contacto.id, amountCents, note }`,
  - si es una **persona**: `{ direction, userId: persona.userId, amountCents, note }`.
  - y se vuelve a `/cuenta/deudas`.
  - El botón está **deshabilitado** mientras se guarda.
  - Si **no** hay nadie elegido, el botón está **deshabilitado** y el error (si se pulsa) es el del
    campo de la sección: **`Elige a quién`** (la clave `deuda.nueva.quien.falta`).
- Los **cuatro** estados: cargando (`Cargando`), error (`ErrorDeCarga`), listo.
  - El **vacío**: si no hay ni contactos ni personas de casas, se pintan el control de la dirección y
    la fila «Nuevo contacto» (y no hay secciones de personas). No hay un estado vacío aparte (el
    prototipo no lo tiene).

### Las claves de `app/src/i18n/es.ts`

**Se añaden** (estos textos, **letra por letra** del prototipo):

| Clave | Texto |
|---|---|
| `deuda.nueva.titulo` | `Apuntar una deuda` |
| `deuda.nueva.apuntar` | `Apuntar la deuda` |
| `deuda.nueva.direccion` | `¿Quién te debe?` |
| `deuda.nueva.meDeben` | `Me deben` |
| `deuda.nueva.debo` | `Debo` |
| `deuda.nueva.quien` | `¿Quién?` |
| `deuda.nueva.quien.falta` | `Elige a quién` |
| `deuda.nueva.tusCasas` | `De tus casas` |
| `deuda.nueva.tusContactos` | `Tus contactos` |
| `deuda.nueva.importe` | `¿Cuánto?` |
| `deuda.nueva.importe.falta` | `Pon un importe` |
| `deuda.nueva.nota` | `Nota (opcional)` |
| `deuda.nueva.aviso` | `{nombre} tendrá que aceptarlo.` |

**Las claves nuevas van **solo** en `es.ts`**: `ca.ts` y `en.ts` **no se tocan**.

**Las claves que ya existen y **no** se tocan**: `contactos.nuevo` (`Nuevo contacto`),
`comun.cancelar`.

## Requisitos

1. `ApuntarUnaDeuda` está en `app/src/pantallas/apuntar-deuda.tsx` y se enruta con la ruta del
   contrato.
2. La dirección se elige con un `ControlSegmentado` (`Me deben` / `Debo`), con `Me deben` por
   defecto.
3. Las secciones de personas son «De tus casas» (los miembros de cada casa, menos quien mira) y «Tus
   contactos»; se elige **una sola** persona (la casilla es de radio).
4. El aviso sale **solo** cuando la persona elegida es de una casa.
5. El botón está deshabilitado si no hay nadie elegido o el importe no es válido.
6. **Guardar** llama a `debts.create` con `contactId` o `userId` (nunca los dos) y vuelve a
   `/cuenta/deudas`.
7. Los **cuatro** estados están.
8. Las claves nuevas están **solo** en `es.ts`, con los textos **exactos** del contrato.
9. `ca.ts` y `en.ts` **no se tocan**; `make app-textos` **no falla**.
10. Los comentarios del código están en **castellano** y explican el porqué.

11. Las pantallas nuevas de esta subtarea (`apuntar-deuda`) están en `app/e2e/alcance.spec.ts`: su `data-pantalla` sale en la lista `PANTALLAS` y en el
    recorrido `RECORRIDO` (si no, el recorrido de alcance **falla** con «pantallas de la
    app sin recorrer»).
## Verificación

`make check && make app-check && make app-textos && make app-e2e E2E=cuenta-personal`.

**El recorrido** (`app/e2e/cuenta-personal.spec.ts`), con el **nombre literal**: `apuntar una deuda`.

Lo que esta subtarea comprueba (al final del fichero, **añadido** a lo que haya):

- Se crea la cuenta (`crearCuenta`).
- Se llega a «Apuntar una deuda» por su ruta (`/#/cuenta/deudas/nueva`): se ven el control
  segmentado (`Me deben` marcado y `Debo` visible), la sección `¿Quién?` y el campo `¿Cuánto?`.
  `revisar(page, "Apuntar una deuda")`.
- El botón `Apuntar la deuda` está **deshabilitado** (no hay nadie elegido y no hay importe).
- Se elige **`Debo`** (con la flecha del teclado, como en `app/e2e/mes.spec.ts`) y se comprueba que
  `Debo` queda marcado.
- `sinErrores(errores)` al final.

## Fuera de alcance

- **«Deuda»** y **«Deuda por aceptar»** (la pantalla de detalle de una deuda): son de **UI3.10**.
- **«Apuntar una devolución»**, **«Devolución demasiado grande»** y **«Devolución por
  confirmar»**: son de **UI3.11**.
- **Aceptar o rechazar una deuda** (lo que hace la otra parte): lo comprueba lo que ve quien la
  crea; sincronizar es de **UI4**.
- Los textos en `ca.ts` y `en.ts`: los traduce el principal por tandas.
- El `README` de la app: es de **UI3.12**.

## Informe

Los ficheros tocados, las claves añadidas, y la salida de `make check`, `make app-check`,
`make app-textos` y `make app-e2e E2E=cuenta-personal`.

## Revisión (MiniMax‑M3)

- [ ] `ApuntarUnaDeuda` está en `app/src/pantallas/apuntar-deuda.tsx` y se enruta bien.
- [ ] La dirección se elige con el `ControlSegmentado` (`Me deben` / `Debo`).
- [ ] Las secciones son «De tus casas» y «Tus contactos», y se elige **una sola** persona.
- [ ] El aviso sale solo con una persona de casa.
- [ ] El botón está deshabilitado sin nadie elegido o sin importe válido.
- [ ] `debts.create` recibe `contactId` **o** `userId` (nunca los dos).
- [ ] Las claves nuevas están **solo** en `es.ts`, con los textos exactos; `ca.ts` y `en.ts` **no se
      han tocado**.
- [ ] El recorrido tiene el nombre literal del brief y pasa con axe (0 fallos) y sin errores en la
      consola.

---
id: UI3.8
titulo: Los contactos de la cuenta personal: la lista, el alta de uno nuevo y el diálogo de que no se puede borrar
estado: en_curso
quien: flash
padre: UI3
depende: UI3.7 OD15
intentos: 0
reintentos: 3
criterio: make check && make app-check && make app-textos && test -f app/src/pantallas/contactos.tsx && grep -qF 'export function Contactos' app/src/pantallas/contactos.tsx && grep -qF 'export function NuevoContacto' app/src/pantallas/contactos.tsx && grep -qF 'contactos.titulo' app/src/i18n/es.ts && grep -qF 'contactos.noBorrar.texto' app/src/i18n/es.ts && grep -q 'los contactos' app/e2e/cuenta-personal.spec.ts
---

# Los contactos de la cuenta personal

## Objetivo

Las tres pantallas de los **contactos** (el recorrido **15 · Le presto dinero a alguien que no usa
la app**):

1. **«Contactos»**: la lista de los contactos tuyos (la gente que no usa la app).
2. **«Nuevo contacto»**: el alta de uno nuevo (solo el nombre).
3. **«No se puede borrar el contacto»**: el diálogo que explica por qué no se puede borrar a un
   contacto que tiene deudas.

## El plano (OpenDesign)

El diseño de estas pantallas vive en **OpenDesign** (proyecto `cuentas-de-casa-cff0`, design system
`user:cuentas-de-casa`):
  - `sin-deudas.html`
  - `contactos.html`
  - `nuevo-contacto.html`
  - `apuntar-una-deuda.html`
  - `deuda.html`
  - `no-se-puede-borrar-el-contacto.html`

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
    estados**; los formularios.
  - `.opencode/skills/cdc-accesibilidad/SKILL.md` — **obligatoria**: cada campo con su `<label>`
    visible; foco visible; 44 px.
  - `.opencode/skills/cdc-textos/SKILL.md` — los textos salen de `t("clave")`, **letra por letra** del
    prototipo.
  - `.opencode/skills/cdc-seguridad/SKILL.md` — la **cuenta personal es privada**: solo la ve quien la
    lleva; nunca `innerHTML` con datos.
- **Lo que ya existe** (míralo antes de escribir):
  - `app/src/ui/componentes.tsx`: **`Campo`**, **`Fila`**, **`Avatar`**, **`Boton`**, **`BotonEnlace`**,
    **`Aviso`**, **`Ventana`**, **`VentanaFormulario`**, **`BarraConVolver`**, **`BarraPrincipal`**.
  - `app/src/pantallas/cuenta-personal.tsx`: **`MisDeudas`**, **`SinDeudas`** (de **UI3.7**).
  - `app/src/pantallas/estados.tsx`: **`Cargando`**, **`ErrorDeCarga`**.
  - `app/src/carga.ts`: **`useCarga(cargar, deps)`**.
  - `app/src/App.tsx`: **`Dentro()`** (la función `pantallaDe(ruta)`).
  - `app/src/rutas.tsx`: **`volver(alternativa)`** e **`ir(ruta)`**.
  - `app/src/i18n/index.tsx`: **`useT()`** con `t`, `tn`, `euros` y `error`.
- **El núcleo** (`core/src/local/client.ts`):
  - **`contacts.list()`**: los contactos de la cuenta personal (ordenados por nombre). Cada
    `Contact` trae `id`, `name` y `createdAt`.
  - **`contacts.create(name)`**: crea un contacto (gente sin cuenta). El nombre **no** puede estar
    repetido (el núcleo responde con el error `contact_exists`) ni estar vacío (el reductor lo
    rechaza).
  - **`contacts.rename(contactId, name)`**: le cambia el nombre.
  - **`contacts.remove(contactId)`**: borra un contacto. Si el contacto **tiene deudas**, el núcleo
    lanza el error **`contact_has_debts`** («Ese contacto tiene deudas: no se puede borrar»).
  - **`debts.list({ contactId })`**: las deudas de un contacto (para saber si tiene).
- **El plano: OpenDesign** (artefactos de este recorrido en el proyecto
  `cuentas-de-casa-cff0`): el de arriba. **El diseño que manda es el de OpenDesign.**
- **El prototipo de OpenPencil** (`design/opendesign/pantallas/`):
  - **`contenidoContactos()`** (línea 23): el texto `Gente que no usa la app. Solo los ves tú.`; las
    filas de los contactos (con su avatar y su detalle: `Te debe 25,00 €` o `Sin deudas`); y el
    botón `Nuevo contacto` (primario, ancho). Es una «Ventana · Detalle» con el título `Contactos`.
  - **`contenidoNuevoContacto()`** (línea 61): solo el campo `Nombre`. Es una «Ventana · Formulario»
    con el título `Nuevo contacto` y el botón de la barra de acciones que dice `Añadir contacto`.
  - **`contenidoNoSePuedeBorrarElContacto()`** (línea 75): el mensaje `Ese contacto tiene deudas: no
    se puede borrar`. Es un diálogo `Diálogo · Confirmar` con el título **`No puedes borrar a
    {nombre}`** y **un solo botón**: `Entendido` (primario). El de cancelar se esconde.
- **La épica UI3**: «15 · Le presto dinero a alguien que no usa la app: Sin deudas, Contactos,
  Nuevo contacto, Apuntar una deuda, Deuda, No se puede borrar el contacto (`55`–`58`).»
- **El recorrido**: `app/e2e/cuenta-personal.spec.ts` (lo crea **UI3.7**: **añade** tu parte).

## Ficheros

- `app/src/pantallas/contactos.tsx` — **nuevo**: `Contactos` y `NuevoContacto`.
- `app/src/App.tsx` — **se toca**: se enrutan las dos pantallas.
- `app/src/i18n/es.ts` — **se toca**: las claves nuevas del contrato.
- `app/e2e/cuenta-personal.spec.ts` — **se toca**: se **añade** la parte del recorrido de esta
  subtarea.

**No** se tocan: `app/src/ui/*`, `app/src/estilos/*`, `app/src/i18n/ca.ts`, `app/src/i18n/en.ts`, ni
- `app/e2e/alcance.spec.ts` — **se toca**: las pantallas nuevas de esta subtarea (`contactos` y `nuevo-contacto`) salen en su
  lista `PANTALLAS` y en su recorrido `RECORRIDO`.
nada de `core/` o `design/`.

## Contrato

### Las rutas

| Ruta | Pantalla |
|---|---|
| `/cuenta/contactos` | **Contactos** |
| `/cuenta/contactos/nuevo` | **Nuevo contacto** |

### En `app/src/pantallas/contactos.tsx` (nuevo)

**1. `Contactos()`**:

- `Ventana` con `BarraConVolver` (título: **`Contactos`**, `atras` = `/cuenta/deudas`) y
  `pantalla="contactos"`.
- Carga: `cliente.contacts.list()` y `cliente.debts.list()`.
- **El texto de explicación**: `Gente que no usa la app. Solo los ves tú.` (un `p` con las clases
  `t-cuerpo t-secundario`).
- **La lista de contactos**: un `<ul className="lista">` con una `Fila` por contacto (**en el orden
  del núcleo**, que los da por nombre):
  - el título: el `name` del contacto,
  - el **avatar** (`izquierda={<Avatar letra={...}/>}`) con la inicial del nombre,
  - el detalle:
    - si el contacto **tiene deudas abiertas**: **`Te debe {importe}`** (la clave
      `contactos.teDebe`), con el importe = la **suma de lo que queda** de sus deudas abiertas
      (`deuda.remainingCents` de las que son `direction === "owes_me"` y `status === "open"`).
      - **Ojo**: esta **suma** la hace la interfaz. Para no calcular dinero en la interfaz, usa el
        **`account.summary()`**: su `people` trae una fila por contraparte con `owesMeCents` (lo que
        te deben) e `iOweCents` (lo que le debes). Busca la fila cuyo `party.id` sea el `id` del
        contacto: su `owesMeCents` es el importe. **Si la fila no está, el detalle es `Sin
        deudas`**.
    - si no: **`Sin deudas`** (la clave `contactos.sinDeudas`).
  - La fila **no** lleva a ninguna otra pantalla (el prototipo no tiene una ficha de contacto).
- **El botón «Nuevo contacto»** (primario, ancho): lleva a `/cuenta/contactos/nuevo`.
- Los **cuatro** estados: cargando (`Cargando`), error (`ErrorDeCarga`), listo.
- El **vacío**: si no hay ningún contacto, se pintan el texto de explicación y el botón «Nuevo
  contacto» (y **ninguna** fila). No hay un estado vacío aparte (el prototipo no lo tiene).

**2. `NuevoContacto()`**:

- `VentanaFormulario` con el título **`Nuevo contacto`**, `atras` = `/cuenta/contactos` y
  `pantalla="nuevo-contacto"`.
- El botón de la barra de acciones dice **`Añadir contacto`** (la clave `contactos.añadir`): lo que
  se hace es añadir un contacto, no «Guardar».
- El **campo**: un `Campo` con la etiqueta **`Nombre`**, `value` = el estado del formulario y
  `onChange`.
  - Si el nombre está vacío (o son solo espacios), el error del campo es **`Pon un nombre`** (la
    clave `contactos.nombre.falta`) y el botón está **deshabilitado**.
  - Si el núcleo responde con el error **`contact_exists`**, el error del campo es el **texto del
    núcleo** (con `error(e)`): el campo queda marcado con ese error.
- **Guardar**: `await cliente.contacts.create(nombre.trim())` y se vuelve a `/cuenta/contactos`.
  - El botón está **deshabilitado** mientras se guarda.
- Los **cuatro** estados: cargando, error, listo. El vacío no se da.

**3. El diálogo «No se puede borrar el contacto»** (en `Contactos`):

- **No hay una pantalla**: es un **diálogo** que se abre desde «Contactos» cuando se intenta
  borrar un contacto que tiene deudas.
- **Cómo se borra**: la lista de contactos **no** tiene un botón de borrar (el prototipo tampoco lo
  tiene). Para que el diálogo sea alcanzable, **añade un botón «Borrar»** en cada fila de contacto:
  - es un `Boton` de tipo `peligro-secundario` **pequeño** (la clase `boton--pequeno` que **añade**
    **UI3.1**; si **UI3.1** no la ha puesto, usa el `BotonPequeno` de **UI3.1**),
  - con el **nombre accesible** `Borrar a {nombre}` (la clave `contactos.borrar.nombreAccesible`),
  - y **no** es un enlace (no cambia de pantalla).
  - **Ojo**: la fila es un `<li>` con la `Fila` y el botón **al lado** (no dentro: la `Fila` no
    admite un botón). El `<li>` puede ser un `div` con `display: flex` y `gap` (mira la clase
    `fila--contador` de `app/src/estilos/componentes.css`, que ya hace eso: **reúsala**).
- Al pulsar «Borrar»:
  - `await cliente.contacts.remove(contacto.id)`.
  - Si **sale bien**: la fila desaparece (se recarga la lista).
  - Si el núcleo lanza el error **`contact_has_debts`**: se abre el **diálogo de un solo botón**
    (pinta el `<dialog>` a mano, copiando la estructura de `Dialogo` en
    `app/src/ui/componentes.tsx`: el `<dialog>` con `aria-labelledby`, el `ref` que llama a
    `showModal()` / `close()`, el `onCancel` que cierra, el `h2` con la clase `t-titulo-seccion`,
    el `<div className="dialogo__contenido">` y el `<div className="dialogo__botones">` con **un
    solo** `Boton` primario):
    - el título: **`No puedes borrar a {nombre}`** (la clave `contactos.noBorrar.titulo`),
    - el mensaje: `Ese contacto tiene deudas: no se puede borrar` (la clave
      `contactos.noBorrar.texto`),
    - y el botón: **`Entendido`** (la clave `comun.entendido`).
    - **Solo puede haber un `<dialog>` abierto a la vez**.
  - El botón `Entendido` **cierra** el diálogo.

### Las claves de `app/src/i18n/es.ts`

**Se añaden** (estos textos, **letra por letra** del prototipo):

| Clave | Texto |
|---|---|
| `contactos.titulo` | `Contactos` |
| `contactos.explicacion` | `Gente que no usa la app. Solo los ves tú.` |
| `contactos.teDebe` | `Te debe {importe}` |
| `contactos.sinDeudas` | `Sin deudas` |
| `contactos.nuevo` | `Nuevo contacto` |
| `contactos.nombre` | `Nombre` |
| `contactos.nombre.falta` | `Pon un nombre` |
| `contactos.añadir` | `Añadir contacto` |
| `contactos.borrar` | `Borrar` |
| `contactos.borrar.nombreAccesible` | `Borrar a {nombre}` |
| `contactos.noBorrar.titulo` | `No puedes borrar a {nombre}` |
| `contactos.noBorrar.texto` | `Ese contacto tiene deudas: no se puede borrar` |
| `comun.entendido` | `Entendido` |

**Las claves nuevas van **solo** en `es.ts`**: `ca.ts` y `en.ts` **no se tocan**.

**Ojo**: `comun.entendido` la añade **también** **UI3.6** (el mismo texto, para los diálogos de «no
puedes…»). **Las dos subtareas lo añaden**: si **UI3.6** ya lo ha añadido, **no lo repitas**
(comprobálo antes de escribir: `grep -qF '"comun.entendido"' app/src/i18n/es.ts`).

## Requisitos

1. `Contactos` y `NuevoContacto` están en `app/src/pantallas/contactos.tsx` y se enrutan con las
   rutas del contrato.
2. La lista sale de `contacts.list()` y el detalle de cada fila sale de **`account.summary()`**
   (sin sumar importes en la interfaz).
3. «Nuevo contacto» llama a `contacts.create(nombre.trim())` y vuelve a la lista; el botón está
   deshabilitado con el nombre vacío.
4. El error `contact_exists` se enseña **en el campo**, con el texto del núcleo.
5. Borrar un contacto llama a `contacts.remove(id)`; el error `contact_has_debts` abre el diálogo de
   **un solo botón** con el título y el mensaje exactos.
6. Los **cuatro** estados están en las dos pantallas.
7. Las claves nuevas están **solo** en `es.ts`, con los textos **exactos** del contrato.
8. `ca.ts` y `en.ts` **no se tocan**; `make app-textos` **no falla**.
9. Los comentarios del código están en **castellano** y explican el porqué.

10. Las pantallas nuevas de esta subtarea (`contactos` y `nuevo-contacto`) están en `app/e2e/alcance.spec.ts`: su `data-pantalla` sale en la lista `PANTALLAS` y en el
    recorrido `RECORRIDO` (si no, el recorrido de alcance **falla** con «pantallas de la
    app sin recorrer»).
## Verificación

`make check && make app-check && make app-textos && make app-e2e E2E=cuenta-personal`.

**El recorrido** (`app/e2e/cuenta-personal.spec.ts`), con el **nombre literal**: `los contactos`.

Lo que esta subtarea comprueba (al final del fichero, **añadido** a lo que haya):

- Se crea la cuenta (`crearCuenta`).
- Se llega a «Contactos» por su ruta (`/#/cuenta/contactos`): se ve el texto `Gente que no usa la
  app. Solo los ves tú.` y el botón `Nuevo contacto`. `revisar(page, "Contactos")`.
- Se pulsa `Nuevo contacto`: se llega a `/#/cuenta/contactos/nuevo`, se ve el campo `Nombre` y se
  comprueba que el botón `Añadir contacto` está **deshabilitado**.
  `revisar(page, "Nuevo contacto")`.
- Se rellena el nombre (`Marta`) y se guarda: se vuelve a «Contactos» y sale la fila `Marta` con
  el detalle `Sin deudas`.
- Se pulsa el botón `Borrar a Marta`: el contacto **no** tiene deudas, así que **se borra** y la
  lista se queda vacía.
- `sinErrores(errores)` al final.

## Fuera de alcance

- **«Apuntar una deuda»**: es de **UI3.9**.
- **«Deuda»** y **«Deuda por aceptar»**: son de **UI3.10**.
- **«Apuntar una devolución»**, **«Devolución demasiado grande»** y **«Devolución por
  confirmar»**: son de **UI3.11**.
- **Renombrar un contacto** (`contacts.rename`): el prototipo **no** tiene esa pantalla; **no la
  hagas** (la API existe, pero no hay pantalla: va anotado en `tasks/UI3-notas.md`).
- Los textos en `ca.ts` y `en.ts`: los traduce el principal por tandas.
- El `README` de la app: es de **UI3.12**.

## Informe

Los ficheros tocados, las claves añadidas, y la salida de `make check`, `make app-check`,
`make app-textos` y `make app-e2e E2E=cuenta-personal`.

## Revisión (MiniMax‑M3)

- [ ] `Contactos` y `NuevoContacto` están en `app/src/pantallas/contactos.tsx` y se enrutan bien.
- [ ] El detalle de cada fila sale de `account.summary()` (no hay sumas de importes en la
      pantalla).
- [ ] «Nuevo contacto» llama a `contacts.create`, vuelve a la lista y el botón está deshabilitado
      con el nombre vacío.
- [ ] El error `contact_exists` se enseña en el campo.
- [ ] El error `contact_has_debts` abre el diálogo de **un solo botón** con el título y el mensaje
      exactos.
- [ ] Las claves nuevas están **solo** en `es.ts`, con los textos exactos; `ca.ts` y `en.ts` **no se
      han tocado**.
- [ ] El recorrido tiene el nombre literal del brief y pasa con axe (0 fallos) y sin errores en la
      consola.

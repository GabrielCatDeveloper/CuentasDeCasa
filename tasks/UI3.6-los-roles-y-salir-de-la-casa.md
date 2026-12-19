---
id: UI3.6
titulo: Los roles y tesorero: mi rol, dejar de ser admin, salir de la casa y los tres diálogos
estado: hecha
quien: flash
padre: UI3
depende: UI3.1
intentos: 0
reintentos: 3
criterio: make check && make app-check && make app-textos && test -f app/src/pantallas/roles.tsx && grep -qF 'export function MiRol' app/src/pantallas/roles.tsx && grep -qF 'export function SalirDeLaCasa' app/src/pantallas/roles.tsx && grep -qF 'miRol.titulo' app/src/i18n/es.ts && grep -qF 'salir.titulo' app/src/i18n/es.ts && grep -q 'salir de la casa' app/e2e/saldos.spec.ts
---

# Los roles y tesorero: mi rol, dejar de ser admin y salir de la casa

## Objetivo

Lo que falta del recorrido **13 · Roles, tesorero y salir de una casa** (los «Miembros» y «Miembro»
**ya están**, de UI1):

1. **«Mi rol»**: la pantalla de **quien mira** con su rol y lo único que puede cancelar (su baja de
   admin) y el botón de salir de la casa.
2. **«Salir de la casa»**: la confirmación, con el aviso de las 24 h.
3. Los **tres diálogos**: «No puedes dejar de ser admin», «No puedes salir» y «No puedes salir con
   saldo».

## Contexto

- **Skills que hay que leer antes de tocar nada**:
  - `.opencode/skills/cdc-frontend/SKILL.md` — la interfaz solo llama a `core/`; los **cuatro
    estados**; los formularios; los errores del núcleo se enseñan con `error(e)`.
  - `.opencode/skills/cdc-accesibilidad/SKILL.md` — **obligatoria**: los diálogos **atrapan el
    foco** y se cierran con Escape (`Dialogo`); 44 px; foco visible.
  - `.opencode/skills/cdc-textos/SKILL.md` — los textos salen de `t("clave")`, **letra por letra** del
    prototipo.
- **Lo que ya existe** (míralo antes de escribir):
  - `app/src/ui/componentes.tsx`: **`Dialogo`** (con `abierto`, `titulo`, `confirmar`, `peligro`,
    `onConfirmar` y `onCancelar`), **`Boton`**, **`Aviso`**, **`DistintivoRol`**, **`Ventana`**,
    **`VentanaFormulario`**, **`BarraConVolver`**, **`BarraPrincipal`**.
  - `app/src/pantallas/miembros.tsx`: **`Miembros`**, **`FichaMiembro`** (la ficha de una persona de
    la casa, con el botón `Quitar de la casa` y su `Dialogo`), **`AnadirAlguien`**. **Es el modelo
    del diálogo de «Quitar de la casa»** (el `Dialogo` con `peligro`).
  - `app/src/pantallas/estados.tsx`: **`Cargando`**, **`ErrorDeCarga`**.
  - `app/src/carga.ts`: **`useCarga(cargar, deps)`**.
  - `app/src/App.tsx`: **`Dentro()`** (la función `pantallaDe(ruta)`).
  - `app/src/rutas.tsx`: **`volver(alternativa)`** e **`ir(ruta)`**.
  - `app/src/i18n/index.tsx`: **`useT()`** con `t`, `tn`, `euros` y `error`.
- **El núcleo** (`core/src/local/client.ts`):
  - **`members.list(houseId)`**: los miembros. Cada `Member` trae `userId`, `name`, `role`
    (`"admin"`, `"editor"` o `"member"`), `isTreasurer`, `participates`, **`pendingDemotion`** (la
    baja de admin programada: `{ to: "editor" | "member" | "removed"; effectiveAt: string }` o
    `null`) y **`demotionRequestedBy`** (`{ userId, username, name }` o `null`).
  - **`members.update(houseId, userId, patch)`**: cambia el rol, el cargo de tesorero o la
    participación. **Degradar a un admin a `editor` o a `member` no es inmediato**: se **programa** a
    24 h (y el miembro sale con `pendingDemotion`).
  - **`members.cancelDemotion(houseId, userId)`**: cancela la baja de admin pendiente (un admin de la
    casa o la propia persona; **si la baja la decidió la propia persona, solo ella puede
    cancelarla**: el núcleo devuelve el error `own_decision`).
  - **`members.leave(houseId)`**: sale de la casa. Al momento si no es admin; con la baja programada
    (a 24 h) si es admin. El núcleo **lanza**:
    - `last_admin` («La casa necesita al menos un admin») si es el **único** admin,
    - `member_has_balance` («No se puede salir de la casa con saldo pendiente») si tiene saldo o
      pagos pendientes.
  - **`houses.get(houseId)`**: la casa, con `myRole` (el rol de quien mira).
  - **`balances.house(houseId)`**: el saldo de la casa (por si hace falta saber si hay saldo
    pendiente; **no hace falta**: el núcleo lo dice al dejar).
- **El prototipo** (`design/opendesign/pantallas/`):
  - **`contenidoMiRolDeBea()`** (línea 372): el **distintivo de rol** (`Admin`), el aviso de tipo
    **Información** `Has decidido dejar de ser admin: dejarás de serlo en 24 h. Solo tú puedes
    cancelarlo.` y el botón `Seguir siendo admin` (secundario, ancho).
  - **`contenidoSalirDeLaCasa()`** (línea 594): el mensaje `Como eres admin, saldrás dentro de 24 h.
    Hasta entonces puedes cancelarlo.` (diálogo `¿Salir de la casa?`).
  - **`contenidoNoPuedesSalir()`** (línea 607): el mensaje `Eres el único admin de la casa. Nombra a
    otra persona admin antes de salir.` (diálogo `No puedes salir`).
  - **`contenidoNoPuedesDejarDeSerAdmin()`** (línea 620): el mensaje `Eres el único admin de la casa.
    Nombra a otra persona admin antes.` (diálogo `No puedes dejar de ser admin`).
  - Los tres diálogos de «no puedes…» **solo tienen un botón**: `Entendido` (primario). El de
    cancelar se **esconde** (en el prototipo no se puede quitar una capa dentro de una instancia: se
    esconde; en la app, el `Dialogo` **siempre** trae los dos botones: usa el `Dialogo` con
    `confirmar` = `Entendido` y **cambia el texto del botón de «Cancelar»** a `""`… **no**: el
    `Dialogo` de la app pinta el botón de «Cancelar» con `t("comun.cancelar")` siempre. Para el
    diálogo de un solo botón, **no uses** el componente `Dialogo`: pinta el `<dialog>` a mano
    (mira cómo lo hace `Dialogo` en `app/src/ui/componentes.tsx` y **copia su estructura**: el
    `<dialog>` con `showModal()`, `onCancel` que lo cierra, el `h2` del título, el
    `.dialogo__contenido` y el `.dialogo__botones` con **un solo botón**). **Ojo**: si pintas el
    `<dialog>` a mano, **no** puede haber otro `Dialogo` abierto a la vez (el `<dialog>` con
    `showModal()` es modal: dos a la vez no se pueden abrir).
- **La épica UI3**: «13 · Roles, tesorero y salir de una casa: lo que **falta** de UI1 (Miembros y
  Miembro ya están): No puedes dejar de ser admin, Salir de la casa, No puedes salir, No puedes
  salir con saldo (`54-no-puedes-salir-con-saldo.js`, `41-casas.js`), y lo que ve cada rol (Carlos,
  Bea).»
- **El recorrido**: `app/e2e/saldos.spec.ts` (lo crea **UI3.2**: **añade** tu parte).

## Ficheros

- `app/src/pantallas/roles.tsx` — **nuevo**: `MiRol` y `SalirDeLaCasa`.
- `app/src/pantallas/miembros.tsx` — **se toca**: la fila de quien mira en «Miembros» lleva a «Mi
  rol» (y el `Dialogo` de «Quitar de la casa» usa el `Dialogo` de **un solo botón** cuando el
  miembro es admin: **no**: ese diálogo **sí** tiene dos botones — «Cancelar» y «Quitar de la
  casa»— y **no se toca**).
- `app/src/App.tsx` — **se toca**: se enrutan las dos pantallas.
- `app/src/i18n/es.ts` — **se toca**: las claves nuevas del contrato.
- `app/e2e/saldos.spec.ts` — **se toca**: se **añade** la parte del recorrido de esta subtarea.
- `app/e2e/alcance.spec.ts` — **se toca**: las pantallas nuevas de esta subtarea (`mi-rol` y `salir`) salen en su
  lista `PANTALLAS` y en su recorrido `RECORRIDO`.
**No** se tocan: `app/src/ui/*`, `app/src/estilos/*`, `app/src/i18n/ca.ts`, `app/src/i18n/en.ts`, ni
nada de `core/` o `design/`.

## Contrato

### Las rutas

| Ruta | Pantalla |
|---|---|
| `/casa/:id/mi-rol` | **Mi rol** |
| `/casa/:id/salir` | **Salir de la casa** |

### En `app/src/pantallas/roles.tsx` (nuevo)

**1. `MiRol({ id }: { id: string })`**:

- `Ventana` con `BarraConVolver` (título: **`Mi rol`**, `atras` = `/casa/<id>/miembros`) y
  `pantalla="mi-rol"`.
- Carga: `cliente.members.list(id)` y `cliente.houses.get(id)`.
- La línea de **quien mira** es la de `members.list` cuya `userId` sea el de
  `cuenta.person.personId`.
  - Si **no** está, la pantalla se pinta con el estado de error (`ErrorDeCarga`).
- El **distintivo de rol**: `DistintivoRol rol={mia.role}` (a la izquierda, no estirado). El rol
  puede ser `"admin"`, `"editor"` o `"member"`: `DistintivoRol` los acepta los tres.
- **Si `mia.pendingDemotion !== null`** (tiene una baja de admin programada):
  - el **aviso** (tipo `info`): `Has decidido dejar de ser admin: dejarás de serlo en 24 h. Solo tú
    puedes cancelarlo.` (la clave `miRol.aviso`).
  - el **botón «Seguir siendo admin»** (secundario, ancho): `await
    cliente.members.cancelDemotion(id, mia.userId)` y se **recarga** la pantalla (el aviso
    desaparece).
    - Si el núcleo responde con el error `own_decision` (que solo la propia persona puede cancelar
      **su propia** baja), el aviso sale con el texto del núcleo (con `error(e)`).
    - **Ojo**: si la baja la decidió **otra persona** (es decir, `mia.demotionRequestedBy` **no** es
      quien mira), el botón **no se pinta** (solo ella puede cancelarla) y el aviso dice
      `Has decidido dejar de ser admin: dejarás de serlo en 24 h. Solo tú puedes cancelarlo.`… **no**:
      en ese caso el aviso es el otro, el de **UI1**: `miembros.bajaAdmin` (`Deja de ser admin en
      24 h`) con el nombre de quien lo decidió: `miembros.bajaAdmin.propia` (`Deja de ser admin en
      24 h (lo ha decidido {quien})`). Esas dos claves **ya existen** en `es.ts`.
- **Siempre**, el **botón «Salir de la casa»** (tipo `peligro-secundario`, ancho): abre el
  `Dialogo` de confirmación (que es la pantalla «Salir de la casa» de abajo, pero **como diálogo
  dentro de esta pantalla**).
  - El `Dialogo` tiene:
    - el título **`¿Salir de la casa?`** (la clave `salir.titulo`),
    - el cuerpo: el mensaje de **UI1**-del-núcleo según el caso:
      - si quien mira es **admin**: `Como eres admin, saldrás dentro de 24 h. Hasta entonces puedes
        cancelarlo.` (la clave `salir.avisoAdmin`),
      - si **no** es admin: `Dejarás de ver la casa.` (la clave `salir.aviso`),
    - los botones: **«Cancelar»** (el de siempre) y **«Salir de la casa»** (peligro).
  - Al confirmar: `await cliente.members.leave(id)`:
    - si sale bien, se vuelve a `/casa/<id>/miembros` (la pantalla de «Miembros» se recarga sola:
      quien sale ya no está en la lista).
    - si el núcleo lanza el error **`last_admin`**: se cierra el `Dialogo` y se abre el **diálogo de
      un solo botón** con el título **`No puedes salir`** y el mensaje `Eres el único admin de la
      casa. Nombra a otra persona admin antes de salir.` (la clave `salir.noPuedes.texto`), con el
      botón **`Entendido`**.
    - si el núcleo lanza el error **`member_has_balance`**: se cierra el `Dialogo` y se abre el
      **diálogo de un solo botón** con el título **`No puedes salir con saldo`** y el mensaje `No se
      puede salir de la casa con saldo pendiente` (la clave `salir.conSaldo.texto`), con el botón
      **`Entendido`**.
      - **Ojo**: `member_has_balance` **ya tiene** texto en `es.ts` (`error.member_has_balance`:
      `No se puede salir de la casa con saldo pendiente`), así que el mensaje del diálogo es
      `t("error.member_has_balance")`, **no** una clave nueva.
- Los **cuatro** estados: cargando (`Cargando`), error (`ErrorDeCarga`), listo.

**2. `SalirDeLaCasa({ id }: { id: string })`**:

- `Ventana` con `BarraConVolver` (título: **`Salir de la casa`**, `atras` = `/casa/<id>/miembros`)
  y `pantalla="salir"`.
- Es la **misma** acción que el `Dialogo` de «Mi rol», pero como **pantalla** (para que se pueda
  llegar por la ruta y para el recorrido de alcance):
  - el **mensaje**: el de admin (`Como eres admin, saldrás dentro de 24 h. Hasta entonces puedes
    cancelarlo.`) o el de no-admin (`Dejarás de ver la casa.`),
  - el **botón «Salir de la casa»** (peligro, ancho): `await cliente.members.leave(id)` y se vuelve
    a `/casa/<id>/miembros`.
  - Si el núcleo lanza `last_admin` o `member_has_balance`: se pinta el **diálogo de un solo
    botón** con el mensaje correspondiente (igual que en «Mi rol») y **no** se sale de la casa.
  - El botón está **deshabilitado** mientras se guarda.
- Los **cuatro** estados: cargando, error, listo.

#### El diálogo de un solo botón

Las tres pantallas con «no puedes…» («No puedes dejar de ser admin», «No puedes salir» y «No
puedes salir con saldo») usan un diálogo con **un solo botón**: `Entendido`.

- **Pinta el `<dialog>` a mano** (no uses el componente `Dialogo`, que siempre trae «Cancelar»):
  copia la estructura de `Dialogo` en `app/src/ui/componentes.tsx` (el `<dialog>` con
  `aria-labelledby`, el `ref` que llama a `showModal()` / `close()`, el `onCancel` que cierra, el
  `h2` con la clase `t-titulo-seccion`, el `<div className="dialogo__contenido">` con el mensaje y
  el `<div className="dialogo__botones">` con **un solo** `Boton` primario).
- **Solo puede haber un `<dialog>` abierto a la vez**: ciérralo (o ábrelo) **antes** de abrir otro.
- El botón `Entendido` **cierra** el diálogo.
- **Cuando** se abre:
  - **«No puedes dejar de ser admin»**: se abre cuando quien mira intenta **dejar de ser admin**
    (es decir, cambia su rol de `admin` a otro) y es el **único** admin de la casa.
    - El núcleo lo dice al guardar: `members.update(id, mia.userId, { role: "editor" })` lanza el
      error **`last_admin`**.
    - El título: **`No puedes dejar de ser admin`** (la clave `bajaAdmin.noPuedes.titulo`).
    - El mensaje: `Eres el único admin de la casa. Nombra a otra persona admin antes.` (la clave
      `bajaAdmin.noPuedes.texto`).
  - **«No puedes salir»**: se abre cuando `members.leave(id)` lanza el error **`last_admin`**.
    - El título: **`No puedes salir`** (la clave `salir.noPuedes.titulo`).
    - El mensaje: `Eres el único admin de la casa. Nombra a otra persona admin antes de salir.` (la
      clave `salir.noPuedes.texto`).
  - **«No puedes salir con saldo»**: se abre cuando `members.leave(id)` lanza el error
    **`member_has_balance`**.
    - El título: **`No puedes salir con saldo`** (la clave `salir.conSaldo.titulo`).
    - El mensaje: `No se puede salir de la casa con saldo pendiente` (la clave
      **`error.member_has_balance`**, que **ya existe**).

### En `app/src/pantallas/miembros.tsx` (se toca)

- La **fila de quien mira** en «Miembros» (la que hoy lleva el detalle `Tú`) **deja de ser un
  enlace a su ficha** y pasa a ser un **enlace a `/casa/<id>/mi-rol`**.
  - Hoy, en `Miembros`, la fila lleva `a={esAdmin ? `${ruta(id)}/miembro/${userId}` : undefined}`.
    Ahora: si la persona es **quien mira** (`m.userId === yo`), su fila lleva
    `a={`${ruta(id)}/mi-rol`}`; si no, sigue igual (`/miembro/<userId>`) y **solo si quien mira es
    admin**.
  - La fila de quien mira **no** cambia de aspecto (sigue con el avatar y el distintivo de rol).
- La **`FichaMiembro`** (la de **otra** persona) **no se toca**.

### Las claves de `app/src/i18n/es.ts`

**Se añaden** (estos textos, **letra por letra** del prototipo):

| Clave | Texto |
|---|---|
| `miRol.titulo` | `Mi rol` |
| `miRol.aviso` | `Has decidido dejar de ser admin: dejarás de serlo en 24 h. Solo tú puedes cancelarlo.` |
| `miRol.seguirComoAdmin` | `Seguir siendo admin` |
| `salir.titulo` | `¿Salir de la casa?` |
| `salir.pantalla` | `Salir de la casa` |
| `salir.aviso` | `Dejarás de ver la casa.` |
| `salir.avisoAdmin` | `Como eres admin, saldrás dentro de 24 h. Hasta entonces puedes cancelarlo.` |
| `salir.boton` | `Salir de la casa` |
| `salir.noPuedes.titulo` | `No puedes salir` |
| `salir.noPuedes.texto` | `Eres el único admin de la casa. Nombra a otra persona admin antes de salir.` |
| `salir.conSaldo.titulo` | `No puedes salir con saldo` |
| `bajaAdmin.noPuedes.titulo` | `No puedes dejar de ser admin` |
| `bajaAdmin.noPuedes.texto` | `Eres el único admin de la casa. Nombra a otra persona admin antes.` |
| `comun.entendido` | `Entendido` |

**Las claves nuevas van **solo** en `es.ts`**: `ca.ts` y `en.ts` **no se tocan**.

**Las claves que ya existen y **no** se tocan**: `error.last_admin`, `error.member_has_balance`,
`miembros.bajaAdmin`, `miembros.bajaAdmin.propia`, `miembros.tu`, `comun.cancelar`, `rol.admin`,
`rol.editor`, `rol.member`.

## Requisitos

1. `MiRol` y `SalirDeLaCasa` están en `app/src/pantallas/roles.tsx` y se enrutan con las rutas del
   contrato.
2. La fila de quien mira en «Miembros» lleva a «Mi rol»; las de los demás, a su ficha (si quien
   mira es admin).
3. «Mi rol» pinta el distintivo de su rol y, si tiene una baja programada **propia**, el aviso y el
   botón «Seguir siendo admin» (`members.cancelDemotion`).
4. El botón «Seguir siendo admin» **no** se pinta si la baja la decidió otra persona.
5. Los tres diálogos de «no puedes…» tienen **un solo botón** (`Entendido`) y se pintan a mano
   (copiando la estructura del `Dialogo` de la app).
6. Salir llama a `members.leave(id)`; el error `last_admin` abre «No puedes salir» y el error
   `member_has_balance` abre «No puedes salir con saldo».
7. Los **cuatro** estados están en las dos pantallas.
8. Las claves nuevas están **solo** en `es.ts`, con los textos **exactos** del contrato.
9. `ca.ts` y `en.ts` **no se tocan**; `make app-textos` **no falla**.
10. Los comentarios del código están en **castellano** y explican el porqué.

11. Las pantallas nuevas de esta subtarea (`mi-rol` y `salir`) están en `app/e2e/alcance.spec.ts`: su `data-pantalla` sale en la lista `PANTALLAS` y en el
    recorrido `RECORRIDO` (si no, el recorrido de alcance **falla** con «pantallas de la
    app sin recorrer»).
## Verificación

`make check && make app-check && make app-textos && make app-e2e E2E=saldos`.

**El recorrido** (`app/e2e/saldos.spec.ts`), con el **nombre literal**: `salir de la casa`.

Lo que esta subtarea comprueba (al final del fichero, **añadido** a lo que haya):

- Se crea la cuenta (`crearCuenta`) y la casa (`crearCasa`).
- Se llega a «Miembros» y se pulsa la fila de `Ana` (la de quien mira): se llega a
  `/#/casa/<id>/mi-rol`; se ve el distintivo `Admin` y el botón `Salir de la casa`.
  `revisar(page, "Mi rol")`.
- Se pulsa `Salir de la casa`: se abre el `Dialogo` con el mensaje `Como eres admin, saldrás
  dentro de 24 h. Hasta entonces puedes cancelarlo.` y el botón `Salir de la casa`.
  `revisar(page, "Salir de la casa")`.
- Se confirma: el núcleo responde `last_admin` (Ana es la única admin) y sale el diálogo de **un
  solo botón** `Entendido`, con el título `No puedes salir` y el mensaje `Eres el único admin de la
  casa. Nombra a otra persona admin antes de salir.`.
  `revisar(page, "No puedes salir")`.
- Se pulsa `Entendido`: el diálogo se cierra.
- `sinErrores(errores)` al final.

## Fuera de alcance

- **La ficha de un miembro** («Miembro») y el diálogo de «Quitar de la casa»: **ya están** (de
  UI1); **no se tocan**.
- **Lo que ve cada rol** (Carlos, Bea) en «Miembros»: la fila de quien mira ya lleva a «Mi rol»;
  el resto no se toca.
- **Los ingresos**: no salen en ninguna pantalla.
- **La sincronización** (que el otro dispositivo se entere): es de **UI4**.
- Los textos en `ca.ts` y `en.ts`: los traduce el principal por tandas.
- El `README` de la app: es de **UI3.12**.

## Informe

Los ficheros tocados, las claves añadidas, y la salida de `make check`, `make app-check`,
`make app-textos` y `make app-e2e E2E=saldos`.

## Revisión (MiniMax‑M3)

- [ ] `MiRol` y `SalirDeLaCasa` están en `app/src/pantallas/roles.tsx` y se enrutan bien.
- [ ] La fila de quien mira en «Miembros» lleva a «Mi rol»; las de los demás, a su ficha.
- [ ] «Mi rol» pinta el distintivo, el aviso y el botón «Seguir siendo admin» solo cuando la baja es
      suya.
- [ ] Los tres diálogos de «no puedes…» tienen **un solo botón** (`Entendido`) y se pintan a mano.
- [ ] `members.leave` con `last_admin` abre «No puedes salir» y con `member_has_balance` abre «No
      puedes salir con saldo».
- [ ] Las claves nuevas están **solo** en `es.ts`, con los textos exactos; `ca.ts` y `en.ts` **no se
      han tocado**.
- [ ] El recorrido tiene el nombre literal del brief y pasa con axe (0 fallos) y sin errores en la
      consola.

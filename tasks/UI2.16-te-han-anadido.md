---
id: UI2.16
titulo: «Te han añadido»: el aviso de la casa en la que te han añadido
estado: pendiente
quien: flash
padre: UI2
depende: UI2.3
intentos: 0
reintentos: 3
criterio: make check && make app-check && make app-test && make app-textos && test -f app/src/pantallas/te-han-anadido.tsx && grep -qF 'export function TeHanAnadido' app/src/pantallas/te-han-anadido.tsx && grep -qF 'teHanAnadido' app/src/i18n/es.ts && grep -q 'el aviso de que te han anadido' app/e2e/mes.spec.ts
---

# «Te han añadido»

## Objetivo

La pantalla del recorrido **7 · Me añaden a una casa**: el aviso de que alguien te ha añadido a una
casa, con la casa en la que te han añadido.

**Lo que se puede hacer en local**: la app **no** se entera **en el momento** de que la añadan (eso
es la sincronización de otro dispositivo, de **UI4**). Lo que sí se puede es: cuando la persona
entra en la app y la casa en la que está **no** era la que tenía guardada, el aviso le dice **en qué
casa** la han añadido y **quién** la creó (el admin).

## Contexto

- **Skills que hay que leer antes de tocar nada**:
  - `.opencode/skills/cdc-frontend/SKILL.md` — la interfaz solo llama a `core/`; los **cuatro
    estados**; los errores.
  - `.opencode/skills/cdc-accesibilidad/SKILL.md` — **obligatoria**: el aviso se anuncia
    (`role="status"`, que `Aviso` ya hace); el foco visible; 44 px.
  - `.opencode/skills/cdc-textos/SKILL.md` — los textos salen de `t("clave")`, **letra por letra** del
    prototipo.
- **Lo que ya existe** (míralo antes de escribir):
  - `app/src/pantallas/casas.tsx`: **`casaActual()`** (línea 26, lee `localStorage` con la clave
    `cuentasdecasa.casa`), **`MisCasas`** (línea 36, la lista de casas) y **`CrearCasa`**.
  - `app/src/sesion.tsx`: **`useAbierta()`**, que da `{ cuenta, cliente }`; y `abrirCliente`, que
    **le dice al cliente** las casas que el dispositivo conoce (`almacen.casasConocidas()`).
  - `app/src/almacen/indexeddb.ts`: **`casasConocidas()`** y **`conoceCasa(houseId)`**.
  - `app/src/ui/componentes.tsx`: **`Aviso`**, **`Avatar`**, **`Fila`**, **`DistintivoRol`**,
    **`BarraPrincipal`**, **`Ventana`**, **`BotonFlotante`**.
  - `app/src/pantallas/estados.tsx`: **`Cargando`**, **`ErrorDeCarga`**.
  - `app/src/carga.ts`: **`useCarga(cargar, deps)`**.
  - `app/src/App.tsx`: **`Dentro()`** (línea 42), donde se enrutan las pantallas.
  - `app/src/i18n/index.tsx`: **`useT()`** con `t`, `tn`, `euros` y `error`.
- **El núcleo** (`core/src/local/client.ts`):
  - **`houses.list()`**: las casas de las que es miembro. Cada una es un `House` con `id`, `name`,
    `fixedSplit`, `variableSplit`, `createdAt`, `memberCount`, `myRole` e `isTreasurer`.
    - **`House` no dice quién creó la casa**: el núcleo **no** lo da. Por eso el aviso **no** puede
      decir «Ana te ha añadido»: dice **en qué casa** te han añadido y, como mucho, **quién es el
      admin** (el primero de la lista de miembros con `role === "admin"`).
  - **`members.list(houseId)`**: los miembros de la casa (con su `userId`, `name` y `role`).
- **El prototipo** (`design/build/42-lista-de-gastos.js`):
  - **`contenidoTeHanAnadido()`** (línea 93): el aviso **`Éxito`** `Ana te ha añadido a «Piso Gràcia».`
    y, debajo, la fila de la casa (`Piso Gràcia`, `3 personas`) con el avatar y el distintivo de rol
    (`Miembro`).
- **La épica UI2** (`tasks/UI2-gastos-y-el-mes.md`): «**7 · Me añaden a una casa**: «Te han añadido»
  (`42-lista-de-gastos.js`).» Y: «Las pestañas «Gastos» y «Pagos» […] sin casa, el estado vacío de
  «Mis casas».»
- **La nota del principal** (en `tasks/UI2-notas.md`, punto 3): la app **no** puede detectar el
  momento en que te han añadido (no hay evento de eso en local). Por eso el aviso se pinta **cuando
  la persona entra** y ve una casa **nueva**.

## Ficheros

- `app/src/pantallas/te-han-anadido.tsx` — **nuevo**: `TeHanAnadido`.
- `app/src/App.tsx` — **se toca**: se enruta la pantalla.
- `app/src/i18n/es.ts` — **se toca**: las claves nuevas del contrato.
- `app/e2e/mes.spec.ts` — **se toca**: se **añade** la parte del recorrido de esta subtarea (el
  fichero es de varias subtareas de UI2: **no** reescribas lo que haya).

**No** se tocan: `app/src/ui/*`, `app/src/estilos/*`, `app/src/pantallas/casas.tsx`,
`app/src/i18n/ca.ts`, `app/src/i18n/en.ts`, ni nada de `core/` o `design/`.

## Contrato

### Las rutas

| Ruta | Pantalla |
|---|---|
| `/te-han-anadido/:id` | **Te han añadido** |

### En `app/src/pantallas/te-han-anadido.tsx` (nuevo)

**`TeHanAnadido({ id }: { id: string })`**:

- `Ventana` con `BarraPrincipal` (título: **`Mis casas`**, como la de la lista de casas).
- Carga: `cliente.houses.get(id)` y `cliente.members.list(id)`.
- Los **cuatro** estados.
- El **aviso** (un `Aviso` tipo `info`, con el texto de `teHanAnadido.aviso`):
  - El texto es **`{nombre} te ha añadido a «{casa}».`**
  - `{nombre}` es el **nombre del admin** de la casa (el primer miembro con `role === "admin"`, con su
    `name`; si viene vacío, `t("comun.sinNombre")`).
  - `{casa}` es el **nombre** de la casa.
  - **Ojo**: si la casa **no** tiene admin (no debería pasar), el texto es el de
    `teHanAnadido.aviso.sinAdmin`: `Te han añadido a «{casa}».`
- La **fila de la casa**: una `Fila` con el título = el nombre de la casa, el detalle = el número de
  personas (`tn("casas.personas", memberCount)`), el **avatar** con la inicial del nombre y el
  **distintivo de rol** (`DistintivoRol` con el rol de quien mira: `miembro`).
  - La fila **lleva** a `/casa/<id>` (la casa).
- El botón de **cambiar de casa** (el de `BarraPrincipal`, como el de la pantalla «Casa»): quita la
  casa guardada del `localStorage` y vuelve a `/casas`.

### Las claves de `app/src/i18n/es.ts`

**Se añaden** (estos textos, **letra por letra** del prototipo):

| Clave | Texto |
|---|---|
| `teHanAnadido.titulo` | `Mis casas` |
| `teHanAnadido.aviso` | `{nombre} te ha añadido a «{casa}».` |
| `teHanAnadido.aviso.sinAdmin` | `Te han añadido a «{casa}».` |

**Las claves nuevas van **solo** en `es.ts`**: `ca.ts` y `en.ts` **no se tocan**.

## Requisitos

1. `TeHanAnadido` está en `app/src/pantallas/te-han-anadido.tsx` y se enruta en
   `/te-han-anadido/:id`.
2. El aviso dice **en qué casa** te han añadido y **quién** es el admin (el nombre del núcleo).
3. La fila de la casa lleva a `/casa/<id>` y tiene el avatar, el número de personas y el distintivo de
   rol.
4. Los **cuatro** estados están.
5. Las claves nuevas están **solo** en `es.ts`, con los textos **exactos** del contrato.
6. `ca.ts` y `en.ts` **no se tocan**; `make app-textos` **no falla**.
7. Los comentarios del código están en **castellano** y explican el porqué.

## Verificación

`make check && make app-check && make app-test && make app-textos && make app-e2e E2E=mes`.

**El recorrido** (`app/e2e/mes.spec.ts`), con el **nombre literal**: `el aviso de que te han
anadido`.

Lo que esta subtarea comprueba (al final del fichero, **añadido** a lo que haya):

- Se crea la cuenta (`crearCuenta`) y la casa (`crearCasa`).
- Se va a `/#/te-han-anadido/<id>` (la ruta): se ve el aviso con el nombre de la casa y el de quien la
  creó, y la fila de la casa; `revisar(page, "Te han añadido")`.
- Se pulsa la fila y se llega a la casa.
- `sinErrores(errores)` al final.

## Fuera de alcance

- **Detectar en el momento en que te añaden** (sin sincronizar otro dispositivo): es de **UI4**.
- **Los textos en `ca.ts` y `en.ts`**: los traduce el principal por tandas.
- **El `README` de la app**: es de **UI2.17**.

## Informe

Los ficheros tocados, las claves añadidas, y la salida de `make check`, `make app-check`,
`make app-test`, `make app-textos` y `make app-e2e E2E=mes`.

## Revisión (MiniMax‑M3)

- [ ] `TeHanAnadido` está en `app/src/pantallas/te-han-anadido.tsx` y se enruta bien.
- [ ] El aviso dice el nombre de la casa y el del admin (del **núcleo**), con el texto exacto.
- [ ] La fila de la casa lleva a `/casa/<id>`, con avatar, número de personas y distintivo de rol.
- [ ] Las claves nuevas están **solo** en `es.ts`, con los textos exactos; `ca.ts` y `en.ts` **no se
      han tocado**.
- [ ] El recorrido tiene el nombre literal del brief y pasa con axe (0 fallos) y sin errores en la
      consola.

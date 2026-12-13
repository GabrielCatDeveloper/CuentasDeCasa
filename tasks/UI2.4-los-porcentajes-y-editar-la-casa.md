---
id: UI2.4
titulo: La pantalla de porcentajes y «Editar la casa» (la fila «Porcentajes» y «Cada uno ve solo lo suyo»)
estado: pendiente
quien: flash
padre: UI2
depende: UI2.1 UI2.3
intentos: 0
reintentos: 3
criterio: make check && make app-check && make app-test && make app-textos && test -f app/src/pantallas/porcentajes.tsx && test -f app/e2e/porcentajes.spec.ts && grep -qF 'export function Porcentajes' app/src/pantallas/porcentajes.tsx && grep -qF 'export function EditarCasa' app/src/pantallas/porcentajes.tsx && grep -qF 'editar.soloLoSuyo.ayuda' app/src/i18n/es.ts && grep -qF '/casa/:id/porcentajes' app/src/App.tsx && grep -q 'la casa guarda los porcentajes' app/e2e/porcentajes.spec.ts && ! grep -qF 'editar.porcentajes' app/src/i18n/es.ts && ! grep -qF 'editar.porcentajes' app/src/i18n/ca.ts && ! grep -qF 'editar.porcentajes' app/src/i18n/en.ts && ! grep -qF 'editar.ingresos.aviso' app/src/i18n/es.ts && ! grep -qF 'editar.ingresos.aviso' app/src/i18n/ca.ts && ! grep -qF 'editar.ingresos.aviso' app/src/i18n/en.ts
---

# Los porcentajes de la casa y «Editar la casa»

## Objetivo

Dos pantallas (y el `Editar la casa` que ya existe, cambiado):

1. **La pantalla de «Porcentajes»**: el porcentaje de cada persona de la casa, con un `Contador`
   (que también se puede escribir), el botón «Fijar»/«Fijado» y el botón «Repartir por igual».
   - La **lógica ya está**: `app/src/reparto/porcentajes.ts` (`porIgual`, `maximo`, `sePuedeCambiar`,
     `cambiar`) con sus tests. La pantalla **la usa**, no la rehace.
   - Se guarda con `houses.update(id, { shares })`. Con `shares === null` se enseña `porIgual(n)`.
2. **«Editar la casa»**: la fila **«Porcentajes»** (con el detalle `Ana 50 % · Bea 25 % · Carlos 25 %`
   hecho con los nombres del núcleo) lleva a la pantalla de porcentajes, y el interruptor
   **«Cada uno ve solo lo suyo»** guarda `ownOnly`. Debajo del interruptor, el texto de
   `editar.soloLoSuyo.ayuda`.
   - Las claves **`editar.porcentajes`** y **`editar.ingresos.aviso`** (que dicen «pronto») **se
     borran** de `es.ts`, `ca.ts` y `en.ts`, y su `Aviso` de `miembros.tsx` con ellas.

## Contexto

- **Skills que hay que leer antes de tocar nada**:
  - `.opencode/skills/cdc-frontend/SKILL.md` — la interfaz solo llama a `core/`; los cuatro estados
    de cada pantalla; los formularios; el dinero.
  - `.opencode/skills/cdc-accesibilidad/SKILL.md` — **obligatoria**: el `Contador` con teclado, foco
    visible, zona pulsable de 44 px, y nada que dependa solo del color.
  - `.opencode/skills/cdc-dinero/SKILL.md` — el dinero: **céntimos enteros**, `euros(centimos)` para
    enseñarlo.
  - `.opencode/skills/cdc-textos/SKILL.md` — los textos salen de `t("clave")`, **letra por letra** del
    prototipo.
- **Lo que ya existe** (míralo antes de escribir):
  - `app/src/reparto/porcentajes.ts`: **`porIgual(personas)`**, **`maximo(porcentajes, fijados, i)`**,
    **`sePuedeCambiar(fijados, i)`** y **`cambiar(porcentajes, fijados, i, nuevo)`**. Con sus tests en
    `app/src/reparto/porcentajes_test.ts`.
  - `app/src/pantallas/miembros.tsx`: **`EditarCasa({ id })`** (línea 94) y **`FormularioCasa`** (línea
    108), que hoy pinta:
    - el campo «Nombre de la casa»,
    - los `Segmentos` de `editar.fijos` y `editar.variables`,
    - el `Aviso` con `editar.ingresos.aviso` (línea 158) — **este `Aviso` se borra**,
    - un `<p>` con `editar.porcentajes` (línea 159) — **este texto se borra**,
    - la sección «Miembros» con el botón «Añadir a alguien» y la nota `editar.nota`.
  - `app/src/rutas.tsx`: **`encaja(patron, ruta)`** (línea 34) y **`volver(alternativa)`** (línea 28).
  - `app/src/App.tsx`: **`Dentro()`** (línea 42) es donde se enrutan las pantallas; ya está la ruta
    `/casa/:id/editar` (línea 62).
  - `app/src/ui/componentes.tsx`: **`Fila`**, **`Campo`**, **`Interruptor`**, **`Segmentos`**,
    **`BarraConVolver`**, **`Ventana`**, **`VentanaFormulario`**, y los componentes nuevos de
    **UI2.3**: **`Contador`** (con su firma exacta).
  - `app/src/carga.ts`: **`useCarga(cargar, deps)`**, que da `{ estado: "cargando" | "error" |
    "lista" }` y `recargar`.
  - `app/src/pantallas/estados.tsx`: **`Cargando`**, **`ErrorDeCarga`**.
  - `app/src/sesion.tsx`: **`useAbierta()`**, que da `{ cuenta, cliente }`.
- **El núcleo** (`core/src/local/client.ts`):
  - **`houses.get(houseId)`** da la casa con **`ownOnly: boolean`** y **`shares: HouseShare[] |
    null`** (los dos campos los añadió **UI2.1**).
  - **`houses.update(houseId, patch)`** acepta **`shares?: { userId: string; percent: number }[]`** y
    **`ownOnly?: boolean`**. Con `shares` que no valen (no son enteros entre 0 y 100, o no suman 100
    entre los que participan) **lanza** un `ApiError` con `code` **`validation`** (status 422).
  - **`members.list(houseId)`** da los miembros: cada uno con **`userId`**, **`name`** (puede venir
    vacía: en local el nombre lo firma la persona con `member_profile`), **`role`**,
    **`isTreasurer`** y **`participates`**.
- **El prototipo** (`design/build/41-casas.js`):
  - **`contenidoPorcentajes()`** (línea 411):
    - un texto de ayuda: `Si cambias a alguien, la diferencia se reparte entre los demás. Quien está
      fijado no se mueve.`
    - una fila por persona: el **nombre**, el `Contador` con su número, un **`%`** al lado (fuera del
      contador: en sus 32 px solo cabe el número) y el botón **«Fijar»** (o **«Fijado»** si lo está).
    - un texto al final: `Suma: 100 %`
    - un botón `Fantasma`: `Repartir por igual`
  - **`contenidoEditarLaCasa()`** (línea 370):
    - el campo «Nombre de la casa»,
    - la etiqueta `Reparto de los gastos nuevos`,
    - la fila «Gastos fijos» (detalle `Por porcentajes`),
    - la fila «Gastos variables» (detalle `Equitativo (por ingresos)`),
    - la fila **«Porcentajes»** (detalle `Ana 50 % · Bea 25 % · Carlos 25 %`),
    - el interruptor **«Cada uno ve solo lo suyo»**,
    - la etiqueta «Miembros», el botón «Añadir a alguien» y la nota de `editar.nota`.
- **La épica UI2** (`tasks/UI2-gastos-y-el-mes.md`), sección «El reparto de cada gasto»:
  - «Cambiar a alguien reparte la diferencia entre los no fijados; «Fijar»/«Fijado» bloquea a una
    persona; «Repartir por igual» vuelve a `porIgual`. Se guarda con `houses.update(id, { shares })`.
    Con `shares === null` se enseña `porIgual(n)`.»
  - «El número se cambia con un `Contador` […] que también se puede escribir, con su `<label>` (el
    nombre de la persona).»
  - «La fila «Porcentajes» (con el detalle `Ana 50 % · Bea 25 % · Carlos 25 %` hecho con los nombres
    del núcleo) lleva a la pantalla de porcentajes, y el interruptor «Cada uno ve solo lo suyo» guarda
    `ownOnly`. Debajo del interruptor, este texto (clave `editar.soloLoSuyo.ayuda`):
    `Nadie verá lo que pagan los demás, tampoco los admins. Con el reparto equitativo, así nadie puede
    deducir los ingresos de nadie.`»
  - «Las claves `editar.porcentajes` y `editar.ingresos.aviso` (dicen «pronto») **se borran** de
    `es.ts`, `ca.ts` y `en.ts` […] y su `Aviso` de `miembros.tsx` con ellas.»

## Ficheros

- `app/src/pantallas/porcentajes.tsx` — **nuevo**: la pantalla `Porcentajes` y la `EditarCasa` (que
  se **mueve** aquí desde `miembros.tsx`).
- `app/src/pantallas/miembros.tsx` — **se toca**: se quita `EditarCasa` y `FormularioCasa` (se van a
  `porcentajes.tsx`), y con ellas el `Aviso` de `editar.ingresos.aviso` y el `<p>` de
  `editar.porcentajes`.
- `app/src/App.tsx` — **se toca**: se enrutan las dos pantallas nuevas y se quita el `/casa/:id/editar`
  viejo.
- `app/src/rutas.tsx` — **se toca**: **solo** si hace falta un ayudante para la ruta de porcentajes
  (puedes no tocarlo: la ruta se puede escribir en la pantalla).
- `app/src/i18n/es.ts` — **se toca**: se **borran** `editar.porcentajes` y `editar.ingresos.aviso`, y
  se **añaden** las claves nuevas del contrato.
- `app/src/i18n/ca.ts` — **se toca**: se **borran** `editar.porcentajes` y `editar.ingresos.aviso`
  (nada más: es lo **único** que se toca en este fichero).
- `app/src/i18n/en.ts` — **se toca**: se **borran** `editar.porcentajes` y `editar.ingresos.aviso`
  (nada más: es lo **único** que se toca en este fichero).
- `app/e2e/porcentajes.spec.ts` — **nuevo**: el recorrido.

**No** se tocan: `app/src/reparto/porcentajes.ts` (la lógica ya está), `app/src/ui/*`,
`app/src/estilos/*`, `app/e2e/ayudas.ts` (salvo que hagas falta un ayudante nuevo: si lo haces, se
dice en el informe), ni nada de `core/` o `design/`.

## Contrato

### Las rutas

| Ruta | Pantalla |
|---|---|
| `/casa/:id/porcentajes` | **Porcentajes** |
| `/casa/:id/editar` | **Editar la casa** |

Las dos se enrutan en **`Dentro()`** (de `app/src/App.tsx`), con el mismo patrón que las que ya hay:

```tsx
  if ((p = encaja("/casa/:id/porcentajes", ruta))) return <Porcentajes id={p.id} />;
  if ((p = encaja("/casa/:id/editar", ruta))) return <EditarCasa id={p.id} />;
```

### En `app/src/pantallas/porcentajes.tsx` (nuevo)

**1. `Porcentajes({ id }: { id: string })`** — la pantalla de los porcentajes:

- La barra: `BarraConVolver` con el título **`Porcentajes`** y `atras` = `/casa/<id>/editar`.
- Los **cuatro estados** (de `cdc-frontend`): `Cargando` mientras carga, `ErrorDeCarga` si falla,
  `Ventana` con el contenido si está listo.
- Carga: `cliente.houses.get(id)` y `cliente.members.list(id)` (los dos, con `Promise.all`).
- La lista de personas es la de los miembros que **`participates`** son (`participates: true`),
  **ordenada por `userId`** (el mismo orden en que el núcleo da los pesos: así los números que se
  enseñan son los mismos que los del reparto).
- Los porcentajes que se enseñan:
  - Si la casa tiene **`shares` `null`** (nadie los ha cambiado): **`porIgual(n)`**, donde `n` es el
    número de personas que participan.
  - Si la casa **tiene** `shares`: los porcentajes de la casa, **en el mismo orden** que la lista de
    personas.
- **Cada persona tiene su fila**: el **nombre** (el `name` del miembro; si viene vacío,
  `t("comun.sinNombre")`), el **`Contador`** con su número y el **`%`** al lado, y el botón
  **«Fijar»** / **«Fijado»**.
- **El texto de ayuda** (arriba): `Si cambias a alguien, la diferencia se reparte entre los demás.
  Quien está fijado no se mueve.`
- **El texto de la suma** (abajo): `Suma: 100 %`.
- **El botón «Repartir por igual»**: vuelve a `porIgual(n)`.

**2. Cómo se cambia un porcentaje** (la lógica, con las funciones que ya existen):

- El estado local de la pantalla son **tres** cosas:
  - `porcentajes: number[]` — los que se están viendo (los de la casa, o `porIgual(n)`).
  - `fijados: boolean[]` — quién está fijado.
  - `guardado: boolean` — si se han guardado ya (para no guardar en cada tecla).
- Cuando cambia el `Contador` de la persona `i` a `nuevo`:
  `porcentajes = cambiar(porcentajes, fijados, i, nuevo)` (la función de
  `app/src/reparto/porcentajes.ts`).
- Cuando pulsa **«Fijar»** de la persona `i`: `fijados[i] = true` (y `fijados[j] = false` para los
  demás: solo **una** persona puede estar fijada a la vez, porque «Fijado» bloquea a **una**
  persona).
  - Cuando pulsa **«Fijado»** (la que ya está fijada): `fijados[i] = false`.
- **«Repartir por igual»**: `porcentajes = porIgual(n)` y `fijados = todos en false`.
- **Guardar**: un botón **«Guardar»** (el de `VentanaFormulario`) que llama a
  `cliente.houses.update(id, { shares: porcentajes.map((percent, i) => ({ userId: personas[i].userId,
  percent })) })`.
  - Si la casa tiene `shares === null` **y** el usuario no ha cambiado nada, **no** se manda nada
    (no hay cambio).
  - Si `shares === null` y el usuario ha puesto algo **distinto** de `porIgual(n)`: se mandan los
    porcentajes nuevos.
  - Si `shares !== null` y el usuario ha vuelto a `porIgual(n)`: se manda
    `shares: porIgual(n)` (no `null`: **`null`** significa «nadie los ha cambiado» y el núcleo no
    sabe deshacer eso; manda la lista con los porcentajes iguales).
- **Los errores**: si `houses.update` lanza (por ejemplo, `validation`), el mensaje se enseña con
  `error(e)` de `useT()` (que da el texto del núcleo si el `code` no tiene traducción) y **los
  porcentajes de la pantalla no se pierden**.
- **Solo un admin** puede cambiar los porcentajes: si `casa.myRole !== "admin"`, la pantalla **se
  lee pero no se cambia** (los `Contador` y los botones «Fijar» y «Repartir por igual» **salen
  deshabilitados**, con `disabled`). Si no es admin, **no** se pinta el botón «Guardar».

**3. `EditarCasa({ id }: { id: string })`** — la pantalla de «Editar la casa» (la que **se mueve**
desde `miembros.tsx`), **con dos cosas nuevas**:

- **La fila «Porcentajes»**: una `Fila` con el título **`Porcentajes`** y el detalle **los
  porcentajes de la casa**, hecho con los nombres del núcleo:
  - Si la casa tiene **`shares` `null`**: el detalle es el de los porcentajes que se ven, que son los
    de `porIgual(n)`: con tres personas, `Ana 34 % · Bea 33 % · Carlos 33 %` (los de `porIgual(3)`,
    que son `[34, 33, 33]`, con los nombres de los miembros, en el mismo orden).
  - Si la casa **tiene** `shares`: `Ana 50 % · Bea 25 % · Carlos 25 %` (los de la casa).
  - Los nombres y los porcentajes van **separados por ` · `** (una raya fina con espacios), y cada
    uno es `Nombre N %` (con un espacio antes del `%`).
  - La fila **lleva a** `/casa/<id>/porcentajes`.
- **El interruptor «Cada uno ve solo lo suyo»**: un `Interruptor` con la etiqueta
  **`Cada uno ve solo lo suyo`** y el valor `casa.ownOnly`. Al cambiarlo:
  `await cliente.houses.update(id, { ownOnly: nuevo })` y se recarga la casa.
  - **Debajo del interruptor**, el texto de la clave **`editar.soloLoSuyo.ayuda`**:
    `Nadie verá lo que pagan los demás, tampoco los admins. Con el reparto equitativo, así nadie
    puede deducir los ingresos de nadie.`
- **El `Aviso` de `editar.ingresos.aviso` desaparece** y el `<p>` de `editar.porcentajes` también.
- El resto de `FormularioCasa` **queda igual**: el campo del nombre, los `Segmentos` de
  `editar.fijos` y `editar.variables`, la sección «Miembros», el botón «Añadir a alguien» y la nota
  `editar.nota`.
- **Solo un admin** ve esta pantalla (ya es así: se llega desde el lápiz de «Miembros», que solo
  sale a los admins).

### Las claves de `app/src/i18n/es.ts`

**Se borran** (exactamente estas dos):

- `editar.porcentajes`
- `editar.ingresos.aviso`

**Se añaden** (estos textos, **letra por letra**):

| Clave | Texto |
|---|---|
| `editar.soloLoSuyo` | `Cada uno ve solo lo suyo` |
| `editar.soloLoSuyo.ayuda` | `Nadie verá lo que pagan los demás, tampoco los admins. Con el reparto equitativo, así nadie puede deducir los ingresos de nadie.` |
| `porcentajes.titulo` | `Porcentajes` |
| `porcentajes.ayuda` | `Si cambias a alguien, la diferencia se reparte entre los demás. Quien está fijado no se mueve.` |
| `porcentajes.fijar` | `Fijar` |
| `porcentajes.fijado` | `Fijado` |
| `porcentajes.suma` | `Suma: 100 %` |
| `porcentajes.porIgual` | `Repartir por igual` |
| `porcentajes.detalle` | `{personas}` |
| `porcentajes.detallePersona` | `{nombre} {percent} %` |

Los dos últimos: `porcentajes.detalle` es el detalle de la fila «Porcentajes» de «Editar la casa», y
**es la lista** de los porcentajes de cada persona, unida con ` · `:
`porcentajes.detallePersona` se usa para cada uno y se unen con ` · `.

**`ca.ts` y `en.ts`**: se borran **solo** `editar.porcentajes` y `editar.ingresos.aviso`. **Ninguna
clave nueva** (las traduce el principal por tandas; `make app-textos` dice qué falta y **no**
falla por eso).

### En `app/e2e/porcentajes.spec.ts` (nuevo)

El recorrido, con los ayudantes que ya hay (`app/e2e/ayudas.ts`: `textos`, `vigilar`, `revisar`,
`crearCuenta`, `crearCasa`, `sinErrores`):

1. `crearCuenta(page, t)` y `crearCasa(page, t)` (la casa se llama «Piso de la playa», el nombre por
   defecto del ayudante).
2. Ir a `/#/casa/<id>/editar` y comprobar que se ven el campo del nombre, la fila «Porcentajes» y el
   interruptor «Cada uno ve solo lo suyo»; `revisar(page, "Editar la casa")`.
3. Pulsar el interruptor y comprobar que el texto de `editar.soloLoSuyo.ayuda` sale (siempre sale) y
   que **el texto de `editar.ingresos.aviso` NO sale** (ese texto **ya no existe**).
4. Ir a `/#/casa/<id>/porcentajes` (pulsando la fila «Porcentajes»): se ven la ayuda, una fila por
   persona (que es solo Ana: la que creó la casa), el `Suma: 100 %` y el botón «Repartir por igual»;
   `revisar(page, "Porcentajes")`.
5. El `Contador` de Ana **no** cambia con el «+»: con una sola persona, `maximo` da **100** y
   `cambiar` deja el 100 como está (no hay nadie más a quien repartírle la diferencia). El recorrido
   **no** cambia el número: **comprueba que el `Contador` se puede escribir** (rellena el `input`
   con `50` y comprueba que la suma sigue siendo 100) y que el botón «Repartir por igual» existe.
6. Volver a «Editar la casa» y comprobar que el detalle de la fila «Porcentajes» **cambia** cuando
   se guardan porcentajes distintos (con una sola persona, el detalle sale `Ana 100 %`).
7. `sinErrores(errores)` al final.

**El recorrido es de UI2** y **no toca** los recorridos de otras épicas (`app/e2e/acceso-y-casas.spec.ts`).

## Requisitos

1. `Porcentajes` y `EditarCasa` están en `app/src/pantallas/porcentajes.tsx` y se enrutan en
   `Dentro()` con las rutas `/casa/:id/porcentajes` y `/casa/:id/editar`.
2. `EditarCasa` **no está** en `miembros.tsx` (se **mueve**), y `miembros.tsx` **no** tiene ni el
   `Aviso` de `editar.ingresos.aviso` ni el `<p>` de `editar.porcentajes`.
3. La pantalla de porcentajes **usa** `porIgual`, `maximo`, `sePuedeCambiar` y `cambiar` de
   `app/src/reparto/porcentajes.ts`: **no reimplementa** la lógica.
4. Con `shares === null` se enseña **`porIgual(n)`**; con `shares` se enseñan los de la casa.
5. El `Contador` **también se puede escribir** y tiene su `<label>` (el nombre de la persona).
6. «Fijar» bloquea a **una** persona; «Fijado» la desbloquea; «Repartir por igual» vuelve a
   `porIgual(n)`.
7. Se guarda con **`houses.update(id, { shares })`** y con **`houses.update(id, { ownOnly })`**.
8. La fila «Porcentajes» de «Editar la casa» lleva a la pantalla de porcentajes y su detalle es
   `Nombre N % · Nombre N % …` (con los nombres del núcleo).
9. Debajo del interruptor sale el texto de **`editar.soloLoSuyo.ayuda`**, **letra por letra**.
10. Las claves `editar.porcentajes` y `editar.ingresos.aviso` **no están** en `es.ts`, **ni** en
    `ca.ts`, **ni** en `en.ts`.
11. Las claves nuevas están **solo** en `es.ts`, con los textos **exactos** del contrato.
12. Cada pantalla tiene los **cuatro** estados (cargando, error, vacío y listo).
13. La pantalla de porcentajes **no** deja escribir a quien no es admin (los controles van
    deshabilitados y no hay botón «Guardar»).
14. `make app-textos` **no falla**.
15. Los comentarios del código están en **castellano** y explican el porqué.

## Verificación

`make check && make app-check && make app-test && make app-textos && make app-e2e E2E=porcentajes`.

**El test** (`app/e2e/porcentajes.spec.ts`), con el **nombre literal**:
`los porcentajes de la casa y el cada uno ve solo lo suyo`.

Lo que el recorrido comprueba (en ese orden):

- Se crea la cuenta y la casa, y se llega a «Editar la casa».
- Se ve el campo «Nombre de la casa», la fila «Porcentajes» y el interruptor «Cada uno ve solo lo
  suyo»; `revisar(page, "Editar la casa")`.
- El interruptor se puede pulsar y la casa se guarda (se comprueba **volviendo** a la pantalla: el
  interruptor sale **pulsado**).
- El texto de `editar.ingresos.aviso` **no** sale en ninguna parte de la pantalla.
- Se llega a «Porcentajes» **pulsando** la fila «Porcentajes» (no escribiendo la URL).
- En «Porcentajes» se ven: la ayuda, una fila por persona con su `Contador`, el `Suma: 100 %` y el
  botón «Repartir por igual»; `revisar(page, "Porcentajes")`.
- El `Contador` **se puede escribir**: se rellena su `input` con `50` y el `Suma: 100 %` sigue
  poniéndose.
- Se guarda («Guardar»), se vuelve a «Editar la casa» y el detalle de la fila «Porcentajes» sale con
  `Ana 100 %` (o el que corresponda a la casa con una sola persona).
- `sinErrores(errores)` al final: **ningún** error en la consola.

## Fuera de alcance

- **La fila «Responsables y reparto» de los gastos**: es de **UI2.5**.
- **Las pantallas de gastos, mes, reservas, precio sugerido y plan de pagos**: son de **UI2.5** en
  adelante.
- **El `README` de la app**: es de **UI2.14**.
- **Los textos en `ca.ts` y `en.ts`** (las claves nuevas): los traduce el principal por tandas.
- **La lógica de los porcentajes** (`app/src/reparto/porcentajes.ts`): **ya está**, no se toca.

## Informe

Los ficheros tocados, las rutas nuevas, las claves añadidas y borradas, y la salida de `make check`,
`make app-check`, `make app-test`, `make app-textos` y `make app-e2e E2E=porcentajes`.

## Revisión (MiniMax‑M3)

- [ ] `Porcentajes` y `EditarCasa` están en `app/src/pantallas/porcentajes.tsx` y se enrutan bien
      (`/casa/:id/porcentajes` y `/casa/:id/editar`).
- [ ] `miembros.tsx` **no** tiene ni `EditarCasa` ni el `Aviso` de `editar.ingresos.aviso` ni el
      `<p>` de `editar.porcentajes`.
- [ ] La pantalla de porcentajes **usa** `porIgual`, `cambiar` y `maximo` de
      `app/src/reparto/porcentajes.ts` (el `grep -qF 'from "../reparto/porcentajes.ts"'` da algo) y
      **no** reimplementa el reparto.
- [ ] Con `shares === null` se ve `porIgual(n)`; el `Contador` se puede **escribir** y lleva su
      `<label>` con el nombre de la persona.
- [ ] «Fijar»/«Fijado» bloquea a **una** persona y «Repartir por igual» vuelve a `porIgual(n)`.
- [ ] Se guarda con `houses.update(id, { shares })` y `houses.update(id, { ownOnly })`.
- [ ] El detalle de la fila «Porcentajes» es `Nombre N % · Nombre N %` con los nombres del núcleo.
- [ ] El texto de `editar.soloLoSuyo.ayuda` sale **debajo** del interruptor, **letra por letra**.
- [ ] `editar.porcentajes` y `editar.ingresos.aviso` **no** están en `es.ts`, `ca.ts` ni `en.ts`.
- [ ] Las claves nuevas están **solo** en `es.ts`, con los textos exactos.
- [ ] Quien no es admin **no** puede cambiar los porcentajes (los controles van deshabilitados).
- [ ] El recorrido `app/e2e/porcentajes.spec.ts` tiene el nombre literal del brief y pasa con axe
      (0 fallos) y **sin** errores en la consola.

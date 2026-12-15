---
id: UIX.5
titulo: El inicio de la casa (sin la fila de gastos y con la fila de este mes), la etiqueta «Tú» en las listas de personas y el registro con aire
estado: pendiente
quien: flash
padre: UIX
depende: UIX.1
intentos: 0
reintentos: 3
criterio: make check && make app-check && make app-test && make app-textos && test -f app/src/pantallas/casas.tsx && grep -qF 'casa.esteMes' app/src/i18n/es.ts && grep -qF 'casa.esteMes.detalle' app/src/i18n/es.ts && grep -qF 'casa.esteMes.todoPagado' app/src/i18n/es.ts && grep -qF 'cliente.balances.month' app/src/pantallas/casas.tsx && ! grep -qF 'casa.gastos' app/src/i18n/es.ts && ! grep -qF 'casa.gastos' app/src/i18n/ca.ts && ! grep -qF 'casa.gastos' app/src/i18n/en.ts && grep -qF 'importe' app/src/pantallas/acceso.tsx && grep -q 'acceso, casas, miembros y tu cuenta' app/e2e/acceso-y-casas.spec.ts
---

# El inicio de la casa, la etiqueta «Tú» y el registro

## Objetivo

Tres cambios de la pasada de UX (D13, puntos 6, 7 y 10) llevados a la app:

1. **El inicio de la casa** (`Casa`, en `app/src/pantallas/casas.tsx`):
   - **sin la fila «Gastos»** (ya está en la pestaña de abajo),
   - con una **fila «Este mes»** (con su detalle, de los mismos datos que la pantalla del mes),
   - y **sin el botón «Poner dinero»** (la pantalla de aportar dinero **no existe** todavía: es de
     **UI3**; ver `tasks/UIX-notas.md`, punto 1).
2. **La etiqueta «Tú»** en las listas de personas que ya existen («Miembros»).
3. **El registro** (en `app/src/pantallas/acceso.tsx`): el espaciado de D13 y el campo de lo que
   cobras **vacío**.

## Contexto

- **Skills que hay que leer antes de tocar nada**:
  - `.opencode/skills/cdc-frontend/SKILL.md` — los cuatro estados, el dinero, los formularios.
  - `.opencode/skills/cdc-textos/SKILL.md` — **los textos, letra por letra**; solo en `es.ts`.
  - `.opencode/skills/cdc-accesibilidad/SKILL.md` — **obligatoria**: nada que dependa solo del color.
  - `.opencode/skills/cdc-ux/SKILL.md` — «Una pregunta, una respuesta arriba» y «las listas se leen
    de un vistazo».
- **Lo que hay hoy**:
  - `app/src/pantallas/casas.tsx`:
    - **`Casa`** (línea 132): carga la casa, el saldo (`cliente.balances.house(id)`) y el plan de
      pagos (`cliente.members.paymentPlan(id, …)`); pinta la tarjeta de «Aún tienes que poner en el
      bote» (o la de «Estás al día») y **tres** filas: «Miembros», «Gastos» y «Reparto».
    - La fila de «Gastos» (líneas 203–205): `<Fila titulo={t("casa.gastos")} a="/gastos" />`.
    - `detalleReparto` (línea 214): el detalle de la fila «Reparto».
  - `app/src/pantallas/miembros.tsx`:
    - **`Miembros`** (línea 32) y **`FilaMiembro`** (línea 76): la fila de cada miembro, con el
      título `soyYo ? t("miembros.tu", { nombre }) : nombre` (es decir, «Ana (tú)») y el detalle
      (tesorero y baja de admin).
  - `app/src/pantallas/acceso.tsx`:
    - **`CrearCuenta`** (línea 84): el registro. El campo de ingresos (líneas 191–200) es un
      `Campo` con `value={ingresos}` (un `useState("")`: **ya sale vacío**).
    - La tarjeta del acceso es el `<main className="tarjeta-acceso">` de `VentanaAcceso`, y su CSS
      está en `.tarjeta-acceso` (`app/src/estilos/componentes.css`, línea 65):
      `padding: var(--space-6) var(--space-4); gap: var(--space-3);`.
  - `app/src/carga.ts`: `useCarga(cargar, deps)`.
  - `app/src/ui/componentes.tsx`: `Ventana`, `Fila`, `Campo`, `TarjetaImporte`, `Boton`, `BotonEnlace`.
- **El núcleo** (`core/src/types.ts`, línea 562): `Month` tiene `period`, `chargedCents` (lo
  cargado), `contributedCents`, `paidCents`, `unpaidChargesCents` (lo que falta), `refundsDue`.
  - `cliente.balances.month(houseId, period)` devuelve el `Month` (lo usa
    `app/src/pantallas/mes.tsx`, línea 52).
- **El prototipo** (D13, ya hecho):
  - **D13.7**: la fila «Este mes» con el detalle **«Falta por pagar 142,49 € de 172,49 €»** (en
    `Casa`, `Casa con saldos` y `Casa con plan de pagos`) y **«Todo pagado»** (en `Casa al día`);
    la fila «Gastos» **se borra**; el botón «Poner dinero» va **debajo de la tarjeta** y **antes**
    de la fila «Este mes»; la etiqueta «Tú» en el **detalle** de la fila de quien mira.
  - **D13.8** (punto 10): «`Registro` y `Registro con errores`: 16 entre un campo (con su ayuda o su
    error) y la etiqueta del siguiente; 4 entre la etiqueta, el campo y su ayuda; el título «Crear
    una cuenta» con 16 por encima dentro de la tarjeta». «El campo «¿Cuánto cobras al mes, más o
    menos?» de `Registro` sale **vacío** (no «0,00 €»)». «En todos los `Campo de importe`, el valor
    escrito va en `text/primary`».

## Ficheros

- `app/src/pantallas/casas.tsx` — **se toca**: `Casa` (la fila «Este mes» y quitar la fila
  «Gastos»).
- `app/src/pantallas/miembros.tsx` — **se toca**: `FilaMiembro` (la etiqueta «Tú»).
- `app/src/pantallas/acceso.tsx` — **se toca**: `CrearCuenta` (el espaciado y el campo de importe).
- `app/src/estilos/componentes.css` — **se toca**: `.tarjeta-acceso` (el espaciado del registro).
- `app/src/i18n/es.ts` — **se toca**: las claves de la fila «Este mes».
- `app/e2e/acceso-y-casas.spec.ts` — **se toca**: el recorrido que pasa por la casa y por el
  registro.

**No** se tocan: `app/src/pantallas/mes.tsx` (la pantalla del mes **no cambia**: solo se leen sus
mismos datos), `app/src/ui/*`, `app/src/i18n/ca.ts`, `app/src/i18n/en.ts`, `app/src/App.tsx`, ni
nada de `core/` o `design/`.

## Contrato

### 1 · Las claves nuevas de `app/src/i18n/es.ts`

| Clave | Texto |
|---|---|
| `casa.esteMes` | `Este mes` |
| `casa.esteMes.detalle` | `Falta por pagar {falta} de {total}` |
| `casa.esteMes.todoPagado` | `Todo pagado` |

**Solo en `es.ts`**: `ca.ts` y `en.ts` **no se tocan** (las traduce el principal por tandas;
`make app-textos` dice qué falta y **no falla** por eso).

**La clave `casa.gastos` se borra**: la fila «Gastos» de la casa es su **único** uso
(`grep -rn 'casa.gastos' app/src/` lo dice: solo `casas.tsx`). Como la fila desaparece, la clave
**sobra** y **se borra de `es.ts`, `ca.ts` y `en.ts`** (si no, `make app-textos` **falla** con
«sobra»).

**La clave `casa.reparto` se queda**: la usan `casas.tsx` (la fila «Reparto») y `porcentajes.tsx`
(el título de la sección del reparto).

### 2 · `Casa` (en `app/src/pantallas/casas.tsx`)

- **Los datos**: la carga de `Casa` **añade** el mes en curso:
  ```tsx
  const [carga, recargar] = useCarga(async () => {
    const [casa, saldo, plan, mes] = await Promise.all([
      cliente.houses.get(id),
      cliente.balances.house(id),
      cliente.members.paymentPlan(id, cuenta.person.personId),
      // El mes en curso: es lo que dice la fila «Este mes» (los mismos datos que
      // la pantalla «Este mes»).
      cliente.balances.month(id, periodOf(new Date())),
    ]);
    const mio = saldo.people.find((p) => p.userId === cuenta.person.personId);
    return { casa, debe: Math.max(0, mio?.balanceCents ?? 0), plan, mes };
  }, [cliente, id]);
  ```
  - `periodOf` se importa de `@core` (lo usan `nuevo-gasto.tsx` y `mes.tsx`).
  - El `deps` **no cambia** (`[cliente, id]`): el mes en curso **no** cambia dentro de la pantalla.
- **La fila «Este mes»**:
  - va **justo debajo de la tarjeta** (después de la tarjeta de «Aún tienes que poner» o de la de
    «Estás al día»),
  - es un `<Fila>` con:
    - `titulo={t("casa.esteMes")}`,
    - `detalle`: si `mes.unpaidChargesCents === 0`, `t("casa.esteMes.todoPagado")`; si no,
      `t("casa.esteMes.detalle", { falta: euros(mes.unpaidChargesCents), total:
      euros(mes.chargedCents) })`,
    - `a="/pagos"` (la pestaña de los pagos, que es la pantalla del mes),
  - y **con la flecha** (la `Fila` la pone sola cuando lleva `a`: `chevron ?? (a !== undefined ||
    onClick !== undefined)`).
  - **Va dentro de la misma `<ul className="lista">`** que las demás filas (es una fila más), pero
    **antes** de «Miembros».
- **La fila «Gastos» se borra** (las líneas 203–205 del fichero de hoy).
- **El botón «Poner dinero» NO sale** (no hay pantalla de aportar dinero: ver
  `tasks/UIX-notas.md`, punto 1). **No se apunta a ninguna ruta.**
- **El resto de las filas** («Miembros», «Reparto») **se queda**, en su orden.

**El orden de los hijos de la `Ventana`**, al final:

1. La tarjeta (la de «Aún tienes que poner en el bote» o la de «Estás al día»).
2. La `<ul className="lista">`, con **este mes** primero, y después «Miembros» y «Reparto».

### 3 · La etiqueta «Tú» en «Miembros» (en `app/src/pantallas/miembros.tsx`)

- `FilaMiembro` (línea 76) cambia el **detalle** de la fila de quien mira:
  ```tsx
  <Fila
    titulo={soyYo ? t("miembros.tu", { nombre }) : nombre}
    detalle={
      soyYo
        ? t("responsables.tu")                     // «Tú»
        : [miembro.isTreasurer ? t("rol.tesorero") : null, baja].filter(Boolean).join(" · ") || undefined
    }
    izquierda={<Avatar letra={nombre.trim()[0]?.toLocaleUpperCase() ?? "?"} />}
    derecha={<DistintivoRol rol={miembro.role} />}
    a={a}
  />
  ```
  - La clave **`responsables.tu`** («Tú») **ya existe** en `es.ts`: **no** se añade ninguna clave
    nueva.
  - El **título** **no** cambia: sigue diciendo «Ana (tú)» (`miembros.tu`).
  - El detalle de los **demás** miembros **no** cambia (tesorero y baja de admin).
  - El detalle de la fila de quien mira **no** lleva ya el rol de tesorero ni la baja de admin: lo
    lleva **«Tú»**.
- **«Responsables y reparto»** (`app/src/pantallas/responsables.tsx`) **no cambia**: ya lleva la
  etiqueta «Tú» en `FilaPersona` (`estado={miembro.userId === yo ? t("responsables.tu") :
  undefined}`).

### 4 · El registro (en `app/src/pantallas/acceso.tsx` y `app/src/estilos/componentes.css`)

- **El campo de lo que cobras, vacío**: el `useState("")` de `ingresos` **ya** lo deja vacío. Lo
  que hay que cambiar es que **es un campo de importe** (para que su valor vaya en el color del
  texto principal):
  ```tsx
  <Campo
    etiqueta={t("registro.ingresos")}
    ayuda={t("registro.ingresos.ayuda")}
    inputMode="decimal"
    importe
    value={ingresos}
    onChange={(e) => setIngresos(e.target.value)}
    error={ver(errores.ingresos)}
  />
  ```
  - La prop `importe` la deja **UIX.1** en `Campo`.
  - **El campo sale vacío** (no «0,00 €»): el `value` es `ingresos`, que empieza vacío. **No**
    hay que cambiar nada más: **se comprueba**.
  - **Ojo**: `centimos` (línea 101) sigue calculándose con `ingresos` vacío → `0`, y el error de
    «si trabajas, indica cuánto cobras al mes (más o menos)» **sigue** saliendo si se marca
    «Trabajo» y no se escribe nada. **No cambia**.
- **El espaciado** (D13.8, punto 10): 16 entre un campo (con su ayuda o su error) y la etiqueta del
  siguiente; 4 entre la etiqueta, el campo y su ayuda; el título con 16 por encima.
  - El `Campo` **ya** tiene `gap: var(--space-1)` (4 px) entre la etiqueta, el campo y su ayuda
    (`.campo`, `app/src/estilos/componentes.css`, línea 199): **se queda**.
  - La separación de **16** entre un campo y el siguiente: hoy la tarjeta del acceso tiene
    `gap: var(--space-3)` (12 px). **Pasa a `var(--space-4)`** (16 px):
    ```css
    .tarjeta-acceso {
      background: var(--bg-surface);
      border: 1px solid var(--border-subtle);
      border-radius: var(--radius-lg);
      padding: var(--space-6) var(--space-4);
      display: flex;
      flex-direction: column;
      gap: var(--space-4);          /* ← era var(--space-3) */
    }
    ```
    - Ojo: la tarjeta del acceso la usan **también** «Entrar» y «Guarda tu archivo» (las tres
      pantallas de `VentanaAcceso`): el cambio de espaciolo les afecta **a las tres** (y está
      bien: es el mismo componente).
  - El título «Crear una cuenta» con **16 por encima** dentro de la tarjeta: el `<h1>` del registro
    (`app/src/pantallas/acceso.tsx`, línea 143) tiene `style={{ textAlign: "center" }}`. La
    separación de 16 entre el título y el primer campo la da el `gap` de la tarjeta (16 px): **con
    eso basta**. **No** hay que añadir un `margin-top` al `<h1>`.
  - **Ojo**: `VentanaAcceso` mete un `<form style={{ display: "contents" }}>` (líneas 148 y 192),
    así que los campos del registro **son** los hijos directos de la tarjeta (el `display:
    contents` no crea una caja): el `gap` de la tarjeta **sí** separa los campos. **Esto es
    importante**: si el `<form>` creara una caja, el `gap` no se aplicaría entre los campos.
  - **El `padding-bottom` de la tarjeta**: D13.8 dice 16 arriba, 16 a los lados y 8 abajo (por el
    botón que no cabe). La app **no** tiene el problema de que el botón no quepa (la tarjeta no
    tiene alto fijo: **crece**). **El `padding` de la tarjeta se queda** como está
    (`var(--space-6) var(--space-4)`).

### 5 · El e2e (`app/e2e/acceso-y-casas.spec.ts`)

- El test **`acceso, casas, miembros y tu cuenta`** (su nombre literal **se mantiene**):
  - Después de crear la casa (línea 21–23), la pantalla de la casa **se comprueba**:
    - la fila **«Este mes»** **sale**: `await expect(page.getByText(t["casa.esteMes"], { exact:
      true })).toBeVisible()`,
    - la fila **«Gastos»** **no sale**: `await expect(page.getByText(t["casa.gastos"], { exact:
      true })).toHaveCount(0)`,
    - el detalle de «Este mes» **es uno de los dos**: `await expect(page.getByText(t["casa.esteMes.detalle"], { exact: false })).toBeVisible()`
      **o** `await expect(page.getByText(t["casa.esteMes.todoPagado"])).toBeVisible()`,
    - `revisar(page, "La casa")` **se queda**.
  - **El registro** (en `crearCuenta`, que está en `app/e2e/ayudas.ts`): el campo de ingresos
    **solo sale** si se marca «Trabajo» (el `Interruptor` de `t("registro.trabajas")`). **Se
    añade** a `app/e2e/ayudas.ts`, en `crearCuenta`, **después** de rellenar la contraseña y
    **antes** de `revisar(page, "Crear una cuenta")`:
    ```ts
    // El campo de lo que cobras sale vacío (no «0,00 €»).
    await page.getByRole("switch", { name: t["registro.trabajas"] }).click();
    await expect(page.getByLabel(t["registro.ingresos"])).toHaveValue("");
    await page.getByRole("switch", { name: t["registro.trabajas"] }).click();
    ```
    - **Ojo**: el `Interruptor` del registro es un `<input type="checkbox" role="switch">` (el
      componente `Interruptor` de `app/src/ui/componentes.tsx`): se busca con
      `getByRole("switch", { name: t["registro.trabajas"] })`.
    - El `getByLabel(t["registro.ingresos"])` es el `<input>` del `Campo` (que tiene su `<label>`).
    - Al desmarcarlo otra vez, el campo de ingresos **desaparece** (está dentro de `{trabaja && …}`),
      así que la cuenta se crea igual (como antes).
  - **Ojo**: `crearCuenta` la usan **todos** los e2e: el cambio **no** rompe ninguno (el interruptor
    se vuelve a desmarcar).

## Requisitos

1. La pantalla de la casa **no** tiene la fila «Gastos».
2. La pantalla de la casa **tiene** la fila «Este mes», **debajo de la tarjeta** y **antes** de
   «Miembros», con su flecha (lleva a `/pagos`).
3. El detalle de «Este mes» es `casa.esteMes.detalle` (con los importes de `euros()`) cuando hay
   algo por pagar, y `casa.esteMes.todoPagado` cuando no.
4. La fila «Este mes» se pinta **también** cuando la casa está «al día» (con «Todo pagado»).
5. **No hay** botón «Poner dinero» en la casa (no hay pantalla de aportar dinero).
6. Las filas «Miembros» y «Reparto» **se quedan**, en su orden.
7. La fila de quien mira en «Miembros» lleva **«Tú»** en el **detalle** (la clave
   `responsables.tu`), y el detalle de los demás **no cambia**.
8. «Responsables y reparto» **no cambia** (ya lleva «Tú»).
9. El campo de lo que cobras del registro **sale vacío** (con el interruptor de «Trabajo»
   encendido) y es un **campo de importe** (la prop `importe`).
10. La tarjeta del acceso tiene `gap: var(--space-4)` (16 entre campos) y el `Campo` sigue con 4 px
    entre la etiqueta, el campo y su ayuda.
11. Las **tres** claves nuevas están **solo** en `es.ts`, con los textos exactos de la tabla.
12. La clave `casa.gastos` **se borra** de `es.ts`, de `ca.ts` y de `en.ts` (su único uso era la fila
    que desaparece) y `make app-textos` **no falla** (no dice que sobra ninguna clave).
13. `make app-textos` **no falla** (no dice que sobra ninguna clave).
14. `make app-e2e E2E=acceso-y-casas` **pasa** (con axe, 0 fallos), y **los demás e2e siguen
    pasando** (el `crearCuenta` de `ayudas.ts` cambia: el interruptor se enciende y se apaga).
15. Los comentarios del código están en **castellano** y explican el porqué.

## Verificación

`make check && make app-check && make app-test && make app-textos && make app-e2e E2E=acceso-y-casas`.

- `make check` sale con **0**.
- `make app-check` sale con **0**.
- `make app-test` sale con **0** fallos.
- `make app-textos` **no falla** y dice que faltan las **tres** claves nuevas en `ca` y en `en`.
- `make app-e2e E2E=acceso-y-casas` **pasa**: el test con su nombre literal `acceso, casas, miembros
  y tu cuenta`.
- `make app-e2e` (los **tres** e2e) **pasa**: el cambio de `crearCuenta` **no** rompe los demás
  recorridos.

**A mano** (con `make app-dev`): la pantalla de la casa tiene la tarjeta, debajo la fila «Este mes»
(con su detalle y su flecha), y después «Miembros» y «Reparto» (ya **no** «Gastos»). En «Miembros»,
la fila de Ana dice «Ana (tú)» y debajo «Tú». En el registro, con «Trabajo» encendido, el campo
de los ingresos **sale vacío**.

## Fuera de alcance

- **La pantalla de «Poner dinero»** (aportar dinero al bote): es de **UI3**. El botón **no** sale.
- **La fila «Saldos»** y la **«Reservas del bote»** de la casa (las del prototipo `Casa con
  saldos`): son de **UI3** (los saldos y la cuota).
- **La etiqueta «Tú»** en «Saldos» y «Ha sobrado»: son de **UI3** (esas pantallas no existen).
- **El campo de importe** en los **otros** formularios (el de «Nuevo gasto», el de «Editar
  gasto»…): **solo** se cambia el del registro en esta subtarea; los demás son de **UIX.6** (los
  tokens) o se quedan como están.
- **El texto de los botones**: es de **UIX.4**.
- **Los tokens de texto** y las escalas: son de **UIX.6**.

## Informe

Los ficheros tocados, la fila «Este mes» (con sus dos detalles), la etiqueta «Tú», el espaciado
del registro, el cambio en `app/e2e/ayudas.ts`, y la salida de `make check`, `make app-check`,
`make app-test`, `make app-textos`, `make app-e2e E2E=acceso-y-casas` y `make app-e2e`.

## Revisión (MiniMax‑M3)

- [ ] La casa **no** tiene la fila «Gastos» y **sí** tiene la fila «Este mes», **debajo de la
      tarjeta** y antes de «Miembros», **con su flecha**.
- [ ] El detalle de «Este mes» es el de `casa.esteMes.detalle` o `casa.esteMes.todoPagado`
      (según lo que falte), con los importes de `euros()`.
- [ ] La fila «Este mes» sale **también** con la casa «al día» (con «Todo pagado»).
- [ ] **No hay** ningún botón «Poner dinero» en la casa.
- [ ] Las filas «Miembros» y «Reparto» **siguen** en su sitio.
- [ ] La fila de quien mira en «Miembros» lleva **«Tú»** en el detalle, y los demás detalles **no**
      han cambiado.
- [ ] El campo de ingresos del registro **sale vacío** y es un campo de importe.
- [ ] La tarjeta del acceso tiene `gap: var(--space-4)` y el `Campo` sigue con 4 px.
- [ ] Las **tres** claves nuevas están **solo** en `es.ts`, con los textos exactos; `ca.ts` y `en.ts`
      **no se han tocado**.
- [ ] `make check`, `make app-check`, `make app-test`, `make app-textos` y los e2e pasan.

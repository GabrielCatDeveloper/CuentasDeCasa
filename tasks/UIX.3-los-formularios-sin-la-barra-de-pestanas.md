---
id: UIX.3
titulo: Los formularios sin la barra de pestañas: sus acciones quedan abajo del todo
estado: pendiente
quien: flash
padre: UIX
depende: UIX.1
intentos: 0
reintentos: 3
criterio: make check && make app-check && make app-textos && grep -qF 'ventana--formulario' app/src/ui/componentes.tsx && grep -qF 'ventana--formulario .pestanas' app/src/estilos/componentes.css && grep -qF 'no hay barra de pestañas' app/src/ui/componentes.tsx && grep -q 'se crea un gasto fijo' app/e2e/gastos.spec.ts && grep -q 'los porcentajes de la casa y el cada uno ve solo lo suyo' app/e2e/porcentajes.spec.ts
---

# Los formularios sin la barra de pestañas

## Objetivo

Una pantalla de **formulario** es una tarea: se acaba o se cancela. Hoy la `VentanaFormulario` de
`app/src/ui/componentes.tsx` pinta **la barra de pestañas** de abajo (la misma que las pantallas de
la casa), y sus botones («Cancelar» y el primario) quedan **encima** de ella, en una barra fija.

La pasada de UX del prototipo (D13, punto 4) lo cambia: **`Ventana · Formulario` deja de enseñar
la barra de pestañas**; la barra de acciones (Cancelar + el primario) **baja hasta el borde
inferior**, con el margen de abajo de la ventana. La flecha de volver de arriba **se queda**.

En la app, esto significa:

1. **`VentanaFormulario` no pinta `<Pestanas />`**.
2. La barra de acciones (`.acciones`) queda **fija al pie**, con su margen de abajo (el
   `padding-bottom` de la ventana), **sin** la altura de la barra de pestañas.
3. El contenido del formulario **reserva el sitio** de la barra de acciones: nada queda tapado
   debajo.

## Contexto

- **Skills que hay que leer antes de tocar nada**:
  - `.opencode/skills/cdc-frontend/SKILL.md` — los formularios: `VentanaFormulario`, el botón
    deshabilitado mientras se envía.
  - `.opencode/skills/cdc-accesibilidad/SKILL.md` — **obligatoria**: foco visible, 44 px.
  - `.opencode/skills/cdc-ux/SKILL.md` — «Se llega a todo», «se lee todo hasta el final»: nada
    fijo puede tapar el final del contenido.
- **Lo que hay hoy**:
  - `app/src/ui/componentes.tsx`:
    - **`VentanaFormulario`** (línea 264): pinta
      ```tsx
      <div className="ventana ventana--formulario">
        <Saltar />
        <BarraConVolver titulo={titulo} atras={atras} />
        <form id={id} className="ventana__contenido" …>{children}</form>
        <div className="acciones">
          <Boton tipo="secundario" onClick={() => volver(atras)}>{t("comun.cancelar")}</Boton>
          <Boton type="submit" form={id} disabled={ocupado} aria-busy={ocupado}>
            {guardar ?? t("comun.guardar")}
          </Boton>
        </div>
        <Pestanas />   ← lo que sale
      </div>
      ```
    - **`Pestanas`** (línea 211): la barra de cuatro pestañas.
    - **`Ventana`** (línea 238): la ventana normal (barra + contenido + pestañas). **No cambia**.
    - **`VentanaLectura`** (línea 409): la de los textos legales (barra + contenido, **sin**
      pestañas desde ya). **No cambia**.
  - `app/src/estilos/componentes.css`:
    - `.ventana__contenido` (línea 43): `padding-bottom: calc(var(--alto-pestanas) + var(--space-4)
      + env(safe-area-inset-bottom));` — el espacio que reservan las pestañas.
    - `.ventana--formulario .ventana__contenido` (línea 52): `padding-bottom: calc(
      --alto-pestanas + 72px + --space-4 + env(safe-area-inset-bottom));` — pestañas + barra de
      acciones.
    - `.acciones` (línea 140): `position: fixed; bottom: calc(var(--alto-pestanas) +
      env(safe-area-inset-bottom)); height: 72px;` — la barra de acciones, **encima** de las
      pestañas.
    - `.pestanas` (línea 109): `position: fixed; bottom: 0; height: calc(var(--alto-pestanas) +
      env(safe-area-inset-bottom));`.
- **El prototipo** (D13.2, ya hecho): «`Ventana · Formulario` deja de enseñar la barra de pestañas
  de abajo; la barra de acciones (Cancelar + el primario) baja hasta el borde inferior, con el
  margen de abajo de la ventana. La flecha de volver de arriba se queda.»
- **Lo que decide la épica** (`tasks/UIX-la-app-con-la-pasada-de-ux.md`, punto 3).

## Ficheros

- `app/src/ui/componentes.tsx` — **se toca**: `VentanaFormulario` (quita el `<Pestanas />`).
- `app/src/estilos/componentes.css` — **se toca**: `.ventana--formulario .ventana__contenido`,
  `.acciones` (su `bottom` y su `height`) y `.pestanas` (que **no** se pinta en un formulario: la
  regla se conserva para las demás pantallas).

**No** se tocan: `app/src/pantallas/*` (los formularios ya usan `VentanaFormulario`: **ninguna
pantalla cambia**), `app/src/i18n/*`, `app/src/App.tsx`, `app/e2e/*`, ni nada de `core/` o
`design/`.

## Contrato

### `VentanaFormulario` (en `app/src/ui/componentes.tsx`)

- **Quita** el `<Pestanas />` del final del `<div className="ventana ventana--formulario">`.
- **Todo lo demás** se queda igual: el `<Saltar />`, la `BarraConVolver` (con la flecha de
  volver), el `<form>` con sus hijos, la barra `.acciones` con «Cancelar» y el primario, y la
  prop `guardar` (que **UIX.4** va a cambiar en algunas pantallas).
- **Un comentario** explica **por qué** (en castellano): la barra de pestañas es de las pantallas
  de la casa; un formulario es una tarea, y con las pestañas encima los botones quedan encimados.

### El CSS (en `app/src/estilos/componentes.css`)

1. **El contenido del formulario reserva el sitio de la barra de acciones** (y **solo** de ella):
   ```css
   .ventana--formulario .ventana__contenido {
     padding-bottom: calc(72px + var(--space-4) + env(safe-area-inset-bottom));
   }
   ```
   (Los `72px` son los de la barra de acciones: **es el mismo número** que el `height` de
   `.acciones`; se puede dejar como está o sacarlo a una variable `--alto-acciones: 72px` en
   `tokens.css`. **Ojo**: si lo sacas a `tokens.css`, ese token **no** es un tamaño de letra: no
   lo cambia el test de `font-size` de **UIX.6**.)

2. **La barra de acciones baja hasta el borde inferior**:
   ```css
   .acciones {
     position: fixed;
     left: 50%;
     transform: translateX(-50%);
     bottom: 0;                      /* ← ya no va encima de las pestañas */
     width: 100%;
     max-width: 480px;
     z-index: 3;
     min-height: 72px;               /* ← min-height, no height: el texto no se corta */
     padding: var(--space-3) var(--space-4) calc(var(--space-4) + env(safe-area-inset-bottom));
     display: grid;
     grid-template-columns: 1fr 1fr;
     gap: var(--space-2);
     background: var(--bg-surface);
     border-top: 1px solid var(--border-subtle);
   }
   ```
   - El `bottom: 0` **no** lleva `--alto-pestanas`: en un formulario **no hay pestañas**.
   - El `min-height` (en vez de `height`) es para que el contenido **no** se corte si la letra
     crece (esto lo pide **UIX.6**, pero **esta** subtarea ya lo deja bien).
   - El `padding-bottom` con `env(safe-area-inset-bottom)` es para que la barra no quede **bajo**
     el gesto del móvil.

3. **Las pestañas** (`.pestanas`) **no cambian**: siguen fijas abajo en las pantallas que las
   pintan (`Ventana`). Lo que cambia es que **el formulario ya no las pinta**.

4. **La barra de acciones** se pinta **solo** en los formularios: hoy el `bottom` la ponía sobre
   las pestañas; con este cambio, si alguna pantalla pintara las dos, se solaparían. Como el
   `VentanaFormulario` **deja** de pintar las pestañas, **no hay solape**.

**Ojo**: `.boton-flotante` (el «+» de la esquina, en `Ventana`) tiene
`bottom: calc(var(--alto-pestanas) + var(--space-4) + env(safe-area-inset-bottom))`. Como el
formulario **no** pinta pestañas, el botón flotante (que **no** se pinta en un formulario: solo
lo pintan `Gastos` y `MisCasas`, que usan `Ventana`) **no** se ve afectado.

## Requisitos

1. `VentanaFormulario` **no** pinta `<Pestanas />` (no hay `<nav class="pestanas">` en un
   formulario).
2. La **barra de volver** de arriba **se queda** (con su `aria-label` `t("comun.volver")`).
3. La barra de acciones (`.acciones`) queda **fija al pie** (`bottom: 0`, sin `--alto-pestanas`).
4. La barra de acciones usa **`min-height`**, no `height` (con 72 px).
5. El contenido del formulario **reserva** el sitio de la barra de acciones
   (`padding-bottom` con los 72 px de la barra) y **no** el de las pestañas.
6. `Ventana` (las pantallas normales) **siguen pintando** las pestañas: el cambio **no** las
   afecta.
7. `VentanaLectura` **no cambia**.
8. **Ningún texto nuevo**: ni en `es.ts` ni en `ca.ts` ni en `en.ts`.
9. Ninguna pantalla cambia: **ningún** `app/src/pantallas/*` se toca.
10. Los e2e que ya pasan por un formulario **siguen pasando**: el botón de enviar se sigue
    buscando por su texto y se **sigue** pudiendo pulsar (la barra de acciones **no** tapa el
    contenido: el `padding-bottom` lo reserva).
11. `make app-e2e E2E=gastos` y `make app-e2e E2E=porcentajes` **pasan** (con axe, 0 fallos).
12. Los comentarios del código están en **castellano** y explican el porqué.

## Verificación

`make check && make app-check && make app-textos && make app-e2e E2E=gastos && make app-e2e E2E=porcentajes`.

- `make check` sale con **0**.
- `make app-check` sale con **0**.
- `make app-textos` **no falla**.
- `make app-e2e E2E=gastos` **pasa**: el test con su nombre literal `se crea un gasto fijo` (que
  rellena un formulario y **pulsa** «Guardar»: comprueba que el botón se puede pulsar).
- `make app-e2e E2E=porcentajes` **pasa**: el test con su nombre literal `los porcentajes de la
  casa y el cada uno ve solo lo suyo` (también es un formulario).

**A mano** (con `make app-dev`): en un formulario (por ejemplo «Nuevo gasto»), **no** hay barra de
pestañas abajo, los botones «Cancelar» y el primario están **al pie de la pantalla**, y el
contenido se puede leer **hasta el final** (nada queda tapado debajo de los botones).

## Fuera de alcance

- **El texto de los botones** que dicen lo que hacen: es de **UIX.4**.
- **El velo de los diálogos**: lo deja **UIX.1** (el token y el `::backdrop`); el botón
  «Entendido» de los avisos es de **UIX.4**.
- **Los diálogos con alto máximo y desplazamiento por dentro**: es de **UIX.9**.
- **La red de seguridad** (el `LimiteDeError`) y la espera de 15 s: es de **UIX.8**.
- **Los tokens de texto** y las escalas: son de **UIX.6**.

## Informe

Los ficheros tocados, el CSS antes y después de `.acciones` y de
`.ventana--formulario .ventana__contenido`, y la salida de `make check`, `make app-check`,
`make app-textos`, `make app-e2e E2E=gastos` y `make app-e2e E2E=porcentajes`.

## Revisión (MiniMax‑M3)

- [ ] `VentanaFormulario` **no** pinta pestañas (se comprueba en el e2e: el `nav` de las pestañas
      **no** existe en un formulario).
- [ ] La barra de volver de arriba **se queda**.
- [ ] `.acciones` está **al pie** (`bottom: 0`, sin `--alto-pestanas`) y con **`min-height`** (no
      `height`).
- [ ] El contenido del formulario **reserva** los 72 px de la barra de acciones y **no** reserva
      las pestañas.
- [ ] `Ventana` y `VentanaLectura` **no han cambiado**.
- [ ] Ninguna pantalla ha cambiado.
- [ ] **Ningún texto nuevo** en `es.ts`, `ca.ts` ni `en.ts`.
- [ ] `make check`, `make app-check` y los dos e2e pasan.

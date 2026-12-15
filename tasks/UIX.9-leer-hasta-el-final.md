---
id: UIX.9
titulo: Leer hasta el final: los diálogos con alto máximo y desplazamiento por dentro, con sus botones siempre a la vista
estado: pendiente
quien: flash
padre: UIX
depende: UIX.1 UIX.6
intentos: 0
reintentos: 3
criterio: make check && make app-check && make app-textos && grep -qF 'dialogo__contenido' app/src/ui/componentes.tsx && grep -qF 'dialogo__contenido' app/src/estilos/componentes.css && grep -qF 'max-height' app/src/estilos/componentes.css && grep -qF 'overflow-y: auto' app/src/estilos/componentes.css && grep -qF 'padding-bottom' app/src/estilos/componentes.css && grep -q 'se marca un cargo como pagado' app/e2e/mes.spec.ts
---

# Leer hasta el final: los diálogos con alto máximo

## Objetivo

Que **todo se pueda leer hasta el final**:

- Las **pantallas** se desplazan cuando no caben (ya lo hacen: `.ventana` tiene
  `min-height: 100dvh` y el documento se desplaza).
- El **pie fijo** (los botones del formulario) y la **barra de pestañas** **reservan su sitio**:
  nunca tapan el final del contenido (ya lo hacen con el `padding-bottom` de
  `.ventana__contenido`).
- **Los diálogos**, que hoy **no**: `.dialogo` **no** tiene alto máximo, así que con mucho texto
  **se sale de la pantalla** (y sus botones, que están al final, **se van fuera de la vista**).

Lo que se hace: el diálogo tiene un **alto máximo**, su contenido **se desplaza por dentro** y sus
**botones están siempre a la vista**.

## Contexto

- **Skills que hay que leer antes de tocar nada**:
  - `.opencode/skills/cdc-ux/SKILL.md` — «Se lee todo hasta el final»: «con desplazamiento. Nada
    fijo (pie, barra o cabecera) tapa el final del contenido».
  - `.opencode/skills/cdc-accesibilidad/SKILL.md` — **obligatoria**: el contenido desplazable
    dentro de un diálogo **tiene que poder到达se con el teclado** (el `dialog` nativo ya atrapa el
    foco: el `Tab` recorre sus hijos, y el que se puede desplazar es uno más).
  - `.opencode/skills/cdc-frontend/SKILL.md` — el `Dialogo` es un componente del prototipo.
- **Lo que hay hoy**:
  - `app/src/ui/componentes.tsx`, **`Dialogo`** (línea 371):
    ```tsx
    export function Dialogo(
      { abierto, titulo, children, confirmar, peligro = false, onConfirmar, onCancelar }: {
        abierto: boolean;
        titulo: string;
        children: ReactNode;
        confirmar: string;
        peligro?: boolean;
        onConfirmar: () => void;
        onCancelar: () => void;
      },
    ) {
      const id = useId();
      const { t } = useT();
      return (
        <dialog
          className="dialogo"
          aria-labelledby={id}
          ref={(d) => {
            if (!d) return;
            if (abierto && !d.open) d.showModal();
            if (!abierto && d.open) d.close();
          }}
          onCancel={(e) => {
            e.preventDefault();
            onCancelar();
          }}
        >
          <h2 id={id} className="t-titulo-seccion">{titulo}</h2>
          {children}
          <div className="dialogo__botones">
            <Boton tipo="secundario" onClick={onCancelar}>{t("comun.cancelar")}</Boton>
            <Boton tipo={peligro ? "peligro" : "primario"} onClick={onConfirmar}>{confirmar}</Boton>
          </div>
        </dialog>
      );
    }
    ```
    - **El `<dialog>` nativo**: `showModal()` (modal: el fondo no recibe el clic), `close()`, y
      `onCancel` (Escape).
    - Los **hijos** del `<dialog>` son: el `<h2>`, el contenido (`children`) y `.dialogo__botones`.
      **No hay ningún envoltorio** del contenido.
  - `app/src/estilos/componentes.css`:
    - `.dialogo` (línea 329):
      ```css
      .dialogo {
        border: 0; border-radius: var(--radius-lg); padding: var(--space-6) var(--space-4) var(--space-4);
        background: var(--bg-surface); color: var(--text-primary);
        width: min(358px, calc(100% - 32px));
      }
      ```
      (sin alto máximo, sin `display: flex`: los hijos se apilan en bloque).
    - `.dialogo::backdrop` (línea 334): el velo (lo cambia **UIX.1** a `var(--overlay-scrim)`).
    - `.dialogo h2 { margin: 0 0 var(--space-2); }` (línea 335).
    - `.dialogo p { margin: 0 0 var(--space-4); color: var(--text-secondary); }` (línea 336).
    - `.dialogo__botones { display: grid; grid-template-columns: 1fr 1fr; gap: var(--space-2); }`
      (línea 337).
  - **Los diálogos de la app** (los que hay): `pago.tsx` («Aplazar el pago» y «Eliminar el
    pago»), `gasto.tsx` («Dejar el gasto»), `responsables.tsx` («Rechazar el gasto»), `miembros.tsx`
    («Quitar de la casa») y `cuenta.tsx` («Borrar todo de este dispositivo»).
- **La decisión de la épica** (`tasks/UIX-la-app-con-la-pasada-de-ux.md`, punto 9: «Los diálogos
  tienen un alto máximo con desplazamiento por dentro, y sus botones siempre a la vista») y de
  `tasks/UIX-notas.md`, punto 8.

## Ficheros

- `app/src/ui/componentes.tsx` — **se toca**: **solo** el `Dialogo`, que envuelve sus hijos en un
  `<div className="dialogo__contenido">`. **Nada más** de este fichero cambia.
- `app/src/estilos/componentes.css` — **se toca**: el diálogo (alto máximo, `display: flex`, el
  envoltorio con desplazamiento y los botones que no se desplazan).

**No** se tocan: `app/src/pantallas/*`, `app/src/i18n/*`, `app/src/App.tsx`, `app/src/rutas.tsx`,
`app/e2e/*` (salvo para **arreglar** un recorrido si el cambio lo rompe, diciéndolo en el informe),
ni nada de `core/` o `design/`.

## Contrato

### El `Dialogo` (en `app/src/ui/componentes.tsx`)

- **Los hijos** del `<dialog>` pasan a ser **tres**, en este orden:
  1. el `<h2 id={id} className="t-titulo-seccion">` (el título),
  2. un **`<div className="dialogo__contenido">`** que envuelve a `{children}`,
  3. el `<div className="dialogo__botones">` (los botones).
- **Nada más** del `Dialogo` cambia: el `ref` con `showModal()`/`close()`, el `onCancel` (Escape),
  los dos botones, la prop `peligro` y el `aria-labelledby`.

```tsx
        <dialog
          className="dialogo"
          aria-labelledby={id}
          ref={(d) => {
            if (!d) return;
            if (abierto && !d.open) d.showModal();
            if (!abierto && d.open) d.close();
          }}
          onCancel={(e) => {
            e.preventDefault();
            onCancelar();
          }}
        >
          <h2 id={id} className="t-titulo-seccion">{titulo}</h2>
          {/* El contenido va en su propia caja: es lo único que se desplaza
              cuando el texto es mucho, para que los botones sigan a la vista. */}
          <div className="dialogo__contenido">{children}</div>
          <div className="dialogo__botones">
            <Boton tipo="secundario" onClick={onCancelar}>{t("comun.cancelar")}</Boton>
            <Boton tipo={peligro ? "peligro" : "primario"} onClick={onConfirmar}>{confirmar}</Boton>
          </div>
        </dialog>
```

### El CSS (en `app/src/estilos/componentes.css`)

- **`.dialogo`**: pasa a ser una **columna flexible** con **alto máximo**:
  ```css
  .dialogo {
    border: 0; border-radius: var(--radius-lg); padding: var(--space-6) var(--space-4) var(--space-4);
    background: var(--bg-surface); color: var(--text-primary);
    width: min(358px, calc(100% - 32px));
    /* El diálogo no crece sin límite: si el texto es mucho, se desplaza dentro. */
    max-height: min(85dvh, 640px);
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }
  ```
  - `max-height: min(85dvh, 640px)`: el **85 %** del alto de la ventana (con `dvh`, que es el alto
    visible en los móviles) y **nunca más de 640 px**.
  - `display: flex; flex-direction: column`: para que el contenido pueda encogerse y el
    desplazamiento quede en **él** y no en el diálogo.
  - `overflow: hidden`: el diálogo **no** se desplaza (es su contenido el que se desplaza).
- **`.dialogo h2`**: `flex: none;` (el título **no** se desplaza).
- **`.dialogo__contenido`** (nuevo): lo único que se desplaza:
  ```css
  .dialogo__contenido {
    min-height: 0;
    overflow-y: auto;
    /* El texto del diálogo respira: el margen de abajo lo pone el último hijo. */
  }
  ```
  - `min-height: 0` es **imprescindible**: en una columna flexible, un hijo con `min-height:
    auto` **no** se encoge, y el diálogo **crecería** en vez de desplazar su contenido.
- **`.dialogo__botones`**: `flex: none;` (los botones **no** se desplazan: **siempre a la vista**).
  ```css
  .dialogo__botones {
    display: grid; grid-template-columns: 1fr 1fr; gap: var(--space-2);
    flex: none;
  }
  ```
- **`.dialogo p`** (el texto del diálogo): el `margin: 0 0 var(--space-4)` **se queda**; pero el
  **último** `<p>` del contenido ya no deja un margen de 16 px al final (con el contenido
  desplazable, ese margen **no** molesta, pero se puede dejar). **No hay que tocarlo**.

**Lo que NO cambia**:
- `.dialogo::backdrop` (lo cambia **UIX.1**).
- `.ventana__contenido` y su `padding-bottom` (el pie y las pestañas **ya** reservan su sitio).
- `.acciones` (la barra de acciones del formulario): lo cambia **UIX.3**.

### La comprobación (en el e2e que ya hay)

- **No hay que tocar ningún e2e**: el `Dialogo` sigue pintando lo mismo (el título, el contenido y
  los botones); lo único que cambia es **dónde** va el contenido (dentro de un `<div>`).
- **Ojo**: el e2e de «Rechazar el gasto» (`app/e2e/gastos.spec.ts`, línea 223) busca el mensaje con
  `page.getByText(t["responsables.rechazar.mensaje"])` y el e2e del mes busca los mensajes de los
  diálogos (`dialogoAplazar.getByText(...)`). **Esos `getByText` siguen funcionando**: el texto
  sigue en la pantalla, solo que **dentro** de otro `<div>`.

## Requisitos

1. El `Dialogo` envuelve sus hijos en un `<div className="dialogo__contenido">`, **entre** el `<h2>`
   y `.dialogo__botones`.
2. **Nada más** del `Dialogo` cambia (el `showModal()`, el `close()`, el `onCancel` de Escape, los
   dos botones, el `aria-labelledby`).
3. `.dialogo` tiene **alto máximo** (`max-height: min(85dvh, 640px)`), `display: flex` y
   `flex-direction: column`, y `overflow: hidden`.
4. `.dialogo__contenido` tiene `min-height: 0` y `overflow-y: auto`: es lo **único** que se
   desplaza.
5. El `<h2>` del diálogo y `.dialogo__botones` tienen `flex: none`: **no** se desplazan y los
   botones **siempre están a la vista**.
6. El pie fijo (`.acciones`) y la barra de pestañas (`.pestanas`) **siguen reservando su sitio**
   (el `padding-bottom` de `.ventana__contenido` **no cambia**).
7. Los diálogos **siguen** cerrándose con su botón de «Cancelar» y con **Escape**.
8. **Ningún texto nuevo**: ni en `es.ts` ni en `ca.ts` ni en `en.ts`.
9. Ninguna pantalla cambia: **ningún** `app/src/pantallas/*` se toca.
10. `make app-e2e` (los **cuatro** recorridos que hay) **pasa**: los diálogos se abren, se leen y
    se cierran **igual** que antes.
11. Los comentarios del código están en **castellano** y explican el porqué.

## Verificación

`make check && make app-check && make app-textos && make app-e2e`.

- `make check` sale con **0**.
- `make app-check` sale con **0**.
- `make app-textos` **no falla** (no hay claves nuevas).
- `make app-e2e` **pasa**: los **cuatro** recorridos (con axe, 0 fallos). En particular, el de los
  gastos (`se eligen los responsables de un gasto`, que abre el diálogo de «Rechazar el gasto») y el
  del mes (`se marca un cargo como pagado`, que abre los diálogos de «Aplazar el pago» y «Eliminar
  el pago»).

**A mano** (con `make app-dev`): se abre el diálogo de «Aplazar el pago» en un móvil pequeño (o
con la ventana estrecha): el diálogo **no** se sale de la pantalla; si el texto es mucho, **el texto
se desplaza dentro** y **los dos botones se ven** abajo.

## Fuera de alcance

- **La red de seguridad** (el `LimiteDeError`) y la espera de 15 s: son de **UIX.8**.
- **El e2e de estrés visual** (que es el que comprueba que nada se sale con la letra al 200 %): es
  de **UIX.7**.
- **El e2e de alcance**: es de **UIX.10**.
- **La barra de pestañas y el pie fijo**: **ya** reservan su sitio; **no cambian**.
- **Los diálogos con «Entendido»**: son de **UIX.4** (y no hay ninguno en la app).

## Informe

Los ficheros tocados, el `Dialogo` (antes y después), el CSS del diálogo, y la salida de
`make check`, `make app-check`, `make app-textos` y `make app-e2e`.

## Revisión (MiniMax‑M3)

- [ ] El `Dialogo` envuelve su contenido en `<div className="dialogo__contenido">`.
- [ ] El `Dialogo` **sigue** cerrándose con **Escape** y con su botón de «Cancelar».
- [ ] `.dialogo` tiene **alto máximo**, `display: flex` y `overflow: hidden`.
- [ ] `.dialogo__contenido` tiene **`min-height: 0`** y `overflow-y: auto` (el `min-height: 0` es lo
      que hace que el diálogo **no** crezca).
- [ ] Los botones (`.dialogo__botones`) y el título tienen `flex: none`: **no** se desplazan.
- [ ] El `padding-bottom` de `.ventana__contenido` **no ha cambiado** (el pie y las pestañas
      reservan su sitio).
- [ ] **Ningún texto nuevo** en `es.ts`, `ca.ts` ni `en.ts`; ninguna pantalla ha cambiado.
- [ ] `make check`, `make app-check`, `make app-textos` y `make app-e2e` pasan.

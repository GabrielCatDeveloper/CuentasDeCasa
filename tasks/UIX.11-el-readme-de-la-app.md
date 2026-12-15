---
id: UIX.11
titulo: El README de la app al día: las escalas de texto, el test de estrés y el de alcance
estado: pendiente
quien: flash
padre: UIX
depende: UIX.6 UIX.7 UIX.8 UIX.9 UIX.10
intentos: 0
reintentos: 3
criterio: make check && make app-check && grep -qF 'Las escalas de texto' app/README.md && grep -qF 'estres-visual.spec.ts' app/README.md && grep -qF 'alcance.spec.ts' app/README.md && grep -qF 'red-de-seguridad.spec.ts' app/README.md && grep -qF -- '--escala-texto' app/README.md && grep -qF 'fuentes.ts' app/README.md
---

# El README de la app al día

## Objetivo

Poner al día `app/README.md` con lo que esta épica ha dejado:

1. **Las escalas de texto**: los tokens (`--text-*`) y las escalas por parte (`--escala-*`), que
   **todavía no** tienen pantalla para cambiarlas.
2. **El test de estrés** (`app/e2e/estres-visual.spec.ts`): qué comprueba y cómo se ejecuta.
3. **El test de alcance** (`app/e2e/alcance.spec.ts`): qué comprueba y cómo se ejecuta.
4. **El test de las fuentes** (`app/scripts/fuentes.ts`): que ningún `font-size` va en `px` fuera de
   `tokens.css`.
5. **La red de seguridad** (`app/src/ui/limite-error.tsx`) y el e2e que la comprueba
   (`app/e2e/red-de-seguridad.spec.ts`).

**Y lo que la épica ha cambiado** en las pantallas (el control segmentado, los formularios sin
pestañas, los botones que dicen lo que hacen, el inicio de la casa), para que el README **cuente la
verdad**.

## Contexto

- **Skills que hay que leer antes de tocar nada**:
  - `.opencode/skills/cdc-frontend/SKILL.md` — cómo está hecha la app.
  - `.opencode/skills/cdc-textos/SKILL.md` — los textos del README son **descripciones**, no textos
    de la app: se escriben en castellano y dicen la verdad.
- **Lo que hay hoy** (`app/README.md`, 108 líneas), con sus apartados:
  - «# CuentasDeCasa · la interfaz (`app/`)» (línea 1), con el bloque de órdenes (`make
    app-instalar`, `make app-dev`, `make app-check`, `make app-build`).
  - «## Cómo está hecho» (línea 13): la lista de las carpetas (`src/sesion.tsx`, `src/almacen/`,
    `src/ui/`, `src/estilos/tokens.css`, `src/pantallas/`, `src/reparto/`, `src/rutas.tsx`).
  - «## Las pantallas que hay» (línea 28): la tabla de los recorridos y las pantallas.
  - «## Los porcentajes» (línea 52).
  - «## Idiomas» (línea 63).
  - «## Accesibilidad (WCAG 2.2 AA)» (línea 70): lo que se comprueba y los recorridos.
  - «## Lo legal» (línea 89).
  - «## Lo que falta» (línea 98).
- **Lo que esta épica deja** (todo lo de **UIX.1**–**UIX.9**):
  - `app/src/ui/limite-error.tsx` (la red de seguridad),
  - `app/scripts/fuentes.ts` (el test de las fuentes),
  - `app/e2e/estres-visual.spec.ts`, `app/e2e/alcance.spec.ts` y `app/e2e/red-de-seguridad.spec.ts`
    (los recorridos nuevos),
  - los tokens `--text-*` y las escalas `--escala-*` en `app/src/estilos/tokens.css`,
  - el `ControlSegmentado` en `app/src/ui/componentes.tsx`,
  - los formularios **sin** barra de pestañas.
- **La decisión de la épica** (`tasks/UIX-la-app-con-la-pasada-de-ux.md`, punto 10: «`app/README.md`
  al día (las escalas, el test de estrés y el de alcance)»).

## Ficheros

- `app/README.md` — **se toca**: los apartados nuevos y los que cambian.

**No** se toca **ningún otro fichero**: ni el código, ni los tests, ni los demás README.

## Contrato

### El `README` que tiene que quedar

**1 · En «Cómo está hecho», la lista de carpetas**, se **añade** la línea de los tokens de texto (la
que hay hoy es: «`src/estilos/tokens.css`: los fundamentos del prototipo (`10-tokens.js`), claro y
oscuro.»). Pasa a ser:

```markdown
- `src/estilos/tokens.css`: los fundamentos del prototipo (`10-tokens.js`), claro y oscuro, y los
  tokens de texto (los tamaños y las escalas).
```

**2 · Un apartado nuevo**, después de «## Los porcentajes» (o después de «## Idiomas»), con el
título **«Las escalas de texto»** y este contenido:

```markdown
## Las escalas de texto

- Los tamaños de letra son **tokens**, no números: `--text-xs` (12 px), `--text-sm` (14 px),
  `--text-md` (16 px), `--text-lg` (18 px), `--text-xl` (24 px) y `--text-2xl` (32 px), en
  `src/estilos/tokens.css`.
- Las escalas por parte multiplican el token: `--escala-texto` (todo), `--escala-titulos`,
  `--escala-importes` y `--escala-cuerpo`. **Todas valen 1**: la app se ve como se ve hoy.
- **Todavía no hay pantalla para cambiarlas**: son la base para los ajustes de accesibilidad que
  vendrán, y ningún ajuste visual puede romper la app.
- **Ningún `font-size` va en `px`** fuera de `tokens.css`: lo comprueba `app/scripts/fuentes.ts`
  (`deno run --allow-read --no-config app/scripts/fuentes.ts`), que **falla** si aparece uno.
- Nada que lleva texto tiene un alto fijo: los `height` con texto son `min-height`, y nada de
  `overflow: hidden` corta texto.
```

**3 · En «## Accesibilidad (WCAG 2.2 AA)», después del párrafo** que hoy dice «También se comprueban
los recorridos de los gastos (`app/e2e/gastos.spec.ts`), del mes (`app/e2e/mes.spec.ts`) y de los
porcentajes (`app/e2e/porcentajes.spec.ts`), en los tres idiomas y en claro y oscuro: 0 fallos.»,
se **añade**:

```markdown

Y dos recorridos más, que comprueban que la app **es usable siempre**:

- **`app/e2e/estres-visual.spec.ts`** (la app aguanta la letra grande): recorre las pantallas con
  la letra del sistema al **200 %**, con cada escala a **1,5** y a **320 px** de ancho, en claro y
  en oscuro, y comprueba que **no hay desplazamiento horizontal**, que **ningún texto queda
  cortado** y que **los botones se pueden pulsar** (nada los tapa).
- **`app/e2e/alcance.spec.ts`** (se llega a todas las pantallas pulsando): desde el inicio, y solo
  pulsando, llega a **cada pantalla** y a **cada diálogo**; comprueba que se puede **desplazar
  hasta el final**, que la **acción principal se puede pulsar**, que con el **teclado** se llega a
  todos los controles y que **se puede volver**. La lista de pantallas sale de `src/App.tsx`: una
  pantalla nueva sin recorrido **hace fallar el test**.

Y la **red de seguridad**: si algo falla al pintar, no se queda en blanco. Un error boundary
rodea cada pantalla y toda la app (`src/ui/limite-error.tsx`): sale un aviso con salida («Volver al
inicio», o «Recargar» si falla el inicio) y el error se apunta en la consola. Lo comprueba
`app/e2e/red-de-seguridad.spec.ts`.
```

**4 · En «## Las pantallas que hay»**, se **menciona** el control segmentado y los formularios sin
pestañas. **La forma**: en la lista de las pantallas (la tabla de los recorridos), **no** hace falta
cambiar nada; lo que hay que **añadir** es un párrafo **después** de la tabla (antes de «Las dos
pestañas de abajo son las de la casa actual»):

```markdown

Los formularios (crear una casa, nuevo gasto, añadir a alguien, los porcentajes, el plan de pagos…)
**no llevan la barra de pestañas** de abajo: son una tarea, y sus botones están al pie. Para elegir
entre pocas opciones (el tipo de gasto, el rol, el filtro de la lista, el origen del dinero) se usa
el **control segmentado**, que se maneja con las flechas.
```

**5 · En «## Lo que falta»**, se **añade** una línea (la pantalla de **poner dinero** no está, y
hasta que no lo esté el botón no sale):

```markdown
- **Poner dinero** (aportar al bote): la pantalla es de **UI3**. Hasta que exista, la casa no
  muestra el botón «Poner dinero».
```

**Lo que NO cambia** del README: el título, el bloque de órdenes, «Los porcentajes», «Idiomas»,
«Lo legal» y el resto de «Lo que falta».

## Requisitos

1. `app/README.md` tiene el apartado **«Las escalas de texto»**, con los seis tokens (`--text-xs`…
   `--text-2xl`), las cuatro escalas (`--escala-texto`, `--escala-titulos`, `--escala-importes`,
   `--escala-cuerpo`), que **todas valen 1**, que **todavía no hay pantalla** para cambiarlas, y que
   el test `app/scripts/fuentes.ts` falla si hay un `font-size` en `px` fuera de `tokens.css`.
2. El apartado de accesibilidad menciona **`app/e2e/estres-visual.spec.ts`**,
   **`app/e2e/alcance.spec.ts`** y **`app/e2e/red-de-seguridad.spec.ts`**, y dice **qué** comprueba
   cada uno.
3. El README dice que la **red de seguridad** está (`src/ui/limite-error.tsx`) y qué hace (aviso con
   salida, el error en la consola).
4. El README dice que los **formularios no llevan la barra de pestañas** y que el **control
   segmentado** se usa para elegir entre pocas opciones y **se maneja con las flechas**.
5. «Lo que falta» dice que **«Poner dinero»** es de **UI3**.
6. El README **no dice nada que sea falso**: cada ruta y cada fichero que menciona **existe**.
7. **No se toca ningún otro fichero**.
8. `make check` y `make app-check` salen con **0** (el README no lo afecta, pero se comprueba que no
   se ha tocado nada más).

## Verificación

`make check && make app-check`.

- `make check` sale con **0** (`deno fmt --check` incluye el Markdown del repositorio: el README
  tiene que estar **formateado**; si `deno fmt` lo cambia, **se acepta** lo que formatee).
- `make app-check` sale con **0**.
- `grep -qF 'Las escalas de texto' app/README.md` → **sí**.
- `grep -qF -- '--escala-texto' app/README.md` → **sí**.
- `grep -qF 'estres-visual.spec.ts' app/README.md` → **sí**.
- `grep -qF 'alcance.spec.ts' app/README.md` → **sí**.
- `grep -qF 'red-de-seguridad.spec.ts' app/README.md` → **sí**.
- `grep -qF 'fuentes.ts' app/README.md` → **sí**.
- `grep -qF 'limite-error.tsx' app/README.md` → **sí**.
- `ls app/scripts/fuentes.ts app/e2e/estres-visual.spec.ts app/e2e/alcance.spec.ts
  app/e2e/red-de-seguridad.spec.ts app/src/ui/limite-error.tsx` → **todo existe** (los ficheros que
  el README nombra).

## Fuera de alcance

- **El `README` del núcleo** (`core/README.md`): lo actualiza el principal.
- **El `ESTADO.md`** y el **`ROADMAP.md`**: los actualiza el principal.
- **El código**: **no** se toca (esta subtarea es solo el README).
- **Los textos de la app**: **no** se tocan.

## Informe

El fichero tocado, los apartados nuevos y los que has cambiado, y la salida de `make check` y
`make app-check`.

## Revisión (MiniMax‑M3)

- [ ] El apartado **«Las escalas de texto»** está, con los seis tokens y las cuatro escalas, y dice
      que **todas valen 1** y que **no hay pantalla** para cambiarlas.
- [ ] El README nombra `app/scripts/fuentes.ts` y dice **qué** falla.
- [ ] El apartado de accesibilidad nombra los **tres** recorridos nuevos y dice **qué** comprueba
      cada uno.
- [ ] El README dice que **los formularios no llevan la barra de pestañas** y que el **control
      segmentado** se maneja **con las flechas**.
- [ ] «Lo que falta» dice que **«Poner dinero»** es de **UI3**.
- [ ] **Todo** lo que el README nombra **existe** (o es de una épica futura, y lo dice).
- [ ] **No se ha tocado ningún otro fichero**.
- [ ] `make check` y `make app-check` pasan.

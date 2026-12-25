---
id: UIX.7
titulo: El e2e de estrés visual: la letra al 200 %, las escalas a 1,5, 320 px de ancho, en claro y en oscuro
estado: hecha
quien: flash
padre: UIX
depende: UIX.6
intentos: 2
reintentos: 3
criterio: make check && make app-check && test -f app/e2e/estres-visual.spec.ts && grep -qF 'font-size: 200%' app/e2e/estres-visual.spec.ts && grep -qF -- '--escala-texto: 1.5' app/e2e/estres-visual.spec.ts && grep -qF 'scrollWidth' app/e2e/estres-visual.spec.ts && grep -qF 'scrollHeight' app/e2e/estres-visual.spec.ts && grep -qF 'elementFromPoint' app/e2e/estres-visual.spec.ts && grep -q 'la app aguanta la letra grande' app/e2e/estres-visual.spec.ts && make app-e2e E2E=estres-visual
rondas: 1
---

# El e2e de estrés visual

## Objetivo

Un recorrido que comprueba que **la app aguanta** cuando el texto crece y la pantalla se estrecha:
que **no hay desplazamiento horizontal**, que **ningún texto queda cortado** y que **los botones
siguen visibles y se pueden pulsar**.

Las **condiciones** que se fuerzan, en cada pantalla que ya existe:

- la letra del sistema al **200 %** (`html { font-size: 200% }`),
- con **cada escala a 1,5** (`--escala-texto`, `--escala-titulos`, `--escala-importes` y
  `--escala-cuerpo`),
- a **320 px** de ancho,
- en **claro y en oscuro** (los seis proyectos de Playwright que ya hay: es, ca y en, en claro y
  en oscuro).

El recorrido **no es un test de cada condición**: es **un** test que, en cada pantalla, prueba las
**cuatro** condiciones (y **cada una** en la pantalla en la que se está).

**Si algo falla, se arregla** (que es lo que dice la épica: «el e2e de estrés visual, arreglando lo
que falle»).

## Contexto

- **Skills que hay que leer antes de tocar nada**:
  - `.opencode/skills/cdc-ux/SKILL.md` — «Aguanta: la letra al 200 %, 320 px de ancho…» y «Se lee
    todo hasta el final».
  - `.opencode/skills/cdc-accesibilidad/SKILL.md` — **obligatoria**: nada que se corte, foco
    visible.
  - `.opencode/skills/cdc-frontend/SKILL.md` — los tokens y las escalas (de **UIX.6**).
- **Lo que hay hoy**:
  - `app/e2e/playwright.config.ts`: los **seis** proyectos (`es-claro`, `es-oscuro`, `ca-claro`,
    `ca-oscuro`, `en-claro`, `en-oscuro`), cada uno con su `locale` y su `colorScheme`
    (`light`/`dark`). El `webServer` sirve `app/dist` en `http://127.0.0.1:4173` con
    `app/e2e/servidor.mjs`.
    - **El e2e nuevo usa los mismos seis proyectos**: el modo claro y el oscuro **ya** están
      (el `colorScheme` del proyecto), así que **no** hay que tocar `playwright.config.ts`.
  - `app/e2e/ayudas.ts`: `textos(info)`, `vigilar(page)`, `sinErrores(errores)`, `revisar(page,
    pantalla)`, `cerrarAvisoCookies(page, t)`, `crearCuenta(page, t)` y `crearCasa(page, t)`.
  - `app/e2e/gastos.spec.ts`, `app/e2e/mes.spec.ts`, `app/e2e/acceso-y-casas.spec.ts`,
    `app/e2e/porcentajes.spec.ts`: los cuatro recorridos que hay.
  - `app/src/rutas.tsx`: `useRuta()`, `ir(ruta)` y `volver(alternativa)`.
  - `app/src/App.tsx`: `Dentro()` con **todas** las rutas de la app.
- **Los tokens y las escalas** los deja **UIX.6** en `app/src/estilos/tokens.css`:
  `--escala-texto`, `--escala-titulos`, `--escala-importes` y `--escala-cuerpo` (todas a 1).
- **La decisión de la épica** (`tasks/UIX-la-app-con-la-pasada-de-ux.md`, punto 8) y de
  `tasks/UIX-notas.md`, punto 10.

## Ficheros

- `app/e2e/estres-visual.spec.ts` — **nuevo**: el recorrido de estrés.
- `app/e2e/ayudas.ts` — **se toca**: las ayudas que sirvan a este recorrido **y** al de alcance
  (de **UIX.10**): las que se puedan **añadir aquí**, se añaden; si una ayuda nace aquí y la
  necesita el de alcance, **se queda en `ayudas.ts`** (no en el spec).

**No** se tocan: `app/e2e/playwright.config.ts` (los seis proyectos ya están), los **otros**
recorridos de `app/e2e/` (salvo para **arreglarlos** si este trabajo los rompe, diciéndolo en el
informe), `app/src/**`, ni nada de `core/` o `design/`.

## Contrato

### El fichero `app/e2e/estres-visual.spec.ts`

**El test** (su **nombre literal**, con el que el criterio lo busca):

```
la app aguanta la letra grande
```

**Las condiciones** (las cuatro, en **cada** pantalla):

| Condición | Cómo se fuerza |
|---|---|
| La letra del sistema al **200 %** | `await page.addStyleTag({ content: "html { font-size: 200%; }" })` |
| Cada escala a **1,5** | `await page.addStyleTag({ content: ":root { --escala-texto: 1.5; --escala-titulos: 1.5; --escala-importes: 1.5; --escala-cuerpo: 1.5; }" })` |
| A **320 px** de ancho | `await page.setViewportSize({ width: 320, height: 720 })` |
| En **claro y en oscuro** | el `colorScheme` del proyecto de Playwright (ya está) |

**Las tres comprobaciones**, en cada pantalla y con cada condición:

1. **No hay desplazamiento horizontal**:
   ```ts
   const ancho = await page.evaluate(() => ({
     scroll: document.documentElement.scrollWidth,
     cliente: document.documentElement.clientWidth,
   }));
   expect(ancho.scroll, "desplazamiento horizontal").toBeLessThanOrEqual(ancho.cliente);
   ```
2. **Ningún texto queda cortado**: ningún elemento **con texto** y con `overflow` distinto de
   `visible` tiene `scrollHeight > clientHeight`:
   ```ts
   const cortados = await page.evaluate(() => {
     const salida: string[] = [];
     for (const el of Array.from(document.querySelectorAll("*"))) {
       const texto = (el.textContent ?? "").trim();
       if (texto === "") continue;
       // Solo los elementos con texto propio: si no, el padre repite el del hijo.
       const propio = Array.from(el.childNodes)
         .filter((n) => n.nodeType === Node.TEXT_NODE)
         .map((n) => n.textContent ?? "")
         .join("")
         .trim();
       if (propio === "") continue;
       const estilo = getComputedStyle(el);
       if (estilo.overflow === "visible" && estilo.overflowX === "visible" &&
           estilo.overflowY === "visible") continue;
       if (el.scrollHeight > el.clientHeight + 1) {
         salida.push(`${el.tagName}.${el.className}: ${texto.slice(0, 40)}`);
       }
     }
     return salida;
   });
   expect(cortados, "texto cortado").toEqual([]);
   ```
3. **Los botones siguen visibles y se pueden pulsar**: el `elementFromPoint` en el **centro** del
   botón es **el propio botón** (no un pie ni una barra que lo tape):
   ```ts
   const tapados = await page.evaluate(() => {
     const salida: string[] = [];
     for (const b of Array.from(document.querySelectorAll("button, a.boton"))) {
       const r = b.getBoundingClientRect();
       if (r.width === 0 || r.height === 0) continue;   // los que no se ven
       if (r.bottom < 0 || r.top > window.innerHeight) continue;  // los que están fuera de la vista
       const centro = document.elementFromPoint(
         r.left + r.width / 2,
         r.top + r.height / 2,
       );
       if (centro === null || !(b === centro || b.contains(centro) || centro.contains(b))) {
         salida.push(`${b.tagName}.${b.className}: ${(b.textContent ?? "").trim().slice(0, 40)}`);
       }
     }
     return salida;
   });
   expect(tapados, "botones tapados").toEqual([]);
   ```
   - **Ojo**: los botones que están **fuera de la ventana** (porque la página se desplaza) **no**
     se comprueban: el requisito es que **se puedan pulsar**, no que estén todos a la vez a la vista.
     Para comprobar los que **sí** se ven, hay que **desplazar** la página: el recorrido
     **desplaza al final** (`window.scrollTo(0, document.body.scrollHeight)`) y **comprueba otra
     vez**.
   - El `elementFromPoint` **no** ve lo que está **por debajo** de un `position: fixed` (el pie y
     la barra de pestañas): por eso el requisito de **reservar su sitio** (que el contenido tenga
     `padding-bottom`) es lo que hace que el botón **no** quede debajo.

**Las pantallas que recorre** (todas las que la app ya tiene; la lista sale de `app/src/App.tsx`,
`Dentro()`):

| # | Pantalla | Cómo se llega (pulsando) |
|---|---|---|
| 1 | Crear una cuenta | al abrir la app |
| 2 | Mis casas (vacío) | tras crear la cuenta |
| 3 | Crear una casa | el botón «Crear una casa» del estado vacío |
| 4 | La casa | tras crear la casa |
| 5 | Miembros | la fila «Miembros» de la casa |
| 6 | Editar la casa | el lápiz de la barra de «Miembros» (es un admin) |
| 7 | Añadir a alguien | el botón «Añadir a alguien» de «Editar la casa» |
| 8 | Porcentajes | la fila «Porcentajes» de «Editar la casa» |
| 9 | Tu cuenta | la pestaña «Cuenta» |
| 10 | Gastos (vacío) | la pestaña «Gastos» |
| 11 | Nuevo gasto | el botón «Nuevo gasto» de «Gastos» |
| 12 | Este mes | la pestaña «Pagos» |
| 13 | Reservas del bote | el botón «Reservas» de «Este mes» |

**Ojo**: el recorrido **no** puede pasar por todas las pantallas con datos (crear un gasto, un
cargo, un pago…): para eso están los otros recorridos. El de estrés comprueba **la maquetación**, y
lo hace con **los datos que hay** (una casa con Ana, sin gastos).

**Ojo**: las pantallas **13** («Reservas») y las de **cargos** (que necesitan datos) **no** se
comprueban aquí: no hay forma de llegar a ellas **sin** crear un gasto y un cargo, y el recorrido
**no** lo hace. Si una pantalla **no** se puede comprobar sin datos, **no** se comprueba (y se
dice en el informe).

### El recorrido, en forma

```ts
// El recorrido de UIX.7: la app aguanta la letra grande, las escalas a 1,5 y
// 320 px de ancho. Sin desplazamiento horizontal, sin texto cortado y con
// los botones que se pueden pulsar.
//
// El modo claro y el oscuro ya están en los seis proyectos de Playwright.
import { expect, type Page, test } from "@playwright/test";
import { crearCasa, crearCuenta, sinErrores, textos, vigilar } from "./ayudas.ts";

/** Las cuatro condiciones de estrés. */
const CONDICIONES: { nombre: string; css: string; ancho?: number }[] = [
  { nombre: "letra al 200 %", css: "html { font-size: 200%; }" },
  {
    nombre: "escalas a 1,5",
    css: ":root { --escala-texto: 1.5; --escala-titulos: 1.5; --escala-importes: 1.5; --escala-cuerpo: 1.5; }",
  },
  { nombre: "320 px de ancho", css: "", ancho: 320 },
];
```

- **`CONDICIONES`**: las **tres** (la cuarta es el modo del proyecto, que ya se prueba).
- El test:
  ```ts
  test("la app aguanta la letra grande", async ({ page }, info) => {
    const t = textos(info);
    const errores = vigilar(page);

    await crearCuenta(page, t, false);
    const id = await crearCasa(page, t);

    // Las pantallas: [nombre, cómo se llega].
    const pantallas: { nombre: string; ir: () => Promise<void> }[] = [ … ];

    for (const condicion of CONDICIONES) {
      // El ancho de la ventana: 320 px o el que tenga.
      await page.setViewportSize({ width: condicion.ancho ?? 390, height: 720 });
      for (const pantalla of pantallas) {
        await pantalla.ir();
        if (condicion.css !== "") await page.addStyleTag({ content: condicion.css });
        await comprobar(page, `${pantalla.nombre} (${condicion.nombre})`);
      }
    }

    sinErrores(errores);
  });
  ```
  - **Ojo**: el `addStyleTag` **se queda** en la página (no se puede quitar): por eso, al cambiar
    de condición, hay que **volver a la condición anterior**… **no**: como las condiciones se
    acumulan, el orden importa. **La solución**: el bucle de condiciones va **por dentro** del de
    pantallas, y **cada condición se aplica a la página recién cargada**: para eso, **dentro** del
    bucle de condiciones se hace `await page.goto(...)` de la pantalla (una recarga) **antes** de
    aplicar el CSS.
  - **Más simple y más fiel**: el bucle de condiciones **recorre** las pantallas, y **cada pantalla
    se vuelve a cargar** (`page.reload()`) antes de aplicar el CSS de la condición. Así el CSS de
    la condición anterior **no** se acumula.

**Las comprobaciones** (`comprobar`) van en un **función** del propio spec (o en `ayudas.ts`, si
las necesita también el de alcance: **entonces**, en `ayudas.ts`).

### El final del recorrido: «se puede leer hasta el final»

En cada pantalla, además de las tres comprobaciones, el recorrido:

- **desplaza al final**: `await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))`,
- y **vuelve a comprobar** que no hay desplazamiento horizontal **ni** texto cortado (con el
  scroll hecho, se ven los elementos que estaban debajo).

## Requisitos

1. `app/e2e/estres-visual.spec.ts` **existe**, con el test de nombre literal **`la app aguanta la
   letra grande`**.
2. El recorrido pasa por **al menos** las **trece** pantallas de la tabla del contrato, y **llega a
   cada una pulsando** (no escribiendo URLs), salvo la primera (que es la que sale al abrir la app).
3. Las **tres** condiciones de la tabla se fuerzan **de verdad** (con `addStyleTag` y
   `setViewportSize`), y se comprueban **en todas** las pantallas.
4. El recorrido **falla** si hay desplazamiento horizontal (`scrollWidth > clientWidth`).
5. El recorrido **falla** si algún texto queda cortado (`scrollHeight > clientHeight` en un
   elemento con texto y `overflow` distinto de `visible`).
6. El recorrido **falla** si algún botón visible está **tapado** (el `elementFromPoint` en su
   centro no es el botón).
7. El recorrido **desplaza al final** de cada pantalla y **vuelve a comprobar**.
8. El recorrido **usa los seis proyectos** que ya hay (es, ca y en, en claro y en oscuro): **no** se
   toca `playwright.config.ts`.
9. `sinErrores(errores)` al final (ningún error en la consola).
10. **Si el recorrido falla por un defecto de la app, se arregla** (en `app/src/**`), y se dice en
    el informe **qué** se ha arreglado.
11. `make app-e2e E2E=estres-visual` **pasa** (los seis proyectos).
12. Los comentarios del código están en **castellano** y explican el porqué.

## Verificación

`make check && make app-check && make app-e2e E2E=estres-visual`.

- `make check` sale con **0**.
- `make app-check` sale con **0**.
- `make app-e2e E2E=estres-visual` **pasa**: el test `la app aguanta la letra grande`, en los
  **seis** proyectos (es-claro, es-oscuro, ca-claro, ca-oscuro, en-claro, en-oscuro).

**Y al final**, `make app-e2e` (los **cuatro** recorridos): el de estrés **no rompe** los otros.

## Fuera de alcance

- **El e2e de alcance** (llegar a cada pantalla **pulsando**, con el teclado, y volver): es de
  **UIX.10**.
- **La red de seguridad** (el `LimiteDeError`) y la espera de 15 s: es de **UIX.8**.
- **Los diálogos con alto máximo** (leer hasta el final): es de **UIX.9**.
- **Una pantalla para cambiar las escalas**: **no** hay (la épica lo dice).
- **Los textos largos en catalán e inglés**: el recorrido **sí** pasa por los tres idiomas (los
  seis proyectos), pero **no** alarga los textos de ejemplo.
- **Las pantallas que necesitan datos** (un cargo, un pago, una reserva): no se comprueban aquí (ver
  la nota del contrato).

## Informe

Los ficheros tocados, las pantallas que recorre, las tres comprobaciones (con su código), **qué
defectos de la app has encontrado y cómo los has arreglado**, y la salida de `make check`,
`make app-check` y `make app-e2e E2E=estres-visual` (y de `make app-e2e`).

## Revisión (MiniMax‑M3)

- [ ] El fichero existe y el test se llama **`la app aguanta la letra grande`**.
- [ ] Las **tres** condiciones se fuerzan **de verdad** (no son un comentario).
- [ ] Se comprueban **las tres** cosas: sin desplazamiento horizontal, sin texto cortado y sin
      botones tapados.
- [ ] El recorrido **desplaza al final** y **vuelve a comprobar**.
- [ ] Se llega a las pantallas **pulsando**.
- [ ] `playwright.config.ts` **no se ha tocado** (los seis proyectos).
- [ ] Los defectos encontrados **se han arreglado** (no se ha «arreglado» el test para que pase).
- [ ] `make check`, `make app-check` y `make app-e2e E2E=estres-visual` pasan, y `make app-e2e`
      entero también.


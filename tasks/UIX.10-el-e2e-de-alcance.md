---
id: UIX.10
titulo: El e2e de alcance: se llega a cada pantalla y a cada diálogo solo pulsando, se lee hasta el final y se puede volver
estado: pendiente
quien: flash
padre: UIX
depende: UIX.7 UIX.8 UIX.9
intentos: 0
reintentos: 3
criterio: make check && make app-check && make app-textos && test -f app/e2e/alcance.spec.ts && grep -qF 'se llega a todas las pantallas' app/e2e/alcance.spec.ts && grep -qF 'elementFromPoint' app/e2e/alcance.spec.ts && grep -qF 'data-pantalla' app/e2e/alcance.spec.ts && grep -qF '640' app/e2e/alcance.spec.ts && make app-e2e E2E=alcance
---

# El e2e de alcance

## Objetivo

Un recorrido que comprueba que **se llega a todo**:

- desde el inicio, **solo pulsando** (sin ir a una URL), se llega a **cada pantalla** que existe y
  a **cada diálogo**;
- en cada uno: se puede **desplazar hasta su último elemento**; su **acción principal se puede
  pulsar de verdad** (el `elementFromPoint` en su centro es el propio botón, no un pie ni una barra
  que lo tape); con el **teclado** (Tab) se llega a **todos** sus controles; y **se puede volver**.

**Las condiciones** son las mismas que el de estrés (punto 8 de la épica: la letra del sistema al
**200 %**, con **cada escala a 1,5**, a **320 px** de ancho, en **claro y en oscuro**) **y, además,
640 × 360 en horizontal**.

**La lista de pantallas sale de `rutas.tsx`**: **una pantalla nueva sin recorrido hace fallar el
test**.

**Si algo falla, se arregla** (lo que dice la épica: «el e2e de alcance, arreglando lo que falle»).

## Contexto

- **Skills que hay que leer antes de tocar nada**:
  - `.opencode/skills/cdc-ux/SKILL.md` — «Usable siempre»: «Se llega a todo», «Se lee todo hasta
    el final», «La acción principal se puede pulsar», «Siempre hay salida».
  - `.opencode/skills/cdc-accesibilidad/SKILL.md` — **obligatoria**: todo control se alcanza con el
    tabulador; el foco visible.
  - `.opencode/skills/cdc-frontend/SKILL.md` — los cuatro estados y los tokens.
- **Lo que hay hoy**:
  - `app/e2e/playwright.config.ts`: los **seis** proyectos (es, ca y en, en claro y en oscuro). El
    e2e **nuevo los usa tal cual** (el modo ya está).
  - `app/e2e/ayudas.ts`: `textos(info)`, `vigilar(page)`, `sinErrores(errores)`, `revisar(page,
    pantalla)`, `cerrarAvisoCookies(page, t)`, `crearCuenta(page, t)` y `crearCasa(page, t)`.
  - `app/e2e/estres-visual.spec.ts` (de **UIX.7**): el recorrido de estrés. **Este spec** (el de
    alcance) **puede** reutilizar las ayudas de `ayudas.ts`, pero **no** puede importar del spec de
    estrés (los specs de Playwright **no** se importan entre sí: se importan **ayudas**).
    - **Decisión**: las comprobaciones que necesiten los dos (el `elementFromPoint`, el «texto
      cortado», el «desplazamiento horizontal») **van a `app/e2e/ayudas.ts`** (que es lo que dice
      `tasks/UI-diseno.md`: «Una ayuda nueva que sirva a varias épicas va en `ayudas.ts`»).
  - `app/src/App.tsx`: `Dentro()` con **todas** las rutas (las **26** ramas).
  - `app/src/rutas.tsx`: `useRuta()`, `ir(ruta)`, `volver(alternativa)`, `encaja(patron, ruta)` y
    `Enlace`.
  - `app/src/ui/componentes.tsx`: `BarraConVolver` (el botón de «atrás», con `aria-label`
    `t("comun.volver")`), `Dialogo` (el `<dialog>` nativo), `Boton`, `Campo`, `Fila`.
- **La decisión de la épica** (`tasks/UIX-la-app-con-la-pasada-de-ux.md`, punto 9) y de
  `tasks/UIX-notas.md`, puntos 9 y 10.

## Ficheros

- `app/e2e/alcance.spec.ts` — **nuevo**: el recorrido de alcance.
- `app/e2e/ayudas.ts` — **se toca**: las ayudas compartidas con el de estrés (el `elementFromPoint`,
  el texto cortado, el desplazamiento horizontal, el marcador de pantalla).
- `app/src/ui/componentes.tsx` — **se toca**: **solo** `Ventana`, `VentanaFormulario`,
  `VentanaAcceso` y `VentanaLectura`, que **ganan** la prop `pantalla` y ponen el `data-pantalla`.
  **Nada más** de este fichero cambia.
- `app/src/pantallas/*.tsx` — **se tocan**: para pasar el identificador de cada pantalla
  (`<Ventana barra={barra} pantalla="gastos">`).

**No** se tocan: `app/e2e/playwright.config.ts`, los **otros** recorridos de `app/e2e/` (salvo para
**arreglarlos** si este trabajo los rompe, diciéndolo en el informe), `app/src/i18n/*`,
`app/src/rutas.tsx`, ni nada de `core/` o `design/`.

## Contrato

### 1 · El marcador de pantalla: `data-pantalla`

Para que «una pantalla nueva sin recorrido haga fallar el test», **cada pantalla** lleva un
**marcador**: un atributo `data-pantalla="..."` con **un identificador estable** de la pantalla.

- **Dónde va**: en el **contenido** de cada pantalla. **La forma más simple y que no obliga a tocar
  20 ficheros**: el componente **`Ventana`** (`app/src/ui/componentes.tsx`) lo pone:
  ```tsx
  export function Ventana(
    { barra, children, flotante, centrado = false, pantalla }: {
      barra: ReactNode;
      children: ReactNode;
      flotante?: ReactNode;
      centrado?: boolean;
      /** El identificador de la pantalla (para las pruebas de alcance). */
      pantalla?: string;
    },
  ) {
    return (
      <div className={`ventana${flotante ? " ventana--con-flotante" : ""}`} data-pantalla={pantalla}>
        …
      </div>
    );
  }
  ```
  - **Ojo**: `Ventana` está en `app/src/ui/componentes.tsx`, que esta ficha **sí** toca.
  - Cada pantalla **pasa** su identificador: `<Ventana barra={barra} pantalla="gastos">`.
  - **Los identificadores** (uno por pantalla; **son estables**: si cambia una pantalla, el
    identificador **no** cambia):
    `acceso`, `mis-casas`, `crear-casa`, `casa`, `miembros`, `editar-casa`, `anadir`,
    `porcentajes`, `cuenta`, `gastos`, `nuevo-gasto`, `reparto`, `gasto`, `editar-gasto`,
    `gasto-pagado`, `corregir-nombre`, `correccion-pendiente`, `correccion-por-aprobar`,
    `precio-sugerido`, `aceptar`, `mes`, `que-hacemos`, `origen-pago`, `entre-varios`, `sobra`,
    `reservas`, `apartar`, `emergencia`, `plan-pagos`, `miembro`, `te-han-anadido`, `legal`.
  - **Ojo**: `VentanaFormulario` **no** usa `Ventana` (es su propio `<div className="ventana
    ventana--formulario">`): **también** lleva el `data-pantalla` (y la prop `pantalla`).
  - **Ojo**: `VentanaAcceso` y `VentanaLectura` **también** lo llevan.
  - **Ojo**: `legal` (la pantalla de los textos legales, `app/src/pantallas/legal.tsx`) usa
    `VentanaLectura`.

**Alternativa más simple** (si el revisor la prefiere): **no** poner marcadores y **comparar la
lista de rutas** de `Dentro()` con la lista de pantallas del recorrido, **contando las ramas**. **La
decisión de esta subtarea es la del marcador**: es explícito, no depende de contar ramas, y el
mensaje de fallo dice **exactamente** qué pantalla falta.

### 2 · La lista de pantallas del recorrido

**En el spec**, una **lista a mano**, con un **comentario** que dice que hay que actualizarla
cuando se añada una pantalla:

```ts
/**
 * Las pantallas que hay: una por rama de `Dentro()` (app/src/App.tsx).
 *
 * OJO: cuando se añada una pantalla, hay que añadirla aquí: el recorrido
 * comprueba que no se queda ninguna sin recorrer, y falla si falta una.
 */
const PANTALLAS: string[] = [
  "acceso",
  "mis-casas",
  …
];
```

- El recorrido **comprueba** que **todas** las pantallas de la lista han sido **visitadas**
  (con un `Set` de las que se han visto, y al final: `expect(visitadas).toEqual(expect.arrayContaining(PANTALLAS))`
  — o, mejor, `expect([...PANTALLAS.filter((p) => !visitadas.has(p))]).toEqual([])`, que dice
  **qué** falta).
- **Y al revés**: el recorrido **falla** si aparece una pantalla que **no** está en la lista
  (la que se ha añadido y no se ha actualizado la lista):
  ```ts
  const sobrantes = [...visitadas].filter((p) => !PANTALLAS.includes(p));
  expect(sobrantes, "pantallas nuevas sin recorrer").toEqual([]);
  ```

### 3 · Las comprobaciones, en cada pantalla

**1 · Se puede desplazar hasta su último elemento**:
- se desplaza al final: `window.scrollTo(0, document.body.scrollHeight)`,
- y se comprueba que el **último** elemento de la pantalla **está visible** (o que la pantalla
  **se ha desplazado**): la comprobación **más simple y fiable** es que, después de desplazar, **no
  queda ningún texto cortado** (el requisito 2) **y** que el `scrollHeight` del documento **es
  mayor o igual** que su `clientHeight` (si hay algo que displaced).
- **La comprobación que se hace** (y que vale para las cuatro condiciones): después de desplazar al
  final, **ningún texto queda cortado** (la misma comprobación del de estrés).

**2 · La acción principal se puede pulsar de verdad**: el `elementFromPoint` en el **centro** de la
**acción principal** de la pantalla es **el propio botón**.

- **Cuál es la acción principal de cada pantalla**: la **hay que decidir** (es la lista del
  contrato). La forma más simple: **el último `button` visible** de la pantalla (que es el
  primario) o el que el recorrido sabe. **Decisión**: el recorrido comprueba **todos** los botones
  visibles (como en el de estrés), que es **más fuerte** y no necesita saber cuál es el principal.

**3 · Con el teclado (Tab) se llega a todos sus controles**:
```ts
// Con el teclado se llega a todos los controles de la pantalla.
const controles = await page.evaluate(() =>
  Array.from(document.querySelectorAll<HTMLElement>(
    "a[href], button, input, select, textarea, [tabindex]:not([tabindex='-1'])",
  ))
    .filter((el) => el.offsetParent !== null || el.tagName === "A")
    .map((el) => el.outerHTML.slice(0, 120))
);
```
- **La forma de comprobarlo**: con `page.keyboard.press("Tab")` repetidas veces (hasta un máximo,
  por ejemplo 40), se va **apuntando** el elemento que tiene el foco (`document.activeElement`) y
  se comprueba que **todos** los controles de la pantalla **han sido visitados**.
- **Lo que hay que tener en cuenta**:
  - el `Tab` **sale** de la pantalla hacia la barra de pestañas (que está **fuera** del
    `data-pantalla`): el recorrido cuenta como visitados **solo** los controles que están **dentro**
    del elemento de la pantalla,
  - los controles **ocultos** (`display: none`) **no** se alcanzan: se filtran (los que no están
    visibles no cuentan),
  - el recorrido **no** puede pulsar cada control (¡algunos borran cosas!): **solo** comprueba que
    el foco **llega** a ellos.

**4 · Se puede volver**:
- cada pantalla que no es de primer nivel tiene «atrás»: el botón con `aria-label`
  `t("comun.volver")` (el de `BarraConVolver`). El recorrido comprueba que **está** y que **pulsa**:
  `await page.getByRole("button", { name: t["comun.volver"] }).click()`, y después comprueba que
  **ha vuelto** (que la URL ha cambiado o que la pantalla anterior está).
- **Ojo**: volver **vuelve atrás en el historial** (`volver()` de `rutas.tsx`): desde el inicio, la
  «pantalla anterior» de la casa es el inicio; el recorrido **vuelve a pulsar «atrás»** hasta
  llegar al inicio (el primer nivel).

### 4 · Los diálogos

Los diálogos de la app son los de `Dialogo`:
- «Aplazar el pago» (en «Qué hacemos con este pago»),
- «Eliminar el pago» (en «Qué hacemos con este pago»),
- «Dejar el gasto» (en «Gasto»),
- «Rechazar el gasto» (en «Te toca aceptar»),
- «Quitar de la casa» (en «Miembro»),
- «Borrar todo de este dispositivo» (en «Tu cuenta»).

**Lo que el recorrido comprueba de cada diálogo**:
- **se abre** (pulsando el botón que lo abre),
- **se lee hasta el final** (el texto del diálogo **no** está cortado: la comprobación del
  «texto cortado» **también** mira dentro del `<dialog>`),
- **sus botones están a la vista** (el `elementFromPoint` en el centro de cada botón del diálogo es
  el propio botón),
- **se cierra con Escape**: `await page.keyboard.press("Escape")` y el diálogo **desaparece**
  (`await expect(page.getByRole("dialog")).toHaveCount(0)`),
- **se cierra con su botón** (el de «Cancelar», `t("comun.cancelar")`).

### 5 · Las condiciones

Las **cuatro** del de estrés (la letra al 200 %, las escalas a 1,5, los 320 px de ancho y el modo
del proyecto) **más** una quinta: **640 × 360 en horizontal**:
```ts
{ nombre: "640 × 360 en horizontal", css: "", ancho: 640, alto: 360 },
```
- **La condición «640 × 360»** es `page.setViewportSize({ width: 640, height: 360 })`.
- **Ojo**: en horizontal (360 px de alto), la barra de pestañas y la barra de acciones **ocupan
  mucho**: es el caso que más falla. **Si falla, se arregla** (que es lo que dice la épica).

### 6 · El recorrido, en forma

```ts
// El recorrido de UIX.9: se llega a cada pantalla y a cada diálogo solo
// pulsando, con las mismas condiciones de estrés y además 640 × 360.
import { expect, type Page, test } from "@playwright/test";
import { crearCasa, crearCuenta, textos, vigilar } from "./ayudas.ts";
```

- El test (nombre literal): **`se llega a todas las pantallas pulsando`**.
- **El recorrido**: por cada condición, por cada pantalla:
  1. Se llega a la pantalla **pulsando** (la tabla de cómo se llega).
  2. Se comprueban las **cuatro** cosas (desplazar, pulsar, tabulador, volver).
- **Una condición de golpe**: como en el de estrés, el CSS de la condición **se acumula**: hay que
  **recargar** la página (`page.reload()`) antes de aplicar el CSS de cada condición, o aplicar
  **todas** las condiciones de golpe en un solo `<style>`.

**La tabla de cómo se llega** (pulsando):

| Pantalla | Cómo se llega |
|---|---|
| acceso | al abrir la app |
| mis-casas | tras crear la cuenta |
| crear-casa | el botón «Crear una casa» del estado vacío |
| casa | tras crear la casa |
| miembros | la fila «Miembros» de la casa |
| editar-casa | el lápiz de la barra de «Miembros» |
| anadir | el botón «Añadir a alguien» de «Editar la casa» |
| porcentajes | la fila «Porcentajes» de «Editar la casa» |
| cuenta | la pestaña «Cuenta» |
| gastos | la pestaña «Gastos» |
| nuevo-gasto | el botón «Nuevo gasto» de «Gastos» |
| reparto | la fila «Responsables y reparto» de «Nuevo gasto» |
| mes | la pestaña «Pagos» |
| te-han-anadido | su ruta (no hay forma de llegar **pulsando**: es un aviso) |

**Ojo**: hay pantallas que **no** se pueden llegar **pulsando** (las que necesitan un id: «Gasto»,
«Qué hacemos con este pago», «Miembro», «Reservas»…). Para esas, el recorrido **prepara los
datos** (crea un gasto, paga un cargo…) **una vez**, al principio, y luego **va a su ruta** (con
`page.goto`), que es lo único posible. **La épica pide «solo pulsando»**: **decisión de esta
subtarea**: se llega **pulsando** a **todo** lo que se puede (la tabla de arriba); a las pantallas
que **necesitan datos**, se llega **por su ruta** (y se dice en el informe). Es lo que hacen los
recorridos que ya hay (`mes.spec.ts` va por la URL a «Ha sobrado»).

## Requisitos

1. `app/e2e/alcance.spec.ts` **existe**, con el test de nombre literal **`se llega a todas las
   pantallas pulsando`**.
2. Cada pantalla tiene su marcador **`data-pantalla`** (un identificador estable).
3. El recorrido **falla** si hay una pantalla **sin recorrer** (la lista de `PANTALLAS` **no**
   incluye una pantalla que existe) y si aparece una pantalla **que no está** en la lista.
4. El recorrido **llega** a las pantallas **pulsando** (las que se pueden).
5. En cada pantalla comprueba: **se puede desplazar hasta su último elemento**; **la acción
   principal se puede pulsar** (el `elementFromPoint` en su centro es el propio botón); **con el
   teclado se llega a todos sus controles**; y **se puede volver**.
6. El recorrido **abre y cierra cada diálogo**: con su botón y con **Escape**, y comprueba que sus
   botones están **a la vista**.
7. Las **cinco** condiciones se fuerzan **de verdad** (la letra al 200 %, las escalas a 1,5, los
   320 px de ancho, el 640 × 360 en horizontal y el modo del proyecto).
8. `make app-e2e E2E=alcance` **pasa** (los seis proyectos).
9. `make app-e2e` (los **cinco** recorridos) **pasa**.
10. **Si el recorrido falla por un defecto de la app, se arregla** (en `app/src/**`), y se dice en
    el informe **qué** se ha arreglado.
11. Los comentarios del código están en **castellano** y explican el porqué.

## Verificación

`make check && make app-check && make app-e2e E2E=alcance`.

- `make check` sale con **0**.
- `make app-check` sale con **0**.
- `make app-e2e E2E=alcance` **pasa**: el test `se llega a todas las pantallas pulsando`, en los
  **seis** proyectos.

**Y al final**, `make app-e2e` (los **cinco** recorridos): el de alcance **no rompe** los otros.

## Fuera de alcance

- **El e2e de estrés visual**: es de **UIX.7** (este reutiliza sus **ayudas**, no su spec).
- **La red de seguridad** y la espera de 15 s: es de **UIX.8**.
- **Las pantallas de UI3 en adelante** (saldos, cuenta personal, invitaciones): **no existen**
  todavía; el recorrido solo recorre **las que hay**.
- **Las pantallas que necesitan datos** (un cargo, un pago): se llega a ellas **por su ruta** (ver
  la nota del contrato).
- **Una pantalla para cambiar las escalas**: no hay.

## Informe

Los ficheros tocados, la lista de pantallas (con sus identificadores), cómo se llega a cada una, las
cuatro comprobaciones, los diálogos, **qué defectos has encontrado y cómo los has arreglado**, y la
salida de `make check`, `make app-check` y `make app-e2e E2E=alcance` (y de `make app-e2e`).

## Revisión (MiniMax‑M3)

- [ ] El fichero existe y el test se llama **`se llega a todas las pantallas pulsando`**.
- [ ] Cada pantalla tiene su `data-pantalla` **único** y **estable**.
- [ ] El recorrido **falla** si una pantalla **no** está en `PANTALLAS` (y si aparece una que no
      está en la lista).
- [ ] Se llega **pulsando** a todo lo que se puede.
- [ ] Las **cuatro** comprobaciones están: desplazar al final, pulsar (con `elementFromPoint`),
      llegar con el **Tab** a todos los controles, y **volver**.
- [ ] Los **diálogos** se abren, se leen, se cierran con su botón y con **Escape**, y sus botones
      están **a la vista**.
- [ ] Las **cinco** condiciones se fuerzan **de verdad** (incluida la de **640 × 360**).
- [ ] Los defectos encontrados **se han arreglado** (no se ha «arreglado» el test para que pase).
- [ ] `make check`, `make app-check` y `make app-e2e` pasan.

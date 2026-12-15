---
id: UIX.8
titulo: La red de seguridad (el error boundary alrededor de cada pantalla y de toda la app) y la espera de 15 s
estado: pendiente
quien: flash
padre: UIX
depende: UIX.6
intentos: 0
reintentos: 3
criterio: make check && make app-check && make app-test && make app-textos && test -f app/src/ui/limite-error.tsx && grep -qF 'export function LimiteDeError' app/src/ui/limite-error.tsx && grep -qF 'Algo ha fallado al mostrar esta pantalla. Tus datos están bien.' app/src/i18n/es.ts && grep -qF 'Volver al inicio' app/src/i18n/es.ts && grep -qF 'Recargar' app/src/i18n/es.ts && grep -qF 'LimiteDeError' app/src/main.tsx && grep -qF 'LimiteDeError' app/src/App.tsx && grep -qF '15_000' app/src/pantallas/estados.tsx && grep -qF 'comun.reintentar' app/src/pantallas/estados.tsx && grep -q 'un error al pintar una pantalla sale el aviso y se puede volver' app/e2e/red-de-seguridad.spec.ts
---

# La red de seguridad y la espera de 15 s

## Objetivo

Dos cosas de «la app es usable siempre»:

1. **Una red de seguridad** (error boundary de React): **una** alrededor de **cada pantalla** y
   **otra** alrededor de **toda la app**. Si algo falla al pintar, **no se queda en blanco**: sale
   un aviso con salida («Volver al inicio», o «Recargar» si falla el inicio). El error **se apunta
   en la consola**.
2. **Ningún estado de carga se queda para siempre**: a los **15 s** sale un aviso con «Reintentar».

Y el **e2e** que fuerza un error al pintar una pantalla: sale el aviso y «Volver al inicio»
funciona.

## Contexto

- **Skills que hay que leer antes de tocar nada**:
  - `.opencode/skills/cdc-ux/SKILL.md` — «Usable siempre (lo primero de todo)»: «Un fallo nunca
    deja la pantalla en blanco» y «Ninguna carga es eterna».
  - `.opencode/skills/cdc-frontend/SKILL.md` — los cuatro estados de una pantalla (el de «cargando»
    tiene que poder acabar en algo).
  - `.opencode/skills/cdc-textos/SKILL.md` — **los textos, letra por letra**; solo en `es.ts`.
  - `.opencode/skills/cdc-accesibilidad/SKILL.md` — **obligatoria**: el aviso tiene que ser
    alcanzable con el teclado y tener el foco visible.
- **Lo que hay hoy**:
  - `app/src/main.tsx` (19 líneas):
    ```tsx
    createRoot(document.getElementById("raiz")!).render(
      <StrictMode>
        <ProveedorIdioma>
          <ProveedorSesion>
            <App />
            <AvisoCookies />
          </ProveedorSesion>
        </ProveedorIdioma>
      </StrictMode>,
    );
    ```
  - `app/src/App.tsx` (160 líneas): `App()` (el estado del dispositivo: `cargando`, `sinCuenta`,
    `bloqueada`, `archivo`, `abierta`) y **`Dentro()`** (línea 61), que **devuelve la pantalla** de
    la ruta actual: hay **26** ramas (`/`, `/casas`, `/crear-casa`, `/cuenta`, `/gastos`, `/pagos`,
    `/te-han-anadido/:id`, `/casa/:id`, `/casa/:id/gastos`, `/casa/:id/gasto/nuevo/reparto`,
    `/casa/:id/gasto/nuevo`, `/casa/:id/gasto/:expenseId/aceptar`,
    `/casa/:id/gasto/:expenseId/editar`, `/casa/:id/gasto/:expenseId/pagado/:periodo`,
    `/casa/:id/gasto/:expenseId/corregir-nombre/pendiente`,
    `/casa/:id/gasto/:expenseId/corregir-nombre`, `/casa/:id/correccion/:correctionId`,
    `/casa/:id/gasto/:expenseId/precio-sugerido`, `/casa/:id/gasto/:expenseId`,
    `/casa/:id/cargo/:chargeId/pagar/origen`, `/casa/:id/cargo/:chargeId/pagar/entre-varios`,
    `/casa/:id/cargo/:chargeId/pagar/sobra`, `/casa/:id/cargo/:chargeId/pagar`,
    `/casa/:id/cargo/:chargeId`, `/casa/:id/reservas`, `/casa/:id/reservas/nueva`,
    `/casa/:id/reservas/:reserveId/apartar`, `/casa/:id/reservas/:reserveId/emergencia`,
    `/casa/:id/miembros`, `/casa/:id/porcentajes`, `/casa/:id/editar`, `/casa/:id/anadir`,
    `/casa/:id/miembro/:userId/plan`, `/casa/:id/miembro/:userId`, y el `return <MisCasas />` final).
  - `app/src/pantallas/estados.tsx` (24 líneas):
    ```tsx
    export function Cargando() {
      const { t } = useT();
      return <p className="t-cuerpo t-secundario" role="status" aria-live="polite">{t("comun.cargando")}</p>;
    }

    export function ErrorDeCarga({ error, onReintentar }: { error: unknown; onReintentar: () => void }) {
      const { t, error: textoDeError } = useT();
      return (
        <>
          <Aviso>{textoDeError(error)}</Aviso>
          <Boton tipo="secundario" onClick={onReintentar}>{t("comun.reintentar")}</Boton>
        </>
      );
    }
    ```
    - `Cargando` se usa en **14** sitios (`grep -rn "<Cargando" app/src/pantallas/`).
  - `app/src/ui/componentes.tsx`: `Aviso` (con `role="alert"`), `Boton`, `Ventana`, `BarraPrincipal`.
  - `app/src/i18n/es.ts`: las claves `comun.error` («Algo ha fallado. Vuelve a intentarlo.») y
    `comun.reintentar` («Reintentar») **ya existen**.
  - `app/src/rutas.tsx`: `ir(ruta)` (pone el `hash`) y `volver(alternativa)`.
- **La decisión de la épica** (`tasks/UIX-la-app-con-la-pasada-de-ux.md`, punto 9) y de
  `tasks/UIX-notas.md`, puntos 7 y 8.

## Ficheros

- `app/src/ui/limite-error.tsx` — **nuevo**: el `LimiteDeError`.
- `app/src/main.tsx` — **se toca**: el `LimiteDeError` de toda la app.
- `app/src/App.tsx` — **se toca**: el `LimiteDeError` de cada pantalla.
- `app/src/pantallas/estados.tsx` — **se toca**: `Cargando` (la espera de 15 s).
- `app/src/i18n/es.ts` — **se toca**: las claves de la red de seguridad.
- `app/e2e/red-de-seguridad.spec.ts` — **nuevo**: el e2e que fuerza un error.

**No** se tocan: `app/src/ui/componentes.tsx`, `app/src/pantallas/*` (salvo `estados.tsx`),
`app/src/i18n/ca.ts`, `app/src/i18n/en.ts`, `app/src/rutas.tsx`, `app/src/sesion.tsx`, los **otros**
recorridos de `app/e2e/`, ni nada de `core/` o `design/`.

## Contrato

### 1 · Las claves nuevas de `app/src/i18n/es.ts` (textos **literales** de la épica)

| Clave | Texto |
|---|---|
| `error.pantalla` | `Algo ha fallado al mostrar esta pantalla. Tus datos están bien.` |
| `error.pantalla.boton` | `Volver al inicio` |
| `error.app` | `Algo ha fallado al mostrar esta pantalla. Tus datos están bien.` |
| `error.app.boton` | `Recargar` |

**Ojo**: el texto de `error.app` **es el mismo** que el de `error.pantalla` (la épica da **un solo**
texto para los dos casos, y solo cambia el **botón**). Las **dos** claves existen para que cada
caso pueda cambiar su texto sin tocar el otro.

**Solo en `es.ts`**: `ca.ts` y `en.ts` **no se tocan**. `make app-textos` **no falla** por que
falten (dice que faltan); **pero** sí falla si sobra alguna. Como las claves son **nuevas**, **no
sobra ninguna**.

**Las traducciones que da la épica** (para que el principal las copie cuando toca):

| Clave | ca | en |
|---|---|---|
| `error.pantalla` | `Alguna cosa ha fallat en mostrar aquesta pantalla. Les teves dades estan bé.` | `Something went wrong showing this screen. Your data is safe.` |
| `error.pantalla.boton` | `Tornar a l'inici` | `Back to home` |
| `error.app.boton` | `Tornar a carregar` | `Reload` |

### 2 · `app/src/ui/limite-error.tsx` (nuevo)

```tsx
// La red de seguridad: si algo falla al pintar, no se queda en blanco.
//
// Un error boundary de React: atrapa el fallo de los hijos, lo apunta en la
// consola y pinta un aviso con salida (volver al inicio, o recargar).
import { Component, type ErrorInfo, type ReactNode } from "react";
import { useT } from "../i18n/index.tsx";
import { Aviso, Boton } from "./componentes.tsx";

interface Props {
  /** Lo que envuelve. */
  children: ReactNode;
  /**
   * Si es `true`, el aviso es el de toda la app (el botón recarga en vez de
   * volver al inicio).
   */
  todaLaApp?: boolean;
}

interface Estado {
  /** El error que ha fallado (si lo hay). */
  error: Error | null;
}

export class LimiteDeError extends Component<Props, Estado> {
  // El error de un boundary es siempre el mismo: se guarda en el estado.
  override state: Estado = { error: null };

  static getDerivedStateFromError(error: Error): Estado {
    return { error };
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    // El error se apunta en la consola: si no, no hay forma de saber qué pasó.
    console.error(error, info.componentStack);
  }

  override render(): ReactNode {
    const { error } = this.state;
    if (error === null) return this.props.children;
    return <AvisoDeError todaLaApp={this.props.todaLaApp === true} />;
  }
}

/** El aviso del error: qué pasó y cómo salir. */
function AvisoDeError({ todaLaApp }: { todaLaApp: boolean }): JSX.Element {
  const { t } = useT();
  return (
    <main className="ventana ventana--acceso">
      <div className="tarjeta-acceso">
        <h1 className="t-titulo-pantalla">{t("error.pantalla")}</h1>
        <Aviso>{t("error.pantalla")}</Aviso>
        {todaLaApp
          ? (
            <Boton ancho onClick={() => window.location.reload()}>{t("error.app.boton")}</Boton>
          )
          : (
            <Boton
              ancho
              onClick={() => {
                // Al inicio y con una recarga: la pantalla que ha fallado se
                // queda montada (el aviso la sustituye), así que solo cambiar
                // el hash no volvería a pintar el inicio.
                window.location.hash = "/";
                window.location.reload();
              }}
            >
              {t("error.pantalla.boton")}
            </Boton>
          )}
      </div>
    </main>
  );
}
```

- **Es una clase** (React no tiene `componentDidCatch` en los hooks: hay que usar la clase, o el
  paquete `@react-error-boundary`, que **no** se puede añadir: la app **no** añade dependencias).
- **`LimiteDeError` es una clase exportada**, con `Props` y `Estado`.
- **El error se apunta en la consola**: `console.error(error, info.componentStack)` en
  `componentDidCatch`.
- **El aviso**: el texto de `error.pantalla` va **en el `<h1>`** (para que el lector de pantalla
  sepa qué pasó) **y** en un `Aviso` (el aviso visual, con `role="alert"`).
  - **Ojo**: `useT()` **necesita** el `ProveedorIdioma`: el `LimiteDeError` de **toda la app** va
    **dentro** de `ProveedorIdioma` (en `main.tsx`), y el de **cada pantalla**, también (están
    dentro de `App`, que está dentro del proveedor). **Si el `LimiteDeError` de toda la app
    estuviera **fuera** del `ProveedorIdioma`, `useT()` **fallaría** (y el error boundary
    **no** atrapa los errores del render de su propio aviso).
- **Los botones**:
  - el de **cada pantalla**: pone el `hash` en `"/"` **y recarga**, con el texto
    `t("error.pantalla.boton")` («Volver al inicio»),
  - el de **toda la app**: `window.location.reload()`, con el texto `t("error.app.boton")`
    («Recargar»).
- **La ruta del inicio** es `"/"` (la de `Dentro()`: si hay una casa guardada, la casa; si no,
  `MisCasas`).

### 3 · Dónde va cada `LimiteDeError`

- **Alrededor de toda la app** (en `app/src/main.tsx`):
  ```tsx
  <StrictMode>
    <ProveedorIdioma>
      <ProveedorSesion>
        <LimiteDeError todaLaApp>
          <App />
          <AvisoCookies />
        </LimiteDeError>
      </ProveedorSesion>
    </ProveedorIdioma>
  </StrictMode>
  ```
  - Va **dentro** de `ProveedorIdioma` (para que el aviso pueda usar `useT()`) y **dentro** de
    `ProveedorSesion` (para que el error de la sesión también se atrape).
  - **`todaLaApp`**: su botón es «Recargar».
- **Alrededor de cada pantalla** (en `app/src/App.tsx`, `Dentro()`): la forma más limpia es
  envolver **todo** lo que `Dentro()` devuelve:
  ```tsx
  function Dentro() {
    const ruta = useRuta();
    return <LimiteDeError>{pantallaDe(ruta)}</LimiteDeError>;
  }

  /** La pantalla de la ruta. */
  function pantallaDe(ruta: string): ReactNode {
    // …las 26 ramas, tal cual (con `return <Gastos />`, etc.)
  }
  ```
  - **Ojo**: `pantallaDe` **devuelve** un `ReactNode` (no JSX): el tipo de retorno es
    `ReactNode` (importado de `react` en `App.tsx`).
  - `Dentro()` **sigue** siendo la función que se llama desde `App()`.
  - **Alternativa equivalente** (si el revisor la prefiere): envolver cada rama. La de un solo
    `LimiteDeError` alrededor de `pantallaDe` es **menos repetitiva** y **cumple** lo que dice la
    épica («una alrededor de **cada pantalla**»: cada pantalla está dentro de **una** red).

### 4 · La espera de 15 s (en `app/src/pantallas/estados.tsx`)

- **`Cargando`** pasa a saber reintentar y **avisa** a los 15 s:
  ```tsx
  export function Cargando({ onReintentar }: { onReintentar?: () => void }): JSX.Element {
    const { t } = useT();
    const [esperando, setEsperando] = useState(false);

    useEffect(() => {
      // A los 15 s, si sigue cargando, sale un aviso con salida: una carga
      // eterna es un callejón sin salida.
      const reloj = setTimeout(() => setEsperando(true), 15_000);
      return () => clearTimeout(reloj);
    }, []);

    if (esperando) {
      return (
        <>
          <Aviso>{t("comun.error")}</Aviso>
          <Boton
            tipo="secundario"
            onClick={() => (onReintentar ?? (() => window.location.reload()))}
          >
            {t("comun.reintentar")}
          </Boton>
        </>
      );
    }
    return <p className="t-cuerpo t-secundario" role="status" aria-live="polite">{t("comun.cargando")}</p>;
  }
  ```
  - **El aviso** dice `t("comun.error")` («Algo ha fallado. Vuelve a intentarlo.») y el botón es
    `t("comun.reintentar")` («Reintentar»): **las dos claves ya existen**, **no** hay claves
    nuevas.
  - **El botón**:
    - si se le pasó `onReintentar`, lo llama,
    - si no, **recarga** la página (`window.location.reload()`).
  - **El temporizador se limpia** al desmontar (para no avisar de una pantalla que ya no está).
    - **Ojo**: si la carga termina, la pantalla **cambia** (ya no pinta `Cargando`) y el componente
      **se desmonta**: el `clearTimeout` lo limpia. **Correcto**.
  - **La prop es opcional**, así que **ninguna de las 14 pantallas** que usan `Cargando` cambia.

### 5 · El e2e `app/e2e/red-de-seguridad.spec.ts` (nuevo)

- **El test** (nombre literal): **`un error al pintar una pantalla sale el aviso y se puede volver`**.
- **Cómo se fuerza el error** (sin tocar el código de la app): con `page.addInitScript`, que
  **rompe** `localStorage.getItem` **justo antes** de que la app arranque:
  ```ts
  await page.addInitScript(() => {
    // La app falla al pintar la pantalla de la casa: el getter de
    // `localStorage` lanza. Así el error boundary hace su trabajo.
    const original = Storage.prototype.getItem;
    Storage.prototype.getItem = function (clave: string): string | null {
      if (clave === "cuentasdecasa.casa") throw new Error("falla de prueba");
      return original.call(this, clave);
    };
  });
  ```
  - **Por qué `localStorage.getItem`**: la pantalla de la casa lo llama en `casaActual()`
    (`app/src/pantallas/casas.tsx`, línea 28) **dentro del render**: si lanza, la pantalla **falla
    al pintar**, que es exactamente lo que el error boundary debe atrapar.
  - **Ojo**: el `addInitScript` se pone **después** de crear la cuenta y la casa (que **también**
    usan `localStorage`), **antes** de ir a la pantalla de la casa.
- **Lo que el test comprueba**:
  1. Se crea la cuenta y la casa (`crearCuenta`, `crearCasa` de `app/e2e/ayudas.ts`).
  2. Se **rompe** `localStorage.getItem` con `page.addInitScript`.
  3. Se va a la pantalla de la casa (`page.goto("/#/casa/<id>")`).
  4. Sale el **aviso**: `await expect(page.getByText(t["error.pantalla"])).toBeVisible()`.
  5. Sale el botón **«Volver al inicio»**: `await expect(page.getByRole("button", { name:
     t["error.pantalla.boton"] })).toBeVisible()`.
  6. Se **pulsa** y se llega al **inicio**: `await page.getByRole("button", { name:
     t["error.pantalla.boton"] }).click();` y
     `await expect(page.getByRole("navigation", { name: t["pestanas.etiqueta"] })).toBeVisible()`
     (la barra de pestañas: es la del inicio) **o** `await expect(page).toHaveURL(/#\//)`.
  7. **Ojo**: el `console.error` del error boundary **cuenta** como error de consola: el test
     **no** usa `sinErrores` (el error del boundary **es** un error de consola **esperado**).

## Requisitos

1. `app/src/ui/limite-error.tsx` **existe** y exporta **`LimiteDeError`** (una clase, con las
   props `children` y `todaLaApp`).
2. El error **se apunta en la consola** (`console.error` en `componentDidCatch`).
3. Cuando algo falla, **no se queda en blanco**: sale un aviso con el texto `error.pantalla` y un
   botón.
4. El botón de **cada pantalla** es **«Volver al inicio»** (`error.pantalla.boton`) y **lleva** al
   inicio (el `hash` a `/` y una recarga).
5. El botón de **toda la app** es **«Recargar»** (`error.app.boton`).
6. El `LimiteDeError` de **cada pantalla** envuelve **todas** las pantallas de `Dentro()` (las 26
   ramas), y el de **toda la app** envuelve `<App />` en `main.tsx`.
7. Las **cuatro** claves nuevas (`error.pantalla`, `error.pantalla.boton`, `error.app`,
   `error.app.boton`) están **solo** en `es.ts`, con los textos **exactos** de la tabla.
8. `Cargando` **avisa a los 15 s** con un aviso y un botón «Reintentar», y el temporizador **se
   limpia** al desmontar.
9. `Cargando` **acepta** una prop `onReintentar` **opcional** (ninguna pantalla cambia).
10. `app/e2e/red-de-seguridad.spec.ts` **existe**, con el test `un error al pintar una pantalla sale
    el aviso y se puede volver`, y **pasa**.
11. `make app-e2e` (los **cinco** recorridos) **pasa**.
12. Los comentarios del código están en **castellano** y explican el porqué.

## Verificación

`make check && make app-check && make app-test && make app-textos && make app-e2e`.

- `make check` sale con **0**.
- `make app-check` sale con **0**.
- `make app-test` sale con **0** fallos.
- `make app-textos` **no falla** y dice que faltan las **cuatro** claves nuevas en `ca` y en `en`.
- `make app-e2e` **pasa**: los **cinco** recorridos (los cuatro de antes y el nuevo
  `red-de-seguridad`).

## Fuera de alcance

- **El e2e de alcance** (llegar a cada pantalla pulsando, con el teclado, y volver): es de **UIX.10**.
- **El e2e de estrés visual**: es de **UIX.7**.
- **El diálogo con alto máximo** y el desplazamiento por dentro (leer hasta el final): es de
  **UIX.9**.
- **Los textos de `ca.ts` y `en.ts`**: los traduce el principal por tandas (la tabla de
  traducciones está en el contrato, para cuando toque).
- **Los botones «atrás»** de cada pantalla: **ya están** (`BarraConVolver`): esta subtarea **no**
  añade ninguno.
- **Los diálogos con «Entendido»**: son de **UIX.4** (y no hay ninguno en la app).
- **La red de seguridad de `Promise` rejections**: no hace falta (las cargas ya tienen su estado de
  error, `ErrorDeCarga`).

## Informe

Los ficheros tocados, el `LimiteDeError` (con su firma), dónde va cada red, la espera de 15 s, el e2e
(con cómo se fuerza el error), y la salida de `make check`, `make app-check`, `make app-test`,
`make app-textos` y `make app-e2e`.

## Revisión (MiniMax‑M3)

- [ ] `LimiteDeError` existe, es una **clase** y **exporta** el componente.
- [ ] El error **se apunta en la consola** (`console.error`).
- [ ] **Cada pantalla** de `Dentro()` está dentro de **una** red, y la app entera está dentro de
      **otra**.
- [ ] El aviso **no** se queda en blanco: sale el texto y el botón.
- [ ] El botón de cada pantalla es **«Volver al inicio»** y **funciona** (el e2e lo comprueba).
- [ ] El botón de toda la app es **«Recargar»**.
- [ ] Las **cuatro** claves están **solo** en `es.ts`, con los textos **literales** de la épica
      (comprobados con `grep -F`, no a ojo).
- [ ] `Cargando` avisa a los **15 s** y el temporizador **se limpia** al desmontar.
- [ ] El e2e de la red de seguridad **existe** y **pasa**.
- [ ] `make check`, `make app-check`, `make app-test`, `make app-textos` y `make app-e2e` pasan.

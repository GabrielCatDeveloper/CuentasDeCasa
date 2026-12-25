---
id: UI3.12
titulo: El README de la app al día: los saldos, la cuota y la cuenta personal
estado: pendiente
quien: flash
padre: UI3
depende: UI3.2 UI3.3 UI3.4 UI3.5 UI3.6 UI3.7 UI3.8 UI3.9 UI3.10 UI3.11 OD15 OD16 RD
intentos: 0
reintentos: 3
criterio: make check && make app-check && grep -qF 'Las pantallas que hay' app/README.md && grep -qF '11 · Lo que te toca y los saldos' app/README.md && grep -qF '13 · Roles, tesorero y salir de una casa' app/README.md && grep -qF '15 · Le presto dinero a alguien que no usa la app' app/README.md && grep -qF '16 · Una deuda con alguien de casa' app/README.md && grep -q 'e2e/saldos.spec.ts' app/README.md && grep -q 'e2e/cuenta-personal.spec.ts' app/README.md && ! grep -qF 'es de **UI3**' app/README.md
---

# El README de la app al día (los saldos y la cuenta personal)

## Objetivo

Que `app/README.md` diga **qué pantallas hay** después de UI3 y **qué falta**, con precisión: los
recorridos nuevos (11, 13, 15 y 16), las pantallas de cada uno, dónde está la cuenta personal y qué
sigue pendiente.

## El plano (OpenDesign)

El diseño de estas pantallas vive en **OpenDesign** (proyecto `cuentas-de-casa-cff0`, design system
`user:cuentas-de-casa`):

- **El artefacto es el plano.** Se exporta a React y se adapta al backend: la pantalla habla con
  `core/` por `useSesion()` y el `LocalClient`; **nada de `fetch` directo** y **nada de lógica de
  dinero en la interfaz**.
- **La marca y los tokens** están en `design/opendesign/DESIGN.md` y `design/opendesign/tokens.css`
  (los mismos nombres y valores que los de `app/src/estilos/tokens.css`).
- **El prototipo de OpenPencil** (`design/build/*.js` y `design/opendesign/referencia/*.png`) queda como
  la memoria de cómo se inventó y como referencia de detalle: **el diseño que manda es el de
  OpenDesign**.
- **Esta tarea no empieza hasta que su tarea `OD` está hecha** (el artefacto existe en
  OpenDesign). Se comprueba con `bash design/opendesign/scripts/artefactos.sh <slug>…`.

## Contexto

- **Skills que hay que leer antes de tocar nada**:
  - `.opencode/skills/cdc-frontend/SKILL.md` — cómo está construida la app (lo que el README
    describe).
  - `.opencode/skills/cdc-textos/SKILL.md` — los textos del README son del principal: **copia** lo que
    haya en el README y en los ficheros, **no inventes** descripciones nuevas.
- **Lo que hay hoy** (`app/README.md`): los apartados «Cómo está hecho», «Las pantallas que hay»,
  «Los porcentajes», «Las escalas de texto», «Idiomas», «Accesibilidad (WCAG 2.2 AA)», «Lo legal» y
  «Lo que falta».
- **Lo que hay después de UI3** (las subtareas de esta épica):
  - **Componentes** (**UI3.1**): `Opcion` (la opción única), `BotonPequeno`, `EstadoVacio` y
    `FilaSaldo`.
  - **La cuota** (**UI3.2**): «Tu cuota» y «Lo que me sobre».
  - **Poner dinero** (**UI3.3**): «Poner dinero en el bote» y «Aportación por confirmar».
  - **La casa con saldos** y **«Saldos»** (**UI3.4**): la tarjeta de la casa pasa a usar la cuota
    (`client.quota`); «Saldos» es la pantalla de los saldos de la casa.
  - **El saldo de una persona** y **«Devolver lo que sobra»** (**UI3.5**).
  - **Los roles** (**UI3.6**): «Mi rol», «Salir de la casa» y los tres diálogos («No puedes dejar de
    ser admin», «No puedes salir», «No puedes salir con saldo»).
  - **La cuenta personal** (**UI3.7**): «Mis deudas» y «Sin deudas».
  - **Los contactos** (**UI3.8**): «Contactos», «Nuevo contacto» y el diálogo «No se puede borrar el
    contacto».
  - **Apuntar una deuda** (**UI3.9**).
  - **El detalle de una deuda** (**UI3.10**): «Deuda» y «Deuda por aceptar».
  - **Las devoluciones** (**UI3.11**): «Apuntar una devolución», «Devolución demasiado grande» (el
    mismo formulario, con el importe en error) y «Devolución por confirmar».
- **Los recorridos** (`app/e2e/`), después de UI3:
  - `app/e2e/saldos.spec.ts` (**UI3.2**, **UI3.3**, **UI3.4**, **UI3.5**, **UI3.6**),
  - `app/e2e/cuenta-personal.spec.ts` (**UI3.7**, **UI3.8**, **UI3.9**, **UI3.10**, **UI3.11**).

## Ficheros

- `app/README.md` — **se toca**: el apartado de las pantallas, el de la accesibilidad y el de lo que
  falta.

**No** se toca **nada más**: ni el código, ni los tests, ni `core/`, ni `tasks/`.

## Contrato

### En `app/README.md` (se toca)

**1. Se actualiza** la tabla del apartado **«Las pantallas que hay»**: se **añaden** estas filas (en
el orden de los recorridos del prototipo), **ajustando el texto a lo que haya quedado realmente**
(mira `app/src/pantallas/` y `app/src/rutas.tsx` **antes** de escribirla):

```markdown
| 11 · Lo que te toca y los saldos | Casa con saldos, tu cuota, lo que me sobre, poner dinero, aportación por confirmar, casa al día, saldos, saldo de una persona, devolver lo que sobra |
| 13 · Roles, tesorero y salir de una casa | Mi rol, salir de la casa, no puedes dejar de ser admin, no puedes salir, no puedes salir con saldo |
| 15 · Le presto dinero a alguien que no usa la app | Sin deudas, contactos, nuevo contacto, apuntar una deuda, deuda, no se puede borrar el contacto |
| 16 · Una deuda con alguien de casa | Apuntar una deuda (lo ve Bea), mis deudas, deuda por aceptar, apuntar una devolución, devolución demasiado grande, devolución por confirmar |
```

- Si alguna pantalla de esas filas **no** está, **no** la pongas; si hay alguna que **no** está en
  la tabla, **añádela**.
- La tabla que ya hay (los recorridos 1–6, 7, 8, 9, 10, 10b, 18, 19 y «Porcentajes») **se queda**.

**2. Se añade** un apartado nuevo **«La cuota y los saldos»** (después de «Los porcentajes»), con
esto (copiado de lo que hacen las pantallas):

- La **cuota** del mes la calcula el núcleo (`client.quota.get`): lo que le toca poner a cada
  persona, lo que tenía a favor al acabar el mes anterior y lo que ya ha puesto.
- La **tarjeta de la casa** (la de «Aún tienes que poner en el bote») usa la cuota, **no** el saldo.
- Los **saldos**, el **excedente** (lo que sobra: descontarlo del mes siguiente o que lo devuelvan)
  y las **deudas** los calcula el núcleo: la interfaz los enseña con `euros()` y el signo (`+` y `−`).
- Con la opción **«Cada uno ve solo lo suyo»** (`ownOnly`), «Saldos» enseña **solo lo propio**: no
  hay totales calculados con lo de los demás.
- La **cuota del mes** se pide al núcleo, y lo que sobra se cambia con `members.setSurplus`.

**3. Se añade** un apartado nuevo **«La cuenta personal»**, con esto:

- La cuenta personal es **privada**: solo la ve quien la lleva (está en la pestaña **«Cuenta»**,
  junto a «Tu cuenta», pero es **otra pantalla**).
- Es lo que una persona debe o le deben **por fuera de la casa**: los **contactos** (gente que no
  usa la app) y las **deudas** con personas o con contactos.
- Su API es la de `core/README.md` («La cuenta personal en local»): `client.contacts`,
  `client.debts` y `client.account.summary()`.
- Las deudas con un contacto **nacen abiertas** (un contacto no puede aceptarlas); las deudas con
  otra persona **nacen pendientes** de que la otra parte las acepte.

**4. Se actualiza** el apartado **«Accesibilidad (WCAG 2.2 AA)»**: el párrafo que dice lo que se
comprobó **menciona los recorridos nuevos**:

```markdown
También se comprueban los recorridos de los gastos (`app/e2e/gastos.spec.ts`), del mes
(`app/e2e/mes.spec.ts`), de los porcentajes (`app/e2e/porcentajes.spec.ts`), de los saldos
(`app/e2e/saldos.spec.ts`) y de la cuenta personal (`app/e2e/cuenta-personal.spec.ts`), en los tres
idiomas y en claro y oscuro: 0 fallos.
```

**5. Se reescribe** el apartado **«Lo que falta»**, con lo que **de verdad** falta después de UI3:

- **Sincronizar**: la app trabaja en un dispositivo solo (popdata sin red). Juntar la cuenta con
  popdata es de **UI4**.
- **Los ingresos y el reparto por ingresos**: el núcleo los trae cifrados y **nadie los ve**; lo que
  falta es el cálculo de «lo que costó la última vez» (el precio sugerido) en el núcleo.
- **Entrar con el archivo de recuperación**, el contacto de confianza y las invitaciones con código
  (de **UI4**).
- **Los precios por temporada** de los gastos variables.
- Lo que **UI3** deja sin pantalla (si lo hay): **cópialo de `tasks/UI3-notas.md`** (no lo inventes).

**6. Se quitan** de «Lo que falta» las tres líneas que dicen que la cuenta personal, los saldos y la
cuota son de **UI3** (ya **no** lo son).

## Requisitos

1. `app/README.md` tiene la tabla de las pantallas **actualizada**, con las **cuatro** filas nuevas, y
   la tabla **coincide** con lo que hay en `app/src/pantallas/` y en `app/src/rutas.tsx`.
2. El README explica **la cuota y los saldos** (qué los calcula el núcleo, el signo, y el «cada uno ve
   solo lo suyo»).
3. El README explica **la cuenta personal** (que es privada, dónde está, qué es y con qué API).
4. El apartado de accesibilidad menciona los **dos** recorridos nuevos (con sus rutas exactas).
5. El apartado «Lo que falta» **no** dice que la cuenta personal, los saldos ni la cuota estén
   pendientes (ya **no** lo están) y no dice que sean «de **UI3**».
6. Los **textos** del README son **los del código y de las pantallas**: **no inventes** descripciones.
7. **No se toca ningún otro fichero**.

## Verificación

- `make check && make app-check` salen con **0**.
- `grep -qF 'Las pantallas que hay' app/README.md` → **sí**.
- `grep -qF '11 · Lo que te toca y los saldos' app/README.md` → **sí**.
- `grep -qF '13 · Roles, tesorero y salir de una casa' app/README.md` → **sí**.
- `grep -qF '15 · Le presto dinero a alguien que no usa la app' app/README.md` → **sí**.
- `grep -qF '16 · Una deuda con alguien de casa' app/README.md` → **sí**.
- `grep -q 'e2e/saldos.spec.ts' app/README.md` y `grep -q 'e2e/cuenta-personal.spec.ts'
  app/README.md` → **sí**.
- `grep -qF 'es de **UI3**' app/README.md` → **no**.
- La tabla de las pantallas **coincide** con `app/src/pantallas/` (a ojo, y con
  `ls app/src/pantallas/`).

## Fuera de alcance

- **El `README` del núcleo** (`core/README.md`): lo actualiza el principal.
- **El `ESTADO.md`**: lo actualiza el principal.
- **El `ROADMAP.md`**: no se toca.
- **El código**: no se toca.
- **`app/e2e/alcance.spec.ts`**: la lista de pantallas que hay que recorrer **la actualiza** la
  subtarea que añade cada pantalla (cada pantalla nueva, su fila en `PANTALLAS` y su entrada en
  `RECORRIDO`); esta subtarea **no** la toca.

## Informe

El fichero tocado, la tabla de las pantallas que has puesto (y cómo has comprobado que coincide con
el código), y la salida de `make check` y `make app-check`.

## Revisión (MiniMax‑M3)

- [ ] El README tiene el apartado «Las pantallas que hay» y la tabla **coincide** con
      `app/src/pantallas/` y con `app/src/rutas.tsx` (no hay pantallas de más ni de menos).
- [ ] El README explica la cuota y los saldos (el núcleo los calcula, el signo, el «cada uno ve solo
      lo suyo»).
- [ ] El README explica la cuenta personal (privada, en la pestaña «Cuenta», con su API).
- [ ] El apartado de accesibilidad menciona los dos recorridos nuevos con sus rutas.
- [ ] «Lo que falta» **no** dice que la cuenta personal, los saldos ni la cuota estén pendientes, ni
      dice «es de **UI3**».
- [ ] **No** se ha tocado ningún otro fichero.

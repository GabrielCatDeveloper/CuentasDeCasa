---
id: UI2.17
titulo: El README de la app al día: qué pantallas hay y qué falta
estado: hecha
quien: flash
padre: UI2
depende: UI2.1 UI2.2 UI2.3 UI2.4 UI2.5 UI2.6 UI2.7 UI2.8 UI2.9 UI2.10 UI2.11 UI2.12 UI2.13 UI2.14 UI2.15 UI2.16
intentos: 1
reintentos: 3
criterio: make check && make app-check && grep -qF 'Las pantallas que hay' app/README.md && grep -qF 'La lista de gastos' app/README.md && grep -qF 'El mes de la casa' app/README.md && grep -qF 'Los porcentajes' app/README.md && grep -qF 'Lo que falta' app/README.md && grep -q 'e2e/gastos.spec.ts' app/README.md && grep -q 'e2e/mes.spec.ts' app/README.md && grep -q 'e2e/porcentajes.spec.ts' app/README.md && ! grep -qF 'pronto' app/README.md
---

# El README de la app al día

## Objetivo

Que `app/README.md` diga **qué pantallas hay** (después de UI2) y **qué falta**, con precisión: los
recorridos que se han hecho, las pantallas que hay en cada uno y lo que sigue pendiente.

## Contexto

- **Skills que hay que leer antes de tocar nada**:
  - `.opencode/skills/cdc-frontend/SKILL.md` — cómo está construida la app (lo que el README
    describe).
  - `.opencode/skills/cdc-textos/SKILL.md` — los textos del README son del principal: **copia** lo que
    haya en el README y en los ficheros, **no inventes** descripciones nuevas.
- **Lo que hay hoy** (`app/README.md`, 65 líneas): cuatro apartados:
  - «Cómo está hecho» (la pila, `src/sesion.tsx`, `src/almacen/indexeddb.ts`, `src/ui/`,
    `src/estilos/tokens.css`, `src/pantallas/`, `src/rutas.tsx`),
  - «Idiomas»,
  - «Accesibilidad (WCAG 2.2 AA)»,
  - «Lo legal»,
  - «Lo que falta (depende del núcleo)».
- **Lo que hay después de UI2** (las subtareas de esta épica):
  - **Núcleo** (**UI2.1** y **UI2.2**): `House` gana `ownOnly` y `shares`; `Expense` gana `split`;
    los porcentajes de la casa **se guardan** (el suceso `house_shares_changed` se pliega) y el reparto
    por porcentajes **funciona**; cada gasto **guarda** su reparto y el reparto de sus cargos lo
    respeta.
  - **Componentes** (**UI2.3**): `FilaGasto`, `SelectorOpciones`, `Contador`, `DistintivoEstado`,
    `FilaPersona`, `FilaMes`, `TarjetaImporte` y `Casilla`.
  - **Porcentajes y «Editar la casa»** (**UI2.4**): la pantalla de porcentajes, la fila
    «Porcentajes» y el interruptor «Cada uno ve solo lo suyo».
  - **Pestañas** (**UI2.5** y **UI2.6**): «Gastos» es la lista de gastos de la casa actual y «Pagos»
    es el mes de la casa actual.
  - **Nuevo gasto** (**UI2.7**), **responsables y reparto** (**UI2.8**).
  - **Cambiar un gasto** (**UI2.9**): el detalle, la edición, dejarlo y el mes ya pagado.
  - **El mes** (**UI2.10** y **UI2.11**): qué hacer con un cargo, marcarlo pagado, de dónde sale el
    dinero, el pago entre varios, lo que sobra, aplazar y eliminar.
  - **Las reservas** (**UI2.12**).
  - **Corregir el nombre de lo pagado** (**UI2.13**).
  - **El precio sugerido** (**UI2.14**).
  - **El plan de pagos** (**UI2.15**).
  - **«Te han añadido»** (**UI2.16**).
- **Los recorridos** (`app/e2e/`), después de UI2:
  - `app/e2e/acceso-y-casas.spec.ts` (el de UI1),
  - `app/e2e/porcentajes.spec.ts` (**UI2.4**),
  - `app/e2e/gastos.spec.ts` (**UI2.5**, **UI2.7**, **UI2.8**, **UI2.9**, **UI2.13**, **UI2.14**),
  - `app/e2e/mes.spec.ts` (**UI2.6**, **UI2.10**, **UI2.11**, **UI2.12**, **UI2.15**, **UI2.16**).

## Ficheros

- `app/README.md` — **se toca**: el apartado de las pantallas y el de lo que falta.

**No** se toca **nada más**: ni el código, ni los tests, ni `core/`, ni `tasks/`.

## Contrato

### En `app/README.md` (se toca)

**1. Se añade** un apartado nuevo **«Las pantallas que hay»**, con esta estructura (las **pantallas**
de cada recorrido, en el orden de los recorridos del prototipo):

```markdown
## Las pantallas que hay

Cada pantalla es una del prototipo (`design/build/`): su imagen está en `design/opendesign/referencia/`.

| Recorrido | Pantallas |
|---|---|
| 1–6 · La cuenta y las casas | Registro, entrar, cambiar la contraseña, entrar con el archivo, crear una casa, añadir a alguien, miembros, editar la casa |
| 7 · Me añaden a una casa | «Te han añadido» |
| 8 · Añadir un gasto | Sin gastos, nuevo gasto (fijo, variable, por temporadas y puntual), responsables y reparto, gasto por aceptar, te toca aceptar, rechazar el gasto, gastos |
| 9 · El mes | Este mes, qué hacemos con este pago, marcar como pagado, ¿de dónde ha salido el dinero?, pagado entre varios, ha sobrado, aplazar el pago, eliminar el pago, reservas, apartar dinero, usar en una emergencia |
| 10 · Cambiar un gasto | Gasto, editar gasto, dejar el gasto, gasto pagado |
| 10b · Corregir el nombre de algo pagado | Corregir el nombre, corrección pendiente, corrección por aprobar |
| 18 · El precio sugerido | Precio sugerido |
| 19 · Un plan de pagos | Plan de pagos, casa con plan de pagos |
| Porcentajes | Porcentajes |

Las pestañas **«Gastos»** y **«Pagos»** son la lista de gastos y el mes de la casa actual.
```

**Ajusta esa tabla a lo que haya quedado realmente** (mira `app/src/pantallas/` y `app/src/rutas.tsx`
**antes** de escribirla): si una pantalla de la tabla **no** está, **no** la pongas; si hay una que
**no** está en la tabla, **añádela**.

**2. Se añade** un apartado **«Los porcentajes»** (o se mete dentro de «Las pantallas que hay»),
diciendo:

- El reparto por porcentajes es **de la casa** (lo pone un admin) y **cada gasto puede cambiarlo**.
- Mientras nadie los cambie, el reparto es **exacto a partes iguales**.
- La lógica está en `app/src/reparto/porcentajes.ts` (`porIgual`, `maximo`, `sePuedeCambiar`,
  `cambiar`) y en `app/src/reparto/sobra.ts` (`reparteSobra`), con sus tests (`make app-test`).
- La opción **«Cada uno ve solo lo suyo»** (`ownOnly`): con ella, cada persona ve **solo lo suyo** y
  la caja del bote, **también a los admins**.

**3. Se actualiza** el apartado **«Accesibilidad (WCAG 2.2 AA)»**: el párrafo que dice lo que se
comprobó **menciona los recorridos nuevos**:

```markdown
Se comprobó con axe-core (WCAG 2.2 AA) en un recorrido entero (crear la cuenta → casa → miembros →
editar la casa → añadir a alguien → tu cuenta → bloquear y volver a entrar) en los tres idiomas y
en claro y oscuro: 0 fallos.

También se comprueban los recorridos de los gastos (`app/e2e/gastos.spec.ts`), del mes
(`app/e2e/mes.spec.ts`) y de los porcentajes (`app/e2e/porcentajes.spec.ts`), en los tres idiomas y
en claro y oscuro: 0 fallos.
```

**4. Se reescribe** el apartado **«Lo que falta»**, con lo que **de verdad** falta después de UI2
(copia de `tasks/UI2-notas.md` y de lo que dejan las subtareas):

- **Sincronizar**: la app trabaja en un dispositivo solo (popdata sin red). Juntar la cuenta con
  popdata es de **UI4**.
- **Los ingresos y el reparto por ingresos**: el núcleo los trae cifrados y **nadie los ve**; lo que
  falta es el cálculo de «lo que costó la última vez» (el precio sugerido) en el núcleo.
- **Entrar con el archivo de recuperación**, el contacto de confianza y las invitaciones con código
  (de **UI4**).
- **La cuenta personal** (deudas, contactos y devoluciones): es de **UI3**.
- **Los saldos y la cuota**: son de **UI3**.
- Los precios por temporada de los gastos variables: son de **UI3**.

**5. Se quita** la frase «Gastos, pagos, el mes, saldos y la cuenta personal: las pantallas del
prototipo D6–D9, cuando el núcleo local las tenga (L5, L6).» (esa parte **ya está**: el núcleo las
tiene y las pantallas **están**).

**6. Se quita** la palabra «pronto» del README (el criterio lo comprueba): la app ya no dice «Esta
parte de la app llegará pronto» en ninguna pantalla (la rama `Pronto` de `App.tsx` **desaparece** en
**UI2.6**).

## Requisitos

1. `app/README.md` tiene el apartado **«Las pantallas que hay»** con la tabla de las pantallas, que
   **coincide** con lo que hay en `app/src/pantallas/` y en `app/src/rutas.tsx`.
2. El README dice qué es **la lista de gastos** y qué es **el mes de la casa** (las dos pestañas).
3. El README explica **los porcentajes** (la casa, el gasto puede cambiarlos, el reparto equitativo
   mientras nadie los cambie y la lógica pura donde está) y la opción **«Cada uno ve solo lo suyo»**.
4. El apartado de accesibilidad menciona los **tres** recorridos nuevos (con sus rutas exactas).
5. El apartado **«Lo que falta»** dice lo que **de verdad** falta y **no** dice que los gastos, los
   pagos y el mes están pendientes (ya **no** lo están).
6. El README **no** dice «pronto».
7. Los **textos** del README son **los del código y de las pantallas**: **no inventes** descripciones.
8. **No se toca ningún otro fichero**.

## Verificación

- `make check && make app-check` salen con **0**.
- `grep -qF 'Las pantallas que hay' app/README.md` → **sí**.
- `grep -qF 'La lista de gastos' app/README.md` → **sí**.
- `grep -qF 'El mes de la casa' app/README.md` → **sí**.
- `grep -qF 'Los porcentajes' app/README.md` → **sí**.
- `grep -qF 'Lo que falta' app/README.md` → **sí**.
- `grep -q 'e2e/gastos.spec.ts' app/README.md`, `grep -q 'e2e/mes.spec.ts' app/README.md` y
  `grep -q 'e2e/porcentajes.spec.ts' app/README.md` → **sí**.
- `grep -q 'pronto' app/README.md` → **no**.
- La tabla de las pantallas **coincide** con `app/src/pantallas/` (a ojo, y con
  `ls app/src/pantallas/`).

## Fuera de alcance

- **El `README` del núcleo** (`core/README.md`): lo actualiza el principal (los tipos del núcleo que
  cambiaron en **UI2.1** y **UI2.2**).
- **El `ESTADO.md`**: lo actualiza el principal.
- **El `ROADMAP.md`**: no se toca.
- **El código**: no se toca.

## Informe

El fichero tocado, la tabla de las pantallas que has puesto (y cómo has comprobado que coincide con
el código), y la salida de `make check` y `make app-check`.

## Revisión (MiniMax‑M3)

- [ ] El README tiene el apartado «Las pantallas que hay» y la tabla **coincide** con
      `app/src/pantallas/` y con `app/src/rutas.tsx` (no hay pantallas de más ni de menos).
- [ ] El README dice qué son las dos pestañas («Gastos» = la lista de gastos, «Pagos» = el mes).
- [ ] El README explica los porcentajes y el «cada uno ve solo lo suyo».
- [ ] El apartado de accesibilidad menciona los tres recorridos nuevos con sus rutas.
- [ ] «Lo que falta» **no** dice que los gastos, los pagos y el mes estén pendientes.
- [ ] El README **no** dice «pronto».
- [ ] **No** se ha tocado ningún otro fichero.

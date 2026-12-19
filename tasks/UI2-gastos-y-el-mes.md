---
id: UI2
titulo: Épica · La interfaz de los gastos y el mes (añadir, responsables, cambiar, pagar, aplazar, reservas, corregir el nombre, precio sugerido, plan de pagos), el reparto de cada gasto, los porcentajes y «Cada uno ve solo lo suyo»
estado: hecha
quien: m3
depende:
intentos: 0
reintentos: 2
criterio: bash ~/.local/share/catdev-bucle/tools/cola.sh hijas UI2
---

# Épica UI2 · Los gastos y el mes

**Lee `tasks/UI-diseno.md` entero antes de partir.** Manda sobre las skills.

## Qué pantallas

Las de estos recorridos de `design/opendesign/indice.html`, con su código en `design/build/` y su imagen en
`design/opendesign/referencia/`:

- **7 · Me añaden a una casa**: «Te han añadido» (`42-lista-de-gastos.js`).
- **8 · Añadir un gasto**: Sin gastos, Nuevo gasto (fijo, variable, variable por temporadas,
  puntual), Responsables del gasto, Gasto por aceptar, Te toca aceptar, Rechazar el gasto, Gastos
  (`42`, `43`, `44`).
- **9 · El mes**: Este mes, Qué hacemos con este pago, Marcar como pagado, ¿De dónde ha salido el
  dinero?, Pagado entre varios, Ha sobrado, Aplazar el pago, Eliminar el pago, Reservas, Apartar
  dinero, Usar en una emergencia (`46`, `47`, `48`, `49`), y «Pagar desde el bote sin ser
  tesorero» (de «Pantallas que no están en ningún recorrido»).
- **10 · Cambiar un gasto**: Gasto, Editar gasto, Dejar el gasto, Gasto pagado (`45`).
- **10b · Corregir el nombre de algo pagado** (`60-corregir-nombre.js`).
- **18 · El precio sugerido** (`64-precio-sugerido.js`).
- **19 · Un plan de pagos** (`65-plan-de-pagos.js`).
- **Porcentajes** y lo nuevo de **Editar la casa** (`41-casas.js`: `contenidoPorcentajes` y
  `contenidoEditarLaCasa`).

Las pestañas «Gastos» y «Pagos» (hoy «llegará pronto», `Pronto` en `App.tsx`) pasan a ser la lista
de gastos y el mes de la casa actual (`casaActual()`); sin casa, el estado vacío de «Mis casas».

## Primero, lo que le falta al núcleo (una subtarea, la primera)

Solo **añadir**, con sus tests (`make check && make test`):

1. `House` (`core/src/types.ts`) gana `ownOnly: boolean` (la opción «Cada uno ve solo lo suyo») y
   `shares: HouseShare[] | null`: los porcentajes de la casa si alguien los ha cambiado; `null`
   mientras son iguales para todos (el reparto exacto a partes iguales).
2. `Expense` gana `split: ExpenseSplit`: cómo se reparte ese gasto (`"income"` o `"shares"`; los
   `assigned`, siempre `"shares"`).
3. Los ingresos **no** salen en ninguno de los dos.

## El reparto de cada gasto (decisión del principal, 11/12/2026)

- Cada gasto nuevo viene con el reparto de la casa para su tipo (`fixedSplit` o `variableSplit`) y se
  puede cambiar en el propio gasto: la fila «Responsables y reparto» del prototipo (`43`) con las dos
  opciones `reparto.shares.opcion` y `reparto.income.opcion` (ya están en `es.ts`). Va al núcleo
  como `split` de `expenses.create`/`update`.
- **Porcentajes**: la pantalla del prototipo. La lógica ya está en `app/src/reparto/porcentajes.ts`
  (`porIgual`, `maximo`, `sePuedeCambiar`, `cambiar`) con sus tests: la pantalla la **usa**, no la
  rehace. Cambiar a alguien reparte la diferencia entre los no fijados; «Fijar»/«Fijado» bloquea a
  una persona; «Repartir por igual» vuelve a `porIgual`. Se guarda con `houses.update(id, { shares })`.
  Con `shares === null` se enseña `porIgual(n)`. El número se cambia con un `Contador` (componente
  del prototipo, `20-componentes.js`; si no está en `componentes.tsx`, se añade) que también se
  puede escribir, con su `<label>` (el nombre de la persona).
- **Editar la casa**: la fila «Porcentajes» (con el detalle `Ana 50 % · Bea 25 % · Carlos 25 %`
  hecho con los nombres del núcleo) lleva a la pantalla de porcentajes, y el interruptor
  «Cada uno ve solo lo suyo» guarda `ownOnly`. Debajo del interruptor, este texto (clave
  `editar.soloLoSuyo.ayuda`):
  `Nadie verá lo que pagan los demás, tampoco los admins. Con el reparto equitativo, así nadie puede deducir los ingresos de nadie.`
- Las claves `editar.porcentajes` y `editar.ingresos.aviso` (dicen «pronto») **se borran** de
  `es.ts`, `ca.ts` y `en.ts` (es lo único que se toca en `ca.ts` y `en.ts`), y su `Aviso` de
  `miembros.tsx` con ellas.
- Con `ownOnly`, cada pantalla enseña lo que le da el núcleo (que ya filtra): no se calcula nada de
  los demás.

## Cómo partir

1. El núcleo (lo de arriba).
2. Componentes del prototipo que falten para UI2 (mira `20-componentes.js`: `Fila de gasto`,
   `Selector de opciones`, `Contador`, `Distintivo`…), con su CSS.
3. Porcentajes y Editar la casa.
4. En adelante, un grupo de pantallas por subtarea, en el orden de los recorridos (8, 10, 9, 10b,
   18, 19 y «Te han añadido»), cada una con su parte del recorrido `app/e2e/gastos.spec.ts` (o
   `app/e2e/mes.spec.ts`): crear la cuenta y la casa, llegar a cada pantalla nueva y `revisar`.
5. Lo que necesite **dos personas** (aceptar o rechazar un gasto, correcciones por aprobar) se
   comprueba en el recorrido con lo que ve **quien lo crea**; lo de la otra persona, con tests de la
   lógica si la hay. Sincronizar dos dispositivos es de UI4.
6. La última: `app/README.md` al día (qué pantallas hay y qué falta).

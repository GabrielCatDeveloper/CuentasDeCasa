---
id: L4
titulo: Épica · El dinero de la casa en local: cargos, aportaciones, pagos, compras y saldos
estado: pendiente
quien: m3
depende: L3
intentos: 0
reintentos: 2
criterio: bash ~/.local/share/catdev-bucle/tools/cola.sh hijas L4
---

# Épica L4 · Cargos, aportaciones, pagos, compras y saldos, sin servidor

**Lee `tasks/L-diseno.md`.** Como L3, pero con el dinero: lo que hoy hacen `client.charges`,
`client.contributions`, `client.payments`, `client.purchases` y `client.balances`.

## Qué hay que copiar

Las reglas, de `../Server/README.md`: «Cargos», «Aportaciones», «Pagos de gastos», «Compras» y
«Saldos» (con «El estado de los gastos» y «El resumen del mes»). La lógica pura se porta de
`../Server/src/domain/` (`balance.ts`, `money.ts` y `period.ts`) y la de los módulos `charges`,
`contributions`, `payments`, `purchases` y `balance`.

- **Los cargos no se crean: se calculan al plegar**, mes a mes, desde que existe el gasto hasta el mes
  de `now`, con id `<expenseId>:<YYYY-MM>` (ver el diseño). Lo que el servidor guardaba de un cargo
  (pagado, aplazado, no pagar…) son eventos sobre ese id.
- **Confirmar o rechazar** lo pendiente sigue siendo cosa del tesorero, y lo comprueba el reductor.
- **Las deudas que nacen en la casa** (alguien paga la parte de otro) quedan apuntadas en el estado de
  la casa, para que L6 las enseñe en la cuenta personal.
- Se cierra el gancho de L3: **no se puede salir de una casa con dinero pendiente**.

## La API

Mismos nombres y tipos que ahora, sobre el `LocalClient` de L3. Las funciones de lógica pura que ya
están en el núcleo (`balanceOf`, `pendingOf`, …) siguen y dan lo mismo que el plegado.

## Cómo probarlo

- Los escenarios de los tests del servidor de esos módulos, con varios dispositivos en memoria.
- **El escenario de aceptación de N8** (`tasks/N8.4-…`) pasado a local: los mismos números.
- **Un pago y una aportación hechos a la vez sin conexión**, y la confirmación del tesorero llega antes
  que uno de ellos a otro dispositivo: al final todos tienen los mismos saldos.

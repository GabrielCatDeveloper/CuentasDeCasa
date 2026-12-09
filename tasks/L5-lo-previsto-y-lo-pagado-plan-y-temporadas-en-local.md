---
id: L5
titulo: Épica · Lo previsto y lo pagado en local (no pagar, aplazar, correcciones, cuota, devoluciones, responsables, margen, reservas) y el plan de pagos y las temporadas
estado: pendiente
quien: m3
depende: L4
intentos: 0
reintentos: 2
criterio: bash ~/.local/share/catdev-bucle/tools/cola.sh hijas L5
---

# Épica L5 · Lo previsto y lo pagado, el plan de pagos y las temporadas, sin servidor

**Lee `tasks/L-diseno.md`.** Como L4.

## Qué hay que copiar

- **De N10**, ya hecho contra el servidor: lo que hoy hacen `client.nameCorrections`,
  `client.refunds` y `client.reserves`, la cuota del mes, no pagar y aplazar un cargo, los
  responsables y el margen de los variables. Las reglas están en `../Server/README.md`:
  - «Corregir el nombre de lo pagado»;
  - «Cargos previstos y pagados»;
  - «No pagar un cargo» y «Aplazar un cargo»;
  - «Cuota del mes»;
  - «Devoluciones» (las de la casa);
  - «Reservas del bote»;
  - «Responsables de un gasto» y «Gastos variables con margen».
  La lógica pura viene de `../Server/src/domain/reserves.ts` y la del módulo.
- **Lo que iba a ser N12** (descartada; su fichero sigue en `tasks/N12-…` como referencia): **el plan
  de pagos y los precios por temporada**. Reglas en las secciones del README «Plan de pagos» y «Precios
  por temporada» (E15 del servidor, `src/domain/payment-plan.ts`).
  - Los tipos y la API son los que N12 describe: `members.paymentPlan`, `members.setPaymentPlan`,
    `members.cancelPaymentPlan`, `houses.paymentPlans` y `seasons` en los gastos.
  - La lógica pura también: `plannedAmountFor`, `seasonsOverlap` e `installmentsTotal`.
  - Los textos de `describeEvent`, **literales**:

    | `kind` | Texto |
    |---|---|
    | `payment_plan_created` | `{actor} puso un plan de pagos a {persona}` |
    | `payment_plan_cancelled` | `{actor} quitó el plan de pagos de {persona}` |

## Cómo probarlo

- Los escenarios de los tests del servidor y los de N10, con varios dispositivos en memoria.
- Los dos escenarios de N12 («Cómo probarlo»), ahora en local:
  - el plan de Bea;
  - la luz con una temporada de mayo a septiembre, con su previsto para julio y para noviembre.
- **El ejemplo del IBI y el de la luz** del README del servidor dan los mismos números.

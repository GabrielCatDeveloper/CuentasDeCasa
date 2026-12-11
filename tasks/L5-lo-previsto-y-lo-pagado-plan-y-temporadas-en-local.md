---
id: L5
titulo: Épica · Lo previsto y lo pagado en local (no pagar, aplazar, correcciones, cuota, devoluciones, responsables, margen, reservas), el plan de pagos, las temporadas y el reparto de cada gasto (equitativo, con ingresos que solo ve la app, o por porcentajes)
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

## El reparto de cada gasto: equitativo o por porcentajes

Decisión de la persona responsable del 11/12/2026:

- **Cada gasto elige su reparto**: **equitativo** (por ingresos, el modo `"income"`) o **por
  porcentajes**. La casa solo pone el reparto **por defecto** de los gastos nuevos (fijos y
  variables, como hoy `fixedSplit` y `variableSplit`); un gasto lo puede cambiar al crearlo o
  editarlo, y su cambio vale desde el mes en que se hace (lo pagado no cambia, como el resto de
  cambios de un gasto).
- **Por porcentajes** sustituye a `"equal"` (el valor pasa a llamarse `"shares"`): los porcentajes son
  **de la casa** y **pueden ser distintos para cada persona** (los pone un admin; suman 100 % entre
  los que participan; **enteros**). **Al elegir porcentajes, todos el mismo** (con 3: 34 · 33 · 33,
  por el resto mayor, en pantalla): eso es «a partes iguales», y luego se cambian. **Mientras nadie
  los cambie, el reparto es exacto a partes iguales** (pesos 1 · 1 · 1, al céntimo), no 34 · 33 · 33:
  la casa guarda «por igual» hasta que un admin pone porcentajes. La pantalla para cambiarlos y la
  cuenta que mantiene el 100 % son de la app (`app/src/reparto/porcentajes.ts`, en la rama `ui`): el
  núcleo solo **comprueba** que sean enteros de 0 a 100 que suman 100. Cuando alguien entra o
  sale, o deja de participar, se vuelve a todos el mismo porcentaje hasta que un admin los cambie (y
  la app se lo dice al admin).
- Los porcentajes se ven en la casa, salvo con «Cada uno ve solo lo suyo» (ver abajo): entonces cada
  uno ve solo el suyo y los admins todos.

## Los ingresos: solo los usa la app

Decisión de la persona responsable del 11/12/2026: el reparto por ingresos (`"income"`) se queda, pero
**los ingresos no los ve ninguna persona**, ni los admins: **solo la app los usa** para calcular lo que
le toca a cada uno de forma equitativa.

- Los ingresos (`works` y `monthlyIncomeCents`) de cada miembro llegan a la casa **cifrados** (con la
  clave de la casa, para que la app de cualquier dispositivo pueda calcular el reparto), pero **el
  `LocalClient` no los devuelve nunca** de nadie más: ni `members`, ni el historial (`describeEvent`
  no dice números: `{persona} actualizó sus ingresos`), ni nada. Cada persona solo ve los suyos.
- **Opción de la casa: «Cada uno ve solo lo suyo»** (`ownOnly`, la elige un admin al crear o editar la
  casa). Con ella, el `LocalClient` de cada persona devuelve **solo lo suyo** (sus cargos, sus pagos y
  su saldo) y la caja del bote, **también a los admins**: si se viera lo que paga cada uno, con una
  regla de tres saldrían los ingresos de los demás. Por defecto: **encendida** si algún reparto de la
  casa es por ingresos, **apagada** si todo es a partes iguales; se puede cambiar.
  Lo que alguien tiene que confirmar (un pago, una aportación al bote) sí lo ve quien lo confirma,
  y nada más: quien parte la épica decide el mínimo y lo apunta.
- Sin `ownOnly` y con reparto por ingresos, la app avisa al admin al elegirlo (texto de la UI, no del
  núcleo): «Si se ve lo que paga cada uno, se pueden deducir los ingresos».
- **Tests obligatorios**: ningún método del cliente de otra persona (ni de un admin) devuelve los
  ingresos de alguien; con `ownOnly`, nadie ve por el cliente los cargos, pagos ni saldos de los demás;
  el reparto por ingresos da los mismos números que en el servidor.

## Cómo probarlo

- Los escenarios de los tests del servidor y los de N10, con varios dispositivos en memoria.
- Los dos escenarios de N12 («Cómo probarlo»), ahora en local:
  - el plan de Bea;
  - la luz con una temporada de mayo a septiembre, con su previsto para julio y para noviembre.
- **El ejemplo del IBI y el de la luz** del README del servidor dan los mismos números.

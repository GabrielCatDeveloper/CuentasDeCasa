---
id: N10
titulo: Épica · Núcleo de lo previsto y lo pagado, no pagar un cargo, aplazarlo, corregir el nombre de lo pagado, cuota del mes, devoluciones, responsables, variables con margen y reservas del bote
estado: pendiente
quien: m3
depende: E14 N8
intentos: 0
reintentos: 2
criterio: bash ~/.local/share/catdev-bucle/tools/cola.sh hijas N10
---

# Épica N10 · Núcleo de E12, E13 y E14

Lo de las épicas E12 (lo que no se ha pagado no ha pasado), E13 (responsables y variables con
margen) y E14 (reservas del bote) del servidor en el núcleo.

## Reglas comunes de las épicas del núcleo

- **Contrato**: el del servidor (`../Server`), que ya está hecho cuando esta épica empieza (depende
  de su épica). Manda, por este orden: `../Server/openapi.json` si existe, las funciones `*Out` y
  los esquemas Zod de `../Server/src/modules/**/routes.ts`, y `../Server/README.md`. Tipos campo
  por campo como el servidor; nada inventado.
- Como W2–W4: cada función del núcleo es una petición; ids en la URL con `encodeURIComponent`; lo
  opcional que no viene no se manda; los errores llegan como `ApiError` con el `error` del
  servidor. Sin dependencias nuevas.
- **Tests contra el servidor real** (`make test`, con la imagen de `make api-imagen`, que se hace
  desde el último commit de `../Server`), con usuarios nuevos por test (`core/tests/helpers.ts`).
  Cada subtarea lleva sus tests; cada caso de error de la tabla del servidor tiene al menos uno.
- Al final, `core/README.md` (sección de la API que toca) y `ESTADO.md` (`make estado-escribir`).
## Qué tiene que quedar

- `Charge` gana `status: "planned" | "paid" | "skipped"`; `charges.skip(houseId, chargeId, scope)`
  con `scope: "this_month" | "cancel_recurring"` y `charges.unskip(houseId, chargeId)`.
- `Charge` gana `postponedTo`; `charges.postpone(houseId, chargeId)` y
  `charges.unpostpone(houseId, chargeId)`.
- Corregir el nombre de lo pagado: `ExpenseInput`/`update` ganan `correctPaid?`;
  `charges.update` con solo `name` sobre un cargo pagado devuelve la `NameCorrection` (202 o 200);
  `nameCorrections.list(houseId, status?)`, `.approve(houseId, id)` y `.reject(houseId, id)`;
  `Expense` y `Charge` ganan `pendingNameCorrection`.
- `houses.quota(houseId, period?)` → la cuota del mes; `members.setSurplus(houseId, mode)`
  (`"carry" | "refund"`); `Member` gana `surplus`; `refunds.create(houseId, { userId, amountCents,
  note? })` y `refunds.list(houseId)`; `Month` gana `refundsDue`.
- `Expense` gana `responsibleMode`, `responsibles`, `estimateMinCents`, `estimateMaxCents`;
  `ExpenseInput` y el `update` ganan `responsibles?` (y `null` en el `update` para volver a
  todos) y los dos `estimate…`; `expenses.accept(houseId, expenseId)` y `expenses.reject(...)`;
  `me.responsibilities(status?)`.
- `reserves.list / create / update / remove / deposit / emergency` y `payments.create` gana
  `reserveId?`; `Balance` gana `potReservedCents` y `potFreeCents`.
- Lógica pura en `core/src/plan.ts`: `monthTotals(charges)` → `{ plannedCents, paidCents,
  skippedCents }` (lo que enseña «Este mes») y `surplusOf(plannedCents, paidCents)` (lo que sobra
  de un variable, nunca negativo).

## Pruebas que tienen que estar (como mínimo)

- Netflix: `skip` con `this_month` → `skipped` y fuera de la cuota; `unskip` → `planned`;
  `cancel_recurring` → el gasto queda inactivo.
- Agua de noviembre: `postpone` → sale en la lista de diciembre con `postponedTo`; `unpostpone` →
  vuelve; `unpostpone` de uno sin aplazar → 409 `charge_not_postponed`.
- «Jabon» → «Jabón de manos» con `correctPaid`: quien lo pide no puede aprobarlo (403
  `own_correction`); otra persona sí; aprobar otra vez → 409 `correction_not_pending`.
- Luz prevista en 9000 entre tres, pagada en 8230 → el cargo `paid` en 8230 y la cuota del mes
  siguiente de cada uno baja lo que le sobró.
- Bea `refund`: el tesorero le devuelve lo que tiene a favor; devolver más → 409
  `refund_too_big`.
- Responsables: Bea `pending` y ya paga; rechaza → sale; aceptar otra vez → 409
  `responsibility_not_pending`.
- Reservas: el ejemplo del IBI de E14 entero (depósitos, emergencia, reponer, pagar con la reserva).

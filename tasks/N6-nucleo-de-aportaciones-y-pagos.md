---
id: N6
titulo: Épica · Núcleo del bote, los pagos de gastos y las compras
estado: pendiente
quien: m3
depende: E6 N5
intentos: 0
reintentos: 2
criterio: bash ~/.local/share/catdev-bucle/tools/cola.sh hijas N6
---

# Épica N6 · Núcleo de aportaciones, pagos y compras

Lo de la épica E6 del servidor en el núcleo.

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

```ts
// Client gana:
readonly contributions: ContributionsApi;
readonly payments: ExpensePaymentsApi;
readonly purchases: PurchasesApi;

export interface ContributionsApi {
  create(houseId: string, input: { amountCents: number; note?: string; userId?: string }): Promise<Contribution>;
  list(houseId: string, filter?: { userId?: string; status?: PaymentStatus }): Promise<Contribution[]>;
  get(houseId: string, id: string): Promise<Contribution>;
  update(houseId: string, id: string, patch: { amountCents?: number; note?: string }): Promise<Contribution>;
  remove(houseId: string, id: string): Promise<void>;
  confirm(houseId: string, id: string): Promise<Contribution>;
  reject(houseId: string, id: string): Promise<Contribution>;
}
export interface ExpensePaymentsApi {
  create(houseId: string, input: ExpensePaymentInput): Promise<ExpensePayment>;
  list(houseId: string, filter?: { expenseId?: string; status?: PaymentStatus }): Promise<ExpensePayment[]>;
  get(houseId: string, id: string): Promise<ExpensePayment>;
  remove(houseId: string, id: string): Promise<void>;
  confirm(houseId: string, id: string): Promise<ExpensePayment>;
  reject(houseId: string, id: string): Promise<ExpensePayment>;
}
export interface PurchasesApi {
  create(houseId: string, input: PurchaseInput): Promise<{ charge: Charge; payment: ExpensePayment }>;
}
```

- Los tipos, campo por campo como `ContributionOut`, `ExpensePaymentOut` y los cuerpos del
  servidor. `payers[].userId: null` es **el bote**.
- `Charge` gana los campos que E6 añade a `ChargeOut` (`paymentId`, `paymentStatus`) y
  `charges.list` el filtro `status?: "paid" | "unpaid"`. Solo se añade (los tests de N5 siguen
  igual).
- Lógica pura en `core/src/payments.ts`: `payersTotal(payers)`, `splitEvenly(amountCents, userIds)`
  (para rellenar «pagamos a medias»; reparto de restos como el servidor, los primeros céntimos a
  los primeros) y `unpaidCharges(charges)`.

## Pruebas que tienen que estar (como mínimo)

- Carlos aporta 50,00 € → `pending`; Ana (tesorera) la confirma → `confirmed`; Carlos no puede
  confirmar (403); confirmarla otra vez → 409 `not_pending`.
- Ana, única tesorera, confirma su propia aportación; si Bea también es tesorera, Ana ya no
  puede (403 `own_needs_other_treasurer`) y la confirma Bea.
- Pago de dos cargos de la luz (noviembre y diciembre) pagado por Ana → los cargos salen con su
  `paymentId`; pagar otra vez uno de ellos → 409 `charge_already_paid`; cargos de gastos
  distintos → 409 `charges_mixed`.
- Pagar desde el bote sin ser tesorero → 403 `pot_needs_treasurer`.
- Una compra de 48,00 € a medias entre Ana y Bea crea el cargo y el pago; si los pagadores no
  suman → 422 con el detalle en `payers`.
- `charges.list(casa, { status: "unpaid" })` no trae los pagados.
- Cambiar un cargo pagado → 409 `charge_paid`.

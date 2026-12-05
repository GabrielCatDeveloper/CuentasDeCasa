---
id: N7
titulo: Épica · Núcleo de la cuenta personal (contactos, deudas y devoluciones)
estado: pendiente
quien: m3
depende: E7 N6
intentos: 0
reintentos: 2
criterio: bash ~/.local/share/catdev-bucle/tools/cola.sh hijas N7
---

# Épica N7 · Núcleo de la cuenta personal

Lo de la épica E7 del servidor en el núcleo. Es **privado**: todo va bajo `/me`.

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
// Client.me gana:
account(): Promise<Account>;                                   // GET /me/account
readonly contacts: ContactsApi;                                // en el cliente, junto a me
readonly debts: DebtsApi;

export interface ContactsApi {
  list(): Promise<Contact[]>;
  create(name: string): Promise<Contact>;
  rename(contactId: string, name: string): Promise<Contact>;
  remove(contactId: string): Promise<void>;
}
export interface DebtsApi {
  list(filter?: { status?: DebtStatus; contactId?: string; userId?: string }): Promise<Debt[]>;
  get(debtId: string): Promise<Debt>;
  create(input: DebtInput): Promise<Debt>;   // exactamente uno de userId / contactId (el tipo lo obliga)
  accept(debtId: string): Promise<Debt>;
  reject(debtId: string): Promise<Debt>;
  remove(debtId: string): Promise<void>;
  repay(debtId: string, input: { amountCents: number; paidAt: string; note?: string }): Promise<Debt>;
  confirmRepayment(debtId: string, repaymentId: string): Promise<Debt>;
  rejectRepayment(debtId: string, repaymentId: string): Promise<Debt>;
}
```

- `DebtInput` es una unión: `{ direction; userId: string; contactId?: never; amountCents; note? }`
  o `{ direction; contactId: string; userId?: never; … }`, para que el compilador no deje mandar
  los dos.
- `paidBy` (lo que E7 añade a aportaciones y pagadores) llega a los tipos de N6, solo añadiendo.
- Lógica pura en `core/src/debts.ts`: `remaining(debt)` (lo que queda, con las devoluciones
  confirmadas) y `summary(debts, myUserId) → { owedToMe, iOwe }` (solo las `open`).

## Pruebas que tienen que estar (como mínimo)

- Ana apunta que Marta (contacto) le debe 45,00 € → `open` sin aceptar; devuelve 20,00 € → queda
  25,00 €; una devolución de 30,00 € → 409 `repayment_too_big`.
- Bea apunta que debe 20,00 € a Ana → `pending_acceptance`; Bea no puede aceptarla (409
  `cannot_decide`); Ana la acepta → `open`; Carlos no la ve (404 `debt_not_found`).
- Devolución de Bea → la confirma Ana (no Bea).
- Dos contactos con el mismo nombre → 409 `contact_exists`; borrar uno con deudas → 409
  `contact_has_debts`.
- Una deuda contigo mismo → 409 `invalid_counterparty`.
- `account()` cuadra con `summary` de la lista.

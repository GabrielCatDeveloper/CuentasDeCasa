import type { AuthApi } from "./auth.ts";
import { authApi } from "./auth.ts";
import type { BalancesApi } from "./balances.ts";
import { balancesApi } from "./balances.ts";
import type { ChargesApi } from "./charges.ts";
import { chargesApi } from "./charges.ts";
import type { ContactsApi } from "./contacts.ts";
import { contactsApi } from "./contacts.ts";
import type { DebtsApi } from "./debts.ts";
import { debtsApi } from "./debts.ts";
import type { ExpensesApi } from "./expenses.ts";
import { expensesApi } from "./expenses.ts";
import type { HousesApi } from "./houses.ts";
import { housesApi } from "./houses.ts";
import type { ClientOptions } from "./http.ts";
import { Http } from "./http.ts";
import type { InvitesApi } from "./invites.ts";
import { invitesApi } from "./invites.ts";
import type { MeApi } from "./me.ts";
import { meApi } from "./me.ts";
import type { MembersApi } from "./members.ts";
import { membersApi } from "./members.ts";
import type { NameCorrectionsApi } from "./name-corrections.ts";
import { nameCorrectionsApi } from "./name-corrections.ts";
import type { ContributionsApi, ExpensePaymentsApi, PurchasesApi } from "./payments.ts";
import { contributionsApi, expensePaymentsApi, purchasesApi } from "./payments.ts";
import type { RecoveryApi } from "./recovery.ts";
import { recoveryApi } from "./recovery.ts";
import type { RefundsApi } from "./refunds.ts";
import { refundsApi } from "./refunds.ts";
import type { ReservesApi } from "./reserves.ts";
import { reservesApi } from "./reserves.ts";

export interface Client {
  readonly http: Http;
  /** El registro, las invitaciones y la entrada. */
  readonly auth: AuthApi;
  /** La cuenta propia: el perfil, la contraseña y las sesiones. */
  readonly me: MeApi;
  /** Los contactos de la cuenta personal: gente sin cuenta («Mamá»). */
  readonly contacts: ContactsApi;
  /** Las deudas de la cuenta personal: lo que se debe y con quién. */
  readonly debts: DebtsApi;
  /** Recuperar la cuenta: el contacto de confianza y el archivo de recuperación. */
  readonly recovery: RecoveryApi;
  /** Las casas: crearlas, verlas, cambiarlas y borrarlas. */
  readonly houses: HousesApi;
  /** Las invitaciones de una casa: los códigos con los que se entra. */
  readonly invites: InvitesApi;
  /** Los miembros de una casa: roles, tesorero y bajas. */
  readonly members: MembersApi;
  /** Las devoluciones de la casa: lo que el bote le devuelve a alguien. */
  readonly refunds: RefundsApi;
  /** Los gastos de una casa: el catálogo y el reparto de los asignados. */
  readonly expenses: ExpensesApi;
  /** Los cargos de una casa: lo que se debe cada mes. */
  readonly charges: ChargesApi;
  /** Las correcciones del nombre de lo pagado: las ve la casa y las decide. */
  readonly nameCorrections: NameCorrectionsApi;
  /** Las aportaciones al bote: lo que cada persona pone. */
  readonly contributions: ContributionsApi;
  /** Los pagos de gastos: lo que se pagó de verdad por cada cargo. */
  readonly payments: ExpensePaymentsApi;
  /** Las compras puntuales: el cargo y su pago, en un paso. */
  readonly purchases: PurchasesApi;
  /** Los saldos de una casa: el de todos, el de una persona y el resumen del mes. */
  readonly balances: BalancesApi;
  /** Las reservas del bote: lo que se aparta para los gastos anuales. */
  readonly reserves: ReservesApi;
  /** GET /health */
  health(): Promise<{ status: "ok"; registration: "invite" | "open" }>;
  /** ¿Hay token guardado? (no comprueba si sigue valiendo) */
  isLoggedIn(): boolean;
  /** Cierra la sesión en este dispositivo: borra el token (no llama al servidor). */
  logout(): void;
}

/** El cliente del núcleo: la API, sin saber de pantallas. */
export function createClient(opts: ClientOptions): Client {
  const http = new Http(opts);
  return {
    http,
    auth: authApi(http),
    me: meApi(http),
    contacts: contactsApi(http),
    debts: debtsApi(http),
    recovery: recoveryApi(http),
    houses: housesApi(http),
    invites: invitesApi(http),
    members: membersApi(http),
    refunds: refundsApi(http),
    expenses: expensesApi(http),
    charges: chargesApi(http),
    nameCorrections: nameCorrectionsApi(http),
    contributions: contributionsApi(http),
    payments: expensePaymentsApi(http),
    purchases: purchasesApi(http),
    balances: balancesApi(http),
    reserves: reservesApi(http),
    // El estado del servidor es público: no hace falta mandar el token.
    health: () =>
      http.request<{ status: "ok"; registration: "invite" | "open" }>(
        "GET",
        "/health",
        { auth: false },
      ),
    isLoggedIn: () => http.tokens.get() !== null,
    logout: () => http.tokens.set(null),
  };
}

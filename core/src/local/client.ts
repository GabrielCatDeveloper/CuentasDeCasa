// El cliente local: la API de la WebApp **sobre el libro de la casa**.
//
// Aquí no hay servidor: cada acción es un **evento** en el libro de la casa y
// cada consulta **pliega** ese libro. Las reglas son las del servidor de Deno
// (ver `../Server/src/modules/houses/**` y `../Server/src/modules/expenses/**`),
// pero las comprueba el **reductor** del libro: un evento que no vale no
// cuenta y la acción falla con el mismo `code` que habría dado el servidor
// (envuelto en un `ApiError`).
//
// Lo que depende del entorno se **inyecta**: el almacén del dispositivo
// (`store`), el cliente de popdata (`popdata`, para el buzón), el reloj
// (`now`) y el aleatorio (`random`). Sin `popdata` el cliente funciona igual,
// pero no manda nada a los demás dispositivos.
//
// Lo que **no** tiene sentido en local no existe aquí: no hay `houses.remove`
// (la casa es un libro que se queda en los dispositivos de sus miembros) ni
// `members.add` (quien entra, entra con su **código de persona**:
// `members.addByPersonCode`).
//
// Lo de L5 (lo previsto y lo pagado) también está: no pagar un cargo,
// aplazarlo, corregir el nombre de lo pagado, la cuota del mes, el modo de
// excedente, las devoluciones, las reservas del bote y el plan de pagos.
//
// La hora que se usa es la **buena** (la del servidor, con su desfase): la del
// dispositivo puede estar muy mal.
import { type SkipScope } from "../charges.ts";
import { ApiError } from "../errors.ts";
import { type ExpenseInput } from "../expenses.ts";
import { formatCents } from "../money.ts";
import { periodOf } from "../period.ts";
import { type RefundInput } from "../refunds.ts";
import {
  type ReserveDepositInput,
  type ReserveEmergencyInput,
  type ReserveInput,
} from "../reserves.ts";
import type {
  Account,
  Balance,
  Category,
  Charge,
  Contact,
  Contribution,
  ContributionInput,
  Debt,
  DebtInput,
  DebtStatus,
  Expense,
  ExpensePayment,
  ExpensePaymentInput,
  ExpenseSeason,
  ExpenseSplit,
  ExpenseStatusOut,
  Frequency,
  House,
  HouseInvite,
  HouseInviteCreated,
  Member,
  MemberIncome,
  Month,
  NameCorrection,
  PaidBy,
  PaymentPlan,
  PaymentStatus,
  PersonBalance,
  Purchase,
  PurchaseInput,
  Quota,
  Refund,
  Reserve,
  Role,
  SplitMode,
  SurplusMode,
} from "../types.ts";
import {
  type BalanceState,
  expensesStatus,
  foldBalances,
  hasPendingBalance,
  houseBalance,
  monthSummary,
  personBalance,
} from "./balances.ts";
import { Book, type RejectedEvent } from "./book.ts";
import { createTrustedClock, type TrustedClock } from "./clock.ts";
import {
  houseBookName,
  meBookKey,
  meBookName,
  newHouseKey,
  openPackageWithKeys,
  pairBookKey,
  pairBookName,
} from "./books.ts";
import {
  chargeOut,
  type ChargeState,
  effectivePeriod,
  emptyChargeState,
  foldCharges,
  type HouseCharge,
  looseChargeIdOf,
} from "./charges.ts";
import {
  contributionOut,
  type ContributionState,
  emptyContributionState,
  foldContributions,
} from "./contributions.ts";
import { parsePeriod } from "./domain/period.ts";
import {
  type Cambio,
  formaDeBorrador,
  formaDeEvento,
  gruposParecidos,
  normaliza,
  type PossibleDuplicate,
  type SimilarDraft,
  sonParecidos,
} from "./duplicates.ts";
import { sameEvent, versionsDe } from "./eventkey.ts";
import { type Event, sortEvents } from "./events.ts";
import {
  alDiaValido,
  borraLosApartadosViejos,
  confirmaUpToDate,
  contradicciones,
  descartaLoQueNoEsDelFuturo,
} from "./foreign.ts";
import {
  emptyExpenseState,
  expenseOut,
  type ExpenseResponsible,
  type ExpenseState,
  foldExpenses,
} from "./expenses.ts";
import { openIncome, sealIncome } from "./domain/income.ts";
import { ownOnlyAfterSplitChange, visibleTo, visibleToDecider } from "./domain/own-only.ts";
import { installmentsTotal } from "./domain/plan-pago.ts";
import { validateShares } from "./domain/shares.ts";
import {
  applyDueDemotions,
  demotionDate,
  emptyHouseState,
  foldHouse,
  type HouseMember,
  type HouseState,
  nombreValido,
  sealHouseKeyFor,
} from "./house.ts";
import {
  activeDevices,
  behindAhead,
  delivery,
  type DeviceInfo,
  type EventDelivery,
  type HouseDevice,
  knownDevices,
  parseSummary,
} from "./devices.ts";
import { createDeviceId, decodePersonCode, type Person } from "./identity.ts";
import {
  addByPersonCode,
  createInvite,
  joinWithInvite,
  listInvites,
  revokeInvite,
} from "./join.ts";
import {
  createMailbox,
  esPaquete,
  type Mailbox,
  type MailboxBook,
  type MailboxBooks,
  rereadForeign,
} from "./mailbox.ts";
import {
  emptyNameCorrectionState,
  foldNameCorrections,
  nameCorrectionOut,
  type NameCorrectionState,
} from "./name-corrections.ts";
import {
  emptyPaymentPlanState,
  foldPaymentPlans,
  type HousePaymentPlan,
  paymentPlanOut,
  type PaymentPlanState,
  paymentPlanVigente,
} from "./payment-plans.ts";
import {
  emptyPaymentState,
  foldPayments,
  type HousePayment,
  paymentOut,
  type PaymentState,
} from "./payments.ts";
import {
  accountOf,
  contactOut,
  debtOut,
  debtsOfHouse,
  foldMe,
  foldPair,
  type HouseDebt,
  type PersonalContact,
  type PersonalDebt,
  type PersonalRepayment,
  type PersonalState,
  remainingOf,
} from "./personal.ts";
import { type PopdataClient } from "./popdata.ts";
import { emptyPurchaseState, foldPurchases, purchaseOut, type PurchaseState } from "./purchases.ts";
import { houseQuota } from "./quota.ts";
import {
  accountsProto,
  type BookRequires,
  bookRequiresAt,
  bookRequiresOf,
  type BookRequiresReason,
  type BookType,
  bookType,
  CORE_PROTOCOL,
  isAccountsProtocol,
  type KnownKind,
  needsUpdate,
  newerEventsOf,
  PROTOCOL_HISTORY,
  REGISTRY,
  unknownBooksOf,
} from "./registry.ts";
import { emptyRefundState, foldRefunds, refundOut, type RefundState } from "./refunds.ts";
import { emptyReserveState, foldReserves, reserveOut, type ReserveState } from "./reserves.ts";
import { type ForeignMessage, type Store, type StoredDevice } from "./store.ts";

/**
 * Un cambio **propio** que **no ha contado**: el reductor lo rechazó.
 *
 * `kind` es el tipo de suceso (`"contribution_confirmed"`, `"debt_accepted"…) y `code`
 * es el del **error de la API** (el mismo que habría dado el servidor: `"not_pending"`,
 * `"member_not_found"`…).
 *
 * `message` es el **mensaje de siempre** del `ApiError`: el que se enseña.
 */
export interface RejectedChange {
  /** El id del evento (el del libro). */
  eventId: string;
  /** El tipo de suceso del cambio. */
  kind: string;
  /** El `code` del error de la API (el de siempre). */
  code: string;
  /** El mensaje de error de siempre (el del `ApiError`). */
  message: string;
  /** Cuándo lo hizo el autor (ISO). */
  at: string;
}

/** El cliente local: la API sobre el libro de la casa. */
export interface LocalClient {
  /** Las casas: crearlas, verlas y cambiarlas. */
  readonly houses: LocalHousesApi;
  /** Los miembros de una casa: roles, tesorero y bajas. */
  readonly members: LocalMembersApi;
  /** El catálogo de gastos de una casa: los conceptos y su reparto. */
  readonly expenses: LocalExpensesApi;
  /** Las invitaciones de una casa: los códigos con los que se entra. */
  readonly invites: LocalInvitesApi;
  /** Los cargos de una casa: lo que se debe cada mes. */
  readonly charges: LocalChargesApi;
  /** Las aportaciones al bote: lo que cada persona pone. */
  readonly contributions: LocalContributionsApi;
  /** Los pagos de gastos: lo que se pagó de verdad por cada cargo. */
  readonly payments: LocalPaymentsApi;
  /** Las compras puntuales: el cargo y su pago, en un paso. */
  readonly purchases: LocalPurchasesApi;
  /** Los saldos de una casa: el de todos, el de una persona y el resumen del mes. */
  readonly balances: LocalBalancesApi;
  /** El historial de una casa: los cambios y hasta dónde ha llegado cada uno. */
  readonly history: LocalHistoryApi;
  /** Los dispositivos: los tuyos y los de la casa. */
  readonly devices: LocalDevicesApi;
  /** La cuota de la casa: lo que le toca poner a cada persona. */
  readonly quota: LocalQuotaApi;
  /** Las correcciones del nombre de lo pagado. */
  readonly nameCorrections: LocalNameCorrectionsApi;
  /** Las devoluciones de la casa. */
  readonly refunds: LocalRefundsApi;
  /** Las reservas del bote. */
  readonly reserves: LocalReservesApi;
  /** Los contactos de la cuenta personal: gente sin cuenta («Mamá»). */
  readonly contacts: LocalContactsApi;
  /** Las deudas de la cuenta personal: lo que se debe y con quién. */
  readonly debts: LocalDebtsApi;
  /** El resumen de la cuenta personal. */
  readonly account: LocalAccountApi;
  /** Lo que esta versión sabe de la versión de los demás: para los avisos de «actualizar». */
  readonly compat: LocalCompatApi;
  /**
   * El **reloj** del dispositivo: la hora buena (la del servidor, con su
   * desfase) y si la hora del propio dispositivo es de fiar.
   *
   * La app lo usa para las fechas que propone en los formularios (que salen de
   * la hora buena, no de `new Date()`) y para avisar cuando la hora del
   * dispositivo está mal.
   */
  readonly reloj: TrustedClock;
  /**
   * Descarta un grupo de posibles duplicados (los cambios **no** son
   * repetidos).
   *
   * Se guarda **solo en este dispositivo** (como los rechazados que ya has
   * visto): nadie más se entera.
   */
  dismissDuplicate(ids: string[]): Promise<void>;
  /**
   * Marca un cambio rechazado como **visto**: la interfaz no lo vuelve a
   * enseñar.
   *
   * Se guarda **solo en este dispositivo** (nadie más se entera).
   */
  dismissRejected(eventId: string): Promise<void>;
  /**
   * Cambia el **nombre de la persona** (el de su cuenta) y lo **firma en
   * todas sus casas**.
   *
   * El nombre es de la persona: lo firma ella en cada casa (con un
   * `member_profile`), así que en todas sus casas sale el nombre nuevo.
   */
  setName(name: string): Promise<void>;
}

/** El estado de compatibilidad de este dispositivo. */
export interface LocalCompatApi {
  /** El estado: qué hay de una versión más nueva y quién tiene una versión más antigua. */
  status(): Promise<CompatStatus>;
  /**
   * Confirma que la app está **al día** (que la versión publicada no es mayor que la suya).
   *
   * `version` y `proto` son los que trae el `version.json`. `serverAt` es la **hora del servidor** de
   * esa lectura (la cabecera `Date` de la respuesta), en milisegundos: la única hora que se usa (la del
   * dispositivo puede estar muy mal).
   *
   * **Hacen falta dos lecturas**: la primera guarda un **candidato** y la segunda (separada **1 hora** de
   * servidor) confirma.
   */
  confirmUpToDate(datos: { version: string; proto: number; serverAt: number }): Promise<void>;
  /** Borra la confirmación de «al día» (ya no está: hay una versión mayor publicada). */
  clearUpToDate(): Promise<void>;
}

/** El estado de compatibilidad de este dispositivo. */
export interface CompatStatus {
  /** Si hay algo de una versión más nueva (los tres primeros o la lista de libros). */
  newerVersion: boolean;
  /** Los eventos de tipos que esta versión no conoce (en libros que sí conoce). */
  newerEvents: number;
  /** Los libros de tipos que esta versión no conoce. */
  unknownBooks: number;
  /** Los mensajes del buzón o del canal guardados sin entender. */
  storedMessages: number;
  /** Las personas con las que se comparte algún libro y cuya versión es más antigua. */
  olderPeers: { personId: string; name: string; deviceName: string }[];
  /** Los libros que necesitan una versión más nueva para plegarse bien. */
  booksNeedingUpdate: { book: string; name: string | null; since: number }[];
  /**
   * Los **cambios por ver**: lo que esta versión **no puede enseñar** (los eventos de una versión
   * más nueva, los mensajes guardados sin entender y los libros de un tipo que no se conoce).
   *
   * No hay límite: por eso se cuentan (y no se avisa de que el almacén está lleno).
   */
  pendingChanges: number;
  /**
   * La confirmación de que la app está al día, o `null` si no la hay (o si no vale).
   *
   * Si vale: `{ version, proto, at }` (el `at` es la hora de la confirmación, en milisegundos).
   */
  upToDate: { version: string; proto: number; at: number } | null;
  /**
   * Cuántos mensajes están **apartados** (los que se descartaron sin borrarlos: se pueden recuperar).
   *
   * Es el número de apartados que hay **ahora** en el dispositivo.
   */
  discarded: number;
  /**
   * Cuántos apartados se han **borrado de verdad** (los que ya no se pueden recuperar).
   */
  purged: number;
  /**
   * Cuántos mensajes **no** se pudieron guardar (los que están en la cola de reintentos del canal
   * directo).
   */
  foreignSaveErrors: number;
}

/** Los contactos de la cuenta personal, en local. */
export interface LocalContactsApi {
  /** Los contactos de la cuenta personal (por nombre). */
  list(): Promise<Contact[]>;
  /** Crea un contacto (la gente sin cuenta). */
  create(name: string): Promise<Contact>;
  /** Le cambia el nombre a un contacto. */
  rename(contactId: string, name: string): Promise<Contact>;
  /** Borra un contacto. */
  remove(contactId: string): Promise<void>;
}

/** Las deudas de la cuenta personal, en local. */
export interface LocalDebtsApi {
  /** Las deudas de la cuenta personal (con filtro). */
  list(filter?: { status?: DebtStatus; contactId?: string; userId?: string }): Promise<Debt[]>;
  /** Una deuda. */
  get(debtId: string): Promise<Debt>;
  /** Apunta una deuda (con una persona o con un contacto). */
  create(input: DebtInput): Promise<Debt>;
  /** Acepta la deuda (la otra parte). */
  accept(debtId: string): Promise<Debt>;
  /** Rechaza la deuda (la otra parte). */
  reject(debtId: string): Promise<Debt>;
  /** Borra la deuda. */
  remove(debtId: string): Promise<void>;
  /** Registra una devolución (lo que se va pagando de la deuda). */
  repay(
    debtId: string,
    input: { amountCents: number; paidAt: string; note?: string },
  ): Promise<Debt>;
  /** Confirma una devolución pendiente (el acreedor). */
  confirmRepayment(debtId: string, repaymentId: string): Promise<Debt>;
  /** Rechaza una devolución pendiente (el acreedor). */
  rejectRepayment(debtId: string, repaymentId: string): Promise<Debt>;
}

/** El resumen de la cuenta personal, en local. */
export interface LocalAccountApi {
  /**
   * El resumen de la cuenta personal: lo que te deben y lo que debes.
   *
   * Junta **los tres sitios**: el libro propio (los contactos), los libros de
   * pareja (las personas) y las deudas que vienen de la casa (L6.5).
   */
  summary(): Promise<Account>;
  /**
   * Los cambios **propios** de la cuenta personal que **no han contado**: los
   * de los libros `me` y `pair` que el reductor rechazó.
   *
   * Los que la persona ya ha **descartado** (`dismissRejected`) **no salen**.
   */
  myRejected(): Promise<RejectedChange[]>;
}

/** La cuota de la casa, en local. */
export interface LocalQuotaApi {
  /** Lo que le toca poner a cada persona en un mes (el mes en curso, si no viene). */
  get(houseId: string, period?: string): Promise<Quota>;
}

/** Las correcciones de nombre de lo pagado, en local. */
export interface LocalNameCorrectionsApi {
  /** Las correcciones de la casa (con filtro). */
  list(
    houseId: string,
    filter?: { status?: "pending" | "approved" | "rejected" },
  ): Promise<NameCorrection[]>;
  /** La aprueba (otra persona de la casa). */
  approve(houseId: string, correctionId: string): Promise<NameCorrection>;
  /** La rechaza (incluso quien la pidió). */
  reject(houseId: string, correctionId: string): Promise<NameCorrection>;
}

/** Las devoluciones de la casa, en local. */
export interface LocalRefundsApi {
  /** Registra una devolución (el tesorero). */
  create(houseId: string, input: RefundInput): Promise<Refund>;
  /** Las devoluciones de la casa (de la más reciente a la más antigua). */
  list(houseId: string): Promise<Refund[]>;
}

/** Las reservas del bote, en local. */
export interface LocalReservesApi {
  /** Las reservas de la casa. */
  list(houseId: string): Promise<Reserve[]>;
  /** Crea una reserva. */
  create(houseId: string, input: ReserveInput): Promise<Reserve>;
  /** Cambia el nombre o el objetivo. */
  update(
    houseId: string,
    reserveId: string,
    patch: { name?: string; targetCents?: number },
  ): Promise<Reserve>;
  /** Borra la reserva (si no tiene dinero ni nada por reponer). */
  remove(houseId: string, reserveId: string): Promise<void>;
  /** Aparta dinero en la reserva. */
  deposit(houseId: string, reserveId: string, input: ReserveDepositInput): Promise<Reserve>;
  /** Saca dinero para una emergencia. */
  emergency(houseId: string, reserveId: string, input: ReserveEmergencyInput): Promise<Reserve>;
}

/**
 * El historial de una casa: los cambios y **hasta dónde ha llegado cada uno**.
 */
export interface LocalHistoryApi {
  /**
   * Hasta dónde ha llegado un cambio: **tus dispositivos** y **la casa**, por
   * separado, y si ya es **definitivo** (si no puede cambiar ni contar ni
   * estar rechazado).
   *
   * La consulta vale para cualquier cambio del libro (no solo los propios).
   */
  delivery(houseId: string, eventId: string): Promise<EventDelivery>;
  /**
   * Los cambios que **cuentan** y son parecidos al borrador (antes de
   * guardar): la interfaz pregunta si se añade otro.
   */
  similar(houseId: string, draft: SimilarDraft): Promise<Event[]>;
  /**
   * Los grupos de cambios que **cuentan** y se parecen (los posibles
   * duplicados), menos los que la persona ya ha descartado.
   */
  possibleDuplicates(houseId: string): Promise<PossibleDuplicate[]>;
  /**
   * Los cambios **propios** de esta casa que **no han contado**: los que el
   * reductor rechazó (con su `code` y el mensaje de siempre).
   *
   * Los que la persona ya ha **descartado** (`dismissRejected`) **no salen**.
   */
  myRejected(houseId: string): Promise<RejectedChange[]>;
}

/** Los dispositivos: los tuyos y los de la casa. */
export interface LocalDevicesApi {
  /**
   * Los dispositivos **activos** de quien pregunta, en todos sus libros.
   *
   * Este mismo dispositivo sale el primero, con `self: true`. `ahead` son los
   * cambios que ese dispositivo tiene y a ti todavía no te han llegado.
   */
  mine(): Promise<DeviceInfo[]>;
  /** Los dispositivos de las **otras personas** de la casa. */
  house(houseId: string): Promise<HouseDevice[]>;
}

/** Las casas, en local. */
export interface LocalHousesApi {
  /** Las casas de las que soy miembro. */
  list(): Promise<House[]>;
  /** Crea la casa; quien la crea queda **admin y tesorero**. */
  create(name: string): Promise<House>;
  /** La casa. */
  get(houseId: string): Promise<House>;
  /** Cambia el nombre o el modo de reparto. */
  update(
    houseId: string,
    patch: {
      name?: string;
      fixedSplit?: SplitMode;
      variableSplit?: SplitMode;
      /** Los porcentajes de la casa (el modo "shares"): enteros que suman 100. */
      shares?: { userId: string; percent: number }[];
      /** La opción «cada uno ve solo lo suyo». */
      ownOnly?: boolean;
    },
  ): Promise<House>;
  /** Entra en una casa con el código de una invitación. */
  join(code: string): Promise<Member>;
  /** Los planes de pagos de la casa (los vigentes). */
  paymentPlans(houseId: string): Promise<PaymentPlan[]>;
}

/** Los miembros de una casa, en local. */
export interface LocalMembersApi {
  /** Los miembros de la casa. */
  list(houseId: string): Promise<Member[]>;
  /** Añade a alguien con su **código de persona**. */
  addByPersonCode(houseId: string, code: string): Promise<Member>;
  /**
   * Cambia el rol, el tesorero o la participación.
   *
   * Degradar a un **admin** a `editor` o a `member` **no** es inmediato: se
   * **programa** a 24 h (y el miembro sale con `pendingDemotion`).
   */
  update(
    houseId: string,
    userId: string,
    patch: { role?: Role; isTreasurer?: boolean; participates?: boolean },
  ): Promise<Member>;
  /**
   * Quita a un miembro: al momento si no es admin (204) o con la baja
   * programada si era admin (202).
   */
  remove(houseId: string, userId: string): Promise<Member | null>;
  /** Sale de la casa: al momento si no es admin (204) o con la baja programada (202). */
  leave(houseId: string): Promise<Member | null>;
  /** Cancela la baja de admin pendiente: vuelve el miembro a su rol de antes. */
  cancelDemotion(houseId: string, userId: string): Promise<Member>;
  /** Cambia el modo de excedente de quien llama. */
  setSurplus(houseId: string, mode: SurplusMode): Promise<Member>;
  /** El plan de pagos de una persona (null si no tiene). */
  paymentPlan(houseId: string, userId: string): Promise<PaymentPlan | null>;
  /** Pone un plan de pagos a una persona (un admin). */
  setPaymentPlan(
    houseId: string,
    userId: string,
    installments: { amountCents: number; dueOn: string }[],
  ): Promise<PaymentPlan>;
  /** Cancela el plan de pagos de una persona (un admin). */
  cancelPaymentPlan(houseId: string, userId: string): Promise<void>;
  /**
   * Pone los ingresos de **quien llama** (cifrados con la clave de la casa).
   *
   * Cada persona pone los suyos: nadie puede poner los de otro.
   */
  setIncome(houseId: string, income: MemberIncome): Promise<Member>;
  /**
   * Los ingresos de **quien llama**, descifrados (solo los suyos).
   *
   * Con la casa en «cada uno ve solo lo suyo» (o sin ella), **nadie** ve los
   * ingresos de otro: el `LocalClient` no los tiene en ninguna respuesta.
   */
  myIncome(houseId: string): Promise<MemberIncome | null>;
}

/** El catálogo de gastos de una casa, en local. */
export interface LocalExpensesApi {
  /** Los gastos de la casa (con filtro). */
  list(houseId: string, filter?: { category?: Category; active?: boolean }): Promise<Expense[]>;
  /** Un gasto. */
  get(houseId: string, expenseId: string): Promise<Expense>;
  /** Crea un gasto. */
  create(
    houseId: string,
    input: ExpenseInput & {
      /** Las temporadas de precios (solo las tienen los `variable`). */
      seasons?: ExpenseSeason[];
      /** Cómo se reparte este gasto (si no viene, el de por defecto de la casa). */
      split?: ExpenseSplit;
    },
  ): Promise<Expense>;
  /** Cambia un gasto. */
  update(
    houseId: string,
    expenseId: string,
    patch: {
      name?: string;
      amountCents?: number;
      frequency?: Frequency;
      startPeriod?: string;
      active?: boolean;
      responsibles?: string[] | null;
      estimateMinCents?: number | null;
      estimateMaxCents?: number | null;
      /** Las temporadas de precios: la lista sustituye la entera; `[]` las quita. */
      seasons?: ExpenseSeason[];
      /** Cómo se reparte este gasto. */
      split?: ExpenseSplit;
      /** Pedir la corrección del nombre de lo pagado (con un `name` nuevo). */
      correctPaid?: boolean;
    },
  ): Promise<Expense>;
  /** Borra un gasto. */
  remove(houseId: string, expenseId: string): Promise<void>;
  /** Cambia el reparto (sustituye el entero). */
  setAllocations(
    houseId: string,
    expenseId: string,
    allocations: { userId: string; weight: number }[],
  ): Promise<Expense>;
  /** Acepta ser responsable del gasto. */
  accept(houseId: string, expenseId: string): Promise<Expense>;
  /** Rechaza ser responsable del gasto. */
  reject(houseId: string, expenseId: string): Promise<Expense>;
}

/** Las invitaciones de una casa, en local. */
export interface LocalInvitesApi {
  /** Crea una invitación (aquí sale el código, y solo aquí). */
  create(
    houseId: string,
    input?: { role?: Role; maxUses?: number; days?: number },
  ): Promise<HouseInviteCreated>;
  /**
   * Las invitaciones vigentes de la casa.
   *
   * Cada una es el `HouseInvite` de `core/src/types.ts`: `{ id, role, expiresAt, revokedAt, uses,
   * maxUses, createdAt }` (las fechas en ISO). El código **no** sale aquí.
   */
  list(houseId: string): Promise<HouseInvite[]>;
  /** Revoca la invitación. */
  revoke(houseId: string, inviteId: string): Promise<void>;
}

/** Los cargos de una casa, en local. */
export interface LocalChargesApi {
  /** Los cargos de la casa (con filtro). */
  list(
    houseId: string,
    filter?: { period?: string; expenseId?: string; status?: "paid" | "unpaid" },
  ): Promise<Charge[]>;
  /** Un cargo. */
  get(houseId: string, chargeId: string): Promise<Charge>;
  /** No pagar el cargo (y volver a preverlo). */
  skip(houseId: string, chargeId: string, scope: SkipScope): Promise<Charge>;
  /** Volver a prever un cargo. */
  unskip(houseId: string, chargeId: string): Promise<Charge>;
  /** Aplazar el cargo a otro mes. */
  postpone(houseId: string, chargeId: string, toPeriod: string): Promise<Charge>;
  /** Quitarle el aplazamiento al cargo. */
  unpostpone(houseId: string, chargeId: string): Promise<Charge>;
}

/** Las aportaciones al bote, en local. */
export interface LocalContributionsApi {
  /** Registra una aportación. */
  create(houseId: string, input: ContributionInput): Promise<Contribution>;
  /** Las aportaciones de la casa (con filtro). */
  list(
    houseId: string,
    filter?: { userId?: string; status?: PaymentStatus },
  ): Promise<Contribution[]>;
  /** Una aportación. */
  get(houseId: string, contributionId: string): Promise<Contribution>;
  /** Cambia el importe o la nota. */
  update(
    houseId: string,
    contributionId: string,
    patch: { amountCents?: number; note?: string | null },
  ): Promise<Contribution>;
  /** Borra la aportación. */
  remove(houseId: string, contributionId: string): Promise<void>;
  /** La confirma (el tesorero). */
  confirm(houseId: string, contributionId: string): Promise<Contribution>;
  /** La rechaza (el tesorero). */
  reject(houseId: string, contributionId: string): Promise<Contribution>;
}

/** Los pagos de gastos, en local. */
export interface LocalPaymentsApi {
  /** Registra un pago. */
  create(houseId: string, input: ExpensePaymentInput): Promise<ExpensePayment>;
  /** Los pagos de la casa (con filtro). */
  list(
    houseId: string,
    filter?: { expenseId?: string; status?: PaymentStatus },
  ): Promise<ExpensePayment[]>;
  /** Un pago. */
  get(houseId: string, paymentId: string): Promise<ExpensePayment>;
  /** Borra el pago. */
  remove(houseId: string, paymentId: string): Promise<void>;
  /** Lo confirma (el tesorero). */
  confirm(houseId: string, paymentId: string): Promise<ExpensePayment>;
  /** Lo rechaza (el tesorero). */
  reject(houseId: string, paymentId: string): Promise<ExpensePayment>;
}

/** Las compras puntuales, en local. */
export interface LocalPurchasesApi {
  /** Registra una compra: crea el cargo suelto y su pago, en un paso. */
  create(houseId: string, input: PurchaseInput): Promise<Purchase>;
}

/** Los saldos de una casa, en local. */
export interface LocalBalancesApi {
  /** El saldo de la casa y la caja del bote. */
  house(houseId: string): Promise<Balance>;
  /** El detalle del saldo de una persona. */
  person(houseId: string, userId: string): Promise<PersonBalance>;
  /** El estado de los gastos (con filtro de mes). */
  expensesStatus(houseId: string, period?: string): Promise<ExpenseStatusOut[]>;
  /** El resumen de un mes. */
  month(houseId: string, period: string): Promise<Month>;
}

/**
 * Crea el cliente local.
 *
 * `store` es el almacén del dispositivo (L1.6). `popdata` es el cliente de
 * popdata (L1.8): el que manda los paquetes a los miembros de la casa (por el
 * buzón, L2.4). `now` es el **reloj del dispositivo** (`() => Date.now()`) y
 * `random` es el generador de números aleatorios (`() => number`, entre 0 y 1):
 * se usa para los **ids** de los gastos (para que dos dispositivos noasen el
 * mismo).
 *
 * El reloj del dispositivo **solo** se pasa al reloj fiable (`clock.ts`): con él
 * se escribe lo que cuenta (los sucesos y el mes en curso) y él decide si la
 * hora del dispositivo es de fiar.
 */
export function createLocalClient(options: {
  /** El almacén del dispositivo. */
  store: Store;
  /**
   * El cliente de popdata (para el buzón).
   *
   * Es **opcional**: sin él el cliente funciona igual, pero no manda nada a
   * los demás dispositivos.
   */
  popdata?: PopdataClient;
  /**
   * El reloj del **dispositivo**: `() => Date.now()`.
   *
   * Puede estar muy mal (la pila de la BIOS gastada, o una hora cambiada a
   * mano): por eso no se usa tal cual, sino a través del reloj fiable, que lo
   * corrige con la hora del servidor.
   */
  now?: () => number;
  /** El aleatorio: `() => number` (entre 0 y 1). */
  random?: () => number;
  /** La persona de este dispositivo (si no se pasa, se lee del almacén). */
  person?: Person;
  /**
   * El `deviceId` de este dispositivo (si no se pasa, se lee del almacén).
   *
   * Es lo que va en los eventos que escribe este dispositivo (dentro de lo
   * firmado): sin él, dos dispositivos de la misma persona no se distinguen.
   */
  deviceId?: string;
  /**
   * El nombre de este dispositivo (el que se eligió al instalarlo).
   *
   * Va en los resúmenes: es lo que ven los demás dispositivos ("Móvil", "PC"…).
   */
  deviceName?: string;
  /**
   * La versión de la **app** (la de `app/package.json`).
   *
   * Va en los resúmenes: es lo que permite saber que «Bea tiene una versión antigua».
   */
  appVersion?: string;
  /**
   * El **nombre de la persona** en su cuenta (si el dispositivo lo sabe).
   *
   * Es el nombre que la persona **firma en cada casa** (con un
   * `member_profile`): sin él, el cliente no firma ningún nombre (no hay
   * nombre que firmar).
   */
  accountName?: string;
}): LocalClient {
  const store = options.store;
  /**
   * El reloj fiable: la hora que se usa para escribir los sucesos y para decidir
   * el mes en curso.
   *
   * Es el reloj del dispositivo corregido con la hora del servidor (que sabe
   * desde el `Store`). El reloj del dispositivo **solo** se le pasa a él.
   */
  const reloj: TrustedClock = createTrustedClock(store, options.now ?? (() => Date.now()));
  const aleatorio = options.random ?? aleatorioPorDefecto;
  /** El `deviceId` de este dispositivo (se busca la primera vez y se guarda). */
  let deviceId: string | null = options.deviceId ?? null;
  /**
   * La búsqueda del `deviceId`, si está en marcha.
   *
   * Se cachea **la promesa**: dos llamadas a la vez no pueden buscar el
   * `deviceId` dos veces (y crear dos distintos, con lo que los eventos y
   * los resúmenes llevarían ids diferentes y los demás no los contarían como
   * el mismo dispositivo).
   */
  let deviceIdPromesa: Promise<string> | null = null;
  /** El nombre de este dispositivo (el que ven los demás). */
  const nombreDispositivo = options.deviceName ?? "Dispositivo";
  /**
   * El **nombre de la persona** en su cuenta (si el dispositivo lo sabe).
   *
   * Es el nombre que la persona firma en cada casa (con un `member_profile`):
   * si no se sabe, el cliente no firma ningún nombre.
   */
  let nombreDeLaCuenta: string | null = options.accountName ?? null;

  /**
   * Las casas que este cliente conoce.
   *
   * El `Store` guarda los libros por nombre pero **no sabe decir qué libros
   * hay**: no hay forma de listarlos. Así que el índice vive en el cliente (en
   * memoria) y se llena al crear una casa, al entrar en una o al usarla.
   */
  const casasConocidas = new Set<string>();
  /**
   * Las personas cuyo **código de persona** le han dado a este dispositivo.
   *
   * De un código de persona salen las claves públicas de la persona: sin ellas
   * no se puede firmar en el libro de pareja con ella (ni abrirlo).
   */
  const codigosDePersona = new Map<
    string,
    { signingPublicKey: string; encryptionPublicKey: string }
  >();
  /** Los libros que lleva el buzón, por nombre. */
  const libros: MailboxBooks = {};
  /**
   * El buzón en construcción (su promesa).
   *
   * Se cachea para que dos llamadas a la vez no creen **dos** buzones: el
   * segundo dejaría al primero con un `deviceId` distinto del que firman los
   * eventos de este dispositivo (y los demás no lo contarían como el mismo).
   */
  let buzonPromesa: Promise<Mailbox | null> | null = null;

  /**
   * El buzón del dispositivo (se crea la primera vez que hace falta).
   *
   * Sin cliente de popdata no hay buzón: el cliente escribe en el libro, pero
   * no manda nada a los demás dispositivos.
   */
  async function buzonDe(persona: Person): Promise<Mailbox | null> {
    const popdata = options.popdata;
    if (popdata === undefined) return null;
    if (buzonPromesa === null) buzonPromesa = creaElBuzon(popdata, persona);
    const buzon = await buzonPromesa;
    // Los libros de un tipo que esta versión no conoce también se mandan: el
    // buzón solo manda los libros que lleva, así que hay que añadirlos.
    await anadeLosLibrosDesconocidos();
    return buzon;
  }

  /**
   * Los libros de un tipo que esta versión **no conoce**.
   *
   * Se guardan, se sincronizan y van en la copia de seguridad, pero **no** se
   * pliegan.
   */
  async function librosDesconocidos(): Promise<string[]> {
    return unknownBooksOf(await store.listBooks());
  }

  /**
   * Mete los libros de un tipo desconocido en el buzón (para que se manden).
   *
   * No se pliegan (esta versión no sabe qué son), pero se mandan: sus resúmenes
   * y su reenvío son los que los mantienen vivos entre los dispositivos. No se
   * sabe de quién son los miembros de un libro que no se conoce, así que **no
   * se inventa**: se mandan solo a los dispositivos de quien los tiene (la lista
   * de miembros va vacía).
   */
  async function anadeLosLibrosDesconocidos(): Promise<void> {
    for (const nombre of await librosDesconocidos()) {
      // Los libros que ya lleva el buzón no se tocan (tienen sus miembros).
      if (Object.hasOwn(libros, nombre)) continue;
      const claves = await store.loadBookKeys(nombre);
      // Sin clave no se puede cifrar: el buzón no lo mandaría.
      if (claves.length === 0) continue;
      const eventos = await store.loadEvents(nombre);
      libros[nombre] = {
        name: nombre,
        // La época de la clave más nueva del dispositivo (la que se usa ahora).
        epoch: claves[0].epoch,
        events: eventos,
        versions: versionsDe(eventos),
        members: [],
      };
    }
  }

  /** Crea el buzón del dispositivo (una sola vez). */
  async function creaElBuzon(popdata: PopdataClient, persona: Person): Promise<Mailbox> {
    // El `deviceId` se resuelve **antes** de crear el buzón: así el buzón
    // lleva el mismo `deviceId` que el de los eventos que firma este
    // dispositivo (si no, los demás no pueden contarlo como un dispositivo
    // más, y lo que tiene no llegaría nunca a la casa).
    const id = await deviceIdDe();
    return createMailbox({
      popdata,
      store,
      personId: persona.personId,
      // El resumen dice de qué dispositivo es: sin esto, los demás no
      // pueden saber hasta dónde ha llegado cada cambio.
      deviceId: id,
      deviceName: nombreDispositivo,
      // La versión de la app: va en los resúmenes (para que se sepa si este
      // dispositivo entiende lo que se le manda).
      appVersion: options.appVersion,
      books: libros,
      now: () => reloj.now(),
    });
  }

  /**
   * La persona de este dispositivo: la que le pasaron o la del almacén.
   *
   * `null` si el dispositivo todavía no tiene cuenta (y entonces todo falla
   * con `unauthorized`).
   */
  async function personaDelDispositivo(): Promise<Person | null> {
    if (options.person !== undefined) return options.person;
    const identidad = await store.loadIdentity();
    if (identidad === null) return null;
    const firma = deBase64Url(identidad.signingKey);
    if (firma === null) return null;
    const cifrado = deBase64Url(identidad.encryptionKey);
    return {
      personId: identidad.personId,
      signingKey: firma,
      signingPublicKey: identidad.signingPublicKey,
      // La clave de cifrado de la persona: la del almacén si está **en claro**
      // (los bytes de la clave, en base64url). Con ella salen las claves de
      // los libros personales (`me` y `pair`).
      // Si va cifrada con la contraseña (L2.5), aquí no se puede abrir: el
      // dispositivo se la tiene que pasar en `person`.
      encryptionKey: cifrado ?? new Uint8Array(0),
      encryptionPublicKey: identidad.encryptionPublicKey,
    };
  }

  /**
   * El arranque del cliente: **una sola vez** por ejecución.
   *
   * Es cuando se releen los mensajes que el dispositivo **no entendía** (los
   * que llegaron de una versión más nueva): los que ahora se entienden se
   * procesan y **después** se borran, y los que no se pueden procesar (o los
   * que no se entienden) se quedan.
   */
  let arranque: Promise<void> | null = null;

  /** El arranque (la primera vez que se usa el cliente). */
  async function arranca(): Promise<void> {
    if (arranque === null) arranque = arrancaUnaVez();
    await arranque;
  }

  /** La persona de este dispositivo, o un error si el dispositivo no tiene cuenta. */
  async function exigePersona(): Promise<Person> {
    // La primera vez que se usa el cliente se releen los mensajes guardados
    // (los que el dispositivo no entendía): al actualizar la app, lo que ahora
    // se entiende se procesa.
    await arranca();
    const persona = await personaDelDispositivo();
    if (persona === null) throw errorDe("unauthorized");
    return persona;
  }

  /** El arranque, una vez: relee los guardados y procesa los que se entienden. */
  async function arrancaUnaVez(): Promise<void> {
    try {
      // El reloj: se carga el desfase guardado con la hora del servidor (para
      // saber la hora buena aunque el reloj del dispositivo esté mal).
      await reloj.cargar();
    } catch {
      // Si el desfase no se puede leer, el reloj sigue con el del dispositivo
      // (que puede estar mal, pero la app sigue funcionando).
    }
    try {
      const persona = await personaDelDispositivo();
      const entendidos = await rereadForeign(store, (texto) => ahoraSeEntiende(texto));
      for (const mensaje of entendidos) {
        // Se procesa **antes** de borrar: si se corta a mitad (o si no se puede
        // procesar, como un paquete sin clave), el mensaje sigue guardado y no
        // se pierde (no hace falta volver a guardarlo: ya estaba).
        if (!(await procesaElEntendido(mensaje, persona))) continue;
        await store.removeForeign([mensaje.id]);
      }
      // Y los **apartados** (lo que se descartó sin borrarlo): también se releen,
      // porque lo que se apartó puede que ahora se entienda (al actualizar la
      // app).
      for (const apartado of await store.loadSetAside()) {
        // Lo que esta versión **no** entiende se queda apartado (no se toca).
        if (!ahoraSeEntiende(apartado.text)) continue;
        // Se procesa **antes** de quitarlo de apartados: si se corta a mitad (o si
        // no se puede procesar, como un paquete sin clave), el apartado se queda
        // y no se pierde.
        const mensaje: ForeignMessage = {
          id: apartado.id,
          text: apartado.text,
          at: apartado.at,
        };
        if (!(await procesaElEntendido(mensaje, persona))) continue;
        await store.removeSetAside([apartado.id]);
      }
    } catch {
      // Si algo falla al releer, el cliente sigue: los mensajes y los apartados
      // se quedan guardados (para el próximo arranque) y no se dice nada de ellos.
    }
  }

  /**
   * Si un texto guardado se entiende **ahora**.
   *
   * Hoy se entienden un **resumen** (el de los dispositivos) y un **paquete**
   * ("<libro>|<época>|<sobre>"): lo demás es de una versión más nueva.
   */
  function ahoraSeEntiende(texto: string): boolean {
    if (parseSummary(texto) !== null) return true;
    return esPaquete(texto);
  }

  /**
   * Procesa un mensaje guardado que **ahora** se entiende: un resumen (se
   * aplica) o un paquete (se abre y se guarda).
   *
   * Devuelve si se ha podido procesar (si no, el mensaje se queda guardado).
   */
  async function procesaElEntendido(
    mensaje: ForeignMessage,
    persona: Person | null,
  ): Promise<boolean> {
    // Un resumen: se aplica (como el que llega por el buzón).
    const resumen = parseSummary(mensaje.text);
    if (resumen !== null) {
      if (persona === null) return false;
      const buzon = await buzonDe(persona);
      if (buzon === null) return false;
      await buzon.applySummary({ [resumen.book]: resumen.resumen });
      return true;
    }
    // Un paquete: se abre con las claves de su libro y se guarda.
    return guardaElPaquete(mensaje.text);
  }

  /**
   * Abre un paquete guardado con las claves de su libro y guarda sus eventos.
   *
   * Es lo mismo que hace el buzón con el paquete que llega: si ninguna clave
   * lo abre, no se puede guardar (y el mensaje se queda guardado).
   */
  async function guardaElPaquete(texto: string): Promise<boolean> {
    if (!esPaquete(texto)) return false;
    const [nombre, , sobre] = texto.split("|");
    const claves = await store.loadBookKeys(nombre);
    if (claves.length === 0) return false;
    let eventos: Event[];
    try {
      eventos = openPackageWithKeys(sobre, claves, nombre).pkg.events;
    } catch {
      // Ninguna clave lo abre: se queda guardado (por si la clave llega
      // después).
      return false;
    }
    const actuales = await store.loadEvents(nombre);
    const nuevos = eventos.filter((evento) => !actuales.some((otro) => sameEvent(otro, evento)));
    if (nuevos.length === 0) return true;
    const guardados = sortEvents([...actuales, ...nuevos]);
    await store.saveEvents(nombre, guardados);
    // El libro del buzón (si lo lleva) queda al día: lo que manda en los
    // resúmenes es lo que tiene.
    const delLibro = libros[nombre];
    if (delLibro !== undefined) {
      delLibro.events = guardados;
      delLibro.versions = versionsDe(guardados);
    }
    return true;
  }

  /**
   * El `deviceId` de este dispositivo: el que va en sus eventos.
   *
   * Es el que se le pasó, o el del almacén (donde está la identidad del
   * dispositivo). Sin ninguno de los dos, el dispositivo tiene uno propio
   * (que no cambia mientras viva el cliente).
   *
   * La búsqueda se **cachea con su promesa**: dos llamadas a la vez no pueden
   * buscarlo dos veces (y crear dos `deviceId` distintos, con lo que los
   * eventos y los resúmenes llevarían ids diferentes).
   */
  async function deviceIdDe(): Promise<string> {
    if (deviceId !== null) return deviceId;
    if (deviceIdPromesa === null) deviceIdPromesa = buscaElDeviceId();
    return await deviceIdPromesa;
  }

  /** Busca (o crea) el `deviceId` de este dispositivo. */
  async function buscaElDeviceId(): Promise<string> {
    const identidad = await store.loadIdentity();
    const id = identidad !== null ? identidad.deviceId : createDeviceId();
    deviceId = id;
    return id;
  }

  /** El libro de una casa, con los eventos que tiene el dispositivo. */
  async function libroDe(houseId: string, persona: Person): Promise<Book> {
    const nombre = houseBookName(houseId);
    const eventos = await store.loadEvents(nombre);
    const libro = new Book(
      nombre,
      persona.personId,
      await deviceIdDe(),
      persona.signingPublicKey,
      persona.signingKey,
      clavesPublicas(eventos),
    );
    // Los eventos de los demás autores solo entran si se conoce su clave
    // pública (para comprobar la firma): las llevan los propios eventos.
    libro.merge(eventos);
    return libro;
  }

  /** La casa, con su libro y su estado plegado. */
  async function casaDe(houseId: string, persona: Person): Promise<Casa> {
    // La casa queda en la lista de las que conoce el cliente (aunque el
    // dispositivo la haya recibido por el buzón).
    casasConocidas.add(houseId);
    const libro = await libroDe(houseId, persona);
    const casa: Casa = {
      houseId,
      libro,
      persona,
      ...await estadoDe(houseId, libro, reloj.now(), store, reloj),
    };
    // Una versión **de cuentas** avisa en cada libro compartido que abre: lo
    // emite la maquinaria (nunca la persona).
    await avisaElLibroDeCuentas(casa);
    // La persona firma su nombre en la casa si allí no es el de su cuenta: así
    // su nombre llega a todos (y solo a las casas donde ella es miembro).
    await firmaElNombre(casa);
    return casa;
  }

  /**
   * El aviso de cuentas al abrir un libro compartido (si esta versión es de
   * cuentas): lo escribe la maquinaria y lo manda a los miembros.
   */
  async function avisaElLibroDeCuentas(casa: Casa): Promise<void> {
    const aviso = bookRequiresDeCuentas(casa.libro);
    if (aviso === null) return;
    casa.libro.append("book_requires", { proto: aviso.proto, reason: aviso.reason }, reloj.now());
    await store.saveEvents(casa.libro.name, casa.libro.all());
    await mandaElLibro(casa);
  }

  /**
   * Firma el **nombre de la persona** en la casa, si hace falta.
   *
   * Cada persona firma su nombre en cada casa: si su nombre allí no es el de
   * su cuenta (`null` o distinto), lo firma (con un `member_profile`).
   *
   * Si el dispositivo no sabe el nombre de la cuenta, no firma nada: no hay
   * nombre que firmar (y un `member_profile` que no vale no contaría).
   */
  async function firmaElNombre(casa: Casa): Promise<void> {
    const nombre = nombreDeLaCuenta;
    if (nombre === null || !nombreValido(nombre)) return;
    // Un libro que necesita una versión más nueva **no se escribe**: el nombre
    // se firma después de actualizar (firmarlo aquí dejaría el libro a medias).
    if (casa.needsUpdate) return;
    // No es miembro de esta casa: aquí no firma su nombre.
    const yo = casa.estado.members[casa.persona.personId];
    if (yo === undefined) return;
    // Ya está firmado con ese nombre: no hay nada que hacer (y si lo
    // firmara otra vez, sería un `noop`).
    if (yo.name === nombre) return;
    await escribe(casa, reloj.now(), [{ kind: "member_profile", data: { name: nombre } }]);
  }

  /**
   * El libro propio de esta persona (`me:<personId>`), con su estado plegado.
   *
   * La clave del libro se **deriva** la primera vez que hace falta (y se
   * guarda en el almacén): sale de la clave de cifrado de la persona, así que
   * es la misma en todos sus dispositivos.
   */
  async function libroPropio(persona: Person): Promise<{ libro: Book; estado: PersonalState }> {
    const nombre = meBookName(persona.personId);
    // La clave del libro sale de la clave de cifrado de la persona: sin ella
    // no se puede derivar (y una clave vacía sería la misma para todo el
    // mundo). El dispositivo tiene que tener la clave de su persona.
    if (persona.encryptionKey.length === 0) throw errorDe("unauthorized");
    // La clave del libro: solo la primera vez que hace falta.
    if (await store.loadBookKey(nombre, EPOCA) === null) {
      await store.saveBookKey(nombre, EPOCA, aBase64Url(meBookKey(persona)));
    }
    const eventos = await store.loadEvents(nombre);
    const libro = new Book(
      nombre,
      persona.personId,
      await deviceIdDe(),
      persona.signingPublicKey,
      persona.signingKey,
    );
    // El libro propio es **suyo**: sin la clave de su dueña ningún suceso
    // ajeno entra (y no hay ninguno que deba entrar).
    libro.merge(eventos);
    return { libro, estado: estadoMe(libro) };
  }

  /**
   * El libro de pareja con otra persona (`pair:<a>:<b>`), con su estado plegado.
   *
   * Si el libro **no** existe todavía (la otra persona es nueva), se **crea**:
   * con la clave `pairBookKey` y con las claves públicas de la otra persona.
   */
  async function libroDePareja(
    persona: Person,
    otra: { personId: string; signingPublicKey: string; encryptionPublicKey: string },
  ): Promise<{ libro: Book; estado: PersonalState }> {
    const nombre = pairBookName(persona.personId, otra.personId);
    // La clave del libro: solo la primera vez que hace falta. Es la que sale
    // del secreto compartido de las dos personas (la misma en los dos lados).
    if (await store.loadBookKey(nombre, EPOCA) === null) {
      let clave: Uint8Array;
      try {
        clave = pairBookKey(persona, otra);
      } catch {
        // Sin la clave de cifrado de la persona (el dispositivo está
        // bloqueado) el libro de pareja no se puede abrir.
        throw errorDe("unauthorized");
      }
      await store.saveBookKey(nombre, EPOCA, aBase64Url(clave));
    }
    const eventos = await store.loadEvents(nombre);
    const libro = new Book(
      nombre,
      persona.personId,
      await deviceIdDe(),
      persona.signingPublicKey,
      persona.signingKey,
      // La clave pública de la otra parte: sin ella sus sucesos no entrarían.
      { [otra.personId]: otra.signingPublicKey },
    );
    libro.merge(eventos);
    return { libro, estado: estadoPair(libro) };
  }

  /**
   * Las personas que este cliente conoce: los miembros de las casas que sabe y
   * las personas cuyo código le han dado.
   *
   * De cada una: su id, su nombre (si lo tiene) y sus claves públicas (si las
   * trajo): sin las claves públicas no se puede firmar en su libro de pareja.
   */
  async function personasConocidas(persona: Person): Promise<PersonaConocida[]> {
    const conocidos = new Map<string, PersonaConocida>();
    // Los miembros de las casas que este cliente conoce.
    for (const houseId of [...casasConocidas]) {
      const casa = await casaDe(houseId, persona);
      // Las claves públicas de los miembros: el estado de la casa no las tiene
      // todas (quien la crea no trae las suyas), así que se sacan del libro.
      const claves = clavesDeLaCasa(await store.loadEvents(houseBookName(houseId)));
      for (const miembro of Object.values(casa.estado.members)) {
        if (miembro.personId === persona.personId) continue;
        const delLibro = claves[miembro.personId];
        // De una casa a otra puede aparecer dos veces: la que trae las claves
        // vale (la otra no sabe nada).
        const existente = conocidos.get(miembro.personId);
        if (existente !== undefined && existente.signingPublicKey !== "") continue;
        conocidos.set(miembro.personId, {
          personId: miembro.personId,
          name: miembro.name ?? "",
          signingPublicKey: miembro.signingPublicKey ?? delLibro?.signingPublicKey ?? "",
          encryptionPublicKey: miembro.encryptionPublicKey ?? delLibro?.encryptionPublicKey ?? "",
        });
      }
    }
    // Y las personas cuyo código le han dado (las que no están en una casa).
    for (const [personId, claves] of codigosDePersona) {
      if (personId === persona.personId) continue;
      if (conocidos.has(personId)) continue;
      conocidos.set(personId, {
        personId,
        name: "",
        signingPublicKey: claves.signingPublicKey,
        encryptionPublicKey: claves.encryptionPublicKey,
      });
    }
    return [...conocidos.values()];
  }

  /**
   * La otra parte de una deuda: sus claves públicas, para poder firmar en el
   * libro de pareja con ella.
   *
   * Se conoce si es **housemate** (está en alguna casa de las que sé) o si le
   * han dado su **código de persona**. `null` si no se la conoce.
   */
  async function otraParteDe(
    persona: Person,
    personId: string,
  ): Promise<PersonaConocida | null> {
    for (const otra of await personasConocidas(persona)) {
      if (otra.personId !== personId) continue;
      // Sin las dos claves públicas no se puede abrir el libro de pareja.
      if (otra.signingPublicKey === "" || otra.encryptionPublicKey === "") continue;
      return otra;
    }
    return null;
  }

  /**
   * Los nombres de las personas y de los contactos que este cliente sabe.
   *
   * - La otra parte de una deuda con una **persona**: el nombre que tiene en
   *   la casa (si es housemate), o `""` si no se sabe.
   * - La otra parte de una deuda con un **contacto**: el nombre del contacto.
   * - Quien pregunta: el nombre de su cuenta, o `""`.
   */
  async function nombresDe(persona: Person): Promise<Record<string, string>> {
    const nombres: Record<string, string> = {};
    // Los contactos (los del libro propio).
    const { estado } = await libroPropio(persona);
    for (const contacto of Object.values(estado.contacts)) {
      if (contacto.deletedAt !== null) continue;
      nombres[contacto.contactId] = contacto.name;
    }
    // Las personas: los miembros de las casas que sabe y las de los códigos.
    for (const otra of await personasConocidas(persona)) {
      nombres[otra.personId] = otra.name;
    }
    // Y la que pregunta: el nombre de su cuenta.
    nombres[persona.personId] = nombreDeLaCuenta ?? "";
    return nombres;
  }

  /**
   * Las deudas de los libros que el dispositivo conoce, con **aplicadas** las
   * decisiones que ya están tomadas (los `debt_accepted` y los `debt_rejected`
   * de los libros `pair`).
   *
   * Devuelve las deudas de **todas** las partes (el `me` y los `pair`) y las
   * decisiones que ya se han tomado (por id de deuda): las decisiones las
   * necesitan también las deudas que nacen en la casa (L6.5).
   */
  async function deudasDeLosLibros(
    persona: Person,
  ): Promise<{ deudas: PersonalDebt[]; decisiones: Map<string, "open" | "rejected"> }> {
    const deudas: PersonalDebt[] = [];
    /** Las decisiones ya tomadas: por id de deuda. */
    const decisiones = new Map<string, "open" | "rejected">();
    // El libro propio: los contactos y las deudas con un contacto (las
    // borradas ya no están en el estado).
    const { estado: propioEstado } = await libroPropio(persona);
    for (const deuda of Object.values(propioEstado.debts)) deudas.push(deuda);
    // Los libros de pareja: las deudas con otra persona.
    for (const otra of await personasConocidas(persona)) {
      if (otra.signingPublicKey === "" || otra.encryptionPublicKey === "") continue;
      const { libro, estado } = await libroDePareja(persona, otra);
      // Las decisiones de este libro: una deuda pendiente de aceptación con un
      // `debt_accepted` sale **abierta** (y con un `debt_rejected`,
      // **rechazada**). Se miran los sucesos y no el estado plegado: el
      // suceso puede haber llegado antes que la deuda (y entonces el reductor
      // no lo pudo aplicar).
      for (const evento of libro.known()) {
        if (evento.kind !== "debt_accepted" && evento.kind !== "debt_rejected") continue;
        const debtId = textoDe(evento.data, "debtId");
        if (debtId === null) continue;
        decisiones.set(debtId, evento.kind === "debt_accepted" ? "open" : "rejected");
      }
      for (const deuda of Object.values(estado.debts)) deudas.push(deuda);
    }
    // Y se aplican las decisiones a las deudas que siguen pendientes.
    return {
      deudas: deudas.map((deuda) => {
        if (deuda.status !== "pending_acceptance") return deuda;
        const decision = decisiones.get(deuda.debtId);
        if (decision === undefined) return deuda;
        return { ...deuda, status: decision };
      }),
      decisiones,
    };
  }

  /**
   * Las deudas que **nacen en las casas** que este cliente conoce.
   *
   * Se **calculan** del estado de cada casa (no se copian): por cada
   * aportación y por cada pago con `paidBy`, nace una deuda de quien debe la
   * parte a quien puso el dinero.
   *
   * - Solo la ven las **dos partes** de la deuda (la cuenta personal es
   *   privada).
   * - La decisión del libro de pareja (si la hay) manda: un `debt_accepted`
   *   la deja **abierta** y un `debt_rejected`, **rechazada**.
   */
  async function deudasDeLasCasas(
    persona: Person,
    decisiones: Map<string, "open" | "rejected">,
  ): Promise<DeudaVista[]> {
    const deudas: DeudaVista[] = [];
    for (const houseId of [...casasConocidas]) {
      const casa = await casaDe(houseId, persona);
      // Las casas de las que ya no es miembro no cuentan.
      if (casa.estado.members[persona.personId] === undefined) continue;
      for (const deuda of debtsOfHouse(casa.estado, casa.aportaciones, casa.pagos)) {
        // La deuda es de sus dos partes: los demás de la casa no la ven.
        if (deuda.debtorId !== persona.personId && deuda.counterpartyId !== persona.personId) {
          continue;
        }
        // La decisión del libro de pareja (si la hay) manda.
        const decision = deuda.status === "pending_acceptance"
          ? decisiones.get(deuda.debtId)
          : undefined;
        deudas.push({
          deuda: {
            ...deudaComoDeudaPersonal(deuda),
            status: decision ?? deuda.status,
          },
          origin: deuda.origin,
        });
      }
    }
    return deudas;
  }

  /**
   * La deuda de la casa con ese id (si la hay): la **calculada** del estado de
   * las casas que este cliente conoce.
   */
  async function deudaDeLaCasa(persona: Person, debtId: string): Promise<HouseDebt | null> {
    for (const houseId of [...casasConocidas]) {
      const casa = await casaDe(houseId, persona);
      if (casa.estado.members[persona.personId] === undefined) continue;
      for (const deuda of debtsOfHouse(casa.estado, casa.aportaciones, casa.pagos)) {
        if (deuda.debtId === debtId) return deuda;
      }
    }
    return null;
  }

  /**
   * El libro donde está una deuda: el propio (si es con un contacto) o el de
   * pareja con la otra parte.
   */
  async function libroDeLaDeuda(
    persona: Person,
    deuda: PersonalDebt,
  ): Promise<{
    nombre: string;
    libro: Book;
    plegar: (book: Book) => PersonalState;
    miembros: string[];
  }> {
    // Con un contacto: la deuda vive en el libro propio.
    if (deuda.counterpartyKind === "contact") {
      const { libro } = await libroPropio(persona);
      return {
        nombre: meBookName(persona.personId),
        libro,
        plegar: estadoMe,
        miembros: [persona.personId],
      };
    }
    // Con una persona: en el libro de pareja de los dos.
    const otroId = persona.personId === deuda.createdById
      ? deuda.counterpartyId
      : deuda.createdById;
    const otra = await otraParteDe(persona, otroId);
    // La otra parte no existe para mí: su deuda tampoco.
    if (otra === null) throw errorDe("debt_not_found");
    const { libro } = await libroDePareja(persona, otra);
    return {
      nombre: pairBookName(persona.personId, otra.personId),
      libro,
      plegar: estadoPair,
      miembros: [persona.personId, otra.personId],
    };
  }

  /**
   * Escribe sucesos en un libro personal: los pliega y, si el reductor no
   * acepta alguno, la acción falla con su `code` (y el suceso no se guarda:
   * en el servidor la acción tampoco habría pasado).
   *
   * Si valen, el libro se guarda en el almacén y se manda por el buzón.
   *
   * `comprobado` es un `code` de rechazo que **el cliente ya ha comprobado**
   * (y que el reductor no conoce): el reductor rechaza el suceso por su
   * cuenta, pero su regla no sabe de lo que el cliente sí (como la deuda
   * borrada de un contacto, que no impide borrarlo).
   */
  async function escribeEnLibro(
    persona: Person,
    nombre: string,
    libro: Book,
    plegar: (book: Book) => PersonalState,
    eventos: { kind: string; data: Record<string, unknown> }[],
    miembros: string[],
    comprobado?: string,
  ): Promise<PersonalState> {
    // Un libro que necesita una versión más nueva **no se escribe**: una
    // versión vieja no sabe qué pasó y dejaría el libro a medias.
    if (needsUpdate(nombre, libro.known())) throw errorDe("update_required");
    const at = reloj.now();
    // El aviso de la maquinaria (si lo hay) va **antes** del suceso: el
    // `book_requires` tiene que quedar **delante** en el libro (si no, una
    // versión vieja seguiría plegando el suceso crítico nuevo).
    avisaAntesDeEscribir(libro, eventos, at);
    const nuevos = eventos.map((evento) => libro.append(evento.kind, evento.data, at));
    const estado = plegar(libro);
    for (const evento of nuevos) {
      const rechazo = rechazoDe(libro.rejected, evento);
      if (rechazo === null) continue;
      if (rechazo === comprobado) continue;
      throw errorDe(RECHAZOS[rechazo] ?? rechazo);
    }
    await store.saveEvents(nombre, libro.all());
    await mandaElLibroPersonal(persona, nombre, libro, miembros);
    // La fila del propio dispositivo queda al día y se manda el resumen: los
    // demás saben que ya tiene el cambio.
    await actualizaTuFilaPersonal(persona, nombre, libro);
    return estado;
  }

  /** Manda un libro personal a sus miembros (y a este dispositivo), por el buzón. */
  async function mandaElLibroPersonal(
    persona: Person,
    nombre: string,
    libro: Book,
    miembros: string[],
  ): Promise<void> {
    const buzon = await buzonDe(persona);
    if (buzon === null) return;
    const paraMandar: MailboxBook = {
      name: nombre,
      epoch: EPOCA,
      events: libro.all(),
      versions: libro.versions(),
      members: miembros,
    };
    // El buzón solo manda los libros que conoce.
    libros[nombre] = paraMandar;
    await buzon.publish(paraMandar);
  }

  /** Actualiza la fila del **propio dispositivo** en un libro personal. */
  async function actualizaTuFilaPersonal(
    persona: Person,
    nombre: string,
    libro: Book,
  ): Promise<void> {
    const ahora = reloj.now();
    await store.saveDeviceState(nombre, {
      personId: persona.personId,
      deviceId: await deviceIdDe(),
      name: nombreDispositivo,
      versions: { ...libro.versions() },
      // El nivel del protocolo de este dispositivo: el de esta versión.
      proto: CORE_PROTOCOL,
      at: ahora,
      receivedAt: ahora,
    });
    const buzon = await buzonDe(persona);
    if (buzon === null) return;
    await buzon.sendSummaries();
  }

  /**
   * Escribe eventos en el libro de la casa: los guarda en el almacén y los
   * manda a los miembros por el buzón.
   *
   * Si el reductor rechaza alguno, la acción falla con su `code` (y el evento
   * no se guarda: en el servidor la acción tampoco habría pasado).
   */
  async function escribe(
    casa: Casa,
    at: number,
    eventos: { kind: string; data: Record<string, unknown> }[],
  ): Promise<void> {
    // Un libro que necesita una versión más nueva **no se escribe**: una
    // versión vieja no sabe qué pasó y dejaría el libro a medias.
    if (casa.needsUpdate) throw errorDe("update_required");
    // El aviso de la maquinaria (si lo hay) va **antes** del suceso: lo emite
    // el núcleo, nunca la persona. Y tiene que quedar **delante** en el libro
    // (si no, una versión vieja seguiría plegando el suceso crítico nuevo).
    avisaAntesDeEscribir(casa.libro, eventos, at);
    const nuevos = eventos.map((evento) => casa.libro.append(evento.kind, evento.data, at));
    await compruebaGuardaYManda(casa, nuevos);
  }

  /**
   * Mira si el reductor ha rechazado los eventos nuevos y, si no, guarda el
   * libro en el almacén y lo manda a los miembros.
   */
  async function compruebaGuardaYManda(casa: Casa, nuevos: Event[]): Promise<void> {
    const plegado = await estadoDe(casa.houseId, casa.libro, reloj.now(), store, reloj);
    for (const evento of nuevos) {
      const rechazo = rechazoDe(plegado.rechazos, evento);
      if (rechazo !== null) throw errorDe(RECHAZOS[rechazo] ?? rechazo);
    }
    casa.estado = plegado.estado;
    casa.ingresos = plegado.ingresos;
    casa.gastos = plegado.gastos;
    casa.cargos = plegado.cargos;
    casa.aportaciones = plegado.aportaciones;
    casa.pagos = plegado.pagos;
    casa.compras = plegado.compras;
    casa.devoluciones = plegado.devoluciones;
    casa.reservas = plegado.reservas;
    casa.planes = plegado.planes;
    casa.correcciones = plegado.correcciones;
    casa.saldos = plegado.saldos;
    casa.needsUpdate = plegado.needsUpdate;
    casa.needsUpdateSince = plegado.needsUpdateSince;
    casa.needsUpdateReason = plegado.needsUpdateReason;
    await store.saveEvents(casa.libro.name, casa.libro.all());
    await mandaElLibro(casa);
    // La fila del propio dispositivo queda al día y se manda el resumen: los
    // demás saben que ya tiene el cambio.
    await actualizaTuFila(casa);
  }

  /**
   * Actualiza la fila del **propio dispositivo** (lo que tiene de cada libro)
   * y manda el resumen del libro.
   *
   * La fila propia está **siempre al día**: es lo que dice que este
   * dispositivo tiene el cambio (y lo que hace que un cambio sea definitivo).
   */
  async function actualizaTuFila(casa: Casa): Promise<void> {
    const versiones = casa.libro.versions();
    const ahora = reloj.now();
    await store.saveDeviceState(casa.libro.name, {
      personId: casa.persona.personId,
      deviceId: await deviceIdDe(),
      name: nombreDispositivo,
      versions: { ...versiones },
      // El nivel del protocolo de este dispositivo: el de esta versión.
      proto: CORE_PROTOCOL,
      at: ahora,
      receivedAt: ahora,
    });
    const buzon = await buzonDe(casa.persona);
    if (buzon === null) return;
    await buzon.sendSummaries();
  }

  /**
   * Los cambios que **cuentan** y pueden estar repetidos: los gastos, las
   * aportaciones, los pagos y las compras.
   *
   * Los que el reductor rechazó no cuentan (no están en el historial) y los
   * que ya no están (un gasto, una aportación o un pago **borrado**) tampoco:
   * no existen, así que no se avisa de duplicados de cosas que ya no están.
   */
  function cambiosQueSuman(casa: Casa): Cambio[] {
    // Los `unknown_kind` no son rechazos: solo dicen que un reductor no
    // conoce ese tipo de suceso (los valida otro).
    const rechazados = new Set(
      casa.rechazos
        .filter((rechazo) => rechazo.code !== "unknown_kind")
        .map((rechazo) => rechazo.event.id),
    );
    // Los cambios que ya no están (los borrados): sus ids.
    const borrados = new Set([
      ...Object.keys(casa.gastos.deleted),
      ...Object.keys(casa.aportaciones.deleted),
      ...Object.keys(casa.pagos.deleted),
    ]);
    const cambios: Cambio[] = [];
    for (const evento of casa.libro.known()) {
      if (rechazados.has(evento.id)) continue;
      const forma = formaDeEvento(evento);
      if (forma === null) continue;
      if (estaBorrado(evento, borrados)) continue;
      cambios.push({
        id: evento.id,
        forma,
        texto: textoDe(evento.data, "name") ?? textoDe(evento.data, "note") ?? "",
      });
    }
    // Las compras: las representa su cargo suelto (el `charge_created`), no su
    // pago (si no, una compra se parecería a sí misma).
    for (const compra of Object.values(casa.compras.purchases)) {
      const cargo = compra.charge;
      const evento = casa.libro.known().find((otro) =>
        otro.kind === "charge_created" && textoDe(otro.data, "chargeId") === cargo.chargeId
      );
      if (evento === undefined || rechazados.has(evento.id)) continue;
      cambios.push({
        id: evento.id,
        forma: {
          tipo: "purchase",
          cantidad: cargo.amountCents,
          texto: normaliza(cargo.name),
          personas: compra.payment.payers.map((pagador) => pagador.userId ?? "").sort(),
          at: evento.at,
        },
        texto: cargo.name,
      });
    }
    return cambios;
  }

  /** Manda el libro de la casa a sus miembros (y a este dispositivo), por el buzón. */
  async function mandaElLibro(casa: Casa): Promise<void> {
    const buzon = await buzonDe(casa.persona);
    if (buzon === null) return;
    const nombre = casa.libro.name;
    const libro: MailboxBook = {
      name: nombre,
      epoch: await epochDe(nombre, casa.estado),
      events: casa.libro.all(),
      versions: casa.libro.versions(),
      members: Object.keys(casa.estado.members),
    };
    // El buzón solo manda los libros que conoce.
    libros[nombre] = libro;
    await buzon.publish(libro);
  }

  /** Manda unos eventos de un libro a quien sea (por el buzón). */
  async function mandaEventos(
    persona: Person,
    nombre: string,
    epoch: number,
    eventos: Event[],
    to: string[],
  ): Promise<void> {
    const buzon = await buzonDe(persona);
    if (buzon === null) return;
    const libro: MailboxBook = {
      name: nombre,
      epoch,
      events: eventos,
      versions: versionsDe(eventos),
      members: to,
    };
    // El buzón solo manda los libros que conoce: si el libro ya estaba (con
    // sus miembros), no se cambia lo que lleva.
    if (!Object.hasOwn(libros, nombre)) libros[nombre] = libro;
    await buzon.publish(libro);
  }

  /**
   * La clave de casa, **sellada** para el miembro nuevo.
   *
   * La caja (X25519) la abre solo él, con su clave privada. Va en un `put`
   * con el texto del buzón ("<libro>|<época>|<caja>"): el viaje entero de la
   * clave (y el del libro entero) es cosa de L3.7.
   */
  async function mandaLaClave(casa: Casa, miembro: HouseMember): Promise<void> {
    if (options.popdata === undefined) return;
    const nombre = casa.libro.name;
    const epoch = await epochDe(nombre, casa.estado);
    const guardada = await store.loadBookKey(nombre, epoch);
    if (guardada === null) return;
    const clave = deBase64Url(guardada);
    if (clave === null) return;
    let caja: { ephemeralPublicKey: string; box: string };
    try {
      caja = sealHouseKeyFor(clave, miembro);
    } catch {
      // El miembro no tiene una clave pública válida: no se le puede mandar
      // la clave (y el libro no lo puede abrir).
      return;
    }
    const texto = `${nombre}|${epoch}|${aBase64Url(cajaEnBytes(caja))}`;
    await options.popdata.put([miembro.personId], aBase64Estandar(texto));
  }

  /** La época de la clave de la casa: la de la clave más nueva del dispositivo. */
  async function epochDe(nombre: string, estado: HouseState): Promise<number> {
    const claves = await store.loadBookKeys(nombre);
    if (claves.length > 0) return claves[0].epoch;
    // Sin clave guardada, la casa está en su primera época.
    return Math.max(estado.epoch, 1);
  }

  /** La casa, tal y como la ve quien pregunta. */
  function casaDeSalida(casa: Casa): House {
    const mio = casa.estado.members[casa.persona.personId];
    return {
      id: casa.houseId,
      name: casa.estado.name ?? "",
      fixedSplit: casa.estado.fixedSplit,
      variableSplit: casa.estado.variableSplit,
      createdAt: new Date(creadoEn(casa.libro)).toISOString(),
      memberCount: Object.keys(casa.estado.members).length,
      myRole: mio?.role ?? "member",
      isTreasurer: mio?.isTreasurer ?? false,
      // La opción de «cada uno ve solo lo suyo» y los porcentajes de la casa:
      // lo que la interfaz necesita saber de la casa.
      ownOnly: casa.estado.ownOnly,
      shares: casa.estado.shares,
    };
  }

  /** Los miembros de la casa, en el orden del servidor (por cuándo entraron). */
  function miembrosDe(casa: Casa): Member[] {
    const miembros = Object.values(casa.estado.members);
    // El orden es por cuándo entraron (y, a igualdad, el del libro: el
    // orden es estable).
    miembros.sort((a, b) => a.joinedAt - b.joinedAt);
    return miembros.map((miembro) => memberOut(miembro, casa.estado));
  }

  /** Un miembro, tal y como lo ve quien pregunta. */
  function memberOut(miembro: HouseMember, estado: HouseState): Member {
    const baja = miembro.pendingDemotion;
    return {
      userId: miembro.personId,
      name: miembro.name ?? "",
      // En local no hay nombre de usuario: la persona es su id.
      username: "",
      role: miembro.role,
      isTreasurer: miembro.isTreasurer,
      participates: miembro.participates,
      joinedAt: new Date(miembro.joinedAt).toISOString(),
      pendingDemotion: baja === null
        ? null
        : { to: baja.to, effectiveAt: new Date(baja.effectiveAt).toISOString() },
      demotionRequestedBy: baja === null ? null : quienPidioLaBaja(estado, baja.requestedBy),
      // El modo de excedente es de cada persona (lo elige ella).
      surplus: miembro.surplus,
    };
  }

  /** Quién pidió la baja pendiente de un miembro. */
  function quienPidioLaBaja(
    estado: HouseState,
    personId: string,
  ): { userId: string; username: string; name: string } {
    const miembro = estado.members[personId];
    return { userId: personId, username: "", name: miembro?.name ?? "" };
  }

  /**
   * Contestar si se es responsable de un gasto: se acepta o se rechaza.
   *
   * Solo contesta quien es responsable del gasto, y solo una vez: si ya
   * contestó, no hay nada pendiente.
   */
  async function contesta(
    houseId: string,
    expenseId: string,
    status: "accepted" | "rejected",
  ): Promise<Expense> {
    const persona = await exigePersona();
    const casa = await casaDe(houseId, persona);
    exigeMiembro(casa);
    const gasto = casa.gastos.expenses[expenseId];
    if (gasto === undefined) throw errorDe("expense_not_found");
    const responsable = gasto.responsibles.find((r) => r.personId === persona.personId);
    if (responsable === undefined || responsable.status !== "pending") {
      throw errorDe("responsibility_not_pending");
    }
    await escribe(casa, reloj.now(), [{
      kind: "responsibility_changed",
      data: { expenseId, personId: persona.personId, status },
    }]);
    return expenseOut(casa.gastos.expenses[expenseId], casa.estado);
  }

  const houses: LocalHousesApi = {
    list: async () => {
      const persona = await exigePersona();
      const casas: House[] = [];
      for (const houseId of [...casasConocidas]) {
        const casa = await casaDe(houseId, persona);
        // Las casas de las que **no** es miembro no salen (para ella no existen).
        if (casa.estado.members[persona.personId] === undefined) continue;
        casas.push(casaDeSalida(casa));
      }
      // Las más antiguas primero (como el servidor).
      casas.sort((a, b) => (a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : 0));
      return casas;
    },
    create: async (name) => {
      const persona = await exigePersona();
      const houseId = crypto.randomUUID();
      const nombre = houseBookName(houseId);
      // La clave de la casa es nueva y es la de la primera época.
      await store.saveBookKey(nombre, 1, aBase64Url(newHouseKey()));
      const libro = new Book(
        nombre,
        persona.personId,
        await deviceIdDe(),
        persona.signingPublicKey,
        persona.signingKey,
      );
      libro.append("house_created", {
        name,
        // Las claves públicas de quien crea la casa: sin ellas los demás
        // dispositivos no pueden comprobar su firma y no verían la casa.
        signingPublicKey: persona.signingPublicKey,
        encryptionPublicKey: persona.encryptionPublicKey,
      }, reloj.now());
      // Y la persona firma su nombre en la casa, **justo después** de crearla
      // (en el mismo envío): así el nombre llega a todos sin que nadie tenga
      // que hacer nada.
      if (nombreDeLaCuenta !== null && nombreValido(nombreDeLaCuenta)) {
        libro.append("member_profile", { name: nombreDeLaCuenta }, reloj.now());
      }
      await store.saveEvents(nombre, libro.all());
      casasConocidas.add(houseId);
      const casa: Casa = {
        houseId,
        libro,
        persona,
        ...await estadoDe(houseId, libro, reloj.now(), store, reloj),
      };
      await mandaElLibro(casa);
      // Y el resumen: para que los demás sepan que este dispositivo existe.
      await actualizaTuFila(casa);
      return casaDeSalida(casa);
    },
    get: async (houseId) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      return casaDeSalida(casa);
    },
    update: async (houseId, patch) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeAdmin(casa);
      const eventos: { kind: string; data: Record<string, unknown> }[] = [];
      if (patch.name !== undefined) {
        eventos.push({ kind: "house_renamed", data: { name: patch.name } });
      }
      if (patch.fixedSplit !== undefined || patch.variableSplit !== undefined) {
        const data: Record<string, unknown> = {};
        if (patch.fixedSplit !== undefined) data.fixedSplit = patch.fixedSplit;
        if (patch.variableSplit !== undefined) data.variableSplit = patch.variableSplit;
        eventos.push({ kind: "house_split_changed", data });
      }
      // Los porcentajes de la casa: se comprueban antes de escribir (los que no
      // valen no se guardan).
      if (patch.shares !== undefined) {
        eventos.push({
          kind: "house_shares_changed",
          data: { shares: porcentajesDe(casa, patch.shares) },
        });
      }
      // La opción «cada uno ve solo lo suyo»: manda lo que puso el admin; si no
      // dijo nada, se enciende con el reparto por ingresos.
      const ownOnly = valorDeOwnOnly(patch, casa.estado.ownOnly);
      if (ownOnly !== null) {
        eventos.push({ kind: "house_own_only_changed", data: { ownOnly } });
      }
      if (eventos.length === 0) {
        throw errorDe("validation", [{ field: "", message: "no hay nada que cambiar" }]);
      }
      await escribe(casa, reloj.now(), eventos);
      return casaDeSalida(casa);
    },
    join: async (code) => {
      const persona = await exigePersona();
      const partes = code.split("|").map((parte) => parte.trim());
      // El código local es "<casa>|<admin>|<secreto>": las tres partes.
      if (partes.length !== 3 || partes[0] === "" || partes[1] === "" || partes[2] === "") {
        throw errorDe("invite_code_invalid");
      }
      const houseId = partes[0];
      const libro = await libroDe(houseId, persona);
      let esperando: { role: Role };
      try {
        esperando = await joinWithInvite(code, {
          book: libro,
          person: persona,
          now: () => reloj.now(),
          // Con la hora sospechosa, la invitación no caduca por eso.
          suspect: () => reloj.isSuspect(),
          // Al admin le llega el `invite_used` de quien entra.
          send: (to, nombre, epoch, eventos) => mandaEventos(persona, nombre, epoch, eventos, to),
        });
      } catch (error) {
        const api = traduce(error);
        if (api !== null) throw api;
        throw error;
      }
      // El `invite_used` queda en el libro de la casa (y se manda al admin).
      const casa: Casa = {
        houseId,
        libro,
        persona,
        ...await estadoDe(houseId, libro, reloj.now(), store, reloj),
      };
      await compruebaGuardaYManda(casa, []);
      casasConocidas.add(houseId);
      // El miembro **pendiente**: el que tendrá cuando le acepten.
      return {
        userId: persona.personId,
        name: "",
        username: "",
        role: esperando.role,
        isTreasurer: false,
        participates: true,
        joinedAt: new Date(reloj.now()).toISOString(),
        pendingDemotion: null,
        demotionRequestedBy: null,
        surplus: "carry",
      };
    },
    paymentPlans: async (houseId) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeAdmin(casa);
      // Los planes **vigentes**: los que no están cancelados ni cubiertos
      // enteros (como en el servidor).
      const planes = Object.values(casa.planes.plans)
        .filter((plan) => plan.cancelledAt === null && loPuestoDe(casa, plan) < plan.totalCents)
        // Del más antiguo al más reciente (como el servidor).
        .sort((a, b) => a.createdAt - b.createdAt);
      const hoy = diaDeLaCasa(reloj.now());
      return planes.map((plan) => paymentPlanOut(plan, casa.estado, loPuestoDe(casa, plan), hoy));
    },
  };

  const members: LocalMembersApi = {
    list: async (houseId) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      return miembrosDe(casa);
    },
    addByPersonCode: async (houseId, code) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      let evento: Event;
      try {
        evento = await addByPersonCode(houseId, code, {
          book: casa.libro,
          state: casa.estado,
          person: persona,
          now: () => reloj.now(),
        });
      } catch (error) {
        const api = traduce(error);
        if (api !== null) throw api;
        throw error;
      }
      await compruebaGuardaYManda(casa, [evento]);
      const personaId = textoDe(evento.data, "personId");
      const miembro = personaId === null ? undefined : casa.estado.members[personaId];
      if (miembro === undefined) throw errorDe("member_not_found");
      // Del código de persona salen las claves públicas de la persona: con
      // ellas se puede firmar en el libro de pareja con ella (aunque luego no
      // viva en ninguna casa).
      const codigo = decodePersonCode(code);
      if (codigo !== null) {
        codigosDePersona.set(codigo.personId, {
          signingPublicKey: codigo.signingPublicKey,
          encryptionPublicKey: codigo.encryptionPublicKey,
        });
      }
      // Al miembro nuevo le llega la clave de casa (sellada para él) y el
      // libro entero (el buzón lo manda a todos los miembros).
      await mandaLaClave(casa, miembro);
      return memberOut(miembro, casa.estado);
    },
    update: async (houseId, userId, patch) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeAdmin(casa);
      const miembro = casa.estado.members[userId];
      if (miembro === undefined) throw errorDe("member_not_found");
      // El rol va por un lado y el tesorero y la participación por otro (en el
      // servidor son rutas distintas).
      if (
        patch.role !== undefined &&
        (patch.isTreasurer !== undefined || patch.participates !== undefined)
      ) {
        throw errorDe("validation");
      }
      const at = reloj.now();
      const eventos: { kind: string; data: Record<string, unknown> }[] = [];
      if (patch.role !== undefined) {
        if (miembro.role === "admin" && (patch.role === "editor" || patch.role === "member")) {
          // Degradar a un admin **no** es inmediato: la baja se programa para
          // dentro de 24 h (y el rol no cambia todavía).
          eventos.push({
            kind: "demotion_scheduled",
            data: { personId: userId, to: patch.role, effectiveAt: demotionDate(at) },
          });
        } else {
          eventos.push({
            kind: "member_role_changed",
            data: { personId: userId, role: patch.role },
          });
        }
      }
      if (patch.isTreasurer !== undefined) {
        eventos.push({
          kind: "member_treasurer_changed",
          data: { personId: userId, isTreasurer: patch.isTreasurer },
        });
      }
      if (patch.participates !== undefined) {
        eventos.push({
          kind: "member_participation_changed",
          data: { personId: userId, participates: patch.participates },
        });
      }
      if (eventos.length > 0) await escribe(casa, at, eventos);
      const actualizado = casa.estado.members[userId];
      if (actualizado === undefined) throw errorDe("member_not_found");
      return memberOut(actualizado, casa.estado);
    },
    remove: async (houseId, userId) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeAdmin(casa);
      const miembro = casa.estado.members[userId];
      if (miembro === undefined) throw errorDe("member_not_found");
      const at = reloj.now();
      // La casa no puede quedarse sin admins: se mira antes que el saldo, para
      // que ese 409 siga siendo el de siempre (como en el servidor).
      if (esLaUnicaAdmin(casa.estado, userId)) throw errorDe("last_admin");
      // Nadie se va de la casa con saldo o con pagos pendientes (regla 10).
      if (hasPendingBalance(casa.saldos, userId)) throw errorDe("member_has_balance");
      if (miembro.role === "admin") {
        // Quitar a un admin es programado: su baja se aplica dentro de 24 h.
        await escribe(casa, at, [{
          kind: "demotion_scheduled",
          data: { personId: userId, to: "removed", effectiveAt: demotionDate(at) },
        }]);
        const conBaja = casa.estado.members[userId];
        if (conBaja === undefined) throw errorDe("member_not_found");
        return memberOut(conBaja, casa.estado);
      }
      // Quitar a quien no es admin es al momento (el 204 del servidor).
      await escribe(casa, at, [{ kind: "member_removed", data: { personId: userId } }]);
      return null;
    },
    leave: async (houseId) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      const yo = casa.estado.members[persona.personId];
      if (yo === undefined) throw errorDe("not_found");
      const at = reloj.now();
      // La casa no puede quedarse sin admins: se mira antes que el saldo (como en
      // el servidor).
      if (esLaUnicaAdmin(casa.estado, persona.personId)) throw errorDe("last_admin");
      // Nadie se va de la casa con saldo o con pagos pendientes (regla 10).
      if (hasPendingBalance(casa.saldos, persona.personId)) throw errorDe("member_has_balance");
      if (yo.role === "admin") {
        // Un admin que se va también es programado (y la decisión es suya).
        await escribe(casa, at, [{
          kind: "demotion_scheduled",
          data: { personId: persona.personId, to: "removed", effectiveAt: demotionDate(at) },
        }]);
        const conBaja = casa.estado.members[persona.personId];
        if (conBaja === undefined) throw errorDe("member_not_found");
        return memberOut(conBaja, casa.estado);
      }
      await escribe(casa, at, [{ kind: "member_left", data: { personId: persona.personId } }]);
      return null;
    },
    cancelDemotion: async (houseId, userId) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      const yo = casa.estado.members[persona.personId];
      if (yo === undefined) throw errorDe("not_found");
      // Cancelar la baja lo puede hacer un admin de la casa o la propia persona.
      if (yo.role !== "admin" && persona.personId !== userId) throw errorDe("forbidden");
      const miembro = casa.estado.members[userId];
      if (miembro === undefined) throw errorDe("member_not_found");
      const baja = miembro.pendingDemotion;
      if (baja === null) throw errorDe("no_pending_demotion");
      // Si la baja la decidió la propia persona, solo ella puede cancelarla.
      if (baja.requestedBy === userId && persona.personId !== userId) {
        throw errorDe("own_decision");
      }
      await escribe(casa, reloj.now(), [{
        kind: "demotion_cancelled",
        data: { personId: userId, to: baja.to },
      }]);
      const actualizado = casa.estado.members[userId];
      if (actualizado === undefined) throw errorDe("member_not_found");
      return memberOut(actualizado, casa.estado);
    },
    setSurplus: async (houseId, mode) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      // El modo de excedente es de cada persona: solo ella cambia el suyo.
      if (mode !== "carry" && mode !== "refund") throw errorDe("validation");
      await escribe(casa, reloj.now(), [{
        kind: "member_surplus_changed",
        data: { personId: persona.personId, mode },
      }]);
      const yo = casa.estado.members[persona.personId];
      if (yo === undefined) throw errorDe("not_found");
      return memberOut(yo, casa.estado);
    },
    paymentPlan: async (houseId, userId) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      // La persona tiene que estar en la casa: si no, su plan no existe.
      if (casa.estado.members[userId] === undefined) throw errorDe("member_not_found");
      const yo = casa.estado.members[persona.personId];
      // El plan de una persona solo lo ven los admins de la casa y ella misma.
      if (yo.role !== "admin" && persona.personId !== userId) throw errorDe("forbidden");
      const plan = planVigenteDe(casa, userId);
      // Sin plan vigente no hay nada que devolver (no es un error).
      if (plan === null) return null;
      return paymentPlanOut(plan, casa.estado, loPuestoDe(casa, plan), diaDeLaCasa(reloj.now()));
    },
    setPaymentPlan: async (houseId, userId, installments) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeAdmin(casa);
      // La persona tiene que estar en la casa: si no, su plan no existe.
      if (casa.estado.members[userId] === undefined) throw errorDe("member_not_found");
      // Lo que tiene que poner es su cuota del mes en curso: el plan no cambia
      // ninguna cuenta, solo dice cómo se paga esa deuda.
      const cuota = houseQuota(
        casa.estado,
        casa.cargos,
        casa.saldos,
        periodOf(new Date(reloj.now())),
        reloj.now(),
      );
      const linea = cuota.people.find((persona) => persona.userId === userId);
      const totalCents = linea?.dueCents ?? 0;
      if (totalCents <= 0) throw errorDe("nothing_due");
      // Los plazos tienen que sumar lo que la persona tiene que poner.
      if (installmentsTotal(installments) !== totalCents) {
        throw errorDe("installments_total", undefined, totalCents);
      }
      const planId = uuidDe(aleatorio);
      await escribe(casa, reloj.now(), [{
        kind: "payment_plan_created",
        data: {
          planId,
          userId,
          totalCents,
          installments: installments.map((plazo) => ({
            amountCents: plazo.amountCents,
            dueOn: plazo.dueOn,
          })),
        },
      }]);
      const plan = casa.planes.plans[planId];
      if (plan === undefined) throw errorDe("payment_plan_not_found");
      return paymentPlanOut(plan, casa.estado, loPuestoDe(casa, plan), diaDeLaCasa(reloj.now()));
    },
    cancelPaymentPlan: async (houseId, userId) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeAdmin(casa);
      // Sin plan vigente no se puede cancelar nada.
      const plan = planVigenteDe(casa, userId);
      if (plan === null) throw errorDe("payment_plan_not_found");
      await escribe(casa, reloj.now(), [{
        kind: "payment_plan_cancelled",
        data: { planId: plan.planId },
      }]);
    },
    setIncome: async (houseId, income) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      // La clave de la casa: la de la **época actual** (la del libro). Sin ella
      // no se pueden cifrar los ingresos (el dispositivo todavía no la ha
      // recibido): sin la clave de la casa no hay ingresos que poner.
      const nombre = casa.libro.name;
      const epoch = await epochDe(nombre, casa.estado);
      const guardada = await store.loadBookKey(nombre, epoch);
      const clave = guardada === null ? null : deBase64Url(guardada);
      if (clave === null) throw errorDe("forbidden");
      // Los ingresos van **cifrados** con la clave de la casa: en el libro solo
      // se ve el sobre (nadie lo puede abrir, ni los admins).
      const sealed = sealIncome(clave, houseId, persona.personId, ingresosValidos(income));
      await escribe(casa, reloj.now(), [{
        kind: "income_updated",
        data: { personId: persona.personId, sealed },
      }]);
      const yo = casa.estado.members[persona.personId];
      if (yo === undefined) throw errorDe("member_not_found");
      return memberOut(yo, casa.estado);
    },
    myIncome: async (houseId) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      // Los ingresos de quien llama: los descifrados (los que el cliente ya
      // abrió para el reparto). `null` si no los ha puesto (o si no se pueden
      // abrir en este dispositivo).
      return casa.ingresos[persona.personId] ?? null;
    },
  };

  const expenses: LocalExpensesApi = {
    list: async (houseId, filter = {}) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      const gastos = Object.values(casa.gastos.expenses).filter((gasto) => {
        if (filter.category !== undefined && gasto.category !== filter.category) return false;
        if (filter.active !== undefined && gasto.active !== filter.active) return false;
        return true;
      });
      // Por categoría (los fijos, los variables y los asignados) y, dentro,
      // por nombre.
      gastos.sort((a, b) =>
        ORDEN_CATEGORIAS[a.category] - ORDEN_CATEGORIAS[b.category] ||
        (a.name < b.name ? -1 : a.name > b.name ? 1 : 0)
      );
      return gastos.map((gasto) => expenseOut(gasto, casa.estado, casa.correcciones));
    },
    get: async (houseId, expenseId) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      const gasto = casa.gastos.expenses[expenseId];
      if (gasto === undefined) throw errorDe("expense_not_found");
      return expenseOut(gasto, casa.estado, casa.correcciones);
    },
    create: async (houseId, input) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeEditor(casa);
      const expenseId = uuidDe(aleatorio);
      const data: Record<string, unknown> = {
        expenseId,
        category: input.category,
        name: input.name,
        amountCents: input.amountCents,
        frequency: input.frequency,
        startPeriod: input.startPeriod,
      };
      if (input.allocations !== undefined) {
        data.allocations = input.allocations.map((parte) => ({
          personId: parte.userId,
          weight: parte.weight,
        }));
      }
      if (input.responsibles !== undefined) data.responsibles = input.responsibles;
      if (input.estimateMinCents !== undefined) data.estimateMinCents = input.estimateMinCents;
      if (input.estimateMaxCents !== undefined) data.estimateMaxCents = input.estimateMaxCents;
      // Las temporadas de precios (solo las tienen los `variable`).
      if (input.seasons !== undefined) data.seasons = input.seasons;
      // El reparto del gasto: el que viene o, si no, el de por defecto de la
      // casa (los `assigned` llevan sus propios pesos, así que van por
      // porcentajes).
      data.split = splitDe(casa, input.category, input.split);
      await escribe(casa, reloj.now(), [{ kind: "expense_created", data }]);
      const gasto = casa.gastos.expenses[expenseId];
      if (gasto === undefined) throw errorDe("expense_not_found");
      return expenseOut(gasto, casa.estado, casa.correcciones);
    },
    update: async (houseId, expenseId, patch) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeEditor(casa);
      const gasto = casa.gastos.expenses[expenseId];
      if (gasto === undefined) throw errorDe("expense_not_found");
      const data: Record<string, unknown> = { expenseId };
      if (patch.name !== undefined) data.name = patch.name;
      if (patch.amountCents !== undefined) data.amountCents = patch.amountCents;
      if (patch.frequency !== undefined) data.frequency = patch.frequency;
      if (patch.startPeriod !== undefined) data.startPeriod = patch.startPeriod;
      if (patch.active !== undefined) data.active = patch.active;
      if (patch.responsibles !== undefined) data.responsibles = patch.responsibles;
      if (patch.estimateMinCents !== undefined) data.estimateMinCents = patch.estimateMinCents;
      if (patch.estimateMaxCents !== undefined) data.estimateMaxCents = patch.estimateMaxCents;
      // Las temporadas: si vienen, sustituyen la lista entera (con `[]` se
      // quitan todas); si no vienen, el gasto se queda con las que tenía.
      if (patch.seasons !== undefined) data.seasons = patch.seasons;
      // El reparto del gasto: si viene, cambia; si no, el gasto se queda con
      // el que tenía.
      if (patch.split !== undefined) data.split = splitDe(casa, gasto.category, patch.split);
      const eventos: { kind: string; data: Record<string, unknown> }[] = [
        { kind: "expense_updated", data },
      ];
      // Lo pagado no cambia su nombre solo (regla 12): si el gasto tiene cargos
      // pagados, el nombre nuevo de esos cargos lo tiene que aprobar otra
      // persona de la casa.
      if (patch.correctPaid === true && patch.name !== undefined) {
        const pagados = Object.values(casa.cargos.charges).filter((cargo) =>
          cargo.expenseId === expenseId && cargo.status === "paid"
        );
        if (pagados.length > 0) {
          eventos.push({
            kind: "name_correction_requested",
            data: {
              correctionId: uuidDe(aleatorio),
              target: "expense",
              expenseId,
              chargeId: null,
              oldName: gasto.name,
              newName: patch.name,
            },
          });
        }
      }
      await escribe(casa, reloj.now(), eventos);
      const actualizado = casa.gastos.expenses[expenseId];
      if (actualizado === undefined) throw errorDe("expense_not_found");
      return expenseOut(actualizado, casa.estado, casa.correcciones);
    },
    remove: async (houseId, expenseId) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeEditor(casa);
      if (casa.gastos.expenses[expenseId] === undefined) throw errorDe("expense_not_found");
      await escribe(casa, reloj.now(), [{ kind: "expense_deleted", data: { expenseId } }]);
    },
    setAllocations: async (houseId, expenseId, allocations) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeEditor(casa);
      const gasto = casa.gastos.expenses[expenseId];
      if (gasto === undefined) throw errorDe("expense_not_found");
      // El reparto propio es solo de los gastos asignados.
      if (gasto.category !== "assigned") throw errorDe("not_assigned");
      const data = {
        expenseId,
        allocations: allocations.map((parte) => ({
          personId: parte.userId,
          weight: parte.weight,
        })),
      };
      await escribe(casa, reloj.now(), [{ kind: "allocations_updated", data }]);
      const actualizado = casa.gastos.expenses[expenseId];
      if (actualizado === undefined) throw errorDe("expense_not_found");
      return expenseOut(actualizado, casa.estado);
    },
    accept: async (houseId, expenseId) => await contesta(houseId, expenseId, "accepted"),
    reject: async (houseId, expenseId) => await contesta(houseId, expenseId, "rejected"),
  };

  const invites: LocalInvitesApi = {
    create: async (houseId, input = {}) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeAdmin(casa);
      let invitacion: Awaited<ReturnType<typeof createInvite>>;
      try {
        invitacion = await createInvite(houseId, input, {
          book: casa.libro,
          state: casa.estado,
          person: persona,
          now: () => reloj.now(),
        });
      } catch (error) {
        const api = traduce(error);
        if (api !== null) throw api;
        throw error;
      }
      await compruebaGuardaYManda(casa, ultimoEvento(casa.libro));
      return {
        id: invitacion.inviteId,
        // El código sale **aquí** y solo aquí.
        code: invitacion.code,
        role: invitacion.role,
        expiresAt: new Date(invitacion.expiresAt).toISOString(),
        maxUses: invitacion.maxUses,
      };
    },
    list: async (houseId) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeAdmin(casa);
      let invitaciones: Awaited<ReturnType<typeof listInvites>>;
      try {
        invitaciones = await listInvites(houseId, {
          book: casa.libro,
          state: casa.estado,
          person: persona,
          now: () => reloj.now(),
          // Con la hora sospechosa, la invitación no caduca por eso.
          suspect: () => reloj.isSuspect(),
        });
      } catch (error) {
        const api = traduce(error);
        if (api !== null) throw api;
        throw error;
      }
      return invitaciones.map((invitacion) => ({
        id: invitacion.inviteId,
        role: invitacion.role,
        expiresAt: new Date(invitacion.expiresAt).toISOString(),
        revokedAt: null,
        uses: invitacion.uses,
        maxUses: invitacion.maxUses,
        createdAt: new Date(invitacion.createdAt).toISOString(),
      }));
    },
    revoke: async (houseId, inviteId) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeAdmin(casa);
      try {
        await revokeInvite(houseId, inviteId, {
          book: casa.libro,
          state: casa.estado,
          person: persona,
          now: () => reloj.now(),
        });
      } catch (error) {
        const api = traduce(error);
        if (api !== null) throw api;
        throw error;
      }
      await compruebaGuardaYManda(casa, ultimoEvento(casa.libro));
    },
  };

  const charges: LocalChargesApi = {
    list: async (houseId, filter = {}) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      const cargos = Object.values(casa.cargos.charges).filter((cargo) => {
        // El filtro de mes mira el mes **efectivo**: el al que está aplazado, o el suyo.
        if (filter.period !== undefined && effectivePeriod(cargo) !== filter.period) return false;
        if (filter.expenseId !== undefined && cargo.expenseId !== filter.expenseId) return false;
        // Pagado es lo que cubre un pago que no está rechazado; sin pagar, lo que
        // no cubre ninguno.
        if (filter.status === "paid" && cargo.paymentId === null) return false;
        if (filter.status === "unpaid" && cargo.paymentId !== null) return false;
        // Con «cada uno ve solo lo suyo»: solo los cargos en los que quien
        // pregunta tiene parte.
        if (!cargoVisible(casa, cargo)) return false;
        return true;
      });
      // Del mes más reciente al más antiguo y, dentro de un mes, por nombre (como
      // el servidor).
      cargos.sort((a, b) =>
        a.period < b.period
          ? 1
          : a.period > b.period
          ? -1
          : a.name < b.name
          ? -1
          : a.name > b.name
          ? 1
          : 0
      );
      return cargos.map((cargo) => cargoPara(casa, cargo));
    },
    get: async (houseId, chargeId) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      const cargo = casa.cargos.charges[chargeId];
      if (cargo === undefined) throw errorDe("charge_not_found");
      // Con «cada uno ve solo lo suyo»: el cargo no es de quien pregunta: no
      // existe para ella.
      if (!cargoVisible(casa, cargo)) throw errorDe("charge_not_found");
      return cargoPara(casa, cargo);
    },
    skip: async (houseId, chargeId, scope) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeEditor(casa);
      await escribe(casa, reloj.now(), [{
        kind: "charge_skipped",
        data: { chargeId, scope },
      }]);
      const cargo = casa.cargos.charges[chargeId];
      if (cargo === undefined) throw errorDe("charge_not_found");
      return chargeOut(cargo, casa.estado, casa.correcciones);
    },
    unskip: async (houseId, chargeId) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeEditor(casa);
      await escribe(casa, reloj.now(), [{
        kind: "charge_unskipped",
        data: { chargeId },
      }]);
      const cargo = casa.cargos.charges[chargeId];
      if (cargo === undefined) throw errorDe("charge_not_found");
      return chargeOut(cargo, casa.estado, casa.correcciones);
    },
    postpone: async (houseId, chargeId, toPeriod) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeEditor(casa);
      // El mes tiene que valer: un mes que no vale no es un mes.
      if (parsePeriod(toPeriod) === null) {
        throw errorDe("validation", [{
          field: "toPeriod",
          message: "el periodo tiene que ser YYYY-MM",
        }]);
      }
      await escribe(casa, reloj.now(), [{
        kind: "charge_postponed",
        data: { chargeId, toPeriod },
      }]);
      const cargo = casa.cargos.charges[chargeId];
      if (cargo === undefined) throw errorDe("charge_not_found");
      return chargeOut(cargo, casa.estado, casa.correcciones);
    },
    unpostpone: async (houseId, chargeId) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeEditor(casa);
      await escribe(casa, reloj.now(), [{
        kind: "charge_unpostponed",
        data: { chargeId },
      }]);
      const cargo = casa.cargos.charges[chargeId];
      if (cargo === undefined) throw errorDe("charge_not_found");
      return chargeOut(cargo, casa.estado, casa.correcciones);
    },
  };

  const contributions: LocalContributionsApi = {
    create: async (houseId, input) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      const contributionId = uuidDe(aleatorio);
      // Quién aporta: la que viene en el input o, si no viene, quien registra.
      const aporta = input.userId ?? persona.personId;
      const data: Record<string, unknown> = {
        contributionId,
        userId: aporta,
        amountCents: input.amountCents,
        // El mes de la aportación: el de la **hora buena** (no el de la hora
        // del dispositivo, que puede estar muy mal). Es un campo nuevo y
        // opcional: una versión vieja lo ignora y sigue usando el `createdAt`.
        period: periodOf(new Date(reloj.now())),
      };
      if (input.note !== undefined) data.note = input.note;
      // El `paidBy` (quién puso el dinero de verdad) es cosa de **quien
      // aporta**: ni el tesorero que registra la aportación de otra persona
      // puede ponerlo en su lugar.
      if (input.paidBy !== undefined) {
        if (aporta !== persona.personId) throw errorDe("forbidden");
        const paidBy = paidByDe(input.paidBy);
        // El que puso el dinero tiene que ser una persona de la casa (un
        // `contactId` no vale: los contactos no tienen `personId`).
        if (paidBy === null || !Object.hasOwn(casa.estado.members, paidBy.userId)) {
          throw errorDe("validation");
        }
        data.paidBy = { userId: paidBy.userId };
      }
      await escribe(casa, reloj.now(), [{ kind: "contribution_created", data }]);
      const aportacion = casa.aportaciones.contributions[contributionId];
      if (aportacion === undefined) throw errorDe("contribution_not_found");
      return contributionOut(aportacion, casa.estado);
    },
    list: async (houseId, filter = {}) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      const aportaciones = Object.values(casa.aportaciones.contributions).filter((aportacion) => {
        if (filter.userId !== undefined && aportacion.userId !== filter.userId) return false;
        if (filter.status !== undefined && aportacion.status !== filter.status) return false;
        // Con «cada uno ve solo lo suyo»: lo suyo siempre; lo pendiente de otro,
        // solo quien tiene que decidirlo.
        if (!visibleParaQuienDecide(casa, aportacion.userId, aportacion.status)) return false;
        return true;
      });
      // Más nueva primero (como el servidor).
      aportaciones.sort((a, b) => b.createdAt - a.createdAt);
      return aportaciones.map((aportacion) => contributionOut(aportacion, casa.estado));
    },
    get: async (houseId, contributionId) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      const aportacion = casa.aportaciones.contributions[contributionId];
      if (aportacion === undefined) throw errorDe("contribution_not_found");
      // Con «cada uno ve solo lo suyo»: la aportación no es de quien pregunta
      // (o es de otro y ya está decidida): no existe para ella.
      if (!visibleParaQuienDecide(casa, aportacion.userId, aportacion.status)) {
        throw errorDe("contribution_not_found");
      }
      return contributionOut(aportacion, casa.estado);
    },
    update: async (houseId, contributionId, patch) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      const data: Record<string, unknown> = { contributionId };
      if (patch.amountCents !== undefined) data.amountCents = patch.amountCents;
      // `null` quita la nota (como en el servidor).
      if (patch.note !== undefined) data.note = patch.note;
      if (patch.amountCents === undefined && patch.note === undefined) {
        throw errorDe("validation", [{ field: "", message: "no hay nada que cambiar" }]);
      }
      await escribe(casa, reloj.now(), [{ kind: "contribution_updated", data }]);
      const aportacion = casa.aportaciones.contributions[contributionId];
      if (aportacion === undefined) throw errorDe("contribution_not_found");
      return contributionOut(aportacion, casa.estado);
    },
    remove: async (houseId, contributionId) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      await escribe(casa, reloj.now(), [{
        kind: "contribution_deleted",
        data: { contributionId },
      }]);
    },
    confirm: async (houseId, contributionId) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      await escribe(casa, reloj.now(), [{
        kind: "contribution_confirmed",
        data: { contributionId },
      }]);
      const aportacion = casa.aportaciones.contributions[contributionId];
      if (aportacion === undefined) throw errorDe("contribution_not_found");
      return contributionOut(aportacion, casa.estado);
    },
    reject: async (houseId, contributionId) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      await escribe(casa, reloj.now(), [{
        kind: "contribution_rejected",
        data: { contributionId },
      }]);
      const aportacion = casa.aportaciones.contributions[contributionId];
      if (aportacion === undefined) throw errorDe("contribution_not_found");
      return contributionOut(aportacion, casa.estado);
    },
  };

  const payments: LocalPaymentsApi = {
    create: async (houseId, input) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      const paymentId = uuidDe(aleatorio);
      const data: Record<string, unknown> = {
        paymentId,
        // Un pago de gastos no es el de una compra.
        isPurchase: false,
        paidAt: input.paidAt,
        chargeIds: input.chargeIds,
        // Los pagadores: una persona de la casa o el bote (el `userId: null`).
        payers: input.payers.map((pagador) => {
          const suyo: Record<string, unknown> = {
            userId: pagador.userId,
            amountCents: pagador.amountCents,
          };
          // El `paidBy` (quién puso el dinero de verdad) es cosa de **ese
          // pagador**: ni el tesorero que registra el pago puede ponerlo en su
          // lugar.
          if (pagador.paidBy !== undefined) {
            // El bote no es una persona: no puede tener `paidBy`.
            if (pagador.userId === null) throw errorDe("validation");
            if (pagador.userId !== persona.personId) throw errorDe("forbidden");
            const paidBy = paidByDe(pagador.paidBy);
            // El que puso el dinero tiene que ser una persona de la casa (un
            // `contactId` no vale: los contactos no tienen `personId`).
            if (paidBy === null || !Object.hasOwn(casa.estado.members, paidBy.userId)) {
              throw errorDe("validation");
            }
            suyo.paidBy = { userId: paidBy.userId };
          }
          return suyo;
        }),
      };
      if (input.note !== undefined) data.note = input.note;
      await escribe(casa, reloj.now(), [{ kind: "payment_created", data }]);
      const pago = casa.pagos.payments[paymentId];
      if (pago === undefined) throw errorDe("payment_not_found");
      return paymentOut(pago, casa.estado, casa.cargos);
    },
    list: async (houseId, filter = {}) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      const pagos = Object.values(casa.pagos.payments).filter((pago) => {
        if (filter.expenseId !== undefined && pago.expenseId !== filter.expenseId) return false;
        if (filter.status !== undefined && pago.status !== filter.status) return false;
        // Con «cada uno ve solo lo suyo»: los pagos en los que quien pregunta es
        // pagador (y los pendientes que tiene que decidir, si es tesorera).
        if (!pagoVisible(casa, pago)) return false;
        return true;
      });
      // Del más reciente al más antiguo: el día que se pagó y, a igualdad, cuándo
      // se registró (como el servidor).
      pagos.sort((a, b) =>
        a.paidAt < b.paidAt ? 1 : a.paidAt > b.paidAt ? -1 : b.createdAt - a.createdAt
      );
      return pagos.map((pago) => pagoPara(casa, pago));
    },
    get: async (houseId, paymentId) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      const pago = casa.pagos.payments[paymentId];
      if (pago === undefined) throw errorDe("payment_not_found");
      // Con «cada uno ve solo lo suyo»: el pago no es de quien pregunta: no
      // existe para ella.
      if (!pagoVisible(casa, pago)) throw errorDe("payment_not_found");
      return pagoPara(casa, pago);
    },
    remove: async (houseId, paymentId) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      await escribe(casa, reloj.now(), [{ kind: "payment_deleted", data: { paymentId } }]);
    },
    confirm: async (houseId, paymentId) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      await escribe(casa, reloj.now(), [{ kind: "payment_confirmed", data: { paymentId } }]);
      const pago = casa.pagos.payments[paymentId];
      if (pago === undefined) throw errorDe("payment_not_found");
      return paymentOut(pago, casa.estado, casa.cargos);
    },
    reject: async (houseId, paymentId) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      await escribe(casa, reloj.now(), [{ kind: "payment_rejected", data: { paymentId } }]);
      const pago = casa.pagos.payments[paymentId];
      if (pago === undefined) throw errorDe("payment_not_found");
      return paymentOut(pago, casa.estado, casa.cargos);
    },
  };

  const purchases: LocalPurchasesApi = {
    create: async (houseId, input) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      // El mes de la compra: el que viene o, si no, el mes de ahora.
      const periodo = input.period ?? periodOf(new Date(reloj.now()));
      const chargeId = looseChargeIdOf(periodo);
      const paymentId = uuidDe(aleatorio);
      // Sin pagadores, paga quien registra la compra, entero.
      const pagadores = input.payers ?? [{
        userId: persona.personId,
        amountCents: input.amountCents,
      }];
      const cargo: Record<string, unknown> = {
        chargeId,
        name: input.name,
        category: input.category,
        amountCents: input.amountCents,
        period: periodo,
      };
      // En el libro, las personas son `personId` (como en el resto de eventos).
      if (input.allocations !== undefined) {
        cargo.allocations = input.allocations.map((parte) => ({
          personId: parte.userId,
          weight: parte.weight,
        }));
      }
      const pago: Record<string, unknown> = {
        paymentId,
        // El pago de una compra es el de una compra.
        isPurchase: true,
        paidAt: input.paidAt,
        payers: pagadores.map((pagador) => ({
          userId: pagador.userId,
          amountCents: pagador.amountCents,
        })),
        // El pago cubre el cargo suelto de esta misma compra.
        chargeIds: [chargeId],
      };
      if (input.note !== undefined) pago.note = input.note;
      // Los dos eventos, en este orden: el cargo y luego su pago.
      await escribe(casa, reloj.now(), [
        { kind: "charge_created", data: cargo },
        { kind: "payment_created", data: pago },
      ]);
      const compra = casa.compras.purchases[paymentId];
      if (compra === undefined) throw errorDe("purchase_not_found");
      return purchaseOut(compra, casa.estado, casa.cargos);
    },
  };

  const balances: LocalBalancesApi = {
    house: async (houseId) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      const balance = houseBalance(casa.saldos, casa.reservas);
      // Con «cada uno ve solo lo suyo»: solo la línea de quien pregunta (la caja
      // del bote la ve todo el mundo).
      const people = balance.people
        .filter((linea) => visibleTo(casa.estado.ownOnly, persona.personId, linea.userId))
        .map((linea) => ({ ...linea, username: "" }));
      return {
        potCents: balance.potCents,
        potReservedCents: balance.potReservedCents,
        potFreeCents: balance.potFreeCents,
        // En local no hay nombre de usuario: la persona es su id.
        people,
      };
    },
    person: async (houseId, userId) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      // Con «cada uno ve solo lo suyo»: el saldo de otra persona no existe (ni
      // para los admins).
      if (!visibleTo(casa.estado.ownOnly, persona.personId, userId)) {
        throw errorDe("member_not_found");
      }
      const detalle = personBalance(casa.saldos, userId);
      // Quien nunca estuvo en la casa no tiene detalle.
      if (detalle === null) throw errorDe("member_not_found");
      return detalle;
    },
    expensesStatus: async (houseId, period) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      if (period !== undefined && parsePeriod(period) === null) {
        throw errorDe("validation", [{
          field: "period",
          message: "el periodo tiene que ser YYYY-MM",
        }]);
      }
      return expensesStatus(casa.estado, casa.cargos, casa.pagos, period);
    },
    month: async (houseId, period) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      // Un mes que no vale es un mes que no hay (como en el servidor).
      if (parsePeriod(period) === null) throw errorDe("not_found");
      const mes = monthSummary(
        casa.saldos,
        casa.cargos,
        casa.aportaciones,
        casa.pagos,
        period,
        casa.estado,
        casa.devoluciones,
      );
      // Con «cada uno ve solo lo suyo»: las devoluciones pendientes salen solo
      // con la entrada de quien pregunta (las demás cifras son de la casa).
      return {
        ...mes,
        refundsDue: mes.refundsDue.filter((entrada) =>
          visibleTo(casa.estado.ownOnly, persona.personId, entrada.userId)
        ),
      };
    },
  };

  const quota: LocalQuotaApi = {
    get: async (houseId, period) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      // El mes que no viene es el mes en curso.
      const mes = period ?? periodOf(new Date(reloj.now()));
      // Un mes que no vale es un mes que no hay (como en el servidor).
      if (parsePeriod(mes) === null) throw errorDe("not_found");
      // Los cargos del mes pedido: se pliegan con el reloj de ese mes (así el
      // mes pedido tiene sus cargos, aunque todavía no haya llegado).
      return houseQuota(casa.estado, cargosDelMes(casa, mes), casa.saldos, mes, reloj.now());
    },
  };

  const nameCorrections: LocalNameCorrectionsApi = {
    list: async (houseId, filter = {}) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      const correcciones = Object.values(casa.correcciones.corrections).filter((correccion) =>
        filter.status === undefined || correccion.status === filter.status
      );
      // De la más nueva a la más antigua (como en el servidor).
      correcciones.sort((a, b) => b.createdAt - a.createdAt);
      return correcciones.map((correccion) =>
        nameCorrectionOut(correccion, casa.estado, casa.cargos)
      );
    },
    approve: async (houseId, correctionId) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      await escribe(casa, reloj.now(), [{
        kind: "name_correction_approved",
        data: { correctionId },
      }]);
      const correccion = casa.correcciones.corrections[correctionId];
      if (correccion === undefined) throw errorDe("correction_not_found");
      return nameCorrectionOut(correccion, casa.estado, casa.cargos);
    },
    reject: async (houseId, correctionId) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      await escribe(casa, reloj.now(), [{
        kind: "name_correction_rejected",
        data: { correctionId },
      }]);
      const correccion = casa.correcciones.corrections[correctionId];
      if (correccion === undefined) throw errorDe("correction_not_found");
      return nameCorrectionOut(correccion, casa.estado, casa.cargos);
    },
  };

  const refunds: LocalRefundsApi = {
    create: async (houseId, input) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      // Solo el tesorero devuelve dinero del bote.
      exigeTesorero(casa);
      // La devolución es para alguien de la casa.
      if (casa.estado.members[input.userId] === undefined) throw errorDe("member_not_found");
      const refundId = uuidDe(aleatorio);
      const data: Record<string, unknown> = {
        refundId,
        userId: input.userId,
        amountCents: input.amountCents,
      };
      if (input.note !== undefined) data.note = input.note;
      await escribe(casa, reloj.now(), [{ kind: "refund_created", data }]);
      const devolucion = casa.devoluciones.refunds[refundId];
      if (devolucion === undefined) throw errorDe("not_found");
      return refundOut(devolucion, casa.estado);
    },
    list: async (houseId) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      const devoluciones = Object.values(casa.devoluciones.refunds);
      // De la más nueva a la más antigua (como en el servidor).
      devoluciones.sort((a, b) => b.createdAt - a.createdAt);
      return devoluciones.map((devolucion) => refundOut(devolucion, casa.estado));
    },
  };

  const reserves: LocalReservesApi = {
    list: async (houseId) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      const reservas = Object.values(casa.reservas.reserves);
      // Por nombre (como en el servidor): la lista se lee como un índice de lo
      // que se está apartando.
      reservas.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
      return reservas.map((reserva) => reserveOut(reserva, casa.estado));
    },
    create: async (houseId, input) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      // Las reservas las hace el tesorero.
      exigeTesorero(casa);
      const data: Record<string, unknown> = { reserveId: uuidDe(aleatorio) };
      if (input.expenseId !== undefined) {
        // Con gasto, el nombre y el objetivo salen de él.
        const gasto = casa.gastos.expenses[input.expenseId];
        if (gasto === undefined) throw errorDe("expense_not_found");
        data.expenseId = input.expenseId;
        data.name = gasto.name;
        data.targetCents = gasto.amountCents;
      } else {
        // Sin gasto, la reserva es libre: necesita nombre e importe.
        if (input.name === undefined || input.targetCents === undefined) {
          throw errorDe("validation");
        }
        data.name = input.name;
        data.targetCents = input.targetCents;
      }
      const reserveId = textoDe(data, "reserveId");
      if (reserveId === null) throw errorDe("reserve_not_found");
      await escribe(casa, reloj.now(), [{ kind: "reserve_created", data }]);
      const reserva = casa.reservas.reserves[reserveId];
      if (reserva === undefined) throw errorDe("reserve_not_found");
      return reserveOut(reserva, casa.estado);
    },
    update: async (houseId, reserveId, patch) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      exigeTesorero(casa);
      const data: Record<string, unknown> = { reserveId };
      if (patch.name !== undefined) data.name = patch.name;
      if (patch.targetCents !== undefined) data.targetCents = patch.targetCents;
      await escribe(casa, reloj.now(), [{ kind: "reserve_updated", data }]);
      const reserva = casa.reservas.reserves[reserveId];
      if (reserva === undefined) throw errorDe("reserve_not_found");
      return reserveOut(reserva, casa.estado);
    },
    remove: async (houseId, reserveId) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      exigeTesorero(casa);
      await escribe(casa, reloj.now(), [{ kind: "reserve_deleted", data: { reserveId } }]);
    },
    deposit: async (houseId, reserveId, input) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      exigeTesorero(casa);
      const data: Record<string, unknown> = {
        reserveId,
        movementId: uuidDe(aleatorio),
        amountCents: input.amountCents,
      };
      if (input.note !== undefined) data.note = input.note;
      await escribe(casa, reloj.now(), [{ kind: "reserve_deposit", data }]);
      const reserva = casa.reservas.reserves[reserveId];
      if (reserva === undefined) throw errorDe("reserve_not_found");
      return reserveOut(reserva, casa.estado);
    },
    emergency: async (houseId, reserveId, input) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      exigeTesorero(casa);
      const data: Record<string, unknown> = {
        reserveId,
        movementId: uuidDe(aleatorio),
        amountCents: input.amountCents,
        note: input.note,
      };
      await escribe(casa, reloj.now(), [{ kind: "reserve_emergency", data }]);
      const reserva = casa.reservas.reserves[reserveId];
      if (reserva === undefined) throw errorDe("reserve_not_found");
      return reserveOut(reserva, casa.estado);
    },
  };

  const contacts: LocalContactsApi = {
    list: async () => {
      const persona = await exigePersona();
      const { estado } = await libroPropio(persona);
      // Los contactos que no están borrados, por nombre (orden de texto: el
      // mismo en todos los dispositivos).
      const lista = Object.values(estado.contacts).filter((contacto) =>
        contacto.deletedAt === null
      );
      lista.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
      return lista.map(contactOut);
    },
    create: async (name) => {
      const persona = await exigePersona();
      const { libro } = await libroPropio(persona);
      const contactId = uuidDe(aleatorio);
      // Las reglas las comprueba el reductor (el nombre tiene que valer y no
      // puede estar repetido).
      const estado = await escribeEnLibro(
        persona,
        meBookName(persona.personId),
        libro,
        estadoMe,
        [{ kind: "contact_created", data: { contactId, name } }],
        [persona.personId],
      );
      const contacto = estado.contacts[contactId];
      if (contacto === undefined) throw errorDe("contact_not_found");
      return contactOut(contacto);
    },
    rename: async (contactId, name) => {
      const persona = await exigePersona();
      const { libro } = await libroPropio(persona);
      // Las reglas las comprueba el reductor (el contacto tiene que existir, el
      // nombre tiene que valer y no puede estar repetido).
      const estado = await escribeEnLibro(
        persona,
        meBookName(persona.personId),
        libro,
        estadoMe,
        [{ kind: "contact_renamed", data: { contactId, name } }],
        [persona.personId],
      );
      const contacto = estado.contacts[contactId];
      if (contacto === undefined) throw errorDe("contact_not_found");
      return contactOut(contacto);
    },
    remove: async (contactId) => {
      const persona = await exigePersona();
      const { libro, estado } = await libroPropio(persona);
      // El contacto tiene que existir (y no estar borrado).
      const contacto = estado.contacts[contactId];
      if (contacto === undefined || contacto.deletedAt !== null) {
        throw errorDe("contact_not_found");
      }
      // Con deudas no se puede borrar: las deudas se quedan sin su parte. Las
      // deudas **borradas** no cuentan (ya no existen): el reductor del libro
      // propio no lo sabe (no conoce el suceso `debt_deleted`), así que la
      // regla la comprueba el cliente.
      if (tieneDeudas(estado.debts, contactId)) throw errorDe("contact_has_debts");
      await escribeEnLibro(
        persona,
        meBookName(persona.personId),
        libro,
        estadoMe,
        [{ kind: "contact_deleted", data: { contactId } }],
        [persona.personId],
        // El reductor rechaza el borrado si ve la deuda **borrada** (no sabe
        // que ya no cuenta): la regla ya la ha comprobado el cliente.
        "contact_has_debts",
      );
    },
  };

  const debts: LocalDebtsApi = {
    list: async (filter = {}) => {
      const persona = await exigePersona();
      const { deudas, decisiones } = await deudasDeLosLibros(persona);
      // Y las deudas que nacen en las casas (calculadas del estado de cada una).
      const deLasCasas = await deudasDeLasCasas(persona, decisiones);
      const nombres = await nombresDe(persona);
      const lista: DeudaVista[] = [
        ...deudas.map((deuda) => ({ deuda, origin: null })),
        ...deLasCasas,
      ];
      const vistas = lista.filter((vista) => {
        const deuda = vista.deuda;
        if (filter.status !== undefined && deuda.status !== filter.status) return false;
        // La otra parte, tal y como la ve quien pregunta (la del autor del
        // suceso es la contraria).
        const otra = persona.personId === deuda.createdById
          ? deuda.counterpartyId
          : deuda.createdById;
        if (filter.contactId !== undefined && otra !== filter.contactId) return false;
        if (filter.userId !== undefined && otra !== filter.userId) return false;
        return true;
      });
      // Las más nuevas primero (y, a igualdad, por id).
      vistas.sort((a, b) =>
        b.deuda.createdAt - a.deuda.createdAt ||
        (a.deuda.debtId < b.deuda.debtId ? -1 : a.deuda.debtId > b.deuda.debtId ? 1 : 0)
      );
      return vistas.map((vista) => debtOut(vista.deuda, persona.personId, nombres, vista.origin));
    },
    get: async (debtId) => {
      const persona = await exigePersona();
      const { deudas, decisiones } = await deudasDeLosLibros(persona);
      const deLasCasas = await deudasDeLasCasas(persona, decisiones);
      // La deuda que no es de quien pregunta no existe para ella.
      const deLaCasa = deLasCasas.find((vista) => vista.deuda.debtId === debtId);
      const deuda = deLaCasa?.deuda ?? deudas.find((otra) => otra.debtId === debtId);
      if (deuda === undefined) throw errorDe("debt_not_found");
      const nombres = await nombresDe(persona);
      return debtOut(deuda, persona.personId, nombres, deLaCasa?.origin ?? null);
    },
    create: async (input) => {
      const persona = await exigePersona();
      if (input.contactId !== undefined) {
        // Con un contacto: la deuda nace **abierta** (un contacto no puede
        // aceptarla) y va al libro propio.
        const { libro } = await libroPropio(persona);
        const debtId = uuidDe(aleatorio);
        const data: Record<string, unknown> = {
          debtId,
          counterpartyId: input.contactId,
          direction: input.direction,
          amountCents: input.amountCents,
        };
        if (input.note !== undefined) data.note = input.note;
        // Las reglas las comprueba el reductor (el contacto tiene que ser de
        // quien llama y el importe tiene que valer).
        const estado = await escribeEnLibro(
          persona,
          meBookName(persona.personId),
          libro,
          estadoMe,
          [{ kind: "debt_created", data }],
          [persona.personId],
        );
        const deuda = estado.debts[debtId];
        if (deuda === undefined) throw errorDe("debt_not_found");
        const nombres = await nombresDe(persona);
        return debtOut(deuda, persona.personId, nombres);
      }
      // Con una persona: la deuda nace **pendiente de que la acepte** la otra
      // parte y va al libro de pareja de los dos.
      const userId = input.userId;
      // Una deuda consigo misma no vale.
      if (userId === persona.personId) throw errorDe("invalid_counterparty");
      // Y la otra parte tiene que existir (o ser housemate, o habérsele dado su
      // código de persona): si no, no existe para mí.
      const otra = await otraParteDe(persona, userId);
      if (otra === null) throw errorDe("invalid_counterparty");
      const { libro } = await libroDePareja(persona, otra);
      const debtId = uuidDe(aleatorio);
      const data: Record<string, unknown> = {
        debtId,
        counterpartyId: userId,
        direction: input.direction,
        amountCents: input.amountCents,
      };
      if (input.note !== undefined) data.note = input.note;
      const estado = await escribeEnLibro(
        persona,
        pairBookName(persona.personId, otra.personId),
        libro,
        estadoPair,
        [{ kind: "debt_created", data }],
        [persona.personId, otra.personId],
      );
      const deuda = estado.debts[debtId];
      if (deuda === undefined) throw errorDe("debt_not_found");
      const nombres = await nombresDe(persona);
      return debtOut(deuda, persona.personId, nombres);
    },
    accept: async (debtId) => await decideLaDeuda(debtId, "debt_accepted"),
    reject: async (debtId) => await decideLaDeuda(debtId, "debt_rejected"),
    remove: async (debtId) => {
      const persona = await exigePersona();
      // Las deudas que nacen en la casa las escribió la casa: no se pueden
      // borrar.
      if (await deudaDeLaCasa(persona, debtId) !== null) throw errorDe("cannot_delete_debt");
      const { deudas } = await deudasDeLosLibros(persona);
      const deuda = deudas.find((otra) => otra.debtId === debtId);
      if (deuda === undefined) throw errorDe("debt_not_found");
      // Solo quien la creó puede borrarla.
      if (deuda.createdById !== persona.personId) throw errorDe("cannot_delete_debt");
      // O sigue sin decidir, o es con un contacto y no tiene devoluciones.
      const sinDecidir = deuda.status === "pending_acceptance";
      const conContacto = deuda.counterpartyKind === "contact";
      const sinDevoluciones = Object.keys(deuda.repayments).length === 0;
      if (!sinDecidir && !(conContacto && sinDevoluciones)) {
        throw errorDe("cannot_delete_debt");
      }
      const donde = await libroDeLaDeuda(persona, deuda);
      await escribeEnLibro(
        persona,
        donde.nombre,
        donde.libro,
        donde.plegar,
        [{ kind: "debt_deleted", data: { debtId } }],
        donde.miembros,
      );
    },
    repay: async (debtId, input) => {
      const persona = await exigePersona();
      // El importe: un entero de un céntimo o más (el dinero va en céntimos).
      if (!Number.isInteger(input.amountCents) || input.amountCents < 1) {
        throw errorDe("validation");
      }
      // Y el día que se devolvió: "YYYY-MM-DD" (como en el servidor).
      if (!esFechaDePago(input.paidAt)) throw errorDe("validation");
      // Las deudas que nacen en la casa no se pueden devolver (las escribió la
      // casa).
      if (await deudaDeLaCasa(persona, debtId) !== null) throw errorDe("cannot_decide");
      const { deudas } = await deudasDeLosLibros(persona);
      const deuda = deudas.find((otra) => otra.debtId === debtId);
      if (deuda === undefined) throw errorDe("debt_not_found");
      // Solo se devuelve en una deuda **abierta**.
      if (deuda.status !== "open") throw errorDe("debt_not_open");
      // Y nunca más de lo que queda por pagar (solo cuenta lo confirmado).
      if (input.amountCents > remainingOf(deuda)) throw errorDe("repayment_too_big");
      const donde = await libroDeLaDeuda(persona, deuda);
      const repaymentId = uuidDe(aleatorio);
      const data: Record<string, unknown> = {
        repaymentId,
        debtId,
        amountCents: input.amountCents,
        paidAt: input.paidAt,
      };
      if (input.note !== undefined) data.note = input.note;
      // La del acreedor cuenta al momento; la del deudor queda pendiente (lo
      // decide el reductor: sabe quién es cada uno).
      const estado = await escribeEnLibro(
        persona,
        donde.nombre,
        donde.libro,
        donde.plegar,
        [{ kind: "repayment_created", data }],
        donde.miembros,
      );
      const actualizada = estado.debts[debtId];
      if (actualizada === undefined) throw errorDe("debt_not_found");
      const nombres = await nombresDe(persona);
      return debtOut(actualizada, persona.personId, nombres);
    },
    confirmRepayment: async (debtId, repaymentId) =>
      await decideLaDevolucion(debtId, repaymentId, "repayment_confirmed"),
    rejectRepayment: async (debtId, repaymentId) =>
      await decideLaDevolucion(debtId, repaymentId, "repayment_rejected"),
  };

  /**
   * Acepta o rechaza una deuda: lo decide **la otra parte** (y solo mientras
   * esté pendiente de aceptación).
   */
  async function decideLaDeuda(
    debtId: string,
    kind: "debt_accepted" | "debt_rejected",
  ): Promise<Debt> {
    const persona = await exigePersona();
    // Las deudas que nacen en la casa no se deciden aquí: las decide la otra
    // parte en el libro de pareja (con un suceso `debt_accepted`).
    if (await deudaDeLaCasa(persona, debtId) !== null) throw errorDe("cannot_decide");
    const { deudas } = await deudasDeLosLibros(persona);
    const deuda = deudas.find((otra) => otra.debtId === debtId);
    if (deuda === undefined) throw errorDe("debt_not_found");
    // Con un contacto no hay a quién decidirlo (un contacto no puede aceptar).
    if (deuda.counterpartyKind === "contact") throw errorDe("cannot_decide");
    // Solo mientras esté pendiente de que la acepte la otra parte...
    if (deuda.status !== "pending_acceptance") throw errorDe("cannot_decide");
    // ...y solo la otra parte (quien la creó, no).
    if (deuda.createdById === persona.personId) throw errorDe("cannot_decide");
    const donde = await libroDeLaDeuda(persona, deuda);
    // Quién puede decidirlo y si todavía está pendiente: lo comprueba el
    // reductor (sabe quién la creó).
    const estado = await escribeEnLibro(
      persona,
      donde.nombre,
      donde.libro,
      donde.plegar,
      [{ kind, data: { debtId } }],
      donde.miembros,
    );
    const decidida = estado.debts[debtId];
    if (decidida === undefined) throw errorDe("debt_not_found");
    const nombres = await nombresDe(persona);
    return debtOut(decidida, persona.personId, nombres);
  }

  /**
   * Confirma o rechaza una devolución: lo decide **el acreedor** (y solo una
   * devolución pendiente).
   */
  async function decideLaDevolucion(
    debtId: string,
    repaymentId: string,
    kind: "repayment_confirmed" | "repayment_rejected",
  ): Promise<Debt> {
    const persona = await exigePersona();
    const { deudas } = await deudasDeLosLibros(persona);
    const deuda = deudas.find((otra) => otra.debtId === debtId);
    if (deuda === undefined) throw errorDe("debt_not_found");
    // La devolución tiene que existir (y ser de esa deuda).
    const devolucion = deuda.repayments[repaymentId];
    if (devolucion === undefined) throw errorDe("repayment_not_found");
    // Solo el acreedor decide, y solo una devolución pendiente.
    if (!esAcreedor(deuda, persona.personId)) throw errorDe("cannot_decide");
    if (devolucion.status !== "pending") throw errorDe("cannot_decide");
    const donde = await libroDeLaDeuda(persona, deuda);
    // Quién puede decidirla y si sigue pendiente: lo comprueba el reductor.
    const estado = await escribeEnLibro(
      persona,
      donde.nombre,
      donde.libro,
      donde.plegar,
      [{ kind, data: { debtId, repaymentId } }],
      donde.miembros,
    );
    const decidida = estado.debts[debtId];
    if (decidida === undefined) throw errorDe("debt_not_found");
    const nombres = await nombresDe(persona);
    return debtOut(decidida, persona.personId, nombres);
  }

  const account: LocalAccountApi = {
    summary: async () => {
      const persona = await exigePersona();
      const { deudas, decisiones } = await deudasDeLosLibros(persona);
      // Y las deudas que nacen en las casas (calculadas del estado de cada una).
      const deLasCasas = await deudasDeLasCasas(persona, decisiones);
      const nombres = await nombresDe(persona);
      // Las deudas con la dirección y la otra parte **según quien pregunta**
      // (el resumen no las invierte: lo hace quien lo llama).
      // Las de la casa que la casa no ha rechazado cuentan en la cuenta (aun
      // falte que la otra parte acepte la deuda).
      const deLaCasa: PersonalDebt[] = deLasCasas.map((vista) => ({
        ...vista.deuda,
        status: vista.deuda.status === "rejected" ? "rejected" : "open",
      }));
      const vistas: PersonalDebt[] = [...deudas, ...deLaCasa].map((deuda): PersonalDebt => {
        if (persona.personId === deuda.createdById) return deuda;
        return {
          ...deuda,
          direction: deuda.direction === "i_owe" ? "owes_me" : "i_owe",
          counterpartyId: deuda.createdById,
        };
      });
      return accountOf(vistas, nombres);
    },
    myRejected: async () => {
      const persona = await exigePersona();
      const descartados = new Set(await store.loadDismissed());
      const filas: RejectedChange[] = [];
      // El libro propio (`me`): sus rechazos quedan en el libro al plegarlo.
      const { libro: propio } = await libroPropio(persona);
      filas.push(
        ...filasDeRechazos(propio.rejected, propio.known(), persona.personId, descartados),
      );
      // Y los libros de pareja (`pair`), uno por cada persona que se conoce.
      for (const otra of await personasConocidas(persona)) {
        // Sin las dos claves públicas no se puede abrir el libro de pareja.
        if (otra.signingPublicKey === "" || otra.encryptionPublicKey === "") continue;
        const { libro } = await libroDePareja(persona, otra);
        filas.push(
          ...filasDeRechazos(libro.rejected, libro.known(), persona.personId, descartados),
        );
      }
      return filas;
    },
  };

  const history: LocalHistoryApi = {
    delivery: async (houseId, eventId) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      const evento = casa.libro.all().find((otro) => otro.id === eventId);
      // El cambio no está en el libro: no hay nada que decir de él.
      if (evento === undefined) throw errorDe("not_found");
      // La fila del propio dispositivo está siempre al día.
      await actualizaTuFila(casa);
      const estados = await store.loadDeviceStates(casa.libro.name);
      const conocidos = knownDevices(estados, casa.libro.all());
      return delivery({
        evento,
        conocidos,
        miembros: Object.keys(casa.estado.members),
        yo: persona.personId,
        misVersiones: casa.libro.versions(),
        now: reloj.now(),
        // Con la hora sospechosa no se descarta ningún dispositivo: se espera más.
        suspect: reloj.isSuspect(),
      });
    },
    similar: async (houseId, draft) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      const forma = formaDeBorrador(draft, reloj.now());
      const parecidos = cambiosQueSuman(casa)
        .filter((cambio) => sonParecidos(cambio.forma, forma))
        .map((cambio) => cambio.id);
      // Los eventos, en el orden del libro.
      return casa.libro.known().filter((evento) => parecidos.includes(evento.id));
    },
    possibleDuplicates: async (houseId) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      const descartados = new Set(await store.loadDismissed());
      const grupos = gruposParecidos(cambiosQueSuman(casa))
        .filter((grupo) => !grupo.some((cambio) => descartados.has(cambio.id)));
      return grupos.map((grupo) => ({
        eventIds: grupo.map((cambio) => cambio.id),
        kind: grupo[0].forma.tipo,
        amountCents: grupo[0].forma.cantidad,
        text: grupo[0].texto,
        at: new Date(Math.min(...grupo.map((cambio) => cambio.forma.at))).toISOString(),
      }));
    },
    myRejected: async (houseId) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      // Quien pregunta tiene que ser de la casa. Aquí no se usa `exigeMiembro`:
      // ese da el `not_found` de la casa (que no existe para quien no es de
      // ella) y lo que pide el brief para esta lista es el `member_not_found`
      // (que dice quién no es miembro).
      if (casa.estado.members[persona.personId] === undefined) {
        throw errorDe("member_not_found");
      }
      const descartados = new Set(await store.loadDismissed());
      return filasDeRechazos(casa.rechazos, casa.libro.known(), persona.personId, descartados);
    },
  };

  const devices: LocalDevicesApi = {
    mine: async () => {
      const persona = await exigePersona();
      const mio = await deviceIdDe();
      /** Los dispositivos, por `deviceId`. */
      const porDispositivo = new Map<string, DeviceInfo>();
      for (const houseId of [...casasConocidas]) {
        const casa = await casaDe(houseId, persona);
        // Las casas de las que ya no es miembro no cuentan.
        if (casa.estado.members[persona.personId] === undefined) continue;
        await actualizaTuFila(casa);
        const estados = await store.loadDeviceStates(casa.libro.name);
        const conocidos = knownDevices(estados, casa.libro.all());
        const activos = activeDevices(
          conocidos,
          Object.keys(casa.estado.members),
          reloj.now(),
          reloj.isSuspect(),
        );
        const mias = casa.libro.versions();
        for (const activo of activos) {
          // Solo los dispositivos de quien pregunta.
          if (activo.personId !== persona.personId) continue;
          const { behind, ahead } = behindAhead(mias, activo.versions);
          const existente = porDispositivo.get(activo.deviceId);
          // El mismo dispositivo puede estar en varios libros: se suman los
          // eventos que le faltan (los de cada libro son distintos).
          if (existente === undefined) {
            porDispositivo.set(activo.deviceId, {
              deviceId: activo.deviceId,
              name: activo.name,
              lastSeen: new Date(activo.at).toISOString(),
              behind,
              ahead,
              self: activo.deviceId === mio,
            });
            continue;
          }
          porDispositivo.set(activo.deviceId, {
            ...existente,
            name: existente.name === "" ? activo.name : existente.name,
            lastSeen: activo.at > Date.parse(existente.lastSeen)
              ? new Date(activo.at).toISOString()
              : existente.lastSeen,
            behind: existente.behind + behind,
            ahead: existente.ahead + ahead,
          });
        }
      }
      const lista = [...porDispositivo.values()];
      // Este dispositivo sale el primero.
      lista.sort((a, b) => (a.self === b.self ? 0 : a.self ? -1 : 1));
      return lista;
    },
    house: async (houseId) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      const estados = await store.loadDeviceStates(casa.libro.name);
      const conocidos = knownDevices(estados, casa.libro.all());
      const resultado: HouseDevice[] = [];
      for (const personaId of Object.keys(casa.estado.members)) {
        // Solo las **otras** personas de la casa.
        if (personaId === persona.personId) continue;
        const suyos = conocidos.filter((conocido) => conocido.personId === personaId);
        // Lo más reciente de cualquiera de sus dispositivos.
        const ultimo = suyos.length === 0 ? null : Math.max(...suyos.map((suyo) => suyo.at));
        resultado.push({
          personId: personaId,
          lastSeen: ultimo === null ? null : new Date(ultimo).toISOString(),
        });
      }
      return resultado;
    },
  };

  /**
   * El estado de compatibilidad de este dispositivo: qué hay de una versión más
   * nueva y quién tiene una versión más antigua.
   */
  const compat: LocalCompatApi = {
    status: async () => {
      const persona = await exigePersona();
      // Los libros que se miran: las casas de las que es miembro, su libro
      // propio y sus libros de pareja.
      const libros = await librosParaCompat(persona);
      // Los eventos de una versión más nueva: los de los libros que esta
      // versión conoce (los de un tipo desconocido no se pliegan: son de C1.4).
      let newerEvents = 0;
      for (const libro of libros) {
        newerEvents += newerEventsOf(libro.nombre, libro.conocidos).length;
      }
      // Los libros de un tipo que esta versión no conoce.
      const unknownBooks = unknownBooksOf(await store.listBooks()).length;
      // Los mensajes guardados sin entender.
      const mensajes = await store.loadForeign();
      const storedMessages = mensajes.length;
      // Los **apartados** que hay ahora (lo que se descartó sin borrarlo: se
      // puede recuperar).
      const apartados = await store.loadSetAside();
      // Los **borrados de verdad**: el contador de descartados (acumulado, el de
      // siempre) menos los apartados que **quedan** (lo que ya no se puede
      // recuperar). Nunca negativo: si el contador fuera menor (no debería
      // pasar), `purged` es cero.
      const purgados = Math.max(0, (await store.loadDiscardedCount()) - apartados.length);
      // Los libros que necesitan una versión más nueva para plegarse bien.
      const booksNeedingUpdate: CompatStatus["booksNeedingUpdate"] = [];
      for (const libro of libros) {
        if (!needsUpdate(libro.nombre, libro.conocidos)) continue;
        booksNeedingUpdate.push({
          book: libro.nombre,
          name: libro.nombreCasa,
          since: bookRequiresAt(libro.conocidos) ?? 0,
        });
      }
      // Las personas con las que se comparte algún libro y cuya versión es más
      // antigua.
      const olderPeers = await olderPeersDe(persona, libros);
      // El «al día»: la confirmación guardada, si **vale** (si es de esta
      // versión del núcleo y no hay ninguna contradicción).
      const confirmacion = await store.loadUpToDate();
      const vale = alDiaValido(confirmacion, () => reloj.now()) &&
        !(await contradicciones(store));
      const upToDate = vale && confirmacion !== null
        ? { version: confirmacion.version, proto: confirmacion.proto, at: confirmacion.at }
        : null;
      return {
        // Hay algo de una versión más nueva si hay eventos nuevos, libros
        // desconocidos, mensajes guardados o libros que necesitan actualizar.
        newerVersion: newerEvents > 0 || unknownBooks > 0 || storedMessages > 0 ||
          booksNeedingUpdate.length > 0,
        newerEvents,
        unknownBooks,
        storedMessages,
        olderPeers,
        booksNeedingUpdate,
        // Los cambios por ver: los eventos de una versión más nueva, los
        // mensajes guardados sin entender y los libros de un tipo que esta
        // versión no conoce (todo lo que esta versión no puede enseñar).
        pendingChanges: newerEvents + storedMessages + unknownBooks,
        upToDate,
        // Cuántos mensajes están **apartados** ahora (los que se descartaron
        // sin borrarlos: se pueden recuperar).
        discarded: apartados.length,
        // Cuántos se han **borrado de verdad** (los que ya no se pueden
        // recuperar).
        purged: purgados,
        // Cuántos **no** se pudieron guardar (los que están en la cola de
        // reintentos del canal directo): el contador vive en el almacén (así el
        // cliente y el motor ven el mismo número).
        foreignSaveErrors: await store.loadForeignSaveErrors(),
      };
    },
    /**
     * Confirma que la app está **al día** y aparta lo que esta versión, al día,
     * sigue sin entender.
     *
     * **Hacen falta dos lecturas**: la primera guarda un **candidato** y la
     * segunda (separada **1 hora** de servidor) confirma. Solo cuando confirma
     * se aparta lo que no se entiende (sin una lectura buena en este momento,
     * no se aparta nada).
     *
     * Y solo después de apartar se **borran** los apartados que ya tienen
     * **90 días de servidor** (con la hora del servidor de esta lectura).
     *
     * No rompe nunca a la app: si el guardado falla, no pasa nada (lo que
     * había guardado se queda como estaba).
     */
    confirmUpToDate: async (datos) => {
      try {
        // La función decide: una lectura **no** confirma (guarda el candidato) y
        // otra, separada una hora de servidor, sí.
        const confirma = await confirmaUpToDate(store, datos);
        // **Solo** si confirma: lo que esta versión, al día, sigue sin entender ya
        // no puede ser de una versión más nueva: se aparta (y se cuenta).
        if (!confirma) return;
        await descartaLoQueNoEsDelFuturo(
          store,
          (texto) => ahoraSeEntiende(texto),
          () => reloj.now(),
        );
        // Y **después** de apartar, lo que ya lleva **90 días de servidor**
        // apartado se borra de verdad (nunca con la hora del dispositivo).
        await borraLosApartadosViejos(store, datos.serverAt);
      } catch {
        // A la app esto no le puede romper: si falla, no se dice nada (lo que
        // se guardó se queda como estaba).
      }
    },
    /**
     * Borra la confirmación de «al día» (los mensajes guardados se quedan).
     *
     * Y borra también el **candidato**: si hay una versión mayor publicada, el
     * candidato tampoco vale (las dos lecturas empiezan de nuevo).
     */
    clearUpToDate: async () => {
      await store.clearUpToDate();
      await store.clearUpToDateCandidate();
    },
  };

  /**
   * Los libros que se miran para el estado de compatibilidad: las casas de las
   * que es miembro, su libro propio y sus libros de pareja.
   *
   * Van en ese orden (y las casas en el orden en que las conoce): el orden es
   * el de las listas que sale.
   */
  async function librosParaCompat(persona: Person): Promise<LibroParaCompat[]> {
    const lista: LibroParaCompat[] = [];
    // Las casas de las que es miembro.
    for (const houseId of [...casasConocidas]) {
      const casa = await casaDe(houseId, persona);
      // Las casas de las que ya no es miembro no cuentan.
      if (casa.estado.members[persona.personId] === undefined) continue;
      const miembros: MiembroParaCompat[] = [];
      for (const [personId, miembro] of Object.entries(casa.estado.members)) {
        // El nombre de una persona es el que **firmó** en la casa (con un
        // `member_profile`): si no lo firmó, no se sabe.
        miembros.push({ personId, name: miembro.name ?? "" });
      }
      lista.push({
        nombre: casa.libro.name,
        conocidos: casa.libro.known(),
        todos: casa.libro.all(),
        miembros,
        nombreCasa: casa.estado.name,
      });
    }
    // Su libro propio: solo está ella (así que no hay nadie más que pueda
    // tener una versión antigua).
    const { libro: propio } = await libroPropio(persona);
    lista.push({
      nombre: propio.name,
      conocidos: propio.known(),
      todos: propio.all(),
      miembros: [{ personId: persona.personId, name: nombreDeLaCuenta ?? "" }],
      nombreCasa: null,
    });
    // Y sus libros de pareja (uno por cada persona que conoce).
    for (const otra of await personasConocidas(persona)) {
      // Sin las dos claves públicas no se puede abrir el libro de pareja.
      if (otra.signingPublicKey === "" || otra.encryptionPublicKey === "") continue;
      const { libro } = await libroDePareja(persona, otra);
      lista.push({
        nombre: libro.name,
        conocidos: libro.known(),
        todos: libro.all(),
        miembros: [
          { personId: persona.personId, name: nombreDeLaCuenta ?? "" },
          { personId: otra.personId, name: otra.name },
        ],
        nombreCasa: null,
      });
    }
    return lista;
  }

  /**
   * Las personas con las que se comparte algún libro y cuya versión es más
   * antigua (su último resumen es de un nivel de protocolo menor que el de
   * esta versión).
   *
   * Una persona sale **una sola vez** (aunque comparta varios libros): si sale
   * en dos libros, sale una fila (la primera).
   */
  async function olderPeersDe(
    persona: Person,
    libros: LibroParaCompat[],
  ): Promise<CompatStatus["olderPeers"]> {
    const peers: CompatStatus["olderPeers"] = [];
    /** Las personas que ya han salido (para que salgan una sola vez). */
    const vistas = new Set<string>();
    for (const libro of libros) {
      const estados = await store.loadDeviceStates(libro.nombre);
      const conocidos = knownDevices(estados, libro.todos);
      const activos = activeDevices(
        conocidos,
        libro.miembros.map((miembro) => miembro.personId),
        reloj.now(),
        reloj.isSuspect(),
      );
      for (const miembro of libro.miembros) {
        // Quien pregunta no es un «older peer»: esta versión es la suya.
        if (miembro.personId === persona.personId) continue;
        // Una persona sale una sola vez.
        if (vistas.has(miembro.personId)) continue;
        // Los dispositivos **activos** de esa persona con una versión más
        // antigua (su último resumen es de un nivel menor que el de aquí).
        const viejos = activos.filter((activo) =>
          activo.personId === miembro.personId &&
          protoDe(estados, activo.deviceId) < CORE_PROTOCOL
        );
        if (viejos.length === 0) continue;
        // El **más reciente** de los viejos: el que habló el último es el que
        // decide si lo que se le manda lo entiende.
        const elegido = viejos.reduce((a, b) => (b.at > a.at ? b : a));
        peers.push({
          personId: miembro.personId,
          name: miembro.name,
          deviceName: elegido.name,
        });
        vistas.add(miembro.personId);
      }
    }
    return peers;
  }

  /** Descarta un grupo de posibles duplicados (solo en este dispositivo). */
  const dismissDuplicate = async (ids: string[]): Promise<void> => {
    await store.saveDismissed(ids);
  };

  /**
   * Marca un cambio rechazado como **visto** (solo en este dispositivo).
   *
   * Comparte la lista de descartados con `dismissDuplicate`: un id es un id.
   */
  const dismissRejected = async (eventId: string): Promise<void> => {
    await store.saveDismissed([eventId]);
  };

  /**
   * Cambia el **nombre de la persona** (el de su cuenta) y lo **firma en
   * todas sus casas**.
   *
   * El nombre es de la persona: lo firma ella en cada casa (con un
   * `member_profile`), así que en todas sus casas sale el nombre nuevo.
   */
  const setName = async (name: string): Promise<void> => {
    // El nombre tiene que valer (de 1 a 60 caracteres y sin espacios de
    // sobra): si no, no se firma en ninguna casa.
    if (!nombreValido(name)) throw errorDe("validation");
    nombreDeLaCuenta = name;
    const persona = await exigePersona();
    // Y lo firma en todas las casas que conoce (en cada una, si su nombre
    // allí no es el nuevo).
    for (const houseId of [...casasConocidas]) {
      await casaDe(houseId, persona);
    }
  };

  return {
    houses,
    members,
    expenses,
    invites,
    charges,
    contributions,
    payments,
    purchases,
    balances,
    history,
    devices,
    quota,
    nameCorrections,
    refunds,
    reserves,
    contacts,
    debts,
    account,
    compat,
    reloj,
    dismissDuplicate,
    dismissRejected,
    setName,
  };
}

/** La casa, con su libro y su estado: lo que tiene el cliente de una casa. */
interface Casa {
  /** El id de la casa. */
  houseId: string;
  /** El libro de la casa. */
  libro: Book;
  /** La persona de este dispositivo. */
  persona: Person;
  /** El estado de la casa (con las bajas vencidas ya aplicadas). */
  estado: HouseState;
  /** El estado del catálogo de gastos. */
  gastos: ExpenseState;
  /** El estado de los cargos (se calculan al plegar). */
  cargos: ChargeState;
  /** El estado de las aportaciones al bote. */
  aportaciones: ContributionState;
  /** El estado de los pagos de gastos. */
  pagos: PaymentState;
  /** El estado de las compras puntuales. */
  compras: PurchaseState;
  /** El estado de las devoluciones del bote. */
  devoluciones: RefundState;
  /** El estado de las reservas del bote. */
  reservas: ReserveState;
  /** El estado de los planes de pagos. */
  planes: PaymentPlanState;
  /** El estado de las correcciones de nombre de lo pagado. */
  correcciones: NameCorrectionState;
  /** El estado de los saldos (se calculan, no se guardan). */
  saldos: BalanceState;
  /** Los rechazos del plegado (con el `code` de cada uno). */
  rechazos: RejectedEvent[];
  /**
   * Los ids de los eventos del libro que son **de una versión más nueva**.
   *
   * Son los que esta versión no conoce (su `kind` no está en el registro): se
   * guardan, pero no cuentan. Los cuenta la app (esto es de C1.7).
   */
  eventosNuevos: string[];
  /**
   * Los ingresos **descifrados** de cada persona (`personId` → ingresos).
   *
   * Los necesita el reparto por ingresos: **nadie** los ve (ni los admins).
   */
  ingresos: Record<string, MemberIncome>;
  /** Si este libro necesita una versión más nueva para plegarse bien. */
  needsUpdate: boolean;
  /** La fecha del `book_requires` que lo pide (en milisegundos desde 1970), o `null`. */
  needsUpdateSince: number | null;
  /** Por qué lo pide: `"feature"` o `"accounts"`, o `null` si no lo pide. */
  needsUpdateReason: BookRequiresReason | null;
}

/**
 * Un libro que se mira para el estado de compatibilidad: qué eventos tiene,
 * quién está en él y cómo se llama.
 */
interface LibroParaCompat {
  /** El nombre del libro. */
  nombre: string;
  /** Los eventos del libro que cuentan (los que esta versión conoce). */
  conocidos: Event[];
  /** Todos los eventos del libro (los que cuentan y los que esperan un hueco). */
  todos: Event[];
  /** Los miembros del libro (en orden). */
  miembros: MiembroParaCompat[];
  /** El nombre de la casa (si el libro es de una casa), o `null`. */
  nombreCasa: string | null;
}

/** Un miembro de un libro: su id y el nombre que firmó (si firmó alguno). */
interface MiembroParaCompat {
  /** Su `personId`. */
  personId: string;
  /** El nombre que firmó en la casa (o `""` si no firmó ninguno). */
  name: string;
}

/**
 * El nivel del protocolo de un dispositivo: el de su **último resumen**.
 *
 * Una fila guardada antes de que existiera el `proto` no lo tiene: es de una
 * versión anterior a esta (su nivel es **0**).
 */
function protoDe(estados: StoredDevice[], deviceId: string): number {
  const fila = estados.find((estado) => estado.deviceId === deviceId);
  return fila?.proto ?? 0;
}

/**
 * Una deuda de quien pregunta: la de un libro (`me` o `pair`) o la que nace
 * en una casa.
 *
 * La deuda que nace en la casa lleva su `origin` (la casa de la que viene);
 * las de los libros no tienen ninguna.
 */
interface DeudaVista {
  /** La deuda (tal y como la ve el estado). */
  deuda: PersonalDebt;
  /** La casa de la que viene, si viene de alguna; `null` si es de un libro. */
  origin: { kind: "contribution" | "expense_payment"; houseId: string; houseName: string } | null;
}

/**
 * Una persona que este cliente conoce: su id, su nombre (si lo tiene) y sus
 * claves públicas (si las trajo).
 *
 * Sin las claves públicas no se puede firmar en el libro de pareja con ella
 * (ni comprobar la firma de sus sucesos).
 */
interface PersonaConocida {
  /** Su id. */
  personId: string;
  /** Su nombre (si lo tiene). */
  name: string;
  /** Su clave pública de firma (si la trajo). */
  signingPublicKey: string;
  /** Su clave pública de cifrado (si la trajo). */
  encryptionPublicKey: string;
}

/**
 * El estado de una casa: el plegado de su libro.
 *
 * Las bajas de admin **vencidas** se aplican al consultar (con el `now` de la
 * consulta), como en el servidor.
 *
 * El dinero va detrás: los cargos se calculan con los gastos, los pagos con los
 * cargos, las compras con los cargos y los pagos, y los saldos con todo lo
 * anterior. Cada reductor va después del que necesita.
 *
 * Los **ingresos** de cada persona (descifrados con la clave de la casa) se
 * descifran aquí: los necesita el reparto por ingresos, y van **siempre** (sin
 * ellos, el reparto por ingresos caería a partes iguales).
 */
async function estadoDe(
  houseId: string,
  libro: Book,
  ahora: number,
  store: Store,
  reloj: TrustedClock,
): Promise<Omit<Casa, "houseId" | "libro" | "persona">> {
  // Un libro de un tipo que esta versión **no conoce** no se pliega: no hay
  // reductores que lo entiendan (y plegarlo dejaría sus sucesos con el `code`
  // de «no conozco este suceso»).
  if (bookType(libro.name) === null) return estadoDeLibroDesconocido();
  // El libro con el que se plega: si el libro necesita una versión más nueva,
  // se pliega **solo** con los sucesos de hasta el `book_requires` (los de
  // después no cuentan: el libro se ve como estaba, que es correcto aunque
  // viejo).
  const corte = libroParaPlegar(libro);
  const plegado = await pliegaLaCasa(houseId, corte, ahora, store, reloj);
  // Los rechazos: los de todos los reductores. Con un libro cortado se pliega
  // además el libro **entero** (para tener también los rechazos de los sucesos
  // que ya no cuentan: son los que se enseñan, «tus cambios que no han
  // contado»).
  const rechazos = [...plegado.rechazos];
  if (corte !== libro) {
    const entero = await pliegaLaCasa(houseId, libro, ahora, store, reloj);
    rechazos.unshift(...entero.rechazos);
  }
  // Los eventos **de una versión más nueva**: los que esta versión no conoce.
  // Se guardan (no se pierden), pero no cuentan: la app los enseña aparte
  // (esto es de C1.7).
  const conocidos = libro.known();
  const eventosNuevos = newerEventsOf(libro.name, conocidos);
  // El libro necesita una versión más nueva: el `book_requires` que lo pide (el
  // de mayor `proto`) dice desde cuándo y por qué.
  const pide = bookRequiresOf(conocidos);
  const updating = needsUpdate(libro.name, conocidos);
  return {
    ...plegado,
    rechazos,
    eventosNuevos,
    needsUpdate: updating,
    needsUpdateSince: updating ? bookRequiresAt(conocidos) : null,
    needsUpdateReason: updating && pide !== null ? pide.reason : null,
  };
}

/**
 * El estado de un libro de un tipo que esta versión **no conoce**.
 *
 * No se pliega (no hay reductores que lo entiendan), así que no hay estado que
 * sacar: el que sale es el de un libro **vacío** (nada cuenta, nada se
 * rechaza y no hay nada nuevo).
 */
function estadoDeLibroDesconocido(): Omit<Casa, "houseId" | "libro" | "persona"> {
  const estado = emptyHouseState();
  const gastos = emptyExpenseState();
  const cargos = emptyChargeState();
  const aportaciones = emptyContributionState();
  const pagos = emptyPaymentState();
  const compras = emptyPurchaseState();
  const devoluciones = emptyRefundState();
  const reservas = emptyReserveState();
  const planes = emptyPaymentPlanState();
  const correcciones = emptyNameCorrectionState();
  const saldos = foldBalances(estado, cargos, aportaciones, pagos, devoluciones);
  return {
    estado,
    gastos,
    cargos,
    aportaciones,
    pagos,
    compras,
    devoluciones,
    reservas,
    planes,
    correcciones,
    saldos,
    ingresos: {},
    rechazos: [],
    eventosNuevos: [],
    needsUpdate: false,
    needsUpdateSince: null,
    needsUpdateReason: null,
  };
}

/**
 * El plegado de una casa: su estado y los rechazos de todos sus reductores.
 *
 * Cada reductor va después del que necesita (los cargos se calculan con los
 * gastos, los pagos con los cargos, las compras con los cargos y los pagos, y
 * los saldos con todo lo anterior).
 */
interface PlegadoCasa {
  /** El estado de la casa. */
  estado: HouseState;
  /** El estado del catálogo de gastos. */
  gastos: ExpenseState;
  /** El estado de los cargos. */
  cargos: ChargeState;
  /** El estado de las aportaciones al bote. */
  aportaciones: ContributionState;
  /** El estado de los pagos de gastos. */
  pagos: PaymentState;
  /** El estado de las compras puntuales. */
  compras: PurchaseState;
  /** El estado de las devoluciones del bote. */
  devoluciones: RefundState;
  /** El estado de las reservas del bote. */
  reservas: ReserveState;
  /** El estado de los planes de pagos. */
  planes: PaymentPlanState;
  /** El estado de las correcciones de nombre de lo pagado. */
  correcciones: NameCorrectionState;
  /** El estado de los saldos. */
  saldos: BalanceState;
  /** Los ingresos descifrados de cada persona. */
  ingresos: Record<string, MemberIncome>;
  /** Los rechazos de todos los reductores (en orden). */
  rechazos: RejectedEvent[];
}

/**
 * Pliega el libro de una casa con sus once reductores.
 *
 * El libro puede ser el **entero** o el **cortado** (el de hasta el
 * `book_requires`): aquí no se decide, solo se pliega lo que se pasa.
 */
async function pliegaLaCasa(
  houseId: string,
  libro: Book,
  ahora: number,
  store: Store,
  reloj: TrustedClock,
): Promise<PlegadoCasa> {
  const crudo = foldHouse(libro);
  const rechazosCasa = libro.rejected.slice();
  // Las bajas vencidas: con la hora sospechosa, el plazo (las 24 h) solo se da
  // por cumplido si otro lo confirma (un suceso de otra persona o una lectura
  // del servidor posterior al plazo).
  const estado = applyDueDemotions(crudo, ahora, {
    serverAt: reloj.serverAt(),
    eventos: libro.known(),
    suspect: reloj.isSuspect(),
  });
  const gastos = foldExpenses(libro, estado);
  const rechazosGastos = libro.rejected.slice();
  // Los ingresos descifrados de cada persona: solo los usa la app (el reparto
  // por ingresos). Nadie los ve.
  const ingresos = await ingresosDe(store, houseId, estado);
  // Los cargos se calculan **hasta el mes de `now`**: el mes en curso sale sin
  // que nadie los genere.
  const cargos = foldCharges(libro, estado, gastos, ahora, ingresos);
  const rechazosCargos = libro.rejected.slice();
  const aportaciones = foldContributions(libro, estado);
  const rechazosAportaciones = libro.rejected.slice();
  const pagos = foldPayments(libro, estado, cargos);
  const rechazosPagos = libro.rejected.slice();
  const compras = foldPurchases(libro, estado, cargos, pagos);
  const rechazosCompras = libro.rejected.slice();
  // Las devoluciones del bote: salen de los pagos y las aportaciones.
  const devoluciones = foldRefunds(libro, estado, ingresos);
  const rechazosDevoluciones = libro.rejected.slice();
  // Las reservas del bote: lo que se aparta para los gastos anuales.
  const reservas = foldReserves(libro, estado, gastos, ingresos);
  const rechazosReservas = libro.rejected.slice();
  // Los planes de pagos: lo que tiene que poner cada persona, en plazos.
  const planes = foldPaymentPlans(libro, estado, aportaciones);
  const rechazosPlanes = libro.rejected.slice();
  // Las correcciones de nombre de lo pagado.
  const correcciones = foldNameCorrections(libro, estado, gastos);
  const rechazosCorrecciones = libro.rejected.slice();
  // Los saldos no se pliegan: se calculan con lo que ya está plegado.
  const saldos = foldBalances(estado, cargos, aportaciones, pagos, devoluciones);
  return {
    estado,
    gastos: conResponsabilidades(gastos, libro),
    cargos,
    aportaciones,
    pagos,
    compras,
    devoluciones,
    reservas,
    planes,
    correcciones,
    saldos,
    ingresos,
    // Cada plegado vacía los rechazos del libro: se guardan los de todos.
    rechazos: [
      ...rechazosCasa,
      ...rechazosGastos,
      ...rechazosCargos,
      ...rechazosAportaciones,
      ...rechazosPagos,
      ...rechazosCompras,
      ...rechazosDevoluciones,
      ...rechazosReservas,
      ...rechazosPlanes,
      ...rechazosCorrecciones,
    ],
  };
}

/**
 * Un libro que **solo** conoce los eventos que se le dan.
 *
 * Los reductores reciben un `Book` (y su firma no se cambia), así que para
 * plegar un libro **cortado** (uno que necesita una versión más nueva) se les
 * da este: un libro que sabe solo los sucesos de hasta el `book_requires`. Así
 * ningún reductor se toca y los sucesos de después no cuentan.
 */
class LibroCortado extends Book {
  /** Los eventos que este libro conoce (los que se pliegan). */
  private readonly eventos: Event[];

  constructor(nombre: string, eventos: Event[]) {
    // Este libro no escribe ni mergea nada (solo se pliega): no hacen falta la
    // clave ni las claves públicas.
    super(nombre, "", "", "", new Uint8Array(0));
    this.eventos = eventos;
  }

  /** Los eventos que cuentan: los que se le dieron. */
  override known(): Event[] {
    return this.eventos;
  }

  /** Todos los eventos que tiene: los mismos (aquí no hay huecos). */
  override all(): Event[] {
    return this.eventos;
  }
}

/**
 * El `book_requires` que **manda** en los eventos de un libro: el evento (no
 * solo sus datos), para poder cortar el libro por ahí.
 *
 * `null` si el libro no necesita una versión más nueva (o si no hay ninguno
 * válido).
 */
function eventoQueManda(eventos: Event[], nombre: string): Event | null {
  if (!needsUpdate(nombre, eventos)) return null;
  const pide = bookRequiresOf(eventos);
  if (pide === null) return null;
  // El ganador es el primer `book_requires` con ese `proto` y ese `reason`: el
  // de mayor `proto` y, a igual `proto`, el de cuentas (o el primero).
  for (const evento of eventos) {
    if (evento.kind !== "book_requires") continue;
    const proto = evento.data.proto;
    if (typeof proto !== "number" || proto !== pide.proto) continue;
    if (evento.data.reason !== pide.reason) continue;
    return evento;
  }
  return null;
}

/**
 * Los eventos con los que se pliega un libro: los que cuentan **hasta** el `book_requires` que
 * necesita una versión más nueva (inclusive).
 *
 * Si el libro no necesita una versión más nueva, son **todos** los eventos que cuentan.
 */
export function eventosParaPlegar(libro: Book): Event[] {
  const conocidos = libro.known();
  const manda = eventoQueManda(conocidos, libro.name);
  if (manda === null) return conocidos;
  // Se corta el libro **después** del `book_requires`: los sucesos de antes sí
  // cuentan y el `book_requires` en sí no pliega nada (ningún reductor lo
  // conoce).
  return conocidos.slice(0, conocidos.indexOf(manda) + 1);
}

/**
 * El libro con el que se pliega: el mismo si no hay nada que cortar, y uno con
 * **solo** los sucesos de hasta el `book_requires` si los hay.
 */
function libroParaPlegar(libro: Book): Book {
  const conocidos = libro.known();
  const manda = eventoQueManda(conocidos, libro.name);
  if (manda === null) return libro;
  return new LibroCortado(libro.name, conocidos.slice(0, conocidos.indexOf(manda) + 1));
}

/**
 * Si hay que avisar antes de escribir estos eventos (el `book_requires` automático).
 *
 * El aviso va **antes** del primer suceso **crítico** de un `proto` más nuevo que el de la
 * versión más vieja que existe (y más nuevo que el del `book_requires` que el libro ya tiene):
 * así, quien tenga una versión vieja sabe que tiene que actualizar antes de que el libro cambie
 * de verdad.
 *
 * `registro` es el registro de `kind` que se mira: el de verdad si no se pasa ninguno (los tests
 * usan `testRegistry()` para probarlo sin cambiar la versión real).
 */
export function necesitaBookRequires(
  libro: Book,
  eventos: { kind: string; data: Record<string, unknown> }[],
  registro: Record<BookType, KnownKind[]> = REGISTRY,
): BookRequires | null {
  const tipo = bookType(libro.name);
  if (tipo === null) return null;
  const conocidos = registro[tipo];
  // El `proto` del `book_requires` que ya tiene el libro: si pide una versión
  // igual o más nueva, el aviso no se repite.
  const pide = bookRequiresOf(libro.known());
  const yaPedido = pide === null ? 0 : pide.proto;
  // La versión más vieja que existe: un suceso de un `proto` mayor no lo
  // conoce ninguna de las versiones viejas (y por eso hay que avisar).
  const masViejo = protoMasViejo();
  for (const evento of eventos) {
    const conocido = conocidos.find((uno) => uno.kind === evento.kind);
    // Un `kind` que este registro no conoce: no avisa de nada.
    if (conocido === undefined) continue;
    // Solo avisan los sucesos **críticos** (los que cambian dinero o permisos).
    if (!conocido.critical) continue;
    // Solo los de una versión **más nueva** que la más vieja que existe (y que
    // la que el libro ya pidió): una versión vieja no los conoce y enseñaría
    // algo falso.
    if (conocido.proto <= masViejo) continue;
    if (conocido.proto <= yaPedido) continue;
    return { proto: conocido.proto, reason: "feature" };
  }
  return null;
}

/**
 * El `proto` más viejo que existe: el de la primera versión.
 *
 * Es el `proto` más pequeño de `PROTOCOL_HISTORY` (la historia va de la más
 * antigua a la más nueva). Un suceso de un `proto` **mayor** no lo conoce
 * ninguna versión vieja: por eso hay que avisar antes de escribirlo.
 */
function protoMasViejo(): number {
  let menor = CORE_PROTOCOL;
  for (const subida of PROTOCOL_HISTORY) {
    if (subida.proto < menor) menor = subida.proto;
  }
  return menor;
}

/**
 * El `book_requires` de cuentas que hay que escribir al abrir este libro, o `null`.
 *
 * Una versión **de cuentas** (la que arregla cómo se calculan) avisa en cada libro compartido
 * que abre: los que tienen una versión vieja tienen que actualizarse antes de que las cuentas
 * cambien.
 */
export function bookRequiresDeCuentas(
  libro: Book,
  isCuentas: boolean = isAccountsProtocol(),
  protoCuentas: number = accountsProto(),
): BookRequires | null {
  if (!isCuentas) return null;
  if (protoCuentas === 0) return null;
  const pide = bookRequiresOf(libro.known());
  // El libro ya avisa de una versión igual o más nueva: no se repite.
  if (pide !== null && pide.proto >= protoCuentas) return null;
  return { proto: protoCuentas, reason: "accounts" };
}

/**
 * Escribe el `book_requires` automático **antes** de los sucesos, si hace falta.
 *
 * Lo emite la **maquinaria** (nunca la persona): por eso no se mira si algún reductor lo
 * rechaza (ninguno lo pliega: no es un suceso de la casa).
 */
function avisaAntesDeEscribir(
  libro: Book,
  eventos: { kind: string; data: Record<string, unknown> }[],
  at: number,
): void {
  const aviso = necesitaBookRequires(libro, eventos);
  if (aviso === null) return;
  libro.append("book_requires", { proto: aviso.proto, reason: aviso.reason }, at);
}

/**
 * Los ingresos **descifrados** de cada persona de la casa.
 *
 * Los ingresos viajan **cifrados** en el libro (con la clave de la casa) para
 * que la app de cualquier dispositivo pueda calcular el reparto por ingresos:
 * pero **nadie** los ve (ni los admins).
 *
 * La clave de la casa **rota cada 30 días**: por eso se prueban **todas** las
 * claves del libro, de la más nueva a la más vieja (un sobre cifrado con una
 * clave vieja se abre con esa clave vieja, mientras el dispositivo la conserve).
 *
 * Un ingreso que **no** se puede abrir (el dispositivo no tiene la clave de
 * aquella época) es un ingreso **desconocido**: esa persona cuenta como que
 * no trabaja y sin ingresos (su parte sale a 0 en el reparto por ingresos). No
 * es un error: el reparto sale como puede.
 */
async function ingresosDe(
  store: Store,
  houseId: string,
  estado: HouseState,
): Promise<Record<string, MemberIncome>> {
  const ingresos: Record<string, MemberIncome> = {};
  const claves = await store.loadBookKeys(houseBookName(houseId));
  if (claves.length === 0) return ingresos;
  for (const miembro of Object.values(estado.members)) {
    if (miembro.incomeSealed === null) continue;
    const abierto = abreLosIngresos(claves, houseId, miembro.personId, miembro.incomeSealed);
    // Un ingreso que no se abre es un ingreso desconocido: no se inventa nada.
    if (abierto === null) continue;
    ingresos[miembro.personId] = abierto;
  }
  return ingresos;
}

/**
 * Abre un sobre de ingresos con las claves del libro, de la más nueva a la más
 * vieja. `null` si ninguna lo abre.
 */
function abreLosIngresos(
  claves: { epoch: number; key: string }[],
  houseId: string,
  personId: string,
  sealed: string,
): MemberIncome | null {
  for (const clave of claves) {
    const bytes = deBase64Url(clave.key);
    if (bytes === null) continue;
    const ingreso = openIncome(bytes, houseId, personId, sealed);
    if (ingreso !== null) return ingreso;
  }
  return null;
}

/**
 * Los ingresos que alguien pone: tienen que valer (si no, un `validation`).
 *
 * El dinero va en **céntimos enteros**: nunca decimales ni negativos.
 */
function ingresosValidos(income: MemberIncome): MemberIncome {
  if (typeof income.works !== "boolean") throw errorDe("validation");
  const importe = income.monthlyIncomeCents;
  if (importe !== null && (!Number.isInteger(importe) || importe < 0)) {
    throw errorDe("validation");
  }
  return { works: income.works, monthlyIncomeCents: importe };
}

/** Si quien pregunta es la tesorera de la casa. */
function esTesorera(casa: Casa): boolean {
  const mio = casa.estado.members[casa.persona.personId];
  return mio !== undefined && mio.isTreasurer;
}

/**
 * Si quien pregunta puede ver los datos de una persona (una aportación, un
 * pago) con la opción de la casa.
 *
 * - Sin «cada uno ve solo lo suyo»: se ve todo.
 * - Con ella: lo **suyo** siempre; lo **pendiente** de otro, solo quien tiene
 *   que decidirlo (la tesorera de la casa); lo ya decidido de otro, nadie.
 */
function visibleParaQuienDecide(casa: Casa, ownerId: string, status: string): boolean {
  if (!casa.estado.ownOnly) return true;
  const mio = casa.persona.personId;
  // Lo suyo: siempre (esté pendiente o decidido).
  if (ownerId === mio) return true;
  // Lo pendiente de otro: solo la tesorera (la que tiene que decidirlo).
  if (!esTesorera(casa)) return false;
  // Lo ya decidido de otro no lo ve nadie más.
  return visibleToDecider(casa.estado.ownOnly, mio, ownerId, status);
}

/**
 * Si quien pregunta puede ver un cargo.
 *
 * Con «cada uno ve solo lo suyo»: solo los cargos en los que tiene parte (los
 * admins tampoco ven los de los demás).
 */
function cargoVisible(casa: Casa, cargo: HouseCharge): boolean {
  if (!casa.estado.ownOnly) return true;
  const mio = casa.persona.personId;
  return cargo.shares.some((parte) => visibleTo(casa.estado.ownOnly, mio, parte.personId));
}

/**
 * El cargo, tal y como lo ve quien pregunta: con la opción de la casa
 * encendida, sus partes salen **solo con la parte de quien pregunta**.
 */
function cargoPara(casa: Casa, cargo: HouseCharge): Charge {
  const salida = chargeOut(cargo, casa.estado, casa.correcciones);
  if (!casa.estado.ownOnly) return salida;
  const mio = casa.persona.personId;
  return { ...salida, shares: salida.shares.filter((parte) => parte.userId === mio) };
}

/**
 * Si quien pregunta puede ver un pago.
 *
 * Con «cada uno ve solo lo suyo»: los pagos en los que es pagador, y además
 * los **pendientes** de otro si es la tesorera (los que tiene que decidir).
 */
function pagoVisible(casa: Casa, pago: HousePayment): boolean {
  if (!casa.estado.ownOnly) return true;
  for (const pagador of pago.payers) {
    // El bote no es una persona: su línea no es de nadie.
    if (pagador.userId === null) continue;
    if (visibleParaQuienDecide(casa, pagador.userId, pago.status)) return true;
  }
  return false;
}

/**
 * El pago, tal y como lo ve quien pregunta: con la opción de la casa
 * encendida, sus pagadores salen **solo con su línea** (salvo que lo vea
 * porque tiene que decidirlo: entonces sale entero, con quién y con cuánto).
 */
function pagoPara(casa: Casa, pago: HousePayment): ExpensePayment {
  const salida = paymentOut(pago, casa.estado, casa.cargos);
  if (!casa.estado.ownOnly) return salida;
  const mio = casa.persona.personId;
  if (!pago.payers.some((pagador) => pagador.userId === mio)) return salida;
  return { ...salida, payers: salida.payers.filter((pagador) => pagador.userId === mio) };
}

/** Quien pregunta tiene que ser miembro de la casa (si no, para ella no existe). */
function exigeMiembro(casa: Casa): void {
  if (casa.estado.members[casa.persona.personId] === undefined) throw errorDe("not_found");
}

/** Quien pregunta tiene que ser admin de la casa. */
function exigeAdmin(casa: Casa): void {
  exigeMiembro(casa);
  const rol = casa.estado.members[casa.persona.personId].role;
  if (rol !== "admin") throw errorDe("forbidden");
}

/** Quien pregunta tiene que ser editor o admin de la casa. */
function exigeEditor(casa: Casa): void {
  exigeMiembro(casa);
  const rol = casa.estado.members[casa.persona.personId].role;
  if (rol === "member") throw errorDe("forbidden");
}

/** Quien pregunta tiene que ser el **tesorero** de la casa. */
function exigeTesorero(casa: Casa): void {
  exigeMiembro(casa);
  if (casa.estado.members[casa.persona.personId].isTreasurer !== true) {
    throw errorDe("not_treasurer");
  }
}

/**
 * Los cargos de la casa en un mes: se pliegan con el reloj de ese mes (así el
 * mes pedido tiene sus cargos, aunque sea un mes que todavía no ha llegado).
 */
function cargosDelMes(casa: Casa, period: string): ChargeState {
  const gastos = foldExpenses(casa.libro, casa.estado);
  return foldCharges(
    casa.libro,
    casa.estado,
    gastos,
    Date.parse(`${period}-01T12:00:00Z`),
    casa.ingresos,
  );
}

/**
 * El reparto de un gasto: el que viene, o el de por defecto de la casa (el de
 * los fijos para los `fixed` y el de los variables para los `variable`).
 *
 * Los `assigned` llevan su propio reparto (sus pesos), así que el suyo es
 * siempre por porcentajes.
 */
function splitDe(casa: Casa, category: Category, split?: ExpenseSplit): ExpenseSplit {
  if (category === "assigned") return "shares";
  if (split !== undefined) return split;
  if (category === "fixed") return casa.estado.fixedSplit;
  return casa.estado.variableSplit;
}

/**
 * Los porcentajes de la casa: los que el admin ha puesto, comprobados y con las
 * personas que participan ahora (las que no participan no reparten).
 */
function porcentajesDe(
  casa: Casa,
  shares: { userId: string; percent: number }[],
): { userId: string; percent: number }[] {
  const participantes = new Set(
    Object.values(casa.estado.members)
      .filter((miembro) => miembro.participates)
      .map((miembro) => miembro.personId),
  );
  const motivo = validateShares(shares, [...participantes]);
  if (motivo !== true) {
    throw errorDe("validation", [{
      field: "shares",
      message: motivo === "not_integers"
        ? "los porcentajes tienen que ser enteros entre 0 y 100"
        : "los porcentajes tienen que sumar 100",
    }]);
  }
  // Se guardan con las personas que participan en este momento: si el grupo
  // cambia, los porcentajes vuelven a ser de partes iguales.
  return shares
    .filter((fila) => participantes.has(fila.userId))
    .sort((a, b) => (a.userId < b.userId ? -1 : a.userId > b.userId ? 1 : 0));
}

/**
 * El valor de la opción «cada uno ve solo lo suyo» después del cambio: lo que
 * puso el admin manda; si no dijo nada, se enciende con el reparto por ingresos
 * y, si tampoco cambió el reparto, no se toca.
 *
 * `actual` es el valor que tiene ahora la casa.
 *
 * `null` si no hay nada que escribir.
 */
function valorDeOwnOnly(
  patch: { fixedSplit?: SplitMode; variableSplit?: SplitMode; ownOnly?: boolean },
  actual: boolean,
): boolean | null {
  if (patch.ownOnly !== undefined) {
    const modo = patch.fixedSplit ?? patch.variableSplit ?? "shares";
    return ownOnlyAfterSplitChange(actual, modo, patch.ownOnly);
  }
  // Sin valor explícito: cada reparto nuevo dice si la opción se enciende.
  let valor: boolean | null = null;
  for (const modo of [patch.fixedSplit, patch.variableSplit]) {
    if (modo === undefined) continue;
    const nuevo = ownOnlyAfterSplitChange(actual, modo, undefined);
    if (nuevo !== actual) valor = nuevo;
  }
  return valor;
}

/**
 * El plan de pagos **vigente** de una persona: el que no está cancelado y no
 * está cubierto entero.
 *
 * `null` si no tiene ninguno.
 */
function planVigenteDe(casa: Casa, userId: string): HousePaymentPlan | null {
  const planes = Object.values(casa.planes.plans)
    .filter((plan) => plan.userId === userId)
    // Del más nuevo al más viejo: el vigente es el último que se puso.
    .sort((a, b) => b.createdAt - a.createdAt);
  if (planes.length === 0) return null;
  // El módulo dice cuál es el vigente: se le dice lo que ha puesto la persona.
  const loPuesto = loPuestoDe(casa, planes[0]);
  return paymentPlanVigente(casa.planes, userId, loPuesto);
}

/**
 * Lo que ha puesto una persona desde que se creó su plan: la suma de sus
 * aportaciones **confirmadas** creadas desde entonces.
 */
function loPuestoDe(casa: Casa, plan: HousePaymentPlan): number {
  let total = 0;
  for (const aportacion of Object.values(casa.aportaciones.contributions)) {
    if (aportacion.userId !== plan.userId) continue;
    // Solo el dinero de la casa cuenta: una aportación pendiente no es.
    if (aportacion.status !== "confirmed") continue;
    // Y solo lo puesto **desde** que se creó el plan.
    if (aportacion.createdAt < plan.createdAt) continue;
    total += aportacion.amountCents;
  }
  return total;
}

/** El día de la casa ("YYYY-MM-DD") de un instante (Europe/Madrid). */
function diaDeLaCasa(at: number): string {
  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Madrid",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(at));
  const anyo = partes.find((parte) => parte.type === "year")?.value ?? "";
  const mes = partes.find((parte) => parte.type === "month")?.value ?? "";
  const dia = partes.find((parte) => parte.type === "day")?.value ?? "";
  return `${anyo}-${mes}-${dia}`;
}

/**
 * Si la persona es la **única** admin de la casa: quitarla dejaría la casa sin
 * admins (y eso no se permite).
 */
function esLaUnicaAdmin(estado: HouseState, personId: string): boolean {
  const miembro = estado.members[personId];
  if (miembro === undefined || miembro.role !== "admin") return false;
  let admins = 0;
  for (const persona of Object.keys(estado.members)) {
    if (estado.members[persona].role === "admin") admins++;
  }
  return admins === 1;
}

/** El orden de las categorías: los fijos, los variables y los asignados. */
const ORDEN_CATEGORIAS: Record<Category, number> = {
  fixed: 0,
  variable: 1,
  assigned: 2,
};

/**
 * La época de la clave de los libros personales (el `me` y el `pair`).
 *
 * Es la primera (y la única): la clave de estos libros no rota.
 */
const EPOCA = 1;

/**
 * Los `code` de la API con su estado y su texto: los del servidor de Deno,
 * **letra por letra** (los que la interfaz enseña).
 */
const ERRORES: Record<string, { status: number; message: string }> = {
  not_found: { status: 404, message: "Casa no encontrada" },
  forbidden: { status: 403, message: "No tienes permiso para esto" },
  last_admin: { status: 409, message: "La casa necesita al menos un admin" },
  already_member: { status: 409, message: "Esa persona ya es miembro de la casa" },
  member_not_found: { status: 404, message: "Esa persona no es miembro de la casa" },
  no_pending_demotion: { status: 404, message: "No hay ningún cambio de admin pendiente" },
  own_decision: { status: 403, message: "Solo quien decidió dejar de ser admin puede cancelarlo" },
  expense_not_found: { status: 404, message: "Gasto no encontrado" },
  not_assigned: { status: 409, message: "Solo los gastos asignados tienen reparto propio" },
  allocation_not_member: {
    status: 409,
    message: "En el reparto hay alguien que no es miembro de la casa",
  },
  responsible_not_member: {
    status: 409,
    message: "Entre los responsables hay alguien que no es miembro de la casa",
  },
  invite_code_invalid: { status: 409, message: "Ese código no vale. Pide otro a quien te invitó." },
  invite_not_found: { status: 404, message: "Invitación no encontrada" },
  responsibility_not_pending: { status: 409, message: "No tienes este gasto pendiente de aceptar" },
  unauthorized: { status: 401, message: "No autenticado" },
  validation: { status: 422, message: "Datos no válidos" },
  // Los del dinero (L4.7): los mismos `code` y los mismos textos del servidor
  // de Deno.
  charge_not_found: { status: 404, message: "Cargo no encontrado" },
  contribution_not_found: { status: 404, message: "Aportación no encontrada" },
  payment_not_found: { status: 404, message: "Pago no encontrado" },
  member_has_balance: {
    status: 409,
    message: "No se puede salir de la casa con saldo pendiente",
  },
  not_pending: { status: 409, message: "Ya está confirmado o rechazado: no se puede cambiar" },
  not_creator: { status: 403, message: "Solo quien lo registró puede cambiarlo" },
  own_needs_other_treasurer: {
    status: 403,
    message: "Lo tuyo lo tiene que confirmar otro tesorero",
  },
  charge_already_paid: { status: 409, message: "Alguno de esos cargos ya está pagado" },
  charges_mixed: { status: 409, message: "Los cargos de un pago tienen que ser del mismo gasto" },
  payer_not_member: { status: 409, message: "Quien paga tiene que ser de la casa" },
  pot_needs_treasurer: { status: 403, message: "Solo un tesorero puede pagar desde el bote" },
  no_participants: {
    status: 409,
    message: "No hay nadie en la casa entre quien repartir este cargo",
  },
  not_treasurer: { status: 403, message: "Solo el tesorero puede hacer esto" },
  purchase_not_found: { status: 404, message: "La compra no existe" },
  purchase_mismatch: {
    status: 409,
    message: "El pago de la compra no cubre el cargo de la compra",
  },
  // Los de lo previsto y lo pagado (L5.13): los mismos `code` y los mismos
  // textos del servidor de Deno.
  charge_not_planned: { status: 409, message: "Ese cargo ya está pagado o saltado" },
  charge_not_skipped: { status: 409, message: "Ese cargo no está saltado" },
  charge_not_postponed: { status: 409, message: "Ese cargo no está aplazado" },
  correction_pending: { status: 409, message: "Ya hay un cambio de nombre por aprobar" },
  correction_not_pending: { status: 409, message: "Esa corrección ya está decidida" },
  correction_not_found: { status: 404, message: "Corrección no encontrada" },
  own_correction: { status: 403, message: "Lo tiene que aprobar otra persona de la casa" },
  refund_too_big: { status: 409, message: "No se puede devolver más de lo que tiene a favor" },
  reserve_not_found: { status: 404, message: "Reserva no encontrada" },
  reserve_insufficient: { status: 409, message: "En la reserva no hay tanto dinero" },
  pot_insufficient: { status: 409, message: "En el bote no hay tanto dinero libre" },
  reserve_not_empty: { status: 409, message: "La reserva tiene dinero o algo por reponer" },
  payment_plan_exists: {
    status: 409,
    message: "Esta persona ya tiene un plan de pagos. Quítalo antes de poner otro",
  },
  // El importe del mensaje lo pone quien lanza el error (los plazos de un plan
  // de pagos tienen que sumar lo que la persona tiene que poner).
  installments_total: { status: 409, message: "Los plazos tienen que sumar {importe}" },
  payment_plan_not_found: { status: 404, message: "Esta persona no tiene un plan de pagos" },
  nothing_due: { status: 409, message: "Esta persona no tiene nada por poner en el bote" },
  seasons_only_variable: {
    status: 409,
    message: "Solo los gastos variables tienen precios por temporada",
  },
  // Los de la cuenta personal (L6.4): los mismos `code` y los mismos textos
  // del servidor de Deno.
  contact_not_found: { status: 404, message: "Contacto no encontrado" },
  contact_exists: { status: 409, message: "Ya tienes un contacto con ese nombre" },
  contact_has_debts: { status: 409, message: "Ese contacto tiene deudas: no se puede borrar" },
  debt_not_found: { status: 404, message: "Deuda no encontrada" },
  repayment_not_found: { status: 404, message: "Devolución no encontrada" },
  invalid_counterparty: { status: 409, message: "No puedes tener una deuda con esa persona" },
  cannot_decide: { status: 409, message: "No puedes aceptar ni rechazar esto" },
  cannot_delete_debt: { status: 409, message: "Esa deuda ya no se puede borrar" },
  debt_not_open: { status: 409, message: "Esa deuda no está abierta" },
  repayment_too_big: { status: 409, message: "La devolución es mayor que lo que queda por pagar" },
  // El libro necesita una versión más nueva (C1.3): en ese libro no se puede
  // escribir (la versión vieja no sabe qué pasó).
  update_required: { status: 409, message: "Actualiza la app para hacer cambios aquí." },
};

/**
 * Los rechazos del reductor, con el `code` de la API que les corresponde.
 *
 * Los que no están aquí son de la maquinaria (como `unknown_kind`) y no se
 * traducen: son fallos de la propia maquinaria, no de la acción.
 */
const RECHAZOS: Record<string, string> = {
  not_admin: "forbidden",
  not_editor: "forbidden",
  not_creator: "not_creator",
  not_trusted_contact: "forbidden",
  not_member: "member_not_found",
  last_admin: "last_admin",
  own_decision: "own_decision",
  expense_not_found: "expense_not_found",
  not_assigned: "not_assigned",
  allocation_not_member: "allocation_not_member",
  responsible_not_member: "responsible_not_member",
  // Los del dinero: cada rechazo tiene su `code` (los del servidor de Deno).
  not_pending: "not_pending",
  not_treasurer: "not_treasurer",
  own_needs_other_treasurer: "own_needs_other_treasurer",
  contribution_not_found: "contribution_not_found",
  payment_not_found: "payment_not_found",
  charge_not_found: "charge_not_found",
  charges_mixed: "charges_mixed",
  charge_already_paid: "charge_already_paid",
  payer_not_member: "payer_not_member",
  pot_needs_treasurer: "pot_needs_treasurer",
  no_participants: "no_participants",
  purchase_not_found: "purchase_not_found",
  purchase_mismatch: "purchase_mismatch",
  validation: "validation",
  // Los de lo previsto y lo pagado (L5.13): cada rechazo tiene su `code` (los
  // del servidor de Deno).
  charge_not_planned: "charge_not_planned",
  charge_not_skipped: "charge_not_skipped",
  charge_not_postponed: "charge_not_postponed",
  correction_pending: "correction_pending",
  correction_not_pending: "correction_not_pending",
  correction_not_found: "correction_not_found",
  own_correction: "own_correction",
  refund_too_big: "refund_too_big",
  reserve_not_found: "reserve_not_found",
  reserve_insufficient: "reserve_insufficient",
  pot_insufficient: "pot_insufficient",
  reserve_not_empty: "reserve_not_empty",
  payment_plan_exists: "payment_plan_exists",
  installments_total: "installments_total",
  payment_plan_not_found: "payment_plan_not_found",
  seasons_only_variable: "seasons_only_variable",
  // Los de la cuenta personal (L6.4): cada rechazo tiene su `code` (los del
  // servidor de Deno).
  contact_not_found: "contact_not_found",
  contact_exists: "contact_exists",
  contact_has_debts: "contact_has_debts",
  debt_not_found: "debt_not_found",
  repayment_not_found: "repayment_not_found",
  cannot_decide: "cannot_decide",
  debt_not_open: "debt_not_open",
  repayment_too_big: "repayment_too_big",
};

/**
 * Un `ApiError` con el `code`, el estado y el texto del servidor de Deno.
 *
 * `importeCents` es para los textos que llevan el importe (los plazos de un
 * plan de pagos): en la tabla de errores el importe es `{importe}`.
 */
function errorDe(
  code: string,
  details?: { field: string; message: string }[],
  importeCents?: number,
): ApiError {
  const error = ERRORES[code];
  if (error === undefined) return new ApiError(500, "unexpected", `Error inesperado (${code})`);
  const mensaje = importeCents === undefined
    ? error.message
    : error.message.replace("{importe}", formatCents(importeCents));
  return new ApiError(error.status, code, mensaje, details);
}

/**
 * Las filas de los cambios **propios** que **no han contado**.
 *
 * `rechazos` son los rechazos de los reductores (con el `code` del reductor) y
 * `eventos` el orden del libro: las filas salen en ese orden (el mismo en que
 * se pliega).
 *
 * - Solo los **propios**: lo de otra persona no se le enseña a esta.
 * - El `code` es el de la **API** (el de la tabla de rechazos) y el mensaje, el
 *   de siempre (el de la tabla de errores).
 * - Los **descartados** (los que la interfaz ya ha visto) no salen.
 */
function filasDeRechazos(
  rechazos: RejectedEvent[],
  eventos: Event[],
  personaId: string,
  descartados: Set<string>,
): RejectedChange[] {
  const filas: RejectedChange[] = [];
  for (const evento of eventos) {
    // Solo los cambios propios.
    if (evento.author !== personaId) continue;
    // El `code` con el que el reductor rechazó el evento (si lo rechazó).
    const code = rechazoDe(rechazos, evento);
    if (code === null) continue;
    // Los descartados: la interfaz ya los ha visto.
    if (descartados.has(evento.id)) continue;
    // El `code` de la API (el del reductor, traducido) y su mensaje de siempre.
    const api = RECHAZOS[code] ?? code;
    filas.push({
      eventId: evento.id,
      kind: evento.kind,
      code: api,
      message: mensajeDe(api),
      at: new Date(evento.at).toISOString(),
    });
  }
  return filas;
}

/**
 * El mensaje de siempre de un `code` de la API.
 *
 * Si el `code` no está en la tabla de errores (es de la maquinaria, como
 * `unknown_kind`), el mensaje es el `code` mismo: no se inventa un texto.
 */
function mensajeDe(code: string): string {
  const error = ERRORES[code];
  if (error === undefined) return code;
  return error.message;
}

/**
 * Traduce a `ApiError` los errores de los módulos del núcleo local (que
 * lanzan `Error` con un texto).
 *
 * `null` si el error no es de los conocidos: entonces sale tal cual (no se
 * inventa un `code`).
 */
function traduce(error: unknown): ApiError | null {
  const mensaje = error instanceof Error ? error.message : "";
  switch (mensaje) {
    case "solo un admin puede anadir a alguien":
    case "solo un admin puede invitar":
    case "solo un admin puede ver las invitaciones":
    case "solo un admin puede revocar una invitacion":
      return errorDe("forbidden");
    case "ese codigo no es un codigo de persona":
      return errorDe("validation", [{
        field: "code",
        message: "ese codigo no es un codigo de persona",
      }]);
    case "esa persona ya es miembro de la casa":
      return errorDe("already_member");
    case "maxUses fuera de rango":
      return errorDe("validation", [{ field: "maxUses", message: "maxUses fuera de rango" }]);
    case "days fuera de rango":
      return errorDe("validation", [{ field: "days", message: "days fuera de rango" }]);
    case "invite_not_found":
      return errorDe("invite_not_found");
    case "ese codigo no es un codigo de invitacion":
    case "invite_expired":
    case "invite_revoked":
    case "invite_used":
      return errorDe("invite_code_invalid");
  }
  return null;
}

/**
 * El `code` con el que el reductor rechazó un evento (si lo rechazó).
 *
 * `unknown_kind` no es un rechazo: solo dice que ese reductor no conoce ese
 * tipo de suceso (el otro reductor es el que dice si el evento vale).
 */
function rechazoDe(rechazos: RejectedEvent[], evento: Event): string | null {
  for (const rechazo of rechazos) {
    if (rechazo.event.id !== evento.id) continue;
    if (rechazo.code === "unknown_kind") continue;
    // Un reductor que no cuenta un suceso que no es suyo no dice nada de él.
    if (!rechazoVale(evento, rechazo.code)) continue;
    return rechazo.code;
  }
  return null;
}

/**
 * Si el rechazo de un evento vale para ese evento.
 *
 * El reductor de las compras (L4.5) solo cuenta los **pagos de una compra**: un
 * pago de gastos no es suyo, así que su `purchase_not_found` no es un fallo (el
 * que dice si el pago vale es el reductor de los pagos, L4.4).
 */
function rechazoVale(evento: Event, code: string): boolean {
  if (code !== "purchase_not_found") return true;
  if (evento.kind !== "payment_created") return true;
  return evento.data.isPurchase === true;
}

/**
 * Las claves públicas de los miembros de una casa, por su id.
 *
 * El estado de la casa **no** las tiene todas: quien crea la casa no trae las
 * suyas (las del `house_created` no se guardan en el estado). Así que se sacan
 * del libro: el `house_created` trae las de quien crea la casa y los
 * `member_added` (y `person_rekeyed`) las de cada quien entra.
 */
function clavesDeLaCasa(
  eventos: Event[],
): Record<string, { signingPublicKey: string; encryptionPublicKey: string }> {
  const claves: Record<string, { signingPublicKey: string; encryptionPublicKey: string }> = {};
  for (const evento of eventos) {
    const firma = textoDe(evento.data, "signingPublicKey");
    const cifrado = textoDe(evento.data, "encryptionPublicKey");
    if (firma === null || cifrado === null) continue;
    // El `house_created` no dice de quién es: es de quien lo escribió.
    const persona = evento.kind === "house_created"
      ? evento.author
      : textoDe(evento.data, "personId");
    if (persona === null) continue;
    // El último que se ve de cada persona es el bueno (las claves cambian con
    // un `person_rekeyed`).
    claves[persona] = { signingPublicKey: firma, encryptionPublicKey: cifrado };
  }
  return claves;
}

/**
 * Las claves públicas de los autores de los eventos, para comprobar sus
 * firmas.
 *
 * Las trae el propio libro: cada `member_added` (y `member_joined`) lleva las
 * claves de quien entra, y el `house_created` las de quien crea la casa.
 */
function clavesPublicas(eventos: Event[]): Record<string, string> {
  const claves: Record<string, string> = {};
  for (const evento of eventos) {
    const clave = textoDe(evento.data, "signingPublicKey");
    if (clave === null) continue;
    // El `house_created` no dice de quién es: es de quien lo escribió.
    const persona = evento.kind === "house_created"
      ? evento.author
      : textoDe(evento.data, "personId");
    if (persona === null) continue;
    claves[persona] = clave;
  }
  return claves;
}

/**
 * Los `responsibility_changed` del libro: el `status` de cada responsable.
 *
 * El reductor del catálogo (L3.3) todavía no conoce este suceso, así que el
 * cliente lo aplica: sin esto no se podría contestar ni saber si alguien ya
 * contestó.
 */
function conResponsabilidades(gastos: ExpenseState, libro: Book): ExpenseState {
  const copia: ExpenseState = {
    expenses: { ...gastos.expenses },
    deleted: { ...gastos.deleted },
  };
  let cambiado = false;
  for (const evento of libro.known()) {
    if (evento.kind !== "responsibility_changed") continue;
    const expenseId = textoDe(evento.data, "expenseId");
    const personId = textoDe(evento.data, "personId");
    const status = textoDe(evento.data, "status");
    if (expenseId === null || personId === null) continue;
    if (status !== "accepted" && status !== "rejected") continue;
    const gasto = copia.expenses[expenseId];
    if (gasto === undefined) continue;
    const responsibles: ExpenseResponsible[] = gasto.responsibles.map((responsable) =>
      responsable.personId === personId ? { ...responsable, status } : responsable
    );
    copia.expenses[expenseId] = { ...gasto, responsibles };
    cambiado = true;
  }
  return cambiado ? copia : gastos;
}

/**
 * El estado del libro propio (`me`), con lo que el reductor todavía no
 * conoce.
 *
 * El reductor del libro propio (L6.2) solo conoce los contactos y las deudas
 * con un contacto: no conoce el suceso `debt_deleted` (la deuda borrada
 * seguiría en su estado) ni el `repayment_created` (las devoluciones de una
 * deuda con un contacto). Los aplico aquí, como los `responsibility_changed`
 * de la casa.
 */
function estadoMe(libro: Book): PersonalState {
  // El libro con el que se pliega: si necesita una versión más nueva, solo
  // cuentan los sucesos de hasta el `book_requires`.
  const corte = libroParaPlegar(libro);
  const plegado = foldMe(corte);
  // Las devoluciones de las deudas con un contacto.
  const conDevoluciones = conLasDevoluciones(plegado.debts, corte);
  // Las deudas borradas: ya no existen.
  const debts = sinLasBorradas(conDevoluciones, corte);
  // Los contactos borrados: el reductor los rechaza si el contacto tiene
  // deudas (y no sabe que una deuda **borrada** ya no cuenta), así que el
  // borrado se aplica aquí.
  const contacts = conLosContactosBorrados(plegado.contacts, debts, corte);
  return { contacts, debts };
}

/**
 * El estado del libro de pareja (`pair`), con lo que el reductor todavía no
 * conoce.
 *
 * El reductor del libro de pareja (L6.3) no conoce el suceso `debt_deleted`:
 * la deuda borrada seguiría en su estado.
 */
function estadoPair(libro: Book): PersonalState {
  // El libro con el que se pliega: si necesita una versión más nueva, solo
  // cuentan los sucesos de hasta el `book_requires`.
  const corte = libroParaPlegar(libro);
  const plegado = foldPair(corte);
  return { ...plegado, debts: sinLasBorradas(plegado.debts, corte) };
}

/**
 * Las deudas **borradas** de un libro (los sucesos `debt_deleted`).
 *
 * El reductor de L6.1 todavía no conoce ese suceso, así que lo aplico yo
 * (como los `responsibility_changed` de la casa).
 */
function borradasDe(libro: Book): Set<string> {
  const borradas = new Set<string>();
  for (const evento of libro.known()) {
    if (evento.kind !== "debt_deleted") continue;
    const debtId = textoDe(evento.data, "debtId");
    if (debtId === null) continue;
    borradas.add(debtId);
  }
  return borradas;
}

/** Las deudas sin las borradas: una deuda borrada ya no existe. */
function sinLasBorradas(
  debts: Record<string, PersonalDebt>,
  libro: Book,
): Record<string, PersonalDebt> {
  const borradas = borradasDe(libro);
  if (borradas.size === 0) return debts;
  const copia = { ...debts };
  for (const debtId of borradas) delete copia[debtId];
  return copia;
}

/**
 * Las deudas con sus devoluciones (los sucesos `repayment_created`).
 *
 * El reductor del libro propio no conoce ese suceso: las devoluciones de una
 * deuda con un contacto se aplican aquí.
 *
 * Con un contacto **no hay a quién confirmar** una devolución: cuenta al
 * momento (como en el servidor, donde el acreedor de una deuda con un contacto
 * es el contacto).
 */
function conLasDevoluciones(
  debts: Record<string, PersonalDebt>,
  libro: Book,
): Record<string, PersonalDebt> {
  const copia = { ...debts };
  let cambiado = false;
  for (const evento of libro.known()) {
    if (evento.kind !== "repayment_created") continue;
    const debtId = textoDe(evento.data, "debtId");
    const repaymentId = textoDe(evento.data, "repaymentId");
    const amountCents = numeroDe(evento.data, "amountCents");
    const paidAt = textoDe(evento.data, "paidAt");
    if (debtId === null || repaymentId === null || paidAt === null) continue;
    if (amountCents === null || !Number.isInteger(amountCents) || amountCents < 1) continue;
    const deuda = copia[debtId];
    // La deuda no existe (o no está abierta): la devolución no cuenta.
    if (deuda === undefined || deuda.status !== "open") continue;
    // Ya aplicada: no se cuenta dos veces.
    if (deuda.repayments[repaymentId] !== undefined) continue;
    const devolucion: PersonalRepayment = {
      repaymentId,
      debtId,
      amountCents,
      paidAt,
      note: textoDe(evento.data, "note"),
      // Con un contacto no hay a quién confirmarla: cuenta al momento.
      status: "confirmed",
      createdById: evento.author,
      createdAt: evento.at,
      decidedById: evento.author,
      decidedAt: evento.at,
    };
    const conLaDevolucion: PersonalDebt = {
      ...deuda,
      repayments: { ...deuda.repayments, [repaymentId]: devolucion },
    };
    // La deuda queda **saldada** si ya no queda nada por pagar (como en el
    // servidor).
    copia[debtId] = remainingOf(conLaDevolucion) === 0
      ? { ...conLaDevolucion, status: "settled" }
      : conLaDevolucion;
    cambiado = true;
  }
  return cambiado ? copia : debts;
}

/**
 * Los contactos **borrados** (los sucesos `contact_deleted`).
 *
 * El reductor del libro propio borra el contacto, pero **lo rechaza** si el
 * contacto tiene deudas (y no sabe que una deuda **borrada** ya no cuenta):
 * con sus reglas, un contacto al que se le borró su deuda no se podría borrar
 * nunca. Aquí se aplica el borrado (como en el servidor, donde borrada la
 * deuda el contacto sí se puede borrar).
 */
function conLosContactosBorrados(
  contacts: Record<string, PersonalContact>,
  debts: Record<string, PersonalDebt>,
  libro: Book,
): Record<string, PersonalContact> {
  const copia = { ...contacts };
  let cambiado = false;
  for (const evento of libro.known()) {
    if (evento.kind !== "contact_deleted") continue;
    const contactId = textoDe(evento.data, "contactId");
    if (contactId === null) continue;
    const contacto = copia[contactId];
    // El contacto no existe (o ya estaba borrado): no hay nada que hacer.
    if (contacto === undefined || contacto.deletedAt !== null) continue;
    // Con deudas (sin contar las borradas) no se borra: como en el servidor.
    if (tieneDeudas(debts, contactId)) continue;
    copia[contactId] = { ...contacto, deletedAt: evento.at };
    cambiado = true;
  }
  return cambiado ? copia : contacts;
}

/**
 * Si el contacto aparece en alguna deuda (la que sea): con deudas no se
 * puede borrar (las deudas se quedan sin su parte).
 *
 * Las deudas **borradas** no cuentan: ya no existen.
 */
function tieneDeudas(debts: Record<string, PersonalDebt>, contactId: string): boolean {
  for (const deuda of Object.values(debts)) {
    if (deuda.counterpartyId === contactId) return true;
  }
  return false;
}

/**
 * El `paidBy` de la API (quién puso el dinero de verdad): una **persona** de
 * la casa.
 *
 * `null` si no vale: en local el `paidBy` solo puede ser una persona (un
 * `contactId` no se guarda: los contactos son de L6.2 y no tienen `personId`).
 */
function paidByDe(paidBy: PaidBy): { userId: string } | null {
  if ("userId" in paidBy && typeof paidBy.userId === "string") return { userId: paidBy.userId };
  return null;
}

/**
 * Si quien pregunta es el **acreedor** de la deuda: el que decide las
 * devoluciones.
 *
 * Con un contacto no hay acreedor: nadie puede confirmar una devolución (como
 * en el servidor, donde el acreedor de una deuda con un contacto es el
 * contacto).
 */
function esAcreedor(deuda: PersonalDebt, personId: string): boolean {
  // Con un contacto no hay a quién confirmarlo.
  if (deuda.counterpartyKind !== "user") return false;
  // La dirección es la del **autor** del suceso: si el que creó la deuda debe
  // el dinero, el acreedor es la otra parte; si se lo deben, es quien la creó.
  if (deuda.direction === "i_owe") return deuda.counterpartyId === personId;
  return deuda.createdById === personId;
}

/**
 * La deuda que nace en la casa, como una deuda de la cuenta personal.
 *
 * La dirección es la del **deudor** (el que debe el dinero) y el acreedor es
 * la otra parte: así `debtOut` la invierte sola según quién pregunta.
 */
function deudaComoDeudaPersonal(deuda: HouseDebt): PersonalDebt {
  return {
    debtId: deuda.debtId,
    direction: deuda.direction,
    counterpartyId: deuda.counterpartyId,
    counterpartyKind: deuda.counterpartyKind,
    amountCents: deuda.amountCents,
    note: null,
    status: deuda.status,
    // Quien creó la deuda es el deudor (como en el servidor).
    createdById: deuda.debtorId,
    createdAt: deuda.createdAt,
    decidedById: null,
    decidedAt: null,
    repayments: {},
    deletedAt: null,
  };
}

/**
 * Si el día que se devolvió es una fecha ("YYYY-MM-DD").
 *
 * Es el mismo patrón que usa `esFechaDePago` de `core/src/local/payments.ts`:
 * cuatro dígitos, un guion, dos dígitos, un guion, dos dígitos. Que el día
 * exista lo comprueba el servidor; aquí solo el formato.
 */
function esFechaDePago(fecha: string): boolean {
  return /^(\d{4})-(\d{2})-(\d{2})$/.exec(fecha) !== null;
}

/** El último evento del libro: el que se acaba de escribir. */
function ultimoEvento(libro: Book): Event[] {
  const todos = libro.known();
  return todos.length === 0 ? [] : [todos[todos.length - 1]];
}
/** Cuándo se creó la casa: el `at` del evento `house_created`. */
function creadoEn(libro: Book): number {
  for (const evento of libro.known()) {
    if (evento.kind === "house_created") return evento.at;
  }
  return 0;
}

/** El texto de los datos de un evento, o `null` si no es una cadena. */
function textoDe(datos: unknown, campo: string): string | null {
  if (typeof datos !== "object" || datos === null) return null;
  const valor: unknown = Reflect.get(datos, campo);
  return typeof valor === "string" ? valor : null;
}

/** El número de los datos de un evento, o `null` si no es un número. */
function numeroDe(datos: unknown, campo: string): number | null {
  if (typeof datos !== "object" || datos === null) return null;
  const valor: unknown = Reflect.get(datos, campo);
  return typeof valor === "number" && Number.isFinite(valor) ? valor : null;
}

/**
 * Si el cambio del evento **ya no está** (fue borrado).
 *
 * Un gasto, una aportación o un pago borrado no cuentan: ya no existen (y no
 * se avisa de duplicados de cosas que no están).
 */
function estaBorrado(evento: Event, borrados: Set<string>): boolean {
  for (const campo of ["expenseId", "contributionId", "paymentId"]) {
    const id = textoDe(evento.data, campo);
    if (id !== null && borrados.has(id)) return true;
  }
  return false;
}

/** Un id de gasto: un UUID v4 con el aleatorio inyectado. */
function uuidDe(aleatorio: () => number): string {
  const bytes = new Uint8Array(16);
  for (let i = 0; i < bytes.length; i++) {
    const valor = Math.floor(aleatorio() * 256);
    bytes[i] = valor < 0 ? 0 : valor > 255 ? 255 : valor;
  }
  // La versión (4) y la variante, como en cualquier UUID v4.
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${
    hex.slice(20)
  }`;
}

/** El aleatorio por defecto: el de WebCrypto (nunca el del lenguaje). */
function aleatorioPorDefecto(): number {
  const bytes = new Uint8Array(1);
  crypto.getRandomValues(bytes);
  return bytes[0] / 256;
}

/** La caja sellada, en bytes (para poder mandarla en el buzón). */
function cajaEnBytes(caja: { ephemeralPublicKey: string; box: string }): Uint8Array {
  return new TextEncoder().encode(JSON.stringify(caja));
}

/** Los bytes en base64url: el alfabeto de la URL (`-` y `_`) y sin relleno. */
function aBase64Url(bytes: Uint8Array): string {
  let binario = "";
  for (const byte of bytes) binario += String.fromCharCode(byte);
  return btoa(binario).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Los bytes de un texto en base64url, o `null` si el texto no lo es. */
function deBase64Url(texto: string): Uint8Array | null {
  if (texto.length === 0 || texto.length % 4 === 1) return null;
  if (!/^[A-Za-z0-9_-]+$/.test(texto)) return null;
  const conRelleno = texto.replace(/-/g, "+").replace(/_/g, "/");
  const relleno = (4 - (conRelleno.length % 4)) % 4;
  try {
    const binario = atob(conRelleno + "=".repeat(relleno));
    const bytes = new Uint8Array(binario.length);
    for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i);
    return bytes;
  } catch {
    return null;
  }
}

/** Un texto en base64 estándar (lo que habla el protocolo de popdata). */
function aBase64Estandar(texto: string): string {
  const bytes = new TextEncoder().encode(texto);
  let binario = "";
  for (const byte of bytes) binario += String.fromCharCode(byte);
  return btoa(binario);
}

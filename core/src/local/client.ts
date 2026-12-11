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
  Balance,
  Category,
  Charge,
  Contribution,
  ContributionInput,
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
import { houseBookName, newHouseKey } from "./books.ts";
import {
  chargeOut,
  type ChargeState,
  effectivePeriod,
  foldCharges,
  type HouseCharge,
  looseChargeIdOf,
} from "./charges.ts";
import { contributionOut, type ContributionState, foldContributions } from "./contributions.ts";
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
import { versionsDe } from "./eventkey.ts";
import { type Event } from "./events.ts";
import {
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
} from "./devices.ts";
import { createDeviceId, type Person } from "./identity.ts";
import {
  addByPersonCode,
  createInvite,
  joinWithInvite,
  listInvites,
  revokeInvite,
} from "./join.ts";
import { createMailbox, type Mailbox, type MailboxBook, type MailboxBooks } from "./mailbox.ts";
import {
  foldNameCorrections,
  nameCorrectionOut,
  type NameCorrectionState,
} from "./name-corrections.ts";
import {
  foldPaymentPlans,
  type HousePaymentPlan,
  paymentPlanOut,
  type PaymentPlanState,
  paymentPlanVigente,
} from "./payment-plans.ts";
import { foldPayments, type HousePayment, paymentOut, type PaymentState } from "./payments.ts";
import { type PopdataClient } from "./popdata.ts";
import { foldPurchases, purchaseOut, type PurchaseState } from "./purchases.ts";
import { houseQuota } from "./quota.ts";
import { foldRefunds, refundOut, type RefundState } from "./refunds.ts";
import { foldReserves, reserveOut, type ReserveState } from "./reserves.ts";
import { type Store } from "./store.ts";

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
  /**
   * Descarta un grupo de posibles duplicados (los cambios **no** son
   * repetidos).
   *
   * Se guarda **solo en este dispositivo** (como los rechazados que ya has
   * visto): nadie más se entera.
   */
  dismissDuplicate(ids: string[]): Promise<void>;
  /**
   * Cambia el **nombre de la persona** (el de su cuenta) y lo **firma en
   * todas sus casas**.
   *
   * El nombre es de la persona: lo firma ella en cada casa (con un
   * `member_profile`), así que en todas sus casas sale el nombre nuevo.
   */
  setName(name: string): Promise<void>;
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
 * buzón, L2.4). `now` es el reloj (`() => Date.now()`) y `random` es el
 * generador de números aleatorios (`() => number`, entre 0 y 1): se usa para
 * los **ids** de los gastos (para que dos dispositivos noasen el mismo).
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
  /** El reloj: `() => Date.now()`. */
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
   * El **nombre de la persona** en su cuenta (si el dispositivo lo sabe).
   *
   * Es el nombre que la persona **firma en cada casa** (con un
   * `member_profile`): sin él, el cliente no firma ningún nombre (no hay
   * nombre que firmar).
   */
  accountName?: string;
}): LocalClient {
  const store = options.store;
  const reloj = options.now ?? (() => Date.now());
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
    return await buzonPromesa;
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
      books: libros,
      now: reloj,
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
    return {
      personId: identidad.personId,
      signingKey: firma,
      signingPublicKey: identidad.signingPublicKey,
      // La clave de cifrado de la persona está cifrada con la contraseña en el
      // almacén (L2.5): aquí no se puede abrir y no hace falta (nada de lo que
      // hace el cliente la usa).
      encryptionKey: new Uint8Array(0),
      encryptionPublicKey: identidad.encryptionPublicKey,
    };
  }

  /** La persona de este dispositivo, o un error si el dispositivo no tiene cuenta. */
  async function exigePersona(): Promise<Person> {
    const persona = await personaDelDispositivo();
    if (persona === null) throw errorDe("unauthorized");
    return persona;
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
      ...await estadoDe(houseId, libro, reloj(), store),
    };
    // La persona firma su nombre en la casa si allí no es el de su cuenta: así
    // su nombre llega a todos (y solo a las casas donde ella es miembro).
    await firmaElNombre(casa);
    return casa;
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
    // No es miembro de esta casa: aquí no firma su nombre.
    const yo = casa.estado.members[casa.persona.personId];
    if (yo === undefined) return;
    // Ya está firmado con ese nombre: no hay nada que hacer (y si lo
    // firmara otra vez, sería un `noop`).
    if (yo.name === nombre) return;
    await escribe(casa, reloj(), [{ kind: "member_profile", data: { name: nombre } }]);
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
    const nuevos = eventos.map((evento) => casa.libro.append(evento.kind, evento.data, at));
    await compruebaGuardaYManda(casa, nuevos);
  }

  /**
   * Mira si el reductor ha rechazado los eventos nuevos y, si no, guarda el
   * libro en el almacén y lo manda a los miembros.
   */
  async function compruebaGuardaYManda(casa: Casa, nuevos: Event[]): Promise<void> {
    const plegado = await estadoDe(casa.houseId, casa.libro, reloj(), store);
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
    const ahora = reloj();
    await store.saveDeviceState(casa.libro.name, {
      personId: casa.persona.personId,
      deviceId: await deviceIdDe(),
      name: nombreDispositivo,
      versions: { ...versiones },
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
    await escribe(casa, reloj(), [{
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
      }, reloj());
      // Y la persona firma su nombre en la casa, **justo después** de crearla
      // (en el mismo envío): así el nombre llega a todos sin que nadie tenga
      // que hacer nada.
      if (nombreDeLaCuenta !== null && nombreValido(nombreDeLaCuenta)) {
        libro.append("member_profile", { name: nombreDeLaCuenta }, reloj());
      }
      await store.saveEvents(nombre, libro.all());
      casasConocidas.add(houseId);
      const casa: Casa = {
        houseId,
        libro,
        persona,
        ...await estadoDe(houseId, libro, reloj(), store),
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
      await escribe(casa, reloj(), eventos);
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
          now: reloj,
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
        ...await estadoDe(houseId, libro, reloj(), store),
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
        joinedAt: new Date(reloj()).toISOString(),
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
      const hoy = diaDeLaCasa(reloj());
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
          now: reloj,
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
      const at = reloj();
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
      const at = reloj();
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
      const at = reloj();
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
      await escribe(casa, reloj(), [{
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
      await escribe(casa, reloj(), [{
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
      return paymentPlanOut(plan, casa.estado, loPuestoDe(casa, plan), diaDeLaCasa(reloj()));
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
        periodOf(new Date(reloj())),
        reloj(),
      );
      const linea = cuota.people.find((persona) => persona.userId === userId);
      const totalCents = linea?.dueCents ?? 0;
      if (totalCents <= 0) throw errorDe("nothing_due");
      // Los plazos tienen que sumar lo que la persona tiene que poner.
      if (installmentsTotal(installments) !== totalCents) {
        throw errorDe("installments_total", undefined, totalCents);
      }
      const planId = uuidDe(aleatorio);
      await escribe(casa, reloj(), [{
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
      return paymentPlanOut(plan, casa.estado, loPuestoDe(casa, plan), diaDeLaCasa(reloj()));
    },
    cancelPaymentPlan: async (houseId, userId) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeAdmin(casa);
      // Sin plan vigente no se puede cancelar nada.
      const plan = planVigenteDe(casa, userId);
      if (plan === null) throw errorDe("payment_plan_not_found");
      await escribe(casa, reloj(), [{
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
      await escribe(casa, reloj(), [{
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
      await escribe(casa, reloj(), [{ kind: "expense_created", data }]);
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
      await escribe(casa, reloj(), eventos);
      const actualizado = casa.gastos.expenses[expenseId];
      if (actualizado === undefined) throw errorDe("expense_not_found");
      return expenseOut(actualizado, casa.estado, casa.correcciones);
    },
    remove: async (houseId, expenseId) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeEditor(casa);
      if (casa.gastos.expenses[expenseId] === undefined) throw errorDe("expense_not_found");
      await escribe(casa, reloj(), [{ kind: "expense_deleted", data: { expenseId } }]);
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
      await escribe(casa, reloj(), [{ kind: "allocations_updated", data }]);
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
          now: reloj,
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
          now: reloj,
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
          now: reloj,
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
      await escribe(casa, reloj(), [{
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
      await escribe(casa, reloj(), [{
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
      await escribe(casa, reloj(), [{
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
      await escribe(casa, reloj(), [{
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
      const data: Record<string, unknown> = {
        contributionId,
        // Quién aporta: la que viene en el input o, si no viene, quien registra.
        userId: input.userId ?? persona.personId,
        amountCents: input.amountCents,
      };
      if (input.note !== undefined) data.note = input.note;
      await escribe(casa, reloj(), [{ kind: "contribution_created", data }]);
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
      await escribe(casa, reloj(), [{ kind: "contribution_updated", data }]);
      const aportacion = casa.aportaciones.contributions[contributionId];
      if (aportacion === undefined) throw errorDe("contribution_not_found");
      return contributionOut(aportacion, casa.estado);
    },
    remove: async (houseId, contributionId) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      await escribe(casa, reloj(), [{
        kind: "contribution_deleted",
        data: { contributionId },
      }]);
    },
    confirm: async (houseId, contributionId) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      await escribe(casa, reloj(), [{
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
      await escribe(casa, reloj(), [{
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
        payers: input.payers.map((pagador) => ({
          userId: pagador.userId,
          amountCents: pagador.amountCents,
        })),
      };
      if (input.note !== undefined) data.note = input.note;
      await escribe(casa, reloj(), [{ kind: "payment_created", data }]);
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
      await escribe(casa, reloj(), [{ kind: "payment_deleted", data: { paymentId } }]);
    },
    confirm: async (houseId, paymentId) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      await escribe(casa, reloj(), [{ kind: "payment_confirmed", data: { paymentId } }]);
      const pago = casa.pagos.payments[paymentId];
      if (pago === undefined) throw errorDe("payment_not_found");
      return paymentOut(pago, casa.estado, casa.cargos);
    },
    reject: async (houseId, paymentId) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      await escribe(casa, reloj(), [{ kind: "payment_rejected", data: { paymentId } }]);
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
      const periodo = input.period ?? periodOf(new Date(reloj()));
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
      await escribe(casa, reloj(), [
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
      const mes = period ?? periodOf(new Date(reloj()));
      // Un mes que no vale es un mes que no hay (como en el servidor).
      if (parsePeriod(mes) === null) throw errorDe("not_found");
      // Los cargos del mes pedido: se pliegan con el reloj de ese mes (así el
      // mes pedido tiene sus cargos, aunque todavía no haya llegado).
      return houseQuota(casa.estado, cargosDelMes(casa, mes), casa.saldos, mes, reloj());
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
      await escribe(casa, reloj(), [{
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
      await escribe(casa, reloj(), [{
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
      await escribe(casa, reloj(), [{ kind: "refund_created", data }]);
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
      await escribe(casa, reloj(), [{ kind: "reserve_created", data }]);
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
      await escribe(casa, reloj(), [{ kind: "reserve_updated", data }]);
      const reserva = casa.reservas.reserves[reserveId];
      if (reserva === undefined) throw errorDe("reserve_not_found");
      return reserveOut(reserva, casa.estado);
    },
    remove: async (houseId, reserveId) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      exigeTesorero(casa);
      await escribe(casa, reloj(), [{ kind: "reserve_deleted", data: { reserveId } }]);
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
      await escribe(casa, reloj(), [{ kind: "reserve_deposit", data }]);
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
      await escribe(casa, reloj(), [{ kind: "reserve_emergency", data }]);
      const reserva = casa.reservas.reserves[reserveId];
      if (reserva === undefined) throw errorDe("reserve_not_found");
      return reserveOut(reserva, casa.estado);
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
        now: reloj(),
      });
    },
    similar: async (houseId, draft) => {
      const persona = await exigePersona();
      const casa = await casaDe(houseId, persona);
      exigeMiembro(casa);
      const forma = formaDeBorrador(draft, reloj());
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
        const activos = activeDevices(conocidos, Object.keys(casa.estado.members), reloj());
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

  /** Descarta un grupo de posibles duplicados (solo en este dispositivo). */
  const dismissDuplicate = async (ids: string[]): Promise<void> => {
    await store.saveDismissed(ids);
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
    dismissDuplicate,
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
   * Los ingresos **descifrados** de cada persona (`personId` → ingresos).
   *
   * Los necesita el reparto por ingresos: **nadie** los ve (ni los admins).
   */
  ingresos: Record<string, MemberIncome>;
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
): Promise<Omit<Casa, "houseId" | "libro" | "persona">> {
  const crudo = foldHouse(libro);
  const rechazosCasa = libro.rejected.slice();
  const estado = applyDueDemotions(crudo, ahora);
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
    ingresos,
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

// Las formas de las respuestas de la API, copiadas campo por campo de las
// funciones del servidor (`meOut` y las de `recovery/routes.ts`): el núcleo no
// inventa formas, las traduce tal cual.

// La cuenta propia tal y como sale del servidor (`meOut` en `auth/routes.ts`).
export interface Me {
  id: string;
  username: string;
  name: string;
  age: number;
  works: boolean;
  /** Los ingresos mensuales en céntimos; null si no trabaja. */
  monthlyIncomeCents: number | null;
  createdAt: string;
  trustedContact: TrustedContact | null;
  /** Si hay un archivo de recuperación vigente (nunca el código ni su hash). */
  hasRecoveryKit: boolean;
  /** Cuándo se descargó ese archivo, o null si no hay ninguno. */
  recoveryKitCreatedAt: string | null;
  /** Si tiene el Telegram enlazado (para poder avisarle). */
  telegramLinked: boolean;
}

// El contacto de confianza tal y como se ve (`trustedContactOut`): sin ingresos.
export interface TrustedContact {
  id: string;
  username: string;
  name: string;
}

// Una persona de la casa (`personSummarySchema` en `recovery/routes.ts`).
export interface Housemate {
  id: string;
  username: string;
  name: string;
}

// El enlace de restablecimiento que se le da al contacto de confianza
// (`passwordResetLinkSchema`): la URL puede no estar configurada en el servidor.
export interface ResetLink {
  url: string | null;
  token: string;
  expiresAt: string;
}

// Si el enlace de restablecimiento vale (`passwordResetStatusSchema`): cuando
// vale, el servidor dice de qué cuenta es y hasta cuándo.
export type ResetCheck =
  | { valid: true; username: string; expiresAt: string }
  | { valid: false };

// El rol de alguien en una casa (`roleSchema` del servidor).
export type Role = "admin" | "editor" | "member";

// Cómo se reparte una casa: por ingresos o por porcentajes (`updateSchema` de las
// casas y `houseOutSchema`). El valor "equal" del servidor se llama aquí "shares":
// los porcentajes de la casa, que mientras nadie los cambie son a partes iguales.
export type SplitMode = "income" | "shares";

// Una casa tal y como sale del servidor (`houseOut` en `houses/routes.ts`):
// lo de la casa y lo que de ella ve quien pregunta.
export interface House {
  id: string;
  name: string;
  fixedSplit: SplitMode;
  variableSplit: SplitMode;
  createdAt: string;
  /** Cuántas personas hay en la casa. */
  memberCount: number;
  /** El rol de quien pregunta en esta casa. */
  myRole: Role;
  /** Si quien pregunta es el tesorero de la casa. */
  isTreasurer: boolean;
}

// El porcentaje de una persona en el reparto por porcentajes de la casa.
export interface HouseShare {
  userId: string;
  /** Su porcentaje: un entero entre 0 y 100. */
  percent: number;
}

// La baja de admin que está programada, si la hay (`pendingDemotion` del
// servidor): a qué rol baja y desde cuándo.
export interface PendingDemotion {
  to: "editor" | "member" | "removed";
  effectiveAt: string;
}

// Un miembro de una casa tal y como lo ve quien pregunta (`memberOut` en
// `houses/members.ts`).
export interface Member {
  userId: string;
  name: string;
  username: string;
  role: Role;
  isTreasurer: boolean;
  /** Si participa en el reparto de la casa. */
  participates: boolean;
  joinedAt: string;
  /** La baja de admin programada, si la hay. */
  pendingDemotion: PendingDemotion | null;
  /** Quién pidió esa baja: si la pidió la propia persona, solo ella la cancela. */
  demotionRequestedBy: { userId: string; username: string; name: string } | null;
  /** Qué quiere hacer con lo que le sobra: compensarlo o que se lo devuelvan. */
  surplus: "carry" | "refund";
  /** Si trabaja: solo lo ven los admins de la casa y la propia persona. */
  works?: boolean;
  /** Sus ingresos mensuales en céntimos; solo los ven los admins y ella misma. */
  monthlyIncomeCents?: number | null;
}

// Los ingresos de una persona: si trabaja y cuánto gana al mes.
// En la casa viajan **cifrados** (con la clave de la casa) y el `LocalClient`
// no los devuelve nunca de nadie más que de quien pregunta.
export interface MemberIncome {
  /** Si trabaja. */
  works: boolean;
  /** Sus ingresos mensuales en céntimos; null si no trabaja. */
  monthlyIncomeCents: number | null;
}

// La categoría de un gasto (`Category` del servidor): fijo, variable o asignado.
export type Category = "fixed" | "variable" | "assigned";

// Cada cuánto se repite un gasto (`Frequency` del servidor).
export type Frequency =
  | "monthly"
  | "bimonthly"
  | "quarterly"
  | "semiannual"
  | "yearly"
  | "once";

// Una parte del reparto de un gasto (`allocationOut` del servidor): quién es,
// con qué peso y qué porcentaje le toca (el porcentaje es solo para mostrar).
export interface Allocation {
  userId: string;
  username: string;
  name: string;
  weight: number;
  percent: number;
}

// Un gasto de la casa tal y como sale del servidor (`expenseOut`): el concepto
// que se gasta, con su reparto, sus responsables y su margen.
export interface Expense {
  id: string;
  category: Category;
  name: string;
  amountCents: number;
  frequency: Frequency;
  startPeriod: string;
  active: boolean;
  createdAt: string;
  /** El reparto: solo lo llevan los gastos `assigned`. */
  allocations: Allocation[];
  /** Quién responde de este gasto: "all" o "chosen". */
  responsibleMode: "all" | "chosen";
  /** Los responsables, con su estado. En modo "all" son los que participan. */
  responsibles: {
    userId: string;
    username: string;
    name: string;
    status: "pending" | "accepted" | "rejected";
  }[];
  /** El margen orientativo de un variable: null si no lo tiene. */
  estimateMinCents: number | null;
  /** El margen orientativo de un variable: null si no lo tiene. */
  estimateMaxCents: number | null;
  /** Las temporadas de precios del gasto (solo las tienen los `variable`). */
  seasons: ExpenseSeason[];
  /** La corrección de nombre pendiente de este gasto (o de este cargo). */
  pendingNameCorrection: { id: string; newName: string } | null;
  /**
   * Lo real por cargo, según el último pago confirmado de este gasto, cuando se
   * diferencia en más de un 5 % de lo previsto. null si no hay nada que
   * sugerir.
   */
  suggestedAmountCents: number | null;
}

// Cómo se reparte un gasto: por ingresos o por porcentajes.
// Los gastos "assigned" llevan su propio reparto (sus pesos), así que su
// `split` no se usa: sale siempre "shares".
export type ExpenseSplit = "income" | "shares";

// Una temporada de precios de un gasto variable: unos meses con su propio
// previsto y su propio margen (`ExpenseSeasonOut` del servidor).
export interface ExpenseSeason {
  /** El mes en que empieza la temporada (1-12). */
  fromMonth: number;
  /** El mes en que acaba la temporada (1-12); si es menor que `fromMonth`, pasa por enero. */
  toMonth: number;
  /** El previsto de la temporada, en céntimos. */
  amountCents: number;
  /** El margen orientativo de la temporada: null si no lo tiene. */
  estimateMinCents: number | null;
  /** El margen orientativo de la temporada: null si no lo tiene. */
  estimateMaxCents: number | null;
}

// La parte de un cargo: quién es, con qué peso y cuántos céntimos le tocan
// (`shares` de `chargeOutSchema` en el servidor).
export interface ChargeShare {
  userId: string;
  username: string;
  name: string;
  weight: number;
  amountCents: number;
}

// Un cargo de la casa tal y como sale del servidor (`ChargeOut` en
// `charges/routes.ts`): lo que se debe en un mes y qué parte le toca a cada uno.
export interface Charge {
  id: string;
  /** El gasto del que sale; null si es un cargo suelto. */
  expenseId: string | null;
  period: string;
  name: string;
  category: Category;
  amountCents: number;
  createdAt: string;
  /** Las partes: solo las tienen las que pagan algo de este cargo. */
  shares: ChargeShare[];
  /** El pago que lo cubre, o null si no lo cubre ninguno. */
  paymentId: string | null;
  /** El estado de ese pago ("pending" o "confirmed"), o null si no lo cubre ninguno. */
  paymentStatus: "pending" | "confirmed" | null;
  /** El estado del cargo: previsto, pagado o saltado. */
  status: "planned" | "paid" | "skipped";
  /** Lo que se preveía antes de pagar, o null si el cargo está previsto. */
  plannedAmountCents: number | null;
  /** El mes al que está aplazado el cargo ('YYYY-MM'), o null si no lo está. */
  postponedTo: string | null;
  /** La corrección de nombre pendiente de este cargo. */
  pendingNameCorrection: { id: string; newName: string } | null;
}

// Los datos con los que se crea un cargo suelto (`createSchema` del servidor).
export interface ChargeInput {
  name: string;
  category: Category;
  amountCents: number;
  period: string;
  /** El reparto: solo lo llevan los cargos `assigned` y lo necesitan. */
  allocations?: { userId: string; weight: number }[];
}

// Lo que devuelve generar los cargos (`generateChargesSchema` del servidor): lo
// creado y lo que se ha saltado.
export interface GenerateResult {
  created: number;
  skipped: { expenseId: string; period: string; reason: "no_participants" | "zero_weights" }[];
}

// El estado de una aportación o de un pago: pendiente, confirmado o rechazado
// (`PaymentStatus` del servidor, el enum de Prisma).
export type PaymentStatus = "pending" | "confirmed" | "rejected";

// Una aportación al bote tal y como sale del servidor (`ContributionOut` en
// `contributions/routes.ts`): lo que pone cada persona, y si el tesorero ya
// lo ha decidido.
export interface Contribution {
  id: string;
  /** Quién aporta: el `userId` es el de quien aporta, no el de quien la registró. */
  userId: string;
  username: string;
  name: string;
  amountCents: number;
  note: string | null;
  status: PaymentStatus;
  /** Quién la registró. */
  createdById: string;
  createdAt: string;
  /** Quién la decidió (el tesorero), o null si nadie la ha decidido. */
  decidedById: string | null;
  decidedAt: string | null;
}

// Los datos con los que se registra una aportación (`createSchema` del servidor).
export interface ContributionInput {
  amountCents: number;
  note?: string;
  /** De quién es la aportación; si no viene, es de quien la registra. */
  userId?: string;
  /** Quién puso el dinero de verdad: una persona o un contacto tuyo. */
  paidBy?: PaidBy;
}

// Quién pone qué en un pago: una persona de la casa, o el bote (`userId: null`).
export interface Payer {
  /** `null` es **el bote** (el dinero recogido de todos). */
  userId: string | null;
  amountCents: number;
  /** Quién puso el dinero de verdad: una persona o un contacto suyo. */
  paidBy?: PaidBy;
}

// Un pago de gastos tal y como sale del servidor (`ExpensePaymentOut` en
// `payments/routes.ts`): lo que se pagó de verdad, por quién y para qué cargos.
export interface ExpensePayment {
  id: string;
  /** El gasto al que pertenece el pago; null si es una compra o un cargo suelto. */
  expenseId: string | null;
  /** Si el pago es el de una compra. */
  isPurchase: boolean;
  /** El día que se pagó: "YYYY-MM-DD". */
  paidAt: string;
  note: string | null;
  status: PaymentStatus;
  /** Lo que se pagó de verdad: la suma de los pagadores. */
  amountCents: number;
  /** Lo que estaba previsto: la suma de los cargos que cubre. */
  plannedCents: number;
  /** La diferencia entre lo pagado y lo previsto (va con signo). */
  differenceCents: number;
  /** Los pagadores: el bote va primero y los demás por nombre de usuario. */
  payers: {
    userId: string | null;
    username: string | null;
    name: string | null;
    amountCents: number;
  }[];
  /** Los cargos que cubre este pago. */
  charges: { id: string; period: string; name: string; amountCents: number }[];
  createdById: string;
  createdAt: string;
  decidedById: string | null;
  decidedAt: string | null;
}

// Los datos con los que se registra un pago de gastos (`createSchema` del
// servidor).
export interface ExpensePaymentInput {
  /** Los cargos que cubre el pago; todos del mismo gasto (o uno suelto). */
  chargeIds: string[];
  /** Quién pone qué. Un `userId: null` es el bote. */
  payers: Payer[];
  /** El día que se pagó: "YYYY-MM-DD". */
  paidAt: string;
  note?: string;
  /**
   * La reserva de la que sale el dinero del pago. **Solo** si el pago paga desde
   * el bote (un pagador con `userId: null`).
   */
  reserveId?: string;
}

// Una compra tal y como sale del servidor (`purchaseOutSchema` en
// `purchases/routes.ts`): el cargo suelto que se crea y el pago que lo cubre.
export interface Purchase {
  charge: Charge;
  payment: ExpensePayment;
}

// Los datos con los que se registra una compra (`purchaseSchema` del servidor).
export interface PurchaseInput {
  name: string;
  category: Category;
  amountCents: number;
  /** El mes de la compra; si no viene, es el mes en curso. */
  period?: string;
  /** El reparto: solo lo llevan las compras `assigned` y lo necesitan. */
  allocations?: { userId: string; weight: number }[];
  /** El día que se pagó: "YYYY-MM-DD". */
  paidAt: string;
  note?: string;
  /** Quién pone qué. Si no viene, paga quien registra la compra, entero. */
  payers?: Payer[];
}

// El estado de una deuda: pendiente de que la acepte, abierta, saldada o
// rechazada (`DebtStatus` del servidor, el enum de Prisma).
export type DebtStatus = "pending_acceptance" | "open" | "settled" | "rejected";

// El estado de una devolución: pendiente de que la confirme, confirmada o
// rechazada (`RepaymentStatus` del servidor, el enum de Prisma).
export type RepaymentStatus = "pending" | "confirmed" | "rejected";

// La otra parte de una deuda: una persona o un contacto (`Party` del servidor).
export interface Party {
  kind: "user" | "contact";
  id: string;
  name: string;
  /** El nombre de usuario de la persona; null si es un contacto. */
  username: string | null;
}

// Un contacto de la cuenta personal: gente sin cuenta que solo existe para
// quien lo crea (`ContactOut` del servidor).
export interface Contact {
  id: string;
  name: string;
  createdAt: string;
}

// Una devolución de una deuda (`repayments` de `debtOutSchema` del servidor).
export interface Repayment {
  id: string;
  amountCents: number;
  /** El día que se devolvió: "YYYY-MM-DD". */
  paidAt: string;
  note: string | null;
  status: RepaymentStatus;
  createdById: string;
}

// Una deuda de la cuenta personal (`DebtOut` del servidor): lo que se debe,
// con quién y lo que ya se ha devuelto.
export interface Debt {
  id: string;
  /** Desde quien pregunta: si debe el dinero o si se lo deben. */
  direction: "i_owe" | "owes_me";
  /** La otra parte de la deuda, nunca quien pregunta. */
  counterparty: Party;
  amountCents: number;
  /** Lo ya devuelto: solo cuentan las devoluciones confirmadas. */
  repaidCents: number;
  /** Lo que queda por pagar: amountCents − repaidCents. */
  remainingCents: number;
  note: string | null;
  status: DebtStatus;
  createdById: string;
  createdAt: string;
  decidedAt: string | null;
  /** La casa de la que viene la deuda, si viene de alguna; null si es suelta. */
  origin: { kind: "contribution" | "expense_payment"; houseId: string; houseName: string } | null;
  /** Las devoluciones, de más antigua a más reciente. */
  repayments: Repayment[];
}

// Los datos con los que se crea una deuda (`createSchema` del servidor).
// Es una unión: exactamente uno de `userId` o `contactId`, nunca los dos.
export type DebtInput =
  | {
    direction: "i_owe" | "owes_me";
    /** La otra parte es una persona. */
    userId: string;
    contactId?: never;
    amountCents: number;
    note?: string;
  }
  | {
    direction: "i_owe" | "owes_me";
    /** La otra parte es un contacto. */
    contactId: string;
    userId?: never;
    amountCents: number;
    note?: string;
  };

// Quién pagó por ti: una persona o un contacto tuyo. Exactamente uno de los
// dos (`paidBySchema` del servidor).
export type PaidBy = { userId: string } | { contactId: string };

// Una fila del desglose por contraparte del resumen de la cuenta
// (`people` de `accountOutSchema` del servidor).
export interface AccountParty {
  party: Party;
  /** Lo que te debe esa contraparte. */
  owesMeCents: number;
  /** Lo que le debes a esa contraparte. */
  iOweCents: number;
  /** owesMeCents − iOweCents. */
  netCents: number;
}

// El resumen de la cuenta personal (`AccountOut` del servidor).
export interface Account {
  /** Lo que te deben en total. */
  owedToMeCents: number;
  /** Lo que debes en total. */
  iOweCents: number;
  /** owedToMeCents − iOweCents. */
  netCents: number;
  /** El desglose por contraparte, ordenado por nombre. */
  people: AccountParty[];
}

// El estado de una parte de cargo: cubierta entera, a medias o sin cubrir
// (`ShareStatus` del servidor, en `src/domain/balance.ts`).
export type ShareStatus = "paid" | "partial" | "pending";

// Una línea de saldo de una persona de la casa (`PersonLine` del servidor):
// las seis cifras del saldo.
export interface PersonLine {
  userId: string;
  username: string;
  name: string;
  /** Si esa persona es miembro de la casa ahora mismo. */
  isMember: boolean;
  /** Lo que se le ha cargado: sus partes de los cargos **pagados**. */
  chargedCents: number;
  /** Sus aportaciones **confirmadas**. */
  contributedCents: number;
  /** Lo que ha pagado **de su bolsillo** en pagos **confirmados**. */
  paidOutOfPocketCents: number;
  /** Lo que la casa le ha **devuelto** del bote. */
  refundedCents: number;
  /** Sus aportaciones y pagos **pendientes** de confirmar. */
  pendingCents: number;
  /** Positivo = debe; negativo = está a favor. */
  balanceCents: number;
}

// El saldo de toda la casa y la caja del bote (`BalanceOut` del servidor).
export interface Balance {
  /** Lo que hay en el bote. Puede ser negativo. */
  potCents: number;
  /** Lo que hay **apartado** en las reservas del bote. */
  potReservedCents: number;
  /** Lo que queda **libre** en el bote: `potCents − potReservedCents`. */
  potFreeCents: number;
  /** Una línea por persona, ordenadas por nombre de usuario. */
  people: PersonLine[];
}

// Una parte de cargo de una persona: lo que le toca y lo que lleva cubierto
// (`ShareOut` del servidor).
export interface ShareOut {
  chargeId: string;
  period: string;
  name: string;
  amountCents: number;
  /** Lo que lleva cubierto de esa parte. */
  coveredCents: number;
  status: ShareStatus;
}

// Un pago de la casa en el que una persona puso de su bolsillo (`PaymentOut`
// del servidor). **No** es el `ExpensePayment` del núcleo: el del servidor aquí
// no lleva ni `note` ni `isPurchase` ni los importes previsto y diferencia.
export interface PersonPayment {
  paymentId: string;
  /** El gasto al que pertenece el pago; null si es una compra o un cargo suelto. */
  expenseId: string | null;
  /** El nombre del gasto que paga (si el pago cubre varios cargos, el del más antiguo). */
  name: string;
  /** El día que se pagó: "YYYY-MM-DD". */
  paidAt: string;
  /** Lo que puso **esta** persona (no el total del pago). */
  amountCents: number;
  status: PaymentStatus;
}

// El detalle del saldo de una persona (`PersonBalanceOut` del servidor): su
// línea de saldo y, en el mismo nivel, sus tres listas.
export interface PersonBalance extends PersonLine {
  /** Sus partes de cargo, de la más nueva a la más antigua. */
  shares: ShareOut[];
  /** Sus aportaciones, de la más nueva a la más antigua. */
  contributions: Contribution[];
  /** Los pagos en los que puso de su bolsillo, del más reciente al más antiguo. */
  payments: PersonPayment[];
}

// Un cargo en el estado de un gasto: lo previsto y el pago que lo cubre (con
// su estado: pendiente o confirmado). Sin pago, `paymentId` y `paymentStatus`
// son null (`ChargeStatusOut` del servidor).
export interface ChargeStatusOut {
  chargeId: string;
  period: string;
  amountCents: number;
  paymentId: string | null;
  paymentStatus: "pending" | "confirmed" | null;
}

// El estado de un gasto: sus cargos, lo previsto (lo que suman) y lo real (lo
// pagado y lo que queda por comprar). El grupo de los cargos sueltos (una
// compra puntual) no viene de ningún gasto: su `expenseId` es null
// (`ExpenseStatusOut` del servidor).
export interface ExpenseStatusOut {
  /** El gasto al que pertenece el grupo; null si es el de los cargos sueltos. */
  expenseId: string | null;
  name: string;
  category: Category;
  charges: ChargeStatusOut[];
  /** Lo previsto: lo que suman los cargos que se ven. */
  plannedCents: number;
  /** Lo real: los pagos confirmados de ese gasto. */
  paidCents: number;
  /** Lo que queda por comprar: los cargos sin cubrir. */
  pendingChargesCents: number;
}

// El resumen de un mes (`MonthOut` del servidor): lo que se ha cargado, lo que
// se ha aportado, lo que se ha pagado y lo que falta.
export interface Month {
  period: string;
  /** Lo cargado: los cargos del mes. */
  chargedCents: number;
  /** Lo aportado: las aportaciones confirmadas **creadas** ese mes. */
  contributedCents: number;
  /** Lo pagado: los pagos confirmados de ese mes. */
  paidCents: number;
  /** Lo que falta: los cargos del mes sin cubrir. */
  unpaidChargesCents: number;
  /** A quién hay que devolverle dinero al acabar el mes. */
  refundsDue: { userId: string; creditCents: number }[];
}

// Qué quiere hacer una persona con lo que le sobra: que se lo compensen el
// mes siguiente (`carry`) o que se lo devuelvan del bote (`refund`).
export type SurplusMode = "carry" | "refund";

// Una corrección del nombre de lo pagado (`NameCorrectionOut` del servidor).
export interface NameCorrection {
  id: string;
  /** "expense" si corrige un gasto, "charge" si corrige un cargo. */
  target: "expense" | "charge";
  /** El gasto que se corrige; null si lo que se corrige es un cargo. */
  expenseId: string | null;
  /** El cargo que se corrige; null si lo que se corrige es un gasto. */
  chargeId: string | null;
  /** El nombre que tenía antes. */
  oldName: string;
  /** El nombre que se quiere poner. */
  newName: string;
  /** A cuántos cargos pagados afecta (o a cuántos afectó). */
  chargesCount: number;
  status: "pending" | "approved" | "rejected";
  /** Quién pidió la corrección. */
  requestedBy: { userId: string; username: string; name: string };
  /** Quién la decidió; null si sigue pendiente. */
  decidedBy: { userId: string; username: string; name: string } | null;
  createdAt: string;
  decidedAt: string | null;
}

// La cuota de una persona en un mes (`QuotaPersonLine` del servidor).
export interface QuotaPersonLine {
  userId: string;
  username: string;
  name: string;
  /** Sus partes de los cargos previstos del mes. */
  plannedCents: number;
  /** Sus partes de los cargos pagados del mes. */
  paidCents: number;
  /** Lo que tenía a favor al acabar el mes anterior. */
  creditCents: number;
  /** Lo que le queda por poner este mes. */
  dueCents: number;
}

// La cuota de la casa en un mes (`QuotaOut` del servidor).
export interface Quota {
  period: string;
  /** Una línea por persona de la casa, ordenadas por nombre de usuario. */
  people: QuotaPersonLine[];
}

// Una devolución de la casa a un miembro (`RefundOut` del servidor).
export interface Refund {
  id: string;
  /** Quién recibe la devolución. */
  userId: string;
  username: string;
  name: string;
  amountCents: number;
  note: string | null;
  /** Quién la registró. */
  createdById: string;
  createdAt: string;
}

// Un movimiento de una reserva (`ReserveMovementOut` del servidor).
export interface ReserveMovement {
  id: string;
  /** "deposit" (apartar), "use" (pagar con ella) o "emergency" (sacar para otra cosa). */
  kind: "deposit" | "use" | "emergency";
  amountCents: number;
  note: string | null;
  /** Quién hizo el movimiento. */
  createdBy: { userId: string; username: string; name: string };
  createdAt: string;
}

// Una reserva del bote con sus tres cifras y sus movimientos (`ReserveOut` del servidor).
export interface Reserve {
  id: string;
  /** El gasto del que sale la reserva; null si la reserva es libre. */
  expenseId: string | null;
  name: string;
  /** El objetivo: lo que se quiere llegar a apartar. */
  targetCents: number;
  /** Lo que hay apartado ahora mismo. */
  reservedCents: number;
  /** Lo que hay que reponer (lo que se sacó para una emergencia). */
  toReplenishCents: number;
  /** Lo que falta para llegar al objetivo. */
  missingCents: number;
  /** Los movimientos, del más nuevo al más viejo. */
  movements: ReserveMovement[];
}

// Lo que una persona tiene por aceptar en una casa (la forma de
// `responsibilityOutSchema` del servidor): la casa y el gasto entero.
export interface Responsibility {
  houseId: string;
  houseName: string;
  expense: Expense;
}

// El estado de la fila de responsabilidad de una persona en un gasto
// (`ResponsibilityStatus` del servidor, el enum de Prisma).
export type ResponsibilityStatus = "pending" | "accepted" | "rejected";

// Un plazo de un plan de pagos (`PaymentPlanInstallmentOut` del servidor).
export interface PaymentPlanInstallment {
  /** La posición del plazo: 1, 2, 3… (sale del orden de las fechas). */
  position: number;
  /** Lo que hay que poner en este plazo, en céntimos. */
  amountCents: number;
  /** El día hasta el que se puede poner este plazo ("YYYY-MM-DD"). */
  dueOn: string;
  /** Lo que de este plazo ya está cubierto, en céntimos. */
  paidCents: number;
  /** Cómo va el plazo: cubierto, pendiente o atrasado. */
  status: "paid" | "pending" | "late";
}

// Un plan de pagos: lo que alguien tiene que poner, repartido en plazos
// (`PaymentPlanOut` del servidor).
export interface PaymentPlan {
  id: string;
  /** La persona a la que es el plan. */
  userId: string;
  username: string;
  name: string;
  /** Lo que tenía que poner cuando se puso el plan, en céntimos. */
  totalCents: number;
  /** Lo que ha puesto desde que se creó el plan, en céntimos. */
  paidCents: number;
  /** Si el plan sigue vigente ("active") o ya se ha cubierto entero ("completed"). */
  status: "active" | "completed";
  createdAt: string;
  /** Quién lo puso. */
  createdBy: { userId: string; username: string; name: string };
  /** Los plazos, por posición. */
  installments: PaymentPlanInstallment[];
}

// Qué puede pasar en una casa: la lista de `kind` del servidor
// (`HouseEventKind` en `../Server/src/modules/history/events.ts`). Copia la
// lista **entera**: los `kind` que todavía no se apuntan también van.
export type HouseEventKind =
  | "house_created"
  | "house_updated"
  | "member_added"
  | "member_updated"
  | "member_removed"
  | "demotion_scheduled"
  | "demotion_cancelled"
  | "expense_created"
  | "expense_updated"
  | "expense_deleted"
  | "allocations_updated"
  | "charges_generated"
  | "charge_created"
  | "charge_updated"
  | "charge_deleted"
  | "contribution_created"
  | "contribution_confirmed"
  | "contribution_rejected"
  | "contribution_deleted"
  | "payment_created"
  | "payment_confirmed"
  | "payment_rejected"
  | "payment_deleted"
  | "purchase_created"
  | "charge_skipped"
  | "charge_unskipped"
  | "refund_created"
  | "responsibility_accepted"
  | "responsibility_rejected"
  | "reserve_created"
  | "reserve_deposit"
  | "reserve_emergency"
  | "charge_postponed"
  | "charge_unpostponed"
  | "name_correction_requested"
  | "name_correction_approved"
  | "name_correction_rejected"
  // Los `kind` **locales** (los de la maquinaria, que no están en el
  // servidor): los que no tienen texto salen con el texto vacío.
  | "member_joined"
  | "key_rotated"
  | "person_rekeyed"
  | "member_role_changed"
  | "member_treasurer_changed"
  | "member_participation_changed"
  | "house_split_changed"
  | "house_renamed"
  | "invite_revoked"
  | "responsibility_changed"
  // Los `kind` de L5 (lo previsto y lo pagado, el plan de pagos y las temporadas).
  | "payment_plan_created"
  | "payment_plan_cancelled"
  | "income_updated"
  | "house_shares_changed"
  // El `kind` de L5.16: cada persona firma su nombre en cada casa.
  | "member_profile";

// Quién hizo el suceso: null = el servidor (los cargos que se generan solos).
export interface HouseEventActor {
  userId: string;
  username: string;
  name: string;
}

// Un suceso del historial (`HistoryEventOut` del servidor).
export interface HouseEvent {
  id: string;
  kind: HouseEventKind;
  /** Quién lo hizo: null si lo hizo el servidor. */
  actor: HouseEventActor | null;
  /**
   * Los datos del suceso: lo justo para el texto (nombres, importes, periodos).
   *
   * El servidor los manda sin forma fija (`data` es `unknown` en su esquema),
   * así que aquí van **los campos que el servidor escribe de verdad**, todos
   * opcionales: cada `kind` usa solo los suyos.
   */
  data: {
    /** El nombre del gasto, del cargo o de la persona de que habla el suceso. */
    name?: string;
    /** El nombre de usuario de esa persona. */
    username?: string;
    /** Su id. */
    userId?: string;
    /** El importe del suceso, en céntimos. */
    amountCents?: number;
    /** La categoría del gasto. */
    category?: Category;
    /** El mes del suceso ("YYYY-MM"). */
    period?: string;
    /** El rol que tenía o que se le puso a la persona. */
    role?: Role;
    /** Si la persona entra en la casa con una invitación. */
    via?: "invite";
    /** Cuántos se generaron. */
    count?: number;
    /** Si la persona es tesorera. */
    isTreasurer?: boolean;
    /** Si la persona participa en el reparto. */
    participates?: boolean;
    /** A qué rol baja la persona (la baja de admin). */
    demoteTo?: "editor" | "member" | "removed";
    /** El reparto nuevo del gasto. */
    allocations?: { userId: string; weight: number }[];
    /** El gasto al que pertenece el pago; null si es una compra o un cargo suelto. */
    expenseId?: string | null;
    /** El nombre del gasto de una responsabilidad (`responsibility_*`). */
    expenseName?: string;
    /** El nombre de antes de una corrección de nombre (`name_correction_*`). */
    oldName?: string;
    /** El nombre nuevo de una corrección de nombre (`name_correction_*`). */
    newName?: string;
    /** Qué se corrige: un gasto o un cargo (`name_correction_*`). */
    target?: "expense" | "charge";
    /** Los plazos del plan de pagos (el `payment_plan_created`). */
    installments?: number;
    /** Los porcentajes de la casa (el `house_shares_changed`). */
    shares?: { userId: string; percent: number }[];
  };
  /** Cuándo pasó (ISO). */
  createdAt: string;
}

// La página del historial: los sucesos y el `before` de la siguiente
// (`HistoryOut` del servidor).
export interface HistoryPage {
  events: HouseEvent[];
  /** El `before` de la página siguiente; null si no hay más. */
  next: string | null;
}

// Una invitación de una casa, como la ve el admin (`HouseInviteOut` del
// servidor). El código en claro **no** sale aquí: solo en la que se crea.
export interface HouseInvite {
  id: string;
  role: Role;
  expiresAt: string;
  revokedAt: string | null;
  uses: number;
  maxUses: number;
  createdAt: string;
}

// La invitación recién creada (`houseInviteCreatedSchema` del servidor): aquí
// sí sale el código, y solo aquí.
export interface HouseInviteCreated {
  id: string;
  /** El código en claro: 10 caracteres. */
  code: string;
  role: Role;
  expiresAt: string;
  maxUses: number;
}

// El código para enlazar Telegram (`TelegramLinkCodeOut` del servidor).
export interface TelegramLinkCode {
  /** Las 6 cifras del código. */
  code: string;
  /** Cuándo deja de valer (ISO). */
  expiresAt: string;
}

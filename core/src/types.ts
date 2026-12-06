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

// Cómo se reparte una casa: a partes iguales o por ingresos (`updateSchema`
// de las casas y `houseOutSchema`).
export type SplitMode = "equal" | "income";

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
  /** La corrección de nombre pendiente de este gasto (o de este cargo). */
  pendingNameCorrection: { id: string; newName: string } | null;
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
}

// Quién pone qué en un pago: una persona de la casa, o el bote (`userId: null`).
export interface Payer {
  /** `null` es **el bote** (el dinero recogido de todos). */
  userId: string | null;
  amountCents: number;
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
// servidor). Los `reserveId` son de la épica N10: aquí no hay.
export interface ExpensePaymentInput {
  /** Los cargos que cubre el pago; todos del mismo gasto (o uno suelto). */
  chargeIds: string[];
  /** Quién pone qué. Un `userId: null` es el bote. */
  payers: Payer[];
  /** El día que se pagó: "YYYY-MM-DD". */
  paidAt: string;
  note?: string;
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

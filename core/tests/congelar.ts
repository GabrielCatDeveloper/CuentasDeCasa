// Los libros de ejemplo congelados (C1.8): el script que los genera.
//
// Qué son: unos libros de ejemplo (de casa, de cuenta propia y de pareja) con el
// **estado que deben dar**, guardados en el repositorio. Cada versión publicada
// deja los suyos en su carpeta (`core/tests/congelados/v0.1/`; la siguiente versión
// en `v0.2/`). El test `core/tests/local_congelados_test.ts` pliega cada libro de
// cada carpeta y lo compara con su estado esperado: si una versión nueva da otro
// estado, el test falla (se ha roto algo publicado).
//
// Cómo se hace (todo **fijo**, para que al correrlo dos veces los ficheros salgan
// idénticos):
// - El **reloj** es un número fijo: las 10:00 del 15 de enero de 2026.
// - Las **personas** son fijas: sus ids y sus claves están en el código, así que las
//   firmas son siempre las mismas.
// - Los **ids** de los sucesos salen de un contador: son siempre los mismos.
//
// El estado congelado sale del `LocalClient` de verdad (con un `MemoryStore` y sin
// popdata): lo que se congela es exactamente lo que ve la app.
//
// Este módulo también lo usa el test: las personas y las funciones de plegado son
// las mismas, así que el estado que se congela y el que se comprueba coinciden
// **exactamente**. Al congelar otra versión, las personas de esta se quedan (las
// necesitan los libros ya congelados para volver a firmar los sucesos).
import {
  type Balance,
  Book,
  type Charge,
  type Contact,
  type Contribution,
  createLocalClient,
  createMemoryStore,
  type Debt,
  type Event,
  type Expense,
  type ExpensePayment,
  hkdfSha256,
  type House,
  houseBookName,
  meBookName,
  type Member,
  type MemberIncome,
  type MemoryStore,
  type NameCorrection,
  pairBookName,
  type PaymentPlan,
  type Person,
  type Refund,
  type RejectedChange,
  type Reserve,
  signEvent,
} from "../mod.ts";
import { ed25519, x25519 } from "@noble/curves/ed25519.js";
import { xchacha20poly1305 } from "@noble/ciphers/chacha.js";

/** El reloj de los libros congelados: las 10:00 del 15 de enero de 2026. */
const AHORA = new Date("2026-01-15T10:00:00Z").getTime();

/** La versión de los libros que congela este script. */
const VERSION = "v0.1";

/** La carpeta donde se escriben los libros de esta versión. */
const CARPETA = `core/tests/congelados/${VERSION}`;

/** Una persona del ejemplo: su id, sus claves y el aparato que escribe por ella. */
export interface Persona extends Person {
  /** El `deviceId` del aparato que escribe por ella. */
  deviceId: string;
}

/**
 * Las personas del ejemplo, por su `personId`.
 *
 * Sus claves son **fijas** (los bytes salen de una semilla, no del azar): así las
 * firmas de los sucesos son siempre las mismas y el test puede volver a firmarlos
 * (con un campo de más) sin que el estado cambie.
 *
 * Al congelar otra versión, **estas se quedan**: los libros ya congelados las
 * necesitan para volver a firmar sus sucesos.
 */
export const PERSONAS: Record<string, Persona> = {
  "22222222-2222-4222-8222-222222222222": persona(
    "22222222-2222-4222-8222-222222222222",
    "a0000000-0000-4000-8000-000000000001",
    1,
  ),
  "33333333-3333-4333-8333-333333333333": persona(
    "33333333-3333-4333-8333-333333333333",
    "b0000000-0000-4000-8000-000000000001",
    2,
  ),
  "44444444-4444-4444-8444-444444444444": persona(
    "44444444-4444-4444-8444-444444444444",
    "c0000000-0000-4000-8000-000000000001",
    3,
  ),
  "55555555-5555-4555-8555-555555555555": persona(
    "55555555-5555-4555-8555-555555555555",
    "d0000000-0000-4000-8000-000000000001",
    4,
  ),
  "66666666-6666-4666-8666-666666666666": persona(
    "66666666-6666-4666-8666-666666666666",
    "e0000000-0000-4000-8000-000000000001",
    5,
  ),
};

/**
 * Las personas que **perdieron sus claves** y se las hicieron de nuevo.
 *
 * Un libro solo conoce **la última** clave de cada persona: así, un suceso
 * firmado con la clave nueva tiene que volver a firmarse con ella (y no con la
 * vieja, que ya no vale: si no, su firma no valdría y el suceso **no entraría**
 * en el libro).
 */
export const PERSONAS_REKEY: Record<string, Persona> = {
  "55555555-5555-4555-8555-555555555555": persona(
    "55555555-5555-4555-8555-555555555555",
    "d0000000-0000-4000-8000-000000000001",
    104,
  ),
};

/** La persona de este dispositivo: la dueña del libro propio y del libro de casa. */
const ANA = PERSONAS["22222222-2222-4222-8222-222222222222"];

/** La otra parte del libro de pareja. */
const BEA = PERSONAS["33333333-3333-4333-8333-333333333333"];

/** La casa del ejemplo: su id (fijo) y el nombre de su libro. */
const CASA_ID = "11111111-1111-4111-8111-111111111111";

/** El tipo de libro de ejemplo, según el prefijo de su nombre. */
export type TipoDeLibro = "casa" | "me" | "pair";

/** El estado esperado de la casa: lo que da el cliente. */
interface EstadoCasa {
  /** La casa (lo que da `casaDeSalida`). */
  house: House;
  /** Los miembros de la casa. */
  members: Member[];
  /** El catálogo de gastos. */
  expenses: Expense[];
  /** Los cargos del mes. */
  charges: Charge[];
  /** Las aportaciones al bote. */
  contributions: Contribution[];
  /** Los pagos de gastos. */
  payments: ExpensePayment[];
  /** El saldo de la casa. */
  balances: Balance;
  /** Los planes de pagos de la casa. */
  paymentPlans: PaymentPlan[];
  /** Las correcciones de nombre de lo pagado. */
  nameCorrections: NameCorrection[];
  /** Las devoluciones del bote. */
  refunds: Refund[];
  /** Las reservas del bote. */
  reserves: Reserve[];
}

/** El estado esperado del libro propio: lo que da el cliente. */
interface EstadoPropio {
  /** Los contactos de la cuenta personal. */
  contacts: Contact[];
  /** Las deudas de la cuenta personal. */
  debts: Debt[];
}

/** El estado esperado del libro de pareja: lo que da el cliente. */
interface EstadoPareja {
  /** Las deudas con la otra parte. */
  debts: Debt[];
}

/** Un libro de ejemplo plegado, con lo que hace falta para comprobarlo. */
export interface Plegado {
  /** El estado (el que se compara con el esperado). */
  estado: unknown;
  /** Cuántos eventos del libro son de una versión más nueva. */
  newerEvents: number;
  /** Los cambios propios que no han contado (los que ve la persona). */
  sinContar: RejectedChange[];
  /** El libro montado (para ver qué sucesos han entrado y para el historial). */
  libro: Book;
}

/**
 * Una persona con claves **fijas**: los bytes de la clave salen de la semilla (y
 * no del azar), así que siempre son los mismos.
 */
function persona(personId: string, deviceId: string, semilla: number): Persona {
  const signingKey = bytesFijos(semilla);
  const encryptionKey = bytesFijos(semilla + 64);
  return {
    personId,
    deviceId,
    signingKey,
    signingPublicKey: aBase64Url(ed25519.getPublicKey(signingKey)),
    encryptionKey,
    encryptionPublicKey: aBase64Url(x25519.getPublicKey(encryptionKey)),
  };
}

/** Los 32 bytes de una clave: los de la semilla, uno detrás de otro. */
function bytesFijos(semilla: number): Uint8Array {
  return Uint8Array.from({ length: 32 }, (_, i) => (semilla + i) % 256);
}

/** Los bytes en base64url sin relleno (el alfabeto de la URL). */
function aBase64Url(bytes: Uint8Array): string {
  let binario = "";
  for (const byte of bytes) binario += String.fromCharCode(byte);
  return btoa(binario).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/**
 * Los sucesos que se escriben: cada uno con su id, su `seq` y su `lamport` fijos.
 *
 * El `seq` es por autor (cada persona escribe con su aparato) y el `lamport` va
 * subiendo: así el libro se pliega siempre en el mismo orden.
 */
class Sucesos {
  /** El `seq` de cada autor: el último que escribió. */
  private readonly seqs = new Map<string, number>();
  /** El reloj lógico: el último que se usó. */
  private lamport = 0;
  /** Cuántos sucesos se han escrito (para los ids). */
  private escritos = 0;
  /** Los sucesos escritos, en orden. */
  private readonly lista: Event[] = [];

  constructor(private readonly libro: string) {}

  /** Escribe un suceso y lo firma con la clave de quien lo escribe. */
  pon(autor: Persona, kind: string, data: Record<string, unknown>): Event {
    const seq = (this.seqs.get(autor.personId) ?? 0) + 1;
    this.seqs.set(autor.personId, seq);
    this.lamport += 1;
    this.escritos += 1;
    const evento = signEvent({
      v: 1,
      id: idDeSuceso(this.escritos),
      book: this.libro,
      author: autor.personId,
      device: autor.deviceId,
      seq,
      lamport: this.lamport,
      at: AHORA,
      kind,
      data,
    }, autor.signingKey);
    this.lista.push(evento);
    return evento;
  }

  /** Los sucesos escritos, en orden. */
  todos(): Event[] {
    return [...this.lista];
  }
}

/** El id de un suceso: sale del contador, así que siempre es el mismo. */
function idDeSuceso(n: number): string {
  return `00000000-0000-4000-8000-${n.toString(16).padStart(12, "0")}`;
}

/** El libro de la casa del ejemplo: todos los `kind` que el registro conoce. */
function libroDeLaCasa(): Event[] {
  const ana = ANA;
  const bea = BEA;
  const carlos = PERSONAS["44444444-4444-4444-8444-444444444444"];
  const dani = PERSONAS["55555555-5555-4555-8555-555555555555"];
  const eva = PERSONAS["66666666-6666-4666-8666-666666666666"];
  // Dani pierde sus claves y se las hace de nuevo: su nombre lo firma con las
  // nuevas (el libro solo conoce las últimas claves que vio de cada persona).
  const daniNueva = PERSONAS_REKEY["55555555-5555-4555-8555-555555555555"];
  const sucesos = new Sucesos(houseBookName(CASA_ID));

  // La casa la crea Ana (que queda de admin y tesorera).
  sucesos.pon(ana, "house_created", {
    name: "Piso de la calle Mayor",
    signingPublicKey: ana.signingPublicKey,
    encryptionPublicKey: ana.encryptionPublicKey,
  });
  // Entra Bea (editor), Carlos (miembro), Dani (con una invitación) y Eva.
  sucesos.pon(ana, "member_added", {
    personId: bea.personId,
    role: "editor",
    signingPublicKey: bea.signingPublicKey,
    encryptionPublicKey: bea.encryptionPublicKey,
  });
  sucesos.pon(ana, "member_joined", {
    personId: carlos.personId,
    role: "member",
    signingPublicKey: carlos.signingPublicKey,
    encryptionPublicKey: carlos.encryptionPublicKey,
  });
  sucesos.pon(ana, "invite_used", {
    personId: dani.personId,
    role: "member",
    signingPublicKey: dani.signingPublicKey,
    encryptionPublicKey: dani.encryptionPublicKey,
  });
  sucesos.pon(ana, "member_added", {
    personId: eva.personId,
    role: "member",
    signingPublicKey: eva.signingPublicKey,
    encryptionPublicKey: eva.encryptionPublicKey,
  });
  // Cada uno firma su nombre en la casa.
  sucesos.pon(ana, "member_profile", { name: "Ana" });
  sucesos.pon(bea, "member_profile", { name: "Bea" });
  sucesos.pon(carlos, "member_profile", { name: "Carlos" });
  // Dani cambia sus claves: se las da Ana (que es admin).
  sucesos.pon(ana, "person_rekeyed", {
    personId: dani.personId,
    signingPublicKey: daniNueva.signingPublicKey,
    encryptionPublicKey: daniNueva.encryptionPublicKey,
  });
  sucesos.pon(daniNueva, "member_profile", { name: "Dani" });
  sucesos.pon(eva, "member_profile", { name: "Eva" });
  // La clave de la casa rota (a la época 2).
  sucesos.pon(ana, "key_rotated", { epoch: 2 });
  // Una invitación y su revocación.
  sucesos.pon(ana, "invite_created", {
    inviteId: "invitacion-1",
    role: "member",
    maxUses: 2,
    days: 7,
  });
  sucesos.pon(ana, "invite_revoked", { inviteId: "invitacion-1" });
  // Bea pasa a ser admin (así puede haber dos y programar una baja).
  sucesos.pon(ana, "member_role_changed", { personId: bea.personId, role: "admin" });
  // Carlos es tesorero un momento y luego deja de serlo (Ana sigue siéndolo).
  sucesos.pon(ana, "member_treasurer_changed", { personId: carlos.personId, isTreasurer: true });
  sucesos.pon(ana, "member_treasurer_changed", { personId: carlos.personId, isTreasurer: false });
  // Eva no participa en el reparto.
  sucesos.pon(ana, "member_participation_changed", {
    personId: eva.personId,
    participates: false,
  });
  // El modo de excedente de Bea (lo elige cada persona).
  sucesos.pon(bea, "member_surplus_changed", { personId: bea.personId, mode: "refund" });
  // La casa cambia de nombre y de modo de reparto.
  sucesos.pon(ana, "house_renamed", { name: "Piso de la Plaza Mayor" });
  sucesos.pon(ana, "house_split_changed", { fixedSplit: "income", variableSplit: "shares" });
  // La opción de «cada uno ve solo lo suyo» se enciende y se apaga.
  sucesos.pon(ana, "house_own_only_changed", { ownOnly: true });
  sucesos.pon(ana, "house_own_only_changed", { ownOnly: false });
  // Los ingresos de Ana y de Bea (cifrados con la clave de la casa).
  sucesos.pon(ana, "income_updated", {
    personId: ana.personId,
    sealed: ingresoSellado(CASA_ID, ana.personId, {
      works: true,
      monthlyIncomeCents: 200000,
    }),
  });
  sucesos.pon(bea, "income_updated", {
    personId: bea.personId,
    sealed: ingresoSellado(CASA_ID, bea.personId, {
      works: true,
      monthlyIncomeCents: 100000,
    }),
  });
  // La baja de Bea se programa y se cancela; la de Carlos se queda programada.
  sucesos.pon(ana, "demotion_scheduled", {
    personId: bea.personId,
    to: "editor",
    effectiveAt: AHORA + 24 * 60 * 60 * 1000,
  });
  sucesos.pon(ana, "demotion_cancelled", { personId: bea.personId, to: "editor" });
  sucesos.pon(ana, "demotion_scheduled", {
    personId: carlos.personId,
    to: "editor",
    effectiveAt: AHORA + 24 * 60 * 60 * 1000,
  });
  // El catálogo de gastos: el IBI (fijo), el Internet (variable), la luz (variable),
  // los seguros (fijo) y la cena (asignado).
  sucesos.pon(ana, "expense_created", {
    expenseId: "gasto-ibi",
    category: "fixed",
    name: "IBI",
    amountCents: 60000,
    frequency: "yearly",
    startPeriod: "2026-01",
    split: "income",
  });
  sucesos.pon(ana, "expense_created", {
    expenseId: "gasto-internet",
    category: "variable",
    name: "Internet",
    amountCents: 4000,
    frequency: "monthly",
    startPeriod: "2026-01",
    split: "shares",
  });
  sucesos.pon(bea, "expense_created", {
    expenseId: "gasto-luz",
    category: "variable",
    name: "Luz",
    amountCents: 3333,
    frequency: "monthly",
    startPeriod: "2026-01",
    split: "shares",
  });
  sucesos.pon(ana, "expense_created", {
    expenseId: "gasto-seguros",
    category: "fixed",
    name: "Seguros",
    amountCents: 3000,
    frequency: "yearly",
    startPeriod: "2026-01",
    split: "income",
  });
  sucesos.pon(ana, "expense_created", {
    expenseId: "gasto-cena",
    category: "assigned",
    name: "Cena de aniversario",
    amountCents: 6000,
    frequency: "once",
    startPeriod: "2026-01",
    allocations: [
      { personId: ana.personId, weight: 1 },
      { personId: bea.personId, weight: 1 },
    ],
    split: "shares",
  });
  // El Internet pasa a 4500 y los seguros se desactivan.
  sucesos.pon(ana, "expense_updated", { expenseId: "gasto-internet", amountCents: 4500 });
  sucesos.pon(ana, "expense_updated", { expenseId: "gasto-seguros", active: false });
  // El reparto de la cena cambia (entra Carlos).
  sucesos.pon(ana, "allocations_updated", {
    expenseId: "gasto-cena",
    allocations: [
      { personId: ana.personId, weight: 1 },
      { personId: bea.personId, weight: 1 },
      { personId: carlos.personId, weight: 1 },
    ],
  });
  // Ana acepta ser responsable del Internet.
  sucesos.pon(ana, "responsibility_changed", {
    expenseId: "gasto-internet",
    personId: ana.personId,
    status: "accepted",
  });
  // Los seguros se borran del catálogo.
  sucesos.pon(ana, "expense_deleted", { expenseId: "gasto-seguros" });
  // La compra: el cargo suelto y el pago que lo cubre.
  sucesos.pon(ana, "charge_created", {
    chargeId: "suelto:2026-01",
    name: "Regalo de la abuela",
    category: "variable",
    amountCents: 5000,
    period: "2026-01",
  });
  sucesos.pon(ana, "payment_created", {
    paymentId: "pago-compra-1",
    isPurchase: true,
    paidAt: "2026-01-12",
    chargeIds: ["suelto:2026-01"],
    payers: [{ userId: ana.personId, amountCents: 5000 }],
    note: "El regalo de la abuela",
  });
  // Un cargo que no se paga (el de la luz) y otro que se aplaza y vuelve a su mes.
  sucesos.pon(ana, "charge_skipped", {
    chargeId: "gasto-luz:2026-01",
    scope: "this_month",
  });
  sucesos.pon(ana, "charge_unskipped", { chargeId: "gasto-luz:2026-01" });
  sucesos.pon(ana, "charge_skipped", {
    chargeId: "gasto-internet:2026-01",
    scope: "this_month",
  });
  sucesos.pon(ana, "charge_postponed", {
    chargeId: "gasto-luz:2026-01",
    toPeriod: "2026-02",
  });
  sucesos.pon(ana, "charge_unpostponed", { chargeId: "gasto-luz:2026-01" });
  // El pago del IBI (lo pone Ana) y el de la luz (lo pone Bea y se rechaza).
  sucesos.pon(carlos, "payment_created", {
    paymentId: "pago-ibi",
    isPurchase: false,
    paidAt: "2026-01-10",
    chargeIds: ["gasto-ibi:2026-01"],
    payers: [
      { userId: ana.personId, amountCents: 40000 },
      { userId: bea.personId, amountCents: 20000 },
    ],
    note: "El IBI, por adelantado",
  });
  sucesos.pon(ana, "payment_confirmed", { paymentId: "pago-ibi" });
  sucesos.pon(bea, "payment_created", {
    paymentId: "pago-luz",
    isPurchase: false,
    paidAt: "2026-01-11",
    chargeIds: ["gasto-luz:2026-01"],
    payers: [{ userId: bea.personId, amountCents: 1000 }],
  });
  sucesos.pon(ana, "payment_rejected", { paymentId: "pago-luz" });
  // Un pago que se borra (el de la cena, que lo registra Bea).
  sucesos.pon(bea, "payment_created", {
    paymentId: "pago-cena",
    isPurchase: false,
    paidAt: "2026-01-13",
    chargeIds: ["gasto-cena:2026-01"],
    payers: [{ userId: bea.personId, amountCents: 2000 }],
  });
  sucesos.pon(bea, "payment_deleted", { paymentId: "pago-cena" });
  // La corrección del nombre de lo pagado: se pide, se aprueba y otra se rechaza.
  sucesos.pon(ana, "name_correction_requested", {
    correctionId: "correccion-1",
    target: "expense",
    expenseId: "gasto-ibi",
    chargeId: null,
    oldName: "IBI",
    newName: "IBI (impuesto municipal)",
  });
  sucesos.pon(bea, "name_correction_approved", { correctionId: "correccion-1" });
  sucesos.pon(ana, "name_correction_requested", {
    correctionId: "correccion-2",
    target: "expense",
    expenseId: "gasto-luz",
    chargeId: null,
    oldName: "Luz",
    newName: "Luz y gas",
  });
  sucesos.pon(ana, "name_correction_rejected", { correctionId: "correccion-2" });
  // La corrección del nombre de un cargo suelto.
  sucesos.pon(ana, "name_correction_requested", {
    correctionId: "correccion-3",
    target: "charge",
    expenseId: null,
    chargeId: "suelto:2026-01",
    oldName: "Regalo de la abuela",
    newName: "Regalo de la abuela (el bueno)",
  });
  sucesos.pon(bea, "name_correction_approved", { correctionId: "correccion-3" });
  // Las aportaciones al bote: la de Bea se cambia y se confirma; la de Carlos se
  // borra y la otra se rechaza.
  sucesos.pon(bea, "contribution_created", {
    contributionId: "aportacion-1",
    userId: bea.personId,
    amountCents: 50000,
    note: "El bote del mes",
  });
  sucesos.pon(bea, "contribution_updated", {
    contributionId: "aportacion-1",
    amountCents: 55000,
  });
  sucesos.pon(ana, "contribution_confirmed", { contributionId: "aportacion-1" });
  sucesos.pon(ana, "contribution_created", {
    contributionId: "aportacion-2",
    userId: carlos.personId,
    amountCents: 20000,
    note: "Lo que puso Carlos",
  });
  sucesos.pon(carlos, "contribution_created", {
    contributionId: "aportacion-3",
    userId: carlos.personId,
    amountCents: 10000,
  });
  sucesos.pon(carlos, "contribution_deleted", { contributionId: "aportacion-3" });
  sucesos.pon(carlos, "contribution_created", {
    contributionId: "aportacion-4",
    userId: carlos.personId,
    amountCents: 5000,
  });
  sucesos.pon(ana, "contribution_rejected", { contributionId: "aportacion-4" });
  // La devolución del bote (Ana es la tesorera y Bea tiene dinero a favor).
  sucesos.pon(ana, "refund_created", {
    refundId: "devolucion-1",
    userId: bea.personId,
    amountCents: 10000,
    note: "Lo que sobra de este mes",
  });
  // Las reservas del bote: una con gasto y otra libre.
  sucesos.pon(ana, "reserve_created", {
    reserveId: "reserva-1",
    expenseId: "gasto-ibi",
    name: "IBI",
    targetCents: 60000,
  });
  sucesos.pon(ana, "reserve_created", {
    reserveId: "reserva-2",
    name: "Imprevistos",
    targetCents: 20000,
  });
  sucesos.pon(ana, "reserve_updated", { reserveId: "reserva-2", targetCents: 25000 });
  sucesos.pon(ana, "reserve_deposit", {
    reserveId: "reserva-2",
    movementId: "movimiento-1",
    amountCents: 5000,
    note: "Aparcado del bote",
  });
  sucesos.pon(ana, "reserve_use", {
    reserveId: "reserva-2",
    movementId: "movimiento-2",
    amountCents: 1000,
    note: "Se ha usado para el IBI",
  });
  sucesos.pon(ana, "reserve_emergency", {
    reserveId: "reserva-2",
    movementId: "movimiento-3",
    amountCents: 500,
    note: "Una avería",
  });
  // Una reserva que se crea vacía y se borra (sin dinero no se puede borrar).
  sucesos.pon(ana, "reserve_created", {
    reserveId: "reserva-3",
    name: "Nada",
    targetCents: 1000,
  });
  sucesos.pon(ana, "reserve_deleted", { reserveId: "reserva-3" });
  // Los planes de pagos de Carlos: uno se cancela y el otro sigue vivo.
  sucesos.pon(ana, "payment_plan_created", {
    planId: "plan-1",
    userId: carlos.personId,
    totalCents: 24350,
    installments: [
      { amountCents: 12175, dueOn: "2026-02-01" },
      { amountCents: 12175, dueOn: "2026-03-01" },
    ],
  });
  sucesos.pon(ana, "payment_plan_cancelled", { planId: "plan-1" });
  sucesos.pon(ana, "payment_plan_created", {
    planId: "plan-2",
    userId: carlos.personId,
    totalCents: 30000,
    installments: [
      { amountCents: 15000, dueOn: "2026-02-01" },
      { amountCents: 15000, dueOn: "2026-03-01" },
    ],
  });
  // Se va Eva (ella misma) y Dani la quita Ana (que es admin).
  sucesos.pon(eva, "member_left", { personId: eva.personId });
  sucesos.pon(ana, "member_removed", { personId: dani.personId });
  // Los porcentajes de la casa (los de los que quedan).
  sucesos.pon(ana, "house_shares_changed", {
    shares: [
      { userId: ana.personId, percent: 50 },
      { userId: bea.personId, percent: 30 },
      { userId: carlos.personId, percent: 20 },
    ],
  });
  // La deuda que nace en la casa y se borra (el suceso lo entiende el cliente).
  sucesos.pon(ana, "debt_deleted", { debtId: "deuda-casa-1" });
  return sucesos.todos();
}

/** El libro propio de Ana: los contactos y las deudas con un contacto. */
function libroPropio(): Event[] {
  const ana = ANA;
  const sucesos = new Sucesos(meBookName(ana.personId));
  sucesos.pon(ana, "contact_created", { contactId: "contacto-1", name: "Mamá" });
  sucesos.pon(ana, "debt_created", {
    debtId: "deuda-1",
    counterpartyId: "contacto-1",
    direction: "owes_me",
    amountCents: 4500,
    note: "El medicine",
  });
  sucesos.pon(ana, "repayment_created", {
    repaymentId: "devolucion-1",
    debtId: "deuda-1",
    amountCents: 1500,
    paidAt: "2026-01-05",
  });
  sucesos.pon(ana, "contact_renamed", { contactId: "contacto-1", name: "Mamá de Ana" });
  // Papá tiene una deuda que se borra (y entonces el contacto sí se puede borrar).
  sucesos.pon(ana, "contact_created", { contactId: "contacto-2", name: "Papá" });
  sucesos.pon(ana, "debt_created", {
    debtId: "deuda-2",
    counterpartyId: "contacto-2",
    direction: "i_owe",
    amountCents: 2000,
  });
  sucesos.pon(ana, "debt_deleted", { debtId: "deuda-2" });
  // Y con la deuda ya borrada, el contacto sí se puede borrar.
  sucesos.pon(ana, "contact_deleted", { contactId: "contacto-2" });
  return sucesos.todos();
}

/** El libro de pareja de Ana y Bea: las deudas y sus devoluciones. */
function libroDePareja(): Event[] {
  const ana = ANA;
  const bea = BEA;
  const sucesos = new Sucesos(pairBookName(ana.personId, bea.personId));
  sucesos.pon(ana, "debt_created", {
    debtId: "deuda-pareja-1",
    counterpartyId: bea.personId,
    direction: "i_owe",
    amountCents: 3000,
    note: "Las entradas del cine",
  });
  // Bea acepta la deuda, Ana devuelve una parte y Bea la confirma; la otra
  // devolución se rechaza.
  sucesos.pon(bea, "debt_accepted", { debtId: "deuda-pareja-1" });
  sucesos.pon(ana, "repayment_created", {
    repaymentId: "devolucion-pareja-1",
    debtId: "deuda-pareja-1",
    amountCents: 1000,
    paidAt: "2026-01-08",
  });
  sucesos.pon(bea, "repayment_confirmed", {
    debtId: "deuda-pareja-1",
    repaymentId: "devolucion-pareja-1",
  });
  sucesos.pon(ana, "repayment_created", {
    repaymentId: "devolucion-pareja-2",
    debtId: "deuda-pareja-1",
    amountCents: 500,
    paidAt: "2026-01-09",
  });
  // La segunda devolución no la acepta Bea.
  sucesos.pon(bea, "repayment_rejected", {
    debtId: "deuda-pareja-1",
    repaymentId: "devolucion-pareja-2",
  });
  // Otra deuda (que Bea rechaza) y otra que Bea crea y se borra.
  sucesos.pon(ana, "debt_created", {
    debtId: "deuda-pareja-2",
    counterpartyId: bea.personId,
    direction: "owes_me",
    amountCents: 5000,
    note: "El vuelo",
  });
  sucesos.pon(bea, "debt_rejected", { debtId: "deuda-pareja-2" });
  sucesos.pon(bea, "debt_created", {
    debtId: "deuda-pareja-3",
    counterpartyId: ana.personId,
    direction: "i_owe",
    amountCents: 2500,
    note: "La cena",
  });
  // La deuda que creó Bea se borra (la entiende el cliente, no el reductor).
  sucesos.pon(bea, "debt_deleted", { debtId: "deuda-pareja-3" });
  return sucesos.todos();
}

/**
 * El ingreso de una persona, cifrado con la clave de la casa.
 *
 * El sobre sale con un **nonce fijo** (el del azar no valdría: el fichero tiene que
 * salir siempre igual), así que el sobre es siempre el mismo.
 */ function ingresoSellado(
  houseId: string,
  personId: string,
  ingreso: MemberIncome,
): string {
  const clave = claveDeLaCasa(houseId);
  const texto = JSON.stringify({
    works: ingreso.works,
    monthlyIncomeCents: ingreso.monthlyIncomeCents,
  });
  const nonce = bytesFijos(150).subarray(0, 24);
  const aad = new TextEncoder().encode(`cdc-income-v1|${houseId}|${personId}`);
  const cifrado = xchacha20poly1305(clave, nonce, aad).encrypt(
    new TextEncoder().encode(texto),
  );
  const sobre = new Uint8Array(1 + 24 + cifrado.length);
  sobre[0] = 0x01;
  sobre.set(nonce, 1);
  sobre.set(cifrado, 25);
  return aBase64Url(sobre);
}

/**
 * La clave de la casa: sale del id de la casa (y no del azar).
 *
 * Así cada casa tiene su clave y el test puede abrir los ingresos de cualquier
 * libro congelado sin necesitar nada más.
 */
function claveDeLaCasa(houseId: string): Uint8Array {
  const ikm = new TextEncoder().encode(`cdc-congelado-casa-v1|${houseId}`);
  const info = new TextEncoder().encode("cdc-congelado-clave-casa-v1");
  return hkdfSha256(ikm, 32, undefined, info);
}

/**
 * El almacén del dispositivo: la identidad de la persona (con su aparato).
 *
 * No hay popdata: el ejemplo no necesita sincronizar con nadie.
 */
async function storeDe(persona: Persona): Promise<MemoryStore> {
  const store = createMemoryStore();
  await store.saveIdentity({
    personId: persona.personId,
    signingKey: aBase64Url(persona.signingKey),
    signingPublicKey: persona.signingPublicKey,
    encryptionKey: aBase64Url(persona.encryptionKey),
    encryptionPublicKey: persona.encryptionPublicKey,
    deviceId: persona.deviceId,
  });
  return store;
}

/** La época de la clave de la casa (la del libro congelado: la clave rotada). */
const EPOCA = 2;

/** El id de la casa del nombre de su libro (o `""` si no es de una casa). */
function casaIdDe(libro: string): string {
  return libro.startsWith("house:") ? libro.slice("house:".length) : "";
}

/**
 * Las claves públicas de los autores de los sucesos (como las saca el cliente).
 *
 * Las traen los propios sucesos: el `house_created` las de quien crea la casa y
 * los `member_added` (y el `person_rekeyed`) las de cada quien entra. La última
 * que se ve de cada persona es la buena.
 */
function clavesPublicasDe(eventos: Event[]): Record<string, string> {
  const claves: Record<string, string> = {};
  for (const evento of eventos) {
    const clave = evento.data.signingPublicKey;
    if (typeof clave !== "string") continue;
    const persona = evento.kind === "house_created" ? evento.author : evento.data.personId;
    if (typeof persona !== "string") continue;
    claves[persona] = clave;
  }
  return claves;
}

/**
 * Las claves con las que hay que **volver a firmar** los sucesos de un libro: la
 * **última** que el libro conoce de cada autor.
 *
 * El libro dice cuál es (la llevan los sucesos que la dan: `house_created`,
 * `member_added` y `person_rekeyed`); si el libro no lo dice, es la más nueva que
 * se conoce de ese autor.
 *
 * Sin esto, un suceso de una persona que cambió sus claves se firmaría con la
 * clave vieja: su firma no valdría y el suceso **no entraría** en el libro (el
 * `Book` lo descarta en silencio), así que el libro plegado no sería el mismo.
 */
export function clavesDeFirma(eventos: Event[]): Record<string, Persona> {
  const conocidas = clavesPublicasDe(eventos);
  const autores = new Set(eventos.map((evento) => evento.author));
  const claves: Record<string, Persona> = {};
  for (const autor of autores) {
    // Las candidatas: la clave original y, si la hay, la nueva (la última).
    const candidatas = [PERSONAS[autor], PERSONAS_REKEY[autor]].filter((c) => c !== undefined);
    if (candidatas.length === 0) throw new Error(`no hay claves de ${autor}`);
    const vista = conocidas[autor];
    const elegida = vista === undefined
      ? candidatas[candidatas.length - 1]
      : candidatas.find((c) => c.signingPublicKey === vista);
    if (elegida === undefined) throw new Error(`no hay claves de ${autor}`);
    claves[autor] = elegida;
  }
  return claves;
}

/**
 * Las claves públicas que un libro conoce de sus autores.
 *
 * Las dan los propios sucesos (la última de cada persona es la buena) y, para
 * los libros que no las llevan (el propio y el de pareja), las del registro de
 * personas del ejemplo.
 */
function clavesPublicasDelLibro(eventos: Event[]): Record<string, string> {
  const claves: Record<string, string> = { ...clavesPublicasDe(eventos) };
  for (const autor of new Set(eventos.map((evento) => evento.author))) {
    if (claves[autor] !== undefined) continue;
    const persona = PERSONAS[autor] ?? PERSONAS_REKEY[autor];
    if (persona === undefined) throw new Error(`no hay claves de ${autor}`);
    claves[autor] = persona.signingPublicKey;
  }
  return claves;
}

/**
 * Plega un libro de ejemplo y da el estado que da el cliente.
 *
 * `persona` es la del dispositivo (la dueña del libro propio y del de la casa).
 * `casa` es el libro de la casa: hace falta para que el cliente sepa las claves
 * de la otra parte del libro de pareja.
 */
export async function pliegaElLibro(
  tipo: TipoDeLibro,
  libro: string,
  eventos: Event[],
  persona: Persona,
  casa?: { libro: string; eventos: Event[] },
): Promise<Plegado> {
  const store = await storeDe(persona);
  await store.saveEvents(libro, eventos);
  // El libro de la casa (cuando el que se pliega es otro): el cliente necesita
  // saber de qué casa es la otra parte del libro de pareja.
  if (casa !== undefined) await store.saveEvents(casa.libro, casa.eventos);
  if (tipo === "casa") {
    // La clave de la casa: sin ella no se pueden abrir los ingresos.
    await store.saveBookKey(libro, EPOCA, aBase64Url(claveDeLaCasa(casaIdDe(libro))));
  }
  const client = createLocalClient({ store, now: () => AHORA });
  let estado: unknown;
  let sinContar: RejectedChange[];
  // El libro montado (a pelo, con las claves que llevan los propios sucesos):
  // dice qué sucesos han **entrado** en el libro (los que cuentan).
  const libroMontado = new Book(
    libro,
    persona.personId,
    persona.deviceId,
    persona.signingPublicKey,
    persona.signingKey,
    clavesPublicasDelLibro(eventos),
  );
  libroMontado.merge(eventos);
  if (tipo === "casa") {
    const houseId = casaIdDe(libro);
    const deLaCasa: EstadoCasa = {
      house: await client.houses.get(houseId),
      members: await client.members.list(houseId),
      expenses: await client.expenses.list(houseId),
      charges: await client.charges.list(houseId),
      contributions: await client.contributions.list(houseId),
      payments: await client.payments.list(houseId),
      balances: await client.balances.house(houseId),
      paymentPlans: await client.houses.paymentPlans(houseId),
      nameCorrections: await client.nameCorrections.list(houseId),
      refunds: await client.refunds.list(houseId),
      reserves: await client.reserves.list(houseId),
    };
    estado = deLaCasa;
    sinContar = await client.history.myRejected(houseId);
  } else if (tipo === "me") {
    const propio: EstadoPropio = {
      contacts: await client.contacts.list(),
      debts: await client.debts.list(),
    };
    estado = propio;
    sinContar = await client.account.myRejected();
  } else {
    // El cliente tiene que saber la casa (para conocer a la otra parte).
    if (casa !== undefined) await client.houses.get(casaIdDe(casa.libro));
    const dePareja: EstadoPareja = { debts: await client.debts.list() };
    estado = dePareja;
    sinContar = await client.account.myRejected();
  }
  const compat = await client.compat.status();
  return { estado, newerEvents: compat.newerEvents, sinContar, libro: libroMontado };
}

/** El `LEEME.md` de la carpeta: qué es cada fichero y que no se cambian nunca. */
const LEEME = `# Los libros de ejemplo congelados

Estos ficheros son los **libros de ejemplo** de la app (de una casa, de la cuenta propia y de una
pareja) con el **estado que deben dar**. Cada versión publicada deja los suyos en su carpeta (y no
toca las de antes).

## Qué es cada fichero

| Fichero              | Qué es                                                                 |
| -------------------- | ---------------------------------------------------------------------- |
| \`casa.json\`          | El libro de la casa: la lista de sus sucesos (con su firma), en orden. |
| \`casa.esperado.json\` | El estado que ese libro tiene que dar (lo que ve la app).              |
| \`me.json\`            | El libro propio de la persona (sus contactos y sus deudas).            |
| \`me.esperado.json\`   | El estado que ese libro tiene que dar.                                 |
| \`pair.json\`          | El libro de pareja (las deudas con la otra persona).                   |
| \`pair.esperado.json\` | El estado que ese libro tiene que dar.                                 |
| \`LEEME.md\`           | Este fichero.                                                          |

## Cómo se generaron

Con \`make congelar\`, que corre \`core/tests/congelar.ts\`. El script es **determinista**: el reloj
(las 10:00 del 15 de enero de 2026), las personas (sus ids y sus claves) y los ids de los sucesos
están escritos en el código, así que al correrlo dos veces los ficheros salen **idénticos**.

## Estos ficheros no se cambian nunca

Cada versión publicada **añade** su carpeta y **no toca** las de antes. El test
(\`core/tests/local_congelados_test.ts\`) pliega cada libro de cada carpeta y lo compara con su estado
esperado: si una versión nueva da otro estado, **el test falla** (se ha roto algo publicado).

Para eso hace falta que los libros **no cambien**: si se cambiaran, el test compararía el estado con
el del fichero y no probaría nada. Si algo está mal en un libro congelado, se arregla en el
**código**, no en estos ficheros.
`;

/** Escribe los ficheros de la versión (los seis JSON y el LEEME). */
async function escribeLosLibros(): Promise<void> {
  const casa = libroDeLaCasa();
  const propio = libroPropio();
  const pareja = libroDePareja();
  const nombreCasa = casa[0].book;
  const nombrePropio = propio[0].book;
  const nombrePareja = pareja[0].book;
  const deLaCasa = await pliegaElLibro("casa", nombreCasa, casa, ANA);
  const delPropio = await pliegaElLibro("me", nombrePropio, propio, ANA);
  const deLaPareja = await pliegaElLibro("pair", nombrePareja, pareja, ANA, {
    libro: nombreCasa,
    eventos: casa,
  });
  Deno.mkdirSync(CARPETA, { recursive: true });
  Deno.writeTextFileSync(
    `${CARPETA}/casa.json`,
    JSON.stringify({ book: nombreCasa, events: casa }, null, 2) + "\n",
  );
  Deno.writeTextFileSync(
    `${CARPETA}/casa.esperado.json`,
    JSON.stringify(deLaCasa.estado, null, 2) + "\n",
  );
  Deno.writeTextFileSync(
    `${CARPETA}/me.json`,
    JSON.stringify({ book: nombrePropio, events: propio }, null, 2) + "\n",
  );
  Deno.writeTextFileSync(
    `${CARPETA}/me.esperado.json`,
    JSON.stringify(delPropio.estado, null, 2) + "\n",
  );
  Deno.writeTextFileSync(
    `${CARPETA}/pair.json`,
    JSON.stringify({ book: nombrePareja, events: pareja }, null, 2) + "\n",
  );
  Deno.writeTextFileSync(
    `${CARPETA}/pair.esperado.json`,
    JSON.stringify(deLaPareja.estado, null, 2) + "\n",
  );
  Deno.writeTextFileSync(`${CARPETA}/LEEME.md`, LEEME);
}

if (import.meta.main) {
  await escribeLosLibros();
}

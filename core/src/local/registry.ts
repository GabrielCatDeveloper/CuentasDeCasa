// El registro de tipos: los `kind` de suceso que **conoce esta versión**, por
// tipo de libro, con el `proto` en el que apareció cada uno y si es **crítico**.
//
// Sirve para dos cosas: para que una versión que no conoce un tipo de suceso
// **no lo rechace** (eso lo decide el reductor, mirando el registro y no su
// propia lista) y para saber **qué libros** no se pueden plegar bien (eso es de
// la épica C1).
//
// El módulo es **puro**: no mira el reloj y no habla con nadie. Solo tiene la
// tabla y las preguntas que se le hacen (y el **tipo** del evento, que es lo
// único que necesita de fuera).
import { type Event } from "./events.ts";

/** El tipo de libro: el prefijo del nombre. */
export type BookType = "house" | "me" | "pair";

/**
 * El nivel de los formatos de datos de esta versión.
 *
 * Sube cada vez que una versión añade un tipo de evento, de libro o de mensaje.
 */
export const CORE_PROTOCOL = 1;

/** Una subida del nivel del protocolo. */
export interface ProtocolEntry {
  /** El nivel al que se subió. */
  proto: number;
  /** Si esa subida **arregla cómo se calculan** las cuentas (cargos, repartos, saldos o pagos). */
  accounts: boolean;
  /** Por qué se subió (el texto lo decide el principal; aquí va el que de esta versión). */
  note: string;
}

/** Las subidas del nivel del protocolo, de la más antigua a la más nueva. */
export const PROTOCOL_HISTORY: ProtocolEntry[] = [
  { proto: 1, accounts: false, note: "La primera versión: los datos de siempre." },
];

/** Un `kind` de suceso del registro. */
export interface KnownKind {
  /** El `kind` del suceso. */
  kind: string;
  /** El `proto` en el que apareció. */
  proto: number;
  /** Si es **crítico**: si una versión que no lo conoce enseñaría algo falso. */
  critical: boolean;
}

/**
 * Un `kind` del registro.
 *
 * El `proto` es el **1** (fijo, no el del nivel de ahora): dice en qué nivel
 * **apareció** el suceso, y eso no cambia cuando el nivel sube.
 */
function unKind(kind: string, critical: boolean): KnownKind {
  return { kind, proto: 1, critical };
}

/**
 * El registro: los `kind` que conoce esta versión, por tipo de libro.
 *
 * Van en el mismo orden que en los `case` de los reductores (para que el test
 * que los compara se lea de un tirón).
 */
export const REGISTRY: Record<BookType, KnownKind[]> = {
  house: [
    // La casa: sus miembros, sus roles y sus permisos.
    unKind("house_created", false),
    unKind("member_added", true),
    unKind("member_joined", true),
    unKind("invite_used", true),
    unKind("member_removed", true),
    unKind("member_left", true),
    unKind("key_rotated", true),
    unKind("invite_created", false),
    unKind("invite_revoked", false),
    unKind("person_rekeyed", true),
    unKind("member_role_changed", true),
    unKind("member_treasurer_changed", true),
    unKind("member_participation_changed", true),
    unKind("member_surplus_changed", true),
    unKind("member_profile", false),
    unKind("house_renamed", false),
    unKind("house_split_changed", true),
    unKind("house_own_only_changed", true),
    unKind("house_shares_changed", true),
    unKind("income_updated", true),
    unKind("demotion_scheduled", true),
    unKind("demotion_cancelled", true),
    // Los gastos.
    unKind("expense_created", true),
    unKind("expense_updated", true),
    unKind("expense_deleted", true),
    unKind("allocations_updated", true),
    // Los cargos (y los pagos y las correcciones de nombre que van con ellos).
    unKind("charge_created", true),
    unKind("charge_skipped", true),
    unKind("charge_unskipped", true),
    unKind("charge_postponed", true),
    unKind("charge_unpostponed", true),
    unKind("payment_created", true),
    unKind("payment_confirmed", true),
    unKind("payment_rejected", true),
    unKind("payment_deleted", true),
    unKind("name_correction_requested", true),
    unKind("name_correction_approved", true),
    unKind("name_correction_rejected", true),
    // Las aportaciones al bote.
    unKind("contribution_created", true),
    unKind("contribution_updated", true),
    unKind("contribution_deleted", true),
    unKind("contribution_confirmed", true),
    unKind("contribution_rejected", true),
    // Las devoluciones del bote.
    unKind("refund_created", true),
    // Las reservas del bote.
    unKind("reserve_created", true),
    unKind("reserve_updated", true),
    unKind("reserve_deleted", true),
    unKind("reserve_deposit", true),
    unKind("reserve_emergency", true),
    unKind("reserve_use", true),
    // El plan de pagos.
    unKind("payment_plan_created", true),
    unKind("payment_plan_cancelled", true),
    // Los que aplica el cliente (los reductores todavía no los conocen).
    unKind("responsibility_changed", true),
    unKind("debt_deleted", false),
  ],
  me: [
    // El libro propio: los contactos y las deudas con un contacto.
    unKind("contact_created", false),
    unKind("contact_renamed", false),
    unKind("contact_deleted", false),
    unKind("debt_created", false),
    // Los que aplica el cliente (el reductor todavía no los conoce).
    unKind("debt_deleted", false),
    unKind("repayment_created", false),
  ],
  pair: [
    // El libro de pareja: las deudas y sus devoluciones.
    unKind("debt_created", false),
    unKind("debt_accepted", false),
    unKind("debt_rejected", false),
    unKind("repayment_created", false),
    unKind("repayment_confirmed", false),
    unKind("repayment_rejected", false),
    // El que aplica el cliente (el reductor todavía no lo conoce).
    unKind("debt_deleted", false),
  ],
};

/**
 * El tipo de libro de un nombre, o `null` si esta versión no conoce ese tipo.
 *
 * El prefijo se mira **con los dos puntos**: `"house:"` a secas no es un libro
 * (no tiene id), y el libro de pareja tiene **tres** partes (`pair:<a>:<b>`).
 */
export function bookType(name: string): BookType | null {
  if (name.startsWith("house:")) return name.length > "house:".length ? "house" : null;
  if (name.startsWith("me:")) return name.length > "me:".length ? "me" : null;
  if (name.startsWith("pair:")) {
    // El libro de pareja lleva las dos partes: `pair:<a>:<b>`.
    const partes = name.slice("pair:".length).split(":");
    if (partes.length !== 2) return null;
    if (partes[0] === "" || partes[1] === "") return null;
    return "pair";
  }
  return null;
}

/** Si esta versión conoce un `kind` en un tipo de libro. */
export function knowsKind(type: BookType, kind: string): boolean {
  return REGISTRY[type].some((conocido) => conocido.kind === kind);
}

/**
 * Si un `kind` de suceso es **de una versión más nueva** en un tipo de libro.
 *
 * Es `true` si esta versión **no conoce** ese `kind` en ese tipo de libro.
 *
 * Un suceso así **no es un rechazo**: se guarda, no cuenta y no se enseña (esta
 * versión no sabe qué pasó). Solo se cuenta como «de una versión más nueva».
 */
export function isNewerKind(type: BookType, kind: string): boolean {
  return !knowsKind(type, kind);
}

/**
 * Los eventos de un libro que son **de una versión más nueva**.
 *
 * Son los que esta versión **no conoce** (su `kind` no está en el registro de ese
 * tipo de libro).
 *
 * `book` es el nombre del libro (para saber su tipo) y `events` los eventos (los del libro, en el
 * orden que sea). Devuelve **los ids** de los que son nuevos, **en el orden de `events`**.
 *
 * Un libro de un tipo que esta versión **no conoce** (`bookType` devuelve `null`)
 * no se pliega: sus eventos no se cuentan como «de una versión más nueva» (eso
 * es de C1.4), así que aquí se devuelve una lista vacía.
 */
export function newerEventsOf(book: string, events: Event[]): string[] {
  const type = bookType(book);
  if (type === null) return [];
  const nuevos: string[] = [];
  for (const evento of events) {
    if (isNewerKind(type, evento.kind)) nuevos.push(evento.id);
  }
  return nuevos;
}

/** Los `kind` que esta versión conoce en un tipo de libro (con su `proto` y si son críticos). */
export function kindsOf(type: BookType): KnownKind[] {
  // Una copia: el registro de dentro no se toca desde fuera.
  return [...REGISTRY[type]];
}

/** Los `kind` **críticos** de un tipo de libro. */
export function criticalKinds(type: BookType): string[] {
  return REGISTRY[type].filter((conocido) => conocido.critical).map((conocido) => conocido.kind);
}

/**
 * El `proto` mayor que esta versión conoce de un tipo de libro, o `0` si no conoce ninguno.
 */
export function maxProto(type: BookType): number {
  let mayor = 0;
  for (const conocido of REGISTRY[type]) {
    if (conocido.proto > mayor) mayor = conocido.proto;
  }
  return mayor;
}

/**
 * El `proto` de las subidas **de cuentas** (el mayor, o `0` si no hay ninguna).
 */
export function accountsProto(): number {
  let mayor = 0;
  for (const subida of PROTOCOL_HISTORY) {
    if (!subida.accounts) continue;
    if (subida.proto > mayor) mayor = subida.proto;
  }
  return mayor;
}

/**
 * Si el nivel del protocolo de esta versión es **de cuentas**.
 *
 * Es `true` si la última subida de `PROTOCOL_HISTORY` con `accounts: true` es de un `proto` mayor
 * que el de la versión anterior (es decir: si esta versión **arregla** cómo se calculan las
 * cuentas y por eso es **necesaria**).
 */
export function isAccountsProtocol(): boolean {
  // El nivel de la versión anterior: la última subida por debajo del de esta
  // versión (`0` si esta versión es la primera).
  let anterior = 0;
  for (const subida of PROTOCOL_HISTORY) {
    if (subida.proto < CORE_PROTOCOL && subida.proto > anterior) anterior = subida.proto;
  }
  // Es de cuentas si la última subida de cuentas es **más nueva** que la
  // versión anterior: esta versión **arregla** cómo se calculan las cuentas.
  return accountsProto() > anterior;
}

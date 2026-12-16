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

/**
 * Los libros de un tipo que esta versión **no conoce**.
 *
 * `books` son los nombres de los libros del dispositivo. Devuelve los nombres de los que son de un
 * tipo desconocido (su `bookType` es `null`), **en el mismo orden** en que vinieron.
 */
export function unknownBooksOf(books: string[]): string[] {
  return books.filter((nombre) => bookType(nombre) === null);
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

/** Por qué un libro necesita una versión más nueva. */
export type BookRequiresReason = "feature" | "accounts";

/**
 * El `book_requires`: desde este evento, el libro solo se pliega bien con `CORE_PROTOCOL` ≥ `proto`.
 */
export interface BookRequires {
  /** El `proto` mínimo con el que el libro se pliega bien. */
  proto: number;
  /** Por qué: algo nuevo, o una actualización de las cuentas. */
  reason: BookRequiresReason;
}

/**
 * El `kind` del suceso `book_requires`.
 *
 * No lo pliega ningún reductor: es un suceso de la **maquinaria** (dice que el
 * libro necesita una versión más nueva), no del historial de la casa.
 */
const KIND_BOOK_REQUIRES = "book_requires";

/**
 * El `book_requires` de un evento: su `proto` y su `reason`.
 *
 * `null` si el evento **no** es un `book_requires` o si sus datos **no valen**
 * (sin `proto`, con un `proto` que no es un entero o con un `reason` que no
 * es ninguno de los dos): esos **se ignoran** (no cuentan).
 */
function bookRequiresDe(evento: Event): BookRequires | null {
  if (evento.kind !== KIND_BOOK_REQUIRES) return null;
  const proto = evento.data.proto;
  // El `proto` tiene que ser un entero de uno para arriba: si no, el suceso no
  // dice nada y no puede bloquear el libro.
  if (typeof proto !== "number" || !Number.isInteger(proto) || proto < 1) return null;
  const reason = evento.data.reason;
  if (reason !== "feature" && reason !== "accounts") return null;
  return { proto, reason };
}

/**
 * El evento `book_requires` que **manda**: el de **mayor `proto`**.
 *
 * Si hay varios con el **mismo** `proto` mayor, gana el que tenga el `reason`
 * `"accounts"` (es el más grave: bloquea más); si tampoco hay ese, gana el
 * **primero** que se encuentre. `null` si no hay ninguno válido.
 */
function bookRequiresEventoDe(events: Event[]): Event | null {
  let ganador: Event | null = null;
  let protoGanador = 0;
  let ganadorDeCuentas = false;
  for (const evento of events) {
    const requiere = bookRequiresDe(evento);
    if (requiere === null) continue;
    // Un `proto` mayor que el del ganador: gana este.
    if (ganador === null || requiere.proto > protoGanador) {
      ganador = evento;
      protoGanador = requiere.proto;
      ganadorDeCuentas = requiere.reason === "accounts";
      continue;
    }
    // Un `proto` menor: no vale.
    if (requiere.proto < protoGanador) continue;
    // El mismo `proto`: gana el de cuentas (el más grave). Si el ganador ya
    // es de cuentas, se queda el que estaba (el primero).
    if (requiere.reason === "accounts" && !ganadorDeCuentas) {
      ganador = evento;
      ganadorDeCuentas = true;
    }
  }
  return ganador;
}

/**
 * El `book_requires` de un libro: el de **mayor `proto`** (el que manda), o `null` si no hay ninguno.
 *
 * `events` son los eventos del libro (los que cuentan: `book.known()`).
 */
export function bookRequiresOf(events: Event[]): BookRequires | null {
  const evento = bookRequiresEventoDe(events);
  if (evento === null) return null;
  const requiere = bookRequiresDe(evento);
  if (requiere === null) return null;
  return requiere;
}

/**
 * El `at` (en milisegundos desde 1970) del `book_requires` que manda, o `null` si no hay ninguno.
 */
export function bookRequiresAt(events: Event[]): number | null {
  const evento = bookRequiresEventoDe(events);
  if (evento === null) return null;
  return evento.at;
}

/**
 * Si un libro **necesita** una versión más nueva (si tiene un `book_requires` con un `proto`
 * mayor que el de esta versión).
 *
 * Un libro de un tipo que esta versión **no conoce** (`bookType` devuelve `null`) no necesita
 * nada: no se pliega y no se bloquea (eso es de C1.4).
 */
export function needsUpdate(book: string, events: Event[]): boolean {
  if (bookType(book) === null) return false;
  const requiere = bookRequiresOf(events);
  if (requiere === null) return false;
  // Esta versión conoce bien ese `proto`: no hace falta actualizar.
  return requiere.proto > CORE_PROTOCOL;
}

/**
 * Un registro **de prueba**: como el de verdad, pero con un `kind` crítico de `proto` 2.
 *
 * Solo lo usan los **tests** (para probar la mecánica de la emisión automática sin cambiar la
 * versión real).
 */
export function testRegistry(): Record<BookType, KnownKind[]> {
  const registro: Record<BookType, KnownKind[]> = {
    house: [...REGISTRY.house],
    me: [...REGISTRY.me],
    pair: [...REGISTRY.pair],
  };
  // El `kind` de prueba: con dos `z` al principio para que **nunca** choque
  // con uno de verdad (los `kind` de verdad no empiezan por `z`).
  for (const tipo of ["house", "me", "pair"] as const) {
    registro[tipo].push({ kind: "zz_critico", proto: 2, critical: true });
  }
  return registro;
}

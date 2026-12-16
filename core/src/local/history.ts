// El historial de una casa: sus **eventos válidos**, del más nuevo al más
// antiguo.
//
// En local el historial **es** el libro de la casa: los sucesos que cuentan
// (los que ningún reductor rechazó), con la misma forma que los del servidor
// (`HouseEvent` de `core/src/types.ts`).
import { describeEvent } from "../events.ts";
import type {
  Category,
  HistoryPage,
  HouseEvent,
  HouseEventActor,
  HouseEventKind,
  Role,
} from "../types.ts";
import { type Book, type RejectedEvent } from "./book.ts";
import { type Event } from "./events.ts";
import { type ExpenseState, foldExpenses } from "./expenses.ts";
import { foldHouse, type HouseState } from "./house.ts";
import { isNewerKind } from "./registry.ts";

/**
 * El nombre de una persona que todavía **no ha firmado** su nombre en la casa.
 *
 * Es lo que dice el texto del suceso en lugar de su nombre (como en el
 * servidor, donde el suceso lo hizo el servidor).
 */
const SIN_NOMBRE = "Alguien";

/**
 * El historial de una casa: sus **eventos válidos**, del más nuevo al más
 * antiguo.
 *
 * `book` es el libro de la casa. `state` es el estado plegado de la casa (para
 * saber los nombres de los miembros) y `expenseState` el del catálogo de
 * gastos; los dos pueden ser `null` (entonces el nombre sale vacío).
 *
 * Los datos de un suceso son **los del evento**: nada se inventa (ni con el
 * catálogo de gastos).
 *
 * Un evento que **no cuenta** (el reductor lo rechazó) **no sale**: el
 * historial son los sucesos que pasaron de verdad.
 */
export function history(
  // El `houseId` no hace falta: el libro ya es el de la casa.
  _houseId: string,
  deps: {
    /** El libro de la casa. */
    book: Book;
    /** El estado plegado de la casa (puede ser `null`). */
    state?: HouseState | null;
    /**
     * El estado del catálogo de gastos (puede ser `null`).
     *
     * Los datos de un suceso son **los del evento**: el catálogo no se usa
     * para inventar el nombre de un gasto (el evento ya lo trae).
     */
    expenseState?: ExpenseState | null;
    /** El reloj: `() => Date.now()`. */
    now?: () => number;
  },
): HistoryPage {
  // Los rechazos que había en el libro (los del plegado de quien llama): el
  // `fold` los vuelve a llenar, así que se guardan para dejar el libro como
  // estaba (los rechazos son para depurar).
  const rechazosDeQuienLlama = deps.book.rejected.slice();
  // Los `noop` (los cambios que no tuvieron efecto) también: van aparte de
  // los rechazos, pero tampoco cuentan.
  const noopsDeQuienLlama = deps.book.noops.slice();

  // Los eventos que **no cuentan**: los que el reductor de la casa o el del
  // catálogo de gastos rechazaron **con un motivo**. Los dos reductores
  // rechazan los `kind` que no conocen (`unknown_kind`): eso no dice que el
  // evento sea malo, solo que ese reductor no sabe ese tipo de suceso; así
  // que el evento cuenta si el otro reductor lo acepta.
  const noCuentan = new Set<string>();
  // El reductor de la casa: el que dice qué sucesos de la casa valen.
  const estadoDeLaCasa = foldHouse(deps.book);
  anota(noCuentan, deps.book.rejected);
  // Los `noop` de la casa tampoco cuentan: no cambiaron nada. (Cada plegado
  // vacía los `noop` del libro, así que hay que apuntarlos en cada uno.)
  anota(noCuentan, deps.book.noops);
  // El reductor del catálogo de gastos (necesita el estado de la casa).
  foldExpenses(deps.book, estadoDeLaCasa);
  anota(noCuentan, deps.book.rejected);
  anota(noCuentan, deps.book.noops);

  // Los rechazos del libro son los que había: el plegado de aquí no borra los
  // de quien llama.
  deps.book.rejected.length = 0;
  deps.book.rejected.push(...rechazosDeQuienLlama);
  deps.book.noops.length = 0;
  deps.book.noops.push(...noopsDeQuienLlama);

  // Los sucesos: los del libro (del más antiguo al más nuevo) del revés (del
  // más nuevo al más antiguo) y sin los que no cuentan. Los que esperan a que
  // se llene un hueco todavía no cuentan: no salen.
  const events: HouseEvent[] = [];
  for (const evento of deps.book.known().reverse()) {
    if (noCuentan.has(evento.id)) continue;
    // Un suceso de una **versión más nueva** (un `kind` que esta versión no
    // conoce) no sale: esta versión no sabe qué pasó y no lo inventa. Se mira
    // el **registro**, no el `code` del reductor: un `kind` que esta versión
    // conoce sigue saliendo, aunque otro reductor no lo conozca.
    if (isNewerKind("house", evento.kind)) continue;
    events.push(sucesoDe(evento, deps.state ?? null));
  }

  // En local el historial entero cabe: no hay páginas.
  return { events, next: null };
}

/**
 * El texto corto en castellano de un suceso del historial: lo que se ve en la
 * fila del historial.
 *
 * Los textos son los **mismos** que da `describeEvent` (de `core/src/events.ts`):
 * esta función **los reutiliza**, no escribe los suyos.
 */
export function describeHouseEvent(event: HouseEvent): string {
  // Los textos son los del núcleo: aquí no hay otra tabla (los `kind` nuevos
  // de la maquinaria ya están en `TEXTOS`, con su texto o vacíos).
  return describeEvent(event);
}

/**
 * El suceso del historial de un evento del libro.
 */
function sucesoDe(evento: Event, estado: HouseState | null): HouseEvent {
  return {
    id: evento.id,
    // El `kind` del libro es una cadena: el del suceso es uno de los que
    // conoce el núcleo (los de la casa y los de la maquinaria local van en
    // `HouseEventKind`).
    kind: evento.kind as HouseEventKind,
    actor: actorDe(evento.author, estado),
    data: datosDe(evento.data, evento, estado),
    createdAt: new Date(evento.at).toISOString(),
  };
}

/**
 * El actor de un suceso: quien lo hizo, si es de la casa.
 *
 * Sin el estado de la casa no se sabe si el autor es de la casa: el actor
 * sale con el nombre vacío (no se inventa que se fue de la casa).
 */
function actorDe(autor: string, estado: HouseState | null): HouseEventActor | null {
  if (estado === null) {
    return { userId: autor, username: "", name: SIN_NOMBRE };
  }
  const miembro = estado.members[autor];
  // El autor no es de la casa (o ya se fue de la casa): el actor es `null`
  // (como cuando lo hizo el servidor).
  if (miembro === undefined) return null;
  return {
    userId: miembro.personId,
    // En local no hay nombre de usuario: la persona es su id.
    username: "",
    // El nombre que tiene la persona **ahora** en la casa: si todavía no ha
    // firmado su nombre, el texto dice «Alguien».
    name: nombreDeLaPersona(autor, estado),
  };
}

/**
 * Los datos del suceso: los del evento, **solo** los que el `HouseEvent`
 * admite y cada uno con su tipo (si el del evento no es del tipo esperado, no
 * se copia).
 *
 * Los sucesos que hablan de **una persona** llevan su nombre: el que tiene
 * **ahora** en el estado de la casa (en local el nombre llega con el
 * `member_profile` de cada persona, no con el suceso). Si todavía no ha
 * firmado su nombre, el nombre es «Alguien».
 */
function datosDe(datos: unknown, evento: Event, estado: HouseState | null): HouseEvent["data"] {
  const copia: HouseEvent["data"] = {};
  // El nombre: el del evento (el que no lo trae, no lo trae: nada se inventa).
  const nombre = textoDe(datos, "name");
  if (nombre !== undefined) copia.name = nombre;
  const username = textoDe(datos, "username");
  if (username !== undefined) copia.username = username;
  const userId = textoDe(datos, "userId");
  if (userId !== undefined) copia.userId = userId;
  const amountCents = numeroDe(datos, "amountCents");
  if (amountCents !== undefined) copia.amountCents = amountCents;
  const category = categoriaDe(datos);
  if (category !== undefined) copia.category = category;
  const period = textoDe(datos, "period");
  if (period !== undefined) copia.period = period;
  const role = rolDe(datos);
  if (role !== undefined) copia.role = role;
  const via = viaDe(datos);
  if (via !== undefined) copia.via = via;
  const count = numeroDe(datos, "count");
  if (count !== undefined) copia.count = count;
  const isTreasurer = booleanoDe(datos, "isTreasurer");
  if (isTreasurer !== undefined) copia.isTreasurer = isTreasurer;
  const participates = booleanoDe(datos, "participates");
  if (participates !== undefined) copia.participates = participates;
  const demoteTo = demoteToDe(datos);
  if (demoteTo !== undefined) copia.demoteTo = demoteTo;
  const allocations = allocationsDe(datos);
  if (allocations !== undefined) copia.allocations = allocations;
  const expenseId = expenseIdDe(datos);
  if (expenseId !== undefined) copia.expenseId = expenseId;
  const expenseName = textoDe(datos, "expenseName");
  if (expenseName !== undefined) copia.expenseName = expenseName;
  const oldName = textoDe(datos, "oldName");
  if (oldName !== undefined) copia.oldName = oldName;
  const newName = textoDe(datos, "newName");
  if (newName !== undefined) copia.newName = newName;
  const target = targetDe(datos);
  if (target !== undefined) copia.target = target;
  // Los sucesos que hablan de una persona: su nombre sale del **estado** de
  // la casa (el que tiene ahora), no del suceso.
  const persona = personaDelSuceso(evento);
  if (persona !== null) copia.name = nombreDeLaPersona(persona, estado);
  return copia;
}

/**
 * El nombre de la persona de un suceso: el que tiene **ahora** en el estado de
 * la casa y, si todavía no ha llegado ninguno, «Alguien».
 */
function nombreDeLaPersona(persona: string, estado: HouseState | null): string {
  const nombre = estado === null ? null : estado.members[persona]?.name ?? null;
  return nombre ?? SIN_NOMBRE;
}

/**
 * Los sucesos que hablan de **una persona**: de dónde sale su id.
 *
 * Los que no están aquí no hablan de ninguna persona (o la llevan en otro
 * sitio: su texto no usa «{persona}»).
 */
const PERSONA_EN: Record<string, "personId" | "userId"> = {
  member_added: "personId",
  member_joined: "personId",
  member_removed: "personId",
  member_left: "personId",
  demotion_scheduled: "personId",
  demotion_cancelled: "personId",
  member_role_changed: "personId",
  member_treasurer_changed: "personId",
  member_participation_changed: "personId",
  member_surplus_changed: "personId",
  responsibility_changed: "personId",
  income_updated: "personId",
  person_rekeyed: "personId",
  contribution_created: "userId",
  payment_plan_created: "userId",
  payment_plan_cancelled: "userId",
  refund_created: "userId",
};

/**
 * La persona de la que habla un suceso, o `null` si el suceso no habla de
 * ninguna.
 *
 * Los sucesos que hablan de una persona la llevan en sus datos (`personId` o
 * `userId`, según el suceso).
 */
function personaDelSuceso(evento: Event): string | null {
  const campo = PERSONA_EN[evento.kind];
  if (campo === undefined) return null;
  return textoDe(evento.data, campo) ?? null;
}

/**
 * Apunta en el conjunto los eventos que el reductor rechazó **con un motivo**.
 *
 * `unknown_kind` no es un motivo: solo dice que ese reductor no conoce ese
 * tipo de suceso (el otro reductor es el que dice si el evento vale).
 */
function anota(noCuentan: Set<string>, rechazados: RejectedEvent[]): void {
  for (const rechazado of rechazados) {
    if (rechazado.code === "unknown_kind") continue;
    noCuentan.add(rechazado.event.id);
  }
}

/** Un texto de los datos de un evento, o `undefined` si no es una cadena. */
function textoDe(datos: unknown, campo: string): string | undefined {
  if (typeof datos !== "object" || datos === null) return undefined;
  const valor: unknown = Reflect.get(datos, campo);
  return typeof valor === "string" ? valor : undefined;
}

/** Un número de los datos de un evento, o `undefined` si no es un número. */
function numeroDe(datos: unknown, campo: string): number | undefined {
  if (typeof datos !== "object" || datos === null) return undefined;
  const valor: unknown = Reflect.get(datos, campo);
  return typeof valor === "number" && Number.isFinite(valor) ? valor : undefined;
}

/** Un booleano de los datos de un evento, o `undefined` si no es un booleano. */
function booleanoDe(datos: unknown, campo: string): boolean | undefined {
  if (typeof datos !== "object" || datos === null) return undefined;
  const valor: unknown = Reflect.get(datos, campo);
  return typeof valor === "boolean" ? valor : undefined;
}

/** La categoría de los datos de un evento, o `undefined` si no es de las tres. */
function categoriaDe(datos: unknown): Category | undefined {
  const valor = textoDe(datos, "category");
  if (valor === "fixed" || valor === "variable" || valor === "assigned") return valor;
  return undefined;
}

/** El rol de los datos de un evento, o `undefined` si no es de los tres. */
function rolDe(datos: unknown): Role | undefined {
  const valor = textoDe(datos, "role");
  if (valor === "admin" || valor === "editor" || valor === "member") return valor;
  return undefined;
}

/** Si la persona entra con una invitación, o `undefined` si no lo dice. */
function viaDe(datos: unknown): "invite" | undefined {
  return textoDe(datos, "via") === "invite" ? "invite" : undefined;
}

/** A qué rol baja la persona, o `undefined` si no lo dice. */
function demoteToDe(datos: unknown): "editor" | "member" | "removed" | undefined {
  const valor = textoDe(datos, "demoteTo");
  if (valor === "editor" || valor === "member" || valor === "removed") return valor;
  return undefined;
}

/** Qué se corrige (un gasto o un cargo), o `undefined` si no lo dice. */
function targetDe(datos: unknown): "expense" | "charge" | undefined {
  const valor = textoDe(datos, "target");
  if (valor === "expense" || valor === "charge") return valor;
  return undefined;
}

/** El gasto al que pertenece el suceso, o `undefined` si no lo dice. */
function expenseIdDe(datos: unknown): string | null | undefined {
  if (typeof datos !== "object" || datos === null) return undefined;
  const valor: unknown = Reflect.get(datos, "expenseId");
  if (valor === null) return null;
  return typeof valor === "string" ? valor : undefined;
}

/**
 * El reparto de los datos de un evento, o `undefined` si no es una lista de
 * partes (cada una con su `userId` y su peso).
 */
function allocationsDe(datos: unknown): { userId: string; weight: number }[] | undefined {
  if (typeof datos !== "object" || datos === null) return undefined;
  const valor: unknown = Reflect.get(datos, "allocations");
  if (!Array.isArray(valor)) return undefined;
  const partes: { userId: string; weight: number }[] = [];
  for (const parte of valor) {
    const userId = textoDe(parte, "userId");
    const weight = numeroDe(parte, "weight");
    if (userId === undefined || weight === undefined) return undefined;
    partes.push({ userId, weight });
  }
  return partes;
}

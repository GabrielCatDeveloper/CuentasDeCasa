// El catálogo de gastos de una casa: los conceptos que se gastan y, en los
// `assigned`, quién paga qué parte.
// Las reglas son las del servidor de Deno (ver
// `../Server/src/modules/expenses/routes.ts`): solo un editor o un admin toca
// el catálogo; el reparto es solo de los `assigned` y solo de gente de la casa
// (y cada persona una sola vez); los responsables son solo de los `fixed` y los
// `variable` (también sin repetir); el margen es solo de los `variable` y van
// los dos o ninguno; las temporadas de precios son solo de los `variable` y no
// pueden compartir meses; la categoría de un gasto no se puede cambiar.
// Un evento que no vale **no cuenta**: se queda en el libro y `Book.fold` lo
// apunta en `book.rejected` con su `code` (para depurar).
import { type Allocation, type Expense, type ExpenseSplit } from "../types.ts";
import { type Book, NOOP, Rejected } from "./book.ts";
import { seasonsOverlap } from "./domain/plan-pago.ts";
import { type Event } from "./events.ts";
import { type HouseState } from "./house.ts";
import { emptyNameCorrectionState, type NameCorrectionState } from "./name-corrections.ts";

/** La categoría de un gasto: fijo, variable o asignado. */
export type ExpenseCategory = "fixed" | "variable" | "assigned";

/** Cada cuánto se repite un gasto. */
export type ExpenseFrequency =
  | "monthly"
  | "bimonthly"
  | "quarterly"
  | "semiannual"
  | "yearly"
  | "once";

/** Una parte del reparto de un gasto: quién es y con qué peso. */
export interface ExpenseAllocation {
  /** El `personId` de la persona. */
  personId: string;
  /** Su peso en el reparto. */
  weight: number;
  /** Qué porcentaje le toca (solo para mostrar). */
  percent: number;
}

/** El estado de una persona respecto de ser responsable de un gasto. */
export type ExpenseResponsibilityStatus = "pending" | "accepted" | "rejected";

/** Un responsable de un gasto, con su estado. */
export interface ExpenseResponsible {
  /** El `personId` de la persona. */
  personId: string;
  /** Su nombre (si lo trajo el evento). */
  name: string | null;
  /** Su estado. */
  status: ExpenseResponsibilityStatus;
}

/** Una temporada de precios de un gasto, tal y como la ve el estado plegado. */
export interface HouseExpenseSeason {
  /** El mes en que empieza la temporada (1-12). */
  fromMonth: number;
  /** El mes en que acaba la temporada (1-12). */
  toMonth: number;
  /** El previsto de la temporada, en céntimos. */
  amountCents: number;
  /** El margen orientativo de la temporada: null si no lo tiene. */
  estimateMinCents: number | null;
  /** El margen orientativo de la temporada: null si no lo tiene. */
  estimateMaxCents: number | null;
}

/** Un gasto de la casa, tal y como lo ve el estado plegado. */
export interface HouseExpense {
  /** El id del gasto (un UUID v4). */
  expenseId: string;
  /** Su categoría. */
  category: ExpenseCategory;
  /** Su nombre. */
  name: string;
  /** Su importe, en céntimos. */
  amountCents: number;
  /** Cada cuánto se repite. */
  frequency: ExpenseFrequency;
  /** El mes en el que empieza ("YYYY-MM"). */
  startPeriod: string;
  /** Si está activo. */
  active: boolean;
  /** Cuándo se creó (el `at` del evento), en milisegundos desde 1970. */
  createdAt: number;
  /** El reparto: solo lo llevan los `assigned`. */
  allocations: ExpenseAllocation[];
  /**
   * Cómo se reparte este gasto: por ingresos (`"income"`) o por porcentajes
   * (`"shares"`).
   */
  split: ExpenseSplit;
  /** Quién responde de este gasto: `"all"` o `"chosen"`. */
  responsibleMode: "all" | "chosen";
  /** Los responsables, con su estado. */
  responsibles: ExpenseResponsible[];
  /** El margen orientativo de un variable: `null` si no lo tiene. */
  estimateMinCents: number | null;
  /** El margen orientativo de un variable: `null` si no lo tiene. */
  estimateMaxCents: number | null;
  /** Las temporadas de precios del gasto (solo las tienen los `variable`). */
  seasons: HouseExpenseSeason[];
}

/** El estado del catálogo de gastos de una casa. */
export interface ExpenseState {
  /** Los gastos, por id. */
  expenses: Record<string, HouseExpense>;
  /**
   * Los gastos **borrados**: por id (y cuándo se borraron).
   *
   * Hace falta para saber si un borrado es lo mismo hecho dos veces (que no
   * tiene efecto) o un gasto que nunca existió (que es un rechazo).
   */
  deleted: Record<string, number>;
}

/**
 * El estado inicial del catálogo (antes de plegar nada).
 *
 * Cada llamada da un estado **nuevo**: el de antes no se toca nunca.
 */
export function emptyExpenseState(): ExpenseState {
  return { expenses: {}, deleted: {} };
}

/**
 * Pliega el catálogo de gastos de una casa y devuelve su estado.
 *
 * `houseState` es el estado **de la casa** (el que da `foldHouse`): hace
 * falta para saber quién es admin o editor, y quién es de la casa.
 *
 * Un evento que no vale **no cuenta**: se queda en el libro y se apunta en
 * `book.rejected` con su `code` (lo hace `Book.fold`).
 */
export function foldExpenses(book: Book, houseState: HouseState): ExpenseState {
  const reductor = (estado: ExpenseState, evento: Event): ExpenseState => {
    const permiso = canEmitExpense(houseState, evento.kind, evento.author, evento.data);
    if (permiso !== true) throw new Rejected(permiso);
    switch (evento.kind) {
      case "expense_created":
        return creaGasto(estado, evento, houseState);
      case "expense_updated":
        return cambiaGasto(estado, evento, houseState);
      case "expense_deleted":
        return borraGasto(estado, evento);
      case "allocations_updated":
        return reparteGasto(estado, evento, houseState);
      default:
        // Un tipo de evento que este catálogo no conoce: no cuenta (qué tipos
        // de evento hay lo decide otra cosa, aquí no se decide).
        throw new Rejected("unknown_kind");
    }
  };
  return book.fold(reductor, emptyExpenseState());
}

/**
 * Un gasto tal y como lo ve quien pregunta: el gasto entero con el reparto y
 * los responsables ya calculados.
 *
 * `members` son los miembros de la casa (para sus nombres). `houseState` es
 * el estado de la casa.
 *
 * `correctionState` es el estado de las correcciones de nombre: el gasto
 * enseña la corrección **pendiente** que tiene (la que otra persona de la
 * casa tiene que aprobar), o `null` si no tiene ninguna.
 */
export function expenseOut(
  expense: HouseExpense,
  houseState: HouseState,
  correctionState: NameCorrectionState = emptyNameCorrectionState(),
): Expense {
  const pesos = expense.allocations.reduce((total, parte) => total + parte.weight, 0);
  const allocations: Allocation[] = [...expense.allocations]
    .sort(porPersonId)
    .map((parte) => ({
      userId: parte.personId,
      // En local no hay nombre de usuario: la persona es su id.
      username: "",
      name: nombreDe(houseState, parte.personId),
      weight: parte.weight,
      // El porcentaje es solo para mostrar (y con dos decimales, como el servidor).
      percent: pesos > 0 ? Math.round((parte.weight * 10000) / pesos) / 100 : 0,
    }));
  const responsibles = [...expense.responsibles]
    .sort(porPersonId)
    .map((responsable) => ({
      userId: responsable.personId,
      username: "",
      name: nombreDe(houseState, responsable.personId),
      status: responsable.status,
    }));
  return {
    id: expense.expenseId,
    category: expense.category,
    name: expense.name,
    amountCents: expense.amountCents,
    frequency: expense.frequency,
    startPeriod: expense.startPeriod,
    active: expense.active,
    createdAt: new Date(expense.createdAt).toISOString(),
    allocations,
    split: expense.split,
    responsibleMode: expense.responsibleMode,
    responsibles,
    estimateMinCents: expense.estimateMinCents,
    estimateMaxCents: expense.estimateMaxCents,
    // Las temporadas de precios del gasto, tal y como se guardan.
    seasons: expense.seasons.map((temporada) => ({
      fromMonth: temporada.fromMonth,
      toMonth: temporada.toMonth,
      amountCents: temporada.amountCents,
      estimateMinCents: temporada.estimateMinCents,
      estimateMaxCents: temporada.estimateMaxCents,
    })),
    // La corrección del nombre de lo pagado que tiene este gasto pendiente de
    // que la apruebe otra persona de la casa (o `null` si no tiene ninguna).
    pendingNameCorrection: pendienteDelGasto(expense.expenseId, correctionState),
    // Lo que se sugiere es lo de los precios (de L5.12): aquí no hay nada.
    suggestedAmountCents: null,
  };
}

/**
 * La corrección de nombre **pendiente** de un gasto (o `null` si no tiene
 * ninguna): lo que el gasto enseña es lo que hay que aprobar.
 */
function pendienteDelGasto(
  expenseId: string,
  correcciones: NameCorrectionState,
): { id: string; newName: string } | null {
  for (const correccion of Object.values(correcciones.corrections)) {
    if (correccion.status !== "pending") continue;
    if (correccion.expenseId !== expenseId) continue;
    return { id: correccion.correctionId, newName: correccion.newName };
  }
  return null;
}

/**
 * Dice si quien firma puede emitir ese evento sobre el catálogo de gastos.
 *
 * Devuelve `true` o el **`code`** del error: `"not_admin"`, `"not_editor"` o
 * `"not_member"`.
 */
export function canEmitExpense(
  houseState: HouseState,
  kind: string,
  author: string,
  _data: Record<string, unknown>,
): true | string {
  switch (kind) {
    case "expense_created":
    case "expense_updated":
    case "expense_deleted":
    case "allocations_updated": {
      // El catálogo de gastos es de los editors y los admins (como en el
      // servidor, donde estas rutas piden rol `editor`).
      const miembro = houseState.members[author];
      if (miembro === undefined) return "not_member";
      if (miembro.role === "member") return "not_editor";
      return true;
    }
    default:
      // Un tipo de evento que este catálogo no conoce: que lo valide otra cosa.
      return true;
  }
}

/**
 * Crea un gasto (el `expense_created`).
 *
 * Todas las reglas son las del servidor: el reparto solo lo llevan los
 * `assigned` y lo necesitan, los responsables solo los `fixed` y los
 * `variable`, el margen solo los `variable` (y van los dos o ninguno) y el
 * importe es un entero que no es negativo.
 */
function creaGasto(
  estado: ExpenseState,
  evento: Event,
  houseState: HouseState,
): ExpenseState {
  const expenseId = textoDe(evento.data, "expenseId");
  if (expenseId === null) throw new Rejected("expense_not_found");
  // Un gasto con ese id ya está en el catálogo: no hay dos.
  if (Object.hasOwn(estado.expenses, expenseId)) throw new Rejected("expense_not_found");

  const category = categoriaDe(evento.data);
  if (category === null) throw new Rejected("expense_not_found");

  // El reparto: solo lo llevan los `assigned` y lo necesitan.
  const reparto = listaDe(evento.data, "allocations");
  if (category === "assigned") {
    if (reparto === null || reparto.length === 0) throw new Rejected("not_assigned");
  } else if (reparto !== null && reparto.length > 0) {
    // Un gasto que no es `assigned` no lleva reparto. La regla se mira por el
    // **valor**: un reparto de verdad no puede ser de un gasto que no lo lleva
    // (el suceso no vale), pero un campo de más que no trae nada se ignora (un
    // campo que no se conoce no rechaza el evento).
    throw new Rejected("not_assigned");
  }

  // Los responsables: solo los llevan los `fixed` y los `variable`.
  const listaResponsables = listaDe(evento.data, "responsibles");
  if (category === "assigned" && trae(evento.data, "responsibles")) {
    throw new Rejected("not_assigned");
  }
  if (trae(evento.data, "responsibles") && listaResponsables === null) {
    throw new Rejected("responsible_not_member");
  }

  // En el reparto solo puede haber gente de la casa, y cada persona una vez.
  const partes = reparto === null ? [] : repartoDe(reparto, houseState);

  // En los responsables solo puede haber gente de la casa, y sin repetir.
  const responsibles = listaResponsables === null
    ? participantes(houseState)
    : responsablesDe(listaResponsables, houseState);

  // El margen: solo lo llevan los `variable`, y van los dos o ninguno.
  const margen = margenDe(evento.data, category) ?? { min: null, max: null };

  // Las temporadas de precios: solo las tienen los `variable`.
  const temporadas = temporadasDe(evento.data, category) ?? [];

  const amountCents = numeroDe(evento.data, "amountCents");
  if (amountCents === null || !Number.isInteger(amountCents) || amountCents < 0) {
    throw new Rejected("expense_not_found");
  }

  const name = textoDe(evento.data, "name");
  if (name === null || name.length === 0) throw new Rejected("expense_not_found");

  const frequency = frecuenciaDe(evento.data);
  if (frequency === null) throw new Rejected("expense_not_found");

  const startPeriod = periodoDe(evento.data);
  if (startPeriod === null) throw new Rejected("expense_not_found");

  // El reparto del gasto: el que trae el suceso o, si no, el de por defecto de
  // la casa para su categoría.
  const split = splitDe(evento.data, category, houseState);

  const gasto: HouseExpense = {
    expenseId,
    category,
    name,
    amountCents,
    frequency,
    startPeriod,
    active: true,
    createdAt: evento.at,
    allocations: conPorcentajes(partes),
    split,
    // Con lista de responsables el gasto es de los elegidos; sin ella, de todos.
    responsibleMode: listaResponsables === null ? "all" : "chosen",
    responsibles,
    estimateMinCents: margen.min,
    estimateMaxCents: margen.max,
    seasons: temporadas,
  };
  return { ...estado, expenses: { ...estado.expenses, [expenseId]: gasto } };
}

/**
 * Cambia un gasto (el `expense_updated`).
 *
 * La categoría no se puede cambiar. El reparto y los responsables, si vienen,
 * sustituyen los enteros; el margen solo lo llevan los `variable`.
 */
function cambiaGasto(
  estado: ExpenseState,
  evento: Event,
  houseState: HouseState,
): ExpenseState {
  const expenseId = textoDe(evento.data, "expenseId");
  if (expenseId === null) throw new Rejected("expense_not_found");
  const actual = estado.expenses[expenseId];
  if (actual === undefined) throw new Rejected("expense_not_found");

  // La categoría de un gasto no se puede cambiar. Un `category` de más se
  // ignora si es el mismo y se rechaza si quiere cambiarlo: la regla se mira
  // por el **valor**, no por su presencia (un campo que no se conoce no
  // rechaza el evento).
  if (trae(evento.data, "category")) {
    const nueva = categoriaDe(evento.data);
    if (nueva === null || nueva !== actual.category) throw new Rejected("expense_not_found");
  }

  let name = actual.name;
  if (trae(evento.data, "name")) {
    const nuevo = textoDe(evento.data, "name");
    if (nuevo === null || nuevo.length === 0) throw new Rejected("expense_not_found");
    name = nuevo;
  }

  let amountCents = actual.amountCents;
  if (trae(evento.data, "amountCents")) {
    const nuevo = numeroDe(evento.data, "amountCents");
    if (nuevo === null || !Number.isInteger(nuevo) || nuevo < 0) {
      throw new Rejected("expense_not_found");
    }
    amountCents = nuevo;
  }

  let frequency = actual.frequency;
  if (trae(evento.data, "frequency")) {
    const nuevo = frecuenciaDe(evento.data);
    if (nuevo === null) throw new Rejected("expense_not_found");
    frequency = nuevo;
  }

  let startPeriod = actual.startPeriod;
  if (trae(evento.data, "startPeriod")) {
    const nuevo = periodoDe(evento.data);
    if (nuevo === null) throw new Rejected("expense_not_found");
    startPeriod = nuevo;
  }

  let active = actual.active;
  if (trae(evento.data, "active")) {
    const nuevo = booleanoDe(evento.data, "active");
    if (nuevo === null) throw new Rejected("expense_not_found");
    active = nuevo;
  }

  // El reparto del gasto: si viene, cambia; si no, el gasto se queda con el
  // que tenía.
  let split = actual.split;
  if (trae(evento.data, "split")) {
    const valor = textoDe(evento.data, "split");
    if (valor !== "income" && valor !== "shares") throw new Rejected("validation");
    // Los `assigned` llevan su propio reparto (sus pesos): por porcentajes, siempre.
    split = actual.category === "assigned" ? "shares" : valor;
  }

  // El reparto, si viene, sustituye el entero (y solo lo tienen los `assigned`).
  let allocations = actual.allocations;
  if (trae(evento.data, "allocations")) {
    const lista = listaDe(evento.data, "allocations");
    if (actual.category === "assigned") {
      if (lista === null) throw new Rejected("allocation_not_member");
      allocations = conPorcentajes(repartoDe(lista, houseState));
    } else if (lista !== null && lista.length > 0) {
      // Un gasto que no es `assigned` no lleva reparto. La regla se mira por el
      // **valor**: un reparto de verdad no puede ser de un gasto que no lo lleva
      // (el suceso no vale), pero un campo de más que no trae nada se ignora.
      throw new Rejected("not_assigned");
    }
  }

  // Los responsables, si vienen, sustituyen la lista (y solo los llevan los
  // `fixed` y los `variable`). Si no vienen, no se tocan ni ellos ni el modo.
  let responsibles = actual.responsibles;
  let responsibleMode = actual.responsibleMode;
  if (trae(evento.data, "responsibles")) {
    // Un `assigned` lleva su reparto, no responsables: no se le cambian.
    if (actual.category === "assigned") throw new Rejected("not_assigned");
    if (Reflect.get(evento.data, "responsibles") === null) {
      // Volver al modo "all": los responsables son los que participan.
      responsibleMode = "all";
      responsibles = participantes(houseState);
    } else {
      const lista = listaDe(evento.data, "responsibles");
      if (lista === null) throw new Rejected("responsible_not_member");
      responsibles = responsablesDe(lista, houseState);
      responsibleMode = "chosen";
    }
  }

  // El margen, si viene, es de los `variable` y van los dos.
  let estimateMinCents = actual.estimateMinCents;
  let estimateMaxCents = actual.estimateMaxCents;
  const margen = margenDe(evento.data, actual.category);
  if (margen !== null) {
    estimateMinCents = margen.min;
    estimateMaxCents = margen.max;
  }

  // Las temporadas, si vienen, sustituyen la lista entera (con `[]` se quitan
  // todas; si no vienen, el gasto se queda con las que tenía).
  let seasons = actual.seasons;
  const temporadas = temporadasDe(evento.data, actual.category);
  if (temporadas !== null) seasons = temporadas;

  const actualizado: HouseExpense = {
    ...actual,
    name,
    amountCents,
    frequency,
    startPeriod,
    active,
    allocations,
    split,
    responsibles,
    responsibleMode,
    estimateMinCents,
    estimateMaxCents,
    seasons,
  };
  return { ...estado, expenses: { ...estado.expenses, [expenseId]: actualizado } };
}

/**
 * Borra un gasto (el `expense_deleted`).
 *
 * Si el gasto **ya estaba borrado**, el borrado no tiene efecto (lo mismo
 * hecho dos veces). Si nunca existió, es un rechazo.
 */
function borraGasto(estado: ExpenseState, evento: Event): ExpenseState {
  const expenseId = textoDe(evento.data, "expenseId");
  if (expenseId === null) throw new Rejected("expense_not_found");
  if (!Object.hasOwn(estado.expenses, expenseId)) {
    if (Object.hasOwn(estado.deleted, expenseId)) throw new Rejected(NOOP);
    throw new Rejected("expense_not_found");
  }
  const expenses = { ...estado.expenses };
  delete expenses[expenseId];
  return {
    ...estado,
    expenses,
    deleted: { ...estado.deleted, [expenseId]: evento.at },
  };
}

/**
 * Cambia el reparto de un gasto (el `allocations_updated`).
 *
 * Solo lo tienen los `assigned`, y el reparto nuevo es de gente de la casa y
 * sin repetir.
 */
function reparteGasto(
  estado: ExpenseState,
  evento: Event,
  houseState: HouseState,
): ExpenseState {
  const expenseId = textoDe(evento.data, "expenseId");
  if (expenseId === null) throw new Rejected("expense_not_found");
  const actual = estado.expenses[expenseId];
  if (actual === undefined) throw new Rejected("expense_not_found");
  if (actual.category !== "assigned") throw new Rejected("not_assigned");
  const lista = listaDe(evento.data, "allocations");
  if (lista === null) throw new Rejected("allocation_not_member");
  const actualizado: HouseExpense = {
    ...actual,
    allocations: conPorcentajes(repartoDe(lista, houseState)),
  };
  return { ...estado, expenses: { ...estado.expenses, [expenseId]: actualizado } };
}

/**
 * El reparto de un evento: la lista de partes, con su peso.
 *
 * En el reparto solo puede haber gente de la casa y cada persona una sola vez
 * (si no, el evento no cuenta).
 */
function repartoDe(
  lista: unknown[],
  houseState: HouseState,
): { personId: string; weight: number }[] {
  const vistas = new Set<string>();
  const partes: { personId: string; weight: number }[] = [];
  for (const entrada of lista) {
    const personId = textoDe(entrada, "personId");
    if (personId === null) throw new Rejected("allocation_not_member");
    if (vistas.has(personId)) throw new Rejected("allocation_not_member");
    if (!Object.hasOwn(houseState.members, personId)) {
      throw new Rejected("allocation_not_member");
    }
    const weight = numeroDe(entrada, "weight");
    if (weight === null || !Number.isInteger(weight) || weight < 1) {
      throw new Rejected("allocation_not_member");
    }
    vistas.add(personId);
    partes.push({ personId, weight });
  }
  return partes;
}

/**
 * Los responsables de un evento: la lista de personas, sin repetir.
 *
 * En los responsables solo puede haber gente de la casa (si no, el evento no
 * cuenta). Todos nacen `pending`: el que decide el estado es otro suceso.
 */
function responsablesDe(
  lista: unknown[],
  houseState: HouseState,
): ExpenseResponsible[] {
  const vistas = new Set<string>();
  const responsibles: ExpenseResponsible[] = [];
  for (const entrada of lista) {
    // Los responsables son una lista de ids (como en el servidor); también se
    // acepta un objeto con su `personId`.
    const personId = typeof entrada === "string" ? entrada : textoDe(entrada, "personId");
    if (personId === null) throw new Rejected("responsible_not_member");
    if (vistas.has(personId)) throw new Rejected("responsible_not_member");
    if (!Object.hasOwn(houseState.members, personId)) {
      throw new Rejected("responsible_not_member");
    }
    vistas.add(personId);
    responsibles.push({
      personId,
      name: houseState.members[personId].name,
      status: "pending",
    });
  }
  return responsibles;
}

/** Los que participan en el reparto de la casa: los responsables del modo "all". */
function participantes(houseState: HouseState): ExpenseResponsible[] {
  const responsibles: ExpenseResponsible[] = [];
  for (const [personId, miembro] of Object.entries(houseState.members)) {
    if (!miembro.participates) continue;
    responsibles.push({ personId, name: miembro.name, status: "pending" });
  }
  return responsibles.sort(porPersonId);
}

/**
 * El margen de un evento: el mínimo y el máximo (los dos o ninguno).
 *
 * `null` si el evento no trae margen (el gasto se queda con el que tenía).
 * El margen solo lo llevan los `variable`: si el gasto no lo es, el evento no
 * cuenta (`not_assigned`).
 */
function margenDe(
  datos: unknown,
  category: ExpenseCategory,
): { min: number | null; max: number | null } | null {
  const traeMin = trae(datos, "estimateMinCents");
  const traeMax = trae(datos, "estimateMaxCents");
  // El evento no trae margen: el gasto se queda con el que tenía.
  if (!traeMin && !traeMax) return null;
  // Van los dos o ninguno.
  if (traeMin !== traeMax) throw new Rejected("not_assigned");
  const min = numeroDe(datos, "estimateMinCents");
  const max = numeroDe(datos, "estimateMaxCents");
  // Los dos a null: el gasto no tiene margen (y eso no es cosa de los variables).
  if (min === null && max === null) return { min: null, max: null };
  if (min === null || max === null) throw new Rejected("not_assigned");
  if (category !== "variable") throw new Rejected("not_assigned");
  if (!Number.isInteger(min) || !Number.isInteger(max) || min < 0 || max < 0) {
    throw new Rejected("not_assigned");
  }
  return { min, max };
}

/**
 * Las temporadas de precios de un evento: la lista de temporadas, o `null` si
 * el evento no trae temporadas (el gasto se queda con las que tenía).
 *
 * Las reglas son las del servidor: solo los gastos `variable` tienen
 * temporadas, cada una con los meses del 1 al 12, un importe entero de entre 1
 * y 100.000.000 y un margen que va de dos en dos; no puede haber más de seis
 * ni dos que compartan un mes.
 */
function temporadasDe(
  datos: unknown,
  category: ExpenseCategory,
): HouseExpenseSeason[] | null {
  // El evento no trae temporadas: el gasto se queda con las que tenía.
  if (!trae(datos, "seasons")) return null;
  const lista = listaDe(datos, "seasons");
  // Las temporadas tienen que ser una lista.
  if (lista === null) throw new Rejected("validation");
  // Solo los gastos variables tienen temporadas (una lista vacía no es ninguna).
  if (lista.length > 0 && category !== "variable") throw new Rejected("seasons_only_variable");
  const temporadas: HouseExpenseSeason[] = [];
  for (const entrada of lista) {
    temporadas.push(temporadaDe(entrada));
  }
  // Como mucho seis temporadas.
  if (temporadas.length > 6) throw new Rejected("validation");
  // Y dos temporadas no pueden compartir un mes (si lo hicieran, el previsto de
  // ese mes dependería de cuál de las dos se mirase).
  if (seasonsOverlap(temporadas)) throw new Rejected("validation");
  // Se guardan ordenadas por el mes en que empiezan (como en el servidor).
  return [...temporadas].sort(porFromMonth);
}

/**
 * Una temporada de un evento: sus meses, su previsto y su margen.
 *
 * Los meses van del 1 al 12, el previsto es un entero de entre 1 y
 * 100.000.000 y el margen va los dos o ninguno (y el mínimo no puede ser mayor
 * que el máximo).
 */
function temporadaDe(entrada: unknown): HouseExpenseSeason {
  const fromMonth = numeroDe(entrada, "fromMonth");
  const toMonth = numeroDe(entrada, "toMonth");
  if (
    fromMonth === null || toMonth === null ||
    !Number.isInteger(fromMonth) || !Number.isInteger(toMonth) ||
    fromMonth < 1 || fromMonth > 12 || toMonth < 1 || toMonth > 12
  ) {
    throw new Rejected("validation");
  }
  const amountCents = numeroDe(entrada, "amountCents");
  if (
    amountCents === null || !Number.isInteger(amountCents) ||
    amountCents < 1 || amountCents > 100_000_000
  ) {
    throw new Rejected("validation");
  }
  // El margen de la temporada: los dos o ninguno.
  const min = numeroDe(entrada, "estimateMinCents");
  const max = numeroDe(entrada, "estimateMaxCents");
  if ((min === null) !== (max === null)) throw new Rejected("validation");
  if (min !== null && max !== null) {
    if (!Number.isInteger(min) || !Number.isInteger(max)) throw new Rejected("validation");
    if (min < 0 || min > 100_000_000 || max < 0 || max > 100_000_000) {
      throw new Rejected("validation");
    }
    // El mínimo no puede ser mayor que el máximo.
    if (min > max) throw new Rejected("validation");
  }
  return {
    fromMonth,
    toMonth,
    amountCents,
    estimateMinCents: min,
    estimateMaxCents: max,
  };
}

/** El reparto con el porcentaje que le toca a cada parte (solo para mostrar). */
function conPorcentajes(partes: { personId: string; weight: number }[]): ExpenseAllocation[] {
  const pesos = partes.reduce((total, parte) => total + parte.weight, 0);
  return partes.map((parte) => ({
    personId: parte.personId,
    weight: parte.weight,
    percent: pesos > 0 ? Math.round((parte.weight * 10000) / pesos) / 100 : 0,
  }));
}

/** Ordena por `personId`: el mismo orden en todos los dispositivos. */
function porPersonId(a: { personId: string }, b: { personId: string }): number {
  return a.personId < b.personId ? -1 : a.personId > b.personId ? 1 : 0;
}

/** Ordena por el mes en que empieza la temporada: el mismo orden en todos los dispositivos. */
function porFromMonth(a: HouseExpenseSeason, b: HouseExpenseSeason): number {
  return a.fromMonth < b.fromMonth ? -1 : a.fromMonth > b.fromMonth ? 1 : 0;
}

/** El nombre del miembro de la casa, o `""` si no se sabe. */
function nombreDe(houseState: HouseState, personId: string): string {
  const miembro = houseState.members[personId];
  if (miembro === undefined) return "";
  return miembro.name ?? "";
}

/** Un texto de los datos de un evento, o `null` si no es una cadena. */
function textoDe(datos: unknown, campo: string): string | null {
  if (typeof datos !== "object" || datos === null) return null;
  const valor: unknown = Reflect.get(datos, campo);
  return typeof valor === "string" ? valor : null;
}

/** Un número de los datos de un evento, o `null` si no es un número. */
function numeroDe(datos: unknown, campo: string): number | null {
  if (typeof datos !== "object" || datos === null) return null;
  const valor: unknown = Reflect.get(datos, campo);
  if (typeof valor !== "number" || !Number.isFinite(valor)) return null;
  return valor;
}

/** Un booleano de los datos de un evento, o `null` si no lo es. */
function booleanoDe(datos: unknown, campo: string): boolean | null {
  if (typeof datos !== "object" || datos === null) return null;
  const valor: unknown = Reflect.get(datos, campo);
  return typeof valor === "boolean" ? valor : null;
}

/** La lista de los datos de un evento, o `null` si no hay lista. */
function listaDe(datos: unknown, campo: string): unknown[] | null {
  if (typeof datos !== "object" || datos === null) return null;
  const valor: unknown = Reflect.get(datos, campo);
  return Array.isArray(valor) ? valor : null;
}

/** Si los datos traen ese campo (venga o no con algo que valga). */
function trae(datos: unknown, campo: string): boolean {
  if (typeof datos !== "object" || datos === null) return false;
  return Reflect.get(datos, campo) !== undefined;
}

/**
 * El reparto de un gasto nuevo: el que trae el suceso o, si no, el de por
 * defecto de la casa para su categoría.
 *
 * Los `assigned` llevan su propio reparto (sus pesos), así que el suyo sale
 * siempre "shares", aunque el suceso diga otra cosa.
 */
function splitDe(
  datos: unknown,
  category: ExpenseCategory,
  houseState: HouseState,
): ExpenseSplit {
  if (trae(datos, "split")) {
    const valor = textoDe(datos, "split");
    // Un reparto que no vale: el suceso no cuenta.
    if (valor !== "income" && valor !== "shares") throw new Rejected("validation");
    if (category === "assigned") return "shares";
    return valor;
  }
  // El suceso no trae reparto: el de por defecto de la casa para su categoría.
  if (category === "assigned") return "shares";
  if (category === "fixed") return houseState.fixedSplit;
  return houseState.variableSplit;
}

/** La categoría de los datos de un evento, o `null` si no es de las tres. */
function categoriaDe(datos: unknown): ExpenseCategory | null {
  const valor = textoDe(datos, "category");
  if (valor === "fixed" || valor === "variable" || valor === "assigned") return valor;
  return null;
}

/** La frecuencia de los datos de un evento, o `null` si no es de las seis. */
function frecuenciaDe(datos: unknown): ExpenseFrequency | null {
  const valor = textoDe(datos, "frequency");
  if (
    valor === "monthly" || valor === "bimonthly" || valor === "quarterly" ||
    valor === "semiannual" || valor === "yearly" || valor === "once"
  ) {
    return valor;
  }
  return null;
}

/** El periodo ("YYYY-MM") de los datos de un evento, o `null` si no vale. */
function periodoDe(datos: unknown): string | null {
  const valor = textoDe(datos, "startPeriod");
  if (valor === null) return null;
  const coincidencia = /^(\d{4})-(\d{2})$/.exec(valor);
  if (coincidencia === null) return null;
  const mes = Number(coincidencia[2]);
  if (mes < 1 || mes > 12) return null;
  return valor;
}

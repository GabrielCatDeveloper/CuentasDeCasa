// El plan de pagos de una persona: lo que tiene que poner en el bote,
// repartido en plazos. Lo pone un **admin** (crearlo y cancelarlo) y lo ven
// **el admin o la propia persona**.
// El plan **no cambia ninguna cuenta**: lo que tiene que poner sigue saliendo
// de la cuota (su `dueCents`) y lo que pone, de sus aportaciones. El plan solo
// dice **cuánto y para cuándo**.
// Las reglas son las del servidor de Deno (ver
// `../Server/src/modules/payment-plans/routes.ts`): solo un admin pone y
// cancela planes, la persona tiene que ser de la casa, hay entre 1 y 12
// plazos, cada uno mayor que cero, con las fechas **en orden tal y como
// vienen**, la primera hoy o después y la última como mucho a un año, y los
// plazos suman exactamente lo que la persona tiene que poner.
// Un evento que no vale **no cuenta**: se queda en el libro y `Book.fold` lo
// apunta en `book.rejected` con su `code` (para depurar).
// El dinero va en **céntimos enteros** (nunca decimales).
import type { PaymentPlan } from "../types.ts";
import { type Book, Rejected } from "./book.ts";
import { type ContributionState } from "./contributions.ts";
import { type Event } from "./events.ts";
import { installmentsTotal, planState } from "./domain/plan-pago.ts";
import { type HouseState } from "./house.ts";

/** Un plazo de un plan de pagos, tal y como lo ve el estado plegado. */
export interface HousePaymentPlanInstallment {
  /** La posición del plazo: 1, 2, 3… (sale del orden de las fechas). */
  position: number;
  /** Lo que hay que poner en el plazo, en céntimos. */
  amountCents: number;
  /** El día hasta el que se puede poner ("YYYY-MM-DD"). */
  dueOn: string;
}

/** Un plan de pagos, tal y como lo ve el estado plegado. */
export interface HousePaymentPlan {
  /** El id del plan. */
  planId: string;
  /** La persona a la que es el plan. */
  userId: string;
  /** Lo que tenía que poner cuando se puso el plan, en céntimos. */
  totalCents: number;
  /** Los plazos, por posición. */
  installments: HousePaymentPlanInstallment[];
  /** Quién lo puso. */
  createdById: string;
  /** Cuándo se puso (el `at` del evento), en milisegundos desde 1970. */
  createdAt: number;
  /** Cuándo se canceló (el `at` del evento que lo cancela), en milisegundos; null si no está cancelado. */
  cancelledAt: number | null;
}

/** El estado de los planes de pagos de una casa. */
export interface PaymentPlanState {
  /** Los planes, por id. */
  plans: Record<string, HousePaymentPlan>;
}

/** El estado inicial (antes de plegar nada). */
export function emptyPaymentPlanState(): PaymentPlanState {
  return { plans: {} };
}

/**
 * Pliega los planes de pagos de una casa.
 *
 * `houseState` es el estado de la casa (para saber quién es admin) y
 * `contributionState` el de las aportaciones (para saber lo que ha puesto la
 * persona desde que se creó el plan).
 */
export function foldPaymentPlans(
  book: Book,
  houseState: HouseState,
  contributionState: ContributionState,
): PaymentPlanState {
  const reductor = (estado: PaymentPlanState, evento: Event): PaymentPlanState => {
    switch (evento.kind) {
      case "payment_plan_created":
        return ponePlan(estado, evento, houseState, contributionState);
      case "payment_plan_cancelled":
        return cancelaPlan(estado, evento, houseState, contributionState);
      default:
        // Un tipo de evento que los planes no conocen: no cuenta (qué tipos de
        // evento hay lo decide otra cosa, aquí no se decide).
        throw new Rejected("unknown_kind");
    }
  };
  return book.fold(reductor, emptyPaymentPlanState());
}

/**
 * El plan de pagos **vigente** de una persona: el que **no** está cancelado y
 * **no** está cubierto entero.
 *
 * `null` si no hay ninguno. Un plan **cumplido** o **cancelado** deja de ser
 * vigente: se puede poner otro.
 */
export function paymentPlanVigente(
  planState: PaymentPlanState,
  userId: string,
  loPuesto: number,
): HousePaymentPlan | null {
  let vigente: HousePaymentPlan | null = null;
  for (const plan of Object.values(planState.plans)) {
    if (plan.userId !== userId) continue;
    // Un plan cancelado no está vigente: se puede poner otro.
    if (plan.cancelledAt !== null) continue;
    // Un plan ya cubierto entero se ha cumplido: tampoco está vigente.
    if (loPuesto >= plan.totalCents) continue;
    // Si hubiera más de uno, manda el más nuevo (el `createdAt` mayor).
    if (vigente === null || plan.createdAt > vigente.createdAt) vigente = plan;
  }
  return vigente;
}

/**
 * Un plan de pagos, tal y como lo ve quien pregunta: el `PaymentPlan` de
 * `core/src/types.ts`, con los plazos ya calculados (lo puesto, lo cubierto y
 * lo atrasado).
 *
 * `loPuesto` es lo que la persona ha puesto desde que se creó el plan (la suma
 * de sus aportaciones **confirmadas** creadas desde entonces) y `hoy` es el día
 * de hoy de la casa ("YYYY-MM-DD").
 */
export function paymentPlanOut(
  plan: HousePaymentPlan,
  houseState: HouseState,
  loPuesto: number,
  hoy: string,
): PaymentPlan {
  // Lo puesto, los plazos cubiertos y los atrasados los calcula la lógica
  // pura del plan (la de L5.2), con el día de hoy inyectado.
  const estado = planState(
    plan.installments.map((plazo) => ({
      position: plazo.position,
      amountCents: plazo.amountCents,
      dueOn: plazo.dueOn,
    })),
    loPuesto,
    plan.totalCents,
    hoy,
  );
  return {
    id: plan.planId,
    userId: plan.userId,
    // En local no hay nombre de usuario: la persona es su id.
    username: "",
    name: nombreDe(houseState, plan.userId),
    totalCents: plan.totalCents,
    paidCents: estado.paidCents,
    status: estado.status,
    createdAt: new Date(plan.createdAt).toISOString(),
    createdBy: {
      userId: plan.createdById,
      // En local no hay nombre de usuario: la persona es su id.
      username: "",
      name: nombreDe(houseState, plan.createdById),
    },
    installments: estado.installments,
  };
}

/**
 * Pone un plan de pagos (el `payment_plan_created`).
 *
 * Solo un **admin** lo pone, y solo a alguien **de la casa**. Los plazos van
 * de 1 a 12, cada uno mayor que cero, con las fechas en orden, y suman
 * exactamente lo que la persona tiene que poner.
 */
function ponePlan(
  estado: PaymentPlanState,
  evento: Event,
  houseState: HouseState,
  contributionState: ContributionState,
): PaymentPlanState {
  // Solo un admin pone un plan (la ruta del servidor pide el rol "admin").
  if (!esAdmin(houseState, evento.author)) throw new Rejected("not_admin");

  // La persona tiene que ser de la casa: si no, su plan no existe.
  const userId = textoDe(evento.data, "userId");
  if (userId === null || !Object.hasOwn(houseState.members, userId)) {
    throw new Rejected("member_not_found");
  }

  const planId = textoDe(evento.data, "planId");
  if (planId === null || planId.length === 0) throw new Rejected("validation");

  // Lo que tenía que poner: lo pone el `LocalClient`, que lo saca de la cuota.
  const totalCents = numeroDe(evento.data, "totalCents");
  if (totalCents === null || !Number.isInteger(totalCents) || totalCents < 1) {
    throw new Rejected("validation");
  }

  // Los plazos: los que valen, en el orden en que vienen.
  const plazos = plazosDe(evento.data);
  // Las fechas tienen que ir en orden estricto, tal y como vienen: los plazos
  // se pagan uno detrás de otro.
  for (let i = 1; i < plazos.length; i++) {
    if (plazos[i].dueOn <= plazos[i - 1].dueOn) throw new Rejected("validation");
  }
  // El primer plazo no puede estar en el pasado: un plan empieza hoy o
  // después. El "hoy" es el de la casa, y sale del `at` del suceso (lo que el
  // diseño manda cuando no hay un `now` inyectado).
  const hoy = diaDeLaCasa(evento.at);
  if (plazos[0].dueOn < hoy) throw new Rejected("validation");
  // Y el último, como mucho a un año (doce meses) después de hoy.
  if (plazos[plazos.length - 1].dueOn > limiteDeUnAno(hoy)) throw new Rejected("validation");

  // Los plazos tienen que sumar exactamente lo que la persona tiene que poner.
  if (installmentsTotal(plazos) !== totalCents) throw new Rejected("installments_total");

  // Una persona no tiene dos planes vivos: el que ya tiene se quita antes.
  if (planVigenteDe(estado, userId, contributionState) !== null) {
    throw new Rejected("payment_plan_exists");
  }

  // Los plazos se guardan ordenados por fecha (la posición sale de ese orden).
  const ordenados = [...plazos].sort(porFecha);
  const installments: HousePaymentPlanInstallment[] = ordenados.map((plazo, i) => ({
    position: i + 1,
    amountCents: plazo.amountCents,
    dueOn: plazo.dueOn,
  }));

  const plan: HousePaymentPlan = {
    planId,
    userId,
    totalCents,
    installments,
    createdById: evento.author,
    createdAt: evento.at,
    cancelledAt: null,
  };
  return { ...estado, plans: { ...estado.plans, [planId]: plan } };
}

/**
 * Cancela un plan de pagos (el `payment_plan_cancelled`).
 *
 * Solo un **admin** lo cancela. El plan **no se borra**: queda con su
 * `cancelledAt`, para que conste lo que se puso.
 */
function cancelaPlan(
  estado: PaymentPlanState,
  evento: Event,
  houseState: HouseState,
  contributionState: ContributionState,
): PaymentPlanState {
  // Solo un admin cancela un plan (la ruta del servidor pide el rol "admin").
  if (!esAdmin(houseState, evento.author)) throw new Rejected("not_admin");

  const planId = textoDe(evento.data, "planId");
  if (planId === null) throw new Rejected("payment_plan_not_found");
  const plan = estado.plans[planId];
  if (plan === undefined) throw new Rejected("payment_plan_not_found");
  // El plan tiene que estar **vigente**: un plan ya cancelado o ya cubierto
  // entero no se cancela (en el servidor, tampoco se encuentra).
  if (plan.cancelledAt !== null) throw new Rejected("payment_plan_not_found");
  if (loPuestoDesde(plan, contributionState) >= plan.totalCents) {
    throw new Rejected("payment_plan_not_found");
  }

  const cancelado: HousePaymentPlan = { ...plan, cancelledAt: evento.at };
  return { ...estado, plans: { ...estado.plans, [planId]: cancelado } };
}

/**
 * El plan **vigente** de una persona (el que no está cancelado y no está
 * cubierto entero), mirando lo que ha puesto desde que se creó cada plan.
 */
function planVigenteDe(
  estado: PaymentPlanState,
  userId: string,
  contributionState: ContributionState,
): HousePaymentPlan | null {
  let vigente: HousePaymentPlan | null = null;
  for (const plan of Object.values(estado.plans)) {
    if (plan.userId !== userId) continue;
    if (plan.cancelledAt !== null) continue;
    if (loPuestoDesde(plan, contributionState) >= plan.totalCents) continue;
    if (vigente === null || plan.createdAt > vigente.createdAt) vigente = plan;
  }
  return vigente;
}

/**
 * Lo que la persona ha puesto desde que se creó el plan: la suma de sus
 * aportaciones **confirmadas** creadas desde entonces.
 */
function loPuestoDesde(
  plan: HousePaymentPlan,
  contributionState: ContributionState,
): number {
  let total = 0;
  for (const aportacion of Object.values(contributionState.contributions)) {
    if (aportacion.userId !== plan.userId) continue;
    // Solo el dinero de la casa cuenta: una aportación pendiente no es.
    if (aportacion.status !== "confirmed") continue;
    // Y solo lo puesto **desde** que se creó el plan: lo de antes es de
    // antes.
    if (aportacion.createdAt < plan.createdAt) continue;
    total += aportacion.amountCents;
  }
  return total;
}

/**
 * Los plazos del evento, comprobados: entre 1 y 12, cada uno con un importe
 * entero mayor que cero y con una fecha "YYYY-MM-DD" que existe.
 *
 * Lanza `Rejected` ("validation") si algo de eso no vale.
 */
function plazosDe(data: Record<string, unknown>): { amountCents: number; dueOn: string }[] {
  const valor: unknown = Reflect.get(data, "installments");
  if (!Array.isArray(valor)) throw new Rejected("validation");
  // Entre 1 y 12 plazos.
  if (valor.length < 1 || valor.length > 12) throw new Rejected("validation");

  const plazos: { amountCents: number; dueOn: string }[] = [];
  for (const plazo of valor) {
    // Cada importe es un entero **mayor que cero**: en céntimos enteros, como
    // todo el dinero.
    const amountCents = numeroDe(plazo, "amountCents");
    if (amountCents === null || !Number.isInteger(amountCents) || amountCents < 1) {
      throw new Rejected("validation");
    }
    // Y cada fecha, un "YYYY-MM-DD" que existe de verdad (el 30 de febrero no).
    const dueOn = textoDe(plazo, "dueOn");
    if (dueOn === null || !esFechaValida(dueOn)) throw new Rejected("validation");
    plazos.push({ amountCents, dueOn });
  }
  return plazos;
}

/** Los plazos por fecha: así la posición de cada uno sale de su orden. */
function porFecha(a: { dueOn: string }, b: { dueOn: string }): number {
  return a.dueOn < b.dueOn ? -1 : a.dueOn > b.dueOn ? 1 : 0;
}

/** Si un texto es un "YYYY-MM-DD" que existe de verdad. */
function esFechaValida(fecha: string): boolean {
  const coincidencia = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fecha);
  if (coincidencia === null) return false;
  const anyo = Number(coincidencia[1]);
  const mes = Number(coincidencia[2]);
  const dia = Number(coincidencia[3]);
  if (mes < 1 || mes > 12) return false;
  return dia >= 1 && dia <= diasDelMes(anyo, mes);
}

/** Cuántos días tiene el mes (febrero tiene 28, o 29 si el año es bisiesto). */
function diasDelMes(anyo: number, mes: number): number {
  // El día 0 de un mes es el último día del mes anterior.
  return new Date(Date.UTC(anyo, mes, 0)).getUTCDate();
}

/**
 * La fecha límite de un plan: un año después de hoy (doce meses), el mismo día
 * del mismo mes. Se compara como cadena, que es comparar por calendario.
 */
function limiteDeUnAno(hoy: string): string {
  const anyo = Number(hoy.slice(0, 4));
  return `${anyo + 1}${hoy.slice(4)}`;
}

/**
 * El día de la casa ("YYYY-MM-DD") en el instante `at` de un suceso.
 *
 * El "hoy" del servidor es el de la casa (Europe/Madrid): aquí sale del `at`
 * del suceso, que es lo que el diseño manda cuando no hay un `now` inyectado.
 */
function diaDeLaCasa(at: number): string {
  const partes = FORMATO_DIA.formatToParts(new Date(at));
  const anyo = partes.find((parte) => parte.type === "year")?.value ?? "";
  const mes = partes.find((parte) => parte.type === "month")?.value ?? "";
  const dia = partes.find((parte) => parte.type === "day")?.value ?? "";
  return `${anyo}-${mes}-${dia}`;
}

/** El formateador de la casa (Europe/Madrid), como en `periodOf`. */
const FORMATO_DIA = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Madrid",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Si la persona es admin de la casa. */
function esAdmin(houseState: HouseState, personId: string): boolean {
  const miembro = houseState.members[personId];
  return miembro !== undefined && miembro.role === "admin";
}

/** El nombre del miembro de la casa, o `""` si no se sabe. */
function nombreDe(houseState: HouseState, personId: string): string {
  const miembro = houseState.members[personId];
  return miembro?.name ?? "";
}

/** Un texto de los datos de un suceso, o `null` si no es una cadena. */
function textoDe(datos: unknown, campo: string): string | null {
  if (typeof datos !== "object" || datos === null) return null;
  const valor: unknown = Reflect.get(datos, campo);
  return typeof valor === "string" ? valor : null;
}

/** Un número de los datos de un suceso, o `null` si no es un número. */
function numeroDe(datos: unknown, campo: string): number | null {
  if (typeof datos !== "object" || datos === null) return null;
  const valor: unknown = Reflect.get(datos, campo);
  return typeof valor === "number" && Number.isFinite(valor) ? valor : null;
}

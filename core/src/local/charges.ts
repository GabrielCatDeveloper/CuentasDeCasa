// Los cargos de la casa: lo que se debe en cada mes.
// Los cargos **no se crean: se calculan al plegar**. Del catálogo de gastos
// sale un cargo por cada mes en que el gasto toca, desde su mes de inicio
// hasta el mes de `now`, con el id `<expenseId>:<YYYY-MM>`: un id
// determinista, para que todos los dispositivos hablen del mismo cargo.
// Lo que el servidor guardaba de un cargo (si está pagado y con qué importe
// real) sale de **los pagos del mismo libro**: aquí los eventos de los pagos
// solo se **leen** (los valida el reductor de los pagos, de L4.4).
// Los **estados** del cargo (no pagar un cargo, volver a preverlo y aplazar
// uno) son sucesos del libro: los pliega este reductor, con las reglas del
// servidor de Deno (ver `../Server/src/modules/charges/routes.ts`).
// Un evento que no vale **no cuenta**: se queda en el libro y `Book.fold` lo
// apunta en `book.rejected` con su `code` (para depurar).
import { periodOf } from "../period.ts";
import { type Charge, type MemberIncome } from "../types.ts";
import { type Book, Rejected } from "./book.ts";
import { chargeWeights, type MemberForSplit } from "./domain/charge-weights.ts";
import {
  addMonthsToPeriod,
  formatPeriod,
  isDue,
  monthsSince,
  parsePeriod,
} from "./domain/period.ts";
import { plannedAmountFor } from "./domain/plan-pago.ts";
import { type Share, split, SplitError, type Weighted } from "./domain/split.ts";
import { type Event } from "./events.ts";
import { type ExpenseState, type HouseExpense } from "./expenses.ts";
import { type HouseState } from "./house.ts";
import {
  emptyNameCorrectionState,
  foldNameCorrections,
  type NameCorrectionState,
} from "./name-corrections.ts";

/** La categoría de un cargo: fijo, variable o asignado (la del gasto). */
export type ChargeCategory = "fixed" | "variable" | "assigned";

/** El estado de un cargo: previsto, pagado o saltado. */
export type ChargeStatus = "planned" | "paid" | "skipped";

/** Una parte de cargo: quién es, con qué peso y cuántos céntimos le tocan. */
export interface HouseChargeShare {
  /** El `personId` de la persona. */
  personId: string;
  /** Su peso en el reparto (el congelado al crearse el cargo). */
  weight: number;
  /** Lo que le toca de este cargo. */
  amountCents: number;
}

/** Un cargo de la casa, tal y como lo ve el estado plegado. */
export interface HouseCharge {
  /** El id del cargo: `<expenseId>:<YYYY-MM>`. */
  chargeId: string;
  /** El gasto del que sale; `null` si es un cargo suelto. */
  expenseId: string | null;
  /** El mes al que pertenece el cargo ("YYYY-MM"). */
  period: string;
  /** Su nombre. */
  name: string;
  /** Su categoría. */
  category: ChargeCategory;
  /** Su importe, en céntimos. */
  amountCents: number;
  /** Lo que se preveía antes de pagar, o `null` si el cargo está previsto. */
  plannedAmountCents: number | null;
  /** El mes al que está aplazado el cargo ("YYYY-MM"), o `null` si no lo está. */
  postponedTo: string | null;
  /** Su estado. */
  status: ChargeStatus;
  /** Sus partes. */
  shares: HouseChargeShare[];
  /** El id del pago que lo cubre, o `null` si no lo cubre ninguno. */
  paymentId: string | null;
  /** El estado de ese pago ("pending" o "confirmed"), o `null` si no lo cubre ninguno. */
  paymentStatus: "pending" | "confirmed" | null;
  /** Cuándo se creó el cargo (el `at` del evento que lo crea), en milisegundos. */
  createdAt: number;
}

/** El estado de los cargos de una casa. */
export interface ChargeState {
  /** Los cargos, por id. */
  charges: Record<string, HouseCharge>;
}

/**
 * Un pago leído del libro: lo justo para saber qué cargo cubre y con qué
 * importe.
 *
 * Aquí **no** se validan los pagos (eso lo hace el reductor de los pagos, de
 * L4.4): solo se leen.
 */
interface PagoLeido {
  /** El id del pago. */
  paymentId: string;
  /** Los cargos que cubre. */
  chargeIds: string[];
  /** Lo que se puso de verdad: la suma de los pagadores. */
  amountCents: number;
  /** Su estado: pendiente, confirmado o rechazado. */
  status: "pending" | "confirmed" | "rejected";
  /** Cuándo se registró (el `at` del evento), en milisegundos desde 1970. */
  createdAt: number;
}

/**
 * El estado inicial de los cargos (antes de plegar nada).
 *
 * Cada llamada da un estado **nuevo**: el de antes no se toca nunca.
 */
export function emptyChargeState(): ChargeState {
  return { charges: {} };
}

/**
 * Pliega los cargos de una casa y devuelve su estado.
 *
 * `houseState` es el estado **de la casa** (el que da `foldHouse`) y `expenseState`
 * el del **catálogo de gastos** (el que da `foldExpenses`): los cargos se
 * calculan a partir de los gastos.
 *
 * `now` es el `now` de la consulta (milisegundos desde 1970): los cargos se
 * calculan **hasta el mes de `now`**.
 *
 * El plegado **lee también los eventos de los pagos** del mismo libro (para
 * saber qué cargo cubre qué pago): un evento de pago **no** es un error para
 * este reductor (lo valida el reductor de los pagos, de L4.4).
 *
 * Las **correcciones de nombre** también se leen del mismo libro: al
 * aprobarse, los cargos **pagados** del gasto corregido cambian de nombre (lo
 * pagado no se cambia, el nombre sí: regla 12). Las valida el reductor de las
 * correcciones (de L5.7).
 *
 * Un evento que no vale **no cuenta**: se queda en el libro y se apunta en
 * `book.rejected` con su `code` (lo hace `Book.fold`).
 *
 * `ingresos` son los ingresos **descifrados** de cada persona (`personId` →
 * ingresos): hacen falta para el reparto por ingresos. Van **siempre**: sin
 * ellos el reparto por ingresos caería a partes iguales y los cargos de los
 * tres caminos (el del cliente, el de las devoluciones y el de las reservas)
 * darían números distintos.
 */
export function foldCharges(
  book: Book,
  houseState: HouseState,
  expenseState: ExpenseState,
  now: number,
  ingresos: Record<string, MemberIncome>,
): ChargeState {
  // Los pagos que se leen del libro: los eventos de los pagos los valida otro
  // reductor (L4.4), aquí solo se leen.
  const pagos = new Map<string, PagoLeido>();
  // Las correcciones de nombre: las valida su propio reductor (L5.7), pero los
  // cargos son los que cambian de nombre cuando se aprueban.
  const correcciones = foldNameCorrections(book, houseState, expenseState);
  // Los cargos que cubren los pagos: un cargo pagado no se puede saltar ni
  // aplazar (regla 12). Los pagos se aplican **al final** del plegado, así que
  // esta lista es la que dice qué cargos están pagados mientras se pliega.
  const pagados = cargosPagados(book);
  // El mes en curso: el del `now` de la consulta (de él en adelante se van los
  // previstos de un gasto que se cancela).
  const mesEnCurso = periodOf(new Date(now));
  const reductor = (estado: ChargeState, evento: Event): ChargeState => {
    switch (evento.kind) {
      case "charge_created": {
        // El cargo suelto (el de una compra): lo escribe L4.5. Aquí se acepta
        // y se mete en el estado.
        const permiso = canEmitCharge(houseState, evento.kind, evento.author, evento.data);
        if (permiso !== true) throw new Rejected(permiso);
        const cargo = cargoSueltoDe(evento, houseState, ingresos);
        return { ...estado, charges: { ...estado.charges, [cargo.chargeId]: cargo } };
      }
      case "charge_skipped": {
        // No pagar un cargo (y volver a preverlo) es de los `editor` y los
        // `admin` (como en el servidor, donde estas rutas piden rol `editor`).
        const permiso = canEmitCharge(houseState, evento.kind, evento.author, evento.data);
        if (permiso !== true) throw new Rejected(permiso);
        const cargo = cargoDe(estado, evento);
        // El cargo tiene que existir.
        if (cargo === null) throw new Rejected("charge_not_found");
        // Solo un cargo previsto se puede saltar: lo pagado no se deshace
        // (regla 12) y un cargo ya saltado no se salta dos veces.
        if (cargo.status !== "planned" || pagados.has(cargo.chargeId)) {
          throw new Rejected("charge_not_planned");
        }
        const alcance = alcanceDe(evento.data);
        if (alcance === null) throw new Rejected("validation");
        const saltado: HouseCharge = { ...cargo, status: "skipped" };
        if (alcance === "cancel_recurring") {
          // Cancelar lo que viene es dejar de prever ese gasto: sus previstos
          // del mes en curso en adelante se van con él (los meses anteriores se
          // quedan, como siempre).
          const cargos = quitaPrevistos(estado.charges, cargo, mesEnCurso, pagados);
          return { ...estado, charges: { ...cargos, [cargo.chargeId]: saltado } };
        }
        return { ...estado, charges: { ...estado.charges, [cargo.chargeId]: saltado } };
      }
      case "charge_unskipped": {
        const permiso = canEmitCharge(houseState, evento.kind, evento.author, evento.data);
        if (permiso !== true) throw new Rejected(permiso);
        const cargo = cargoDe(estado, evento);
        if (cargo === null) throw new Rejected("charge_not_found");
        // Solo un cargo saltado se puede volver a prever.
        if (cargo.status !== "skipped") throw new Rejected("charge_not_skipped");
        // Vuelve a estar previsto, con los pesos de ahora (el previsto sigue
        // al gasto). Volver a prever un cargo no reactiva un gasto cancelado:
        // los previstos que se fueron con el gasto no vuelven.
        return {
          ...estado,
          charges: { ...estado.charges, [cargo.chargeId]: { ...cargo, status: "planned" } },
        };
      }
      case "charge_postponed": {
        const permiso = canEmitCharge(houseState, evento.kind, evento.author, evento.data);
        if (permiso !== true) throw new Rejected(permiso);
        const cargo = cargoDe(estado, evento);
        if (cargo === null) throw new Rejected("charge_not_found");
        // Solo un cargo previsto se puede aplazar: lo pagado no se deshace
        // (regla 12) y un cargo saltado tampoco.
        if (cargo.status !== "planned" || pagados.has(cargo.chargeId)) {
          throw new Rejected("charge_not_planned");
        }
        const toPeriod = textoDe(evento.data, "toPeriod");
        // El mes tiene que valer.
        if (toPeriod === null || parsePeriod(toPeriod) === null) {
          throw new Rejected("validation");
        }
        // Y tiene que ser posterior al mes original del cargo (los meses son
        // "YYYY-MM", así que comparar como texto es comparar por calendario).
        if (toPeriod <= cargo.period) throw new Rejected("validation");
        // El cargo queda aplazado: solo cambia el mes al que está aplazado (ni
        // el mes original, ni el importe, ni el reparto). Y sigue pendiente:
        // aplazar un cargo no es una deuda de nadie.
        return {
          ...estado,
          charges: { ...estado.charges, [cargo.chargeId]: { ...cargo, postponedTo: toPeriod } },
        };
      }
      case "charge_unpostponed": {
        const permiso = canEmitCharge(houseState, evento.kind, evento.author, evento.data);
        if (permiso !== true) throw new Rejected(permiso);
        const cargo = cargoDe(estado, evento);
        if (cargo === null) throw new Rejected("charge_not_found");
        // Un cargo que no está aplazado no tiene mes al que volver.
        if (cargo.postponedTo === null) throw new Rejected("charge_not_postponed");
        // El cargo vuelve a su mes: el `period` no cambia, solo se quita el
        // aplazamiento.
        return {
          ...estado,
          charges: { ...estado.charges, [cargo.chargeId]: { ...cargo, postponedTo: null } },
        };
      }
      case "payment_created": {
        const pago = pagoDe(evento);
        if (pago !== null) pagos.set(pago.paymentId, pago);
        return estado;
      }
      case "payment_confirmed": {
        cambiaPago(pagos, evento, "confirmed");
        return estado;
      }
      case "payment_rejected": {
        cambiaPago(pagos, evento, "rejected");
        return estado;
      }
      case "payment_deleted": {
        const paymentId = textoDe(evento.data, "paymentId");
        if (paymentId !== null) pagos.delete(paymentId);
        return estado;
      }
      case "name_correction_requested":
      case "name_correction_approved":
      case "name_correction_rejected":
        // Las correcciones de nombre las valida su propio reductor (L5.7):
        // aquí solo se leen (los cargos son los que cambian de nombre cuando
        // se aprueban).
        return estado;
      default:
        // Un evento de un tipo que los cargos no conocen: no cuenta (qué tipos
        // de evento hay lo decide otra cosa, aquí no se decide).
        throw new Rejected("unknown_kind");
    }
  };
  // Los cargos calculados son la base: el reductor solo añade encima los
  // cargos sueltos que alguien escribió.
  const plegado = book.fold(reductor, {
    charges: cargosCalculados(houseState, expenseState, now, ingresos),
  });
  // Los pagos se aplican **al final**, cuando ya se sabe todos los que hay:
  // así el resultado no depende del orden en que lleguen los eventos (aún
  // más, los ids de los cargos son deterministas).
  const conPagos = aplicaPagos(plegado.charges, pagos);
  // Y las correcciones aprobadas, después de los pagos: solo lo pagado cambia
  // de nombre (regla 12).
  return { charges: aplicaCorrecciones(conPagos, correcciones) };
}

/**
 * Un cargo tal y como lo ve quien pregunta (el `Charge` de `core/src/types.ts`).
 *
 * `houseState` es el estado de la casa (para los nombres de los miembros).
 *
 * `correctionState` es el estado de las correcciones de nombre: el cargo
 * enseña la corrección **pendiente** que tiene (la que otra persona de la
 * casa tiene que aprobar), o `null` si no tiene ninguna.
 */
export function chargeOut(
  charge: HouseCharge,
  houseState: HouseState,
  correctionState: NameCorrectionState = emptyNameCorrectionState(),
): Charge {
  const shares: Charge["shares"] = [...charge.shares].sort(porPersonId).map((parte) => ({
    userId: parte.personId,
    // En local no hay nombre de usuario: la persona es su id.
    username: "",
    name: nombreDe(houseState, parte.personId),
    weight: parte.weight,
    amountCents: parte.amountCents,
  }));
  return {
    id: charge.chargeId,
    expenseId: charge.expenseId,
    period: charge.period,
    name: charge.name,
    category: charge.category,
    amountCents: charge.amountCents,
    createdAt: new Date(charge.createdAt).toISOString(),
    shares,
    paymentId: charge.paymentId,
    paymentStatus: charge.paymentStatus,
    status: charge.status,
    plannedAmountCents: charge.plannedAmountCents,
    postponedTo: charge.postponedTo,
    // La corrección del nombre de lo pagado que tiene este cargo pendiente de
    // que la apruebe otra persona de la casa (o `null` si no tiene ninguna).
    pendingNameCorrection: pendienteDelCargo(charge.chargeId, correctionState),
  };
}

/**
 * La corrección de nombre **pendiente** de un cargo (o `null` si no tiene
 * ninguna): lo que el cargo enseña es lo que hay que aprobar.
 */
function pendienteDelCargo(
  chargeId: string,
  correcciones: NameCorrectionState,
): { id: string; newName: string } | null {
  for (const correccion of Object.values(correcciones.corrections)) {
    if (correccion.status !== "pending") continue;
    if (correccion.chargeId !== chargeId) continue;
    return { id: correccion.correctionId, newName: correccion.newName };
  }
  return null;
}

/**
 * El id de un cargo: `<expenseId>:<YYYY-MM>`.
 *
 * Es **determinista**: todos los dispositivos calculan el mismo id para el
 * mismo cargo, sin necesidad de que nadie lo escriba en el libro.
 */
export function chargeIdOf(expenseId: string, period: string): string {
  return `${expenseId}:${period}`;
}

/**
 * El mes efectivo de un cargo: el mes al que está aplazado, o el suyo.
 */
export function effectivePeriod(charge: { period: string; postponedTo: string | null }): string {
  return charge.postponedTo ?? charge.period;
}

/**
 * El id del cargo **suelto** (el de una compra): `"suelto:<YYYY-MM>"`.
 */
export function looseChargeIdOf(period: string): string {
  return `suelto:${period}`;
}

/**
 * Dice si quien firma puede emitir ese evento sobre los cargos.
 *
 * Devuelve `true` o el **`code`** del error: `"not_member"`, `"not_editor"` o
 * `"charge_not_found"`.
 */
export function canEmitCharge(
  houseState: HouseState,
  kind: string,
  author: string,
  data: Record<string, unknown>,
): true | string {
  switch (kind) {
    case "charge_created": {
      // Los cargos sueltos los crean los `editor` y los `admin` (como en el
      // servidor, donde estas rutas piden rol `editor`).
      const miembro = houseState.members[author];
      if (miembro === undefined) return "not_member";
      if (miembro.role === "member") return "not_editor";
      // El cargo suelto tiene su id: `suelto:<YYYY-MM>`.
      const period = textoDe(data, "period");
      const chargeId = textoDe(data, "chargeId");
      if (period === null || chargeId === null) return "charge_not_found";
      if (chargeId !== looseChargeIdOf(period)) return "charge_not_found";
      return true;
    }
    case "charge_skipped":
    case "charge_unskipped":
    case "charge_postponed":
    case "charge_unpostponed": {
      // No pagar un cargo, volver a preverlo y aplazar uno (y devolverlo a su
      // mes) es de los `editor` y los `admin` (como en el servidor, donde estas
      // rutas piden rol `editor`).
      const miembro = houseState.members[author];
      if (miembro === undefined) return "not_member";
      if (miembro.role === "member") return "not_editor";
      return true;
    }
    default:
      // Los eventos de los pagos aquí solo se leen (los valida el reductor de
      // los pagos) y los de otros módulos, que los valide otra cosa.
      return true;
  }
}

/**
 * Los cargos **calculados**: uno por cada mes en que el gasto toca, desde su
 * mes de inicio hasta el mes de `now` (ambos incluidos).
 *
 * Un gasto que no está activo, o que empieza después del mes de `now`, no da
 * ningún cargo.
 */
function cargosCalculados(
  houseState: HouseState,
  expenseState: ExpenseState,
  now: number,
  ingresos: Record<string, MemberIncome>,
): Record<string, HouseCharge> {
  const cargos: Record<string, HouseCharge> = {};
  // El mes hasta el que se calculan es el mes de `now`. El reloj va inyectado
  // (el módulo no mira la hora del equipo).
  const hasta = parsePeriod(periodOf(new Date(now)));
  if (hasta === null) return cargos;
  for (const gasto of Object.values(expenseState.expenses)) {
    // Un gasto desactivado no da cargos (aunque toque).
    if (!gasto.active) continue;
    const inicio = parsePeriod(gasto.startPeriod);
    // Un gasto con un periodo que no vale no da cargos (el API no deja
    // guardar uno, pero el libro puede traerlo).
    if (inicio === null) continue;
    // Un gasto que empieza después del mes de `now` todavía no ha tocado.
    const meses = monthsSince(hasta, inicio);
    if (meses < 0) continue;
    for (let i = 0; i <= meses; i++) {
      const periodo = addMonthsToPeriod(inicio, i);
      // Solo los meses en que el gasto toca.
      if (!isDue(gasto.frequency, inicio, periodo)) continue;
      const pesos = pesosDe(gasto, houseState, ingresos);
      // Sin nadie entre quien repartir, ese mes no genera cargo (el servidor lo
      // salta).
      if (pesos.length === 0) continue;
      // Lo previsto de este mes: el de su temporada si el mes cae en alguna, o
      // el del gasto si no está en ninguna.
      const previsto = plannedAmountFor(gasto.seasons, periodo.month, gasto.amountCents);
      const partes = partesDe(previsto, pesos);
      // Con pesos que no suman nada, tampoco hay cargo (el servidor lo salta).
      if (partes === null) continue;
      const periodoTexto = formatPeriod(periodo);
      const chargeId = chargeIdOf(gasto.expenseId, periodoTexto);
      cargos[chargeId] = {
        chargeId,
        expenseId: gasto.expenseId,
        period: periodoTexto,
        name: gasto.name,
        category: gasto.category,
        amountCents: previsto,
        plannedAmountCents: null,
        postponedTo: null,
        status: "planned",
        shares: partes,
        paymentId: null,
        paymentStatus: null,
        // El cargo nace cuando se creó el gasto (el gasto sabe cuándo fue).
        createdAt: gasto.createdAt,
      };
    }
  }
  return cargos;
}

/**
 * Los pesos con que se reparte el cargo de un gasto: los del **reparto del
 * gasto** (si lo trae) y, si no, los de la casa para su categoría. Los
 * `assigned` usan los suyos (sus pesos).
 *
 * `ingresos` son los ingresos descifrados de cada persona: los necesita el
 * reparto por ingresos (quien no trabaja pesa 0).
 */
function pesosDe(
  gasto: HouseExpense,
  houseState: HouseState,
  ingresos: Record<string, MemberIncome>,
): Weighted<string>[] {
  return chargeWeights(
    gasto.category,
    modoDe(gasto, houseState),
    miembrosDe(houseState, ingresos),
    gasto.allocations.map((parte) => ({ userId: parte.personId, weight: parte.weight })),
    {
      mode: gasto.responsibleMode,
      responsibles: gasto.responsibles.map((responsable) => ({
        userId: responsable.personId,
        status: responsable.status,
      })),
    },
    houseState.shares,
  );
}

/**
 * El modo de reparto de un gasto: el del **gasto** (si lo trae) o, si no, el
 * de la casa para su categoría.
 *
 * Los gastos asignados llevan sus propios pesos: van por porcentajes, siempre.
 */
function modoDe(gasto: HouseExpense, houseState: HouseState): "income" | "shares" {
  // Los gastos asignados llevan su propio reparto (sus pesos): por
  // porcentajes, siempre.
  if (gasto.category === "assigned") return "shares";
  // El reparto del gasto manda sobre el de la casa.
  if (gasto.split === "income") return "income";
  if (gasto.split === "shares") return "shares";
  // Un gasto sin `split` (un libro viejo) usa el de la casa para su categoría.
  return gasto.category === "fixed" ? houseState.fixedSplit : houseState.variableSplit;
}

/**
 * El modo de reparto de la casa para una categoría: los fijos y los variables
 * usan el de su categoría; los asignados llevan sus propios pesos.
 *
 * Lo usa el cargo **suelto**: no sale de ningún gasto, así que no tiene reparto
 * propio y usa el de la casa.
 */
function modoDeLaCasa(houseState: HouseState, categoria: ChargeCategory): "income" | "shares" {
  if (categoria === "fixed") return houseState.fixedSplit;
  if (categoria === "variable") return houseState.variableSplit;
  return "shares";
}

/**
 * Los miembros de la casa para el reparto.
 *
 * `works` y `monthlyIncomeCents` salen de los ingresos **descifrados** de cada
 * persona (los que trae el cliente): quien no ha dicho los suyos (o cuyo
 * sobre no se puede abrir) cuenta como que no trabaja y sin ingresos.
 */
function miembrosDe(
  houseState: HouseState,
  ingresos: Record<string, MemberIncome>,
): MemberForSplit[] {
  return Object.values(houseState.members).map((miembro) => {
    const ingreso = ingresos[miembro.personId] ?? null;
    return {
      userId: miembro.personId,
      participates: miembro.participates,
      works: ingreso !== null && ingreso.works,
      monthlyIncomeCents: ingreso === null ? null : ingreso.monthlyIncomeCents,
    };
  });
}

/**
 * Las partes de un cargo: una por peso, con su peso y su parte. Las partes
 * suman exactamente el importe.
 *
 * `null` si los pesos no se pueden repartir (todos valen cero): ese mes no
 * genera cargo.
 */
function partesDe(amountCents: number, pesos: Weighted<string>[]): HouseChargeShare[] | null {
  try {
    return split(amountCents, pesos).map((parte) => ({
      personId: parte.key,
      weight: pesoDe(pesos, parte.key),
      amountCents: parte.amountCents,
    }));
  } catch (error) {
    if (
      error instanceof SplitError &&
      (error.reason === "zero_weights" || error.reason === "no_participants")
    ) {
      return null;
    }
    throw error;
  }
}

/**
 * El cargo que menciona el evento, o `null` si el evento no dice cuál (o si
 * ese cargo no está en el estado).
 */
function cargoDe(estado: ChargeState, evento: Event): HouseCharge | null {
  const chargeId = textoDe(evento.data, "chargeId");
  if (chargeId === null) return null;
  return estado.charges[chargeId] ?? null;
}

/**
 * El alcance de un salto: solo este mes o este y los siguientes. `null` si el
 * evento no dice un alcance que valga.
 */
function alcanceDe(datos: unknown): "this_month" | "cancel_recurring" | null {
  const valor = textoDe(datos, "scope");
  if (valor === "this_month" || valor === "cancel_recurring") return valor;
  return null;
}

/**
 * Los cargos que se van cuando se cancela lo que viene: los **previstos** de
 * ese gasto desde el mes en curso en adelante (los meses anteriores se quedan,
 * como siempre).
 *
 * El cargo saltado se queda (es el que se saltó: ya no está previsto).
 *
 * Solo se van los **previstos**: lo pagado y lo saltado no se mueven nunca
 * (regla 12, como en el servidor, donde el refresco solo toca los cargos
 * `planned`).
 */
function quitaPrevistos(
  cargos: Record<string, HouseCharge>,
  cargo: HouseCharge,
  mesEnCurso: string,
  pagados: Set<string>,
): Record<string, HouseCharge> {
  // Un cargo suelto (sin gasto detrás) no tiene previsto que se vaya: para él
  // cancelar lo que viene es como saltarlo solo este mes.
  if (cargo.expenseId === null) return cargos;
  const nuevos: Record<string, HouseCharge> = { ...cargos };
  for (const [chargeId, otro] of Object.entries(cargos)) {
    if (otro.expenseId !== cargo.expenseId) continue;
    // El cargo saltado se queda.
    if (chargeId === cargo.chargeId) continue;
    // Solo se van los previstos: lo que ya está saltado y lo que cubre un
    // pago se quedan donde están (regla 12).
    if (otro.status !== "planned" || pagados.has(otro.chargeId)) continue;
    // Del mes en curso en adelante (el mes efectivo: el que está aplazado o el
    // suyo).
    if (effectivePeriod(otro) < mesEnCurso) continue;
    delete nuevos[chargeId];
  }
  return nuevos;
}

/**
 * Los cargos que cubren los pagos del libro (los de los pagos que no están
 * rechazados).
 *
 * Los pagos se aplican **al final** del plegado (para que el resultado no
 * dependa del orden en que lleguen los eventos), así que mientras se pliega el
 * cargo todavía no sabe que está pagado: esta lista es la que dice qué cargos
 * están pagados (un cargo pagado no se puede saltar ni aplazar: regla 12).
 */
function cargosPagados(book: Book): Set<string> {
  const pagos = new Map<string, PagoLeido>();
  for (const evento of book.known()) {
    if (evento.kind === "payment_created") {
      const pago = pagoDe(evento);
      if (pago !== null) pagos.set(pago.paymentId, pago);
      continue;
    }
    if (evento.kind === "payment_confirmed") {
      cambiaPago(pagos, evento, "confirmed");
      continue;
    }
    if (evento.kind === "payment_rejected") {
      cambiaPago(pagos, evento, "rejected");
      continue;
    }
    if (evento.kind === "payment_deleted") {
      const paymentId = textoDe(evento.data, "paymentId");
      if (paymentId !== null) pagos.delete(paymentId);
    }
  }
  const pagados = new Set<string>();
  for (const pago of pagos.values()) {
    // Un pago rechazado no cuenta: su cargo se puede volver a cubrir.
    if (pago.status === "rejected") continue;
    for (const chargeId of pago.chargeIds) pagados.add(chargeId);
  }
  return pagados;
}

/**
 * El cargo suelto de un `charge_created` (el de una compra): el que escribe
 * L4.5. Entra en el estado con su importe y sus partes.
 */
function cargoSueltoDe(
  evento: Event,
  houseState: HouseState,
  ingresos: Record<string, MemberIncome>,
): HouseCharge {
  const chargeId = textoDe(evento.data, "chargeId");
  const period = textoDe(evento.data, "period");
  const name = textoDe(evento.data, "name");
  const category = categoriaDe(evento.data);
  const amountCents = numeroDe(evento.data, "amountCents");
  if (
    chargeId === null || period === null || name === null || category === null ||
    amountCents === null || !Number.isInteger(amountCents) || amountCents < 0
  ) {
    throw new Rejected("charge_not_found");
  }
  // El periodo del cargo tiene que valer: si no, el cargo no es de ningún mes.
  if (parsePeriod(period) === null) throw new Rejected("charge_not_found");
  return {
    chargeId,
    // Un cargo suelto no sale de ningún gasto del catálogo.
    expenseId: null,
    period,
    name,
    category,
    amountCents,
    plannedAmountCents: null,
    postponedTo: null,
    status: "planned",
    shares: sharesDelCargoSuelto(evento, houseState, category, amountCents, ingresos),
    paymentId: null,
    paymentStatus: null,
    createdAt: evento.at,
  };
}

/**
 * Las partes del cargo suelto: si el evento las trae, son las congeladas; si
 * no, se reparten con el reparto del evento (como hace el servidor).
 */
function sharesDelCargoSuelto(
  evento: Event,
  houseState: HouseState,
  category: ChargeCategory,
  amountCents: number,
  ingresos: Record<string, MemberIncome>,
): HouseChargeShare[] {
  const traidas = listaDe(evento.data, "shares");
  if (traidas !== null) {
    const partes: HouseChargeShare[] = [];
    for (const entrada of traidas) {
      const personId = textoDe(entrada, "personId");
      const weight = numeroDe(entrada, "weight");
      const importe = numeroDe(entrada, "amountCents");
      if (personId === null || weight === null || importe === null) {
        throw new Rejected("charge_not_found");
      }
      partes.push({ personId, weight, amountCents: importe });
    }
    return partes;
  }
  const reparto = repartoUnido(listaDe(evento.data, "allocations") ?? []);
  // En el reparto solo puede haber gente de la casa.
  for (const parte of reparto) {
    if (!Object.hasOwn(houseState.members, parte.userId)) {
      throw new Rejected("allocation_not_member");
    }
  }
  const pesos = chargeWeights(
    category,
    modoDeLaCasa(houseState, category),
    miembrosDe(houseState, ingresos),
    reparto,
  );
  // En la casa no hay nadie con quien repartir el cargo.
  if (pesos.length === 0) throw new Rejected("no_participants");
  const partes = partesDe(amountCents, pesos);
  if (partes === null) throw new Rejected("no_participants");
  return partes;
}

/**
 * El reparto de un evento de cargo suelto: los pesos de la misma persona se
 * suman (como el `repartoUnido` del servidor).
 */
function repartoUnido(lista: unknown[]): { userId: string; weight: number }[] {
  const porPersona = new Map<string, number>();
  for (const entrada of lista) {
    const personId = textoDe(entrada, "personId");
    const weight = numeroDe(entrada, "weight");
    if (personId === null || weight === null) throw new Rejected("allocation_not_member");
    porPersona.set(personId, (porPersona.get(personId) ?? 0) + weight);
  }
  return [...porPersona.entries()].map(([userId, weight]) => ({ userId, weight }));
}

/**
 * El pago de un `payment_created`: lo que cubre y lo que se puso de verdad.
 *
 * Nace `pending` si algún pagador es una persona y `confirmed` si todos son
 * el bote (el tesorero que lo registra lo da por bueno), como en el servidor.
 */
function pagoDe(evento: Event): PagoLeido | null {
  const paymentId = textoDe(evento.data, "paymentId");
  if (paymentId === null) return null;
  const chargeIds: string[] = [];
  for (const cargoId of listaDe(evento.data, "chargeIds") ?? []) {
    if (typeof cargoId === "string") chargeIds.push(cargoId);
  }
  const pagadores = listaDe(evento.data, "payers") ?? [];
  let amountCents = 0;
  let todosDelBote = pagadores.length > 0;
  for (const pagador of pagadores) {
    const importe = numeroDe(pagador, "amountCents");
    if (importe === null) continue;
    amountCents += importe;
    if (!esDelBote(pagador)) todosDelBote = false;
  }
  return {
    paymentId,
    chargeIds,
    amountCents,
    status: todosDelBote ? "confirmed" : "pending",
    createdAt: evento.at,
  };
}

/** Si el pagador es el bote (el `userId` a `null`). */
function esDelBote(pagador: unknown): boolean {
  if (typeof pagador !== "object" || pagador === null) return false;
  return Reflect.get(pagador, "userId") === null;
}

/** Cambia el estado de un pago (el `payment_confirmed` y el `payment_rejected`). */
function cambiaPago(
  pagos: Map<string, PagoLeido>,
  evento: Event,
  status: "confirmed" | "rejected",
): void {
  const paymentId = textoDe(evento.data, "paymentId");
  if (paymentId === null) return;
  const pago = pagos.get(paymentId);
  // Un pago que no existe (o que ya no está) no cambia nada.
  if (pago === undefined) return;
  pagos.set(paymentId, { ...pago, status });
}

/**
 * Lo que los pagos les hacen a los cargos: el que cubre un cargo (el que no
 * está rechazado) lo deja `paid` con el **importe real** y el reparto
 * **congelado**.
 *
 * Un pago pendiente también cubre: lo comprado está comprado, aunque el
 * tesorero no lo haya confirmado.
 */
function aplicaPagos(
  cargos: Record<string, HouseCharge>,
  pagos: Map<string, PagoLeido>,
): Record<string, HouseCharge> {
  const queCubren = [...pagos.values()].filter(
    (pago): pago is PagoLeido & { status: "pending" | "confirmed" } => pago.status !== "rejected",
  );
  if (queCubren.length === 0) return cargos;
  // Para cada cargo, el pago que lo cubre y lo que le toca de ese pago.
  const ganador = new Map<
    string,
    { pago: PagoLeido & { status: "pending" | "confirmed" }; importe: number }
  >();
  for (const pago of queCubren) {
    const cubiertos = pago.chargeIds
      .map((chargeId) => cargos[chargeId])
      .filter((cargo): cargo is HouseCharge => cargo !== undefined)
      // El reparto entre los cargos es siempre el mismo: van por id.
      .sort(porChargeId);
    if (cubiertos.length === 0) continue;
    // Si el pago cubre un solo cargo, ese cargo se lleva todo el importe.
    const partes = cubiertos.length === 1
      ? [{ key: cubiertos[0].chargeId, amountCents: pago.amountCents }]
      : reparteEntreCargos(pago.amountCents, cubiertos);
    for (const parte of partes) {
      const actual = ganador.get(parte.key);
      // Si el cargo lo cubren dos pagos, gana el más reciente.
      if (actual === undefined || esMasReciente(pago, actual.pago)) {
        ganador.set(parte.key, { pago, importe: parte.amountCents });
      }
    }
  }
  if (ganador.size === 0) return cargos;
  const nuevos: Record<string, HouseCharge> = { ...cargos };
  for (const [chargeId, { pago, importe }] of ganador) {
    const cargo = cargos[chargeId];
    // El reparto se reparte otra vez con el importe real y los **pesos
    // congelados** que tenía el cargo.
    const partes = partesReales(importe, cargo.shares);
    nuevos[chargeId] = {
      ...cargo,
      amountCents: importe,
      // Lo previsto no se pierde: se ve «se previeron 90,00 € y han sido
      // 82,30 €».
      plannedAmountCents: cargo.amountCents,
      status: "paid",
      // Un cargo sin partes se queda como está.
      shares: partes ?? cargo.shares,
      paymentId: pago.paymentId,
      paymentStatus: pago.status,
    };
  }
  return nuevos;
}

/**
 * Lo que las correcciones **aprobadas** le hacen a los cargos: **el nombre** de
 * lo pagado cambia (regla 12: lo pagado no se cambia, el nombre sí).
 *
 * - Una corrección de un **gasto** cambia el nombre de los cargos **pagados**
 *   de ese gasto: los previstos y los saltados no se mueven (lo previsto
 *   sigue al gasto).
 * - Una corrección de un **cargo** cambia el nombre de ese cargo (esté pagado
 *   o no).
 *
 * Una corrección que está pendiente o que se ha rechazado no cambia ningún
 * nombre.
 */
function aplicaCorrecciones(
  cargos: Record<string, HouseCharge>,
  correcciones: NameCorrectionState,
): Record<string, HouseCharge> {
  const nuevos = { ...cargos };
  for (const correccion of Object.values(correcciones.corrections)) {
    if (correccion.status !== "approved") continue;
    if (correccion.expenseId !== null) {
      for (const cargo of Object.values(nuevos)) {
        if (cargo.expenseId !== correccion.expenseId) continue;
        // Solo lo pagado: lo previsto y lo saltado no se mueven (regla 12).
        if (cargo.status !== "paid") continue;
        nuevos[cargo.chargeId] = { ...cargo, name: correccion.newName };
      }
      continue;
    }
    if (correccion.chargeId === null) continue;
    const cargo = nuevos[correccion.chargeId];
    // El cargo corregido puede que ya no exista (si se borró): no hay nada que
    // renombrar.
    if (cargo === undefined) continue;
    nuevos[correccion.chargeId] = { ...cargo, name: correccion.newName };
  }
  return nuevos;
}

/**
 * Reparte el importe real de un pago entre los varios cargos que cubre, con
 * los importes previstos de cada cargo como pesos: el cargo previsto más
 * grande se lleva la parte mayor del importe pagado.
 *
 * Si todos los cargos previstos valen 0, el importe se reparte a partes
 * iguales entre ellos.
 */
function reparteEntreCargos(importePago: number, cargos: HouseCharge[]): Share<string>[] {
  const pesos = cargos.map((cargo) => ({ key: cargo.chargeId, weight: cargo.amountCents }));
  try {
    return split(importePago, pesos);
  } catch (error) {
    if (error instanceof SplitError && error.reason === "zero_weights") {
      return split(importePago, cargos.map((cargo) => ({ key: cargo.chargeId, weight: 1 })));
    }
    throw error;
  }
}

/**
 * Las partes de un cargo pagado: el importe real repartido con los pesos
 * congelados (ordenados por persona, como en el servidor).
 *
 * `null` si el cargo no tiene partes o si sus pesos no se pueden repartir: en
 * ese caso el cargo se queda como estaba.
 */
function partesReales(importe: number, shares: HouseChargeShare[]): HouseChargeShare[] | null {
  if (shares.length === 0) return null;
  const pesos = [...shares].sort(porPersonId).map((parte) => ({
    key: parte.personId,
    weight: parte.weight,
  }));
  try {
    return split(importe, pesos).map((parte) => ({
      personId: parte.key,
      weight: pesoDe(pesos, parte.key),
      amountCents: parte.amountCents,
    }));
  } catch (error) {
    if (error instanceof SplitError && error.reason === "zero_weights") return null;
    throw error;
  }
}

/** Si un pago es más reciente que otro (a igualdad, el id mayor). */
function esMasReciente(pago: PagoLeido, otro: PagoLeido): boolean {
  if (pago.createdAt !== otro.createdAt) return pago.createdAt > otro.createdAt;
  return pago.paymentId > otro.paymentId;
}

/** El peso de una persona en una lista de pesos. */
function pesoDe(pesos: Weighted<string>[], clave: string): number {
  return pesos.find((peso) => peso.key === clave)?.weight ?? 0;
}

/** Ordena por `personId`: el mismo orden en todos los dispositivos. */
function porPersonId(a: { personId: string }, b: { personId: string }): number {
  return a.personId < b.personId ? -1 : a.personId > b.personId ? 1 : 0;
}

/** Ordena por `chargeId`: el mismo orden en todos los dispositivos. */
function porChargeId(a: { chargeId: string }, b: { chargeId: string }): number {
  return a.chargeId < b.chargeId ? -1 : a.chargeId > b.chargeId ? 1 : 0;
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
  return typeof valor === "number" && Number.isFinite(valor) ? valor : null;
}

/** La lista de los datos de un evento, o `null` si no hay lista. */
function listaDe(datos: unknown, campo: string): unknown[] | null {
  if (typeof datos !== "object" || datos === null) return null;
  const valor: unknown = Reflect.get(datos, campo);
  return Array.isArray(valor) ? valor : null;
}

/** La categoría de los datos de un evento, o `null` si no es de las tres. */
function categoriaDe(datos: unknown): ChargeCategory | null {
  const valor = textoDe(datos, "category");
  if (valor === "fixed" || valor === "variable" || valor === "assigned") return valor;
  return null;
}

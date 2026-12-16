// Las compras de la casa: las compras puntuales (los productos de limpieza, el
// saco de los gatos…), que se registran en un paso (regla 14 del servidor):
// se crea el cargo suelto con su reparto y, en la misma transacción, el pago
// que lo cubre.
// En local la compra **no** es un evento propio: la escriben **dos** eventos
// del libro (el `charge_created` del cargo suelto y el `payment_created` del
// pago). Este módulo es el que **valida** que ese par de eventos sea
// coherente (que el cargo del pago sea el de la compra y que los pagadores
// sumen el importe de la compra) y el que da la **forma de la API**
// (`Purchase`: el cargo y el pago).
// Las reglas del servidor de Deno están **todas** en `canEmitPurchase`, que es
// la que consulta el plegado antes de dejar contar el evento: así cada regla
// vive en un solo sitio y los tests la pueden comprobar. Aquí solo se
// comprueba lo que esa **no puede saber**: que el cargo del pago sea el de la
// compra y que lo que ponen los pagadores sea lo que cuesta el cargo.
// Un evento que no vale **no cuenta**: se queda en el libro y `Book.fold` lo
// apunta en `book.rejected` con su `code` (para depurar).
// El dinero va en **céntimos enteros** (nunca decimales).
import { type Purchase } from "../types.ts";
import { type Book, Rejected } from "./book.ts";
import {
  type ChargeCategory,
  chargeOut,
  type ChargeState,
  type HouseCharge,
  type HouseChargeShare,
  looseChargeIdOf,
} from "./charges.ts";
import { chargeWeights, type MemberForSplit } from "./domain/charge-weights.ts";
import { parsePeriod } from "./domain/period.ts";
import { split, SplitError, type Weighted } from "./domain/split.ts";
import { type Event } from "./events.ts";
import { type HouseState } from "./house.ts";
import { type HousePayer, type HousePayment, paymentOut, type PaymentState } from "./payments.ts";

/** Una compra de la casa: el cargo suelto y el pago que lo cubre. */
export interface HousePurchase {
  /** El cargo suelto de la compra. */
  charge: HouseCharge;
  /** El pago que lo cubre. */
  payment: HousePayment;
}

/**
 * Pliega las compras de una casa y devuelve su estado.
 *
 * `houseState` es el estado **de la casa** (el que da `foldHouse`), `chargeState`
 * el de los **cargos** (L4.2) y `paymentState` el de los **pagos** (L4.4).
 *
 * Una compra es **un par**: un `charge_created` (el cargo suelto) y un
 * `payment_created` (el pago que lo cubre). El par se reconoce porque el pago
 * tiene `isPurchase: true` y su `chargeIds` tiene **un** solo cargo, que es el
 * del cargo suelto.
 *
 * Un evento que no vale **no cuenta**: se queda en el libro y se apunta en
 * `book.rejected` con su `code` (lo hace `Book.fold`).
 */
export function foldPurchases(
  book: Book,
  houseState: HouseState,
  chargeState: ChargeState,
  paymentState: PaymentState,
): PurchaseState {
  // Los cargos sueltos que lleva el libro: los de las compras. Van aparte
  // porque el estado de las compras solo guarda las compras (y el reductor
  // devuelve el estado, no lo muta).
  const cargos = new Map<string, HouseCharge>();
  const reductor = (estado: PurchaseState, evento: Event): PurchaseState => {
    switch (evento.kind) {
      case "charge_created": {
        // Las reglas las comprueba `canEmitPurchase` con el estado de este
        // momento (el de la casa).
        const permiso = canEmitPurchase(houseState, evento.kind, evento.author, evento.data);
        if (permiso !== true) throw new Rejected(permiso);
        const cargo = cargoDe(evento, houseState);
        cargos.set(cargo.chargeId, cargo);
        return estado;
      }
      case "payment_created": {
        const permiso = canEmitPurchase(houseState, evento.kind, evento.author, evento.data);
        if (permiso !== true) throw new Rejected(permiso);
        // La compra: el cargo suelto que cubre el pago y el pago que lo cubre.
        // El cargo suelta va **antes** que su pago (como en el servidor).
        const compra = compraDe(evento, cargos, chargeState, paymentState);
        return {
          ...estado,
          purchases: { ...estado.purchases, [compra.payment.paymentId]: compra },
        };
      }
      default:
        // Un evento de un tipo que las compras no conocen: no cuenta (qué tipos
        // de evento hay lo decide otra cosa, aquí no se decide).
        throw new Rejected("unknown_kind");
    }
  };
  return book.fold(reductor, emptyPurchaseState());
}

/** El estado de las compras de una casa: por id del pago. */
export interface PurchaseState {
  /** Las compras, por el id del pago que las cubre. */
  purchases: Record<string, HousePurchase>;
}

/** El estado inicial de las compras (antes de plegar nada). */
export function emptyPurchaseState(): PurchaseState {
  return { purchases: {} };
}

/**
 * Una compra tal y como lo ve quien pregunta (el `Purchase` de `core/src/types.ts`).
 *
 * `houseState` es el estado de la casa (para los nombres) y `chargeState` el de
 * los cargos.
 */
export function purchaseOut(
  purchase: HousePurchase,
  houseState: HouseState,
  chargeState: ChargeState,
): Purchase {
  return {
    charge: chargeOut(purchase.charge, houseState),
    payment: paymentOut(purchase.payment, houseState, chargeState),
  };
}

/**
 * Dice si quien firma puede emitir ese evento sobre las compras.
 *
 * Devuelve `true` o el **`code`** del error: `"not_member"`, `"not_editor"`,
 * `"allocation_not_member"`, `"payer_not_member"`, `"pot_needs_treasurer"`,
 * `"no_participants"`, `"purchase_not_found"`, `"purchase_mismatch"` o
 * `"validation"`.
 *
 * **Nunca** lanza: devuelve `true` o el `code`.
 */
export function canEmitPurchase(
  houseState: HouseState,
  kind: string,
  author: string,
  data: Record<string, unknown>,
): true | string {
  switch (kind) {
    case "charge_created": {
      // El cargo suelto lo crean los `editor` y los `admin` (como en el
      // servidor: los cargos sueltos los crean los `editor` y los `admin`).
      const miembro = houseState.members[author];
      if (miembro === undefined) return "not_member";
      if (miembro.role === "member") return "not_editor";
      // El cargo suelto tiene su id: `suelto:<YYYY-MM>`.
      const period = textoDe(data, "period");
      const chargeId = textoDe(data, "chargeId");
      if (period === null || chargeId === null) return "purchase_not_found";
      if (chargeId !== looseChargeIdOf(period)) return "purchase_not_found";
      // El nombre: un texto.
      if (textoDe(data, "name") === null) return "purchase_not_found";
      // La categoría: una de las tres.
      const category = categoriaDe(data);
      if (category === null) return "purchase_not_found";
      // El importe: un entero de un céntimo o más.
      const amountCents = numeroDe(data, "amountCents");
      if (amountCents === null || !Number.isInteger(amountCents) || amountCents < 1) {
        return "purchase_not_found";
      }
      // El periodo: un mes que vale.
      if (parsePeriod(period) === null) return "purchase_not_found";
      // El reparto: solo los `assigned` lo llevan, y lo necesitan. La regla se
      // mira por el **valor**: un reparto de verdad solo puede ser de un cargo
      // `assigned`, pero un campo de más que no trae nada se ignora (un campo
      // que no se conoce no rechaza el evento).
      const allocations = listaDe(data, "allocations");
      if (category === "assigned") {
        if (allocations === null) return "validation";
      } else if (allocations !== null && allocations.length > 0) {
        return "validation";
      }
      const reparto = repartoDe(allocations ?? []);
      if (reparto === null) return "allocation_not_member";
      // En el reparto solo puede haber gente de la casa.
      for (const parte of reparto) {
        if (!Object.hasOwn(houseState.members, parte.userId)) return "allocation_not_member";
      }
      // Y tiene que haber alguien con quien repartir.
      if (looseChargeWeights(houseState, category, reparto) === null) return "no_participants";
      return true;
    }
    case "payment_created": {
      // Cualquiera de la casa registra el pago de una compra.
      if (!Object.hasOwn(houseState.members, author)) return "not_member";
      // El pago de una compra: tiene que decirlo.
      if (data.isPurchase !== true) return "purchase_not_found";
      // Los cargos que cubre: uno solo, el cargo suelto de la compra.
      const ids = listaDe(data, "chargeIds");
      if (ids === null || ids.length !== 1 || typeof ids[0] !== "string") {
        return "purchase_mismatch";
      }
      // Los pagadores: una lista con al menos uno, cada uno de la casa (o el
      // bote) con un importe entero de un céntimo o más, y sin repetirse.
      const pagadores = pagadoresDe(houseState, data);
      if (pagadores === null) return "payer_not_member";
      if (pagadores.length === 0) return "validation";
      // Pagar desde el bote es cosa del tesorero.
      if (pagadores.some((pagador) => pagador.userId === null) && !esTesorero(houseState, author)) {
        return "pot_needs_treasurer";
      }
      // El día que se pagó.
      if (!esFechaDePago(textoDe(data, "paidAt"))) return "purchase_not_found";
      return true;
    }
    default:
      // Un tipo de evento que las compras no conocen: que lo valide otra cosa.
      return true;
  }
}

/**
 * El reparto de un cargo suelto: los pesos con que se reparte, según la
 * categoría de la casa.
 *
 * Devuelve `null` si no hay nadie con quien repartir (`no_participants`).
 */
export function looseChargeWeights(
  houseState: HouseState,
  category: ChargeCategory,
  allocations: { userId: string; weight: number }[],
): Weighted<string>[] | null {
  // Los pesos de la misma persona se suman: nadie tiene dos partes en el
  // mismo cargo (como el `repartoUnido` del servidor).
  const reparto = repartoUnido(allocations);
  // En el reparto solo puede haber gente de la casa: con uno de fuera, el cargo
  // entero no se reparte (el `code` lo pone `canEmitPurchase`).
  for (const parte of reparto) {
    if (!Object.hasOwn(houseState.members, parte.userId)) return null;
  }
  const pesos = chargeWeights(
    category,
    modoDe(houseState, category),
    miembrosDe(houseState),
    reparto,
  );
  // En la casa no hay nadie con quien repartir el cargo.
  if (pesos.length === 0) return null;
  return pesos;
}

/**
 * La compra que hace un `payment_created`: el cargo suelto que cubre y el pago
 * que lo cubre.
 */
function compraDe(
  evento: Event,
  cargos: Map<string, HouseCharge>,
  chargeState: ChargeState,
  paymentState: PaymentState,
): HousePurchase {
  const { paymentId, chargeId } = pagoDe(evento, cargos);
  // El cargo y el pago son los de sus módulos (L4.2 y L4.4): lo que se ve es
  // como queda la compra después de que el tesorero decida el pago.
  const cargo = deLosCargos(chargeState, chargeId) ?? cargos.get(chargeId);
  const pago = deLosPagos(paymentState, paymentId);
  if (cargo === undefined || pago === null) throw new Rejected("purchase_not_found");
  return { charge: cargo, payment: pago };
}

/** El cargo del estado de los cargos, o `null` si no está. */
function deLosCargos(chargeState: ChargeState, chargeId: string): HouseCharge | null {
  if (!Object.hasOwn(chargeState.charges, chargeId)) return null;
  return chargeState.charges[chargeId];
}

/** El pago del estado de los pagos, o `null` si no está. */
function deLosPagos(paymentState: PaymentState, paymentId: string): HousePayment | null {
  if (!Object.hasOwn(paymentState.payments, paymentId)) return null;
  return paymentState.payments[paymentId];
}

/**
 * El cargo suelto de una compra (el que escribe el `charge_created`): el que
 * se crea con su reparto y sus partes.
 *
 * Las reglas las ha comprobado antes `canEmitPurchase` (que es quien consulta
 * el plegado): aquí solo se construye el cargo con lo que trae el evento.
 */
function cargoDe(evento: Event, houseState: HouseState): HouseCharge {
  const chargeId = textoDe(evento.data, "chargeId");
  const name = textoDe(evento.data, "name");
  const category = categoriaDe(evento.data);
  const amountCents = numeroDe(evento.data, "amountCents");
  const period = textoDe(evento.data, "period");
  if (
    chargeId === null || name === null || category === null || amountCents === null ||
    period === null
  ) {
    throw new Rejected("purchase_not_found");
  }
  // El importe: un entero de un céntimo o más.
  if (!Number.isInteger(amountCents) || amountCents < 1) throw new Rejected("purchase_not_found");
  // El periodo: un mes que vale.
  if (parsePeriod(period) === null) throw new Rejected("purchase_not_found");
  // El reparto: lo que dice el evento (los `assigned` lo llevan y los demás no).
  const reparto = repartoDe(listaDe(evento.data, "allocations") ?? []);
  if (reparto === null) throw new Rejected("allocation_not_member");
  // Los pesos con que se reparte: los de la casa para los `fixed` y los
  // `variable`, y los del reparto para los `assigned`.
  const pesos = looseChargeWeights(houseState, category, reparto);
  if (pesos === null) throw new Rejected("no_participants");
  const partes = partesDe(amountCents, pesos);
  if (partes === null) throw new Rejected("no_participants");
  return {
    chargeId,
    // El cargo de una compra es suelto: no viene de ningún gasto del catálogo.
    expenseId: null,
    period,
    name,
    category,
    amountCents,
    plannedAmountCents: null,
    postponedTo: null,
    status: "planned",
    shares: partes,
    paymentId: null,
    paymentStatus: null,
    createdAt: evento.at,
  };
}

/**
 * El pago que cubre una compra (el que escribe el `payment_created`): su id y
 * el cargo suelto que cubre.
 *
 * El pago en sí **no** se construye aquí: es el del estado de los pagos (L4.4),
 * que es el único que sabe si el tesorero lo confirmó o lo rechazó después.
 * La regla de que el pago de una compra **nace confirmado** si solo paga el
 * bote la pone L4.4, donde vive el estado del pago: aquí no se duplica.
 */
function pagoDe(
  evento: Event,
  cargos: Map<string, HouseCharge>,
): { paymentId: string; chargeId: string } {
  const paymentId = textoDe(evento.data, "paymentId");
  if (paymentId === null) throw new Rejected("purchase_not_found");
  // Los cargos que cubre: uno solo, y el cargo suelto de la compra.
  const ids = listaDe(evento.data, "chargeIds");
  const chargeId = ids === null ? undefined : ids[0];
  if (typeof chargeId !== "string") throw new Rejected("purchase_mismatch");
  const cargo = cargos.get(chargeId);
  if (cargo === undefined) throw new Rejected("purchase_mismatch");
  // Lo que pone cada uno tiene que ser lo que cuesta la compra.
  const puesto = (listaDe(evento.data, "payers") ?? []).reduce(
    (total: number, pagador) => total + (numeroDe(pagador, "amountCents") ?? 0),
    0,
  );
  if (puesto !== cargo.amountCents) throw new Rejected("validation");
  return { paymentId, chargeId };
}

/**
 * Los pagadores de un pago, o `null` si alguno no vale.
 *
 * Cada pagador es una persona de la casa (o el bote, que es el `userId: null`)
 * con un importe entero de un céntimo o más. Nadie paga dos veces en el mismo
 * pago (el bote tampoco).
 */
function pagadoresDe(houseState: HouseState, data: Record<string, unknown>): HousePayer[] | null {
  const lista = listaDe(data, "payers");
  if (lista === null) return null;
  const pagadores: HousePayer[] = [];
  const vistos = new Set<string | null>();
  for (const entrada of lista) {
    const userId = userIdDe(entrada);
    if (userId === undefined) return null;
    const amountCents = numeroDe(entrada, "amountCents");
    if (amountCents === null || !Number.isInteger(amountCents) || amountCents < 1) return null;
    // El bote (`null`) también cuenta: dos nulos son el mismo pagador.
    if (vistos.has(userId)) return null;
    vistos.add(userId);
    // Quien paga tiene que estar en la casa.
    if (userId !== null && !Object.hasOwn(houseState.members, userId)) return null;
    // La compra no lleva `paidBy` (el del pago es de L6.5).
    pagadores.push({ userId, amountCents, paidBy: null });
  }
  return pagadores;
}

/**
 * El reparto de un evento: los pesos con `userId` (en el libro, las personas
 * son `personId`).
 *
 * `null` si algún peso no vale.
 */
function repartoDe(lista: unknown[]): { userId: string; weight: number }[] | null {
  const reparto: { userId: string; weight: number }[] = [];
  for (const entrada of lista) {
    const personId = textoDe(entrada, "personId");
    const weight = numeroDe(entrada, "weight");
    if (personId === null || weight === null) return null;
    reparto.push({ userId: personId, weight });
  }
  return reparto;
}

/**
 * Los pesos de la misma persona se suman: nadie tiene dos partes en el mismo
 * cargo (como el `repartoUnido` del servidor).
 */
function repartoUnido(
  allocations: { userId: string; weight: number }[],
): { userId: string; weight: number }[] {
  const porPersona = new Map<string, number>();
  for (const parte of allocations) {
    porPersona.set(parte.userId, (porPersona.get(parte.userId) ?? 0) + parte.weight);
  }
  return [...porPersona.entries()].map(([userId, weight]) => ({ userId, weight }));
}

/**
 * El modo de reparto de la casa para una categoría: los fijos y los variables
 * usan el de su categoría; los asignados llevan sus propios pesos.
 */
function modoDe(houseState: HouseState, category: ChargeCategory): "income" | "shares" {
  if (category === "fixed") return houseState.fixedSplit;
  if (category === "variable") return houseState.variableSplit;
  return "shares";
}

/**
 * Los miembros de la casa para el reparto.
 *
 * En local **no hay ingresos** de los miembros (en el servidor el reparto por
 * ingresos usa los del usuario): con `works: false` y sin ingresos, el modo
 * `"income"` cae a partes iguales (el `chargeWeights` ya lo hace).
 */
function miembrosDe(houseState: HouseState): MemberForSplit[] {
  return Object.values(houseState.members).map((miembro) => ({
    userId: miembro.personId,
    participates: miembro.participates,
    works: false,
    monthlyIncomeCents: null,
  }));
}

/**
 * Las partes de un cargo: una por peso, con su peso y su parte. Las partes
 * suman exactamente el importe.
 *
 * `null` si los pesos no se pueden repartir (todos valen cero).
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

/** El peso de una persona en una lista de pesos. */
function pesoDe(pesos: Weighted<string>[], clave: string): number {
  return pesos.find((peso) => peso.key === clave)?.weight ?? 0;
}

/** Si la persona es la **tesorera** de la casa. */
function esTesorero(houseState: HouseState, personId: string): boolean {
  const miembro = houseState.members[personId];
  if (miembro === undefined) return false;
  return miembro.isTreasurer;
}

/** El `userId` de un pagador: un texto, `null` (el bote) o `undefined` si no vale. */
function userIdDe(entrada: unknown): string | null | undefined {
  if (typeof entrada !== "object" || entrada === null) return undefined;
  const valor: unknown = Reflect.get(entrada, "userId");
  if (valor === null) return null;
  return typeof valor === "string" ? valor : undefined;
}

/** Si el día que se pagó es una fecha ("YYYY-MM-DD", con un día de 1 a 31). */
function esFechaDePago(fecha: string | null): boolean {
  if (fecha === null) return false;
  const coincidencia = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fecha);
  if (coincidencia === null) return false;
  const dia = Number(coincidencia[3]);
  return dia >= 1 && dia <= 31;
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

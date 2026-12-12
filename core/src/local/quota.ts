// La cuota de la casa en un mes: lo que le toca poner a cada persona, y el modo
// de excedente de cada una (qué quiere hacer con lo que le sobra).
// Las reglas son las del servidor de Deno (ver
// `../Server/src/modules/balance/service.ts`, `cuotaDeLaCasa`): lo previsto, lo
// pagado, lo que tenía a favor al acabar el mes anterior y lo que le queda por
// poner. El **mes efectivo** de un cargo es el mes al que está aplazado, o el
// suyo (como en el servidor).
// El dinero va en **céntimos enteros** (nunca decimales).
import { periodOf } from "../period.ts";
import type { Quota, QuotaPersonLine, SurplusMode } from "../types.ts";
import { type BalanceState } from "./balances.ts";
import { type ChargeState, effectivePeriod } from "./charges.ts";
import {
  type ContributionLine,
  type PaymentLine,
  saldoDePersona,
  type ShareInput,
} from "./domain/balance.ts";
import { type HouseState } from "./house.ts";

/**
 * La cuota de la casa en un mes: lo que le toca poner a cada persona.
 *
 * `period` es el mes ("YYYY-MM"). `now` es el `now` de la consulta (el mes en
 * curso se calcula como los demás).
 */
export function houseQuota(
  houseState: HouseState,
  chargeState: ChargeState,
  balanceState: BalanceState,
  period: string,
  now: number,
): Quota {
  // Los cargos ya vienen plegados (con su propio `now`): aquí no hay que
  // mirar la hora.
  void now;

  const partes = partesPorPersona(chargeState);
  const aportaciones = aportacionesPorPersona(balanceState);
  const pagos = pagosPorPersona(balanceState);

  const people: QuotaPersonLine[] = [];
  // Los miembros de la casa, ordenados por su id (en local no hay nombre de
  // usuario: la persona es su id).
  for (const userId of Object.keys(houseState.members).sort()) {
    const misPartes = partes[userId] ?? [];
    const misAportaciones = aportaciones[userId] ?? [];
    const misPagos = pagos[userId] ?? [];

    // Lo previsto del mes: solo los cargos **previstos**. Lo saltado no cuenta
    // en nada (la casa decidió no pagarlo) y lo pagado va a su cuenta.
    const plannedCents = suma(
      misPartes
        .filter((parte) => parte.mes === period && parte.linea.status === "planned")
        .map((parte) => parte.linea.amountCents),
    );
    // Lo pagado del mes: solo los cargos **pagados**.
    const paidCents = suma(
      misPartes
        .filter((parte) => parte.mes === period && parte.linea.status === "paid")
        .map((parte) => parte.linea.amountCents),
    );

    // El crédito: lo que tenía a favor al acabar el mes anterior. Es el saldo
    // de siempre (regla 8) hasta entonces: solo lo pagado es deuda de alguien.
    const saldo = saldoDePersona({
      shares: misPartes.filter((parte) => parte.mes < period).map((parte) => parte.linea),
      contributions: misAportaciones
        .filter((aportacion) => aportacion.mes < period)
        .map((aportacion) => aportacion.linea),
      payments: misPagos.filter((pago) => pago.mes < period).map((pago) => pago.linea),
    });
    // Un saldo positivo es que debe: el crédito es 0.
    const creditCents = Math.max(0, -saldo.balanceCents);

    // Lo que ya ha puesto este mes: lo que se le descuenta de lo que toca. Lo
    // pendiente no cuenta: no es dinero de la casa.
    const contributedCents = suma(
      misAportaciones
        .filter((aportacion) =>
          aportacion.mes === period && aportacion.linea.status === "confirmed"
        )
        .map((aportacion) => aportacion.linea.amountCents),
    );
    const paidOutOfPocketCents = suma(
      misPagos
        .filter((pago) => pago.mes === period && pago.linea.status === "confirmed")
        .map((pago) => pago.linea.amountCents),
    );

    // Lo que le queda por poner: lo previsto más lo pagado, menos el crédito y
    // menos lo que ya ha puesto este mes. Nunca sale negativo.
    const dueCents = Math.max(
      0,
      plannedCents + paidCents - creditCents - contributedCents - paidOutOfPocketCents,
    );

    people.push({
      userId,
      // En local no hay nombre de usuario: la persona es su id.
      username: "",
      name: houseState.members[userId].name ?? "",
      plannedCents,
      paidCents,
      creditCents,
      dueCents,
    });
  }

  return { period, people };
}

/**
 * El modo de excedente de cada persona, por `personId`.
 *
 * Sale del estado de la casa (cada miembro tiene el suyo).
 */
export function surplusOf(houseState: HouseState, personId: string): SurplusMode {
  const miembro = houseState.members[personId];
  // Quien no está en la casa no tiene modo de excedente: el de por defecto.
  if (miembro === undefined) return "carry";
  return miembro.surplus;
}

/** Una línea de una persona con el mes al que pertenece. */
interface LineaDelMes<T> {
  /** El mes al que toca ("YYYY-MM"). */
  mes: string;
  /** La línea. */
  linea: T;
}

/**
 * Las partes de cargo de cada persona, con el mes al que tocan.
 *
 * El mes de un cargo es su **mes efectivo**: un cargo aplazado cuenta en el mes
 * al que se aplazó, no en el suyo.
 */
function partesPorPersona(chargeState: ChargeState): Record<string, LineaDelMes<ShareInput>[]> {
  const partes: Record<string, LineaDelMes<ShareInput>[]> = {};
  for (const cargo of Object.values(chargeState.charges)) {
    const mes = effectivePeriod(cargo);
    for (const parte of cargo.shares) {
      anota(partes, parte.personId, {
        mes,
        linea: {
          chargeId: cargo.chargeId,
          period: cargo.period,
          name: cargo.name,
          amountCents: parte.amountCents,
          createdAt: new Date(cargo.createdAt).toISOString(),
          status: cargo.status,
        },
      });
    }
  }
  return partes;
}

/**
 * Las aportaciones de cada persona, con el mes en que se crearon.
 *
 * El mes de una aportación es el de su **creación** (no el de la decisión).
 */
function aportacionesPorPersona(
  balanceState: BalanceState,
): Record<string, LineaDelMes<ContributionLine>[]> {
  const aportaciones: Record<string, LineaDelMes<ContributionLine>[]> = {};
  for (const [userId, lista] of Object.entries(balanceState.contributionsDetail)) {
    for (const aportacion of lista) {
      anota(aportaciones, userId, {
        mes: periodOf(new Date(aportacion.createdAt)),
        linea: { amountCents: aportacion.amountCents, status: aportacion.status },
      });
    }
  }
  return aportaciones;
}

/**
 * Los pagos de bolsillo de cada persona, con el mes en que se pagaron.
 *
 * El mes de un pago es el de su **fecha de pago** (los primeros siete
 * caracteres de "YYYY-MM-DD").
 */
function pagosPorPersona(balanceState: BalanceState): Record<string, LineaDelMes<PaymentLine>[]> {
  const pagos: Record<string, LineaDelMes<PaymentLine>[]> = {};
  for (const [userId, lista] of Object.entries(balanceState.paymentsDetail)) {
    for (const pago of lista) {
      anota(pagos, userId, {
        mes: pago.paidAt.slice(0, 7),
        linea: { amountCents: pago.amountCents, status: pago.status },
      });
    }
  }
  return pagos;
}

/** Anota un valor en la lista de una persona. */
function anota<T>(
  diccionario: Record<string, LineaDelMes<T>[]>,
  userId: string,
  valor: LineaDelMes<T>,
): void {
  const lista = diccionario[userId] ?? [];
  lista.push(valor);
  diccionario[userId] = lista;
}

/** Suma de importes en céntimos (siempre enteros). */
function suma(importes: number[]): number {
  return importes.reduce((acc, importe) => acc + importe, 0);
}

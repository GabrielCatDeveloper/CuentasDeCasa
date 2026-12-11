/**
 * La lógica pura de las temporadas de precios y del plan de pagos.
 *
 * Lógica pura: no sabe nada del libro, de HTTP ni de la base de datos. El día
 * de hoy llega **inyectado** (como una cadena "YYYY-MM-DD"), así que estas
 * funciones se pueden probar con cualquier fecha.
 *
 * Es lo que dice el servidor de Deno (`../Server/src/domain/payment-plan.ts`),
 * con las fechas como cadenas en vez de como `Date`: aquí no hay `Date` ni
 * zona horaria, porque un plazo se atrasa por **días de calendario**.
 */

import type { ExpenseSeason, PaymentPlanInstallment } from "../../types.ts";

/** Una temporada, tal y como la usan estas funciones: los meses y el importe. */
export interface TemporadaDeGasto {
  fromMonth: number;
  toMonth: number;
  amountCents: number;
}

/** Un plazo de un plan de pagos, tal y como lo usan estas funciones. */
export interface PlazoDePlan {
  position: number;
  amountCents: number;
  /** El día hasta el que se puede poner este plazo ("YYYY-MM-DD"). */
  dueOn: string;
}

/**
 * Los meses (1-12) que cubre una temporada, empezando por `fromMonth`.
 *
 * Si `toMonth` es menor que `fromMonth`, la temporada **pasa por enero**
 * (noviembre-febrero: 11, 12, 1, 2).
 */
export function mesesDeLaTemporada(temporada: TemporadaDeGasto): number[] {
  const meses: number[] = [];
  // Como mucho doce meses: así la temporada da la vuelta por enero sin que un
  // dato raro pueda dejar el bucle dando vueltas.
  for (let i = 0; i < 12; i++) {
    const mes = ((temporada.fromMonth - 1 + i) % 12) + 1;
    meses.push(mes);
    if (mes === temporada.toMonth) break;
  }
  return meses;
}

/**
 * El previsto de un mes: el de la temporada que cubre ese mes, o el del gasto
 * si ese mes no está en ninguna.
 */
export function plannedAmountFor(
  seasons: ExpenseSeason[],
  month: number,
  plannedCents: number,
): number {
  for (const season of seasons) {
    // La primera temporada que cubre el mes es la que manda: las temporadas no
    // comparten meses, pero el gasto puede no tener ninguna.
    if (mesesDeLaTemporada(season).includes(month)) {
      return season.amountCents;
    }
  }
  return plannedCents;
}

/**
 * Si dos temporadas comparten un mes (para avisar antes de mandarlo).
 *
 * Se mira mes a mes: si un mes aparece dos veces, hay solape. Dos temporadas
 * que comparten un mes harían que el previsto de ese mes dependiera de cuál
 * de las dos se mirase.
 */
export function seasonsOverlap(seasons: ExpenseSeason[]): boolean {
  const meses = new Set<number>();
  for (const season of seasons) {
    for (const mes of mesesDeLaTemporada(season)) {
      // Un mes que ya estaba es que otra temporada lo cubre también.
      if (meses.has(mes)) return true;
      meses.add(mes);
    }
  }
  return false;
}

/**
 * La suma de los plazos de un plan de pagos (lo que tiene que sumar).
 */
export function installmentsTotal(installments: { amountCents: number }[]): number {
  return installments.reduce((total, installment) => total + installment.amountCents, 0);
}

/**
 * Cómo va un plan de pagos: lo puesto, los plazos cubiertos y los atrasados.
 *
 * `hoy` es el día de hoy de la casa ("YYYY-MM-DD"): lo que decide si un plazo
 * va atrasado. Un plazo que vence hoy **no** va atrasado (es el plazo de hoy),
 * así que la comparación es por día, no por instante: como las dos fechas son
 * "YYYY-MM-DD", compararlas como cadena es compararlas por calendario.
 */
export function planState(
  installments: PlazoDePlan[],
  paidCents: number,
  totalCents: number,
  hoy: string,
): {
  paidCents: number;
  status: "active" | "completed";
  installments: PaymentPlanInstallment[];
} {
  const salida: PaymentPlanInstallment[] = [];
  // Lo que queda de lo puesto por repartir entre los plazos que vienen detrás.
  let restante = paidCents;
  // La suma de los importes de los plazos ya vistos: un plazo está cubierto
  // cuando lo puesto llega a esa suma (la suya y la de los anteriores).
  let sumaAcumulada = 0;

  for (const plazo of installments) {
    // Lo puesto se reparte entre los plazos en orden: a este plazo le toca lo
    // que queda y nunca más de su propio importe.
    const cubierto = Math.min(Math.max(restante, 0), plazo.amountCents);
    restante -= cubierto;
    sumaAcumulada += plazo.amountCents;

    let status: PaymentPlanInstallment["status"];
    if (paidCents >= sumaAcumulada) {
      status = "paid";
    } else if (plazo.dueOn < hoy) {
      // Solo se atrasa lo que no está cubierto y cuyo día ya pasó.
      status = "late";
    } else {
      status = "pending";
    }

    salida.push({
      position: plazo.position,
      amountCents: plazo.amountCents,
      dueOn: plazo.dueOn,
      paidCents: cubierto,
      status,
    });
  }

  return {
    paidCents,
    // El plan se cumple cuando lo puesto llega a lo que tenía por poner: lo que
    // sobra (o lo que falta) no cambia el estado del plan.
    status: paidCents >= totalCents ? "completed" : "active",
    installments: salida,
  };
}

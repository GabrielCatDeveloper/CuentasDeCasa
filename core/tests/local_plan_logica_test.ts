import { assertEquals } from "@std/assert";
import {
  installmentsTotal,
  mesesDeLaTemporada,
  plannedAmountFor,
  planState,
  seasonsOverlap,
} from "../mod.ts";
import type { ExpenseSeason, PlazoDePlan } from "../mod.ts";

// La lógica pura de las temporadas y del plan de pagos: sin servidor y sin
// red. Las cifras van escritas a mano (nunca calculadas con las funciones que
// se prueban).

Deno.test("el previsto de un mes es el de su temporada", () => {
  // Las temporadas de la luz: de mayo a septiembre, con su margen.
  const luz: ExpenseSeason = {
    fromMonth: 5,
    toMonth: 9,
    amountCents: 9000,
    estimateMinCents: 6000,
    estimateMaxCents: 9000,
  };

  // Julio está en la temporada: el previsto es el de la temporada (90,00 €).
  assertEquals(plannedAmountFor([luz], 7, 3000), 9000);
  // Noviembre no está en ninguna temporada: manda el del gasto (30,00 €).
  assertEquals(plannedAmountFor([luz], 11, 3000), 3000);
  // Abril tampoco está.
  assertEquals(plannedAmountFor([luz], 4, 3000), 3000);
  // Sin temporadas, siempre el del gasto.
  assertEquals(plannedAmountFor([], 7, 3000), 3000);

  // Con dos temporadas, la de invierno (noviembre-febrero) pasa por enero.
  const invierno: ExpenseSeason = {
    fromMonth: 11,
    toMonth: 2,
    amountCents: 5000,
    estimateMinCents: null,
    estimateMaxCents: null,
  };
  const las = [luz, invierno];
  // Enero está en la segunda temporada (la que pasa por enero).
  assertEquals(plannedAmountFor(las, 1, 3000), 5000);
  // Julio está en la primera.
  assertEquals(plannedAmountFor(las, 7, 3000), 9000);

  // Los meses de una temporada que pasa por enero.
  assertEquals(mesesDeLaTemporada({ fromMonth: 11, toMonth: 2, amountCents: 5000 }), [
    11,
    12,
    1,
    2,
  ]);
  // Y los de una que no pasa por enero.
  assertEquals(mesesDeLaTemporada({ fromMonth: 5, toMonth: 9, amountCents: 9000 }), [
    5,
    6,
    7,
    8,
    9,
  ]);
  // Una temporada de un solo mes.
  assertEquals(mesesDeLaTemporada({ fromMonth: 3, toMonth: 3, amountCents: 1000 }), [3]);
});

Deno.test("dos temporadas no pueden compartir un mes", () => {
  const verano: ExpenseSeason = {
    fromMonth: 5,
    toMonth: 9,
    amountCents: 9000,
    estimateMinCents: 6000,
    estimateMaxCents: 9000,
  };
  const invierno: ExpenseSeason = {
    fromMonth: 11,
    toMonth: 2,
    amountCents: 5000,
    estimateMinCents: null,
    estimateMaxCents: null,
  };

  // Sin temporadas no hay nada que solapar.
  assertEquals(seasonsOverlap([]), false);
  // Mayo-septiembre y noviembre-febrero no se pisan.
  assertEquals(seasonsOverlap([verano, invierno]), false);
  // Mayo-septiembre y julio-octubre sí: julio, agosto y septiembre.
  const otono: ExpenseSeason = {
    fromMonth: 7,
    toMonth: 10,
    amountCents: 7000,
    estimateMinCents: null,
    estimateMaxCents: null,
  };
  assertEquals(seasonsOverlap([verano, otono]), true);
  // Y dos temporadas del mismo mes también.
  const marzo: ExpenseSeason = {
    fromMonth: 3,
    toMonth: 3,
    amountCents: 1000,
    estimateMinCents: null,
    estimateMaxCents: null,
  };
  const otroMarzo: ExpenseSeason = {
    fromMonth: 3,
    toMonth: 3,
    amountCents: 2000,
    estimateMinCents: null,
    estimateMaxCents: null,
  };
  assertEquals(seasonsOverlap([marzo, otroMarzo]), true);
});

Deno.test("los plazos de un plan de pagos se suman", () => {
  // 40,00 € y 50,00 €: 90,00 €.
  assertEquals(installmentsTotal([{ amountCents: 4000 }, { amountCents: 5000 }]), 9000);
  // Sin plazos no hay nada que sumar.
  assertEquals(installmentsTotal([]), 0);
  // Y con tres plazos pequeños: 1 + 2 + 3 = 6.
  assertEquals(
    installmentsTotal([{ amountCents: 1 }, { amountCents: 2 }, { amountCents: 3 }]),
    6,
  );
});

Deno.test("un plan de pagos se cubre por orden", () => {
  const plazos: PlazoDePlan[] = [
    { position: 1, amountCents: 4000, dueOn: "2026-03-10" },
    { position: 2, amountCents: 5000, dueOn: "2026-04-10" },
  ];
  const copia = plazos.map((plazo) => ({ ...plazo }));

  // Con 50,00 € puestos: el primer plazo se cubre entero y el segundo solo a
  // medias (10,00 €). El plan sigue activo (faltan 40,00 €).
  const aMedias = planState(plazos, 5000, 9000, "2026-03-15");
  assertEquals(aMedias.paidCents, 5000);
  assertEquals(aMedias.status, "active");
  assertEquals(aMedias.installments, [
    {
      position: 1,
      amountCents: 4000,
      dueOn: "2026-03-10",
      paidCents: 4000,
      status: "paid",
    },
    {
      position: 2,
      amountCents: 5000,
      dueOn: "2026-04-10",
      paidCents: 1000,
      status: "pending",
    },
  ]);

  // Con 90,00 € puestos los dos plazos quedan cubiertos y el plan se cumple.
  const entero = planState(plazos, 9000, 9000, "2026-03-15");
  assertEquals(entero.status, "completed");
  assertEquals(entero.installments.map((plazo) => plazo.status), ["paid", "paid"]);
  assertEquals(entero.installments[1].paidCents, 5000);

  // Con 20,00 € puestos y sin que haya vencido el primer plazo (hoy es antes
  // del 10 de marzo), el primero está pendiente a medias y el segundo sin
  // nada: ninguno va atrasado.
  const parcial = planState(plazos, 2000, 9000, "2026-03-05");
  assertEquals(parcial.installments, [
    {
      position: 1,
      amountCents: 4000,
      dueOn: "2026-03-10",
      paidCents: 2000,
      status: "pending",
    },
    {
      position: 2,
      amountCents: 5000,
      dueOn: "2026-04-10",
      paidCents: 0,
      status: "pending",
    },
  ]);

  // Lo mismo pero con el día ya pasado: el primer plazo ya venció y no está
  // cubierto, así que va atrasado.
  const vencido = planState(plazos, 2000, 9000, "2026-03-15");
  assertEquals(vencido.installments[0].status, "late");

  // Sin nada puesto y con los dos plazos vencidos: los dos van atrasados.
  const atrasado = planState(plazos, 0, 9000, "2026-05-01");
  assertEquals(atrasado.installments.map((plazo) => plazo.status), ["late", "late"]);

  // Un plazo que vence hoy no va atrasado: es el plazo de hoy.
  const venceHoy = planState(plazos, 0, 9000, "2026-03-10");
  assertEquals(venceHoy.installments[0].status, "pending");

  // La lista de plazos que llega no se toca.
  assertEquals(plazos, copia);
});

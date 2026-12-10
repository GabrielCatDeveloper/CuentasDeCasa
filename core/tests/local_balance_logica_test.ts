import { assertEquals } from "@std/assert";
import {
  addMonthsToPeriod,
  cajaDelBote,
  formatCents,
  formatPeriod,
  isDue,
  monthsSince,
  parsePeriod,
  repartirPartes,
  saldoDePersona,
} from "../mod.ts";
import type { ContributionLine, PaymentLine, PersonBalanceInput, ShareInput } from "../mod.ts";

// Los datos son de Ana y están a mano (sin servidor y sin red): las cifras van
// escritas, no calculadas con las funciones que se prueban.

Deno.test("el saldo de una persona cuenta solo lo pagado", () => {
  // Ana tiene tres partes de cargo: una pagada (deuda), una prevista (no es
  // deuda de nadie) y una saltada (tampoco). Solo cuenta la pagada.
  const ana: PersonBalanceInput = {
    shares: [
      {
        chargeId: "c1",
        period: "2026-01",
        name: "Luz",
        amountCents: 20000,
        createdAt: "2026-01-01T00:00:00.000Z",
        status: "paid",
      },
      {
        chargeId: "c2",
        period: "2026-02",
        name: "Agua",
        amountCents: 5000,
        createdAt: "2026-02-01T00:00:00.000Z",
        status: "planned",
      },
      {
        chargeId: "c3",
        period: "2026-03",
        name: "Internet",
        amountCents: 3000,
        createdAt: "2026-03-01T00:00:00.000Z",
        status: "skipped",
      },
    ],
    contributions: [
      { amountCents: 10000, status: "confirmed" },
      { amountCents: 2000, status: "pending" },
    ],
    payments: [
      { amountCents: 2000, status: "confirmed" },
      { amountCents: 500, status: "rejected" },
    ],
  };

  // Le han cargado 200,00 €, ha aportado 100,00 € al bote y ha pagado 20,00 € de
  // su bolsillo: debe 80,00 € (200 − 100 − 20 + 0). Lo pendiente va aparte y lo
  // rechazado no cuenta en nada.
  assertEquals(saldoDePersona(ana), {
    chargedCents: 20000,
    contributedCents: 10000,
    paidOutOfPocketCents: 2000,
    refundedCents: 0,
    pendingCents: 2000,
    balanceCents: 8000,
  });

  // Sin devoluciones, `refundedCents` sale 0 (no `undefined`).
  assertEquals(saldoDePersona(ana).refundedCents, 0);

  // Con una devolución de 15,00 € del bote: la devolución suma a su favor y
  // deja en 95,00 € lo que debe (200 − 100 − 20 + 15).
  const conDevolucion = saldoDePersona({ ...ana, refunds: [{ amountCents: 1500 }] });
  assertEquals(conDevolucion.refundedCents, 1500);
  assertEquals(conDevolucion.balanceCents, 9500);

  // Una parte sin estado cuenta como deuda: lo que no se sabe que esté previsto
  // ni saltado no puede desaparecer del saldo (210 − 100 − 20 + 0).
  const conParteSuelta = saldoDePersona({
    ...ana,
    shares: [
      ...ana.shares,
      {
        chargeId: "c4",
        period: "2026-04",
        name: "Comunidad",
        amountCents: 1000,
        createdAt: "2026-04-01T00:00:00.000Z",
      },
    ],
  });
  assertEquals(conParteSuelta.chargedCents, 21000);
  assertEquals(conParteSuelta.balanceCents, 9000);
});

Deno.test("la caja del bote descuenta lo pagado y lo devuelto", () => {
  // Se han recogido 200,00 € (más 50,00 € pendientes) y se han pagado 600,00 €
  // (más 10,00 € pendientes): la caja queda en −400,00 €.
  const aportaciones: ContributionLine[] = [
    { amountCents: 10000, status: "confirmed" },
    { amountCents: 10000, status: "confirmed" },
    { amountCents: 5000, status: "pending" },
  ];
  const pagos: PaymentLine[] = [
    { amountCents: 60000, status: "confirmed" },
    { amountCents: 1000, status: "pending" },
  ];
  assertEquals(cajaDelBote(aportaciones, pagos), -40000);

  // Una devolución de 5,00 € sale también del bote: −405,00 €.
  assertEquals(cajaDelBote(aportaciones, pagos, [{ amountCents: 500 }]), -40500);

  // Con más pagado que recogido la caja sale negativa: se enseña tal cual.
  assertEquals(
    cajaDelBote(
      [{ amountCents: 100, status: "confirmed" }],
      [{ amountCents: 200, status: "confirmed" }],
    ),
    -100,
  );
});

Deno.test("las partes se cubren de la mas antigua a la mas nueva", () => {
  // Ana tiene tres partes de 50,00 €, una por mes.
  const partes: ShareInput[] = [
    {
      chargeId: "c1",
      period: "2026-01",
      name: "Luz",
      amountCents: 5000,
      createdAt: "2026-01-01T00:00:00.000Z",
    },
    {
      chargeId: "c2",
      period: "2026-02",
      name: "Agua",
      amountCents: 5000,
      createdAt: "2026-02-01T00:00:00.000Z",
    },
    {
      chargeId: "c3",
      period: "2026-03",
      name: "Internet",
      amountCents: 5000,
      createdAt: "2026-03-01T00:00:00.000Z",
    },
  ];
  const copia = partes.map((parte) => ({ ...parte }));

  // Con 70,00 € se cubren las partes más antiguas primero: la de enero entera,
  // la de febrero a medias y la de marzo nada.
  assertEquals(repartirPartes(partes, 7000), [
    {
      chargeId: "c1",
      period: "2026-01",
      name: "Luz",
      amountCents: 5000,
      coveredCents: 5000,
      status: "paid",
    },
    {
      chargeId: "c2",
      period: "2026-02",
      name: "Agua",
      amountCents: 5000,
      coveredCents: 2000,
      status: "partial",
    },
    {
      chargeId: "c3",
      period: "2026-03",
      name: "Internet",
      amountCents: 5000,
      coveredCents: 0,
      status: "pending",
    },
  ]);

  // El array que llega no se toca: sigue igual y en el mismo orden.
  assertEquals(partes, copia);

  // Sin dinero no se cubre nada (ni con 0 ni con una cantidad negativa).
  const sinNada = repartirPartes(partes, 0);
  assertEquals(sinNada.map((parte) => parte.coveredCents), [0, 0, 0]);
  assertEquals(sinNada.map((parte) => parte.status), ["pending", "pending", "pending"]);
  assertEquals(repartirPartes(partes, -100).map((parte) => parte.coveredCents), [0, 0, 0]);

  // Con 200,00 € se cubren las tres.
  const todas = repartirPartes(partes, 20000);
  assertEquals(todas.map((parte) => parte.coveredCents), [5000, 5000, 5000]);
  assertEquals(todas.map((parte) => parte.status), ["paid", "paid", "paid"]);

  // Una parte de 0 céntimos está cubierta entera: no hay nada que pagar.
  const vacia: ShareInput[] = [
    {
      chargeId: "c0",
      period: "2026-01",
      name: "Nada",
      amountCents: 0,
      createdAt: "2026-01-01T00:00:00.000Z",
    },
  ];
  assertEquals(repartirPartes(vacia, 0), [
    {
      chargeId: "c0",
      period: "2026-01",
      name: "Nada",
      amountCents: 0,
      coveredCents: 0,
      status: "paid",
    },
  ]);

  // El reparto es de la más antigua a la más nueva aunque lleguen al revés, y lo
  // que sale conserva el orden en que llegaron.
  const alReves: ShareInput[] = [partes[2], partes[1], partes[0]];
  const repartidasAlReves = repartirPartes(alReves, 5000);
  assertEquals(repartidasAlReves[0].chargeId, "c3");
  assertEquals(repartidasAlReves[0].coveredCents, 0);
  assertEquals(repartidasAlReves[0].status, "pending");
  assertEquals(repartidasAlReves[2].chargeId, "c1");
  assertEquals(repartidasAlReves[2].coveredCents, 5000);
  assertEquals(repartidasAlReves[2].status, "paid");

  // A igual de periodo va primero el cargo más antiguo.
  const atadas: ShareInput[] = [
    {
      chargeId: "z",
      period: "2026-01",
      name: "Tarde",
      amountCents: 1000,
      createdAt: "2026-01-02T00:00:00.000Z",
    },
    {
      chargeId: "a",
      period: "2026-01",
      name: "Mañana",
      amountCents: 1000,
      createdAt: "2026-01-01T00:00:00.000Z",
    },
  ];
  const repartidasAtadas = repartirPartes(atadas, 1000);
  assertEquals(repartidasAtadas[0].coveredCents, 0);
  assertEquals(repartidasAtadas[1].coveredCents, 1000);

  // Y a igual de periodo y de fecha, el que tiene el id más bajo.
  const mismos: ShareInput[] = [
    {
      chargeId: "b",
      period: "2026-01",
      name: "B",
      amountCents: 1000,
      createdAt: "2026-01-01T00:00:00.000Z",
    },
    {
      chargeId: "a",
      period: "2026-01",
      name: "A",
      amountCents: 1000,
      createdAt: "2026-01-01T00:00:00.000Z",
    },
  ];
  const repartidasMismos = repartirPartes(mismos, 1000);
  assertEquals(repartidasMismos[0].coveredCents, 0);
  assertEquals(repartidasMismos[1].coveredCents, 1000);
});

Deno.test("un gasto toca cada cierto numero de meses", () => {
  const start = parsePeriod("2026-01")!;
  assertEquals(start, { year: 2026, month: 1 });

  // Todos los meses.
  assertEquals(isDue("monthly", start, parsePeriod("2026-03")!), true);
  // Nunca antes de empezar.
  assertEquals(isDue("monthly", start, parsePeriod("2025-12")!), false);

  // Solo una vez: el mes en que empezó.
  assertEquals(isDue("once", start, parsePeriod("2026-01")!), true);
  assertEquals(isDue("once", start, parsePeriod("2026-02")!), false);

  // Cada dos meses: enero, marzo, mayo...
  assertEquals(isDue("bimonthly", start, parsePeriod("2026-03")!), true);
  assertEquals(isDue("bimonthly", start, parsePeriod("2026-02")!), false);

  // Cada tres meses: enero, abril, julio...
  assertEquals(isDue("quarterly", start, parsePeriod("2026-04")!), true);
  assertEquals(isDue("quarterly", start, parsePeriod("2026-02")!), false);

  // Cada seis meses: enero, julio...
  assertEquals(isDue("semiannual", start, parsePeriod("2026-07")!), true);
  assertEquals(isDue("semiannual", start, parsePeriod("2026-06")!), false);

  // Cada doce meses: enero del año siguiente.
  assertEquals(isDue("yearly", start, parsePeriod("2027-01")!), true);
  assertEquals(isDue("yearly", start, parsePeriod("2026-06")!), false);

  // Los periodos que no valen: el mes no existe, el formato no es exacto o el
  // año está fuera de 2000-2999.
  assertEquals(parsePeriod("2026-13"), null);
  assertEquals(parsePeriod("2026-1"), null);
  assertEquals(parsePeriod("2026"), null);
  assertEquals(parsePeriod("1999-12"), null);
  assertEquals(parsePeriod("3000-01"), null);

  // El periodo se escribe con ceros.
  assertEquals(formatPeriod({ year: 2026, month: 3 }), "2026-03");

  // Los meses entre dos periodos (negativo si el segundo es anterior).
  assertEquals(monthsSince(parsePeriod("2026-04")!, parsePeriod("2026-01")!), 3);
  assertEquals(monthsSince(parsePeriod("2026-01")!, parsePeriod("2026-04")!), -3);

  // Sumar meses cruza el año en los dos sentidos.
  assertEquals(addMonthsToPeriod({ year: 2026, month: 12 }, 1), { year: 2027, month: 1 });
  assertEquals(addMonthsToPeriod({ year: 2026, month: 1 }, -1), { year: 2025, month: 12 });
  assertEquals(addMonthsToPeriod({ year: 2026, month: 1 }, 24), { year: 2028, month: 1 });

  // El dinero del núcleo (que ya existe): aquí solo se comprueba que da lo mismo.
  assertEquals(formatCents(123456), "1.234,56 €");
  assertEquals(formatCents(0), "0,00 €");
});

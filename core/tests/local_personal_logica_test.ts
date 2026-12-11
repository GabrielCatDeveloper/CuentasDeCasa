import { assertEquals } from "@std/assert";
import type { DebtStatus, PersonalDebt, PersonalRepayment, RepaymentStatus } from "../mod.ts";
import { accountOf, remainingOf, summaryOf } from "../mod.ts";

// Los datos son de Ana y están a mano (sin servidor y sin red): las cifras van
// escritas, no calculadas con las funciones que se prueban.

/** Una deuda a mano, para las funciones puras (no hace falta el servidor). */
function deuda(
  direction: "i_owe" | "owes_me",
  amountCents: number,
  status: DebtStatus = "open",
  repayments: PersonalRepayment[] = [],
  counterpartyKind: "user" | "contact" = "user",
  counterpartyId: string = "u-1",
): PersonalDebt {
  const repaymentsPorId: Record<string, PersonalRepayment> = {};
  for (const devolucion of repayments) repaymentsPorId[devolucion.repaymentId] = devolucion;
  return {
    debtId: `d-${direction}-${amountCents}`,
    direction,
    counterpartyId,
    counterpartyKind,
    amountCents,
    note: null,
    status,
    createdById: "u-1",
    createdAt: 1_767_225_600_000,
    decidedById: null,
    decidedAt: null,
    repayments: repaymentsPorId,
    deletedAt: null,
  };
}

/** Una devolución a mano, para las funciones puras. */
function devolucion(
  repaymentId: string,
  amountCents: number,
  status: RepaymentStatus,
): PersonalRepayment {
  return {
    repaymentId,
    debtId: "d-i_owe-4500",
    amountCents,
    paidAt: "2026-12-01",
    note: null,
    status,
    createdById: "u-1",
    createdAt: 1_767_225_600_000,
    decidedById: null,
    decidedAt: null,
  };
}

Deno.test("lo que queda de una deuda en local", () => {
  // Una deuda de 45,00 € sin devoluciones: quedan los 45,00 €.
  assertEquals(remainingOf(deuda("owes_me", 4500)), 4500);
  // Con una devolución confirmada de 20,00 € quedan 25,00 € (45 − 20).
  assertEquals(
    remainingOf(deuda("owes_me", 4500, "open", [devolucion("r-1", 2000, "confirmed")])),
    2500,
  );
  // La devolución pendiente todavía se puede rechazar: no descuenta (45 − 10).
  assertEquals(
    remainingOf(
      deuda("owes_me", 4500, "open", [
        devolucion("r-1", 1000, "confirmed"),
        devolucion("r-2", 500, "pending"),
      ]),
    ),
    3500,
  );
  // La rechazada tampoco descuenta (igual que la pendiente): siguen siendo los
  // 45,00 € de la deuda.
  assertEquals(
    remainingOf(deuda("owes_me", 4500, "open", [devolucion("r-1", 500, "rejected")])),
    4500,
  );
  // Una devolución confirmada de 5,00 € sí descuenta: quedan 40,00 € (45 − 5).
  assertEquals(
    remainingOf(deuda("owes_me", 4500, "open", [devolucion("r-1", 500, "confirmed")])),
    4000,
  );
  // Con una devolución confirmada de 45,00 € la deuda queda saldada: no queda
  // nada (45 − 45).
  assertEquals(
    remainingOf(deuda("owes_me", 4500, "open", [devolucion("r-1", 4500, "confirmed")])),
    0,
  );
  // La deuda que llega no se toca.
  const conDevoluciones = deuda("owes_me", 4500, "open", [
    devolucion("r-1", 2000, "confirmed"),
  ]);
  const antes = structuredClone(conDevoluciones);
  remainingOf(conDevoluciones);
  assertEquals(conDevoluciones, antes);
});

Deno.test("el resumen de las deudas en local", () => {
  // Me deben 45,00 € y debo 20,00 € + 10,00 €.
  const deudas = [
    deuda("owes_me", 4500),
    deuda("i_owe", 2000),
    deuda("i_owe", 1000),
  ];
  assertEquals(summaryOf(deudas), { owedToMe: 4500, iOwe: 3000 });
});

Deno.test("el resumen de las deudas en local (segunda parte)", () => {
  // De la deuda de 45,00 € se han devuelto 20,00 €: solo cuentan los 25,00 €
  // que quedan (45 − 20), y los 20,00 € + 10,00 € que debo.
  const deudas = [
    deuda("owes_me", 4500, "open", [devolucion("r-1", 2000, "confirmed")]),
    deuda("i_owe", 2000),
    deuda("i_owe", 1000),
  ];
  assertEquals(summaryOf(deudas), { owedToMe: 2500, iOwe: 3000 });
});

Deno.test("el resumen de las deudas en local (tercera parte)", () => {
  // Ni las pendientes de aceptar, ni las saldadas, ni las rechazadas cuentan.
  const lasQueNoCuentan = [
    deuda("owes_me", 9000, "pending_acceptance"),
    deuda("i_owe", 5000, "settled"),
    deuda("i_owe", 1000, "rejected"),
  ];
  assertEquals(summaryOf(lasQueNoCuentan), { owedToMe: 0, iOwe: 0 });
  // Sin deudas no hay nada que sumar.
  assertEquals(summaryOf([]), { owedToMe: 0, iOwe: 0 });
  // Las deudas que llegan no se tocan.
  const deudas = [deuda("owes_me", 4500), deuda("i_owe", 2000)];
  const antes = structuredClone(deudas);
  summaryOf(deudas);
  assertEquals(deudas, antes);
});

Deno.test("el resumen de la cuenta personal en local", () => {
  // Ana le debe 20,00 € a Bea y Bea le debe 30,00 € a Ana: la cuenta sale con
  // 10,00 € a favor de Ana (30 − 20).
  const deudas = [
    deuda("i_owe", 2000),
    deuda("owes_me", 3000),
  ];
  const nombres = { "u-1": "Bea" };
  const cuenta = accountOf(deudas, nombres);
  assertEquals(cuenta.owedToMeCents, 3000);
  assertEquals(cuenta.iOweCents, 2000);
  assertEquals(cuenta.netCents, 1000);
  // Una sola fila: las dos deudas son con la misma contraparte.
  assertEquals(cuenta.people.length, 1);
  assertEquals(cuenta.people[0].party, {
    kind: "user",
    id: "u-1",
    name: "Bea",
    username: null,
  });
  assertEquals(cuenta.people[0].owesMeCents, 3000);
  assertEquals(cuenta.people[0].iOweCents, 2000);
  assertEquals(cuenta.people[0].netCents, 1000);
  // Ni las deudas ni los nombres que llegan se tocan.
  const antes = structuredClone(deudas);
  const nombresAntes = { ...nombres };
  accountOf(deudas, nombres);
  assertEquals(deudas, antes);
  assertEquals(nombres, nombresAntes);
  // Las deudas que no están abiertas (ni la pendiente de aceptar ni la
  // saldada) no salen en el desglose ni cuentan en los totales.
  const conNoAbiertas = accountOf([
    deuda("owes_me", 3000, "open", [], "user", "u-1"),
    deuda("i_owe", 2000, "open", [], "user", "u-1"),
    deuda("owes_me", 9000, "pending_acceptance", [], "user", "u-2"),
    deuda("i_owe", 5000, "settled", [], "user", "u-3"),
  ], { "u-1": "Bea", "u-2": "Carlos", "u-3": "Dana" });
  assertEquals(conNoAbiertas.people.length, 1);
  assertEquals(conNoAbiertas.people.map((fila) => fila.party.id), ["u-1"]);
  // Los totales siguen siendo los de las dos deudas abiertas: 30,00 € a favor
  // y 20,00 € a deber (30 − 20).
  assertEquals(conNoAbiertas.owedToMeCents, 3000);
  assertEquals(conNoAbiertas.iOweCents, 2000);
  assertEquals(conNoAbiertas.netCents, 1000);
});

Deno.test("el resumen de la cuenta personal en local (segunda parte)", () => {
  // Bea ("B") me debe 30,00 € y Carlos ("C") le debo 10,00 €: dos filas, por
  // nombre (el id va al revés, para que el orden sea el del nombre y no el del
  // id).
  const deudas = [
    deuda("owes_me", 3000, "open", [], "user", "u-z"),
    deuda("i_owe", 1000, "open", [], "user", "u-a"),
  ];
  const cuenta = accountOf(deudas, { "u-z": "B", "u-a": "C" });
  assertEquals(cuenta.people.map((fila) => fila.party.name), ["B", "C"]);
  assertEquals(cuenta.people[0].party.id, "u-z");
  assertEquals(cuenta.people[0].owesMeCents, 3000);
  assertEquals(cuenta.people[0].iOweCents, 0);
  assertEquals(cuenta.people[0].netCents, 3000);
  assertEquals(cuenta.people[1].party.id, "u-a");
  assertEquals(cuenta.people[1].owesMeCents, 0);
  assertEquals(cuenta.people[1].iOweCents, 1000);
  assertEquals(cuenta.people[1].netCents, -1000);
  // Los totales: 30,00 € a favor y 10,00 € a deber (30 − 10 = 20).
  assertEquals(cuenta.owedToMeCents, 3000);
  assertEquals(cuenta.iOweCents, 1000);
  assertEquals(cuenta.netCents, 2000);
});

Deno.test("el resumen de la cuenta personal en local (tercera parte)", () => {
  // Una contraparte de la que no se sabe el nombre: la fila sale con el
  // nombre vacío (y no falla).
  const cuenta = accountOf([deuda("owes_me", 3000)], {});
  assertEquals(cuenta.people.length, 1);
  assertEquals(cuenta.people[0].party.name, "");
  assertEquals(cuenta.people[0].owesMeCents, 3000);
  // Sin deudas no hay filas ni totales.
  const vacia = accountOf([], {});
  assertEquals(vacia.owedToMeCents, 0);
  assertEquals(vacia.iOweCents, 0);
  assertEquals(vacia.netCents, 0);
  assertEquals(vacia.people, []);
});

Deno.test("el resumen de la cuenta personal en local (cuarta parte)", () => {
  // Una deuda con un contacto (la gente sin cuenta, «Mamá»): su fila sale
  // con `kind` de contacto, no de persona.
  const cuenta = accountOf(
    [deuda("i_owe", 2000, "open", [], "contact", "c-1")],
    { "c-1": "Mamá" },
  );
  assertEquals(cuenta.people.length, 1);
  assertEquals(cuenta.people[0].party.kind, "contact");
  assertEquals(cuenta.people[0].party.id, "c-1");
  assertEquals(cuenta.people[0].party.name, "Mamá");
  assertEquals(cuenta.people[0].party.username, null);
  assertEquals(cuenta.people[0].iOweCents, 2000);
  assertEquals(cuenta.people[0].netCents, -2000);
});

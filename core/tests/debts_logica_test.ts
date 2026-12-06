import { assertEquals } from "@std/assert";
import type { Debt, DebtStatus, Repayment, RepaymentStatus } from "../mod.ts";
import { remaining, summary } from "../src/debts.ts";

/** Una deuda a mano, para las funciones puras (no hace falta el servidor). */
function deuda(
  direction: "i_owe" | "owes_me",
  amountCents: number,
  repayments: Repayment[] = [],
  status: DebtStatus = "open",
): Debt {
  return {
    id: `d-${direction}-${amountCents}`,
    direction,
    counterparty: { kind: "user", id: "u-1", name: "Bea", username: "bea" },
    amountCents,
    repaidCents: 0,
    remainingCents: amountCents,
    note: null,
    status,
    createdById: "u-1",
    createdAt: "2026-12-01T00:00:00.000Z",
    decidedAt: null,
    origin: null,
    repayments,
  };
}

/** Una devolución a mano, para las funciones puras. */
function devolucion(amountCents: number, status: RepaymentStatus): Repayment {
  return {
    id: `r-${amountCents}-${status}`,
    amountCents,
    paidAt: "2026-12-01",
    note: null,
    status,
    createdById: "u-1",
  };
}

Deno.test("lo que queda de la deuda", () => {
  // Una deuda de 45,00 € sin devoluciones: quedan los 45,00 €.
  assertEquals(remaining(deuda("owes_me", 4500)), 4500);
  // Con una devolución confirmada de 20,00 € quedan 25,00 €.
  assertEquals(remaining(deuda("owes_me", 4500, [devolucion(2000, "confirmed")])), 2500);
  // La devolución pendiente todavía se puede rechazar: no descuenta.
  assertEquals(
    remaining(
      deuda("owes_me", 4500, [devolucion(1000, "confirmed"), devolucion(500, "pending")]),
    ),
    3500,
  );
  // Una devolución confirmada de 5,00 € descuenta: quedan 40,00 €.
  assertEquals(remaining(deuda("owes_me", 4500, [devolucion(500, "confirmed")])), 4000);
  // Una devolución rechazada no descuenta (igual que la pendiente): siguen
  // siendo los 45,00 € de la deuda.
  assertEquals(remaining(deuda("owes_me", 4500, [devolucion(500, "rejected")])), 4500);
  // La deuda que llega no se toca.
  const deudaConDevoluciones = deuda("owes_me", 4500, [devolucion(2000, "confirmed")]);
  const antes = structuredClone(deudaConDevoluciones);
  remaining(deudaConDevoluciones);
  assertEquals(deudaConDevoluciones, antes);
});

Deno.test("lo que queda de la deuda (segunda parte)", () => {
  // Con una devolución confirmada de 45,00 € la deuda queda saldada: no queda nada.
  assertEquals(remaining(deuda("owes_me", 4500, [devolucion(4500, "confirmed")])), 0);
});

Deno.test("el resumen de las deudas", () => {
  // Me deben 45,00 € y debo 20,00 € + 10,00 €.
  const deudas = [
    deuda("owes_me", 4500),
    deuda("i_owe", 2000),
    deuda("i_owe", 1000),
  ];
  assertEquals(summary(deudas), { owedToMe: 4500, iOwe: 3000 });
});

Deno.test("el resumen de las deudas (segunda parte)", () => {
  // De la deuda de 45,00 € se han devuelto 20,00 €: solo cuentan los 25,00 € que quedan.
  const deudas = [
    deuda("owes_me", 4500, [devolucion(2000, "confirmed")]),
    deuda("i_owe", 2000),
    deuda("i_owe", 1000),
  ];
  assertEquals(summary(deudas), { owedToMe: 2500, iOwe: 3000 });
});

Deno.test("el resumen de las deudas (segunda parte, más)", () => {
  // Ni las pendientes de aceptar, ni las saldadas, ni las rechazadas cuentan.
  const lasQueNoCuentan = [
    deuda("owes_me", 9000, [], "pending_acceptance"),
    deuda("i_owe", 5000, [], "settled"),
    deuda("i_owe", 1000, [], "rejected"),
  ];
  assertEquals(summary(lasQueNoCuentan), { owedToMe: 0, iOwe: 0 });
  // Sin deudas no hay nada que sumar.
  assertEquals(summary([]), { owedToMe: 0, iOwe: 0 });
  // Las deudas que llegan no se tocan.
  const deudas = [deuda("owes_me", 4500), deuda("i_owe", 2000)];
  const antes = structuredClone(deudas);
  summary(deudas);
  assertEquals(deudas, antes);
});

import { assertEquals } from "@std/assert";
import type { PersonLine } from "../mod.ts";
import { balanceOf, pendingOf } from "../src/balances.ts";

/** Una línea de saldo a mano, para las funciones puras (no hace falta el servidor). */
function persona(
  chargedCents: number,
  contributedCents: number,
  paidOutOfPocketCents: number,
  refundedCents = 0,
  pendingCents = 0,
): PersonLine {
  return {
    userId: "u-1",
    username: "ana",
    name: "Ana",
    isMember: true,
    chargedCents,
    contributedCents,
    paidOutOfPocketCents,
    refundedCents,
    pendingCents,
    balanceCents: 0,
  };
}

Deno.test("el saldo de una persona", () => {
  // A Ana le han cargado 50,00 €, ha aportado 20,00 € al bote y ha pagado
  // 10,00 € de su bolsillo: debe 20,00 € (50 − 20 − 10 + 0).
  const ana = persona(5000, 2000, 1000);
  assertEquals(balanceOf(ana), 2000);
  // Bea ha puesto más de lo que se le ha cargado: está a favor de 10,00 €
  // (50 − 30 − 30 + 0). El signo no se cambia: dice de qué lado está.
  const bea = persona(5000, 3000, 3000);
  assertEquals(balanceOf(bea), -1000);
  // La línea que llega no se toca.
  const copia = { ...ana };
  balanceOf(ana);
  assertEquals(ana, copia);
});

Deno.test("el saldo de una persona (segunda parte)", () => {
  // A Ana le han devuelto 5,00 € del bote: la devolución suma a su favor y
  // deja en 25,00 € lo que debe (50 − 20 − 10 + 5).
  const ana = persona(5000, 2000, 1000, 500);
  assertEquals(balanceOf(ana), 2500);
});

Deno.test("lo pendiente de una persona", () => {
  // Ana tiene 15,00 € pendientes de que un tesorero los confirme.
  const ana = persona(3000, 0, 0, 0, 1500);
  assertEquals(pendingOf(ana), 1500);
  // Lo pendiente no baja el saldo: lo que aún no está confirmado no es deuda
  // de nadie (30 − 0 − 0 + 0).
  assertEquals(balanceOf(ana), 3000);
  // Quien no tiene nada pendiente, no tiene nada pendiente.
  const bea = persona(0, 0, 0);
  assertEquals(pendingOf(bea), 0);
  // La línea que llega no se toca.
  const copia = { ...ana };
  pendingOf(ana);
  assertEquals(ana, copia);
});

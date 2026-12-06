import { assertEquals, assertExists, assertRejects } from "@std/assert";
import { ApiError, periodOf } from "../mod.ts";
import { registered } from "./helpers.ts";

/** Ana (admin y tesorera), Bea (editor) y Carlos (member) en la misma casa. */
async function casaConGente() {
  const ana = await registered("ana");
  const bea = await registered("bea");
  const carlos = await registered("carlos");
  const casa = await ana.client.houses.create("Casa de los tres");
  await ana.client.members.add(casa.id, bea.me.id, "editor");
  await ana.client.members.add(casa.id, carlos.me.id, "member");
  return { ana, bea, carlos, casa };
}

Deno.test("la compra a medias", async () => {
  const { ana, bea, carlos, casa } = await casaConGente();

  // Ana y Bea ponen 2400 cada uno del saco de los gatos (48,00 €).
  const compra = await ana.client.purchases.create(casa.id, {
    name: "Saco de los gatos",
    category: "variable",
    amountCents: 4800,
    paidAt: "2026-12-06",
    payers: [
      { userId: ana.me.id, amountCents: 2400 },
      { userId: bea.me.id, amountCents: 2400 },
    ],
  });

  // El cargo de la compra es suelto: no viene de ningún gasto.
  assertEquals(compra.charge.name, "Saco de los gatos");
  assertEquals(compra.charge.category, "variable");
  assertEquals(compra.charge.amountCents, 4800);
  assertEquals(compra.charge.expenseId, null);
  assertEquals(compra.charge.status, "planned");
  // Sin periodo en el cuerpo, la compra es del mes en curso.
  assertEquals(compra.charge.period, periodOf(new Date()));

  // El reparto es el de la casa, no el de los pagadores: 4800 entre tres.
  assertEquals(compra.charge.shares.length, 3);
  assertEquals(compra.charge.shares.map((parte) => parte.amountCents), [1600, 1600, 1600]);
  assertEquals(
    compra.charge.shares.map((parte) => parte.userId).sort(),
    [ana.me.id, bea.me.id, carlos.me.id].sort(),
  );
  assertEquals(
    compra.charge.shares.reduce((total, parte) => total + parte.amountCents, 0),
    4800,
  );

  // El pago nace pendiente: nadie lo ha confirmado todavía.
  assertEquals(compra.payment.isPurchase, true);
  assertEquals(compra.payment.expenseId, null);
  assertEquals(compra.payment.status, "pending");
  assertEquals(compra.payment.amountCents, 4800);
  assertEquals(compra.payment.plannedCents, 4800);
  assertEquals(compra.payment.differenceCents, 0);
  assertEquals(compra.payment.paidAt, "2026-12-06");

  // Los dos pagadores: Ana y Bea, con 2400 cada uno.
  assertEquals(compra.payment.payers.length, 2);
  const pagaAna = compra.payment.payers.find((pagador) => pagador.userId === ana.me.id);
  const pagaBea = compra.payment.payers.find((pagador) => pagador.userId === bea.me.id);
  assertExists(pagaAna);
  assertExists(pagaBea);
  assertEquals(pagaAna.username, ana.me.username);
  assertEquals(pagaAna.amountCents, 2400);
  assertEquals(pagaBea.username, bea.me.username);
  assertEquals(pagaBea.amountCents, 2400);

  // El pago cubre un solo cargo: el de la compra.
  assertEquals(compra.payment.charges.length, 1);
  assertEquals(compra.payment.charges[0].id, compra.charge.id);
  assertEquals(compra.payment.charges[0].amountCents, 4800);

  // Sin pagadores: paga quien registra la compra, entero.
  const sola = await ana.client.purchases.create(casa.id, {
    name: "Leche",
    category: "variable",
    amountCents: 1200,
    paidAt: "2026-12-06",
  });
  assertEquals(sola.payment.payers.length, 1);
  assertEquals(sola.payment.payers[0].userId, ana.me.id);
  assertEquals(sola.payment.payers[0].amountCents, 1200);
  // Y el cargo, con el reparto de la casa: 1200 entre tres.
  assertEquals(sola.charge.shares.length, 3);
  assertEquals(sola.charge.shares.map((parte) => parte.amountCents), [400, 400, 400]);
  assertEquals(
    sola.charge.shares.reduce((total, parte) => total + parte.amountCents, 0),
    1200,
  );
});

Deno.test("los pagadores tienen que sumar el importe", async () => {
  const { ana, bea, casa } = await casaConGente();

  // Ana pone 2400 y Bea 1000: 3400 no son los 4800 de la compra.
  const error = await assertRejects(
    () =>
      ana.client.purchases.create(casa.id, {
        name: "Saco de los gatos",
        category: "variable",
        amountCents: 4800,
        paidAt: "2026-12-06",
        payers: [
          { userId: ana.me.id, amountCents: 2400 },
          { userId: bea.me.id, amountCents: 1000 },
        ],
      }),
    ApiError,
  );
  assertEquals(error.status, 422);
  assertEquals(error.code, "validation");

  // El detalle dice qué campo falla: los pagadores.
  const detalle = error.details.find((d) => d.field === "payers");
  assertExists(detalle);
  assertEquals(detalle.message, "lo que pone cada uno tiene que sumar el importe");
});

Deno.test("pagar una compra desde el bote", async () => {
  const { ana, carlos, casa } = await casaConGente();

  // Carlos no es tesorero: no puede pagar con lo del bote.
  const error = await assertRejects(
    () =>
      carlos.client.purchases.create(casa.id, {
        name: "Saco de los gatos",
        category: "variable",
        amountCents: 4800,
        paidAt: "2026-12-06",
        payers: [{ userId: null, amountCents: 4800 }],
      }),
    ApiError,
  );
  assertEquals(error.status, 403);
  assertEquals(error.code, "pot_needs_treasurer");

  // Ana sí es tesorera: la compra se registra y el pago nace confirmado,
  // porque el dinero ya ha salido del bote.
  const compra = await ana.client.purchases.create(casa.id, {
    name: "Saco de los gatos",
    category: "variable",
    amountCents: 4800,
    paidAt: "2026-12-06",
    payers: [{ userId: null, amountCents: 4800 }],
  });
  assertEquals(compra.payment.status, "confirmed");
  assertEquals(compra.payment.isPurchase, true);
  assertEquals(compra.payment.amountCents, 4800);

  // El pagador es el bote: no es nadie de la casa.
  assertEquals(compra.payment.payers.length, 1);
  assertEquals(compra.payment.payers[0].userId, null);
  assertEquals(compra.payment.payers[0].username, null);
  assertEquals(compra.payment.payers[0].name, null);
  assertEquals(compra.payment.payers[0].amountCents, 4800);

  // Y el cargo de la compra queda pagado.
  assertEquals(compra.charge.status, "paid");
  assertEquals(compra.charge.amountCents, 4800);
});

Deno.test("un member puede registrar su compra", async () => {
  const { carlos, casa } = await casaConGente();

  // Carlos registra su compra: puede, y paga él, entero.
  const compra = await carlos.client.purchases.create(casa.id, {
    name: "Leche",
    category: "variable",
    amountCents: 1200,
    paidAt: "2026-12-06",
  });
  assertEquals(compra.payment.status, "pending");
  assertEquals(compra.payment.payers.length, 1);
  assertEquals(compra.payment.payers[0].userId, carlos.me.id);
  assertEquals(compra.payment.payers[0].username, carlos.me.username);
  assertEquals(compra.payment.payers[0].amountCents, 1200);
});

import { assertEquals, assertExists, assertRejects } from "@std/assert";
import { ApiError, periodOf } from "../mod.ts";
import type { Client } from "../mod.ts";
import { registered } from "./helpers.ts";

/** Ana (admin y tesorera), Bea (editor) y Carlos (member) en la misma casa. */
async function casaConGente() {
  const ana = await registered("ana", { name: "Ana" });
  const bea = await registered("bea", { name: "Bea" });
  const carlos = await registered("carlos", { name: "Carlos" });
  const casa = await ana.client.houses.create("Casa de los tres");
  await ana.client.members.add(casa.id, bea.me.id, "editor");
  await ana.client.members.add(casa.id, carlos.me.id, "member");
  return { ana, bea, carlos, casa };
}

/** El mes en curso: el test no depende del día que se corra. */
const periodo = periodOf(new Date());
/** El día del pago: el 15 del mes en curso, que siempre cae en ese mes. */
const DIA = `${periodo}-15`;

/**
 * Una casa con la luz de 9000 pagada con 8230: 3000 del bolsillo de Ana y 5230
 * del bote. El pago nace pendiente (no es solo el bote), así que Ana lo
 * confirma: ella es la única tesorera y puede decidir su propio pago.
 */
async function luzPagadaConElBote() {
  const { ana, bea, carlos, casa } = await casaConGente();
  await bea.client.expenses.create(casa.id, {
    category: "fixed",
    name: "Luz",
    amountCents: 9000,
    frequency: "monthly",
    startPeriod: periodo,
  });
  // Los cargos del mes se crean al listarlos.
  const cargos = await bea.client.charges.list(casa.id);
  assertEquals(cargos.length, 1);
  const cargo = cargos[0];
  assertExists(cargo);

  const pago = await ana.client.payments.create(casa.id, {
    chargeIds: [cargo.id],
    payers: [
      { userId: ana.me.id, amountCents: 3000 },
      { userId: null, amountCents: 5230 },
    ],
    paidAt: DIA,
  });
  assertEquals(pago.status, "pending");
  const confirmado = await ana.client.payments.confirm(casa.id, pago.id);
  assertEquals(confirmado.status, "confirmed");

  // El cargo queda pagado con el importe real: 8230.
  const pagado = await ana.client.charges.get(casa.id, cargo.id);
  assertEquals(pagado.status, "paid");
  assertEquals(pagado.amountCents, 8230);
  return { ana, bea, carlos, casa };
}

/**
 * Lo que una persona tiene a favor: su crédito es su saldo de ahora con el
 * signo cambiado (un saldo negativo es estar a favor).
 */
async function creditoDe(client: Client, casaId: string, userId: string): Promise<number> {
  const saldo = await client.balances.house(casaId);
  const linea = saldo.people.find((persona) => persona.userId === userId);
  assertExists(linea);
  return -linea.balanceCents;
}

Deno.test("el tesorero devuelve lo que sobra", async () => {
  const { ana, casa } = await luzPagadaConElBote();

  // Ana puso 3000 de su bolsillo y se le cargaron 2744 o 2743 (8230 entre
  // tres): está a favor de 256 o de 257. El céntimo que sobra va al primero de
  // la lista de pesos (ordenada por id), así que el crédito se lee del saldo.
  const creditCents = await creditoDe(ana.client, casa.id, ana.me.id);
  assertEquals([256, 257].includes(creditCents), true);

  // El tesorero le devuelve lo que le sobra.
  const devolucion = await ana.client.refunds.create(casa.id, {
    userId: ana.me.id,
    amountCents: creditCents,
  });
  assertEquals(devolucion.userId, ana.me.id);
  assertEquals(devolucion.username, ana.me.username);
  assertEquals(devolucion.name, "Ana");
  assertEquals(devolucion.amountCents, creditCents);
  assertEquals(devolucion.note, null);
  assertEquals(devolucion.createdById, ana.me.id);

  // El saldo de Ana cambia: ya no debe nada y se le ha devuelto el crédito.
  const saldo = await ana.client.balances.house(casa.id);
  const linea = saldo.people.find((persona) => persona.userId === ana.me.id);
  assertExists(linea);
  assertEquals(linea.balanceCents, 0);
  assertEquals(linea.refundedCents, creditCents);

  // Y la devolución sale en la lista de la casa.
  const lista = await ana.client.refunds.list(casa.id);
  assertEquals(lista.length, 1);
  assertEquals(lista[0].id, devolucion.id);
  assertEquals(lista[0].userId, ana.me.id);
  assertEquals(lista[0].username, ana.me.username);
  assertEquals(lista[0].name, "Ana");
  assertEquals(lista[0].amountCents, creditCents);
  assertEquals(lista[0].note, null);
  assertEquals(lista[0].createdById, ana.me.id);

  // Ana quiere que lo que le sobra se lo devuelvan del bote.
  const miembro = await ana.client.members.setSurplus(casa.id, "refund");
  assertEquals(miembro.userId, ana.me.id);
  assertEquals(miembro.surplus, "refund");
  const miembros = await ana.client.members.list(casa.id);
  const anaEnLaCasa = miembros.find((miembro) => miembro.userId === ana.me.id);
  assertExists(anaEnLaCasa);
  assertEquals(anaEnLaCasa.surplus, "refund");
});

Deno.test("no se puede devolver mas de lo que tiene a favor", async () => {
  const { ana, casa } = await luzPagadaConElBote();
  const creditCents = await creditoDe(ana.client, casa.id, ana.me.id);

  // Un céntimo más de lo que tiene a favor no vale.
  const error = await assertRejects(
    () => ana.client.refunds.create(casa.id, { userId: ana.me.id, amountCents: creditCents + 1 }),
    ApiError,
  );
  assertEquals(error.status, 409);
  assertEquals(error.code, "refund_too_big");
  assertEquals(error.message, "No se puede devolver más de lo que tiene a favor");

  // Y no se ha escrito nada.
  const lista = await ana.client.refunds.list(casa.id);
  assertEquals(lista.length, 0);

  // Justo lo que tiene a favor, sí se puede.
  const devolucion = await ana.client.refunds.create(casa.id, {
    userId: ana.me.id,
    amountCents: creditCents,
  });
  assertEquals(devolucion.userId, ana.me.id);
  assertEquals(devolucion.amountCents, creditCents);
});

Deno.test("no se puede devolver mas de lo que tiene a favor (segunda parte)", async () => {
  const { ana, bea, carlos, casa } = await luzPagadaConElBote();

  // Carlos es member, no tesorero: no puede devolver.
  const errorDelMember = await assertRejects(
    () => carlos.client.refunds.create(casa.id, { userId: bea.me.id, amountCents: 100 }),
    ApiError,
  );
  assertEquals(errorDelMember.status, 403);
  assertEquals(errorDelMember.code, "forbidden");

  // A alguien que no está en la casa no se le devuelve.
  const fuera = await registered("oto");
  const errorDeFuera = await assertRejects(
    () => ana.client.refunds.create(casa.id, { userId: fuera.me.id, amountCents: 100 }),
    ApiError,
  );
  assertEquals(errorDeFuera.status, 404);
  assertEquals(errorDeFuera.code, "member_not_found");

  // Y una devolución con nota sale con su nota. La recibe Ana, que es la única
  // que tiene algo a favor: a Bea (que debe) el servidor le responde 409.
  const devolucion = await ana.client.refunds.create(casa.id, {
    userId: ana.me.id,
    amountCents: 100,
    note: "sobra",
  });
  assertEquals(devolucion.userId, ana.me.id);
  assertEquals(devolucion.amountCents, 100);
  assertEquals(devolucion.note, "sobra");
});

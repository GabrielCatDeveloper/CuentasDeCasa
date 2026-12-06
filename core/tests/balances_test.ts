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

/** El día del pago: una fecha fija, para que el test no dependa de hoy. */
const DIA = "2026-12-07";

Deno.test("el saldo de la casa dice quien debe y quien esta a favor", async () => {
  const { ana, bea, carlos, casa } = await casaConGente();

  // Bea aporta 1000 y Ana (la tesorera) lo confirma.
  const aportacion = await bea.client.contributions.create(casa.id, { amountCents: 1000 });
  assertEquals(aportacion.status, "pending");
  const confirmada = await ana.client.contributions.confirm(casa.id, aportacion.id);
  assertEquals(confirmada.status, "confirmed");

  const saldo = await ana.client.balances.house(casa.id);

  // La caja del bote: lo recogido, sin nada apartado.
  assertEquals(saldo.potCents, 1000);
  assertEquals(saldo.potReservedCents, 0);
  assertEquals(saldo.potFreeCents, 1000);

  // Las tres personas de la casa, por nombre de usuario: ana, bea y carlos.
  assertEquals(saldo.people.length, 3);
  assertEquals(
    saldo.people.map((persona) => persona.username),
    [ana.me.username, bea.me.username, carlos.me.username],
  );

  // Ana no debe nada: no ha aportado, no ha pagado y no se le ha cargado.
  const deAna = saldo.people[0];
  assertExists(deAna);
  assertEquals(deAna.userId, ana.me.id);
  assertEquals(deAna.isMember, true);
  assertEquals(deAna.chargedCents, 0);
  assertEquals(deAna.contributedCents, 0);
  assertEquals(deAna.paidOutOfPocketCents, 0);
  assertEquals(deAna.refundedCents, 0);
  assertEquals(deAna.pendingCents, 0);
  assertEquals(deAna.balanceCents, 0);

  // Bea está a favor: puso 1000 y no se le ha cargado nada.
  const deBea = saldo.people[1];
  assertExists(deBea);
  assertEquals(deBea.userId, bea.me.id);
  assertEquals(deBea.isMember, true);
  assertEquals(deBea.chargedCents, 0);
  assertEquals(deBea.contributedCents, 1000);
  assertEquals(deBea.paidOutOfPocketCents, 0);
  assertEquals(deBea.refundedCents, 0);
  assertEquals(deBea.pendingCents, 0);
  assertEquals(deBea.balanceCents, -1000);

  // Carlos no ha hecho nada: todo a cero.
  const deCarlos = saldo.people[2];
  assertExists(deCarlos);
  assertEquals(deCarlos.userId, carlos.me.id);
  assertEquals(deCarlos.isMember, true);
  assertEquals(deCarlos.chargedCents, 0);
  assertEquals(deCarlos.contributedCents, 0);
  assertEquals(deCarlos.paidOutOfPocketCents, 0);
  assertEquals(deCarlos.refundedCents, 0);
  assertEquals(deCarlos.pendingCents, 0);
  assertEquals(deCarlos.balanceCents, 0);
});

Deno.test("la caja del bote baja con un pago del bote", async () => {
  const { ana, bea, casa } = await casaConGente();
  const periodo = periodOf(new Date());

  // Ana aporta 5000 y lo confirma ella misma: es la única tesorera.
  const aportacion = await ana.client.contributions.create(casa.id, { amountCents: 5000 });
  const confirmada = await ana.client.contributions.confirm(casa.id, aportacion.id);
  assertEquals(confirmada.status, "confirmed");

  let saldo = await ana.client.balances.house(casa.id);
  assertEquals(saldo.potCents, 5000);

  // Bea crea un gasto variable de 9000 y se generan sus cargos.
  const gasto = await bea.client.expenses.create(casa.id, {
    category: "variable",
    name: "Luz",
    amountCents: 9000,
    frequency: "once",
    startPeriod: periodo,
  });
  await bea.client.charges.generate(casa.id, periodo);
  const cargos = await bea.client.charges.list(casa.id, { expenseId: gasto.id });
  const cargo = cargos[0];
  assertExists(cargo);
  assertEquals(cargo.amountCents, 9000);

  // Ana paga 3000 desde el bote: el pago del tesorero nace confirmado.
  const pago = await ana.client.payments.create(casa.id, {
    chargeIds: [cargo.id],
    payers: [{ userId: null, amountCents: 3000 }],
    paidAt: DIA,
  });
  assertEquals(pago.status, "confirmed");

  // La caja baja lo que se ha pagado desde el bote: 5000 − 3000.
  saldo = await ana.client.balances.house(casa.id);
  assertEquals(saldo.potCents, 2000);
  assertEquals(saldo.potFreeCents, 2000);

  // Una aportación pendiente no sube la caja: lo pendiente no es dinero del bote.
  const pendiente = await bea.client.contributions.create(casa.id, { amountCents: 700 });
  assertEquals(pendiente.status, "pending");
  saldo = await ana.client.balances.house(casa.id);
  assertEquals(saldo.potCents, 2000);

  // Y lo pendiente de Bea va a su línea pendiente, no a lo aportado.
  const deBea = saldo.people.find((persona) => persona.userId === bea.me.id);
  assertExists(deBea);
  assertEquals(deBea.pendingCents, 700);
  assertEquals(deBea.contributedCents, 0);
});

Deno.test("el detalle de una persona trae sus partes y sus pagos", async () => {
  const { ana, bea, carlos, casa } = await casaConGente();
  const periodo = periodOf(new Date());

  // Bea crea el gasto "Luz" de 9000 y se generan sus cargos.
  const gasto = await bea.client.expenses.create(casa.id, {
    category: "variable",
    name: "Luz",
    amountCents: 9000,
    frequency: "once",
    startPeriod: periodo,
  });
  await bea.client.charges.generate(casa.id, periodo);
  const cargos = await bea.client.charges.list(casa.id, { expenseId: gasto.id });
  const cargo = cargos[0];
  assertExists(cargo);

  // Bea pone 3000 de su bolsillo: el pago nace pendiente (ella no es tesorera).
  const pago = await bea.client.payments.create(casa.id, {
    chargeIds: [cargo.id],
    payers: [{ userId: bea.me.id, amountCents: 3000 }],
    paidAt: DIA,
  });
  assertEquals(pago.status, "pending");

  // Ana (la tesorera, que no paga) lo confirma.
  const confirmado = await ana.client.payments.confirm(casa.id, pago.id);
  assertEquals(confirmado.status, "confirmed");

  const detalle = await ana.client.balances.person(casa.id, bea.me.id);

  // Su línea de saldo: el cargo pagado vale 3000 de verdad, así que su parte
  // son 1000 (3000 entre tres); lo que puso de su bolsillo son 3000.
  assertEquals(detalle.userId, bea.me.id);
  assertEquals(detalle.isMember, true);
  assertEquals(detalle.chargedCents, 1000);
  assertEquals(detalle.contributedCents, 0);
  assertEquals(detalle.paidOutOfPocketCents, 3000);
  assertEquals(detalle.refundedCents, 0);
  assertEquals(detalle.pendingCents, 0);
  assertEquals(detalle.balanceCents, -2000);

  // Su parte: la del cargo pagado, cubierta entera con lo que puso.
  assertEquals(detalle.shares.length, 1);
  const parte = detalle.shares[0];
  assertExists(parte);
  assertEquals(parte.chargeId, cargo.id);
  assertEquals(parte.amountCents, 1000);
  assertEquals(parte.coveredCents, 1000);
  assertEquals(parte.status, "paid");
  assertEquals(parte.period, periodo);
  assertEquals(parte.name, "Luz");

  // No ha aportado nada.
  assertEquals(detalle.contributions.length, 0);

  // Su pago: lo que puso ella, no el total del pago.
  assertEquals(detalle.payments.length, 1);
  const suPago = detalle.payments[0];
  assertExists(suPago);
  assertEquals(suPago.amountCents, 3000);
  assertEquals(suPago.status, "confirmed");
  assertEquals(suPago.name, "Luz");
  assertEquals(suPago.expenseId, gasto.id);

  // El saldo de la casa dice lo mismo de Bea.
  const saldo = await ana.client.balances.house(casa.id);
  const deBea = saldo.people.find((persona) => persona.userId === bea.me.id);
  assertExists(deBea);
  assertEquals(deBea.chargedCents, 1000);
  assertEquals(deBea.paidOutOfPocketCents, 3000);
  assertEquals(deBea.balanceCents, -2000);

  // Ana y Carlos deben su parte del cargo pagado.
  const deAna = saldo.people.find((persona) => persona.userId === ana.me.id);
  assertExists(deAna);
  assertEquals(deAna.chargedCents, 1000);
  assertEquals(deAna.balanceCents, 1000);
  const deCarlos = saldo.people.find((persona) => persona.userId === carlos.me.id);
  assertExists(deCarlos);
  assertEquals(deCarlos.chargedCents, 1000);
  assertEquals(deCarlos.balanceCents, 1000);

  // Nadie puso nada en el bote: el pago salió de la cartera de Bea.
  assertEquals(saldo.potCents, 0);
});

Deno.test("el detalle de una persona trae sus partes y sus pagos", async () => {
  const { ana, bea, casa } = await casaConGente();
  const periodo = periodOf(new Date());

  // La luz de 9000: Bea pone 3000 de su bolsillo y Ana lo confirma.
  const luz = await bea.client.expenses.create(casa.id, {
    category: "variable",
    name: "Luz",
    amountCents: 9000,
    frequency: "once",
    startPeriod: periodo,
  });
  await bea.client.charges.generate(casa.id, periodo);
  const cargosLuz = await bea.client.charges.list(casa.id, { expenseId: luz.id });
  const cargoLuz = cargosLuz[0];
  assertExists(cargoLuz);
  const pagoLuz = await bea.client.payments.create(casa.id, {
    chargeIds: [cargoLuz.id],
    payers: [{ userId: bea.me.id, amountCents: 3000 }],
    paidAt: DIA,
  });
  await ana.client.payments.confirm(casa.id, pagoLuz.id);

  // Ahora el agua: otro gasto, con su cargo, y un pago que no se confirma.
  const agua = await bea.client.expenses.create(casa.id, {
    category: "variable",
    name: "Agua",
    amountCents: 3000,
    frequency: "once",
    startPeriod: periodo,
  });
  await bea.client.charges.generate(casa.id, periodo);
  const cargosAgua = await bea.client.charges.list(casa.id, { expenseId: agua.id });
  const cargoAgua = cargosAgua[0];
  assertExists(cargoAgua);
  const pagoAgua = await bea.client.payments.create(casa.id, {
    chargeIds: [cargoAgua.id],
    payers: [{ userId: bea.me.id, amountCents: 1000 }],
    paidAt: DIA,
  });
  assertEquals(pagoAgua.status, "pending");

  const detalle = await ana.client.balances.person(casa.id, bea.me.id);

  // Sus pagos: el del agua (el más reciente) y el de la luz.
  assertEquals(detalle.payments.length, 2);
  const suPago = detalle.payments[0];
  assertExists(suPago);
  assertEquals(suPago.amountCents, 1000);
  assertEquals(suPago.status, "pending");
  assertEquals(suPago.name, "Agua");
  assertEquals(suPago.expenseId, agua.id);
  const pagoDeLaLuz = detalle.payments[1];
  assertExists(pagoDeLaLuz);
  assertEquals(pagoDeLaLuz.amountCents, 3000);
  assertEquals(pagoDeLaLuz.status, "confirmed");
  assertEquals(pagoDeLaLuz.name, "Luz");
  assertEquals(pagoDeLaLuz.expenseId, luz.id);

  // Lo pendiente no baja el saldo: sigue debiendo 1000 de luz.
  assertEquals(detalle.pendingCents, 1000);
  assertEquals(detalle.paidOutOfPocketCents, 3000);
  assertEquals(detalle.chargedCents, 1000);
  assertEquals(detalle.balanceCents, -2000);

  // Y sus partes siguen siendo solo las de la luz: el agua está prevista.
  assertEquals(detalle.shares.length, 1);
  const parte = detalle.shares[0];
  assertExists(parte);
  assertEquals(parte.chargeId, cargoLuz.id);
  assertEquals(parte.name, "Luz");
  assertEquals(parte.amountCents, 1000);
  assertEquals(parte.coveredCents, 1000);
  assertEquals(parte.status, "paid");
});

Deno.test("el detalle de alguien que no estuvo en la casa no existe", async () => {
  const { ana, casa } = await casaConGente();
  // Dani nunca estuvo en la casa.
  const dani = await registered("dani");

  const error = await assertRejects(
    () => ana.client.balances.person(casa.id, dani.me.id),
    ApiError,
  );
  assertEquals(error.status, 404);
  assertEquals(error.code, "member_not_found");
  assertEquals(error.message, "Esa persona no es miembro de la casa");

  // Y un id mal formado es lo mismo: esa persona no existe.
  const errorMal = await assertRejects(
    () => ana.client.balances.person(casa.id, "no-es-un-uuid"),
    ApiError,
  );
  assertEquals(errorMal.status, 404);
  assertEquals(errorMal.code, "member_not_found");
});

Deno.test("quien esta fuera de la casa no ve el saldo", async () => {
  const { casa } = await casaConGente();
  // Otra cuenta, que no está en la casa.
  const fuera = await registered("dani");

  const error = await assertRejects(() => fuera.client.balances.house(casa.id), ApiError);
  assertEquals(error.status, 404);
  assertEquals(error.code, "not_found");
  assertEquals(error.message, "Casa no encontrada");

  // Y con un id de casa mal formado, lo mismo.
  const errorMal = await assertRejects(
    () => fuera.client.balances.house("no-es-un-uuid"),
    ApiError,
  );
  assertEquals(errorMal.status, 404);
  assertEquals(errorMal.code, "not_found");
  assertEquals(errorMal.message, "Casa no encontrada");
});

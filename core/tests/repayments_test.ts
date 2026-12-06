import { assertEquals, assertRejects } from "@std/assert";
import { ApiError, summary } from "../mod.ts";
import { registered } from "./helpers.ts";

// El día de las devoluciones: una fecha fija que existe (el servidor
// comprueba que el día sea real). El resumen y las deudas no dependen del día.
const DIA = "2026-12-01";

Deno.test("la devolucion del acreedor cuenta al momento", async () => {
  const ana = await registered("ana");
  const bea = await registered("bea", { name: "Bea" });

  const deuda = await ana.client.debts.create({
    direction: "i_owe",
    userId: bea.me.id,
    amountCents: 4500,
  });
  await bea.client.debts.accept(deuda.id);

  // La devuelve el acreedor: cuenta sin que nadie la confirme.
  const conDevolucion = await bea.client.debts.repay(deuda.id, {
    amountCents: 2000,
    paidAt: DIA,
  });

  assertEquals(conDevolucion.repaidCents, 2000);
  assertEquals(conDevolucion.remainingCents, 2500);
  assertEquals(conDevolucion.status, "open");
  assertEquals(conDevolucion.repayments.length, 1);
  assertEquals(conDevolucion.repayments[0].amountCents, 2000);
  assertEquals(conDevolucion.repayments[0].status, "confirmed");
  assertEquals(conDevolucion.repayments[0].paidAt, DIA);
  assertEquals(conDevolucion.repayments[0].note, null);
});

Deno.test("la devolucion del deudor espera al acreedor", async () => {
  const ana = await registered("ana");
  const bea = await registered("bea", { name: "Bea" });

  const deuda = await ana.client.debts.create({
    direction: "i_owe",
    userId: bea.me.id,
    amountCents: 4500,
  });
  await bea.client.debts.accept(deuda.id);

  // La devuelve la deudora: queda pendiente de que la confirme el acreedor.
  const pendiente = await ana.client.debts.repay(deuda.id, {
    amountCents: 2000,
    paidAt: DIA,
  });
  assertEquals(pendiente.repayments.length, 1);
  assertEquals(pendiente.repayments[0].status, "pending");
  // Una devolución pendiente no cuenta: la deuda sigue igual.
  assertEquals(pendiente.repaidCents, 0);
  assertEquals(pendiente.remainingCents, 4500);

  const repaymentId = pendiente.repayments[0].id;

  // La deudora no puede confirmar su propia devolución: no es el acreedor.
  const error = await assertRejects(
    () => ana.client.debts.confirmRepayment(deuda.id, repaymentId),
    ApiError,
  );
  assertEquals(error.status, 409);
  assertEquals(error.code, "cannot_decide");

  // El acreedor sí la confirma: a partir de ahí cuenta.
  const confirmada = await bea.client.debts.confirmRepayment(deuda.id, repaymentId);
  assertEquals(confirmada.repayments[0].status, "confirmed");
  assertEquals(confirmada.repaidCents, 2000);
  assertEquals(confirmada.remainingCents, 2500);
  assertEquals(confirmada.status, "open");
});

Deno.test("una devolucion mayor que lo que queda no vale", async () => {
  const ana = await registered("ana");
  const bea = await registered("bea", { name: "Bea" });

  const deuda = await ana.client.debts.create({
    direction: "i_owe",
    userId: bea.me.id,
    amountCents: 2500,
  });
  await bea.client.debts.accept(deuda.id);

  // Más de lo que queda por pagar: el servidor lo rechaza.
  const error = await assertRejects(
    () => ana.client.debts.repay(deuda.id, { amountCents: 3000, paidAt: DIA }),
    ApiError,
  );
  assertEquals(error.status, 409);
  assertEquals(error.code, "repayment_too_big");

  // La deuda sigue como estaba: la devolución no ha entrado.
  const sinDevolver = await ana.client.debts.get(deuda.id);
  assertEquals(sinDevolver.repaidCents, 0);
  assertEquals(sinDevolver.remainingCents, 2500);
  assertEquals(sinDevolver.repayments.length, 0);

  // Justo lo que queda sí vale. La deudora la registra, así que queda
  // pendiente: hasta que el acreedor la confirme no cuenta.
  const justa = await ana.client.debts.repay(deuda.id, { amountCents: 2500, paidAt: DIA });
  assertEquals(justa.repayments.length, 1);
  assertEquals(justa.repayments[0].amountCents, 2500);
  assertEquals(justa.repayments[0].status, "pending");
  assertEquals(justa.repaidCents, 0);
  assertEquals(justa.remainingCents, 2500);
  assertEquals(justa.status, "open");
});

Deno.test("la deuda se salda al llegar a cero", async () => {
  const ana = await registered("ana");
  const bea = await registered("bea", { name: "Bea" });

  const deuda = await ana.client.debts.create({
    direction: "i_owe",
    userId: bea.me.id,
    amountCents: 4500,
  });
  await bea.client.debts.accept(deuda.id);

  // Primera devolución: 2500 de los 4500.
  const primera = await ana.client.debts.repay(deuda.id, { amountCents: 2500, paidAt: DIA });
  assertEquals(primera.repayments[0].status, "pending");
  const primeraId = primera.repayments[0].id;

  const trasLaPrimera = await bea.client.debts.confirmRepayment(deuda.id, primeraId);
  assertEquals(trasLaPrimera.repaidCents, 2500);
  assertEquals(trasLaPrimera.remainingCents, 2000);
  assertEquals(trasLaPrimera.status, "open");

  // Segunda devolución: los 2000 que quedaban.
  const segunda = await ana.client.debts.repay(deuda.id, { amountCents: 2000, paidAt: DIA });
  // Las devoluciones van de más antigua a más reciente: la nueva es la última.
  const segundaId = segunda.repayments[segunda.repayments.length - 1].id;

  const trasLaSegunda = await bea.client.debts.confirmRepayment(deuda.id, segundaId);
  assertEquals(trasLaSegunda.repaidCents, 4500);
  assertEquals(trasLaSegunda.remainingCents, 0);
  assertEquals(trasLaSegunda.status, "settled");

  // Una deuda ya saldada no admite más devoluciones.
  const error = await assertRejects(
    () => ana.client.debts.repay(deuda.id, { amountCents: 100, paidAt: DIA }),
    ApiError,
  );
  assertEquals(error.status, 409);
  assertEquals(error.code, "debt_not_open");
});

Deno.test("nadie ve una devolucion que no es suya", async () => {
  const ana = await registered("ana");
  const bea = await registered("bea", { name: "Bea" });
  const carlos = await registered("carlos");

  const deuda = await ana.client.debts.create({
    direction: "i_owe",
    userId: bea.me.id,
    amountCents: 4500,
  });
  await bea.client.debts.accept(deuda.id);

  // La devuelve el acreedor.
  const conDevolucion = await bea.client.debts.repay(deuda.id, {
    amountCents: 1000,
    paidAt: DIA,
  });
  const repaymentId = conDevolucion.repayments[0].id;

  // Carlos no es parte: para él la deuda (y su devolución) no existen.
  const error = await assertRejects(
    () => carlos.client.debts.confirmRepayment(deuda.id, repaymentId),
    ApiError,
  );
  assertEquals(error.status, 404);
  assertEquals(error.code, "debt_not_found");

  // Un id de devolución mal formado es lo mismo que uno que no existe.
  const errorDelId = await assertRejects(
    () => bea.client.debts.confirmRepayment(deuda.id, "no-es-un-uuid"),
    ApiError,
  );
  assertEquals(errorDelId.status, 404);
  assertEquals(errorDelId.code, "repayment_not_found");
});

Deno.test("el acreedor rechaza una devolucion", async () => {
  const ana = await registered("ana");
  const bea = await registered("bea", { name: "Bea" });

  const deuda = await ana.client.debts.create({
    direction: "i_owe",
    userId: bea.me.id,
    amountCents: 4500,
  });
  await bea.client.debts.accept(deuda.id);

  const pendiente = await ana.client.debts.repay(deuda.id, {
    amountCents: 1000,
    paidAt: DIA,
  });
  const repaymentId = pendiente.repayments[0].id;

  // El acreedor la rechaza: una devolución rechazada no cuenta.
  const rechazada = await bea.client.debts.rejectRepayment(deuda.id, repaymentId);
  assertEquals(rechazada.repayments[0].status, "rejected");
  assertEquals(rechazada.repaidCents, 0);
  assertEquals(rechazada.remainingCents, 4500);
  assertEquals(rechazada.status, "open");
});

Deno.test("el resumen de la cuenta cuadra con la lista", async () => {
  const ana = await registered("ana");
  const bea = await registered("bea", { name: "Bea" });

  // Ana es la acreedora de Bea: 4500.
  const conBea = await ana.client.debts.create({
    direction: "owes_me",
    userId: bea.me.id,
    amountCents: 4500,
  });
  await ana.client.debts.accept(conBea.id);

  // Ana le debe 2000 a su contacto «Mamá».
  const mama = await ana.client.contacts.create("Mamá");
  await ana.client.debts.create({
    direction: "i_owe",
    contactId: mama.id,
    amountCents: 2000,
  });

  // La devuelve la deudora (Bea): queda pendiente, hasta que la confirme la
  // acreedora (Ana). Entonces ya cuenta.
  const pendiente = await bea.client.debts.repay(conBea.id, {
    amountCents: 500,
    paidAt: DIA,
  });
  const repaymentId = pendiente.repayments[0].id;
  await ana.client.debts.confirmRepayment(conBea.id, repaymentId);

  const cuenta = await ana.client.me.account();
  assertEquals(cuenta.owedToMeCents, 4000);
  assertEquals(cuenta.iOweCents, 2000);
  assertEquals(cuenta.netCents, 2000);
  assertEquals(cuenta.people.length, 2);

  // Las filas van por nombre: «Bea» antes que «Mamá».
  assertEquals(cuenta.people[0].party.kind, "user");
  assertEquals(cuenta.people[0].party.id, bea.me.id);
  assertEquals(cuenta.people[0].party.name, "Bea");
  assertEquals(cuenta.people[0].owesMeCents, 4000);
  assertEquals(cuenta.people[0].iOweCents, 0);
  assertEquals(cuenta.people[0].netCents, 4000);

  assertEquals(cuenta.people[1].party.kind, "contact");
  assertEquals(cuenta.people[1].party.id, mama.id);
  assertEquals(cuenta.people[1].party.name, "Mamá");
  assertEquals(cuenta.people[1].owesMeCents, 0);
  assertEquals(cuenta.people[1].iOweCents, 2000);
  assertEquals(cuenta.people[1].netCents, -2000);

  // El resumen dice lo mismo que la lista de deudas.
  const deudas = await ana.client.debts.list();
  const resumen = summary(deudas);
  assertEquals(resumen.owedToMe, cuenta.owedToMeCents);
  assertEquals(resumen.iOwe, cuenta.iOweCents);

  // Una deuda pendiente de que la acepte el otro no cuenta en el resumen.
  const dave = await registered("dave");
  const eva = await registered("eva");
  await dave.client.debts.create({
    direction: "i_owe",
    userId: eva.me.id,
    amountCents: 1000,
  });
  const cuentaDeDave = await dave.client.me.account();
  assertEquals(cuentaDeDave.owedToMeCents, 0);
  assertEquals(cuentaDeDave.iOweCents, 0);
  assertEquals(cuentaDeDave.netCents, 0);
  assertEquals(cuentaDeDave.people, []);

  // Y una cuenta sin ninguna deuda, lo mismo: todo a cero.
  const cuentaDeEva = await eva.client.me.account();
  assertEquals(cuentaDeEva.owedToMeCents, 0);
  assertEquals(cuentaDeEva.iOweCents, 0);
  assertEquals(cuentaDeEva.netCents, 0);
  assertEquals(cuentaDeEva.people, []);
});

// El escenario de aceptación del ROADMAP del servidor (Etapa 7), hecho solo con
// funciones del núcleo: los diez pasos en orden y las cifras del escenario.
//
// Los periodos son fijos (2026-01, 2026-02 y 2026-03) y los gastos se desactivan
// al final del paso 4: si siguieran activos, las rutas de saldos generarían
// también los cargos del mes en curso y las cifras cambiarían según el día que
// se corra el test (el punto 9 de las notas de E8 del servidor). Los cargos ya
// creados no se mueven al desactivar el gasto.

import { assertEquals, assertExists, assertRejects } from "@std/assert";
import type { Charge } from "../mod.ts";
import { ApiError } from "../mod.ts";
import { registered } from "./helpers.ts";

/** Los tres meses del escenario: fijos, para que el test no dependa de hoy. */
const ENERO = "2026-01";
const FEBRERO = "2026-02";
const MARZO = "2026-03";

/**
 * Lo que le toca a cada quien en un cargo, en el orden Ana, Bea y Carlos (0 si
 * esa persona no tiene parte en él, como Bea con los gatos).
 */
function partesDe(cargo: Charge, ana: string, bea: string, carlos: string): number[] {
  const porNombre = new Map(cargo.shares.map((parte) => [parte.username, parte.amountCents]));
  return [ana, bea, carlos].map((nombre) => porNombre.get(nombre) ?? 0);
}

Deno.test("el escenario de aceptacion de punta a punta", async () => {
  // Paso 1: la gente se registra y Ana crea la casa (admin y tesorera), mete a
  // Bea (editor) y a Carlos (member). Ana y Bea son tesoreras.
  const ana = await registered("ana", { name: "Ana", works: true, monthlyIncomeCents: 200000 });
  const bea = await registered("bea", { name: "Bea", works: true, monthlyIncomeCents: 100000 });
  const carlos = await registered("carlos", {
    name: "Carlos",
    works: true,
    monthlyIncomeCents: 100000,
  });

  const casa = await ana.client.houses.create("Piso Gràcia");
  assertEquals(casa.myRole, "admin");
  assertEquals(casa.isTreasurer, true);

  await ana.client.members.add(casa.id, bea.me.id, "editor");
  await ana.client.members.add(casa.id, carlos.me.id, "member");

  // Bea es tesorera también: en la casa hay dos, y por eso lo de cada uno lo
  // decide la otra (regla 13).
  const beaTesorera = await ana.client.members.update(casa.id, bea.me.id, { isTreasurer: true });
  assertEquals(beaTesorera.isTreasurer, true);

  // Paso 2: el reparto de la casa: los fijos a partes iguales y los variables
  // por ingresos (Ana 2000 €, Bea y Carlos 1000 €).
  // El reparto de los fijos no se cambia: la casa nueva ya viene a partes
  // iguales y el servidor solo conoce el valor "equal", que en el núcleo se
  // llama "shares" (L5.1).
  const reparto = await ana.client.houses.update(casa.id, {
    variableSplit: "income",
  });
  assertEquals(reparto.variableSplit, "income");

  // Paso 3: los tres gastos, los crea Bea (editor).
  const ibi = await bea.client.expenses.create(casa.id, {
    category: "fixed",
    name: "IBI",
    amountCents: 60000,
    frequency: "yearly",
    startPeriod: ENERO,
  });

  const internet = await bea.client.expenses.create(casa.id, {
    category: "variable",
    name: "Internet",
    amountCents: 4000,
    frequency: "monthly",
    startPeriod: ENERO,
  });

  // El gasto asignado lleva su reparto en el mismo POST: Ana pesa 1 y Carlos
  // pesa 2 (Bea no paga el gasto de los gatos).
  const gatos = await bea.client.expenses.create(casa.id, {
    category: "assigned",
    name: "Comida de gatos",
    amountCents: 1500,
    frequency: "monthly",
    startPeriod: ENERO,
    allocations: [
      { userId: ana.me.id, weight: 1 },
      { userId: carlos.me.id, weight: 2 },
    ],
  });
  assertEquals(gatos.allocations.length, 2);

  // Paso 4: con un solo generate salen los tres meses: la generación crea los
  // cargos de todos los meses desde el inicio del gasto hasta el periodo
  // pedido (el IBI de 2026-01 y tres meses de Internet y de gatos).
  const generados = await bea.client.charges.generate(casa.id, MARZO);
  assertEquals(generados.created, 7);
  assertEquals(generados.skipped, []);

  // Los tres gastos se desactivan antes de mirar ningún saldo: con ellos
  // activos, las rutas de saldos generarían también los cargos del mes en
  // curso y las cifras cambiarían según el día que se corra el test.
  for (const gasto of [ibi.id, internet.id, gatos.id]) {
    const desactivado = await bea.client.expenses.update(casa.id, gasto, { active: false });
    assertEquals(desactivado.active, false);
  }

  // Los siete cargos: el IBI de enero y los tres meses de Internet y de gatos.
  const cargos = await ana.client.charges.list(casa.id);
  assertEquals(cargos.length, 7);

  const cargosGatos = cargos.filter((cargo) => cargo.name === "Comida de gatos");
  assertEquals(cargosGatos.map((cargo) => cargo.period).sort(), [ENERO, FEBRERO, MARZO]);

  // El reparto de enero: el IBI a partes iguales, el Internet por ingresos y los
  // gatos con sus pesos (Bea no paga el gasto de los gatos).
  const enero = cargos.filter((cargo) => cargo.period === ENERO);
  assertEquals(enero.length, 3);

  const cargoIbi = enero.find((cargo) => cargo.name === "IBI");
  assertExists(cargoIbi);
  assertEquals(cargoIbi.amountCents, 60000);
  assertEquals(partesDe(cargoIbi, ana.me.username, bea.me.username, carlos.me.username), [
    20000,
    20000,
    20000,
  ]);

  const cargoInternet = enero.find((cargo) => cargo.name === "Internet");
  assertExists(cargoInternet);
  assertEquals(cargoInternet.amountCents, 4000);
  assertEquals(partesDe(cargoInternet, ana.me.username, bea.me.username, carlos.me.username), [
    2000,
    1000,
    1000,
  ]);

  const cargoGatos = enero.find((cargo) => cargo.name === "Comida de gatos");
  assertExists(cargoGatos);
  assertEquals(cargoGatos.amountCents, 1500);
  assertEquals(partesDe(cargoGatos, ana.me.username, bea.me.username, carlos.me.username), [
    500,
    0,
    1000,
  ]);

  // Paso 5: las dos aportaciones de 100 €. La de Carlos la confirma Ana y la
  // de Ana la confirma Bea (Ana no puede confirmar la suya: hay otra tesorera).
  const aportacionCarlos = await carlos.client.contributions.create(casa.id, {
    amountCents: 10000,
  });
  assertEquals(aportacionCarlos.status, "pending");
  const confirmadaDeCarlos = await ana.client.contributions.confirm(casa.id, aportacionCarlos.id);
  assertEquals(confirmadaDeCarlos.status, "confirmed");

  const aportacionAna = await ana.client.contributions.create(casa.id, { amountCents: 10000 });
  assertEquals(aportacionAna.status, "pending");

  const errorConfirmarLoSuyo = await assertRejects(
    () => ana.client.contributions.confirm(casa.id, aportacionAna.id),
    ApiError,
  );
  assertEquals(errorConfirmarLoSuyo.status, 403);
  assertEquals(errorConfirmarLoSuyo.code, "own_needs_other_treasurer");
  assertEquals(
    errorConfirmarLoSuyo.message,
    "Lo tuyo lo tiene que confirmar otro tesorero",
  );

  const confirmadaDeAna = await bea.client.contributions.confirm(casa.id, aportacionAna.id);
  assertEquals(confirmadaDeAna.status, "confirmed");

  // Paso 6: Ana paga el IBI desde el bote. Lo registra una tesorera y solo paga
  // el bote: el pago nace confirmado y baja la caja.
  const pagoIbi = await ana.client.payments.create(casa.id, {
    chargeIds: [cargoIbi.id],
    payers: [{ userId: null, amountCents: 60000 }],
    paidAt: "2026-01-20",
  });
  assertEquals(pagoIbi.status, "confirmed");
  assertEquals(pagoIbi.amountCents, 60000);
  assertEquals(pagoIbi.plannedCents, 60000);
  assertEquals(pagoIbi.differenceCents, 0);

  // Paso 7: en marzo Ana y Carlos compran el saco (48 €) y el pago cubre los
  // tres cargos de los gatos. Nace pendiente: lo decide un tesorero.
  const pagoSaco = await ana.client.payments.create(casa.id, {
    chargeIds: cargosGatos.map((cargo) => cargo.id),
    payers: [
      { userId: ana.me.id, amountCents: 2000 },
      { userId: carlos.me.id, amountCents: 2800 },
    ],
    paidAt: "2026-03-10",
  });
  assertEquals(pagoSaco.status, "pending");
  // Lo previsto eran 45 € y lo pagado 48 €: se ve la diferencia de 3 €.
  assertEquals(pagoSaco.plannedCents, 4500);
  assertEquals(pagoSaco.amountCents, 4800);
  assertEquals(pagoSaco.differenceCents, 300);

  // Ana es pagadora: no puede confirmarlo. Lo confirma Bea, que no lo es.
  const errorConfirmarSaco = await assertRejects(
    () => ana.client.payments.confirm(casa.id, pagoSaco.id),
    ApiError,
  );
  assertEquals(errorConfirmarSaco.status, 403);
  assertEquals(errorConfirmarSaco.code, "own_needs_other_treasurer");

  const confirmadoSaco = await bea.client.payments.confirm(casa.id, pagoSaco.id);
  assertEquals(confirmadoSaco.status, "confirmed");

  // Paso 8: Bea compra limpieza por 30 €, a partes iguales. El periodo se pone
  // explícito: si no, el cargo caería en el mes en curso.
  const compra = await bea.client.purchases.create(casa.id, {
    name: "Productos de limpieza",
    category: "assigned",
    amountCents: 3000,
    period: MARZO,
    allocations: [
      { userId: ana.me.id, weight: 1 },
      { userId: bea.me.id, weight: 1 },
      { userId: carlos.me.id, weight: 1 },
    ],
    paidAt: "2026-03-15",
  });
  assertEquals(compra.charge.period, MARZO);
  assertEquals(partesDe(compra.charge, ana.me.username, bea.me.username, carlos.me.username), [
    1000,
    1000,
    1000,
  ]);

  // Bea es la pagadora: el pago nace pendiente y ella no lo puede confirmar.
  assertEquals(compra.payment.status, "pending");
  const errorConfirmarLimpieza = await assertRejects(
    () => bea.client.payments.confirm(casa.id, compra.payment.id),
    ApiError,
  );
  assertEquals(errorConfirmarLimpieza.status, 403);
  assertEquals(errorConfirmarLimpieza.code, "own_needs_other_treasurer");

  // Lo confirma Ana, la otra tesorera.
  const confirmadaLimpieza = await ana.client.payments.confirm(casa.id, compra.payment.id);
  assertEquals(confirmadaLimpieza.status, "confirmed");

  // Paso 9: lo pagado no se deshace. Un cargo ya cubierto no se puede cambiar
  // ni borrar, y una aportación confirmada tampoco.
  const errorCambiar = await assertRejects(
    () => bea.client.charges.update(casa.id, cargoIbi.id, { amountCents: 1 }),
    ApiError,
  );
  assertEquals(errorCambiar.status, 409);
  assertEquals(errorCambiar.code, "charge_paid");

  const errorBorrarCargo = await assertRejects(
    () => bea.client.charges.remove(casa.id, cargoIbi.id),
    ApiError,
  );
  assertEquals(errorBorrarCargo.status, 409);
  assertEquals(errorBorrarCargo.code, "charge_paid");

  const errorBorrarAportacion = await assertRejects(
    () => carlos.client.contributions.remove(casa.id, aportacionCarlos.id),
    ApiError,
  );
  assertEquals(errorBorrarAportacion.status, 409);
  assertEquals(errorBorrarAportacion.code, "not_pending");

  // Y el cargo sigue ahí, con su importe.
  const cargoIntacto = await ana.client.charges.get(casa.id, cargoIbi.id);
  assertEquals(cargoIntacto.amountCents, 60000);

  // Paso 10: los permisos. Carlos es member: no puede crear gastos.
  const errorGastoDeCarlos = await assertRejects(
    () =>
      carlos.client.expenses.create(casa.id, {
        category: "fixed",
        name: "Luz",
        amountCents: 1000,
        frequency: "monthly",
        startPeriod: ENERO,
      }),
    ApiError,
  );
  assertEquals(errorGastoDeCarlos.status, 403);
  assertEquals(errorGastoDeCarlos.code, "forbidden");

  // Dani nunca estuvo en la casa: para ella la casa no existe.
  const dani = await registered("dani");
  const errorFuera = await assertRejects(() => dani.client.balances.house(casa.id), ApiError);
  assertEquals(errorFuera.status, 404);
  assertEquals(errorFuera.code, "not_found");

  // La deuda en la cuenta personal: Ana le debe 45 € a Carlos. Nace pendiente
  // de que la acepte la otra parte (Carlos, el deudor) y no toca los saldos de
  // la casa: es de la cuenta personal.
  const deuda = await ana.client.debts.create({
    direction: "i_owe",
    userId: carlos.me.id,
    amountCents: 4500,
    note: "Saco de los gatos",
  });
  assertEquals(deuda.status, "pending_acceptance");
  const deudaAceptada = await carlos.client.debts.accept(deuda.id);
  assertEquals(deudaAceptada.status, "open");

  // La cuenta de Ana: debe 45 €, no le debe nadie y su saldo es negativo.
  const cuenta = await ana.client.me.account();
  assertEquals(cuenta.owedToMeCents, 0);
  assertEquals(cuenta.iOweCents, 4500);
  assertEquals(cuenta.netCents, -4500);
  assertEquals(cuenta.people.length, 1);
  const conCarlos = cuenta.people[0];
  assertExists(conCarlos);
  assertEquals(conCarlos.party.id, carlos.me.id);
  assertEquals(conCarlos.owesMeCents, 0);
  assertEquals(conCarlos.iOweCents, 4500);

  // Los saldos de la casa al final del escenario. Lo cargado es solo lo pagado:
  // el IBI, los tres cargos de los gatos (con el importe real del saco, 1600 €
  // cada uno) y la limpieza. Los de Internet no los cubre ningún pago: no
  // cuentan.
  const saldo = await ana.client.balances.house(casa.id);

  // La caja del bote: lo recogido (2 × 100 €) menos lo que pagó el bote (el
  // IBI, 600 €). Queda negativa y se enseña tal cual.
  assertEquals(saldo.potCents, -40000);
  assertEquals(saldo.potReservedCents, 0);
  assertEquals(saldo.potFreeCents, -40000);

  // Las tres personas de la casa, por nombre de usuario.
  assertEquals(saldo.people.length, 3);
  assertEquals(
    saldo.people.map((persona) => persona.username),
    [ana.me.username, bea.me.username, carlos.me.username],
  );

  assertEquals(
    saldo.people.map((persona) => persona.chargedCents),
    [22599, 21000, 24201],
  );
  assertEquals(
    saldo.people.map((persona) => persona.contributedCents),
    [10000, 0, 10000],
  );
  assertEquals(
    saldo.people.map((persona) => persona.paidOutOfPocketCents),
    [2000, 3000, 2800],
  );
  assertEquals(
    saldo.people.map((persona) => persona.refundedCents),
    [0, 0, 0],
  );
  assertEquals(
    saldo.people.map((persona) => persona.pendingCents),
    [0, 0, 0],
  );
  assertEquals(
    saldo.people.map((persona) => persona.balanceCents),
    [10599, 18000, 11401],
  );

  // El detalle de cada persona dice lo mismo que su línea de la casa.
  const detalleAna = await ana.client.balances.person(casa.id, ana.me.id);
  assertEquals(detalleAna.chargedCents, 22599);
  assertEquals(detalleAna.contributedCents, 10000);
  assertEquals(detalleAna.paidOutOfPocketCents, 2000);
  assertEquals(detalleAna.refundedCents, 0);
  assertEquals(detalleAna.pendingCents, 0);
  assertEquals(detalleAna.balanceCents, 10599);

  const detalleBea = await ana.client.balances.person(casa.id, bea.me.id);
  assertEquals(detalleBea.chargedCents, 21000);
  assertEquals(detalleBea.contributedCents, 0);
  assertEquals(detalleBea.paidOutOfPocketCents, 3000);
  assertEquals(detalleBea.refundedCents, 0);
  assertEquals(detalleBea.pendingCents, 0);
  assertEquals(detalleBea.balanceCents, 18000);

  const detalleCarlos = await ana.client.balances.person(casa.id, carlos.me.id);
  assertEquals(detalleCarlos.chargedCents, 24201);
  assertEquals(detalleCarlos.contributedCents, 10000);
  assertEquals(detalleCarlos.paidOutOfPocketCents, 2800);
  assertEquals(detalleCarlos.refundedCents, 0);
  assertEquals(detalleCarlos.pendingCents, 0);
  assertEquals(detalleCarlos.balanceCents, 11401);

  // El estado de los gastos: el de los gatos dice lo previsto (los tres meses
  // de 15 €) y lo real (el saco de 48 €), con sus tres cargos cubiertos por el
  // mismo pago.
  const estado = await ana.client.balances.expensesStatus(casa.id);
  const grupoGatos = estado.find((grupo) => grupo.name === "Comida de gatos");
  assertExists(grupoGatos);
  assertEquals(grupoGatos.expenseId, gatos.id);
  assertEquals(grupoGatos.plannedCents, 4500);
  assertEquals(grupoGatos.paidCents, 4800);
  assertEquals(grupoGatos.pendingChargesCents, 0);
  assertEquals(grupoGatos.charges.length, 3);
  assertEquals(
    grupoGatos.charges.map((cargo) => cargo.paymentStatus),
    ["confirmed", "confirmed", "confirmed"],
  );
  assertEquals(
    grupoGatos.charges.map((cargo) => cargo.paymentId),
    [pagoSaco.id, pagoSaco.id, pagoSaco.id],
  );

  // La compra no viene de ningún gasto del catálogo: sale en su propio grupo.
  const grupoSueltos = estado.find((grupo) => grupo.expenseId === null);
  assertExists(grupoSueltos);
  assertEquals(grupoSueltos.name, "Productos de limpieza");

  // El resumen de marzo: lo cargado (Internet 4000, gatos 1600 y limpieza
  // 3000), lo aportado (nada: las aportaciones se crearon hoy, no en marzo), lo
  // pagado (el saco y la limpieza) y lo que falta (el Internet de marzo).
  const marzo = await ana.client.balances.month(casa.id, MARZO);
  assertEquals(marzo.chargedCents, 8600);
  assertEquals(marzo.contributedCents, 0);
  assertEquals(marzo.paidCents, 7800);
  assertEquals(marzo.unpaidChargesCents, 4000);
  assertEquals(marzo.refundsDue, []);

  // El resumen de enero: el IBI (60000), el Internet (4000) y los gatos
  // (1600, el importe real del saco); lo pagado, el IBI desde el bote; lo que
  // falta, el Internet de enero.
  const eneroResumen = await ana.client.balances.month(casa.id, ENERO);
  assertEquals(eneroResumen.chargedCents, 65600);
  assertEquals(eneroResumen.contributedCents, 0);
  assertEquals(eneroResumen.paidCents, 60000);
  assertEquals(eneroResumen.unpaidChargesCents, 4000);
  assertEquals(eneroResumen.refundsDue, []);

  // Nadie se va de la casa con saldo pendiente (regla 10): Carlos debe 24201 €.
  const errorSalir = await assertRejects(() => carlos.client.members.leave(casa.id), ApiError);
  assertEquals(errorSalir.status, 409);
  assertEquals(errorSalir.code, "member_has_balance");
  assertEquals(errorSalir.message, "No se puede salir de la casa con saldo pendiente");

  // Y Carlos sigue en la casa.
  const miembros = await ana.client.members.list(casa.id);
  assertEquals(miembros.length, 3);
});

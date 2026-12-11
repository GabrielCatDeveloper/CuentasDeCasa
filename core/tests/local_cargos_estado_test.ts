// Los estados de los cargos en el libro: no pagar un cargo (y volver a
// preverlo) y aplazar un cargo (y quitarle el aplazamiento).
// Estos tests son **sin servidor** y **sin red**: solo el libro en memoria.
import { assertEquals, assertExists } from "@std/assert";
import {
  Book,
  canEmitCharge,
  createPerson,
  effectivePeriod,
  foldCharges,
  foldExpenses,
  foldHouse,
  signEvent,
} from "../mod.ts";
import type { ChargeState, Event, HouseState, Person } from "../mod.ts";

/** El nombre del libro de la casa de estos tests. */
const LIBRO = "house:h1";

/** El id del gasto de la Luz: el del cargo es el del gasto y el del mes. */
const GASTO = "g1";

/**
 * El `now` de estos tests: el 15 de marzo de 2026 (en Madrid es ese día).
 *
 * Es un número fijo: el módulo **no** mira el reloj.
 */
const AHORA = new Date("2026-03-15T12:00:00Z").getTime();

/**
 * El `now` de los tests que miran un mes posterior: el 15 de abril de 2026.
 */
const AHORA_ABRIL = new Date("2026-04-15T12:00:00Z").getTime();

/**
 * Un evento firmado de una persona, con el reloj lógico que le toca.
 *
 * Los eventos de los demás se firman aquí (y se meten en el libro con
 * `merge`): el libro solo escribe con la clave de quien lo tiene.
 */
function eventoDe(
  persona: Person,
  seq: number,
  lamport: number,
  at: number,
  kind: string,
  data: Record<string, unknown>,
): Event {
  return signEvent(
    {
      v: 1,
      id: crypto.randomUUID(),
      book: LIBRO,
      device: "d1",
      author: persona.personId,
      seq,
      lamport,
      at,
      kind,
      data,
    },
    persona.signingKey,
  );
}

/**
 * La casa de Ana (admin), Bea (editor) y Carlos (member), con el gasto de la
 * Luz: 9000 céntimos, mensual, desde marzo de 2026.
 *
 * El cargo de la Luz de marzo es `g1:2026-03`.
 */
function casaConLuz(): {
  ana: Person;
  bea: Person;
  carlos: Person;
  libro: Book;
  estado: HouseState;
  cargoId: string;
} {
  const ana = createPerson();
  const bea = createPerson();
  const carlos = createPerson();
  const libro = new Book(LIBRO, ana.personId, "d1", ana.signingPublicKey, ana.signingKey, {
    [bea.personId]: bea.signingPublicKey,
    [carlos.personId]: carlos.signingPublicKey,
  });
  libro.append("house_created", { name: "Casa" }, 500);
  libro.append("member_added", { personId: bea.personId, role: "editor", name: "Bea" }, 600);
  libro.append("member_added", { personId: carlos.personId, role: "member", name: "Carlos" }, 700);
  libro.append("expense_created", {
    expenseId: GASTO,
    category: "fixed",
    name: "Luz",
    amountCents: 9000,
    frequency: "monthly",
    startPeriod: "2026-03",
  }, 1_000);
  return {
    ana,
    bea,
    carlos,
    libro,
    estado: foldHouse(libro),
    cargoId: `${GASTO}:2026-03`,
  };
}

/** Los cargos de la casa, plegados del libro (el catálogo también se pliega). */
function plegar(libro: Book, estado: HouseState, now: number): ChargeState {
  const catalogo = foldExpenses(libro, estado);
  return foldCharges(libro, estado, catalogo, now, {});
}

Deno.test("no pagar un cargo lo salta y aplazar lo mueve de mes", () => {
  // El cargo de la Luz de marzo nace previsto: sin aplazar y de 9000.
  const inicial = casaConLuz();
  const marzoInicial = plegar(inicial.libro, inicial.estado, AHORA).charges[inicial.cargoId];
  assertExists(marzoInicial);
  assertEquals(marzoInicial.status, "planned");
  assertEquals(marzoInicial.postponedTo, null);
  assertEquals(marzoInicial.amountCents, 9000);
  assertEquals(marzoInicial.period, "2026-03");

  // Ana no paga el cargo de marzo: queda saltado (y sin aplazar).
  const saltado = casaConLuz();
  saltado.libro.append("charge_skipped", {
    chargeId: saltado.cargoId,
    scope: "this_month",
  }, 2_000);
  const marzoSaltado = plegar(saltado.libro, saltado.estado, AHORA).charges[saltado.cargoId];
  assertExists(marzoSaltado);
  assertEquals(marzoSaltado.status, "skipped");
  assertEquals(marzoSaltado.postponedTo, null);
  // El salto no es un rechazo: cuenta.
  assertEquals(saltado.libro.rejected.filter((r) => r.code === "charge_not_planned").length, 0);

  // Ana aplaza el cargo a abril: cambia el mes al que está aplazado, pero no
  // el mes original, y el cargo sigue pendiente.
  const aplazado = casaConLuz();
  aplazado.libro.append("charge_postponed", {
    chargeId: aplazado.cargoId,
    toPeriod: "2026-04",
  }, 2_000);
  const marzoAplazado = plegar(aplazado.libro, aplazado.estado, AHORA).charges[aplazado.cargoId];
  assertExists(marzoAplazado);
  assertEquals(marzoAplazado.postponedTo, "2026-04");
  assertEquals(marzoAplazado.period, "2026-03");
  assertEquals(marzoAplazado.status, "planned");
  assertEquals(marzoAplazado.amountCents, 9000);
  // Y el mes efectivo es el nuevo: el cargo sale en el mes nuevo y deja de
  // salir en el viejo.
  assertEquals(effectivePeriod(marzoAplazado), "2026-04");

  // Y Ana lo devuelve a su mes: solo se quita el aplazamiento.
  const devuelto = casaConLuz();
  devuelto.libro.append("charge_postponed", {
    chargeId: devuelto.cargoId,
    toPeriod: "2026-04",
  }, 2_000);
  devuelto.libro.append("charge_unpostponed", { chargeId: devuelto.cargoId }, 3_000);
  const marzoDevuelto = plegar(devuelto.libro, devuelto.estado, AHORA).charges[devuelto.cargoId];
  assertExists(marzoDevuelto);
  assertEquals(marzoDevuelto.postponedTo, null);
  assertEquals(marzoDevuelto.period, "2026-03");

  // Un mes que no vale (ni es un mes) no aplaza nada.
  for (const toPeriod of ["2026-13", "2026"]) {
    const malo = casaConLuz();
    malo.libro.append("charge_postponed", { chargeId: malo.cargoId, toPeriod }, 2_000);
    const marzoMalo = plegar(malo.libro, malo.estado, AHORA).charges[malo.cargoId];
    assertExists(marzoMalo);
    assertEquals(marzoMalo.postponedTo, null);
    assertEquals(malo.libro.rejected.filter((r) => r.code === "validation").length, 1);
  }

  // Y tampoco un mes que no sea posterior al original.
  const atrasado = casaConLuz();
  atrasado.libro.append("charge_postponed", {
    chargeId: atrasado.cargoId,
    toPeriod: "2026-03",
  }, 2_000);
  const marzoAtrasado = plegar(atrasado.libro, atrasado.estado, AHORA).charges[atrasado.cargoId];
  assertExists(marzoAtrasado);
  assertEquals(marzoAtrasado.postponedTo, null);
  assertEquals(atrasado.libro.rejected.filter((r) => r.code === "validation").length, 1);
});

Deno.test("un cargo pagado no se puede saltar ni aplazar", () => {
  const { ana, bea, carlos, libro, estado, cargoId } = casaConLuz();
  // Ana registra el pago del cargo de marzo: lo deja pagado.
  libro.append("payment_created", {
    paymentId: "p1",
    chargeIds: [cargoId],
    payers: [{ userId: ana.personId, amountCents: 9000 }],
    paidAt: "2026-03-10",
  }, 2_000);
  // Y luego lo quiere saltar y aplazar: no puede (ya está pagado).
  libro.append("charge_skipped", { chargeId: cargoId, scope: "this_month" }, 3_000);
  libro.append("charge_postponed", { chargeId: cargoId, toPeriod: "2026-04" }, 4_000);
  // Un cargo que no existe tampoco se puede saltar.
  libro.append("charge_skipped", { chargeId: "g9:2026-03", scope: "this_month" }, 5_000);
  // Y Carlos (un member) no puede saltarlo: ni el de marzo (que está pagado)
  // ni el de abril (que está previsto).
  libro.merge([
    eventoDe(carlos, 1, 6, 6_000, "charge_skipped", {
      chargeId: `${GASTO}:2026-04`,
      scope: "this_month",
    }),
  ]);

  const cargos = plegar(libro, estado, AHORA_ABRIL);
  // El cargo de marzo: pagado (lo cubre el pago) y sin aplazar.
  const marzo = cargos.charges[cargoId];
  assertExists(marzo);
  assertEquals(marzo.status, "paid");
  assertEquals(marzo.postponedTo, null);
  // El de abril: sigue previsto (el salto de Carlos no contó).
  const abril = cargos.charges[`${GASTO}:2026-04`];
  assertExists(abril);
  assertEquals(abril.status, "planned");

  // Los rechazos: el salto y el aplazamiento de Ana (el cargo ya estaba
  // pagado), el de Carlos (por no ser editor) y el del cargo que no existe.
  assertEquals(libro.rejected.filter((r) => r.code === "charge_not_planned").length, 2);
  assertEquals(libro.rejected.filter((r) => r.code === "not_editor").length, 1);
  assertEquals(libro.rejected.filter((r) => r.code === "charge_not_found").length, 1);

  // Y la regla: un member no puede, un editor y un admin sí.
  const salto = { chargeId: cargoId, scope: "this_month" };
  assertEquals(canEmitCharge(estado, "charge_skipped", carlos.personId, salto), "not_editor");
  assertEquals(
    canEmitCharge(estado, "charge_unskipped", carlos.personId, { chargeId: cargoId }),
    "not_editor",
  );
  assertEquals(
    canEmitCharge(estado, "charge_postponed", carlos.personId, {
      chargeId: cargoId,
      toPeriod: "2026-04",
    }),
    "not_editor",
  );
  assertEquals(
    canEmitCharge(estado, "charge_unpostponed", carlos.personId, { chargeId: cargoId }),
    "not_editor",
  );
  assertEquals(canEmitCharge(estado, "charge_skipped", bea.personId, salto), true);
  assertEquals(canEmitCharge(estado, "charge_skipped", ana.personId, salto), true);
  // Quien no es de la casa, tampoco.
  const fuera = createPerson();
  assertEquals(canEmitCharge(estado, "charge_skipped", fuera.personId, salto), "not_member");
});

Deno.test("volver a prever un cargo lo deja planned otra vez", () => {
  // Ana salta el cargo de marzo...
  const volver = casaConLuz();
  volver.libro.append("charge_skipped", {
    chargeId: volver.cargoId,
    scope: "this_month",
  }, 2_000);
  const marzoSaltado = plegar(volver.libro, volver.estado, AHORA).charges[volver.cargoId];
  assertExists(marzoSaltado);
  assertEquals(marzoSaltado.status, "skipped");

  // ...y luego vuelve a preverlo: queda previsto otra vez, con su importe.
  volver.libro.append("charge_unskipped", { chargeId: volver.cargoId }, 3_000);
  const marzo = plegar(volver.libro, volver.estado, AHORA).charges[volver.cargoId];
  assertExists(marzo);
  assertEquals(marzo.status, "planned");
  assertEquals(marzo.amountCents, 9000);
  assertEquals(marzo.postponedTo, null);

  // Volver a prever un cargo que no está saltado no cuenta.
  const noSaltado = casaConLuz();
  noSaltado.libro.append("charge_unskipped", { chargeId: noSaltado.cargoId }, 2_000);
  const marzoNoSaltado =
    plegar(noSaltado.libro, noSaltado.estado, AHORA).charges[noSaltado.cargoId];
  assertExists(marzoNoSaltado);
  assertEquals(marzoNoSaltado.status, "planned");
  assertEquals(noSaltado.libro.rejected.filter((r) => r.code === "charge_not_skipped").length, 1);

  // Y con `cancel_recurring` se cancela lo que viene: el gasto deja de
  // prever, así que sus previstos del mes en curso en adelante no existen.
  const cancelado = casaConLuz();
  cancelado.libro.append("charge_skipped", {
    chargeId: cancelado.cargoId,
    scope: "cancel_recurring",
  }, 2_000);
  const cargosCancelados = plegar(cancelado.libro, cancelado.estado, AHORA_ABRIL);
  // El cargo de marzo queda saltado...
  const marzoCancelado = cargosCancelados.charges[cancelado.cargoId];
  assertExists(marzoCancelado);
  assertEquals(marzoCancelado.status, "skipped");
  // ...y el de abril no sale: el gasto ya no se previene.
  assertEquals(Object.hasOwn(cargosCancelados.charges, `${GASTO}:2026-04`), false);
  // Volver a prever el de marzo no reactiva el gasto cancelado: el de abril no
  // vuelve.
  cancelado.libro.append("charge_unskipped", { chargeId: cancelado.cargoId }, 3_000);
  const previstoCancelado = plegar(cancelado.libro, cancelado.estado, AHORA_ABRIL);
  assertEquals(previstoCancelado.charges[cancelado.cargoId]?.status, "planned");
  assertEquals(Object.hasOwn(previstoCancelado.charges, `${GASTO}:2026-04`), false);

  // Con `cancel_recurring` no se van más que los **previstos**: lo pagado y lo
  // saltado no se mueven nunca (regla 12, como en el servidor, donde el
  // refresco solo toca los cargos `planned`).
  // Un cargo futuro **pagado** sigue en el estado, con su estado.
  const pagado = casaConLuz();
  pagado.libro.append("payment_created", {
    paymentId: "p1",
    chargeIds: [`${GASTO}:2026-04`],
    payers: [{ userId: pagado.ana.personId, amountCents: 9000 }],
    paidAt: "2026-04-10",
  }, 2_000);
  pagado.libro.append("charge_skipped", {
    chargeId: pagado.cargoId,
    scope: "cancel_recurring",
  }, 3_000);
  const conPagado = plegar(pagado.libro, pagado.estado, AHORA_ABRIL);
  const abrilPagado = conPagado.charges[`${GASTO}:2026-04`];
  assertExists(abrilPagado);
  assertEquals(abrilPagado.status, "paid");
  assertEquals(abrilPagado.amountCents, 9000);
  assertEquals(abrilPagado.plannedAmountCents, 9000);
  // Y el cargo de marzo, el que se saltó, sigue saltado.
  assertEquals(conPagado.charges[pagado.cargoId]?.status, "skipped");

  // Y un cargo futuro **saltado** también sigue en el estado, con su estado.
  const saltado = casaConLuz();
  saltado.libro.append("charge_skipped", {
    chargeId: `${GASTO}:2026-04`,
    scope: "this_month",
  }, 2_000);
  saltado.libro.append("charge_skipped", {
    chargeId: saltado.cargoId,
    scope: "cancel_recurring",
  }, 3_000);
  const conSaltado = plegar(saltado.libro, saltado.estado, AHORA_ABRIL);
  const abrilSaltado = conSaltado.charges[`${GASTO}:2026-04`];
  assertExists(abrilSaltado);
  assertEquals(abrilSaltado.status, "skipped");
  assertEquals(abrilSaltado.amountCents, 9000);
  assertEquals(conSaltado.charges[saltado.cargoId]?.status, "skipped");
});

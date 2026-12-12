// Los pagos de gastos en local: cada acción es un evento en el libro de la
// casa y cada regla del servidor de Deno se comprueba al plegar.
// Estos tests son **sin servidor** y **sin red**: solo el libro en memoria.
import { assertEquals, assertExists, assertNotStrictEquals } from "@std/assert";
import {
  Book,
  canEmitPayment,
  createPerson,
  emptyPaymentState,
  foldCharges,
  foldExpenses,
  foldHouse,
  foldPayments,
  paymentOut,
  signEvent,
} from "../mod.ts";
import type { ChargeState, Event, HouseState, PaymentState, Person } from "../mod.ts";

/** El nombre del libro de la casa de estos tests. */
const LIBRO = "house:h1";

/**
 * El `now` de estos tests: el 15 de marzo de 2026 (en Madrid es ese día).
 *
 * Es un número fijo: el módulo **no** mira el reloj.
 */
const AHORA = new Date("2026-03-15T12:00:00Z").getTime();

/**
 * Un evento firmado de otra persona, con el reloj lógico que le toca.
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
  dispositivo = "d1",
): Event {
  return signEvent(
    {
      v: 1,
      id: crypto.randomUUID(),
      book: LIBRO,
      device: dispositivo,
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

/** La casa de Ana (admin y tesorera) y Carlos (member): el libro. */
function casaDeDos(): { ana: Person; carlos: Person; libro: Book } {
  const ana = createPerson();
  const carlos = createPerson();
  const libro = new Book(LIBRO, ana.personId, "d1", ana.signingPublicKey, ana.signingKey, {
    [carlos.personId]: carlos.signingPublicKey,
  });
  libro.append("house_created", { name: "Casa" }, 500);
  libro.append("member_added", { personId: carlos.personId, role: "member" }, 600);
  // El nombre de Carlos lo firma él mismo (con un `member_profile`).
  libro.merge([eventoDe(carlos, 1, 3, 601, "member_profile", { name: "Carlos" }, "d2")]);
  return { ana, carlos, libro };
}

/** La casa de Ana (admin y tesorera), Bea (member) y Carlos (member): el libro. */
function casaConGente(): {
  ana: Person;
  bea: Person;
  carlos: Person;
  libro: Book;
} {
  const ana = createPerson();
  const bea = createPerson();
  const carlos = createPerson();
  const libro = new Book(LIBRO, ana.personId, "d1", ana.signingPublicKey, ana.signingKey, {
    [bea.personId]: bea.signingPublicKey,
    [carlos.personId]: carlos.signingPublicKey,
  });
  libro.append("house_created", { name: "Casa" }, 500);
  libro.append("member_added", { personId: bea.personId, role: "member" }, 600);
  libro.append("member_added", { personId: carlos.personId, role: "member" }, 700);
  // El nombre de cada persona lo firma ella misma (con un `member_profile`).
  // Van en **otro dispositivo** (`d2`): el `d1` es el de los sucesos que la
  // persona hace en la casa (y sus `seq` son los de ahí).
  libro.merge([
    eventoDe(bea, 1, 4, 601, "member_profile", { name: "Bea" }, "d2"),
    eventoDe(carlos, 1, 4, 701, "member_profile", { name: "Carlos" }, "d2"),
  ]);
  return { ana, bea, carlos, libro };
}

/**
 * Los tres estados del libro: la casa, los cargos y los pagos.
 *
 * Se pliegan en este orden (el último es el de los pagos, así que al final
 * `libro.rejected` tiene los.rejectos de los pagos).
 */
function estados(libro: Book): {
  casa: HouseState;
  cargos: ChargeState;
  pagos: PaymentState;
} {
  const casa = foldHouse(libro);
  const catalogo = foldExpenses(libro, casa);
  const cargos = foldCharges(libro, casa, catalogo, AHORA, {});
  return { casa, cargos, pagos: foldPayments(libro, casa, cargos) };
}

/** El `code` con el que el libro ha rechazado un evento. */
function codeDe(libro: Book, evento: Event): string | undefined {
  return libro.rejected.find((rechazo) => rechazo.event.id === evento.id)?.code;
}

/** El `code` del `noop` de un evento (si lo tuvo: no rechazado, sin efecto). */
function noopDe(libro: Book, evento: Event): string | undefined {
  return libro.noops.find((no) => no.event.id === evento.id)?.code;
}

Deno.test("el pago del bote nace confirmado", () => {
  const { ana, carlos, libro } = casaDeDos();
  // Ana crea el gasto de la Luz: con `now` en marzo hay tres cargos.
  libro.append("expense_created", {
    expenseId: "g1",
    category: "fixed",
    name: "Luz",
    amountCents: 9000,
    frequency: "monthly",
    startPeriod: "2026-01",
  }, 800);

  // Ana, que es la tesorera, registra el pago del bote.
  const creado = libro.append("payment_created", {
    paymentId: "p1",
    chargeIds: ["g1:2026-03"],
    payers: [{ userId: null, amountCents: 9000 }],
    paidAt: "2026-03-15",
  }, 900);

  const { casa, cargos, pagos } = estados(libro);
  // El evento cuenta.
  assertEquals(codeDe(libro, creado), undefined);

  const p1 = pagos.payments["p1"];
  assertExists(p1);
  // El pago del bote nace confirmado: el tesorero que lo registra lo da por
  // bueno (como en el servidor).
  assertEquals(p1.status, "confirmed");
  assertEquals(p1.decidedById, ana.personId);
  assertEquals(p1.decidedAt, 900);
  assertEquals(p1.createdById, ana.personId);
  assertEquals(p1.createdAt, 900);
  assertEquals(p1.expenseId, "g1");
  assertEquals(p1.isPurchase, false);
  assertEquals(p1.paidAt, "2026-03-15");
  assertEquals(p1.note, null);
  assertEquals(p1.chargeIds, ["g1:2026-03"]);
  assertEquals(p1.payers, [{ userId: null, amountCents: 9000, paidBy: null }]);

  // Lo que ve quien pregunta.
  const vista = paymentOut(p1, casa, cargos);
  assertEquals(vista.id, "p1");
  assertEquals(vista.status, "confirmed");
  assertEquals(vista.amountCents, 9000);
  assertEquals(vista.plannedCents, 9000);
  assertEquals(vista.differenceCents, 0);
  assertEquals(vista.isPurchase, false);
  assertEquals(vista.expenseId, "g1");
  assertEquals(vista.createdById, ana.personId);
  assertEquals(vista.createdAt, new Date(900).toISOString());
  assertEquals(vista.decidedById, ana.personId);
  assertEquals(vista.decidedAt, new Date(900).toISOString());
  // Su pagador es el bote: sin persona y sin nombre de usuario.
  assertEquals(vista.payers.length, 1);
  assertEquals(vista.payers[0].userId, null);
  assertEquals(vista.payers[0].username, null);
  assertEquals(vista.payers[0].name, null);
  assertEquals(vista.payers[0].amountCents, 9000);
  // Y su cargo: el de marzo.
  assertEquals(vista.charges.length, 1);
  assertEquals(vista.charges[0].id, "g1:2026-03");
  assertEquals(vista.charges[0].period, "2026-03");
  assertEquals(vista.charges[0].name, "Luz");
  assertEquals(vista.charges[0].amountCents, 9000);

  // Y el cargo de marzo queda pagado con el importe real (esto lo calcula L4.2).
  const marzo = cargos.charges["g1:2026-03"];
  assertExists(marzo);
  assertEquals(marzo.status, "paid");
  assertEquals(marzo.amountCents, 9000);
  assertEquals(marzo.plannedAmountCents, 9000);
  assertEquals(marzo.paymentId, "p1");
  assertEquals(marzo.paymentStatus, "confirmed");

  // Carlos, que no es tesorero, no puede pagar desde el bote.
  const deCarlos = eventoDe(carlos, 1, 6, 1_000, "payment_created", {
    paymentId: "p2",
    chargeIds: ["g1:2026-02"],
    payers: [{ userId: null, amountCents: 9000 }],
    paidAt: "2026-03-15",
  });
  libro.merge([deCarlos]);
  const despues = estados(libro);
  assertEquals(Object.hasOwn(despues.pagos.payments, "p2"), false);
  assertEquals(codeDe(libro, deCarlos), "pot_needs_treasurer");
  // Y el pago de Ana sigue ahí.
  assertEquals(despues.pagos.payments["p1"].status, "confirmed");
});

Deno.test("el bote va primero en los pagadores", () => {
  const { ana, carlos, libro } = casaDeDos();
  // Ana crea el gasto de la Luz.
  libro.append("expense_created", {
    expenseId: "g1",
    category: "fixed",
    name: "Luz",
    amountCents: 9000,
    frequency: "monthly",
    startPeriod: "2026-01",
  }, 800);

  // Los dos de su bolsillo, en orden contrario al de sus ids: así se ve que
  // el orden sale del id y no del evento.
  const personas = [
    { userId: ana.personId, amountCents: 2000 },
    { userId: carlos.personId, amountCents: 1000 },
  ];
  personas.sort((a, b) => (b.userId < a.userId ? -1 : 1));

  // Ana registra un pago con el bote y con dinero de los dos.
  libro.append("payment_created", {
    paymentId: "p1",
    expenseId: "g1",
    chargeIds: ["g1:2026-03"],
    payers: [{ userId: null, amountCents: 8000 }, ...personas],
    paidAt: "2026-03-10",
    note: "la factura de la luz",
  }, 900);

  const est = estados(libro);
  const p1 = est.pagos.payments["p1"];
  assertExists(p1);
  // Como paga alguien de su bolsillo, nace pendiente.
  assertEquals(p1.status, "pending");
  // El gasto y la nota son los del evento.
  assertEquals(p1.expenseId, "g1");
  assertEquals(p1.note, "la factura de la luz");

  const vista = paymentOut(p1, est.casa, est.cargos);
  assertEquals(vista.note, "la factura de la luz");
  assertEquals(vista.amountCents, 11000);
  // El bote va primero y los demás por persona (orden de texto).
  const ordenados = [ana.personId, carlos.personId].sort();
  assertEquals(vista.payers.length, 3);
  assertEquals(vista.payers.map((pagador) => pagador.userId), [null, ...ordenados]);
  assertEquals(vista.payers[0].amountCents, 8000);
  const deAna = vista.payers.find((pagador) => pagador.userId === ana.personId);
  assertExists(deAna);
  assertEquals(deAna.amountCents, 2000);
  const deCarlos = vista.payers.find((pagador) => pagador.userId === carlos.personId);
  assertExists(deCarlos);
  assertEquals(deCarlos.amountCents, 1000);
});

Deno.test("un pago de bolsillo nace pendiente", () => {
  const { ana, carlos, libro } = casaDeDos();
  // Alguien que no está en la casa.
  const fuera = createPerson();
  // Ana crea dos gastos: la Luz y el Agua.
  libro.append("expense_created", {
    expenseId: "g1",
    category: "fixed",
    name: "Luz",
    amountCents: 9000,
    frequency: "monthly",
    startPeriod: "2026-01",
  }, 800);
  libro.append("expense_created", {
    expenseId: "g2",
    category: "fixed",
    name: "Agua",
    amountCents: 2000,
    frequency: "monthly",
    startPeriod: "2026-01",
  }, 850);

  // Ana registra el pago: 2000 de su bolsillo y 7000 del de Carlos.
  const creado = libro.append("payment_created", {
    paymentId: "p1",
    chargeIds: ["g1:2026-01", "g1:2026-02", "g1:2026-03"],
    payers: [
      { userId: ana.personId, amountCents: 2000 },
      { userId: carlos.personId, amountCents: 7000 },
    ],
    paidAt: "2026-03-10",
  }, 900);

  const { casa, cargos, pagos } = estados(libro);
  assertEquals(codeDe(libro, creado), undefined);

  const p1 = pagos.payments["p1"];
  assertExists(p1);
  // Como paga una persona, nace pendiente: lo tiene que confirmar un tesorero.
  assertEquals(p1.status, "pending");
  assertEquals(p1.decidedById, null);
  assertEquals(p1.decidedAt, null);

  // Lo que ve quien pregunta.
  const vista = paymentOut(p1, casa, cargos);
  assertEquals(vista.status, "pending");
  assertEquals(vista.amountCents, 9000);
  // Lo previsto son los tres cargos de 9000: se ve la diferencia.
  assertEquals(vista.plannedCents, 27000);
  assertEquals(vista.differenceCents, -18000);
  assertEquals(vista.decidedById, null);
  assertEquals(vista.decidedAt, null);
  assertEquals(vista.expenseId, "g1");
  // Sus dos pagadores (el orden es por persona, así que se buscan por su id).
  assertEquals(vista.payers.length, 2);
  const deAna = vista.payers.find((pagador) => pagador.userId === ana.personId);
  assertExists(deAna);
  assertEquals(deAna.amountCents, 2000);
  // En local no hay nombre de usuario: el de cada persona es la cadena vacía.
  assertEquals(deAna.username, "");
  // Quien crea la casa no trae su nombre en el libro: el suyo sale vacío.
  assertEquals(deAna.name, "");
  const deCarlos = vista.payers.find((pagador) => pagador.userId === carlos.personId);
  assertExists(deCarlos);
  assertEquals(deCarlos.amountCents, 7000);
  assertEquals(deCarlos.username, "");
  assertEquals(deCarlos.name, "Carlos");
  // Y sus tres cargos, por periodo.
  assertEquals(vista.charges.length, 3);
  assertEquals(vista.charges.map((cargo) => cargo.period), ["2026-01", "2026-02", "2026-03"]);
  assertEquals(vista.charges.map((cargo) => cargo.amountCents), [9000, 9000, 9000]);

  // Los cargos quedan cubiertos por el pago pendiente (esto lo calcula L4.2:
  // lo comprado está comprado, aunque el tesorero no lo haya confirmado).
  const enero = cargos.charges["g1:2026-01"];
  assertExists(enero);
  assertEquals(enero.paymentId, "p1");
  assertEquals(enero.paymentStatus, "pending");

  // Un pagador que no es de la casa: el evento no cuenta.
  const deFuera = libro.append("payment_created", {
    paymentId: "p2",
    chargeIds: ["g2:2026-01"],
    payers: [{ userId: fuera.personId, amountCents: 9000 }],
    paidAt: "2026-03-10",
  }, 1_000);
  // Un pagador repetido: el evento no cuenta.
  const repetido = libro.append("payment_created", {
    paymentId: "p3",
    chargeIds: ["g2:2026-02"],
    payers: [
      { userId: ana.personId, amountCents: 2000 },
      { userId: ana.personId, amountCents: 7000 },
    ],
    paidAt: "2026-03-10",
  }, 1_100);
  // Un cargo que no existe: el evento no cuenta.
  const sinCargo = libro.append("payment_created", {
    paymentId: "p4",
    chargeIds: ["no-existe:2026-01"],
    payers: [{ userId: ana.personId, amountCents: 9000 }],
    paidAt: "2026-03-10",
  }, 1_200);
  // Cargos de gastos distintos: el evento no cuenta.
  const mezclados = libro.append("payment_created", {
    paymentId: "p5",
    chargeIds: ["g1:2026-03", "g2:2026-03"],
    payers: [{ userId: ana.personId, amountCents: 9000 }],
    paidAt: "2026-03-10",
  }, 1_300);

  const despues = estados(libro);
  // Ninguno de los cuatro ha creado un pago.
  assertEquals(Object.keys(despues.pagos.payments), ["p1"]);
  assertEquals(codeDe(libro, deFuera), "payer_not_member");
  assertEquals(codeDe(libro, repetido), "payer_not_member");
  assertEquals(codeDe(libro, sinCargo), "charge_not_found");
  assertEquals(codeDe(libro, mezclados), "charges_mixed");

  // Y la regla se puede preguntar sin plegar.
  assertEquals(
    canEmitPayment(despues.casa, despues.cargos, "payment_created", ana.personId, {
      paymentId: "p6",
      chargeIds: ["g2:2026-01"],
      payers: [{ userId: fuera.personId, amountCents: 9000 }],
      paidAt: "2026-03-10",
    }),
    "payer_not_member",
  );
});

Deno.test("el tesorero no decide un pago suyo", () => {
  const { ana, bea, carlos, libro } = casaConGente();
  // Ana crea el gasto de la Luz.
  libro.append("expense_created", {
    expenseId: "g1",
    category: "fixed",
    name: "Luz",
    amountCents: 9000,
    frequency: "monthly",
    startPeriod: "2026-01",
  }, 800);

  // Ana registra el pago de su bolsillo: nace pendiente.
  libro.append("payment_created", {
    paymentId: "p1",
    chargeIds: ["g1:2026-03"],
    payers: [{ userId: ana.personId, amountCents: 2000 }],
    paidAt: "2026-03-10",
  }, 900);
  let est = estados(libro);
  assertEquals(est.pagos.payments["p1"].status, "pending");

  // Ana es la única tesorera: puede decidir su propio pago.
  const decide = libro.append("payment_confirmed", { paymentId: "p1" }, 1_000);
  est = estados(libro);
  assertEquals(codeDe(libro, decide), undefined);
  assertEquals(est.pagos.payments["p1"].status, "confirmed");
  assertEquals(est.pagos.payments["p1"].decidedById, ana.personId);
  assertEquals(est.pagos.payments["p1"].decidedAt, 1_000);

  // Ahora hay otra tesorera en la casa: Bea. El estado de la casa es el del
  // libro entero, así que a partir de aquí ya cuenta como tesorera.
  libro.append("member_treasurer_changed", { personId: bea.personId, isTreasurer: true }, 1_100);
  est = estados(libro);
  assertEquals(est.casa.members[bea.personId].isTreasurer, true);

  // Ana registra otro pago suyo y no puede decidirlo (regla 13).
  libro.append("payment_created", {
    paymentId: "p2",
    chargeIds: ["g1:2026-02"],
    payers: [{ userId: ana.personId, amountCents: 2000 }],
    paidAt: "2026-03-10",
  }, 1_200);
  const propia = libro.append("payment_confirmed", { paymentId: "p2" }, 1_300);
  est = estados(libro);
  assertEquals(est.pagos.payments["p2"].status, "pending");
  assertEquals(codeDe(libro, propia), "own_needs_other_treasurer");

  // Bea sí puede decidirlo.
  const deBea = eventoDe(bea, 1, 11, 1_400, "payment_confirmed", { paymentId: "p2" });
  libro.merge([deBea]);
  est = estados(libro);
  assertEquals(codeDe(libro, deBea), undefined);
  assertEquals(est.pagos.payments["p2"].status, "confirmed");
  assertEquals(est.pagos.payments["p2"].decidedById, bea.personId);

  // Carlos, que no es tesorera, no puede decidir nada: primero registra un
  // pago de su bolsillo (nace pendiente).
  const deCarlos = eventoDe(carlos, 1, 12, 1_500, "payment_created", {
    paymentId: "p3",
    chargeIds: ["g1:2026-01"],
    payers: [{ userId: carlos.personId, amountCents: 2000 }],
    paidAt: "2026-03-10",
  });
  libro.merge([deCarlos]);
  est = estados(libro);
  assertEquals(est.pagos.payments["p3"].status, "pending");
  const decideDeCarlos = eventoDe(carlos, 2, 13, 1_600, "payment_confirmed", {
    paymentId: "p3",
  });
  libro.merge([decideDeCarlos]);
  est = estados(libro);
  assertEquals(codeDe(libro, decideDeCarlos), "not_treasurer");
  assertEquals(est.pagos.payments["p3"].status, "pending");

  // Y un pago ya confirmado no se vuelve a confirmar: el "p2", que confirmó
  // Bea. Volver a decidir lo mismo **no tiene efecto** (L4.11).
  const repetida = libro.append("payment_confirmed", { paymentId: "p2" }, 1_700);
  est = estados(libro);
  assertEquals(codeDe(libro, repetida), undefined);
  assertEquals(est.pagos.payments["p2"].status, "confirmed");
});

Deno.test("el pago cubre los cargos que dice", () => {
  const { ana, carlos, libro } = casaDeDos();
  // Ana crea el gasto asignado de la Comida de gatos: con `now` en marzo hay
  // tres cargos, cada uno de 1500.
  libro.append("expense_created", {
    expenseId: "g1",
    category: "assigned",
    name: "Comida de gatos",
    amountCents: 1500,
    frequency: "monthly",
    startPeriod: "2026-01",
    allocations: [
      { personId: ana.personId, weight: 1 },
      { personId: carlos.personId, weight: 2 },
    ],
  }, 800);

  // Ana registra el pago del saco de la compra (4800 por los tres cargos).
  libro.append("payment_created", {
    paymentId: "p1",
    chargeIds: ["g1:2026-01", "g1:2026-02", "g1:2026-03"],
    payers: [
      { userId: ana.personId, amountCents: 2000 },
      { userId: carlos.personId, amountCents: 2800 },
    ],
    paidAt: "2026-03-10",
  }, 900);

  let est = estados(libro);
  const p1 = est.pagos.payments["p1"];
  assertExists(p1);

  // Lo que ve quien pregunta.
  const vista = paymentOut(p1, est.casa, est.cargos);
  // Lo previsto son los tres cargos de 1500; lo pagado, el saco de 4800.
  assertEquals(vista.plannedCents, 4500);
  assertEquals(vista.amountCents, 4800);
  assertEquals(vista.differenceCents, 300);
  // El pago es del gasto de la Comida y no es una compra.
  assertEquals(vista.expenseId, "g1");
  assertEquals(vista.isPurchase, false);
  // Y sus tres cargos, por periodo y con lo previsto de cada uno.
  assertEquals(vista.charges.length, 3);
  assertEquals(vista.charges.map((cargo) => cargo.period), ["2026-01", "2026-02", "2026-03"]);
  assertEquals(vista.charges.map((cargo) => cargo.amountCents), [1500, 1500, 1500]);
  // Y sus dos pagadores.
  assertEquals(vista.payers.length, 2);
  const deAna = vista.payers.find((pagador) => pagador.userId === ana.personId);
  assertExists(deAna);
  assertEquals(deAna.amountCents, 2000);
  assertEquals(deAna.username, "");
  const deCarlos = vista.payers.find((pagador) => pagador.userId === carlos.personId);
  assertExists(deCarlos);
  assertEquals(deCarlos.amountCents, 2800);
  assertEquals(deCarlos.username, "");

  // Un pago pendiente sí cubre: el cargo lo tiene encima (esto lo calcula L4.2).
  const enero = est.cargos.charges["g1:2026-01"];
  assertExists(enero);
  assertEquals(enero.paymentId, "p1");
  assertEquals(enero.paymentStatus, "pending");

  // Ana lo confirma.
  libro.append("payment_confirmed", { paymentId: "p1" }, 1_000);
  est = estados(libro);
  assertEquals(est.pagos.payments["p1"].status, "confirmed");

  // Y un cargo ya cubierto por un pago confirmado no se puede volver a cubrir.
  const repetido = libro.append("payment_created", {
    paymentId: "p2",
    chargeIds: ["g1:2026-01"],
    payers: [{ userId: null, amountCents: 1500 }],
    paidAt: "2026-03-10",
  }, 1_100);
  est = estados(libro);
  assertEquals(Object.hasOwn(est.pagos.payments, "p2"), false);
  assertEquals(codeDe(libro, repetido), "charge_already_paid");
});

Deno.test("borrar y rechazar el pago", () => {
  const { ana, carlos, libro } = casaDeDos();
  // Ana crea el gasto de la Luz.
  libro.append("expense_created", {
    expenseId: "g1",
    category: "fixed",
    name: "Luz",
    amountCents: 9000,
    frequency: "monthly",
    startPeriod: "2026-01",
  }, 800);

  // Ana registra un pago de su bolsillo.
  libro.append("payment_created", {
    paymentId: "p1",
    chargeIds: ["g1:2026-03"],
    payers: [{ userId: ana.personId, amountCents: 2000 }],
    paidAt: "2026-03-10",
  }, 900);

  // Carlos, que no lo registró, no puede borrarlo.
  const deCarlos = eventoDe(carlos, 1, 6, 1_000, "payment_deleted", { paymentId: "p1" });
  libro.merge([deCarlos]);
  let est = estados(libro);
  assertEquals(codeDe(libro, deCarlos), "not_creator");
  assertEquals(est.pagos.payments["p1"].status, "pending");

  // Ana sí lo borra: el pago desaparece del estado.
  const borrado = libro.append("payment_deleted", { paymentId: "p1" }, 1_100);
  est = estados(libro);
  assertEquals(codeDe(libro, borrado), undefined);
  assertEquals(Object.hasOwn(est.pagos.payments, "p1"), false);
  // Y su cargo vuelve a quedar sin cubrir (esto lo calcula L4.2).
  const marzo = est.cargos.charges["g1:2026-03"];
  assertExists(marzo);
  assertEquals(marzo.status, "planned");
  assertEquals(marzo.paymentId, null);
  assertEquals(marzo.paymentStatus, null);

  // Y borrarlo otra vez (lo mismo hecho dos veces) no tiene efecto (L4.11):
  // no cuenta y no es un rechazo.
  const deNuevo = libro.append("payment_deleted", { paymentId: "p1" }, 1_200);
  est = estados(libro);
  assertEquals(codeDe(libro, deNuevo), undefined);
  assertEquals(noopDe(libro, deNuevo), "noop");

  // Ana registra otro pago y lo rechaza: sus cargos vuelven a quedar sin cubrir.
  libro.append("payment_created", {
    paymentId: "p2",
    chargeIds: ["g1:2026-02"],
    payers: [{ userId: ana.personId, amountCents: 2000 }],
    paidAt: "2026-03-10",
  }, 1_300);
  const rechazado = libro.append("payment_rejected", { paymentId: "p2" }, 1_400);
  est = estados(libro);
  assertEquals(codeDe(libro, rechazado), undefined);
  assertEquals(est.pagos.payments["p2"].status, "rejected");
  assertEquals(est.pagos.payments["p2"].decidedById, ana.personId);
  assertEquals(est.pagos.payments["p2"].decidedAt, 1_400);
  const febrero = est.cargos.charges["g1:2026-02"];
  assertExists(febrero);
  assertEquals(febrero.status, "planned");
  assertEquals(febrero.paymentId, null);

  // Y un pago ya rechazado no se puede borrar ni volver a decidir.
  const borradoTarde = libro.append("payment_deleted", { paymentId: "p2" }, 1_500);
  const decididoTarde = libro.append("payment_confirmed", { paymentId: "p2" }, 1_600);
  est = estados(libro);
  assertEquals(codeDe(libro, borradoTarde), "not_pending");
  assertEquals(codeDe(libro, decididoTarde), "not_pending");
  assertEquals(est.pagos.payments["p2"].status, "rejected");
});

Deno.test("un pago de compra se guarda como compra", () => {
  const { ana, carlos, libro } = casaDeDos();
  // El cargo suelto de la compra (lo escribe L4.5).
  libro.append("charge_created", {
    chargeId: "suelto:2026-03",
    name: "Productos de limpieza",
    category: "assigned",
    amountCents: 3000,
    period: "2026-03",
    allocations: [
      { personId: ana.personId, weight: 1 },
      { personId: carlos.personId, weight: 1 },
    ],
  }, 800);

  // Ana registra el pago de la compra.
  const creado = libro.append("payment_created", {
    paymentId: "p1",
    isPurchase: true,
    chargeIds: ["suelto:2026-03"],
    payers: [{ userId: ana.personId, amountCents: 3000 }],
    paidAt: "2026-03-10",
  }, 900);

  const est = estados(libro);
  assertEquals(codeDe(libro, creado), undefined);
  const p1 = est.pagos.payments["p1"];
  assertExists(p1);
  // El pago de una compra se guarda como tal y no es de ningún gasto.
  assertEquals(p1.isPurchase, true);
  assertEquals(p1.expenseId, null);
  assertEquals(p1.status, "pending");

  const vista = paymentOut(p1, est.casa, est.cargos);
  assertEquals(vista.isPurchase, true);
  assertEquals(vista.expenseId, null);
  assertEquals(vista.plannedCents, 3000);
  assertEquals(vista.amountCents, 3000);
  assertEquals(vista.differenceCents, 0);
  assertEquals(vista.charges.length, 1);
  assertEquals(vista.charges[0].id, "suelto:2026-03");
});

Deno.test("lo que los pagos no conocen no cuenta", () => {
  const { libro } = casaDeDos();
  // Un evento de un tipo que los pagos no conocen: no cuenta.
  const desconocido = libro.append("payment_inventada", { paymentId: "p1" }, 500);
  const est = estados(libro);
  assertEquals(Object.keys(est.pagos.payments), []);
  assertEquals(codeDe(libro, desconocido), "unknown_kind");

  // Y el estado vacío es nuevo cada vez (el de antes no se toca).
  const uno = emptyPaymentState();
  const otro = emptyPaymentState();
  assertEquals(uno, otro);
  assertNotStrictEquals(uno, otro);
  assertNotStrictEquals(uno.payments, otro.payments);
  assertEquals(uno.payments, {});
});

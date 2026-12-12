// Los saldos de la casa en local: el saldo de cada persona, la caja del bote,
// el detalle de una persona, el estado de los gastos y el resumen del mes.
// Estos tests son **sin servidor** y **sin red**: solo el libro en memoria.
import { assertEquals, assertExists } from "@std/assert";
import {
  Book,
  createPerson,
  emptyRefundState,
  emptyReserveState,
  expensesStatus,
  foldBalances,
  foldCharges,
  foldContributions,
  foldExpenses,
  foldHouse,
  foldPayments,
  hasPendingBalance,
  houseBalance,
  monthSummary,
  personBalance,
  signEvent,
} from "../mod.ts";
import type {
  BalanceState,
  ChargeState,
  ContributionState,
  Event,
  HouseState,
  PaymentState,
  Person,
} from "../mod.ts";

/** El nombre del libro de la casa de estos tests. */
const LIBRO = "house:h1";

/**
 * El `now` de estos tests: el 15 de marzo de 2026 (en Madrid es ese día).
 *
 * Es un número fijo: el módulo **no** mira el reloj.
 */
const AHORA = new Date("2026-03-15T12:00:00Z").getTime();

/**
 * Los instantes de la escena.
 *
 * Las aportaciones se crean en **febrero**: un mes que no es ni enero ni
 * marzo, para que se vea que el mes que manda en el resumen es el de
 * **creación** y no el de la consulta.
 */
const FEBRERO = new Date("2026-02-10T12:00:00Z").getTime();
const MARZO_SACO = new Date("2026-03-10T12:00:00Z").getTime();
const MARZO_LIMPIEZA = new Date("2026-03-15T10:00:00Z").getTime();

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

/** El reloj lógico más alto del libro: el evento que entra va uno más. */
function relojDe(libro: Book): number {
  let mayor = 0;
  for (const evento of libro.all()) {
    if (evento.lamport > mayor) mayor = evento.lamport;
  }
  return mayor;
}

/** Lo que se puede cambiar de la escena (para probar los demás casos). */
interface Opciones {
  /** Si Ana paga el IBI desde el bote. */
  pagoDelIbi?: boolean;
  /** Si alguien confirma los pagos (el del saco y el de la limpieza). */
  confirmarPagos?: boolean;
  /** Si alguien confirma las aportaciones. */
  confirmarAportaciones?: boolean;
}

/** La casa montada, con sus estados. */
interface Escena {
  ana: Person;
  bea: Person;
  carlos: Person;
  libro: Book;
  casa: HouseState;
  cargos: ChargeState;
  aportaciones: ContributionState;
  pagos: PaymentState;
  saldos: BalanceState;
}

/**
 * La casa de Ana (admin y tesorera), Bea (editor y tesorera) y Carlos (member),
 * con los tres gastos, las dos aportaciones y los tres pagos del escenario.
 *
 * Ana es la admin y la tesorera; Bea es la **otra** tesorera (hace falta para
 * la regla 13: lo tuyo lo tiene que decidir otro).
 */
function montarEscena(opciones: Opciones = {}): Escena {
  const { pagoDelIbi = true, confirmarPagos = true, confirmarAportaciones = true } = opciones;
  const ana = createPerson();
  const bea = createPerson();
  const carlos = createPerson();
  const libro = new Book(LIBRO, ana.personId, "d1", ana.signingPublicKey, ana.signingKey, {
    [bea.personId]: bea.signingPublicKey,
    [carlos.personId]: carlos.signingPublicKey,
  });
  // El `seq` de cada autor: el libro no acepta un evento con un hueco, así que
  // el número se lleva la cuenta (y solo cuenta lo que se escribe).
  const seqs: Record<string, number> = {};
  const siguienteSeq = (persona: Person): number => {
    const actual = seqs[persona.personId] ?? 0;
    seqs[persona.personId] = actual + 1;
    return actual + 1;
  };

  // La casa y sus miembros.
  libro.append("house_created", { name: "Casa" }, 500);
  libro.append("member_added", { personId: bea.personId, role: "editor" }, 600);
  libro.append("member_added", { personId: carlos.personId, role: "member" }, 700);
  // El nombre de cada persona lo firma ella misma (con un `member_profile`).
  // Van en **otro dispositivo** (`d2`): el `d1` es el de los sucesos que la
  // persona hace en la casa (y sus `seq` son los de ahí).
  libro.merge([
    eventoDe(bea, 1, 4, 601, "member_profile", { name: "Bea" }, "d2"),
    eventoDe(carlos, 1, 4, 701, "member_profile", { name: "Carlos" }, "d2"),
  ]);
  // Bea es tesorera también: sin ella, Ana no podría confirmar lo suyo.
  libro.append("member_treasurer_changed", { personId: bea.personId, isTreasurer: true }, 800);

  // Los tres gastos del catálogo (los crea Ana, que es admin).
  // El IBI es anual (solo toca en su mes), el Internet es mensual y el de los
  // gatos es asignado: solo lo pagan Ana (peso 1) y Carlos (peso 2).
  libro.append("expense_created", {
    expenseId: "g1",
    category: "fixed",
    name: "IBI",
    amountCents: 60000,
    frequency: "yearly",
    startPeriod: "2026-01",
  }, 1_000);
  libro.append("expense_created", {
    expenseId: "g2",
    category: "variable",
    name: "Internet",
    amountCents: 4000,
    frequency: "monthly",
    startPeriod: "2026-01",
  }, 1_100);
  libro.append("expense_created", {
    expenseId: "g3",
    category: "assigned",
    name: "Comida de gatos",
    amountCents: 1500,
    frequency: "monthly",
    startPeriod: "2026-01",
    allocations: [
      { personId: ana.personId, weight: 1 },
      { personId: carlos.personId, weight: 2 },
    ],
  }, 1_200);

  // Carlos aporta 10000: nace pendiente (es lo suyo) y lo confirma Ana.
  libro.merge([
    eventoDe(carlos, siguienteSeq(carlos), relojDe(libro) + 1, FEBRERO, "contribution_created", {
      contributionId: "a1",
      userId: carlos.personId,
      amountCents: 10000,
    }),
  ]);
  if (confirmarAportaciones) {
    libro.append("contribution_confirmed", { contributionId: "a1" }, FEBRERO + 1_000);
  }

  // Ana aporta otros 10000: nace pendiente y los confirma Bea (la otra
  // tesorera: lo tuyo lo tiene que decidir otro).
  libro.append("contribution_created", {
    contributionId: "a2",
    userId: ana.personId,
    amountCents: 10000,
  }, FEBRERO + 2_000);
  if (confirmarAportaciones) {
    libro.merge([
      eventoDe(
        bea,
        siguienteSeq(bea),
        relojDe(libro) + 1,
        FEBRERO + 3_000,
        "contribution_confirmed",
        {
          contributionId: "a2",
        },
      ),
    ]);
  }

  // Ana paga el IBI desde el bote: el pago nace confirmado (el tesorero que lo
  // registra lo da por bueno) y baja la caja.
  if (pagoDelIbi) {
    libro.append("payment_created", {
      paymentId: "p-ibi",
      chargeIds: ["g1:2026-01"],
      payers: [{ userId: null, amountCents: 60000 }],
      paidAt: "2026-01-20",
    }, FEBRERO + 4_000);
  }

  // Ana y Carlos compran el saco (4800) y el pago cubre los tres cargos de los
  // gatos: nace pendiente y lo confirma Bea (Ana es pagadora).
  libro.append("payment_created", {
    paymentId: "p-saco",
    chargeIds: ["g3:2026-01", "g3:2026-02", "g3:2026-03"],
    payers: [
      { userId: ana.personId, amountCents: 2000 },
      { userId: carlos.personId, amountCents: 2800 },
    ],
    paidAt: "2026-03-10",
  }, MARZO_SACO);
  if (confirmarPagos) {
    libro.merge([
      eventoDe(
        bea,
        siguienteSeq(bea),
        relojDe(libro) + 1,
        MARZO_SACO + 1_000,
        "payment_confirmed",
        {
          paymentId: "p-saco",
        },
      ),
    ]);
  }

  // Bea compra los productos de limpieza (3000, a partes iguales). Es un cargo
  // suelto: el evento `charge_created` lo escribe L4.5, pero aquí va a mano
  // (esta subtarea no depende de ese módulo).
  libro.append("charge_created", {
    chargeId: "suelto:2026-03",
    name: "Productos de limpieza",
    category: "assigned",
    amountCents: 3000,
    period: "2026-03",
    allocations: [
      { personId: ana.personId, weight: 1 },
      { personId: bea.personId, weight: 1 },
      { personId: carlos.personId, weight: 1 },
    ],
  }, MARZO_LIMPIEZA);
  // El pago: lo pone Bea de su bolsillo (nace pendiente) y lo confirma Ana.
  libro.append("payment_created", {
    paymentId: "p-limpieza",
    isPurchase: true,
    chargeIds: ["suelto:2026-03"],
    payers: [{ userId: bea.personId, amountCents: 3000 }],
    paidAt: "2026-03-15",
  }, MARZO_LIMPIEZA + 60_000);
  if (confirmarPagos) {
    libro.append("payment_confirmed", { paymentId: "p-limpieza" }, MARZO_LIMPIEZA + 120_000);
  }

  const casa = foldHouse(libro);
  const catalogo = foldExpenses(libro, casa);
  const cargos = foldCharges(libro, casa, catalogo, AHORA, {});
  const aportaciones = foldContributions(libro, casa);
  const pagos = foldPayments(libro, casa, cargos);
  const saldos = foldBalances(casa, cargos, aportaciones, pagos, emptyRefundState());
  return { ana, bea, carlos, libro, casa, cargos, aportaciones, pagos, saldos };
}

Deno.test("el saldo de la casa cuenta solo lo pagado", () => {
  const escena = montarEscena();
  const saldo = houseBalance(escena.saldos, emptyReserveState());

  // La caja del bote: lo recogido (2 × 10000) menos lo que pagó el bote (el
  // IBI, 60000). Queda negativa y se enseña tal cual.
  assertEquals(saldo.potCents, -40000);
  assertEquals(saldo.potReservedCents, 0);
  assertEquals(saldo.potFreeCents, -40000);

  // Las tres personas de la casa, ordenadas por su id (en local no hay nombre
  // de usuario: la persona es su id).
  assertEquals(saldo.people.length, 3);
  assertEquals(
    saldo.people.map((persona) => persona.userId),
    [...saldo.people.map((persona) => persona.userId)].sort(),
  );

  // Ana: el IBI (20000), los tres de los gatos (533 cada uno, con el importe
  // real del saco) y la limpieza (1000). Los tres de Internet no los cubre
  // ningún pago: no cuentan.
  const deAna = saldo.people.find((persona) => persona.userId === escena.ana.personId);
  assertExists(deAna);
  assertEquals(deAna.isMember, true);
  // Quien crea la casa no trae su nombre en el libro: el suyo sale vacío.
  assertEquals(deAna.name, "");
  assertEquals(deAna.chargedCents, 22599);
  assertEquals(deAna.contributedCents, 10000);
  assertEquals(deAna.paidOutOfPocketCents, 2000);
  assertEquals(deAna.refundedCents, 0);
  assertEquals(deAna.pendingCents, 0);
  assertEquals(deAna.balanceCents, 10599);

  // Bea: el IBI (20000) y la limpieza (1000). No paga los gatos.
  const deBea = saldo.people.find((persona) => persona.userId === escena.bea.personId);
  assertExists(deBea);
  assertEquals(deBea.isMember, true);
  assertEquals(deBea.name, "Bea");
  assertEquals(deBea.chargedCents, 21000);
  assertEquals(deBea.contributedCents, 0);
  assertEquals(deBea.paidOutOfPocketCents, 3000);
  assertEquals(deBea.refundedCents, 0);
  assertEquals(deBea.pendingCents, 0);
  assertEquals(deBea.balanceCents, 18000);

  // Carlos: el IBI (20000), los tres de los gatos (1067 cada uno) y la limpieza.
  const deCarlos = saldo.people.find((persona) => persona.userId === escena.carlos.personId);
  assertExists(deCarlos);
  assertEquals(deCarlos.isMember, true);
  assertEquals(deCarlos.name, "Carlos");
  assertEquals(deCarlos.chargedCents, 24201);
  assertEquals(deCarlos.contributedCents, 10000);
  assertEquals(deCarlos.paidOutOfPocketCents, 2800);
  assertEquals(deCarlos.refundedCents, 0);
  assertEquals(deCarlos.pendingCents, 0);
  assertEquals(deCarlos.balanceCents, 11401);

  // Lo que se ha cargado son exactamente los cargos pagados: el IBI (60000),
  // los tres de los gatos (1600 cada uno) y la limpieza (3000).
  assertEquals(
    deAna.chargedCents + deBea.chargedCents + deCarlos.chargedCents,
    60000 + 3 * 1600 + 3000,
  );
  // Y el saldo de todos es el revés de la caja: lo que debe la casa es lo que
  // hay en el bote (aquí, al revés, porque el bote pagó el IBI entero).
  assertEquals(
    deAna.balanceCents + deBea.balanceCents + deCarlos.balanceCents,
    -saldo.potCents,
  );

  // Nadie se va de la casa con saldo pendiente (regla 10).
  assertEquals(hasPendingBalance(escena.saldos, escena.ana.personId), true);
  assertEquals(hasPendingBalance(escena.saldos, "quien-no-existe"), false);
});

Deno.test("la caja del bote descuenta lo pagado", () => {
  // Sin el pago del IBI: la caja es lo recogido (2 × 10000).
  const sinIbi = montarEscena({ pagoDelIbi: false });
  assertEquals(houseBalance(sinIbi.saldos, emptyReserveState()).potCents, 20000);

  // Con el pago del IBI: la caja baja (y queda negativa).
  const conIbi = montarEscena();
  assertEquals(houseBalance(conIbi.saldos, emptyReserveState()).potCents, -40000);

  // Un pago pendiente no baja la caja: solo la bajan los pagos **confirmados**
  // que **salen de la caja**.
  const pendiente = montarEscena({ pagoDelIbi: false, confirmarPagos: false });
  assertEquals(houseBalance(pendiente.saldos, emptyReserveState()).potCents, 20000);

  // Y una aportación pendiente tampoco suma: solo las **confirmed**.
  const sinConfirmar = montarEscena({ confirmarAportaciones: false, pagoDelIbi: false });
  assertEquals(houseBalance(sinConfirmar.saldos, emptyReserveState()).potCents, 0);
  // Lo pendiente va a su línea, no al saldo: no es dinero de la casa todavía.
  const carlos = houseBalance(sinConfirmar.saldos, emptyReserveState()).people.find(
    (persona) => persona.userId === sinConfirmar.carlos.personId,
  );
  assertExists(carlos);
  assertEquals(carlos.contributedCents, 0);
  assertEquals(carlos.pendingCents, 10000);
  // Su saldo es lo que le cargan los cargos pagados (4201: los gatos y la
  // limpieza; el IBI no lo cubre ningún pago en esta escena) menos lo que
  // puso del bolsillo (2800).
  assertEquals(carlos.chargedCents, 4201);
  assertEquals(carlos.balanceCents, 1401);
  // Y con algo pendiente tampoco se puede ir de la casa.
  assertEquals(hasPendingBalance(sinConfirmar.saldos, sinConfirmar.carlos.personId), true);

  // Con el saldo a cero pero con algo pendiente tampoco se puede ir: lo
  // pendiente impide salir, aunque no deba nada.
  const ana = createPerson();
  const bea = createPerson();
  const libro = new Book(LIBRO, ana.personId, "d1", ana.signingPublicKey, ana.signingKey, {
    [bea.personId]: bea.signingPublicKey,
  });
  libro.append("house_created", { name: "Casa" }, 500);
  libro.append("member_added", { personId: bea.personId, role: "editor" }, 600);
  // Bea aporta 10000 al bote y nadie lo confirma.
  libro.merge([
    eventoDe(bea, 1, relojDe(libro) + 1, FEBRERO, "contribution_created", {
      contributionId: "a1",
      userId: bea.personId,
      amountCents: 10000,
    }),
  ]);
  const casa = foldHouse(libro);
  const catalogo = foldExpenses(libro, casa);
  const cargos = foldCharges(libro, casa, catalogo, AHORA, {});
  const aportaciones = foldContributions(libro, casa);
  const pagos = foldPayments(libro, casa, cargos);
  const saldos = foldBalances(casa, cargos, aportaciones, pagos, emptyRefundState());
  const linea = houseBalance(saldos, emptyReserveState()).people.find((persona) =>
    persona.userId === bea.personId
  );
  assertExists(linea);
  assertEquals(linea.balanceCents, 0);
  assertEquals(linea.pendingCents, 10000);
  assertEquals(hasPendingBalance(saldos, bea.personId), true);

  // Un pago **pendiente** que sale de la caja tampoco la baja: solo la bajan
  // los pagos **confirmados** que salen de la caja.
  const tesorera = createPerson();
  const miembro = createPerson();
  const libroDelBote = new Book(
    LIBRO,
    tesorera.personId,
    "d1",
    tesorera.signingPublicKey,
    tesorera.signingKey,
    {
      [miembro.personId]: miembro.signingPublicKey,
    },
  );
  libroDelBote.append("house_created", { name: "Casa" }, 500);
  libroDelBote.append("member_added", {
    personId: miembro.personId,
    role: "member",
  }, 600);
  libroDelBote.append("expense_created", {
    expenseId: "g1",
    category: "variable",
    name: "Internet",
    amountCents: 4000,
    frequency: "monthly",
    startPeriod: "2026-03",
  }, 1_000);
  // Ana paga el cargo de marzo con 1000 del bote y 3000 de su bolsillo: como
  // paga alguien de su bolsillo, el pago nace pendiente.
  libroDelBote.append("payment_created", {
    paymentId: "p1",
    chargeIds: ["g1:2026-03"],
    payers: [
      { userId: null, amountCents: 1000 },
      { userId: tesorera.personId, amountCents: 3000 },
    ],
    paidAt: "2026-03-10",
  }, 2_000);
  const saldosDelBote = (): BalanceState => {
    const casa = foldHouse(libroDelBote);
    const catalogo = foldExpenses(libroDelBote, casa);
    const cargos = foldCharges(libroDelBote, casa, catalogo, AHORA, {});
    const aportaciones = foldContributions(libroDelBote, casa);
    const pagos = foldPayments(libroDelBote, casa, cargos);
    return foldBalances(casa, cargos, aportaciones, pagos, emptyRefundState());
  };
  // La caja: nadie ha aportado y el pago pendiente no la baja.
  assertEquals(houseBalance(saldosDelBote(), emptyReserveState()).potCents, 0);
  // Y cuando el tesorero lo confirma, la caja baja lo que salió de ella.
  libroDelBote.append("payment_confirmed", { paymentId: "p1" }, 3_000);
  assertEquals(houseBalance(saldosDelBote(), emptyReserveState()).potCents, -1000);
});

Deno.test("el detalle de una persona reparte sus partes", () => {
  const escena = montarEscena();

  // El detalle de Ana: su línea de saldo es la misma que la de la casa.
  const ana = personBalance(escena.saldos, escena.ana.personId);
  assertExists(ana);
  assertEquals(ana.userId, escena.ana.personId);
  assertEquals(ana.isMember, true);
  assertEquals(ana.chargedCents, 22599);
  assertEquals(ana.contributedCents, 10000);
  assertEquals(ana.paidOutOfPocketCents, 2000);
  assertEquals(ana.refundedCents, 0);
  assertEquals(ana.pendingCents, 0);
  assertEquals(ana.balanceCents, 10599);

  // Sus partes: solo las de los cargos **pagados** (los de Internet no los
  // cubre ningún pago), de la más nueva a la más antigua.
  assertEquals(ana.shares.length, 5);
  assertEquals(
    ana.shares.map((parte) => parte.chargeId),
    ["suelto:2026-03", "g3:2026-03", "g3:2026-02", "g3:2026-01", "g1:2026-01"],
  );
  assertEquals(ana.shares.map((parte) => parte.period), [
    "2026-03",
    "2026-03",
    "2026-02",
    "2026-01",
    "2026-01",
  ]);
  assertEquals(ana.shares.map((parte) => parte.name), [
    "Productos de limpieza",
    "Comida de gatos",
    "Comida de gatos",
    "Comida de gatos",
    "IBI",
  ]);
  // Lo que le toca de cada cargo: la limpieza (1000), los gatos (533 cada uno)
  // y el IBI (20000, a partes iguales entre los tres).
  assertEquals(ana.shares.map((parte) => parte.amountCents), [1000, 533, 533, 533, 20000]);
  // Y lo que ha puesto (sus 10000 aportados más los 2000 de su bolsillo) se
  // reparte de la más antigua a la más nueva: tapa primero el IBI.
  assertEquals(ana.shares.map((parte) => parte.coveredCents), [0, 0, 0, 0, 12000]);
  assertEquals(ana.shares.map((parte) => parte.status), [
    "pending",
    "pending",
    "pending",
    "pending",
    "partial",
  ]);

  // Sus aportaciones: una, la de 10000, confirmada.
  assertEquals(ana.contributions.length, 1);
  const aportacion = ana.contributions[0];
  assertExists(aportacion);
  assertEquals(aportacion.id, "a2");
  assertEquals(aportacion.amountCents, 10000);
  assertEquals(aportacion.status, "confirmed");

  // Sus pagos: uno, el del saco, con **lo que puso ella** (no el total).
  assertEquals(ana.payments.length, 1);
  const pago = ana.payments[0];
  assertExists(pago);
  assertEquals(pago.paymentId, "p-saco");
  assertEquals(pago.expenseId, "g3");
  assertEquals(pago.name, "Comida de gatos");
  assertEquals(pago.paidAt, "2026-03-10");
  assertEquals(pago.amountCents, 2000);
  assertEquals(pago.status, "confirmed");

  // El detalle de Bea: sus dos partes (el IBI y la limpieza) y lo que puso ella
  // (3000 del bolsillo) tapa el IBI, que es lo más viejo.
  const bea = personBalance(escena.saldos, escena.bea.personId);
  assertExists(bea);
  assertEquals(bea.chargedCents, 21000);
  assertEquals(bea.contributedCents, 0);
  assertEquals(bea.paidOutOfPocketCents, 3000);
  assertEquals(bea.balanceCents, 18000);
  assertEquals(bea.shares.length, 2);
  assertEquals(bea.shares.map((parte) => parte.chargeId), ["suelto:2026-03", "g1:2026-01"]);
  assertEquals(bea.shares.map((parte) => parte.amountCents), [1000, 20000]);
  assertEquals(bea.shares.map((parte) => parte.coveredCents), [0, 3000]);
  assertEquals(bea.shares.map((parte) => parte.status), ["pending", "partial"]);
  // No ha aportado nada, y su pago es el de la limpieza (3000 de su bolsillo).
  assertEquals(bea.contributions.length, 0);
  assertEquals(bea.payments.length, 1);
  const pagoDeBea = bea.payments[0];
  assertExists(pagoDeBea);
  assertEquals(pagoDeBea.paymentId, "p-limpieza");
  assertEquals(pagoDeBea.expenseId, null);
  assertEquals(pagoDeBea.name, "Productos de limpieza");
  assertEquals(pagoDeBea.amountCents, 3000);
  assertEquals(pagoDeBea.status, "confirmed");

  // Quien nunca estuvo en la casa no tiene detalle.
  assertEquals(personBalance(escena.saldos, "quien-nunca-estuvo"), null);
});

Deno.test("el estado de los gastos y el resumen del mes", () => {
  const escena = montarEscena();
  const estado = expensesStatus(escena.casa, escena.cargos, escena.pagos);

  // Un grupo por gasto (y el de los cargos sueltos, el último): los tres gastos
  // del catálogo tienen cargos y la compra es un cargo suelto.
  assertEquals(estado.map((grupo) => grupo.name), [
    "Comida de gatos",
    "IBI",
    "Internet",
    "Productos de limpieza",
  ]);

  // El de los gatos: lo previsto (los tres meses de 1500) y lo real (el saco
  // de 4800), con sus tres cargos cubiertos por el mismo pago.
  const gatos = estado[0];
  assertEquals(gatos.expenseId, "g3");
  assertEquals(gatos.category, "assigned");
  assertEquals(gatos.plannedCents, 4500);
  assertEquals(gatos.paidCents, 4800);
  assertEquals(gatos.pendingChargesCents, 0);
  assertEquals(gatos.charges.length, 3);
  assertEquals(gatos.charges.map((cargo) => cargo.paymentStatus), [
    "confirmed",
    "confirmed",
    "confirmed",
  ]);
  assertEquals(gatos.charges.map((cargo) => cargo.paymentId), [
    "p-saco",
    "p-saco",
    "p-saco",
  ]);
  // De un cargo pagado sale lo **previsto** (lo real sale en `paidCents`).
  assertEquals(gatos.charges.map((cargo) => cargo.amountCents), [1500, 1500, 1500]);

  // El del IBI: lo previsto y lo real son los 60000, y no queda nada.
  const ibi = estado[1];
  assertEquals(ibi.expenseId, "g1");
  assertEquals(ibi.category, "fixed");
  assertEquals(ibi.plannedCents, 60000);
  assertEquals(ibi.paidCents, 60000);
  assertEquals(ibi.pendingChargesCents, 0);

  // El del Internet: previsto, pero no lo cubre ningún pago: queda por
  // comprar.
  const internet = estado[2];
  assertEquals(internet.expenseId, "g2");
  assertEquals(internet.category, "variable");
  assertEquals(internet.plannedCents, 12000);
  assertEquals(internet.paidCents, 0);
  assertEquals(internet.pendingChargesCents, 12000);
  assertEquals(internet.charges.length, 3);
  assertEquals(internet.charges.map((cargo) => cargo.paymentId), [null, null, null]);

  // El de la compra: no viene de ningún gasto del catálogo, así que su
  // `expenseId` es `null` y es el último grupo.
  const sueltos = estado[3];
  assertEquals(sueltos.expenseId, null);
  assertEquals(sueltos.name, "Productos de limpieza");
  assertEquals(sueltos.category, "assigned");
  assertEquals(sueltos.plannedCents, 3000);
  assertEquals(sueltos.paidCents, 3000);
  assertEquals(sueltos.pendingChargesCents, 0);

  // El filtro de mes deja solo los cargos de ese mes, pero lo pagado **no** se
  // filtra: es lo que se ha pagado de verdad por ese gasto.
  const marzo = expensesStatus(escena.casa, escena.cargos, escena.pagos, "2026-03");
  const gatosDeMarzo = marzo.find((grupo) => grupo.name === "Comida de gatos");
  assertExists(gatosDeMarzo);
  assertEquals(gatosDeMarzo.charges.length, 1);
  assertEquals(gatosDeMarzo.charges[0].period, "2026-03");
  assertEquals(gatosDeMarzo.plannedCents, 1500);
  assertEquals(gatosDeMarzo.paidCents, 4800);
  assertEquals(gatosDeMarzo.pendingChargesCents, 0);

  // Y con el filtro de enero: solo sale el cargo de enero, pero lo pagado
  // sigue siendo el saco entero (4800), que se pagó en marzo.
  const enero = expensesStatus(escena.casa, escena.cargos, escena.pagos, "2026-01");
  const gatosDeEnero = enero.find((grupo) => grupo.name === "Comida de gatos");
  assertExists(gatosDeEnero);
  assertEquals(gatosDeEnero.charges.length, 1);
  assertEquals(gatosDeEnero.charges[0].period, "2026-01");
  assertEquals(gatosDeEnero.plannedCents, 1500);
  assertEquals(gatosDeEnero.paidCents, 4800);

  // El resumen de marzo: lo cargado (el Internet de marzo, 4000, los gatos de
  // marzo, 1600, y la limpieza, 3000), lo aportado (nada: las aportaciones se
  // crearon en febrero), lo pagado (el saco y la limpieza) y lo que falta (el
  // Internet de marzo).
  const resumenDeMarzo = monthSummary(
    escena.saldos,
    escena.cargos,
    escena.aportaciones,
    escena.pagos,
    "2026-03",
    escena.casa,
    emptyRefundState(),
  );
  assertEquals(resumenDeMarzo.period, "2026-03");
  assertEquals(resumenDeMarzo.chargedCents, 8600);
  assertEquals(resumenDeMarzo.contributedCents, 0);
  assertEquals(resumenDeMarzo.paidCents, 7800);
  assertEquals(resumenDeMarzo.unpaidChargesCents, 4000);
  assertEquals(resumenDeMarzo.refundsDue, []);

  // El resumen de enero: el IBI (60000), el Internet (4000) y los gatos
  // (1600, el importe real del saco); lo pagado, el IBI desde el bote; lo que
  // falta, el Internet de enero.
  const resumenDeEnero = monthSummary(
    escena.saldos,
    escena.cargos,
    escena.aportaciones,
    escena.pagos,
    "2026-01",
    escena.casa,
    emptyRefundState(),
  );
  assertEquals(resumenDeEnero.chargedCents, 65600);
  assertEquals(resumenDeEnero.contributedCents, 0);
  assertEquals(resumenDeEnero.paidCents, 60000);
  assertEquals(resumenDeEnero.unpaidChargesCents, 4000);
  assertEquals(resumenDeEnero.refundsDue, []);

  // Y el de febrero: lo aportado son las dos aportaciones (las de 10000 cada
  // una), porque el mes que manda es el de **creación**.
  const resumenDeFebrero = monthSummary(
    escena.saldos,
    escena.cargos,
    escena.aportaciones,
    escena.pagos,
    "2026-02",
    escena.casa,
    emptyRefundState(),
  );
  assertEquals(resumenDeFebrero.contributedCents, 20000);
  // Lo cargado de febrero: el Internet (4000) y los gatos (1600).
  assertEquals(resumenDeFebrero.chargedCents, 5600);
  assertEquals(resumenDeFebrero.paidCents, 0);

  // Un pago **pendiente** también cubre: el cargo sale con `paymentStatus`
  // "pending" y no cuenta como lo que queda por comprar.
  const pendiente = montarEscena({ confirmarPagos: false });
  const estadoPendiente = expensesStatus(
    pendiente.casa,
    pendiente.cargos,
    pendiente.pagos,
  );
  const gatosPendientes = estadoPendiente.find((grupo) => grupo.name === "Comida de gatos");
  assertExists(gatosPendientes);
  assertEquals(gatosPendientes.charges.map((cargo) => cargo.paymentStatus), [
    "pending",
    "pending",
    "pending",
  ]);
  assertEquals(gatosPendientes.pendingChargesCents, 0);
  // Y lo pendiente no es dinero de la casa: no cuenta como pagado.
  assertEquals(gatosPendientes.paidCents, 0);
  const resumenPendiente = monthSummary(
    pendiente.saldos,
    pendiente.cargos,
    pendiente.aportaciones,
    pendiente.pagos,
    "2026-03",
    pendiente.casa,
    emptyRefundState(),
  );
  // Lo que falta es solo el Internet de marzo: los gatos y la limpieza están
  // comprados, aunque el tesorero todavía no los haya confirmado.
  assertEquals(resumenPendiente.unpaidChargesCents, 4000);
  assertEquals(resumenPendiente.paidCents, 0);
});

Deno.test("quien sale de la casa conserva su saldo", () => {
  const escena = montarEscena();

  // Carlos sale de la casa: el estado de la casa ya no lo tiene, pero su
  // dinero sigue en la cuenta de la casa (sus partes, su aportación y lo que
  // puso del bolsillo).
  const sinCarlos: HouseState = {
    ...escena.casa,
    members: { ...escena.casa.members },
  };
  delete sinCarlos.members[escena.carlos.personId];

  const saldos = foldBalances(
    sinCarlos,
    escena.cargos,
    escena.aportaciones,
    escena.pagos,
    emptyRefundState(),
  );
  const saldo = houseBalance(saldos, emptyReserveState());

  // Sale en la lista, pero ya no es miembro de la casa.
  const linea = saldo.people.find((persona) => persona.userId === escena.carlos.personId);
  assertExists(linea);
  assertEquals(linea.isMember, false);
  // Y su saldo es el mismo de antes: su dinero sigue en la cuenta de la casa.
  assertEquals(linea.chargedCents, 24201);
  assertEquals(linea.contributedCents, 10000);
  assertEquals(linea.paidOutOfPocketCents, 2800);
  assertEquals(linea.balanceCents, 11401);
  // Con saldo no se puede ir de la casa (regla 10).
  assertEquals(hasPendingBalance(saldos, escena.carlos.personId), true);

  // Y un miembro de ahora que no tiene nada en la casa también sale (con todo
  // a cero): que no deba nada no lo saca de la lista.
  const dani = createPerson();
  const conDani: HouseState = {
    ...escena.casa,
    members: {
      ...escena.casa.members,
      [dani.personId]: {
        personId: dani.personId,
        role: "member",
        name: "Dani",
        signingPublicKey: null,
        encryptionPublicKey: null,
        joinedAt: 0,
        isTreasurer: false,
        participates: true,
        // El modo de excedente (L5.8): el de por defecto.
        surplus: "carry",
        pendingDemotion: null,
        // Nadie ha dicho sus ingresos todavía.
        incomeSealed: null,
      },
    },
  };
  const saldosConDani = foldBalances(
    conDani,
    escena.cargos,
    escena.aportaciones,
    escena.pagos,
    emptyRefundState(),
  );
  const deDani = houseBalance(saldosConDani, emptyReserveState()).people.find((persona) =>
    persona.userId === dani.personId
  );
  assertExists(deDani);
  assertEquals(deDani.isMember, true);
  assertEquals(deDani.chargedCents, 0);
  assertEquals(deDani.balanceCents, 0);
  assertEquals(hasPendingBalance(saldosConDani, dani.personId), false);
});

Deno.test("los pagos del mismo dia se ordenan por cuando se crearon", () => {
  const ana = createPerson();
  const bea = createPerson();
  const libro = new Book(LIBRO, ana.personId, "d1", ana.signingPublicKey, ana.signingKey, {
    [bea.personId]: bea.signingPublicKey,
  });
  libro.append("house_created", { name: "Casa" }, 500);
  libro.append("member_added", { personId: bea.personId, role: "editor" }, 600);
  // Bea es tesorera también: lo de Ana lo tiene que decidir otro (regla 13).
  libro.append("member_treasurer_changed", { personId: bea.personId, isTreasurer: true }, 700);
  libro.append("expense_created", {
    expenseId: "g1",
    category: "variable",
    name: "Internet",
    amountCents: 4000,
    frequency: "monthly",
    startPeriod: "2026-03",
  }, 800);
  libro.append("expense_created", {
    expenseId: "g2",
    category: "fixed",
    name: "Luz",
    amountCents: 2000,
    frequency: "monthly",
    startPeriod: "2026-03",
  }, 900);

  // Ana paga los dos cargos el **mismo día**. El primero se registra antes,
  // pero su id es mayor: el orden no puede salir solo por el id.
  const manana = new Date("2026-03-10T09:00:00Z").getTime();
  const tarde = new Date("2026-03-10T18:00:00Z").getTime();
  libro.append("payment_created", {
    paymentId: "p2",
    chargeIds: ["g1:2026-03"],
    payers: [{ userId: ana.personId, amountCents: 4000 }],
    paidAt: "2026-03-10",
  }, manana);
  libro.append("payment_created", {
    paymentId: "p1",
    chargeIds: ["g2:2026-03"],
    payers: [{ userId: ana.personId, amountCents: 2000 }],
    paidAt: "2026-03-10",
  }, tarde);
  // Bea (la otra tesorera) confirma los dos pagos.
  for (const [numero, paymentId] of [[1, "p2"], [2, "p1"]] as const) {
    libro.merge([
      eventoDe(
        bea,
        numero,
        relojDe(libro) + 1,
        tarde + numero * 1_000,
        "payment_confirmed",
        { paymentId },
      ),
    ]);
  }

  const casa = foldHouse(libro);
  const catalogo = foldExpenses(libro, casa);
  const cargos = foldCharges(libro, casa, catalogo, AHORA, {});
  const aportaciones = foldContributions(libro, casa);
  const pagos = foldPayments(libro, casa, cargos);
  const saldos = foldBalances(casa, cargos, aportaciones, pagos, emptyRefundState());

  // Los dos pagos son del mismo día: los ordena cuándo se crearon (el más
  // reciente primero), no por su id.
  const detalle = personBalance(saldos, ana.personId);
  assertExists(detalle);
  assertEquals(detalle.payments.length, 2);
  assertEquals(detalle.payments.map((pago) => pago.paymentId), ["p1", "p2"]);
  assertEquals(detalle.payments.map((pago) => pago.paidAt), ["2026-03-10", "2026-03-10"]);
  // Y lo que puso ella en cada uno.
  assertEquals(detalle.payments.map((pago) => pago.amountCents), [2000, 4000]);
});

Deno.test("el estado de los gastos y el saldo no se contradicen", () => {
  // Un pago de alguien que **no está** en la casa: el reductor de los pagos lo
  // rechaza (`payer_not_member`), así que no cuenta como pago.
  const ana = createPerson();
  const bea = createPerson();
  const libro = new Book(LIBRO, ana.personId, "d1", ana.signingPublicKey, ana.signingKey, {
    [bea.personId]: bea.signingPublicKey,
  });
  libro.append("house_created", { name: "Casa" }, 500);
  libro.append("member_added", { personId: bea.personId, role: "member" }, 600);
  libro.append("expense_created", {
    expenseId: "g1",
    category: "variable",
    name: "Internet",
    amountCents: 4000,
    frequency: "monthly",
    startPeriod: "2026-03",
  }, 700);
  libro.append("payment_created", {
    paymentId: "p1",
    chargeIds: ["g1:2026-03"],
    payers: [{ userId: "alguien-que-no-esta", amountCents: 4000 }],
    paidAt: "2026-03-10",
  }, 800);

  const casa = foldHouse(libro);
  const catalogo = foldExpenses(libro, casa);
  const cargos = foldCharges(libro, casa, catalogo, AHORA, {});
  const aportaciones = foldContributions(libro, casa);
  const pagos = foldPayments(libro, casa, cargos);
  const saldos = foldBalances(casa, cargos, aportaciones, pagos, emptyRefundState());

  // El pago no vale: el reductor de los pagos lo rechaza y lo apunta.
  assertEquals(pagos.payments["p1"], undefined);
  assertEquals(libro.rejected.some((rechazado) => rechazado.code === "payer_not_member"), true);

  // El cargo sabe qué pago lo cubre: el estado de los gastos lo enseña igual
  // que el saldo (los dos salen del propio cargo).
  const cargo = cargos.charges["g1:2026-03"];
  assertExists(cargo);
  assertEquals(cargo.status, "paid");
  assertEquals(cargo.paymentId, "p1");

  const estado = expensesStatus(casa, cargos, pagos);
  assertEquals(estado.length, 1);
  const grupo = estado[0];
  assertExists(grupo);
  assertEquals(grupo.charges.length, 1);
  assertEquals(grupo.charges[0].paymentId, "p1");
  assertEquals(grupo.charges[0].paymentStatus, "pending");
  // El cargo está cubierto (por un pago que aún no se ha confirmado): no queda
  // por comprar.
  assertEquals(grupo.pendingChargesCents, 0);
  // Y lo pagado de verdad es cero: el pago no vale.
  assertEquals(grupo.paidCents, 0);

  // El saldo dice lo mismo: el cargo cuenta como comprado y lo que le toca se
  // lo han cargado (la mitad del cargo, que son 2000).
  const linea = houseBalance(saldos, emptyReserveState()).people.find((persona) =>
    persona.userId === bea.personId
  );
  assertExists(linea);
  assertEquals(linea.chargedCents, 2000);
  assertEquals(linea.balanceCents, 2000);

  // Y el resumen del mes tampoco lo da por pendiente.
  const resumen = monthSummary(
    saldos,
    cargos,
    aportaciones,
    pagos,
    "2026-03",
    casa,
    emptyRefundState(),
  );
  assertEquals(resumen.chargedCents, 4000);
  assertEquals(resumen.unpaidChargesCents, 0);
});

Deno.test("con dos pagos para el mismo cargo manda el cargo", () => {
  const ana = createPerson();
  const bea = createPerson();
  const libro = new Book(LIBRO, ana.personId, "d1", ana.signingPublicKey, ana.signingKey, {
    [bea.personId]: bea.signingPublicKey,
  });
  libro.append("house_created", { name: "Casa" }, 500);
  libro.append("member_added", { personId: bea.personId, role: "member" }, 600);
  libro.append("expense_created", {
    expenseId: "g1",
    category: "variable",
    name: "Internet",
    amountCents: 4000,
    frequency: "monthly",
    startPeriod: "2026-03",
  }, 700);
  // Dos pagos para el mismo cargo: el segundo es el más reciente.
  libro.append("payment_created", {
    paymentId: "p1",
    chargeIds: ["g1:2026-03"],
    payers: [{ userId: ana.personId, amountCents: 4000 }],
    paidAt: "2026-03-10",
  }, 800);
  libro.append("payment_created", {
    paymentId: "p2",
    chargeIds: ["g1:2026-03"],
    payers: [{ userId: ana.personId, amountCents: 3000 }],
    paidAt: "2026-03-11",
  }, 900);

  const casa = foldHouse(libro);
  const catalogo = foldExpenses(libro, casa);
  const cargos = foldCharges(libro, casa, catalogo, AHORA, {});
  const aportaciones = foldContributions(libro, casa);
  const pagos = foldPayments(libro, casa, cargos);
  const saldos = foldBalances(casa, cargos, aportaciones, pagos, emptyRefundState());

  // El segundo pago no vale (el cargo ya lo cubría otro pago), así que el
  // reductor de los pagos lo rechaza y solo se queda el primero.
  assertEquals(pagos.payments["p2"], undefined);
  assertEquals(pagos.payments["p1"]?.paymentId, "p1");
  assertEquals(libro.rejected.some((rechazado) => rechazado.code === "charge_already_paid"), true);

  // El cargo apunta al pago que lo cubre (el más reciente) y el estado de los
  // gastos enseña ese mismo, no el otro.
  const cargo = cargos.charges["g1:2026-03"];
  assertExists(cargo);
  assertEquals(cargo.paymentId, "p2");
  const estado = expensesStatus(casa, cargos, pagos);
  assertEquals(estado.length, 1);
  const grupo = estado[0];
  assertExists(grupo);
  assertEquals(grupo.charges[0].paymentId, "p2");
  assertEquals(grupo.pendingChargesCents, 0);

  // Y el saldo carga el importe del pago que cubre el cargo (3000, la mitad
  // para cada uno).
  const linea = houseBalance(saldos, emptyReserveState()).people.find((persona) =>
    persona.userId === bea.personId
  );
  assertExists(linea);
  assertEquals(linea.chargedCents, 1500);
  assertEquals(linea.balanceCents, 1500);
});

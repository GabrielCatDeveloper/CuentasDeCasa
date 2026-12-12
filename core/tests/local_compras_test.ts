// Las compras de la casa en local: el cargo suelto y el pago que lo cubren,
// con las reglas del servidor de Deno comprobadas al plegar.
// Estos tests son **sin servidor** y **sin red**: solo el libro en memoria.
import { assertEquals, assertExists } from "@std/assert";
import {
  Book,
  createPerson,
  foldCharges,
  foldExpenses,
  foldHouse,
  foldPayments,
  foldPurchases,
  looseChargeWeights,
  purchaseOut,
  signEvent,
} from "../mod.ts";
import type {
  ChargeState,
  Event,
  HouseState,
  PaymentState,
  Person,
  PurchaseState,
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
 * La casa de Ana (admin y tesorera), Bea (editor) y Carlos (member): el libro.
 *
 * Bea es **editor** (no `member`): el cargo suelto de una compra lo crean los
 * `editor` y los `admin` (la misma regla que L4.2, como en el servidor).
 */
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
  libro.append("member_added", { personId: bea.personId, role: "editor", name: "Bea" }, 600);
  libro.append("member_added", { personId: carlos.personId, role: "member", name: "Carlos" }, 700);
  return { ana, bea, carlos, libro };
}

/**
 * La casa de Ana (admin y tesorera) y Bea (editor) con el cargo suelto de la
 * compra ya escrito: 3000, asignado, repartido entre las dos.
 */
function casaConCompra(): { ana: Person; bea: Person; libro: Book } {
  const ana = createPerson();
  const bea = createPerson();
  const libro = new Book(LIBRO, ana.personId, "d1", ana.signingPublicKey, ana.signingKey, {
    [bea.personId]: bea.signingPublicKey,
  });
  libro.append("house_created", { name: "Casa" }, 500);
  libro.append("member_added", { personId: bea.personId, role: "editor", name: "Bea" }, 600);
  libro.merge([
    eventoDe(bea, 1, 4, 1_000, "charge_created", {
      chargeId: "suelto:2026-03",
      name: "Productos de limpieza",
      category: "assigned",
      amountCents: 3000,
      period: "2026-03",
      allocations: [
        { personId: ana.personId, weight: 1 },
        { personId: bea.personId, weight: 1 },
      ],
    }),
  ]);
  return { ana, bea, libro };
}

/**
 * Los cuatro estados del libro: la casa, los cargos, los pagos y las compras.
 *
 * Se pliegan en este orden (el último es el de las compras, así que al final
 * `libro.rejected` tiene los rechazos de las compras).
 */
function estados(libro: Book): {
  casa: HouseState;
  cargos: ChargeState;
  pagos: PaymentState;
  compras: PurchaseState;
} {
  const casa = foldHouse(libro);
  const catalogo = foldExpenses(libro, casa);
  const cargos = foldCharges(libro, casa, catalogo, AHORA, {});
  const pagos = foldPayments(libro, casa, cargos);
  return { casa, cargos, pagos, compras: foldPurchases(libro, casa, cargos, pagos) };
}

/** El `code` con el que el libro ha rechazado un evento. */
function codeDe(libro: Book, evento: Event): string | undefined {
  return libro.rejected.find((rechazo) => rechazo.event.id === evento.id)?.code;
}

Deno.test("la compra crea el cargo y el pago", () => {
  const { ana, bea, carlos, libro } = casaConGente();
  // Bea crea el cargo suelto de la compra: los productos de limpieza,
  // repartidos a partes iguales entre los tres.
  const cargo = eventoDe(bea, 1, 4, 1_000, "charge_created", {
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
  });
  // Y el pago que lo cubre: lo pone entero Bea.
  const pago = eventoDe(bea, 2, 5, 2_000, "payment_created", {
    paymentId: "p1",
    isPurchase: true,
    paidAt: "2026-03-15",
    payers: [{ userId: bea.personId, amountCents: 3000 }],
    chargeIds: ["suelto:2026-03"],
  });
  libro.merge([cargo, pago]);

  const est = estados(libro);
  // Los dos eventos cuentan.
  assertEquals(codeDe(libro, cargo), undefined);
  assertEquals(codeDe(libro, pago), undefined);

  // La compra: la de "p1".
  assertEquals(Object.keys(est.compras.purchases), ["p1"]);
  const compra = est.compras.purchases["p1"];
  assertExists(compra);

  // Lo que ve quien pregunta.
  const vista = purchaseOut(compra, est.casa, est.cargos);
  // Su cargo: el suelto de marzo.
  assertEquals(vista.charge.id, "suelto:2026-03");
  assertEquals(vista.charge.expenseId, null);
  assertEquals(vista.charge.period, "2026-03");
  assertEquals(vista.charge.name, "Productos de limpieza");
  assertEquals(vista.charge.category, "assigned");
  assertEquals(vista.charge.amountCents, 3000);
  // Sus partes: los tres de la casa, a partes iguales (3000 entre tres).
  assertEquals(vista.charge.shares.length, 3);
  for (const parte of vista.charge.shares) {
    assertEquals(parte.weight, 1);
    assertEquals(parte.amountCents, 1000);
  }
  assertEquals(
    vista.charge.shares.map((parte) => parte.userId).sort(),
    [ana.personId, bea.personId, carlos.personId].sort(),
  );
  // Y las partes suman exactamente el importe del cargo.
  assertEquals(vista.charge.shares.reduce((total, parte) => total + parte.amountCents, 0), 3000);
  // Y el cargo ya está cubierto por el pago (esto lo calcula L4.2).
  assertEquals(vista.charge.paymentId, "p1");
  assertEquals(vista.charge.paymentStatus, "pending");
  // Y su pago (esto lo calcula L4.4).
  assertEquals(vista.payment.isPurchase, true);
  assertEquals(vista.payment.status, "pending");
  assertEquals(vista.payment.amountCents, 3000);
  assertEquals(vista.payment.plannedCents, 3000);
  assertEquals(vista.payment.differenceCents, 0);

  // Y un cargo suelto cuyo id no es el de su mes: el evento no cuenta (el id
  // del cargo suelto es `suelto:<YYYY-MM>`, como el de `looseChargeIdOf`).
  const otroId = casaConGente();
  const conOtroId = eventoDe(otroId.bea, 1, 4, 1_000, "charge_created", {
    chargeId: "gasto-x:2026-03",
    name: "Productos de limpieza",
    category: "assigned",
    amountCents: 3000,
    period: "2026-03",
    allocations: [{ personId: otroId.ana.personId, weight: 1 }],
  });
  otroId.libro.merge([conOtroId]);
  const estadoOtroId = estados(otroId.libro);
  assertEquals(Object.keys(estadoOtroId.compras.purchases), []);
  assertEquals(codeDe(otroId.libro, conOtroId), "purchase_not_found");
});

Deno.test("la compra se reparte como su categoria", () => {
  const { ana, bea, carlos, libro } = casaConGente();
  // Una compra fija de 9000 (sin reparto: el de la casa) y otra variable de
  // 9000, en meses distintos (el cargo suelto tiene un id por mes).
  libro.merge([
    eventoDe(bea, 1, 4, 1_000, "charge_created", {
      chargeId: "suelto:2026-03",
      name: "Cerradura",
      category: "fixed",
      amountCents: 9000,
      period: "2026-03",
    }),
    eventoDe(bea, 2, 5, 1_100, "payment_created", {
      paymentId: "p1",
      isPurchase: true,
      paidAt: "2026-03-15",
      payers: [{ userId: bea.personId, amountCents: 9000 }],
      chargeIds: ["suelto:2026-03"],
    }),
    eventoDe(bea, 3, 6, 2_000, "charge_created", {
      chargeId: "suelto:2026-02",
      name: "Filtro",
      category: "variable",
      amountCents: 9000,
      period: "2026-02",
    }),
    eventoDe(bea, 4, 7, 2_100, "payment_created", {
      paymentId: "p2",
      isPurchase: true,
      paidAt: "2026-02-15",
      payers: [{ userId: bea.personId, amountCents: 9000 }],
      chargeIds: ["suelto:2026-02"],
    }),
  ]);

  const est = estados(libro);
  assertEquals(Object.keys(est.compras.purchases).sort(), ["p1", "p2"]);

  // La compra fija: sus partes son los tres de la casa a partes iguales (el
  // modo por defecto de la casa es "shares").
  const fija = purchaseOut(est.compras.purchases["p1"], est.casa, est.cargos);
  assertEquals(fija.charge.category, "fixed");
  assertEquals(fija.charge.shares.length, 3);
  for (const parte of fija.charge.shares) assertEquals(parte.amountCents, 3000);
  assertEquals(fija.charge.shares.reduce((total, parte) => total + parte.amountCents, 0), 9000);

  // Y la variable: también a partes iguales (en local no hay ingresos, así que
  // el modo "income" caería a partes iguales).
  const variable = purchaseOut(est.compras.purchases["p2"], est.casa, est.cargos);
  assertEquals(variable.charge.category, "variable");
  assertEquals(variable.charge.shares.length, 3);
  for (const parte of variable.charge.shares) assertEquals(parte.amountCents, 3000);
  assertEquals(variable.charge.shares.reduce((total, parte) => total + parte.amountCents, 0), 9000);

  // Los pesos de un cargo asignado: los de su reparto, ordenados por persona.
  const pesos = looseChargeWeights(est.casa, "assigned", [
    { userId: ana.personId, weight: 1 },
    { userId: bea.personId, weight: 1 },
    { userId: carlos.personId, weight: 1 },
  ]);
  assertExists(pesos);
  assertEquals(pesos.length, 3);
  assertEquals(pesos.map((peso) => peso.weight), [1, 1, 1]);
  assertEquals(pesos.map((peso) => peso.key), [...pesos.map((peso) => peso.key)].sort());

  // Los pesos repetidos de la misma persona se suman.
  const repetido = looseChargeWeights(est.casa, "assigned", [
    { userId: ana.personId, weight: 1 },
    { userId: ana.personId, weight: 2 },
  ]);
  assertExists(repetido);
  assertEquals(repetido.length, 1);
  assertEquals(repetido[0].key, ana.personId);
  assertEquals(repetido[0].weight, 3);

  // Y alguien que no es de la casa: no hay reparto.
  const fuera = createPerson();
  assertEquals(
    looseChargeWeights(est.casa, "assigned", [{ userId: fuera.personId, weight: 1 }]),
    null,
  );
  // Y con alguien de la casa y alguien de fuera tampoco: con uno de fuera, el
  // cargo entero no se reparte.
  assertEquals(
    looseChargeWeights(est.casa, "assigned", [
      { userId: ana.personId, weight: 1 },
      { userId: fuera.personId, weight: 1 },
    ]),
    null,
  );

  // Un cargo asignado sin reparto: el evento no cuenta (solo los `assigned`
  // lo llevan, y lo necesitan).
  const sinReparto = casaConGente();
  const sinRepartoEvento = eventoDe(sinReparto.bea, 1, 4, 1_000, "charge_created", {
    chargeId: "suelto:2026-03",
    name: "Productos de limpieza",
    category: "assigned",
    amountCents: 3000,
    period: "2026-03",
  });
  sinReparto.libro.merge([sinRepartoEvento]);
  const sinRepartoEstado = estados(sinReparto.libro);
  assertEquals(Object.keys(sinRepartoEstado.compras.purchases), []);
  assertEquals(codeDe(sinReparto.libro, sinRepartoEvento), "validation");

  // Y un cargo que no es asignado con reparto: tampoco cuenta.
  const conReparto = casaConGente();
  const conRepartoEvento = eventoDe(conReparto.bea, 1, 4, 1_000, "charge_created", {
    chargeId: "suelto:2026-03",
    name: "Productos de limpieza",
    category: "fixed",
    amountCents: 3000,
    period: "2026-03",
    allocations: [{ personId: conReparto.ana.personId, weight: 1 }],
  });
  conReparto.libro.merge([conRepartoEvento]);
  const conRepartoEstado = estados(conReparto.libro);
  assertEquals(Object.keys(conRepartoEstado.compras.purchases), []);
  assertEquals(codeDe(conReparto.libro, conRepartoEvento), "validation");

  // Y en el reparto alguien que no es de la casa: el evento no cuenta (el
  // reparto es solo de la casa).
  const deFuera = createPerson();
  const conFuera = casaConGente();
  const conFueraEvento = eventoDe(conFuera.bea, 1, 4, 1_000, "charge_created", {
    chargeId: "suelto:2026-03",
    name: "Productos de limpieza",
    category: "assigned",
    amountCents: 3000,
    period: "2026-03",
    allocations: [
      { personId: conFuera.ana.personId, weight: 1 },
      { personId: deFuera.personId, weight: 1 },
    ],
  });
  conFuera.libro.merge([conFueraEvento]);
  const conFueraEstado = estados(conFuera.libro);
  assertEquals(Object.keys(conFueraEstado.compras.purchases), []);
  assertEquals(codeDe(conFuera.libro, conFueraEvento), "allocation_not_member");
});

Deno.test("los pagadores de la compra suman el importe", () => {
  // La compra cuesta 3000: con 2000 el pago no cuenta.
  const corto = casaConCompra();
  const pagoCorto = eventoDe(corto.bea, 2, 5, 2_000, "payment_created", {
    paymentId: "p1",
    isPurchase: true,
    paidAt: "2026-03-15",
    payers: [{ userId: corto.bea.personId, amountCents: 2000 }],
    chargeIds: ["suelto:2026-03"],
  });
  corto.libro.merge([pagoCorto]);
  const estCorto = estados(corto.libro);
  assertEquals(Object.keys(estCorto.compras.purchases), []);
  assertEquals(codeDe(corto.libro, pagoCorto), "validation");

  // Con 3000 el pago cuenta.
  const justo = casaConCompra();
  const pagoJusto = eventoDe(justo.bea, 2, 5, 2_000, "payment_created", {
    paymentId: "p1",
    isPurchase: true,
    paidAt: "2026-03-15",
    payers: [{ userId: justo.bea.personId, amountCents: 3000 }],
    chargeIds: ["suelto:2026-03"],
  });
  justo.libro.merge([pagoJusto]);
  const estJusto = estados(justo.libro);
  assertEquals(codeDe(justo.libro, pagoJusto), undefined);
  assertEquals(Object.keys(estJusto.compras.purchases), ["p1"]);
  const compra = estJusto.compras.purchases["p1"];
  assertExists(compra);
  assertEquals(compra.payment.payers, [{
    userId: justo.bea.personId,
    amountCents: 3000,
    paidBy: null,
  }]);
  assertEquals(compra.payment.chargeIds, ["suelto:2026-03"]);

  // Un pagador repetido: el evento no cuenta.
  const repetido = casaConCompra();
  const pagoRepetido = eventoDe(repetido.bea, 2, 5, 2_000, "payment_created", {
    paymentId: "p1",
    isPurchase: true,
    paidAt: "2026-03-15",
    payers: [
      { userId: repetido.bea.personId, amountCents: 1000 },
      { userId: repetido.bea.personId, amountCents: 2000 },
    ],
    chargeIds: ["suelto:2026-03"],
  });
  repetido.libro.merge([pagoRepetido]);
  const estRepetido = estados(repetido.libro);
  assertEquals(Object.keys(estRepetido.compras.purchases), []);
  assertEquals(codeDe(repetido.libro, pagoRepetido), "payer_not_member");

  // Y un pagador que no es de la casa: tampoco cuenta.
  const fuera = createPerson();
  const deFuera = casaConCompra();
  const pagoDeFuera = eventoDe(deFuera.bea, 2, 5, 2_000, "payment_created", {
    paymentId: "p1",
    isPurchase: true,
    paidAt: "2026-03-15",
    payers: [{ userId: fuera.personId, amountCents: 3000 }],
    chargeIds: ["suelto:2026-03"],
  });
  deFuera.libro.merge([pagoDeFuera]);
  const estDeFuera = estados(deFuera.libro);
  assertEquals(Object.keys(estDeFuera.compras.purchases), []);
  assertEquals(codeDe(deFuera.libro, pagoDeFuera), "payer_not_member");

  // Y un pago que no cubre el cargo de la compra: el evento no cuenta.
  const otroCargo = casaConCompra();
  const pagoOtro = eventoDe(otroCargo.bea, 2, 5, 2_000, "payment_created", {
    paymentId: "p1",
    isPurchase: true,
    paidAt: "2026-03-15",
    payers: [{ userId: otroCargo.bea.personId, amountCents: 3000 }],
    chargeIds: ["suelto:2026-02"],
  });
  otroCargo.libro.merge([pagoOtro]);
  const estOtro = estados(otroCargo.libro);
  assertEquals(Object.keys(estOtro.compras.purchases), []);
  assertEquals(codeDe(otroCargo.libro, pagoOtro), "purchase_mismatch");
});

Deno.test("el bote solo paga el tesorero", () => {
  // Bea (que no es tesorera) paga desde el bote: el evento no cuenta.
  const deBea = casaConCompra();
  const pagoDeBea = eventoDe(deBea.bea, 2, 5, 2_000, "payment_created", {
    paymentId: "p1",
    isPurchase: true,
    paidAt: "2026-03-15",
    payers: [{ userId: null, amountCents: 3000 }],
    chargeIds: ["suelto:2026-03"],
  });
  deBea.libro.merge([pagoDeBea]);
  const estDeBea = estados(deBea.libro);
  assertEquals(Object.keys(estDeBea.compras.purchases), []);
  assertEquals(codeDe(deBea.libro, pagoDeBea), "pot_needs_treasurer");

  // Ana (la tesorera) sí puede: el pago nace confirmado (quien lo registra lo
  // da por bueno). El estado del pago es el de los pagos (L4.4), que es el que
  // sabe si el tesorero lo confirmó o lo rechazó después.
  const deAna = casaConCompra();
  const pagoDeAna = eventoDe(deAna.ana, 3, 5, 2_000, "payment_created", {
    paymentId: "p1",
    isPurchase: true,
    paidAt: "2026-03-15",
    payers: [{ userId: null, amountCents: 3000 }],
    chargeIds: ["suelto:2026-03"],
  });
  deAna.libro.merge([pagoDeAna]);
  const estDeAna = estados(deAna.libro);
  assertEquals(codeDe(deAna.libro, pagoDeAna), undefined);
  assertEquals(Object.keys(estDeAna.compras.purchases), ["p1"]);
  const compra = estDeAna.compras.purchases["p1"];
  assertExists(compra);
  assertEquals(compra.payment.status, "confirmed");
  assertEquals(compra.payment.decidedById, deAna.ana.personId);

  // Y lo que ve quien pregunta.
  const vista = purchaseOut(compra, estDeAna.casa, estDeAna.cargos);
  assertEquals(vista.payment.status, "confirmed");
  assertEquals(vista.payment.amountCents, 3000);
  assertEquals(vista.charge.paymentStatus, "confirmed");
});

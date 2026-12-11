// Los cargos de la casa en local: se calculan al plegar (uno por mes que
// toca), su id es determinista y lo que los pagos les hacen.
// Estos tests son **sin servidor** y **sin red**: solo el libro en memoria.
import { assertEquals, assertExists } from "@std/assert";
import {
  Book,
  canEmitCharge,
  chargeIdOf,
  chargeOut,
  createPerson,
  effectivePeriod,
  foldCharges,
  foldExpenses,
  foldHouse,
  looseChargeIdOf,
  signEvent,
} from "../mod.ts";
import type { Event, HouseCharge, Person } from "../mod.ts";

/** El nombre del libro de la casa de estos tests. */
const LIBRO = "house:h1";

/**
 * El `now` de estos tests: el 15 de marzo de 2026 (en Madrid es ese día).
 *
 * Es un número fijo: el módulo **no** mira el reloj.
 */
const AHORA = new Date("2026-03-15T12:00:00Z").getTime();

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

/** La casa de Ana (admin), Bea (editor) y Carlos (member): el libro y su estado. */
function casaConGente(): {
  ana: Person;
  bea: Person;
  carlos: Person;
  libro: Book;
  estado: ReturnType<typeof foldHouse>;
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
  return { ana, bea, carlos, libro, estado: foldHouse(libro) };
}

/** La casa de Ana (admin) y Carlos (member): el libro y su estado. */
function casaDeDos(): {
  ana: Person;
  carlos: Person;
  libro: Book;
  estado: ReturnType<typeof foldHouse>;
} {
  const ana = createPerson();
  const carlos = createPerson();
  const libro = new Book(LIBRO, ana.personId, "d1", ana.signingPublicKey, ana.signingKey, {
    [carlos.personId]: carlos.signingPublicKey,
  });
  libro.append("house_created", { name: "Casa" }, 500);
  libro.append("member_added", { personId: carlos.personId, role: "member", name: "Carlos" }, 600);
  return { ana, carlos, libro, estado: foldHouse(libro) };
}

/** La casa de Ana (admin) sola: el libro y su estado. */
function casaDeAna(): { ana: Person; libro: Book; estado: ReturnType<typeof foldHouse> } {
  const ana = createPerson();
  const libro = new Book(LIBRO, ana.personId, "d1", ana.signingPublicKey, ana.signingKey);
  libro.append("house_created", { name: "Casa" }, 500);
  return { ana, libro, estado: foldHouse(libro) };
}

Deno.test("los cargos se calculan al plegar", () => {
  const { ana, bea, carlos, libro, estado } = casaConGente();
  // Bea crea un gasto fijo (la Luz) y otro asignado (la Comida).
  libro.merge([
    eventoDe(bea, 1, 4, 1_000, "expense_created", {
      expenseId: "g1",
      category: "fixed",
      name: "Luz",
      amountCents: 9000,
      frequency: "monthly",
      startPeriod: "2026-01",
    }),
    eventoDe(bea, 2, 5, 2_000, "expense_created", {
      expenseId: "g2",
      category: "assigned",
      name: "Comida",
      amountCents: 1500,
      frequency: "monthly",
      startPeriod: "2026-02",
      allocations: [
        { personId: ana.personId, weight: 1 },
        { personId: carlos.personId, weight: 2 },
      ],
    }),
  ]);

  const catalogo = foldExpenses(libro, estado);
  const cargos = foldCharges(libro, estado, catalogo, AHORA, {});

  // La Luz toca todos los meses desde enero: tres cargos.
  const deLuz = Object.values(cargos.charges).filter((cargo) => cargo.expenseId === "g1");
  assertEquals(deLuz.map((cargo) => cargo.period), ["2026-01", "2026-02", "2026-03"]);
  // Y la Comida, desde febrero: dos.
  const deComida = Object.values(cargos.charges).filter((cargo) => cargo.expenseId === "g2");
  assertEquals(deComida.map((cargo) => cargo.period), ["2026-02", "2026-03"]);

  // El cargo de la Luz de enero: lo previsto, sin pagar y sin aplazar.
  const enero = cargos.charges["g1:2026-01"];
  assertExists(enero);
  assertEquals(enero.amountCents, 9000);
  assertEquals(enero.status, "planned");
  assertEquals(enero.plannedAmountCents, null);
  assertEquals(enero.postponedTo, null);
  assertEquals(enero.paymentId, null);
  assertEquals(enero.paymentStatus, null);
  assertEquals(enero.expenseId, "g1");
  assertEquals(enero.name, "Luz");
  // El cargo nació cuando se creó el gasto.
  assertEquals(enero.createdAt, 1_000);

  // Sus partes: los tres de la casa, a partes iguales (en local no hay
  // ingresos, así que el reparto por ingresos cae a partes iguales).
  assertEquals(enero.shares.length, 3);
  assertEquals(
    enero.shares.map((parte) => parte.personId).sort(),
    [ana.personId, bea.personId, carlos.personId].sort(),
  );
  for (const parte of enero.shares) {
    assertEquals(parte.weight, 1);
    assertEquals(parte.amountCents, 3000);
  }
  // Y las partes suman exactamente el importe del cargo.
  assertEquals(enero.shares.reduce((total, parte) => total + parte.amountCents, 0), 9000);

  // El cargo de la Comida de febrero: solo lo pagan Ana y Carlos, con los
  // pesos del gasto (1 y 2).
  const febrero = cargos.charges["g2:2026-02"];
  assertExists(febrero);
  assertEquals(febrero.amountCents, 1500);
  assertEquals(febrero.shares.length, 2);
  const parteDeAna = febrero.shares.find((parte) => parte.personId === ana.personId);
  assertExists(parteDeAna);
  assertEquals(parteDeAna.weight, 1);
  assertEquals(parteDeAna.amountCents, 500);
  const parteDeCarlos = febrero.shares.find((parte) => parte.personId === carlos.personId);
  assertExists(parteDeCarlos);
  assertEquals(parteDeCarlos.weight, 2);
  assertEquals(parteDeCarlos.amountCents, 1000);
  // Bea no paga el gasto asignado.
  assertEquals(febrero.shares.some((parte) => parte.personId === bea.personId), false);
  assertEquals(febrero.shares.reduce((total, parte) => total + parte.amountCents, 0), 1500);

  // Y el cargo tal y como lo ve quien pregunta.
  const fuera = chargeOut(enero, estado);
  assertEquals(fuera.id, "g1:2026-01");
  assertEquals(fuera.name, "Luz");
  assertEquals(fuera.amountCents, 9000);
  assertEquals(fuera.shares.length, 3);
  // En local no hay nombre de usuario: el de cada persona es la cadena vacía.
  assertEquals(fuera.shares.map((parte) => parte.username), ["", "", ""]);
  // Y las partes salen ordenadas por persona (el mismo orden en todos los
  // dispositivos).
  assertEquals(fuera.shares.map((parte) => parte.userId), [
    ...fuera.shares.map((parte) => parte.userId).sort(),
  ]);
  assertEquals(fuera.pendingNameCorrection, null);
  assertEquals(fuera.status, "planned");
  assertEquals(fuera.createdAt, new Date(1_000).toISOString());
});

Deno.test("el id del cargo es el gasto y el mes", () => {
  // El id de un cargo es el gasto y el mes, con un dos puntos en medio.
  assertEquals(chargeIdOf("g1", "2026-03"), "g1:2026-03");
  // Y el del cargo suelto (el de una compra) es el "suelto" y el mes.
  assertEquals(looseChargeIdOf("2026-03"), "suelto:2026-03");

  const { bea, libro, estado } = casaConGente();
  libro.merge([
    eventoDe(bea, 1, 4, 1_000, "expense_created", {
      expenseId: "g1",
      category: "fixed",
      name: "Luz",
      amountCents: 9000,
      frequency: "monthly",
      startPeriod: "2026-01",
    }),
  ]);

  const catalogo = foldExpenses(libro, estado);
  const cargos = foldCharges(libro, estado, catalogo, AHORA, {});

  // El cargo de la Luz de enero tiene el id del gasto y el mes.
  const enero = cargos.charges["g1:2026-01"];
  assertExists(enero);
  assertEquals(enero.chargeId, "g1:2026-01");
  // Y el estado lo tiene con esa misma clave.
  assertEquals(Object.keys(cargos.charges).includes("g1:2026-01"), true);
  assertEquals(Object.keys(cargos.charges), [
    "g1:2026-01",
    "g1:2026-02",
    "g1:2026-03",
  ]);

  // Dos plegados del mismo libro dan el mismo estado (los ids son
  // deterministas: el resultado no depende del orden de los eventos).
  const otro = foldCharges(libro, estado, catalogo, AHORA, {});
  assertEquals(JSON.stringify(otro), JSON.stringify(cargos));
});

Deno.test("un gasto que no toca no tiene cargo", () => {
  // El IBI es yearly: solo toca en el mes en que empieza.
  const ibi = casaDeAna();
  ibi.libro.append("expense_created", {
    expenseId: "g1",
    category: "fixed",
    name: "IBI",
    amountCents: 60000,
    frequency: "yearly",
    startPeriod: "2026-01",
  }, 1_000);
  const catalogoIbi = foldExpenses(ibi.libro, ibi.estado);
  const cargosIbi = foldCharges(ibi.libro, ibi.estado, catalogoIbi, AHORA, {});
  assertEquals(Object.keys(cargosIbi.charges), ["g1:2026-01"]);

  // Un gasto `once` solo toca en su mes.
  const unaVez = casaDeAna();
  unaVez.libro.append("expense_created", {
    expenseId: "g2",
    category: "fixed",
    name: "Cerradura",
    amountCents: 500,
    frequency: "once",
    startPeriod: "2026-02",
  }, 1_000);
  const catalogoUnaVez = foldExpenses(unaVez.libro, unaVez.estado);
  const cargosUnaVez = foldCharges(unaVez.libro, unaVez.estado, catalogoUnaVez, AHORA, {});
  assertEquals(Object.keys(cargosUnaVez.charges), ["g2:2026-02"]);

  // Un gasto que empieza después del mes de `now` todavía no ha tocado.
  const despues = casaDeAna();
  despues.libro.append("expense_created", {
    expenseId: "g3",
    category: "fixed",
    name: "Radar",
    amountCents: 12000,
    frequency: "monthly",
    startPeriod: "2026-04",
  }, 1_000);
  const catalogoDespues = foldExpenses(despues.libro, despues.estado);
  const cargosDespues = foldCharges(despues.libro, despues.estado, catalogoDespues, AHORA, {});
  assertEquals(Object.keys(cargosDespues.charges), []);

  // Un gasto desactivado no da ningún cargo, aunque toque.
  const desactivado = casaDeAna();
  desactivado.libro.append("expense_created", {
    expenseId: "g4",
    category: "fixed",
    name: "Gimnasio",
    amountCents: 3000,
    frequency: "monthly",
    startPeriod: "2026-01",
  }, 1_000);
  desactivado.libro.append("expense_updated", {
    expenseId: "g4",
    active: false,
  }, 2_000);
  const catalogoDesactivado = foldExpenses(desactivado.libro, desactivado.estado);
  const cargosDesactivado = foldCharges(
    desactivado.libro,
    desactivado.estado,
    catalogoDesactivado,
    AHORA,
    {},
  );
  assertEquals(Object.keys(cargosDesactivado.charges), []);

  // Un bimonthly toca en enero y en marzo, pero no en febrero.
  const cadaDosMeses = casaDeAna();
  cadaDosMeses.libro.append("expense_created", {
    expenseId: "g5",
    category: "fixed",
    name: "Filtrador",
    amountCents: 1000,
    frequency: "bimonthly",
    startPeriod: "2026-01",
  }, 1_000);
  const catalogoCadaDosMeses = foldExpenses(cadaDosMeses.libro, cadaDosMeses.estado);
  const cargosCadaDosMeses = foldCharges(
    cadaDosMeses.libro,
    cadaDosMeses.estado,
    catalogoCadaDosMeses,
    AHORA,
    {},
  );
  assertEquals(Object.keys(cargosCadaDosMeses.charges), ["g5:2026-01", "g5:2026-03"]);
  assertEquals(Object.hasOwn(cargosCadaDosMeses.charges, "g5:2026-02"), false);
});

Deno.test("el pago deja su cargo pagado", () => {
  const { ana, carlos, libro, estado } = casaDeDos();
  // Ana crea un gasto asignado: la Comida de gatos.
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
  }, 1_000);

  const catalogo = foldExpenses(libro, estado);
  const antes = foldCharges(libro, estado, catalogo, AHORA, {});
  // Tres cargos (enero, febrero y marzo), cada uno de 1500.
  assertEquals(Object.keys(antes.charges), ["g1:2026-01", "g1:2026-02", "g1:2026-03"]);
  for (const cargo of Object.values(antes.charges)) {
    assertEquals(cargo.amountCents, 1500);
    assertEquals(cargo.status, "planned");
    assertEquals(cargo.plannedAmountCents, null);
  }

  // Ana registra el pago de los tres cargos (el saco de 4800).
  libro.append("payment_created", {
    paymentId: "p1",
    chargeIds: ["g1:2026-01", "g1:2026-02", "g1:2026-03"],
    payers: [
      { userId: ana.personId, amountCents: 2000 },
      { userId: carlos.personId, amountCents: 2800 },
    ],
    paidAt: "2026-03-10",
  }, 2_000);

  // Un pago pendiente también cubre: lo comprado está comprado.
  const pendiente = foldCharges(libro, estado, catalogo, AHORA, {});
  for (const cargo of Object.values(pendiente.charges)) {
    assertEquals(cargo.status, "paid");
    // 4800 repartidos entre tres cargos de 1500 (a partes iguales, porque los
    // pesos son los previstos).
    assertEquals(cargo.amountCents, 1600);
    // Lo previsto no se pierde.
    assertEquals(cargo.plannedAmountCents, 1500);
    assertEquals(cargo.paymentId, "p1");
    assertEquals(cargo.paymentStatus, "pending");
  }
  // Y el reparto se repartió otra vez con los pesos congelados (1 y 2).
  const enero = pendiente.charges["g1:2026-01"];
  assertExists(enero);
  const parteDeAna = enero.shares.find((parte) => parte.personId === ana.personId);
  assertExists(parteDeAna);
  assertEquals(parteDeAna.amountCents, 533);
  const parteDeCarlos = enero.shares.find((parte) => parte.personId === carlos.personId);
  assertExists(parteDeCarlos);
  assertEquals(parteDeCarlos.amountCents, 1067);
  // Los pesos congelados no se mueven.
  assertEquals(parteDeAna.weight, 1);
  assertEquals(parteDeCarlos.weight, 2);
  assertEquals(enero.shares.reduce((total, parte) => total + parte.amountCents, 0), 1600);

  // Ana (que es la tesorera) lo confirma.
  libro.append("payment_confirmed", { paymentId: "p1" }, 3_000);
  const confirmado = foldCharges(libro, estado, catalogo, AHORA, {});
  for (const cargo of Object.values(confirmado.charges)) {
    assertEquals(cargo.status, "paid");
    assertEquals(cargo.amountCents, 1600);
    assertEquals(cargo.plannedAmountCents, 1500);
    assertEquals(cargo.paymentId, "p1");
    assertEquals(cargo.paymentStatus, "confirmed");
  }

  // Y si se rechaza, el cargo vuelve a estar previsto (con su importe previsto).
  libro.append("payment_rejected", { paymentId: "p1" }, 4_000);
  const rechazado = foldCharges(libro, estado, catalogo, AHORA, {});
  for (const cargo of Object.values(rechazado.charges)) {
    assertEquals(cargo.status, "planned");
    assertEquals(cargo.amountCents, 1500);
    assertEquals(cargo.plannedAmountCents, null);
    assertEquals(cargo.paymentId, null);
    assertEquals(cargo.paymentStatus, null);
  }
});

Deno.test("solo un editor o un admin crea un cargo suelto", () => {
  const { ana, bea, carlos, libro, estado } = casaConGente();
  // Los datos del cargo suelto (el de una compra): lo escribe L4.5.
  const cargaSuelta = (primera: Person, segunda: Person) => ({
    chargeId: "suelto:2026-03",
    name: "Productos de limpieza",
    category: "assigned",
    amountCents: 3000,
    period: "2026-03",
    allocations: [
      { personId: primera.personId, weight: 1 },
      { personId: segunda.personId, weight: 1 },
    ],
  });

  // Un member no puede: su evento no cuenta.
  libro.merge([
    eventoDe(carlos, 1, 4, 1_000, "charge_created", cargaSuelta(ana, bea)),
  ]);
  const catalogo = foldExpenses(libro, estado);
  const cargos = foldCharges(libro, estado, catalogo, AHORA, {});
  assertEquals(Object.keys(cargos.charges), []);
  assertEquals(libro.rejected.filter((r) => r.code === "not_editor").length, 1);

  // Y la regla: un member no puede, un editor y un admin sí.
  assertEquals(
    canEmitCharge(estado, "charge_created", carlos.personId, cargaSuelta(ana, bea)),
    "not_editor",
  );
  assertEquals(
    canEmitCharge(estado, "charge_created", bea.personId, cargaSuelta(ana, bea)),
    true,
  );
  assertEquals(
    canEmitCharge(estado, "charge_created", ana.personId, cargaSuelta(ana, bea)),
    true,
  );
  // Quien no es de la casa, tampoco.
  const fuera = createPerson();
  assertEquals(
    canEmitCharge(estado, "charge_created", fuera.personId, cargaSuelta(ana, bea)),
    "not_member",
  );
  // Y un tipo de evento que los cargos no conocen, que lo valide otra cosa.
  assertEquals(canEmitCharge(estado, "lo_que_sea", carlos.personId, {}), true);

  // El cargo suelto tiene que llevar su id (`suelto:<YYYY-MM>`).
  assertEquals(
    canEmitCharge(estado, "charge_created", ana.personId, {
      ...cargaSuelta(ana, bea),
      chargeId: "g1:2026-03",
    }),
    "charge_not_found",
  );

  // Y el de un editor sí entra en el estado, con su importe y sus partes.
  const otro = casaConGente();
  otro.libro.merge([
    eventoDe(otro.bea, 1, 4, 1_000, "charge_created", cargaSuelta(otro.ana, otro.bea)),
  ]);
  const catalogoOtro = foldExpenses(otro.libro, otro.estado);
  const cargosOtro = foldCharges(otro.libro, otro.estado, catalogoOtro, AHORA, {});
  const suelto = cargosOtro.charges["suelto:2026-03"];
  assertExists(suelto);
  assertEquals(suelto.expenseId, null);
  assertEquals(suelto.name, "Productos de limpieza");
  assertEquals(suelto.amountCents, 3000);
  assertEquals(suelto.status, "planned");
  assertEquals(suelto.shares.length, 2);
  assertEquals(suelto.shares.reduce((total, parte) => total + parte.amountCents, 0), 3000);
});

Deno.test("los eventos de los pagos no son un error para los cargos", () => {
  const { ana, libro, estado } = casaDeDos();
  libro.append("expense_created", {
    expenseId: "g1",
    category: "fixed",
    name: "Luz",
    amountCents: 9000,
    frequency: "monthly",
    startPeriod: "2026-01",
  }, 1_000);
  libro.append("payment_created", {
    paymentId: "p1",
    chargeIds: ["g1:2026-01"],
    payers: [{ userId: ana.personId, amountCents: 9000 }],
    paidAt: "2026-03-10",
  }, 2_000);
  libro.append("payment_confirmed", { paymentId: "p1" }, 3_000);
  libro.append("payment_rejected", { paymentId: "p1" }, 4_000);
  libro.append("payment_deleted", { paymentId: "p1" }, 5_000);

  const catalogo = foldExpenses(libro, estado);
  foldCharges(libro, estado, catalogo, AHORA, {});

  // Los eventos de los pagos los valida el reductor de los pagos (L4.4): aquí
  // no son un error.
  const dePagos = libro.rejected.filter((r) => r.event.kind.startsWith("payment_"));
  assertEquals(dePagos.length, 0);
  // Los que los cargos no conocen (los de la casa, los del gasto), sí.
  assertEquals(libro.rejected.filter((r) => r.code === "unknown_kind").length > 0, true);
});

Deno.test("si dos pagos cubren el mismo cargo gana el mas reciente", () => {
  const { ana, libro, estado } = casaDeDos();
  libro.append("expense_created", {
    expenseId: "g1",
    category: "fixed",
    name: "Luz",
    amountCents: 1500,
    frequency: "monthly",
    startPeriod: "2026-01",
  }, 1_000);

  // Dos pagos cubren el mismo cargo: el más reciente gana.
  libro.append("payment_created", {
    paymentId: "p1",
    chargeIds: ["g1:2026-01"],
    payers: [{ userId: ana.personId, amountCents: 1000 }],
    paidAt: "2026-03-01",
  }, 2_000);
  libro.append("payment_created", {
    paymentId: "p2",
    chargeIds: ["g1:2026-01"],
    payers: [{ userId: ana.personId, amountCents: 2000 }],
    paidAt: "2026-03-02",
  }, 3_000);

  const catalogo = foldExpenses(libro, estado);
  const cargos = foldCharges(libro, estado, catalogo, AHORA, {});
  const enero = cargos.charges["g1:2026-01"];
  assertExists(enero);
  assertEquals(enero.paymentId, "p2");
  assertEquals(enero.status, "paid");
  assertEquals(enero.amountCents, 2000);
  assertEquals(enero.plannedAmountCents, 1500);

  // A igualdad de tiempo, gana el id mayor (en orden de texto).
  const empate = casaDeDos();
  empate.libro.append("expense_created", {
    expenseId: "g1",
    category: "fixed",
    name: "Luz",
    amountCents: 1500,
    frequency: "monthly",
    startPeriod: "2026-01",
  }, 1_000);
  empate.libro.append("payment_created", {
    paymentId: "p1",
    chargeIds: ["g1:2026-01"],
    payers: [{ userId: empate.ana.personId, amountCents: 1000 }],
    paidAt: "2026-03-01",
  }, 2_000);
  empate.libro.append("payment_created", {
    paymentId: "p2",
    chargeIds: ["g1:2026-01"],
    payers: [{ userId: empate.ana.personId, amountCents: 2000 }],
    paidAt: "2026-03-02",
  }, 2_000);

  const catalogoEmpate = foldExpenses(empate.libro, empate.estado);
  const cargosEmpate = foldCharges(empate.libro, empate.estado, catalogoEmpate, AHORA, {});
  const eneroEmpate = cargosEmpate.charges["g1:2026-01"];
  assertExists(eneroEmpate);
  assertEquals(eneroEmpate.paymentId, "p2");
  assertEquals(eneroEmpate.amountCents, 2000);
});

Deno.test("sin nadie entre quien repartir no hay cargo", () => {
  // Ana sale del reparto de la casa.
  const { ana, libro } = casaDeAna();
  libro.append("member_participation_changed", {
    personId: ana.personId,
    participates: false,
  }, 1_000);
  // Y crea un gasto fijo: no hay nadie con quien repartirlo.
  libro.append("expense_created", {
    expenseId: "g1",
    category: "fixed",
    name: "Luz",
    amountCents: 9000,
    frequency: "monthly",
    startPeriod: "2026-01",
  }, 2_000);

  const estado = foldHouse(libro);
  const catalogo = foldExpenses(libro, estado);
  const cargos = foldCharges(libro, estado, catalogo, AHORA, {});
  assertEquals(Object.keys(cargos.charges), []);
});

Deno.test("el reparto por ingresos cae a partes iguales", () => {
  // La casa reparte por ingresos...
  const { ana, bea, carlos, libro } = casaConGente();
  libro.append("house_split_changed", {
    fixedSplit: "income",
    variableSplit: "income",
  }, 800);
  // ...pero en local no hay ingresos de nadie: el reparto cae a partes
  // iguales (no se inventa una fuente de ingresos que no existe).
  libro.merge([
    eventoDe(bea, 1, 4, 1_000, "expense_created", {
      expenseId: "g1",
      category: "fixed",
      name: "Luz",
      amountCents: 9000,
      frequency: "monthly",
      startPeriod: "2026-01",
    }),
  ]);

  const estadoConIngresos = foldHouse(libro);
  assertEquals(estadoConIngresos.fixedSplit, "income");
  const catalogo = foldExpenses(libro, estadoConIngresos);
  const cargos = foldCharges(libro, estadoConIngresos, catalogo, AHORA, {});
  const enero = cargos.charges["g1:2026-01"];
  assertExists(enero);
  assertEquals(enero.shares.length, 3);
  for (const parte of enero.shares) {
    assertEquals(parte.weight, 1);
    assertEquals(parte.amountCents, 3000);
  }
  assertEquals(
    enero.shares.map((parte) => parte.personId).sort(),
    [ana.personId, bea.personId, carlos.personId].sort(),
  );
});

Deno.test("las partes del cargo salen ordenadas por persona", () => {
  // Un cargo escrito a mano, con las partes en desorden: al salir tienen que
  // ir ordenadas por persona (el mismo orden en todos los dispositivos).
  const { estado } = casaDeAna();
  const cargo: HouseCharge = {
    chargeId: "g1:2026-01",
    expenseId: "g1",
    period: "2026-01",
    name: "Luz",
    category: "fixed",
    amountCents: 9000,
    plannedAmountCents: null,
    postponedTo: null,
    status: "planned",
    shares: [
      { personId: "p3", weight: 1, amountCents: 3000 },
      { personId: "p1", weight: 1, amountCents: 3000 },
      { personId: "p2", weight: 1, amountCents: 3000 },
    ],
    paymentId: null,
    paymentStatus: null,
    createdAt: 1_000,
  };
  const fuera = chargeOut(cargo, estado);
  assertEquals(fuera.shares.map((parte) => parte.userId), ["p1", "p2", "p3"]);
  // Y el cargo sale entero, con lo que tenía.
  assertEquals(fuera.amountCents, 9000);
  assertEquals(fuera.shares.map((parte) => parte.amountCents), [3000, 3000, 3000]);
});

Deno.test("el mes efectivo de un cargo es el suyo o el que se aplaza", () => {
  assertEquals(effectivePeriod({ period: "2026-01", postponedTo: null }), "2026-01");
  assertEquals(effectivePeriod({ period: "2026-01", postponedTo: "2026-02" }), "2026-02");
});

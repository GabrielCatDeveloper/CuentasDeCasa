// Las correcciones de nombre de lo pagado en local: alguien pide corregir el
// nombre de un gasto (o de un cargo) y otra persona de la casa lo aprueba (o
// lo rechaza). Lo ya pagado no se cambia, pero el nombre sí.
// Estos tests son **sin servidor** y **sin red**: solo el libro en memoria.
import { assertEquals, assertExists } from "@std/assert";
import {
  Book,
  chargeOut,
  createPerson,
  expenseOut,
  foldCharges,
  foldExpenses,
  foldHouse,
  foldNameCorrections,
  nameCorrectionOut,
  signEvent,
} from "../mod.ts";
import type { Event, HouseState, Person } from "../mod.ts";

/** El nombre del libro de la casa de estos tests. */
const LIBRO = "house:h1";

/**
 * El `now` de estos tests: el 15 de abril de 2026 (en Madrid es ese día).
 *
 * Es un número fijo: el módulo **no** mira el reloj.
 */
const AHORA = new Date("2026-04-15T12:00:00Z").getTime();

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

/**
 * La casa de Ana (admin) y Bea (editor), con el gasto de la Luz (de marzo en
 * adelante) y su cargo de marzo pagado: el libro y su estado.
 */
function casaDeAnaYBea(): {
  ana: Person;
  bea: Person;
  libro: Book;
  estado: HouseState;
} {
  const ana = createPerson();
  const bea = createPerson();
  const libro = new Book(LIBRO, ana.personId, "d1", ana.signingPublicKey, ana.signingKey, {
    [bea.personId]: bea.signingPublicKey,
  });
  libro.append("house_created", { name: "Casa" }, 500);
  libro.append("member_added", { personId: bea.personId, role: "editor" }, 600);
  // El nombre de Bea lo firma ella misma (con un `member_profile`). Va en
  // **otro dispositivo** (`d2`): el `d1` es el de los sucesos que hace en la
  // casa (y sus `seq` son los de ahí).
  libro.merge([eventoDe(bea, 1, 3, 601, "member_profile", { name: "Bea" }, "d2")]);
  // El gasto: la Luz, de marzo en adelante.
  libro.append("expense_created", {
    expenseId: "g1",
    category: "fixed",
    name: "Luz",
    amountCents: 9000,
    frequency: "monthly",
    startPeriod: "2026-03",
  }, 700);
  // Y el pago de marzo: ese cargo queda pagado (lo pagado no se mueve).
  libro.append("payment_created", {
    paymentId: "p1",
    chargeIds: ["g1:2026-03"],
    payers: [{ userId: ana.personId, amountCents: 9000 }],
    paidAt: "2026-03-10",
  }, 800);
  return { ana, bea, libro, estado: foldHouse(libro) };
}

/** La corrección que pide Bea del nombre del gasto de la Luz. */
function peticionDeBea(correctionId: string): Record<string, unknown> {
  return {
    correctionId,
    target: "expense",
    expenseId: "g1",
    chargeId: null,
    oldName: "Luz",
    newName: "Luz (IBI)",
  };
}

/** Los rechazos del último plegado con ese `code`. */
function rechazos(libro: Book, code: string): number {
  return libro.rejected.filter((rechazado) => rechazado.code === code).length;
}

Deno.test("una correccion de nombre la aprueba otra persona de la casa", () => {
  const { ana, bea, libro, estado } = casaDeAnaYBea();

  // Bea pide la corrección del nombre del gasto.
  libro.merge([eventoDe(bea, 1, 5, 1_000, "name_correction_requested", peticionDeBea("c1"))]);

  const catalogo = foldExpenses(libro, estado);
  const correcciones = foldNameCorrections(libro, estado, catalogo);
  const correccion = correcciones.corrections["c1"];
  assertExists(correccion);
  // La corrección nace pendiente: la aprueba otra persona de la casa.
  assertEquals(correccion.status, "pending");
  assertEquals(correccion.requestedById, bea.personId);
  assertEquals(correccion.decidedById, null);
  assertEquals(correccion.decidedAt, null);
  assertEquals(correccion.target, "expense");
  assertEquals(correccion.expenseId, "g1");
  assertEquals(correccion.chargeId, null);
  assertEquals(correccion.oldName, "Luz");
  assertEquals(correccion.newName, "Luz (IBI)");
  assertEquals(correccion.createdAt, 1_000);

  // Y tal y como lo ve quien pregunta: afecta al cargo pagado del gasto.
  const cargos = foldCharges(libro, estado, catalogo, AHORA, {});
  const fuera = nameCorrectionOut(correccion, estado, cargos);
  assertEquals(fuera.id, "c1");
  assertEquals(fuera.status, "pending");
  assertEquals(fuera.chargesCount, 1);
  assertEquals(fuera.requestedBy.userId, bea.personId);
  assertEquals(fuera.requestedBy.name, "Bea");
  assertEquals(fuera.decidedBy, null);
  assertEquals(fuera.createdAt, new Date(1_000).toISOString());
  assertEquals(fuera.decidedAt, null);

  // Otra corrección del mismo gasto no cuenta: solo hay una pendiente.
  libro.merge([eventoDe(bea, 2, 6, 1_100, "name_correction_requested", peticionDeBea("c2"))]);
  const conDos = foldNameCorrections(libro, estado, catalogo);
  assertEquals(rechazos(libro, "correction_pending"), 1);
  assertEquals(Object.hasOwn(conDos.corrections, "c2"), false);
  // Y la que había sigue como estaba.
  assertEquals(conDos.corrections["c1"].status, "pending");

  // Una corrección lleva un gasto o un cargo, nunca los dos ni ninguno.
  libro.merge([
    eventoDe(bea, 3, 7, 1_150, "name_correction_requested", {
      correctionId: "c3",
      target: "expense",
      expenseId: "g1",
      chargeId: "g1:2026-03",
      oldName: "Luz",
      newName: "Luz (IBI)",
    }),
    eventoDe(bea, 4, 8, 1_175, "name_correction_requested", {
      correctionId: "c4",
      target: "expense",
      expenseId: null,
      chargeId: null,
      oldName: "Luz",
      newName: "Luz (IBI)",
    }),
  ]);
  const conMalas = foldNameCorrections(libro, estado, catalogo);
  assertEquals(rechazos(libro, "validation"), 2);
  assertEquals(Object.hasOwn(conMalas.corrections, "c3"), false);
  assertEquals(Object.hasOwn(conMalas.corrections, "c4"), false);

  // Bea no puede aprobar la corrección que ella pidió.
  libro.merge([eventoDe(bea, 5, 9, 1_200, "name_correction_approved", { correctionId: "c1" })]);
  const trasBea = foldNameCorrections(libro, estado, catalogo);
  assertEquals(rechazos(libro, "own_correction"), 1);
  // Su evento no cuenta: la corrección sigue pendiente.
  assertEquals(trasBea.corrections["c1"].status, "pending");
  assertEquals(trasBea.corrections["c1"].decidedById, null);

  // Aprobar una corrección que no existe tampoco cuenta.
  libro.append("name_correction_approved", { correctionId: "c9" }, 1_300);
  foldNameCorrections(libro, estado, catalogo);
  assertEquals(rechazos(libro, "correction_not_found"), 1);

  // Ana sí puede aprobarla: es otra persona de la casa.
  libro.append("name_correction_approved", { correctionId: "c1" }, 1_400);
  const trasAna = foldNameCorrections(libro, estado, catalogo);
  const aprobada = trasAna.corrections["c1"];
  assertExists(aprobada);
  assertEquals(aprobada.status, "approved");
  assertEquals(aprobada.decidedById, ana.personId);
  assertEquals(aprobada.decidedAt, 1_400);
  assertEquals(aprobada.requestedById, bea.personId);

  // Y una corrección ya aprobada no se vuelve a decidir.
  libro.append("name_correction_approved", { correctionId: "c1" }, 1_500);
  foldNameCorrections(libro, estado, catalogo);
  assertEquals(rechazos(libro, "correction_not_pending"), 1);
});

Deno.test("quien pidio la correccion puede rechazarla pero no aprobarla", () => {
  const { bea, libro, estado } = casaDeAnaYBea();

  // Bea pide la corrección del nombre del gasto.
  libro.merge([eventoDe(bea, 1, 5, 1_000, "name_correction_requested", peticionDeBea("c1"))]);
  const catalogo = foldExpenses(libro, estado);

  // Bea (quien la pidió) sí puede rechazarla: así la retira.
  libro.merge([eventoDe(bea, 2, 6, 1_100, "name_correction_rejected", { correctionId: "c1" })]);
  const rechazada = foldNameCorrections(libro, estado, catalogo).corrections["c1"];
  assertExists(rechazada);
  assertEquals(rechazada.status, "rejected");
  assertEquals(rechazada.decidedById, bea.personId);
  assertEquals(rechazada.decidedAt, 1_100);
  assertEquals(rechazada.requestedById, bea.personId);

  // Pero Ana no puede decidir una corrección que ya está rechazada.
  libro.append("name_correction_rejected", { correctionId: "c1" }, 1_200);
  foldNameCorrections(libro, estado, catalogo);
  assertEquals(rechazos(libro, "correction_not_pending"), 1);

  // Y una corrección rechazada no cambia ningún nombre: el cargo pagado sigue
  // llamándose "Luz".
  const cargos = foldCharges(libro, estado, catalogo, AHORA, {});
  const marzo = cargos.charges["g1:2026-03"];
  assertExists(marzo);
  assertEquals(marzo.name, "Luz");
  assertEquals(marzo.status, "paid");
  // Ni el gasto ni el cargo enseñan ninguna corrección pendiente.
  const correcciones = foldNameCorrections(libro, estado, catalogo);
  assertEquals(chargeOut(marzo, estado, correcciones).pendingNameCorrection, null);
  const gasto = catalogo.expenses["g1"];
  assertExists(gasto);
  assertEquals(expenseOut(gasto, estado, correcciones).pendingNameCorrection, null);
});

Deno.test("los cargos pagados del gasto corregido cambian de nombre al aprobar", () => {
  const { ana, bea, libro, estado } = casaDeAnaYBea();
  const catalogo = foldExpenses(libro, estado);
  const gasto = catalogo.expenses["g1"];
  assertExists(gasto);

  // Dos cargos del gasto: el de marzo (pagado) y el de abril (previsto).
  const antes = foldCharges(libro, estado, catalogo, AHORA, {});
  assertEquals(Object.keys(antes.charges), ["g1:2026-03", "g1:2026-04"]);
  assertEquals(antes.charges["g1:2026-03"].status, "paid");
  assertEquals(antes.charges["g1:2026-04"].status, "planned");

  // Bea pide la corrección del nombre del gasto.
  libro.merge([eventoDe(bea, 1, 5, 1_000, "name_correction_requested", peticionDeBea("c1"))]);

  // Con la corrección pendiente, el gasto enseña lo que hay que aprobar.
  const pendientes = foldNameCorrections(libro, estado, catalogo);
  assertEquals(expenseOut(gasto, estado, pendientes).pendingNameCorrection, {
    id: "c1",
    newName: "Luz (IBI)",
  });

  // Ana la aprueba.
  libro.append("name_correction_approved", { correctionId: "c1" }, 1_100);
  const corregidos = foldCharges(libro, estado, catalogo, AHORA, {});
  // El cargo pagado cambia de nombre.
  const marzo = corregidos.charges["g1:2026-03"];
  assertExists(marzo);
  assertEquals(marzo.name, "Luz (IBI)");
  // El previsto no: lo previsto sigue al gasto.
  const abril = corregidos.charges["g1:2026-04"];
  assertExists(abril);
  assertEquals(abril.name, "Luz");

  // Y ya no queda ninguna corrección pendiente: ni en el gasto ni en el cargo.
  const correcciones = foldNameCorrections(libro, estado, catalogo);
  const aprobada = correcciones.corrections["c1"];
  assertExists(aprobada);
  assertEquals(aprobada.status, "approved");
  assertEquals(aprobada.decidedById, ana.personId);
  assertEquals(chargeOut(marzo, estado, correcciones).pendingNameCorrection, null);
  assertEquals(expenseOut(gasto, estado, correcciones).pendingNameCorrection, null);

  // Lo mismo con un cargo: la corrección de un cargo cambia el nombre de **ese**
  // cargo (esté pagado o no).
  const otro = casaDeAnaYBea();
  const catalogoOtro = foldExpenses(otro.libro, otro.estado);
  // Bea pide la corrección del nombre del cargo de marzo.
  otro.libro.merge([
    eventoDe(otro.bea, 1, 5, 1_000, "name_correction_requested", {
      correctionId: "c1",
      target: "charge",
      expenseId: null,
      chargeId: "g1:2026-03",
      oldName: "Luz",
      newName: "Luz (IBI)",
    }),
  ]);
  const pendientesOtro = foldNameCorrections(otro.libro, otro.estado, catalogoOtro);
  const cargosOtro = foldCharges(otro.libro, otro.estado, catalogoOtro, AHORA, {});
  const marzoOtro = cargosOtro.charges["g1:2026-03"];
  assertExists(marzoOtro);
  // El cargo enseña la corrección pendiente y el gasto no (la del gasto es
  // otra).
  assertEquals(chargeOut(marzoOtro, otro.estado, pendientesOtro).pendingNameCorrection, {
    id: "c1",
    newName: "Luz (IBI)",
  });
  const gastoOtro = catalogoOtro.expenses["g1"];
  assertExists(gastoOtro);
  assertEquals(expenseOut(gastoOtro, otro.estado, pendientesOtro).pendingNameCorrection, null);
  // Y la corrección de un cargo afecta a un solo cargo.
  const correccionOtro = pendientesOtro.corrections["c1"];
  assertExists(correccionOtro);
  assertEquals(nameCorrectionOut(correccionOtro, otro.estado, cargosOtro).chargesCount, 1);

  // Ana la aprueba: ese cargo cambia de nombre y el otro no.
  otro.libro.append("name_correction_approved", { correctionId: "c1" }, 1_100);
  const corregidosOtro = foldCharges(otro.libro, otro.estado, catalogoOtro, AHORA, {});
  const marzoCorregido = corregidosOtro.charges["g1:2026-03"];
  assertExists(marzoCorregido);
  assertEquals(marzoCorregido.name, "Luz (IBI)");
  const abrilOtro = corregidosOtro.charges["g1:2026-04"];
  assertExists(abrilOtro);
  assertEquals(abrilOtro.name, "Luz");
});

// Los precios por temporada de los gastos variables: las temporadas de un
// gasto y el previsto de cada mes.
// Estos tests son **sin servidor** y **sin red**: solo el libro en memoria.
import { assertEquals, assertExists } from "@std/assert";
import {
  Book,
  createPerson,
  expenseOut,
  foldCharges,
  foldExpenses,
  foldHouse,
  signEvent,
} from "../mod.ts";
import type { Event, Person } from "../mod.ts";

/** El nombre del libro de la casa de estos tests. */
const LIBRO = "house:h1";

/**
 * El `now` de estos tests: el 15 de febrero de 2027 (en Madrid es ese día).
 *
 * Es un número fijo: el módulo **no** mira el reloj. Llega hasta febrero de
 * 2027 para que haya cargo de enero de 2027 (una temporada que pasa por
 * enero).
 */
const AHORA = new Date("2027-02-15T12:00:00Z").getTime();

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

/** La casa de Ana (admin) y Bea (editor): el libro y su estado. */
function casaDeDos(): {
  ana: Person;
  bea: Person;
  libro: Book;
  estado: ReturnType<typeof foldHouse>;
} {
  const ana = createPerson();
  const bea = createPerson();
  const libro = new Book(LIBRO, ana.personId, "d1", ana.signingPublicKey, ana.signingKey, {
    [bea.personId]: bea.signingPublicKey,
  });
  libro.append("house_created", { name: "Casa" }, 500);
  libro.append("member_added", { personId: bea.personId, role: "editor", name: "Bea" }, 600);
  return { ana, bea, libro, estado: foldHouse(libro) };
}

/** La casa de Ana (admin) sola: el libro y su estado. */
function casaDeAna(): { ana: Person; libro: Book; estado: ReturnType<typeof foldHouse> } {
  const ana = createPerson();
  const libro = new Book(LIBRO, ana.personId, "d1", ana.signingPublicKey, ana.signingKey);
  libro.append("house_created", { name: "Casa" }, 500);
  return { ana, libro, estado: foldHouse(libro) };
}

Deno.test("el previsto de un mes es el de su temporada", () => {
  const { ana, bea, libro, estado } = casaDeDos();
  // Bea crea la luz: un variable de 3000 al mes (con su margen), con una
  // temporada de mayo a septiembre de 9000.
  libro.merge([
    eventoDe(bea, 1, 4, 1_000, "expense_created", {
      expenseId: "g1",
      category: "variable",
      name: "Luz",
      amountCents: 3000,
      frequency: "monthly",
      startPeriod: "2026-01",
      estimateMinCents: 3000,
      estimateMaxCents: 5000,
      seasons: [
        {
          fromMonth: 5,
          toMonth: 9,
          amountCents: 9000,
          estimateMinCents: 6000,
          estimateMaxCents: 9000,
        },
      ],
    }),
  ]);

  const catalogo = foldExpenses(libro, estado);
  const cargos = foldCharges(libro, estado, catalogo, AHORA, {});

  // Julio cae en la temporada de mayo a septiembre: se prevé a 9000.
  const julio = cargos.charges["g1:2026-07"];
  assertExists(julio);
  assertEquals(julio.amountCents, 9000);
  // Y se reparte entre los dos de la casa a partes iguales (4500 cada uno).
  assertEquals(julio.shares.length, 2);
  assertEquals(
    julio.shares.map((parte) => parte.personId).sort(),
    [ana.personId, bea.personId].sort(),
  );
  for (const parte of julio.shares) assertEquals(parte.amountCents, 4500);
  // Y las partes suman exactamente el importe del cargo.
  assertEquals(julio.shares.reduce((total, parte) => total + parte.amountCents, 0), 9000);

  // Noviembre no está en ninguna temporada: se prevé el importe del gasto (3000).
  const noviembre = cargos.charges["g1:2026-11"];
  assertExists(noviembre);
  assertEquals(noviembre.amountCents, 3000);
  assertEquals(noviembre.shares.reduce((total, parte) => total + parte.amountCents, 0), 3000);
  for (const parte of noviembre.shares) assertEquals(parte.amountCents, 1500);

  // Y abril tampoco (la temporada empieza en mayo): el importe del gasto.
  const abril = cargos.charges["g1:2026-04"];
  assertExists(abril);
  assertEquals(abril.amountCents, 3000);

  // Con dos temporadas (mayo-septiembre de 9000 y noviembre-febrero de 5000),
  // enero cae en la segunda: se prevé a 5000.
  const dos = casaDeDos();
  dos.libro.merge([
    eventoDe(dos.bea, 1, 4, 1_000, "expense_created", {
      expenseId: "g1",
      category: "variable",
      name: "Luz",
      amountCents: 3000,
      frequency: "monthly",
      startPeriod: "2026-01",
      estimateMinCents: 3000,
      estimateMaxCents: 5000,
      seasons: [
        {
          fromMonth: 5,
          toMonth: 9,
          amountCents: 9000,
          estimateMinCents: 6000,
          estimateMaxCents: 9000,
        },
        {
          fromMonth: 11,
          toMonth: 2,
          amountCents: 5000,
          estimateMinCents: 4000,
          estimateMaxCents: 5000,
        },
      ],
    }),
  ]);
  const catalogoDos = foldExpenses(dos.libro, dos.estado);
  const cargosDos = foldCharges(dos.libro, dos.estado, catalogoDos, AHORA, {});

  const enero = cargosDos.charges["g1:2027-01"];
  assertExists(enero);
  assertEquals(enero.amountCents, 5000);
  assertEquals(enero.shares.reduce((total, parte) => total + parte.amountCents, 0), 5000);
  for (const parte of enero.shares) assertEquals(parte.amountCents, 2500);

  // Y con la temporada de noviembre-febrero, noviembre también sube a 5000.
  const noviembreDos = cargosDos.charges["g1:2026-11"];
  assertExists(noviembreDos);
  assertEquals(noviembreDos.amountCents, 5000);
});

Deno.test("solo los gastos variables tienen temporadas", () => {
  // Ana crea un gasto fijo (el IBI) con temporadas: no cuenta.
  const { libro, estado } = casaDeAna();
  libro.append("expense_created", {
    expenseId: "g1",
    category: "fixed",
    name: "IBI",
    amountCents: 60000,
    frequency: "yearly",
    startPeriod: "2026-01",
    seasons: [
      {
        fromMonth: 5,
        toMonth: 9,
        amountCents: 60000,
        estimateMinCents: 60000,
        estimateMaxCents: 60000,
      },
    ],
  }, 1_000);

  const catalogo = foldExpenses(libro, estado);
  // El gasto no cuenta: las temporadas son solo de los variables.
  assertEquals(catalogo.expenses, {});
  assertEquals(libro.rejected.filter((r) => r.code === "seasons_only_variable").length, 1);

  // Y un variable sí puede tener temporadas (no hay rechazo).
  const dos = casaDeAna();
  dos.libro.append("expense_created", {
    expenseId: "g2",
    category: "variable",
    name: "Luz",
    amountCents: 3000,
    frequency: "monthly",
    startPeriod: "2026-01",
    estimateMinCents: 3000,
    estimateMaxCents: 5000,
    seasons: [
      {
        fromMonth: 5,
        toMonth: 9,
        amountCents: 9000,
        estimateMinCents: 6000,
        estimateMaxCents: 9000,
      },
    ],
  }, 1_000);

  const catalogoDos = foldExpenses(dos.libro, dos.estado);
  const luz = catalogoDos.expenses["g2"];
  assertExists(luz);
  assertEquals(luz.seasons.length, 1);
  assertEquals(luz.seasons[0].fromMonth, 5);
  assertEquals(luz.seasons[0].toMonth, 9);
  assertEquals(luz.seasons[0].amountCents, 9000);
  assertEquals(luz.seasons[0].estimateMinCents, 6000);
  assertEquals(luz.seasons[0].estimateMaxCents, 9000);
  assertEquals(dos.libro.rejected.filter((r) => r.code === "seasons_only_variable").length, 0);

  // Y el gasto sale con sus temporadas.
  const fuera = expenseOut(luz, dos.estado);
  assertEquals(fuera.seasons.length, 1);
  assertEquals(fuera.seasons[0].fromMonth, 5);
  assertEquals(fuera.seasons[0].toMonth, 9);
  assertEquals(fuera.seasons[0].amountCents, 9000);
  assertEquals(fuera.seasons[0].estimateMinCents, 6000);
  assertEquals(fuera.seasons[0].estimateMaxCents, 9000);

  // Y un gasto fijo sin temporadas sí cuenta: no tiene ninguna.
  const tres = casaDeAna();
  tres.libro.append("expense_created", {
    expenseId: "g3",
    category: "fixed",
    name: "IBI",
    amountCents: 60000,
    frequency: "yearly",
    startPeriod: "2026-01",
  }, 1_000);

  const catalogoTres = foldExpenses(tres.libro, tres.estado);
  const ibi = catalogoTres.expenses["g3"];
  assertExists(ibi);
  assertEquals(ibi.seasons, []);
});

Deno.test("dos temporadas no pueden compartir un mes", () => {
  // Dos temporadas que se pisan (mayo-septiembre y julio-octubre): el gasto no
  // cuenta.
  const { bea, libro, estado } = casaDeDos();
  libro.merge([
    eventoDe(bea, 1, 4, 1_000, "expense_created", {
      expenseId: "g1",
      category: "variable",
      name: "Luz",
      amountCents: 3000,
      frequency: "monthly",
      startPeriod: "2026-01",
      seasons: [
        {
          fromMonth: 5,
          toMonth: 9,
          amountCents: 9000,
          estimateMinCents: 6000,
          estimateMaxCents: 9000,
        },
        {
          fromMonth: 7,
          toMonth: 10,
          amountCents: 5000,
          estimateMinCents: 4000,
          estimateMaxCents: 5000,
        },
      ],
    }),
  ]);

  const catalogo = foldExpenses(libro, estado);
  assertEquals(catalogo.expenses, {});
  assertEquals(libro.rejected.filter((r) => r.code === "validation").length, 1);

  // Dos temporadas que no se pisan (mayo-septiembre y noviembre-febrero): el
  // gasto sí cuenta, y sus temporadas salen ordenadas por el mes en que
  // empiezan.
  const dos = casaDeDos();
  dos.libro.merge([
    eventoDe(dos.bea, 1, 4, 1_000, "expense_created", {
      expenseId: "g1",
      category: "variable",
      name: "Luz",
      amountCents: 3000,
      frequency: "monthly",
      startPeriod: "2026-01",
      seasons: [
        // Van en desorden: al guardarse se ordenan por el mes de inicio.
        {
          fromMonth: 11,
          toMonth: 2,
          amountCents: 5000,
          estimateMinCents: 4000,
          estimateMaxCents: 5000,
        },
        {
          fromMonth: 5,
          toMonth: 9,
          amountCents: 9000,
          estimateMinCents: 6000,
          estimateMaxCents: 9000,
        },
      ],
    }),
  ]);

  const catalogoDos = foldExpenses(dos.libro, dos.estado);
  const luz = catalogoDos.expenses["g1"];
  assertExists(luz);
  assertEquals(luz.seasons.length, 2);
  // La de mayo va antes que la de noviembre.
  assertEquals(luz.seasons.map((temporada) => temporada.fromMonth), [5, 11]);
  assertEquals(luz.seasons.map((temporada) => temporada.amountCents), [9000, 5000]);

  // Con siete temporadas: no cuenta (como mucho seis).
  const siete = casaDeDos();
  siete.libro.merge([
    eventoDe(siete.bea, 1, 4, 1_000, "expense_created", {
      expenseId: "g1",
      category: "variable",
      name: "Luz",
      amountCents: 3000,
      frequency: "monthly",
      startPeriod: "2026-01",
      seasons: [
        { fromMonth: 1, toMonth: 1, amountCents: 1000 },
        { fromMonth: 2, toMonth: 2, amountCents: 1000 },
        { fromMonth: 3, toMonth: 3, amountCents: 1000 },
        { fromMonth: 4, toMonth: 4, amountCents: 1000 },
        { fromMonth: 5, toMonth: 5, amountCents: 1000 },
        { fromMonth: 6, toMonth: 6, amountCents: 1000 },
        { fromMonth: 7, toMonth: 7, amountCents: 1000 },
      ],
    }),
  ]);

  const catalogoSiete = foldExpenses(siete.libro, siete.estado);
  assertEquals(catalogoSiete.expenses, {});
  assertEquals(siete.libro.rejected.filter((r) => r.code === "validation").length, 1);

  // Con un mes que no existe (13): no cuenta.
  const trece = casaDeDos();
  trece.libro.merge([
    eventoDe(trece.bea, 1, 4, 1_000, "expense_created", {
      expenseId: "g1",
      category: "variable",
      name: "Luz",
      amountCents: 3000,
      frequency: "monthly",
      startPeriod: "2026-01",
      seasons: [
        {
          fromMonth: 13,
          toMonth: 9,
          amountCents: 9000,
          estimateMinCents: 6000,
          estimateMaxCents: 9000,
        },
      ],
    }),
  ]);

  const catalogoTrece = foldExpenses(trece.libro, trece.estado);
  assertEquals(catalogoTrece.expenses, {});
  assertEquals(trece.libro.rejected.filter((r) => r.code === "validation").length, 1);

  // Con un previsto de cero: no cuenta.
  const cero = casaDeDos();
  cero.libro.merge([
    eventoDe(cero.bea, 1, 4, 1_000, "expense_created", {
      expenseId: "g1",
      category: "variable",
      name: "Luz",
      amountCents: 3000,
      frequency: "monthly",
      startPeriod: "2026-01",
      seasons: [
        {
          fromMonth: 5,
          toMonth: 9,
          amountCents: 0,
          estimateMinCents: 6000,
          estimateMaxCents: 9000,
        },
      ],
    }),
  ]);

  const catalogoCero = foldExpenses(cero.libro, cero.estado);
  assertEquals(catalogoCero.expenses, {});
  assertEquals(cero.libro.rejected.filter((r) => r.code === "validation").length, 1);

  // Un cambio sin temporadas no quita las del gasto.
  const cambios = casaDeDos();
  cambios.libro.merge([
    eventoDe(cambios.bea, 1, 4, 1_000, "expense_created", {
      expenseId: "g1",
      category: "variable",
      name: "Luz",
      amountCents: 3000,
      frequency: "monthly",
      startPeriod: "2026-01",
      seasons: [
        {
          fromMonth: 5,
          toMonth: 9,
          amountCents: 9000,
          estimateMinCents: 6000,
          estimateMaxCents: 9000,
        },
      ],
    }),
    eventoDe(cambios.bea, 2, 5, 2_000, "expense_updated", {
      expenseId: "g1",
      name: "Luz y agua",
    }),
  ]);

  const catalogoCambios = foldExpenses(cambios.libro, cambios.estado);
  const conTemporadas = catalogoCambios.expenses["g1"];
  assertExists(conTemporadas);
  assertEquals(conTemporadas.seasons.length, 1);
  assertEquals(conTemporadas.seasons[0].fromMonth, 5);
  assertEquals(conTemporadas.seasons[0].amountCents, 9000);

  // Y un cambio con `seasons: []` las quita todas.
  cambios.libro.merge([
    eventoDe(cambios.bea, 3, 6, 3_000, "expense_updated", {
      expenseId: "g1",
      seasons: [],
    }),
  ]);

  const catalogoSin = foldExpenses(cambios.libro, cambios.estado);
  const sinTemporadas = catalogoSin.expenses["g1"];
  assertExists(sinTemporadas);
  assertEquals(sinTemporadas.seasons, []);
  // Y el cargo de julio vuelve al importe del gasto.
  const cargos = foldCharges(cambios.libro, cambios.estado, catalogoSin, AHORA, {});
  const julio = cargos.charges["g1:2026-07"];
  assertExists(julio);
  assertEquals(julio.amountCents, 3000);

  // Y lo pagado no se mueve: el cargo pagado conserva su importe real aunque
  // cambien las temporadas.
  const pagado = casaDeDos();
  pagado.libro.merge([
    eventoDe(pagado.bea, 1, 4, 1_000, "expense_created", {
      expenseId: "g1",
      category: "variable",
      name: "Luz",
      amountCents: 3000,
      frequency: "monthly",
      startPeriod: "2026-01",
      seasons: [
        {
          fromMonth: 5,
          toMonth: 9,
          amountCents: 9000,
          estimateMinCents: 6000,
          estimateMaxCents: 9000,
        },
      ],
    }),
  ]);
  // Ana paga el cargo de julio con 9500 (no lo que se preveía).
  pagado.libro.append("payment_created", {
    paymentId: "p1",
    chargeIds: ["g1:2026-07"],
    payers: [{ userId: pagado.ana.personId, amountCents: 9500 }],
    paidAt: "2026-07-10",
  }, 2_000);
  // Y luego la temporada de verano baja a 7000.
  pagado.libro.merge([
    eventoDe(pagado.bea, 2, 5, 3_000, "expense_updated", {
      expenseId: "g1",
      seasons: [
        {
          fromMonth: 5,
          toMonth: 9,
          amountCents: 7000,
          estimateMinCents: 5000,
          estimateMaxCents: 7000,
        },
      ],
    }),
  ]);

  const catalogoPagado = foldExpenses(pagado.libro, pagado.estado);
  const cargosPagados = foldCharges(pagado.libro, pagado.estado, catalogoPagado, AHORA, {});
  const julioPagado = cargosPagados.charges["g1:2026-07"];
  assertExists(julioPagado);
  // Lo pagado no se mueve: el importe real (9500) es el que queda.
  assertEquals(julioPagado.amountCents, 9500);
  assertEquals(julioPagado.status, "paid");
  // Y lo previsto es el nuevo (7000).
  assertEquals(julioPagado.plannedAmountCents, 7000);
  // Pero el cargo de agosto, que no está pagado, sí se prevé a 7000.
  const agosto = cargosPagados.charges["g1:2026-08"];
  assertExists(agosto);
  assertEquals(agosto.amountCents, 7000);
});

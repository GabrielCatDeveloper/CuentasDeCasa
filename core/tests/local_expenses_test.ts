// El catálogo de gastos de una casa en local: quién puede tocarlo, cómo nace
// un gasto y qué reparto se admite.
// Estos tests son **sin servidor** y **sin red**: solo el libro en memoria.
import { assert, assertEquals, assertExists, assertNotStrictEquals } from "@std/assert";
import {
  Book,
  canEmitExpense,
  createPerson,
  emptyExpenseState,
  expenseOut,
  foldExpenses,
  foldHouse,
  signEvent,
} from "../mod.ts";
import type { Event, ExpenseState, FoldContext, Person, Reducer } from "../mod.ts";

/** El nombre del libro de la casa de estos tests. */
const LIBRO = "house:h1";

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
 * Una persona con un id **fijo**: sus claves son de verdad, pero el id es el que
 * se le pide (para comprobar el orden de las listas sin depender de lo que dé la
 * suerte).
 */
function personaConId(personId: string): Person {
  return { ...createPerson(), personId };
}

/**
 * Un libro que guarda el estado con el que empieza cada plegado.
 *
 * Ese estado es el que recibe el reductor antes del primer evento: si el
 * reductor lo tocara, el estado de antes se vería cambiado (y el plegado
 * devolvería el mismo objeto que le dieron).
 */
class LibroConInicial extends Book {
  /** Los estados con los que han empezado los plegados, en orden. */
  readonly iniciales: unknown[] = [];

  override fold<S>(reducer: Reducer<S>, initial: S, ctx?: FoldContext): S {
    this.iniciales.push(initial);
    return super.fold(reducer, initial, ctx);
  }
}

/** Dice que el valor es un estado del catálogo de gastos. */
function esEstadoDeGastos(valor: unknown): asserts valor is ExpenseState {
  assert(typeof valor === "object" && valor !== null && "expenses" in valor);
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
  libro.append("member_added", { personId: bea.personId, role: "editor" }, 600);
  libro.append("member_added", { personId: carlos.personId, role: "member" }, 700);
  // El nombre de cada persona lo firma ella misma (con un `member_profile`).
  // Van en **otro dispositivo** (`d2`): el `d1` es el de los sucesos que la
  // persona hace en la casa (y sus `seq` son los de ahí).
  libro.merge([
    eventoDe(bea, 1, 4, 601, "member_profile", { name: "Bea" }, "d2"),
    eventoDe(carlos, 1, 4, 701, "member_profile", { name: "Carlos" }, "d2"),
  ]);
  return { ana, bea, carlos, libro, estado: foldHouse(libro) };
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
  libro.append("member_added", { personId: bea.personId, role: "editor" }, 600);
  // El nombre de Bea lo firma ella misma (con un `member_profile`).
  libro.merge([eventoDe(bea, 1, 3, 601, "member_profile", { name: "Bea" }, "d2")]);
  return { ana, bea, libro, estado: foldHouse(libro) };
}

Deno.test("un editor crea un gasto del catalogo", () => {
  const { ana, bea, carlos, libro, estado } = casaConGente();

  // Bea (editor) crea un gasto fijo de la casa.
  libro.merge([
    eventoDe(bea, 1, 4, 1_000, "expense_created", {
      expenseId: "g1",
      category: "fixed",
      name: "Luz",
      amountCents: 3000,
      frequency: "monthly",
      startPeriod: "2026-01",
    }),
  ]);

  const catalogo = foldExpenses(libro, estado);
  const gasto = catalogo.expenses["g1"];
  assertExists(gasto);
  assertEquals(gasto.category, "fixed");
  assertEquals(gasto.name, "Luz");
  assertEquals(gasto.amountCents, 3000);
  assertEquals(gasto.frequency, "monthly");
  assertEquals(gasto.startPeriod, "2026-01");
  assertEquals(gasto.active, true);
  assertEquals(gasto.responsibleMode, "all");
  // Un gasto que no es `assigned` no lleva reparto.
  assertEquals(gasto.allocations, []);
  // Y se creó cuando lo creó el evento.
  assertEquals(gasto.createdAt, 1_000);

  // Los responsables son los que participan (los tres), y todos pendientes.
  const responsables = gasto.responsibles.map((r) => r.personId).sort();
  assertEquals(responsables, [ana.personId, bea.personId, carlos.personId].sort());
  for (const responsable of gasto.responsibles) assertEquals(responsable.status, "pending");

  // Y el gasto tal y como lo ve quien pregunta.
  const fuera = expenseOut(gasto, estado);
  assertEquals(fuera.id, "g1");
  assertEquals(fuera.name, "Luz");
  assertEquals(fuera.amountCents, 3000);
  assertEquals(fuera.allocations, []);
  assertEquals(fuera.createdAt, new Date(1_000).toISOString());
  // En local no hay nombre de usuario: el de cada persona es la cadena vacía.
  assertEquals(fuera.responsibles.map((r) => r.username), ["", "", ""]);
  // Lo que el núcleo todavía no sabe (la corrección del nombre de lo pagado y
  // lo que se sugiere) viene vacío.
  assertEquals(fuera.pendingNameCorrection, null);
  assertEquals(fuera.suggestedAmountCents, null);
});

Deno.test("solo un editor o un admin toca el catalogo", () => {
  const ana = createPerson();
  const bea = createPerson();
  const carlos = createPerson();
  const dani = createPerson();
  const libro = new Book(LIBRO, ana.personId, "d1", ana.signingPublicKey, ana.signingKey, {
    [bea.personId]: bea.signingPublicKey,
    [carlos.personId]: carlos.signingPublicKey,
    [dani.personId]: dani.signingPublicKey,
  });
  libro.append("house_created", { name: "Casa" }, 500);
  libro.append("member_added", { personId: bea.personId, role: "editor" }, 600);
  libro.append("member_added", { personId: carlos.personId, role: "member" }, 700);
  // Carlos (que no es ni editor ni admin) intenta crear un gasto.
  libro.merge([
    eventoDe(carlos, 1, 4, 1_000, "expense_created", {
      expenseId: "g1",
      category: "fixed",
      name: "Luz",
      amountCents: 3000,
      frequency: "monthly",
      startPeriod: "2026-01",
    }),
  ]);

  const estado = foldHouse(libro);
  const catalogo = foldExpenses(libro, estado);
  // Su evento no cuenta: el catálogo sigue vacío.
  assertEquals(catalogo.expenses, {});
  assertEquals(libro.rejected.filter((r) => r.code === "not_editor").length, 1);

  // Y la regla: un member no puede, un editor y un admin sí.
  assertEquals(canEmitExpense(estado, "expense_created", carlos.personId, {}), "not_editor");
  assertEquals(canEmitExpense(estado, "expense_created", ana.personId, {}), true);
  assertEquals(canEmitExpense(estado, "expense_created", bea.personId, {}), true);
  // Y quien no es de la casa, tampoco.
  assertEquals(canEmitExpense(estado, "expense_created", dani.personId, {}), "not_member");
});

Deno.test("el reparto asignado solo admite gente de la casa", () => {
  const { ana, bea, libro, estado } = casaDeDos();
  const dani = createPerson();

  // Bea crea un gasto asignado: Ana paga una parte y Bea las tres.
  libro.merge([
    eventoDe(bea, 1, 3, 1_000, "expense_created", {
      expenseId: "g2",
      category: "assigned",
      name: "Cena",
      amountCents: 6000,
      frequency: "once",
      startPeriod: "2026-01",
      allocations: [
        { personId: ana.personId, weight: 1 },
        { personId: bea.personId, weight: 3 },
      ],
    }),
  ]);

  const catalogo = foldExpenses(libro, estado);
  const gasto = catalogo.expenses["g2"];
  assertExists(gasto);
  assertEquals(gasto.allocations.length, 2);
  const parteDeAna = gasto.allocations.find((a) => a.personId === ana.personId);
  assertExists(parteDeAna);
  assertEquals(parteDeAna.weight, 1);
  const parteDeBea = gasto.allocations.find((a) => a.personId === bea.personId);
  assertExists(parteDeBea);
  assertEquals(parteDeBea.weight, 3);

  // Los porcentajes: la suma de pesos es 4, así que Ana tiene 1/4 (25 %) y
  // Bea 3/4 (75 %). El reparto sale ordenado por `personId`.
  const fuera = expenseOut(gasto, estado);
  assertEquals(fuera.allocations.length, 2);
  const porcentajes = new Map(fuera.allocations.map((a) => [a.userId, a.percent]));
  assertEquals(porcentajes.get(ana.personId), 25);
  assertEquals(porcentajes.get(bea.personId), 75);
  // En local no hay nombre de usuario: el de cada persona es la cadena vacía.
  assertEquals(fuera.allocations.map((a) => a.username), ["", ""]);

  // Con una tercera persona que no es de la casa en el reparto: no cuenta.
  const conDani = casaDeDos();
  conDani.libro.merge([
    eventoDe(conDani.bea, 1, 3, 1_000, "expense_created", {
      expenseId: "g2",
      category: "assigned",
      name: "Cena",
      amountCents: 6000,
      frequency: "once",
      startPeriod: "2026-01",
      allocations: [
        { personId: conDani.ana.personId, weight: 1 },
        { personId: conDani.bea.personId, weight: 3 },
        { personId: dani.personId, weight: 1 },
      ],
    }),
  ]);
  const catalogoDeDani = foldExpenses(conDani.libro, conDani.estado);
  assertEquals(catalogoDeDani.expenses, {});
  assertEquals(
    conDani.libro.rejected.filter((r) => r.code === "allocation_not_member").length,
    1,
  );

  // Y con la misma persona repetida en el reparto: tampoco cuenta.
  const repetido = casaDeDos();
  repetido.libro.merge([
    eventoDe(repetido.bea, 1, 3, 1_000, "expense_created", {
      expenseId: "g2",
      category: "assigned",
      name: "Cena",
      amountCents: 6000,
      frequency: "once",
      startPeriod: "2026-01",
      allocations: [
        { personId: repetido.ana.personId, weight: 1 },
        { personId: repetido.ana.personId, weight: 2 },
      ],
    }),
  ]);
  const catalogoRepetido = foldExpenses(repetido.libro, repetido.estado);
  assertEquals(catalogoRepetido.expenses, {});
  assertEquals(
    repetido.libro.rejected.filter((r) => r.code === "allocation_not_member").length,
    1,
  );

  // Y el reparto de un gasto que no es `assigned` no se puede cambiar.
  const { ana: ana2, bea: bea2, libro: libro2, estado: estado2 } = casaConGente();
  libro2.merge([
    eventoDe(bea2, 1, 4, 1_000, "expense_created", {
      expenseId: "g1",
      category: "fixed",
      name: "Luz",
      amountCents: 3000,
      frequency: "monthly",
      startPeriod: "2026-01",
    }),
  ]);
  libro2.merge([
    eventoDe(bea2, 2, 5, 2_000, "allocations_updated", {
      expenseId: "g1",
      allocations: [{ personId: ana2.personId, weight: 1 }],
    }),
  ]);
  const catalogo2 = foldExpenses(libro2, estado2);
  assertEquals(catalogo2.expenses["g1"].allocations, []);
  assertEquals(libro2.rejected.filter((r) => r.code === "not_assigned").length, 1);
});

Deno.test("el gasto se cambia y se borra", () => {
  const { bea, libro, estado } = casaConGente();
  // Bea crea un gasto y lo cambia (el nombre, el importe y si está activo).
  libro.merge([
    eventoDe(bea, 1, 4, 1_000, "expense_created", {
      expenseId: "g1",
      category: "fixed",
      name: "Luz",
      amountCents: 3000,
      frequency: "monthly",
      startPeriod: "2026-01",
    }),
    eventoDe(bea, 2, 5, 2_000, "expense_updated", {
      expenseId: "g1",
      name: "Luz y agua",
      amountCents: 4500,
      active: false,
    }),
  ]);

  const catalogo = foldExpenses(libro, estado);
  const gasto = catalogo.expenses["g1"];
  assertExists(gasto);
  assertEquals(gasto.name, "Luz y agua");
  assertEquals(gasto.amountCents, 4500);
  assertEquals(gasto.active, false);
  // Lo que no viene en el cambio no se toca.
  assertEquals(gasto.category, "fixed");
  assertEquals(gasto.frequency, "monthly");
  assertEquals(gasto.startPeriod, "2026-01");

  // Y el gasto se borra del catálogo.
  libro.merge([
    eventoDe(bea, 3, 6, 3_000, "expense_deleted", { expenseId: "g1" }),
  ]);
  const despues = foldExpenses(libro, estado);
  assertEquals(Object.hasOwn(despues.expenses, "g1"), false);
});

Deno.test("un gasto que no existe no se cambia ni se borra", () => {
  const { bea, libro, estado } = casaConGente();
  libro.merge([
    eventoDe(bea, 1, 4, 1_000, "expense_updated", { expenseId: "nada", name: "Luz" }),
    eventoDe(bea, 2, 5, 2_000, "expense_deleted", { expenseId: "nada" }),
  ]);

  const catalogo = foldExpenses(libro, estado);
  assertEquals(catalogo.expenses, {});
  assertEquals(libro.rejected.filter((r) => r.code === "expense_not_found").length, 2);
});

Deno.test("la categoria de un gasto no se cambia", () => {
  const { bea, libro, estado } = casaConGente();
  libro.merge([
    eventoDe(bea, 1, 4, 1_000, "expense_created", {
      expenseId: "g1",
      category: "fixed",
      name: "Luz",
      amountCents: 3000,
      frequency: "monthly",
      startPeriod: "2026-01",
    }),
    eventoDe(bea, 2, 5, 2_000, "expense_updated", {
      expenseId: "g1",
      category: "variable",
    }),
  ]);

  const catalogo = foldExpenses(libro, estado);
  const gasto = catalogo.expenses["g1"];
  assertExists(gasto);
  // El gasto se queda con la categoría que tenía.
  assertEquals(gasto.category, "fixed");
  assertEquals(libro.rejected.filter((r) => r.code === "expense_not_found").length, 1);
});

Deno.test("el reparto solo es de los gastos asignados", () => {
  const { ana, bea, libro, estado } = casaDeDos();
  // Un gasto que no es `assigned` no puede traer reparto.
  libro.merge([
    eventoDe(bea, 1, 3, 1_000, "expense_created", {
      expenseId: "g1",
      category: "fixed",
      name: "Luz",
      amountCents: 3000,
      frequency: "monthly",
      startPeriod: "2026-01",
      allocations: [{ personId: ana.personId, weight: 1 }],
    }),
  ]);
  // Y un `assigned` lo necesita.
  const { bea: bea2, libro: libro2, estado: estado2 } = casaDeDos();
  libro2.merge([
    eventoDe(bea2, 1, 3, 1_000, "expense_created", {
      expenseId: "g2",
      category: "assigned",
      name: "Cena",
      amountCents: 6000,
      frequency: "once",
      startPeriod: "2026-01",
    }),
  ]);

  const catalogo = foldExpenses(libro, estado);
  assertEquals(catalogo.expenses, {});
  assertEquals(libro.rejected.filter((r) => r.code === "not_assigned").length, 1);

  const catalogo2 = foldExpenses(libro2, estado2);
  assertEquals(catalogo2.expenses, {});
  assertEquals(libro2.rejected.filter((r) => r.code === "not_assigned").length, 1);

  // Y tampoco se le puede cambiar el reparto a un gasto que no es `assigned`.
  const { ana: ana3, bea: bea3, libro: libro3, estado: estado3 } = casaConGente();
  libro3.merge([
    eventoDe(bea3, 1, 4, 1_000, "expense_created", {
      expenseId: "g1",
      category: "fixed",
      name: "Luz",
      amountCents: 3000,
      frequency: "monthly",
      startPeriod: "2026-01",
    }),
    eventoDe(bea3, 2, 5, 2_000, "expense_updated", {
      expenseId: "g1",
      allocations: [{ personId: ana3.personId, weight: 1 }],
    }),
  ]);
  const catalogo3 = foldExpenses(libro3, estado3);
  assertEquals(catalogo3.expenses["g1"].allocations, []);
  assertEquals(libro3.rejected.filter((r) => r.code === "not_assigned").length, 1);
});

Deno.test("el reparto de un gasto asignado se sustituye entero", () => {
  const { ana, bea, libro, estado } = casaDeDos();
  libro.merge([
    eventoDe(bea, 1, 3, 1_000, "expense_created", {
      expenseId: "g2",
      category: "assigned",
      name: "Cena",
      amountCents: 6000,
      frequency: "once",
      startPeriod: "2026-01",
      allocations: [
        { personId: ana.personId, weight: 1 },
        { personId: bea.personId, weight: 3 },
      ],
    }),
    eventoDe(bea, 2, 4, 2_000, "allocations_updated", {
      expenseId: "g2",
      allocations: [{ personId: ana.personId, weight: 1 }],
    }),
  ]);

  const catalogo = foldExpenses(libro, estado);
  const gasto = catalogo.expenses["g2"];
  assertExists(gasto);
  // El reparto nuevo sustituye al viejo entero.
  assertEquals(gasto.allocations.length, 1);
  assertEquals(gasto.allocations[0].personId, ana.personId);
  assertEquals(gasto.allocations[0].weight, 1);
  // Y su porcentaje se rehace con el reparto nuevo.
  const fuera = expenseOut(gasto, estado);
  assertEquals(fuera.allocations.length, 1);
  assertEquals(fuera.allocations[0].percent, 100);
});

Deno.test("los responsables solo son de los fijos y los variables", () => {
  const dani = createPerson();
  const { ana, bea, libro, estado } = casaDeDos();
  // Un `assigned` no lleva responsables: los tiene en su reparto.
  libro.merge([
    eventoDe(bea, 1, 3, 1_000, "expense_created", {
      expenseId: "g2",
      category: "assigned",
      name: "Cena",
      amountCents: 6000,
      frequency: "once",
      startPeriod: "2026-01",
      allocations: [{ personId: ana.personId, weight: 1 }],
      responsibles: [ana.personId],
    }),
  ]);
  const catalogo = foldExpenses(libro, estado);
  assertEquals(catalogo.expenses, {});
  assertEquals(libro.rejected.filter((r) => r.code === "not_assigned").length, 1);

  // Un fijo sí: el gasto es de los elegidos y todos nacen pendientes.
  const { ana: ana2, bea: bea2, libro: libro2, estado: estado2 } = casaConGente();
  libro2.merge([
    eventoDe(bea2, 1, 4, 1_000, "expense_created", {
      expenseId: "g1",
      category: "fixed",
      name: "Luz",
      amountCents: 3000,
      frequency: "monthly",
      startPeriod: "2026-01",
      responsibles: [ana2.personId],
    }),
  ]);
  const catalogo2 = foldExpenses(libro2, estado2);
  const gasto = catalogo2.expenses["g1"];
  assertExists(gasto);
  assertEquals(gasto.responsibleMode, "chosen");
  assertEquals(gasto.responsibles.length, 1);
  assertEquals(gasto.responsibles[0].personId, ana2.personId);
  assertEquals(gasto.responsibles[0].status, "pending");

  // En los responsables solo puede haber gente de la casa.
  const { bea: bea3, libro: libro3, estado: estado3 } = casaConGente();
  libro3.merge([
    eventoDe(bea3, 1, 4, 1_000, "expense_created", {
      expenseId: "g1",
      category: "fixed",
      name: "Luz",
      amountCents: 3000,
      frequency: "monthly",
      startPeriod: "2026-01",
      responsibles: [dani.personId],
    }),
  ]);
  const catalogo3 = foldExpenses(libro3, estado3);
  assertEquals(catalogo3.expenses, {});
  assertEquals(
    libro3.rejected.filter((r) => r.code === "responsible_not_member").length,
    1,
  );

  // Y tampoco puede haber alguien repetido.
  const { ana: ana4, bea: bea4, libro: libro4, estado: estado4 } = casaConGente();
  libro4.merge([
    eventoDe(bea4, 1, 4, 1_000, "expense_created", {
      expenseId: "g1",
      category: "fixed",
      name: "Luz",
      amountCents: 3000,
      frequency: "monthly",
      startPeriod: "2026-01",
      responsibles: [ana4.personId, ana4.personId],
    }),
  ]);
  const catalogo4 = foldExpenses(libro4, estado4);
  assertEquals(catalogo4.expenses, {});
  assertEquals(
    libro4.rejected.filter((r) => r.code === "responsible_not_member").length,
    1,
  );

  // Y un `assigned` tampoco puede tenerlos al cambiarlo.
  const { ana: ana5, bea: bea5, libro: libro5, estado: estado5 } = casaDeDos();
  libro5.merge([
    eventoDe(bea5, 1, 3, 1_000, "expense_created", {
      expenseId: "g2",
      category: "assigned",
      name: "Cena",
      amountCents: 6000,
      frequency: "once",
      startPeriod: "2026-01",
      allocations: [{ personId: ana5.personId, weight: 1 }],
    }),
    eventoDe(bea5, 2, 4, 2_000, "expense_updated", {
      expenseId: "g2",
      responsibles: [ana5.personId],
    }),
  ]);
  const catalogo5 = foldExpenses(libro5, estado5);
  const gasto5 = catalogo5.expenses["g2"];
  assertExists(gasto5);
  // El gasto se queda con los responsables que tenía.
  assertEquals(gasto5.responsibleMode, "all");
  assertEquals(gasto5.responsibles.length, 2);
  assertEquals(libro5.rejected.filter((r) => r.code === "not_assigned").length, 1);

  // Ni siquiera con `null` (que es volver al modo "all"): un `assigned` lleva
  // su reparto, no responsables.
  const { ana: ana6, bea: bea6, libro: libro6, estado: estado6 } = casaDeDos();
  libro6.merge([
    eventoDe(bea6, 1, 3, 1_000, "expense_created", {
      expenseId: "g2",
      category: "assigned",
      name: "Cena",
      amountCents: 6000,
      frequency: "once",
      startPeriod: "2026-01",
      allocations: [{ personId: ana6.personId, weight: 1 }],
    }),
    eventoDe(bea6, 2, 4, 2_000, "expense_updated", {
      expenseId: "g2",
      responsibles: null,
    }),
  ]);
  const catalogo6 = foldExpenses(libro6, estado6);
  const gasto6 = catalogo6.expenses["g2"];
  assertExists(gasto6);
  assertEquals(gasto6.responsibleMode, "all");
  assertEquals(libro6.rejected.filter((r) => r.code === "not_assigned").length, 1);
});

Deno.test("el margen solo es de los variables y va de dos en dos", () => {
  // Un gasto que no es variable no lleva margen.
  const { bea, libro, estado } = casaConGente();
  libro.merge([
    eventoDe(bea, 1, 4, 1_000, "expense_created", {
      expenseId: "g1",
      category: "fixed",
      name: "Luz",
      amountCents: 3000,
      frequency: "monthly",
      startPeriod: "2026-01",
      estimateMinCents: 2000,
      estimateMaxCents: 4000,
    }),
  ]);
  // Y el margen va de dos en dos.
  const { bea: bea2, libro: libro2, estado: estado2 } = casaConGente();
  libro2.merge([
    eventoDe(bea2, 1, 4, 1_000, "expense_created", {
      expenseId: "g2",
      category: "variable",
      name: "Comida",
      amountCents: 5000,
      frequency: "monthly",
      startPeriod: "2026-01",
      estimateMinCents: 3000,
    }),
  ]);
  // Y un variable con los dos sí lo tiene.
  const { bea: bea3, libro: libro3, estado: estado3 } = casaConGente();
  libro3.merge([
    eventoDe(bea3, 1, 4, 1_000, "expense_created", {
      expenseId: "g3",
      category: "variable",
      name: "Comida",
      amountCents: 5000,
      frequency: "monthly",
      startPeriod: "2026-01",
      estimateMinCents: 3000,
      estimateMaxCents: 7000,
    }),
  ]);

  const catalogo = foldExpenses(libro, estado);
  assertEquals(catalogo.expenses, {});
  assertEquals(libro.rejected.filter((r) => r.code === "not_assigned").length, 1);

  const catalogo2 = foldExpenses(libro2, estado2);
  assertEquals(catalogo2.expenses, {});
  assertEquals(libro2.rejected.filter((r) => r.code === "not_assigned").length, 1);

  const catalogo3 = foldExpenses(libro3, estado3);
  const gasto = catalogo3.expenses["g3"];
  assertExists(gasto);
  assertEquals(gasto.estimateMinCents, 3000);
  assertEquals(gasto.estimateMaxCents, 7000);
});

Deno.test("un gasto con datos que no valen no cuenta", () => {
  const { bea, libro, estado } = casaConGente();
  libro.merge([
    // Un importe que no es un entero de céntimos.
    eventoDe(bea, 1, 4, 1_000, "expense_created", {
      expenseId: "g1",
      category: "fixed",
      name: "Luz",
      amountCents: 30.5,
      frequency: "monthly",
      startPeriod: "2026-01",
    }),
    // Una categoría que no es de las tres.
    eventoDe(bea, 2, 5, 2_000, "expense_created", {
      expenseId: "g2",
      category: "puntual",
      name: "Luz",
      amountCents: 3000,
      frequency: "monthly",
      startPeriod: "2026-01",
    }),
    // Un importe que no puede ser.
    eventoDe(bea, 3, 6, 3_000, "expense_created", {
      expenseId: "g3",
      category: "fixed",
      name: "Luz",
      amountCents: -100,
      frequency: "monthly",
      startPeriod: "2026-01",
    }),
  ]);

  const catalogo = foldExpenses(libro, estado);
  assertEquals(catalogo.expenses, {});
  assertEquals(libro.rejected.filter((r) => r.code === "expense_not_found").length, 3);
});

Deno.test("un gasto con un id que ya esta no cuenta", () => {
  const { bea, libro, estado } = casaConGente();
  libro.merge([
    eventoDe(bea, 1, 4, 1_000, "expense_created", {
      expenseId: "g1",
      category: "fixed",
      name: "Luz",
      amountCents: 3000,
      frequency: "monthly",
      startPeriod: "2026-01",
    }),
    // El mismo id otra vez: el catálogo ya tiene un gasto con ese id.
    eventoDe(bea, 2, 5, 2_000, "expense_created", {
      expenseId: "g1",
      category: "fixed",
      name: "Agua",
      amountCents: 1000,
      frequency: "monthly",
      startPeriod: "2026-01",
    }),
  ]);

  const catalogo = foldExpenses(libro, estado);
  const gasto = catalogo.expenses["g1"];
  assertExists(gasto);
  // El primero se queda; el segundo no cuenta.
  assertEquals(gasto.name, "Luz");
  assertEquals(libro.rejected.filter((r) => r.code === "expense_not_found").length, 1);
});

Deno.test("los responsables de un gasto se cambian", () => {
  const dani = createPerson();
  const { ana, bea, libro, estado } = casaConGente();
  // Con responsables de la casa, el gasto pasa a ser de los elegidos.
  libro.merge([
    eventoDe(bea, 1, 4, 1_000, "expense_created", {
      expenseId: "g1",
      category: "fixed",
      name: "Luz",
      amountCents: 3000,
      frequency: "monthly",
      startPeriod: "2026-01",
    }),
    eventoDe(bea, 2, 5, 2_000, "expense_updated", {
      expenseId: "g1",
      responsibles: [ana.personId],
    }),
  ]);

  const catalogo = foldExpenses(libro, estado);
  const gasto = catalogo.expenses["g1"];
  assertExists(gasto);
  assertEquals(gasto.responsibleMode, "chosen");
  assertEquals(gasto.responsibles.length, 1);
  assertEquals(gasto.responsibles[0].personId, ana.personId);
  assertEquals(gasto.responsibles[0].status, "pending");

  // Y con alguien que no es de la casa, el cambio no cuenta: los responsables
  // se quedan como estaban.
  const { bea: bea2, libro: libro2, estado: estado2 } = casaConGente();
  libro2.merge([
    eventoDe(bea2, 1, 4, 1_000, "expense_created", {
      expenseId: "g1",
      category: "fixed",
      name: "Luz",
      amountCents: 3000,
      frequency: "monthly",
      startPeriod: "2026-01",
    }),
    eventoDe(bea2, 2, 5, 2_000, "expense_updated", {
      expenseId: "g1",
      responsibles: [dani.personId],
    }),
  ]);

  const catalogo2 = foldExpenses(libro2, estado2);
  const gasto2 = catalogo2.expenses["g1"];
  assertExists(gasto2);
  assertEquals(gasto2.responsibleMode, "all");
  assertEquals(gasto2.responsibles.length, 3);
  assertEquals(
    libro2.rejected.filter((r) => r.code === "responsible_not_member").length,
    1,
  );

  // Y con `null` (volver al modo "all"): los responsables son los que participan.
  const { ana: ana3, bea: bea3, libro: libro3, estado: estado3 } = casaConGente();
  libro3.merge([
    eventoDe(bea3, 1, 4, 1_000, "expense_created", {
      expenseId: "g1",
      category: "fixed",
      name: "Luz",
      amountCents: 3000,
      frequency: "monthly",
      startPeriod: "2026-01",
      responsibles: [ana3.personId],
    }),
    eventoDe(bea3, 2, 5, 2_000, "expense_updated", {
      expenseId: "g1",
      responsibles: null,
    }),
  ]);

  const catalogo3 = foldExpenses(libro3, estado3);
  const gasto3 = catalogo3.expenses["g1"];
  assertExists(gasto3);
  assertEquals(gasto3.responsibleMode, "all");
  assertEquals(gasto3.responsibles.length, 3);
  // Y el cambio no se rechaza (los eventos de la casa sí, que no son de este
  // módulo).
  assertEquals(
    libro3.rejected.filter((r) => r.code === "responsible_not_member" || r.code === "not_assigned")
      .length,
    0,
  );
});

Deno.test("el reparto de un gasto se cambia con el gasto", () => {
  const dani = createPerson();
  const { ana, bea, libro, estado } = casaDeDos();
  // El reparto nuevo sustituye al viejo entero.
  libro.merge([
    eventoDe(bea, 1, 3, 1_000, "expense_created", {
      expenseId: "g2",
      category: "assigned",
      name: "Cena",
      amountCents: 6000,
      frequency: "once",
      startPeriod: "2026-01",
      allocations: [
        { personId: ana.personId, weight: 1 },
        { personId: bea.personId, weight: 3 },
      ],
    }),
    eventoDe(bea, 2, 4, 2_000, "expense_updated", {
      expenseId: "g2",
      allocations: [{ personId: ana.personId, weight: 1 }],
    }),
  ]);

  const catalogo = foldExpenses(libro, estado);
  const gasto = catalogo.expenses["g2"];
  assertExists(gasto);
  assertEquals(gasto.allocations.length, 1);
  assertEquals(gasto.allocations[0].personId, ana.personId);

  // Y el reparto nuevo tiene que ser de gente de la casa.
  const { ana: ana2, bea: bea2, libro: libro2, estado: estado2 } = casaDeDos();
  libro2.merge([
    eventoDe(bea2, 1, 3, 1_000, "expense_created", {
      expenseId: "g2",
      category: "assigned",
      name: "Cena",
      amountCents: 6000,
      frequency: "once",
      startPeriod: "2026-01",
      allocations: [{ personId: ana2.personId, weight: 1 }],
    }),
    eventoDe(bea2, 2, 4, 2_000, "expense_updated", {
      expenseId: "g2",
      allocations: [{ personId: dani.personId, weight: 1 }],
    }),
  ]);

  const catalogo2 = foldExpenses(libro2, estado2);
  const gasto2 = catalogo2.expenses["g2"];
  assertExists(gasto2);
  // El reparto se queda como estaba.
  assertEquals(gasto2.allocations.length, 1);
  assertEquals(gasto2.allocations[0].personId, ana2.personId);
  assertEquals(
    libro2.rejected.filter((r) => r.code === "allocation_not_member").length,
    1,
  );
});

Deno.test("un evento que no se conoce no cuenta", () => {
  const { bea, libro, estado } = casaConGente();
  // Un evento de un tipo que este catálogo no conoce (qué tipos hay lo decide
  // otra cosa): no cuenta y se apunta por qué.
  libro.merge([
    eventoDe(bea, 1, 4, 1_000, "charge_created", { expenseId: "g1" }),
  ]);

  const catalogo = foldExpenses(libro, estado);
  assertEquals(catalogo.expenses, {});
  // Los eventos de la casa tampoco son de este módulo: también se rechazan.
  assertEquals(
    libro.rejected.filter((r) => r.code === "unknown_kind" && r.event.kind === "charge_created")
      .length,
    1,
  );
});

Deno.test("el margen no se pone en un gasto que no es variable", () => {
  const { bea, libro, estado } = casaConGente();
  // Bea crea un gasto fijo (que no lleva margen) y luego le quiere poner margen.
  libro.merge([
    eventoDe(bea, 1, 4, 1_000, "expense_created", {
      expenseId: "g1",
      category: "fixed",
      name: "Luz",
      amountCents: 3000,
      frequency: "monthly",
      startPeriod: "2026-01",
    }),
    eventoDe(bea, 2, 5, 2_000, "expense_updated", {
      expenseId: "g1",
      estimateMinCents: 2000,
      estimateMaxCents: 4000,
    }),
  ]);

  const catalogo = foldExpenses(libro, estado);
  const gasto = catalogo.expenses["g1"];
  assertExists(gasto);
  // El margen no se pone: el cambio no cuenta y el gasto se queda sin margen.
  assertEquals(gasto.estimateMinCents, null);
  assertEquals(gasto.estimateMaxCents, null);
  assertEquals(libro.rejected.filter((r) => r.code === "not_assigned").length, 1);
});

Deno.test("el reparto se reparte con dos decimales", () => {
  const { ana, bea, carlos, libro, estado } = casaConGente();
  // Los tres pesan lo mismo: a cada uno le toca un tercio.
  libro.merge([
    eventoDe(bea, 1, 4, 1_000, "expense_created", {
      expenseId: "g1",
      category: "assigned",
      name: "Cena",
      amountCents: 9000,
      frequency: "once",
      startPeriod: "2026-01",
      allocations: [
        { personId: ana.personId, weight: 1 },
        { personId: bea.personId, weight: 1 },
        { personId: carlos.personId, weight: 1 },
      ],
    }),
  ]);

  const catalogo = foldExpenses(libro, estado);
  const gasto = catalogo.expenses["g1"];
  assertExists(gasto);
  // Un tercio es 33,333... %: con dos decimales, 33,33 % (no 33 %).
  assertEquals(gasto.allocations.map((a) => a.percent), [33.33, 33.33, 33.33]);

  // Y lo mismo en la salida, que recalcula el porcentaje con los pesos.
  const fuera = expenseOut(gasto, estado);
  const porcentajes = new Map(fuera.allocations.map((a) => [a.userId, a.percent]));
  assertEquals(porcentajes.get(ana.personId), 33.33);
  assertEquals(porcentajes.get(bea.personId), 33.33);
  assertEquals(porcentajes.get(carlos.personId), 33.33);
});

Deno.test("el reparto y los responsables salen ordenados por persona", () => {
  // Los ids son fijos: el orden de las listas se comprueba sin depender de lo
  // que dé la suerte.
  const ana = personaConId("p1");
  const bea = personaConId("p2");
  const carlos = personaConId("p3");
  const libro = new Book(LIBRO, ana.personId, "d1", ana.signingPublicKey, ana.signingKey, {
    [bea.personId]: bea.signingPublicKey,
    [carlos.personId]: carlos.signingPublicKey,
  });
  libro.append("house_created", { name: "Casa" }, 500);
  libro.append("member_added", { personId: bea.personId, role: "editor" }, 600);
  libro.append("member_added", { personId: carlos.personId, role: "member" }, 700);
  const estado = foldHouse(libro);

  // El reparto y los responsables van en los eventos en desorden.
  libro.merge([
    eventoDe(bea, 1, 4, 1_000, "expense_created", {
      expenseId: "g1",
      category: "assigned",
      name: "Cena",
      amountCents: 6000,
      frequency: "once",
      startPeriod: "2026-01",
      allocations: [
        { personId: "p3", weight: 1 },
        { personId: "p1", weight: 1 },
        { personId: "p2", weight: 1 },
      ],
    }),
    eventoDe(bea, 2, 5, 2_000, "expense_created", {
      expenseId: "g2",
      category: "fixed",
      name: "Luz",
      amountCents: 3000,
      frequency: "monthly",
      startPeriod: "2026-01",
      responsibles: ["p3", "p1", "p2"],
    }),
  ]);

  const catalogo = foldExpenses(libro, estado);
  const asignado = catalogo.expenses["g1"];
  assertExists(asignado);
  const fijo = catalogo.expenses["g2"];
  assertExists(fijo);

  // Pero al salir, el reparto va ordenado por persona.
  const fueraAsignado = expenseOut(asignado, estado);
  assertEquals(fueraAsignado.allocations.map((a) => a.userId), ["p1", "p2", "p3"]);
  // Y los responsables también.
  const fueraFijo = expenseOut(fijo, estado);
  assertEquals(fueraFijo.responsibles.map((r) => r.userId), ["p1", "p2", "p3"]);
});

Deno.test("el gasto sale con el nombre de sus miembros", () => {
  const { ana, bea, carlos, libro, estado } = casaConGente();
  libro.merge([
    eventoDe(bea, 1, 4, 1_000, "expense_created", {
      expenseId: "g1",
      category: "assigned",
      name: "Cena",
      amountCents: 6000,
      frequency: "once",
      startPeriod: "2026-01",
      allocations: [
        { personId: ana.personId, weight: 1 },
        { personId: bea.personId, weight: 3 },
      ],
    }),
    eventoDe(bea, 2, 5, 2_000, "expense_created", {
      expenseId: "g2",
      category: "fixed",
      name: "Luz",
      amountCents: 3000,
      frequency: "monthly",
      startPeriod: "2026-01",
    }),
  ]);

  const catalogo = foldExpenses(libro, estado);
  // El reparto sale con el nombre de cada persona de la casa.
  const fuera = expenseOut(catalogo.expenses["g1"], estado);
  const reparto = new Map(fuera.allocations.map((a) => [a.userId, a.name]));
  assertEquals(reparto.get(bea.personId), "Bea");
  // Y de quien no se sabe el nombre (la que creó la casa), la cadena vacía.
  assertEquals(reparto.get(ana.personId), "");
  // En local no hay nombre de usuario: el de cada persona es la cadena vacía.
  assertEquals(fuera.allocations.map((a) => a.username), ["", ""]);

  // Y lo mismo con los responsables del gasto fijo.
  const fueraFijo = expenseOut(catalogo.expenses["g2"], estado);
  const responsables = new Map(fueraFijo.responsibles.map((r) => [r.userId, r.name]));
  assertEquals(responsables.get(bea.personId), "Bea");
  assertEquals(responsables.get(carlos.personId), "Carlos");
  assertEquals(responsables.get(ana.personId), "");
  // Y tampoco hay nombre de usuario en los responsables.
  assertEquals(fueraFijo.responsibles.map((r) => r.username), ["", "", ""]);
});

Deno.test("el estado vacio del catalogo es nuevo cada vez", () => {
  const uno = emptyExpenseState();
  const otro = emptyExpenseState();
  // Cada llamada da un estado nuevo (y su mapa de gastos, también).
  assertNotStrictEquals(uno, otro);
  assertNotStrictEquals(uno.expenses, otro.expenses);

  // Meter un gasto en uno no toca el otro.
  const { bea, libro, estado } = casaConGente();
  libro.merge([
    eventoDe(bea, 1, 4, 1_000, "expense_created", {
      expenseId: "g1",
      category: "fixed",
      name: "Luz",
      amountCents: 3000,
      frequency: "monthly",
      startPeriod: "2026-01",
    }),
  ]);
  const plegado = foldExpenses(libro, estado);
  const gasto = plegado.expenses["g1"];
  assertExists(gasto);
  uno.expenses["g1"] = gasto;
  assertEquals(Object.keys(uno.expenses), ["g1"]);
  assertEquals(Object.keys(otro.expenses), []);
});

Deno.test("el reductor devuelve el estado y no muta el de antes", () => {
  const ana = createPerson();
  const bea = createPerson();
  const libro = new LibroConInicial(
    LIBRO,
    ana.personId,
    "d1",
    ana.signingPublicKey,
    ana.signingKey,
    {
      [bea.personId]: bea.signingPublicKey,
    },
  );
  libro.append("house_created", { name: "Casa" }, 500);
  libro.append("member_added", { personId: bea.personId, role: "editor" }, 600);
  const estado = foldHouse(libro);
  libro.merge([
    eventoDe(bea, 1, 4, 1_000, "expense_created", {
      expenseId: "g1",
      category: "fixed",
      name: "Luz",
      amountCents: 3000,
      frequency: "monthly",
      startPeriod: "2026-01",
    }),
  ]);

  const catalogo = foldExpenses(libro, estado);
  const gasto = catalogo.expenses["g1"];
  assertExists(gasto);

  // El estado con el que empezó el plegado (el que recibió el reductor) se
  // queda como estaba: sigue sin el gasto.
  const inicial = libro.iniciales[libro.iniciales.length - 1];
  esEstadoDeGastos(inicial);
  assertEquals(Object.keys(inicial.expenses), []);
  // Y el plegado devuelve un estado nuevo, no el de antes.
  assertNotStrictEquals(catalogo, inicial);
});

// Los eventos de una **versión más nueva**: los que esta versión no conoce (su
// `kind` no está en el registro) no son rechazos, se guardan, no cuentan y no
// salen en el historial. Y al revés: un campo **de más** en los datos de un
// suceso no lo rechaza: se ignora.
// Estos tests son **sin servidor** y **sin red**: solo el libro en memoria.
import { assertEquals, assertExists } from "@std/assert";
import {
  Book,
  createLocalClient,
  createMemoryStore,
  createPerson,
  foldCharges,
  foldContributions,
  foldExpenses,
  foldHouse,
  foldMe,
  foldPayments,
  foldPurchases,
  history,
  houseBookName,
  isNewerKind,
  meBookName,
  newerEventsOf,
  signEvent,
} from "../mod.ts";
import type { Event, Person } from "../mod.ts";

/**
 * El reloj de estos tests: un instante **fijo** (el módulo no mira el reloj).
 */
const AHORA = new Date("2026-12-15T10:00:00Z").getTime();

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
  libro = LIBRO,
): Event {
  return signEvent(
    {
      v: 1,
      id: crypto.randomUUID(),
      book: libro,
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

/** El `code` con el que el libro ha rechazado un evento (si lo rechazó). */
function codeDe(libro: Book, evento: Event): string | undefined {
  return libro.rejected.find((rechazo) => rechazo.event.id === evento.id)?.code;
}

/**
 * La casa de Ana (admin y tesorera), Bea (editor) y Carlos (member): el libro
 * y el estado de la casa.
 */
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
  return { ana, bea, carlos, libro, estado: foldHouse(libro) };
}

Deno.test("los eventos de una version mas nueva no son rechazos", async () => {
  const ana = createPerson();
  const store = createMemoryStore();
  const client = createLocalClient({ store, person: ana, now: () => AHORA });
  // La casa de Ana (con su `house_created`, que sí cuenta).
  const casa = await client.houses.create("Piso");
  const nombre = houseBookName(casa.id);
  const eventosDeLaCasa = await store.loadEvents(nombre);

  // El suceso de una versión más nueva: un `kind` que esta versión no conoce.
  const libro = new Book(nombre, ana.personId, "d1", ana.signingPublicKey, ana.signingKey);
  const foto = libro.append("photo_added", { photoId: "f1" }, AHORA);
  const otra = libro.append("photo_shared", { photoId: "f1", with: "alguien" }, AHORA + 1);
  // Y va al libro de la casa (como si lo trajera otra versión).
  await store.saveEvents(nombre, [...eventosDeLaCasa, foto, otra]);

  // No es un rechazo: no sale entre «tus cambios que no han contado».
  assertEquals(await client.history.myRejected(casa.id), []);

  // Y el libro de la casa, con el suceso dentro.
  const libroDeLaCasa = new Book(
    nombre,
    ana.personId,
    "d1",
    ana.signingPublicKey,
    ana.signingKey,
  );
  libroDeLaCasa.merge(await store.loadEvents(nombre));
  // Se cuenta como «de una versión más nueva»: solo sus ids.
  assertEquals(newerEventsOf(nombre, libroDeLaCasa.known()), [foto.id, otra.id]);
  // Y en el orden de los eventos que se le dan (no se ordenan por id).
  assertEquals(
    newerEventsOf(nombre, [...libroDeLaCasa.known()].reverse()),
    [otra.id, foto.id],
  );

  // El registro: este `kind` no lo conoce esta versión (en la casa), pero el
  // gasto sí (y en el libro propio el gasto sería uno nuevo).
  assertEquals(isNewerKind("house", "photo_added"), true);
  assertEquals(isNewerKind("house", "expense_created"), false);
  assertEquals(isNewerKind("me", "expense_created"), true);

  // Por dentro sigue igual: el reductor de la casa no lo cuenta y lo apunta con
  // su `code` (lo nuevo es mirarlo contra el registro, no contra cada reductor).
  const estado = foldHouse(libroDeLaCasa);
  assertEquals(libroDeLaCasa.rejected.length, 2);
  assertEquals(libroDeLaCasa.rejected[0].code, "unknown_kind");
  assertEquals(libroDeLaCasa.rejected[0].event.id, foto.id);
  assertEquals(libroDeLaCasa.rejected[1].code, "unknown_kind");
  assertEquals(libroDeLaCasa.rejected[1].event.id, otra.id);

  // Y el estado es el mismo que si el suceso no estuviera: no cuenta (pero se
  // queda en el libro: no se pierde).
  const solo = new Book(nombre, ana.personId, "d1", ana.signingPublicKey, ana.signingKey);
  solo.merge(eventosDeLaCasa);
  assertEquals(estado, foldHouse(solo));
  assertEquals(libroDeLaCasa.all().some((evento) => evento.id === foto.id), true);
});

Deno.test("un campo de mas no rechaza el evento", () => {
  const { ana, bea, carlos, libro, estado } = casaConGente();

  // El gasto con un campo de más: cuenta (el campo que no se conoce se ignora).
  const gasto = eventoDe(bea, 1, 4, 1_000, "expense_created", {
    expenseId: "g1",
    category: "fixed",
    name: "Luz",
    amountCents: 9000,
    frequency: "monthly",
    startPeriod: "2026-12",
    // Un campo que esta versión no conoce.
    _futuro: 1,
  });
  libro.merge([gasto]);
  const catalogo = foldExpenses(libro, estado);
  assertExists(catalogo.expenses["g1"]);
  assertEquals(codeDe(libro, gasto), undefined);

  // Y su cambio, también con un campo de más.
  const cambio = eventoDe(bea, 2, 7, 2_000, "expense_updated", {
    expenseId: "g1",
    name: "Luz y agua",
    _futuro: 1,
  });
  libro.merge([cambio]);
  const catalogo2 = foldExpenses(libro, estado);
  assertEquals(catalogo2.expenses["g1"].name, "Luz y agua");
  assertEquals(codeDe(libro, cambio), undefined);

  // El `category` de más no puede cambiar la categoría del gasto: se ignora.
  const misma = eventoDe(bea, 3, 8, 3_000, "expense_updated", {
    expenseId: "g1",
    category: "fixed",
  });
  libro.merge([misma]);
  const catalogo3 = foldExpenses(libro, estado);
  assertEquals(catalogo3.expenses["g1"].category, "fixed");
  assertEquals(codeDe(libro, misma), undefined);

  // Y uno que quiere cambiarla no cuenta: la categoría de un gasto no se cambia.
  const otra = eventoDe(bea, 4, 9, 4_000, "expense_updated", {
    expenseId: "g1",
    category: "variable",
  });
  libro.merge([otra]);
  const catalogo4 = foldExpenses(libro, estado);
  assertEquals(catalogo4.expenses["g1"].category, "fixed");
  assertEquals(codeDe(libro, otra), "expense_not_found");

  // La aportación con un campo de más: cuenta.
  const aportacion = eventoDe(carlos, 1, 5, 1_000, "contribution_created", {
    contributionId: "a1",
    amountCents: 5000,
    _futuro: 1,
  });
  libro.merge([aportacion]);
  const aportaciones = foldContributions(libro, estado);
  assertExists(aportaciones.contributions["a1"]);
  assertEquals(codeDe(libro, aportacion), undefined);

  // El pago con un campo de más: cuenta (lo paga el bote, que es de Ana, la
  // tesorera).
  const pago = eventoDe(ana, 4, 6, 2_000, "payment_created", {
    paymentId: "p1",
    chargeIds: ["g1:2026-12"],
    payers: [{ userId: null, amountCents: 9000 }],
    paidAt: "2026-12-15",
    _futuro: 1,
  });
  libro.merge([pago]);
  const cargos = foldCharges(libro, estado, catalogo, AHORA, {});
  const pagos = foldPayments(libro, estado, cargos);
  assertExists(pagos.payments["p1"]);
  assertEquals(codeDe(libro, pago), undefined);

  // El cargo suelto de una compra con un campo de más: cuenta.
  const compra = eventoDe(bea, 5, 10, 5_000, "charge_created", {
    chargeId: "suelto:2026-12",
    name: "Productos de limpieza",
    category: "assigned",
    amountCents: 3000,
    period: "2026-12",
    allocations: [
      { personId: ana.personId, weight: 1 },
      { personId: bea.personId, weight: 1 },
    ],
    _futuro: 1,
  });
  libro.merge([compra]);
  const cargos2 = foldCharges(libro, estado, catalogo, AHORA, {});
  assertExists(cargos2.charges["suelto:2026-12"]);
  const compras = foldPurchases(libro, estado, cargos2, pagos);
  assertEquals(codeDe(libro, compra), undefined);
  assertEquals(Object.keys(compras.purchases).length, 0);

  // Y el libro propio: un contacto y una deuda con un campo de más: cuentan.
  const propio = new Book(
    meBookName(ana.personId),
    ana.personId,
    "d1",
    ana.signingPublicKey,
    ana.signingKey,
  );
  propio.append("contact_created", { contactId: "c-1", name: "Mamá", _futuro: 1 }, AHORA);
  propio.append(
    "debt_created",
    {
      debtId: "d-1",
      direction: "owes_me",
      counterpartyId: "c-1",
      amountCents: 4500,
      _futuro: 1,
    },
    AHORA + 1,
  );
  const cuenta = foldMe(propio);
  assertExists(cuenta.contacts["c-1"]);
  assertExists(cuenta.debts["d-1"]);
  assertEquals(propio.rejected.length, 0);
});

Deno.test("un evento de una version mas nueva no sale en el historial", () => {
  const ana = createPerson();
  // El libro de la casa: Ana la crea, crea un gasto y escribe un suceso de una
  // versión más nueva (un `kind` que esta versión no conoce).
  const libro = new Book(LIBRO, ana.personId, "d1", ana.signingPublicKey, ana.signingKey);
  libro.append("house_created", { name: "Casa" }, 500);
  libro.append("expense_created", {
    expenseId: "g1",
    category: "fixed",
    name: "Luz",
    amountCents: 3000,
    frequency: "monthly",
    startPeriod: "2026-12",
  }, 600);
  libro.append("photo_added", { photoId: "f1" }, 700);

  const pagina = history("h1", { book: libro, state: foldHouse(libro) });
  // Los sucesos del historial: los dos que esta versión conoce (no tres: el de
  // la versión más nueva no sale).
  assertEquals(pagina.events.length, 2);
  assertEquals(pagina.events.map((suceso) => suceso.kind), ["expense_created", "house_created"]);
  // Y el `kind` de cada suceso es uno que esta versión conoce.
  for (const suceso of pagina.events) {
    assertEquals(isNewerKind("house", suceso.kind), false);
  }
  // El suceso de la versión más nueva se queda en el libro: no se pierde.
  assertEquals(libro.all().some((evento) => evento.kind === "photo_added"), true);
});

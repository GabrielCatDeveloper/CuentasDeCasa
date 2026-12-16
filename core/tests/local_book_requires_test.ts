// El suceso `book_requires`: «desde este evento, este libro solo se plega bien con una versión
// más nueva».
// Lo que hace: una versión vieja **pliega solo hasta él** (el libro se ve como estaba), marca el
// libro con `needsUpdate` y **no deja escribir** en él (`update_required`). Y el núcleo lo emite
// solo (nunca la persona): antes del primer evento crítico de una versión más nueva, y en cada
// libro compartido que abre si la versión es de cuentas.
// Estos tests son **sin servidor** y **sin red**: solo los libros en memoria.
import { assertEquals, assertRejects } from "@std/assert";
import {
  accountsProto,
  ApiError,
  Book,
  bookRequiresAt,
  bookRequiresDeCuentas,
  bookRequiresOf,
  CORE_PROTOCOL,
  createLocalClient,
  createMemoryStore,
  createPerson,
  eventosParaPlegar,
  foldExpenses,
  foldHouse,
  houseBookName,
  isAccountsProtocol,
  meBookName,
  necesitaBookRequires,
  needsUpdate,
  type Person,
  testRegistry,
} from "../mod.ts";
import type { Event } from "../mod.ts";

/**
 * El reloj de estos tests: un instante **fijo** (el módulo no mira el reloj).
 */
const AHORA = new Date("2026-12-15T10:00:00Z").getTime();

/** El nombre del libro de la casa de estos tests. */
const LIBRO = "house:h1";

/** Un suceso que se escribe en un libro. */
interface Suceso {
  /** El `kind` del suceso. */
  kind: string;
  /** Los datos del suceso. */
  data: Record<string, unknown>;
  /** Cuándo se escribió (en milisegundos desde 1970). */
  at: number;
}

/**
 * Un libro con los sucesos que se le piden (de Ana, en su propio dispositivo).
 */
function libroCon(ana: Person, sucesos: Suceso[]): Book {
  const libro = new Book(LIBRO, ana.personId, "d1", ana.signingPublicKey, ana.signingKey);
  for (const suceso of sucesos) libro.append(suceso.kind, suceso.data, suceso.at);
  return libro;
}

/**
 * El cliente de Ana con una casa cuyo libro tiene estos sucesos **después** de los que dejó la
 * creación de la casa.
 *
 * Los sucesos van en otro dispositivo (para que no choquen con los del cliente) y se meten en el
 * almacén (que es de donde el cliente los lee).
 */
async function clienteConSucesos(
  sucesos: Suceso[],
): Promise<{
  store: ReturnType<typeof createMemoryStore>;
  client: ReturnType<typeof createLocalClient>;
  houseId: string;
  persona: Person;
}> {
  const store = createMemoryStore();
  const ana = createPerson();
  const client = createLocalClient({ store, person: ana, now: () => AHORA });
  const house = await client.houses.create("Piso");
  const nombre = houseBookName(house.id);
  // El libro del test: con los sucesos de la casa (para seguir su reloj
  // lógico) y luego los que se le añaden.
  const libro = new Book(nombre, ana.personId, "otro", ana.signingPublicKey, ana.signingKey);
  libro.merge(await store.loadEvents(nombre));
  for (const suceso of sucesos) libro.append(suceso.kind, suceso.data, suceso.at);
  await store.saveEvents(nombre, libro.all());
  return { store, client, houseId: house.id, persona: ana };
}

/** El gasto de la casa (el de la luz): 3000 céntimos, fijo y de cada mes. */
function gastoLuz(expenseId: string, amountCents: number): Suceso {
  return {
    kind: "expense_created",
    data: {
      expenseId,
      category: "fixed",
      name: "Luz",
      amountCents,
      frequency: "monthly",
      startPeriod: "2026-12",
    },
    at: AHORA,
  };
}

/** El pago del bote que cubre el cargo de un gasto (lo hace la tesorera). */
function pagoDelBote(
  paymentId: string,
  expenseId: string,
  amountCents: number,
  at: number,
): Suceso {
  return {
    kind: "payment_created",
    data: {
      paymentId,
      chargeIds: [`${expenseId}:2026-12`],
      payers: [{ userId: null, amountCents }],
      paidAt: "2026-12-15",
    },
    at,
  };
}

Deno.test("una version mas nueva pliega el libro solo hasta el book_requires", async () => {
  const ana = createPerson();

  // El libro de la casa: la casa, un gasto y el `book_requires` (que pide una
  // versión 99: esta versión solo conoce la 1).
  const libro = libroCon(ana, [
    { kind: "house_created", data: { name: "Casa" }, at: 500 },
    { ...gastoLuz("g1", 3000), at: 600 },
    { kind: "book_requires", data: { proto: 99, reason: "feature" }, at: 700 },
    { ...gastoLuz("g2", 5000), at: 800 },
  ]);

  // Los eventos con los que se pliega: los de **hasta** el `book_requires`
  // (inclusive). El gasto de después no está.
  const paraPlegar = eventosParaPlegar(libro);
  assertEquals(paraPlegar.map((evento) => evento.kind), [
    "house_created",
    "expense_created",
    "book_requires",
  ]);
  // Y lo que **cuenta** son los dos primeros: el `book_requires` no lo plega
  // ningún reductor (no es un suceso de la casa).
  const plegado = new Book(LIBRO, ana.personId, "d1", ana.signingPublicKey, ana.signingKey);
  plegado.merge(paraPlegar);
  const estado = foldHouse(plegado);
  const gastos = foldExpenses(plegado, estado);
  assertEquals(Object.keys(gastos.expenses), ["g1"]);
  // El `book_requires` no lo plega ningún reductor (el de gastos no lo
  // conoce, como la casa que tampoco es un gasto).
  assertEquals(plegado.rejected.map((rechazo) => rechazo.event.kind), [
    "house_created",
    "book_requires",
  ]);

  // El libro necesita una versión más nueva: el `book_requires` dice desde
  // cuándo (su `at`).
  assertEquals(needsUpdate(libro.name, libro.known()), true);
  assertEquals(bookRequiresAt(libro.known()), 700);
  assertEquals(bookRequiresOf(libro.known()), { proto: 99, reason: "feature" });

  // Con el cliente de verdad: la casa se abre (no lanza) y el estado sale del
  // plegado **cortado** (el segundo gasto no está).
  const { client, houseId, persona } = await clienteConSucesos([
    { ...gastoLuz("g1", 3000), at: AHORA + 10 },
    pagoDelBote("p1", "g1", 3000, AHORA + 20),
    { kind: "book_requires", data: { proto: 99, reason: "feature" }, at: AHORA + 30 },
    { ...gastoLuz("g2", 5000), at: AHORA + 40 },
    pagoDelBote("p2", "g2", 5000, AHORA + 50),
  ]);
  const casa = await client.houses.get(houseId);
  assertEquals(casa.id, houseId);
  // Los gastos: solo el de antes del `book_requires`.
  const lista = await client.expenses.list(houseId);
  assertEquals(lista.map((gasto) => gasto.id), ["g1"]);
  // Y los saldos: los de antes del `book_requires` (Ana debe 3000, no 8000:
  // el pago del bote deja la caja en -3000).
  const saldos = await client.balances.house(houseId);
  assertEquals(saldos.potCents, -3000);
  assertEquals(saldos.people.length, 1);
  assertEquals(saldos.people[0].userId, persona.personId);
  assertEquals(saldos.people[0].balanceCents, 3000);

  // Sin el `book_requires` (o con uno de una versión que esta conoce), el
  // libro se plega entero: los dos gastos y los dos pagos cuentan.
  const { client: otro, houseId: otraCasa } = await clienteConSucesos([
    { ...gastoLuz("g1", 3000), at: AHORA + 10 },
    pagoDelBote("p1", "g1", 3000, AHORA + 20),
    { ...gastoLuz("g2", 5000), at: AHORA + 40 },
    pagoDelBote("p2", "g2", 5000, AHORA + 50),
  ]);
  const gastosDeLaOtra = await otro.expenses.list(otraCasa);
  assertEquals(gastosDeLaOtra.map((gasto) => gasto.id), ["g1", "g2"]);
  const saldosDeLaOtra = await otro.balances.house(otraCasa);
  assertEquals(saldosDeLaOtra.potCents, -8000);
  assertEquals(saldosDeLaOtra.people[0].balanceCents, 8000);

  // Y con un `book_requires` de una versión que esta conoce (la 1): el libro
  // se plega entero (no hace falta actualizar).
  const conocido = libroCon(ana, [
    { kind: "house_created", data: { name: "Casa" }, at: 500 },
    { kind: "book_requires", data: { proto: 1, reason: "feature" }, at: 600 },
    { ...gastoLuz("g1", 3000), at: 700 },
  ]);
  assertEquals(needsUpdate(conocido.name, conocido.known()), false);
  assertEquals(eventosParaPlegar(conocido).length, conocido.known().length);
  assertEquals(eventosParaPlegar(conocido).map((evento) => evento.kind), [
    "house_created",
    "book_requires",
    "expense_created",
  ]);

  // Un `book_requires` con los datos que **no valen** no cuenta: se ignora
  // (sin `proto`, con un `proto` que no es un entero, con un `reason` que no
  // es ninguno de los dos).
  const roto = libroCon(ana, [
    { kind: "house_created", data: { name: "Casa" }, at: 500 },
    { kind: "book_requires", data: { reason: "feature" }, at: 600 },
    { kind: "book_requires", data: { proto: 2.5, reason: "feature" }, at: 700 },
    { kind: "book_requires", data: { proto: 99, reason: "otro" }, at: 800 },
  ]);
  assertEquals(bookRequiresOf(roto.known()), null);
  assertEquals(bookRequiresAt(roto.known()), null);
  assertEquals(needsUpdate(roto.name, roto.known()), false);
  assertEquals(eventosParaPlegar(roto).length, roto.known().length);

  // Y un libro de un tipo que esta versión **no conoce**: no necesita nada (no
  // se pliega y no se bloquea: eso es de C1.4).
  assertEquals(needsUpdate("plan:1234", libro.known()), false);
});

Deno.test("no se puede escribir en un libro que necesita una version mas nueva", async () => {
  // La casa de Ana con un `book_requires` de una versión más nueva.
  const { store, client, houseId } = await clienteConSucesos([
    { kind: "book_requires", data: { proto: 99, reason: "feature" }, at: AHORA + 10 },
  ]);
  const nombre = houseBookName(houseId);

  // Escribir en ese libro falla con el `code` `update_required`.
  const error = await assertRejects(
    () =>
      client.expenses.create(houseId, {
        category: "fixed",
        name: "Luz",
        amountCents: 3000,
        frequency: "monthly",
        startPeriod: "2026-12",
      }),
    ApiError,
  );
  assertEquals(error.code, "update_required");
  assertEquals(error.status, 409);
  assertEquals(error.message, "Actualiza la app para hacer cambios aquí.");

  // Y el libro **no** ha cambiado: el gasto no se creó.
  const eventos = await store.loadEvents(nombre);
  assertEquals(eventos.some((evento: Event) => evento.kind === "expense_created"), false);

  // Lo mismo con el libro propio: un `book_requires` y los contactos no se
  // pueden crear.
  const storePropio = createMemoryStore();
  const ana = createPerson();
  const cliente = createLocalClient({ store: storePropio, person: ana, now: () => AHORA });
  const propio = new Book(
    meBookName(ana.personId),
    ana.personId,
    "otro",
    ana.signingPublicKey,
    ana.signingKey,
  );
  propio.append("book_requires", { proto: 99, reason: "feature" }, AHORA + 10);
  await storePropio.saveEvents(meBookName(ana.personId), propio.all());
  const errorPropio = await assertRejects(() => cliente.contacts.create("Mamá"), ApiError);
  assertEquals(errorPropio.code, "update_required");
  assertEquals(errorPropio.status, 409);
  assertEquals(errorPropio.message, "Actualiza la app para hacer cambios aquí.");

  // Y con una casa **sin** `book_requires` (o con uno de una versión que esta
  // conoce), escribir funciona.
  const { client: sinAviso, houseId: casaSinAviso } = await clienteConSucesos([]);
  const gasto = await sinAviso.expenses.create(casaSinAviso, {
    category: "fixed",
    name: "Luz",
    amountCents: 3000,
    frequency: "monthly",
    startPeriod: "2026-12",
  });
  assertEquals(gasto.name, "Luz");
  const { client: conAvisoViejo, houseId: casaConAvisoViejo } = await clienteConSucesos([
    { kind: "book_requires", data: { proto: 1, reason: "feature" }, at: AHORA + 10 },
  ]);
  const otro = await conAvisoViejo.expenses.create(casaConAvisoViejo, {
    category: "fixed",
    name: "Agua",
    amountCents: 1000,
    frequency: "monthly",
    startPeriod: "2026-12",
  });
  assertEquals(otro.name, "Agua");
});

Deno.test("el nucleo avisa antes del primer evento critico", async () => {
  const ana = createPerson();
  const libro = libroCon(ana, [
    { kind: "house_created", data: { name: "Casa" }, at: 500 },
    { ...gastoLuz("g1", 3000), at: 600 },
  ]);

  // Con el registro de prueba: un suceso **crítico** de una versión más nueva
  // avisa antes (el aviso lleva el `proto` del suceso).
  assertEquals(
    necesitaBookRequires(libro, [{ kind: "zz_critico", data: {} }], testRegistry()),
    { proto: 2, reason: "feature" },
  );
  // Un suceso de la versión de esta (la 1) no avisa de nada.
  assertEquals(
    necesitaBookRequires(libro, [{ kind: "expense_created", data: {} }], testRegistry()),
    null,
  );
  // Y con el registro de verdad (el de esta versión): no hay ningún `kind` de
  // una versión más nueva, así que no se avisa.
  assertEquals(necesitaBookRequires(libro, [{ kind: "zz_critico", data: {} }]), null);

  // Si el libro ya avisa de esa versión, el aviso no se repite.
  const conAviso = libroCon(ana, [
    { kind: "house_created", data: { name: "Casa" }, at: 500 },
    { kind: "book_requires", data: { proto: 2, reason: "feature" }, at: 600 },
  ]);
  assertEquals(
    necesitaBookRequires(conAviso, [{ kind: "zz_critico", data: {} }], testRegistry()),
    null,
  );

  // Y con el cliente de verdad: escribir un gasto normal **no** escribe ningún
  // `book_requires` (esta versión no tiene ningún suceso de una versión más
  // nueva).
  const store = createMemoryStore();
  const cliente = createLocalClient({ store, person: ana, now: () => AHORA });
  const casa = await cliente.houses.create("Piso");
  await cliente.expenses.create(casa.id, {
    category: "fixed",
    name: "Luz",
    amountCents: 3000,
    frequency: "monthly",
    startPeriod: "2026-12",
  });
  const eventos = await store.loadEvents(houseBookName(casa.id));
  assertEquals(eventos.some((evento: Event) => evento.kind === "book_requires"), false);
});

Deno.test("una version de cuentas avisa en cada libro que abre", () => {
  const ana = createPerson();
  const libro = libroCon(ana, [
    { kind: "house_created", data: { name: "Casa" }, at: 500 },
  ]);

  // Una versión de cuentas avisa en el libro que abre (si no lo tiene ya).
  assertEquals(bookRequiresDeCuentas(libro, true, 2), { proto: 2, reason: "accounts" });
  // Esta versión **no** es de cuentas: no avisa.
  assertEquals(bookRequiresDeCuentas(libro, false, 2), null);
  // Y sin `proto` de cuentas tampoco.
  assertEquals(bookRequiresDeCuentas(libro, true, 0), null);
  // Si el libro ya avisa de esa versión (o de una más nueva), no se repite.
  const conAviso = libroCon(ana, [
    { kind: "house_created", data: { name: "Casa" }, at: 500 },
    { kind: "book_requires", data: { proto: 2, reason: "accounts" }, at: 600 },
  ]);
  assertEquals(bookRequiresDeCuentas(conAviso, true, 2), null);
  const conAvisoMayor = libroCon(ana, [
    { kind: "house_created", data: { name: "Casa" }, at: 500 },
    { kind: "book_requires", data: { proto: 3, reason: "feature" }, at: 600 },
  ]);
  assertEquals(bookRequiresDeCuentas(conAvisoMayor, true, 2), null);

  // A igual `proto`, el `book_requires` que **manda** es el de cuentas (es el
  // más grave: bloquea más).
  const empate = libroCon(ana, [
    { kind: "house_created", data: { name: "Casa" }, at: 500 },
    { kind: "book_requires", data: { proto: 5, reason: "feature" }, at: 600 },
    { kind: "book_requires", data: { proto: 5, reason: "accounts" }, at: 700 },
  ]);
  assertEquals(bookRequiresOf(empate.known()), { proto: 5, reason: "accounts" });

  // Y con el registro de verdad: esta versión no es de cuentas.
  assertEquals(isAccountsProtocol(), false);
  assertEquals(accountsProto(), 0);
  assertEquals(CORE_PROTOCOL, 1);
});

// Las deudas que nacen en la casa: el `paidBy` de las aportaciones y de los
// pagos, y las deudas que salen del **estado de la casa** (L6.5).
// Estos tests son **sin servidor** y **sin red**: solo el libro en memoria y el
// almacén del dispositivo.
//
// Las deudas de la casa **no se copian**: se calculan. Por eso su `debtId` es
// determinista (`"c:" + contributionId` y `"p:" + paymentId + ":" + userId`):
// los dos dispositivos dicen lo mismo sin hablar.
import { assertEquals, assertExists, assertRejects } from "@std/assert";
import {
  ApiError,
  Book,
  createLocalClient,
  createMemoryStore,
  createPerson,
  encodePersonCode,
  type Event,
  foldCharges,
  foldContributions,
  foldExpenses,
  foldHouse,
  foldPayments,
  type House,
  houseBookName,
  type LocalClient,
  type MemoryStore,
  pairBookName,
  type Person,
  signEvent,
} from "../mod.ts";

/** El nombre del libro de la casa del test del reductor. */
const LIBRO = "house:h1";

/**
 * El reloj de estos tests: el 15 de marzo de 2026 (en Madrid es ese día).
 *
 * Es un número fijo: el cliente **no** mira el reloj del equipo.
 */
const AHORA = new Date("2026-03-15T12:00:00Z").getTime();

/**
 * Un reloj que **avanza** a cada tic.
 *
 * Así dos sucesos nunca tienen la misma hora y el orden de las listas (que va
 * por la hora) es el del reloj, no el del azar.
 */
function relojQueAvanza(): () => number {
  let tic = 0;
  return () => AHORA + tic++ * 1000;
}

/**
 * La identidad de una persona, en el almacén del dispositivo.
 *
 * El cliente la lee del almacén (si no se le pasa la persona): así es como
 * funciona en la app de verdad.
 */
async function guardaLaIdentidad(store: MemoryStore, persona: Person): Promise<void> {
  await store.saveIdentity({
    personId: persona.personId,
    signingKey: enBase64Url(persona.signingKey),
    signingPublicKey: persona.signingPublicKey,
    encryptionKey: enBase64Url(persona.encryptionKey),
    encryptionPublicKey: persona.encryptionPublicKey,
    deviceId: crypto.randomUUID(),
  });
}

/** Los bytes en base64url (como los guarda el almacén). */
function enBase64Url(bytes: Uint8Array): string {
  let binario = "";
  for (const byte of bytes) binario += String.fromCharCode(byte);
  return btoa(binario).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/**
 * Pasa el libro de una casa al almacén de otro dispositivo (lo que hace el
 * buzón).
 *
 * Los sucesos se **suman** (los que ya están no se copian otra vez).
 */
async function pasaElLibro(
  desde: MemoryStore,
  hacia: MemoryStore,
  houseId: string,
): Promise<void> {
  const nombre = houseBookName(houseId);
  const yaHechos = await hacia.loadEvents(nombre);
  const nuevos = (await desde.loadEvents(nombre)).filter((evento) =>
    !yaHechos.some((otro) =>
      otro.author === evento.author && otro.device === evento.device && otro.seq === evento.seq
    )
  );
  await hacia.saveEvents(nombre, [...yaHechos, ...nuevos]);
}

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
  return signEvent({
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
  }, persona.signingKey);
}

/**
 * El `code` con el que el libro ha rechazado un evento.
 *
 * El `unknown_kind` no es un rechazo: solo dice que ese reductor no conoce ese
 * tipo de suceso (el otro reductor es el que dice si el evento vale).
 */
function codeDe(libro: Book, evento: Event): string | undefined {
  for (const rechazo of libro.rejected) {
    if (rechazo.event.id !== evento.id) continue;
    if (rechazo.code === "unknown_kind") continue;
    return rechazo.code;
  }
  return undefined;
}

/** Ana y Bea, con su casa y sus clientes (cada una con su almacén). */
interface Pareja {
  /** Ana. */
  ana: Person;
  /** Bea. */
  bea: Person;
  /** El cliente de Ana. */
  clientAna: LocalClient;
  /** El cliente de Bea. */
  clientBea: LocalClient;
  /** El almacén de Ana. */
  storeAna: MemoryStore;
  /** El almacén de Bea. */
  storeBea: MemoryStore;
  /** La casa de las dos. */
  casa: House;
}

/**
 * Ana y Bea, compartiendo casa.
 *
 * Las dos se conocen: así cada una sabe las claves públicas de la otra (y
 * pueden firmar en el libro de pareja). Bea entra en la casa con su **código
 * de persona** (es lo que se le da a quien la invita).
 */
async function pareja(): Promise<Pareja> {
  const storeAna = createMemoryStore();
  const ana = createPerson();
  const bea = createPerson();
  await guardaLaIdentidad(storeAna, ana);
  const clientAna = createLocalClient({
    store: storeAna,
    now: relojQueAvanza(),
    accountName: "Ana",
  });
  const casa = await clientAna.houses.create("Piso");
  await clientAna.members.addByPersonCode(casa.id, encodePersonCode(bea.personId, bea));

  // El dispositivo de Bea: tiene el libro de la casa.
  const storeBea = createMemoryStore();
  await guardaLaIdentidad(storeBea, bea);
  await storeBea.saveEvents(
    houseBookName(casa.id),
    await storeAna.loadEvents(houseBookName(casa.id)),
  );
  const clientBea = createLocalClient({
    store: storeBea,
    now: relojQueAvanza(),
    accountName: "Bea",
  });
  // Bea conoce la casa (y con ella, a Ana): con su nombre firmado.
  await clientBea.members.list(casa.id);
  // Y el libro de la casa vuelve a Ana (con el nombre de Bea).
  await storeAna.saveEvents(
    houseBookName(casa.id),
    await storeBea.loadEvents(houseBookName(casa.id)),
  );
  return { ana, bea, clientAna, clientBea, storeAna, storeBea, casa };
}

Deno.test("la deuda de la casa sale del estado de la casa", async () => {
  const { ana, bea, clientAna, clientBea, storeAna, storeBea, casa } = await pareja();

  // Bea pone una aportación de 2000 y Ana la confirma.
  const aportacion = await clientBea.contributions.create(casa.id, {
    userId: bea.personId,
    amountCents: 2000,
  });
  assertEquals(aportacion.status, "pending");
  await pasaElLibro(storeBea, storeAna, casa.id);
  const confirmada = await clientAna.contributions.confirm(casa.id, aportacion.id);
  assertEquals(confirmada.status, "confirmed");
  await pasaElLibro(storeAna, storeBea, casa.id);

  // Y Bea pone su aportación **pagada por Ana** (Ana puso el dinero de verdad):
  // no lanza.
  const pagadaPorAna = await clientBea.contributions.create(casa.id, {
    userId: bea.personId,
    amountCents: 2000,
    paidBy: { userId: ana.personId },
  });
  assertEquals(pagadaPorAna.amountCents, 2000);
  assertEquals(pagadaPorAna.status, "pending");
  await pasaElLibro(storeBea, storeAna, casa.id);
  // Y Ana la confirma: la deuda de la casa nace (la aportación está confirmada).
  const confirmadaPagada = await clientAna.contributions.confirm(casa.id, pagadaPorAna.id);
  assertEquals(confirmadaPagada.status, "confirmed");
  await pasaElLibro(storeAna, storeBea, casa.id);

  // El resumen de Bea: debe 2000 a Ana.
  const cuentaBea = await clientBea.account.summary();
  assertEquals(cuentaBea.owedToMeCents, 0);
  assertEquals(cuentaBea.iOweCents, 2000);
  assertEquals(cuentaBea.netCents, -2000);
  // Y su desglose: una fila, la de Ana.
  assertEquals(cuentaBea.people.length, 1);
  const filaAna = cuentaBea.people[0];
  assertEquals(filaAna.party.id, ana.personId);
  assertEquals(filaAna.party.kind, "user");
  assertEquals(filaAna.party.name, "Ana");
  assertEquals(filaAna.owesMeCents, 0);
  assertEquals(filaAna.iOweCents, 2000);
  assertEquals(filaAna.netCents, -2000);

  // Y el de Ana: le deben 2000 (la dirección **invertida**).
  const cuentaAna = await clientAna.account.summary();
  assertEquals(cuentaAna.owedToMeCents, 2000);
  assertEquals(cuentaAna.iOweCents, 0);
  assertEquals(cuentaAna.netCents, 2000);

  // La lista de deudas de Bea: **una** (la de la casa), pendiente de que la
  // acepte la otra parte, y con su origen (la casa de la que viene).
  const deudasBea = await clientBea.debts.list();
  assertEquals(deudasBea.length, 1);
  const deuda = deudasBea[0];
  assertEquals(deuda.id, `c:${pagadaPorAna.id}`);
  assertEquals(deuda.amountCents, 2000);
  assertEquals(deuda.repaidCents, 0);
  assertEquals(deuda.remainingCents, 2000);
  assertEquals(deuda.direction, "i_owe");
  assertEquals(deuda.status, "pending_acceptance");
  assertEquals(deuda.counterparty.id, ana.personId);
  assertEquals(deuda.counterparty.kind, "user");
  assertEquals(deuda.counterparty.name, "Ana");
  assertExists(deuda.origin);
  assertEquals(deuda.origin.kind, "contribution");
  assertEquals(deuda.origin.houseId, casa.id);
  assertEquals(deuda.origin.houseName, "Piso");

  // Y la de Ana: la misma deuda, con la dirección invertida.
  const deudasAna = await clientAna.debts.list();
  assertEquals(deudasAna.length, 1);
  assertEquals(deudasAna[0].id, `c:${pagadaPorAna.id}`);
  assertEquals(deudasAna[0].direction, "owes_me");
  assertEquals(deudasAna[0].counterparty.id, bea.personId);
  assertEquals(deudasAna[0].status, "pending_acceptance");
  assertEquals(deudasAna[0].origin?.houseId, casa.id);
  assertEquals(deudasAna[0].origin?.houseName, "Piso");

  // Y una **deuda de un pago**: Ana registra un pago de 3000 con dos pagadores
  // (Ana 2000 y Bea 1000) y el pagador de Ana lo paga **por Bea**.
  const luz = await clientAna.expenses.create(casa.id, {
    category: "fixed",
    name: "Luz",
    amountCents: 3000,
    frequency: "monthly",
    startPeriod: "2026-03",
  });
  const pago = await clientAna.payments.create(casa.id, {
    paidAt: "2026-03-15",
    chargeIds: [`${luz.id}:2026-03`],
    payers: [
      { userId: ana.personId, amountCents: 2000, paidBy: { userId: bea.personId } },
      { userId: bea.personId, amountCents: 1000 },
    ],
  });
  assertEquals(pago.amountCents, 3000);
  await pasaElLibro(storeAna, storeBea, casa.id);

  // La deuda que nace del pago: Ana debe 2000 a Bea (la parte de Ana la pagó
  // Bea).
  const delPago = (await clientAna.debts.list()).find((otra) =>
    otra.origin?.kind === "expense_payment"
  );
  assertExists(delPago);
  assertEquals(delPago.id, `p:${pago.id}:${ana.personId}`);
  assertEquals(delPago.amountCents, 2000);
  assertEquals(delPago.direction, "i_owe");
  assertEquals(delPago.status, "pending_acceptance");
  assertEquals(delPago.counterparty.id, bea.personId);
  assertExists(delPago.origin);
  assertEquals(delPago.origin.houseId, casa.id);
  assertEquals(delPago.origin.houseName, "Piso");

  // Y el resumen de Ana: debe 2000 a Bea (la parte que pagó Bea).
  const cuentaAnaConElPago = await clientAna.account.summary();
  assertEquals(cuentaAnaConElPago.iOweCents, 2000);
  assertEquals(cuentaAnaConElPago.owedToMeCents, 2000);

  // Y Carlos (un tercero de la casa) **no** ve la deuda: la cuenta personal es
  // privada (solo la ven las dos partes de la deuda).
  const carlos = createPerson();
  await clientAna.members.addByPersonCode(casa.id, encodePersonCode(carlos.personId, carlos));
  const storeCarlos = createMemoryStore();
  await guardaLaIdentidad(storeCarlos, carlos);
  await storeCarlos.saveEvents(
    houseBookName(casa.id),
    await storeAna.loadEvents(houseBookName(casa.id)),
  );
  const clientCarlos = createLocalClient({
    store: storeCarlos,
    now: relojQueAvanza(),
    accountName: "Carlos",
  });
  await clientCarlos.members.list(casa.id);
  const deudasCarlos = await clientCarlos.debts.list();
  assertEquals(deudasCarlos.length, 0);
  const cuentaCarlos = await clientCarlos.account.summary();
  assertEquals(cuentaCarlos.owedToMeCents, 0);
  assertEquals(cuentaCarlos.iOweCents, 0);
  assertEquals(cuentaCarlos.people.length, 0);
});

Deno.test("una deuda de la casa rechazada sale rejected", async () => {
  const { ana, bea, clientAna, clientBea, storeAna, storeBea, casa } = await pareja();

  // Bea pone una aportación de 2000 pagada por Ana.
  const aportacion = await clientBea.contributions.create(casa.id, {
    userId: bea.personId,
    amountCents: 2000,
    paidBy: { userId: ana.personId },
  });
  await pasaElLibro(storeBea, storeAna, casa.id);

  // Y el tesorero (Ana) la **rechaza**: la deuda de la casa sale rechazada.
  const rechazada = await clientAna.contributions.reject(casa.id, aportacion.id);
  assertEquals(rechazada.status, "rejected");
  await pasaElLibro(storeAna, storeBea, casa.id);

  const deudasBea = await clientBea.debts.list();
  assertEquals(deudasBea.length, 1);
  assertEquals(deudasBea[0].id, `c:${aportacion.id}`);
  assertEquals(deudasBea[0].status, "rejected");
  assertEquals(deudasBea[0].amountCents, 2000);

  // Y **no** cuenta en el resumen (ni en el de Bea ni en el de Ana).
  const cuentaBea = await clientBea.account.summary();
  assertEquals(cuentaBea.iOweCents, 0);
  assertEquals(cuentaBea.owedToMeCents, 0);
  assertEquals(cuentaBea.people.length, 0);
  const cuentaAna = await clientAna.account.summary();
  assertEquals(cuentaAna.owedToMeCents, 0);
  assertEquals(cuentaAna.iOweCents, 0);
  assertEquals(cuentaAna.people.length, 0);

  // Si quien paga es **la misma persona** que debía la parte: no nace ninguna
  // deuda (el `paidBy` no aporta nada).
  const propia = await clientBea.contributions.create(casa.id, {
    userId: bea.personId,
    amountCents: 2000,
    paidBy: { userId: bea.personId },
  });
  await pasaElLibro(storeBea, storeAna, casa.id);
  await clientAna.contributions.confirm(casa.id, propia.id);
  await pasaElLibro(storeAna, storeBea, casa.id);
  const cuentaPropia = await clientBea.account.summary();
  assertEquals(cuentaPropia.iOweCents, 0);
  assertEquals(cuentaPropia.owedToMeCents, 0);
  assertEquals(cuentaPropia.people.length, 0);
  const deudasPropias = await clientBea.debts.list();
  assertEquals(deudasPropias.length, 1);
  assertEquals(deudasPropias[0].id, `c:${aportacion.id}`);

  // El `paidBy` de alguien **fuera de la casa**: el 422 del servidor.
  const fuera = createPerson();
  const noEsDeLaCasa = await assertRejects(
    () =>
      clientBea.contributions.create(casa.id, {
        userId: bea.personId,
        amountCents: 2000,
        paidBy: { userId: fuera.personId },
      }),
    ApiError,
  );
  assertEquals(noEsDeLaCasa.status, 422);
  assertEquals(noEsDeLaCasa.code, "validation");

  // Y el `paidBy` de una aportación **de otra persona**: el 403 del servidor
  // (el `paidBy` es cosa de quien aporta).
  const deOtra = await assertRejects(
    () =>
      clientAna.contributions.create(casa.id, {
        userId: bea.personId,
        amountCents: 2000,
        paidBy: { userId: ana.personId },
      }),
    ApiError,
  );
  assertEquals(deOtra.status, 403);
  assertEquals(deOtra.code, "forbidden");

  // El gasto de la luz: para que haya un cargo que pagar.
  const luz = await clientAna.expenses.create(casa.id, {
    category: "fixed",
    name: "Luz",
    amountCents: 3000,
    frequency: "monthly",
    startPeriod: "2026-03",
  });

  // Y el `paidBy` de un pagador que **no** es ese pagador: el 403 del servidor.
  const noEsSuPago = await assertRejects(
    () =>
      clientAna.payments.create(casa.id, {
        paidAt: "2026-03-15",
        chargeIds: [`${luz.id}:2026-03`],
        payers: [{ userId: bea.personId, amountCents: 1000, paidBy: { userId: ana.personId } }],
      }),
    ApiError,
  );
  assertEquals(noEsSuPago.status, 403);
  assertEquals(noEsSuPago.code, "forbidden");

  // Y el `paidBy` del **bote**: el bote no es una persona (el 422).
  const conElBote = await assertRejects(
    () =>
      clientAna.payments.create(casa.id, {
        paidAt: "2026-03-15",
        chargeIds: [`${luz.id}:2026-03`],
        payers: [{ userId: null, amountCents: 1000, paidBy: { userId: bea.personId } }],
      }),
    ApiError,
  );
  assertEquals(conElBote.status, 422);
  assertEquals(conElBote.code, "validation");
});

Deno.test("la deuda de la casa va al libro de pareja", async () => {
  const { ana, bea, clientAna, clientBea, storeAna, storeBea, casa } = await pareja();

  // Bea pone una aportación de 2000 pagada por Ana y Ana la confirma: la
  // deuda de la casa nace.
  const aportacion = await clientBea.contributions.create(casa.id, {
    userId: bea.personId,
    amountCents: 2000,
    paidBy: { userId: ana.personId },
  });
  await pasaElLibro(storeBea, storeAna, casa.id);
  await clientAna.contributions.confirm(casa.id, aportacion.id);
  await pasaElLibro(storeAna, storeBea, casa.id);

  // El id de la deuda de la casa: es determinista (sale del estado de la casa).
  const debtId = `c:${aportacion.id}`;

  // Ana (la que puso el dinero) no puede decidirla por la API: las deudas de la
  // casa se deciden en el libro de pareja.
  const noSeDecide = await assertRejects(() => clientAna.debts.accept(debtId), ApiError);
  assertEquals(noSeDecide.status, 409);
  assertEquals(noSeDecide.code, "cannot_decide");

  // Ni se puede borrar (la escribió la casa).
  const noSeBorra = await assertRejects(() => clientAna.debts.remove(debtId), ApiError);
  assertEquals(noSeBorra.status, 409);
  assertEquals(noSeBorra.code, "cannot_delete_debt");

  // Ni devolver.
  const noSeDevuelve = await assertRejects(
    () => clientAna.debts.repay(debtId, { amountCents: 100, paidAt: "2026-03-15" }),
    ApiError,
  );
  assertEquals(noSeDevuelve.status, 409);
  assertEquals(noSeDevuelve.code, "cannot_decide");

  // Y la decisión va en el **libro de pareja**: la escribe la otra parte
  // (Bea), firmada por ella, con el `debtId` de la casa.
  const nombre = pairBookName(ana.personId, bea.personId);
  const libro = new Book(
    nombre,
    ana.personId,
    "d1",
    ana.signingPublicKey,
    ana.signingKey,
    { [bea.personId]: bea.signingPublicKey },
  );
  libro.merge(await storeAna.loadEvents(nombre));
  const decision = signEvent({
    v: 1,
    id: crypto.randomUUID(),
    book: nombre,
    device: "d2",
    author: bea.personId,
    seq: 1,
    lamport: 0,
    at: AHORA + 1000,
    kind: "debt_accepted",
    data: { debtId },
  }, bea.signingKey);
  libro.merge([decision]);
  await storeAna.saveEvents(nombre, libro.all());
  await storeBea.saveEvents(nombre, libro.all());

  // Ahora la deuda de la casa sale **abierta** (y cuenta en el resumen).
  const deudasBea = await clientBea.debts.list();
  assertEquals(deudasBea.length, 1);
  assertEquals(deudasBea[0].id, debtId);
  assertEquals(deudasBea[0].status, "open");

  const cuentaAna = await clientAna.account.summary();
  assertEquals(cuentaAna.owedToMeCents, 2000);
  assertEquals(cuentaAna.iOweCents, 0);
  const cuentaBea = await clientBea.account.summary();
  assertEquals(cuentaBea.iOweCents, 2000);
  assertEquals(cuentaBea.owedToMeCents, 0);
});

Deno.test("el reductor de la casa valida el paidBy", () => {
  const ana = createPerson();
  const bea = createPerson();
  const carlos = createPerson();
  const libro = new Book(LIBRO, ana.personId, "d1", ana.signingPublicKey, ana.signingKey, {
    [bea.personId]: bea.signingPublicKey,
  });
  libro.append("house_created", { name: "Casa" }, 500);
  libro.append("member_added", { personId: bea.personId, role: "member" }, 600);
  // El gasto de la luz: para que haya un cargo que pagar.
  libro.append("expense_created", {
    expenseId: "g1",
    category: "fixed",
    name: "Luz",
    amountCents: 9000,
    frequency: "monthly",
    startPeriod: "2026-01",
  }, 700);
  const casa = foldHouse(libro);
  const catalogo = foldExpenses(libro, casa);
  const cargos = foldCharges(libro, casa, catalogo, AHORA, {});

  // El `paidBy` de una aportación es cosa de **quien aporta**: Ana no puede
  // ponerlo en la aportación de Bea.
  const deOtra = libro.append("contribution_created", {
    contributionId: "a1",
    userId: bea.personId,
    amountCents: 2000,
    paidBy: { userId: ana.personId },
  }, 800);
  foldContributions(libro, foldHouse(libro));
  assertEquals(codeDe(libro, deOtra), "validation");

  // Y el `paidBy` de alguien que no es de la casa: también `validation`.
  const fueraDeLaCasa = eventoDe(
    bea,
    1,
    5,
    810,
    "contribution_created",
    {
      contributionId: "a2",
      userId: bea.personId,
      amountCents: 2000,
      paidBy: { userId: carlos.personId },
    },
    "d2",
  );
  libro.merge([fueraDeLaCasa]);
  foldContributions(libro, foldHouse(libro));
  assertEquals(codeDe(libro, fueraDeLaCasa), "validation");

  // Y un `paidBy` que no trae un `userId` (un contacto): también `validation`.
  const conContacto = eventoDe(
    bea,
    2,
    6,
    820,
    "contribution_created",
    {
      contributionId: "a3",
      userId: bea.personId,
      amountCents: 2000,
      paidBy: { contactId: "c1" },
    },
    "d2",
  );
  libro.merge([conContacto]);
  foldContributions(libro, foldHouse(libro));
  assertEquals(codeDe(libro, conContacto), "validation");

  // Pero el `paidBy` de quien aporta sí vale: la aportación lo guarda.
  const buena = eventoDe(
    bea,
    3,
    7,
    830,
    "contribution_created",
    {
      contributionId: "a4",
      userId: bea.personId,
      amountCents: 2000,
      paidBy: { userId: ana.personId },
    },
    "d2",
  );
  libro.merge([buena]);
  const aportaciones = foldContributions(libro, foldHouse(libro));
  assertEquals(codeDe(libro, buena), undefined);
  assertEquals(aportaciones.contributions["a4"]?.paidBy, { userId: ana.personId });

  // Y en los pagos: el `paidBy` de un pagador solo lo puede poner ese pagador.
  const deOtroPagador = libro.append("payment_created", {
    paymentId: "p1",
    chargeIds: ["g1:2026-03"],
    payers: [{ userId: bea.personId, amountCents: 3000, paidBy: { userId: ana.personId } }],
    paidAt: "2026-03-15",
  }, 900);
  foldPayments(libro, foldHouse(libro), cargos);
  assertEquals(codeDe(libro, deOtroPagador), "validation");

  // El bote no es una persona: no puede tener `paidBy`.
  const delBote = libro.append("payment_created", {
    paymentId: "p2",
    chargeIds: ["g1:2026-02"],
    payers: [{ userId: null, amountCents: 3000, paidBy: { userId: bea.personId } }],
    paidAt: "2026-03-15",
  }, 910);
  foldPayments(libro, foldHouse(libro), cargos);
  assertEquals(codeDe(libro, delBote), "validation");

  // Y el `paidBy` de alguien que no es de la casa: también `validation`.
  const pagoFuera = libro.append("payment_created", {
    paymentId: "p3",
    chargeIds: ["g1:2026-01"],
    payers: [{ userId: ana.personId, amountCents: 3000, paidBy: { userId: carlos.personId } }],
    paidAt: "2026-03-15",
  }, 920);
  foldPayments(libro, foldHouse(libro), cargos);
  assertEquals(codeDe(libro, pagoFuera), "validation");

  // Y un `paidBy` que no trae un `userId` (un contacto): también `validation`.
  const pagoConContacto = libro.append("payment_created", {
    paymentId: "p5",
    chargeIds: ["g1:2026-02"],
    payers: [{ userId: ana.personId, amountCents: 3000, paidBy: { contactId: "c1" } }],
    paidAt: "2026-03-15",
  }, 925);
  foldPayments(libro, foldHouse(libro), cargos);
  assertEquals(codeDe(libro, pagoConContacto), "validation");

  // Pero el `paidBy` de ese pagador sí vale: el pago lo guarda.
  const pagoBueno = libro.append("payment_created", {
    paymentId: "p4",
    chargeIds: ["g1:2026-03"],
    payers: [{ userId: ana.personId, amountCents: 3000, paidBy: { userId: bea.personId } }],
    paidAt: "2026-03-15",
  }, 930);
  const pagos = foldPayments(libro, foldHouse(libro), cargos);
  assertEquals(codeDe(libro, pagoBueno), undefined);
  assertEquals(pagos.payments["p4"]?.payers[0].paidBy, { userId: bea.personId });
});

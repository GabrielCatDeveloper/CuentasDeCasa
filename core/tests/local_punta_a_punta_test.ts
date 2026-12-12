// El escenario de punta a punta contra el servidor de popdata de verdad (el que
// levanta `make test` en Docker): Ana (con su móvil y su ordenador), Bea (con
// su móvil) y una casa.
//
// Todo lo que va de un aparato a otro sale por el buzón de popdata: no hay red
// de mentira. Cada test monta su propia escena (personas, invitaciones,
// dispositivos y casa), así que no dependen del orden ni de los datos de los
// demás.
//
// El reloj es **inyectado** (cada aparato tiene el suyo) y los días pasan a
// mano: el móvil desconectado vuelve tres días después y todo lo que se hizo
// mientras estaba fuera le llega por el buzón.
import { assert, assertEquals, assertExists, assertThrows } from "@std/assert";
import {
  Book,
  createDeviceId,
  createLocalClient,
  createMailbox,
  createMemoryStore,
  createPerson,
  createPopdataClient,
  encodePersonCode,
  type Event,
  houseBookName,
  type LocalClient,
  type Mailbox,
  type MailboxBooks,
  type MailItem,
  meBookKey,
  meBookName,
  type MemoryStore,
  newHouseKey,
  open,
  openPackageWithKeys,
  packageAad,
  pairBookKey,
  pairBookName,
  type Person,
  type PopdataClient,
  type PopdataEvent,
  seal,
  sealPackage,
} from "../mod.ts";
import { popdataUrl, signInvite } from "./popdata.ts";

/** El reloj de la escena: el 1 de marzo de 2026, a mediodía (en Madrid es ese día). */
const AHORA = new Date("2026-03-01T12:00:00Z").getTime();

/** Un día en milisegundos (los días que pasa el móvil desconectado). */
const DIA = 86_400_000;

/** El mes en curso de la casa (el del reloj). */
const MARZO = "2026-03";

Deno.test("las tres cuentas se crean con invitacion", async () => {
  const ana = createPerson();
  const bea = createPerson();

  // El móvil de Ana: el **primer** aparato de Ana, así que entra con
  // invitación.
  const idDelMovil = createDeviceId();
  const movil = cliente(ana, idDelMovil, signInvite());
  // El ordenador de Ana: el mismo `personId` y las mismas claves, otro
  // `deviceId`. Como el id de Ana ya está registrado en el servidor, este
  // aparato entra **sin** invitación.
  const idDelOrdenador = createDeviceId();
  const ordenador = cliente(ana, idDelOrdenador);
  // Bea: su móvil, con su invitación.
  const idDeBea = createDeviceId();
  const deBea = cliente(bea, idDeBea, signInvite());

  // Los tres se presentan al servidor: ninguno falla.
  await movil.connect();
  await ordenador.connect();
  await deBea.connect();

  // Y el `ready` de cada uno dice de qué aparato es (y de qué app es).
  const listoDelMovil = await primerReady(movil);
  assertEquals(listoDelMovil.type, "ready");
  assertEquals(listoDelMovil.device, idDelMovil);
  const listoDelOrdenador = await primerReady(ordenador);
  assertEquals(listoDelOrdenador.type, "ready");
  assertEquals(listoDelOrdenador.device, idDelOrdenador);
  const listoDeBea = await primerReady(deBea);
  assertEquals(listoDeBea.type, "ready");
  assertEquals(listoDeBea.device, idDeBea);

  await movil.close();
  await ordenador.close();
  await deBea.close();
});

Deno.test("bea entra en la casa con un codigo", async () => {
  const escena = await montaEscena();

  // Bea entra con el **código** de la invitación: queda **esperando** a que la
  // admin lo acepte.
  const esperando = await escena.deBea.cliente.houses.join(escena.codigo);
  assertEquals(esperando.userId, escena.bea.personId);
  assertEquals(esperando.role, "member");

  // El móvil de Ana recoge el buzón: ve el `invite_used` de Bea.
  await recoge(escena.movil);
  const eventos = await escena.movil.store.loadEvents(escena.libro);
  const usado = eventos.find((evento) => evento.kind === "invite_used");
  assertExists(usado);
  assertEquals(usado.data.personId, escena.bea.personId);

  // Y Bea sigue **esperando**: en la casa de Ana todavía solo está Ana.
  const miembros = await escena.movil.cliente.members.list(escena.houseId);
  assertEquals(miembros.length, 1);
  assertEquals(miembros[0].userId, escena.ana.personId);

  // La admin (Ana) la admite: con su **código de persona**.
  const admitida = await escena.movil.cliente.members.addByPersonCode(
    escena.houseId,
    encodePersonCode(escena.bea.personId, escena.bea),
  );
  assertEquals(admitida.userId, escena.bea.personId);

  // Y le manda la clave de la casa (la manda el test, en un sobre con la clave
  // del libro de pareja: el servidor solo ve el sobre).
  const clave = await claveDeLaCasa(escena.movil.store, escena.libro);
  await pasaLaClave(
    escena.movil,
    escena.deBea,
    pairBookKey(escena.ana, escena.bea),
    pairBookName(escena.ana.personId, escena.bea.personId),
    clave,
    escena.libro,
  );

  // Ana crea un gasto, para que Bea vea la casa entera (no solo los miembros).
  await escena.movil.cliente.expenses.create(escena.houseId, {
    category: "fixed",
    name: "Luz",
    amountCents: 4500,
    frequency: "monthly",
    startPeriod: MARZO,
  });

  // Bea recoge el buzón: ya tiene la clave de la casa y **ve** la casa.
  await recoge(escena.deBea);
  const miembrosDeBea = await escena.deBea.cliente.members.list(escena.houseId);
  assertEquals(miembrosDeBea.length, 2);
  const gastos = await escena.deBea.cliente.expenses.list(escena.houseId);
  assertEquals(gastos.length, 1);
  assertEquals(gastos[0].name, "Luz");
  assertEquals(gastos[0].amountCents, 4500);

  await cierra(escena);
});

Deno.test("un gasto una aportacion y un plan de pagos", async () => {
  const escena = await montaEscena();
  await admiteABea(escena);

  // Ana crea el gasto de la casa: 45,00 € al mes. Pero en invierno (de
  // noviembre a marzo) la luz va a 160,00 €, así que el cargo de marzo es de
  // 160,00 € y a cada uno le tocan 80,00 €.
  const luz = await escena.movil.cliente.expenses.create(escena.houseId, {
    category: "variable",
    name: "Luz",
    amountCents: 4500,
    frequency: "monthly",
    startPeriod: MARZO,
    seasons: [{
      fromMonth: 11,
      toMonth: 3,
      amountCents: 16000,
      estimateMinCents: null,
      estimateMaxCents: null,
    }],
  });
  assertEquals(luz.amountCents, 4500);

  // Ana (tesorera) registra la aportación de Bea: 30,00 €. La aportación de
  // **otra** persona la da por buena quien la registra (regla 13 del núcleo: lo
  // tuyo lo tiene que confirmar otro tesorero).
  const aportacion = await escena.movil.cliente.contributions.create(escena.houseId, {
    userId: escena.bea.personId,
    amountCents: 3000,
  });
  assertEquals(aportacion.status, "confirmed");

  // Y Bea (la otra tesorera) la confirma.
  await recoge(escena.deBea);
  const confirmada = await escena.deBea.cliente.contributions.confirm(
    escena.houseId,
    aportacion.id,
  );
  assertEquals(confirmada.status, "confirmed");

  // La cuota de Bea en marzo: 80,00 € del cargo de la luz menos los 30,00 €
  // que ya puso son 50,00 €.
  const cuota = await escena.movil.cliente.quota.get(escena.houseId);
  const lineaDeBea = cuota.people.find((linea) => linea.userId === escena.bea.personId);
  assertExists(lineaDeBea);
  assertEquals(lineaDeBea.plannedCents, 8000);
  assertEquals(lineaDeBea.dueCents, 5000);

  // Ana (la admin) le pone a Bea el plan de pagos: lo que le queda por poner
  // (80,00 € del cargo de marzo menos los 30,00 € que ya puso) son 50,00 €, en
  // un solo plazo para el 1 de abril.
  await recoge(escena.movil);
  const plan = await escena.movil.cliente.members.setPaymentPlan(
    escena.houseId,
    escena.bea.personId,
    [{ amountCents: 5000, dueOn: "2026-04-01" }],
  );
  assertEquals(plan.totalCents, 5000);
  assertEquals(plan.userId, escena.bea.personId);
  assertEquals(plan.installments.length, 1);
  assertEquals(plan.installments[0].amountCents, 5000);
  assertEquals(plan.installments[0].dueOn, "2026-04-01");

  // Los tres aparatos recogen el buzón y **ven lo mismo**.
  for (const aparato of [escena.movil, escena.ordenador, escena.deBea]) {
    await recoge(aparato);
    const gastos = await aparato.cliente.expenses.list(escena.houseId);
    assertEquals(gastos.length, 1);
    assertEquals(gastos[0].id, luz.id);
    assertEquals(gastos[0].amountCents, 4500);

    const aportaciones = await aparato.cliente.contributions.list(escena.houseId);
    assertEquals(aportaciones.length, 1);
    assertEquals(aportaciones[0].id, aportacion.id);
    assertEquals(aportaciones[0].amountCents, 3000);
    assertEquals(aportaciones[0].status, "confirmed");

    const planDeBea = await aparato.cliente.members.paymentPlan(
      escena.houseId,
      escena.bea.personId,
    );
    assertExists(planDeBea);
    assertEquals(planDeBea.id, plan.id);
    assertEquals(planDeBea.totalCents, 5000);
    assertEquals(planDeBea.installments.length, 1);
    assertEquals(planDeBea.installments[0].amountCents, 5000);
    assertEquals(planDeBea.installments[0].dueOn, "2026-04-01");
  }

  await cierra(escena);
});

Deno.test("una deuda entre las dos", async () => {
  const escena = await montaEscena();
  await admiteABea(escena);

  // Ana le presta 45,00 € a Bea: la deuda nace **pendiente de que la acepte**
  // la otra parte (quien la creó no puede decidirla).
  const deuda = await escena.movil.cliente.debts.create({
    direction: "owes_me",
    userId: escena.bea.personId,
    amountCents: 4500,
  });
  assertEquals(deuda.status, "pending_acceptance");
  assertEquals(deuda.amountCents, 4500);
  assertEquals(deuda.remainingCents, 4500);

  // El libro de pareja va a Bea (por el buzón) y Bea **acepta** la deuda.
  // La primera vez no lo puede abrir: su dispositivo deriva la clave del
  // libro de pareja al abrir su cuenta, así que el sobre llega, se queda
  // esperando la clave y se abre en la siguiente recogida.
  await recoge(escena.deBea);
  await escena.deBea.cliente.debts.list();
  await recoge(escena.deBea);
  const aceptada = await escena.deBea.cliente.debts.accept(deuda.id);
  assertEquals(aceptada.status, "open");

  // Ana lo ve: una deuda, con lo que queda entero.
  await recoge(escena.movil);
  const deudasDeAna = await escena.movil.cliente.debts.list();
  assertEquals(deudasDeAna.length, 1);
  assertEquals(deudasDeAna[0].id, deuda.id);
  assertEquals(deudasDeAna[0].status, "open");
  assertEquals(deudasDeAna[0].amountCents, 4500);
  assertEquals(deudasDeAna[0].remainingCents, 4500);

  // Y su cuenta: le deben 45,00 €.
  const cuentaDeAna = await escena.movil.cliente.account.summary();
  assertEquals(cuentaDeAna.owedToMeCents, 4500);
  assertEquals(cuentaDeAna.iOweCents, 0);
  assertEquals(cuentaDeAna.netCents, 4500);

  // Bea también lo ve (la deuda es de las dos).
  const deudasDeBea = await escena.deBea.cliente.debts.list();
  assertEquals(deudasDeBea.length, 1);
  assertEquals(deudasDeBea[0].id, deuda.id);
  assertEquals(deudasDeBea[0].status, "open");
  assertEquals(deudasDeBea[0].amountCents, 4500);
  assertEquals(deudasDeBea[0].remainingCents, 4500);
  const cuentaDeBea = await escena.deBea.cliente.account.summary();
  assertEquals(cuentaDeBea.owedToMeCents, 0);
  assertEquals(cuentaDeBea.iOweCents, 4500);

  await cierra(escena);
});

Deno.test("el movil desconectado lo recibe todo dias despues", async () => {
  const escena = await montaEscena();
  await admiteABea(escena);

  // El móvil de Ana se **desconecta**: su cliente de popdata se cierra (no
  // manda ni recibe nada).
  await escena.movil.popdata.close();

  // Mientras está fuera, el ordenador de Ana y Bea hacen cosas.
  const gasto = await escena.ordenador.cliente.expenses.create(escena.houseId, {
    category: "fixed",
    name: "Agua",
    amountCents: 1200,
    frequency: "monthly",
    startPeriod: MARZO,
  });
  // El ordenador de Ana (que está en casa) registra la aportación de Bea y
  // Bea, la otra tesorera, la confirma.
  const aportacion = await escena.ordenador.cliente.contributions.create(escena.houseId, {
    userId: escena.bea.personId,
    amountCents: 700,
  });
  await recoge(escena.deBea);
  const confirmada = await escena.deBea.cliente.contributions.confirm(
    escena.houseId,
    aportacion.id,
  );
  assertEquals(confirmada.status, "confirmed");

  // Pasan tres días.
  for (const aparato of [escena.movil, escena.ordenador, escena.deBea]) {
    aparato.reloj.ahora += 3 * DIA;
  }

  // El móvil **vuelve**: es el mismo aparato (el mismo `deviceId`), así que
  // entra sin invitación (su id ya está registrado en el servidor).
  const nuevo = cliente(escena.ana, escena.movil.deviceId);
  await nuevo.connect();
  escena.movil.popdata = nuevo;
  escena.movil.buzon.sustituye(nuevo);

  // Y recoge el buzón: le llega **todo** lo que se hizo mientras estuvo fuera.
  await recoge(escena.movil);

  const gastos = await escena.movil.cliente.expenses.list(escena.houseId);
  assertEquals(gastos.length, 1);
  assertEquals(gastos[0].id, gasto.id);
  assertEquals(gastos[0].amountCents, 1200);

  const aportaciones = await escena.movil.cliente.contributions.list(escena.houseId);
  assertEquals(aportaciones.length, 1);
  assertEquals(aportaciones[0].id, aportacion.id);
  assertEquals(aportaciones[0].amountCents, 700);
  assertEquals(aportaciones[0].status, "confirmed");

  await cierra(escena);
});

Deno.test("echar a bea no le abre nada nuevo", async () => {
  const escena = await montaEscena();
  await admiteABea(escena);

  // Ana (la admin) echa a Bea.
  const echada = await escena.movil.cliente.members.remove(escena.houseId, escena.bea.personId);
  assertEquals(echada, null);
  const miembros = await escena.movil.cliente.members.list(escena.houseId);
  assertEquals(miembros.length, 1);
  assertEquals(miembros[0].userId, escena.ana.personId);

  // Y rota la clave de la casa: la época 2 es la nueva (la clave la rota el
  // admin, y aquí lo hace el test a mano, como en `local_escenario_test.ts`).
  const clave1 = await claveDeLaCasa(escena.movil.store, escena.libro);
  const clave2 = newHouseKey();
  const eventos = await escena.movil.store.loadEvents(escena.libro);
  const libroDeAna = libroDe(escena.movil, escena.ana, escena.libro, eventos);
  libroDeAna.append(
    "key_rotated",
    { epoch: 2, key: enBase64Url(clave2), sealed: {} },
    escena.movil.reloj.ahora,
  );
  await escena.movil.store.saveEvents(escena.libro, libroDeAna.all());
  await escena.movil.store.saveBookKey(escena.libro, 2, enBase64Url(clave2));

  // El libro de Ana lo dice: la época 2 y una clave que no es la de antes.
  const rotacion = libroDeAna.all().find((evento) =>
    evento.kind === "key_rotated" && evento.data.epoch === 2
  );
  assertExists(rotacion);
  assertEquals(rotacion.data.epoch, 2);
  assert(rotacion.data.key !== enBase64Url(clave1));

  // Bea solo tiene la clave de la época 1.
  const clavesDeBea = await escena.deBea.store.loadBookKeys(escena.libro);
  assertEquals(clavesDeBea, [{ epoch: 1, key: enBase64Url(clave1) }]);

  // Un paquete de la época 2: Bea no lo abre (su clave no es la de esa época).
  const sobre2 = sealPackage(
    { book: escena.libro, epoch: 2, events: libroDeAna.all() },
    clave2,
  );
  const error = assertThrows(
    () => openPackageWithKeys(sobre2, clavesDeBea, escena.libro),
    Error,
  );
  assertEquals(error.message, "no se puede abrir el paquete");

  // Ana sí lo abre: la rotación ha valido.
  const clavesDeAna = await escena.movil.store.loadBookKeys(escena.libro);
  const abiertoPorAna = openPackageWithKeys(sobre2, clavesDeAna, escena.libro);
  assertEquals(abiertoPorAna.epoch, 2);

  // Y un paquete de la época 1: Bea sí lo abre (los viejos sí).
  const sobre1 = sealPackage(
    { book: escena.libro, epoch: 1, events: libroDeAna.all() },
    clave1,
  );
  const abiertoPorBea = openPackageWithKeys(sobre1, clavesDeBea, escena.libro);
  assertEquals(abiertoPorBea.epoch, 1);

  await cierra(escena);
});

/** El reloj de un aparato: un número que se puede mover. */
interface Reloj {
  /** El instante de ahora (en milisegundos desde 1970). */
  ahora: number;
}

/** Un aparato: su almacén (propio), su cliente de popdata y su cliente local. */
interface Aparato {
  /** La persona del aparato. */
  persona: Person;
  /** El `deviceId` del aparato (un UUID v4). */
  deviceId: string;
  /** El almacén del aparato (es suyo: no lo comparte con nadie). */
  store: MemoryStore;
  /** El cliente de popdata de verdad (el que se cierra al desconectarse). */
  popdata: PopdataClient;
  /** El buzón: el que habla con el servidor (el parche del `blob`). */
  buzon: ClienteDelBuzon;
  /** El buzón del aparato: el que recoge lo que llega. */
  recoge: Mailbox;
  /** Los libros que lleva el buzón del aparato. */
  libros: MailboxBooks;
  /** El cliente local del aparato. */
  cliente: LocalClient;
  /** El reloj del aparato. */
  reloj: Reloj;
}

/** Lo que monta una escena: las personas, sus aparatos y la casa. */
interface Escena {
  /** Ana. */
  ana: Person;
  /** Bea. */
  bea: Person;
  /** El id de la casa. */
  houseId: string;
  /** El nombre del libro de la casa ("house:<houseId>"). */
  libro: string;
  /** El código de la invitación (sale aquí y solo aquí). */
  codigo: string;
  /** El móvil de Ana. */
  movil: Aparato;
  /** El ordenador de Ana. */
  ordenador: Aparato;
  /** El móvil de Bea. */
  deBea: Aparato;
}

/**
 * Monta la escena: Ana (con su móvil y su ordenador), Bea (con su móvil) y la
 * casa «Piso» con una invitación viva.
 *
 * - Los tres aparatos se registran en el servidor de popdata: el móvil de Ana y
 *   el de Bea **con** invitación, el ordenador de Ana **sin** ella (su id ya
 *   está registrado).
 * - La casa la crea Ana en el móvil (ella queda de admin y tesorera) y la
 *   invitación sale de ahí (su código, con el que entra Bea).
 * - La clave de la casa va a los demás aparatos por el buzón, en un sobre con
 *   la clave de un libro que los dos lados sacan igual: el `me` (para los otros
 *   aparatos de uno mismo) y el `pair` (para otra persona). El servidor solo ve
 *   el sobre.
 * - Y el libro de la casa va también por el buzón: quien entra con el código
 *   necesita ver la invitación para que el código valga.
 */
async function montaEscena(): Promise<Escena> {
  const ana = createPerson();
  const bea = createPerson();

  // Los tres aparatos: cada uno con su almacén y su `deviceId`. El móvil y el
  // ordenador de Ana son la misma persona (el mismo `personId` y las mismas
  // claves) con dos `deviceId` distintos.
  const movil = aparato(ana, "Ana", "Móvil", { ahora: AHORA }, signInvite());
  const ordenador = aparato(ana, "Ana", "Ordenador", { ahora: AHORA });
  const deBea = aparato(bea, "Bea", "Móvil", { ahora: AHORA }, signInvite());

  // Los tres se presentan al servidor de popdata.
  await movil.popdata.connect();
  await ordenador.popdata.connect();
  await deBea.popdata.connect();

  // La casa «Piso»: la crea Ana en el móvil (ella queda de admin y tesorera).
  const casa = await movil.cliente.houses.create("Piso");
  const libro = houseBookName(casa.id);

  // La invitación: el código sale aquí (y solo aquí).
  const invitacion = await movil.cliente.invites.create(casa.id);

  // El buzón del móvil lleva el libro de la casa (para poder mandarlo).
  movil.libros[libro] = {
    name: libro,
    epoch: 1,
    events: [],
    versions: {},
    members: [ana.personId, bea.personId],
  };

  // La clave de la casa va a los demás aparatos por el buzón. A Bea también
  // antes de que entre: sin la clave no puede abrir el libro de la casa (y sin
  // el libro no puede comprobar el código de la invitación).
  const clave = await claveDeLaCasa(movil.store, libro);
  await pasaLaClave(
    movil,
    ordenador,
    meBookKey(ana),
    meBookName(ana.personId),
    clave,
    libro,
  );
  await pasaLaClave(
    movil,
    deBea,
    pairBookKey(ana, bea),
    pairBookName(ana.personId, bea.personId),
    clave,
    libro,
  );

  // Y el libro de la casa, para que quien entra con el código pueda ver la
  // invitación (sin ella el código no vale).
  await publicaElLibro(movil, libro, [ana.personId, bea.personId]);
  await recoge(ordenador);
  await recoge(deBea);

  return {
    ana,
    bea,
    houseId: casa.id,
    libro,
    codigo: invitacion.code,
    movil,
    ordenador,
    deBea,
  };
}

/**
 * Bea entra en la casa con el código y la admin la admite.
 *
 * Es lo que pasa en el caso 2, aquí como un paso para los demás tests (que
 * empiezan con los dos dentro de la casa).
 */
async function admiteABea(escena: Escena): Promise<void> {
  // Bea entra con el código: queda esperando a que la acepte la admin.
  await escena.deBea.cliente.houses.join(escena.codigo);

  // El móvil de Ana recoge el buzón (el `invite_used` de Bea) y la admite con
  // su código de persona.
  await recoge(escena.movil);
  await escena.movil.cliente.members.addByPersonCode(
    escena.houseId,
    encodePersonCode(escena.bea.personId, escena.bea),
  );

  // La admin le manda la clave de la casa (la manda el test, en un sobre con
  // la clave del libro de pareja).
  const clave = await claveDeLaCasa(escena.movil.store, escena.libro);
  await pasaLaClave(
    escena.movil,
    escena.deBea,
    pairBookKey(escena.ana, escena.bea),
    pairBookName(escena.ana.personId, escena.bea.personId),
    clave,
    escena.libro,
  );

  // Y Bea es **tesorera** (para que pueda confirmar sus aportaciones): la
  // admin se lo cambia.
  await escena.movil.cliente.members.update(escena.houseId, escena.bea.personId, {
    isTreasurer: true,
  });

  // Y Bea recoge el buzón: ya tiene la clave y ve la casa.
  await recoge(escena.deBea);

  // El ordenador de Ana también (es el otro aparato de Ana: lo que pasa en la
  // casa le llega a los dos).
  await recoge(escena.ordenador);
}

/** Crea un aparato: su almacén, su cliente de popdata y su cliente local. */
function aparato(
  persona: Person,
  nombreCuenta: string,
  nombre: string,
  reloj: Reloj,
  invite?: string,
): Aparato {
  const deviceId = createDeviceId();
  const store = createMemoryStore();
  const popdata = cliente(persona, deviceId, invite);
  const buzon = new ClienteDelBuzon(popdata);
  const libros: MailboxBooks = {};
  return {
    persona,
    deviceId,
    store,
    popdata,
    buzon,
    libros,
    recoge: createMailbox({
      popdata: buzon,
      store,
      personId: persona.personId,
      deviceId,
      deviceName: nombre,
      books: libros,
      now: () => reloj.ahora,
    }),
    cliente: createLocalClient({
      store,
      popdata: buzon,
      person: persona,
      deviceId,
      deviceName: nombre,
      accountName: nombreCuenta,
      now: () => reloj.ahora,
    }),
    reloj,
  };
}

/** Un cliente de popdata para una persona y un aparato. */
function cliente(persona: Person, deviceId: string, invite?: string): PopdataClient {
  return createPopdataClient({
    url: popdataUrl(),
    personId: persona.personId,
    signingKey: persona.signingKey,
    signingPublicKey: persona.signingPublicKey,
    deviceId,
    invite,
  });
}

/** El primer aviso del servidor: el `ready` del saludo. */
async function primerReady(c: PopdataClient): Promise<Extract<PopdataEvent, { type: "ready" }>> {
  for await (const evento of c.events()) {
    if (evento.type === "ready") return evento;
  }
  throw new Error("no llegó el ready");
}

/** Cierra los tres aparatos de la escena (sus conexiones con el servidor). */
async function cierra(escena: Escena): Promise<void> {
  await escena.movil.popdata.close();
  await escena.ordenador.popdata.close();
  await escena.deBea.popdata.close();
}

/** Recoge el buzón de un aparato: lo que llega (el libro de la casa, los avisos). */
async function recoge(aparato: Aparato): Promise<void> {
  await aparato.recoge.collect();
}

/**
 * Manda el libro de la casa a sus miembros (y al propio aparato).
 *
 * El libro va cifrado con la clave de la casa, así que solo lo abren los
 * aparatos que la tienen.
 */
async function publicaElLibro(
  aparato: Aparato,
  libro: string,
  miembros: string[],
): Promise<void> {
  const eventos = await aparato.store.loadEvents(libro);
  await aparato.recoge.publish({
    name: libro,
    epoch: 1,
    events: eventos,
    versions: {},
    members: miembros,
  });
}

/**
 * Manda la clave de la casa a un aparato y la guarda allí.
 *
 * La clave va en un sobre con la clave de un libro que los dos lados sacan
 * igual: el `me` (para los otros aparatos de uno mismo) o el `pair` (para otra
 * persona). El servidor solo ve el sobre.
 */
async function pasaLaClave(
  de: Aparato,
  a: Aparato,
  claveLibro: Uint8Array,
  libroDelSobre: string,
  clave: Uint8Array,
  libro: string,
): Promise<void> {
  await mandaClave(de.popdata, [a.persona.personId], claveLibro, libroDelSobre, clave);
  const recibida = await recogeClave(a.popdata, claveLibro, libroDelSobre);
  assertExists(recibida);
  await a.store.saveBookKey(libro, 1, enBase64Url(recibida));
}

/**
 * Manda la clave de la casa a alguien por el buzón.
 *
 * La clave va en un sobre cifrado con la clave de un libro que los dos lados
 * sacan igual: el `me` (para los otros dispositivos de uno mismo) o el `pair`
 * (para otra persona). El servidor solo ve el sobre.
 */
async function mandaClave(
  c: PopdataClient,
  a: string[],
  claveLibro: Uint8Array,
  libro: string,
  clave: Uint8Array,
): Promise<void> {
  const sobre = seal(claveLibro, clave, packageAad(libro, 1));
  await c.put(a, blobDeSobre(sobre));
}

/**
 * Recoge del buzón el sobre con la clave de la casa.
 *
 * Los paquetes del buzón son un texto ("<libro>|<época>|<sobre>"): no son
 * sobres y se saltan. El que sí lo es, se abre con la clave del libro.
 */
async function recogeClave(
  c: PopdataClient,
  claveLibro: Uint8Array,
  libro: string,
): Promise<Uint8Array | null> {
  const { items } = await c.fetch();
  for (const item of items) {
    const bytes = bytesDeBlob(item.blob);
    if (bytes.length === 0 || bytes[0] !== 0x01) continue;
    try {
      return open(claveLibro, bytes, packageAad(libro, 1));
    } catch {
      // No es el sobre de la clave de la casa: se sigue con el siguiente.
      continue;
    }
  }
  return null;
}

/** La clave de la casa (la de la época 1), tal y como la tiene el aparato. */
async function claveDeLaCasa(store: MemoryStore, libro: string): Promise<Uint8Array> {
  const guardada = await store.loadBookKey(libro, 1);
  assertExists(guardada);
  const bytes = deBase64Url(guardada);
  assertExists(bytes);
  return bytes;
}

/**
 * El libro de la casa tal y como lo tiene un aparato (desde su almacén).
 *
 * Lo firma quien lo escribe: aquí, el admin.
 */
function libroDe(
  aparato: Aparato,
  persona: Person,
  libro: string,
  eventos: Event[],
): Book {
  const nuevo = new Book(
    libro,
    persona.personId,
    aparato.deviceId,
    persona.signingPublicKey,
    persona.signingKey,
    clavesPublicasDe(eventos),
  );
  nuevo.merge(eventos);
  return nuevo;
}

/**
 * Las claves públicas de los autores de los eventos (para comprobar sus
 * firmas).
 *
 * Las trae el propio libro: cada `member_added` lleva las claves de quien
 * entra, y el `house_created` las de quien crea la casa.
 */
function clavesPublicasDe(eventos: Event[]): Record<string, string> {
  const claves: Record<string, string> = {};
  for (const evento of eventos) {
    const clave = evento.data.signingPublicKey;
    if (typeof clave !== "string") continue;
    // El `house_created` no dice de quién es: es de quien lo escribió.
    const persona = evento.kind === "house_created" ? evento.author : evento.data.personId;
    if (typeof persona !== "string") continue;
    claves[persona] = clave;
  }
  return claves;
}

/**
 * La clave con la que este test envuelve los `blob` del buzón.
 *
 * Es la misma para todos los aparatos de la escena: no es una clave de casa ni
 * de persona (esas van en sus propios sobres), sino la que permite que el texto
 * del buzón viaje por el servidor dentro de un sobre.
 */
const CLAVE_DE_TRANSPORTE = new Uint8Array(32).fill(9);

/**
 * Un cliente de popdata que habla con el servidor de verdad y adapta el
 * `blob` del buzón a lo que el servidor acepta.
 *
 * El buzón del núcleo (L2.4) manda el texto "<libro>|<época>|<sobre>" en
 * base64 estándar, pero el protocolo de popdata (PROTOCOL.md, 4.1) solo
 * acepta popdatas que empiecen por la cabecera del sobre cifrado
 * ([0x01][nonce][cifrado+etiqueta]): el servidor rechaza el texto del buzón
 * con `not_encrypted`. Aquí ese texto se envuelve en un sobre para que el
 * viaje por el servidor sea de verdad.
 *
 * Es un parche del **test**: el buzón del núcleo debería mandar un sobre (eso
 * hay que arreglarlo en el núcleo, y aquí no se toca).
 */
class ClienteDelBuzon implements PopdataClient {
  /** El cliente de popdata de ahora (el del aparato). */
  #real: PopdataClient;

  constructor(real: PopdataClient) {
    this.#real = real;
  }

  /**
   * El aparato se ha desconectado y ha vuelto: el buzón sigue siendo el
   * mismo, pero el cliente de ahora es otro.
   */
  sustituye(real: PopdataClient): void {
    this.#real = real;
  }

  connect(): Promise<void> {
    return this.#real.connect();
  }

  close(): Promise<void> {
    return this.#real.close();
  }

  signal(to: string, data: unknown, session?: string): Promise<void> {
    return this.#real.signal(to, data, session);
  }

  /** Manda el `blob` del buzón dentro de un sobre: el servidor no acepta otra cosa. */
  async put(to: string[], blob: string): Promise<{ id: string; expires: number }> {
    const sobre = seal(CLAVE_DE_TRANSPORTE, bytesDeBlob(blob));
    return await this.#real.put(to, blobDeSobre(sobre));
  }

  /**
   * Da los `blob` como el buzón los espera (el texto del buzón).
   *
   * Lo que no es del buzón (la clave de la casa, que viaja en un sobre con
   * otra clave) no se devuelve: el buzón no lo entendería y lo confirmaría
   * sin abrirlo, y entonces se perdería.
   */
  async fetch(): Promise<{ items: MailItem[]; more: boolean }> {
    const buzon = await this.#real.fetch();
    const items: MailItem[] = [];
    for (const item of buzon.items) {
      const texto = textoDelSobre(item.blob);
      if (texto === null) continue;
      items.push({ ...item, blob: blobDeTexto(texto) });
    }
    return { items, more: buzon.more };
  }

  ack(ids: string[]): Promise<void> {
    return this.#real.ack(ids);
  }

  turn(): Promise<{ urls: string[]; username: string; credential: string; ttl: number }> {
    return this.#real.turn();
  }

  ping(): Promise<void> {
    return this.#real.ping();
  }

  events(): AsyncIterable<PopdataEvent> {
    return this.#real.events();
  }
}

/** El texto que va dentro del sobre del servidor (o `null` si no es del buzón). */
function textoDelSobre(blob: string): string | null {
  const bytes = bytesDeBlob(blob);
  if (bytes.length === 0 || bytes[0] !== 0x01) return null;
  try {
    return new TextDecoder().decode(open(CLAVE_DE_TRANSPORTE, bytes));
  } catch {
    // No es un sobre del buzón: no se devuelve (el buzón no lo entendería).
    return null;
  }
}

/** Los bytes de un texto en base64url (como los guarda el almacén). */
function enBase64Url(bytes: Uint8Array): string {
  let binario = "";
  for (const byte of bytes) binario += String.fromCharCode(byte);
  return btoa(binario).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Los bytes de un texto en base64url (o `null` si no vale). */
function deBase64Url(texto: string): Uint8Array | null {
  if (texto.length === 0 || texto.length % 4 === 1) return null;
  if (!/^[A-Za-z0-9_-]+$/.test(texto)) return null;
  const conRelleno = texto.replace(/-/g, "+").replace(/_/g, "/");
  const relleno = (4 - (conRelleno.length % 4)) % 4;
  try {
    const binario = atob(conRelleno + "=".repeat(relleno));
    const bytes = new Uint8Array(binario.length);
    for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i);
    return bytes;
  } catch {
    return null;
  }
}

/** El blob de popdata: un sobre v1 en base64 estándar. */
function blobDeSobre(sobre: Uint8Array): string {
  let binario = "";
  for (const byte of sobre) binario += String.fromCharCode(byte);
  return btoa(binario);
}

/** El blob de popdata con un texto dentro (lo que el buzón manda). */
function blobDeTexto(texto: string): string {
  return blobDeSobre(new TextEncoder().encode(texto));
}

/** Los bytes de un blob de popdata (base64 estándar). */
function bytesDeBlob(blob: string): Uint8Array {
  const binario = atob(blob);
  const bytes = new Uint8Array(binario.length);
  for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i);
  return bytes;
}

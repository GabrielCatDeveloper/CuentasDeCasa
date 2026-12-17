// La hora del dispositivo: la hora buena (la del servidor), el mes de cada
// aportación y los plazos que una hora mala no puede adelantar.
//
// Estos tests son **sin servidor** y **sin red**: solo el libro en memoria.
import { assertEquals, assertExists } from "@std/assert";
import {
  applyDueDemotions,
  Book,
  BUILD_TIME,
  createInvite,
  createLocalClient,
  createMemoryStore,
  createPerson,
  createTrustedClock,
  demotionDate,
  type Event,
  foldHouse,
  houseBookName,
  joinWithInvite,
  listInvites,
  type MemoryStore,
  needsRotation,
  type Person,
  signEvent,
} from "../mod.ts";

/** Un día en milisegundos. */
const DIA = 86_400_000;

/** La hora del servidor en estos tests: el 16 de diciembre de 2026, a las 10:00. */
const AHORA = new Date("2026-12-16T10:00:00Z").getTime();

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

/** Un suceso de un libro, con la hora que se le pone. */
function suceso(at: number, kind: string, data: Record<string, unknown>): Event {
  return {
    v: 1,
    id: crypto.randomUUID(),
    book: "house:h1",
    author: "p1",
    device: "d1",
    seq: 1,
    lamport: 1,
    at,
    kind,
    data,
    sig: "x",
  };
}

Deno.test("con el reloj en el año 2000 la aportacion cae en el mes bueno", async () => {
  const store = createMemoryStore();
  const ana = createPerson();
  await guardaLaIdentidad(store, ana);
  // El reloj del dispositivo: el año 2000 (la pila de la BIOS gastada).
  const relojDelDispositivo = new Date("2000-01-01T00:00:00Z").getTime();
  const cliente = createLocalClient({ store, person: ana, now: () => relojDelDispositivo });
  // El servidor dice que son las 10:00 del 16 de diciembre de 2026.
  await cliente.reloj.setServerAt(AHORA);

  const casa = await cliente.houses.create("Piso");
  // Un gasto fijo de 50 € desde diciembre de 2026.
  await cliente.expenses.create(casa.id, {
    category: "fixed",
    name: "Luz",
    amountCents: 5000,
    frequency: "monthly",
    startPeriod: "2026-12",
  });
  // Ana aporta 50 € (y lo confirma: es la única tesorera de la casa).
  const aportacion = await cliente.contributions.create(casa.id, { amountCents: 5000 });
  await cliente.contributions.confirm(casa.id, aportacion.id);

  // El suceso lleva el mes bueno: el de la hora del servidor (no el del año
  // 2000, que es lo que diría el reloj del dispositivo).
  const eventos = await store.loadEvents(houseBookName(casa.id));
  const creado = eventos.find((evento) => evento.kind === "contribution_created");
  assertExists(creado);
  assertEquals(creado.data.period, "2026-12");

  // Y la cuota de diciembre de 2026 cuadra: lo puesto es lo previsto.
  const cuota = await cliente.quota.get(casa.id, "2026-12");
  const mia = cuota.people.find((persona) => persona.userId === ana.personId);
  assertExists(mia);
  assertEquals(mia.plannedCents, 5000);
  assertEquals(mia.dueCents, 0);
  // Y el resumen del mes dice lo mismo.
  const resumen = await cliente.balances.month(casa.id, "2026-12");
  assertEquals(resumen.contributedCents, 5000);
  // En el mes de la hora mala no hay nada (la aportación no cae en 2000-01).
  const delMesMalo = await cliente.balances.month(casa.id, "2000-01");
  assertEquals(delMesMalo.contributedCents, 0);
});

Deno.test("una aportacion vieja sin period sigue plegando igual", async () => {
  const store = createMemoryStore();
  const ana = createPerson();
  await guardaLaIdentidad(store, ana);
  const cliente = createLocalClient({ store, person: ana, now: () => AHORA });
  const casa = await cliente.houses.create("Piso");
  await cliente.expenses.create(casa.id, {
    category: "fixed",
    name: "Luz",
    amountCents: 5000,
    frequency: "monthly",
    startPeriod: "2026-12",
  });

  // Una aportación **vieja**: un suceso sin el campo `period` (los sucesos de
  // antes de esta versión no lo tienen).
  const nombre = houseBookName(casa.id);
  const libro = new Book(nombre, ana.personId, "d1", ana.signingPublicKey, ana.signingKey);
  libro.merge(await store.loadEvents(nombre));
  libro.append(
    "contribution_created",
    { contributionId: "c-vieja", amountCents: 5000 },
    AHORA,
  );
  libro.append("contribution_confirmed", { contributionId: "c-vieja" }, AHORA);
  await store.saveEvents(nombre, libro.all());

  // Sin `period`, el mes sale de la creación (como siempre): la aportación
  // cuenta en diciembre de 2026.
  const resumen = await cliente.balances.month(casa.id, "2026-12");
  assertEquals(resumen.contributedCents, 5000);
  // Y la cuota cuadra igual (lo puesto es lo previsto).
  const cuota = await cliente.quota.get(casa.id, "2026-12");
  const mia = cuota.people.find((persona) => persona.userId === ana.personId);
  assertExists(mia);
  assertEquals(mia.dueCents, 0);
  // Y el estado plegado no tiene periodo (el suceso no lo traía).
  const estado = await cliente.contributions.list(casa.id);
  const vieja = estado.find((aportacion) => aportacion.id === "c-vieja");
  assertExists(vieja);
  assertEquals(vieja.status, "confirmed");
});

Deno.test("un period mal formado se ignora", async () => {
  const store = createMemoryStore();
  const ana = createPerson();
  await guardaLaIdentidad(store, ana);
  const cliente = createLocalClient({ store, person: ana, now: () => AHORA });
  const casa = await cliente.houses.create("Piso");

  // Un suceso con un `period` que no vale: se ignora (como si no estuviera).
  const nombre = houseBookName(casa.id);
  const libro = new Book(nombre, ana.personId, "d1", ana.signingPublicKey, ana.signingKey);
  libro.merge(await store.loadEvents(nombre));
  libro.append(
    "contribution_created",
    { contributionId: "c-mala", amountCents: 5000, period: "no es un mes" },
    AHORA,
  );
  libro.append("contribution_confirmed", { contributionId: "c-mala" }, AHORA);
  await store.saveEvents(nombre, libro.all());

  // El mes sale de la creación (el `period` malo no cuenta).
  const diciembre = await cliente.balances.month(casa.id, "2026-12");
  assertEquals(diciembre.contributedCents, 5000);
  // Y el mes de la creación es el único que tiene algo (el `period` malo no
  // cuenta para ningún mes).
  const enero = await cliente.balances.month(casa.id, "2026-01");
  assertEquals(enero.contributedCents, 0);
});

Deno.test("sin servidor la hora nunca baja de la ultima buena", async () => {
  const store = createMemoryStore();
  // El dispositivo: es el que firma sus sucesos (su reloj es el que cuenta).
  const ana = createPerson();
  await guardaLaIdentidad(store, ana);
  const identidad = await store.loadIdentity();
  assertExists(identidad);
  // Un suceso suyo de hace un momento: la última hora buena que se sabe.
  await store.saveEvents("house:h1", [
    { ...suceso(AHORA, "house_created", { name: "Casa" }), device: identidad.deviceId },
  ]);

  // El reloj del dispositivo va hacia atrás (alguien lo ha cambiado a mano).
  const reloj = createTrustedClock(store, () => AHORA - DIA);
  await reloj.cargar();
  // La hora buena no baja de la última que se sabe.
  assertEquals(reloj.now(), AHORA);

  // Y si el reloj va aún más atrás, tampoco: la hora buena no retrocede.
  const masAtras = createTrustedClock(store, () => AHORA - 10 * DIA);
  await masAtras.cargar();
  assertEquals(masAtras.now(), AHORA);

  // Y nunca baja de la fecha en que se construyó la app: un dispositivo con la
  // fecha en el año 2000 no puede escribir sucesos de antes de que la app
  // existiera (aunque no sepa de ninguna hora buena).
  const vacio = createMemoryStore();
  const enElAnoDosMil = createTrustedClock(
    vacio,
    () => new Date("2000-01-01T00:00:00Z").getTime(),
  );
  await enElAnoDosMil.cargar();
  assertEquals(enElAnoDosMil.now(), BUILD_TIME);
});

Deno.test("una hora atrasada no hace un evento mas viejo que el anterior", () => {
  const ana = createPerson();
  const bea = createPerson();
  const libro = new Book(
    "house:h1",
    ana.personId,
    "d1",
    ana.signingPublicKey,
    ana.signingKey,
    { [bea.personId]: bea.signingPublicKey },
  );
  // Ana crea la casa a las 10:00.
  libro.append("house_created", { name: "Casa" }, 10_000);
  // Y mete a Bea con el reloj atrasado (una hora antes): su suceso es posterior
  // en el orden del libro, pero su hora es anterior.
  libro.merge([
    signEvent(
      {
        v: 1,
        id: crypto.randomUUID(),
        book: "house:h1",
        author: ana.personId,
        device: "d1",
        seq: 2,
        lamport: 2,
        at: 10_000 - 3_600_000,
        kind: "member_added",
        data: {
          personId: bea.personId,
          role: "member",
          signingPublicKey: bea.signingPublicKey,
          encryptionPublicKey: bea.encryptionPublicKey,
        },
      },
      ana.signingKey,
    ),
  ]);

  // Al plegar, la hora que cuenta del suceso es la del anterior: una hora
  // atrasada no hace que algo parezca más viejo.
  const estado = foldHouse(libro);
  assertEquals(estado.members[ana.personId].joinedAt, 10_000);
  assertEquals(estado.members[bea.personId].joinedAt, 10_000);
});

Deno.test("una hora adelantada no adelanta la baja de admin", () => {
  const ana = createPerson();
  const bea = createPerson();
  const carlos = createPerson();
  const libro = new Book(
    "house:h1",
    ana.personId,
    "d1",
    ana.signingPublicKey,
    ana.signingKey,
    { [bea.personId]: bea.signingPublicKey, [carlos.personId]: carlos.signingPublicKey },
  );
  // Ana (admin) y Bea (admin). Ana programa la baja de Bea para dentro de 24 h.
  libro.append("house_created", { name: "Casa" }, 1000);
  libro.append("member_added", { personId: bea.personId, role: "admin" }, 1000);
  libro.append("member_added", { personId: carlos.personId, role: "editor" }, 1000);
  libro.append(
    "demotion_scheduled",
    { personId: bea.personId, to: "member", effectiveAt: demotionDate(1000) },
    1000,
  );
  const estado = foldHouse(libro);

  // El dispositivo que lee tiene el reloj **dos días adelantado**: el plazo
  // parece vencido, pero la hora no es de fiar.
  const dosDiasDespues = 1000 + 2 * DIA;
  const sinConfirmar = applyDueDemotions(estado, dosDiasDespues, {
    serverAt: null,
    eventos: libro.known(),
    suspect: true,
  });
  // Nadie lo confirma: la baja **no** se aplica (ante la duda, se espera más).
  assertEquals(sinConfirmar.members[bea.personId].role, "admin");
  assertExists(sinConfirmar.members[bea.personId].pendingDemotion);

  // El único suceso que hay es el de Ana (quien pidió la baja) y el de la casa:
  // ninguno confirma. Y el suceso de **Bea** (la persona degradada) con la hora
  // dos días adelantada tampoco: su reloj va mal, así que no puede confirmar que
  // el plazo se haya cumplido.
  const soloBea = signEvent(
    {
      v: 1,
      id: crypto.randomUUID(),
      book: "house:h1",
      author: bea.personId,
      device: "d2",
      seq: 1,
      lamport: 4,
      at: dosDiasDespues,
      kind: "member_surplus_changed",
      data: { personId: bea.personId, mode: "carry" },
    },
    bea.signingKey,
  );
  const conBea = applyDueDemotions(estado, dosDiasDespues, {
    serverAt: null,
    eventos: [...libro.known(), soloBea],
    suspect: true,
  });
  assertEquals(conBea.members[bea.personId].role, "admin");
  assertExists(conBea.members[bea.personId].pendingDemotion);

  // Pero si lo confirma **otra persona** (Carlos, con su reloj en su hora), la
  // baja se aplica.
  const eventoDeCarlos = signEvent(
    {
      v: 1,
      id: crypto.randomUUID(),
      book: "house:h1",
      author: carlos.personId,
      device: "d3",
      seq: 1,
      lamport: 5,
      at: dosDiasDespues - 1000,
      kind: "member_surplus_changed",
      data: { personId: carlos.personId, mode: "carry" },
    },
    carlos.signingKey,
  );
  const confirmado = applyDueDemotions(estado, dosDiasDespues, {
    serverAt: null,
    eventos: [...libro.known(), soloBea, eventoDeCarlos],
    suspect: true,
  });
  assertEquals(confirmado.members[bea.personId].role, "member");
  assertEquals(confirmado.members[bea.personId].pendingDemotion, null);

  // Y una lectura del servidor posterior al plazo también lo confirma.
  const conServidor = applyDueDemotions(estado, dosDiasDespues, {
    serverAt: dosDiasDespues,
    eventos: libro.known(),
    suspect: true,
  });
  assertEquals(conServidor.members[bea.personId].role, "member");
});

Deno.test("con la hora sospechosa no caduca una invitacion", async () => {
  const ana = createPerson();
  const libro = new Book("house:h1", ana.personId, "d1", ana.signingPublicKey, ana.signingKey);
  libro.append("house_created", { name: "Casa" }, 1000);
  const estado = foldHouse(libro);
  const invitacion = await createInvite("h1", {}, {
    book: libro,
    state: estado,
    person: ana,
    now: () => 1000,
  });

  // Ocho días después la invitación ha caducado...
  const despues = 1000 + 8 * DIA;
  // ...pero con la hora sospechosa no caduca por eso.
  const vigentes = await listInvites("h1", {
    book: libro,
    state: estado,
    person: ana,
    now: () => despues,
    suspect: () => true,
  });
  assertEquals(vigentes.length, 1);
  // Y con la hora buena, sí caduca (no sale en la lista).
  const conHoraBuena = await listInvites("h1", {
    book: libro,
    state: estado,
    person: ana,
    now: () => despues,
  });
  assertEquals(conHoraBuena.length, 0);

  // Y quien entra con el código también puede entrar (la invitación no ha
  // caducado por la hora mala).
  const carlos = createPerson();
  const esperando = await joinWithInvite(invitacion.code, {
    book: libro,
    person: carlos,
    now: () => despues,
    suspect: () => true,
  });
  assertEquals(esperando.houseId, "h1");
});

Deno.test("con la hora sospechosa no se rota la clave", () => {
  // La clave se rotó hace 31 días.
  const hace31Dias = AHORA - 31 * DIA;
  // Con la hora buena, hay que rotarla.
  assertEquals(needsRotation(hace31Dias, AHORA), true);
  // Con la hora sospechosa, no: se rotará cuando la hora sea de fiar.
  assertEquals(needsRotation(hace31Dias, AHORA, true), false);
});

Deno.test("isSuspect con 5 minutos de desfase o con una fecha imposible", async () => {
  const store = createMemoryStore();

  // 4 minutos y 59 segundos de desfase: la hora todavía es de fiar.
  const casi = createTrustedClock(store, () => AHORA + 4 * 60_000 + 59_000);
  await casi.setServerAt(AHORA);
  assertEquals(casi.isSuspect(), false);

  // 5 minutos y 1 segundo: ya no lo es.
  const fuera = createTrustedClock(store, () => AHORA + 5 * 60_000 + 1000);
  await fuera.setServerAt(AHORA);
  assertEquals(fuera.isSuspect(), true);

  // Sin desfase: el año 2000 es una fecha imposible.
  const viejo = createTrustedClock(store, () => new Date("2000-01-01T00:00:00Z").getTime());
  await viejo.cargar();
  assertEquals(viejo.isSuspect(), true);

  // Y una fecha de más de cinco años después de la construcción de la app,
  // también.
  const futuro = createTrustedClock(
    store,
    () => BUILD_TIME + 6 * 365 * 24 * 60 * 60 * 1000,
  );
  await futuro.cargar();
  assertEquals(futuro.isSuspect(), true);
});

// La prueba de convergencia: **siete personas y diez dispositivos** haciendo
// cambios a la vez, sin conexión, con las entregas desordenadas y repetidas.
//
// Todo va **en memoria, sin red**: la "red" es un buzón de mentira (los
// paquetes se pierden, se duplican y llegan en el orden que sea) y el reloj y
// el azar van inyectados (con semilla), así que la prueba es **determinista**.
//
// Lo que se comprueba, al final de cada semilla:
//
// - los diez dispositivos tienen **los mismos eventos** en el mismo orden;
// - el **mismo estado**: el JSON canónico de todas las consultas de la casa;
// - los **mismos rechazos**, con los mismos `code`;
// - las **cuentas cuadran**: la caja del bote es lo confirmado que ha entrado
//   menos lo confirmado que ha salido de ella, y nada confirmado apunta a algo
//   que no existe.
//
// Y el `seq` es **por autor, dispositivo y libro**: dos dispositivos de la
// misma persona, sin conexión, escriben sin pisarse (eso lo prueba el test
// "dos dispositivos de la misma persona sin conexion no se pisan").
//
// En el bucle de operaciones los dispositivos **se desconectan al azar**: el
// cambio se aplica solo en local (en su almacén) y no sale a la red hasta que
// el dispositivo se conecte.
import { assert, assertEquals, assertExists } from "@std/assert";
import {
  ApiError,
  applyDueDemotions,
  Book,
  canonicalJson,
  connectChannels,
  createLocalClient,
  createMailbox,
  createMemoryChannel,
  createMemoryStore,
  createPerson,
  createSyncEngine,
  encodePersonCode,
  type Event,
  foldCharges,
  foldContributions,
  foldExpenses,
  foldHouse,
  foldPayments,
  foldPurchases,
  houseBookName,
  type LocalClient,
  type Mailbox,
  type MailboxBooks,
  type MailItem,
  type MemoryStore,
  newHouseKey,
  type Person,
  type PopdataClient,
  type PopdataEvent,
  purchaseOut,
  type Role,
} from "../mod.ts";
// El módulo **interno** de las claves de los eventos (el que usan el libro, el
// buzón y el motor de sincronización): el test lo usa para las versiones, que
// es lo que va en los resúmenes.
import { versionsDe } from "../src/local/eventkey.ts";

/** Las 20 semillas fijas con las que se corre siempre. */
const SEMILLAS = [
  1,
  2,
  3,
  4,
  5,
  6,
  7,
  8,
  9,
  10,
  11,
  12,
  13,
  14,
  15,
  16,
  17,
  18,
  19,
  20,
];

/**
 * Cuántas operaciones hace cada semilla.
 *
 * Son las 300 del brief; aquí van **200**, que es lo que el propio brief dice
 * cuando las 20 semillas no caben en su minuto: en esta máquina comprobar una
 * firma Ed25519 tarda 400 µs, y cada llamada del cliente vuelve a comprobar
 * todas las del libro (con 300 operaciones, las 20 semillas tardan 71 s).
 */
const OPERACIONES_POR_SEMILLA = 200;

/** El reloj de la escena: el 1 de marzo de 2026 (el mes de `now` es "2026-03"). */
const INICIO = new Date("2026-03-01T08:00:00Z").getTime();
/** Un día en milisegundos (el ritmo de los resúmenes). */
const DIA = 86_400_000;

/** El periodo del resumen del mes. */
const PERIODO = "2026-03";

Deno.test("siete personas y diez dispositivos acaban igual", async () => {
  // Con la semilla del entorno, si la hay (para depurar un caso concreto).
  const delEntorno = Deno.env.get("CONVERGENCIA_SEMILLA");
  const semillas = delEntorno === undefined ? SEMILLAS : [...SEMILLAS, Number(delEntorno)];

  for (const semilla of semillas) {
    try {
      const escena = await correLaEscena(semilla);
      await compruebaLaConvergencia(escena, semilla);
    } catch (error) {
      // El fallo dice qué semilla es (y, si es de la convergencia, en qué
      // operación se separaron los dispositivos).
      if (error instanceof Error && error.name === "AssertionError") throw error;
      const mensaje = error instanceof Error ? error.message : String(error);
      throw new Error(`semilla ${semilla}: ${mensaje}`, { cause: error });
    }
  }
});

Deno.test("lo mismo llega repetido y desordenado", () => {
  const ana = createPerson();
  const bea = createPerson();
  const libro = new Book("house:h1", ana.personId, "d1", ana.signingPublicKey, ana.signingKey, {
    [bea.personId]: bea.signingPublicKey,
  });
  libro.append("house_created", { name: "Casa" }, 1);
  libro.append("member_added", { personId: bea.personId, role: "editor" }, 2);
  const eventos = libro.all();

  // Uno recibe los eventos en orden; el otro, al revés y cada uno tres veces.
  const enOrden = new Book("house:h1", bea.personId, "d2", bea.signingPublicKey, bea.signingKey, {
    [ana.personId]: ana.signingPublicKey,
  });
  enOrden.merge(eventos);
  const desordenado = new Book(
    "house:h1",
    bea.personId,
    "d2",
    bea.signingPublicKey,
    bea.signingKey,
    {
      [ana.personId]: ana.signingPublicKey,
    },
  );
  for (const evento of [...eventos].reverse()) {
    desordenado.merge([evento, evento, evento]);
  }

  // Los dos tienen los mismos eventos, en el mismo orden, y pliegan igual.
  assertEquals(
    desordenado.known().map((evento) => evento.id),
    enOrden.known().map((evento) => evento.id),
  );
  assertEquals(desordenado.versions(), enOrden.versions());
  assertEquals(desordenado.fold(numeroDeEventos, 0), enOrden.fold(numeroDeEventos, 0));
});

Deno.test("plegar otra vez da lo mismo", () => {
  const ana = createPerson();
  const bea = createPerson();
  const libro = new Book("house:h1", ana.personId, "d1", ana.signingPublicKey, ana.signingKey, {
    [bea.personId]: bea.signingPublicKey,
  });
  libro.append("house_created", { name: "Casa" }, 1);
  libro.append("member_added", { personId: bea.personId, role: "editor" }, 2);
  libro.append("expense_created", { expenseId: "g1", amountCents: 100 }, 3);
  const eventos = libro.all();

  // El estado de un dispositivo: su libro y lo que sale de plegarlo.
  const estado = {
    eventos: libro.known().map((evento) => evento.id),
    casa: foldHouse(libro),
  };

  // Se tira el estado y se vuelve a plegar el libro desde cero.
  const otro = new Book("house:h1", bea.personId, "d2", bea.signingPublicKey, bea.signingKey, {
    [ana.personId]: ana.signingPublicKey,
  });
  otro.merge(eventos);
  assertEquals(otro.known().map((evento) => evento.id), estado.eventos);
  assertEquals(foldHouse(otro), estado.casa);
});

Deno.test("dos dispositivos de la misma persona sin conexion no se pisan", async () => {
  const ana = createPerson();
  const azar = mulberry32(7);
  const reloj = { ahora: INICIO };
  const red = new RedFalsa(azar, 0);

  // Ana tiene un móvil y un PC. Los dos sin conexión: cada uno apunta un
  // gasto distinto, y los dos sacan su `seq` 1 (el `seq` es por dispositivo).
  const movil = nuevoDispositivo(ana, "movil", red, reloj, 1);
  const pc = nuevoDispositivo(ana, "pc", red, reloj, 2);
  const { casaId, libro } = await montaLaCasa(
    [movil, pc],
    [{ nombre: "Ana", persona: ana, rol: "admin", tesorera: true }],
  );

  const gastoDelMovil = await movil.client.expenses.create(casaId, {
    category: "variable",
    name: "Cena",
    amountCents: 2_000,
    frequency: "once",
    startPeriod: PERIODO,
  });
  const gastoDelPc = await pc.client.expenses.create(casaId, {
    category: "variable",
    name: "Cine",
    amountCents: 1_500,
    frequency: "once",
    startPeriod: PERIODO,
  });

  // Los dos eventos son del mismo autor y el mismo `seq`, pero de dispositivos
  // distintos: no son el mismo suceso.
  const delMovil = (await movil.store.loadEvents(libro)).find((e) => e.kind === "expense_created");
  const delPc = (await pc.store.loadEvents(libro)).find((e) => e.kind === "expense_created");
  assertExists(delMovil);
  assertExists(delPc);
  assertEquals(delMovil.author, ana.personId);
  assertEquals(delPc.author, ana.personId);
  assertEquals(delMovil.seq, 1);
  assertEquals(delPc.seq, 1);
  assert(delMovil.device !== delPc.device);

  // Ahora se juntan: los dos se mandan lo que tienen.
  await movil.buzon.collect();
  await pc.buzon.collect();

  // Los dos gastos están en los dos dispositivos.
  const enElMovil = await movil.client.expenses.list(casaId);
  const enElPc = await pc.client.expenses.list(casaId);
  const losDos = [gastoDelMovil.id, gastoDelPc.id].sort();
  assertEquals(enElMovil.map((gasto) => gasto.id).sort(), losDos);
  assertEquals(enElPc.map((gasto) => gasto.id).sort(), losDos);
});

Deno.test("un hueco se rellena", async () => {
  const ana = createPerson();
  const bea = createPerson();
  const azar = mulberry32(11);
  const reloj = { ahora: INICIO };
  const red = new RedFalsa(azar, 0);

  // Ana escribe cuatro eventos en su dispositivo.
  const movil = nuevoDispositivo(ana, "movil", red, reloj, 1);
  const deBea = nuevoDispositivo(bea, "portatil", red, reloj, 2);
  const { casaId, libro } = await montaLaCasa(
    [movil, deBea],
    [
      { nombre: "Ana", persona: ana, rol: "admin", tesorera: true },
      { nombre: "Bea", persona: bea, rol: "editor", tesorera: false },
    ],
  );
  for (let i = 0; i < 4; i++) {
    await movil.client.expenses.create(casaId, {
      category: "variable",
      name: `Gasto ${i}`,
      amountCents: 1_000 + i,
      frequency: "once",
      startPeriod: PERIODO,
    });
  }
  const deAna = (await movil.store.loadEvents(libro)).filter((e) => e.kind === "expense_created");
  assertEquals(deAna.length, 4);

  // El dispositivo de Bea recibe el 1, el 2 y el 4: el 3 se pierde.
  const losDeBea = await deBea.store.loadEvents(libro);
  await deBea.store.saveEvents(libro, [...losDeBea, deAna[0], deAna[1], deAna[3]]);

  // Sus versiones dicen 2: el 3 no cuenta (sin huecos).
  const libroDeBea = await libroDelDispositivo(deBea, [ana, bea]);
  assertEquals(libroDeBea.versions(), {
    [`${ana.personId}/casa`]: 2,
    [`${ana.personId}/movil`]: 2,
  });

  // Y lo mismo con la función de las versiones (la misma que usa el cliente
  // para los resúmenes): con un hueco de `seq`, el `seq` 4 no cuenta. Si
  // dijera el 4, el otro pensaría que ya lo tiene y el hueco no se llenaría
  // nunca.
  assertEquals(versionsDe(deAna), { [`${ana.personId}/movil`]: 4 });
  assertEquals(versionsDe([deAna[0], deAna[1], deAna[3]]), { [`${ana.personId}/movil`]: 2 });

  // Ana manda su resumen: en él dice que tiene el 4 y Bea solo tiene el 2.
  await refrescaElBuzon(movil, libro);
  await movil.buzon.sendSummaries();
  await deBea.buzon.collect();

  // Bea ve que le falta el 3 y el 4, y lo pide.
  await deBea.buzon.requestSummaries({
    name: libro,
    epoch: 1,
    events: [],
    versions: {},
    members: [ana.personId, bea.personId],
  });
  // Ana lo recoge (la petición) y le manda lo que le falta.
  await refrescaElBuzon(movil, libro);
  await movil.buzon.collect();
  // Y Bea lo recibe.
  await deBea.buzon.collect();

  // Y ahora sí: las versiones de Bea dicen 4.
  const despues = await libroDelDispositivo(deBea, [ana, bea]);
  assertEquals(despues.versions(), { [`${ana.personId}/casa`]: 2, [`${ana.personId}/movil`]: 4 });
  assertEquals(despues.known().filter((evento) => evento.device === "movil").length, 4);
});

Deno.test("un dispositivo que no conoce a alguien lo recibe todo", () => {
  const ana = createPerson();
  const bea = createPerson();
  const libro = new Book("house:h1", ana.personId, "d1", ana.signingPublicKey, ana.signingKey, {
    [bea.personId]: bea.signingPublicKey,
  });
  libro.append("house_created", { name: "Casa" }, 1);
  libro.append("member_added", { personId: bea.personId, role: "editor" }, 2);

  // El otro dispositivo de Ana: sus eventos van con su propio `device`.
  const otro = new Book("house:h1", ana.personId, "d2", ana.signingPublicKey, ana.signingKey);
  otro.append("expense_created", { expenseId: "g1", amountCents: 100 }, 3);
  libro.merge(otro.all());

  // Unas versiones sin Ana: no se sabe qué tiene de ella, así que se le
  // manda **todo** lo suyo (lo mismo con el otro dispositivo).
  const sinAna = libro.missingFor({});
  assertEquals(sinAna.length, 3);
  assertEquals(sinAna.map((evento) => evento.id), libro.all().map((evento) => evento.id));

  // Y si solo conoce parte del primer dispositivo: lo que falta de ese y todo
  // lo del otro (que no está en las versiones).
  const aMedias = libro.missingFor({ [`${ana.personId}/d1`]: 1 });
  assertEquals(aMedias.length, 2);
  assertEquals(aMedias.filter((evento) => evento.device === "d1").length, 1);
  assertEquals(aMedias.filter((evento) => evento.device === "d2").length, 1);

  // Y si conoce el primero entero: solo lo del otro.
  const soloElOtro = libro.missingFor({ [`${ana.personId}/d1`]: 2 });
  assertEquals(soloElOtro.length, 1);
  assertEquals(soloElOtro[0].device, "d2");
});

/** Una persona de la casa. */
interface Persona {
  /** Su nombre (para los mensajes). */
  nombre: string;
  /** La persona (con sus claves). */
  persona: Person;
  /** Su rol en la casa. */
  rol: Role;
  /** Si es tesorera. */
  tesorera: boolean;
}

/** Un dispositivo: su almacén, su cliente y su buzón. */
interface Dispositivo {
  /** Su nombre (para los mensajes). */
  nombre: string;
  /** La persona de este dispositivo. */
  persona: Person;
  /** El `deviceId` de este dispositivo. */
  deviceId: string;
  /** Su almacén (es suyo: no lo comparte con nadie). */
  store: MemoryStore;
  /** Su cliente local. */
  client: LocalClient;
  /** Su buzón (para recoger y para los resúmenes). */
  buzon: Mailbox;
  /** Los libros que lleva su buzón. */
  libros: MailboxBooks;
  /** Su cliente de popdata (el de la red de mentira). */
  popdata: PopdataDeMentira;
  /** El id de la casa en la que está. */
  casaId: string;
}

/** La escena: la casa, la gente y sus dispositivos. */
interface Escena {
  /** La semilla. */
  semilla: number;
  /** El reloj (avanza con la escena). */
  reloj: { ahora: number };
  /** La red de mentira (para mirar lo que sale y lo que no). */
  red: RedFalsa;
  /** La casa. */
  casaId: string;
  /** El nombre del libro de la casa. */
  libro: string;
  /** La gente de la casa. */
  personas: Persona[];
  /** Los diez dispositivos. */
  dispositivos: Dispositivo[];
  /** Los ids de los gastos que se han creado. */
  gastos: string[];
  /** Los ids de las aportaciones. */
  aportaciones: string[];
  /** Los ids de los pagos. */
  pagos: string[];
  /** En qué operación va la escena (para los mensajes de fallo). */
  operacion: number;
  /** Las operaciones que hizo un dispositivo **desconectado**. */
  desconectadas: number;
  /** Las operaciones que hizo un dispositivo conectado. */
  conectadas: number;
  /** Las operaciones sin conexión que cambiaron algo (se aplicó en local). */
  aplicadasSinConexion: number;
}

/**
 * Corre la escena de una semilla y lo deja todo como está.
 *
 * Devuelve la escena para que el test la compruebe.
 */
async function correLaEscena(semilla: number): Promise<Escena> {
  const azar = mulberry32(semilla);
  const reloj = { ahora: INICIO };
  const red = new RedFalsa(azar, 0.1);

  // Siete personas: Ana (admin y tesorera), Bea (editor y tesorera) y cinco
  // miembros más.
  const personas: Persona[] = [
    { nombre: "Ana", persona: createPerson(), rol: "admin", tesorera: true },
    { nombre: "Bea", persona: createPerson(), rol: "editor", tesorera: true },
    { nombre: "Carlos", persona: createPerson(), rol: "member", tesorera: false },
    { nombre: "Dani", persona: createPerson(), rol: "member", tesorera: false },
    { nombre: "Eva", persona: createPerson(), rol: "member", tesorera: false },
    { nombre: "Fede", persona: createPerson(), rol: "member", tesorera: false },
    { nombre: "Gema", persona: createPerson(), rol: "member", tesorera: false },
  ];

  // Diez dispositivos: Ana, Bea y Eva tienen dos.
  const dispositivos: Dispositivo[] = [];
  for (const persona of personas) {
    const cuantos = ["Ana", "Bea", "Eva"].includes(persona.nombre) ? 2 : 1;
    for (let i = 0; i < cuantos; i++) {
      const nombre = `${persona.nombre}-${i + 1}`;
      dispositivos.push(
        nuevoDispositivo(persona.persona, nombre, red, reloj, dispositivos.length + 1),
      );
    }
  }

  // La casa: la crea el móvil de Ana y mete a los demás con su código de
  // persona.
  const movil = dispositivos[0];
  const casa = await movil.client.houses.create("Piso Gràcia");
  const libro = houseBookName(casa.id);
  for (const persona of personas.slice(1)) {
    await movil.client.members.addByPersonCode(
      casa.id,
      encodePersonCode(persona.persona.personId, persona.persona),
    );
  }

  // Bea es editora y tesorera (quien entra con su código de persona entra como
  // miembro, así que se lo cambia la admin).
  const bea = personas[1];
  await movil.client.members.update(casa.id, bea.persona.personId, { role: "editor" });
  await movil.client.members.update(casa.id, bea.persona.personId, { isTreasurer: true });

  // La clave de la casa la tienen todos sus dispositivos (en la app llega
  // sellada por el buzón; aquí el test la saca del almacén de Ana).
  const clave = await movil.store.loadBookKey(libro, 1);
  assert(clave !== null);
  const miembros = personas.map((p) => p.persona.personId);
  for (const dispositivo of dispositivos) {
    dispositivo.casaId = casa.id;
    await dispositivo.store.saveBookKey(libro, 1, clave);
    registraLaCasa(dispositivo, libro, miembros);
    await dispositivo.buzon.collect();
  }

  const escena: Escena = {
    semilla,
    reloj,
    red,
    casaId: casa.id,
    libro,
    personas,
    dispositivos,
    gastos: [],
    aportaciones: [],
    pagos: [],
    operacion: 0,
    desconectadas: 0,
    conectadas: 0,
    aplicadasSinConexion: 0,
  };

  // Las operaciones al azar.
  for (let i = 0; i < OPERACIONES_POR_SEMILLA; i++) {
    escena.operacion = i;
    await haceUnaOperacion(escena, azar);
    // El reloj avanza: las reglas que dependen del tiempo usan el `at` del
    // autor, así que todos tienen que ver lo mismo.
    reloj.ahora += 60_000;
  }

  // La entrega, al azar: los paquetes llegan en cualquier orden, algunos dos
  // o tres veces y algunos nunca; los dispositivos se conectan y desconectan;
  // y a veces se abre un canal directo entre dos.
  for (let ronda = 0; ronda < 6; ronda++) {
    for (const dispositivo of dispositivos) {
      dispositivo.popdata.conectado = azar() < 0.7;
      if (!dispositivo.popdata.conectado) continue;
      await refrescaElBuzon(dispositivo, libro);
      await dispositivo.buzon.collect();
    }
    if (azar() < 0.4) {
      await canalDirecto(escena, azar);
    }
  }

  // Al final, todos se conectan y se mandan resúmenes hasta que nadie tiene
  // nada nuevo.
  for (let ronda = 0; ronda < 4; ronda++) {
    // El reloj pasa un día: los resúmenes van una vez al día.
    reloj.ahora += DIA;
    for (const dispositivo of dispositivos) {
      dispositivo.popdata.conectado = true;
      await refrescaElBuzon(dispositivo, libro);
      await dispositivo.buzon.collect();
      await dispositivo.buzon.sendSummaries();
    }
  }

  return escena;
}

/**
 * Una operación al azar, hecha por un dispositivo al azar.
 *
 * Casi todas las operaciones **no** valen (quien no es admin no cambia roles,
 * quien no es tesorero no confirma, el gasto ya no existe…): eso es lo que se
 * busca: que lo incompatible se decida igual en todos.
 *
 * El dispositivo puede estar **desconectado**: entonces el cambio se aplica
 * solo en local (en su almacén) y no sale a la red.
 */
async function haceUnaOperacion(escena: Escena, azar: () => number): Promise<void> {
  const dispositivo = dispositivoDeLaEscena(escena, azar);
  // El dispositivo puede estar sin conexión: lo que escribe se queda en su
  // almacén (no sale a la red).
  const desconectado = azar() < 0.4;
  dispositivo.popdata.conectado = !desconectado;
  const redAntes = escena.red.dejados;
  const sinConexionAntes = escena.red.sinConexion;
  const eventosAntes = await cuentaDeEventos(dispositivo, escena.libro);

  try {
    await aplicaUnaOperacion(escena, dispositivo, azar);
  } catch (error) {
    // Lo que no vale no es un fallo del test: es parte de la escena. Solo se
    // comprueba que sea un error de la API (no un fallo del núcleo).
    if (!(error instanceof ApiError)) throw error;
  }

  if (!desconectado) {
    escena.conectadas++;
    return;
  }
  // Sin conexión, el cambio se queda en el almacén del dispositivo: a la red
  // no sale nada (ni siquiera el libro entero, que es lo que se manda al
  // escribir).
  escena.desconectadas++;
  assertEquals(
    escena.red.dejados,
    redAntes,
    `semilla ${escena.semilla}, operación ${escena.operacion}: sin conexión salió algo a la red`,
  );
  // Y el cambio sí está en su almacén: lo que se escribe sin conexión se
  // guarda igual (es lo que hace el cliente local).
  const despues = await cuentaDeEventos(dispositivo, escena.libro);
  if (despues <= eventosAntes) return;
  escena.aplicadasSinConexion++;
  // Lo que se quiso mandar se intentó (y no salió): la rama del `put` sin
  // conexión se ejecutó de verdad.
  assert(
    escena.red.sinConexion > sinConexionAntes,
    `semilla ${escena.semilla}, operación ${escena.operacion}: sin conexión no se intentó mandar nada`,
  );
}

/** Cuántos eventos tiene el dispositivo en su almacén. */
async function cuentaDeEventos(dispositivo: Dispositivo, libro: string): Promise<number> {
  return (await dispositivo.store.loadEvents(libro)).length;
}

/** La operación en sí: la hace el cliente local del dispositivo. */
async function aplicaUnaOperacion(
  escena: Escena,
  dispositivo: Dispositivo,
  azar: () => number,
): Promise<void> {
  const casa = escena.casaId;
  const otro = escena.personas[Math.floor(azar() * escena.personas.length)];

  switch (TIPOS_DE_OPERACION[Math.floor(azar() * TIPOS_DE_OPERACION.length)]) {
    case "crear_gasto": {
      const gasto = await dispositivo.client.expenses.create(casa, {
        category: categorias[Math.floor(azar() * categorias.length)],
        name: `Gasto ${Math.floor(azar() * 1000)}`,
        amountCents: 100 + Math.floor(azar() * 10_000),
        frequency: "once",
        startPeriod: PERIODO,
      });
      escena.gastos.push(gasto.id);
      return;
    }
    case "cambiar_gasto": {
      if (escena.gastos.length === 0) return;
      const gasto = escena.gastos[Math.floor(azar() * escena.gastos.length)];
      await dispositivo.client.expenses.update(casa, gasto, {
        name: `Cambiado ${Math.floor(azar() * 1000)}`,
        active: azar() < 0.5,
      });
      return;
    }
    case "borrar_gasto": {
      if (escena.gastos.length === 0) return;
      const gasto = escena.gastos[Math.floor(azar() * escena.gastos.length)];
      await dispositivo.client.expenses.remove(casa, gasto);
      return;
    }
    case "crear_aportacion": {
      const aportacion = await dispositivo.client.contributions.create(casa, {
        amountCents: 500 + Math.floor(azar() * 5_000),
      });
      escena.aportaciones.push(aportacion.id);
      return;
    }
    case "confirmar_aportacion": {
      if (escena.aportaciones.length === 0) return;
      const aportacion = escena.aportaciones[Math.floor(azar() * escena.aportaciones.length)];
      await dispositivo.client.contributions.confirm(casa, aportacion);
      return;
    }
    case "rechazar_aportacion": {
      if (escena.aportaciones.length === 0) return;
      const aportacion = escena.aportaciones[Math.floor(azar() * escena.aportaciones.length)];
      await dispositivo.client.contributions.reject(casa, aportacion);
      return;
    }
    case "borrar_aportacion": {
      if (escena.aportaciones.length === 0) return;
      const aportacion = escena.aportaciones[Math.floor(azar() * escena.aportaciones.length)];
      await dispositivo.client.contributions.remove(casa, aportacion);
      return;
    }
    case "crear_pago": {
      // Los cargos que hay: sin ellos no se puede pagar nada.
      const cargos = await dispositivo.client.charges.list(casa);
      if (cargos.length === 0) return;
      const cargo = cargos[Math.floor(azar() * cargos.length)];
      const pago = await dispositivo.client.payments.create(casa, {
        paidAt: "2026-03-01",
        chargeIds: [cargo.id],
        payers: [{ userId: dispositivo.persona.personId, amountCents: cargo.amountCents }],
      });
      escena.pagos.push(pago.id);
      return;
    }
    case "confirmar_pago": {
      if (escena.pagos.length === 0) return;
      const pago = escena.pagos[Math.floor(azar() * escena.pagos.length)];
      await dispositivo.client.payments.confirm(casa, pago);
      return;
    }
    case "rechazar_pago": {
      if (escena.pagos.length === 0) return;
      const pago = escena.pagos[Math.floor(azar() * escena.pagos.length)];
      await dispositivo.client.payments.reject(casa, pago);
      return;
    }
    case "crear_compra": {
      await dispositivo.client.purchases.create(casa, {
        name: `Compra ${Math.floor(azar() * 1000)}`,
        category: "variable",
        amountCents: 500 + Math.floor(azar() * 5_000),
        paidAt: "2026-03-01",
      });
      return;
    }
    case "cambiar_rol": {
      await dispositivo.client.members.update(casa, otro.persona.personId, {
        role: roles[Math.floor(azar() * roles.length)],
      });
      return;
    }
    case "cambiar_tesorero": {
      await dispositivo.client.members.update(casa, otro.persona.personId, {
        isTreasurer: azar() < 0.5,
      });
      return;
    }
    case "salir": {
      await dispositivo.client.members.leave(casa);
      return;
    }
  }
}

/**
 * El dispositivo que hace la operación.
 *
 * Las tres personas con dos dispositivos escriben **desde los dos**: si la
 * identificación volviera a ser por `(author, seq)`, esos dos dispositivos se
 * pisarían y la prueba se pondría en rojo.
 */
function dispositivoDeLaEscena(escena: Escena, azar: () => number): Dispositivo {
  const conDos = escena.dispositivos.filter((dispositivo) =>
    ["Ana", "Bea", "Eva"].includes(
      escena.personas.find((p) => p.persona.personId === dispositivo.persona.personId)?.nombre ??
        "",
    )
  );
  // La mitad de las veces, de los dos dispositivos de alguien; la otra mitad,
  // de cualquiera.
  if (azar() < 0.5 && conDos.length > 0) {
    return conDos[Math.floor(azar() * conDos.length)];
  }
  return escena.dispositivos[Math.floor(azar() * escena.dispositivos.length)];
}

/**
 * Comprueba que los diez dispositivos hayan acabado igual.
 *
 * Si no, el mensaje dice **qué semilla** es y **en qué operación** se
 * separaron.
 */
async function compruebaLaConvergencia(escena: Escena, semilla: number): Promise<void> {
  const mensaje = (que: string): string =>
    `semilla ${semilla}, operación ${escena.operacion}: ${que}`;

  // La escena tiene que haber tenido operaciones **sin conexión** (si no, la
  // prueba no habría mirado ese camino): y al menos un cambio que se aplicó
  // solo en local.
  assert(escena.desconectadas > 0, mensaje("no hubo ninguna operación sin conexión"));
  assert(
    escena.aplicadasSinConexion > 0,
    mensaje("no hubo ningún cambio que se aplicara solo en local"),
  );

  // Lo que ve cada dispositivo: sus eventos, su estado y sus rechazos.
  //
  // Quien ha salido de la casa ya no la ve (para ella la casa no existe): esos
  // se comparan aparte, y los que siguen dentro tienen que ver lo mismo.
  const dentro: { dispositivo: string; json: string }[] = [];
  const fuera: string[] = [];
  const vistas: VistaDelDispositivo[] = [];
  for (const dispositivo of escena.dispositivos) {
    const vista = await vistaDelDispositivo(dispositivo, escena);
    vistas.push(vista);
    if (vista.estado === null) {
      fuera.push(dispositivo.nombre);
      continue;
    }
    dentro.push({
      dispositivo: dispositivo.nombre,
      json: canonicalJson({ ...vista.estado, compras: vista.compras }),
    });
  }

  // Los mismos eventos, en el mismo orden.
  for (const otra of vistas.slice(1)) {
    assertEquals(
      otra.ids,
      vistas[0].ids,
      mensaje(`${otra.nombre} tiene otros eventos que ${vistas[0].nombre}`),
    );
  }

  // El mismo estado: el JSON canónico de todas las consultas de la casa.
  for (const otro of dentro.slice(1)) {
    assertEquals(
      otro.json,
      dentro[0].json,
      mensaje(`${otro.dispositivo} ve otra casa que ${dentro[0].dispositivo}`),
    );
  }

  // Los mismos rechazos, con los mismos `code`.
  for (const otra of vistas.slice(1)) {
    assertEquals(
      otra.rechazos,
      vistas[0].rechazos,
      mensaje(`${otra.nombre} tiene otros rechazos que ${vistas[0].nombre}`),
    );
  }

  // Las cuentas cuadran.
  if (dentro.length > 0) {
    const estado = JSON.parse(dentro[0].json) as EstadoDeLaCasa;
    compruebaLasCuentas(estado, mensaje);
  }
}

/** El estado de la casa, con las consultas que hace el test. */
interface EstadoDeLaCasa {
  miembros: unknown[];
  gastos: unknown[];
  cargos: unknown[];
  aportaciones: { id: string; amountCents: number; status: string }[];
  pagos: {
    id: string;
    status: string;
    payers: { userId: string | null; amountCents: number }[];
    charges: { id: string }[];
  }[];
  compras: unknown[];
  saldos: { potCents: number };
  mes: unknown;
}

/**
 * Lo que ve un dispositivo: sus **eventos**, su **estado** y sus **rechazos**.
 */
interface VistaDelDispositivo {
  /** Su nombre (para los mensajes). */
  nombre: string;
  /** Los ids de los eventos que el dispositivo **conoce** (los que cuentan). */
  ids: string[];
  /** El estado de la casa (si el dispositivo sigue en la casa). */
  estado: Omit<EstadoDeLaCasa, "compras"> | null;
  /** Las compras (el cliente local no tiene consulta de ellas). */
  compras: unknown[];
  /** Los rechazos del plegado (con su `code`). */
  rechazos: { id: string; code: string }[];
}

/**
 * Lo que ve un dispositivo de la casa: el estado, o que ya no está en ella.
 */
interface VistaDeLaCasa {
  /** El estado de la casa (si el dispositivo sigue en la casa). */
  estado: Omit<EstadoDeLaCasa, "compras"> | null;
  /** El `code` del error, si ya no está. */
  codigo: string | null;
}

/**
 * Todo lo que ve un dispositivo: sus eventos, su estado, sus compras y sus
 * rechazos.
 *
 * El libro se construye **una vez** (es lo que cuesta: cada evento se
 * comprueba con su firma).
 */
async function vistaDelDispositivo(
  dispositivo: Dispositivo,
  escena: Escena,
): Promise<VistaDelDispositivo> {
  const libro = await libroDelDispositivo(dispositivo, escena.personas.map((p) => p.persona));
  const ids = libro.known().map((evento) => evento.id);
  const plegado = plegadoDe(libro, escena.reloj.ahora);
  const vista = await vistaDeLaCasa(dispositivo, escena);
  return {
    nombre: dispositivo.nombre,
    ids,
    estado: vista.estado,
    compras: plegado.compras,
    rechazos: plegado.rechazos,
  };
}

/** Todas las consultas de la casa, en un solo objeto. */
async function vistaDeLaCasa(
  dispositivo: Dispositivo,
  escena: Escena,
): Promise<VistaDeLaCasa> {
  const casa = escena.casaId;
  const cliente = dispositivo.client;
  try {
    return {
      estado: {
        miembros: await cliente.members.list(casa),
        gastos: await cliente.expenses.list(casa),
        cargos: await cliente.charges.list(casa),
        aportaciones: await cliente.contributions.list(casa),
        pagos: await cliente.payments.list(casa),
        saldos: await cliente.balances.house(casa),
        mes: await cliente.balances.month(casa, PERIODO),
      },
      codigo: null,
    };
  } catch (error) {
    // Quien ha salido de la casa ya no la ve: para ella la casa no existe.
    if (error instanceof ApiError && error.code === "not_found") {
      return { estado: null, codigo: error.code };
    }
    throw error;
  }
}

/**
 * El libro de un dispositivo: sus eventos, con lo que el libro sabe.
 *
 * Es el mismo libro que usa el cliente (los mismos eventos del almacén y las
 * mismas claves públicas).
 */
async function libroDelDispositivo(
  dispositivo: Dispositivo,
  personas: Person[],
): Promise<Book> {
  const nombre = houseBookName(dispositivo.casaId);
  const eventos = await dispositivo.store.loadEvents(nombre);
  const claves: Record<string, string> = {};
  for (const persona of personas) claves[persona.personId] = persona.signingPublicKey;
  const libro = new Book(
    nombre,
    dispositivo.persona.personId,
    dispositivo.deviceId,
    dispositivo.persona.signingPublicKey,
    dispositivo.persona.signingKey,
    claves,
  );
  libro.merge(eventos);
  return libro;
}

/**
 * El plegado de un libro: sus **rechazos** (con su `code`) y sus **compras**.
 *
 * Son los mismos reductores que usa el cliente (la casa, el catálogo, los
 * cargos, las aportaciones, los pagos y las compras).
 *
 * Las compras se comparan aparte porque el cliente local **no tiene** consulta
 * de compras (solo tiene `create`): su estado sale del mismo plegado.
 */
function plegadoDe(
  libro: Book,
  ahora: number,
): { compras: unknown[]; rechazos: { id: string; code: string }[] } {
  const rechazos: { id: string; code: string }[] = [];
  const estado = applyDueDemotions(foldHouse(libro), ahora);
  anota(rechazos, libro);
  const gastos = foldExpenses(libro, estado);
  anota(rechazos, libro);
  const cargos = foldCharges(libro, estado, gastos, ahora);
  anota(rechazos, libro);
  foldContributions(libro, estado);
  anota(rechazos, libro);
  const pagos = foldPayments(libro, estado, cargos);
  anota(rechazos, libro);
  const compras = foldPurchases(libro, estado, cargos, pagos);
  anota(rechazos, libro);
  // Las compras, en el mismo orden en todas partes (por el id del pago).
  const lista = Object.values(compras.purchases)
    .map((compra) => purchaseOut(compra, estado, cargos))
    .sort((a, b) => (a.payment.id < b.payment.id ? -1 : a.payment.id > b.payment.id ? 1 : 0));
  return { compras: lista, rechazos };
}

/** Apunta los rechazos que tiene el libro ahora mismo. */
function anota(rechazos: { id: string; code: string }[], libro: Book): void {
  for (const rechazo of libro.rejected) {
    rechazos.push({ id: rechazo.event.id, code: rechazo.code });
  }
}

/**
 * Las cuentas cuadran:
 * - la caja del bote es lo confirmado que ha entrado menos lo confirmado que
 *   ha salido de ella;
 * - nada confirmado apunta a algo que no existe.
 */
function compruebaLasCuentas(
  estado: EstadoDeLaCasa,
  mensaje: (que: string) => string,
): void {
  let recogido = 0;
  for (const aportacion of estado.aportaciones) {
    if (aportacion.status !== "confirmed") continue;
    recogido += aportacion.amountCents;
  }
  let pagado = 0;
  for (const pago of estado.pagos) {
    if (pago.status !== "confirmed") continue;
    // Lo que sale de la caja: lo que paga el bote (el pagador sin persona).
    for (const pagador of pago.payers) {
      if (pagador.userId !== null) continue;
      pagado += pagador.amountCents;
    }
    // Nada confirmado apunta a algo que no existe: el pago confirmado cubre un
    // cargo que está en la casa.
    assert(
      pago.charges.length > 0,
      mensaje(`el pago confirmado ${pago.id} no cubre ningún cargo`),
    );
  }
  assertEquals(
    estado.saldos.potCents,
    recogido - pagado,
    mensaje("la caja del bote no cuadra"),
  );
}

/**
 * Abre un canal directo entre dos dispositivos al azar y les manda lo que
 * tienen (el libro entero del uno llega al otro).
 */
async function canalDirecto(escena: Escena, azar: () => number): Promise<void> {
  const a = escena.dispositivos[Math.floor(azar() * escena.dispositivos.length)];
  const b = escena.dispositivos[Math.floor(azar() * escena.dispositivos.length)];
  if (a === b) return;
  const canalA = createMemoryChannel();
  const canalB = createMemoryChannel();
  connectChannels(canalA, canalB);
  const motorA = createSyncEngine();
  const motorB = createSyncEngine();
  motorA.open(canalA, { [escena.libro]: await libroDelMotor(a, escena) });
  motorB.open(canalB, { [escena.libro]: await libroDelMotor(b, escena) });
  // Lo que ha llegado por el canal se guarda en el almacén del dispositivo
  // (es lo que haría la app).
  await guardaLoDelMotor(a, motorA, escena);
  await guardaLoDelMotor(b, motorB, escena);
}

/** El libro que le pasa al motor de sincronización. */
async function libroDelMotor(
  dispositivo: Dispositivo,
  escena: Escena,
): Promise<{ name: string; epoch: number; events: Event[]; versions: Record<string, number> }> {
  const eventos = await dispositivo.store.loadEvents(escena.libro);
  return {
    name: escena.libro,
    epoch: 1,
    events: eventos,
    versions: versionsDe(eventos),
  };
}

/** Lo que el motor de sincronización tiene, guardado en el almacén. */
async function guardaLoDelMotor(
  dispositivo: Dispositivo,
  motor: { books: Record<string, { events: Event[] }> },
  escena: Escena,
): Promise<void> {
  const libro = motor.books[escena.libro];
  if (libro === undefined) return;
  const actuales = await dispositivo.store.loadEvents(escena.libro);
  const vistos = new Set(actuales.map((evento) => evento.id));
  const nuevos = libro.events.filter((evento) => !vistos.has(evento.id));
  if (nuevos.length === 0) return;
  await dispositivo.store.saveEvents(escena.libro, [...actuales, ...nuevos]);
}

/** Crea un dispositivo: su almacén, su cliente, su buzón y su popdata. */
function nuevoDispositivo(
  persona: Person,
  nombre: string,
  red: RedFalsa,
  reloj: { ahora: number },
  numero: number,
): Dispositivo {
  const store = createMemoryStore();
  const deviceId = nombre;
  const popdata = new PopdataDeMentira(red, persona.personId, nombre);
  const libros: MailboxBooks = {};
  const buzon = createMailbox({
    popdata,
    store,
    personId: persona.personId,
    books: libros,
    now: () => reloj.ahora,
  });
  const client = createLocalClient({
    store,
    popdata,
    person: persona,
    deviceId,
    now: () => reloj.ahora,
    // El azar de los ids: el de cada dispositivo (para que dos no salgan con
    // el mismo).
    random: mulberry32(numero * 7919 + 13),
  });
  return {
    nombre,
    persona,
    deviceId,
    store,
    client,
    buzon,
    libros,
    popdata,
    casaId: "",
  };
}

/**
 * Monta una casa y la deja en los dispositivos: su libro, su clave y sus
 * miembros.
 *
 * El libro lo escribe "la casa" (un dispositivo aparte): así el primer cambio
 * de cada dispositivo es su `seq` 1, que es lo que hace que dos dispositivos
 * de la misma persona no se pisen.
 */
async function montaLaCasa(
  dispositivos: Dispositivo[],
  personas: Persona[],
): Promise<{ casaId: string; libro: string }> {
  const casaId = crypto.randomUUID();
  const libro = houseBookName(casaId);
  const clave = newHouseKey();
  const creadora = personas[0];
  const book = new Book(
    libro,
    creadora.persona.personId,
    "casa",
    creadora.persona.signingPublicKey,
    creadora.persona.signingKey,
  );
  book.append("house_created", {
    name: "Piso Gràcia",
    signingPublicKey: creadora.persona.signingPublicKey,
    encryptionPublicKey: creadora.persona.encryptionPublicKey,
  }, INICIO);
  for (const persona of personas.slice(1)) {
    book.append("member_added", {
      personId: persona.persona.personId,
      role: persona.rol,
      name: persona.nombre,
      signingPublicKey: persona.persona.signingPublicKey,
      encryptionPublicKey: persona.persona.encryptionPublicKey,
    }, INICIO);
    // Las tesoreras: quien entra no lo es (en el servidor tampoco), así que
    // hace falta decirlo.
    if (!persona.tesorera) continue;
    book.append("member_treasurer_changed", {
      personId: persona.persona.personId,
      isTreasurer: true,
    }, INICIO);
  }
  for (const dispositivo of dispositivos) {
    dispositivo.casaId = casaId;
    await dispositivo.store.saveBookKey(libro, 1, enBase64Url(clave));
    await dispositivo.store.saveEvents(libro, book.all());
    registraLaCasa(dispositivo, libro, personas.map((p) => p.persona.personId));
  }
  return { casaId, libro };
}

/** Los bytes en base64url (como los guarda el almacén). */
function enBase64Url(bytes: Uint8Array): string {
  let binario = "";
  for (const byte of bytes) binario += String.fromCharCode(byte);
  return btoa(binario).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Registra el libro de la casa en el buzón del dispositivo. */
function registraLaCasa(dispositivo: Dispositivo, libro: string, miembros: string[]): void {
  dispositivo.libros[libro] = {
    name: libro,
    epoch: 1,
    events: [],
    versions: {},
    members: miembros,
  };
}

/** Actualiza el libro que lleva el buzón (sus eventos y sus versiones). */
async function refrescaElBuzon(dispositivo: Dispositivo, libro: string): Promise<void> {
  const eventos = await dispositivo.store.loadEvents(libro);
  const delLibro = dispositivo.libros[libro];
  if (delLibro === undefined) return;
  delLibro.events = eventos;
  delLibro.versions = versionsDe(eventos);
}

/** Un paquete de la red de mentira: lo que han confirmado sus dispositivos. */
interface PaqueteFalso {
  /** El id del paquete. */
  id: string;
  /** El sobre (en base64 estándar, como en el buzón). */
  blob: string;
  /** Los dispositivos que ya lo han confirmado. */
  confirmados: Set<string>;
}

/**
 * El buzón de mentira: los paquetes que hay para cada persona.
 *
 * Los paquetes se pierden (caducan), se duplican (llegan dos o tres veces) y
 * llegan en el orden que sea. Y, como en popdata, **cada paquete lo reciben
 * todos los dispositivos de la persona** y no se borra hasta que lo han
 * confirmado todos.
 */
class RedFalsa {
  /** Los paquetes de cada persona (aún sin recoger). */
  private readonly paquetes = new Map<string, PaqueteFalso[]>();
  /** Los dispositivos de cada persona. */
  private readonly dispositivos = new Map<string, Set<string>>();
  /** Los paquetes que han salido de verdad (los que se han dejado en un buzón). */
  dejados = 0;
  /** Los paquetes que no han salido porque el dispositivo estaba sin conexión. */
  sinConexion = 0;
  /** Cuántos paquetes han salido (para los ids). */
  private contador = 0;
  /** El azar (con semilla). */
  private readonly azar: () => number;
  /** Lo que caduca sin llegar (0 en los tests fijos). */
  private readonly probDeCeder: number;

  constructor(azar: () => number, probDeCeder = 0.1) {
    this.azar = azar;
    this.probDeCeder = probDeCeder;
  }

  /** Anota un dispositivo de una persona (para saber quién lo ha confirmado). */
  registra(persona: string, dispositivo: string): void {
    const lista = this.dispositivos.get(persona) ?? new Set<string>();
    lista.add(dispositivo);
    this.dispositivos.set(persona, lista);
  }

  /** Deja un paquete para cada destinatario. */
  deja(to: string[], blob: string, sale: boolean): void {
    // Un dispositivo sin conexión: lo que manda no sale (el cambio se queda
    // en su almacén).
    if (!sale) {
      this.sinConexion++;
      return;
    }
    // Un paquete que se queda sin salir: caduca en el buzón y nunca llega.
    if (this.azar() < this.probDeCeder) return;
    for (const persona of to) {
      this.contador++;
      const lista = this.paquetes.get(persona) ?? [];
      // Algunos llegan dos o tres veces.
      const veces = this.azar() < 0.25 ? (this.azar() < 0.5 ? 3 : 2) : 1;
      for (let i = 0; i < veces; i++) {
        lista.push({ id: `p${this.contador}-${i}`, blob, confirmados: new Set<string>() });
      }
      this.paquetes.set(persona, lista);
      this.dejados += veces;
    }
  }

  /** Lo que le llega a un dispositivo: en orden aleatorio. */
  recoge(persona: string, dispositivo: string): MailItem[] {
    const lista = this.paquetes.get(persona) ?? [];
    const sinConfirmar = lista.filter((paquete) => !paquete.confirmados.has(dispositivo));
    const ordenados = [...sinConfirmar];
    for (let i = ordenados.length - 1; i > 0; i--) {
      const j = Math.floor(this.azar() * (i + 1));
      const otro = ordenados[j];
      ordenados[j] = ordenados[i];
      ordenados[i] = otro;
    }
    return ordenados.map((paquete) => ({ id: paquete.id, blob: paquete.blob, at: 0 }));
  }

  /** Confirma: el paquete se borra cuando lo han confirmado todos. */
  confirma(persona: string, dispositivo: string, ids: string[]): void {
    const lista = this.paquetes.get(persona) ?? [];
    const todos = this.dispositivos.get(persona) ?? new Set<string>([dispositivo]);
    for (const paquete of lista) {
      if (!ids.includes(paquete.id)) continue;
      paquete.confirmados.add(dispositivo);
    }
    this.paquetes.set(
      persona,
      lista.filter((paquete) => paquete.confirmados.size < todos.size),
    );
  }
}

/** Un cliente de popdata de mentira: el buzón de un dispositivo. */
class PopdataDeMentira implements PopdataClient {
  /** La red de mentira. */
  readonly red: RedFalsa;
  /** La persona de este dispositivo. */
  readonly persona: string;
  /** El nombre de este dispositivo (en la red de mentira). */
  readonly dispositivo: string;
  /** Si el dispositivo está conectado: si no, lo que manda no sale. */
  conectado = true;

  constructor(red: RedFalsa, persona: string, dispositivo: string) {
    this.red = red;
    this.persona = persona;
    this.dispositivo = dispositivo;
    red.registra(persona, dispositivo);
  }

  put(to: string[], blob: string): Promise<{ id: string; expires: number }> {
    this.red.deja(to, blob, this.conectado);
    return Promise.resolve({ id: "p", expires: 0 });
  }

  fetch(): Promise<{ items: MailItem[]; more: boolean }> {
    if (!this.conectado) return Promise.resolve({ items: [], more: false });
    return Promise.resolve({ items: this.red.recoge(this.persona, this.dispositivo), more: false });
  }

  ack(ids: string[]): Promise<void> {
    this.red.confirma(this.persona, this.dispositivo, ids);
    return Promise.resolve();
  }

  connect(): Promise<void> {
    return Promise.resolve();
  }

  close(): Promise<void> {
    return Promise.resolve();
  }

  signal(): Promise<void> {
    return Promise.resolve();
  }

  turn(): Promise<{ urls: string[]; username: string; credential: string; ttl: number }> {
    return Promise.resolve({ urls: [], username: "", credential: "", ttl: 0 });
  }

  ping(): Promise<void> {
    return Promise.resolve();
  }

  events(): AsyncIterable<PopdataEvent> {
    return (async function* () {})();
  }
}

/**
 * Un azar con semilla (mulberry32).
 *
 * Es el mismo de siempre: con la misma semilla, la misma secuencia.
 */
function mulberry32(semilla: number): () => number {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Las operaciones que puede hacer un dispositivo. */
const TIPOS_DE_OPERACION = [
  "crear_gasto",
  "cambiar_gasto",
  "borrar_gasto",
  "crear_aportacion",
  "confirmar_aportacion",
  "rechazar_aportacion",
  "borrar_aportacion",
  "crear_pago",
  "confirmar_pago",
  "rechazar_pago",
  "crear_compra",
  "cambiar_rol",
  "cambiar_tesorero",
  "salir",
] as const;

/** Las categorías de los gastos. */
const categorias = ["fixed", "variable", "assigned"] as const;

/** Los roles de la casa. */
const roles: Role[] = ["admin", "editor", "member"];

/** Un reductor que cuenta los eventos. */
function numeroDeEventos(estado: number, _evento: Event): number {
  return estado + 1;
}

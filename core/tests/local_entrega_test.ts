// Hasta dónde ha llegado cada cambio: **tus dispositivos** y **la casa**, por
// separado; cuándo es **definitivo**; repetir un cambio de estado; y los
// **posibles duplicados**.
//
// Todo va **en memoria, sin red de verdad**: la "red" es un buzón de mentira
// (los paquetes se pierden, se duplican y llegan en el orden que sea) y el
// reloj va inyectado, así que la prueba es **determinista**.
//
// Los dispositivos se montan como en la prueba de convergencia (L4.10): la red
// es la misma para todos y cada uno tiene su almacén, su buzón y su cliente.
import { assertEquals, assertExists, assertRejects } from "@std/assert";
import {
  ApiError,
  Book,
  createLocalClient,
  createMailbox,
  createMemoryStore,
  createPerson,
  delivery,
  encodePersonCode,
  type Event,
  foldCharges,
  foldContributions,
  foldExpenses,
  foldHouse,
  foldPayments,
  foldPurchases,
  formatSummary,
  history,
  houseBookName,
  knownDevices,
  type LocalClient,
  type Mailbox,
  type MailboxBooks,
  type MailItem,
  type MemoryStore,
  parseSummary,
  type Person,
  type PopdataClient,
  type PopdataEvent,
  type StoredDevice,
} from "../mod.ts";
// El módulo **interno** de las claves de los eventos: el test lo usa para las
// versiones (lo que va en los resúmenes).
import { versionKey, versionsDe } from "../src/local/eventkey.ts";
// La escena de L4.10 (la de la prueba de convergencia): está en su propio
// módulo porque la usan **las dos** pruebas.
import {
  correLaEscena,
  type Dispositivo as DispositivoDeL410,
  type Escena as EscenaDeL410,
} from "./escena_convergencia.ts";

/** El reloj de la escena: el 1 de marzo de 2026. */
const INICIO = new Date("2026-03-01T08:00:00Z").getTime();
/** Una hora en milisegundos. */
const HORA = 3_600_000;
/** Un día en milisegundos. */
const DIA = 24 * HORA;
/** Los sesenta días de un dispositivo activo (los de popdata). */
const SESENTA_DIAS = 60 * DIA;
/** El periodo de los gastos del mes. */
const PERIODO = "2026-03";

/** Un dispositivo: su almacén, su cliente, su buzón y su popdata. */
interface Dispositivo {
  /** Su nombre (el que va en sus resúmenes). */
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

Deno.test("tus dispositivos y la casa por separado", async () => {
  const escena = await montaLaEscena();
  const { movil, pc, bea, carla } = escena;

  // El PC le dice al móvil qué tiene (así el móvil lo conoce).
  await sincroniza(pc, escena.casaId, escena.reloj);
  await recoge(movil);
  await sincroniza(movil, escena.casaId, escena.reloj);
  await recoge(pc);

  // Ana apunta un gasto en el móvil **sin conexión**: el paquete no sale.
  movil.popdata.conectado = false;
  const gasto = await movil.client.expenses.create(escena.casaId, {
    category: "variable",
    name: "Cena",
    amountCents: 2_000,
    frequency: "once",
    startPeriod: PERIODO,
  });
  movil.popdata.conectado = true;
  const evento = await eventoDe(movil, escena.casaId, "expense_created", "expenseId", gasto.id);

  // El móvil lo tiene y el PC no. Y en la casa, ni Bea ni Carla.
  const enElMovil = await movil.client.history.delivery(escena.casaId, evento);
  assertEquals(enElMovil.mine.have, 1);
  assertEquals(enElMovil.mine.of, 2);
  assertEquals(enElMovil.mine.missing.map((otro) => otro.name), ["PC"]);
  assertEquals(enElMovil.house.have, 0);
  assertEquals(enElMovil.house.of, 2);
  assertEquals(
    enElMovil.house.missing.sort(),
    [bea.persona.personId, carla.persona.personId].sort(),
  );

  // El móvil se conecta y le llega a Bea (que sí está conectada).
  escena.reloj.ahora += HORA;
  await sincroniza(movil, escena.casaId, escena.reloj);
  await recoge(bea);
  // Y Bea lo dice (con su resumen): ahora el móvil lo sabe.
  await sincroniza(bea, escena.casaId, escena.reloj);
  await recoge(movil);

  // En el móvil: sigue siendo 1 de 2 (el PC no lo tiene), pero la casa ya es
  // 1 de 2: lo tiene Bea.
  const conBea = await movil.client.history.delivery(escena.casaId, evento);
  assertEquals(conBea.mine.have, 1);
  assertEquals(conBea.mine.of, 2);
  assertEquals(conBea.house.have, 1);
  assertEquals(conBea.house.of, 2);
  assertEquals(conBea.house.missing, [carla.persona.personId]);

  // Ahora le llega al PC: los dos dispositivos lo tienen.
  escena.reloj.ahora += HORA;
  await recoge(pc);
  await sincroniza(pc, escena.casaId, escena.reloj);
  await recoge(movil);

  const enLosDos = await movil.client.history.delivery(escena.casaId, evento);
  assertEquals(enLosDos.mine.have, 2);
  assertEquals(enLosDos.mine.of, 2);
  assertEquals(enLosDos.mine.missing, []);
  assertEquals(enLosDos.house.have, 1);
  assertEquals(enLosDos.house.of, 2);
});

Deno.test("los dispositivos de la casa: lo más reciente de cada persona", async () => {
  const escena = await montaLaEscena();
  const { movil, pc, bea, carla } = escena;

  // Bea tiene un **segundo** dispositivo (su portátil y su tablet).
  const tablet = nuevoDispositivo(bea.persona, "Tablet", "tablet", escena.red, escena.reloj, 5);
  tablet.casaId = escena.casaId;
  const clave = await movil.store.loadBookKey(escena.libro, 1);
  assertExists(clave);
  await tablet.store.saveBookKey(escena.libro, 1, clave);
  await tablet.store.saveEvents(escena.libro, await movil.store.loadEvents(escena.libro));
  registraLaCasa(tablet, escena.libro, [
    movil.persona.personId,
    bea.persona.personId,
    carla.persona.personId,
  ]);

  // El PC y el portátil de Bea se presentan (el reloj avanza un minuto en
  // cada `sincroniza`).
  await sincroniza(pc, escena.casaId, escena.reloj);
  await sincroniza(bea, escena.casaId, escena.reloj);
  await recoge(movil);

  // El móvil ya sabe del PC (a los 2 minutos de reloj) y del portátil de Bea
  // (a los 3).
  const deLaCasa = await movil.client.devices.house(escena.casaId);
  // Solo las **otras** personas de la casa (Ana es quien pregunta).
  assertEquals(deLaCasa.length, 2);
  assertEquals(
    deLaCasa.map((otro) => otro.personId).sort(),
    [bea.persona.personId, carla.persona.personId].sort(),
  );
  const delPortatil = deLaCasa.find((otro) => otro.personId === bea.persona.personId);
  assertExists(delPortatil);
  assertEquals(delPortatil.lastSeen, new Date(INICIO + 120_000).toISOString());
  // Y de Carla no se sabe nada: su dispositivo no ha mandado ningún resumen.
  const deCarla = deLaCasa.find((otro) => otro.personId === carla.persona.personId);
  assertExists(deCarla);
  assertEquals(deCarla.lastSeen, null);

  // Ahora se presenta la tablet de Bea (un minuto después): lo más reciente de
  // cualquiera de sus dispositivos es lo de la tablet.
  await sincroniza(tablet, escena.casaId, escena.reloj);
  await recoge(movil);
  const despues = await movil.client.devices.house(escena.casaId);
  const deLaTabla = despues.find((otro) => otro.personId === bea.persona.personId);
  assertExists(deLaTabla);
  assertEquals(deLaTabla.lastSeen, new Date(INICIO + 180_000).toISOString());
  const deCarla2 = despues.find((otro) => otro.personId === carla.persona.personId);
  assertExists(deCarla2);
  assertEquals(deCarla2.lastSeen, null);
});

Deno.test("te faltan cambios de otro dispositivo tuyo", async () => {
  const escena = await montaLaEscena();
  const { movil, pc } = escena;

  // Los dos se conocen (cada uno con el resumen del otro).
  await sincroniza(pc, escena.casaId, escena.reloj);
  await recoge(movil);
  await sincroniza(movil, escena.casaId, escena.reloj);
  await recoge(pc);

  // El móvil apunta un gasto **sin conexión**: no sale ni el paquete ni el
  // resumen.
  movil.popdata.conectado = false;
  const gasto = await movil.client.expenses.create(escena.casaId, {
    category: "variable",
    name: "Cena",
    amountCents: 2_000,
    frequency: "once",
    startPeriod: PERIODO,
  });
  movil.popdata.conectado = true;

  // Y solo manda el resumen (el paquete se queda): el PC recibe el resumen
  // (que dice que el móvil lo tiene) pero no el paquete.
  await mandaElResumen(movil, escena.casaId, escena.reloj);
  await recoge(pc);

  // En el PC: el móvil **tiene** algo que el PC no (el `ahead`).
  const enElPc = await pc.client.devices.mine();
  const movilEnElPc = enElPc.find((otro) => otro.deviceId === movil.deviceId);
  assertExists(movilEnElPc);
  assertEquals(movilEnElPc.name, "Móvil");
  assertEquals(movilEnElPc.lastSeen, new Date(escena.reloj.ahora).toISOString());
  assertEquals(movilEnElPc.ahead, 1);
  assertEquals(movilEnElPc.behind, 0);
  assertEquals(movilEnElPc.self, false);
  // Y el PC es el primero de la lista, con `self`.
  assertEquals(enElPc[0].deviceId, pc.deviceId);
  assertEquals(enElPc[0].self, true);

  // En el móvil: el PC está **atrás** (le falta el gasto).
  const enElMovil = await movil.client.devices.mine();
  const pcEnElMovil = enElMovil.find((otro) => otro.deviceId === pc.deviceId);
  assertExists(pcEnElMovil);
  assertEquals(pcEnElMovil.name, "PC");
  assertEquals(pcEnElMovil.behind, 1);
  assertEquals(pcEnElMovil.ahead, 0);

  // El gasto no está en el PC: por eso el PC va atrás.
  const enElPcElGasto = await pc.client.expenses.list(escena.casaId);
  assertEquals(enElPcElGasto.some((otro) => otro.id === gasto.id), false);
});

Deno.test("definitivo no se echa atras", async () => {
  const escena = await montaLaEscena();
  const { movil, pc, bea } = escena;

  // Los dos dispositivos de Ana se conocen.
  await sincroniza(pc, escena.casaId, escena.reloj);
  await recoge(movil);
  await sincroniza(movil, escena.casaId, escena.reloj);
  await recoge(pc);

  // Ana apunta un gasto en el móvil.
  const gasto = await movil.client.expenses.create(escena.casaId, {
    category: "variable",
    name: "Cena",
    amountCents: 2_000,
    frequency: "once",
    startPeriod: PERIODO,
  });

  // Mientras falta el resumen del PC (un dispositivo activo), **no** es
  // definitivo.
  const evento = await eventoDe(movil, escena.casaId, "expense_created", "expenseId", gasto.id);
  const sinElPc = await movil.client.history.delivery(escena.casaId, evento);
  assertEquals(sinElPc.final, false);

  // Cuando el gasto llega a todos y todos mandan su resumen, sí.
  await sincroniza(movil, escena.casaId, escena.reloj);
  await recoge(pc);
  await sincroniza(pc, escena.casaId, escena.reloj);
  await recoge(movil);
  await sincroniza(movil, escena.casaId, escena.reloj);
  await recoge(bea);
  await sincroniza(bea, escena.casaId, escena.reloj);
  await recoge(movil);
  const conTodos = await movil.client.history.delivery(escena.casaId, evento);
  assertEquals(conTodos.final, true);

  // Un dispositivo **sin señales** en más de 60 días no bloquea: el PC lleva
  // más de 60 días sin decir nada, así que un cambio nuevo es definitivo
  // igual (aunque el resumen del PC sea viejo).
  escena.reloj.ahora += SESENTA_DIAS + HORA;
  const otro = await movil.client.expenses.create(escena.casaId, {
    category: "variable",
    name: "Cine",
    amountCents: 1_500,
    frequency: "once",
    startPeriod: PERIODO,
  });
  const otroEvento = await eventoDe(
    movil,
    escena.casaId,
    "expense_created",
    "expenseId",
    otro.id,
  );
  const viejo = await movil.client.history.delivery(escena.casaId, otroEvento);
  assertEquals(viejo.final, true);

  // Y con la escena de L4.10 (siete personas y diez dispositivos, con las
  // entregas desordenadas y repetidas) y sus cinco semillas: un evento que
  // alguna vez fue definitivo no cambia nunca después entre contar y estar
  // rechazado.
  const escenaDeLasSemillas = await correLaEscenaDeLasSemillas();
  // Y la escena produce eventos definitivos de verdad (si no, la comprobación
  // de arriba no comprobaría nada).
  assertEquals(escenaDeLasSemillas.definitivos > 0, true);
  // Y produce cambios de estado (el conflicto forzado: dos tesoreras
  // confirman la misma aportación y solo una cuenta): sin ellos, la
  // comprobación no tendría nada que mirar.
  assertEquals(escenaDeLasSemillas.cambios > 0, true);

  // **La otra mitad de la regla**: aunque el resumen de todos los
  // dispositivos activos cubra el cambio, este **no** es definitivo si no
  // tiene todo lo que esos resúmenes dicen que existe.
  const otra = await montaLaEscena();
  const { movil: movil2, pc: pc2, bea: bea2 } = otra;
  // Todos se presentan y se cuentan los unos a los otros.
  for (const dispositivo of [movil2, pc2, bea2]) {
    await sincroniza(dispositivo, otra.casaId, otra.reloj);
  }
  for (const dispositivo of [movil2, pc2, bea2]) {
    await recoge(dispositivo);
  }
  // Ana apunta un gasto en el móvil y llega a todos.
  const gasto2 = await movil2.client.expenses.create(otra.casaId, {
    category: "variable",
    name: "Cena",
    amountCents: 2_000,
    frequency: "once",
    startPeriod: PERIODO,
  });
  const evento2 = await eventoDe(movil2, otra.casaId, "expense_created", "expenseId", gasto2.id);
  for (const dispositivo of [movil2, pc2, bea2]) {
    await recoge(dispositivo);
  }
  for (const dispositivo of [movil2, pc2, bea2]) {
    await sincroniza(dispositivo, otra.casaId, otra.reloj);
  }
  for (const dispositivo of [movil2, pc2, bea2]) {
    await recoge(dispositivo);
  }
  // Con el resumen de todos, el cambio **sí** es definitivo en el móvil.
  const conTodosLosResumenes = await movil2.client.history.delivery(otra.casaId, evento2);
  assertEquals(conTodosLosResumenes.final, true);

  // Ahora el PC apunta un gasto **sin conexión** (el paquete no sale) y solo
  // manda su resumen: el móvil se entera de que el PC tiene algo que él no
  // tiene.
  pc2.popdata.conectado = false;
  await pc2.client.expenses.create(otra.casaId, {
    category: "variable",
    name: "Cine",
    amountCents: 1_500,
    frequency: "once",
    startPeriod: PERIODO,
  });
  pc2.popdata.conectado = true;
  await mandaElResumen(pc2, otra.casaId, otra.reloj);
  await recoge(movil2);

  // Y entonces el cambio **ya no** es definitivo en el móvil: el resumen del
  // PC dice que existen cosas que el móvil no tiene.
  const conElPcAdelante = await movil2.client.history.delivery(otra.casaId, evento2);
  assertEquals(conElPcAdelante.final, false);
  // El PC, en cambio, sí lo tiene todo (es el que va adelantado): allí el
  // cambio es definitivo.
  const enElPc = await pc2.client.history.delivery(otra.casaId, evento2);
  assertEquals(enElPc.final, true);

  // Y un dispositivo de alguien que **ya no es miembro** no bloquea nada: su
  // resumen sigue llegando, pero el cambio sigue siendo definitivo.
  const tercera = await montaLaEscena();
  const { movil: movil3, pc: pc3, bea: bea3, carla: carla3 } = tercera;
  // Bea sale de la casa (su dispositivo sigue mandando resúmenes).
  await bea3.client.members.leave(tercera.casaId);
  // Todos se presentan y se cuentan los unos a los otros.
  for (const dispositivo of [movil3, pc3, bea3, carla3]) {
    await sincroniza(dispositivo, tercera.casaId, tercera.reloj);
  }
  for (const dispositivo of [movil3, pc3, bea3, carla3]) {
    await recoge(dispositivo);
  }
  // Ana apunta un gasto en el móvil y llega a todos (menos al de Bea, que ya
  // no está en la casa).
  const gasto3 = await movil3.client.expenses.create(tercera.casaId, {
    category: "variable",
    name: "Cena",
    amountCents: 2_000,
    frequency: "once",
    startPeriod: PERIODO,
  });
  const evento3 = await eventoDe(movil3, tercera.casaId, "expense_created", "expenseId", gasto3.id);
  for (const dispositivo of [pc3, carla3]) {
    await recoge(dispositivo);
  }
  // Y todos lo dicen (su resumen): así el móvil sabe que ya lo tienen.
  for (const dispositivo of [pc3, carla3]) {
    await sincroniza(dispositivo, tercera.casaId, tercera.reloj);
  }
  await recoge(movil3);
  // Y el cambio es definitivo en el móvil: el dispositivo de Bea (que ya no es
  // miembro de la casa) no bloquea nada.
  const entrega3 = await movil3.client.history.delivery(tercera.casaId, evento3);
  assertEquals(entrega3.final, true);
});

Deno.test("repetir un cambio de estado no hace nada", async () => {
  const escena = await montaLaEscena();
  const { movil, pc } = escena;

  // Ana apunta una aportación en el móvil y se la pasa al PC.
  const aportacion = await movil.client.contributions.create(escena.casaId, {
    amountCents: 5_000,
    note: "para la luz",
  });
  await sincroniza(movil, escena.casaId, escena.reloj);
  await recoge(pc);

  // Ana la confirma en el móvil (sin conexión: el PC no se entera).
  movil.popdata.conectado = false;
  await movil.client.contributions.confirm(escena.casaId, aportacion.id);
  movil.popdata.conectado = true;

  // Y la vuelve a confirmar en el PC, que no ha recibido la confirmación.
  await pc.client.contributions.confirm(escena.casaId, aportacion.id);

  // Al juntarse, la segunda confirmación **no tiene efecto**: no sale entre
  // los rechazados.
  await sincroniza(movil, escena.casaId, escena.reloj);
  await recoge(pc);
  const trasJuntarse = await pc.client.contributions.list(escena.casaId);
  const laAportacion = trasJuntarse.find((otra) => otra.id === aportacion.id);
  assertExists(laAportacion);
  assertEquals(laAportacion.status, "confirmed");
  const plegado = await plegadoDe(pc, escena.reloj.ahora);
  assertEquals(plegado.rechazados, []);
  assertEquals(plegado.noops.filter((no) => no.kind === "contribution_confirmed").length, 1);
  // Y la caja cuenta la aportación **una vez**.
  const caja = await pc.client.balances.house(escena.casaId);
  assertEquals(caja.potCents, 5_000);

  // Pero confirmar contra **rechazar** sí choca: sigue siendo un rechazo.
  const error = await assertRejects(
    () => pc.client.contributions.reject(escena.casaId, aportacion.id),
    ApiError,
  );
  assertEquals(error.code, "not_pending");

  // Y **salir de la casa** dos veces tampoco tiene efecto (lo mismo hecho dos
  // veces): el segundo `member_left` no es un rechazo, es un `noop`.
  const casa = await montaLaEscena();
  const { movil: movil3, pc: pc3, bea: bea3 } = casa;
  // Para poder irse (y que sea `member_left`, que es lo de quien no es admin)
  // Ana baja a member: antes Bea es admin, para que la casa no se quede sin
  // admins.
  await movil3.client.members.update(casa.casaId, bea3.persona.personId, { role: "admin" });
  await movil3.client.members.update(casa.casaId, movil3.persona.personId, { role: "member" });
  // Pasa el día: la baja se aplica (y el PC se entera).
  casa.reloj.ahora += DIA + HORA;
  await sincroniza(movil3, casa.casaId, casa.reloj);
  await recoge(pc3);
  await sincroniza(pc3, casa.casaId, casa.reloj);
  await recoge(pc3);

  // Ana sale de la casa en el móvil (sin conexión) y en el PC (que no sabe
  // que se ha ido).
  movil3.popdata.conectado = false;
  await movil3.client.members.leave(casa.casaId);
  movil3.popdata.conectado = true;
  await pc3.client.members.leave(casa.casaId);

  // Al juntarse, el segundo `member_left` **no tiene efecto**: no sale entre
  // los rechazados.
  await sincroniza(movil3, casa.casaId, casa.reloj);
  await recoge(pc3);
  const alSalir = await plegadoDe(pc3, casa.reloj.ahora);
  assertEquals(alSalir.rechazados, []);
  assertEquals(alSalir.noops.filter((no) => no.kind === "member_left").length, 1);
  // Y Ana ya no está en la casa (salió una vez, no dos).
  const libro = await libroDe(pc3);
  const estado = foldHouse(libro);
  assertEquals(Object.hasOwn(estado.members, movil3.persona.personId), false);

  // Y **añadir a alguien** dos veces tampoco tiene efecto (lo mismo hecho dos
  // veces): el segundo `member_added` no es un rechazo, es un `noop`.
  const otra = await montaLaEscena();
  const { movil: movil4, bea: bea4 } = otra;
  // Ana mete a Bea en la casa otra vez (con las mismas claves): lo que hace
  // otro dispositivo que no se enteró de que ya estaba.
  const libro4 = await libroDe(movil4);
  libro4.append("member_added", {
    personId: bea4.persona.personId,
    role: "member",
    name: null,
    signingPublicKey: bea4.persona.signingPublicKey,
    encryptionPublicKey: bea4.persona.encryptionPublicKey,
  }, otra.reloj.ahora);
  await movil4.store.saveEvents(libro4.name, libro4.all());
  const alAnadir = await plegadoDe(movil4, otra.reloj.ahora);
  assertEquals(alAnadir.rechazados, []);
  assertEquals(alAnadir.noops.filter((no) => no.kind === "member_added").length, 1);
  // Y Bea sigue en la casa (con el rol que tenía): el cambio no cambió nada.
  const estado4 = foldHouse(await libroDe(movil4));
  assertEquals(estado4.members[bea4.persona.personId].role, "member");
});

Deno.test("posible duplicado", async () => {
  const escena = await montaLaEscena();
  const { movil, pc, bea } = escena;

  // Ana apunta el mismo gasto en el móvil y, sin que le haya llegado, en el PC.
  const enElMovil = await movil.client.expenses.create(escena.casaId, {
    category: "variable",
    name: "Café",
    amountCents: 2_000,
    frequency: "once",
    startPeriod: PERIODO,
  });
  // Cuándo se hicieron los dos gastos (para los borradores de `similar`).
  const cuando = escena.reloj.ahora;
  // Antes de guardar el segundo, el PC pregunta: como el primero no ha
  // llegado todavía, no hay ninguno igual.
  const antesDeGuardar = await pc.client.history.similar(escena.casaId, {
    kind: "expense",
    amountCents: 2_000,
    text: "Café",
    personIds: [],
  });
  assertEquals(antesDeGuardar.length, 0);

  const enElPc = await pc.client.expenses.create(escena.casaId, {
    category: "variable",
    name: "café ",
    amountCents: 2_000,
    frequency: "once",
    startPeriod: PERIODO,
  });

  // Al juntarse, los dos gastos salen como posible duplicado (con los ids de
  // los **eventos**, que son los que salen en el historial).
  await sincroniza(movil, escena.casaId, escena.reloj);
  await recoge(pc);
  const eventoDelMovil = await eventoDe(
    pc,
    escena.casaId,
    "expense_created",
    "expenseId",
    enElMovil.id,
  );
  const eventoDelPc = await eventoDe(
    pc,
    escena.casaId,
    "expense_created",
    "expenseId",
    enElPc.id,
  );
  const duplicados = await pc.client.history.possibleDuplicates(escena.casaId);
  assertEquals(duplicados.length, 1);
  assertEquals(duplicados[0].eventIds.length, 2);
  assertEquals(
    duplicados[0].eventIds.sort(),
    [eventoDelMovil, eventoDelPc].sort(),
  );
  assertEquals(duplicados[0].kind, "expense");
  assertEquals(duplicados[0].amountCents, 2_000);

  // Y `similar` lo encuentra cuando ya ha llegado.
  const yaEsta = await pc.client.history.similar(escena.casaId, {
    kind: "expense",
    amountCents: 2_000,
    text: "Café",
    personIds: [],
  });
  assertEquals(
    yaEsta.map((evento) => evento.id).sort(),
    [eventoDelMovil, eventoDelPc].sort(),
  );

  // Con 25 h de diferencia no son parecidos: el grupo sigue siendo el de los
  // dos primeros (si el margen no contara, el tercero se metería en él).
  escena.reloj.ahora += 25 * HORA;
  const lejos = await movil.client.expenses.create(escena.casaId, {
    category: "variable",
    name: "Café",
    amountCents: 2_000,
    frequency: "once",
    startPeriod: PERIODO,
  });
  await sincroniza(movil, escena.casaId, escena.reloj);
  await recoge(pc);
  const sinDuplicados = await pc.client.history.possibleDuplicates(escena.casaId);
  assertEquals(sinDuplicados.length, 1);
  assertEquals(sinDuplicados[0].eventIds.length, 2);
  assertEquals(
    sinDuplicados[0].eventIds.sort(),
    [eventoDelMovil, eventoDelPc].sort(),
  );
  assertExists(lejos);

  // Y con otra cantidad tampoco (si la cuenta no contara, el cuarto se
  // metería en el grupo).
  escena.reloj.ahora += HORA;
  const otra = await movil.client.expenses.create(escena.casaId, {
    category: "variable",
    name: "Café",
    amountCents: 2_500,
    frequency: "once",
    startPeriod: PERIODO,
  });
  await sincroniza(movil, escena.casaId, escena.reloj);
  await recoge(pc);
  const sinDuplicados2 = await pc.client.history.possibleDuplicates(escena.casaId);
  assertEquals(sinDuplicados2.length, 1);
  assertEquals(sinDuplicados2[0].eventIds.length, 2);
  assertExists(otra);

  // Un cambio que **no cuenta** no sale: ni como posible duplicado ni como
  // parecido. Este gasto repite el id de otro (así dos dispositivos han
  // apuntado el mismo gasto): el repetido no cuenta.
  const libro = await libroDe(pc);
  libro.append("expense_created", {
    expenseId: enElMovil.id,
    category: "variable",
    name: "Café",
    amountCents: 2_000,
    frequency: "once",
    startPeriod: PERIODO,
  }, escena.reloj.ahora);
  await pc.store.saveEvents(libro.name, libro.all());
  const sinElRepetido = await pc.client.history.possibleDuplicates(escena.casaId);
  assertEquals(sinElRepetido.length, 1);
  assertEquals(sinElRepetido[0].eventIds.length, 2);
  assertEquals(
    sinElRepetido[0].eventIds.sort(),
    [eventoDelMovil, eventoDelPc].sort(),
  );
  const parecidosSinElRepetido = await pc.client.history.similar(escena.casaId, {
    kind: "expense",
    amountCents: 2_000,
    text: "Café",
    personIds: [],
    at: cuando,
  });
  assertEquals(parecidosSinElRepetido.length, 2);

  // Y un gasto **borrado** tampoco cuenta (ya no está).
  const borrado = await movil.client.expenses.create(escena.casaId, {
    category: "variable",
    name: "Tarta",
    amountCents: 3_000,
    frequency: "once",
    startPeriod: PERIODO,
  });
  await movil.client.expenses.remove(escena.casaId, borrado.id);
  await sincroniza(movil, escena.casaId, escena.reloj);
  await recoge(pc);
  const parecidosAlBorrado = await pc.client.history.similar(escena.casaId, {
    kind: "expense",
    amountCents: 3_000,
    text: "Tarta",
    personIds: [],
    at: escena.reloj.ahora,
  });
  assertEquals(parecidosAlBorrado, []);
  const sinElBorrado = await pc.client.history.possibleDuplicates(escena.casaId);
  assertEquals(sinElBorrado.length, 1);
  assertEquals(sinElBorrado[0].eventIds.length, 2);

  // Dos cambios con la **misma cantidad** y el **mismo texto** pero de
  // **distinto tipo** (un gasto y una aportación) no son parecidos. Y dos
  // gastos con lo mismo pero con **distintas personas** afectadas tampoco.
  const soloAna = await movil.client.expenses.create(escena.casaId, {
    category: "assigned",
    name: "Café",
    amountCents: 2_000,
    frequency: "once",
    startPeriod: PERIODO,
    allocations: [{ userId: movil.persona.personId, weight: 1 }],
  });
  const conAnaYBea = await movil.client.expenses.create(escena.casaId, {
    category: "assigned",
    name: "Café",
    amountCents: 2_000,
    frequency: "once",
    startPeriod: PERIODO,
    allocations: [
      { userId: movil.persona.personId, weight: 1 },
      { userId: bea.persona.personId, weight: 1 },
    ],
  });
  const aportacionIgual = await movil.client.contributions.create(escena.casaId, {
    amountCents: 2_000,
    note: "Café",
  });
  await sincroniza(movil, escena.casaId, escena.reloj);
  await recoge(pc);

  const eventoDeAna = await eventoDe(pc, escena.casaId, "expense_created", "expenseId", soloAna.id);
  const eventoDeAnaYBea = await eventoDe(
    pc,
    escena.casaId,
    "expense_created",
    "expenseId",
    conAnaYBea.id,
  );
  const eventoDeLaAportacion = await eventoDe(
    pc,
    escena.casaId,
    "contribution_created",
    "contributionId",
    aportacionIgual.id,
  );

  // La aportación y el gasto (misma cantidad, mismo texto y misma persona) no
  // son parecidos: son de **distinto tipo**.
  const parecidosALaAportacion = await pc.client.history.similar(escena.casaId, {
    kind: "contribution",
    amountCents: 2_000,
    text: "Café",
    personIds: [movil.persona.personId],
  });
  assertEquals(parecidosALaAportacion.map((evento) => evento.id), [eventoDeLaAportacion]);
  // Y los dos gastos (misma cantidad, mismo texto y mismo tipo) tampoco: afectan
  // a **distintas personas**.
  const parecidosAlGasto = await pc.client.history.similar(escena.casaId, {
    kind: "expense",
    amountCents: 2_000,
    text: "Café",
    personIds: [movil.persona.personId],
  });
  assertEquals(parecidosAlGasto.map((evento) => evento.id), [eventoDeAna]);
  // Y el gasto de Ana y Bea no sale (afectan a distintas personas).
  assertEquals(parecidosAlGasto.some((evento) => evento.id === eventoDeAnaYBea), false);
  // Y no sale ningún grupo nuevo: los posibles duplicados son los de antes.
  const sinDuplicados3 = await pc.client.history.possibleDuplicates(escena.casaId);
  assertEquals(sinDuplicados3.length, 1);
  assertEquals(sinDuplicados3[0].eventIds.length, 2);

  // Si la persona dice que no es un duplicado, desaparece de la lista.
  await pc.client.dismissDuplicate(sinElBorrado[0].eventIds);
  const descartado = await pc.client.history.possibleDuplicates(escena.casaId);
  assertEquals(descartado, []);
});

Deno.test("un cambio que no tiene efecto no sale en el historial", async () => {
  const escena = await montaLaEscena();
  const { movil, bea } = escena;

  // Ana (admin) deja a Bea en el rol que ya tiene: no tiene efecto.
  await movil.client.members.update(escena.casaId, bea.persona.personId, { role: "member" });

  const libro = await libroDe(movil);
  const pagina = history(escena.casaId, { book: libro, state: foldHouse(libro) });
  // El cambio de rol no sale: no cambió nada.
  assertEquals(pagina.events.filter((evento) => evento.kind === "member_role_changed").length, 0);
  // Pero los cambios de verdad sí.
  assertEquals(pagina.events.filter((evento) => evento.kind === "member_added").length, 2);
});

Deno.test("un resumen que no dice nada no borra lo que se sabia", async () => {
  const escena = await montaLaEscena();
  const { movil, pc } = escena;
  const libro = houseBookName(escena.casaId);

  // El PC le dice al móvil qué tiene: el móvil lo guarda en su almacén.
  await sincroniza(pc, escena.casaId, escena.reloj);
  await recoge(movil);
  const antes = await movil.store.loadDeviceStates(libro);
  const filaDelPc = antes.find((fila) => fila.deviceId === pc.deviceId);
  assertExists(filaDelPc);
  // El móvil sabe qué tiene el PC (sin eso, las columnas irían a ciegas).
  assertEquals(Object.keys(filaDelPc.versions).length > 0, true);

  // Y luego llega un resumen **sin versiones** (una petición): lo que ya se
  // sabía del PC no se pierde.
  const delLibro = pc.libros[libro];
  assertExists(delLibro);
  await pc.buzon.requestSummaries(delLibro);
  await recoge(movil);
  const despues = await movil.store.loadDeviceStates(libro);
  const otraFila = despues.find((fila) => fila.deviceId === pc.deviceId);
  assertExists(otraFila);
  assertEquals(otraFila.versions, filaDelPc.versions);
});

Deno.test("al guardar los que llegan se manda el resumen", async () => {
  const escena = await montaLaEscena();
  const { movil, pc } = escena;

  // El PC apunta un gasto y lo manda a la casa.
  const gasto = await pc.client.expenses.create(escena.casaId, {
    category: "variable",
    name: "Cena",
    amountCents: 2_000,
    frequency: "once",
    startPeriod: PERIODO,
  });
  assertExists(gasto);

  // El móvil todavía no ha mandado ningún resumen de este libro.
  const antes = resumenesDe(escena.red, movil.deviceId, escena.libro);

  // Lo recoge: guarda los eventos nuevos (y pasa el rato, para que el
  // resumen no esté en el plazo de los 30 s).
  escena.reloj.ahora += 31_000;
  const nuevos = await recoge(movil);
  assertEquals(nuevos > 0, true);

  // Y al guardarlos manda su resumen: así los demás saben que ya lo tiene y
  // no se lo vuelven a mandar.
  const despues = resumenesDe(escena.red, movil.deviceId, escena.libro);
  assertEquals(despues, antes + 1);
});

Deno.test("al crear eventos se manda el resumen", async () => {
  const escena = await montaLaEscena();
  const { movil } = escena;

  // Pasa el rato: así el resumen no está en el plazo de los 30 s.
  escena.reloj.ahora += 31_000;
  const antes = resumenesDe(escena.red, movil.deviceId, escena.libro);

  // Ana apunta un gasto: al **crear** el evento, el dispositivo manda su
  // resumen (así los demás saben que ya lo tiene, sin esperar al día
  // siguiente).
  const gasto = await movil.client.expenses.create(escena.casaId, {
    category: "variable",
    name: "Cena",
    amountCents: 2_000,
    frequency: "once",
    startPeriod: PERIODO,
  });
  assertExists(gasto);

  const despues = resumenesDe(escena.red, movil.deviceId, escena.libro);
  assertEquals(despues, antes + 1);
});

Deno.test("el resumen viejo se sigue entendiendo", async () => {
  const escena = await montaLaEscena();
  const { movil } = escena;

  // El resumen viejo: "<libro>|<versiones>". No dice de qué dispositivo es.
  const texto = `${escena.libro}|${JSON.stringify({ "ana/movil": 3 })}`;
  const resumen = parseSummary(texto);
  assertExists(resumen);
  assertEquals(resumen.book, escena.libro);
  assertEquals(resumen.resumen.versions["ana/movil"], 3);

  // Y si llega por el buzón, se entiende (no se descarta) pero **no** crea
  // fila de dispositivo (no se sabe de quién es).
  const antes = (await movil.store.loadDeviceStates(escena.libro)).length;
  escena.red.deja([movil.persona.personId], aBase64Estandar(texto));
  await recoge(movil);
  const despues = await movil.store.loadDeviceStates(escena.libro);
  assertEquals(despues.length, antes);
});

Deno.test("el nombre del dispositivo puede llevar una barra", async () => {
  // El nombre es **texto libre** (lo elige quien instala): puede llevar
  // barras. Si el resumen no se puede volver a leer, ese dispositivo no se
  // conoce nunca (no sale en «tus dispositivos» ni bloquea el «definitivo»).
  const resumen = {
    device: "dispositivo-1",
    person: "persona-1",
    name: "Móvil | PC",
    at: INICIO,
    versions: { "ana/movil": 3 },
  };
  const leido = parseSummary(formatSummary("house:1", resumen));
  assertExists(leido);
  assertEquals(leido.book, "house:1");
  assertEquals(leido.resumen.device, "dispositivo-1");
  assertEquals(leido.resumen.person, "persona-1");
  assertEquals(leido.resumen.name, "Móvil | PC");
  assertEquals(leido.resumen.at, INICIO);
  assertEquals(leido.resumen.versions["ana/movil"], 3);

  // Y por el buzón: el dispositivo con ese nombre **se conoce** (el resumen
  // no se descarta), así que el otro dispositivo lo ve en «tus dispositivos».
  const reloj = { ahora: INICIO };
  const red = new RedFalsa();
  const ana = createPerson();
  const conBarra = nuevoDispositivo(ana, "Móvil | PC", "movil-barra", red, reloj, 1);
  const otro = nuevoDispositivo(ana, "PC", "pc", red, reloj, 2);
  const libro = "house:1";
  for (const dispositivo of [conBarra, otro]) {
    registraLaCasa(dispositivo, libro, [ana.personId]);
  }
  await conBarra.buzon.sendSummaries();
  await recoge(otro);

  const filas = await otro.store.loadDeviceStates(libro);
  const fila = filas.find((una) => una.deviceId === "movil-barra");
  assertExists(fila);
  assertEquals(fila.name, "Móvil | PC");
});

Deno.test("el resumen y los eventos son del mismo dispositivo", async () => {
  const store = createMemoryStore();
  const persona = createPerson();
  const red = new RedFalsa();
  const popdata = new PopdataDeMentira(red, persona.personId, "movil");
  // Sin `deviceId`: el cliente lo busca (o lo crea) **una** vez, por mucho
  // que dos cosas lo pidan a la vez.
  const client = createLocalClient({
    store,
    popdata,
    person: persona,
    now: () => INICIO,
  });

  // Dos casas a la vez: las dos piden el `deviceId` a la vez.
  const [una, dos] = await Promise.all([
    client.houses.create("Piso Gràcia"),
    client.houses.create("Piso Gràcia"),
  ]);

  // Los eventos de las dos casas los firmó **el mismo** dispositivo.
  const dispositivos = new Set<string>();
  for (const casa of [una, dos]) {
    for (const evento of await store.loadEvents(houseBookName(casa.id))) {
      dispositivos.add(evento.device);
    }
  }
  assertEquals(dispositivos.size, 1);
  const deviceId = [...dispositivos][0];
  assertEquals(deviceId !== "", true);

  // Y el resumen que sale dice ese mismo `deviceId` (si no, los demás no
  // podrían saber de qué dispositivo es, y lo que tiene no llegaría a la casa).
  const enLosResumenes = dispositivosDeLosResumenes(red);
  assertEquals(enLosResumenes.size, 1);
  assertEquals([...enLosResumenes], [deviceId]);

  // Y cada libro se resume **una** vez (el buzón es uno solo: con dos, cada
  // uno con su reloj de los 30 s, el mismo libro se resumiría dos veces).
  for (const [libro, veces] of resumenesPorLibro(red)) {
    assertEquals(veces, 1, `el libro ${libro} se ha resumido ${veces} veces`);
  }
});

/**
 * Los `deviceId` de los resúmenes que han salido por la red de mentira.
 *
 * Los paquetes del libro no son resúmenes (y no cuentan): el resumen es el
 * texto que empieza por `"v2|"`.
 */
function dispositivosDeLosResumenes(red: RedFalsa): Set<string> {
  const dispositivos = new Set<string>();
  for (const put of red.puts) {
    const resumen = parseSummary(atob(put.blob));
    if (resumen === null) continue;
    // El resumen viejo no dice de qué dispositivo es.
    if (resumen.resumen.device === "") continue;
    dispositivos.add(resumen.resumen.device);
  }
  return dispositivos;
}

/** Cuántos resúmenes ha salido de cada libro. */
function resumenesPorLibro(red: RedFalsa): Map<string, number> {
  const porLibro = new Map<string, number>();
  for (const put of red.puts) {
    const resumen = parseSummary(atob(put.blob));
    if (resumen === null) continue;
    porLibro.set(resumen.book, (porLibro.get(resumen.book) ?? 0) + 1);
  }
  return porLibro;
}

/**
 * Monta la escena: Ana con un móvil y un PC, y en la casa también Bea y Carla.
 *
 * Los tres dispositivos de la casa (el móvil, el PC y el de Bea) tienen el
 * libro y la clave.
 */
async function montaLaEscena(): Promise<{
  reloj: { ahora: number };
  red: RedFalsa;
  casaId: string;
  libro: string;
  movil: Dispositivo;
  pc: Dispositivo;
  bea: Dispositivo;
  carla: Dispositivo;
}> {
  const reloj = { ahora: INICIO };
  const red = new RedFalsa();
  const ana = createPerson();
  const bea = createPerson();
  const carla = createPerson();

  const movil = nuevoDispositivo(ana, "Móvil", "movil", red, reloj, 1);
  const pc = nuevoDispositivo(ana, "PC", "pc", red, reloj, 2);
  const deBea = nuevoDispositivo(bea, "Portátil", "portatil", red, reloj, 3);
  const deCarla = nuevoDispositivo(carla, "Móvil", "carla", red, reloj, 4);

  // La casa la crea el móvil de Ana y mete a los demás con su código de
  // persona.
  const casa = await movil.client.houses.create("Piso Gràcia");
  const libro = houseBookName(casa.id);
  await movil.client.members.addByPersonCode(
    casa.id,
    encodePersonCode(bea.personId, bea),
  );
  await movil.client.members.addByPersonCode(
    casa.id,
    encodePersonCode(carla.personId, carla),
  );

  // Los demás dispositivos tienen el libro y la clave (en la app les llega por
  // el buzón; aquí se copian).
  const clave = await movil.store.loadBookKey(libro, 1);
  assertExists(clave);
  for (const dispositivo of [pc, deBea, deCarla]) {
    dispositivo.casaId = casa.id;
    await dispositivo.store.saveBookKey(libro, 1, clave);
    await dispositivo.store.saveEvents(libro, await movil.store.loadEvents(libro));
    registraLaCasa(dispositivo, libro, [ana.personId, bea.personId, carla.personId]);
  }
  movil.casaId = casa.id;
  registraLaCasa(movil, libro, [ana.personId, bea.personId, carla.personId]);

  // Cada dispositivo **abre** la casa: así su cliente la conoce (y puede
  // decir qué dispositivos tiene).
  for (const dispositivo of [movil, pc, deBea, deCarla]) {
    await dispositivo.client.members.list(casa.id);
  }

  return {
    reloj,
    red,
    casaId: casa.id,
    libro,
    movil,
    pc,
    bea: deBea,
    carla: deCarla,
  };
}

/** Crea un dispositivo: su almacén, su cliente, su buzón y su popdata. */
function nuevoDispositivo(
  persona: Person,
  nombre: string,
  deviceId: string,
  red: RedFalsa,
  reloj: { ahora: number },
  numero: number,
): Dispositivo {
  const store = createMemoryStore();
  const popdata = new PopdataDeMentira(red, persona.personId, deviceId);
  const libros: MailboxBooks = {};
  const buzon = createMailbox({
    popdata,
    store,
    personId: persona.personId,
    // El resumen dice de qué dispositivo es (y de qué persona).
    deviceId,
    deviceName: nombre,
    books: libros,
    now: () => reloj.ahora,
  });
  const client = createLocalClient({
    store,
    popdata,
    person: persona,
    deviceId,
    deviceName: nombre,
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

/**
 * Sincroniza el dispositivo: manda su libro a los miembros y su resumen (como
 * hace la app al conectarse).
 *
 * El reloj avanza un minuto: los resúmenes van como mucho uno por libro cada
 * 30 s.
 */
async function sincroniza(
  dispositivo: Dispositivo,
  casaId: string,
  reloj: { ahora: number },
): Promise<void> {
  reloj.ahora += 60_000;
  const delLibro = dispositivo.libros[houseBookName(casaId)];
  if (delLibro === undefined) return;
  await actualizaElLibro(dispositivo);
  await dispositivo.buzon.publish(delLibro);
  await dispositivo.buzon.sendSummaries();
}

/**
 * Pone al día el libro del buzón del dispositivo (los eventos que tiene y sus
 * versiones): es lo que va en los resúmenes.
 */
async function actualizaElLibro(dispositivo: Dispositivo): Promise<void> {
  const nombre = houseBookName(dispositivo.casaId);
  const delLibro = dispositivo.libros[nombre];
  if (delLibro === undefined) return;
  const eventos = await dispositivo.store.loadEvents(nombre);
  delLibro.events = eventos;
  delLibro.versions = versionsDe(eventos);
}

/**
 * El id del **evento** que creó algo (la entrega se pregunta por id de
 * evento, no por id de gasto).
 */
async function eventoDe(
  dispositivo: Dispositivo,
  casaId: string,
  kind: string,
  campo: string,
  valor: string,
): Promise<string> {
  const eventos = await dispositivo.store.loadEvents(houseBookName(casaId));
  const encontrado = [...eventos].reverse().find((evento) =>
    evento.kind === kind && evento.data[campo] === valor
  );
  assertExists(encontrado);
  return encontrado.id;
}

/**
 * Manda **solo** el resumen del dispositivo (sin el libro): es lo que pasa
 * cuando se reconnecta y dice qué tiene, pero el paquete aún no ha salido.
 */
async function mandaElResumen(
  dispositivo: Dispositivo,
  casaId: string,
  reloj: { ahora: number },
): Promise<void> {
  reloj.ahora += 60_000;
  const nombre = houseBookName(casaId);
  const delLibro = dispositivo.libros[nombre];
  if (delLibro === undefined) return;
  const eventos = await dispositivo.store.loadEvents(nombre);
  delLibro.events = eventos;
  delLibro.versions = versionsDe(eventos);
  await dispositivo.buzon.sendSummaries();
}

/** Recoge el buzón del dispositivo (lo que le llega). */
async function recoge(dispositivo: Dispositivo): Promise<number> {
  return await dispositivo.buzon.collect();
}

/** El plegado del libro de un dispositivo: lo que se rechazó y lo que no tuvo efecto. */
async function plegadoDe(
  dispositivo: Dispositivo,
  now: number,
): Promise<{
  rechazados: { id: string; code: string }[];
  noops: { id: string; kind: string }[];
}> {
  const libro = await libroDe(dispositivo);
  const plegado = plegadoDelLibro(libro, now);
  return {
    rechazados: plegado.rechazados,
    noops: plegado.noops.map((no) => ({ id: no.id, kind: no.kind })),
  };
}

/**
 * La escena de L4.10 (siete personas y diez dispositivos haciendo cambios a
 * la vez, sin conexión, con las entregas desordenadas y repetidas) con sus
 * cinco semillas.
 *
 * Lo que se comprueba es lo de L4.11: un evento que alguna vez fue
 * **definitivo** en un dispositivo **no cambia nunca** después entre contar y
 * estar rechazado.
 *
 * Devuelve cuántos eventos han sido definitivos y cuántos han cambiado de
 * estado: la prueba se asegura de que la escena produce **las dos cosas** (si
 * no, la comprobación no comprobaría nada).
 */
async function correLaEscenaDeLasSemillas(): Promise<{
  definitivos: number;
  cambios: number;
}> {
  let definitivos = 0;
  let cambios = 0;
  for (const semilla of [1, 2, 3, 4, 5]) {
    /** Los libros de cada dispositivo (se conservan entre rondas). */
    const libros = new Map<string, Book>();
    /** Los eventos que cada dispositivo ya tiene en su libro. */
    const vistos = new Map<string, Set<string>>();
    /** Los eventos que cada dispositivo tenía en la ronda anterior. */
    const previos = new Map<string, Set<string>>();
    /** Lo que se recuerda de cada evento, en cada dispositivo. */
    const recordados = new Map<string, Map<string, Recordado>>();
    await correLaEscena(semilla, {
      enCadaRonda: async (ronda, escena) => {
        const deLaRonda = await observaLaRonda(ronda, escena, libros, vistos, previos, recordados);
        definitivos += deLaRonda.definitivos;
        cambios += deLaRonda.cambios;
      },
    });
  }
  return { definitivos, cambios };
}

/** Lo que se recuerda de un evento en un dispositivo. */
interface Recordado {
  /** Si ya se vio definitivo (y el dispositivo conocía a otro dispositivo). */
  final: boolean;
  /** Si contaba la última vez que se vio. */
  cuenta: boolean;
}

/**
 * Lo que ve cada dispositivo en una ronda: qué eventos **cuentan** y cuáles
 * son **definitivos**.
 *
 * Y lo que se comprueba: un evento que ya era definitivo **no** cambia de
 * estado (de contar a no contar, o al revés). Ya no puede llegar nada anterior
 * de un dispositivo conocido, así que su estado no puede cambiar.
 *
 * Con dos excepciones, que son los **límites** del «definitivo» (dicen en
 * `tasks/L-diseno.md`):
 *
 * - un dispositivo del que **nunca** ha llegado un resumen no se conoce: no
 *   bloquea, pero puede traer un suceso anterior;
 * - un dispositivo cuyo resumen está **viejo** (no menciona un suceso que ya
 *   tiene) tampoco: su resumen es lo que se compara.
 *
 * Los dos cambios del **conflicto forzado** (dos tesoreras que confirman la
 * misma aportación) se comprueban **sin** excusas: el cambio que gana no
 * puede pasar si el «definitivo» es el de verdad.
 */
async function observaLaRonda(
  ronda: number,
  escena: EscenaDeL410,
  libros: Map<string, Book>,
  vistos: Map<string, Set<string>>,
  previos: Map<string, Set<string>>,
  recordados: Map<string, Map<string, Recordado>>,
): Promise<{ definitivos: number; cambios: number }> {
  let definitivos = 0;
  let cambios = 0;
  // Los eventos del conflicto forzado (los que se comprueban sin excusas).
  const delConflicto = new Set(escena.conflicto?.eventos ?? []);
  for (const dispositivo of escena.dispositivos) {
    const libro = await libroDeLaEscena(dispositivo, libros, vistos);
    // Los que no cuentan: los rechazados y los que no tuvieron efecto.
    const noCuentan = losQueNoCuentan(libro, escena.reloj.ahora);
    // Lo que se sabe de cada dispositivo (lo que dicen sus resúmenes).
    const filas = await dispositivo.store.loadDeviceStates(escena.libro);
    const conocidos = knownDevices(filas, libro.all());
    // Los miembros de la casa ahora.
    const miembros = Object.keys(foldHouse(libro).members);
    // Si este dispositivo conoce a **otro**: si no, su «definitivo» no dice
    // nada (no hay con quién compararlo).
    const conoceOtro = filas.some((fila) => fila.deviceId !== dispositivo.deviceId);
    const mio = recordados.get(dispositivo.deviceId) ?? new Map<string, Recordado>();
    recordados.set(dispositivo.deviceId, mio);
    const versiones = libro.versions();
    // Los sucesos que han llegado desde la ronda anterior (para saber si el
    // cambio de estado se explica por un resumen viejo).
    const anteriores = previos.get(dispositivo.deviceId);
    const nuevos = libro.known().filter((evento) => !anteriores?.has(evento.id));
    for (const evento of libro.known()) {
      const cuenta = !noCuentan.has(evento.id);
      const final = delivery({
        evento,
        conocidos,
        miembros,
        yo: dispositivo.persona.personId,
        misVersiones: versiones,
        now: escena.reloj.ahora,
      }).final;
      const recordado = mio.get(evento.id);
      if (recordado === undefined) {
        mio.set(evento.id, { final: final && conoceOtro, cuenta });
        if (final && conoceOtro) definitivos++;
        continue;
      }
      if (recordado.cuenta !== cuenta) {
        cambios++;
        // Un evento que ya era definitivo **no** puede cambiar de estado.
        if (recordado.final) {
          // Los del conflicto forzado, sin excusas: si su «definitivo» era
          // el de verdad, el cambio que gana no podía llegar.
          if (delConflicto.has(evento.id) || !loExplicaUnResumenViejo(evento, nuevos, filas)) {
            throw new Error(
              `semilla ${escena.semilla}, ronda ${ronda}, dispositivo ${dispositivo.nombre}: ` +
                `el evento ${evento.id} (${evento.kind}) ` +
                `cambió de ${recordado.cuenta ? "contar" : "no contar"} a ` +
                `${cuenta ? "contar" : "no contar"} después de ser definitivo`,
            );
          }
        }
      }
      if (final && conoceOtro && !recordado.final) definitivos++;
      // Y lo que ya era definitivo, lo sigue siendo.
      if (final && conoceOtro) recordado.final = true;
      // Y el estado es el de ahora.
      recordado.cuenta = cuenta;
    }
  }
  return { definitivos, cambios };
}

/**
 * Si el cambio de estado de un evento se explica por un **resumen viejo**.
 *
 * O sea: el dispositivo que lo cambió recibió un suceso anterior que su
 * resumen (o su conocimiento) no decía que existiera. Es el límite del
 * «definitivo»: un dispositivo del que no se sabe nada (o de un resumen
 * viejo) puede traer un suceso anterior.
 */
function loExplicaUnResumenViejo(
  evento: Event,
  nuevos: Event[],
  filas: StoredDevice[],
): boolean {
  for (const nuevo of nuevos) {
    // Solo los sucesos que van **antes** (en el orden del libro) pueden
    // cambiar el estado del otro.
    if (!vaAntes(nuevo, evento)) continue;
    const fila = filas.find((otra) => otra.deviceId === nuevo.device);
    // Sin fila: ese dispositivo no se conoce (no bloquea nada, pero puede
    // traer un suceso anterior).
    if (fila === undefined) return true;
    // Con la fila: si su resumen no menciona este suceso, el resumen estaba
    // viejo.
    if ((fila.versions[versionKey(nuevo)] ?? 0) < nuevo.seq) return true;
  }
  return false;
}

/** Si un suceso va **antes** que otro en el orden del libro (`lamport`, autor, id). */
function vaAntes(a: Event, b: Event): boolean {
  if (a.lamport !== b.lamport) return a.lamport < b.lamport;
  if (a.author !== b.author) return a.author < b.author;
  return a.id < b.id;
}

/**
 * El libro de un dispositivo de la escena.
 *
 * Se conserva entre rondas (las firmas no se vuelven a comprobar): solo se
 * **añaden** los eventos nuevos.
 */
async function libroDeLaEscena(
  dispositivo: DispositivoDeL410,
  libros: Map<string, Book>,
  vistos: Map<string, Set<string>>,
): Promise<Book> {
  const nombre = houseBookName(dispositivo.casaId);
  const eventos = await dispositivo.store.loadEvents(nombre);
  let libro = libros.get(dispositivo.deviceId);
  let visto = vistos.get(dispositivo.deviceId);
  if (libro === undefined || visto === undefined) {
    libro = new Book(
      nombre,
      dispositivo.persona.personId,
      dispositivo.deviceId,
      dispositivo.persona.signingPublicKey,
      dispositivo.persona.signingKey,
      clavesPublicasDe(eventos),
    );
    vistos.set(dispositivo.deviceId, new Set());
    libros.set(dispositivo.deviceId, libro);
    visto = vistos.get(dispositivo.deviceId);
    if (visto === undefined) throw new Error("el libro del dispositivo no se guardó");
  }
  // Solo los eventos nuevos: los viejos ya están (y sus firmas, comprobado).
  const nuevos = eventos.filter((evento) => !visto.has(evento.id));
  for (const evento of nuevos) visto.add(evento.id);
  libro.merge(nuevos);
  return libro;
}

/** Los eventos que **no** cuentan: los rechazados y los que no tuvieron efecto. */
function losQueNoCuentan(libro: Book, now: number): Set<string> {
  const plegado = plegadoDelLibro(libro, now);
  return new Set([
    ...plegado.rechazados.map((rechazo) => rechazo.id),
    ...plegado.noops.map((noop) => noop.id),
  ]);
}

/**
 * El libro de un dispositivo: sus eventos, con lo que el libro sabe.
 *
 * Las claves públicas de los demás autores se sacan de los propios eventos
 * (cada `member_added` y el `house_created` llevan las suyas): sin ellas los
 * sucesos de los demás no entran y el libro no los contaría.
 */
async function libroDe(dispositivo: Dispositivo): Promise<Book> {
  const nombre = houseBookName(dispositivo.casaId);
  const eventos = await dispositivo.store.loadEvents(nombre);
  const libro = new Book(
    nombre,
    dispositivo.persona.personId,
    dispositivo.deviceId,
    dispositivo.persona.signingPublicKey,
    dispositivo.persona.signingKey,
    clavesPublicasDe(eventos),
  );
  libro.merge(eventos);
  return libro;
}

/** Las claves públicas de los autores de los eventos (para comprobar sus firmas). */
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
 * El plegado de un libro: lo que se rechazó (con su `code`) y lo que no tuvo
 * efecto (los `noop`).
 */
function plegadoDelLibro(libro: Book, now: number): {
  rechazados: { id: string; code: string }[];
  noops: { id: string; kind: string }[];
} {
  const rechazados: { id: string; code: string }[] = [];
  const noops: { id: string; kind: string }[] = [];
  const estado = foldHouse(libro);
  anota(rechazados, noops, libro);
  const gastos = foldExpenses(libro, estado);
  anota(rechazados, noops, libro);
  const cargos = foldCharges(libro, estado, gastos, now, {});
  anota(rechazados, noops, libro);
  foldContributions(libro, estado);
  anota(rechazados, noops, libro);
  const pagos = foldPayments(libro, estado, cargos);
  anota(rechazados, noops, libro);
  foldPurchases(libro, estado, cargos, pagos);
  anota(rechazados, noops, libro);
  return { rechazados, noops };
}

/** Apunta los rechazos y los `noop` que tiene el libro ahora mismo. */
function anota(
  rechazados: { id: string; code: string }[],
  noops: { id: string; kind: string }[],
  libro: Book,
): void {
  for (const rechazo of libro.rejected) {
    // Los `unknown_kind` no son rechazos: solo dicen que un reductor no
    // conoce ese tipo de suceso.
    if (rechazo.code === "unknown_kind") continue;
    rechazados.push({ id: rechazo.event.id, code: rechazo.code });
  }
  for (const no of libro.noops) {
    noops.push({ id: no.event.id, kind: no.event.kind });
  }
}

/**
 * Los resúmenes que ha mandado un dispositivo para un libro.
 *
 * Cuenta los `put` cuyo texto es un resumen de ese libro (los paquetes del
 * libro y las claves no son resúmenes).
 */
function resumenesDe(red: RedFalsa, dispositivo: string, libro: string): number {
  let cuantos = 0;
  for (const put of red.puts) {
    if (put.dispositivo !== dispositivo) continue;
    const resumen = parseSummary(atob(put.blob));
    if (resumen === null) continue;
    if (resumen.book !== libro) continue;
    cuantos++;
  }
  return cuantos;
}

/** El texto en base64 estándar (lo que habla el protocolo de popdata). */
function aBase64Estandar(texto: string): string {
  const bytes = new TextEncoder().encode(texto);
  let binario = "";
  for (const byte of bytes) binario += String.fromCharCode(byte);
  return btoa(binario);
}

/** Un paquete de la red de mentira. */
interface PaqueteFalso {
  /** El id del paquete. */
  id: string;
  /** El sobre (en base64 estándar, como en el buzón). */
  blob: string;
  /** Los dispositivos que ya lo han confirmado. */
  confirmados: Set<string>;
}

/** Un `put` que ha salido a la red de mentira. */
interface PutFalso {
  /** El dispositivo que lo mandó. */
  dispositivo: string;
  /** Los destinatarios. */
  to: string[];
  /** El sobre (en base64 estándar, como en el buzón). */
  blob: string;
}

/**
 * El buzón de mentira: los paquetes que hay para cada persona.
 *
 * Como en popdata, **cada paquete lo reciben todos los dispositivos de la
 * persona** y no se borra hasta que lo han confirmado todos.
 */
class RedFalsa {
  /** Los paquetes de cada persona (aún sin recoger). */
  private readonly paquetes = new Map<string, PaqueteFalso[]>();
  /** Los dispositivos de cada persona. */
  private readonly dispositivos = new Map<string, Set<string>>();
  /** Cuántos paquetes han salido (para los ids). */
  private contador = 0;
  /** Todos los `put` que han salido (para poder mirar qué ha mandado cada uno). */
  readonly puts: PutFalso[] = [];

  /** Anota un dispositivo de una persona (para saber quién lo ha confirmado). */
  registra(persona: string, dispositivo: string): void {
    const lista = this.dispositivos.get(persona) ?? new Set<string>();
    lista.add(dispositivo);
    this.dispositivos.set(persona, lista);
  }

  /** Deja un paquete para cada destinatario. */
  deja(to: string[], blob: string): void {
    for (const persona of to) {
      this.contador++;
      const lista = this.paquetes.get(persona) ?? [];
      lista.push({ id: `p${this.contador}`, blob, confirmados: new Set<string>() });
      this.paquetes.set(persona, lista);
    }
  }

  /** Lo que le llega a un dispositivo: en orden. */
  recoge(persona: string, dispositivo: string): MailItem[] {
    const lista = this.paquetes.get(persona) ?? [];
    return lista
      .filter((paquete) => !paquete.confirmados.has(dispositivo))
      .map((paquete) => ({ id: paquete.id, blob: paquete.blob, at: 0 }));
  }

  /** Confirma: el paquete se borra cuando lo han confirmado todos. */
  confirma(persona: string, dispositivo: string, ids: string[]): void {
    const lista = this.paquetes.get(persona) ?? [];
    for (const paquete of lista) {
      if (!ids.includes(paquete.id)) continue;
      paquete.confirmados.add(dispositivo);
    }
    const todos = this.dispositivos.get(persona) ?? new Set<string>([dispositivo]);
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
    // Sin conexión, lo que manda no sale.
    if (!this.conectado) return Promise.resolve({ id: "p", expires: 0 });
    this.red.deja(to, blob);
    this.red.puts.push({ dispositivo: this.dispositivo, to, blob });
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

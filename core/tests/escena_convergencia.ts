// La escena de L4.10: **siete personas y diez dispositivos** haciendo cambios a
// la vez, sin conexión, con las entregas desordenadas y repetidas.
//
// Está en su propio módulo (y no dentro del test) porque **dos** pruebas la
// usan: la de convergencia (L4.10) y la de «hasta dónde ha llegado cada
// cambio» (L4.11), que comprueba en esta misma escena la propiedad del
// «definitivo».
//
// Todo va **en memoria, sin red**: la «red» es un buzón de mentira (los
// paquetes se pierden, se duplican y llegan en el orden que sea) y el reloj y
// el azar van inyectados (con semilla), así que la escena es **determinista**.
//
// Lo que hace la escena:
//!
//! - 200 operaciones al azar (gastos, aportaciones, pagos, compras, roles…),
//!   con los dispositivos **desconectados** al azar: el cambio se aplica solo
//!   en local y no sale a la red;
//! - la entrega, al azar: los paquetes llegan en cualquier orden, algunos dos
//!   o tres veces y algunos nunca;
//! - al final, todos se conectan y se mandan resúmenes hasta que nadie tiene
//!   nada nuevo.
//
// Y además, al principio, un **conflicto forzado**: dos tesoreras confirman
// la misma aportación a la vez, cada una en su dispositivo y sin conexión.
// Cada una cuenta en su dispositivo; cuando se juntan, **una cuenta y la otra
// no**. Sin ese conflicto, el estado de un cambio («cuenta» o «rechazado»)
// no cambiaría nunca en toda la escena y la prueba del «definitivo» no
// tendría nada que mirar.
import { assert, assertEquals } from "@std/assert";
import {
  ApiError,
  Book,
  connectChannels,
  createLocalClient,
  createMailbox,
  createMemoryChannel,
  createMemoryStore,
  createPerson,
  createSyncEngine,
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
  pairBookKey,
  pairBookName,
  type Person,
  type PopdataClient,
  type PopdataEvent,
  type Role,
} from "../mod.ts";
// El módulo **interno** de las claves de los eventos (el que usan el libro, el
// buzón y el motor de sincronización): el test lo usa para las versiones, que
// es lo que va en los resúmenes.
import { versionsDe } from "../src/local/eventkey.ts";

/** Las 20 semillas fijas con las que se corre siempre. */
export const SEMILLAS = [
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
export const OPERACIONES_POR_SEMILLA = 200;

/** El reloj de la escena: el 1 de marzo de 2026 (el mes de `now` es "2026-03"). */
export const INICIO = new Date("2026-03-01T08:00:00Z").getTime();

/** Un día en milisegundos (el ritmo de los resúmenes). */
export const DIA = 86_400_000;

/** El periodo del resumen del mes. */
export const PERIODO = "2026-03";

/** El periodo siguiente (el mes al que se aplaza un cargo). */
const PERIODO_SIGUIENTE = "2026-04";

/** La época de la clave de los libros personales (la primera). */
const EPOCA = 1;

/** Una persona de la casa. */
export interface Persona {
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
export interface Dispositivo {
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

/**
 * El conflicto forzado: dos confirmaciones de la misma aportación.
 *
 * Una cuenta y la otra no: la que pierde cambia de «cuenta» a «rechazada»
 * cuando los dispositivos se juntan.
 */
export interface Conflicto {
  /** La aportación que se confirma dos veces. */
  aportacion: string;
  /** Los ids de los dos eventos de confirmación (en el orden del libro). */
  eventos: string[];
  /** Los dispositivos que confirmaron (su nombre). */
  dispositivos: string[];
}

/** La escena: la casa, la gente y sus dispositivos. */
export interface Escena {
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
  /** El conflicto forzado (las dos confirmaciones). */
  conflicto: Conflicto | null;
}

/** Lo que se puede pedir de la escena mientras corre. */
export interface OpcionesDeLaEscena {
  /**
   * Se llama al final de cada ronda (la del conflicto forzado, las de la
   * entrega y las del final).
   *
   * Es lo que usa la prueba de L4.11 para mirar el estado de los cambios en
   * cada momento.
   */
  enCadaRonda?: (ronda: number, escena: Escena) => Promise<void> | void;
}

/**
 * Corre la escena de una semilla y lo deja todo como está.
 *
 * Devuelve la escena para que el test la compruebe.
 */
export async function correLaEscena(
  semilla: number,
  opciones?: OpcionesDeLaEscena,
): Promise<Escena> {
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

  // Los eventos de la casa (los escribió el móvil de Ana) se copian al
  // almacén de los demás: la red de mentira **pierde** paquetes, y un
  // dispositivo que no sabe de qué casa va no puede hacer nada (ni confirmar
  // una aportación).
  await copiaLosEventosDeLaCasa(movil, dispositivos, libro);

  // Los **libros personales** (los de la cuenta personal: el propio de cada
  // persona y el de pareja con cada una de las demás) se reparten **a mano**,
  // como la clave de la casa: cada dispositivo recibe los suyos con su clave
  // (la del libro propio sale de la clave de cifrado de la persona y la del
  // libro de pareja, del secreto compartido de las dos: la misma en los dos
  // lados) y con sus eventos (vacíos al principio).
  for (const dispositivo of dispositivos) {
    const persona = personas.find((otra) => otra.persona.personId === dispositivo.persona.personId);
    if (persona === undefined) throw new Error("no hay nadie con ese dispositivo");
    for (const personal of librosPersonalesDe(persona, personas)) {
      await dispositivo.store.saveBookKey(personal.nombre, EPOCA, enBase64Url(personal.clave));
      registraElLibroPersonal(dispositivo, personal);
    }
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
    conflicto: null,
  };

  // Los dispositivos se **presentan**: cada uno manda su resumen (para que
  // los demás sepan de qué dispositivo se trata) y recoge el de los otros.
  // Así, desde el principio, cada uno sabe de los demás (y su «definitivo»
  // dice algo: hay con quién compararlo).
  await sePresentanLosDispositivos(dispositivos, libro, reloj);

  // Y ahora el **conflicto forzado**: dos confirmaciones de la misma
  // aportación (una de Ana y otra de Bea), cada una en su dispositivo y **sin
  // conexión**. Se hace ahora, cuando todos conocen la casa: así las dos
  // pueden confirmar la aportación (que no es de ninguna de las dos).
  escena.conflicto = await fuerzaElConflicto(escena);
  await opciones?.enCadaRonda?.(0, escena);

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
      await refrescaLosLibros(dispositivo);
      await dispositivo.buzon.collect();
    }
    if (azar() < 0.4) {
      await canalDirecto(escena, azar);
    }
    await opciones?.enCadaRonda?.(ronda + 1, escena);
  }

  // Al final, todos se conectan y se mandan resúmenes hasta que nadie tiene
  // nada nuevo.
  for (let ronda = 0; ronda < 4; ronda++) {
    // El reloj pasa un día: los resúmenes van una vez al día.
    reloj.ahora += DIA;
    for (const dispositivo of dispositivos) {
      dispositivo.popdata.conectado = true;
      await refrescaLosLibros(dispositivo);
      await dispositivo.buzon.collect();
      await dispositivo.buzon.sendSummaries();
    }
    await opciones?.enCadaRonda?.(ronda + 7, escena);
  }

  return escena;
}

/**
 * Los dispositivos se presentan: cada uno manda su resumen y recoge el de los
 * otros, hasta que todos se conocen.
 *
 * La red de mentira **pierde** paquetes, así que puede hacer falta más de una
 * ronda (el reloj avanza entre rondas para que los resúmenes vuelvan a
 * mandarse).
 */
async function sePresentanLosDispositivos(
  dispositivos: Dispositivo[],
  libro: string,
  reloj: { ahora: number },
): Promise<void> {
  for (let ronda = 0; ronda < 5; ronda++) {
    for (const dispositivo of dispositivos) {
      await refrescaLosLibros(dispositivo);
      await dispositivo.buzon.sendSummaries();
    }
    for (const dispositivo of dispositivos) {
      await dispositivo.buzon.collect();
    }
    if (await todosSeConocen(dispositivos, libro)) return;
    // El reloj avanza: así los resúmenes se pueden volver a mandar.
    reloj.ahora += 60_000;
  }
}

/** Si cada dispositivo conoce a todos los demás (por sus resúmenes). */
async function todosSeConocen(dispositivos: Dispositivo[], libro: string): Promise<boolean> {
  for (const dispositivo of dispositivos) {
    const filas = await dispositivo.store.loadDeviceStates(libro);
    const conocidos = new Set(filas.map((fila) => fila.deviceId));
    for (const otro of dispositivos) {
      if (otro.deviceId === dispositivo.deviceId) continue;
      if (!conocidos.has(otro.deviceId)) return false;
    }
  }
  return true;
}

/**
 * Copia los eventos de la casa (los que escribió el móvil de Ana) al almacén
 * de los demás dispositivos.
 *
 * Los que ya tienen (por la red) no se copian dos veces.
 */ async function copiaLosEventosDeLaCasa(
  movil: Dispositivo,
  dispositivos: Dispositivo[],
  libro: string,
): Promise<void> {
  const deLaCasa = await movil.store.loadEvents(libro);
  for (const dispositivo of dispositivos) {
    if (dispositivo === movil) continue;
    const eventos = await dispositivo.store.loadEvents(libro);
    const vistos = new Set(eventos.map((evento) => evento.id));
    const nuevos = deLaCasa.filter((evento) => !vistos.has(evento.id));
    if (nuevos.length === 0) continue;
    await dispositivo.store.saveEvents(libro, [...eventos, ...nuevos]);
  }
}
/**
 * El conflicto forzado: Ana y Bea confirman **la misma** aportación.
 *
 * La aportación la apunta Carlos (un miembro): así las dos tesoreras pueden
 * decidirla (la regla 13 es solo sobre lo propio). Cada una lo hace en su
 * dispositivo y **sin conexión**: cada una cuenta en su dispositivo (la
 * aportación está pendiente y la confirman), pero al juntarse solo una
 * cuenta: la otra se queda rechazada.
 *
 * Con esto, el estado de un cambio («cuenta» o «rechazado») **cambia** dentro
 * de la escena, que es lo que hace falta para comprobar la propiedad del
 * «definitivo».
 */
export async function fuerzaElConflicto(escena: Escena): Promise<Conflicto> {
  const deCarlos = dispositivoDe(escena, "Carlos");
  const deAna = dispositivoDe(escena, "Ana");
  const deBea = dispositivoDe(escena, "Bea");

  // La aportación de Carlos (para que la puedan confirmar las dos: no es de
  // ninguna de las dos).
  const aportacion = await deCarlos.client.contributions.create(escena.casaId, {
    amountCents: 5_000,
    note: "para la luz",
  });

  // El evento de la aportación se copia a los dos dispositivos (como si les
  // hubiera llegado por el buzón): la red de mentira **pierde** paquetes, y el
  // conflicto tiene que salir **siempre**.
  const eventoDeLaAportacion = await eventoDeLaAportacionDe(
    escena,
    deCarlos,
    aportacion.id,
  );
  for (const dispositivo of [deAna, deBea]) {
    const eventos = await dispositivo.store.loadEvents(escena.libro);
    await dispositivo.store.saveEvents(escena.libro, [...eventos, eventoDeLaAportacion]);
  }

  // Y ahora las dos confirman, cada una en su dispositivo y sin conexión.
  const eventos: string[] = [];
  for (const dispositivo of [deAna, deBea]) {
    dispositivo.popdata.conectado = false;
    await dispositivo.client.contributions.confirm(escena.casaId, aportacion.id);
    dispositivo.popdata.conectado = true;
    const eventosDelDispositivo = await dispositivo.store.loadEvents(escena.libro);
    const propio = eventosDelDispositivo.find((evento) =>
      evento.kind === "contribution_confirmed" &&
      evento.data.contributionId === aportacion.id &&
      evento.author === dispositivo.persona.personId
    );
    if (propio === undefined) throw new Error("la confirmación no se escribió");
    eventos.push(propio.id);
  }

  return {
    aportacion: aportacion.id,
    eventos,
    dispositivos: [deAna.nombre, deBea.nombre],
  };
}

/** El evento que creó la aportación (en el libro de quien la creó). */
async function eventoDeLaAportacionDe(
  escena: Escena,
  dispositivo: Dispositivo,
  aportacionId: string,
): Promise<Event> {
  const eventos = await dispositivo.store.loadEvents(escena.libro);
  const encontrado = eventos.find((evento) =>
    evento.kind === "contribution_created" && evento.data.contributionId === aportacionId
  );
  if (encontrado === undefined) throw new Error("la aportación no se escribió");
  return encontrado;
}

/** El primer dispositivo de la persona con ese nombre. */
function dispositivoDe(escena: Escena, nombre: string): Dispositivo {
  const persona = escena.personas.find((otra) => otra.nombre === nombre);
  if (persona === undefined) throw new Error(`no hay nadie con el nombre ${nombre}`);
  const dispositivo = escena.dispositivos.find((otro) =>
    otro.persona.personId === persona.persona.personId
  );
  if (dispositivo === undefined) throw new Error(`no hay ningún dispositivo de ${nombre}`);
  return dispositivo;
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
export async function haceUnaOperacion(escena: Escena, azar: () => number): Promise<void> {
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
export async function cuentaDeEventos(dispositivo: Dispositivo, libro: string): Promise<number> {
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
    // L5 · lo previsto y lo pagado.
    case "saltar_cargo": {
      // Los cargos que hay: sin ellos no hay qué saltar.
      const cargos = await dispositivo.client.charges.list(casa);
      if (cargos.length === 0) return;
      const cargo = cargos[Math.floor(azar() * cargos.length)];
      await dispositivo.client.charges.skip(casa, cargo.id, "this_month");
      return;
    }
    case "aplazar_cargo": {
      // Los cargos que hay: sin ellos no hay qué aplazar.
      const cargos = await dispositivo.client.charges.list(casa);
      if (cargos.length === 0) return;
      const cargo = cargos[Math.floor(azar() * cargos.length)];
      await dispositivo.client.charges.postpone(casa, cargo.id, PERIODO_SIGUIENTE);
      return;
    }
    case "corregir_nombre": {
      // Los gastos que hay: sin ellos no hay qué corregir.
      if (escena.gastos.length === 0) return;
      const gasto = escena.gastos[Math.floor(azar() * escena.gastos.length)];
      // El nombre nuevo y `correctPaid`: lo pagado no cambia su nombre solo, y
      // el nombre nuevo es lo que se pide corregir.
      await dispositivo.client.expenses.update(casa, gasto, {
        correctPaid: true,
        name: `Corregido ${Math.floor(azar() * 1000)}`,
      });
      return;
    }
    case "aprobar_correccion": {
      // Las correcciones pendientes: sin ellas no hay qué aprobar.
      const correcciones = await dispositivo.client.nameCorrections.list(casa, {
        status: "pending",
      });
      if (correcciones.length === 0) return;
      const correccion = correcciones[Math.floor(azar() * correcciones.length)];
      await dispositivo.client.nameCorrections.approve(casa, correccion.id);
      return;
    }
    case "poner_plan_de_pagos": {
      // El plan de pagos de una persona de la casa.
      const persona = escena.personas[Math.floor(azar() * escena.personas.length)];
      await dispositivo.client.members.setPaymentPlan(casa, persona.persona.personId, [
        { amountCents: 5000, dueOn: "2026-04-01" },
      ]);
      return;
    }
    case "cancelar_plan_de_pagos": {
      // El plan de pagos de una persona de la casa (si no tiene, no vale).
      const persona = escena.personas[Math.floor(azar() * escena.personas.length)];
      await dispositivo.client.members.cancelPaymentPlan(casa, persona.persona.personId);
      return;
    }
    case "cambiar_excedente": {
      // El modo de excedente es de cada persona: solo el propio dispositivo.
      const modo = modosDeExcedente[Math.floor(azar() * modosDeExcedente.length)];
      await dispositivo.client.members.setSurplus(casa, modo);
      return;
    }
    case "crear_reserva": {
      // Una reserva del bote (la hace el tesorero).
      await dispositivo.client.reserves.create(casa, { name: "IBI", targetCents: 50_000 });
      return;
    }
    case "apartar_dinero": {
      // Las reservas que hay: sin ellas no hay dónde apartar.
      const reservas = await dispositivo.client.reserves.list(casa);
      if (reservas.length === 0) return;
      const reserva = reservas[Math.floor(azar() * reservas.length)];
      await dispositivo.client.reserves.deposit(casa, reserva.id, { amountCents: 1000 });
      return;
    }
    case "sacar_dinero": {
      // Las reservas que hay: sin ellas no hay de dónde sacar.
      const reservas = await dispositivo.client.reserves.list(casa);
      if (reservas.length === 0) return;
      const reserva = reservas[Math.floor(azar() * reservas.length)];
      await dispositivo.client.reserves.emergency(casa, reserva.id, {
        amountCents: 500,
        note: "Urgencia",
      });
      return;
    }
    case "crear_devolucion": {
      // La devolución es para alguien de la casa (la hace el tesorero).
      const persona = escena.personas[Math.floor(azar() * escena.personas.length)];
      await dispositivo.client.refunds.create(casa, {
        userId: persona.persona.personId,
        amountCents: 1000,
      });
      return;
    }
    case "poner_ingresos": {
      // Los ingresos son de cada persona: solo el propio dispositivo.
      await dispositivo.client.members.setIncome(casa, {
        works: true,
        monthlyIncomeCents: 200_000,
      });
      return;
    }
    case "cambiar_porcentajes": {
      // Los porcentajes son de la casa entera: los que participan.
      const miembros = await dispositivo.client.members.list(casa);
      const participantes = miembros.filter((miembro) => miembro.participates);
      if (participantes.length === 0) return;
      // Los porcentajes son enteros que suman 100 entre los que participan: a
      // partes iguales, y el resto (lo que no da el reparto) va a una persona.
      const base = Math.floor(100 / participantes.length);
      const sobra = 100 - base * participantes.length;
      const elegido = Math.floor(azar() * participantes.length);
      const shares = participantes.map((miembro, indice) => ({
        userId: miembro.userId,
        percent: base + (indice === elegido ? sobra : 0),
      }));
      await dispositivo.client.houses.update(casa, { shares });
      return;
    }
    // L5 · las temporadas (los precios de un variable en unos meses).
    case "crear_gasto_con_temporada": {
      const importe = 100 + Math.floor(azar() * 10_000);
      const gasto = await dispositivo.client.expenses.create(casa, {
        category: "variable",
        name: `Temporada ${Math.floor(azar() * 1000)}`,
        amountCents: importe,
        frequency: "monthly",
        startPeriod: PERIODO,
        // La temporada: de abril a septiembre, con su propio previsto.
        seasons: [{
          fromMonth: 4,
          toMonth: 9,
          amountCents: importe,
          estimateMinCents: null,
          estimateMaxCents: null,
        }],
      });
      escena.gastos.push(gasto.id);
      return;
    }
    case "cambiar_temporadas": {
      // Los gastos variables que hay: las temporadas solo las tienen ellos.
      const gastos = await dispositivo.client.expenses.list(casa, { category: "variable" });
      if (gastos.length === 0) return;
      const gasto = gastos[Math.floor(azar() * gastos.length)];
      await dispositivo.client.expenses.update(casa, gasto.id, {
        seasons: [{
          fromMonth: 1,
          toMonth: 12,
          amountCents: 1000 + Math.floor(azar() * 5_000),
          estimateMinCents: null,
          estimateMaxCents: null,
        }],
      });
      return;
    }
    // L6 · la cuenta personal (los contactos y las deudas).
    case "crear_contacto": {
      await dispositivo.client.contacts.create(`Contacto ${Math.floor(azar() * 1000)}`);
      return;
    }
    case "renombrar_contacto": {
      // Los contactos que hay: sin ellos no hay a quién renombrar.
      const contactos = await dispositivo.client.contacts.list();
      if (contactos.length === 0) return;
      const contacto = contactos[Math.floor(azar() * contactos.length)];
      await dispositivo.client.contacts.rename(contacto.id, `Otro ${Math.floor(azar() * 1000)}`);
      return;
    }
    case "borrar_contacto": {
      // Los contactos que hay: sin ellos no hay a quién borrar (y con deudas
      // no se pueden borrar).
      const contactos = await dispositivo.client.contacts.list();
      if (contactos.length === 0) return;
      const contacto = contactos[Math.floor(azar() * contactos.length)];
      await dispositivo.client.contacts.remove(contacto.id);
      return;
    }
    case "crear_deuda_con_contacto": {
      // La deuda con un contacto: los contactos que hay.
      const contactos = await dispositivo.client.contacts.list();
      if (contactos.length === 0) return;
      const contacto = contactos[Math.floor(azar() * contactos.length)];
      await dispositivo.client.debts.create({
        direction: "owes_me",
        contactId: contacto.id,
        amountCents: 500 + Math.floor(azar() * 5_000),
      });
      return;
    }
    case "crear_deuda_con_persona": {
      // La deuda con otra persona: va al libro de pareja de los dos.
      const persona = escena.personas[Math.floor(azar() * escena.personas.length)];
      await dispositivo.client.debts.create({
        direction: "owes_me",
        userId: persona.persona.personId,
        amountCents: 500 + Math.floor(azar() * 5_000),
      });
      return;
    }
    case "aceptar_deuda": {
      // Las deudas pendientes que sabe el dispositivo (las de la cuenta
      // personal): sin ellas no hay qué aceptar.
      const pendientes = (await dispositivo.client.debts.list()).filter((deuda) =>
        deuda.status === "pending_acceptance" && deuda.origin === null
      );
      if (pendientes.length === 0) return;
      const deuda = pendientes[Math.floor(azar() * pendientes.length)];
      await dispositivo.client.debts.accept(deuda.id);
      return;
    }
    case "rechazar_deuda": {
      // Las deudas pendientes que sabe el dispositivo: sin ellas no hay qué
      // rechazar.
      const pendientes = (await dispositivo.client.debts.list()).filter((deuda) =>
        deuda.status === "pending_acceptance" && deuda.origin === null
      );
      if (pendientes.length === 0) return;
      const deuda = pendientes[Math.floor(azar() * pendientes.length)];
      await dispositivo.client.debts.reject(deuda.id);
      return;
    }
    case "borrar_deuda": {
      // Las deudas que sabe el dispositivo: sin ellas no hay qué borrar.
      const deudas = (await dispositivo.client.debts.list()).filter((deuda) =>
        deuda.origin === null
      );
      if (deudas.length === 0) return;
      const deuda = deudas[Math.floor(azar() * deudas.length)];
      await dispositivo.client.debts.remove(deuda.id);
      return;
    }
    case "devolver_deuda": {
      // Las deudas abiertas que sabe el dispositivo: sin ellas no hay qué
      // devolver.
      const abiertas = (await dispositivo.client.debts.list()).filter((deuda) =>
        deuda.status === "open" && deuda.origin === null
      );
      if (abiertas.length === 0) return;
      const deuda = abiertas[Math.floor(azar() * abiertas.length)];
      await dispositivo.client.debts.repay(deuda.id, { amountCents: 1000, paidAt: "2026-03-15" });
      return;
    }
    case "confirmar_devolucion": {
      // Las devoluciones pendientes: la confirma el acreedor.
      const deudas = await dispositivo.client.debts.list();
      for (const deuda of deudas) {
        const pendiente = deuda.repayments.find((devolucion) => devolucion.status === "pending");
        if (pendiente === undefined) continue;
        await dispositivo.client.debts.confirmRepayment(deuda.id, pendiente.id);
        return;
      }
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
 * Abre un canal directo entre dos dispositivos al azar y les manda lo que
 * tienen (el libro entero del uno llega al otro).
 */
export async function canalDirecto(escena: Escena, azar: () => number): Promise<void> {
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
export function nuevoDispositivo(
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
    // El resumen dice **de qué dispositivo es** (y de qué persona): sin eso,
    // los demás no pueden saber hasta dónde ha llegado cada cambio.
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

/**
 * Monta una casa y la deja en los dispositivos: su libro, su clave y sus
 * miembros.
 *
 * El libro lo escribe "la casa" (un dispositivo aparte): así el primer cambio
 * de cada dispositivo es su `seq` 1, que es lo que hace que dos dispositivos
 * de la misma persona no se pisen.
 */
export async function montaLaCasa(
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
export function enBase64Url(bytes: Uint8Array): string {
  let binario = "";
  for (const byte of bytes) binario += String.fromCharCode(byte);
  return btoa(binario).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Registra el libro de la casa en el buzón del dispositivo. */
export function registraLaCasa(
  dispositivo: Dispositivo,
  libro: string,
  miembros: string[],
): void {
  dispositivo.libros[libro] = {
    name: libro,
    epoch: 1,
    events: [],
    versions: {},
    members: miembros,
  };
}

/** Actualiza el libro que lleva el buzón (sus eventos y sus versiones). */
export async function refrescaElBuzon(dispositivo: Dispositivo, libro: string): Promise<void> {
  const eventos = await dispositivo.store.loadEvents(libro);
  const delLibro = dispositivo.libros[libro];
  if (delLibro === undefined) return;
  delLibro.events = eventos;
  delLibro.versions = versionsDe(eventos);
}

/**
 * Actualiza **todos** los libros que lleva el buzón (el de la casa y los
 * personales).
 *
 * El buzón manda lo que tiene de cada libro en los resúmenes: si el libro no
 * está al día, el resumen dice que no se tiene lo que sí se tiene, y lo que
 * falta no llega nunca.
 */
async function refrescaLosLibros(dispositivo: Dispositivo): Promise<void> {
  for (const nombre of Object.keys(dispositivo.libros)) {
    await refrescaElBuzon(dispositivo, nombre);
  }
}

/**
 * Un libro personal: el de la cuenta personal de una persona (`me`) o el de
 * pareja con otra (`pair`).
 */
interface LibroPersonal {
  /** El nombre del libro (`me:<personId>` o `pair:<a>:<b>`). */
  nombre: string;
  /** La clave del libro (la misma en los dos lados del de pareja). */
  clave: Uint8Array;
  /** Quiénes lo comparten (sus `personId`). */
  miembros: string[];
}

/**
 * Los libros personales de una persona: el suyo propio y el de pareja con
 * cada una de las demás de la casa.
 *
 * - La clave del libro **propio** sale de la clave de cifrado de la persona:
 *   la misma en todos sus dispositivos.
 * - La clave del libro de **pareja** sale del secreto compartido de las dos
 *   personas: la misma en los dos lados (y solo la tienen las dos).
 */
function librosPersonalesDe(persona: Persona, personas: Persona[]): LibroPersonal[] {
  const libros: LibroPersonal[] = [{
    nombre: meBookName(persona.persona.personId),
    clave: meBookKey(persona.persona),
    miembros: [persona.persona.personId],
  }];
  for (const otra of personas) {
    if (otra.persona.personId === persona.persona.personId) continue;
    libros.push({
      nombre: pairBookName(persona.persona.personId, otra.persona.personId),
      clave: pairBookKey(persona.persona, otra.persona),
      miembros: [persona.persona.personId, otra.persona.personId],
    });
  }
  return libros;
}

/** Registra un libro personal en el buzón del dispositivo. */
function registraElLibroPersonal(
  dispositivo: Dispositivo,
  libro: LibroPersonal,
): void {
  dispositivo.libros[libro.nombre] = {
    name: libro.nombre,
    epoch: EPOCA,
    events: [],
    versions: {},
    members: libro.miembros,
  };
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
export class RedFalsa {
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
export class PopdataDeMentira implements PopdataClient {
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
export function mulberry32(semilla: number): () => number {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Las operaciones que puede hacer un dispositivo.
 *
 * Las de L4 (la casa) y las de L5 (lo previsto, lo pagado, las temporadas) y
 * L6 (la cuenta personal: los contactos y las deudas).
 */
const TIPOS_DE_OPERACION = [
  // L4 · la casa.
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
  // L5 · lo previsto y lo pagado.
  "saltar_cargo",
  "aplazar_cargo",
  "corregir_nombre",
  "aprobar_correccion",
  "poner_plan_de_pagos",
  "cancelar_plan_de_pagos",
  "cambiar_excedente",
  "crear_reserva",
  "apartar_dinero",
  "sacar_dinero",
  "crear_devolucion",
  "poner_ingresos",
  "cambiar_porcentajes",
  // L5 · las temporadas (los precios de un variable en unos meses).
  "crear_gasto_con_temporada",
  "cambiar_temporadas",
  // L6 · la cuenta personal (los contactos y las deudas).
  "crear_contacto",
  "renombrar_contacto",
  "borrar_contacto",
  "crear_deuda_con_contacto",
  "crear_deuda_con_persona",
  "aceptar_deuda",
  "rechazar_deuda",
  "borrar_deuda",
  "devolver_deuda",
  "confirmar_devolucion",
] as const;

/** Las categorías de los gastos. */
const categorias = ["fixed", "variable", "assigned"] as const;

/** Los modos de excedente (lo que hace cada persona con lo que le sobra). */
const modosDeExcedente = ["carry", "refund"] as const;

/** Los roles de la casa. */
const roles: Role[] = ["admin", "editor", "member"];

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
  accountOf,
  ApiError,
  applyDueDemotions,
  Book,
  canonicalJson,
  createPerson,
  type Event,
  foldCharges,
  foldContributions,
  foldExpenses,
  foldHouse,
  foldMe,
  foldPair,
  foldPayments,
  foldPurchases,
  houseBookName,
  meBookName,
  type Person,
  purchaseOut,
} from "../mod.ts";
// El módulo **interno** de las claves de los eventos (el que usan el libro, el
// buzón y el motor de sincronización): el test lo usa para las versiones, que
// es lo que va en los resúmenes.
import { versionsDe } from "../src/local/eventkey.ts";
// La escena de L4.10 (siete personas y diez dispositivos): está en su propio
// módulo porque la prueba de L4.11 ("hasta dónde ha llegado cada cambio") usa
// **la misma escena**.
import {
  correLaEscena,
  type Dispositivo,
  type Escena,
  INICIO,
  montaLaCasa,
  mulberry32,
  nuevoDispositivo,
  PERIODO,
  RedFalsa,
  refrescaElBuzon,
  SEMILLAS,
} from "./escena_convergencia.ts";

Deno.test("siete personas y diez dispositivos acaban igual", async () => {
  // Con la semilla del entorno, si la hay (para depurar un caso concreto).
  const delEntorno = Deno.env.get("CONVERGENCIA_SEMILLA");
  const semillas = delEntorno === undefined ? SEMILLAS : [...SEMILLAS, Number(delEntorno)];

  for (const semilla of semillas) {
    try {
      const escena = await correLaEscena(semilla);
      await compruebaLaConvergencia(escena, semilla);
      // Y los libros personales (los de la cuenta personal) también convergen.
      await compruebaLosLibrosPersonales(escena, semilla);
    } catch (error) {
      // El fallo dice qué semilla es (y, si es de la convergencia, en qué
      // operación se separaron los dispositivos).
      if (error instanceof Error && error.name === "AssertionError") throw error;
      const mensaje = error instanceof Error ? error.message : String(error);
      throw new Error(`semilla ${semilla}: ${mensaje}`, { cause: error });
    }
  }
});

Deno.test("los libros personales también convergen", async () => {
  // Con la semilla del entorno, si la hay (para depurar un caso concreto).
  const delEntorno = Deno.env.get("CONVERGENCIA_SEMILLA");
  const semilla = delEntorno === undefined ? SEMILLAS[0] : Number(delEntorno);
  const escena = await correLaEscena(semilla);
  await compruebaLosLibrosPersonales(escena, semilla);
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
  devoluciones: { id: string; amountCents: number }[];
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
        devoluciones: await cliente.refunds.list(casa),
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
  const cargos = foldCharges(libro, estado, gastos, ahora, {});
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
 *   ha salido de ella (y menos lo que se le ha devuelto);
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
  // Lo que el bote le ha devuelto a alguien también sale de la caja.
  let devuelto = 0;
  for (const devolucion of estado.devoluciones) devuelto += devolucion.amountCents;
  assertEquals(
    estado.saldos.potCents,
    recogido - pagado - devuelto,
    mensaje("la caja del bote no cuadra"),
  );
}

/**
 * Comprueba que los **libros personales** (los de la cuenta personal) también
 * convergen.
 *
 * Los libros se comparan **por libro** (no por dispositivo): los dispositivos
 * que tienen el **mismo** libro tienen que ver los **mismos eventos** (los
 * mismos ids, en el mismo orden) y el **mismo estado** (los mismos contactos y
 * las mismas deudas).
 *
 * Los dispositivos que **no** tienen un libro personal no se echan la bronca:
 * el libro todavía no les ha llegado (la red de mentira **pierde** paquetes).
 */
async function compruebaLosLibrosPersonales(escena: Escena, semilla: number): Promise<void> {
  const mensaje = (que: string): string =>
    `semilla ${semilla}, operación ${escena.operacion}: ${que}`;

  // Los libros personales, por nombre: los dispositivos que los tienen.
  const porLibro = new Map<string, Dispositivo[]>();
  for (const dispositivo of escena.dispositivos) {
    for (const nombre of await librosPersonalesDe(dispositivo, escena)) {
      const lista = porLibro.get(nombre) ?? [];
      lista.push(dispositivo);
      porLibro.set(nombre, lista);
    }
  }

  for (const [nombre, dispositivos] of porLibro) {
    // Un solo dispositivo con el libro: no hay con quién compararlo.
    if (dispositivos.length < 2) continue;
    const vistas: VistaDelLibroPersonal[] = [];
    for (const dispositivo of dispositivos) {
      vistas.push(await vistaDelLibroPersonal(dispositivo, nombre, escena));
    }
    // Los mismos eventos, en el mismo orden.
    for (const otra of vistas.slice(1)) {
      assertEquals(
        otra.ids,
        vistas[0].ids,
        mensaje(`${otra.nombre} tiene otros eventos en ${nombre} que ${vistas[0].nombre}`),
      );
    }
    // El mismo estado: los mismos contactos y las mismas deudas.
    for (const otra of vistas.slice(1)) {
      assertEquals(
        otra.estado,
        vistas[0].estado,
        mensaje(`${otra.nombre} ve otro estado en ${nombre} que ${vistas[0].nombre}`),
      );
    }
    // Los mismos rechazos, con su `code`.
    for (const otra of vistas.slice(1)) {
      assertEquals(
        otra.rechazos,
        vistas[0].rechazos,
        mensaje(`${otra.nombre} tiene otros rechazos en ${nombre} que ${vistas[0].nombre}`),
      );
    }
  }
}

/** Los libros personales que tiene un dispositivo (los que no son de la casa). */
async function librosPersonalesDe(dispositivo: Dispositivo, escena: Escena): Promise<string[]> {
  const libros = await dispositivo.store.listBooks();
  return libros.filter((nombre) => nombre !== escena.libro);
}

/**
 * Lo que ve un dispositivo de un libro personal: sus **eventos**, su **estado**
 * y sus **rechazos**.
 */
interface VistaDelLibroPersonal {
  /** El nombre del dispositivo (para los mensajes). */
  nombre: string;
  /** Los ids de los eventos que el dispositivo **conoce** (los que cuentan). */
  ids: string[];
  /** El estado del libro (el JSON canónico). */
  estado: string;
  /** Los rechazos del plegado (con su `code`). */
  rechazos: { id: string; code: string }[];
}

/**
 * Lo que ve un dispositivo de un libro personal.
 *
 * El libro se monta **a mano** (como el de la casa) y se **pliega** con
 * `foldMe` (el libro propio) o con `foldPair` (el libro de pareja): la API
 * pliega los libros que conoce el cliente, y aquí lo que se compara es **un**
 * libro, el que tiene el dispositivo.
 */
async function vistaDelLibroPersonal(
  dispositivo: Dispositivo,
  nombre: string,
  escena: Escena,
): Promise<VistaDelLibroPersonal> {
  const eventos = await dispositivo.store.loadEvents(nombre);
  const propio = nombre === meBookName(dispositivo.persona.personId);
  // Las claves públicas: las del propio (su libro propio) o las de las dos
  // partes (el libro de pareja).
  const claves: Record<string, string> = {};
  if (propio) {
    claves[dispositivo.persona.personId] = dispositivo.persona.signingPublicKey;
  } else {
    for (const persona of escena.personas) {
      claves[persona.persona.personId] = persona.persona.signingPublicKey;
    }
  }
  const libro = new Book(
    nombre,
    dispositivo.persona.personId,
    dispositivo.deviceId,
    dispositivo.persona.signingPublicKey,
    dispositivo.persona.signingKey,
    claves,
  );
  libro.merge(eventos);
  const estado = propio ? foldMe(libro) : foldPair(libro);
  // Los nombres de los contactos (los de la fila del resumen).
  const nombres: Record<string, string> = {};
  for (const contacto of Object.values(estado.contacts)) {
    if (contacto.deletedAt !== null) continue;
    nombres[contacto.contactId] = contacto.name;
  }
  return {
    nombre: dispositivo.nombre,
    ids: libro.known().map((evento) => evento.id),
    estado: canonicalJson({
      contactos: estado.contacts,
      deudas: estado.debts,
      resumen: accountOf(Object.values(estado.debts), nombres),
    }),
    rechazos: libro.rejected.map((rechazo) => ({
      id: rechazo.event.id,
      code: rechazo.code,
    })),
  };
}

/** Un reductor que cuenta los eventos. */
function numeroDeEventos(estado: number, _evento: Event): number {
  return estado + 1;
}

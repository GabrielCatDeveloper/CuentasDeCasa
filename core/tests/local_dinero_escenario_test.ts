// El escenario del dinero **en local**: el escenario de aceptación del servidor
// (`../Server/tests/escenario_test.ts`) pasado a local, con **tres dispositivos**
// en memoria (sin red).
//
// Los tests son **sin servidor de Deno** y **sin red**: el libro va de un
// dispositivo a otro como va en la app (con los eventos, que es lo que entrega
// el buzón), pero sin salir del proceso. Cada dispositivo tiene **su propio**
// almacén.
//
// Ojo, **dos diferencias con el servidor**, y por qué:
//
// 1. En local **no hay ingresos** de los miembros: el reparto por ingresos **cae
//    a partes iguales** y el cargo de Internet sale **1334 / 1333 / 1333** (no
//    2000 / 1000 / 1000). Y el céntimo sobrante va a la primera de la lista (el
//    reparto es por el método del resto mayor: a igual resto, gana el que va
//    antes). Como las partes se ordenan por `personId` (que en el test es un id
//    **inventado**), **no se puede fijar** cuál de los tres se lleva el céntimo:
//    se comprueba la **suma** (4000), no el orden.
// 2. En local los **cargos se calculan** al plegar (no son filas guardadas): un
//    gasto desactivado **no da ningún cargo**. En el servidor, un cargo ya
//    creado **no se mueve** al desactivar el gasto (regla 5), así que allí los
//    gastos se desactivan en el paso 4 y las cifras no cambian. En local no
//    hace falta: el reloj del test es fijo (marzo de 2026), así que los cargos
//    siempre se calculan hasta marzo y las cifras **no cambian con el día**. Por
//    eso los tres gastos se desactivan **al final** del escenario, con las
//    cifras ya comprobadas.
//
// Y una diferencia en el **resumen de marzo**: las aportaciones se crean en
// marzo (el reloj del test está en marzo), así que su resumen dice **20000**; en
// el servidor se crean el día que se corre el test (que no es marzo) y su
// resumen de marzo dice **0**. La regla es la misma: el mes que cuenta es el de
// **creación** (por eso en el resumen de enero no sale ninguna aportación).
import { assert, assertEquals, assertExists, assertRejects } from "@std/assert";
import {
  ApiError,
  Book,
  type Contribution,
  createLocalClient,
  createMemoryStore,
  createPerson,
  type Event,
  type Expense,
  type ExpensePayment,
  foldHouse,
  houseBookName,
  type HouseState,
  type LocalClient,
  type MemoryStore,
  newHouseKey,
  type Person,
  type SealedBox,
  sealHouseKeyFor,
} from "../mod.ts";

/**
 * El reloj de estos tests: el 15 de marzo de 2026 (el mes de `now` es
 * `"2026-03"`).
 *
 * Es un número fijo: el cliente **no** mira el reloj del equipo, así que las
 * cifras no cambian con el día que se corre el test.
 */
const AHORA = new Date("2026-03-15T12:00:00Z").getTime();

/** Los tres meses del escenario. */
const ENERO = "2026-01";
const FEBRERO = "2026-02";
const MARZO = "2026-03";

/** Un rol de la casa: los mismos tres que el servidor. */
type Rol = "admin" | "editor" | "member";

/** Alguien que está en la casa: la persona y su rol. */
interface Miembro {
  /** La persona. */
  persona: Person;
  /** Su rol en la casa. */
  rol: Rol;
}

/** Un dispositivo: su almacén (lo que tiene guardado) y su cliente local. */
interface Dispositivo {
  /** El almacén del dispositivo (es suyo: no lo comparte con nadie). */
  store: MemoryStore;
  /** El cliente local del dispositivo. */
  client: LocalClient;
  /** La persona del dispositivo. */
  persona: Person;
}

/** La casa, con su libro. */
interface Casa {
  /** El id de la casa. */
  houseId: string;
  /** El nombre del libro de la casa ("house:<houseId>"). */
  libro: string;
}

/** La escena del dinero: la casa con su gente y sus tres dispositivos. */
interface Escena {
  /** Ana: admin y tesorera. */
  ana: Person;
  /** Bea: editor y tesorera. */
  bea: Person;
  /** Carlos: member. */
  carlos: Person;
  /** El móvil de Ana. */
  movil: Dispositivo;
  /** El dispositivo de Bea. */
  deBea: Dispositivo;
  /** El dispositivo de Carlos. */
  deCarlos: Dispositivo;
  /** La casa. */
  casa: Casa;
  /** Los tres gastos del catálogo. */
  ibi: Expense;
  internet: Expense;
  gatos: Expense;
  /** La aportación de Carlos (la confirma Ana). */
  aportacionCarlos: Contribution;
  /** La aportación de Ana (la confirma Bea). */
  aportacionAna: Contribution;
  /** El pago del IBI, desde el bote. */
  pagoIbi: ExpensePayment;
  /** El pago del saco de los gatos. */
  pagoSaco: ExpensePayment;
  /** El pago de la compra de limpieza. */
  pagoLimpieza: ExpensePayment;
}

Deno.test("el escenario de aceptacion del dinero en local", async () => {
  // El escenario, paso a paso (los diez pasos del servidor), está en
  // `montaElEscenario`: aquí se comprueban las cifras.
  const escena = await montaElEscenario();
  const { ana, bea, carlos, movil, deBea, deCarlos, casa } = escena;

  // Paso 9: lo pagado no se deshace.
  //
  // Los errores del escenario, y dónde se comprueban:
  //
  // | Qué | `status` | `code` | Dónde |
  // |---|---|---|---|
  // | Cambiar el importe de un cargo ya cubierto | 409 | `charge_paid` | no existe en local (es de L5): se comprueba su equivalente local, `charge_already_paid` |
  // | Borrar un cargo ya cubierto | 409 | `charge_paid` | ídem |
  // | Borrar una aportación ya confirmada | 409 | `not_pending` | aquí |
  // | Crear un gasto siendo `member` | 403 | `forbidden` | aquí (paso 10) |
  // | Ver el saldo de la casa desde fuera | 404 | `not_found` | aquí (paso 10) |
  // | Confirmar lo suyo con otra tesorera en la casa | 403 | `own_needs_other_treasurer` | en los pasos 5, 7 y 8 (donde ocurre) |
  // | Salir de la casa con saldo pendiente | 409 | `member_has_balance` | aquí (paso 10) |
  //
  // OJO: en local **no** hay `charges.update` ni `charges.remove` (un cargo se
  // **calcula**, no se guarda: es de L5), así que el `charge_paid` del servidor
  // no se puede dar aquí. La regla local que lo protege es la misma: un cargo
  // ya cubierto **no** se puede volver a cubrir con otro pago
  // (`charge_already_paid`, 409).
  const otroPago = await assertRejects(
    () =>
      movil.client.payments.create(casa.houseId, {
        chargeIds: [`${escena.ibi.id}:${ENERO}`],
        payers: [{ userId: null, amountCents: 60000 }],
        paidAt: "2026-03-15",
      }),
    ApiError,
  );
  assertEquals(otroPago.status, 409);
  assertEquals(otroPago.code, "charge_already_paid");

  // Y una aportación ya confirmada no se puede borrar (`not_pending`, 409).
  const borrar = await assertRejects(
    () => deCarlos.client.contributions.remove(casa.houseId, escena.aportacionCarlos.id),
    ApiError,
  );
  assertEquals(borrar.status, 409);
  assertEquals(borrar.code, "not_pending");

  // Paso 10: los permisos.
  //
  // Carlos es `member`: no puede crear gastos (`forbidden`, 403).
  const gasto = await assertRejects(
    () =>
      deCarlos.client.expenses.create(casa.houseId, {
        category: "fixed",
        name: "Luz",
        amountCents: 1000,
        frequency: "monthly",
        startPeriod: ENERO,
      }),
    ApiError,
  );
  assertEquals(gasto.status, 403);
  assertEquals(gasto.code, "forbidden");

  // Dani nunca estuvo en la casa: para ella la casa no existe (`not_found`, 404).
  const dani = createPerson();
  const deDani = dispositivo(dani);
  const fuera = await assertRejects(() => deDani.client.balances.house(casa.houseId), ApiError);
  assertEquals(fuera.status, 404);
  assertEquals(fuera.code, "not_found");

  // Y Carlos, que debe 24201, no puede salirse de la casa con el saldo
  // pendiente (`member_has_balance`, 409).
  const noSeVa = await assertRejects(() => deCarlos.client.members.leave(casa.houseId), ApiError);
  assertEquals(noSeVa.status, 409);
  assertEquals(noSeVa.code, "member_has_balance");

  // Y sigue en la casa.
  const miembros = await movil.client.members.list(casa.houseId);
  assertEquals(miembros.length, 3);
  assert(miembros.some((miembro) => miembro.userId === carlos.personId));

  // Las dos aportaciones: las dos confirmadas (la de Carlos, por Ana; y la de
  // Ana, por Bea).
  const aportaciones = await movil.client.contributions.list(casa.houseId);
  assertEquals(aportaciones.length, 2);
  for (const aportacion of aportaciones) {
    assertEquals(aportacion.status, "confirmed");
    assertEquals(aportacion.amountCents, 10000);
  }
  assert(aportaciones.some((aportacion) => aportacion.id === escena.aportacionAna.id));

  // El pago de la limpieza: lo confirma Ana (la otra tesorera).
  const pagoLimpieza = await movil.client.payments.get(casa.houseId, escena.pagoLimpieza.id);
  assertEquals(pagoLimpieza.status, "confirmed");
  assertEquals(pagoLimpieza.plannedCents, 3000);
  assertEquals(pagoLimpieza.amountCents, 3000);
  assertEquals(pagoLimpieza.differenceCents, 0);

  // El final del escenario: el saldo de la casa y la caja del bote.
  const saldo = await movil.client.balances.house(casa.houseId);
  assertEquals(saldo.potCents, -40000);
  assertEquals(saldo.potReservedCents, 0);
  assertEquals(saldo.potFreeCents, -40000);
  assertEquals(saldo.people.length, 3);

  // El detalle de cada persona: las seis cifras de su línea de `people` (y que
  // sigue en la casa: la séptima).
  const detalleAna = await movil.client.balances.person(casa.houseId, ana.personId);
  assertEquals(detalleAna.isMember, true);
  compruebaLasSeisCifras(detalleAna, [22599, 10000, 2000, 0, 0, 10599], "Ana");
  const detalleBea = await movil.client.balances.person(casa.houseId, bea.personId);
  assertEquals(detalleBea.isMember, true);
  compruebaLasSeisCifras(detalleBea, [21000, 0, 3000, 0, 0, 18000], "Bea");
  const detalleCarlos = await movil.client.balances.person(casa.houseId, carlos.personId);
  assertEquals(detalleCarlos.isMember, true);
  compruebaLasSeisCifras(detalleCarlos, [24201, 10000, 2800, 0, 0, 11401], "Carlos");

  // El estado del gasto de los gatos: lo previsto y lo real. Lo previsto son
  // los tres meses de 15 € (4500) y lo real el saco de 48 €.
  const estado = await movil.client.balances.expensesStatus(casa.houseId);
  const grupo = estado.find((cada) => cada.name === "Comida de gatos");
  assertExists(grupo);
  assertEquals(grupo.expenseId, escena.gatos.id);
  assertEquals(grupo.plannedCents, 4500);
  assertEquals(grupo.paidCents, 4800);
  assertEquals(grupo.pendingChargesCents, 0);
  // Los tres cargos, los tres cubiertos por el mismo pago (el del saco).
  assertEquals(grupo.charges.length, 3);
  assertEquals(grupo.charges.map((cada) => cada.period).sort(), [ENERO, FEBRERO, MARZO]);
  assertEquals(grupo.charges.map((cada) => cada.paymentStatus), [
    "confirmed",
    "confirmed",
    "confirmed",
  ]);
  assertEquals(grupo.charges.map((cada) => cada.paymentId), [
    escena.pagoSaco.id,
    escena.pagoSaco.id,
    escena.pagoSaco.id,
  ]);

  // El resumen del mes de marzo: lo que se ha cargado, lo aportado, lo pagado
  // y lo que falta.
  const marzo = await movil.client.balances.month(casa.houseId, MARZO);
  assertEquals(marzo.period, MARZO);
  assertEquals(marzo.chargedCents, 8600);
  // Lo aportado: en local las aportaciones se crean en marzo (el reloj del test
  // está en marzo), así que aquí **no** son 0 como en el servidor (allí se
  // crean el día que se corre el test). La regla es la misma: el mes que
  // cuenta es el de creación.
  assertEquals(marzo.contributedCents, 20000);
  assertEquals(marzo.paidCents, 7800);
  assertEquals(marzo.unpaidChargesCents, 4000);
  assertEquals(marzo.refundsDue, []);

  // El resumen del mes de enero: el IBI, el Internet de enero (que no cubre
  // ningún pago) y los gatos de enero (con el importe real del saco).
  const enero = await movil.client.balances.month(casa.houseId, ENERO);
  assertEquals(enero.period, ENERO);
  assertEquals(enero.chargedCents, 65600);
  // Las aportaciones se crearon en marzo: en enero no sale ninguna.
  assertEquals(enero.contributedCents, 0);
  assertEquals(enero.paidCents, 60000);
  assertEquals(enero.unpaidChargesCents, 4000);
  assertEquals(enero.refundsDue, []);

  // Y, al final (y no en el paso 4, por lo que dice el comentario de arriba del
  // fichero), los tres gastos se desactivan: en local, un gasto desactivado no
  // da ningún cargo, así que se hace con las cifras ya comprobadas.
  for (const gasto of [escena.ibi, escena.internet, escena.gatos]) {
    const desactivado = await deBea.client.expenses.update(casa.houseId, gasto.id, {
      active: false,
    });
    assertEquals(desactivado.active, false);
  }
});

Deno.test("un pago y una aportacion hechos a la vez", async () => {
  // Ana y Bea tienen sus propios dispositivos y **no se ven**: cada una hace su
  // cosa sin haber visto el suceso de la otra.
  const ana = createPerson();
  const bea = createPerson();
  const carlos = createPerson();
  const movil = dispositivo(ana);
  const deBea = dispositivo(bea);
  const deCarlos = dispositivo(carlos);

  const casa = await creaCasa(ana, [
    { persona: bea, rol: "editor" },
    { persona: carlos, rol: "member" },
  ], movil.store);
  // Bea también es tesorera: puede pagar desde el bote.
  await movil.client.members.update(casa.houseId, bea.personId, { isTreasurer: true });
  await pasaElLibro(movil.store, deBea.store, casa.libro);
  await pasaElLibro(movil.store, deCarlos.store, casa.libro);

  // Un gasto para que haya un cargo que pagar: el IBI (lo crea Bea, que es
  // editor).
  const ibi = await deBea.client.expenses.create(casa.houseId, {
    category: "fixed",
    name: "IBI",
    amountCents: 60000,
    frequency: "yearly",
    startPeriod: ENERO,
  });
  await pasaElLibro(deBea.store, movil.store, casa.libro);
  await pasaElLibro(deBea.store, deCarlos.store, casa.libro);

  // Ana registra una aportación y Bea registra un pago desde el bote, **a la
  // vez**: cada una lo escribe en su propio libro, sin haber visto el suceso de
  // la otra (los dos eventos salen con el mismo reloj lógico).
  const aportacion = await movil.client.contributions.create(casa.houseId, {
    amountCents: 10000,
  });
  const pago = await deBea.client.payments.create(casa.houseId, {
    chargeIds: [`${ibi.id}:${ENERO}`],
    payers: [{ userId: null, amountCents: 60000 }],
    paidAt: "2026-01-20",
  });
  assertEquals(aportacion.status, "pending");
  assertEquals(pago.status, "confirmed");

  // Ni el móvil de Ana ni el dispositivo de Bea tienen el suceso del otro.
  const enElMovil = await movil.store.loadEvents(casa.libro);
  const enElDeBea = await deBea.store.loadEvents(casa.libro);
  assertEquals(enElMovil.some((evento) => evento.kind === "payment_created"), false);
  assertEquals(enElDeBea.some((evento) => evento.kind === "contribution_created"), false);

  // Los dos sucesos salen **a la vez**: el mismo reloj lógico (el orden entre
  // ellos lo decide el autor, en orden de texto).
  const sucesoDeAna = enElMovil.find((evento) => evento.kind === "contribution_created");
  const sucesoDeBea = enElDeBea.find((evento) => evento.kind === "payment_created");
  assertExists(sucesoDeAna);
  assertExists(sucesoDeBea);
  assertEquals(sucesoDeAna.lamport, sucesoDeBea.lamport);

  // Cuando los tres tienen **todos** los eventos, los tres ven los mismos
  // saldos.
  await juntaLosLibros([movil, deBea, deCarlos], casa.libro);
  const enMovil = await movil.client.balances.house(casa.houseId);
  const enBea = await deBea.client.balances.house(casa.houseId);
  const enCarlos = await deCarlos.client.balances.house(casa.houseId);
  assertEquals(JSON.stringify(enMovil), JSON.stringify(enBea));
  assertEquals(JSON.stringify(enMovil), JSON.stringify(enCarlos));

  // Y los saldos son los del dinero: el bote paga el IBI (y la caja queda
  // negativa) y la aportación de Ana todavía está pendiente de confirmar.
  assertEquals(enMovil.potCents, -60000);
  assertEquals(enMovil.potReservedCents, 0);
  assertEquals(enMovil.potFreeCents, -60000);
  assertEquals(enMovil.people.length, 3);
  for (const linea of enMovil.people) {
    // El IBI lo cubre el pago del bote: 20000 a cada una.
    assertEquals(linea.chargedCents, 20000);
    assertEquals(linea.balanceCents, 20000);
  }
  const pendiente = enMovil.people.find((linea) => linea.userId === ana.personId);
  assertExists(pendiente);
  assertEquals(pendiente.pendingCents, 10000);
  assertEquals(pendiente.contributedCents, 0);
});

Deno.test("la confirmacion del tesorero llega antes", async () => {
  const ana = createPerson();
  const bea = createPerson();
  const carlos = createPerson();
  const movil = dispositivo(ana);
  const deBea = dispositivo(bea);
  const deCarlos = dispositivo(carlos);

  const casa = await creaCasa(ana, [
    { persona: bea, rol: "editor" },
    { persona: carlos, rol: "member" },
  ], movil.store);
  await movil.client.members.update(casa.houseId, bea.personId, { isTreasurer: true });
  await pasaElLibro(movil.store, deBea.store, casa.libro);
  await pasaElLibro(movil.store, deCarlos.store, casa.libro);

  // Ana registra su aportación (nace pendiente) y Bea, la otra tesorera, la
  // confirma (regla 13: lo tuyo lo decide otro tesorero).
  const aportacion = await movil.client.contributions.create(casa.houseId, {
    amountCents: 10000,
  });
  assertEquals(aportacion.status, "pending");
  await pasaElLibro(movil.store, deBea.store, casa.libro);
  const confirmada = await deBea.client.contributions.confirm(casa.houseId, aportacion.id);
  assertEquals(confirmada.status, "confirmed");

  // La confirmación **llega antes** que el suceso de Ana: al dispositivo de
  // Carlos le llega la confirmación (sin la aportación que confirma).
  const deBeaEventos = await deBea.store.loadEvents(casa.libro);
  const soloLaConfirmacion = deBeaEventos.filter((evento) =>
    evento.kind === "contribution_confirmed"
  );
  assertEquals(soloLaConfirmacion.length, 1);
  const librosDeCarlos = await deCarlos.store.loadEvents(casa.libro);
  assertEquals(librosDeCarlos.some((evento) => evento.kind === "contribution_created"), false);
  await deCarlos.store.saveEvents(casa.libro, [...librosDeCarlos, ...soloLaConfirmacion]);

  // Así, en el dispositivo de Carlos la confirmación **no cuenta** (todavía no
  // sabe de qué aportación es): se queda en el libro, pero no cuenta.
  const sinLaAportacion = await deCarlos.client.contributions.list(casa.houseId);
  assertEquals(sinLaAportacion.length, 0);

  // Cuando llega el suceso de Ana, el libro se repliega y la confirmación ya
  // cuenta: el orden de plegado es (lamport, author, id) y el suceso de Ana va
  // antes (su reloj lógico es menor).
  const deAnaEventos = await movil.store.loadEvents(casa.libro);
  const delMovil = deAnaEventos.filter((evento) => evento.kind === "contribution_created");
  assertEquals(delMovil.length, 1);
  const sucesoDeAna = delMovil[0];
  assert(sucesoDeAna.lamport < soloLaConfirmacion[0].lamport);
  const enCarlosConTodo = await deCarlos.store.loadEvents(casa.libro);
  await deCarlos.store.saveEvents(casa.libro, [...enCarlosConTodo, ...delMovil]);

  // Y los tres dispositivos acaban con los mismos saldos.
  await juntaLosLibros([movil, deBea, deCarlos], casa.libro);
  const enMovil = await movil.client.balances.house(casa.houseId);
  const enBea = await deBea.client.balances.house(casa.houseId);
  const enCarlos = await deCarlos.client.balances.house(casa.houseId);
  assertEquals(JSON.stringify(enMovil), JSON.stringify(enBea));
  assertEquals(JSON.stringify(enMovil), JSON.stringify(enCarlos));

  // Y la aportación está confirmada en los tres: la caja del bote tiene los
  // 10000 de Ana.
  assertEquals(enMovil.potCents, 10000);
  const lineaDeAna = enMovil.people.find((linea) => linea.userId === ana.personId);
  assertExists(lineaDeAna);
  assertEquals(lineaDeAna.contributedCents, 10000);
  assertEquals(lineaDeAna.pendingCents, 0);
  assertEquals(lineaDeAna.balanceCents, -10000);
});

Deno.test("todos los dispositivos acaban con los mismos saldos", async () => {
  const escena = await montaElEscenario();
  const { movil, deBea, deCarlos, casa } = escena;

  // Los tres dispositivos tienen el libro **completo** (y cada uno lo juntó a
  // su manera: el plegado los ordena igual a los tres).
  await juntaLosLibros([movil, deBea, deCarlos], casa.libro);

  // Los saldos: el mismo `JSON.stringify` en los tres.
  const saldos = await Promise.all([
    movil.client.balances.house(casa.houseId),
    deBea.client.balances.house(casa.houseId),
    deCarlos.client.balances.house(casa.houseId),
  ]);
  assertEquals(JSON.stringify(saldos[0]), JSON.stringify(saldos[1]));
  assertEquals(JSON.stringify(saldos[0]), JSON.stringify(saldos[2]));

  // Los cargos: los mismos.
  const cargos = await Promise.all([
    movil.client.charges.list(casa.houseId),
    deBea.client.charges.list(casa.houseId),
    deCarlos.client.charges.list(casa.houseId),
  ]);
  assertEquals(JSON.stringify(cargos[0]), JSON.stringify(cargos[1]));
  assertEquals(JSON.stringify(cargos[0]), JSON.stringify(cargos[2]));

  // Las aportaciones: las mismas.
  const aportaciones = await Promise.all([
    movil.client.contributions.list(casa.houseId),
    deBea.client.contributions.list(casa.houseId),
    deCarlos.client.contributions.list(casa.houseId),
  ]);
  assertEquals(JSON.stringify(aportaciones[0]), JSON.stringify(aportaciones[1]));
  assertEquals(JSON.stringify(aportaciones[0]), JSON.stringify(aportaciones[2]));

  // Y los pagos: los mismos.
  const pagos = await Promise.all([
    movil.client.payments.list(casa.houseId),
    deBea.client.payments.list(casa.houseId),
    deCarlos.client.payments.list(casa.houseId),
  ]);
  assertEquals(JSON.stringify(pagos[0]), JSON.stringify(pagos[1]));
  assertEquals(JSON.stringify(pagos[0]), JSON.stringify(pagos[2]));

  // Y no es que todos estén vacíos: hay siete cargos más el de la compra, dos
  // aportaciones y tres pagos.
  assertEquals(cargos[0].length, 8);
  assertEquals(aportaciones[0].length, 2);
  assertEquals(pagos[0].length, 3);
});

Deno.test("el escenario local da los mismos numeros que el servidor", async () => {
  const escena = await montaElEscenario();
  const { ana, bea, carlos, movil, casa } = escena;

  // Las cifras de local (las del escenario, en el dispositivo de Ana).
  const saldoAna = await movil.client.balances.person(casa.houseId, ana.personId);
  const saldoBea = await movil.client.balances.person(casa.houseId, bea.personId);
  const saldoCarlos = await movil.client.balances.person(casa.houseId, carlos.personId);
  const saldo = await movil.client.balances.house(casa.houseId);
  const estado = await movil.client.balances.expensesStatus(casa.houseId);
  const grupo = estado.find((cada) => cada.name === "Comida de gatos");
  assertExists(grupo);
  const enero = await movil.client.balances.month(casa.houseId, ENERO);
  const marzo = await movil.client.balances.month(casa.houseId, MARZO);

  // La tabla: lo que da el servidor (`../Server/tests/escenario_test.ts` y
  // `tasks/N8.4-el-escenario-de-aceptacion.md`) y lo que da local, lado a lado.
  // Si una fila no coincide, el fallo está en el núcleo.
  const filas: { que: string; servidor: number; local: number }[] = [
    // Las seis cifras de cada persona.
    { que: "Ana chargedCents", servidor: 22599, local: saldoAna.chargedCents },
    { que: "Ana contributedCents", servidor: 10000, local: saldoAna.contributedCents },
    {
      que: "Ana paidOutOfPocketCents",
      servidor: 2000,
      local: saldoAna.paidOutOfPocketCents,
    },
    { que: "Ana refundedCents", servidor: 0, local: saldoAna.refundedCents },
    { que: "Ana pendingCents", servidor: 0, local: saldoAna.pendingCents },
    { que: "Ana balanceCents", servidor: 10599, local: saldoAna.balanceCents },
    { que: "Bea chargedCents", servidor: 21000, local: saldoBea.chargedCents },
    { que: "Bea contributedCents", servidor: 0, local: saldoBea.contributedCents },
    {
      que: "Bea paidOutOfPocketCents",
      servidor: 3000,
      local: saldoBea.paidOutOfPocketCents,
    },
    { que: "Bea refundedCents", servidor: 0, local: saldoBea.refundedCents },
    { que: "Bea pendingCents", servidor: 0, local: saldoBea.pendingCents },
    { que: "Bea balanceCents", servidor: 18000, local: saldoBea.balanceCents },
    { que: "Carlos chargedCents", servidor: 24201, local: saldoCarlos.chargedCents },
    { que: "Carlos contributedCents", servidor: 10000, local: saldoCarlos.contributedCents },
    {
      que: "Carlos paidOutOfPocketCents",
      servidor: 2800,
      local: saldoCarlos.paidOutOfPocketCents,
    },
    { que: "Carlos refundedCents", servidor: 0, local: saldoCarlos.refundedCents },
    { que: "Carlos pendingCents", servidor: 0, local: saldoCarlos.pendingCents },
    { que: "Carlos balanceCents", servidor: 11401, local: saldoCarlos.balanceCents },
    // La caja del bote.
    { que: "potCents", servidor: -40000, local: saldo.potCents },
    { que: "potReservedCents", servidor: 0, local: saldo.potReservedCents },
    { que: "potFreeCents", servidor: -40000, local: saldo.potFreeCents },
    // El estado del gasto de los gatos.
    { que: "gatos plannedCents", servidor: 4500, local: grupo.plannedCents },
    { que: "gatos paidCents", servidor: 4800, local: grupo.paidCents },
    { que: "gatos pendingChargesCents", servidor: 0, local: grupo.pendingChargesCents },
    // El resumen de enero.
    { que: "enero chargedCents", servidor: 65600, local: enero.chargedCents },
    { que: "enero contributedCents", servidor: 0, local: enero.contributedCents },
    { que: "enero paidCents", servidor: 60000, local: enero.paidCents },
    { que: "enero unpaidChargesCents", servidor: 4000, local: enero.unpaidChargesCents },
    // Y el de marzo (lo aportado va aparte: mira el comentario de abajo).
    { que: "marzo chargedCents", servidor: 8600, local: marzo.chargedCents },
    { que: "marzo paidCents", servidor: 7800, local: marzo.paidCents },
    { que: "marzo unpaidChargesCents", servidor: 4000, local: marzo.unpaidChargesCents },
  ];
  for (const fila of filas) {
    assertEquals(fila.local, fila.servidor, `la fila «${fila.que}»`);
  }

  // Y la séptima cifra de cada persona: sigue en la casa.
  assertEquals(saldoAna.isMember, true);
  assertEquals(saldoBea.isMember, true);
  assertEquals(saldoCarlos.isMember, true);

  // Lo único que **no** coincide es lo aportado en marzo: en el servidor las
  // aportaciones se crean el día que se corre el test (que no es marzo) y su
  // resumen de marzo dice 0; en local se crean en marzo (el reloj del test
  // está en marzo) y dicen 20000. La regla es la misma en los dos: el mes que
  // cuenta es el de creación (por eso el resumen de enero dice 0 en los dos).
  assertEquals(marzo.contributedCents, 20000);
  assertEquals(enero.contributedCents, 0);

  // Y lo que en los dos es igual: las devoluciones (no hay ninguna) y el estado
  // de los tres cargos de los gatos (los tres confirmados).
  assertEquals(marzo.refundsDue, []);
  assertEquals(enero.refundsDue, []);
  assertEquals(grupo.charges.length, 3);
  assertEquals(grupo.charges.map((cada) => cada.paymentStatus), [
    "confirmed",
    "confirmed",
    "confirmed",
  ]);
});

/**
 * Monta el escenario del dinero, paso a paso (los diez pasos del servidor), con
 * tres dispositivos: el móvil de Ana, el de Bea y el de Carlos.
 *
 * Los pasos 1 a 8 (la casa, el reparto, los gastos, los cargos, las
 * aportaciones y los pagos) se montan aquí; los pasos 9 y 10 (lo pagado no se
 * deshace y los permisos) se comprueban en el test, que es quien los cuenta.
 */
async function montaElEscenario(): Promise<Escena> {
  const ana = createPerson();
  const bea = createPerson();
  const carlos = createPerson();

  const movil = dispositivo(ana);
  const deBea = dispositivo(bea);
  const deCarlos = dispositivo(carlos);

  // Paso 1: la casa y su gente. Ana la crea (es su admin y su tesorera) y
  // mete a Bea (editor) y a Carlos (member).
  const casa = await creaCasa(ana, [
    { persona: bea, rol: "editor" },
    { persona: carlos, rol: "member" },
  ], movil.store);

  // Ana y Bea son tesoreras: en la casa hay dos, y por eso lo de cada una lo
  // decide la otra (regla 13).
  const beaTesorera = await movil.client.members.update(casa.houseId, bea.personId, {
    isTreasurer: true,
  });
  assertEquals(beaTesorera.isTreasurer, true);
  await pasaElLibro(movil.store, deBea.store, casa.libro);
  await pasaElLibro(movil.store, deCarlos.store, casa.libro);

  // Paso 2: el reparto de la casa: los fijos a partes iguales y los variables
  // por ingresos. La opción de «cada uno ve solo lo suyo» se apaga a propósito
  // (este escenario mira el dinero de todos, no el filtro).
  const reparto = await movil.client.houses.update(casa.houseId, {
    fixedSplit: "shares",
    variableSplit: "income",
    ownOnly: false,
  });
  assertEquals(reparto.fixedSplit, "shares");
  assertEquals(reparto.variableSplit, "income");
  await pasaElLibro(movil.store, deBea.store, casa.libro);
  await pasaElLibro(movil.store, deCarlos.store, casa.libro);

  // Paso 3: los tres gastos, los crea Bea (que es editor).
  const ibi = await deBea.client.expenses.create(casa.houseId, {
    category: "fixed",
    name: "IBI",
    amountCents: 60000,
    frequency: "yearly",
    startPeriod: ENERO,
  });
  const internet = await deBea.client.expenses.create(casa.houseId, {
    category: "variable",
    name: "Internet",
    amountCents: 4000,
    frequency: "monthly",
    startPeriod: ENERO,
  });
  // El gasto asignado lleva su reparto en el mismo create: Ana pesa 1 y
  // Carlos pesa 2 (Bea no paga el gasto de los gatos).
  const gatos = await deBea.client.expenses.create(casa.houseId, {
    category: "assigned",
    name: "Comida de gatos",
    amountCents: 1500,
    frequency: "monthly",
    startPeriod: ENERO,
    allocations: [
      { userId: ana.personId, weight: 1 },
      { userId: carlos.personId, weight: 2 },
    ],
  });
  assertEquals(gatos.allocations.length, 2);
  await pasaElLibro(deBea.store, movil.store, casa.libro);
  await pasaElLibro(deBea.store, deCarlos.store, casa.libro);

  // Paso 4: los siete cargos. En local **se calculan** al plegar (nadie los
  // genera): el IBI de enero y los tres meses de Internet y de gatos.
  const cargos = await deBea.client.charges.list(casa.houseId);
  assertEquals(cargos.length, 7);

  // El reparto de enero: el IBI a partes iguales, el Internet por ingresos (que
  // en local cae a partes iguales, porque no hay ingresos) y los gatos con sus
  // pesos (Bea no paga el gasto de los gatos).
  const enero = cargos.filter((cargo) => cargo.period === ENERO);
  assertEquals(enero.length, 3);

  const cargoIbi = enero.find((cargo) => cargo.name === "IBI");
  assertExists(cargoIbi);
  assertEquals(cargoIbi.amountCents, 60000);
  assertEquals(parteDe(cargoIbi, ana), 20000);
  assertEquals(parteDe(cargoIbi, bea), 20000);
  assertEquals(parteDe(cargoIbi, carlos), 20000);

  const cargoInternet = enero.find((cargo) => cargo.name === "Internet");
  assertExists(cargoInternet);
  assertEquals(cargoInternet.amountCents, 4000);
  // El reparto por ingresos **cae a partes iguales** en local (no hay ingresos
  // de los miembros): 1334 / 1333 / 1333. El céntimo sobrante va a la primera
  // de la lista y las partes se ordenan por `personId` (un id inventado), así
  // que **no** se puede fijar cuál se lo lleva: se comprueba la suma.
  const partesInternet = cargoInternet.shares.map((parte) => parte.amountCents).sort((a, b) =>
    a - b
  );
  assertEquals(partesInternet, [1333, 1333, 1334]);
  assertEquals(
    partesInternet.reduce((total, parte) => total + parte, 0),
    4000,
  );

  const cargoGatos = enero.find((cargo) => cargo.name === "Comida de gatos");
  assertExists(cargoGatos);
  assertEquals(cargoGatos.amountCents, 1500);
  assertEquals(parteDe(cargoGatos, ana), 500);
  assertEquals(parteDe(cargoGatos, carlos), 1000);
  // Bea no paga el gasto de los gatos: no tiene parte en el cargo.
  assertEquals(parteDe(cargoGatos, bea), 0);

  // Paso 5: las dos aportaciones de 100 €. La de Carlos la confirma Ana y la
  // de Ana la confirma Bea (Ana no puede confirmar la suya: hay otra tesorera
  // en la casa, regla 13).
  await pasaElLibro(deBea.store, deCarlos.store, casa.libro);
  const aportacionCarlos = await deCarlos.client.contributions.create(casa.houseId, {
    amountCents: 10000,
  });
  assertEquals(aportacionCarlos.status, "pending");
  await pasaElLibro(deCarlos.store, movil.store, casa.libro);
  const confirmadaCarlos = await movil.client.contributions.confirm(
    casa.houseId,
    aportacionCarlos.id,
  );
  assertEquals(confirmadaCarlos.status, "confirmed");
  await pasaElLibro(movil.store, deBea.store, casa.libro);
  await pasaElLibro(movil.store, deCarlos.store, casa.libro);

  const aportacionAna = await movil.client.contributions.create(casa.houseId, {
    amountCents: 10000,
  });
  assertEquals(aportacionAna.status, "pending");
  // Ana no puede confirmar lo suyo: hay otra tesorera en la casa.
  const noPuede = await assertRejects(
    () => movil.client.contributions.confirm(casa.houseId, aportacionAna.id),
    ApiError,
  );
  assertEquals(noPuede.status, 403);
  assertEquals(noPuede.code, "own_needs_other_treasurer");
  await pasaElLibro(movil.store, deBea.store, casa.libro);
  const confirmadaAna = await deBea.client.contributions.confirm(casa.houseId, aportacionAna.id);
  assertEquals(confirmadaAna.status, "confirmed");
  await pasaElLibro(deBea.store, movil.store, casa.libro);
  await pasaElLibro(deBea.store, deCarlos.store, casa.libro);

  // Paso 6: Ana paga el IBI desde el bote. Lo registra una tesorera y solo paga
  // el bote: el pago nace confirmado.
  const pagoIbi = await movil.client.payments.create(casa.houseId, {
    chargeIds: [`${ibi.id}:${ENERO}`],
    payers: [{ userId: null, amountCents: 60000 }],
    paidAt: "2026-01-20",
  });
  assertEquals(pagoIbi.status, "confirmed");
  assertEquals(pagoIbi.amountCents, 60000);
  assertEquals(pagoIbi.plannedCents, 60000);
  assertEquals(pagoIbi.differenceCents, 0);
  await pasaElLibro(movil.store, deBea.store, casa.libro);
  await pasaElLibro(movil.store, deCarlos.store, casa.libro);

  // Paso 7: en marzo Ana y Carlos compran el saco (48 €) y el pago cubre los
  // tres cargos de los gatos. Nace pendiente: lo decide un tesorero.
  const cargosGatos = await movil.client.charges.list(casa.houseId, { expenseId: gatos.id });
  assertEquals(cargosGatos.length, 3);
  const pagoSaco = await movil.client.payments.create(casa.houseId, {
    chargeIds: cargosGatos.map((cargo) => cargo.id),
    payers: [
      { userId: ana.personId, amountCents: 2000 },
      { userId: carlos.personId, amountCents: 2800 },
    ],
    paidAt: "2026-03-10",
  });
  assertEquals(pagoSaco.status, "pending");
  // Lo previsto eran 45 € y lo pagado 48 €: se ve la diferencia.
  assertEquals(pagoSaco.plannedCents, 4500);
  assertEquals(pagoSaco.amountCents, 4800);
  assertEquals(pagoSaco.differenceCents, 300);
  // Ana es pagadora: no puede confirmarlo. Lo confirma Bea, que no lo es.
  const noPuedeElSaco = await assertRejects(
    () => movil.client.payments.confirm(casa.houseId, pagoSaco.id),
    ApiError,
  );
  assertEquals(noPuedeElSaco.status, 403);
  assertEquals(noPuedeElSaco.code, "own_needs_other_treasurer");
  await pasaElLibro(movil.store, deBea.store, casa.libro);
  const confirmadoSaco = await deBea.client.payments.confirm(casa.houseId, pagoSaco.id);
  assertEquals(confirmadoSaco.status, "confirmed");
  await pasaElLibro(deBea.store, movil.store, casa.libro);
  await pasaElLibro(deBea.store, deCarlos.store, casa.libro);

  // Paso 8: Bea compra limpieza por 30 €, a partes iguales. El periodo se pone
  // explícito: si no, el cargo caería en el mes en curso.
  const compra = await deBea.client.purchases.create(casa.houseId, {
    name: "Productos de limpieza",
    category: "assigned",
    amountCents: 3000,
    period: MARZO,
    allocations: [
      { userId: ana.personId, weight: 1 },
      { userId: bea.personId, weight: 1 },
      { userId: carlos.personId, weight: 1 },
    ],
    paidAt: "2026-03-15",
  });
  assertEquals(compra.charge.period, MARZO);
  assertEquals(compra.charge.category, "assigned");
  assertEquals(parteDe(compra.charge, ana), 1000);
  assertEquals(parteDe(compra.charge, bea), 1000);
  assertEquals(parteDe(compra.charge, carlos), 1000);
  // Bea es la pagadora: el pago nace pendiente y ella no lo puede confirmar.
  assertEquals(compra.payment.status, "pending");
  const noPuedeLaLimpieza = await assertRejects(
    () => deBea.client.payments.confirm(casa.houseId, compra.payment.id),
    ApiError,
  );
  assertEquals(noPuedeLaLimpieza.status, 403);
  assertEquals(noPuedeLaLimpieza.code, "own_needs_other_treasurer");
  // Lo confirma Ana, la otra tesorera.
  await pasaElLibro(deBea.store, movil.store, casa.libro);
  const confirmadaLimpieza = await movil.client.payments.confirm(casa.houseId, compra.payment.id);
  assertEquals(confirmadaLimpieza.status, "confirmed");
  await pasaElLibro(movil.store, deBea.store, casa.libro);
  await pasaElLibro(movil.store, deCarlos.store, casa.libro);

  return {
    ana,
    bea,
    carlos,
    movil,
    deBea,
    deCarlos,
    casa,
    ibi,
    internet,
    gatos,
    aportacionCarlos,
    aportacionAna,
    pagoIbi,
    pagoSaco,
    pagoLimpieza: compra.payment,
  };
}

/**
 * Un dispositivo: su almacén (propio) y su cliente local.
 *
 * El cliente recibe la persona: el dispositivo ya tiene la cuenta y aquí no
 * hace falta el archivo de recuperación.
 */
function dispositivo(persona: Person): Dispositivo {
  const store = createMemoryStore();
  return {
    store,
    client: createLocalClient({ store, person: persona, now: () => AHORA }),
    persona,
  };
}

/**
 * Crea la casa en el dispositivo de Ana y mete a los miembros.
 *
 * La casa empieza en la **época 1**: la clave se sella para cada miembro que
 * la necesita (así es como la recibe cada uno) y el libro lo dice con su
 * `key_rotated`.
 */
async function creaCasa(
  ana: Person,
  miembros: Miembro[],
  store: MemoryStore,
): Promise<Casa> {
  const houseId = crypto.randomUUID();
  const libro = houseBookName(houseId);
  const clave = newHouseKey();

  const book = new Book(libro, ana.personId, "d1", ana.signingPublicKey, ana.signingKey);
  book.append("house_created", {
    name: "Piso Gràcia",
    // Las claves públicas de quien crea la casa: sin ellas los demás
    // dispositivos no pueden comprobar su firma y no verían la casa.
    signingPublicKey: ana.signingPublicKey,
    encryptionPublicKey: ana.encryptionPublicKey,
  }, AHORA);
  for (const miembro of miembros) {
    book.append("member_added", {
      personId: miembro.persona.personId,
      role: miembro.rol,
      name: null,
      signingPublicKey: miembro.persona.signingPublicKey,
      encryptionPublicKey: miembro.persona.encryptionPublicKey,
    }, AHORA);
  }

  // La clave de la casa es la de la época 1: el libro lo dice, y la lleva
  // sellada para quien la necesita.
  const estado = foldHouse(book);
  const sellados = sellaLaClave(clave, estado, [ana, ...miembros.map((m) => m.persona)]);
  book.append("key_rotated", { epoch: 1, sealed: sellados }, AHORA);

  await store.saveEvents(libro, book.all());
  await store.saveBookKey(libro, 1, enBase64Url(clave));
  return { houseId, libro };
}

/**
 * La clave de la casa sellada para cada persona que la necesita.
 *
 * La caja va en el evento `key_rotated`: es lo que permite mandar la clave
 * nueva a quien se queda (y solo a él).
 */
function sellaLaClave(
  clave: Uint8Array,
  estado: HouseState,
  personas: Person[],
): Record<string, SealedBox> {
  const sellados: Record<string, SealedBox> = {};
  for (const persona of personas) {
    const miembro = estado.members[persona.personId];
    if (miembro === undefined) continue;
    // Sin clave pública de cifrar no hay a quién sellarle la caja: quien
    // creó la clave ya la tiene y no la necesita.
    if (miembro.encryptionPublicKey === null) continue;
    sellados[persona.personId] = sealHouseKeyFor(clave, miembro);
  }
  return sellados;
}

/** Pasa el libro de la casa de un dispositivo a otro (lo que hace el buzón). */
async function pasaElLibro(desde: MemoryStore, hacia: MemoryStore, libro: string): Promise<void> {
  await hacia.saveEvents(libro, await desde.loadEvents(libro));
}

/**
 * Junta **todos** los eventos de los dispositivos en el libro de cada uno.
 *
 * Es lo que pasa cuando todos han recibido lo de todos: cada dispositivo tiene
 * el libro completo (y el plegado los ordena igual a los tres).
 */
async function juntaLosLibros(dispositivos: Dispositivo[], libro: string): Promise<void> {
  const todos = new Map<string, Event>();
  for (const dispositivo of dispositivos) {
    for (const evento of await dispositivo.store.loadEvents(libro)) {
      todos.set(evento.id, evento);
    }
  }
  const eventos = [...todos.values()];
  for (const dispositivo of dispositivos) {
    await dispositivo.store.saveEvents(libro, eventos);
  }
}

/** Lo que le toca a una persona en un cargo (0 si no tiene parte en él). */
function parteDe(
  cargo: { shares: { userId: string; amountCents: number }[] },
  persona: Person,
): number {
  return cargo.shares.find((parte) => parte.userId === persona.personId)?.amountCents ?? 0;
}

/**
 * Las seis cifras del saldo de una persona, en el orden del brief: lo
 * cargado, lo aportado, lo pagado de su bolsillo, lo devuelto, lo pendiente y
 * el saldo.
 */
function compruebaLasSeisCifras(
  saldo: {
    chargedCents: number;
    contributedCents: number;
    paidOutOfPocketCents: number;
    refundedCents: number;
    pendingCents: number;
    balanceCents: number;
  },
  esperado: [number, number, number, number, number, number],
  quien: string,
): void {
  assertEquals(
    [
      saldo.chargedCents,
      saldo.contributedCents,
      saldo.paidOutOfPocketCents,
      saldo.refundedCents,
      saldo.pendingCents,
      saldo.balanceCents,
    ],
    esperado,
    `las seis cifras de ${quien}`,
  );
}

/** Los bytes en base64url (como los guarda el almacén). */
function enBase64Url(bytes: Uint8Array): string {
  let binario = "";
  for (const byte of bytes) binario += String.fromCharCode(byte);
  return btoa(binario).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

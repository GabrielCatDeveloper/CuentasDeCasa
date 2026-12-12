// Las devoluciones de la casa: el bote le devuelve el dinero a alguien porque
// ha puesto de más, y a quién hay que devolverle dinero al acabar el mes.
// Estos tests son **sin servidor** y **sin red**: solo el libro en memoria.
import { assertEquals, assertExists } from "@std/assert";
import {
  Book,
  createPerson,
  emptyReserveState,
  foldBalances,
  foldCharges,
  foldContributions,
  foldExpenses,
  foldHouse,
  foldPayments,
  foldRefunds,
  houseBalance,
  monthSummary,
  refundOut,
  refundsDueOf,
  signEvent,
  surplusOf,
} from "../mod.ts";
import type {
  BalanceState,
  ChargeState,
  ContributionState,
  Event,
  HouseState,
  PaymentState,
  Person,
  RefundState,
} from "../mod.ts";

/** El nombre del libro de la casa de estos tests. */
const LIBRO = "house:h1";

/**
 * El `now` de estos tests: el 15 de marzo de 2026.
 *
 * Es un número fijo: el módulo **no** mira el reloj.
 */
const AHORA = new Date("2026-03-15T12:00:00Z").getTime();

/** Los instantes de la escena: todo pasa en marzo de 2026. */
const MARZO_INICIO = new Date("2026-03-01T10:00:00Z").getTime();
const MARZO_GASTO = new Date("2026-03-02T10:00:00Z").getTime();
const MARZO_APORTACION = new Date("2026-03-05T10:00:00Z").getTime();
const MARZO_PAGO = new Date("2026-03-10T10:00:00Z").getTime();
const MARZO_DEVOLUCION = new Date("2026-03-15T10:00:00Z").getTime();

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
  return signEvent(
    {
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
    },
    persona.signingKey,
  );
}

/** El reloj lógico más alto del libro: el evento que entra va uno más. */
function relojDe(libro: Book): number {
  let mayor = 0;
  for (const evento of libro.all()) {
    if (evento.lamport > mayor) mayor = evento.lamport;
  }
  return mayor;
}

/** El `code` con el que se rechazó un suceso (o `undefined` si no se rechazó). */
function codeDe(libro: Book, evento: Event): string | undefined {
  return libro.rejected.find((rechazo) => rechazo.event.id === evento.id)?.code;
}

/** Lo que se puede cambiar de la escena (para probar los demás casos). */
interface Opciones {
  /**
   * Quién paga la luz de marzo: el bote (lo registra la tesorera y el pago
   * nace confirmado) o Carlos de su bolsillo (nace pendiente).
   */
  pago?: "bolte" | "bolsillo";
}

/** Lo que hay en la casa antes de plegarla: las personas y el libro. */
interface Base {
  ana: Person;
  bea: Person;
  carlos: Person;
  libro: Book;
  /** El `seq` de cada autor (para seguir con el orden de sus sucesos). */
  seqs: Record<string, number>;
}

/** La casa montada, con sus estados. */
interface Escena extends Base {
  casa: HouseState;
  cargos: ChargeState;
  aportaciones: ContributionState;
  pagos: PaymentState;
  devoluciones: RefundState;
  saldos: BalanceState;
}

/**
 * La casa de Ana (admin y tesorera), Bea (editor) y Carlos (member), con la luz
 * de marzo (9000 al mes, a partes iguales entre los tres) y las aportaciones
 * de Bea y de Carlos (5000 cada una, confirmadas).
 */
function montarEscena(opciones: Opciones = {}): Escena {
  const { pago = "bolsillo" } = opciones;
  const ana = createPerson();
  const bea = createPerson();
  const carlos = createPerson();
  const libro = new Book(LIBRO, ana.personId, "d1", ana.signingPublicKey, ana.signingKey, {
    [bea.personId]: bea.signingPublicKey,
    [carlos.personId]: carlos.signingPublicKey,
  });
  // El `seq` de cada autor: el libro no acepta un evento con un hueco.
  const seqs: Record<string, number> = {};
  const siguienteSeq = (persona: Person): number => {
    const actual = seqs[persona.personId] ?? 0;
    seqs[persona.personId] = actual + 1;
    return actual + 1;
  };

  // La casa y sus miembros (Ana es la admin y la tesorera: quien crea la casa
  // lo es). Bea y Carlos entran en **orden inverso** al de sus ids: así se
  // comprueba que la lista de las devoluciones sale ordenada por su id y no en
  // el orden en que se añadieron.
  libro.append("house_created", { name: "Casa" }, MARZO_INICIO);
  const miembros = [
    { personId: bea.personId, role: "editor" },
    { personId: carlos.personId, role: "member" },
  ].sort((a, b) => (a.personId < b.personId ? 1 : -1));
  for (const miembro of miembros) {
    libro.append("member_added", miembro, MARZO_INICIO);
  }
  // El nombre de cada persona lo firma ella misma (con un `member_profile`).
  // Van en **otro dispositivo** (`d2`): el `d1` es el de los sucesos que la
  // persona hace en la casa (y sus `seq` son los de ahí).
  libro.merge([
    eventoDe(bea, 1, 4, MARZO_INICIO, "member_profile", { name: "Bea" }, "d2"),
    eventoDe(carlos, 1, 4, MARZO_INICIO, "member_profile", { name: "Carlos" }, "d2"),
  ]);

  // La luz: 9000 al mes desde marzo, repartida a partes iguales entre los tres
  // (3000 cada uno).
  libro.append("expense_created", {
    expenseId: "luz",
    category: "fixed",
    name: "Luz",
    amountCents: 9000,
    frequency: "monthly",
    startPeriod: "2026-03",
  }, MARZO_GASTO);

  // Bea y Carlos ponen 5000 cada uno: su aportación nace pendiente (es lo
  // suyo) y la confirma Ana (la tesorera).
  libro.merge([
    eventoDe(bea, siguienteSeq(bea), relojDe(libro) + 1, MARZO_APORTACION, "contribution_created", {
      contributionId: "a1",
      userId: bea.personId,
      amountCents: 5000,
    }),
  ]);
  libro.append("contribution_confirmed", { contributionId: "a1" }, MARZO_APORTACION + 1_000);
  libro.merge([
    eventoDe(
      carlos,
      siguienteSeq(carlos),
      relojDe(libro) + 1,
      MARZO_APORTACION + 2_000,
      "contribution_created",
      {
        contributionId: "a2",
        userId: carlos.personId,
        amountCents: 5000,
      },
    ),
  ]);
  libro.append("contribution_confirmed", { contributionId: "a2" }, MARZO_APORTACION + 3_000);

  // El pago de la luz: o lo hace el bote (nace confirmado) o Carlos de su
  // bolsillo (nace pendiente: todavía no es dinero de la casa).
  if (pago === "bolte") {
    libro.append("payment_created", {
      paymentId: "p1",
      chargeIds: ["luz:2026-03"],
      payers: [{ userId: null, amountCents: 9000 }],
      paidAt: "2026-03-10",
    }, MARZO_PAGO);
  } else {
    libro.append("payment_created", {
      paymentId: "p1",
      chargeIds: ["luz:2026-03"],
      payers: [{ userId: carlos.personId, amountCents: 9000 }],
      paidAt: "2026-03-10",
    }, MARZO_PAGO);
  }

  return plegar({ ana, bea, carlos, libro, seqs });
}

/** Plega el libro de la casa y devuelve sus estados. */
function plegar(base: Base): Escena {
  const casa = foldHouse(base.libro);
  const catalogo = foldExpenses(base.libro, casa);
  const cargos = foldCharges(base.libro, casa, catalogo, AHORA, {});
  const aportaciones = foldContributions(base.libro, casa);
  const pagos = foldPayments(base.libro, casa, cargos);
  const devoluciones = foldRefunds(base.libro, casa, {});
  const saldos = foldBalances(casa, cargos, aportaciones, pagos, devoluciones);
  return { ...base, casa, cargos, aportaciones, pagos, devoluciones, saldos };
}

/** La línea de saldo de una persona (o un error si no está). */
function lineaDe(saldos: BalanceState, userId: string) {
  const linea = saldos.people.find((persona) => persona.userId === userId);
  assertExists(linea);
  return linea;
}

Deno.test("una devolucion sale del bote y se ve en el saldo de quien la recibe", () => {
  const escena = montarEscena();

  // La caja del bote: lo que puso Bea (5000) y lo que puso Carlos (5000). El
  // pago de la luz lo hizo Carlos de su bolsillo y está pendiente: no es
  // dinero de la casa todavía.
  assertEquals(houseBalance(escena.saldos, emptyReserveState()).potCents, 10000);
  // La luz de marzo son 9000 entre los tres: 3000 cada uno. Y lo que puso cada
  // uno son 5000: así cada uno tiene 2000 a favor.
  assertEquals(lineaDe(escena.saldos, escena.bea.personId).balanceCents, -2000);
  assertEquals(lineaDe(escena.saldos, escena.carlos.personId).balanceCents, -2000);

  // Ana (la tesorera) le devuelve 1500 a Bea.
  const devolucion = escena.libro.append("refund_created", {
    refundId: "r1",
    userId: escena.bea.personId,
    amountCents: 1500,
    note: "se puso de más",
  }, MARZO_DEVOLUCION);

  const conDevolucion = plegar(escena);
  // La devolución cuenta: no se ha rechazado.
  assertEquals(codeDe(conDevolucion.libro, devolucion), undefined);

  // La caja del bote baja: el dinero sale del bote (10000 − 1500).
  assertEquals(houseBalance(conDevolucion.saldos, emptyReserveState()).potCents, 8500);
  // Y el saldo de Bea sube 1500: tenía 5000 de más y le devuelven 1500 (de
  // −2000 a −500).
  const bea = lineaDe(conDevolucion.saldos, escena.bea.personId);
  assertEquals(bea.balanceCents, -500);
  assertEquals(bea.refundedCents, 1500);
  // El de Carlos no se mueve.
  assertEquals(lineaDe(conDevolucion.saldos, escena.carlos.personId).refundedCents, 0);

  // La lista de devoluciones de la casa tiene una: la de Bea, de 1500.
  const devoluciones = Object.values(conDevolucion.devoluciones.refunds);
  assertEquals(devoluciones.length, 1);
  assertEquals(devoluciones[0].userId, escena.bea.personId);
  assertEquals(devoluciones[0].amountCents, 1500);
  assertEquals(devoluciones[0].createdById, escena.ana.personId);

  // Y la devolución, tal y como la ve quien pregunta.
  const vista = refundOut(devoluciones[0], conDevolucion.casa);
  assertEquals(vista.id, "r1");
  assertEquals(vista.userId, escena.bea.personId);
  // En local no hay nombre de usuario: la persona es su id.
  assertEquals(vista.username, "");
  assertEquals(vista.name, "Bea");
  assertEquals(vista.amountCents, 1500);
  assertEquals(vista.note, "se puso de más");
  assertEquals(vista.createdById, escena.ana.personId);

  // Y el plegado **no muta** los estados que recibe.
  const antes = JSON.stringify([conDevolucion.casa, conDevolucion.saldos]);
  plegar(conDevolucion);
  assertEquals(JSON.stringify([conDevolucion.casa, conDevolucion.saldos]), antes);
});

Deno.test("no se puede devolver mas de lo que tiene a favor", () => {
  const escena = montarEscena();

  // Ana le devuelve 2500 a Carlos, que solo tiene 2000 a favor (5000 − 3000).
  const demasiado = escena.libro.append("refund_created", {
    refundId: "r1",
    userId: escena.carlos.personId,
    amountCents: 2500,
    note: null,
  }, MARZO_DEVOLUCION);

  const conDemasiado = plegar(escena);
  // La devolución no cuenta: es un rechazo.
  assertEquals(codeDe(conDemasiado.libro, demasiado), "refund_too_big");
  // La caja del bote sigue igual y Carlos no ha recibido nada.
  assertEquals(houseBalance(conDemasiado.saldos, emptyReserveState()).potCents, 10000);
  assertEquals(lineaDe(conDemasiado.saldos, escena.carlos.personId).refundedCents, 0);
  assertEquals(Object.values(conDemasiado.devoluciones.refunds).length, 0);

  // Y ahora Ana le devuelve 2000 a Carlos: justo lo que tiene a favor.
  const justo = escena.libro.append("refund_created", {
    refundId: "r2",
    userId: escena.carlos.personId,
    amountCents: 2000,
    note: null,
  }, MARZO_DEVOLUCION + 1_000);

  const conJusto = plegar(conDemasiado);
  // Esta sí cuenta.
  assertEquals(codeDe(conJusto.libro, justo), undefined);
  // La caja del bote baja (10000 − 2000) y Carlos ya no tiene nada a favor.
  assertEquals(houseBalance(conJusto.saldos, emptyReserveState()).potCents, 8000);
  assertEquals(lineaDe(conJusto.saldos, escena.carlos.personId).refundedCents, 2000);
  assertEquals(lineaDe(conJusto.saldos, escena.carlos.personId).balanceCents, 0);
  assertEquals(Object.values(conJusto.devoluciones.refunds).length, 1);

  // Ana le devuelve 100 a Dani, que no está en la casa: no cuenta.
  const fuera = escena.libro.append("refund_created", {
    refundId: "r3",
    userId: "quien-no-existe",
    amountCents: 100,
    note: null,
  }, MARZO_DEVOLUCION + 2_000);

  const conFuera = plegar(conJusto);
  assertEquals(codeDe(conFuera.libro, fuera), "member_not_found");
  assertEquals(Object.values(conFuera.devoluciones.refunds).length, 1);

  // Y Carlos (que no es tesorero) le devuelve 100 a Bea: no cuenta.
  const sinPoder = eventoDe(
    escena.carlos,
    (escena.seqs[escena.carlos.personId] ?? 0) + 1,
    relojDe(escena.libro) + 1,
    MARZO_DEVOLUCION + 3_000,
    "refund_created",
    {
      refundId: "r4",
      userId: escena.bea.personId,
      amountCents: 100,
      note: null,
    },
  );
  escena.libro.merge([sinPoder]);

  const conSinPoder = plegar(conFuera);
  assertEquals(codeDe(conSinPoder.libro, sinPoder), "not_treasurer");
  assertEquals(Object.values(conSinPoder.devoluciones.refunds).length, 1);

  // Y Ana devuelve 0: un importe tiene que ser un entero mayor que cero.
  const cero = escena.libro.append("refund_created", {
    refundId: "r5",
    userId: escena.bea.personId,
    amountCents: 0,
    note: null,
  }, MARZO_DEVOLUCION + 4_000);

  const conCero = plegar(conSinPoder);
  assertEquals(codeDe(conCero.libro, cero), "validation");
  assertEquals(Object.values(conCero.devoluciones.refunds).length, 1);
});

Deno.test("a quien hay que devolverle al acabar el mes", () => {
  // La misma casa, con la luz de marzo pagada desde el bote (un pago
  // confirmado que lo cubre) y las aportaciones de Bea y de Carlos
  // confirmadas.
  const escena = montarEscena({ pago: "bolte" });

  // Bea pide que se lo devuelvan (su modo de excedente).
  const modoDeBea = eventoDe(
    escena.bea,
    (escena.seqs[escena.bea.personId] ?? 0) + 1,
    relojDe(escena.libro) + 1,
    MARZO_DEVOLUCION,
    "member_surplus_changed",
    { personId: escena.bea.personId, mode: "refund" },
  );
  escena.libro.merge([modoDeBea]);

  const conBea = plegar(escena);
  // Solo sale Bea: es la única que lo ha pedido y está a favor (5000 − 3000).
  assertEquals(refundsDueOf(conBea.casa, conBea.saldos, "2026-03"), [
    { userId: conBea.bea.personId, creditCents: 2000 },
  ]);
  // Y el resumen del mes dice lo mismo.
  const resumen = monthSummary(
    conBea.saldos,
    conBea.cargos,
    conBea.aportaciones,
    conBea.pagos,
    "2026-03",
    conBea.casa,
    conBea.devoluciones,
  );
  assertEquals(resumen.refundsDue, [{ userId: conBea.bea.personId, creditCents: 2000 }]);

  // Y ahora Carlos también lo pide: salen los dos, ordenados por su id (en
  // local la persona es su id).
  const modoDeCarlos = eventoDe(
    escena.carlos,
    (escena.seqs[escena.carlos.personId] ?? 0) + 1,
    relojDe(escena.libro) + 1,
    MARZO_DEVOLUCION + 1_000,
    "member_surplus_changed",
    { personId: escena.carlos.personId, mode: "refund" },
  );
  escena.libro.merge([modoDeCarlos]);

  const conLosDos = plegar(conBea);
  const esperados = [
    { userId: conLosDos.bea.personId, creditCents: 2000 },
    { userId: conLosDos.carlos.personId, creditCents: 2000 },
  ].sort((a, b) => (a.userId < b.userId ? -1 : a.userId > b.userId ? 1 : 0));
  assertEquals(refundsDueOf(conLosDos.casa, conLosDos.saldos, "2026-03"), esperados);

  // Y Ana, que lo pide también pero **tiene que pagar** (le tocaba 3000 y no
  // ha puesto nada), no sale.
  const modoDeAna = escena.libro.append("member_surplus_changed", {
    personId: escena.ana.personId,
    mode: "refund",
  }, MARZO_DEVOLUCION + 2_000);
  assertEquals(modoDeAna.kind, "member_surplus_changed");

  const conAna = plegar(conLosDos);
  // Ana ya lo pide (su modo es "refund"), pero no está a favor: no sale.
  assertEquals(surplusOf(conAna.casa, conAna.ana.personId), "refund");
  assertEquals(refundsDueOf(conAna.casa, conAna.saldos, "2026-03"), esperados);
});

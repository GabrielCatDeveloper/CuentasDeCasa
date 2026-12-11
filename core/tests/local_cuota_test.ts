// La cuota del mes (lo que le toca poner a cada persona) y el modo de excedente
// de cada una (qué quiere hacer con lo que le sobra).
// Estos tests son **sin servidor** y **sin red**: solo el libro en memoria.
import { assertEquals, assertExists } from "@std/assert";
import {
  Book,
  createPerson,
  emptyRefundState,
  foldBalances,
  foldCharges,
  foldContributions,
  foldExpenses,
  foldHouse,
  foldPayments,
  houseQuota,
  NOOP,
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
  Quota,
  QuotaPersonLine,
} from "../mod.ts";

/** El nombre del libro de la casa de estos tests. */
const LIBRO = "house:h1";

/**
 * El `now` de estos tests: el 15 de marzo de 2026.
 *
 * Es un número fijo: el módulo **no** mira el reloj.
 */
const AHORA = new Date("2026-03-15T12:00:00Z").getTime();

/**
 * Los instantes de las aportaciones y de los pagos.
 *
 * Las aportaciones de enero se crean en enero (el mes que manda en el crédito
 * es el de **creación**) y las de marzo, en marzo.
 */
const ENERO = new Date("2026-01-10T12:00:00Z").getTime();
const MARZO = new Date("2026-03-10T12:00:00Z").getTime();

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

/** La casa montada, con sus estados. */
interface Escena {
  ana: Person;
  bea: Person;
  carlos: Person;
  libro: Book;
  casa: HouseState;
  cargos: ChargeState;
  aportaciones: ContributionState;
  pagos: PaymentState;
  saldos: BalanceState;
}

/** Lo que se puede cambiar de la escena (para probar los demás casos). */
interface Opciones {
  /** Lo que aporta Carlos en marzo (`0` = nada). */
  aportacionDeCarlos?: number;
  /** Si la aportación de Carlos se confirma. */
  confirmarAportacion?: boolean;
  /** Si el cargo de marzo se paga desde el bote. */
  pagarElCargo?: boolean;
  /** Si el cargo de marzo se salta. */
  saltarElCargo?: boolean;
  /** El mes al que se aplaza el cargo de marzo (si no, no se aplaza). */
  aplazarElCargo?: string;
  /** Si Carlos paga el cargo de su bolsillo y el pago se queda pendiente. */
  pagoDeBolsilloPendiente?: boolean;
}

/**
 * La casa de Ana (admin y tesorera), Bea (editor) y Carlos (member), con la luz
 * de marzo (9000 al mes, a partes iguales entre los tres).
 */
function montarEscena(opciones: Opciones = {}): Escena {
  const {
    aportacionDeCarlos = 0,
    confirmarAportacion = true,
    pagarElCargo = false,
    saltarElCargo = false,
    aplazarElCargo,
    pagoDeBolsilloPendiente = false,
  } = opciones;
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

  // La casa y sus miembros.
  libro.append("house_created", { name: "Casa" }, 500);
  libro.append("member_added", { personId: bea.personId, role: "editor" }, 600);
  libro.append("member_added", { personId: carlos.personId, role: "member" }, 700);
  // El nombre de cada persona lo firma ella misma (con un `member_profile`).
  // Van en **otro dispositivo** (`d2`): el `d1` es el de los sucesos que la
  // persona hace en la casa (y sus `seq` son los de ahí).
  libro.merge([
    eventoDe(bea, 1, 4, 601, "member_profile", { name: "Bea" }, "d2"),
    eventoDe(carlos, 1, 4, 701, "member_profile", { name: "Carlos" }, "d2"),
  ]);

  // La luz: 9000 al mes desde marzo, repartida a partes iguales entre los tres.
  libro.append("expense_created", {
    expenseId: "luz",
    category: "fixed",
    name: "Luz",
    amountCents: 9000,
    frequency: "monthly",
    startPeriod: "2026-03",
  }, 800);

  // Carlos aporta: nace pendiente (es lo suyo) y lo confirma Ana (la tesorera).
  if (aportacionDeCarlos > 0) {
    libro.merge([
      eventoDe(carlos, siguienteSeq(carlos), relojDe(libro) + 1, MARZO, "contribution_created", {
        contributionId: "a1",
        userId: carlos.personId,
        amountCents: aportacionDeCarlos,
      }),
    ]);
    if (confirmarAportacion) {
      libro.append("contribution_confirmed", { contributionId: "a1" }, MARZO + 1_000);
    }
  }

  // El cargo de marzo se paga desde el bote (el tesorero que lo registra lo da
  // por bueno: el pago nace confirmado) o se salta.
  if (pagarElCargo) {
    libro.append("payment_created", {
      paymentId: "p1",
      chargeIds: ["luz:2026-03"],
      payers: [{ userId: null, amountCents: 9000 }],
      paidAt: "2026-03-10",
    }, MARZO + 2_000);
  }
  if (saltarElCargo) {
    libro.append("charge_skipped", { chargeId: "luz:2026-03", scope: "this_month" }, MARZO + 3_000);
  }

  // Y el cargo de marzo se aplaza a otro mes: a partir de ahí cuenta en el
  // mes al que se aplazó, no en el suyo.
  if (aplazarElCargo !== undefined) {
    libro.append("charge_postponed", {
      chargeId: "luz:2026-03",
      toPeriod: aplazarElCargo,
    }, MARZO + 4_000);
  }

  // Y Carlos paga la luz de su bolsillo: el pago nace **pendiente** (lo tiene
  // que confirmar el tesorero), así que todavía no es dinero de la casa.
  if (pagoDeBolsilloPendiente) {
    libro.append("payment_created", {
      paymentId: "p2",
      chargeIds: ["luz:2026-03"],
      payers: [{ userId: carlos.personId, amountCents: 9000 }],
      paidAt: "2026-03-12",
    }, MARZO + 5_000);
  }

  return plegar(ana, bea, carlos, libro);
}

/** Plega el libro de la casa y devuelve sus estados. */
function plegar(ana: Person, bea: Person, carlos: Person, libro: Book): Escena {
  const casa = foldHouse(libro);
  const catalogo = foldExpenses(libro, casa);
  const cargos = foldCharges(libro, casa, catalogo, AHORA, {});
  const aportaciones = foldContributions(libro, casa);
  const pagos = foldPayments(libro, casa, cargos);
  const saldos = foldBalances(casa, cargos, aportaciones, pagos, emptyRefundState());
  return { ana, bea, carlos, libro, casa, cargos, aportaciones, pagos, saldos };
}

/** La línea de la cuota de una persona (o un error si no está). */
function lineaDe(cuota: Quota, userId: string): QuotaPersonLine {
  const linea = cuota.people.find((persona) => persona.userId === userId);
  assertExists(linea);
  return linea;
}

Deno.test("la cuota dice lo que le toca poner a cada persona", () => {
  const escena = montarEscena();
  const cuota = houseQuota(escena.casa, escena.cargos, escena.saldos, "2026-03", AHORA);

  // El mes que se pide es el que sale.
  assertEquals(cuota.period, "2026-03");
  // Una línea por persona de la casa, ordenadas por su id (en local no hay
  // nombre de usuario: la persona es su id).
  assertEquals(cuota.people.length, 3);
  assertEquals(
    cuota.people.map((persona) => persona.userId),
    [escena.ana.personId, escena.bea.personId, escena.carlos.personId].sort(),
  );
  // Y en local no hay nombre de usuario.
  assertEquals(cuota.people.map((persona) => persona.username), ["", "", ""]);

  // La luz de marzo son 9000 entre los tres: 3000 cada uno. Todavía no se ha
  // pagado nada, así que lo que le toca poner a cada uno son los 3000.
  for (const persona of cuota.people) {
    assertEquals(persona.plannedCents, 3000);
    assertEquals(persona.paidCents, 0);
    assertEquals(persona.creditCents, 0);
    assertEquals(persona.dueCents, 3000);
  }
  // Los nombres: el de Ana sale vacío (quien crea la casa no trae su nombre en
  // el libro), y los de Bea y Carlos, los suyos.
  assertEquals(lineaDe(cuota, escena.ana.personId).name, "");
  assertEquals(lineaDe(cuota, escena.bea.personId).name, "Bea");
  assertEquals(lineaDe(cuota, escena.carlos.personId).name, "Carlos");

  // Y si Carlos pone 3000 (una aportación **confirmada** de marzo): lo que le
  // falta a Carlos baja a 0, y Ana y Bea siguen debiendo lo mismo.
  const conAportacion = montarEscena({ aportacionDeCarlos: 3000 });
  const cuotaConAportacion = houseQuota(
    conAportacion.casa,
    conAportacion.cargos,
    conAportacion.saldos,
    "2026-03",
    AHORA,
  );
  const carlos = lineaDe(cuotaConAportacion, conAportacion.carlos.personId);
  assertEquals(carlos.plannedCents, 3000);
  assertEquals(carlos.paidCents, 0);
  assertEquals(carlos.creditCents, 0);
  assertEquals(carlos.dueCents, 0);
  assertEquals(lineaDe(cuotaConAportacion, conAportacion.ana.personId).dueCents, 3000);
  assertEquals(lineaDe(cuotaConAportacion, conAportacion.bea.personId).dueCents, 3000);

  // Y si la aportación está **pendiente** (sin confirmar): no cuenta: no es
  // dinero de la casa todavía.
  const pendiente = montarEscena({ aportacionDeCarlos: 2000, confirmarAportacion: false });
  const cuotaPendiente = houseQuota(
    pendiente.casa,
    pendiente.cargos,
    pendiente.saldos,
    "2026-03",
    AHORA,
  );
  assertEquals(lineaDe(cuotaPendiente, pendiente.carlos.personId).dueCents, 3000);

  // Y si el cargo de marzo se paga (un pago confirmado que lo cubre): lo que
  // era previsto pasa a lo pagado (un cargo pagado ya no es previsto) y lo que
  // le falta a cada uno es lo que se pagó: la casa lo pagó del bote y hay que
  // reponerlo.
  const pagada = montarEscena({ pagarElCargo: true });
  const cuotaPagada = houseQuota(pagada.casa, pagada.cargos, pagada.saldos, "2026-03", AHORA);
  for (const persona of cuotaPagada.people) {
    assertEquals(persona.plannedCents, 0);
    assertEquals(persona.paidCents, 3000);
    assertEquals(persona.creditCents, 0);
    assertEquals(persona.dueCents, 3000);
  }

  // Y un cargo **saltado** no cuenta en nada: la casa decidió no pagarlo.
  const saltado = montarEscena({ saltarElCargo: true });
  const cuotaSaltada = houseQuota(saltado.casa, saltado.cargos, saltado.saldos, "2026-03", AHORA);
  for (const persona of cuotaSaltada.people) {
    assertEquals(persona.plannedCents, 0);
    assertEquals(persona.paidCents, 0);
    assertEquals(persona.creditCents, 0);
    assertEquals(persona.dueCents, 0);
  }

  // Y un cargo **aplazado** cuenta en el mes al que se aplazó, no en el suyo:
  // en marzo no hay nada previsto y en abril está la parte de cada uno.
  const aplazado = montarEscena({ aplazarElCargo: "2026-04" });
  const cuotaDeMarzo = houseQuota(
    aplazado.casa,
    aplazado.cargos,
    aplazado.saldos,
    "2026-03",
    AHORA,
  );
  for (const persona of cuotaDeMarzo.people) {
    assertEquals(persona.plannedCents, 0);
    assertEquals(persona.paidCents, 0);
    assertEquals(persona.creditCents, 0);
    assertEquals(persona.dueCents, 0);
  }
  const cuotaDeAbril = houseQuota(
    aplazado.casa,
    aplazado.cargos,
    aplazado.saldos,
    "2026-04",
    AHORA,
  );
  for (const persona of cuotaDeAbril.people) {
    assertEquals(persona.plannedCents, 3000);
    assertEquals(persona.paidCents, 0);
    assertEquals(persona.creditCents, 0);
    // Y lo que falta sale en el mes efectivo: en marzo no toca poner nada.
    assertEquals(persona.dueCents, 3000);
  }

  // Y un pago de bolsillo **pendiente** (sin confirmar) no baja lo que falta:
  // no es dinero de la casa todavía (como la aportación pendiente).
  const pagoPendiente = montarEscena({ pagoDeBolsilloPendiente: true });
  const cuotaDelPagoPendiente = houseQuota(
    pagoPendiente.casa,
    pagoPendiente.cargos,
    pagoPendiente.saldos,
    "2026-03",
    AHORA,
  );
  for (const persona of cuotaDelPagoPendiente.people) {
    // El cargo ya está pagado (el pago, aunque pendiente, lo cubre): lo pagado
    // son los 3000 de cada uno.
    assertEquals(persona.plannedCents, 0);
    assertEquals(persona.paidCents, 3000);
    assertEquals(persona.creditCents, 0);
    // Pero lo que falta no baja con el pago pendiente: Carlos sigue debiendo
    // sus 3000 (y Ana y Bea, los suyos).
    assertEquals(persona.dueCents, 3000);
  }

  // Y el cálculo **no muta** los estados que recibe.
  const antes = JSON.stringify([escena.casa, escena.cargos, escena.saldos]);
  houseQuota(escena.casa, escena.cargos, escena.saldos, "2026-03", AHORA);
  assertEquals(JSON.stringify([escena.casa, escena.cargos, escena.saldos]), antes);
});

Deno.test("el modo de excedente es de cada persona", () => {
  const ana = createPerson();
  const bea = createPerson();
  const libro = new Book(LIBRO, ana.personId, "d1", ana.signingPublicKey, ana.signingKey, {
    [bea.personId]: bea.signingPublicKey,
  });
  libro.append("house_created", { name: "Casa" }, 500);
  libro.append("member_added", { personId: bea.personId, role: "editor" }, 600);

  // El modo de por defecto: que se lo compensen el mes siguiente.
  const estado = foldHouse(libro);
  assertEquals(surplusOf(estado, ana.personId), "carry");
  assertEquals(surplusOf(estado, bea.personId), "carry");

  // Ana cambia su modo a "refund" (que se lo devuelvan del bote).
  libro.append("member_surplus_changed", { personId: ana.personId, mode: "refund" }, 700);
  // Y lo intenta con el de Bea: no cuenta (el modo es de cada persona).
  libro.append("member_surplus_changed", { personId: bea.personId, mode: "refund" }, 800);
  // Y con un modo que no vale: no cuenta.
  libro.append("member_surplus_changed", { personId: ana.personId, mode: "otro" }, 900);

  const despues = foldHouse(libro);
  // El modo de Ana es el que ella ha elegido; el de Bea, el suyo.
  assertEquals(surplusOf(despues, ana.personId), "refund");
  assertEquals(surplusOf(despues, bea.personId), "carry");
  // Los dos sucesos que no han contado están apuntados con su motivo.
  assertEquals(libro.rejected.length, 2);
  assertEquals(libro.rejected[0].code, "not_member");
  assertEquals(libro.rejected[1].code, "validation");

  // Y el modo que ya tenía: el cambio no tiene efecto (es lo mismo hecho dos
  // veces) y el estado no cambia.
  const solo = new Book(LIBRO, ana.personId, "d1", ana.signingPublicKey, ana.signingKey);
  solo.append("house_created", { name: "Casa" }, 500);
  solo.append("member_surplus_changed", { personId: ana.personId, mode: "carry" }, 600);
  const estadoSolo = foldHouse(solo);
  assertEquals(surplusOf(estadoSolo, ana.personId), "carry");
  assertEquals(solo.noops.length, 1);
  assertEquals(solo.noops[0].code, NOOP);

  // Y quien no está en la casa no tiene modo de excedente: el de por defecto.
  assertEquals(surplusOf(despues, "quien-no-existe"), "carry");
});

Deno.test("quien deja de participar sigue con su credito", () => {
  // Ana y Bea con la luz desde enero: 9000 entre las dos, 4500 cada una.
  const escena = montarEscenaDeEnero();
  const cuota = houseQuota(escena.casa, escena.cargos, escena.saldos, "2026-02", AHORA);

  // En febrero lo que le toca poner a cada una son los 4500 de su parte. Y la
  // parte de enero se pagó: no quedó nada a favor (de hecho, debe).
  for (const persona of cuota.people) {
    assertEquals(persona.plannedCents, 4500);
    assertEquals(persona.paidCents, 0);
    assertEquals(persona.creditCents, 0);
    assertEquals(persona.dueCents, 4500);
  }

  // Y con el cargo de enero **saltado** en vez de pagado: lo saltado no es
  // deuda de nadie, así que tampoco da crédito.
  const saltado = montarEscenaDeEnero({ estadoDelCargo: "skipped" });
  const cuotaSaltada = houseQuota(saltado.casa, saltado.cargos, saltado.saldos, "2026-02", AHORA);
  for (const persona of cuotaSaltada.people) {
    assertEquals(persona.plannedCents, 4500);
    assertEquals(persona.creditCents, 0);
    assertEquals(persona.dueCents, 4500);
  }

  // Y con el cargo de enero **previsto** (sin pagar) y cada una poniendo 1000
  // en enero: lo que tiene en el bote es suyo (el saldo de siempre: solo lo
  // pagado es deuda de alguien), así que de crédito tiene 1000.
  const previsto = montarEscenaDeEnero({
    estadoDelCargo: "planned",
    aportacionDeCadaUno: 1000,
  });
  const cuotaPrevista = houseQuota(
    previsto.casa,
    previsto.cargos,
    previsto.saldos,
    "2026-02",
    AHORA,
  );
  for (const persona of cuotaPrevista.people) {
    assertEquals(persona.plannedCents, 4500);
    assertEquals(persona.creditCents, 1000);
    // El crédito le descuenta de lo que le toca.
    assertEquals(persona.dueCents, 3500);
  }

  // Y con cada una poniendo 6000 en enero (más de lo que le tocaba: 4500 cada
  // una): lo que le sobra es 1500 (6000 − 4500).
  const deMas = montarEscenaDeEnero({ aportacionDeCadaUno: 6000 });
  const cuotaDeMas = houseQuota(deMas.casa, deMas.cargos, deMas.saldos, "2026-02", AHORA);
  for (const persona of cuotaDeMas.people) {
    assertEquals(persona.plannedCents, 4500);
    assertEquals(persona.creditCents, 1500);
    assertEquals(persona.dueCents, 3000);
  }
});

/** Lo que se puede cambiar de la escena de enero (para probar los demás casos). */
interface OpcionesDeEnero {
  /** En qué estado queda el cargo de enero. */
  estadoDelCargo?: "paid" | "skipped" | "planned";
  /** Lo que aporta cada una en enero (`0` = nada). */
  aportacionDeCadaUno?: number;
}

/**
 * La casa de Ana (admin y tesorera) y Bea (editor), con la luz desde enero
 * (9000 al mes, a partes iguales entre las dos).
 */
function montarEscenaDeEnero(opciones: OpcionesDeEnero = {}): Escena {
  const { estadoDelCargo = "paid", aportacionDeCadaUno = 0 } = opciones;
  const ana = createPerson();
  const bea = createPerson();
  const libro = new Book(LIBRO, ana.personId, "d1", ana.signingPublicKey, ana.signingKey, {
    [bea.personId]: bea.signingPublicKey,
  });

  // La casa y sus miembros.
  libro.append("house_created", { name: "Casa" }, 500);
  libro.append("member_added", { personId: bea.personId, role: "editor" }, 600);
  // El nombre de Bea lo firma ella misma (con un `member_profile`).
  libro.merge([eventoDe(bea, 1, 3, 601, "member_profile", { name: "Bea" }, "d2")]);

  // La luz: 9000 al mes desde enero.
  libro.append("expense_created", {
    expenseId: "luz",
    category: "fixed",
    name: "Luz",
    amountCents: 9000,
    frequency: "monthly",
    startPeriod: "2026-01",
  }, 800);

  // El cargo de enero: pagado desde el bote, saltado o previsto.
  if (estadoDelCargo === "paid") {
    libro.append("payment_created", {
      paymentId: "p-enero",
      chargeIds: ["luz:2026-01"],
      payers: [{ userId: null, amountCents: 9000 }],
      paidAt: "2026-01-20",
    }, ENERO + 1_000);
  }
  if (estadoDelCargo === "skipped") {
    libro.append("charge_skipped", { chargeId: "luz:2026-01", scope: "this_month" }, ENERO + 1_000);
  }

  // Las aportaciones de enero (una de cada una), confirmadas.
  if (aportacionDeCadaUno > 0) {
    // La de Ana: la registra ella (nace pendiente) y la confirma ella misma
    // (es la única tesorera: no hay otra que lo decida).
    libro.append("contribution_created", {
      contributionId: "a1",
      userId: ana.personId,
      amountCents: aportacionDeCadaUno,
    }, ENERO + 2_000);
    libro.append("contribution_confirmed", { contributionId: "a1" }, ENERO + 3_000);
    // La de Bea: la registra ella y la confirma Ana.
    libro.merge([
      eventoDe(bea, 1, relojDe(libro) + 1, ENERO + 4_000, "contribution_created", {
        contributionId: "a2",
        userId: bea.personId,
        amountCents: aportacionDeCadaUno,
      }),
    ]);
    libro.append("contribution_confirmed", { contributionId: "a2" }, ENERO + 5_000);
  }

  return plegar(ana, bea, bea, libro);
}

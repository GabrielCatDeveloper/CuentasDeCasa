// El plan de pagos de una persona: lo que tiene que poner en el bote,
// repartido en plazos. Lo pone un admin y lo ve el admin o la propia persona.
// Estos tests son **sin servidor** y **sin red**: solo el libro en memoria.
// Las cifras van escritas a mano (nunca calculadas con las funciones que se
// prueban).
import { assertEquals, assertExists } from "@std/assert";
import {
  Book,
  createPerson,
  foldContributions,
  foldHouse,
  foldPaymentPlans,
  paymentPlanOut,
  paymentPlanVigente,
  signEvent,
} from "../mod.ts";
import type { ContributionState, Event, HouseState, PaymentPlanState, Person } from "../mod.ts";

/** El nombre del libro de la casa de estos tests. */
const LIBRO = "house:h1";

/**
 * El primer instante de la escena: el 10 de marzo de 2026, por la mañana.
 *
 * Es un número fijo: el módulo **no** mira el reloj (su "hoy" sale del `at`
 * de cada suceso).
 */
const INICIO = new Date("2026-03-10T09:00:00Z").getTime();

/** Un instante de la escena: los minutos que pasan desde el principio. */
function enMinuto(minuto: number): number {
  return INICIO + minuto * 60_000;
}

/**
 * El 15 de marzo de 2026, a mediodía: el "hoy" con el que se prueban las
 * fechas de los plazos (la primera tiene que ser hoy o después: hoy es ese
 * día).
 */
const MEDIODIA = new Date("2026-03-15T12:00:00Z").getTime();

/** Los dos plazos del plan de Bea: 4000 hasta el 10 de marzo y 5000 hasta el 10 de abril. */
const PLAZOS_DE_BEA = [
  { amountCents: 4000, dueOn: "2026-03-10" },
  { amountCents: 5000, dueOn: "2026-04-10" },
];

/** Lo que hay en la casa antes de plegarla: las personas y el libro. */
interface Base {
  ana: Person;
  bea: Person;
  carlos: Person;
  libro: Book;
  /** El `seq` de cada autor (para seguir con el orden de sus sucesos). */
  seqs: Record<string, number>;
}

/**
 * La casa «Piso»: Ana (admin y tesorera), Bea (editor) y Carlos, que **no**
 * está en la casa, con la luz de marzo (9000 al mes, repartida a partes
 * iguales entre Ana y Bea: 4500 cada una).
 */
function montarCasa(): Base {
  const ana = createPerson();
  const bea = createPerson();
  const carlos = createPerson();
  const libro = new Book(LIBRO, ana.personId, "d1", ana.signingPublicKey, ana.signingKey, {
    [bea.personId]: bea.signingPublicKey,
    [carlos.personId]: carlos.signingPublicKey,
  });
  const base: Base = { ana, bea, carlos, libro, seqs: {} };
  // La casa y sus miembros: Ana, que la crea, es su admin y su tesorera.
  libro.append("house_created", { name: "Piso" }, enMinuto(0));
  libro.append("member_added", {
    personId: bea.personId,
    role: "editor",
  }, enMinuto(1));
  // El nombre de Bea lo firma ella misma (con un `member_profile`). Va en otro
  // dispositivo (`d2`): el `d1` es el de los sucesos que hace en la casa (y
  // sus `seq` son los de ahí).
  libro.merge([perfilDe(bea, "Bea", 3, enMinuto(1))]);
  // La luz: 9000 al mes desde marzo.
  libro.append("expense_created", {
    expenseId: "luz",
    category: "fixed",
    name: "Luz",
    amountCents: 9000,
    frequency: "monthly",
    startPeriod: "2026-03",
  }, enMinuto(2));
  return base;
}

/** El siguiente suceso de una persona (su `seq`): el libro no acepta huecos. */
function siguienteSeq(base: Base, persona: Person): number {
  const actual = base.seqs[persona.personId] ?? 0;
  base.seqs[persona.personId] = actual + 1;
  return actual + 1;
}

/**
 * El `member_profile` de una persona: el nombre que firma en la casa.
 *
 * Va en **otro dispositivo** (`d2`): el `d1` es el de los sucesos que la
 * persona hace en la casa (y sus `seq` son los de ahí).
 */
function perfilDe(persona: Person, nombre: string, lamport: number, at: number): Event {
  return signEvent(
    {
      v: 1,
      id: crypto.randomUUID(),
      book: LIBRO,
      device: "d2",
      author: persona.personId,
      seq: 1,
      lamport,
      at,
      kind: "member_profile",
      data: { name: nombre },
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

/**
 * Un evento firmado de otra persona, con el reloj lógico que le toca.
 *
 * Los eventos de los demás se firman aquí (y se meten en el libro con
 * `merge`): el libro solo escribe con la clave de quien lo tiene.
 */
function eventoDe(
  base: Base,
  persona: Person,
  at: number,
  kind: string,
  data: Record<string, unknown>,
): Event {
  return signEvent(
    {
      v: 1,
      id: crypto.randomUUID(),
      book: LIBRO,
      device: "d1",
      author: persona.personId,
      seq: siguienteSeq(base, persona),
      lamport: relojDe(base.libro) + 1,
      at,
      kind,
      data,
    },
    persona.signingKey,
  );
}

/** Plega la casa, sus aportaciones y sus planes de pagos. */
function plegar(libro: Book): {
  casa: HouseState;
  aportaciones: ContributionState;
  planes: PaymentPlanState;
} {
  const casa = foldHouse(libro);
  const aportaciones = foldContributions(libro, casa);
  const planes = foldPaymentPlans(libro, casa, aportaciones);
  return { casa, aportaciones, planes };
}

/**
 * El `code` con el que se rechazó un suceso del plan de pagos (o `undefined`
 * si no se rechazó).
 *
 * Se busca por el tipo de suceso y por el id del plan: así se sabe que lo que
 * no cuenta es **ese** suceso y no otro del mismo tipo.
 */
function codeDe(libro: Book, kind: string, planId: string): string | undefined {
  const rechazo = libro.rejected.find((rechazado) =>
    rechazado.event.kind === kind &&
    Reflect.get(rechazado.event.data, "planId") === planId
  );
  return rechazo?.code;
}

/**
 * Una casa nueva con un plan de Ana a Bea y el `code` con el que se rechazó
 * (o `undefined` si el plan contó).
 */
function codeDePlan(
  installments: { amountCents: number; dueOn: string }[],
  totalCents: number,
  at: number,
): string | undefined {
  const base = montarCasa();
  base.libro.append("payment_plan_created", {
    planId: "p1",
    userId: base.bea.personId,
    totalCents,
    installments,
  }, at);
  plegar(base.libro);
  return codeDe(base.libro, "payment_plan_created", "p1");
}

Deno.test("un plan de pagos lo pone un admin y lo ve el admin o la persona", () => {
  const base = montarCasa();
  const { ana, bea, carlos, libro } = base;

  // Ana (admin) le pone un plan a Bea: 4000 hasta el 10 de marzo y 5000 hasta
  // el 10 de abril (9000 en total).
  libro.append("payment_plan_created", {
    planId: "p1",
    userId: bea.personId,
    totalCents: 9000,
    installments: PLAZOS_DE_BEA,
  }, enMinuto(10));

  const { casa, planes } = plegar(libro);
  const plan = planes.plans["p1"];
  assertExists(plan);
  // Lo que tenía que poner cuando se puso el plan: 9000.
  assertEquals(plan.totalCents, 9000);
  assertEquals(plan.userId, bea.personId);
  assertEquals(plan.createdById, ana.personId);
  assertEquals(plan.cancelledAt, null);
  // Y los plazos van por posición (la posición sale del orden de las fechas).
  assertEquals(plan.installments.map((plazo) => plazo.position), [1, 2]);
  assertEquals(plan.installments.map((plazo) => plazo.amountCents), [4000, 5000]);
  assertEquals(plan.installments.map((plazo) => plazo.dueOn), ["2026-03-10", "2026-04-10"]);

  // Y el plan sale como lo ve quien pregunta: 90,00 € por poner y nada puesto
  // todavía, con los dos plazos pendientes.
  const salida = paymentPlanOut(plan, casa, 0, "2026-03-10");
  assertEquals(salida.id, "p1");
  assertEquals(salida.userId, bea.personId);
  // En local no hay nombre de usuario.
  assertEquals(salida.username, "");
  assertEquals(salida.name, "Bea");
  assertEquals(salida.totalCents, 9000);
  assertEquals(salida.paidCents, 0);
  assertEquals(salida.status, "active");
  assertEquals(salida.createdBy, { userId: ana.personId, username: "", name: "" });
  assertEquals(salida.installments, [
    { position: 1, amountCents: 4000, dueOn: "2026-03-10", paidCents: 0, status: "pending" },
    { position: 2, amountCents: 5000, dueOn: "2026-04-10", paidCents: 0, status: "pending" },
  ]);

  // Bea pone 5000 (una aportación que Ana confirma): lo puesto son 5000.
  libro.merge([
    eventoDe(base, bea, enMinuto(20), "contribution_created", {
      contributionId: "a1",
      userId: bea.personId,
      amountCents: 5000,
    }),
  ]);
  libro.append("contribution_confirmed", { contributionId: "a1" }, enMinuto(21));

  const conAportacion = plegar(libro);
  const salidaConAportacion = paymentPlanOut(
    conAportacion.planes.plans["p1"],
    conAportacion.casa,
    5000,
    "2026-03-10",
  );
  // El plan sale con lo puesto (5000) y el primer plazo cubierto entero.
  assertEquals(salidaConAportacion.paidCents, 5000);
  assertEquals(salidaConAportacion.status, "active");
  assertEquals(salidaConAportacion.installments[0].status, "paid");
  assertEquals(salidaConAportacion.installments[0].paidCents, 4000);
  // Y el segundo, a medias (1000 de 5000).
  assertEquals(salidaConAportacion.installments[1].status, "pending");
  assertEquals(salidaConAportacion.installments[1].paidCents, 1000);

  // Otro plan a Bea: no cuenta (ya tiene un plan vigente).
  libro.append("payment_plan_created", {
    planId: "p2",
    userId: bea.personId,
    totalCents: 9000,
    installments: PLAZOS_DE_BEA,
  }, enMinuto(30));
  // Un plan a Carlos, que no está en la casa: no cuenta.
  libro.append("payment_plan_created", {
    planId: "p3",
    userId: carlos.personId,
    totalCents: 9000,
    installments: PLAZOS_DE_BEA,
  }, enMinuto(40));
  // Y un plan puesto por Bea, que no es admin: no cuenta.
  libro.merge([
    eventoDe(base, bea, enMinuto(50), "payment_plan_created", {
      planId: "p4",
      userId: bea.personId,
      totalCents: 9000,
      installments: PLAZOS_DE_BEA,
    }),
  ]);

  const final = plegar(libro);
  assertEquals(codeDe(libro, "payment_plan_created", "p2"), "payment_plan_exists");
  assertEquals(codeDe(libro, "payment_plan_created", "p3"), "member_not_found");
  assertEquals(codeDe(libro, "payment_plan_created", "p4"), "not_admin");
  // Y solo cuenta el primer plan.
  assertEquals(Object.keys(final.planes.plans), ["p1"]);

  // Un plan **ya cubierto entero** tampoco está vigente: se puede poner otro.
  const otro = montarCasa();
  otro.libro.append("payment_plan_created", {
    planId: "p1",
    userId: otro.bea.personId,
    totalCents: 9000,
    installments: PLAZOS_DE_BEA,
  }, enMinuto(10));
  // Bea pone los 9000 enteros y Ana lo confirma.
  otro.libro.merge([
    eventoDe(otro, otro.bea, enMinuto(20), "contribution_created", {
      contributionId: "a1",
      userId: otro.bea.personId,
      amountCents: 9000,
    }),
  ]);
  otro.libro.append("contribution_confirmed", { contributionId: "a1" }, enMinuto(21));
  // Y Ana le puede poner otro plan: el primero ya está cubierto.
  otro.libro.append("payment_plan_created", {
    planId: "p2",
    userId: otro.bea.personId,
    totalCents: 9000,
    installments: PLAZOS_DE_BEA,
  }, enMinuto(30));

  const conDos = plegar(otro.libro);
  assertEquals(codeDe(otro.libro, "payment_plan_created", "p2"), undefined);
  assertExists(conDos.planes.plans["p2"]);
  // Y el plan cubierto no está vigente.
  assertEquals(paymentPlanVigente(conDos.planes, otro.bea.personId, 9000), null);
});

Deno.test("los plazos tienen que sumar lo que la persona tiene que poner", () => {
  // 4000 + 4000 no es lo que Bea tiene que poner (9000).
  assertEquals(
    codeDePlan(
      [
        { amountCents: 4000, dueOn: "2026-03-20" },
        { amountCents: 4000, dueOn: "2026-04-10" },
      ],
      9000,
      MEDIODIA,
    ),
    "installments_total",
  );

  // Con trece plazos (700 y 600: suman los 9000, pero son demasiados).
  assertEquals(
    codeDePlan(
      [
        { amountCents: 700, dueOn: "2026-03-20" },
        { amountCents: 700, dueOn: "2026-04-01" },
        { amountCents: 700, dueOn: "2026-04-10" },
        { amountCents: 700, dueOn: "2026-04-20" },
        { amountCents: 700, dueOn: "2026-05-01" },
        { amountCents: 700, dueOn: "2026-05-10" },
        { amountCents: 700, dueOn: "2026-05-20" },
        { amountCents: 700, dueOn: "2026-06-01" },
        { amountCents: 700, dueOn: "2026-06-10" },
        { amountCents: 700, dueOn: "2026-06-20" },
        { amountCents: 700, dueOn: "2026-07-01" },
        { amountCents: 700, dueOn: "2026-07-10" },
        { amountCents: 600, dueOn: "2026-07-20" },
      ],
      9000,
      MEDIODIA,
    ),
    "validation",
  );

  // Con un plazo de cero.
  assertEquals(
    codeDePlan(
      [
        { amountCents: 0, dueOn: "2026-03-20" },
        { amountCents: 9000, dueOn: "2026-04-10" },
      ],
      9000,
      MEDIODIA,
    ),
    "validation",
  );

  // Con las fechas al revés.
  assertEquals(
    codeDePlan(
      [
        { amountCents: 4000, dueOn: "2026-04-10" },
        { amountCents: 5000, dueOn: "2026-03-10" },
      ],
      9000,
      MEDIODIA,
    ),
    "validation",
  );

  // Con la primera fecha anterior a hoy (hoy es el 15 de marzo).
  assertEquals(
    codeDePlan(
      [
        { amountCents: 4000, dueOn: "2026-02-10" },
        { amountCents: 5000, dueOn: "2026-04-10" },
      ],
      9000,
      MEDIODIA,
    ),
    "validation",
  );

  // Y con la última fecha más de un año después (el límite es el 15 de marzo
  // de 2027).
  assertEquals(
    codeDePlan(
      [
        { amountCents: 4000, dueOn: "2026-03-20" },
        { amountCents: 5000, dueOn: "2028-01-01" },
      ],
      9000,
      MEDIODIA,
    ),
    "validation",
  );
});

Deno.test("un plan de pagos se cancela pero no se borra", () => {
  const base = montarCasa();
  const { bea, libro } = base;

  // Ana le pone un plan a Bea de 9000 en dos plazos.
  libro.append("payment_plan_created", {
    planId: "p1",
    userId: bea.personId,
    totalCents: 9000,
    installments: PLAZOS_DE_BEA,
  }, enMinuto(10));
  // Y lo cancela.
  libro.append("payment_plan_cancelled", { planId: "p1" }, enMinuto(20));

  const { planes } = plegar(libro);
  const plan = planes.plans["p1"];
  assertExists(plan);
  // El plan no se borra: queda con su `cancelledAt` y sus plazos.
  assertEquals(plan.cancelledAt, enMinuto(20));
  assertEquals(plan.totalCents, 9000);
  assertEquals(plan.installments.length, 2);
  // Y un plan cancelado no está vigente.
  assertEquals(paymentPlanVigente(planes, bea.personId, 0), null);

  // Y ahora Bea puede tener otro plan (ya no tiene uno vigente).
  libro.append("payment_plan_created", {
    planId: "p2",
    userId: bea.personId,
    totalCents: 9000,
    installments: PLAZOS_DE_BEA,
  }, enMinuto(30));

  const conOtro = plegar(libro);
  const otro = conOtro.planes.plans["p2"];
  assertExists(otro);
  assertEquals(otro.cancelledAt, null);
  // Y el plan vigente es el nuevo.
  assertEquals(paymentPlanVigente(conOtro.planes, bea.personId, 0)?.planId, "p2");

  // Cancelar un plan que no existe: no cuenta.
  libro.append("payment_plan_cancelled", { planId: "no-existe" }, enMinuto(40));
  // Y cancelarlo sin ser admin: no cuenta.
  libro.merge([
    eventoDe(base, bea, enMinuto(50), "payment_plan_cancelled", { planId: "p2" }),
  ]);

  const final = plegar(libro);
  assertEquals(codeDe(libro, "payment_plan_cancelled", "no-existe"), "payment_plan_not_found");
  assertEquals(codeDe(libro, "payment_plan_cancelled", "p2"), "not_admin");
  // Y el plan sigue sin cancelar.
  assertEquals(final.planes.plans["p2"].cancelledAt, null);
});

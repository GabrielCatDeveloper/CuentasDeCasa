// El escenario de **lo previsto y lo pagado** en local: los tres casos de la
// épica L5 (el plan de Bea, la luz con una temporada y el IBI con su reserva),
// con los mismos números que da el README del servidor.
//
// Los tests son **sin servidor de Deno** y **sin red**: el libro va de un
// dispositivo a otro como va en la app (con los eventos, que es lo que entrega
// el buzón), pero sin salir del proceso. Cada dispositivo tiene **su propio**
// almacén.
//
// El reloj es un **número**, no la hora del equipo: el mes de `now` es
// `"2026-03"`, para que el plan de Bea tenga «este mes» y «el mes que viene».
import { assertEquals, assertExists, assertRejects } from "@std/assert";
import {
  ApiError,
  createLocalClient,
  createMemoryStore,
  createPerson,
  encodePersonCode,
  type Event,
  houseBookName,
  type LocalClient,
  type MemoryStore,
  type Person,
} from "../mod.ts";

/**
 * El reloj de estos tests: el 1 de marzo de 2026, a mediodía (en Madrid es ese
 * día).
 *
 * Es un número, no la hora del equipo: el cliente **no** mira el reloj del
 * sistema, así que las cifras no cambian con el día que se corre el test. El día
 * 1 (y no el 15) es para que el primer plazo del plan de Bea (el 10 de marzo)
 * **no** esté vencido.
 */
const AHORA = new Date("2026-03-01T12:00:00Z").getTime();

/** El mes en curso de la casa (el del reloj). */
const MARZO = "2026-03";

/**
 * El reloj de un dispositivo: un número que se puede mover.
 *
 * Los cargos se **calculan** al plegar (no son filas guardadas), así que el
 * mes de `now` es el que decide qué cargos hay y con qué importe previsto. Y
 * **avanza un segundo** en cada llamada (lo hace el cliente del dispositivo):
 * con el mismo instante, los movimientos de una reserva se ordenarían por su
 * id, que es al azar.
 */
interface Reloj {
  /** El instante de ahora (en milisegundos desde 1970). */
  ahora: number;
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

Deno.test("el plan de Bea", async () => {
  const ana = createPerson();
  const bea = createPerson();
  const carlos = createPerson();

  const reloj: Reloj = { ahora: AHORA };
  const movil = dispositivo(ana, reloj);
  const deBea = dispositivo(bea, reloj);
  const deCarlos = dispositivo(carlos, reloj);

  // La casa «Piso»: Ana la crea (es su admin y su tesorera) y mete a Bea
  // (editor) y a Carlos (member).
  const casa = await movil.client.houses.create("Piso");
  await movil.client.members.addByPersonCode(casa.id, encodePersonCode(bea.personId, bea));
  await movil.client.members.update(casa.id, bea.personId, { role: "editor" });
  await movil.client.members.addByPersonCode(casa.id, encodePersonCode(carlos.personId, carlos));

  // El gasto que hace que Bea tenga que poner 9000: un gasto **asignado** de
  // 18000 con Ana y Bea a partes iguales (9000 cada una). El reparto es **propio
  // del gasto**, así que a Bea le tocan 9000 (y no 4500, que es lo que le
  // tocaría de un gasto de la casa repartido entre las dos).
  await movil.client.expenses.create(casa.id, {
    category: "assigned",
    name: "Luz",
    amountCents: 18000,
    frequency: "monthly",
    startPeriod: MARZO,
    allocations: [
      { userId: ana.personId, weight: 1 },
      { userId: bea.personId, weight: 1 },
    ],
  });

  // El libro pasa de un dispositivo a otro (lo que hace el buzón).
  await pasaElLibro(movil.store, deBea.store, casa.id);
  await pasaElLibro(movil.store, deCarlos.store, casa.id);

  // La cuota del mes en curso: Bea tiene que poner 9000. Si no fuera así, el
  // plan no se podría poner (los plazos tienen que sumar eso).
  const cuota = await movil.client.quota.get(casa.id);
  assertEquals(cuota.period, MARZO);
  const lineaDeBea = cuota.people.find((linea) => linea.userId === bea.personId);
  assertExists(lineaDeBea);
  assertEquals(lineaDeBea.plannedCents, 9000);
  assertEquals(lineaDeBea.dueCents, 9000);

  // Ana (la admin) le pone dos plazos: 4000 hasta el 10 de este mes y 5000
  // hasta el 10 del mes que viene.
  const plan = await movil.client.members.setPaymentPlan(casa.id, bea.personId, [
    { amountCents: 4000, dueOn: "2026-03-10" },
    { amountCents: 5000, dueOn: "2026-04-10" },
  ]);
  assertEquals(plan.totalCents, 9000);
  assertEquals(plan.status, "active");
  assertEquals(plan.paidCents, 0);
  assertEquals(plan.installments.length, 2);
  assertEquals(plan.installments.map((plazo) => plazo.status), ["pending", "pending"]);
  assertEquals(plan.installments.map((plazo) => plazo.paidCents), [0, 0]);
  assertEquals(plan.installments.map((plazo) => plazo.dueOn), ["2026-03-10", "2026-04-10"]);

  // Los plazos tienen que sumar lo que la persona tiene que poner: 4000 + 4000
  // no son los 9000 de Bea.
  //
  // OJO: este error sale **antes** de que Bea ponga nada, porque el importe del
  // mensaje es lo que tiene que poner en ese momento (después de su
  // aportación serían 4000, no 9000).
  const noSuman = await assertRejects(
    () =>
      movil.client.members.setPaymentPlan(casa.id, bea.personId, [
        { amountCents: 4000, dueOn: "2026-03-20" },
        { amountCents: 4000, dueOn: "2026-04-20" },
      ]),
    ApiError,
  );
  assertEquals(noSuman.status, 409);
  assertEquals(noSuman.code, "installments_total");
  assertEquals(noSuman.message, "Los plazos tienen que sumar 90,00 €");

  // Y otro plan para Bea: no cuenta, porque ya tiene uno vigente.
  const otro = await assertRejects(
    () =>
      movil.client.members.setPaymentPlan(casa.id, bea.personId, [
        { amountCents: 4000, dueOn: "2026-03-20" },
        { amountCents: 5000, dueOn: "2026-04-20" },
      ]),
    ApiError,
  );
  assertEquals(otro.status, 409);
  assertEquals(otro.code, "payment_plan_exists");

  // Bea pone 5000 (una aportación) y Ana lo confirma.
  const aportacion = await deBea.client.contributions.create(casa.id, { amountCents: 5000 });
  assertEquals(aportacion.status, "pending");
  await pasaElLibro(deBea.store, movil.store, casa.id);
  const confirmada = await movil.client.contributions.confirm(casa.id, aportacion.id);
  assertEquals(confirmada.status, "confirmed");
  await pasaElLibro(movil.store, deBea.store, casa.id);

  // El plan: el plazo 1 sale pagado (con sus 4000) y el 2 a medias (1000 de
  // 5000).
  const deBeaTrasPoner = await deBea.client.members.paymentPlan(casa.id, bea.personId);
  assertExists(deBeaTrasPoner);
  assertEquals(deBeaTrasPoner.id, plan.id);
  assertEquals(deBeaTrasPoner.totalCents, 9000);
  assertEquals(deBeaTrasPoner.paidCents, 5000);
  assertEquals(deBeaTrasPoner.status, "active");
  assertEquals(deBeaTrasPoner.installments[0].status, "paid");
  assertEquals(deBeaTrasPoner.installments[0].paidCents, 4000);
  assertEquals(deBeaTrasPoner.installments[1].status, "pending");
  assertEquals(deBeaTrasPoner.installments[1].paidCents, 1000);

  // Y el admin lo ve lo mismo.
  const delMovil = await movil.client.members.paymentPlan(casa.id, bea.personId);
  assertExists(delMovil);
  assertEquals(delMovil.installments[0].status, "paid");
  assertEquals(delMovil.installments[1].paidCents, 1000);

  // Carlos (un `member`) pide el plan de Bea: no puede verlo.
  const noLoVe = await assertRejects(
    () => deCarlos.client.members.paymentPlan(casa.id, bea.personId),
    ApiError,
  );
  assertEquals(noLoVe.status, 403);
  assertEquals(noLoVe.code, "forbidden");

  // Y los planes de la casa: solo el de Bea.
  const planes = await movil.client.houses.paymentPlans(casa.id);
  assertEquals(planes.length, 1);
  assertEquals(planes[0].id, plan.id);
  assertEquals(planes[0].userId, bea.personId);
});

Deno.test("la luz con una temporada", async () => {
  const ana = createPerson();
  const bea = createPerson();

  const reloj: Reloj = { ahora: AHORA };
  const movil = dispositivo(ana, reloj);
  const deBea = dispositivo(bea, reloj);

  // La casa «Piso» con Ana y Bea.
  const casa = await movil.client.houses.create("Piso");
  await movil.client.members.addByPersonCode(casa.id, encodePersonCode(bea.personId, bea));
  await pasaElLibro(movil.store, deBea.store, casa.id);

  // La luz: un variable de 3000 al mes (con un margen entre 3000 y 5000), con
  // una temporada de mayo a septiembre de 9000 (con un margen entre 6000 y
  // 9000).
  const luz = await movil.client.expenses.create(casa.id, {
    category: "variable",
    name: "Luz",
    amountCents: 3000,
    frequency: "monthly",
    startPeriod: "2026-01",
    estimateMinCents: 3000,
    estimateMaxCents: 5000,
    seasons: [{
      fromMonth: 5,
      toMonth: 9,
      amountCents: 9000,
      estimateMinCents: 6000,
      estimateMaxCents: 9000,
    }],
  });
  assertEquals(luz.seasons.length, 1);

  // Con el reloj en marzo: el cargo de marzo sale con el precio del gasto
  // (marzo no está en ninguna temporada).
  assertEquals(importeDelCargo(await movil.client.charges.list(casa.id), "2026-03"), 3000);

  // Con el reloj en julio: el cargo de julio sale con el precio de su
  // temporada.
  reloj.ahora = new Date("2026-07-15T12:00:00Z").getTime();
  assertEquals(importeDelCargo(await movil.client.charges.list(casa.id), "2026-07"), 9000);

  // Con el reloj en noviembre: el cargo sale con el precio del gasto (noviembre
  // no está en ninguna temporada).
  reloj.ahora = new Date("2026-11-15T12:00:00Z").getTime();
  assertEquals(importeDelCargo(await movil.client.charges.list(casa.id), "2026-11"), 3000);

  // Y con una segunda temporada de noviembre a febrero de 5000: el cargo de
  // enero caería dentro y saldría con el importe de esa temporada.
  const conDosTemporadas = await movil.client.expenses.update(casa.id, luz.id, {
    seasons: [
      {
        fromMonth: 5,
        toMonth: 9,
        amountCents: 9000,
        estimateMinCents: 6000,
        estimateMaxCents: 9000,
      },
      {
        fromMonth: 11,
        toMonth: 2,
        amountCents: 5000,
        estimateMinCents: null,
        estimateMaxCents: null,
      },
    ],
  });
  assertEquals(conDosTemporadas.seasons.length, 2);
  reloj.ahora = new Date("2027-01-15T12:00:00Z").getTime();
  assertEquals(importeDelCargo(await movil.client.charges.list(casa.id), "2027-01"), 5000);
});

Deno.test("el IBI con su reserva", async () => {
  const ana = createPerson();

  const reloj: Reloj = { ahora: AHORA };
  const movil = dispositivo(ana, reloj);

  // La casa «Piso» con Ana (la tesorera).
  const casa = await movil.client.houses.create("Piso");

  // El IBI: 600 € al año.
  const ibi = await movil.client.expenses.create(casa.id, {
    category: "fixed",
    name: "IBI",
    amountCents: 60000,
    frequency: "yearly",
    startPeriod: "2026-01",
  });

  // La reserva del IBI: el objetivo sale del gasto (60000).
  const reserva = await movil.client.reserves.create(casa.id, { expenseId: ibi.id });
  assertEquals(reserva.name, "IBI");
  assertEquals(reserva.targetCents, 60000);
  assertEquals(reserva.reservedCents, 0);
  assertEquals(reserva.missingCents, 60000);

  // El dinero de la casa: lo que se aparta sale de lo que hay **libre** en el
  // bote, así que primero hay que ponerlo (33000: lo que se aparta del IBI).
  const aportacion = await movil.client.contributions.create(casa.id, { amountCents: 33000 });
  assertEquals(aportacion.status, "pending");
  // Ana es la única tesorera de la casa: puede confirmar la suya.
  const confirmada = await movil.client.contributions.confirm(casa.id, aportacion.id);
  assertEquals(confirmada.status, "confirmed");
  const antes = await movil.client.balances.house(casa.id);
  assertEquals(antes.potCents, 33000);
  assertEquals(antes.potReservedCents, 0);
  assertEquals(antes.potFreeCents, 33000);

  // Tres depósitos de 10000: reservado 30000, faltan 30000.
  await movil.client.reserves.deposit(casa.id, reserva.id, { amountCents: 10000 });
  await movil.client.reserves.deposit(casa.id, reserva.id, { amountCents: 10000 });
  const tres = await movil.client.reserves.deposit(casa.id, reserva.id, { amountCents: 10000 });
  assertEquals(tres.reservedCents, 30000);
  assertEquals(tres.missingCents, 30000);

  // Una emergencia de 5000 («nevera»): reservado 25000, por reponer 5000.
  const emergencia = await movil.client.reserves.emergency(casa.id, reserva.id, {
    amountCents: 5000,
    note: "nevera",
  });
  assertEquals(emergencia.reservedCents, 25000);
  assertEquals(emergencia.toReplenishCents, 5000);

  // Un depósito de 8000: repone lo que se debe y deja 33000 apartados.
  const cuarto = await movil.client.reserves.deposit(casa.id, reserva.id, { amountCents: 8000 });
  assertEquals(cuarto.toReplenishCents, 0);
  assertEquals(cuarto.reservedCents, 33000);
  assertEquals(cuarto.missingCents, 27000);

  // Y el pago del IBI (60000) desde el bote.
  //
  // OJO: en local el pago **no** puede usar la reserva (el `LocalClient` no
  // acepta `reserveId`): el pago sale del bote entero y la reserva **no** se
  // toca (lo que el servidor hace con un `use` de 33000 y 27000 del dinero
  // libre es de otro día).
  const cargo = await movil.client.charges.get(casa.id, `${ibi.id}:2026-01`);
  assertEquals(cargo.amountCents, 60000);
  const pago = await movil.client.payments.create(casa.id, {
    chargeIds: [cargo.id],
    payers: [{ userId: null, amountCents: 60000 }],
    paidAt: "2026-03-15",
  });
  assertEquals(pago.status, "confirmed");
  assertEquals(pago.amountCents, 60000);
  assertEquals(pago.plannedCents, 60000);

  // La reserva: sigue como estaba (33000 apartados, nada por reponer).
  const despues = await movil.client.reserves.list(casa.id);
  assertEquals(despues.length, 1);
  assertEquals(despues[0].reservedCents, 33000);
  assertEquals(despues[0].toReplenishCents, 0);

  // Y el bote: lo que se apartó sigue apartado y el pago sale de todo.
  const saldo = await movil.client.balances.house(casa.id);
  assertEquals(saldo.potCents, -27000);
  assertEquals(saldo.potReservedCents, 33000);
  assertEquals(saldo.potFreeCents, -60000);
});

/**
 * Un dispositivo: su almacén (propio) y su cliente local.
 *
 * El cliente recibe la persona: el dispositivo ya tiene la cuenta y aquí no
 * hace falta el archivo de recuperación.
 *
 * El reloj **avanza un segundo** en cada llamada: los sucesos tienen instantes
 * distintos (los movimientos de una reserva se ordenan por su tiempo, y con el
 * mismo instante se ordenarían por su id, que es al azar).
 */
function dispositivo(persona: Person, reloj: Reloj): Dispositivo {
  const store = createMemoryStore();
  return {
    store,
    client: createLocalClient({
      store,
      person: persona,
      now: () => {
        const valor = reloj.ahora;
        reloj.ahora += 1000;
        return valor;
      },
    }),
    persona,
  };
}

/**
 * Pasa el libro de la casa de un dispositivo a otro (lo que hace el buzón).
 *
 * Lo que llega **se suma** a lo que ya tenía el otro dispositivo: el buzón
 * manda lo que falta, no el libro entero (si no, el que recibiera se quedaría
 * sin los sucesos que solo él tiene).
 */
async function pasaElLibro(desde: MemoryStore, hacia: MemoryStore, houseId: string): Promise<void> {
  const nombre = houseBookName(houseId);
  const eventos = new Map<string, Event>();
  for (const evento of await hacia.loadEvents(nombre)) eventos.set(evento.id, evento);
  for (const evento of await desde.loadEvents(nombre)) eventos.set(evento.id, evento);
  await hacia.saveEvents(nombre, [...eventos.values()]);
}

/** El importe de un cargo de un mes (0 si ese mes no tiene cargo). */
function importeDelCargo(
  cargos: { period: string; amountCents: number }[],
  periodo: string,
): number {
  const cargo = cargos.find((cada) => cada.period === periodo);
  if (cargo === undefined) return 0;
  return cargo.amountCents;
}

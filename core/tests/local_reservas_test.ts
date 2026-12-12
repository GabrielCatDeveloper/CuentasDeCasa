// Las reservas del bote: lo que se **aparta** para los gastos anuales (el IBI, etc.)
// y sus movimientos.
// Estos tests son **sin servidor** y **sin red**: solo el libro en memoria.
import { assertEquals, assertExists, assertThrows } from "@std/assert";
import {
  Book,
  createPerson,
  foldBalances,
  foldCharges,
  foldContributions,
  foldExpenses,
  foldHouse,
  foldPayments,
  foldRefunds,
  foldReserves,
  houseBalance,
  reservadoDeLaCasa,
  ReserveError,
  reserveOut,
  reserveTotals,
  signEvent,
} from "../mod.ts";
import type {
  BalanceState,
  Event,
  HouseBalance,
  HouseState,
  Person,
  ReserveMovementInput,
  ReserveState,
} from "../mod.ts";

/** El nombre del libro de la casa de estos tests. */
const LIBRO = "house:h1";

/**
 * El `now` de estos tests: el 15 de marzo de 2026.
 *
 * Es un número fijo: el módulo **no** mira el reloj.
 */
const AHORA = new Date("2026-03-15T12:00:00Z").getTime();

/** El primer instante de la escena: el 1 de marzo de 2026. */
const MARZO_INICIO = new Date("2026-03-01T10:00:00Z").getTime();

/** Un instante de la escena: los minutos que pasan desde el principio. */
function enMinuto(minuto: number): number {
  return MARZO_INICIO + minuto * 60_000;
}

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

/**
 * El `code` con el que se rechazó un suceso (o `undefined` si no se rechazó).
 *
 * Se busca por el tipo de suceso y por el importe: así se sabe que lo que no
 * cuenta es **ese** suceso y no otro del mismo tipo.
 */
function codeDe(libro: Book, kind: string, amountCents: number): string | undefined {
  const rechazo = libro.rejected.find((rechazado) =>
    rechazado.event.kind === kind &&
    Reflect.get(rechazado.event.data, "amountCents") === amountCents
  );
  return rechazo?.code;
}

/**
 * El `code` con el que se rechazó **un** suceso (o `undefined` si no se rechazó).
 *
 * Se busca por su id: así se sabe que lo que no cuenta es **ese** suceso, y no
 * otro del mismo tipo (que puede no llevar importe).
 */
function codeDeEvento(libro: Book, evento: Event): string | undefined {
  const rechazo = libro.rejected.find((rechazado) => rechazado.event.id === evento.id);
  return rechazo?.code;
}

/** Lo que hay en la casa antes de plegarla: las personas y el libro. */
interface Base {
  ana: Person;
  bea: Person;
  libro: Book;
  /** El `seq` de cada autor (para seguir con el orden de sus sucesos). */
  seqs: Record<string, number>;
  /** El número de aportaciones que se han creado (para sus ids). */
  aportacion: number;
}

/**
 * La casa de Ana (admin y tesorera) y Bea (editor), con el gasto del IBI
 * (60000 al año, que es lo que se aparta para el).
 */
function montarCasa(): Base {
  const ana = createPerson();
  const bea = createPerson();
  const libro = new Book(LIBRO, ana.personId, "d1", ana.signingPublicKey, ana.signingKey, {
    [bea.personId]: bea.signingPublicKey,
  });
  // La casa y sus miembros: Ana, que la crea, es su admin y su tesorera.
  libro.append("house_created", { name: "Casa" }, enMinuto(0));
  libro.append("member_added", {
    personId: bea.personId,
    role: "editor",
  }, enMinuto(1));
  // El nombre de Bea lo firma ella misma (con un `member_profile`). Va en otro
  // dispositivo (`d2`): el `d1` es el de los sucesos que hace en la casa (y
  // sus `seq` son los de ahí).
  libro.merge([
    eventoDe(bea, 1, 3, enMinuto(1), "member_profile", { name: "Bea" }, "d2"),
  ]);
  // El IBI: 60000 al año (lo crea Ana, que es la admin).
  libro.append("expense_created", {
    expenseId: "g1",
    category: "fixed",
    name: "IBI",
    amountCents: 60000,
    frequency: "yearly",
    startPeriod: "2026-01",
  }, enMinuto(2));
  return { ana, bea, libro, seqs: {}, aportacion: 0 };
}

/**
 * Bea pone `importe` en el bote y Ana (la tesorera) lo confirma: el dinero
 * entra en la caja.
 */
function aporta(base: Base, importe: number, minuto: number): void {
  const contributionId = `a${++base.aportacion}`;
  const seq = (base.seqs[base.bea.personId] ?? 0) + 1;
  base.seqs[base.bea.personId] = seq;
  base.libro.merge([
    eventoDe(base.bea, seq, relojDe(base.libro) + 1, enMinuto(minuto), "contribution_created", {
      contributionId,
      userId: base.bea.personId,
      amountCents: importe,
    }),
  ]);
  base.libro.append("contribution_confirmed", { contributionId }, enMinuto(minuto) + 1);
}

/**
 * Bea (que **no** es tesorera) escribe un suceso: entra por `merge`, con el
 * `seq` que le toca y el reloj lógico del libro.
 */
function escribeBea(
  base: Base,
  minuto: number,
  kind: string,
  data: Record<string, unknown>,
): Event {
  const seq = (base.seqs[base.bea.personId] ?? 0) + 1;
  base.seqs[base.bea.personId] = seq;
  const evento = eventoDe(base.bea, seq, relojDe(base.libro) + 1, enMinuto(minuto), kind, data);
  base.libro.merge([evento]);
  return evento;
}

/** Todo lo plegado de la casa: las reservas y el saldo (con lo apartado). */
interface Estado {
  casa: HouseState;
  reservas: ReserveState;
  saldo: HouseBalance;
}

/**
 * La casa plegada: el catálogo de gastos, los cargos, las aportaciones, los
 * pagos, las devoluciones, las reservas y el saldo.
 */
function estadoDe(libro: Book): Estado {
  const casa = foldHouse(libro);
  const gastos = foldExpenses(libro, casa);
  const cargos = foldCharges(libro, casa, gastos, AHORA, {});
  const aportaciones = foldContributions(libro, casa);
  const pagos = foldPayments(libro, casa, cargos);
  const devoluciones = foldRefunds(libro, casa, {});
  const saldos: BalanceState = foldBalances(casa, cargos, aportaciones, pagos, devoluciones);
  const reservas = foldReserves(libro, casa, gastos, {});
  return { casa, reservas, saldo: houseBalance(saldos, reservas) };
}

Deno.test("una reserva aparta dinero sin que baje la caja del bote", () => {
  const base = montarCasa();

  // Bea pone 10000 en el bote y Ana (la tesorera) lo confirma: la caja es 10000.
  aporta(base, 10000, 10);
  let estado = estadoDe(base.libro);
  assertEquals(estado.saldo.potCents, 10000);
  assertEquals(estado.saldo.potReservedCents, 0);
  assertEquals(estado.saldo.potFreeCents, 10000);

  // Ana crea la reserva del IBI: el nombre y el objetivo salen del gasto.
  base.libro.append("reserve_created", {
    reserveId: "r1",
    expenseId: "g1",
    name: "IBI",
    targetCents: 60000,
  }, enMinuto(20));
  estado = estadoDe(base.libro);
  const reserva = estado.reservas.reserves["r1"];
  assertExists(reserva);
  assertEquals(reserva.expenseId, "g1");
  assertEquals(reserva.name, "IBI");
  assertEquals(reserva.targetCents, 60000);
  // Nace vacía: nada apartado, nada por reponer y falta todo el objetivo.
  const vacia = reserveOut(reserva, estado.casa);
  assertEquals(vacia.reservedCents, 0);
  assertEquals(vacia.toReplenishCents, 0);
  assertEquals(vacia.missingCents, 60000);
  assertEquals(vacia.movements.length, 0);
  // Y en toda la casa no hay nada apartado.
  assertEquals(reservadoDeLaCasa(estado.reservas), 0);

  // Ana aparta 10000: el dinero **sigue en el bote** (la caja no baja), pero
  // deja de estar libre.
  base.libro.append("reserve_deposit", {
    reserveId: "r1",
    movementId: "m1",
    amountCents: 10000,
    note: null,
  }, enMinuto(30));
  estado = estadoDe(base.libro);
  assertEquals(estado.saldo.potCents, 10000);
  assertEquals(estado.saldo.potReservedCents, 10000);
  assertEquals(estado.saldo.potFreeCents, 0);
  const conUnApartado = reserveOut(estado.reservas.reserves["r1"], estado.casa);
  assertEquals(conUnApartado.reservedCents, 10000);
  assertEquals(conUnApartado.toReplenishCents, 0);
  assertEquals(conUnApartado.missingCents, 50000);

  // Bea pone otros 10000 y Ana aparta otros 10000: la caja tampoco baja.
  aporta(base, 10000, 40);
  base.libro.append("reserve_deposit", {
    reserveId: "r1",
    movementId: "m2",
    amountCents: 10000,
    note: null,
  }, enMinuto(50));
  // Y una tercera vez.
  aporta(base, 10000, 60);
  base.libro.append("reserve_deposit", {
    reserveId: "r1",
    movementId: "m3",
    amountCents: 10000,
    note: null,
  }, enMinuto(70));

  estado = estadoDe(base.libro);
  const tresApartados = reserveOut(estado.reservas.reserves["r1"], estado.casa);
  assertEquals(tresApartados.reservedCents, 30000);
  assertEquals(tresApartados.toReplenishCents, 0);
  assertEquals(tresApartados.missingCents, 30000);
  // La caja del bote sigue valiendo lo que valía antes de apartar (30000): lo
  // apartado no sale del bote.
  assertEquals(estado.saldo.potCents, 30000);
  assertEquals(estado.saldo.potReservedCents, 30000);
  assertEquals(estado.saldo.potFreeCents, 0);
  // Y lo apartado en todas las reservas de la casa es lo mismo.
  assertEquals(reservadoDeLaCasa(estado.reservas), 30000);

  // El nombre y el objetivo salen del **gasto**, no del suceso: otra reserva del
  // mismo IBI, con otro nombre y otro importe en el suceso, sale igual.
  base.libro.append("reserve_created", {
    reserveId: "r2",
    expenseId: "g1",
    name: "Otra cosa",
    targetCents: 1,
  }, enMinuto(80));
  estado = estadoDe(base.libro);
  const otra = estado.reservas.reserves["r2"];
  assertExists(otra);
  assertEquals(otra.name, "IBI");
  assertEquals(otra.targetCents, 60000);
  // Lo apartado en la casa sigue siendo el de la primera (la otra está vacía).
  assertEquals(reservadoDeLaCasa(estado.reservas), 30000);
});

Deno.test("una emergencia saca dinero y queda por reponer", () => {
  const base = montarCasa();

  // Bea pone 40000 en el bote (lo confirma Ana): la caja es 40000.
  for (const minuto of [10, 20, 30, 40]) aporta(base, 10000, minuto);

  // Ana crea la reserva del IBI (el objetivo sale del gasto: 60000).
  base.libro.append("reserve_created", {
    reserveId: "r1",
    expenseId: "g1",
    name: "IBI",
    targetCents: 60000,
  }, enMinuto(50));

  // Ana aparta 10000 tres veces: quedan 30000 apartados.
  for (const [indice, minuto] of [60, 70, 80].entries()) {
    base.libro.append("reserve_deposit", {
      reserveId: "r1",
      movementId: `m${indice + 1}`,
      amountCents: 10000,
      note: null,
    }, enMinuto(minuto));
  }
  let estado = estadoDe(base.libro);
  const conDinero = reserveOut(estado.reservas.reserves["r1"], estado.casa);
  assertEquals(conDinero.reservedCents, 30000);
  assertEquals(conDinero.toReplenishCents, 0);
  assertEquals(conDinero.missingCents, 30000);

  // Ana saca 5000 para una emergencia: lo que sale queda **por reponer**.
  base.libro.append("reserve_emergency", {
    reserveId: "r1",
    movementId: "m4",
    amountCents: 5000,
    note: "nevera",
  }, enMinuto(90));
  estado = estadoDe(base.libro);
  const trasLaEmergencia = reserveOut(estado.reservas.reserves["r1"], estado.casa);
  assertEquals(trasLaEmergencia.reservedCents, 25000);
  assertEquals(trasLaEmergencia.toReplenishCents, 5000);
  assertEquals(trasLaEmergencia.missingCents, 35000);

  // Ana aparta 8000: la reserva repone **primero** lo que se debe.
  base.libro.append("reserve_deposit", {
    reserveId: "r1",
    movementId: "m5",
    amountCents: 8000,
    note: null,
  }, enMinuto(100));
  estado = estadoDe(base.libro);
  const trasReponer = reserveOut(estado.reservas.reserves["r1"], estado.casa);
  assertEquals(trasReponer.toReplenishCents, 0);
  assertEquals(trasReponer.reservedCents, 33000);
  assertEquals(trasReponer.missingCents, 27000);

  // El movimiento de la emergencia sale en la lista (del más nuevo al más
  // viejo) con su tipo y su importe.
  const emergencia = trasReponer.movements.find((movimiento) => movimiento.id === "m4");
  assertExists(emergencia);
  assertEquals(emergencia.kind, "emergency");
  assertEquals(emergencia.amountCents, 5000);
  assertEquals(emergencia.note, "nevera");
  // Los movimientos salen del más nuevo al más viejo.
  assertEquals(trasReponer.movements.map((movimiento) => movimiento.id), [
    "m5",
    "m4",
    "m3",
    "m2",
    "m1",
  ]);
});

Deno.test("no se puede apartar mas de lo que hay libre en el bote", () => {
  const base = montarCasa();

  // Bea pone 5000 en el bote y Ana lo confirma: la caja es 5000 y no hay nada
  // apartado.
  aporta(base, 5000, 10);
  let estado = estadoDe(base.libro);
  assertEquals(estado.saldo.potCents, 5000);
  assertEquals(estado.saldo.potReservedCents, 0);
  assertEquals(estado.saldo.potFreeCents, 5000);

  // Ana crea una reserva **libre** (sin gasto): el nombre y el objetivo van en
  // el suceso.
  base.libro.append("reserve_created", {
    reserveId: "r1",
    expenseId: null,
    name: "Ahorro",
    targetCents: 10000,
  }, enMinuto(20));
  estado = estadoDe(base.libro);
  const reserva = estado.reservas.reserves["r1"];
  assertExists(reserva);
  assertEquals(reserva.expenseId, null);
  assertEquals(reserva.name, "Ahorro");
  assertEquals(reserva.targetCents, 10000);

  // Ana aparta 8000: en el bote solo hay 5000 libres. No cuenta.
  base.libro.append("reserve_deposit", {
    reserveId: "r1",
    movementId: "m1",
    amountCents: 8000,
    note: null,
  }, enMinuto(30));
  estado = estadoDe(base.libro);
  assertEquals(codeDe(base.libro, "reserve_deposit", 8000), "pot_insufficient");
  // La caja sigue igual y no hay nada apartado.
  assertEquals(estado.saldo.potCents, 5000);
  assertEquals(estado.saldo.potReservedCents, 0);
  assertEquals(estado.saldo.potFreeCents, 5000);
  // Y el movimiento no está: la reserva sigue vacía.
  assertEquals(estado.reservas.reserves["r1"].movements.length, 0);

  // Ana aparta 5000 (justo lo libre): sí cuenta.
  base.libro.append("reserve_deposit", {
    reserveId: "r1",
    movementId: "m2",
    amountCents: 5000,
    note: null,
  }, enMinuto(40));
  estado = estadoDe(base.libro);
  assertEquals(estado.saldo.potCents, 5000);
  assertEquals(estado.saldo.potReservedCents, 5000);
  assertEquals(estado.saldo.potFreeCents, 0);
  assertEquals(reservadoDeLaCasa(estado.reservas), 5000);
  assertEquals(estado.reservas.reserves["r1"].movements.length, 1);

  // Una emergencia de 8000 en una reserva con 5000 apartados: no cuenta (en la
  // reserva solo hay 5000).
  base.libro.append("reserve_emergency", {
    reserveId: "r1",
    movementId: "m3",
    amountCents: 8000,
    note: "nevera",
  }, enMinuto(50));
  estado = estadoDe(base.libro);
  assertEquals(codeDe(base.libro, "reserve_emergency", 8000), "reserve_insufficient");
  // Lo apartado sigue siendo 5000: la emergencia no cuenta.
  assertEquals(estado.saldo.potReservedCents, 5000);
  assertEquals(estado.reservas.reserves["r1"].movements.length, 1);

  // Bea (que **no** es tesorera) aparta 100: no cuenta.
  const seq = (base.seqs[base.bea.personId] ?? 0) + 1;
  base.seqs[base.bea.personId] = seq;
  base.libro.merge([
    eventoDe(base.bea, seq, relojDe(base.libro) + 1, enMinuto(60), "reserve_deposit", {
      reserveId: "r1",
      movementId: "m4",
      amountCents: 100,
      note: null,
    }),
  ]);
  estado = estadoDe(base.libro);
  assertEquals(codeDe(base.libro, "reserve_deposit", 100), "not_treasurer");
  assertEquals(estado.reservas.reserves["r1"].movements.length, 1);

  // Ana aparta en una reserva que no existe: no cuenta.
  base.libro.append("reserve_deposit", {
    reserveId: "no-existe",
    movementId: "m5",
    amountCents: 700,
    note: null,
  }, enMinuto(70));
  estado = estadoDe(base.libro);
  assertEquals(codeDe(base.libro, "reserve_deposit", 700), "reserve_not_found");

  // Ana borra una reserva con 5000 apartados: no cuenta.
  base.libro.append("reserve_deleted", { reserveId: "r1" }, enMinuto(80));
  estado = estadoDe(base.libro);
  const borrado = base.libro.rejected.find((rechazado) =>
    rechazado.event.kind === "reserve_deleted"
  );
  assertExists(borrado);
  assertEquals(borrado.code, "reserve_not_empty");
  // La reserva sigue ahí, con su dinero.
  assertExists(estado.reservas.reserves["r1"]);
  assertEquals(reservadoDeLaCasa(estado.reservas), 5000);
});

Deno.test("el apartado mira el dinero que hay en el bote en ese momento", () => {
  const base = montarCasa();

  // Ana crea la reserva del IBI (el objetivo sale del gasto: 60000).
  base.libro.append("reserve_created", {
    reserveId: "r1",
    expenseId: "g1",
    name: "IBI",
    targetCents: 60000,
  }, enMinuto(10));

  // Ana aparta 10000, pero en el bote **no hay nada**: no cuenta (es el
  // `pot_insufficient` del servidor, que lee el dinero libre en el momento de
  // apartar).
  const sinDinero = base.libro.append("reserve_deposit", {
    reserveId: "r1",
    movementId: "m1",
    amountCents: 10000,
    note: null,
  }, enMinuto(20));
  let estado = estadoDe(base.libro);
  assertEquals(codeDeEvento(base.libro, sinDinero), "pot_insufficient");
  // La reserva sigue vacía y la caja sigue a cero.
  assertEquals(estado.reservas.reserves["r1"].movements.length, 0);
  assertEquals(reservadoDeLaCasa(estado.reservas), 0);
  assertEquals(estado.saldo.potCents, 0);
  assertEquals(estado.saldo.potReservedCents, 0);
  assertEquals(estado.saldo.potFreeCents, 0);

  // Ahora Bea pone 10000 en el bote y Ana (la tesorera) lo confirma: la caja es
  // 10000.
  aporta(base, 10000, 30);

  // Ana aparta 10000 otra vez: ahora sí cuenta (el dinero ya está en el bote).
  const conDinero = base.libro.append("reserve_deposit", {
    reserveId: "r1",
    movementId: "m2",
    amountCents: 10000,
    note: null,
  }, enMinuto(40));
  estado = estadoDe(base.libro);
  assertEquals(codeDeEvento(base.libro, conDinero), undefined);
  assertEquals(estado.reservas.reserves["r1"].movements.length, 1);
  assertEquals(reservadoDeLaCasa(estado.reservas), 10000);
  // La caja no baja (lo apartado sigue en el bote), pero ya no queda libre.
  assertEquals(estado.saldo.potCents, 10000);
  assertEquals(estado.saldo.potReservedCents, 10000);
  assertEquals(estado.saldo.potFreeCents, 0);
});

Deno.test("una reserva se cambia y se usa para pagar", () => {
  const base = montarCasa();

  // Bea pone 20000 en el bote y Ana (la tesorera) lo confirma.
  for (const minuto of [10, 20]) aporta(base, 10000, minuto);

  // Ana crea la reserva del IBI y aparta 10000.
  base.libro.append("reserve_created", {
    reserveId: "r1",
    expenseId: "g1",
    name: "IBI",
    targetCents: 60000,
  }, enMinuto(30));
  base.libro.append("reserve_deposit", {
    reserveId: "r1",
    movementId: "m1",
    amountCents: 10000,
    note: null,
  }, enMinuto(40));

  // Ana cambia el nombre y el objetivo de la reserva.
  base.libro.append("reserve_updated", {
    reserveId: "r1",
    name: "IBI 2027",
    targetCents: 70000,
  }, enMinuto(50));
  let estado = estadoDe(base.libro);
  const cambiada = estado.reservas.reserves["r1"];
  assertExists(cambiada);
  assertEquals(cambiada.name, "IBI 2027");
  assertEquals(cambiada.targetCents, 70000);
  // Lo apartado no se mueve, pero lo que falta se mira con el objetivo nuevo.
  const cuenta = reserveOut(cambiada, estado.casa);
  assertEquals(cuenta.reservedCents, 10000);
  assertEquals(cuenta.missingCents, 60000);

  // Ana usa la reserva para pagar 4000: sale de lo que está apartado (aquí solo
  // se pliega el movimiento: el pago lo hace el bote en L5.13).
  base.libro.append("reserve_use", {
    reserveId: "r1",
    movementId: "m2",
    amountCents: 4000,
    note: null,
  }, enMinuto(60));
  estado = estadoDe(base.libro);
  const usada = reserveOut(estado.reservas.reserves["r1"], estado.casa);
  assertEquals(usada.reservedCents, 6000);
  // Lo que se usa para pagar no hay que reponerlo (eso es de la emergencia).
  assertEquals(usada.toReplenishCents, 0);
  assertEquals(usada.missingCents, 64000);
  assertEquals(usada.movements.map((movimiento) => movimiento.id), ["m2", "m1"]);
  assertEquals(usada.movements.map((movimiento) => movimiento.kind), ["use", "deposit"]);

  // Y no se puede usar más de lo que hay apartado.
  base.libro.append("reserve_use", {
    reserveId: "r1",
    movementId: "m3",
    amountCents: 7000,
    note: null,
  }, enMinuto(70));
  estado = estadoDe(base.libro);
  assertEquals(codeDe(base.libro, "reserve_use", 7000), "reserve_insufficient");
  assertEquals(reservadoDeLaCasa(estado.reservas), 6000);
});

Deno.test("las cuentas de una reserva salen de sus movimientos", () => {
  // Los movimientos llegan **desordenados**: la cuenta los ordena por su fecha
  // y, a igualdad de fecha, por su id. El depósito es del 1 y la emergencia
  // del 2, aunque en el array la emergencia venga primero (y con un id menor,
  // para que se vea que manda la fecha).
  const movimientos: ReserveMovementInput[] = [
    { id: "a-tarde", kind: "emergency", amountCents: 5000, createdAt: "2026-03-02T10:00:00.000Z" },
    {
      id: "z-temprano",
      kind: "deposit",
      amountCents: 10000,
      createdAt: "2026-03-01T10:00:00.000Z",
    },
  ];
  const comoVenian = movimientos.map((movimiento) => movimiento.id);

  const totales = reserveTotals(movimientos, 60000);
  // El depósito va antes (es del 1): quedan 10000 apartados. Luego la
  // emergencia saca 5000: quedan 5000 apartados y 5000 por reponer.
  assertEquals(totales.reservedCents, 5000);
  assertEquals(totales.toReplenishCents, 5000);
  assertEquals(totales.missingCents, 55000);
  // Y la cuenta **no toca** el array que recibe: ni el orden ni el contenido.
  assertEquals(movimientos.map((movimiento) => movimiento.id), comoVenian);
  assertEquals(movimientos.length, 2);
  assertEquals(movimientos[0].kind, "emergency");
  assertEquals(movimientos[0].amountCents, 5000);

  // A igualdad de fecha, manda el **id** (menor primero): así la cuenta no
  // depende del orden en que lleguen los movimientos.
  const mismos = reserveTotals([
    { id: "m2", kind: "emergency", amountCents: 5000, createdAt: "2026-03-01T10:00:00.000Z" },
    { id: "m1", kind: "deposit", amountCents: 10000, createdAt: "2026-03-01T10:00:00.000Z" },
  ], 60000);
  assertEquals(mismos.reservedCents, 5000);
  assertEquals(mismos.toReplenishCents, 5000);
  assertEquals(mismos.missingCents, 55000);

  // Un depósito repone **primero** lo que se debe y, además, se queda entero
  // apartado.
  const conReposicion = reserveTotals([
    { id: "m1", kind: "deposit", amountCents: 10000, createdAt: "2026-03-01T10:00:00.000Z" },
    { id: "m2", kind: "emergency", amountCents: 5000, createdAt: "2026-03-02T10:00:00.000Z" },
    { id: "m3", kind: "deposit", amountCents: 3000, createdAt: "2026-03-03T10:00:00.000Z" },
  ], 60000);
  // 10000 − 5000 + 3000 = 8000 apartados; de los 5000 que se debían, el
  // depósito de 3000 repone 3000: quedan 2000 por reponer.
  assertEquals(conReposicion.reservedCents, 8000);
  assertEquals(conReposicion.toReplenishCents, 2000);
  assertEquals(conReposicion.missingCents, 52000);

  // Lo que se **usa** para pagar no hay que reponerlo (eso es de la
  // emergencia): lo apartado baja y no queda nada por reponer.
  const conUso = reserveTotals([
    { id: "m1", kind: "deposit", amountCents: 10000, createdAt: "2026-03-01T10:00:00.000Z" },
    { id: "m2", kind: "use", amountCents: 4000, createdAt: "2026-03-02T10:00:00.000Z" },
  ], 60000);
  assertEquals(conUso.reservedCents, 6000);
  assertEquals(conUso.toReplenishCents, 0);
  assertEquals(conUso.missingCents, 54000);

  // Ni un `use` ni una `emergency` pueden gastar más de lo que hay apartado.
  const errorDeUso = assertThrows(
    () =>
      reserveTotals([
        { id: "m1", kind: "deposit", amountCents: 5000, createdAt: "2026-03-01T10:00:00.000Z" },
        { id: "m2", kind: "use", amountCents: 6000, createdAt: "2026-03-02T10:00:00.000Z" },
      ], 60000),
    ReserveError,
  );
  assertEquals(errorDeUso.reason, "insufficient");

  const errorDeEmergencia = assertThrows(
    () =>
      reserveTotals([
        { id: "m1", kind: "deposit", amountCents: 5000, createdAt: "2026-03-01T10:00:00.000Z" },
        { id: "m2", kind: "emergency", amountCents: 6000, createdAt: "2026-03-02T10:00:00.000Z" },
      ], 60000),
    ReserveError,
  );
  assertEquals(errorDeEmergencia.reason, "insufficient");

  // Lo apartado de más no hace falta: lo que falta para el objetivo es 0.
  const deMas = reserveTotals([
    { id: "m1", kind: "deposit", amountCents: 13000, createdAt: "2026-03-01T10:00:00.000Z" },
  ], 10000);
  assertEquals(deMas.reservedCents, 13000);
  assertEquals(deMas.missingCents, 0);
});

Deno.test("lo apartado se cuenta en todas las reservas de la casa", () => {
  const base = montarCasa();

  // Bea pone 40000 en el bote y Ana (la tesorera) lo confirma: la caja es
  // 40000.
  for (const minuto of [10, 20, 30, 40]) aporta(base, 10000, minuto);

  // Ana crea la reserva del IBI (el objetivo sale del gasto: 60000) y otra
  // **libre** (el nombre y el objetivo van en el suceso).
  base.libro.append("reserve_created", {
    reserveId: "r1",
    expenseId: "g1",
    name: "IBI",
    targetCents: 60000,
  }, enMinuto(50));
  base.libro.append("reserve_created", {
    reserveId: "r2",
    expenseId: null,
    name: "Ahorro",
    targetCents: 10000,
  }, enMinuto(60));

  // Ana aparta 30000 en la del IBI y 5000 en la libre.
  base.libro.append("reserve_deposit", {
    reserveId: "r1",
    movementId: "m1",
    amountCents: 30000,
    note: null,
  }, enMinuto(70));
  base.libro.append("reserve_deposit", {
    reserveId: "r2",
    movementId: "m2",
    amountCents: 5000,
    note: null,
  }, enMinuto(80));

  const estado = estadoDe(base.libro);
  // Lo apartado se cuenta en **todas** las reservas: 30000 + 5000 = 35000.
  assertEquals(reservadoDeLaCasa(estado.reservas), 35000);
  assertEquals(estado.saldo.potReservedCents, 35000);
  // Y lo libre es lo que queda de la caja: 40000 − 35000 = 5000.
  assertEquals(estado.saldo.potCents, 40000);
  assertEquals(estado.saldo.potFreeCents, 5000);
  // Cada reserva, con lo suyo: la del IBI, 30000; la libre, 5000.
  const delIbi = reserveOut(estado.reservas.reserves["r1"], estado.casa);
  assertEquals(delIbi.reservedCents, 30000);
  assertEquals(delIbi.missingCents, 30000);
  const libre = reserveOut(estado.reservas.reserves["r2"], estado.casa);
  assertEquals(libre.reservedCents, 5000);
  assertEquals(libre.missingCents, 5000);
});

Deno.test("solo la tesorera puede tocar las reservas", () => {
  const base = montarCasa();

  // Bea pone 20000 en el bote y Ana (la tesorera) lo confirma: la caja es
  // 20000.
  aporta(base, 20000, 5);

  // Ana crea dos reservas: la del IBI (con 10000 apartados) y una **libre**
  // (vacía).
  base.libro.append("reserve_created", {
    reserveId: "r1",
    expenseId: "g1",
    name: "IBI",
    targetCents: 60000,
  }, enMinuto(10));
  base.libro.append("reserve_created", {
    reserveId: "r2",
    expenseId: null,
    name: "Ahorro",
    targetCents: 5000,
  }, enMinuto(15));
  base.libro.append("reserve_deposit", {
    reserveId: "r1",
    movementId: "m1",
    amountCents: 10000,
    note: null,
  }, enMinuto(20));

  // Bea (que **no** es tesorera) no puede hacer ninguna de las seis cosas.
  const creada = escribeBea(base, 30, "reserve_created", {
    reserveId: "r3",
    expenseId: null,
    name: "Otra",
    targetCents: 1000,
  });
  const cambiada = escribeBea(base, 31, "reserve_updated", {
    reserveId: "r1",
    name: "IBI 2027",
  });
  const borrada = escribeBea(base, 32, "reserve_deleted", { reserveId: "r2" });
  const apartado = escribeBea(base, 33, "reserve_deposit", {
    reserveId: "r1",
    movementId: "m2",
    amountCents: 1000,
    note: null,
  });
  const emergencia = escribeBea(base, 34, "reserve_emergency", {
    reserveId: "r1",
    movementId: "m3",
    amountCents: 1000,
    note: "nevera",
  });
  const usado = escribeBea(base, 35, "reserve_use", {
    reserveId: "r1",
    movementId: "m4",
    amountCents: 1000,
    note: null,
  });

  const estado = estadoDe(base.libro);
  // Los seis sucesos se rechazan: de las reservas se encarga la tesorera.
  assertEquals(codeDeEvento(base.libro, creada), "not_treasurer");
  assertEquals(codeDeEvento(base.libro, cambiada), "not_treasurer");
  assertEquals(codeDeEvento(base.libro, borrada), "not_treasurer");
  assertEquals(codeDeEvento(base.libro, apartado), "not_treasurer");
  assertEquals(codeDeEvento(base.libro, emergencia), "not_treasurer");
  assertEquals(codeDeEvento(base.libro, usado), "not_treasurer");

  // Y nada ha cambiado: la reserva de Bea no existe, la del IBI sigue igual
  // (con su nombre y su único movimiento) y la libre sigue ahí.
  assertEquals(Object.keys(estado.reservas.reserves).sort(), ["r1", "r2"]);
  assertEquals(estado.reservas.reserves["r1"].name, "IBI");
  assertEquals(estado.reservas.reserves["r1"].movements.length, 1);
  assertEquals(reservadoDeLaCasa(estado.reservas), 10000);
});

Deno.test("el movimiento dice quien lo hizo", () => {
  const base = montarCasa();

  // Bea pone 20000 en el bote y Ana (la tesorera) lo confirma: la caja es
  // 20000.
  aporta(base, 20000, 5);

  // Ana crea la reserva del IBI y aparta 10000.
  base.libro.append("reserve_created", {
    reserveId: "r1",
    expenseId: "g1",
    name: "IBI",
    targetCents: 60000,
  }, enMinuto(10));
  base.libro.append("reserve_deposit", {
    reserveId: "r1",
    movementId: "m1",
    amountCents: 10000,
    note: null,
  }, enMinuto(20));

  // Ana (que es admin) hace a Bea tesorera: así también puede apartar dinero.
  base.libro.append("member_treasurer_changed", {
    personId: base.bea.personId,
    isTreasurer: true,
  }, enMinuto(30));

  // Bea aparta 1000 más: el movimiento sale con su nombre.
  escribeBea(base, 40, "reserve_deposit", {
    reserveId: "r1",
    movementId: "m2",
    amountCents: 1000,
    note: "deMore",
  });

  const estado = estadoDe(base.libro);
  const reserva = reserveOut(estado.reservas.reserves["r1"], estado.casa);
  // Los movimientos, del más nuevo al más viejo.
  assertEquals(reserva.movements.map((movimiento) => movimiento.id), ["m2", "m1"]);

  // El de Bea: su nombre es el que tiene en la casa y, en local, no hay nombre
  // de usuario.
  const deBea = reserva.movements[0];
  assertEquals(deBea.createdBy.userId, base.bea.personId);
  assertEquals(deBea.createdBy.username, "");
  assertEquals(deBea.createdBy.name, "Bea");

  // El de Ana: el libro local no sabe su nombre (quien crea la casa no lo
  // trae), pero sí quién es.
  const deAna = reserva.movements[1];
  assertEquals(deAna.createdBy.userId, base.ana.personId);
  assertEquals(deAna.createdBy.username, "");
  assertEquals(deAna.createdBy.name, "");
});

Deno.test("una reserva vacia se borra y no se puede borrar otra vez", () => {
  const base = montarCasa();

  // Ana crea una reserva **libre** (sin gasto): el nombre y el objetivo van en
  // el suceso.
  const creada = base.libro.append("reserve_created", {
    reserveId: "r1",
    expenseId: null,
    name: "Ahorro",
    targetCents: 5000,
  }, enMinuto(10));
  let estado = estadoDe(base.libro);
  // La reserva cuenta: no se ha rechazado.
  assertEquals(codeDeEvento(base.libro, creada), undefined);
  assertExists(estado.reservas.reserves["r1"]);

  // Ana la borra: está vacía (ni tiene dinero ni tiene algo por reponer), así
  // que se puede.
  const borrada = base.libro.append("reserve_deleted", { reserveId: "r1" }, enMinuto(20));
  estado = estadoDe(base.libro);
  assertEquals(codeDeEvento(base.libro, borrada), undefined);
  // Ya no está: no sale entre las reservas y sí entre las borradas.
  assertEquals(Object.keys(estado.reservas.reserves), []);
  assertExists(estado.reservas.deleted["r1"]);

  // Y no se puede borrar otra vez: la reserva ya no existe.
  const otra = base.libro.append("reserve_deleted", { reserveId: "r1" }, enMinuto(30));
  estado = estadoDe(base.libro);
  assertEquals(codeDeEvento(base.libro, otra), "reserve_not_found");
});

Deno.test("una reserva que no vale no se crea", () => {
  const base = montarCasa();

  // Una reserva de un gasto que **no está** en la casa: no cuenta.
  const sinGasto = base.libro.append("reserve_created", {
    reserveId: "r1",
    expenseId: "g-que-no-existe",
    name: "IBI",
    targetCents: 60000,
  }, enMinuto(10));
  let estado = estadoDe(base.libro);
  assertEquals(codeDeEvento(base.libro, sinGasto), "expense_not_found");

  // Una reserva **libre** sin nombre: no cuenta.
  const sinNombre = base.libro.append("reserve_created", {
    reserveId: "r2",
    expenseId: null,
    targetCents: 5000,
  }, enMinuto(20));
  estado = estadoDe(base.libro);
  assertEquals(codeDeEvento(base.libro, sinNombre), "validation");

  // Una reserva **libre** sin objetivo: no cuenta.
  const sinObjetivo = base.libro.append("reserve_created", {
    reserveId: "r3",
    expenseId: null,
    name: "Ahorro",
  }, enMinuto(30));
  estado = estadoDe(base.libro);
  assertEquals(codeDeEvento(base.libro, sinObjetivo), "validation");

  // Y con un objetivo que no es un entero mayor que cero: no cuenta.
  const objetivoCero = base.libro.append("reserve_created", {
    reserveId: "r4",
    expenseId: null,
    name: "Ahorro",
    targetCents: 0,
  }, enMinuto(40));
  estado = estadoDe(base.libro);
  assertEquals(codeDeEvento(base.libro, objetivoCero), "validation");

  // El dinero va en céntimos enteros: un objetivo decimal tampoco vale.
  const objetivoDecimal = base.libro.append("reserve_created", {
    reserveId: "r5",
    expenseId: null,
    name: "Ahorro",
    targetCents: 100.5,
  }, enMinuto(50));
  estado = estadoDe(base.libro);
  assertEquals(codeDeEvento(base.libro, objetivoDecimal), "validation");

  // Y en la casa no hay ninguna reserva.
  assertEquals(Object.keys(estado.reservas.reserves), []);
});

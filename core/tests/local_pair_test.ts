import { assert, assertEquals, assertExists } from "@std/assert";
import {
  Book,
  canEmitPair,
  createPerson,
  debtOut,
  foldPair,
  pairBookName,
  repaymentOut,
  signEvent,
} from "../mod.ts";
import type { Event, FoldContext, Person, PersonalDebt, PersonalState, Reducer } from "../mod.ts";

// El libro de pareja (`pair`): las deudas con otra persona y sus devoluciones.
// Sin servidor y sin red: todo va contra el `Book` en memoria.
//
// El libro lo usan **las dos** personas: por eso el `Book` se crea con las dos
// claves públicas (sin la de la otra, sus sucesos no entrarían).

/** La hora de los sucesos: la del evento, no la del equipo. */
const HORA = 1_700_000_000_000;

/** Las dos personas de la pareja y su libro. */
interface Pareja {
  /** Ana: la dueña de este dispositivo (la que escribe con `append`). */
  ana: Person;
  /** Bea: la otra parte (sus sucesos entran con `merge`). */
  bea: Person;
  /** El libro de las dos. */
  libro: Book;
}

/**
 * El libro de pareja de Ana y Bea.
 *
 * El nombre del libro lleva los ids **ordenados** (`pairBookName`): los dos
 * tienen que decir exactamente el mismo nombre para encontrar el mismo libro.
 */
function pareja(): Pareja {
  const ana = createPerson();
  const bea = createPerson();
  const libro = new Book(
    pairBookName(ana.personId, bea.personId),
    ana.personId,
    "d1",
    ana.signingPublicKey,
    ana.signingKey,
    { [bea.personId]: bea.signingPublicKey },
  );
  return { ana, bea, libro };
}

/**
 * Un suceso de la **otra** parte: lo firma con su clave y lo mete en el
 * libro.
 *
 * El `lamport` va **después** del de todos los sucesos que ya hay: el plegado
 * ordena por `(lamport, author, id)` y así se respeta el orden de los sucesos
 * (aceptar una deuda va después de crearla, y así con todos).
 */
function escribeBea(
  libro: Book,
  bea: Person,
  seq: number,
  kind: string,
  data: Record<string, unknown>,
  at: number,
): void {
  const evento: Event = signEvent(
    {
      v: 1,
      id: crypto.randomUUID(),
      book: libro.name,
      device: "d2",
      author: bea.personId,
      seq,
      lamport: mayorReloj(libro) + 1,
      at,
      kind,
      data,
    },
    bea.signingKey,
  );
  libro.merge([evento]);
}

/** El `lamport` más alto del libro (0 si no tiene ningún suceso). */
function mayorReloj(libro: Book): number {
  let mayor = 0;
  for (const evento of libro.known()) {
    if (evento.lamport > mayor) mayor = evento.lamport;
  }
  return mayor;
}

/**
 * Un libro que **guarda** los estados que su reductor va recibiendo.
 *
 * Esos estados son los que el reductor ha tenido delante en cada suceso: si el
 * reductor **tocara** el que le dan en vez de devolver otro, el estado de antes
 * se vería cambiado.
 */
class LibroQueGuardaLosEstados extends Book {
  /** Los estados que ha recibido el reductor, uno por suceso. */
  readonly recibidos: PersonalState[] = [];

  override fold<S>(reducer: Reducer<S>, initial: S, ctx?: FoldContext): S {
    return super.fold(
      (estado, evento, contexto) => {
        // El reductor de `foldPair` trabaja con el estado de la cuenta
        // personal: solo esos se guardan.
        if (esEstadoPersonal(estado)) this.recibidos.push(estado);
        return reducer(estado, evento, contexto);
      },
      initial,
      ctx,
    );
  }
}

/** Si el valor es un estado de la cuenta personal. */
function esEstadoPersonal(valor: unknown): valor is PersonalState {
  return typeof valor === "object" && valor !== null && "debts" in valor && "contacts" in valor;
}

Deno.test("una deuda con otra persona nace pendiente de aceptacion", () => {
  const { ana, bea, libro } = pareja();
  // Ana escribe una deuda de 45,00 € a Bea.
  libro.append(
    "debt_created",
    { debtId: "d-1", direction: "i_owe", counterpartyId: bea.personId, amountCents: 4500 },
    HORA,
  );

  const estado = foldPair(libro);
  assertEquals(Object.keys(estado.debts).length, 1);
  const deuda = estado.debts["d-1"];
  assertExists(deuda);
  // Nace **pendiente de que la acepte** la otra parte (no abierta como la del
  // libro propio).
  assertEquals(deuda.status, "pending_acceptance");
  assertEquals(deuda.direction, "i_owe");
  assertEquals(deuda.amountCents, 4500);
  assertEquals(deuda.counterpartyId, bea.personId);
  // La otra parte es una persona, no un contacto.
  assertEquals(deuda.counterpartyKind, "user");
  assertEquals(deuda.note, null);
  assertEquals(deuda.createdById, ana.personId);
  assertEquals(deuda.createdAt, HORA);
  assertEquals(deuda.repayments, {});
  assertEquals(deuda.decidedById, null);
  assertEquals(deuda.decidedAt, null);
  assertEquals(deuda.deletedAt, null);
  assertEquals(libro.rejected.length, 0);

  // Y tal y como lo ve Ana (quien la creó): la dirección es la del suceso
  // («debo») y la otra parte es Bea.
  const salidaAna = debtOut(deuda, ana.personId, {});
  assertEquals(salidaAna.id, "d-1");
  assertEquals(salidaAna.direction, "i_owe");
  assertEquals(salidaAna.counterparty.kind, "user");
  assertEquals(salidaAna.counterparty.id, bea.personId);
  assertEquals(salidaAna.counterparty.username, null);
  assertEquals(salidaAna.counterparty.name, "");
  assertEquals(salidaAna.repaidCents, 0);
  assertEquals(salidaAna.remainingCents, 4500);
  assertEquals(salidaAna.origin, null);
  assertEquals(salidaAna.repayments, []);
  assertEquals(salidaAna.status, "pending_acceptance");
  assertEquals(salidaAna.note, null);
  assertEquals(salidaAna.createdById, ana.personId);
  assertEquals(salidaAna.createdAt, "2023-11-14T22:13:20.000Z");
  assertEquals(salidaAna.decidedAt, null);

  // Y tal y como lo ve Bea (la otra): la dirección está **invertida** («me
  // deben») y la otra parte es Ana.
  const salidaBea = debtOut(deuda, bea.personId, { [bea.personId]: "Bea" });
  assertEquals(salidaBea.direction, "owes_me");
  assertEquals(salidaBea.counterparty.id, ana.personId);
  assertEquals(salidaBea.counterparty.kind, "user");
  // El nombre es el de la **otra** parte: Ana no está en el mapa de nombres,
  // así que sale vacío (y no falla).
  assertEquals(salidaBea.counterparty.name, "");
  // Con el nombre de Ana en el mapa, sale el suyo.
  const conNombre = debtOut(deuda, bea.personId, { [ana.personId]: "Ana" });
  assertEquals(conNombre.counterparty.name, "Ana");

  // Y la devolución tal y como la ve la API (aún no hay ninguna).
  assertEquals(
    repaymentOut({
      repaymentId: "r-1",
      debtId: "d-1",
      amountCents: 2000,
      paidAt: "2026-12-01",
      note: null,
      status: "pending",
      createdById: ana.personId,
      createdAt: HORA,
      decidedById: null,
      decidedAt: null,
    }),
    {
      id: "r-1",
      amountCents: 2000,
      paidAt: "2026-12-01",
      note: null,
      status: "pending",
      createdById: ana.personId,
    },
  );

  // El permiso: Ana puede crear esta deuda (la otra parte es Bea, no ella).
  assertEquals(
    canEmitPair(estado, "debt_created", ana.personId, {
      debtId: "d-2",
      direction: "owes_me",
      counterpartyId: bea.personId,
      amountCents: 2000,
    }),
    true,
  );
  // Pero no una deuda consigo misma.
  assertEquals(
    canEmitPair(estado, "debt_created", ana.personId, {
      debtId: "d-2",
      direction: "i_owe",
      counterpartyId: ana.personId,
      amountCents: 2000,
    }),
    "validation",
  );
  // Ni una con un id que ya existe, ni con un importe que no vale, ni con una
  // dirección que no vale.
  assertEquals(
    canEmitPair(estado, "debt_created", ana.personId, {
      debtId: "d-1",
      direction: "i_owe",
      counterpartyId: bea.personId,
      amountCents: 2000,
    }),
    "validation",
  );
  assertEquals(
    canEmitPair(estado, "debt_created", ana.personId, {
      debtId: "d-2",
      direction: "i_owe",
      counterpartyId: bea.personId,
      amountCents: 0,
    }),
    "validation",
  );
  assertEquals(
    canEmitPair(estado, "debt_created", ana.personId, {
      debtId: "d-2",
      direction: "xxx",
      counterpartyId: bea.personId,
      amountCents: 2000,
    }),
    "validation",
  );
  // Y un id que no es un texto (ni el de la otra parte): tampoco vale.
  assertEquals(
    canEmitPair(estado, "debt_created", ana.personId, {
      debtId: 7,
      direction: "i_owe",
      counterpartyId: bea.personId,
      amountCents: 2000,
    }),
    "validation",
  );
  assertEquals(
    canEmitPair(estado, "debt_created", ana.personId, {
      debtId: "d-2",
      direction: "i_owe",
      counterpartyId: null,
      amountCents: 2000,
    }),
    "validation",
  );
  // Y un suceso que este reductor no conoce: que lo valide otro.
  assertEquals(canEmitPair(estado, "contact_created", ana.personId, {}), true);

  // Y un suceso de un tipo que el libro de pareja **no** conoce: no cuenta.
  const libroDesconocido = pareja();
  libroDesconocido.libro.append("contact_created", { contactId: "c-1", name: "Mamá" }, HORA);
  const sinConocer = foldPair(libroDesconocido.libro);
  assertEquals(Object.keys(sinConocer.debts).length, 0);
  assertEquals(libroDesconocido.libro.rejected.length, 1);
  assertEquals(libroDesconocido.libro.rejected[0].code, "unknown_kind");

  // Y `debtOut` también sabe convertir las deudas del **libro propio** (las
  // que son con un contacto): la otra parte sale con su `kind` de contacto.
  const conContacto: PersonalDebt = {
    debtId: "d-9",
    direction: "owes_me",
    counterpartyId: "c-1",
    counterpartyKind: "contact",
    amountCents: 2000,
    note: null,
    status: "open",
    createdById: "u-ana",
    createdAt: HORA,
    decidedById: null,
    decidedAt: null,
    repayments: {},
    deletedAt: null,
  };
  const salidaContacto = debtOut(conContacto, "u-ana", { "c-1": "Mamá" });
  assertEquals(salidaContacto.counterparty.kind, "contact");
  assertEquals(salidaContacto.counterparty.id, "c-1");
  assertEquals(salidaContacto.counterparty.name, "Mamá");
  assertEquals(salidaContacto.counterparty.username, null);
  assertEquals(salidaContacto.direction, "owes_me");
  assertEquals(salidaContacto.amountCents, 2000);
  assertEquals(salidaContacto.remainingCents, 2000);
});

Deno.test("la otra parte acepta o rechaza la deuda", () => {
  const { ana, bea, libro } = pareja();
  libro.append(
    "debt_created",
    { debtId: "d-1", direction: "i_owe", counterpartyId: bea.personId, amountCents: 4500 },
    HORA,
  );

  // Ana (que la creó) intenta aceptarla: no cuenta.
  libro.append("debt_accepted", { debtId: "d-1" }, HORA + 1000);
  const estado = foldPair(libro);
  assertEquals(estado.debts["d-1"].status, "pending_acceptance");
  assertEquals(libro.rejected.length, 1);
  assertEquals(libro.rejected[0].code, "cannot_decide");
  // Y el permiso dice lo mismo (ni aceptarla ni rechazarla).
  assertEquals(
    canEmitPair(estado, "debt_accepted", ana.personId, { debtId: "d-1" }),
    "cannot_decide",
  );
  assertEquals(
    canEmitPair(estado, "debt_rejected", ana.personId, { debtId: "d-1" }),
    "cannot_decide",
  );
  // Bea sí puede: es la otra parte.
  assertEquals(canEmitPair(estado, "debt_accepted", bea.personId, { debtId: "d-1" }), true);

  // Bea la acepta: cuenta.
  escribeBea(libro, bea, 1, "debt_accepted", { debtId: "d-1" }, HORA + 2000);
  const aceptada = foldPair(libro);
  const deuda = aceptada.debts["d-1"];
  assertExists(deuda);
  assertEquals(deuda.status, "open");
  assertEquals(deuda.decidedById, bea.personId);
  assert(deuda.decidedAt !== null);
  assertEquals(deuda.decidedAt, HORA + 2000);
  // Y tal y como lo ve la API: la deuda sigue sin devoluciones.
  const salida = debtOut(deuda, bea.personId, {});
  assertEquals(salida.status, "open");
  assertEquals(salida.decidedAt, new Date(HORA + 2000).toISOString());
  assertEquals(salida.repayments, []);
  assertEquals(salida.repaidCents, 0);
  assertEquals(salida.remainingCents, 4500);

  // Bea la vuelve a aceptar: no cuenta (ya no está pendiente).
  escribeBea(libro, bea, 2, "debt_accepted", { debtId: "d-1" }, HORA + 3000);
  const otra = foldPair(libro);
  assertEquals(otra.debts["d-1"].status, "open");
  assertEquals(libro.rejected.length, 2);
  assertEquals(libro.rejected.map((rechazo) => rechazo.code), [
    "cannot_decide",
    "cannot_decide",
  ]);
  assertEquals(
    canEmitPair(otra, "debt_accepted", bea.personId, { debtId: "d-1" }),
    "cannot_decide",
  );

  // Y Bea **rechaza** una deuda **nueva** (que está pendiente): la deuda sale
  // rechazada.
  libro.append(
    "debt_created",
    { debtId: "d-2", direction: "owes_me", counterpartyId: bea.personId, amountCents: 2000 },
    HORA + 4000,
  );
  escribeBea(libro, bea, 3, "debt_rejected", { debtId: "d-2" }, HORA + 5000);
  const conRechazo = foldPair(libro);
  const rechazada = conRechazo.debts["d-2"];
  assertExists(rechazada);
  assertEquals(rechazada.status, "rejected");
  assertEquals(rechazada.decidedById, bea.personId);
  assertEquals(rechazada.decidedAt, HORA + 5000);
  // Y una deuda que no existe tampoco se puede decidir.
  assertEquals(
    canEmitPair(conRechazo, "debt_accepted", bea.personId, { debtId: "d-9" }),
    "cannot_decide",
  );
  // Y al plegar, aceptar una deuda que no existe tampoco cuenta.
  libro.append("debt_accepted", { debtId: "d-9" }, HORA + 6000);
  const sinEsa = foldPair(libro);
  assertEquals(Object.hasOwn(sinEsa.debts, "d-9"), false);
  assertEquals(libro.rejected.map((rechazo) => rechazo.code), [
    "cannot_decide",
    "cannot_decide",
    "cannot_decide",
  ]);
});

Deno.test("las devoluciones las confirma el acreedor", () => {
  const { ana, bea, libro } = pareja();
  libro.append(
    "debt_created",
    { debtId: "d-1", direction: "i_owe", counterpartyId: bea.personId, amountCents: 4500 },
    HORA,
  );
  escribeBea(libro, bea, 1, "debt_accepted", { debtId: "d-1" }, HORA + 1000);

  // Ana (la deudora) registra una devolución de 20,00 €: queda **pendiente**
  // (la tiene que confirmar la acreedora).
  libro.append(
    "repayment_created",
    { repaymentId: "r-1", debtId: "d-1", amountCents: 2000, paidAt: "2026-12-01" },
    HORA + 2000,
  );

  const estado = foldPair(libro);
  const deuda = estado.debts["d-1"];
  assertExists(deuda);
  assertEquals(deuda.status, "open");
  const devolucion = deuda.repayments["r-1"];
  assertExists(devolucion);
  assertEquals(devolucion.status, "pending");
  assertEquals(devolucion.amountCents, 2000);
  assertEquals(devolucion.paidAt, "2026-12-01");
  assertEquals(devolucion.note, null);
  assertEquals(devolucion.createdById, ana.personId);
  assertEquals(devolucion.decidedById, null);
  assertEquals(devolucion.decidedAt, null);

  // Y el `Debt` de salida: una devolución pendiente **no** descuenta.
  const salida = debtOut(deuda, ana.personId, {});
  assertEquals(salida.repaidCents, 0);
  assertEquals(salida.remainingCents, 4500);
  assertEquals(salida.repayments.length, 1);
  assertEquals(salida.repayments[0].id, "r-1");
  assertEquals(salida.repayments[0].amountCents, 2000);
  assertEquals(salida.repayments[0].paidAt, "2026-12-01");
  assertEquals(salida.repayments[0].note, null);
  assertEquals(salida.repayments[0].status, "pending");
  assertEquals(salida.repayments[0].createdById, ana.personId);

  // Ana (la deudora) intenta confirmarla: no cuenta (solo decide la otra
  // parte).
  libro.append("repayment_confirmed", { debtId: "d-1", repaymentId: "r-1" }, HORA + 3000);
  const trasElIntento = foldPair(libro);
  assertEquals(trasElIntento.debts["d-1"].repayments["r-1"].status, "pending");
  assertEquals(libro.rejected.map((rechazo) => rechazo.code), ["cannot_decide"]);
  assertEquals(
    canEmitPair(trasElIntento, "repayment_confirmed", ana.personId, {
      debtId: "d-1",
      repaymentId: "r-1",
    }),
    "cannot_decide",
  );
  // Y confirmar una devolución que no existe tampoco: solo decide la otra
  // parte, y solo una devolución que exista y siga pendiente.
  assertEquals(
    canEmitPair(trasElIntento, "repayment_confirmed", bea.personId, {
      debtId: "d-1",
      repaymentId: "r-9",
    }),
    "cannot_decide",
  );

  // Bea (la acreedora) la confirma: la devolución pasa a contar.
  escribeBea(
    libro,
    bea,
    2,
    "repayment_confirmed",
    { debtId: "d-1", repaymentId: "r-1" },
    HORA + 4000,
  );
  const confirmada = foldPair(libro);
  const deudaConfirmada = confirmada.debts["d-1"];
  assertExists(deudaConfirmada);
  assertEquals(deudaConfirmada.repayments["r-1"].status, "confirmed");
  assertEquals(deudaConfirmada.repayments["r-1"].decidedById, bea.personId);
  assertEquals(deudaConfirmada.repayments["r-1"].decidedAt, HORA + 4000);
  // Quedan 45,00 € − 20,00 € = 25,00 € por pagar.
  const salidaConfirmada = debtOut(deudaConfirmada, ana.personId, {});
  assertEquals(salidaConfirmada.repaidCents, 2000);
  assertEquals(salidaConfirmada.remainingCents, 2500);
  assertEquals(salidaConfirmada.status, "open");

  // Una devolución de 50,00 € (más de lo que queda: 25,00 €): no cuenta.
  libro.append(
    "repayment_created",
    { repaymentId: "r-2", debtId: "d-1", amountCents: 5000, paidAt: "2026-12-02" },
    HORA + 5000,
  );
  const conDemasiado = foldPair(libro);
  assertEquals(Object.hasOwn(conDemasiado.debts["d-1"].repayments, "r-2"), false);
  assertEquals(libro.rejected.map((rechazo) => rechazo.code), [
    "cannot_decide",
    "repayment_too_big",
  ]);
  assertEquals(
    canEmitPair(conDemasiado, "repayment_created", ana.personId, {
      repaymentId: "r-2",
      debtId: "d-1",
      amountCents: 5000,
      paidAt: "2026-12-02",
    }),
    "repayment_too_big",
  );

  // Y una devolución en una deuda que **no** está abierta (pendiente de
  // aceptación): no cuenta.
  const otraPareja = pareja();
  otraPareja.libro.append(
    "debt_created",
    {
      debtId: "d-1",
      direction: "i_owe",
      counterpartyId: otraPareja.bea.personId,
      amountCents: 4500,
    },
    HORA,
  );
  otraPareja.libro.append(
    "repayment_created",
    { repaymentId: "r-1", debtId: "d-1", amountCents: 2000, paidAt: "2026-12-01" },
    HORA + 1000,
  );
  const sinAbrir = foldPair(otraPareja.libro);
  assertEquals(sinAbrir.debts["d-1"].status, "pending_acceptance");
  assertEquals(Object.hasOwn(sinAbrir.debts["d-1"].repayments, "r-1"), false);
  assertEquals(otraPareja.libro.rejected.map((rechazo) => rechazo.code), ["debt_not_open"]);
  assertEquals(
    canEmitPair(sinAbrir, "repayment_created", otraPareja.ana.personId, {
      repaymentId: "r-1",
      debtId: "d-1",
      amountCents: 2000,
      paidAt: "2026-12-01",
    }),
    "debt_not_open",
  );

  // Y una devolución del **acreedor** (la registra Bea): nace **confirmada** al
  // momento, sin que nadie la confirme.
  const conAcreedora = pareja();
  conAcreedora.libro.append(
    "debt_created",
    {
      debtId: "d-1",
      direction: "i_owe",
      counterpartyId: conAcreedora.bea.personId,
      amountCents: 4500,
    },
    HORA,
  );
  escribeBea(
    conAcreedora.libro,
    conAcreedora.bea,
    1,
    "debt_accepted",
    { debtId: "d-1" },
    HORA + 1000,
  );
  escribeBea(
    conAcreedora.libro,
    conAcreedora.bea,
    2,
    "repayment_created",
    { repaymentId: "r-1", debtId: "d-1", amountCents: 2000, paidAt: "2026-12-01" },
    HORA + 2000,
  );
  const delAcreedor = foldPair(conAcreedora.libro);
  const deudaDelAcreedor = delAcreedor.debts["d-1"];
  assertExists(deudaDelAcreedor);
  assertEquals(deudaDelAcreedor.repayments["r-1"].status, "confirmed");
  assertEquals(deudaDelAcreedor.repayments["r-1"].createdById, conAcreedora.bea.personId);
  const salidaDelAcreedor = debtOut(deudaDelAcreedor, conAcreedora.ana.personId, {});
  assertEquals(salidaDelAcreedor.repaidCents, 2000);
  assertEquals(salidaDelAcreedor.remainingCents, 2500);
  assertEquals(conAcreedora.libro.rejected.length, 0);

  // Y la otra parte puede **rechazar** la devolución: la devolución queda
  // rechazada y lo que queda por pagar no se mueve (una rechazada no
  // descuenta).
  const conRechazo = pareja();
  conRechazo.libro.append(
    "debt_created",
    {
      debtId: "d-1",
      direction: "i_owe",
      counterpartyId: conRechazo.bea.personId,
      amountCents: 4500,
    },
    HORA,
  );
  escribeBea(conRechazo.libro, conRechazo.bea, 1, "debt_accepted", { debtId: "d-1" }, HORA + 1000);
  conRechazo.libro.append(
    "repayment_created",
    { repaymentId: "r-1", debtId: "d-1", amountCents: 2000, paidAt: "2026-12-01" },
    HORA + 2000,
  );
  escribeBea(
    conRechazo.libro,
    conRechazo.bea,
    2,
    "repayment_rejected",
    { debtId: "d-1", repaymentId: "r-1" },
    HORA + 3000,
  );
  const rechazada = foldPair(conRechazo.libro);
  assertEquals(rechazada.debts["d-1"].repayments["r-1"].status, "rejected");
  assertEquals(rechazada.debts["d-1"].repayments["r-1"].decidedById, conRechazo.bea.personId);
  // La deuda sigue abierta y quedan los 45,00 €: una rechazada no descuenta.
  assertEquals(rechazada.debts["d-1"].status, "open");
  const salidaRechazada = debtOut(rechazada.debts["d-1"], conRechazo.ana.personId, {});
  assertEquals(salidaRechazada.repaidCents, 0);
  assertEquals(salidaRechazada.remainingCents, 4500);
  // Y el permiso: la deudora tampoco puede decidirla (la registró).
  assertEquals(
    canEmitPair(rechazada, "repayment_rejected", conRechazo.ana.personId, {
      debtId: "d-1",
      repaymentId: "r-1",
    }),
    "cannot_decide",
  );

  // Una devolución con un id que ya existe, o con un día que no vale, o con un
  // importe que no vale: no cuentan.
  const malos = pareja();
  malos.libro.append(
    "debt_created",
    {
      debtId: "d-1",
      direction: "i_owe",
      counterpartyId: malos.bea.personId,
      amountCents: 4500,
    },
    HORA,
  );
  escribeBea(malos.libro, malos.bea, 1, "debt_accepted", { debtId: "d-1" }, HORA + 1000);
  malos.libro.append(
    "repayment_created",
    { repaymentId: "r-1", debtId: "d-1", amountCents: 2000, paidAt: "2026-12-01" },
    HORA + 2000,
  );
  // El mismo id otra vez: no cuenta.
  malos.libro.append(
    "repayment_created",
    { repaymentId: "r-1", debtId: "d-1", amountCents: 1000, paidAt: "2026-12-02" },
    HORA + 3000,
  );
  // Un día que no tiene el formato "YYYY-MM-DD": no cuenta.
  malos.libro.append(
    "repayment_created",
    { repaymentId: "r-2", debtId: "d-1", amountCents: 1000, paidAt: "01-12-2026" },
    HORA + 4000,
  );
  // Un importe que no vale (con decimales): no cuenta.
  malos.libro.append(
    "repayment_created",
    { repaymentId: "r-3", debtId: "d-1", amountCents: 12.5, paidAt: "2026-12-03" },
    HORA + 5000,
  );
  // Y una devolución en una deuda que no existe: no cuenta.
  malos.libro.append(
    "repayment_created",
    { repaymentId: "r-4", debtId: "d-9", amountCents: 1000, paidAt: "2026-12-04" },
    HORA + 6000,
  );
  const conMalos = foldPair(malos.libro);
  assertEquals(Object.keys(conMalos.debts["d-1"].repayments), ["r-1"]);
  assertEquals(malos.libro.rejected.map((rechazo) => rechazo.code), [
    "validation",
    "validation",
    "validation",
    "debt_not_open",
  ]);
  assertEquals(
    canEmitPair(conMalos, "repayment_created", malos.ana.personId, {
      repaymentId: "r-1",
      debtId: "d-1",
      amountCents: 1000,
      paidAt: "2026-12-02",
    }),
    "validation",
  );
  assertEquals(
    canEmitPair(conMalos, "repayment_created", malos.ana.personId, {
      repaymentId: "r-9",
      debtId: "d-1",
      amountCents: 1000,
      paidAt: "01-12-2026",
    }),
    "validation",
  );
  assertEquals(
    canEmitPair(conMalos, "repayment_created", malos.ana.personId, {
      repaymentId: "r-9",
      debtId: "d-9",
      amountCents: 1000,
      paidAt: "2026-12-02",
    }),
    "debt_not_open",
  );

  // Y confirmar una devolución que ya está confirmada: no cuenta (lo decidido
  // no se toca).
  const yaConfirmada = pareja();
  yaConfirmada.libro.append(
    "debt_created",
    {
      debtId: "d-1",
      direction: "i_owe",
      counterpartyId: yaConfirmada.bea.personId,
      amountCents: 4500,
    },
    HORA,
  );
  escribeBea(
    yaConfirmada.libro,
    yaConfirmada.bea,
    1,
    "debt_accepted",
    { debtId: "d-1" },
    HORA + 1000,
  );
  escribeBea(
    yaConfirmada.libro,
    yaConfirmada.bea,
    2,
    "repayment_created",
    { repaymentId: "r-1", debtId: "d-1", amountCents: 2000, paidAt: "2026-12-01" },
    HORA + 2000,
  );
  escribeBea(
    yaConfirmada.libro,
    yaConfirmada.bea,
    3,
    "repayment_confirmed",
    { debtId: "d-1", repaymentId: "r-1" },
    HORA + 3000,
  );
  // Y tampoco la confirma la otra parte: una devolución que no está pendiente
  // no se vuelve a decidir (aunque no la haya registrado quien la decide).
  yaConfirmada.libro.append(
    "repayment_confirmed",
    { debtId: "d-1", repaymentId: "r-1" },
    HORA + 4000,
  );
  const noSeToca = foldPair(yaConfirmada.libro);
  assertEquals(noSeToca.debts["d-1"].repayments["r-1"].status, "confirmed");
  assertEquals(yaConfirmada.libro.rejected.map((rechazo) => rechazo.code), [
    "cannot_decide",
    "cannot_decide",
  ]);
  assertEquals(
    canEmitPair(noSeToca, "repayment_confirmed", yaConfirmada.bea.personId, {
      debtId: "d-1",
      repaymentId: "r-1",
    }),
    "cannot_decide",
  );
  assertEquals(
    canEmitPair(noSeToca, "repayment_confirmed", yaConfirmada.ana.personId, {
      debtId: "d-1",
      repaymentId: "r-1",
    }),
    "cannot_decide",
  );

  // Y cuando la deuda la crea el **acreedor** (con `"owes_me"`), el deudor es
  // la otra parte: su devolución nace pendiente y la del acreedor, confirmada.
  const alReves = pareja();
  alReves.libro.append(
    "debt_created",
    {
      debtId: "d-1",
      direction: "owes_me",
      counterpartyId: alReves.bea.personId,
      amountCents: 4500,
    },
    HORA,
  );
  escribeBea(
    alReves.libro,
    alReves.bea,
    1,
    "debt_accepted",
    { debtId: "d-1" },
    HORA + 1000,
  );
  // Bea (la deudora) devuelve 20,00 €: queda pendiente.
  escribeBea(
    alReves.libro,
    alReves.bea,
    2,
    "repayment_created",
    { repaymentId: "r-1", debtId: "d-1", amountCents: 2000, paidAt: "2026-12-01" },
    HORA + 3000,
  );
  // Y Ana (la acreedora) devuelve 5,00 €: cuenta al momento.
  alReves.libro.append(
    "repayment_created",
    {
      repaymentId: "r-3",
      debtId: "d-1",
      amountCents: 500,
      paidAt: "2026-12-02",
      note: "la cena",
    },
    HORA + 2000,
  );
  // Y otra suya del mismo día: con la misma fecha, el orden es el del id.
  alReves.libro.append(
    "repayment_created",
    { repaymentId: "r-2", debtId: "d-1", amountCents: 1000, paidAt: "2026-12-02" },
    HORA + 2000,
  );
  const alRevesEstado = foldPair(alReves.libro);
  assertEquals(alRevesEstado.debts["d-1"].repayments["r-1"].status, "pending");
  assertEquals(alRevesEstado.debts["d-1"].repayments["r-2"].status, "confirmed");
  assertEquals(alRevesEstado.debts["d-1"].repayments["r-3"].status, "confirmed");
  assertEquals(alRevesEstado.debts["d-1"].repayments["r-3"].note, "la cena");
  // Solo cuentan las del acreedor: quedan 45,00 € − 10,00 € − 5,00 € = 30,00 €.
  const salidaAlReves = debtOut(alRevesEstado.debts["d-1"], alReves.ana.personId, {});
  assertEquals(salidaAlReves.repaidCents, 1500);
  assertEquals(salidaAlReves.remainingCents, 3000);
  // Y las devoluciones salen de más antigua a más reciente (por su `at`): las
  // dos de Ana llevan la fecha más antigua, así que van **primero**, y entre
  // ellas manda el id.
  assertEquals(salidaAlReves.repayments.map((devolucion) => devolucion.id), [
    "r-2",
    "r-3",
    "r-1",
  ]);
  assertEquals(salidaAlReves.repayments[0].note, null);
  assertEquals(salidaAlReves.repayments[1].note, "la cena");
  assertEquals(salidaAlReves.repayments[2].note, null);
});

Deno.test("la deuda queda saldada cuando no queda nada", () => {
  const { ana, bea, libro } = pareja();
  libro.append(
    "debt_created",
    { debtId: "d-1", direction: "i_owe", counterpartyId: bea.personId, amountCents: 4500 },
    HORA,
  );
  escribeBea(libro, bea, 1, "debt_accepted", { debtId: "d-1" }, HORA + 1000);
  // Ana (la deudora) devuelve los 45,00 €: queda pendiente.
  libro.append(
    "repayment_created",
    { repaymentId: "r-1", debtId: "d-1", amountCents: 4500, paidAt: "2026-12-01" },
    HORA + 2000,
  );

  const pendiente = foldPair(libro);
  // Una devolución pendiente no cuenta: la deuda sigue abierta y quedan los
  // 45,00 €.
  assertEquals(pendiente.debts["d-1"].status, "open");
  assertEquals(debtOut(pendiente.debts["d-1"], ana.personId, {}).remainingCents, 4500);

  // Bea (la acreedora) la confirma: ya no queda nada por pagar y la deuda queda
  // **saldada**.
  escribeBea(
    libro,
    bea,
    2,
    "repayment_confirmed",
    { debtId: "d-1", repaymentId: "r-1" },
    HORA + 3000,
  );
  const saldada = foldPair(libro);
  const deuda = saldada.debts["d-1"];
  assertExists(deuda);
  assertEquals(deuda.status, "settled");
  const salida = debtOut(deuda, ana.personId, {});
  assertEquals(salida.status, "settled");
  assertEquals(salida.repaidCents, 4500);
  assertEquals(salida.remainingCents, 0);

  // Y lo mismo con la devolución del acreedor (cuenta al momento): con los
  // 45,00 € confirmados la deuda queda saldada sin que nadie la confirme.
  const conAcreedora = pareja();
  conAcreedora.libro.append(
    "debt_created",
    {
      debtId: "d-1",
      direction: "i_owe",
      counterpartyId: conAcreedora.bea.personId,
      amountCents: 4500,
    },
    HORA,
  );
  escribeBea(
    conAcreedora.libro,
    conAcreedora.bea,
    1,
    "debt_accepted",
    { debtId: "d-1" },
    HORA + 1000,
  );
  escribeBea(
    conAcreedora.libro,
    conAcreedora.bea,
    2,
    "repayment_created",
    { repaymentId: "r-1", debtId: "d-1", amountCents: 4500, paidAt: "2026-12-01" },
    HORA + 2000,
  );
  const delAcreedor = foldPair(conAcreedora.libro);
  assertEquals(delAcreedor.debts["d-1"].status, "settled");
  assertEquals(debtOut(delAcreedor.debts["d-1"], conAcreedora.ana.personId, {}).remainingCents, 0);
});

Deno.test("plegar el libro de pareja no muta el estado que recibe", () => {
  const ana = createPerson();
  const bea = createPerson();
  const libro = new LibroQueGuardaLosEstados(
    pairBookName(ana.personId, bea.personId),
    ana.personId,
    "d1",
    ana.signingPublicKey,
    ana.signingKey,
    { [bea.personId]: bea.signingPublicKey },
  );
  libro.append(
    "debt_created",
    { debtId: "d-1", direction: "i_owe", counterpartyId: bea.personId, amountCents: 4500 },
    HORA,
  );
  escribeBea(libro, bea, 1, "debt_accepted", { debtId: "d-1" }, HORA + 1000);

  const estado = foldPair(libro);

  // Dos sucesos: el reductor recibió el estado de partida y el del primer
  // suceso.
  assertEquals(libro.recibidos.length, 2);
  const inicial = libro.recibidos[0];
  const trasLaDeuda = libro.recibidos[1];

  // El estado que devuelve el plegado es **otro** que el de partida (y el mapa
  // que ha cambiado, el de las deudas, también es nuevo).
  assert(estado !== inicial);
  assert(estado.debts !== inicial.debts);
  // Y es **otro** que el que tenía delante en el último suceso.
  assert(estado !== trasLaDeuda);
  assert(trasLaDeuda !== inicial);
  assert(trasLaDeuda.debts !== inicial.debts);

  // El estado de partida sigue como estaba: sin deudas (si el reductor lo
  // tocara, aquí aparecerían).
  assertEquals(inicial, { contacts: {}, debts: {} });
  // Y el del primer suceso solo tiene la deuda, **sin decidir**: si el
  // reductor tocara la deuda al plegar la aceptación, aquí saldría ya
  // aceptada.
  assertEquals(Object.keys(trasLaDeuda.debts), ["d-1"]);
  assertEquals(trasLaDeuda.debts["d-1"].status, "pending_acceptance");
});

import { assert, assertEquals, assertExists } from "@std/assert";
import {
  Book,
  canEmitPersonal,
  contactOut,
  createPerson,
  emptyPersonalState,
  foldMe,
  NOOP,
} from "../mod.ts";
import type { FoldContext, PersonalState, Reducer } from "../mod.ts";

// El libro propio (`me`): los contactos y las deudas con un contacto.
// Sin servidor y sin red: todo va contra el `Book` en memoria.

/** La hora de los sucesos: la del evento, no la del equipo. */
const HORA = 1_700_000_000_000;

/** Un nombre de 80 caracteres: el máximo que vale. */
const NOMBRE_DE_80 =
  "12345678901234567890123456789012345678901234567890123456789012345678901234567890";

/** El mismo nombre con uno más: 81, y ya no vale. */
const NOMBRE_DE_81 = NOMBRE_DE_80 + "1";

/**
 * El libro propio de Ana (el `me`).
 *
 * Lo firma ella con su clave de verdad (los 32 bytes de su `signingKey`): sin
 * ellos el `Book` no puede firmar lo que Ana escribe. El autor es `"u-ana"`
 * (la dueña del libro) y el aparato es `"d1"`.
 */
function libroDeAna(): Book {
  const ana = createPerson();
  return new Book("me:u-ana", "u-ana", "d1", ana.signingPublicKey, ana.signingKey);
}

/**
 * Un libro que **guarda** los estados que su reductor va recibiendo.
 *
 * Esos estados son los que el reductor ha tenido delante en cada suceso: si el
 * reductor **tocara** el que le dan en vez de devolver otro, el estado de antes
 * se vería cambiado (y el plegado devolvería el mismo objeto que le dieron).
 */
class LibroQueGuardaLosEstados extends Book {
  /** Los estados que ha recibido el reductor, uno por suceso. */
  readonly recibidos: unknown[] = [];

  override fold<S>(reducer: Reducer<S>, initial: S, ctx?: FoldContext): S {
    return super.fold(
      (estado, evento, contexto) => {
        this.recibidos.push(estado);
        return reducer(estado, evento, contexto);
      },
      initial,
      ctx,
    );
  }
}

/** El libro propio de Ana que **guarda** los estados que recibe el reductor. */
function libroDeAnaQueGuarda(): LibroQueGuardaLosEstados {
  const ana = createPerson();
  return new LibroQueGuardaLosEstados(
    "me:u-ana",
    "u-ana",
    "d1",
    ana.signingPublicKey,
    ana.signingKey,
  );
}

/** El libro propio de Ana con dos contactos: «Mamá» (`c-1`) y «Papá» (`c-2`). */
function libroConDosContactos(): Book {
  const libro = libroDeAna();
  libro.append("contact_created", { contactId: "c-1", name: "Mamá" }, HORA);
  libro.append("contact_created", { contactId: "c-2", name: "Papá" }, HORA + 1000);
  return libro;
}

Deno.test("los contactos viven en el libro propio", () => {
  // El estado de partida: sin contactos y sin deudas.
  const vacio = emptyPersonalState();
  assertEquals(vacio, { contacts: {}, debts: {} });
  // Y cada llamada da un estado **nuevo**: el de antes no se toca nunca.
  assert(emptyPersonalState() !== vacio);

  const libro = libroDeAna();
  // Ana (la dueña del libro `me`) escribe un contacto.
  libro.append("contact_created", { contactId: "c-1", name: "Mamá" }, HORA);

  const estado = foldMe(libro);
  assertEquals(Object.keys(estado.contacts).length, 1);
  const contacto = estado.contacts["c-1"];
  assertExists(contacto);
  assertEquals(contacto.contactId, "c-1");
  assertEquals(contacto.name, "Mamá");
  assertEquals(contacto.deletedAt, null);
  assertEquals(libro.rejected.length, 0);

  // Y tal y como lo ve la API: el id, el nombre y la fecha en ISO.
  const salida = contactOut(contacto);
  assertEquals(salida.id, "c-1");
  assertEquals(salida.name, "Mamá");
  assertEquals(salida.createdAt, "2023-11-14T22:13:20.000Z");
  assert(typeof salida.createdAt === "string");

  // Un segundo contacto: los dos están.
  libro.append("contact_created", { contactId: "c-2", name: "Papá" }, HORA + 1000);
  const conDos = foldMe(libro);
  assertEquals(Object.keys(conDos.contacts).length, 2);
  assertEquals(conDos.contacts["c-2"].name, "Papá");
  assertEquals(conDos.contacts["c-2"].deletedAt, null);

  // Un nombre vacío: el evento no cuenta.
  const libroVacio = libroDeAna();
  libroVacio.append("contact_created", { contactId: "c-1", name: "" }, HORA);
  const sinNombre = foldMe(libroVacio);
  assertEquals(Object.keys(sinNombre.contacts).length, 0);
  assertEquals(libroVacio.rejected.length, 1);
  assertEquals(libroVacio.rejected[0].code, "validation");

  // Un nombre de 81 caracteres: tampoco vale.
  const libroLargo = libroDeAna();
  libroLargo.append("contact_created", { contactId: "c-1", name: NOMBRE_DE_81 }, HORA);
  const sinNombreLargo = foldMe(libroLargo);
  assertEquals(Object.keys(sinNombreLargo.contacts).length, 0);
  assertEquals(libroLargo.rejected.length, 1);
  assertEquals(libroLargo.rejected[0].code, "validation");

  // Uno de 80 (el máximo que vale) sí cuenta.
  const libroAlLimite = libroDeAna();
  libroAlLimite.append("contact_created", { contactId: "c-1", name: NOMBRE_DE_80 }, HORA);
  const conNombreLargo = foldMe(libroAlLimite);
  assertEquals(Object.keys(conNombreLargo.contacts).length, 1);
  assertEquals(libroAlLimite.rejected.length, 0);

  // Un `contactId` que ya existe: el evento no cuenta (el id tiene que ser
  // nuevo). El segundo contacto **no** pisa el primero: no entra en el estado.
  const libroRepetido = libroDeAna();
  libroRepetido.append("contact_created", { contactId: "c-1", name: "Mamá" }, HORA);
  libroRepetido.append("contact_created", { contactId: "c-1", name: "Papá" }, HORA + 1000);
  const conIdRepetido = foldMe(libroRepetido);
  assertEquals(Object.keys(conIdRepetido.contacts).length, 1);
  // El que sigue en pie es el primero: el segundo no ha cambiado nada.
  assertEquals(conIdRepetido.contacts["c-1"].name, "Mamá");
  assertEquals(libroRepetido.rejected.length, 1);
  assertEquals(libroRepetido.rejected[0].code, "validation");
  // Y el permiso: con un id que ya existe tampoco vale.
  assertEquals(
    canEmitPersonal(conIdRepetido, "contact_created", "u-ana", { contactId: "c-1", name: "Papá" }),
    "validation",
  );

  // Un suceso de un tipo que este reductor no conoce: no cuenta.
  const libroDesconocido = libroDeAna();
  libroDesconocido.append("repayment_created", { repaymentId: "r-1" }, HORA);
  const sinConocer = foldMe(libroDesconocido);
  assertEquals(Object.keys(sinConocer.contacts).length, 0);
  assertEquals(libroDesconocido.rejected.length, 1);
  assertEquals(libroDesconocido.rejected[0].code, "unknown_kind");
  // Y el permiso de un suceso que este reductor no conoce: que lo valide otro.
  assertEquals(canEmitPersonal(estado, "repayment_created", "u-ana", {}), true);
});

Deno.test("un contacto con el mismo nombre no se puede crear", () => {
  const libro = libroDeAna();
  libro.append("contact_created", { contactId: "c-1", name: "Mamá" }, HORA);
  // Otro contacto con el mismo nombre: no cuenta.
  libro.append("contact_created", { contactId: "c-2", name: "Mamá" }, HORA + 1000);

  const estado = foldMe(libro);
  // Solo el primero: el segundo no cuenta.
  assertEquals(Object.keys(estado.contacts).length, 1);
  assertEquals(estado.contacts["c-1"].name, "Mamá");
  assertEquals(Object.hasOwn(estado.contacts, "c-2"), false);
  assertEquals(libro.rejected.length, 1);
  assertEquals(libro.rejected[0].code, "contact_exists");

  // Y el permiso: con el mismo nombre (y otro id) tampoco vale.
  assertEquals(
    canEmitPersonal(estado, "contact_created", "u-ana", { contactId: "c-3", name: "Mamá" }),
    "contact_exists",
  );
  // Pero con otro nombre sí.
  assertEquals(
    canEmitPersonal(estado, "contact_created", "u-ana", { contactId: "c-3", name: "Tía" }),
    true,
  );
});

Deno.test("un contacto con deudas no se puede borrar", () => {
  const libro = libroDeAna();
  libro.append("contact_created", { contactId: "c-1", name: "Mamá" }, HORA);
  libro.append(
    "debt_created",
    { debtId: "d-1", direction: "owes_me", counterpartyId: "c-1", amountCents: 4500 },
    HORA + 1000,
  );

  // La deuda con el contacto: nace abierta, con lo que se le debe.
  const conDeuda = foldMe(libro);
  const deuda = conDeuda.debts["d-1"];
  assertExists(deuda);
  assertEquals(deuda.status, "open");
  assertEquals(deuda.amountCents, 4500);
  assertEquals(deuda.counterpartyId, "c-1");
  assertEquals(deuda.repayments, {});
  assertEquals(libro.rejected.length, 0);

  // Borrar el contacto con deudas: no cuenta.
  libro.append("contact_deleted", { contactId: "c-1" }, HORA + 2000);
  const estado = foldMe(libro);
  const sigue = estado.contacts["c-1"];
  assertExists(sigue);
  assertEquals(sigue.deletedAt, null);
  assertEquals(Object.hasOwn(estado.debts, "d-1"), true);
  assertEquals(libro.rejected.length, 1);
  assertEquals(libro.rejected[0].code, "contact_has_debts");

  // Y el permiso: con deudas tampoco vale.
  assertEquals(
    canEmitPersonal(estado, "contact_deleted", "u-ana", { contactId: "c-1" }),
    "contact_has_debts",
  );

  // Un contacto sin deudas sí se borra.
  libro.append("contact_created", { contactId: "c-2", name: "Papá" }, HORA + 3000);
  libro.append("contact_deleted", { contactId: "c-2" }, HORA + 4000);
  const trasBorrar = foldMe(libro);
  const papa = trasBorrar.contacts["c-2"];
  assertExists(papa);
  assert(papa.deletedAt !== null);
  // El único rechazo es el del contacto con deudas: el del que no tiene, no.
  assertEquals(libro.rejected.length, 1);
  assertEquals(libro.rejected[0].event.data.contactId, "c-1");

  // Borrar un contacto que no existe: no cuenta.
  const libroSinEse = libroDeAna();
  libroSinEse.append("contact_deleted", { contactId: "c-9" }, HORA);
  const sinEl = foldMe(libroSinEse);
  assertEquals(Object.hasOwn(sinEl.contacts, "c-9"), false);
  assertEquals(libroSinEse.rejected.length, 1);
  assertEquals(libroSinEse.rejected[0].code, "contact_not_found");
  // Y el permiso: un contacto que no existe no se puede borrar.
  assertEquals(
    canEmitPersonal(sinEl, "contact_deleted", "u-ana", { contactId: "c-9" }),
    "contact_not_found",
  );

  // Borrar dos veces el mismo contacto: el segundo borrado **no tiene efecto**
  // (no es un rechazo: el contacto ya estaba borrado, así que es un noop).
  const libroDosVeces = libroDeAna();
  libroDosVeces.append("contact_created", { contactId: "c-2", name: "Papá" }, HORA);
  libroDosVeces.append("contact_deleted", { contactId: "c-2" }, HORA + 1000);
  libroDosVeces.append("contact_deleted", { contactId: "c-2" }, HORA + 2000);
  const borradoDosVeces = foldMe(libroDosVeces);
  // El que sigue en pie es el del **primer** borrado (su fecha): el segundo no
  // ha cambiado nada.
  assertEquals(borradoDosVeces.contacts["c-2"].deletedAt, HORA + 1000);
  assertEquals(libroDosVeces.rejected.length, 0);
  assertEquals(libroDosVeces.noops.length, 1);
  // Y el permiso: un contacto ya borrado no se puede volver a borrar.
  assertEquals(
    canEmitPersonal(borradoDosVeces, "contact_deleted", "u-ana", { contactId: "c-2" }),
    NOOP,
  );
});

Deno.test("un contacto se puede renombrar", () => {
  // Renombrar un contacto: en el estado, su nombre cambia.
  const libro = libroConDosContactos();
  libro.append("contact_renamed", { contactId: "c-1", name: "Mamá de Ana" }, HORA + 2000);
  const estado = foldMe(libro);
  assertEquals(estado.contacts["c-1"].name, "Mamá de Ana");
  assertEquals(estado.contacts["c-2"].name, "Papá");
  assertEquals(estado.contacts["c-1"].deletedAt, null);
  assertEquals(libro.rejected.length, 0);

  // Y el permiso: con un nombre libre sí puede.
  assertEquals(
    canEmitPersonal(estado, "contact_renamed", "u-ana", { contactId: "c-1", name: "Mamá de Beto" }),
    true,
  );

  // Renombrar a un nombre que **otro** contacto ya usa: no cuenta.
  const libroDuplicado = libroConDosContactos();
  libroDuplicado.append("contact_renamed", { contactId: "c-1", name: "Papá" }, HORA + 2000);
  const sinDuplicado = foldMe(libroDuplicado);
  assertEquals(sinDuplicado.contacts["c-1"].name, "Mamá");
  assertEquals(libroDuplicado.rejected.length, 1);
  assertEquals(libroDuplicado.rejected[0].code, "contact_exists");
  assertEquals(
    canEmitPersonal(sinDuplicado, "contact_renamed", "u-ana", { contactId: "c-1", name: "Papá" }),
    "contact_exists",
  );

  // Renombrar un contacto que no existe: no cuenta.
  const libroSinEse = libroConDosContactos();
  libroSinEse.append("contact_renamed", { contactId: "c-9", name: "Tía" }, HORA + 2000);
  const sinEl = foldMe(libroSinEse);
  assertEquals(Object.hasOwn(sinEl.contacts, "c-9"), false);
  assertEquals(libroSinEse.rejected.length, 1);
  assertEquals(libroSinEse.rejected[0].code, "contact_not_found");
  assertEquals(
    canEmitPersonal(sinEl, "contact_renamed", "u-ana", { contactId: "c-9", name: "Tía" }),
    "contact_not_found",
  );

  // Renombrar con un nombre que no vale (vacío, de 81 o con espacios de sobra):
  // no cuenta.
  for (const nombre of ["", NOMBRE_DE_81, " Mamá "]) {
    const libroMalo = libroConDosContactos();
    libroMalo.append("contact_renamed", { contactId: "c-1", name: nombre }, HORA + 2000);
    const sinNombre = foldMe(libroMalo);
    assertEquals(sinNombre.contacts["c-1"].name, "Mamá");
    assertEquals(libroMalo.rejected.length, 1);
    assertEquals(libroMalo.rejected[0].code, "validation");
    assertEquals(
      canEmitPersonal(sinNombre, "contact_renamed", "u-ana", { contactId: "c-1", name: nombre }),
      "validation",
    );
  }

  // Renombrar un contacto **borrado**: no cuenta (un contacto borrado ya no
  // está: de él no hay nada que renombrar).
  const libroBorrado = libroDeAna();
  libroBorrado.append("contact_created", { contactId: "c-1", name: "Mamá" }, HORA);
  libroBorrado.append("contact_deleted", { contactId: "c-1" }, HORA + 1000);
  libroBorrado.append("contact_renamed", { contactId: "c-1", name: "Tía" }, HORA + 2000);
  const sinRenombrar = foldMe(libroBorrado);
  assertEquals(sinRenombrar.contacts["c-1"].name, "Mamá");
  assertEquals(libroBorrado.rejected.length, 1);
  assertEquals(libroBorrado.rejected[0].code, "contact_not_found");
  assertEquals(
    canEmitPersonal(sinRenombrar, "contact_renamed", "u-ana", { contactId: "c-1", name: "Tía" }),
    "contact_not_found",
  );

  // Renombrar al mismo nombre: no tiene efecto (no es un rechazo, es un noop).
  const libroIgual = libroConDosContactos();
  libroIgual.append("contact_renamed", { contactId: "c-1", name: "Mamá" }, HORA + 2000);
  const igual = foldMe(libroIgual);
  assertEquals(igual.contacts["c-1"].name, "Mamá");
  assertEquals(libroIgual.rejected.length, 0);
  assertEquals(libroIgual.noops.length, 1);
  assertEquals(
    canEmitPersonal(igual, "contact_renamed", "u-ana", { contactId: "c-1", name: "Mamá" }),
    NOOP,
  );
});

Deno.test("plegar el libro propio no muta el estado que recibe", () => {
  const libro = libroDeAnaQueGuarda();
  libro.append("contact_created", { contactId: "c-1", name: "Mamá" }, HORA);
  libro.append(
    "debt_created",
    { debtId: "d-1", direction: "owes_me", counterpartyId: "c-1", amountCents: 4500 },
    HORA + 1000,
  );

  const estado = foldMe(libro);

  // Dos sucesos: el reductor recibió el estado de partida y el del primer suceso.
  assertEquals(libro.recibidos.length, 2);
  const inicial = libro.recibidos[0] as PersonalState;
  const trasElContacto = libro.recibidos[1] as PersonalState;

  // El estado que devuelve el plegado es **otro** que el de partida (y el mapa
  // que ha cambiado, el de los contactos, también es nuevo).
  assert(estado !== inicial);
  assert(estado.contacts !== inicial.contacts);
  assert(estado.debts !== inicial.debts);
  // Y es **otro** que el que tenía delante en el último suceso: ese también
  // devolvió un estado nuevo en vez de tocar el suyo.
  assert(estado !== trasElContacto);

  // Y el del primer suceso es **otro** que el de partida: el reductor devuelve
  // un estado nuevo en vez de tocar el que le dan. (El mapa que no cambia, el de
  // las deudas, se arrastra tal cual: lo que no se toca no hace falta copiarlo.)
  assert(trasElContacto !== inicial);
  assert(trasElContacto.contacts !== inicial.contacts);

  // El estado de partida sigue como estaba: sin contactos y sin deudas (si el
  // reductor lo tocara, aquí aparecerían).
  assertEquals(inicial, { contacts: {}, debts: {} });

  // Y el del primer suceso solo tiene el contacto: la deuda todavía no se ha
  // plegado (si el reductor tocara el mapa de las deudas, ya aparecería).
  assertEquals(Object.keys(trasElContacto.contacts), ["c-1"]);
  assertEquals(Object.keys(trasElContacto.debts), []);
});

Deno.test("una deuda con un contacto nace abierta", () => {
  const libro = libroDeAna();
  libro.append("contact_created", { contactId: "c-1", name: "Mamá" }, HORA);
  libro.append(
    "debt_created",
    { debtId: "d-1", direction: "owes_me", counterpartyId: "c-1", amountCents: 4500 },
    HORA + 1000,
  );

  const estado = foldMe(libro);
  const deuda = estado.debts["d-1"];
  assertExists(deuda);
  // Nace **abierta** (no pendiente de que la acepte nadie: un contacto no
  // puede aceptarla).
  assertEquals(deuda.status, "open");
  assertEquals(deuda.direction, "owes_me");
  assertEquals(deuda.amountCents, 4500);
  assertEquals(deuda.note, null);
  assertEquals(deuda.createdById, "u-ana");
  assertEquals(deuda.repayments, {});
  assertEquals(deuda.deletedAt, null);
  // La otra parte es el contacto.
  assertEquals(deuda.counterpartyId, "c-1");
  assertEquals(deuda.counterpartyKind, "contact");
  assertEquals(libro.rejected.length, 0);

  // Una deuda con alguien que no es un contacto: no cuenta.
  const libroSinContacto = libroDeAna();
  libroSinContacto.append(
    "debt_created",
    { debtId: "d-1", direction: "owes_me", counterpartyId: "nadie", amountCents: 4500 },
    HORA,
  );
  const sinContacto = foldMe(libroSinContacto);
  assertEquals(Object.keys(sinContacto.debts).length, 0);
  assertEquals(libroSinContacto.rejected.length, 1);
  assertEquals(libroSinContacto.rejected[0].code, "contact_not_found");

  // Un importe que no vale (ni 0, ni -1, ni con decimales): no cuenta.
  for (const importe of [0, -1, 12.5]) {
    const libroImporte = libroDeAna();
    libroImporte.append("contact_created", { contactId: "c-1", name: "Mamá" }, HORA);
    libroImporte.append(
      "debt_created",
      { debtId: "d-1", direction: "owes_me", counterpartyId: "c-1", amountCents: importe },
      HORA + 1000,
    );
    const sinImporte = foldMe(libroImporte);
    assertEquals(Object.keys(sinImporte.debts).length, 0);
    assertEquals(libroImporte.rejected.length, 1);
    assertEquals(libroImporte.rejected[0].code, "validation");
  }

  // Un `debtId` que ya existe: el evento no cuenta (el id tiene que ser
  // nuevo). La deuda que sigue en pie es la primera: el importe no cambia.
  const libroRepetido = libroDeAna();
  libroRepetido.append("contact_created", { contactId: "c-1", name: "Mamá" }, HORA);
  libroRepetido.append(
    "debt_created",
    { debtId: "d-1", direction: "owes_me", counterpartyId: "c-1", amountCents: 4500 },
    HORA + 1000,
  );
  libroRepetido.append(
    "debt_created",
    { debtId: "d-1", direction: "i_owe", counterpartyId: "c-1", amountCents: 2000 },
    HORA + 2000,
  );
  const conIdRepetido = foldMe(libroRepetido);
  assertEquals(Object.keys(conIdRepetido.debts).length, 1);
  assertEquals(conIdRepetido.debts["d-1"].amountCents, 4500);
  assertEquals(libroRepetido.rejected.length, 1);
  assertEquals(libroRepetido.rejected[0].code, "validation");
  // Y el permiso: con un id que ya existe tampoco vale.
  assertEquals(
    canEmitPersonal(conIdRepetido, "debt_created", "u-ana", {
      debtId: "d-1",
      direction: "i_owe",
      counterpartyId: "c-1",
      amountCents: 2000,
    }),
    "validation",
  );

  // Una dirección que no vale (ni "i_owe" ni "owes_me"): no cuenta.
  const libroDireccion = libroDeAna();
  libroDireccion.append("contact_created", { contactId: "c-1", name: "Mamá" }, HORA);
  libroDireccion.append(
    "debt_created",
    { debtId: "d-1", direction: "xxx", counterpartyId: "c-1", amountCents: 4500 },
    HORA + 1000,
  );
  const sinDireccion = foldMe(libroDireccion);
  assertEquals(Object.keys(sinDireccion.debts).length, 0);
  assertEquals(libroDireccion.rejected.length, 1);
  assertEquals(libroDireccion.rejected[0].code, "validation");
  // Y el permiso: con una dirección que no vale tampoco vale.
  assertEquals(
    canEmitPersonal(sinDireccion, "debt_created", "u-ana", {
      debtId: "d-2",
      direction: "xxx",
      counterpartyId: "c-1",
      amountCents: 4500,
    }),
    "validation",
  );
});

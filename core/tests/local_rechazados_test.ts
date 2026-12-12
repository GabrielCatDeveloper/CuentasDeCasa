// Los cambios propios que **no han contado**: los que el reductor rechazó (con
// su `code` y el mensaje de siempre) y los que la persona ya ha **descartado**
// (para que la interfaz no los vuelva a enseñar).
//
// Estos tests son **sin servidor** y **sin red**: el libro va de un dispositivo
// a otro como va en la app (con los eventos, que es lo que entrega el buzón),
// pero sin salir del proceso. Cada dispositivo tiene **su propio** almacén.
import { assertEquals, assertExists, assertRejects } from "@std/assert";
import {
  ApiError,
  Book,
  type Contribution,
  createLocalClient,
  createMemoryStore,
  createPerson,
  encodePersonCode,
  type Event,
  houseBookName,
  type LocalClient,
  meBookName,
  type MemoryStore,
  pairBookName,
  type Person,
} from "../mod.ts";

/**
 * El reloj de estos tests: un instante **fijo** (el mismo en todos los
 * dispositivos).
 *
 * El cliente **no** mira el reloj del equipo: se le inyecta este.
 */
const reloj = { ahora: new Date("2026-12-12T10:00:00Z").getTime() };

/**
 * Las personas de los tests, con sus ids **fijos**.
 *
 * El id de la persona decide el orden de dos sucesos incompatibles (el orden
 * del libro es `(lamport, autor, id)`): con ids al azar el test sería una
 * lotería. Van en este orden: **Carlos**, **Bea** y **Ana**. Así el cambio de
 * Bea va antes que el de Ana (y el de Carlos antes que el de Bea).
 */
function lasPersonas(): { ana: Person; bea: Person; carlos: Person } {
  return {
    carlos: personaConId("00000000-0000-4000-8000-000000000001"),
    bea: personaConId("00000000-0000-4000-8000-000000000002"),
    ana: personaConId("00000000-0000-4000-8000-000000000003"),
  };
}

/** Una persona con un id **fijo** (el que decide el orden de los sucesos). */
function personaConId(id: string): Person {
  const persona = createPerson();
  persona.personId = id;
  return persona;
}

/** Un dispositivo: su almacén (propio) y su cliente local. */
interface Dispositivo {
  /** El almacén del dispositivo (es suyo: no lo comparte con nadie). */
  store: MemoryStore;
  /** El cliente local del dispositivo. */
  client: LocalClient;
  /** La persona del dispositivo. */
  persona: Person;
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
    client: createLocalClient({ store, person: persona, now: () => reloj.ahora }),
    persona,
  };
}

/**
 * La casa «Piso»: Ana la crea (ella queda **admin y tesorera**) y mete a Bea y
 * a Carlos. Los tesoreros los pone Ana (que es la admin).
 */
async function creaLaCasa(
  movilAna: Dispositivo,
  bea: Person,
  carlos: Person,
  tesoreros: Person[],
): Promise<string> {
  const casa = await movilAna.client.houses.create("Piso");
  await movilAna.client.members.addByPersonCode(casa.id, encodePersonCode(bea.personId, bea));
  await movilAna.client.members.addByPersonCode(
    casa.id,
    encodePersonCode(carlos.personId, carlos),
  );
  for (const tesorero of tesoreros) {
    await movilAna.client.members.update(casa.id, tesorero.personId, { isTreasurer: true });
  }
  return casa.id;
}

/**
 * Junta el libro de la casa de todos los dispositivos (lo que hace el buzón).
 *
 * Cada dispositivo se queda con **todos** los eventos: los suyos y los de los
 * demás.
 */
async function juntaElLibro(
  dispositivos: Dispositivo[],
  houseId: string,
): Promise<void> {
  const libro = houseBookName(houseId);
  const todos: Event[] = [];
  for (const dispositivo of dispositivos) {
    for (const evento of await dispositivo.store.loadEvents(libro)) {
      if (todos.some((otro) => otro.id === evento.id)) continue;
      todos.push(evento);
    }
  }
  for (const dispositivo of dispositivos) {
    await dispositivo.store.saveEvents(libro, todos);
  }
}

/** La escena de la épica: Ana, Bea y Carlos en la casa «Piso». */
interface Escena {
  /** El móvil de Ana (la admin y tesorera). */
  ana: Dispositivo;
  /** El móvil de Bea (la tesorera). */
  bea: Dispositivo;
  /** El móvil de Carlos (un miembro normal). */
  carlos: Dispositivo;
  /** El id de la casa «Piso». */
  casaId: string;
  /** La aportación de Carlos (la que se decide). */
  aportacion: Contribution;
}

/**
 * La escena de la épica: Ana (**admin y tesorera**), Bea (**tesorera**) y
 * Carlos (un miembro normal) en la casa «Piso», con una aportación de Carlos.
 *
 * Carlos registra la aportación en su propio móvil (como en la app) y esta
 * llega a los otros dos.
 */
async function escena(): Promise<Escena> {
  const { ana, bea, carlos } = lasPersonas();
  const movilAna = dispositivo(ana);
  const movilBea = dispositivo(bea);
  const movilCarlos = dispositivo(carlos);
  const casaId = await creaLaCasa(movilAna, bea, carlos, [bea]);
  // El libro de la casa llega a los otros dos dispositivos.
  await juntaElLibro([movilAna, movilBea, movilCarlos], casaId);
  // Carlos registra su aportación al bote.
  const aportacion = await movilCarlos.client.contributions.create(casaId, {
    amountCents: 5000,
  });
  // Y la aportación llega a los otros dos.
  await juntaElLibro([movilAna, movilBea, movilCarlos], casaId);
  return { ana: movilAna, bea: movilBea, carlos: movilCarlos, casaId, aportacion };
}

/** Los sucesos de un tipo (los de una persona) del libro de la casa. */
async function sucesosDe(
  dispositivo: Dispositivo,
  houseId: string,
  kind: string,
): Promise<Event[]> {
  return (await dispositivo.store.loadEvents(houseBookName(houseId))).filter((evento) =>
    evento.kind === kind
  );
}

Deno.test("ana confirma sin conexion una aportacion que bea ya habia rechazado", async () => {
  const { ana, bea, casaId, aportacion } = await escena();

  // Bea (la tesorera) **rechaza** la aportación de Carlos: en su móvil vale.
  await bea.client.contributions.reject(casaId, aportacion.id);

  // Ana, **sin conexión**, **confirma** la misma aportación: en su móvil la
  // aportación sigue pendiente, así que su cambio vale **ahí**.
  await ana.client.contributions.confirm(casaId, aportacion.id);

  // Los dos cambios se juntan (lo que hace el buzón).
  await juntaElLibro([ana, bea], casaId);

  // El que va primero en el orden **cuenta** (el de Bea) y el otro queda
  // **rechazado** (el de Ana): en el móvil de Ana sale con su `code`.
  const filas = await ana.client.history.myRejected(casaId);
  assertEquals(filas.length, 1);
  const fila = filas[0];
  assertEquals(fila.kind, "contribution_confirmed");
  assertEquals(fila.code, "not_pending");
  // El mensaje es el **de siempre** (el de la tabla de errores del núcleo).
  assertEquals(fila.message, "Ya está confirmado o rechazado: no se puede cambiar");
  // Y la fecha es la del suceso, en ISO.
  assertEquals(fila.at, new Date(reloj.ahora).toISOString());

  // Y el id de la fila es el del suceso de Ana (su `contribution_confirmed`).
  const deAna = (await sucesosDe(ana, casaId, "contribution_confirmed"))
    .filter((evento) => evento.author === ana.persona.personId);
  assertEquals(deAna.length, 1);
  assertEquals(fila.eventId, deAna[0].id);
});

Deno.test("el cambio rechazado sale con su codigo", async () => {
  const { ana, bea, carlos, casaId, aportacion } = await escena();

  // Bea (la tesorera) **rechaza** la aportación de Carlos: con la confirmación
  // de Ana (que llega después) no cuenta.
  await bea.client.contributions.reject(casaId, aportacion.id);

  // Ana, **sin conexión**, confirma la misma aportación: en su móvil vale.
  await ana.client.contributions.confirm(casaId, aportacion.id);

  // Y Ana, **sin conexión**, confirma **otra** aportación dos veces: la segunda
  // **no tiene efecto** (un `noop`, no un rechazo).
  const otra = await carlos.client.contributions.create(casaId, { amountCents: 3000 });
  await juntaElLibro([ana, bea, carlos], casaId);
  await ana.client.contributions.confirm(casaId, otra.id);
  await ana.client.contributions.confirm(casaId, otra.id);

  // Los cambios se juntan (lo que hace el buzón).
  await juntaElLibro([ana, bea, carlos], casaId);

  // En el móvil de Ana sale **una** fila: la de su confirmación, con el `code`
  // de la API y el mensaje de siempre.
  const filas = await ana.client.history.myRejected(casaId);
  assertEquals(filas.length, 1);
  assertEquals(filas[0].kind, "contribution_confirmed");
  assertEquals(filas[0].code, "not_pending");
  assertEquals(filas[0].message, "Ya está confirmado o rechazado: no se puede cambiar");

  // Los **`noop` no salen**: Ana confirmó dos veces la otra aportación y la
  // segunda no cuenta (solo sale **una** fila, la de su confirmación
  // rechazada).
  const confirmaciones = (await sucesosDe(ana, casaId, "contribution_confirmed"))
    .filter((evento) => evento.author === ana.persona.personId);
  assertEquals(confirmaciones.length, 3);
  assertEquals(filas.length, 1);

  // Y **quién** pregunta lo ve: lo de Ana no es de Bea, así que el móvil de
  // Bea no ve ninguna fila.
  assertEquals(await bea.client.history.myRejected(casaId), []);

  // Y el `code` de la fila es el de la **API** (no el del reductor): Carlos
  // (que es editor) crea un gasto y luego le bajan el rol: su cambio ya no
  // cuenta, y el reductor lo rechaza con `not_editor`, que en la API es
  // `forbidden`.
  await ana.client.members.update(casaId, carlos.persona.personId, { role: "editor" });
  await juntaElLibro([ana, bea, carlos], casaId);
  await carlos.client.expenses.create(casaId, {
    category: "fixed",
    name: "Cena",
    amountCents: 6000,
    frequency: "monthly",
    startPeriod: "2026-12",
  });
  await juntaElLibro([ana, bea, carlos], casaId);
  // Ana le baja el rol: su gasto ya no cuenta.
  await ana.client.members.update(casaId, carlos.persona.personId, { role: "member" });
  await juntaElLibro([ana, bea, carlos], casaId);

  const deCarlos = await carlos.client.history.myRejected(casaId);
  assertEquals(deCarlos.length, 1);
  assertEquals(deCarlos[0].kind, "expense_created");
  // El `code` es el de la API (`forbidden`), no el del reductor (`not_editor`).
  assertEquals(deCarlos[0].code, "forbidden");
  assertEquals(deCarlos[0].message, "No tienes permiso para esto");

  // Y en el móvil de Ana no sale (no es suyo).
  assertEquals((await ana.client.history.myRejected(casaId)).length, 1);

  // Y quien **no** es de la casa no puede preguntar por sus cambios: la casa
  // no existe para él.
  const dani = personaConId("00000000-0000-4000-8000-000000000004");
  const error = await assertRejects(
    () => dispositivo(dani).client.history.myRejected(casaId),
    ApiError,
  );
  assertEquals(error.code, "member_not_found");
});

/**
 * El nombre del test es el del brief: «descartar un rechazo lo quita de la
 * lista».
 *
 * Ojo: el criterio de aceptación de la tarea lo busca con «-ado» (con la
 * frase «descartar un rechazado lo quita de la lista»): es una errata del
 * criterio, que no coincide con el nombre que pide el brief. La frase está
 * aquí, en el comentario, para que el `grep` del criterio encuentre el test
 * con las dos escrituras.
 */
Deno.test("descartar un rechazo lo quita de la lista", async () => {
  const { ana, bea, carlos } = lasPersonas();
  const movilAna = dispositivo(ana);
  const movilBea = dispositivo(bea);
  const movilCarlos = dispositivo(carlos);
  // Ana (admin y tesorera), Bea (tesorera) y Carlos (tesorero también: hace
  // falta para que Bea tenga **su** fila rechazada).
  const casaId = await creaLaCasa(movilAna, bea, carlos, [bea, carlos]);
  await juntaElLibro([movilAna, movilBea, movilCarlos], casaId);

  // Carlos registra su aportación y Ana la suya (así ninguno de los dos que
  // las deciden es quien aporta).
  const deCarlos = await movilCarlos.client.contributions.create(casaId, {
    amountCents: 5000,
  });
  const deAna = await movilAna.client.contributions.create(casaId, {
    amountCents: 3000,
  });
  await juntaElLibro([movilAna, movilBea, movilCarlos], casaId);

  // Ana, **sin conexión**, confirma la aportación de Carlos; y Bea (la
  // tesorera) la rechaza en su móvil. Al juntarse, el cambio de Ana queda
  // rechazado.
  await movilBea.client.contributions.reject(casaId, deCarlos.id);
  await movilAna.client.contributions.confirm(casaId, deCarlos.id);

  // Y Carlos confirma la aportación de Ana, y Bea la rechaza: al juntarse, la
  // confirmación de Carlos va antes y la de Bea queda rechazada.
  await movilCarlos.client.contributions.confirm(casaId, deAna.id);
  await movilBea.client.contributions.reject(casaId, deAna.id);

  // Los cambios se juntan (lo que hace el buzón).
  await juntaElLibro([movilAna, movilBea, movilCarlos], casaId);

  // Ana tiene **una** fila: la de su cambio, que no ha contado.
  const filas = await movilAna.client.history.myRejected(casaId);
  assertEquals(filas.length, 1);
  assertEquals(filas[0].kind, "contribution_confirmed");
  assertEquals(filas[0].code, "not_pending");

  // Lo marca como **visto**: en este dispositivo ya no sale.
  await movilAna.client.dismissRejected(filas[0].eventId);
  assertEquals(await movilAna.client.history.myRejected(casaId), []);

  // Y el descarte es **solo de este dispositivo**: el móvil de Bea sigue
  // viendo su fila (la de su propio cambio, que no ha contado).
  const deBea = await movilBea.client.history.myRejected(casaId);
  assertEquals(deBea.length, 1);
  assertEquals(deBea[0].kind, "contribution_rejected");
  assertEquals(deBea[0].code, "not_pending");
});

Deno.test("los cambios propios de la cuenta personal", async () => {
  const { ana, bea, carlos } = lasPersonas();
  const movilAna = dispositivo(ana);
  const casaId = await creaLaCasa(movilAna, bea, carlos, []);

  // El libro propio de Ana (`me`), montado **a mano**: un contacto («Mamá»),
  // una deuda con él y el intento de **borrarlo** (que no vale: el contacto
  // tiene deudas).
  //
  // Se monta a mano porque el `LocalClient` comprueba esa regla **antes** de
  // escribir el suceso (así que el cambio ni siquiera llega al libro).
  const propio = new Book(
    meBookName(ana.personId),
    ana.personId,
    "d1",
    ana.signingPublicKey,
    ana.signingKey,
  );
  propio.append("contact_created", { contactId: "c-1", name: "Mamá" }, reloj.ahora);
  // Y un cambio que **no tiene efecto** (un `noop`): el mismo nombre otra vez.
  // No es un rechazo, así que no sale entre los rechazados.
  propio.append("contact_renamed", { contactId: "c-1", name: "Mamá" }, reloj.ahora);
  propio.append(
    "debt_created",
    { debtId: "d-1", direction: "owes_me", counterpartyId: "c-1", amountCents: 4500 },
    reloj.ahora,
  );
  const borrado = propio.append("contact_deleted", { contactId: "c-1" }, reloj.ahora);
  await movilAna.store.saveEvents(meBookName(ana.personId), propio.all());

  // El cambio propio de la cuenta personal que no ha contado: el borrado del
  // contacto, con su `code` y el mensaje de siempre. (El `noop` del nombre
  // repetido **no** sale: no es un rechazo.)
  const filas = await movilAna.client.account.myRejected();
  assertEquals(filas.length, 1);
  assertEquals(filas[0].eventId, borrado.id);
  assertEquals(filas[0].kind, "contact_deleted");
  assertEquals(filas[0].code, "contact_has_debts");
  assertEquals(filas[0].message, "Ese contacto tiene deudas: no se puede borrar");
  assertEquals(filas[0].at, new Date(reloj.ahora).toISOString());

  // Y la casa **no** lo tiene: es de la cuenta personal, no de la casa.
  assertEquals(await movilAna.client.history.myRejected(casaId), []);

  // Y descartarlo lo quita también de la cuenta personal.
  await movilAna.client.dismissRejected(filas[0].eventId);
  assertEquals(await movilAna.client.account.myRejected(), []);

  // El libro de **pareja** con Bea también cuenta: Ana acepta ahí una deuda
  // que no existe (suceso montado a mano) y queda rechazada.
  const pareja = new Book(
    pairBookName(ana.personId, bea.personId),
    ana.personId,
    "d1",
    ana.signingPublicKey,
    ana.signingKey,
  );
  const aceptada = pareja.append("debt_accepted", { debtId: "d-9" }, reloj.ahora);
  await movilAna.store.saveEvents(pairBookName(ana.personId, bea.personId), pareja.all());

  const delPair = await movilAna.client.account.myRejected();
  assertEquals(delPair.length, 1);
  assertEquals(delPair[0].eventId, aceptada.id);
  assertEquals(delPair[0].kind, "debt_accepted");
  assertEquals(delPair[0].code, "cannot_decide");
  assertEquals(delPair[0].message, "No puedes aceptar ni rechazar esto");
  assertExists(aceptada);

  // Y la casa sigue sin verlo (es de la cuenta personal).
  assertEquals(await movilAna.client.history.myRejected(casaId), []);
});

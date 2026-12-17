// El cliente local: la API sobre el libro de la casa.
// Estos tests son **sin servidor** y **sin red**: solo el libro en memoria
// (el buzón se puede dejar fuera: `popdata` es opcional).
import { assertEquals, assertExists, assertRejects } from "@std/assert";
import {
  ApiError,
  createLocalClient,
  createMemoryStore,
  createPerson,
  encodePersonCode,
  houseBookName,
  type MailItem,
  type MemoryStore,
  type Person,
  type PopdataClient,
  type PopdataEvent,
} from "../mod.ts";

/**
 * Un cliente de popdata falso: solo guarda los `put` que salen (lo que se
 * manda por el buzón).
 */
class PopdataFalso implements PopdataClient {
  /** Los `put` que han salido: a quién y con qué blob. */
  readonly puts: { to: string[]; blob: string }[] = [];

  connect(): Promise<void> {
    return Promise.resolve();
  }

  close(): Promise<void> {
    return Promise.resolve();
  }

  signal(): Promise<void> {
    return Promise.resolve();
  }

  put(to: string[], blob: string): Promise<{ id: string; expires: number }> {
    this.puts.push({ to, blob });
    return Promise.resolve({ id: `put-${this.puts.length}`, expires: 0 });
  }

  fetch(): Promise<{ items: MailItem[]; more: boolean }> {
    return Promise.resolve({ items: [], more: false });
  }

  ack(): Promise<void> {
    return Promise.resolve();
  }

  turn(): Promise<{ urls: string[]; username: string; credential: string; ttl: number }> {
    return Promise.resolve({ urls: [], username: "", credential: "", ttl: 0 });
  }

  ping(): Promise<void> {
    return Promise.resolve();
  }

  events(): AsyncIterable<PopdataEvent> {
    return (async function* () {})();
  }
}

/**
 * La identidad de una persona, en el almacén del dispositivo.
 *
 * El cliente la lee del almacén (si no se le pasa la persona): así es como
 * funciona en la app de verdad.
 */
async function guardaLaIdentidad(store: MemoryStore, persona: Person): Promise<void> {
  await store.saveIdentity({
    personId: persona.personId,
    signingKey: enBase64Url(persona.signingKey),
    signingPublicKey: persona.signingPublicKey,
    encryptionKey: enBase64Url(persona.encryptionKey),
    encryptionPublicKey: persona.encryptionPublicKey,
    deviceId: crypto.randomUUID(),
  });
}

/** Pasa el libro de una casa al almacén de otro dispositivo (lo que hace el buzón). */
async function pasaElLibro(
  desde: MemoryStore,
  hacia: MemoryStore,
  houseId: string,
): Promise<void> {
  await hacia.saveEvents(houseBookName(houseId), await desde.loadEvents(houseBookName(houseId)));
}

/** Los bytes en base64url (como los guarda el almacén). */
function enBase64Url(bytes: Uint8Array): string {
  let binario = "";
  for (const byte of bytes) binario += String.fromCharCode(byte);
  return btoa(binario).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

Deno.test("el cliente local crea una casa y la lista", async () => {
  const store = createMemoryStore();
  const ana = createPerson();
  await guardaLaIdentidad(store, ana);
  const client = createLocalClient({ store, now: () => 1_000 });

  // La casa se crea: quien la crea queda admin y tesorera.
  const house = await client.houses.create("Piso");
  assertEquals(house.name, "Piso");
  assertEquals(house.myRole, "admin");
  assertEquals(house.isTreasurer, true);
  assertEquals(house.memberCount, 1);
  assertEquals(house.fixedSplit, "shares");
  assertEquals(house.variableSplit, "shares");

  // La lista trae esa casa (y solo esa).
  const casas = await client.houses.list();
  assertEquals(casas.length, 1);
  assertEquals(casas[0].id, house.id);

  // Y la casa suelta es la misma.
  const una = await client.houses.get(house.id);
  assertEquals(una.id, house.id);
  assertEquals(una.name, "Piso");
  assertEquals(una.memberCount, 1);

  // Y se le puede cambiar el nombre.
  const renombrada = await client.houses.update(house.id, { name: "Casa" });
  assertEquals(renombrada.name, "Casa");
  assertEquals(renombrada.id, house.id);

  // Y con dos casas, la lista trae las dos (la primera, la más antigua).
  const otra = await client.houses.create("Ático");
  const dos = await client.houses.list();
  assertEquals(dos.length, 2);
  assertEquals(dos[0].id, house.id);
  assertEquals(dos[1].id, otra.id);
});

Deno.test("el cliente local no da el alta de un miembro por id", async () => {
  const store = createMemoryStore();
  const ana = createPerson();
  const bea = createPerson();
  await guardaLaIdentidad(store, ana);
  const client = createLocalClient({ store, now: () => 1_000 });
  const house = await client.houses.create("Piso");

  // El `LocalClient` no tiene `members.add` (quien entra, entra con su código
  // de persona). Se mira con `Reflect.get`, que no necesita tipos.
  assertEquals(Reflect.get(client.members, "add"), undefined);
  assertEquals(typeof Reflect.get(client.members, "addByPersonCode"), "function");

  // Ana (la admin) mete a Bea con su código de persona.
  const miembro = await client.members.addByPersonCode(
    house.id,
    encodePersonCode(bea.personId, bea),
  );
  assertEquals(miembro.userId, bea.personId);
  assertEquals(miembro.role, "member");
  assertEquals(miembro.username, "");
  assertEquals(miembro.surplus, "carry");

  // Los miembros de la casa son los dos.
  const miembros = await client.members.list(house.id);
  assertEquals(miembros.length, 2);
  assertEquals(miembros[0].userId, ana.personId);
  assertEquals(miembros[0].role, "admin");
  assertEquals(miembros[1].userId, bea.personId);
  assertEquals(miembros[1].role, "member");

  // Y otra vez los mismos dos: una consulta no crea nada.
  const otra = await client.members.list(house.id);
  assertEquals(otra.length, 2);
  assertEquals(otra[0].userId, ana.personId);
  assertEquals(otra[1].userId, bea.personId);
});

Deno.test("el cliente local responde con el mismo codigo de error", async () => {
  // Un dispositivo sin cuenta: no hay quien pregunta.
  const sinCuenta = createLocalClient({ store: createMemoryStore(), now: () => 1_000 });
  const sinIdentidad = await assertRejects(() => sinCuenta.houses.list(), ApiError);
  assertEquals(sinIdentidad.status, 401);
  assertEquals(sinIdentidad.code, "unauthorized");

  const store = createMemoryStore();
  const ana = createPerson();
  const bea = createPerson();
  await guardaLaIdentidad(store, ana);
  const client = createLocalClient({ store, now: () => 1_000 });
  const house = await client.houses.create("Piso");
  await client.members.addByPersonCode(house.id, encodePersonCode(bea.personId, bea));

  // El dispositivo de Bea: tiene el libro de la casa.
  const storeBea = createMemoryStore();
  await guardaLaIdentidad(storeBea, bea);
  await pasaElLibro(store, storeBea, house.id);
  const clientBea = createLocalClient({ store: storeBea, now: () => 1_000 });

  // Bea no es admin: no puede cambiar el rol de Ana.
  const sinPermiso = await assertRejects(
    () => clientBea.members.update(house.id, ana.personId, { role: "member" }),
    ApiError,
  );
  assertEquals(sinPermiso.status, 403);
  assertEquals(sinPermiso.code, "forbidden");

  // Ana es la única admin: no se puede quitar.
  const unicoAdmin = await assertRejects(
    () => client.members.remove(house.id, ana.personId),
    ApiError,
  );
  assertEquals(unicoAdmin.status, 409);
  assertEquals(unicoAdmin.code, "last_admin");

  // Una casa que no existe (ni para quien no es miembro).
  const noEsta = await assertRejects(() => client.members.list("casa-que-no-existe"), ApiError);
  assertEquals(noEsta.status, 404);
  assertEquals(noEsta.code, "not_found");

  // Y un gasto que no existe.
  const noHayGasto = await assertRejects(
    () => client.expenses.get(house.id, "no-existe"),
    ApiError,
  );
  assertEquals(noHayGasto.status, 404);
  assertEquals(noHayGasto.code, "expense_not_found");
});

Deno.test("el cliente local programa la baja de un admin a 24 horas", async () => {
  const store = createMemoryStore();
  const ana = createPerson();
  const bea = createPerson();
  const carlos = createPerson();
  await guardaLaIdentidad(store, ana);
  const client = createLocalClient({ store, now: () => 1_000 });
  const house = await client.houses.create("Piso");
  await client.members.addByPersonCode(house.id, encodePersonCode(bea.personId, bea));
  await client.members.addByPersonCode(house.id, encodePersonCode(carlos.personId, carlos));
  // Bea es admin (Ana es la que la nombra).
  await client.members.update(house.id, bea.personId, { role: "admin" });

  // A un admin no se le quita al momento: su baja se programa para dentro de
  // 24 h (y sigue en la casa).
  const baja = await client.members.remove(house.id, bea.personId);
  assertExists(baja);
  assertExists(baja.pendingDemotion);
  assertEquals(baja.pendingDemotion.to, "removed");
  // La baja vence 24 h después del suceso que la programa. El reloj del
  // dispositivo (1 de enero de 1970) es anterior a la app, así que la hora
  // buena es la de su construcción (C6).
  const programacion = (await store.loadEvents(houseBookName(house.id)))
    .find((evento) => evento.kind === "demotion_scheduled");
  assertExists(programacion);
  assertEquals(
    baja.pendingDemotion.effectiveAt,
    new Date(programacion.at + 86_400_000).toISOString(),
  );
  const miembros = await client.members.list(house.id);
  assertEquals(miembros.length, 3);
  assertEquals(miembros[1].role, "admin");

  // A quien no es admin se le quita al momento (y no hay miembro que devolver).
  const fuera = await client.members.remove(house.id, carlos.personId);
  assertEquals(fuera, null);
  const sinCarlos = await client.members.list(house.id);
  assertEquals(sinCarlos.length, 2);
});

Deno.test("el cliente local no deja cancelar la baja que decidio la persona", async () => {
  const storeAna = createMemoryStore();
  const ana = createPerson();
  const bea = createPerson();
  await guardaLaIdentidad(storeAna, ana);
  const clientAna = createLocalClient({ store: storeAna, now: () => 1_000 });
  const house = await clientAna.houses.create("Piso");
  await clientAna.members.addByPersonCode(house.id, encodePersonCode(bea.personId, bea));
  await clientAna.members.update(house.id, bea.personId, { role: "admin" });

  // El dispositivo de Bea: tiene el libro de la casa.
  const storeBea = createMemoryStore();
  await guardaLaIdentidad(storeBea, bea);
  await pasaElLibro(storeAna, storeBea, house.id);
  const clientBea = createLocalClient({ store: storeBea, now: () => 1_000 });

  // Bea (que es admin) se va: su baja la decidió ella.
  const salida = await clientBea.members.leave(house.id);
  assertExists(salida);
  assertExists(salida.pendingDemotion);
  assertEquals(salida.pendingDemotion.to, "removed");

  // El libro de la casa llega al dispositivo de Ana (por el buzón).
  await pasaElLibro(storeBea, storeAna, house.id);

  // Ana no puede cancelar una baja que decidió Bea.
  const ajena = await assertRejects(
    () => clientAna.members.cancelDemotion(house.id, bea.personId),
    ApiError,
  );
  assertEquals(ajena.status, 403);
  assertEquals(ajena.code, "own_decision");

  // Y Bea sí: la baja se cancela.
  await pasaElLibro(storeAna, storeBea, house.id);
  const cancelada = await clientBea.members.cancelDemotion(house.id, bea.personId);
  assertEquals(cancelada.pendingDemotion, null);
  assertEquals(cancelada.role, "admin");

  // Cancelar una baja que no hay tampoco vale.
  const sinBaja = await assertRejects(
    () => clientBea.members.cancelDemotion(house.id, bea.personId),
    ApiError,
  );
  assertEquals(sinBaja.status, 404);
  assertEquals(sinBaja.code, "no_pending_demotion");
});

Deno.test("el cliente local crea y lista los gastos de la casa", async () => {
  const store = createMemoryStore();
  const ana = createPerson();
  await guardaLaIdentidad(store, ana);
  const client = createLocalClient({ store, now: () => 1_000 });
  const house = await client.houses.create("Piso");

  const hipoteca = await client.expenses.create(house.id, {
    category: "fixed",
    name: "Hipoteca",
    amountCents: 90_000,
    frequency: "monthly",
    startPeriod: "2026-01",
  });
  assertEquals(hipoteca.name, "Hipoteca");
  assertEquals(hipoteca.amountCents, 90_000);
  assertEquals(hipoteca.active, true);
  assertEquals(hipoteca.allocations, []);

  const agua = await client.expenses.create(house.id, {
    category: "variable",
    name: "Agua",
    amountCents: 3_000,
    frequency: "monthly",
    startPeriod: "2026-01",
  });

  const cena = await client.expenses.create(house.id, {
    category: "assigned",
    name: "Cena",
    amountCents: 2_000,
    frequency: "once",
    startPeriod: "2026-01",
    allocations: [{ userId: ana.personId, weight: 1 }],
  });
  assertEquals(cena.allocations.length, 1);
  assertEquals(cena.allocations[0].userId, ana.personId);

  // La lista va por categoría (los fijos, los variables y los asignados), no
  // por nombre (aquí los nombres van al revés).
  const gastos = await client.expenses.list(house.id);
  assertEquals(gastos.map((gasto) => gasto.name), ["Hipoteca", "Agua", "Cena"]);

  // Y el filtro deja fuera lo que no es.
  const variables = await client.expenses.list(house.id, { category: "variable" });
  assertEquals(variables.length, 1);
  assertEquals(variables[0].id, agua.id);

  // Un gasto que se desactiva sale con `active: false` (y no con `true`).
  await client.expenses.update(house.id, cena.id, { active: false });
  const inactivos = await client.expenses.list(house.id, { active: false });
  assertEquals(inactivos.length, 1);
  assertEquals(inactivos[0].id, cena.id);
  const activos = await client.expenses.list(house.id, { active: true });
  assertEquals(activos.map((gasto) => gasto.name), ["Hipoteca", "Agua"]);

  // Un gasto que se borra ya no sale.
  await client.expenses.remove(house.id, agua.id);
  const despues = await client.expenses.list(house.id);
  assertEquals(despues.length, 2);
  assertEquals(despues.map((gasto) => gasto.name), ["Hipoteca", "Cena"]);
});

Deno.test("el cliente local manda el libro de la casa por el buzon", async () => {
  const store = createMemoryStore();
  const ana = createPerson();
  const bea = createPerson();
  await guardaLaIdentidad(store, ana);
  const popdata = new PopdataFalso();
  const client = createLocalClient({ store, popdata, now: () => 1_000 });

  // Al crear la casa, su libro va a los miembros (que de momento es ella) y
  // detrás va el resumen (que dice de qué dispositivo es).
  const house = await client.houses.create("Piso");
  assertEquals(popdata.puts.length, 2);
  assertEquals(popdata.puts[0].to, [ana.personId]);
  assertEquals(popdata.puts[1].to, [ana.personId]);

  // Y al meter a Bea: el libro entero va a los dos y la clave de casa (sellada
  // para ella) va solo a Bea. (El resumen no se vuelve a mandar: el reloj no
  // ha pasado los 30 s.)
  await client.members.addByPersonCode(house.id, encodePersonCode(bea.personId, bea));
  assertEquals(popdata.puts.length, 4);
  assertEquals(popdata.puts[2].to, [ana.personId, bea.personId]);
  assertEquals(popdata.puts[3].to, [bea.personId]);

  // Y el libro queda guardado en el almacén del dispositivo.
  const guardados = await store.loadEvents(houseBookName(house.id));
  assertEquals(guardados.length, 2);
});

Deno.test("el cliente local entra en una casa con el codigo de una invitacion", async () => {
  const storeAna = createMemoryStore();
  const ana = createPerson();
  const carlos = createPerson();
  await guardaLaIdentidad(storeAna, ana);
  const clientAna = createLocalClient({ store: storeAna, now: () => 1_000 });
  const house = await clientAna.houses.create("Piso");
  const invitacion = await clientAna.invites.create(house.id, { role: "editor" });

  // El dispositivo de Carlos: tiene el libro de la casa.
  const storeCarlos = createMemoryStore();
  await guardaLaIdentidad(storeCarlos, carlos);
  await pasaElLibro(storeAna, storeCarlos, house.id);
  const clientCarlos = createLocalClient({ store: storeCarlos, now: () => 1_000 });

  // Con el código, Carlos queda esperando a que le acepten.
  const pendiente = await clientCarlos.houses.join(invitacion.code);
  assertEquals(pendiente.userId, carlos.personId);
  assertEquals(pendiente.role, "editor");
  assertEquals(pendiente.pendingDemotion, null);

  // Un código que no vale no vale.
  const invalido = await assertRejects(
    () => clientCarlos.houses.join("no-es-un-codigo"),
    ApiError,
  );
  assertEquals(invalido.status, 409);
  assertEquals(invalido.code, "invite_code_invalid");
});

Deno.test("el cliente local acepta y rechaza ser responsable de un gasto", async () => {
  const store = createMemoryStore();
  const ana = createPerson();
  await guardaLaIdentidad(store, ana);
  const client = createLocalClient({ store, now: () => 1_000 });
  const house = await client.houses.create("Piso");

  const luz = await client.expenses.create(house.id, {
    category: "fixed",
    name: "Luz",
    amountCents: 4_500,
    frequency: "monthly",
    startPeriod: "2026-01",
  });
  // Quien participa es responsable del gasto, y nace pendiente.
  assertEquals(luz.responsibles.length, 1);
  assertEquals(luz.responsibles[0].userId, ana.personId);
  assertEquals(luz.responsibles[0].status, "pending");

  // Aceptar ser responsable lo deja en `accepted`.
  const aceptada = await client.expenses.accept(house.id, luz.id);
  assertEquals(aceptada.responsibles[0].status, "accepted");

  // Y no se puede contestar dos veces.
  const otra = await assertRejects(() => client.expenses.accept(house.id, luz.id), ApiError);
  assertEquals(otra.status, 409);
  assertEquals(otra.code, "responsibility_not_pending");
});

Deno.test("el cliente local crea una invitacion y la revoca", async () => {
  const store = createMemoryStore();
  const ana = createPerson();
  await guardaLaIdentidad(store, ana);
  const client = createLocalClient({ store, now: () => 1_000 });
  const house = await client.houses.create("Piso");

  // Aquí sale el código (y solo aquí).
  const invitacion = await client.invites.create(house.id, { role: "editor" });
  assertEquals(invitacion.role, "editor");
  assertEquals(invitacion.maxUses, 1);
  assertEquals(invitacion.code.split("|").length, 3);

  // La lista trae las invitaciones vigentes (sin el código).
  const lista = await client.invites.list(house.id);
  assertEquals(lista.length, 1);
  assertEquals(lista[0].id, invitacion.id);
  assertEquals(lista[0].revokedAt, null);
  assertEquals(lista[0].uses, 0);

  // Y al revocarla ya no sale.
  await client.invites.revoke(house.id, invitacion.id);
  const despues = await client.invites.list(house.id);
  assertEquals(despues.length, 0);

  // Revocar una invitación que no existe no vale.
  const noExiste = await assertRejects(
    () => client.invites.revoke(house.id, "no-existe"),
    ApiError,
  );
  assertEquals(noExiste.status, 404);
  assertEquals(noExiste.code, "invite_not_found");
});

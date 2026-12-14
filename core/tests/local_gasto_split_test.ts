// El reparto de cada gasto: cada uno guarda cómo se reparte y el reparto de
// sus cargos lo respeta (el del gasto manda sobre el de la casa).
// Estos tests son **sin servidor** y **sin red**: solo el libro en memoria.
import { assert, assertEquals } from "@std/assert";
import {
  type Charge,
  createLocalClient,
  createMemoryStore,
  createPerson,
  encodePersonCode,
  houseBookName,
  type MemoryStore,
  type Person,
} from "../mod.ts";

/**
 * El reloj de estos tests: el 15 de marzo de 2026 (en Madrid es ese día).
 *
 * Es un número fijo: el cliente **no** mira el reloj del equipo.
 */
const AHORA = new Date("2026-03-15T12:00:00Z").getTime();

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

/** Lo que le toca a una persona de un cargo (sus céntimos). */
function parteDe(cargo: Charge, personId: string): number {
  const parte = cargo.shares.find((linea) => linea.userId === personId);
  assert(parte !== undefined);
  return parte.amountCents;
}

/** La suma de las partes de un cargo: tiene que ser su importe. */
function sumaDeLasPartes(cargo: Charge): number {
  return cargo.shares.reduce((total, parte) => total + parte.amountCents, 0);
}

Deno.test("cada gasto guarda como se reparte", async () => {
  const store = createMemoryStore();
  const ana = createPerson();
  const bea = createPerson();
  await guardaLaIdentidad(store, ana);
  const clientAna = createLocalClient({ store, now: () => AHORA });
  const house = await clientAna.houses.create("Piso");
  // Ana es la admin y la tesorera (la que crea la casa); Bea es editor.
  await clientAna.members.addByPersonCode(house.id, encodePersonCode(bea.personId, bea));
  await clientAna.members.update(house.id, bea.personId, { role: "editor" });

  // El dispositivo de Bea: tiene el libro de la casa.
  const storeBea = createMemoryStore();
  await guardaLaIdentidad(storeBea, bea);
  const clientBea = createLocalClient({ store: storeBea, now: () => AHORA });

  // Un gasto fijo: sale con el reparto de la casa (aquí, por porcentajes).
  const luz = await clientAna.expenses.create(house.id, {
    category: "fixed",
    name: "Luz",
    amountCents: 9_000,
    frequency: "monthly",
    startPeriod: "2026-03",
  });
  assertEquals(luz.split, "shares");

  // Un variable: el mismo reparto de la casa.
  const internet = await clientAna.expenses.create(house.id, {
    category: "variable",
    name: "Internet",
    amountCents: 3_000,
    frequency: "monthly",
    startPeriod: "2026-03",
  });
  assertEquals(internet.split, "shares");

  // Un gasto con el reparto cambiado: por ingresos.
  const agua = await clientAna.expenses.create(house.id, {
    category: "fixed",
    name: "Agua",
    amountCents: 3_000,
    frequency: "monthly",
    startPeriod: "2026-03",
    split: "income",
  });
  assertEquals(agua.split, "income");

  // Cambiar el reparto de un gasto.
  const cambiada = await clientAna.expenses.update(house.id, agua.id, { split: "shares" });
  assertEquals(cambiada.split, "shares");

  // Y está en el libro, no solo en la respuesta.
  const guardada = await clientAna.expenses.get(house.id, agua.id);
  assertEquals(guardada.split, "shares");

  // Y el otro dispositivo ve el mismo reparto.
  await pasaElLibro(store, storeBea, house.id);
  const enBea = await clientBea.expenses.get(house.id, agua.id);
  assertEquals(enBea.split, "shares");
});

Deno.test("el reparto del gasto manda sobre el de la casa", async () => {
  const store = createMemoryStore();
  const ana = createPerson();
  const bea = createPerson();
  await guardaLaIdentidad(store, ana);
  const clientAna = createLocalClient({ store, now: () => AHORA });
  const house = await clientAna.houses.create("Piso");
  await clientAna.members.addByPersonCode(house.id, encodePersonCode(bea.personId, bea));
  await clientAna.members.update(house.id, bea.personId, { role: "editor" });

  // La casa está por porcentajes (el de por defecto) y solo Ana tiene ingresos.
  await clientAna.members.setIncome(house.id, { works: true, monthlyIncomeCents: 120_000 });

  // Un gasto fijo repartido por ingresos (aunque la casa esté por porcentajes).
  const luz = await clientAna.expenses.create(house.id, {
    category: "fixed",
    name: "Luz",
    amountCents: 9_000,
    frequency: "monthly",
    startPeriod: "2026-03",
    split: "income",
  });

  // El cargo de marzo: Ana se lo lleva todo (es la única que tiene ingresos).
  const cargo = await clientAna.charges.get(house.id, `${luz.id}:2026-03`);
  assertEquals(cargo.amountCents, 9_000);
  assertEquals(parteDe(cargo, ana.personId), 9_000);
  assertEquals(parteDe(cargo, bea.personId), 0);
  assertEquals(sumaDeLasPartes(cargo), 9_000);

  // El mismo gasto con el reparto de la casa: a partes iguales.
  const agua = await clientAna.expenses.create(house.id, {
    category: "fixed",
    name: "Agua",
    amountCents: 9_000,
    frequency: "monthly",
    startPeriod: "2026-03",
  });
  assertEquals(agua.split, "shares");
  const cargoAgua = await clientAna.charges.get(house.id, `${agua.id}:2026-03`);
  assertEquals(cargoAgua.amountCents, 9_000);
  assertEquals(parteDe(cargoAgua, ana.personId), 4_500);
  assertEquals(parteDe(cargoAgua, bea.personId), 4_500);
  assertEquals(sumaDeLasPartes(cargoAgua), 9_000);

  // Y un variable por ingresos, en una casa por porcentajes: también por ingresos.
  const internet = await clientAna.expenses.create(house.id, {
    category: "variable",
    name: "Internet",
    amountCents: 9_000,
    frequency: "monthly",
    startPeriod: "2026-03",
    split: "income",
  });
  const cargoInternet = await clientAna.charges.get(house.id, `${internet.id}:2026-03`);
  assertEquals(cargoInternet.amountCents, 9_000);
  assertEquals(parteDe(cargoInternet, ana.personId), 9_000);
  assertEquals(parteDe(cargoInternet, bea.personId), 0);
  assertEquals(sumaDeLasPartes(cargoInternet), 9_000);
});

Deno.test("los gastos asignados siempre se reparten por porcentajes", async () => {
  const store = createMemoryStore();
  const ana = createPerson();
  const bea = createPerson();
  await guardaLaIdentidad(store, ana);
  const clientAna = createLocalClient({ store, now: () => AHORA });
  const house = await clientAna.houses.create("Piso");
  await clientAna.members.addByPersonCode(house.id, encodePersonCode(bea.personId, bea));
  await clientAna.members.update(house.id, bea.personId, { role: "editor" });

  // Un gasto asignado: lleva su propio reparto (sus pesos), así que siempre
  // va por porcentajes (aunque se pida lo contrario).
  const reparto = await clientAna.expenses.create(house.id, {
    category: "assigned",
    name: "Reparto",
    amountCents: 9_000,
    frequency: "monthly",
    startPeriod: "2026-03",
    allocations: [
      { userId: ana.personId, weight: 1 },
      { userId: bea.personId, weight: 1 },
    ],
    split: "income",
  });
  assertEquals(reparto.split, "shares");

  // Y el cargo sale repartido por sus pesos: 9000 entre dos con peso 1 y 1.
  const cargo = await clientAna.charges.get(house.id, `${reparto.id}:2026-03`);
  assertEquals(cargo.amountCents, 9_000);
  assertEquals(parteDe(cargo, ana.personId), 4_500);
  assertEquals(parteDe(cargo, bea.personId), 4_500);
  assertEquals(sumaDeLasPartes(cargo), 9_000);
});

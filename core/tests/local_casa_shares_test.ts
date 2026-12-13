// La casa: los porcentajes de la casa (los que pone un admin) y la opción de
// «cada uno ve solo lo suyo».
// Estos tests son **sin servidor** y **sin red**: solo el libro en memoria.
import { assertEquals, assertExists, assertRejects } from "@std/assert";
import {
  ApiError,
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

Deno.test("los porcentajes de la casa se guardan y se ven", async () => {
  const store = createMemoryStore();
  const ana = createPerson();
  const bea = createPerson();
  await guardaLaIdentidad(store, ana);
  const clientAna = createLocalClient({ store, now: () => AHORA });
  const house = await clientAna.houses.create("Piso");
  // Ana es la admin y la tesorera (la que crea la casa); Bea es editor.
  await clientAna.members.addByPersonCode(house.id, encodePersonCode(bea.personId, bea));
  await clientAna.members.update(house.id, bea.personId, { role: "editor" });

  // Ana (la admin) pone los porcentajes de la casa: 50 y 50.
  await clientAna.houses.update(house.id, {
    shares: [
      { userId: ana.personId, percent: 50 },
      { userId: bea.personId, percent: 50 },
    ],
  });

  // La casa sale con sus porcentajes: los de Ana y los de Bea.
  const casa = await clientAna.houses.get(house.id);
  const porcentajes = casa.shares;
  assertExists(porcentajes);
  assertEquals(porcentajes.length, 2);
  assertEquals(
    porcentajes.find((fila) => fila.userId === ana.personId),
    { userId: ana.personId, percent: 50 },
  );
  assertEquals(
    porcentajes.find((fila) => fila.userId === bea.personId),
    { userId: bea.personId, percent: 50 },
  );

  // Y la lista de casas sale con los mismos porcentajes (no `null`).
  const lista = await clientAna.houses.list();
  assertEquals(lista.length, 1);
  assertEquals(lista[0].id, house.id);
  assertEquals(lista[0].shares?.length, 2);
  assertEquals(
    lista[0].shares?.find((fila) => fila.userId === bea.personId)?.percent,
    50,
  );

  // El otro dispositivo (el de Bea) ve lo mismo: los porcentajes están en el
  // libro, no solo en la memoria del aparato que los puso.
  const storeBea = createMemoryStore();
  await guardaLaIdentidad(storeBea, bea);
  await pasaElLibro(store, storeBea, house.id);
  const clientBea = createLocalClient({ store: storeBea, now: () => AHORA });
  const vistaPorBea = await clientBea.houses.get(house.id);
  assertEquals(vistaPorBea.shares?.length, 2);
  assertEquals(
    vistaPorBea.shares?.find((fila) => fila.userId === ana.personId)?.percent,
    50,
  );
  assertEquals(
    vistaPorBea.shares?.find((fila) => fila.userId === bea.personId)?.percent,
    50,
  );

  // Bea crea el gasto de la luz: 9000 al mes. La casa reparte por porcentajes
  // (el de por defecto).
  const luz = await clientBea.expenses.create(house.id, {
    category: "fixed",
    name: "Luz",
    amountCents: 9_000,
    frequency: "monthly",
    startPeriod: "2026-03",
  });

  // El cargo de marzo: 9000 entre los dos, 4500 cada uno (9000 × 50/100: es
  // exacto, así que no hay resto que repartir).
  const cargo = await clientBea.charges.get(house.id, `${luz.id}:2026-03`);
  assertEquals(cargo.amountCents, 9_000);
  assertEquals(cargo.shares.length, 2);
  const parteDeAna = cargo.shares.find((parte) => parte.userId === ana.personId);
  const parteDeBea = cargo.shares.find((parte) => parte.userId === bea.personId);
  assertExists(parteDeAna);
  assertExists(parteDeBea);
  assertEquals(parteDeAna.amountCents, 4_500);
  assertEquals(parteDeBea.amountCents, 4_500);
  // El peso de cada parte es su porcentaje: así se sabe que el reparto sale de
  // los porcentajes de la casa y no de un reparto a partes iguales (que daría
  // los mismos 4500, pero con un peso de 1).
  assertEquals(parteDeAna.weight, 50);
  assertEquals(parteDeBea.weight, 50);
  // Y las partes suman el importe entero.
  assertEquals(parteDeAna.amountCents + parteDeBea.amountCents, 9_000);

  // Los porcentajes que no suman 100 no se guardan.
  const noSuman = await assertRejects(
    () =>
      clientAna.houses.update(house.id, {
        shares: [
          { userId: ana.personId, percent: 50 },
          { userId: bea.personId, percent: 40 },
        ],
      }),
    ApiError,
  );
  assertEquals(noSuman.status, 422);
  assertEquals(noSuman.code, "validation");

  // Y los que no son enteros tampoco.
  const noEnteros = await assertRejects(
    () =>
      clientAna.houses.update(house.id, {
        shares: [{ userId: ana.personId, percent: 50.5 }],
      }),
    ApiError,
  );
  assertEquals(noEnteros.status, 422);
  assertEquals(noEnteros.code, "validation");

  // La casa se queda con los porcentajes de antes (los del 50/50).
  const sinCambio = await clientAna.houses.get(house.id);
  assertEquals(sinCambio.shares?.length, 2);
  assertEquals(
    sinCambio.shares?.find((fila) => fila.userId === ana.personId)?.percent,
    50,
  );
  assertEquals(
    sinCambio.shares?.find((fila) => fila.userId === bea.personId)?.percent,
    50,
  );

  // Repetir los mismos porcentajes no cambia nada (ni es un error: es lo mismo
  // hecho dos veces).
  await clientAna.houses.update(house.id, {
    shares: [
      { userId: ana.personId, percent: 50 },
      { userId: bea.personId, percent: 50 },
    ],
  });
  const repetido = await clientAna.houses.get(house.id);
  assertEquals(repetido.shares?.length, 2);
  assertEquals(
    repetido.shares?.find((fila) => fila.userId === ana.personId)?.percent,
    50,
  );
  assertEquals(
    repetido.shares?.find((fila) => fila.userId === bea.personId)?.percent,
    50,
  );
});

Deno.test("la casa dice si cada uno ve solo lo suyo", async () => {
  const store = createMemoryStore();
  const ana = createPerson();
  const bea = createPerson();
  await guardaLaIdentidad(store, ana);
  const clientAna = createLocalClient({ store, now: () => AHORA });
  const house = await clientAna.houses.create("Piso");
  await clientAna.members.addByPersonCode(house.id, encodePersonCode(bea.personId, bea));

  // Una casa nueva: la opción sale apagada.
  const nueva = await clientAna.houses.get(house.id);
  assertEquals(nueva.ownOnly, false);

  // El admin la enciende.
  await clientAna.houses.update(house.id, { ownOnly: true });
  const encendida = await clientAna.houses.get(house.id);
  assertEquals(encendida.ownOnly, true);

  // El otro dispositivo (el de Bea) lo ve igual: está en el libro.
  const storeBea = createMemoryStore();
  await guardaLaIdentidad(storeBea, bea);
  await pasaElLibro(store, storeBea, house.id);
  const clientBea = createLocalClient({ store: storeBea, now: () => AHORA });
  const vistaPorBea = await clientBea.houses.get(house.id);
  assertEquals(vistaPorBea.ownOnly, true);

  // Y el admin puede apagarla a propósito.
  await clientAna.houses.update(house.id, { ownOnly: false });
  const apagada = await clientAna.houses.get(house.id);
  assertEquals(apagada.ownOnly, false);

  // Los ingresos no salen en ninguno de los dos: ni en la casa ni en los
  // miembros (los de nadie son cosa de cada uno).
  assertEquals(
    Object.keys(nueva).some((clave) => clave.toLowerCase().includes("income")),
    false,
  );
  const miembros = await clientAna.members.list(house.id);
  assertEquals(miembros.length, 2);
  for (const miembro of miembros) {
    assertEquals(
      Object.keys(miembro).some((clave) => clave.toLowerCase().includes("income")),
      false,
    );
    assertEquals(Object.hasOwn(miembro, "works"), false);
    assertEquals(Object.hasOwn(miembro, "monthlyIncomeCents"), false);
  }
});

Deno.test("si entra o sale alguien los porcentajes vuelven a ser iguales", async () => {
  const store = createMemoryStore();
  const ana = createPerson();
  const bea = createPerson();
  const carlos = createPerson();
  await guardaLaIdentidad(store, ana);
  const clientAna = createLocalClient({ store, now: () => AHORA });
  const house = await clientAna.houses.create("Piso");
  await clientAna.members.addByPersonCode(house.id, encodePersonCode(bea.personId, bea));
  await clientAna.members.update(house.id, bea.personId, { role: "editor" });

  // Ana y Bea, con los porcentajes puestos.
  await clientAna.houses.update(house.id, {
    shares: [
      { userId: ana.personId, percent: 50 },
      { userId: bea.personId, percent: 50 },
    ],
  });
  const conPorcentajes = await clientAna.houses.get(house.id);
  assertEquals(conPorcentajes.shares?.length, 2);
  assertEquals(
    conPorcentajes.shares?.find((fila) => fila.userId === bea.personId)?.percent,
    50,
  );

  // Entra Carlos: los porcentajes vuelven a ser iguales (el reparto exacto a
  // partes iguales), hasta que un admin los vuelva a poner.
  await clientAna.members.addByPersonCode(house.id, encodePersonCode(carlos.personId, carlos));
  const conCarlos = await clientAna.houses.get(house.id);
  assertEquals(conCarlos.shares, null);

  // Y el admin los vuelve a poner: 50 y 50.
  await clientAna.houses.update(house.id, {
    shares: [
      { userId: ana.personId, percent: 50 },
      { userId: bea.personId, percent: 50 },
    ],
  });
  const deNuevo = await clientAna.houses.get(house.id);
  assertEquals(deNuevo.shares?.length, 2);
  assertEquals(
    deNuevo.shares?.find((fila) => fila.userId === ana.personId)?.percent,
    50,
  );
  assertEquals(
    deNuevo.shares?.find((fila) => fila.userId === bea.personId)?.percent,
    50,
  );

  // Sale Bea: los porcentajes vuelven a ser iguales.
  await clientAna.members.remove(house.id, bea.personId);
  const sinBea = await clientAna.houses.get(house.id);
  assertEquals(sinBea.shares, null);
});

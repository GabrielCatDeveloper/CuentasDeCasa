import { assert, assertEquals, assertExists, assertRejects } from "@std/assert";
import {
  Book,
  createMemoryStore,
  createMemoryVault,
  createPerson,
  encodePersonCode,
  foldHouse,
  helpRecover,
  setTrustedContact,
  trustedContactOf,
} from "../mod.ts";
import type { HouseBookState, HouseState, Person } from "../mod.ts";

/** La hora de los eventos de estos tests. */
const AHORA = 1_700_000_002_000;

/**
 * La casa "h1" de Ana y Bea: Ana la crea (y queda siendo su admin) y Bea
 * entra con el rol que se le pida.
 */
function casaDeAnaYBea(
  ana: Person,
  bea: Person,
  rol: "editor" | "admin" = "editor",
): { libro: Book; estado: HouseState } {
  const libro = new Book("house:h1", ana.personId, "d1", ana.signingPublicKey, ana.signingKey, {
    [bea.personId]: bea.signingPublicKey,
  });
  libro.append("house_created", { name: "Casa de Ana" }, 1_700_000_000_000);
  libro.append(
    "member_added",
    {
      personId: bea.personId,
      role: rol,
      signingPublicKey: bea.signingPublicKey,
      encryptionPublicKey: bea.encryptionPublicKey,
    },
    1_700_000_001_000,
  );
  return { libro, estado: foldHouse(libro) };
}

/** La casa "h2" de Ana: solo ella (y es su admin). */
function casaDeAna(ana: Person): { libro: Book; estado: HouseState } {
  const libro = new Book("house:h2", ana.personId, "d1", ana.signingPublicKey, ana.signingKey);
  libro.append("house_created", { name: "Casa de Ana" }, 1_700_000_000_000);
  return { libro, estado: foldHouse(libro) };
}

/** El código de persona de alguien con sus claves **nuevas** (las de `nuevas`). */
function codigoNuevo(persona: Person, nuevas: Person): string {
  return encodePersonCode(persona.personId, {
    signingPublicKey: nuevas.signingPublicKey,
    encryptionPublicKey: nuevas.encryptionPublicKey,
  });
}

Deno.test("solo se elige a alguien con quien se comparte casa", async () => {
  const ana = createPerson();
  const bea = createPerson();
  const carlos = createPerson();
  const { estado } = casaDeAnaYBea(ana, bea);
  const houses: HouseBookState[] = [{ houseId: "h1", state: estado }];
  const vault = createMemoryVault();

  // Carlos no está en ninguna casa: no puede ser el contacto de confianza.
  const error = await assertRejects(
    () => setTrustedContact(carlos.personId, { vault, houses }),
    Error,
  );
  assertEquals(error.message, "Solo puedes elegir a alguien con quien compartes casa");

  // Bea sí: comparte casa con Ana.
  const elegido = await setTrustedContact(bea.personId, { vault, houses });
  assertEquals(elegido, bea.personId);
  assertEquals(await trustedContactOf({ vault }), bea.personId);

  // Y quitarlo no falla: se guarda el `null`.
  assertEquals(await setTrustedContact(null, { vault, houses }), null);
  assertEquals(await trustedContactOf({ vault }), null);
});

Deno.test("el contacto firma el rekey de las casas compartidas", async () => {
  const ana = createPerson();
  const bea = createPerson();
  const nuevas = createPerson();
  const { libro, estado } = casaDeAnaYBea(ana, bea);
  const store = createMemoryStore();
  await store.saveEvents("house:h1", libro.all());
  const houses: HouseBookState[] = [{ houseId: "h1", state: estado }];

  // Ana (el contacto de confianza) ayuda a Bea con su código nuevo.
  const firmados = await helpRecover(codigoNuevo(bea, nuevas), {
    store,
    person: ana,
    houses,
    now: () => AHORA,
  });
  assertEquals(firmados, 1);

  // El libro de la casa tiene un evento más: el `person_rekeyed` de Ana.
  const guardados = await store.loadEvents("house:h1");
  assertEquals(guardados.length, libro.all().length + 1);
  const rekey = guardados.find((evento) => evento.kind === "person_rekeyed");
  assertExists(rekey);
  assertEquals(rekey.author, ana.personId);
  assertEquals(rekey.book, "house:h1");
  assertEquals(rekey.at, AHORA);
  assertEquals(rekey.data, {
    personId: bea.personId,
    signingPublicKey: nuevas.signingPublicKey,
    encryptionPublicKey: nuevas.encryptionPublicKey,
  });

  // Y el plegado no lo rechaza: lo firma un miembro de la casa.
  const plegado = new Book(
    "house:h1",
    ana.personId,
    "d1",
    ana.signingPublicKey,
    ana.signingKey,
    {
      [bea.personId]: bea.signingPublicKey,
    },
  );
  plegado.merge(guardados);
  const despues = foldHouse(plegado);
  assertEquals(plegado.rejected.length, 0);
  // Y las claves del miembro son las nuevas.
  assertEquals(despues.members[bea.personId]?.signingPublicKey, nuevas.signingPublicKey);
  assertEquals(despues.members[bea.personId]?.encryptionPublicKey, nuevas.encryptionPublicKey);
});

Deno.test("un admin firma el rekey en su casa", async () => {
  const ana = createPerson();
  const bea = createPerson();
  const nuevas = createPerson();
  const codigo = codigoNuevo(bea, nuevas);

  // Ana es admin de las dos casas; Bea solo está en la primera.
  const h1 = casaDeAnaYBea(ana, bea);
  const h2 = casaDeAna(ana);
  const houses: HouseBookState[] = [
    { houseId: "h1", state: h1.estado },
    { houseId: "h2", state: h2.estado },
  ];

  const store = createMemoryStore();
  await store.saveEvents("house:h1", h1.libro.all());
  await store.saveEvents("house:h2", h2.libro.all());

  // Ana es admin de las dos: firma en la compartida y en la suya.
  const firmados = await helpRecover(codigo, { store, person: ana, houses, now: () => AHORA });
  assertEquals(firmados, 2);
  assertEquals((await store.loadEvents("house:h1")).length, h1.libro.all().length + 1);
  assertEquals((await store.loadEvents("house:h2")).length, h2.libro.all().length + 1);

  // Bea no es admin de "h2": solo firma en la casa que comparte.
  const storeDeBea = createMemoryStore();
  await storeDeBea.saveEvents("house:h1", h1.libro.all());
  await storeDeBea.saveEvents("house:h2", h2.libro.all());
  const deBea = await helpRecover(codigo, {
    store: storeDeBea,
    person: bea,
    houses,
    now: () => AHORA,
  });
  assertEquals(deBea, 1);
  assertEquals((await storeDeBea.loadEvents("house:h1")).length, h1.libro.all().length + 1);
  assertEquals((await storeDeBea.loadEvents("house:h2")).length, h2.libro.all().length);

  // Y un código que no vale: error.
  const error = await assertRejects(
    () => helpRecover("no-es-un-codigo", { store, person: ana, houses, now: () => AHORA }),
    Error,
  );
  assertEquals(error.message, "el codigo de persona no vale");
});

Deno.test("un miembro que no creo la casa firma el rekey", async () => {
  const ana = createPerson();
  const bea = createPerson();
  const nuevas = createPerson();
  // Ana crea la casa y mete a Bea como **admin** (Bea no la ha creado, pero el
  // plegado solo acepta el rekey de un admin: es la regla de `house.ts`).
  const { libro, estado } = casaDeAnaYBea(ana, bea, "admin");
  const store = createMemoryStore();
  await store.saveEvents("house:h1", libro.all());
  const houses: HouseBookState[] = [{ houseId: "h1", state: estado }];

  // Bea (que no creó la casa) ayuda a Ana, que se ha perdido todo.
  const firmados = await helpRecover(codigoNuevo(ana, nuevas), {
    store,
    person: bea,
    houses,
    now: () => AHORA,
  });
  assertEquals(firmados, 1);

  const guardados = await store.loadEvents("house:h1");
  const rekey = guardados.find((evento) => evento.kind === "person_rekeyed");
  assertExists(rekey);
  assertEquals(rekey.author, bea.personId);
  assertEquals(rekey.data, {
    personId: ana.personId,
    signingPublicKey: nuevas.signingPublicKey,
    encryptionPublicKey: nuevas.encryptionPublicKey,
  });
  // El `lamport` y el `seq` salen de **todos** los eventos guardados: el rekey
  // va **después** del `member_added` (que es lo que deja a Ana en la casa).
  assertEquals(rekey.lamport, 3);
  assertEquals(rekey.seq, 1);
  const miembro = guardados.find((evento) => evento.kind === "member_added");
  assertExists(miembro);
  assert(guardados.indexOf(rekey) > guardados.indexOf(miembro));

  // Y al plegar el libro que sale del almacén no se rechaza: las claves de la
  // persona recuperada son las nuevas.
  const plegado = new Book(
    "house:h1",
    ana.personId,
    "d1",
    ana.signingPublicKey,
    ana.signingKey,
    {
      [bea.personId]: bea.signingPublicKey,
    },
  );
  plegado.merge(guardados);
  const despues = foldHouse(plegado);
  assertEquals(plegado.rejected.length, 0);
  assertEquals(despues.members[ana.personId]?.signingPublicKey, nuevas.signingPublicKey);
  assertEquals(despues.members[ana.personId]?.encryptionPublicKey, nuevas.encryptionPublicKey);
});

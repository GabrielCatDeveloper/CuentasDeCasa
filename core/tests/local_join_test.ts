import { assert, assertEquals, assertExists, assertRejects } from "@std/assert";
import {
  addByPersonCode,
  Book,
  createInvite,
  createPerson,
  encodePersonCode,
  foldHouse,
  joinWithInvite,
  normalizeInviteCode,
} from "../mod.ts";
import type { Event, HouseState, Person } from "../mod.ts";

/** La casa "h1" de Ana: ella la crea (y queda siendo su admin). */
function casaDeAna(ana: Person): { libro: Book; estado: HouseState } {
  const libro = new Book("house:h1", ana.personId, "d1", ana.signingPublicKey, ana.signingKey);
  libro.append("house_created", { name: "Casa de Ana" }, 1_700_000_000_000);
  return { libro, estado: foldHouse(libro) };
}

/**
 * El libro de la casa en el **dispositivo de Carlos**: tiene lo que escribió
 * Ana (la casa y la invitación) y lo escribe él.
 */
function libroEnElDispositivoDe(
  carlos: Person,
  ana: Person,
  libroDeAna: Book,
): Book {
  const libro = new Book(
    "house:h1",
    carlos.personId,
    "d1",
    carlos.signingPublicKey,
    carlos.signingKey,
    {
      [ana.personId]: ana.signingPublicKey,
    },
  );
  libro.merge(libroDeAna.all());
  return libro;
}

Deno.test("un admin anade a alguien por su codigo", async () => {
  const ana = createPerson();
  const bea = createPerson();
  const { libro, estado } = casaDeAna(ana);
  const codigoDeBea = encodePersonCode(bea.personId, {
    signingPublicKey: bea.signingPublicKey,
    encryptionPublicKey: bea.encryptionPublicKey,
  });

  const evento = await addByPersonCode("h1", codigoDeBea, {
    book: libro,
    state: estado,
    person: ana,
  });
  assertEquals(evento.kind, "member_added");
  assertEquals(evento.data.personId, bea.personId);
  assertEquals(evento.data.role, "member");

  // Y ahora Bea es miembro de la casa, con las claves de su código.
  const despues = foldHouse(libro);
  const beaEnLaCasa = despues.members[bea.personId];
  assertExists(beaEnLaCasa);
  assertEquals(beaEnLaCasa.role, "member");
  assertEquals(beaEnLaCasa.signingPublicKey, bea.signingPublicKey);
  assertEquals(beaEnLaCasa.encryptionPublicKey, bea.encryptionPublicKey);

  // Bea es miembro (no admin): no puede añadir a nadie.
  const error = await assertRejects(
    () => addByPersonCode("h1", codigoDeBea, { book: libro, state: despues, person: bea }),
    Error,
  );
  assertEquals(error.message, "solo un admin puede anadir a alguien");

  // Un código que no vale.
  const errorDelCodigo = await assertRejects(
    () => addByPersonCode("h1", "no-es-un-codigo", { book: libro, state: despues, person: ana }),
    Error,
  );
  assertEquals(errorDelCodigo.message, "ese codigo no es un codigo de persona");

  // Y alguien que ya está en la casa no se mete otra vez.
  const errorDeLaMiembro = await assertRejects(
    () => addByPersonCode("h1", codigoDeBea, { book: libro, state: despues, person: ana }),
    Error,
  );
  assertEquals(errorDeLaMiembro.message, "esa persona ya es miembro de la casa");
});

Deno.test("solo un admin puede invitar", async () => {
  const ana = createPerson();
  const bea = createPerson();
  const { libro, estado } = casaDeAna(ana);

  // Bea no está en la casa: no puede invitar a nadie.
  const error = await assertRejects(
    () => createInvite("h1", undefined, { book: libro, state: estado, person: bea }),
    Error,
  );
  assertEquals(error.message, "solo un admin puede invitar");
});

Deno.test("el que entra con una invitacion queda esperando", async () => {
  const ana = createPerson();
  const carlos = createPerson();
  const { libro, estado } = casaDeAna(ana);

  const invitacion = await createInvite(
    "h1",
    { role: "editor" },
    { book: libro, state: estado, person: ana, now: () => 1000 },
  );
  assertEquals(invitacion.role, "editor");
  assertEquals(invitacion.maxUses, 1);
  assert(invitacion.hash.length > 0);
  assert(invitacion.code.length > 0);

  // El código lleva las tres partes: la casa, el admin y el secreto.
  const partes = invitacion.code.split("|");
  assertEquals(partes.length, 3);
  assertEquals(partes[0], "h1");
  assertEquals(partes[1], ana.personId);

  // El libro de la casa, en el dispositivo de Carlos.
  const libroDeCarlos = libroEnElDispositivoDe(carlos, ana, libro);

  const enviados: { to: string[]; book: string; epoch: number; events: Event[] }[] = [];
  const esperando = await joinWithInvite(invitacion.code, {
    book: libroDeCarlos,
    person: carlos,
    now: () => 1000,
    send: (to, book, epoch, events) => {
      enviados.push({ to, book, epoch, events });
      return Promise.resolve();
    },
  });
  assertEquals(esperando, {
    houseId: "h1",
    adminId: ana.personId,
    role: "editor",
    inviteId: invitacion.inviteId,
  });

  // Al admin le llega el `invite_used` de Carlos.
  assertEquals(enviados.length, 1);
  assertEquals(enviados[0].to, [ana.personId]);
  assertEquals(enviados[0].book, "house:h1");
  assertEquals(enviados[0].epoch, 1);
  assertEquals(enviados[0].events.length, 1);
  assertEquals(enviados[0].events[0].kind, "invite_used");
  assertEquals(enviados[0].events[0].data.personId, carlos.personId);

  // Y el `invite_used` queda en el libro de la casa.
  const usados = libroDeCarlos.all().filter((evento) => evento.kind === "invite_used");
  assertEquals(usados.length, 1);
  assertEquals(usados[0].data.personId, carlos.personId);
});

Deno.test("un codigo de invitacion gastado no vale", async () => {
  const ana = createPerson();
  const carlos = createPerson();
  const { libro, estado } = casaDeAna(ana);
  const invitacion = await createInvite("h1", undefined, {
    book: libro,
    state: estado,
    person: ana,
  });
  const libroDeCarlos = libroEnElDispositivoDe(carlos, ana, libro);

  // La primera vez sí vale.
  const esperando = await joinWithInvite(invitacion.code, {
    book: libroDeCarlos,
    person: carlos,
  });
  assertEquals(esperando.inviteId, invitacion.inviteId);

  // La segunda vez no: la invitación ya está gastada (un solo uso).
  const error = await assertRejects(
    () => joinWithInvite(invitacion.code, { book: libroDeCarlos, person: carlos }),
    Error,
  );
  assertEquals(error.message, "invite_used");
});

Deno.test("un codigo de invitacion caducado no vale", async () => {
  const ana = createPerson();
  const carlos = createPerson();
  const { libro, estado } = casaDeAna(ana);
  const invitacion = await createInvite("h1", { days: 1 }, {
    book: libro,
    state: estado,
    person: ana,
    now: () => 1000,
  });
  assertEquals(invitacion.expiresAt, 1000 + 86_400_000);
  const libroDeCarlos = libroEnElDispositivoDe(carlos, ana, libro);

  // Un milisegundo después de caducar: no vale.
  const error = await assertRejects(
    () =>
      joinWithInvite(invitacion.code, {
        book: libroDeCarlos,
        person: carlos,
        now: () => 1000 + 86_400_001,
      }),
    Error,
  );
  assertEquals(error.message, "invite_expired");

  // Y justo al caducar tampoco vale (lo que caduca, caduca).
  const errorJusto = await assertRejects(
    () =>
      joinWithInvite(invitacion.code, {
        book: libroDeCarlos,
        person: carlos,
        now: () => 1000 + 86_400_000,
      }),
    Error,
  );
  assertEquals(errorJusto.message, "invite_expired");
});

Deno.test("un codigo de invitacion de otro secreto no vale", async () => {
  const ana = createPerson();
  const carlos = createPerson();
  const { libro, estado } = casaDeAna(ana);
  const invitacion = await createInvite("h1", undefined, {
    book: libro,
    state: estado,
    person: ana,
  });
  const libroDeCarlos = libroEnElDispositivoDe(carlos, ana, libro);

  // El secreto es lo que dice a qué invitación es el código: con otro
  // secreto el código no vale, aunque la casa y el admin sean los mismos.
  const partes = invitacion.code.split("|");
  const error = await assertRejects(
    () =>
      joinWithInvite(`${partes[0]}|${partes[1]}|${"A".repeat(43)}`, {
        book: libroDeCarlos,
        person: carlos,
      }),
    Error,
  );
  assertEquals(error.message, "ese codigo no es un codigo de invitacion");
});

Deno.test("un codigo de invitacion se normaliza", async () => {
  // El normalizador es el del núcleo: sin espacios ni guiones y en mayúsculas.
  assertEquals(normalizeInviteCode("abcdefghjk"), "ABCDEFGHJK");
  assertEquals(normalizeInviteCode("abcd-efgh jk"), "ABCDEFGHJK");
  // Un código que no vale sale vacío (la `I` no está en el alfabeto).
  assertEquals(normalizeInviteCode("ABCDEFGHIJ"), "");
  assertEquals(normalizeInviteCode("no-es-un-codigo"), "");

  // Y un código que no es de invitación no vale.
  const ana = createPerson();
  const carlos = createPerson();
  const { libro } = casaDeAna(ana);
  const error = await assertRejects(
    () => joinWithInvite("no-es-un-codigo", { book: libro, person: carlos }),
    Error,
  );
  assertEquals(error.message, "ese codigo no es un codigo de invitacion");
});

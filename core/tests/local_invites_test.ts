import { assertEquals, assertExists, assertRejects } from "@std/assert";
import {
  acceptJoin,
  addByPersonCode,
  Book,
  canEmit,
  createInvite,
  createPerson,
  encodePersonCode,
  foldHouse,
  inviteCodeOf,
  joinWithInvite,
  listInvites,
  revokeInvite,
} from "../mod.ts";
import type { HouseState, Person } from "../mod.ts";

/**
 * El libro de la casa "h1" en el dispositivo de Ana: ella la crea (y queda
 * siendo su admin).
 *
 * `publicKeys` son las claves públicas de los demás: sin ellas sus eventos no
 * entran en el libro (es el buzón del admin lo que se los trae).
 */
function casaDeAna(
  ana: Person,
  publicKeys?: Record<string, string>,
): { libro: Book; estado: HouseState } {
  const libro = new Book(
    "house:h1",
    ana.personId,
    "d1",
    ana.signingPublicKey,
    ana.signingKey,
    publicKeys,
  );
  libro.append("house_created", { name: "Casa de Ana" }, 100);
  return { libro, estado: foldHouse(libro) };
}

/**
 * El libro de la casa en el **dispositivo de Carlos**: tiene lo que escribió
 * Ana (la casa y las invitaciones) y lo escribe él.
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

/** El código de persona de alguien: lo que se manda al admin por el buzón. */
function codigoDe(persona: Person): string {
  return encodePersonCode(persona.personId, {
    signingPublicKey: persona.signingPublicKey,
    encryptionPublicKey: persona.encryptionPublicKey,
  });
}

Deno.test("solo salen las invitaciones vigentes", async () => {
  const ana = createPerson();
  const bea = createPerson();
  const carlos = createPerson();
  const { libro, estado } = casaDeAna(ana, { [carlos.personId]: carlos.signingPublicKey });

  // Los límites son los del servidor de Deno: de 1 a 20 usos y de 1 a 30 días.
  const errorDeLosUsos = await assertRejects(
    () => createInvite("h1", { maxUses: 0 }, { book: libro, state: estado, person: ana }),
    Error,
  );
  assertEquals(errorDeLosUsos.message, "maxUses fuera de rango");
  const errorDeLosUsosDeMas = await assertRejects(
    () => createInvite("h1", { maxUses: 21 }, { book: libro, state: estado, person: ana }),
    Error,
  );
  assertEquals(errorDeLosUsosDeMas.message, "maxUses fuera de rango");
  const errorDeLosDias = await assertRejects(
    () => createInvite("h1", { days: 0 }, { book: libro, state: estado, person: ana }),
    Error,
  );
  assertEquals(errorDeLosDias.message, "days fuera de rango");
  const errorDeLosDiasDeMas = await assertRejects(
    () => createInvite("h1", { days: 31 }, { book: libro, state: estado, person: ana }),
    Error,
  );
  assertEquals(errorDeLosDiasDeMas.message, "days fuera de rango");

  // Las tres se crean en instantes distintos y **no** en el orden de la lista:
  // la lista se ordena por `createdAt` (y a igualdad por `inviteId`), no por el
  // orden del libro.
  const primera = await createInvite("h1", { days: 1 }, {
    book: libro,
    state: estado,
    person: ana,
    now: () => 1000,
  });
  const segunda = await createInvite("h1", { days: 7 }, {
    book: libro,
    state: estado,
    person: ana,
    now: () => 3000,
  });
  const tercera = await createInvite("h1", { days: 7 }, {
    book: libro,
    state: estado,
    person: ana,
    now: () => 2000,
  });

  // Las tres están vigentes: ninguna ha caducado, ninguna se ha gastado y
  // ninguna está revocada.
  const lista = await listInvites("h1", {
    book: libro,
    state: estado,
    person: ana,
    now: () => 1000,
  });
  assertEquals(lista.length, 3);
  // La más antigua primero: la que se creó antes (la de `days: 1`).
  assertEquals(lista[0].inviteId, primera.inviteId);
  // Y luego las otras dos, por su `createdAt` (no por el orden del libro).
  assertEquals(lista[1].inviteId, tercera.inviteId);
  assertEquals(lista[2].inviteId, segunda.inviteId);
  // Y cada una con sus datos.
  assertEquals(lista[0].houseId, "h1");
  assertEquals(lista[0].role, "member");
  assertEquals(lista[0].createdAt, 1000);
  assertEquals(lista[0].expiresAt, 1000 + 86_400_000);
  assertEquals(lista[0].maxUses, 1);
  assertEquals(lista[0].uses, 0);
  assertEquals(lista[0].revokedAt, null);
  assertEquals(lista[0].hash, primera.hash);

  // El código en claro se puede rehacer con el hash y el secreto.
  const secreto = primera.code.split("|")[2];
  assertEquals(
    inviteCodeOf("h1", primera.hash, secreto, { book: libro, person: ana }),
    primera.code,
  );
  // Y un hash que no es de ninguna invitación no da código.
  assertEquals(inviteCodeOf("h1", "no-es-un-hash", secreto, { book: libro, person: ana }), null);

  // La primera, **justo** al caducar, ya no sale.
  const sinCaducadas = await listInvites("h1", {
    book: libro,
    state: estado,
    person: ana,
    now: () => 1000 + 86_400_000,
  });
  assertEquals(sinCaducadas.length, 2);
  assertEquals(sinCaducadas[0].inviteId, tercera.inviteId);

  // Y una invitación **gastada** tampoco sale: Carlos entra con la segunda.
  const libroDeCarlos = libroEnElDispositivoDe(carlos, ana, libro);
  await joinWithInvite(segunda.code, {
    book: libroDeCarlos,
    person: carlos,
    now: () => 3500,
  });
  // Su `invite_used` le llega al admin por el buzón.
  libro.merge(libroDeCarlos.all().filter((evento) => evento.kind === "invite_used"));
  const sinGastadas = await listInvites("h1", {
    book: libro,
    state: estado,
    person: ana,
    now: () => 1000 + 86_400_000,
  });
  assertEquals(sinGastadas.length, 1);
  assertEquals(sinGastadas[0].inviteId, tercera.inviteId);

  // Y verlas lo decide un admin: Bea es miembro, pero no admin.
  await addByPersonCode("h1", codigoDe(bea), {
    book: libro,
    state: estado,
    person: ana,
    now: () => 4000,
  });
  const error = await assertRejects(
    () =>
      listInvites("h1", {
        book: libro,
        state: foldHouse(libro),
        person: bea,
        now: () => 4000,
      }),
    Error,
  );
  assertEquals(error.message, "solo un admin puede ver las invitaciones");

  // Los extremos de los límites sí valen: veinte usos y treinta días.
  const enElLimite = await createInvite("h1", { maxUses: 20, days: 30 }, {
    book: libro,
    state: estado,
    person: ana,
    now: () => 4500,
  });
  assertEquals(enElLimite.maxUses, 20);
  assertEquals(enElLimite.expiresAt, 4500 + 30 * 86_400_000);
});

Deno.test("una invitacion revocada no vale", async () => {
  const ana = createPerson();
  const bea = createPerson();
  const carlos = createPerson();
  const { libro, estado } = casaDeAna(ana, { [bea.personId]: bea.signingPublicKey });

  const invitacion = await createInvite("h1", undefined, {
    book: libro,
    state: estado,
    person: ana,
    now: () => 1000,
  });
  // Los valores por defecto no cambian: `member`, un uso y siete días.
  assertEquals(invitacion.role, "member");
  assertEquals(invitacion.maxUses, 1);
  assertEquals(invitacion.expiresAt, 1000 + 7 * 86_400_000);

  const antesDeRevocar = foldHouse(libro);

  // Ana la revoca: la revocación se queda con su hora.
  await revokeInvite("h1", invitacion.inviteId, {
    book: libro,
    state: estado,
    person: ana,
    now: () => 2000,
  });
  const revocaciones = libro.all().filter((evento) => evento.kind === "invite_revoked");
  assertEquals(revocaciones.length, 1);
  assertEquals(revocaciones[0].data.inviteId, invitacion.inviteId);
  assertEquals(revocaciones[0].data.revokedAt, 2000);

  // Y revocar no cambia el estado de la casa: la invitación revocada no sale
  // en la lista, pero la casa es la misma.
  assertEquals(foldHouse(libro), antesDeRevocar);

  // Y ya no sale en la lista.
  const lista = await listInvites("h1", {
    book: libro,
    state: estado,
    person: ana,
    now: () => 2000,
  });
  assertEquals(lista.length, 0);

  // Y su código no vale.
  const error = await assertRejects(
    () => joinWithInvite(invitacion.code, { book: libro, person: carlos, now: () => 3000 }),
    Error,
  );
  assertEquals(error.message, "invite_revoked");

  // Revocar otra vez no lanza y no añade otro evento: la hora de la primera
  // revocación es la que manda.
  await revokeInvite("h1", invitacion.inviteId, {
    book: libro,
    state: estado,
    person: ana,
    now: () => 4000,
  });
  const revocacionesDespues = libro.all().filter((evento) => evento.kind === "invite_revoked");
  assertEquals(revocacionesDespues.length, 1);
  assertEquals(revocacionesDespues[0].data.revokedAt, 2000);

  // Una invitación que no existe no se puede revocar.
  const errorDeLaQueNoExiste = await assertRejects(
    () =>
      revokeInvite("h1", "no-existe", {
        book: libro,
        state: estado,
        person: ana,
        now: () => 4000,
      }),
    Error,
  );
  assertEquals(errorDeLaQueNoExiste.message, "invite_not_found");

  // Y revocar lo decide un admin: Bea es miembro, pero no admin.
  await addByPersonCode("h1", codigoDe(bea), {
    book: libro,
    state: estado,
    person: ana,
    now: () => 4000,
  });
  const errorDeBea = await assertRejects(
    () =>
      revokeInvite("h1", invitacion.inviteId, {
        book: libro,
        state: foldHouse(libro),
        person: bea,
        now: () => 4000,
      }),
    Error,
  );
  assertEquals(errorDeBea.message, "solo un admin puede revocar una invitacion");

  // Y una revocación que no es de un admin no cuenta: el plegado la rechaza.
  const libroDeBea = new Book(
    "house:h1",
    bea.personId,
    "d1",
    bea.signingPublicKey,
    bea.signingKey,
    {
      [ana.personId]: ana.signingPublicKey,
    },
  );
  libroDeBea.merge(libro.all());
  libroDeBea.append("invite_revoked", { inviteId: invitacion.inviteId, revokedAt: 2500 }, 2500);
  libro.merge(
    libroDeBea.all().filter((evento) =>
      evento.kind === "invite_revoked" && evento.author === bea.personId
    ),
  );
  foldHouse(libro);
  const rechazados = libro.rejected.filter((rechazado) =>
    rechazado.event.kind === "invite_revoked"
  );
  assertEquals(rechazados.length, 1);
  assertEquals(rechazados[0].code, "not_admin");
  // Y la regla lo dice: solo un admin puede revocar.
  assertEquals(canEmit(foldHouse(libro), "invite_revoked", bea.personId, {}), "not_admin");
  assertEquals(canEmit(foldHouse(libro), "invite_revoked", ana.personId, {}), true);
});

Deno.test("el admin acepta a quien entro con un codigo", async () => {
  const ana = createPerson();
  const bea = createPerson();
  const carlos = createPerson();
  const { libro, estado } = casaDeAna(ana, { [carlos.personId]: carlos.signingPublicKey });

  // Ana crea una invitación de editor.
  const invitacion = await createInvite("h1", { role: "editor" }, {
    book: libro,
    state: estado,
    person: ana,
    now: () => 1000,
  });

  // Carlos entra con el código y se queda esperando.
  const libroDeCarlos = libroEnElDispositivoDe(carlos, ana, libro);
  const esperando = await joinWithInvite(invitacion.code, {
    book: libroDeCarlos,
    person: carlos,
    now: () => 2000,
  });
  assertEquals(esperando.inviteId, invitacion.inviteId);
  assertEquals(esperando.role, "editor");

  // Su `invite_used` le llega al admin por el buzón: lo lee el admin (o su
  // otro dispositivo), que es quien lo comprueba y mete al miembro.
  libro.merge(libroDeCarlos.all().filter((evento) => evento.kind === "invite_used"));

  // Y el admin lo acepta: entra con el papel de la invitación.
  const evento = await acceptJoin("h1", codigoDe(carlos), {
    book: libro,
    state: foldHouse(libro),
    person: ana,
    now: () => 4000,
  });
  assertEquals(evento.kind, "member_joined");
  assertEquals(evento.data.personId, carlos.personId);
  assertEquals(evento.data.role, "editor");
  // El nombre **no** va en el suceso: lo firma quien entra, en la casa (con su
  // `member_profile`).
  assertEquals(Object.hasOwn(evento.data, "name"), false);
  assertEquals(evento.data.signingPublicKey, carlos.signingPublicKey);
  assertEquals(evento.data.encryptionPublicKey, carlos.encryptionPublicKey);
  assertEquals(evento.at, 4000);

  // Y Carlos ya es miembro de la casa.
  const despues = foldHouse(libro);
  const carlosEnLaCasa = despues.members[carlos.personId];
  assertExists(carlosEnLaCasa);
  assertEquals(carlosEnLaCasa.role, "editor");
  assertEquals(carlosEnLaCasa.signingPublicKey, carlos.signingPublicKey);

  // Aceptarlo otra vez no vale: ya es miembro de la casa.
  const error = await assertRejects(
    () =>
      acceptJoin("h1", codigoDe(carlos), {
        book: libro,
        state: despues,
        person: ana,
        now: () => 4000,
      }),
    Error,
  );
  assertEquals(error.message, "esa persona ya es miembro de la casa");

  // Y un código que no vale no mete a nadie.
  const errorDelCodigo = await assertRejects(
    () =>
      acceptJoin("h1", "no-es-un-codigo", {
        book: libro,
        state: despues,
        person: ana,
        now: () => 4000,
      }),
    Error,
  );
  assertEquals(errorDelCodigo.message, "ese codigo no es un codigo de persona");

  // Quien no entró con una invitación entra como `member`: no se sabe de qué
  // invitación viene.
  const eventoDeBea = await acceptJoin("h1", codigoDe(bea), {
    book: libro,
    state: despues,
    person: ana,
    now: () => 4000,
  });
  assertEquals(eventoDeBea.kind, "member_joined");
  assertEquals(eventoDeBea.data.personId, bea.personId);
  assertEquals(eventoDeBea.data.role, "member");

  // Y admitir a alguien lo decide un admin: Bea es miembro, pero no admin.
  const errorDeBea = await assertRejects(
    () =>
      acceptJoin("h1", codigoDe(carlos), {
        book: libro,
        state: foldHouse(libro),
        person: bea,
        now: () => 4000,
      }),
    Error,
  );
  assertEquals(errorDeBea.message, "solo un admin puede admitir a alguien");
});

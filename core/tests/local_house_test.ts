import { assert, assertEquals, assertExists, assertThrows } from "@std/assert";
import {
  Book,
  canEmit,
  createPerson,
  foldHouse,
  needsRotation,
  newHouseKey,
  openForPerson,
  sealHouseKeyFor,
  signEvent,
} from "../mod.ts";
import type { Event, HouseMember, Person } from "../mod.ts";

/** El nombre del libro de la casa de estos tests. */
const LIBRO = "house:h1";

/** El `info` con el que se sella la clave de la casa. */
const INFO = "cdc-house-key-v1";

/**
 * Un evento firmado de una persona, con el reloj lógico que le toca.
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

Deno.test("solo un admin anade a alguien", () => {
  const ana = createPerson();
  const bea = createPerson();

  // El libro de la casa: Ana la crea y añade a Bea como editor.
  const libro = new Book(LIBRO, ana.personId, "d1", ana.signingPublicKey, ana.signingKey, {
    [bea.personId]: bea.signingPublicKey,
  });
  libro.append("house_created", { name: "Casa de Ana" }, 1_700_000_000_000);
  const anadida = libro.append(
    "member_added",
    { personId: bea.personId, role: "editor" },
    1_700_000_001_000,
  );

  const estado = foldHouse(libro);
  const beaEnLaCasa: HouseMember | undefined = estado.members[bea.personId];
  assertExists(beaEnLaCasa);
  assertEquals(beaEnLaCasa.role, "editor");
  assertEquals(beaEnLaCasa.joinedAt, anadida.at);
  // Quien crea la casa es su admin (como en el servidor).
  assertEquals(estado.createdBy, ana.personId);
  assertEquals(estado.name, "Casa de Ana");
  assertEquals(estado.members[ana.personId]?.role, "admin");

  // Bea es editor: no puede añadir a nadie.
  assertEquals(canEmit(estado, "member_added", bea.personId, { personId: "x" }), "not_admin");
  // Ana es la admin: sí puede.
  assertEquals(canEmit(estado, "member_added", ana.personId, { personId: "x" }), true);

  // Y el plegado: el `member_added` de Bea (editor) no cuenta.
  libro.merge([
    eventoDe(bea, 1, 3, 1_700_000_002_000, "member_added", {
      personId: "x",
      role: "member",
    }),
  ]);
  const despues = foldHouse(libro);
  assertEquals(libro.rejected.length, 1);
  assertEquals(libro.rejected[0].code, "not_admin");
  assertEquals(Object.hasOwn(despues.members, "x"), false);
});

Deno.test("quien se va no puede volver a entrar", () => {
  const ana = createPerson();
  const carlos = createPerson();
  const bea = createPerson();

  // Ana crea la casa, añade a Carlos y Carlos se va.
  const libro = new Book(LIBRO, ana.personId, "d1", ana.signingPublicKey, ana.signingKey, {
    [carlos.personId]: carlos.signingPublicKey,
  });
  libro.append("house_created", { name: "Casa" }, 1_700_000_000_000);
  libro.append("member_added", { personId: carlos.personId, role: "member" }, 1_700_000_001_000);
  libro.merge([
    eventoDe(carlos, 1, 3, 1_700_000_002_000, "member_left", { personId: carlos.personId }),
  ]);

  const estado = foldHouse(libro);
  const carlosEnLaCasa: HouseMember | undefined = estado.members[carlos.personId];
  assertEquals(carlosEnLaCasa, undefined);
  assertEquals(libro.rejected.length, 0);

  // Y el que se va ya no puede volver a entrar: no es admin (ni miembro).
  assertEquals(
    canEmit(estado, "member_added", carlos.personId, { personId: bea.personId }),
    "not_admin",
  );
  // Salir lo puede hacer un miembro, pero quien no está en la casa no.
  assertEquals(
    canEmit(estado, "member_left", carlos.personId, { personId: carlos.personId }),
    "not_member",
  );

  // El único admin no se puede quitar.
  assertEquals(
    canEmit(estado, "member_removed", ana.personId, { personId: ana.personId }),
    "last_admin",
  );
  // Pero con otra admin, quitar a Ana sí puede.
  const libroConDos = new Book(
    LIBRO,
    ana.personId,
    "d1",
    ana.signingPublicKey,
    ana.signingKey,
    {
      [bea.personId]: bea.signingPublicKey,
    },
  );
  libroConDos.append("house_created", { name: "Casa" }, 1_700_000_000_000);
  libroConDos.append("member_added", { personId: bea.personId, role: "admin" }, 1_700_000_001_000);
  const estadoConDos = foldHouse(libroConDos);
  assertEquals(
    canEmit(estadoConDos, "member_removed", ana.personId, { personId: ana.personId }),
    true,
  );
});

Deno.test("la clave se rota cada treinta dias", () => {
  // La casa es nueva: no hay que rotar.
  assertEquals(needsRotation(0, 0), false);
  assertEquals(needsRotation(0, 2_592_000_000), false);
  assertEquals(needsRotation(0, 2_592_000_001), true);

  // Justo a los treinta días todavía no hay que rotar: hace falta que paseen.
  assertEquals(needsRotation(1_000, 1_000 + 2_592_000_000), false);
  assertEquals(needsRotation(1_000, 1_000 + 2_592_000_001), true);

  // Y en el libro: Ana rota la clave y la época sube.
  const ana = createPerson();
  const libro = new Book(LIBRO, ana.personId, "d1", ana.signingPublicKey, ana.signingKey);
  libro.append("house_created", { name: "Casa" }, 1_700_000_000_000);
  libro.append("key_rotated", { epoch: 2 }, 1_700_000_001_000);
  assertEquals(foldHouse(libro).epoch, 2);
  assertEquals(libro.rejected.length, 0);

  // Una época **menor** no cuenta: la época de la clave no retrocede.
  const libroViejo = new Book(
    LIBRO,
    ana.personId,
    "d1",
    ana.signingPublicKey,
    ana.signingKey,
  );
  libroViejo.append("house_created", { name: "Casa" }, 1_700_000_000_000);
  libroViejo.append("key_rotated", { epoch: 2 }, 1_700_000_001_000);
  libroViejo.append("key_rotated", { epoch: 1 }, 1_700_000_002_000);
  assertEquals(foldHouse(libroViejo).epoch, 2);
  assertEquals(libroViejo.rejected.length, 1);
  assertEquals(libroViejo.rejected[0].code, "not_admin");
});

Deno.test("la clave rota se sella para cada miembro", () => {
  const ana = createPerson();
  const bea = createPerson();
  const carlos = createPerson();

  // Ana crea la casa y añade a Bea con sus claves públicas.
  const libro = new Book(LIBRO, ana.personId, "d1", ana.signingPublicKey, ana.signingKey, {
    [bea.personId]: bea.signingPublicKey,
  });
  libro.append("house_created", { name: "Casa" }, 1_700_000_000_000);
  libro.append(
    "member_added",
    {
      personId: bea.personId,
      role: "editor",
      signingPublicKey: bea.signingPublicKey,
      encryptionPublicKey: bea.encryptionPublicKey,
    },
    1_700_000_001_000,
  );

  const estado = foldHouse(libro);
  const beaEnLaCasa: HouseMember | undefined = estado.members[bea.personId];
  assertExists(beaEnLaCasa);

  // La clave nueva de la casa, sellada para Bea.
  const nuevaClave = newHouseKey();
  const caja = sealHouseKeyFor(nuevaClave, beaEnLaCasa);

  // La caja lleva la clave pública efímera y el sobre, en base64url sin relleno.
  assert(/^[A-Za-z0-9_-]+$/.test(caja.ephemeralPublicKey));
  assert(/^[A-Za-z0-9_-]+$/.test(caja.box));
  assert(!caja.box.includes("="));
  assert(!caja.ephemeralPublicKey.includes("="));

  // Bea la abre con su clave privada de cifrado: sale la clave exacta.
  const abierta = openForPerson(caja, bea.encryptionKey, INFO);
  assertEquals(abierta.length, 32);
  assertEquals(abierta, nuevaClave);

  // Carlos no la abre: la caja es de Bea.
  const error = assertThrows(
    () => openForPerson(caja, carlos.encryptionKey, INFO),
    Error,
  );
  assertEquals(error.message, "no se puede abrir la caja");

  // Y un miembro sin clave pública de cifrado: la clave no vale.
  const sinClave: HouseMember = { ...beaEnLaCasa, encryptionPublicKey: null };
  const errorSinClave = assertThrows(
    () => sealHouseKeyFor(nuevaClave, sinClave),
    Error,
  );
  assertEquals(errorSinClave.message, "la clave no vale");
});

Deno.test("un evento que no se conoce no cuenta", () => {
  const ana = createPerson();
  const libro = new Book(LIBRO, ana.personId, "d1", ana.signingPublicKey, ana.signingKey);
  libro.append("house_created", { name: "Casa" }, 1_700_000_000_000);
  // Un evento de un tipo que este módulo no conoce (qué tipos hay lo decide
  // otra cosa): no cuenta y se apunta por qué.
  libro.append("expense_created", { name: "Pan" }, 1_700_000_001_000);

  const estado = foldHouse(libro);
  assertEquals(libro.rejected.length, 1);
  assertEquals(libro.rejected[0].code, "unknown_kind");
  // La casa sigue como estaba: lo que no vale no toca el estado.
  assertEquals(estado.name, "Casa");
  assertEquals(estado.createdBy, ana.personId);
});

Deno.test("la casa solo se puede crear una vez", () => {
  const ana = createPerson();
  const bea = createPerson();
  const libro = new Book(LIBRO, ana.personId, "d1", ana.signingPublicKey, ana.signingKey, {
    [bea.personId]: bea.signingPublicKey,
  });
  libro.append("house_created", { name: "Casa de Ana" }, 1_700_000_000_000);
  // Otra persona intenta crear la casa: no cuenta (la casa ya la creó Ana).
  libro.merge([
    eventoDe(bea, 1, 2, 1_700_000_001_000, "house_created", { name: "Casa de Bea" }),
  ]);

  const estado = foldHouse(libro);
  // El nombre y quien la creó son los del primero.
  assertEquals(estado.name, "Casa de Ana");
  assertEquals(estado.createdBy, ana.personId);
  // Y el evento que no cuenta no mete a nadie en la casa.
  assertEquals(Object.hasOwn(estado.members, bea.personId), false);
  assertEquals(libro.rejected.length, 1);
  assertEquals(libro.rejected[0].code, "not_creator");
});

Deno.test("un admin mete a alguien con member joined", () => {
  const ana = createPerson();
  const bea = createPerson();
  const libro = new Book(LIBRO, ana.personId, "d1", ana.signingPublicKey, ana.signingKey, {
    [bea.personId]: bea.signingPublicKey,
  });
  libro.append("house_created", { name: "Casa" }, 1_700_000_000_000);
  const unido = libro.append(
    "member_joined",
    { personId: bea.personId, role: "editor" },
    1_700_000_001_000,
  );
  // El nombre de Bea lo firma ella misma (con un `member_profile`): no lo
  // trae el suceso de entrar. Va en otro dispositivo (`d2`).
  libro.merge([
    eventoDe(bea, 1, 3, 1_700_000_002_000, "member_profile", { name: "Bea" }, "d2"),
  ]);

  const estado = foldHouse(libro);
  const beaEnLaCasa: HouseMember | undefined = estado.members[bea.personId];
  assertExists(beaEnLaCasa);
  assertEquals(beaEnLaCasa.role, "editor");
  assertEquals(beaEnLaCasa.name, "Bea");
  assertEquals(beaEnLaCasa.joinedAt, unido.at);
  assertEquals(libro.rejected.length, 0);
});

Deno.test("la invitacion pendiente es la ultima que se crea", () => {
  const ana = createPerson();
  const libro = new Book(LIBRO, ana.personId, "d1", ana.signingPublicKey, ana.signingKey);
  libro.append("house_created", { name: "Casa" }, 1_700_000_000_000);
  libro.append(
    "invite_created",
    { inviteId: "inv-1", role: "member", expiresAt: 1_700_003_600_000, maxUses: 1 },
    1_700_000_001_000,
  );
  libro.append(
    "invite_created",
    { inviteId: "inv-2", role: "member", expiresAt: 1_700_003_600_000, maxUses: 1 },
    1_700_000_002_000,
  );

  const estado = foldHouse(libro);
  // La invitación pendiente es la última que se creó.
  assertEquals(estado.pendingInviteId, "inv-2");
  assertEquals(libro.rejected.length, 0);
});

Deno.test("una invitacion usada mete al miembro en la casa", () => {
  const ana = createPerson();
  const bea = createPerson();
  const libro = new Book(LIBRO, ana.personId, "d1", ana.signingPublicKey, ana.signingKey);
  libro.append("house_created", { name: "Casa" }, 1_700_000_000_000);
  libro.append(
    "invite_created",
    { inviteId: "inv-1", role: "editor", expiresAt: 1_700_003_600_000, maxUses: 1 },
    1_700_000_001_000,
  );
  // La invitación la usa Ana (la admin): mete al miembro igual que un
  // `member_added`.
  const usada = libro.append(
    "invite_used",
    { inviteId: "inv-1", personId: bea.personId, role: "editor" },
    1_700_000_002_000,
  );

  const estado = foldHouse(libro);
  const beaEnLaCasa: HouseMember | undefined = estado.members[bea.personId];
  assertExists(beaEnLaCasa);
  assertEquals(beaEnLaCasa.role, "editor");
  assertEquals(beaEnLaCasa.joinedAt, usada.at);
  assertEquals(libro.rejected.length, 0);
});

Deno.test("un cambio de claves cambia las del miembro", () => {
  const ana = createPerson();
  const bea = createPerson();
  const nuevas = createPerson();
  const libro = new Book(LIBRO, ana.personId, "d1", ana.signingPublicKey, ana.signingKey, {
    [bea.personId]: bea.signingPublicKey,
  });
  libro.append("house_created", { name: "Casa" }, 1_700_000_000_000);
  libro.append(
    "member_added",
    {
      personId: bea.personId,
      role: "editor",
      signingPublicKey: bea.signingPublicKey,
      encryptionPublicKey: bea.encryptionPublicKey,
    },
    1_700_000_001_000,
  );
  // Ana (la admin) cambia las claves de Bea: las nuevas valen.
  libro.append(
    "person_rekeyed",
    {
      personId: bea.personId,
      signingPublicKey: nuevas.signingPublicKey,
      encryptionPublicKey: nuevas.encryptionPublicKey,
    },
    1_700_000_002_000,
  );

  const estado = foldHouse(libro);
  const beaEnLaCasa: HouseMember | undefined = estado.members[bea.personId];
  assertExists(beaEnLaCasa);
  assertEquals(beaEnLaCasa.signingPublicKey, nuevas.signingPublicKey);
  assertEquals(beaEnLaCasa.encryptionPublicKey, nuevas.encryptionPublicKey);
  assertEquals(libro.rejected.length, 0);
});

Deno.test("un cambio de claves de alguien de fuera no cuenta", () => {
  const ana = createPerson();
  const libro = new Book(LIBRO, ana.personId, "d1", ana.signingPublicKey, ana.signingKey);
  libro.append("house_created", { name: "Casa" }, 1_700_000_000_000);
  // Las claves de alguien que no está en la casa: no hay a quién cambiárselas.
  libro.append(
    "person_rekeyed",
    { personId: "nadie", signingPublicKey: "abc", encryptionPublicKey: "def" },
    1_700_000_001_000,
  );

  foldHouse(libro);
  assertEquals(libro.rejected.length, 1);
  assertEquals(libro.rejected[0].code, "not_member");
});

Deno.test("el contacto de confianza puede cambiar las claves de otro", () => {
  const ana = createPerson();
  const bea = createPerson();
  const contacto = createPerson();
  const otro = createPerson();
  const libro = new Book(LIBRO, ana.personId, "d1", ana.signingPublicKey, ana.signingKey, {
    [bea.personId]: bea.signingPublicKey,
  });
  libro.append("house_created", { name: "Casa" }, 1_700_000_000_000);
  libro.append("member_added", { personId: bea.personId, role: "editor" }, 1_700_000_001_000);
  const estado = foldHouse(libro);

  const datos = { personId: bea.personId };
  // Lo firma la admin de la casa: siempre vale.
  assertEquals(canEmit(estado, "person_rekeyed", ana.personId, datos), true);
  // Sin contacto de confianza, solo lo puede firmar un admin.
  assertEquals(
    canEmit(estado, "person_rekeyed", contacto.personId, datos),
    "not_trusted_contact",
  );
  // El contacto de confianza de la persona sí lo puede firmar.
  assertEquals(
    canEmit(estado, "person_rekeyed", contacto.personId, datos, contacto.personId),
    true,
  );
  // Pero si el contacto de confianza es otro, no vale.
  assertEquals(
    canEmit(estado, "person_rekeyed", contacto.personId, datos, otro.personId),
    "not_trusted_contact",
  );
});

// Los miembros de la casa en local: los roles, el tesorero, la participación,
// las bajas de admin a 24 h y el salir de la casa.
// Estos tests son **sin servidor** y **sin red**: solo el libro en memoria.
import { assertEquals, assertExists, assertNotStrictEquals } from "@std/assert";
import {
  applyDueDemotions,
  Book,
  createPerson,
  demotionDate,
  emptyHouseState,
  foldHouse,
  signEvent,
} from "../mod.ts";
import type { Event, HouseMember, Person } from "../mod.ts";

/** El nombre del libro de la casa de estos tests. */
const LIBRO = "house:h1";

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
): Event {
  return signEvent(
    {
      v: 1,
      id: crypto.randomUUID(),
      book: LIBRO,
      device: "d1",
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

/** Un miembro de la casa, o un error si no está. */
function miembroDe(
  estado: { members: Record<string, HouseMember> },
  personId: string,
): HouseMember {
  const miembro = estado.members[personId];
  assertExists(miembro);
  return miembro;
}

Deno.test("un admin baja a otro admin y la baja se programa a 24 h", () => {
  const ana = createPerson();
  const bea = createPerson();

  // La casa: Ana la crea y Bea entra como admin.
  const libro = new Book(LIBRO, ana.personId, "d1", ana.signingPublicKey, ana.signingKey, {
    [bea.personId]: bea.signingPublicKey,
  });
  libro.append("house_created", { name: "Casa" }, 500);
  libro.append("member_added", { personId: bea.personId, role: "admin" }, 600);
  // Ana programa la baja de Bea para dentro de 24 h.
  libro.append(
    "demotion_scheduled",
    { personId: bea.personId, to: "member", effectiveAt: demotionDate(1_000) },
    1_000,
  );

  const estado = foldHouse(libro);
  const baja = miembroDe(estado, bea.personId).pendingDemotion;
  assertExists(baja);
  assertEquals(baja.to, "member");
  assertEquals(baja.effectiveAt, 86_401_000);
  assertEquals(baja.requestedAt, 1_000);
  assertEquals(baja.requestedBy, ana.personId);
  // La baja **no es inmediata**: Bea sigue siendo admin.
  assertEquals(miembroDe(estado, bea.personId).role, "admin");
  assertEquals(libro.rejected.length, 0);

  // Todavía no ha vencido: la baja sigue pendiente.
  const antes = applyDueDemotions(estado, 86_400_999);
  assertExists(miembroDe(antes, bea.personId).pendingDemotion);
  assertEquals(miembroDe(antes, bea.personId).role, "admin");

  // Justo al vencer: la baja se aplica y Bea baja a member.
  const despues = applyDueDemotions(estado, 86_401_000);
  assertEquals(miembroDe(despues, bea.personId).role, "member");
  assertEquals(miembroDe(despues, bea.personId).pendingDemotion, null);
  // Y el estado de antes no se ha tocado.
  assertEquals(miembroDe(estado, bea.personId).role, "admin");
  assertExists(miembroDe(estado, bea.personId).pendingDemotion);

  // Si Ana es la **única** admin, su propia baja no cuenta.
  const solo = new Book(LIBRO, ana.personId, "d1", ana.signingPublicKey, ana.signingKey);
  solo.append("house_created", { name: "Casa" }, 500);
  solo.append(
    "demotion_scheduled",
    { personId: ana.personId, to: "member", effectiveAt: demotionDate(1_000) },
    1_000,
  );
  const estadoSolo = foldHouse(solo);
  assertEquals(miembroDe(estadoSolo, ana.personId).role, "admin");
  assertEquals(miembroDe(estadoSolo, ana.personId).pendingDemotion, null);
  assertEquals(solo.rejected.length, 1);
  assertEquals(solo.rejected[0].code, "last_admin");
});

Deno.test("el ultimo admin no puede salir", () => {
  const ana = createPerson();
  const bea = createPerson();

  // Ana es la única admin y Bea es member.
  const libro = new Book(LIBRO, ana.personId, "d1", ana.signingPublicKey, ana.signingKey, {
    [bea.personId]: bea.signingPublicKey,
  });
  libro.append("house_created", { name: "Casa" }, 500);
  libro.append("member_added", { personId: bea.personId, role: "member" }, 600);
  // Ni quitándola ella misma ni yéndose ella misma: la casa se quedaría sin
  // admin.
  libro.append("member_removed", { personId: ana.personId }, 1_000);
  libro.append("member_left", { personId: ana.personId }, 2_000);

  const estado = foldHouse(libro);
  assertEquals(miembroDe(estado, ana.personId).role, "admin");
  assertEquals(libro.rejected.length, 2);
  assertEquals(libro.rejected[0].code, "last_admin");
  assertEquals(libro.rejected[1].code, "last_admin");

  // Con dos admins, Ana sí puede irse de la casa.
  const conDos = new Book(LIBRO, ana.personId, "d1", ana.signingPublicKey, ana.signingKey, {
    [bea.personId]: bea.signingPublicKey,
  });
  conDos.append("house_created", { name: "Casa" }, 500);
  conDos.append("member_added", { personId: bea.personId, role: "admin" }, 600);
  conDos.append("member_left", { personId: ana.personId }, 1_000);

  const estadoConDos = foldHouse(conDos);
  assertEquals(Object.hasOwn(estadoConDos.members, ana.personId), false);
  assertEquals(conDos.rejected.length, 0);
});

Deno.test("dos admins incompatibles acaban con el mismo", () => {
  const ana = createPerson();
  const bea = createPerson();

  // Los eventos que firman las dos: los mismos para los dos dispositivos.
  const casa = eventoDe(ana, 1, 1, 500, "house_created", { name: "Casa" });
  const anadida = eventoDe(ana, 2, 2, 600, "member_added", {
    personId: bea.personId,
    role: "admin",
  });
  const anaTesorera = eventoDe(ana, 3, 3, 1_000, "member_treasurer_changed", {
    personId: ana.personId,
    isTreasurer: true,
  });
  const beaTesorera = eventoDe(bea, 1, 4, 2_000, "member_treasurer_changed", {
    personId: bea.personId,
    isTreasurer: true,
  });
  const eventos = [casa, anadida, anaTesorera, beaTesorera];

  // El dispositivo de Ana y el de Bea tienen los mismos eventos.
  const libroDeAna = new Book(
    LIBRO,
    ana.personId,
    "d1",
    ana.signingPublicKey,
    ana.signingKey,
    {
      [bea.personId]: bea.signingPublicKey,
    },
  );
  libroDeAna.merge(eventos);
  const libroDeBea = new Book(
    LIBRO,
    bea.personId,
    "d1",
    bea.signingPublicKey,
    bea.signingKey,
    {
      [ana.personId]: ana.signingPublicKey,
    },
  );
  libroDeBea.merge(eventos);

  const estadoDeAna = foldHouse(libroDeAna);
  const estadoDeBea = foldHouse(libroDeBea);

  // Las dos se hacen tesoreras: el último evento del orden gana y los dos
  // dispositivos los ven igual.
  assertEquals(miembroDe(estadoDeAna, ana.personId).isTreasurer, true);
  assertEquals(miembroDe(estadoDeAna, bea.personId).isTreasurer, true);
  assertEquals(miembroDe(estadoDeBea, ana.personId).isTreasurer, true);
  assertEquals(miembroDe(estadoDeBea, bea.personId).isTreasurer, true);
  // Y el estado plegado es **idéntico** en los dos dispositivos.
  assertEquals(estadoDeAna, estadoDeBea);
  assertEquals(miembroDe(estadoDeAna, ana.personId).pendingDemotion, null);
  assertEquals(miembroDe(estadoDeBea, bea.personId).pendingDemotion, null);
});

Deno.test("quien crea la casa es su tesorero y el que entra no", () => {
  const ana = createPerson();
  const bea = createPerson();
  const libro = new Book(LIBRO, ana.personId, "d1", ana.signingPublicKey, ana.signingKey, {
    [bea.personId]: bea.signingPublicKey,
  });
  libro.append("house_created", { name: "Casa" }, 500);
  libro.append("member_added", { personId: bea.personId, role: "editor" }, 600);

  const estado = foldHouse(libro);
  // Quien crea la casa es su admin y su tesorera.
  assertEquals(miembroDe(estado, ana.personId).role, "admin");
  assertEquals(miembroDe(estado, ana.personId).isTreasurer, true);
  assertEquals(miembroDe(estado, ana.personId).participates, true);
  assertEquals(miembroDe(estado, ana.personId).pendingDemotion, null);
  // Quien entra no es tesorera, pero sí participa en el reparto.
  assertEquals(miembroDe(estado, bea.personId).isTreasurer, false);
  assertEquals(miembroDe(estado, bea.personId).participates, true);
  assertEquals(miembroDe(estado, bea.personId).pendingDemotion, null);
  // Y la casa empieza repartiendo a partes iguales.
  assertEquals(estado.fixedSplit, "shares");
  assertEquals(estado.variableSplit, "shares");
});

Deno.test("un admin cambia el rol el tesorero y la participacion", () => {
  const ana = createPerson();
  const bea = createPerson();
  const libro = new Book(LIBRO, ana.personId, "d1", ana.signingPublicKey, ana.signingKey, {
    [bea.personId]: bea.signingPublicKey,
  });
  libro.append("house_created", { name: "Casa" }, 500);
  libro.append("member_added", { personId: bea.personId, role: "editor" }, 600);
  libro.append("member_role_changed", { personId: bea.personId, role: "member" }, 700);
  libro.append("member_treasurer_changed", { personId: bea.personId, isTreasurer: true }, 800);
  libro.append(
    "member_participation_changed",
    { personId: bea.personId, participates: false },
    900,
  );

  const estado = foldHouse(libro);
  assertEquals(miembroDe(estado, bea.personId).role, "member");
  assertEquals(miembroDe(estado, bea.personId).isTreasurer, true);
  assertEquals(miembroDe(estado, bea.personId).participates, false);
  assertEquals(libro.rejected.length, 0);
});

Deno.test("un miembro que no es admin no cambia la casa", () => {
  const ana = createPerson();
  const bea = createPerson();
  const libro = new Book(LIBRO, ana.personId, "d1", ana.signingPublicKey, ana.signingKey, {
    [bea.personId]: bea.signingPublicKey,
  });
  libro.append("house_created", { name: "Casa" }, 500);
  libro.append("member_added", { personId: bea.personId, role: "editor" }, 600);
  // Bea (que no es admin) intenta cambiar el rol de Ana, hacerse tesorera,
  // cambiar el reparto, renombrar la casa y programar una baja.
  libro.merge([
    eventoDe(bea, 1, 3, 700, "member_role_changed", {
      personId: ana.personId,
      role: "member",
    }),
    eventoDe(bea, 2, 4, 800, "member_treasurer_changed", {
      personId: bea.personId,
      isTreasurer: true,
    }),
    eventoDe(bea, 3, 5, 900, "member_participation_changed", {
      personId: bea.personId,
      participates: false,
    }),
    eventoDe(bea, 4, 6, 1_000, "house_split_changed", { fixedSplit: "income" }),
    eventoDe(bea, 5, 7, 1_100, "house_renamed", { name: "Casa de Bea" }),
    eventoDe(bea, 6, 8, 1_200, "demotion_scheduled", {
      personId: ana.personId,
      to: "member",
      effectiveAt: demotionDate(1_200),
    }),
  ]);

  const estado = foldHouse(libro);
  // Nada de eso cuenta: la casa sigue como estaba.
  assertEquals(miembroDe(estado, ana.personId).role, "admin");
  assertEquals(miembroDe(estado, bea.personId).role, "editor");
  assertEquals(miembroDe(estado, bea.personId).isTreasurer, false);
  assertEquals(miembroDe(estado, bea.personId).participates, true);
  assertEquals(estado.fixedSplit, "shares");
  assertEquals(estado.name, "Casa");
  assertEquals(libro.rejected.length, 6);
  for (const rechazado of libro.rejected) assertEquals(rechazado.code, "not_admin");
});

Deno.test("la casa cambia de nombre y de reparto", () => {
  const ana = createPerson();
  const libro = new Book(LIBRO, ana.personId, "d1", ana.signingPublicKey, ana.signingKey);
  libro.append("house_created", { name: "Casa" }, 500);
  libro.append("house_renamed", { name: "Casa nueva" }, 600);
  // Solo cambia el reparto de los variables: el de los fijos se queda.
  libro.append("house_split_changed", { variableSplit: "income" }, 700);
  // Un modo que no vale no se aplica.
  libro.append("house_split_changed", { fixedSplit: "mitad" }, 800);

  const estado = foldHouse(libro);
  assertEquals(estado.name, "Casa nueva");
  assertEquals(estado.fixedSplit, "shares");
  assertEquals(estado.variableSplit, "income");
  assertEquals(libro.rejected.length, 0);

  // Y un reparto que sí vale, sí se aplica.
  libro.append("house_split_changed", { fixedSplit: "income" }, 900);
  const conFijo = foldHouse(libro);
  assertEquals(conFijo.fixedSplit, "income");
  assertEquals(conFijo.variableSplit, "income");
});

Deno.test("cambiar algo de alguien que no esta en la casa no cuenta", () => {
  const ana = createPerson();
  const libro = new Book(LIBRO, ana.personId, "d1", ana.signingPublicKey, ana.signingKey);
  libro.append("house_created", { name: "Casa" }, 500);
  libro.append("member_role_changed", { personId: "nadie", role: "member" }, 600);
  libro.append("member_treasurer_changed", { personId: "nadie", isTreasurer: true }, 700);
  libro.append(
    "member_participation_changed",
    { personId: "nadie", participates: false },
    800,
  );

  const estado = foldHouse(libro);
  assertEquals(Object.hasOwn(estado.members, "nadie"), false);
  assertEquals(libro.rejected.length, 3);
  for (const rechazado of libro.rejected) assertEquals(rechazado.code, "not_member");
});

Deno.test("una baja solo se programa a un admin de la casa", () => {
  const ana = createPerson();
  const bea = createPerson();
  const libro = new Book(LIBRO, ana.personId, "d1", ana.signingPublicKey, ana.signingKey, {
    [bea.personId]: bea.signingPublicKey,
  });
  libro.append("house_created", { name: "Casa" }, 500);
  libro.append("member_added", { personId: bea.personId, role: "member" }, 600);
  // A Bea (que no es admin) no se le puede programar una baja.
  libro.append(
    "demotion_scheduled",
    { personId: bea.personId, to: "editor", effectiveAt: demotionDate(1_000) },
    1_000,
  );
  // Y a alguien que no está en la casa tampoco.
  libro.append(
    "demotion_scheduled",
    { personId: "nadie", to: "editor", effectiveAt: demotionDate(1_100) },
    1_100,
  );

  const estado = foldHouse(libro);
  assertEquals(miembroDe(estado, bea.personId).pendingDemotion, null);
  assertEquals(libro.rejected.length, 2);
  assertEquals(libro.rejected[0].code, "not_admin");
  assertEquals(libro.rejected[1].code, "not_member");
});

Deno.test("cancelar una baja que no hay no cuenta", () => {
  const ana = createPerson();
  const bea = createPerson();
  const libro = new Book(LIBRO, ana.personId, "d1", ana.signingPublicKey, ana.signingKey, {
    [bea.personId]: bea.signingPublicKey,
  });
  libro.append("house_created", { name: "Casa" }, 500);
  libro.append("member_added", { personId: bea.personId, role: "editor" }, 600);
  // Bea no tiene ninguna baja pendiente: no hay nada que cancelar.
  libro.append("demotion_cancelled", { personId: bea.personId, to: "editor" }, 1_000);
  // Y quien no es admin ni la propia persona tampoco puede cancelar.
  libro.merge([
    eventoDe(bea, 1, 3, 1_100, "demotion_cancelled", { personId: ana.personId, to: "editor" }),
  ]);

  const estado = foldHouse(libro);
  assertEquals(miembroDe(estado, bea.personId).pendingDemotion, null);
  // Cancelar una baja que no hay no tiene efecto (L4.11): no es un rechazo.
  assertEquals(libro.noops.length, 1);
  // Y el que no puede cancelar, sí es un rechazo.
  assertEquals(libro.rejected.length, 1);
  assertEquals(libro.rejected[0].code, "not_member");
});

Deno.test("cancelar una baja es cosa del admin o de la persona", () => {
  const ana = createPerson();
  const bea = createPerson();
  const libro = new Book(LIBRO, ana.personId, "d1", ana.signingPublicKey, ana.signingKey, {
    [bea.personId]: bea.signingPublicKey,
  });
  libro.append("house_created", { name: "Casa" }, 500);
  libro.append("member_added", { personId: bea.personId, role: "admin" }, 600);
  // Ana programa la baja de Bea y la cancela: la baja se va.
  libro.append(
    "demotion_scheduled",
    { personId: bea.personId, to: "editor", effectiveAt: demotionDate(1_000) },
    1_000,
  );
  libro.append("demotion_cancelled", { personId: bea.personId, to: "editor" }, 2_000);

  const estado = foldHouse(libro);
  assertEquals(miembroDe(estado, bea.personId).pendingDemotion, null);
  assertEquals(miembroDe(estado, bea.personId).role, "admin");
  assertEquals(libro.rejected.length, 0);
});

Deno.test("cancelar la baja de otro no lo puede hacer un miembro que no es admin", () => {
  const ana = createPerson();
  const bea = createPerson();
  const carlos = createPerson();
  const libro = new Book(LIBRO, ana.personId, "d1", ana.signingPublicKey, ana.signingKey, {
    [bea.personId]: bea.signingPublicKey,
    [carlos.personId]: carlos.signingPublicKey,
  });
  libro.append("house_created", { name: "Casa" }, 500);
  libro.append("member_added", { personId: bea.personId, role: "admin" }, 600);
  libro.append("member_added", { personId: carlos.personId, role: "editor" }, 700);
  // Ana programa la baja de Bea.
  libro.append(
    "demotion_scheduled",
    { personId: bea.personId, to: "editor", effectiveAt: demotionDate(1_000) },
    1_000,
  );
  // Carlos (que no es admin ni es Bea) no puede cancelarla.
  libro.merge([
    eventoDe(carlos, 1, 5, 1_100, "demotion_cancelled", { personId: bea.personId, to: "editor" }),
  ]);

  const estado = foldHouse(libro);
  // La baja sigue pendiente y el evento de Carlos no cuenta.
  assertEquals(miembroDe(estado, bea.personId).pendingDemotion?.to, "editor");
  assertEquals(libro.rejected.length, 1);
  assertEquals(libro.rejected[0].code, "not_member");

  // Y el admin sí la cancela.
  libro.append("demotion_cancelled", { personId: bea.personId, to: "editor" }, 2_000);
  const despues = foldHouse(libro);
  assertEquals(miembroDe(despues, bea.personId).pendingDemotion, null);
  assertEquals(miembroDe(despues, bea.personId).role, "admin");
});

Deno.test("nadie deshace la baja que decidio la propia persona", () => {
  const ana = createPerson();
  const bea = createPerson();
  const libro = new Book(LIBRO, ana.personId, "d1", ana.signingPublicKey, ana.signingKey, {
    [bea.personId]: bea.signingPublicKey,
  });
  // Ana crea la casa y mete a Bea como admin.
  libro.append("house_created", { name: "Casa" }, 500);
  libro.append("member_added", { personId: bea.personId, role: "admin" }, 600);
  // Bea decide irse ella: programa su propia baja.
  libro.merge([
    eventoDe(bea, 1, 3, 1_000, "demotion_scheduled", {
      personId: bea.personId,
      to: "removed",
      effectiveAt: demotionDate(1_000),
    }),
  ]);
  // Ana (otra admin) intenta cancelarla: no cuenta.
  libro.append("demotion_cancelled", { personId: bea.personId, to: "removed" }, 2_000);

  const estado = foldHouse(libro);
  const baja = miembroDe(estado, bea.personId).pendingDemotion;
  assertExists(baja);
  assertEquals(baja.requestedBy, bea.personId);
  assertEquals(libro.rejected.length, 1);
  assertEquals(libro.rejected[0].code, "own_decision");

  // Y quien lo decidió sí lo puede cancelar.
  libro.merge([
    eventoDe(bea, 2, 5, 3_000, "demotion_cancelled", {
      personId: bea.personId,
      to: "removed",
    }),
  ]);
  const despues = foldHouse(libro);
  assertEquals(miembroDe(despues, bea.personId).pendingDemotion, null);
  // La baja de Ana sigue sin poder cancelarla: solo ella puede.
  assertEquals(libro.rejected.length, 1);
  assertEquals(libro.rejected[0].code, "own_decision");
});

Deno.test("la baja que dejaria la casa sin admins se cancela", () => {
  const ana = createPerson();
  const bea = createPerson();
  const libro = new Book(LIBRO, ana.personId, "d1", ana.signingPublicKey, ana.signingKey, {
    [bea.personId]: bea.signingPublicKey,
  });
  libro.append("house_created", { name: "Casa" }, 500);
  libro.append("member_added", { personId: bea.personId, role: "admin" }, 600);
  // Las dos se degradan a la vez, cada una a la otra.
  libro.append(
    "demotion_scheduled",
    { personId: bea.personId, to: "member", effectiveAt: demotionDate(1_000) },
    1_000,
  );
  libro.merge([
    eventoDe(bea, 1, 4, 2_000, "demotion_scheduled", {
      personId: ana.personId,
      to: "member",
      effectiveAt: demotionDate(2_000),
    }),
  ]);

  const estado = foldHouse(libro);
  assertEquals(miembroDe(estado, ana.personId).pendingDemotion?.to, "member");
  assertEquals(miembroDe(estado, bea.personId).pendingDemotion?.to, "member");

  // Al vencer la primera (la de Bea), Bea baja a member; la de Ana se
  // cancela, porque la casa necesita un admin.
  const despues = applyDueDemotions(estado, 86_402_000);
  assertEquals(miembroDe(despues, bea.personId).role, "member");
  assertEquals(miembroDe(despues, bea.personId).pendingDemotion, null);
  assertEquals(miembroDe(despues, ana.personId).role, "admin");
  assertEquals(miembroDe(despues, ana.personId).pendingDemotion, null);
});

Deno.test("una baja a removed saca a la persona de la casa", () => {
  const ana = createPerson();
  const bea = createPerson();
  const libro = new Book(LIBRO, ana.personId, "d1", ana.signingPublicKey, ana.signingKey, {
    [bea.personId]: bea.signingPublicKey,
  });
  libro.append("house_created", { name: "Casa" }, 500);
  libro.append("member_added", { personId: bea.personId, role: "admin" }, 600);
  // Ana echa a Bea: su baja se programa para dentro de 24 h.
  libro.append(
    "demotion_scheduled",
    { personId: bea.personId, to: "removed", effectiveAt: demotionDate(1_000) },
    1_000,
  );

  const estado = foldHouse(libro);
  // Hasta que no venza, Bea sigue en la casa.
  assertExists(miembroDe(estado, bea.personId));
  const antes = applyDueDemotions(estado, 86_400_999);
  assertExists(miembroDe(antes, bea.personId));

  // Al vencer, Bea se va de la casa.
  const despues = applyDueDemotions(estado, 86_401_000);
  assertEquals(Object.hasOwn(despues.members, bea.personId), false);
});

Deno.test("la baja se programa para dentro de 24 horas", () => {
  assertEquals(demotionDate(0), 86_400_000);
  assertEquals(demotionDate(1_000), 86_401_000);
  assertEquals(demotionDate(1_700_000_000_000) - 1_700_000_000_000, 86_400_000);
});

Deno.test("la casa vacia es un estado nuevo cada vez", () => {
  const uno = emptyHouseState();
  const otro = emptyHouseState();
  assertEquals(uno, otro);
  assertNotStrictEquals(uno, otro);
  assertNotStrictEquals(uno.members, otro.members);
  assertEquals(uno.name, null);
  assertEquals(uno.createdBy, null);
  assertEquals(uno.members, {});
  assertEquals(uno.epoch, 0);
  assertEquals(uno.pendingInviteId, null);
  assertEquals(uno.fixedSplit, "shares");
  assertEquals(uno.variableSplit, "shares");
});

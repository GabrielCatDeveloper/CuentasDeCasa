// Las aportaciones al bote en local: cada acción es un evento en el libro de la
// casa y cada regla del servidor de Deno se comprueba al plegar.
// Estos tests son **sin servidor** y **sin red**: solo el libro en memoria.
import { assertEquals, assertExists, assertNotStrictEquals } from "@std/assert";
import {
  Book,
  canEmitContribution,
  contributionOut,
  createPerson,
  emptyContributionState,
  foldContributions,
  foldHouse,
  signEvent,
} from "../mod.ts";
import type { Event, Person } from "../mod.ts";

/** El nombre del libro de la casa de estos tests. */
const LIBRO = "house:h1";

/**
 * Un evento firmado de otra persona, con el reloj lógico que le toca.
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

/**
 * La casa de Ana (admin y tesorera), Bea (member) y Carlos (member): el libro.
 *
 * Quien tiene el libro es Ana: los eventos de los demás entran con `merge`.
 *
 * `conocidos` son personas de las que este dispositivo sabe la clave pública
 * (aunque no sean de la casa): sus eventos entran en el libro y los juzga el
 * reductor, como los de cualquiera.
 */
function casaConGente(conocidos: Person[] = []): {
  ana: Person;
  bea: Person;
  carlos: Person;
  libro: Book;
} {
  const ana = createPerson();
  const bea = createPerson();
  const carlos = createPerson();
  const claves: Record<string, string> = {
    [bea.personId]: bea.signingPublicKey,
    [carlos.personId]: carlos.signingPublicKey,
  };
  for (const persona of conocidos) claves[persona.personId] = persona.signingPublicKey;
  const libro = new Book(
    LIBRO,
    ana.personId,
    "d1",
    ana.signingPublicKey,
    ana.signingKey,
    claves,
  );
  libro.append("house_created", { name: "Casa" }, 500);
  libro.append("member_added", { personId: bea.personId, role: "member" }, 600);
  libro.append("member_added", { personId: carlos.personId, role: "member" }, 700);
  // El nombre de cada persona lo firma ella misma (con un `member_profile`).
  // Van en **otro dispositivo** (`d2`): el `d1` es el de los sucesos que la
  // persona hace en la casa (y sus `seq` son los de ahí).
  libro.merge([
    eventoDe(bea, 1, 4, 601, "member_profile", { name: "Bea" }, "d2"),
    eventoDe(carlos, 1, 4, 701, "member_profile", { name: "Carlos" }, "d2"),
  ]);
  return { ana, bea, carlos, libro };
}

/** El `code` con el que el libro ha rechazado un evento. */
function codeDe(libro: Book, evento: Event): string | undefined {
  return libro.rejected.find((rechazo) => rechazo.event.id === evento.id)?.code;
}

/** El `code` del `noop` de un evento (si lo tuvo: no rechazado, sin efecto). */
function noopDe(libro: Book, evento: Event): string | undefined {
  return libro.noops.find((no) => no.event.id === evento.id)?.code;
}

Deno.test("la aportacion de Carlos la confirma el tesorero", () => {
  const { ana, carlos, libro } = casaConGente();
  // Carlos registra su aportación al bote.
  libro.merge([
    eventoDe(carlos, 1, 4, 1_000, "contribution_created", {
      contributionId: "a1",
      userId: carlos.personId,
      amountCents: 5000,
      note: "para la luz",
    }),
  ]);
  const estado = foldHouse(libro);
  const aportaciones = foldContributions(libro, estado);
  const a1 = aportaciones.contributions["a1"];
  assertExists(a1);
  assertEquals(a1.userId, carlos.personId);
  assertEquals(a1.amountCents, 5000);
  assertEquals(a1.note, "para la luz");
  assertEquals(a1.status, "pending");
  assertEquals(a1.createdById, carlos.personId);
  assertEquals(a1.decidedById, null);
  assertEquals(a1.decidedAt, null);

  // Lo que ve quien pregunta.
  const vista = contributionOut(a1, estado);
  assertEquals(vista.id, "a1");
  assertEquals(vista.userId, carlos.personId);
  // En local no hay nombre de usuario: el de cada persona es la cadena vacía.
  assertEquals(vista.username, "");
  assertEquals(vista.name, "Carlos");
  assertEquals(vista.amountCents, 5000);
  assertEquals(vista.note, "para la luz");
  assertEquals(vista.status, "pending");
  assertEquals(vista.createdById, carlos.personId);
  assertEquals(vista.createdAt, new Date(1_000).toISOString());
  assertEquals(vista.decidedById, null);
  assertEquals(vista.decidedAt, null);

  // Ana, que es la tesorera, la confirma.
  libro.append("contribution_confirmed", { contributionId: "a1" }, 2_000);
  const trasConfirmar = foldContributions(libro, foldHouse(libro)).contributions["a1"];
  assertExists(trasConfirmar);
  assertEquals(trasConfirmar.status, "confirmed");
  assertEquals(trasConfirmar.decidedById, ana.personId);
  assertExists(trasConfirmar.decidedAt);

  // La fecha de la decisión sale en ISO, como la de creación.
  const vistaConfirmada = contributionOut(trasConfirmar, foldHouse(libro));
  assertEquals(vistaConfirmada.decidedById, ana.personId);
  assertEquals(vistaConfirmada.decidedAt, new Date(2_000).toISOString());

  // Y volver a confirmar lo mismo **no tiene efecto** (L4.11): no es un
  // rechazo, así que no sale entre los rechazados.
  const repetida = libro.append("contribution_confirmed", { contributionId: "a1" }, 3_000);
  const trasRepetir = foldContributions(libro, foldHouse(libro)).contributions["a1"];
  assertEquals(trasRepetir.status, "confirmed");
  assertEquals(codeDe(libro, repetida), undefined);
  assertEquals(noopDe(libro, repetida), "noop");

  // Y la aportación de **otra** persona la da por buena quien la registra (como
  // en el servidor: el tesorero que registra la aportación de otro la da por
  // buena): nace confirmada y con su nombre como quien la decidió.
  libro.append("contribution_created", {
    contributionId: "a2",
    userId: carlos.personId,
    amountCents: 2500,
  }, 4_000);
  const deAna = foldContributions(libro, foldHouse(libro)).contributions["a2"];
  assertExists(deAna);
  assertEquals(deAna.userId, carlos.personId);
  assertEquals(deAna.amountCents, 2500);
  assertEquals(deAna.status, "confirmed");
  assertEquals(deAna.createdById, ana.personId);
  assertEquals(deAna.decidedById, ana.personId);
  assertExists(deAna.decidedAt);

  // Lo que ve quien pregunta: la aportación es de **quien aporta** y la
  // registra **quien la registró**: aquí son dos personas distintas.
  const vistaDeAna = contributionOut(deAna, foldHouse(libro));
  assertEquals(vistaDeAna.userId, carlos.personId);
  assertEquals(vistaDeAna.createdById, ana.personId);
  assertEquals(vistaDeAna.name, "Carlos");
  assertEquals(vistaDeAna.status, "confirmed");
  assertEquals(vistaDeAna.username, "");

  // Sin `userId`, la aportación es de quien la registra: nace pendiente.
  const sinUserId = eventoDe(carlos, 2, 8, 5_000, "contribution_created", {
    contributionId: "a3",
    amountCents: 1000,
  });
  libro.merge([sinUserId]);
  const a3 = foldContributions(libro, foldHouse(libro)).contributions["a3"];
  assertExists(a3);
  assertEquals(a3.userId, carlos.personId);
  assertEquals(a3.createdById, carlos.personId);
  assertEquals(a3.amountCents, 1000);
  assertEquals(a3.status, "pending");
  assertEquals(a3.decidedById, null);
  assertEquals(a3.decidedAt, null);
});

Deno.test("el tesorero decide lo suyo", () => {
  const { ana, bea, carlos, libro } = casaConGente();
  // Ana registra su propia aportación: nace pendiente.
  libro.append("contribution_created", {
    contributionId: "a1",
    userId: ana.personId,
    amountCents: 3000,
  }, 1_000);
  let estado = foldHouse(libro);
  let aportaciones = foldContributions(libro, estado);
  assertEquals(aportaciones.contributions["a1"].status, "pending");

  // Ana es la única tesorera: puede decidir la suya.
  libro.append("contribution_confirmed", { contributionId: "a1" }, 2_000);
  estado = foldHouse(libro);
  aportaciones = foldContributions(libro, estado);
  assertEquals(aportaciones.contributions["a1"].status, "confirmed");
  assertEquals(aportaciones.contributions["a1"].decidedById, ana.personId);

  // Ahora hay otra tesorera en la casa: Bea.
  libro.append("member_treasurer_changed", {
    personId: bea.personId,
    isTreasurer: true,
  }, 3_000);
  estado = foldHouse(libro);
  assertEquals(estado.members[bea.personId].isTreasurer, true);

  // Ana registra otra aportación suya y no puede decidirla (regla 13).
  libro.append("contribution_created", {
    contributionId: "a2",
    userId: ana.personId,
    amountCents: 3000,
  }, 4_000);
  const propia = libro.append("contribution_confirmed", { contributionId: "a2" }, 5_000);
  estado = foldHouse(libro);
  aportaciones = foldContributions(libro, estado);
  assertEquals(aportaciones.contributions["a2"].status, "pending");
  assertEquals(codeDe(libro, propia), "own_needs_other_treasurer");

  // Bea sí puede decidirla.
  const deBea = eventoDe(bea, 1, 9, 6_000, "contribution_confirmed", { contributionId: "a2" });
  libro.merge([deBea]);
  estado = foldHouse(libro);
  aportaciones = foldContributions(libro, estado);
  assertEquals(aportaciones.contributions["a2"].status, "confirmed");
  assertEquals(aportaciones.contributions["a2"].decidedById, bea.personId);

  // Carlos, que no es tesorera, no puede decidir nada.
  const deCarlos = eventoDe(carlos, 1, 10, 7_000, "contribution_confirmed", {
    contributionId: "a2",
  });
  libro.merge([deCarlos]);
  estado = foldHouse(libro);
  aportaciones = foldContributions(libro, estado);
  assertEquals(aportaciones.contributions["a2"].status, "confirmed");
  assertEquals(codeDe(libro, deCarlos), "not_treasurer");

  // Carlos registra otra aportación y Ana, que es tesorera, la rechaza: una
  // aportación rechazada sale rechazada, con quién la rechazó y cuándo.
  libro.merge([
    eventoDe(carlos, 2, 11, 8_000, "contribution_created", {
      contributionId: "a3",
      userId: carlos.personId,
      amountCents: 4000,
    }),
  ]);
  const rechazo = libro.append("contribution_rejected", { contributionId: "a3" }, 9_000);
  estado = foldHouse(libro);
  aportaciones = foldContributions(libro, estado);
  const rechazada = aportaciones.contributions["a3"];
  assertExists(rechazada);
  assertEquals(rechazada.status, "rejected");
  assertEquals(rechazada.decidedById, ana.personId);
  assertEquals(rechazada.decidedAt, 9_000);
  const vistaRechazada = contributionOut(rechazada, estado);
  assertEquals(vistaRechazada.status, "rejected");
  assertEquals(vistaRechazada.decidedById, ana.personId);
  assertEquals(vistaRechazada.decidedAt, new Date(9_000).toISOString());
  // El evento ha contado: no está entre los que el libro ha rechazado.
  assertEquals(codeDe(libro, rechazo), undefined);

  // Y decidir una aportación que no existe no cuenta: no hay de quién hablar.
  const confirmacionImposible = libro.append("contribution_confirmed", {
    contributionId: "no-existe",
  }, 10_000);
  estado = foldHouse(libro);
  aportaciones = foldContributions(libro, estado);
  assertEquals(codeDe(libro, confirmacionImposible), "contribution_not_found");

  const rechazoImposible = libro.append("contribution_rejected", {
    contributionId: "no-existe",
  }, 11_000);
  estado = foldHouse(libro);
  aportaciones = foldContributions(libro, estado);
  assertEquals(codeDe(libro, rechazoImposible), "contribution_not_found");
});

Deno.test("cambiar y borrar la aportacion", () => {
  const { carlos, libro } = casaConGente();
  // Carlos registra su aportación.
  libro.merge([
    eventoDe(carlos, 1, 4, 1_000, "contribution_created", {
      contributionId: "a1",
      userId: carlos.personId,
      amountCents: 5000,
      note: "para la luz",
    }),
  ]);
  let estado = foldHouse(libro);
  let aportaciones = foldContributions(libro, estado);
  assertEquals(aportaciones.contributions["a1"].amountCents, 5000);
  assertEquals(aportaciones.contributions["a1"].note, "para la luz");

  // Una aportación con un id que ya existe no cuenta: no hay dos.
  const repetida = eventoDe(carlos, 2, 5, 1_500, "contribution_created", {
    contributionId: "a1",
    userId: carlos.personId,
    amountCents: 7000,
  });
  libro.merge([repetida]);
  estado = foldHouse(libro);
  aportaciones = foldContributions(libro, estado);
  assertEquals(aportaciones.contributions["a1"].amountCents, 5000);
  assertEquals(aportaciones.contributions["a1"].note, "para la luz");
  assertEquals(codeDe(libro, repetida), "contribution_not_found");

  // Y un id que no es una cadena tampoco cuenta.
  const idMalo = eventoDe(carlos, 3, 6, 1_800, "contribution_created", {
    contributionId: 42,
    amountCents: 1000,
  });
  libro.merge([idMalo]);
  estado = foldHouse(libro);
  aportaciones = foldContributions(libro, estado);
  assertEquals(Object.keys(aportaciones.contributions).length, 1);
  assertEquals(codeDe(libro, idMalo), "contribution_not_found");

  // Y una nota que no es un texto tampoco.
  const notaMala = eventoDe(carlos, 4, 7, 2_100, "contribution_created", {
    contributionId: "a4",
    amountCents: 1000,
    note: 42,
  });
  libro.merge([notaMala]);
  estado = foldHouse(libro);
  aportaciones = foldContributions(libro, estado);
  assertEquals(Object.hasOwn(aportaciones.contributions, "a4"), false);
  assertEquals(codeDe(libro, notaMala), "contribution_not_found");

  // Carlos la cambia: el importe y la nota.
  libro.merge([
    eventoDe(carlos, 5, 8, 2_000, "contribution_updated", {
      contributionId: "a1",
      amountCents: 6000,
      note: "para el agua",
    }),
  ]);
  estado = foldHouse(libro);
  aportaciones = foldContributions(libro, estado);
  assertEquals(aportaciones.contributions["a1"].amountCents, 6000);
  assertEquals(aportaciones.contributions["a1"].note, "para el agua");

  // Ana, que no la registró, no puede cambiarla.
  const deAna = libro.append("contribution_updated", {
    contributionId: "a1",
    amountCents: 7000,
  }, 3_000);
  estado = foldHouse(libro);
  aportaciones = foldContributions(libro, estado);
  assertEquals(aportaciones.contributions["a1"].amountCents, 6000);
  assertEquals(codeDe(libro, deAna), "not_creator");

  // Y un importe que no vale (ni un céntimo) tampoco cuenta.
  const sinImporte = eventoDe(carlos, 6, 10, 3_500, "contribution_updated", {
    contributionId: "a1",
    amountCents: 0,
  });
  libro.merge([sinImporte]);
  estado = foldHouse(libro);
  aportaciones = foldContributions(libro, estado);
  assertEquals(aportaciones.contributions["a1"].amountCents, 6000);
  assertEquals(codeDe(libro, sinImporte), "contribution_not_found");

  // Carlos quita la nota.
  libro.merge([
    eventoDe(carlos, 7, 11, 4_000, "contribution_updated", {
      contributionId: "a1",
      note: null,
    }),
  ]);
  estado = foldHouse(libro);
  aportaciones = foldContributions(libro, estado);
  assertEquals(aportaciones.contributions["a1"].amountCents, 6000);
  assertEquals(aportaciones.contributions["a1"].note, null);

  // Carlos la borra: desaparece del estado.
  libro.merge([
    eventoDe(carlos, 8, 12, 5_000, "contribution_deleted", { contributionId: "a1" }),
  ]);
  estado = foldHouse(libro);
  aportaciones = foldContributions(libro, estado);
  assertEquals(Object.hasOwn(aportaciones.contributions, "a1"), false);

  // Y ya no se puede cambiar: la aportación no existe.
  const sinAportacion = eventoDe(carlos, 9, 13, 6_000, "contribution_updated", {
    contributionId: "a1",
    amountCents: 6000,
  });
  libro.merge([sinAportacion]);
  estado = foldHouse(libro);
  aportaciones = foldContributions(libro, estado);
  assertEquals(Object.hasOwn(aportaciones.contributions, "a1"), false);
  assertEquals(codeDe(libro, sinAportacion), "contribution_not_found");

  // Una aportación ya confirmada no se puede borrar.
  libro.merge([
    eventoDe(carlos, 10, 14, 7_000, "contribution_created", {
      contributionId: "a2",
      userId: carlos.personId,
      amountCents: 5000,
    }),
  ]);
  libro.append("contribution_confirmed", { contributionId: "a2" }, 8_000);
  estado = foldHouse(libro);
  aportaciones = foldContributions(libro, estado);
  assertEquals(aportaciones.contributions["a2"].status, "confirmed");

  const borradoTarde = eventoDe(carlos, 11, 16, 9_000, "contribution_deleted", {
    contributionId: "a2",
  });
  libro.merge([borradoTarde]);
  estado = foldHouse(libro);
  aportaciones = foldContributions(libro, estado);
  assertEquals(aportaciones.contributions["a2"].status, "confirmed");
  assertEquals(codeDe(libro, borradoTarde), "not_pending");

  // Y tampoco se puede cambiar.
  const cambioTarde = eventoDe(carlos, 12, 17, 10_000, "contribution_updated", {
    contributionId: "a2",
    amountCents: 6000,
  });
  libro.merge([cambioTarde]);
  estado = foldHouse(libro);
  aportaciones = foldContributions(libro, estado);
  assertEquals(aportaciones.contributions["a2"].amountCents, 5000);
  assertEquals(aportaciones.contributions["a2"].status, "confirmed");
  assertEquals(codeDe(libro, cambioTarde), "not_pending");

  // Y una aportación con un importe que no vale (ni un céntimo) tampoco cuenta.
  const importeCero = eventoDe(carlos, 13, 18, 11_000, "contribution_created", {
    contributionId: "a3",
    userId: carlos.personId,
    amountCents: 0,
  });
  libro.merge([importeCero]);
  estado = foldHouse(libro);
  aportaciones = foldContributions(libro, estado);
  assertEquals(Object.hasOwn(aportaciones.contributions, "a3"), false);
  assertEquals(codeDe(libro, importeCero), "contribution_not_found");
});

Deno.test("quien no es de la casa no ve las aportaciones", () => {
  const dani = createPerson();
  const { carlos, libro } = casaConGente([dani]);
  // Carlos registra su aportación.
  libro.merge([
    eventoDe(carlos, 1, 4, 1_000, "contribution_created", {
      contributionId: "a1",
      userId: carlos.personId,
      amountCents: 5000,
    }),
  ]);
  let estado = foldHouse(libro);
  let aportaciones = foldContributions(libro, estado);
  assertEquals(Object.hasOwn(aportaciones.contributions, "a1"), true);

  // Dani, que nunca estuvo en la casa, no puede registrar una aportación.
  const deDani = eventoDe(dani, 1, 5, 2_000, "contribution_created", {
    contributionId: "a3",
    userId: dani.personId,
    amountCents: 1000,
  });
  libro.merge([deDani]);
  estado = foldHouse(libro);
  aportaciones = foldContributions(libro, estado);
  assertEquals(Object.hasOwn(aportaciones.contributions, "a3"), false);
  assertEquals(codeDe(libro, deDani), "not_member");
  assertEquals(
    canEmitContribution(estado, "contribution_created", dani.personId, {}),
    "not_member",
  );

  // Ni puede cambiar ni borrar la aportación de otro.
  const cambioDeDani = eventoDe(dani, 2, 6, 2_500, "contribution_updated", {
    contributionId: "a1",
    amountCents: 6000,
  });
  libro.merge([cambioDeDani]);
  estado = foldHouse(libro);
  aportaciones = foldContributions(libro, estado);
  assertEquals(aportaciones.contributions["a1"].amountCents, 5000);
  assertEquals(codeDe(libro, cambioDeDani), "not_member");
  assertEquals(
    canEmitContribution(estado, "contribution_updated", dani.personId, {
      contributionId: "a1",
    }),
    "not_member",
  );

  const borradoDeDani = eventoDe(dani, 3, 7, 3_000, "contribution_deleted", {
    contributionId: "a1",
  });
  libro.merge([borradoDeDani]);
  estado = foldHouse(libro);
  aportaciones = foldContributions(libro, estado);
  assertEquals(Object.hasOwn(aportaciones.contributions, "a1"), true);
  assertEquals(codeDe(libro, borradoDeDani), "not_member");
  assertEquals(
    canEmitContribution(estado, "contribution_deleted", dani.personId, {
      contributionId: "a1",
    }),
    "not_member",
  );

  // Ni decidirla.
  const confirmacionDeDani = eventoDe(dani, 4, 8, 3_500, "contribution_confirmed", {
    contributionId: "a1",
  });
  libro.merge([confirmacionDeDani]);
  estado = foldHouse(libro);
  aportaciones = foldContributions(libro, estado);
  assertEquals(aportaciones.contributions["a1"].status, "pending");
  assertEquals(codeDe(libro, confirmacionDeDani), "not_member");
  assertEquals(
    canEmitContribution(estado, "contribution_confirmed", dani.personId, {
      contributionId: "a1",
    }),
    "not_member",
  );

  const rechazoDeDani = eventoDe(dani, 5, 9, 4_000, "contribution_rejected", {
    contributionId: "a1",
  });
  libro.merge([rechazoDeDani]);
  estado = foldHouse(libro);
  aportaciones = foldContributions(libro, estado);
  assertEquals(aportaciones.contributions["a1"].status, "pending");
  assertEquals(codeDe(libro, rechazoDeDani), "not_member");

  // Ana no puede registrar una aportación de alguien que no es de la casa.
  const deAna = libro.append("contribution_created", {
    contributionId: "a2",
    userId: dani.personId,
    amountCents: 1000,
  }, 4_500);
  estado = foldHouse(libro);
  aportaciones = foldContributions(libro, estado);
  assertEquals(Object.hasOwn(aportaciones.contributions, "a2"), false);
  assertEquals(codeDe(libro, deAna), "contribution_not_found");

  // Una aportación ya confirmada no se puede cambiar.
  libro.append("contribution_confirmed", { contributionId: "a1" }, 5_000);
  estado = foldHouse(libro);
  aportaciones = foldContributions(libro, estado);
  assertEquals(aportaciones.contributions["a1"].status, "confirmed");

  const cambio = eventoDe(carlos, 2, 12, 6_000, "contribution_updated", {
    contributionId: "a1",
    amountCents: 6000,
  });
  libro.merge([cambio]);
  estado = foldHouse(libro);
  aportaciones = foldContributions(libro, estado);
  assertEquals(aportaciones.contributions["a1"].amountCents, 5000);
  assertEquals(aportaciones.contributions["a1"].status, "confirmed");
  assertEquals(codeDe(libro, cambio), "not_pending");

  // Y un evento de un tipo que las aportaciones no conocen tampoco cuenta.
  const desconocido = libro.append("contribution_inventada", { contributionId: "a9" }, 7_000);
  estado = foldHouse(libro);
  aportaciones = foldContributions(libro, estado);
  assertEquals(Object.hasOwn(aportaciones.contributions, "a9"), false);
  assertEquals(codeDe(libro, desconocido), "unknown_kind");
});

Deno.test("el estado vacio de las aportaciones es nuevo cada vez", () => {
  const uno = emptyContributionState();
  const otro = emptyContributionState();
  // Cada llamada da un estado nuevo (y su mapa de aportaciones, también).
  assertEquals(uno, otro);
  assertNotStrictEquals(uno, otro);
  assertNotStrictEquals(uno.contributions, otro.contributions);
  assertEquals(uno.contributions, {});

  // Meter una aportación en uno no toca el otro.
  const { carlos, libro } = casaConGente();
  libro.merge([
    eventoDe(carlos, 1, 4, 1_000, "contribution_created", {
      contributionId: "a1",
      userId: carlos.personId,
      amountCents: 5000,
    }),
  ]);
  const aportacion = foldContributions(libro, foldHouse(libro)).contributions["a1"];
  assertExists(aportacion);
  uno.contributions["a1"] = aportacion;
  assertEquals(Object.keys(uno.contributions), ["a1"]);
  assertEquals(Object.keys(otro.contributions), []);
});

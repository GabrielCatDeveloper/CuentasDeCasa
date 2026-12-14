// El historial de la casa en local: los sucesos **válidos** del libro (del más
// nuevo al más antiguo) y el texto de cada suceso.
// Estos tests son **sin servidor** y **sin red**: solo el libro en memoria.
import { assertEquals } from "@std/assert";
import { Book, createPerson, describeHouseEvent, foldHouse, history, signEvent } from "../mod.ts";
import type {
  Event,
  ExpenseState,
  HouseEvent,
  HouseEventKind,
  HouseState,
  Person,
} from "../mod.ts";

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

/** Un suceso del historial, para probar su texto. */
function suceso(
  kind: HouseEventKind,
  data: HouseEvent["data"],
  actor: HouseEvent["actor"] = { userId: "u1", username: "ana", name: "Ana" },
): HouseEvent {
  return {
    id: "e1",
    kind,
    actor,
    data,
    createdAt: "1970-01-01T00:00:00.002Z",
  };
}

/** El catálogo de gastos con un gasto, para probar que de ahí no se copia nada. */
function catalogoConLuz(): ExpenseState {
  return {
    // Los gastos borrados (L4.11): aquí no hay ninguno.
    deleted: {},
    expenses: {
      e1: {
        expenseId: "e1",
        category: "fixed",
        name: "Luz",
        amountCents: 1000,
        frequency: "monthly",
        startPeriod: "2026-01",
        active: true,
        createdAt: 1,
        allocations: [],
        // El reparto del gasto (UI2.2): este gasto es por porcentajes.
        split: "shares",
        responsibleMode: "all",
        responsibles: [],
        estimateMinCents: null,
        estimateMaxCents: null,
        // Las temporadas de precios (L5.12): este gasto no tiene ninguna.
        seasons: [],
      },
    },
  };
}

Deno.test("el historial son los eventos validos del libro", () => {
  const ana = createPerson();
  const bea = createPerson();
  const carlos = createPerson();

  // El libro de la casa: Ana la crea y Bea entra como miembro.
  const libro = new Book(LIBRO, ana.personId, "d1", ana.signingPublicKey, ana.signingKey, {
    [bea.personId]: bea.signingPublicKey,
    [carlos.personId]: carlos.signingPublicKey,
  });
  libro.append("house_created", { name: "Piso" }, 1);
  libro.append("member_added", { personId: bea.personId, name: "Bea", role: "member" }, 2);
  // Y Bea (que no es admin) intenta añadir a alguien: ese evento no cuenta.
  const noCuenta = eventoDe(bea, 1, 3, 3, "member_added", {
    personId: carlos.personId,
    name: "Carlos",
    role: "member",
  });
  libro.merge([noCuenta]);

  // El estado de la casa: Ana es su admin y Bea, un miembro.
  const plegado = foldHouse(libro);
  assertEquals(libro.rejected.length, 1);
  assertEquals(libro.rejected[0].code, "not_admin");
  // El nombre de Ana: el evento `house_created` solo trae el de la casa (el
  // de cada quien lo sabe su cuenta), así que aquí lo pone el test.
  const state: HouseState = {
    ...plegado,
    members: {
      ...plegado.members,
      [ana.personId]: { ...plegado.members[ana.personId], name: "Ana" },
    },
  };

  const pagina = history("h1", { book: libro, state });
  // En local el historial entero cabe: no hay páginas.
  assertEquals(pagina.next, null);
  // Los dos sucesos que cuentan: el que no cuenta no sale.
  assertEquals(pagina.events.length, 2);
  // El primero es el más nuevo.
  assertEquals(pagina.events[0].kind, "member_added");
  assertEquals(pagina.events[0].createdAt, "1970-01-01T00:00:00.002Z");
  assertEquals(pagina.events[1].kind, "house_created");
  assertEquals(pagina.events[1].createdAt, "1970-01-01T00:00:00.001Z");
  // El actor: Ana (en local no hay nombre de usuario).
  assertEquals(pagina.events[0].actor, {
    userId: ana.personId,
    username: "",
    name: "Ana",
  });
  // El suceso que no cuenta no sale del historial, pero se queda en el libro.
  assertEquals(pagina.events.some((evento) => evento.id === noCuenta.id), false);
  assertEquals(libro.all().some((evento) => evento.id === noCuenta.id), true);

  // Un suceso cuyo autor **no** es de la casa: el actor sale `null` (no se
  // inventa quién lo hizo). Carlos nunca estuvo en la casa.
  const libroDeCarlos = new Book(
    LIBRO,
    ana.personId,
    "d1",
    ana.signingPublicKey,
    ana.signingKey,
    {
      [carlos.personId]: carlos.signingPublicKey,
    },
  );
  libroDeCarlos.append("house_created", { name: "Piso" }, 1);
  libroDeCarlos.merge([
    eventoDe(carlos, 1, 2, 2, "charge_created", { expenseId: "e1", amountCents: 1000 }),
  ]);
  const paginaDeCarlos = history("h1", {
    book: libroDeCarlos,
    state: foldHouse(libroDeCarlos),
    // El catálogo tiene ese gasto: de ahí **no** se copia nada (los datos del
    // suceso son los del evento).
    expenseState: catalogoConLuz(),
  });
  assertEquals(paginaDeCarlos.events.length, 2);
  assertEquals(paginaDeCarlos.events[0].kind, "charge_created");
  // El autor no es de la casa: el actor es `null`.
  assertEquals(paginaDeCarlos.events[0].actor, null);
  // Y sus datos son los del evento (sin `name`: el catálogo no lo inventa).
  assertEquals(Object.hasOwn(paginaDeCarlos.events[0].data, "name"), false);
  assertEquals(paginaDeCarlos.events[0].data.expenseId, "e1");
  assertEquals(paginaDeCarlos.events[0].data.amountCents, 1000);

  // Los datos del suceso son **los del evento**, cada uno con su tipo: lo que
  // no es del tipo esperado (o no está en la lista) no se copia.
  const libroDeDatos = new Book(
    LIBRO,
    ana.personId,
    "d1",
    ana.signingPublicKey,
    ana.signingKey,
  );
  libroDeDatos.append("house_created", {
    name: "Piso",
    amountCents: "1000",
    role: "jefe",
    via: "email",
    target: "gasto",
    personId: "x",
    hash: "h",
    expiresAt: 1,
    maxUses: 2,
    effectiveAt: 3,
    to: "member",
    revokedAt: 4,
    signingPublicKey: "s",
    encryptionPublicKey: "e",
    estimateMinCents: 5,
    estimateMaxCents: 6,
  }, 1);
  const paginaDeDatos = history("h1", { book: libroDeDatos, state: foldHouse(libroDeDatos) });
  assertEquals(paginaDeDatos.events[0].data, { name: "Piso" });
});

Deno.test("el texto de member added es el de siempre", () => {
  // El texto de un `member_added` es el de siempre: el que da `describeEvent`.
  assertEquals(
    describeHouseEvent(suceso("member_added", { name: "Bea" })),
    "Ana añadió a Bea",
  );
  // Y el caso especial de la invitación: quien entra no tiene a nadie que le
  // añadiera.
  assertEquals(
    describeHouseEvent(suceso("member_added", { name: "Bea", via: "invite" })),
    "Bea entró con una invitación",
  );
  // Y los gastos: sus textos tampoco cambian.
  assertEquals(
    describeHouseEvent(suceso("expense_created", { name: "Luz" })),
    "Ana añadió el gasto «Luz»",
  );
  assertEquals(
    describeHouseEvent(suceso("expense_updated", { name: "Luz" })),
    "Ana cambió el gasto «Luz»",
  );
});

Deno.test("los textos nuevos de la maquinaria", () => {
  // Quien entra con un código.
  assertEquals(
    describeHouseEvent(suceso("member_joined", { name: "Carlos" })),
    "Carlos entró con un código",
  );
  // Y la cuenta que se recupera.
  assertEquals(
    describeHouseEvent(suceso("person_rekeyed", { name: "Carlos" })),
    "Ana recuperó la cuenta de Carlos",
  );
  // La rotación de la clave no sale en el historial.
  assertEquals(describeHouseEvent(suceso("key_rotated", {})), "");
  // Y los `kind` nuevos que no tienen texto: el texto sale vacío.
  assertEquals(describeHouseEvent(suceso("member_role_changed", { name: "Bea" })), "");
  // Un dato que falta deja el texto entero vacío.
  assertEquals(describeHouseEvent(suceso("member_joined", {})), "");
});

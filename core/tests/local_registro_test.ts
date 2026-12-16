// El registro de tipos: los `kind` de suceso que conoce esta versión, por tipo
// de libro, con su `proto` y si son críticos.
// Estos tests son **sin servidor** y **sin red**: el módulo es puro (no mira el
// reloj y no habla con nadie).
// El primero **lee el código de los reductores** y lo compara con el registro:
// si alguien añade un `kind` a un reductor y no lo añade al registro, el test
// falla (que es justo lo que quiere la épica).
import { assertEquals } from "@std/assert";
import {
  accountsProto,
  bookType,
  CORE_PROTOCOL,
  criticalKinds,
  isAccountsProtocol,
  kindsOf,
  knowsKind,
  maxProto,
  PROTOCOL_HISTORY,
} from "../mod.ts";
// El **código** de los reductores, leído como texto: los `case "…"` son lo que
// dice qué sucesos conoce cada reductor (el mismo truco que usa
// `local_tipos_test.ts` para leer el texto de `types.ts`).
import textoCasa from "../src/local/house.ts" with { type: "text" };
import textoPersonal from "../src/local/personal.ts" with { type: "text" };
import textoGastos from "../src/local/expenses.ts" with { type: "text" };
import textoCargos from "../src/local/charges.ts" with { type: "text" };
import textoAportaciones from "../src/local/contributions.ts" with { type: "text" };
import textoPagos from "../src/local/payments.ts" with { type: "text" };
import textoCompras from "../src/local/purchases.ts" with { type: "text" };
import textoDevoluciones from "../src/local/refunds.ts" with { type: "text" };
import textoReservas from "../src/local/reserves.ts" with { type: "text" };
import textoPlanes from "../src/local/payment-plans.ts" with { type: "text" };
import textoCorrecciones from "../src/local/name-corrections.ts" with { type: "text" };

/**
 * Los `case "…"` de un trozo de código: los sucesos que conoce un reductor.
 *
 * Se sacan con una expresión regular: los `kind` son palabras en minúsculas
 * con guiones bajos (`case "expense_created":`).
 */
function casesDe(texto: string): string[] {
  const salida: string[] = [];
  const patron = /case "([a-z_]+)":/g;
  let encontrado = patron.exec(texto);
  while (encontrado !== null) {
    salida.push(encontrado[1]);
    encontrado = patron.exec(texto);
  }
  return salida;
}

/**
 * El trozo de un fichero que va de una función a su fin.
 *
 * Empieza en la firma de la función y acaba en la primera llave que la cierra
 * (la que está en la primera columna). Así se coge el `switch` de **esa**
 * función y no el de otra: el `canEmit` de la casa tiene los mismos `case` que
 * el `foldHouse`, pero es otra función.
 */
function regionDe(texto: string, desde: string): string {
  const inicio = texto.indexOf(desde);
  if (inicio === -1) throw new Error(`no se encuentra ${desde}`);
  const fin = texto.indexOf("\n}\n", inicio);
  if (fin === -1) throw new Error(`no se encuentra el final de ${desde}`);
  return texto.slice(inicio, fin);
}

/** Los `kind` que conoce el reductor de la casa (el `switch` grande de `foldHouse`). */
function kindsDeLaCasa(): string[] {
  return casesDe(regionDe(textoCasa, "export function foldHouse"));
}

/** Los `kind` que conoce el reductor del libro propio (`foldMe`). */
function kindsDelPropio(): string[] {
  return casesDe(regionDe(textoPersonal, "export function foldMe"));
}

/** Los `kind` que conoce el reductor del libro de pareja (`foldPair`). */
function kindsDeLaPareja(): string[] {
  return casesDe(regionDe(textoPersonal, "export function foldPair"));
}

/**
 * Compara, en los dos sentidos, los `kind` de un tipo de libro con los que
 * crumben los reductores.
 *
 * Lo que no está en el registro es un suceso que esta versión **no conoce**
 * (y lo que está de más es un suceso que **ningún** reductor conoce).
 */
function compara(tipo: "house" | "me" | "pair", deLosReductores: Set<string>): void {
  const delRegistro = new Set(kindsOf(tipo).map((conocido) => conocido.kind));
  assertEquals(
    [...deLosReductores].filter((kind) => !delRegistro.has(kind)).sort(),
    [],
    `hay \`kind\` de los reductores que no están en el registro de \`${tipo}\``,
  );
  assertEquals(
    [...delRegistro].filter((kind) => !deLosReductores.has(kind)).sort(),
    [],
    `hay \`kind\` en el registro de \`${tipo}\` que ningún reductor conoce`,
  );
}

Deno.test("el registro tiene los mismos kind que los reductores", () => {
  // La casa: lo que conocen el reductor de la casa, los de los otros
  // reductores de la casa (gastos, cargos, aportaciones, pagos, compras,
  // devoluciones, reservas, planes y correcciones) y los que aplica el
  // cliente por fuera del reductor.
  compara(
    "house",
    new Set([
      ...kindsDeLaCasa(),
      ...casesDe(textoGastos),
      ...casesDe(textoCargos),
      ...casesDe(textoAportaciones),
      ...casesDe(textoPagos),
      ...casesDe(textoCompras),
      ...casesDe(textoDevoluciones),
      ...casesDe(textoReservas),
      ...casesDe(textoPlanes),
      ...casesDe(textoCorrecciones),
      "responsibility_changed",
      "debt_deleted",
    ]),
  );

  // El libro propio: lo que conoce `foldMe` **más** los que aplica el cliente
  // (la deuda borrada y las devoluciones con un contacto).
  compara(
    "me",
    new Set([...kindsDelPropio(), "debt_deleted", "repayment_created"]),
  );

  // El libro de pareja: lo que conoce `foldPair` **más** la deuda borrada (la
  // aplica el cliente).
  compara(
    "pair",
    new Set([...kindsDeLaPareja(), "debt_deleted"]),
  );

  // Y ningún `kind` se cuenta dos veces en el registro (si se contara, el
  // registro tendría un suceso repetido).
  for (const tipo of ["house", "me", "pair"] as const) {
    const todos = kindsOf(tipo).map((conocido) => conocido.kind);
    assertEquals(
      todos.length,
      new Set(todos).size,
      `hay \`kind\` repetidos en el registro de \`${tipo}\``,
    );
    // Cada uno con su `proto` (todos son del 1: esta es la primera versión) y
    // con si es crítico (siempre, un booleano).
    for (const conocido of kindsOf(tipo)) {
      assertEquals(conocido.proto, 1, `el \`kind\` ${conocido.kind} no es del proto 1`);
      assertEquals(
        typeof conocido.critical,
        "boolean",
        `el \`kind\` ${conocido.kind} no dice si es crítico`,
      );
    }
  }
});

Deno.test("bookType dice el tipo de cada libro", () => {
  // Los tres libros que esta versión conoce.
  assertEquals(bookType("house:h1"), "house");
  assertEquals(bookType("me:11111111-1111-1111-1111-111111111111"), "me");
  assertEquals(bookType("pair:aaa:bbb"), "pair");

  // Un tipo que esta versión no conoce.
  assertEquals(bookType("plan:1234"), null);
  assertEquals(bookType(""), null);
  // Sin los dos puntos no es un libro.
  assertEquals(bookType("house"), null);
  // Sin id no es un libro de casa.
  assertEquals(bookType("house:"), null);
  // Le falta una parte para ser el libro de pareja.
  assertEquals(bookType("pair:abc"), null);

  // Los `kind` que esta versión conoce.
  assertEquals(knowsKind("house", "expense_created"), true);
  // Un `kind` de una versión más nueva: no lo conoce.
  assertEquals(knowsKind("house", "photo_added"), false);
  // Ese `kind` es de la casa, no del libro propio.
  assertEquals(knowsKind("me", "expense_created"), false);

  // El nivel mayor que esta versión conoce de cada tipo de libro.
  assertEquals(maxProto("house"), 1);
  assertEquals(maxProto("me"), 1);
  assertEquals(maxProto("pair"), 1);
});

Deno.test("el nivel del protocolo es el uno", () => {
  assertEquals(CORE_PROTOCOL, 1);
  assertEquals(PROTOCOL_HISTORY, [
    { proto: 1, accounts: false, note: "La primera versión: los datos de siempre." },
  ]);
  // Esta versión **no** es de cuentas: la única subida no lo es.
  assertEquals(isAccountsProtocol(), false);
  assertEquals(accountsProto(), 0);

  // La historia va de la más antigua a la más nueva...
  const protos = PROTOCOL_HISTORY.map((subida) => subida.proto);
  assertEquals([...protos].sort((a, b) => a - b), protos);
  // ... y el último es el nivel de ahora (el nivel actual está en la historia).
  assertEquals(protos[protos.length - 1], CORE_PROTOCOL);

  // Los `kind` que cambian dinero y miembros son **críticos**...
  assertEquals(criticalKinds("house").includes("expense_created"), true);
  assertEquals(criticalKinds("house").includes("member_added"), true);
  // ... y el que solo cambia el nombre de la casa, no.
  assertEquals(criticalKinds("house").includes("house_renamed"), false);
});

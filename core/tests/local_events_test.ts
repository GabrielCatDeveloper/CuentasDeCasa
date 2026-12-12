import { assert, assertEquals, assertThrows } from "@std/assert";
import {
  compareEvents,
  createPerson,
  sign,
  signEvent,
  sortEvents,
  unsignedJson,
  verifyEvent,
} from "../mod.ts";
import type { UnsignedEvent } from "../mod.ts";

Deno.test("un evento con la firma cambiada no entra", () => {
  const ana = createPerson();
  const evento = signEvent(eventoSinFirmar("expense_created"), ana.signingKey);

  // Con la clave pública del autor, la firma vale.
  assert(verifyEvent(evento, ana.signingPublicKey));

  // Si se toca un byte de la firma, ya no vale.
  const firmaTocada = { ...evento, sig: tocaFirma(evento.sig) };
  assert(!verifyEvent(firmaTocada, ana.signingPublicKey));

  // Y si se toca el evento (su `kind`), tampoco: la firma es sobre todo el evento.
  assert(!verifyEvent({ ...evento, kind: "otra_cosa" }, ana.signingPublicKey));

  // La firma de Ana no la valida la clave de otra persona.
  const bea = createPerson();
  assert(!verifyEvent(evento, bea.signingPublicKey));

  // Y una firma que no es base64url no lanza: da `false`.
  assert(!verifyEvent({ ...evento, sig: "no-es-una-firma!!" }, ana.signingPublicKey));
  assert(!verifyEvent({ ...evento, sig: "" }, ana.signingPublicKey));

  // Una clave privada que no vale lanza (lo dice `sign`): el error sube tal cual.
  const error = assertThrows(
    () => signEvent(eventoSinFirmar("expense_created"), new Uint8Array(16)),
    Error,
  );
  assertEquals(error.message, "la clave no vale");
});

Deno.test("la firma se hace sobre el json canonico", () => {
  const evento: UnsignedEvent = {
    v: 1,
    id: "e1",
    book: "house:h1",
    device: "d1",
    author: "a1",
    seq: 1,
    lamport: 1,
    at: 1700000000000,
    kind: "x",
    data: { b: 2, a: 1 },
  };

  // El JSON canónico: las claves ordenadas y sin espacios (también las del
  // `data`). El `device` va dentro de lo firmado: sin él no se sabe qué
  // aparato escribió el evento.
  const esperado =
    '{"at":1700000000000,"author":"a1","book":"house:h1","data":{"a":1,"b":2},"device":"d1","id":"e1","kind":"x","lamport":1,"seq":1,"v":1}';
  assertEquals(unsignedJson(evento), esperado);

  const ana = createPerson();
  const firmado = signEvent(evento, ana.signingKey);

  // La firma es la de `sign` sobre los mismos bytes.
  const bytes = new TextEncoder().encode(unsignedJson(evento));
  assertEquals(firmado.sig, sign(ana.signingKey, bytes));

  // Y `signEvent` no cambia ningún otro campo del evento.
  assertEquals(unsignedJson(firmado), unsignedJson(evento));
  assertEquals(firmado.v, 1);
  assertEquals(firmado.id, "e1");
  assertEquals(firmado.book, "house:h1");
  assertEquals(firmado.author, "a1");
  assertEquals(firmado.seq, 1);
  assertEquals(firmado.lamport, 1);
  assertEquals(firmado.at, 1700000000000);
  assertEquals(firmado.kind, "x");
  assertEquals(firmado.data, { b: 2, a: 1 });
});

Deno.test("el orden es lamport autor id", () => {
  const ana = createPerson();
  const a = signEvent(eventoSinFirmar("a", { lamport: 2, author: "b", id: "z" }), ana.signingKey);
  const b = signEvent(eventoSinFirmar("b", { lamport: 1, author: "c", id: "z" }), ana.signingKey);
  const c = signEvent(eventoSinFirmar("c", { lamport: 2, author: "a", id: "z" }), ana.signingKey);
  const d = signEvent(eventoSinFirmar("d", { lamport: 2, author: "b", id: "a" }), ana.signingKey);

  // El orden es `(lamport, author, id)`: primero el reloj, luego la persona y
  // luego el id. Así quedan B, C, D, A.
  assertEquals(sortEvents([a, b, c, d]).map((evento) => evento.kind), ["b", "c", "d", "a"]);

  // Dos eventos con el mismo id son el mismo evento: valen lo mismo.
  assertEquals(compareEvents(a, a), 0);
  assertEquals(compareEvents(a, { ...a }), 0);

  // Y el orden de cada par.
  assert(compareEvents(b, c) < 0);
  assert(compareEvents(c, d) < 0);
  assert(compareEvents(d, a) < 0);
  assert(compareEvents(a, b) > 0);

  // `sortEvents` devuelve una copia: el array que se recibe no se toca.
  const original = [a, b, c, d];
  const ordenado = sortEvents(original);
  assert(ordenado !== original);
  assertEquals(original.map((evento) => evento.kind), ["a", "b", "c", "d"]);
  assertEquals(ordenado.map((evento) => evento.kind), ["b", "c", "d", "a"]);
});

/** Un evento sin firmar, con lo que el test necesita cambiar. */
function eventoSinFirmar(
  kind: string,
  mas?: { lamport?: number; author?: string; id?: string },
): UnsignedEvent {
  return {
    v: 1,
    id: mas?.id ?? "e1",
    book: "house:h1",
    device: "d1",
    author: mas?.author ?? "a1",
    seq: 1,
    lamport: mas?.lamport ?? 1,
    at: 1700000000000,
    kind,
    data: {},
  };
}

/** Una firma con un byte cambiado: sigue siendo base64url, pero ya no vale. */
function tocaFirma(firma: string): string {
  return (firma[0] === "A" ? "B" : "A") + firma.slice(1);
}

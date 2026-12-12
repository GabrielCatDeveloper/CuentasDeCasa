import { assert, assertEquals, assertThrows } from "@std/assert";
import { Book, createPerson, Rejected, signEvent } from "../mod.ts";
import type { Event } from "../mod.ts";

Deno.test("dos libros con los mismos eventos pliegan igual", () => {
  const ana = createPerson();
  const bea = createPerson();

  // El libro de Ana: ella añade sus tres eventos (A1, A2, A3).
  const libroAna = new Book(
    "house:h1",
    ana.personId,
    "d1",
    ana.signingPublicKey,
    ana.signingKey,
  );
  const a1 = libroAna.append("expense_created", { importe: 100 }, 1700000000000);
  const a2 = libroAna.append("expense_created", { importe: 100 }, 1700000000001);
  const a3 = libroAna.append("expense_created", { importe: 100 }, 1700000000002);

  // El `seq` del autor va sin huecos y el `lamport` es uno más del mayor visto.
  assertEquals([a1.seq, a2.seq, a3.seq], [1, 2, 3]);
  assertEquals([a1.lamport, a2.lamport, a3.lamport], [1, 2, 3]);
  assertEquals(a1.book, "house:h1");
  assertEquals(a1.author, ana.personId);

  // El libro de Bea: le llegan los tres eventos de Ana, pero desordenados
  // (primero el que tiene el hueco: el seq 3 sin el 1 y el 2).
  const libroBea = new Book(
    "house:h1",
    bea.personId,
    "d1",
    bea.signingPublicKey,
    bea.signingKey,
    {
      [ana.personId]: ana.signingPublicKey,
    },
  );
  assertEquals(libroBea.merge([a3, a1, a2]), 3);
  assertEquals(libroBea.size, 3);

  // Los dos libros tienen los mismos eventos, en el mismo orden.
  assertEquals(
    libroBea.all().map((evento) => evento.id),
    libroAna.all().map((evento) => evento.id),
  );

  // Y los dos se pliegan igual con el mismo reductor.
  assertEquals(libroAna.fold(sumaImportes, 0), 300);
  assertEquals(libroBea.fold(sumaImportes, 0), 300);

  // Segunda parte: plegar dos veces da lo mismo (el plegado rehace el estado
  // desde el principio, no se queda con el de antes).
  assertEquals(libroAna.fold(sumaImportes, 0), 300);
  assertEquals(libroBea.fold(sumaImportes, 0), 300);
  assertEquals(libroAna.rejected.length, 0);

  // Y el plegado va en orden `(lamport, author, id)`: dos eventos de personas
  // distintas que llegan desordenados salen del reductor por su reloj lógico
  // (aquí se ve porque el reductor va apuntando los `lamport`).
  const libroOrden = new Book(
    "house:h1",
    ana.personId,
    "d1",
    ana.signingPublicKey,
    ana.signingKey,
    {
      [bea.personId]: bea.signingPublicKey,
    },
  );
  const tarde = eventoFirmado(ana, 1, 5);
  const temprano = eventoFirmado(bea, 1, 1);
  assertEquals(libroOrden.merge([tarde, temprano]), 2);
  assertEquals(
    libroOrden.fold((estado: string, evento: Event) => estado + evento.lamport + ",", ""),
    "1,5,",
  );

  // Y el `lamport` del `append` es uno más que el mayor visto en el libro,
  // venga de quien venga: el evento de Bea (lamport 20) lo sube a 21.
  const libroReloj = new Book(
    "house:h1",
    ana.personId,
    "d1",
    ana.signingPublicKey,
    ana.signingKey,
    {
      [bea.personId]: bea.signingPublicKey,
    },
  );
  assertEquals(libroReloj.merge([eventoFirmado(bea, 1, 20)]), 1);
  const a4 = libroReloj.append("expense_created", { importe: 100 }, 1700000000003);
  assertEquals(a4.lamport, 21);
  assertEquals(a4.seq, 1);
});

Deno.test("el mismo evento tres veces es como uno", () => {
  const ana = createPerson();
  const bea = createPerson();

  // Los eventos de Ana, escritos en su propio libro.
  const origen = new Book("house:h1", ana.personId, "d1", ana.signingPublicKey, ana.signingKey);
  const a1 = origen.append("expense_created", { importe: 100 }, 1700000000000);
  const a2 = origen.append("expense_created", { importe: 100 }, 1700000000001);

  // El libro de Bea recibe el mismo evento tres veces: la primera entra y las
  // otras dos se descartan sin error.
  const libro = new Book("house:h1", bea.personId, "d1", bea.signingPublicKey, bea.signingKey, {
    [ana.personId]: ana.signingPublicKey,
  });
  assertEquals(libro.merge([a1]), 1);
  assertEquals(libro.merge([a1]), 0);
  assertEquals(libro.merge([a1]), 0);
  assertEquals(libro.size, 1);
  // Las versiones van por autor **y** dispositivo: sin el dispositivo no se
  // sabe qué aparato escribió cada cosa.
  assertEquals(libro.versions(), { [`${ana.personId}/d1`]: 1 });

  // Segunda parte: dos eventos distintos del mismo autor entran los dos.
  const otro = new Book("house:h1", bea.personId, "d1", bea.signingPublicKey, bea.signingKey, {
    [ana.personId]: ana.signingPublicKey,
  });
  assertEquals(otro.merge([a1, a2]), 2);
  assertEquals(otro.size, 2);
  assertEquals(otro.versions(), { [`${ana.personId}/d1`]: 2 });
});

Deno.test("dos sucesos distintos con la misma clave se apuntan", () => {
  const ana = createPerson();
  const bea = createPerson();

  // El libro de Bea, que sabe la clave pública de Ana.
  const libro = new Book("house:h1", bea.personId, "d1", bea.signingPublicKey, bea.signingKey, {
    [ana.personId]: ana.signingPublicKey,
  });

  // Dos sucesos de Ana con la **misma clave** (el mismo autor, el mismo
  // dispositivo y el mismo `seq`) pero **distintos** (otro `id`): alguien lo
  // ha hecho mal o la clave está comprometida.
  const primero = eventoFirmado(ana, 1, 1);
  const segundo = eventoFirmado(ana, 1, 2);

  // El primero entra; el segundo no (la clave ya la tenía otro), pero se
  // apunta (no lanza).
  assertEquals(libro.merge([primero]), 1);
  assertEquals(libro.merge([segundo]), 0);
  assertEquals(libro.size, 1);
  assertEquals(libro.conflictos.length, 1);
  assertEquals(libro.conflictos[0].id, segundo.id);
  // Y el que se queda es el que ya estaba.
  assertEquals(libro.known()[0].id, primero.id);

  // Lo mismo cuando el que no entra estaba **esperando** un hueco: se apunta
  // también (y no lanza).
  const conHueco = new Book(
    "house:h1",
    bea.personId,
    "d1",
    bea.signingPublicKey,
    bea.signingKey,
    {
      [ana.personId]: ana.signingPublicKey,
    },
  );
  assertEquals(conHueco.merge([eventoFirmado(ana, 3, 1)]), 0);
  assertEquals(conHueco.merge([eventoFirmado(ana, 3, 2)]), 0);
  assertEquals(conHueco.conflictos.length, 1);
  assertEquals(conHueco.size, 0);
});

Deno.test("un hueco de seq espera", () => {
  const ana = createPerson();
  const bea = createPerson();

  // El libro de Ana, que ya sabe la clave pública de Bea.
  const libroAna = new Book(
    "house:h1",
    ana.personId,
    "d1",
    ana.signingPublicKey,
    ana.signingKey,
    {
      [bea.personId]: bea.signingPublicKey,
    },
  );
  const a1 = libroAna.append("expense_created", { importe: 100 }, 1700000000000);

  // Los dos eventos de Bea, en su libro.
  const libroBea = new Book(
    "house:h1",
    bea.personId,
    "d1",
    bea.signingPublicKey,
    bea.signingKey,
  );
  const b1 = libroBea.append("expense_created", { importe: 100 }, 1700000000001);
  const b2 = libroBea.append("expense_created", { importe: 100 }, 1700000000002);

  // A Ana le llega el evento con seq 2 sin el 1: no entra (hay un hueco) y
  // Bea no sale en las versiones.
  assertEquals(libroAna.merge([b2]), 0);
  assertEquals(libroAna.versions(), { [`${ana.personId}/d1`]: 1 });
  // El evento del hueco no cuenta: el libro solo tiene lo de Ana.
  assertEquals(libroAna.size, 1);
  assert(!libroAna.known().some((evento) => evento.id === b2.id));
  // Pero no se pierde: se guarda aparte, a la espera de que llegue el 1.
  assert(libroAna.all().some((evento) => evento.id === b2.id));

  // Cuando llega el 1, entran los dos: el que llega y el que estaba esperando.
  assertEquals(libroAna.merge([b1]), 2);
  assertEquals(libroAna.size, 3);
  assertEquals(libroAna.versions(), { [`${ana.personId}/d1`]: 1, [`${bea.personId}/d1`]: 2 });

  // Segunda parte: el evento del hueco sale en `all()` cuando llega lo que
  // faltaba (y no antes).
  const ids = libroAna.all().map((evento) => evento.id);
  assert(ids.includes(a1.id));
  assert(ids.includes(b1.id));
  assert(ids.includes(b2.id));
  assertEquals(ids.length, 3);

  // Tercera parte: si al propio autor le llega un evento suyo con hueco (lo
  // escribió en otro dispositivo), el `append` no lo pisa: el siguiente `seq`
  // es el del hueco más uno y el evento nuevo espera también a que se llene.
  const libroOtro = new Book(
    "house:h1",
    ana.personId,
    "d1",
    ana.signingPublicKey,
    ana.signingKey,
  );
  assertEquals(libroOtro.merge([eventoFirmado(ana, 2, 20)]), 0);
  const suyo3 = libroOtro.append("expense_created", { importe: 100 }, 1700000000003);
  assertEquals(suyo3.seq, 3);
  assertEquals(libroOtro.size, 0);
  assertEquals(libroOtro.versions(), {});

  // Cuando llega el que faltaba (el seq 1), entran los tres en orden.
  assertEquals(libroOtro.merge([eventoFirmado(ana, 1, 10)]), 3);
  assertEquals(libroOtro.size, 3);
  assertEquals(libroOtro.versions(), { [`${ana.personId}/d1`]: 3 });
  assertEquals(libroOtro.all().map((evento) => evento.seq), [1, 2, 3]);
});

Deno.test("missingFor da justo lo que falta", () => {
  const ana = createPerson();
  const bea = createPerson();

  // El libro de Ana: sus tres eventos y el de Bea (que le llega).
  const libro = new Book("house:h1", ana.personId, "d1", ana.signingPublicKey, ana.signingKey, {
    [bea.personId]: bea.signingPublicKey,
  });
  const a1 = libro.append("expense_created", { importe: 100 }, 1700000000000);
  const a2 = libro.append("expense_created", { importe: 100 }, 1700000000001);
  const a3 = libro.append("expense_created", { importe: 100 }, 1700000000002);

  const libroBea = new Book(
    "house:h1",
    bea.personId,
    "d1",
    bea.signingPublicKey,
    bea.signingKey,
  );
  const b1 = libroBea.append("expense_created", { importe: 100 }, 1700000000003);
  assertEquals(libro.merge([b1]), 1);

  // A quien tiene el 1 de Ana le faltan sus dos eventos siguientes.
  const faltan = libro.missingFor({ [`${ana.personId}/d1`]: 1, [`${bea.personId}/d1`]: 1 });
  assertEquals(faltan.length, 2);
  assertEquals(faltan.map((evento) => evento.id), [a2.id, a3.id]);
  assert(!faltan.some((evento) => evento.id === a1.id));
  assert(!faltan.some((evento) => evento.id === b1.id));

  // Y a quien lo tiene todo no le falta nada.
  assertEquals(libro.missingFor({ [`${ana.personId}/d1`]: 3, [`${bea.personId}/d1`]: 1 }), []);

  // Segunda parte: un autor o un dispositivo que **no está** en las versiones
  // cuenta como `0`: es que el otro no tiene **nada** de él, así que le
  // falta todo lo suyo (y no se queda sin su parte por no aparecer en las
  // versiones).
  const todos = libro.missingFor({});
  assertEquals(todos.length, 4);
  assertEquals(
    todos.map((evento) => evento.id).sort(),
    [a1.id, a2.id, a3.id, b1.id].sort(),
  );
  // Y si solo falta uno de los dos, el otro va entero.
  const soloBea = libro.missingFor({ [`${ana.personId}/d1`]: 3 });
  assertEquals(soloBea.map((evento) => evento.id), [b1.id]);

  // Y sale en el orden del libro `(lamport, author, id)`: con los relojes
  // lógicos intercalados, lo que falta viene por su reloj y no por autor.
  const libroOrden = new Book(
    "house:h1",
    ana.personId,
    "d1",
    ana.signingPublicKey,
    ana.signingKey,
    {
      [bea.personId]: bea.signingPublicKey,
    },
  );
  const ana1 = eventoFirmado(ana, 1, 10);
  const ana2 = eventoFirmado(ana, 2, 20);
  const bea1 = eventoFirmado(bea, 1, 15);
  assertEquals(libroOrden.merge([ana2, bea1, ana1]), 3);
  assertEquals(
    libroOrden.missingFor({ [`${ana.personId}/d1`]: 0, [`${bea.personId}/d1`]: 0 }).map((evento) =>
      evento.lamport
    ),
    [10, 15, 20],
  );
});

Deno.test("un evento con la firma cambiada no entra", () => {
  const ana = createPerson();
  const bea = createPerson();
  const carlos = createPerson();

  // El libro de Ana, que sabe la clave pública de Bea (pero no la de Carlos).
  const libro = new Book("house:h1", ana.personId, "d1", ana.signingPublicKey, ana.signingKey, {
    [bea.personId]: bea.signingPublicKey,
  });

  const libroBea = new Book(
    "house:h1",
    bea.personId,
    "d1",
    bea.signingPublicKey,
    bea.signingKey,
  );
  const b1 = libroBea.append("expense_created", { importe: 100 }, 1700000000000);

  // La firma de Bea con un byte cambiado: el evento no entra y no lanza.
  const firmaTocada: Event = { ...b1, sig: tocaFirma(b1.sig) };
  assertEquals(libro.merge([firmaTocada]), 0);
  assertEquals(libro.size, 0);
  assertEquals(libro.all(), []);
  assertEquals(libro.versions(), {});

  // Segunda parte: un autor desconocido (sin clave pública registrada) tampoco
  // entra: sin su clave no se puede comprobar la firma.
  const libroCarlos = new Book(
    "house:h1",
    carlos.personId,
    "d1",
    carlos.signingPublicKey,
    carlos.signingKey,
  );
  const c1 = libroCarlos.append("expense_created", { importe: 100 }, 1700000000000);
  assertEquals(libro.merge([c1]), 0);
  assertEquals(libro.size, 0);
});

Deno.test("un evento que el reductor no acepta no cuenta", () => {
  const ana = createPerson();
  const libro = new Book("house:h1", ana.personId, "d1", ana.signingPublicKey, ana.signingKey);
  const bueno = libro.append("expense_created", { importe: 100 }, 1700000000000);
  const malo = libro.append("expense_created", { importe: 999 }, 1700000000001);

  // El reductor acepta el primero y rechaza el segundo con su `code`.
  const estado = libro.fold((suma: number, evento: Event): number => {
    if (evento.data.importe === 999) throw new Rejected("importe_invalido");
    return suma + 100;
  }, 0);

  // El evento rechazado no cuenta: el estado es el de antes de él.
  assertEquals(estado, 100);
  assertEquals(libro.rejected.length, 1);
  assertEquals(libro.rejected[0].code, "importe_invalido");
  assertEquals(libro.rejected[0].event.id, malo.id);

  // Pero se queda en el libro (para depurar) y el plegado empieza de cero.
  assertEquals(libro.size, 2);
  assertEquals(
    libro.fold((suma: number, evento: Event): number => {
      if (evento.data.importe === 999) throw new Rejected("importe_invalido");
      return suma + 100;
    }, 0),
    100,
  );
  // Los rechazados son los de este plegado: el plegado anterior no se arrastra.
  assertEquals(libro.rejected.length, 1);
  assertEquals(libro.rejected[0].event.id, malo.id);

  // Un error que no es `Rejected` sube tal cual.
  assertThrows(
    () =>
      libro.fold(() => {
        throw new Error("otro fallo");
      }, 0),
    Error,
    "otro fallo",
  );

  // Y el `ctx` que se pasa es el que recibe el reductor.
  const visto = libro.fold(
    (suma: number, evento: Event, ctx: { book: string; author: string }) => {
      assertEquals(evento.kind, "expense_created");
      assertEquals(ctx.book, "house:h1");
      assertEquals(ctx.author, "ana");
      return suma;
    },
    0,
    { book: "house:h1", author: "ana" },
  );
  assertEquals(visto, 0);

  // Y si no se pasa `ctx`, el reductor recibe el del libro.
  libro.fold(
    (suma: number, evento: Event, ctx: { book: string; author: string }) => {
      assertEquals(evento.kind, "expense_created");
      assertEquals(ctx.book, "house:h1");
      assertEquals(ctx.author, "");
      return suma;
    },
    0,
  );

  // Este plegado no rechazó nada: la lista de rechazados está vacía.
  assertEquals(libro.rejected.length, 0);
  assert(bueno.id !== malo.id);
});

/** Un reductor que suma los importes de los eventos. */
function sumaImportes(estado: number, evento: Event): number {
  const importe = evento.data.importe;
  return estado + (typeof importe === "number" ? importe : 0);
}

/** Un evento firmado con el `lamport` que se le pida (para probar el orden). */
function eventoFirmado(
  persona: { personId: string; signingKey: Uint8Array },
  seq: number,
  lamport: number,
): Event {
  return signEvent({
    v: 1,
    id: crypto.randomUUID(),
    book: "house:h1",
    device: "d1",
    author: persona.personId,
    seq,
    lamport,
    at: 1700000000000,
    kind: "expense_created",
    data: { importe: 100 },
  }, persona.signingKey);
}

/** Una firma con un byte cambiado: sigue siendo base64url, pero ya no vale. */
function tocaFirma(firma: string): string {
  return (firma[0] === "A" ? "B" : "A") + firma.slice(1);
}

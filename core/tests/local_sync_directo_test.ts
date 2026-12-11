import { assertEquals } from "@std/assert";
import {
  connectChannels,
  createMemoryChannel,
  createPerson,
  createSyncEngine,
  disconnectChannels,
  signEvent,
} from "../mod.ts";
import type { Event, Person } from "../mod.ts";

/** El nombre del libro de la casa de estos tests. */
const LIBRO = "house:h1";

Deno.test("al abrir el canal se dicen las versiones", () => {
  const ana = createPerson();
  const evento = eventoDe(ana, 1, 1);

  // Ana abre el canal con su libro: dice lo que tiene por libro.
  const canalAna = createMemoryChannel();
  const motorAna = createSyncEngine();
  motorAna.open(canalAna, {
    [LIBRO]: {
      name: LIBRO,
      epoch: 1,
      events: [evento],
      versions: { [`${ana.personId}/d1`]: 1 },
    },
  });

  assertEquals(canalAna.sent.length, 1);
  const mensaje = JSON.parse(canalAna.sent[0]);
  assertEquals(mensaje.t, "versions");
  assertEquals(mensaje.books, { [LIBRO]: { [`${ana.personId}/d1`]: 1 } });

  // Y Bea, al abrir **su** canal, manda otro `versions` con los libros que
  // tenga: si no tiene ninguno, sus `books` son `{}`.
  const canalBea = createMemoryChannel();
  const motorBea = createSyncEngine();
  motorBea.open(canalBea, {});

  assertEquals(canalBea.sent.length, 1);
  const mensajeBea = JSON.parse(canalBea.sent[0]);
  assertEquals(mensajeBea.t, "versions");
  assertEquals(mensajeBea.books, {});
});

Deno.test("cada lado manda lo que le falta", () => {
  const ana = createPerson();
  const canalAna = createMemoryChannel();
  const canalBea = createMemoryChannel();
  connectChannels(canalAna, canalBea);

  const evento1 = eventoDe(ana, 1, 1);
  const evento2 = eventoDe(ana, 2, 2);

  const motorAna = createSyncEngine();
  const motorBea = createSyncEngine();

  // Ana abre con su libro (sus dos eventos).
  motorAna.open(canalAna, {
    [LIBRO]: {
      name: LIBRO,
      epoch: 1,
      events: [evento1, evento2],
      versions: { [`${ana.personId}/d1`]: 2 },
    },
  });

  // Ana ha dicho sus versiones por el canal.
  assertEquals(canalAna.sent.length, 1);
  const versionesDeAna = JSON.parse(canalAna.sent[0]);
  assertEquals(versionesDeAna.t, "versions");
  assertEquals(versionesDeAna.books, { [LIBRO]: { [`${ana.personId}/d1`]: 2 } });

  // Y Bea abre con el suyo (aún vacío) y dice los suyos.
  motorBea.open(canalBea, {
    [LIBRO]: {
      name: LIBRO,
      epoch: 1,
      events: [],
      versions: {},
    },
  });

  // Bea, al abrirse, dice las suyas: de ese libro no tiene nada todavía.
  const versionesDeBea = JSON.parse(canalBea.sent[0]);
  assertEquals(versionesDeBea.t, "versions");
  assertEquals(versionesDeBea.books, { [LIBRO]: {} });

  // Al oír las versiones de Bea, Ana le manda lo que le falta: sus dos eventos.
  assertEquals(canalAna.sent.length, 2);
  const conEventos = JSON.parse(canalAna.sent[1]);
  assertEquals(conEventos.t, "events");
  assertEquals(conEventos.book, LIBRO);
  assertEquals(conEventos.epoch, 1);
  assertEquals(conEventos.events.length, 2);
  assertEquals(conEventos.events.map((evento: Event) => evento.id), [evento1.id, evento2.id]);

  // Y Bea los mete en su libro: ya tiene lo de Ana.
  assertEquals(motorBea.books[LIBRO].events.length, 2);
  assertEquals(motorBea.books[LIBRO].versions, { [`${ana.personId}/d1`]: 2 });

  // Y si a Bea le llegan después las versiones de Ana, no le manda lo que ya
  // tiene (Ana ya tiene sus dos eventos).
  assertEquals(motorBea.receive(canalAna.sent[0]), []);
  assertEquals(canalBea.sent.length, 1);
});

Deno.test("los eventos van en orden lamport", () => {
  const ana = createPerson();
  const bea = createPerson();

  // Los relojes lógicos van intercalados: el primero de Ana (10), el de Bea
  // (15) y el segundo de Ana (20).
  const ana1 = eventoDe(ana, 1, 10);
  const bea1 = eventoDe(bea, 1, 15);
  const ana2 = eventoDe(ana, 2, 20);

  const canalAna = createMemoryChannel();
  const canalBea = createMemoryChannel();
  connectChannels(canalAna, canalBea);

  const motorAna = createSyncEngine();
  const motorBea = createSyncEngine();

  // Ana abre con su libro: sus tres eventos, desordenados a propósito.
  motorAna.open(canalAna, {
    [LIBRO]: {
      name: LIBRO,
      epoch: 1,
      events: [ana2, bea1, ana1],
      versions: { [`${ana.personId}/d1`]: 2, [`${bea.personId}/d1`]: 1 },
    },
  });

  // Bea abre con el suyo (vacío): dice que no tiene nada.
  motorBea.open(canalBea, {
    [LIBRO]: {
      name: LIBRO,
      epoch: 1,
      events: [],
      versions: {},
    },
  });

  // Ana le manda lo que le falta, pero en el orden `(lamport, author, id)`.
  const conEventos = JSON.parse(canalAna.sent[1]);
  assertEquals(conEventos.t, "events");
  assertEquals(conEventos.events.map((evento: Event) => evento.lamport), [10, 15, 20]);
  assertEquals(conEventos.events.map((evento: Event) => evento.id), [ana1.id, bea1.id, ana2.id]);

  // Y Bea los deja en su libro en ese mismo orden.
  assertEquals(motorBea.books[LIBRO].events.map((evento) => evento.lamport), [10, 15, 20]);

  // Si el mensaje llega desordenado, el libro los deja igual de ordenados.
  const canalSolo = createMemoryChannel();
  const motorSolo = createSyncEngine();
  motorSolo.open(canalSolo, {
    [LIBRO]: {
      name: LIBRO,
      epoch: 1,
      events: [],
      versions: {},
    },
  });

  const desordenado = JSON.stringify({
    t: "events",
    book: LIBRO,
    epoch: 1,
    events: [ana2, bea1, ana1],
  });

  const nuevos = motorSolo.receive(desordenado);
  assertEquals(nuevos.map((evento) => evento.lamport), [10, 15, 20]);
  assertEquals(motorSolo.books[LIBRO].events.map((evento) => evento.lamport), [10, 15, 20]);
});

Deno.test("cada libro viaja en su mensaje", () => {
  const ana = createPerson();
  const otroLibro = "me:m1";

  const canalAna = createMemoryChannel();
  const canalBea = createMemoryChannel();
  connectChannels(canalAna, canalBea);

  const motorAna = createSyncEngine();
  const motorBea = createSyncEngine();

  // Ana tiene dos libros: el de la casa y el suyo.
  motorAna.open(canalAna, {
    [LIBRO]: {
      name: LIBRO,
      epoch: 1,
      events: [eventoDe(ana, 1, 1)],
      versions: { [`${ana.personId}/d1`]: 1 },
    },
    [otroLibro]: {
      name: otroLibro,
      epoch: 3,
      events: [eventoDe(ana, 1, 2, otroLibro)],
      versions: { [`${ana.personId}/d1`]: 1 },
    },
  });

  // Bea no tiene nada de ninguno de los dos.
  motorBea.open(canalBea, {
    [LIBRO]: {
      name: LIBRO,
      epoch: 1,
      events: [],
      versions: {},
    },
    [otroLibro]: {
      name: otroLibro,
      epoch: 3,
      events: [],
      versions: {},
    },
  });

  // Ana le manda lo que le falta: un mensaje por libro, cada uno con su
  // nombre y su época.
  assertEquals(canalAna.sent.length, 3);
  const primero = JSON.parse(canalAna.sent[1]);
  const segundo = JSON.parse(canalAna.sent[2]);
  assertEquals(primero.t, "events");
  assertEquals(segundo.t, "events");
  assertEquals(primero.book, LIBRO);
  assertEquals(segundo.book, otroLibro);
  assertEquals(primero.epoch, 1);
  assertEquals(segundo.epoch, 3);
  assertEquals(primero.events.length, 1);
  assertEquals(segundo.events.length, 1);
  assertEquals(segundo.events[0].book, otroLibro);

  // Y cada uno llega a su libro.
  assertEquals(motorBea.books[LIBRO].events.length, 1);
  assertEquals(motorBea.books[otroLibro].events.length, 1);
});

Deno.test("el resumen manda lo que le falta", () => {
  const ana = createPerson();
  const evento1 = eventoDe(ana, 1, 1);
  const evento2 = eventoDe(ana, 2, 2);

  const canal = createMemoryChannel();
  const motor = createSyncEngine();
  motor.open(canal, {
    [LIBRO]: {
      name: LIBRO,
      epoch: 1,
      events: [evento1, evento2],
      versions: { [`${ana.personId}/d1`]: 2 },
    },
  });

  // El resumen es lo mismo que las versiones (qué tiene cada uno por libro):
  // el otro ya tiene el primer evento de Ana, así que le falta el segundo.
  const resumen = JSON.stringify({
    t: "summary",
    books: { [LIBRO]: { [`${ana.personId}/d1`]: 1 } },
  });

  // El resumen no son eventos nuevos: no devuelve nada.
  assertEquals(motor.receive(resumen), []);

  // Pero el motor le manda lo que le falta: solo el evento que no tiene.
  assertEquals(canal.sent.length, 2);
  const conEventos = JSON.parse(canal.sent[1]);
  assertEquals(conEventos.t, "events");
  assertEquals(conEventos.book, LIBRO);
  assertEquals(conEventos.epoch, 1);
  assertEquals(conEventos.events.length, 1);
  assertEquals(conEventos.events[0].id, evento2.id);
});

Deno.test("lo que llega dos veces cuenta una", () => {
  const ana = createPerson();
  const evento1 = eventoDe(ana, 1, 1);
  const evento2 = eventoDe(ana, 2, 2);

  const canal = createMemoryChannel();
  const motor = createSyncEngine();
  motor.open(canal, {
    [LIBRO]: {
      name: LIBRO,
      epoch: 1,
      events: [],
      versions: {},
    },
  });

  const mensaje = JSON.stringify({
    t: "events",
    book: LIBRO,
    epoch: 1,
    events: [evento1, evento2],
  });

  // La primera vez entran los dos.
  const primeros = motor.receive(mensaje);
  assertEquals(primeros.length, 2);
  assertEquals(primeros.map((evento) => evento.id), [evento1.id, evento2.id]);
  assertEquals(motor.books[LIBRO].events.length, 2);
  assertEquals(motor.books[LIBRO].versions, { [`${ana.personId}/d1`]: 2 });

  // La segunda vez no entra ninguno: ya están.
  assertEquals(motor.receive(mensaje), []);
  assertEquals(motor.books[LIBRO].events.length, 2);
  assertEquals(motor.books[LIBRO].versions, { [`${ana.personId}/d1`]: 2 });
});

Deno.test("la senalizacion pasa por el canal", () => {
  const canalAna = createMemoryChannel();
  const motorBea = createSyncEngine();

  const senal = JSON.stringify({ t: "signal", data: { tipo: "oferta", sdp: "abc" } });
  canalAna.send(senal);

  // Lo que sale por el canal de Ana es el mensaje tal cual.
  assertEquals(canalAna.sent.length, 1);
  assertEquals(canalAna.sent[0], senal);

  // Y el motor de Bea lo recibe: la señalización no son eventos, así que no
  // devuelve nada.
  assertEquals(motorBea.receive(senal), []);
});

Deno.test("un mensaje que no vale se descarta", () => {
  const ana = createPerson();
  const evento = eventoDe(ana, 1, 1);

  const canal = createMemoryChannel();
  const motor = createSyncEngine();
  motor.open(canal, {
    [LIBRO]: {
      name: LIBRO,
      epoch: 1,
      events: [],
      versions: {},
    },
  });

  // Ni es JSON, ni es un objeto, ni es un tipo de los cuatro: nada de eso es
  // un error, es un mensaje que se descarta.
  assertEquals(motor.receive("esto no es json"), []);
  assertEquals(motor.receive("null"), []);
  assertEquals(motor.receive("[1,2,3]"), []);
  assertEquals(motor.receive(JSON.stringify({ t: "otro", books: {} })), []);
  assertEquals(motor.books[LIBRO].events.length, 0);

  // Y un mensaje de eventos de un libro que este motor no tiene, también.
  assertEquals(
    motor.receive(JSON.stringify({ t: "events", book: "otra", epoch: 1, events: [evento] })),
    [],
  );
  assertEquals(motor.books[LIBRO].events.length, 0);
  assertEquals(Object.hasOwn(motor.books, "otra"), false);

  // Lo que sí vale entra: el mensaje de un libro que este motor tiene.
  assertEquals(
    motor.receive(JSON.stringify({ t: "events", book: LIBRO, epoch: 1, events: [evento] })).length,
    1,
  );
  assertEquals(motor.books[LIBRO].events.length, 1);
});

Deno.test("el canal se puede cortar", () => {
  const canalAna = createMemoryChannel();
  const canalBea = createMemoryChannel();
  connectChannels(canalAna, canalBea);

  assertEquals(canalAna.peer, canalBea);
  assertEquals(canalBea.peer, canalAna);

  // Al cortarlo, lo que se manda ya no llega al otro.
  disconnectChannels(canalAna, canalBea);
  assertEquals(canalAna.peer, null);
  assertEquals(canalBea.peer, null);

  const recibidos: string[] = [];
  canalBea.onMessage((mensaje: string) => {
    recibidos.push(mensaje);
  });
  canalAna.send("hola");
  assertEquals(recibidos, []);
  assertEquals(canalAna.sent.length, 1);

  // Y cortarlo otra vez no lanza: no estaban conectados.
  disconnectChannels(canalAna, canalBea);

  // Un canal cerrado no manda nada (y no lanza).
  canalAna.close();
  assertEquals(canalAna.closed, true);
  canalAna.send("adios");
  assertEquals(canalAna.sent.length, 1);
});

Deno.test("las versiones llevan todos los libros", () => {
  const ana = createPerson();
  const evento = eventoDe(ana, 1, 1);
  const otroLibro = "me:m1";

  const canal = createMemoryChannel();
  const motor = createSyncEngine();
  motor.open(canal, {
    [LIBRO]: {
      name: LIBRO,
      epoch: 1,
      events: [evento],
      versions: { [`${ana.personId}/d1`]: 1 },
    },
    [otroLibro]: {
      name: otroLibro,
      epoch: 3,
      events: [],
      versions: { [`${ana.personId}/d1`]: 5 },
    },
  });

  // Un solo mensaje, y con los dos libros: el motor dice lo que tiene de
  // todos, no solo del primero.
  assertEquals(canal.sent.length, 1);
  const mensaje = JSON.parse(canal.sent[0]);
  assertEquals(mensaje.t, "versions");
  assertEquals(mensaje.books, {
    [LIBRO]: { [`${ana.personId}/d1`]: 1 },
    [otroLibro]: { [`${ana.personId}/d1`]: 5 },
  });
});

Deno.test("el manejador nuevo sustituye al viejo", () => {
  const canalAna = createMemoryChannel();
  const canalBea = createMemoryChannel();
  connectChannels(canalAna, canalBea);

  const viejos: string[] = [];
  const nuevos: string[] = [];

  canalBea.onMessage((mensaje: string) => {
    viejos.push(mensaje);
  });
  canalBea.onMessage((mensaje: string) => {
    nuevos.push(mensaje);
  });

  canalAna.send("hola");

  // Solo el manejador nuevo recibe el mensaje: el viejo fue sustituido (en el
  // canal solo hay un manejador: el del motor).
  assertEquals(viejos, []);
  assertEquals(nuevos, ["hola"]);
});

Deno.test("conectar dos veces deja el mismo par", () => {
  const canalAna = createMemoryChannel();
  const canalBea = createMemoryChannel();

  connectChannels(canalAna, canalBea);
  connectChannels(canalAna, canalBea);

  // El par sigue siendo el mismo.
  assertEquals(canalAna.peer, canalBea);
  assertEquals(canalBea.peer, canalAna);

  // Y los mensajes siguen llegando en los dos sentidos.
  const enBea: string[] = [];
  const enAna: string[] = [];
  canalBea.onMessage((mensaje: string) => {
    enBea.push(mensaje);
  });
  canalAna.onMessage((mensaje: string) => {
    enAna.push(mensaje);
  });
  canalAna.send("de ana");
  canalBea.send("de bea");
  assertEquals(enBea, ["de ana"]);
  assertEquals(enAna, ["de bea"]);

  // Cortar dos veces no lanza: la segunda no tenía nada que cortar.
  disconnectChannels(canalAna, canalBea);
  disconnectChannels(canalAna, canalBea);
  assertEquals(canalAna.peer, null);
  assertEquals(canalBea.peer, null);

  // Y a partir de ahí ya no llega nada.
  canalAna.send("otra vez");
  assertEquals(enBea, ["de ana"]);
});

Deno.test("cerrar el motor cierra el canal", () => {
  const ana = createPerson();
  const evento = eventoDe(ana, 1, 1);

  const canal = createMemoryChannel();
  const motor = createSyncEngine();
  motor.open(canal, {
    [LIBRO]: {
      name: LIBRO,
      epoch: 1,
      events: [evento],
      versions: { [`${ana.personId}/d1`]: 1 },
    },
  });

  assertEquals(canal.sent.length, 1);

  motor.close();

  // El canal queda cerrado.
  assertEquals(canal.closed, true);

  // Y a partir de ahí el motor no manda nada por él (ni aunque le pidan lo
  // que le falta).
  assertEquals(motor.receive(JSON.stringify({ t: "versions", books: { [LIBRO]: {} } })), []);
  assertEquals(canal.sent.length, 1);
});

/** Un evento firmado de una persona, con el `seq` y el `lamport` que le toca. */
function eventoDe(persona: Person, seq: number, lamport: number, book = LIBRO): Event {
  return signEvent(
    {
      v: 1,
      id: crypto.randomUUID(),
      book,
      device: "d1",
      author: persona.personId,
      seq,
      lamport,
      at: 1_700_000_000_000 + seq,
      kind: "expense_created",
      data: { importe: 100 },
    },
    persona.signingKey,
  );
}

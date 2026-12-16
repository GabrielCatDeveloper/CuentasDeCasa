// Los libros de ejemplo congelados (C1.8): el test que los pliega y los compara.
//
// Qué comprueba: cada libro de cada carpeta de `core/tests/congelados/` se pliega
// con el cliente de verdad y se compara, campo por campo, con el estado que dice
// su `*.esperado.json`. Si una versión nueva da otro estado, **el test falla**: se
// ha roto algo publicado.
//
// Y lo otro: un libro con un suceso de un `kind` inventado (`"zz_future"`) y con un
// campo inventado en cada suceso (`"_futuro": 1`) da **el mismo estado**, y solo
// cuenta **un** suceso de una versión más nueva.
//
// Estos tests son **sin servidor** y **sin red**: solo el libro en memoria.
import { assert, assertEquals } from "@std/assert";
import { type Event, history, signEvent } from "../mod.ts";
import {
  clavesDeFirma,
  type Persona,
  PERSONAS,
  type Plegado,
  pliegaElLibro,
  type TipoDeLibro,
} from "./congelar.ts";

/** La carpeta de los libros congelados (la de este mismo fichero). */
const CARPETA = new URL("./congelados/", import.meta.url);

/** El `kind` inventado: un suceso que esta versión no conoce. */
const KIND_INVENTADO = "zz_future";

/** El id del suceso inventado (siempre el mismo). */
const ID_INVENTADO = "ffffffff-ffff-4fff-8fff-ffffffffffff";

/** Un libro congelado: su nombre, sus sucesos y el estado que tiene que dar. */
interface Libro {
  /** El tipo de libro: de casa, propio o de pareja. */
  tipo: TipoDeLibro;
  /** El nombre del libro. */
  nombre: string;
  /** Los sucesos del libro. */
  eventos: Event[];
  /** El estado que el libro tiene que dar. */
  esperado: unknown;
}

/** Las versiones publicadas: las carpetas de `core/tests/congelados/`. */
function versiones(): string[] {
  const carpetas: string[] = [];
  for (const entrada of Deno.readDirSync(CARPETA)) {
    if (!entrada.isDirectory) continue;
    carpetas.push(entrada.name);
  }
  carpetas.sort();
  return carpetas;
}

/** Los tres libros de una versión, con el estado que tienen que dar. */
function librosDe(version: string): Libro[] {
  const salida: Libro[] = [];
  for (const tipo of ["casa", "me", "pair"] as const) {
    const libro = JSON.parse(
      Deno.readTextFileSync(new URL(`${version}/${tipo}.json`, CARPETA)),
    ) as { book: string; events: Event[] };
    const esperado = JSON.parse(
      Deno.readTextFileSync(new URL(`${version}/${tipo}.esperado.json`, CARPETA)),
    );
    salida.push({
      tipo,
      nombre: libro.book,
      eventos: libro.events,
      esperado,
    });
  }
  return salida;
}

/** El libro de la casa de una versión (el que hace falta para el de pareja). */
function libroDeLaCasa(libros: Libro[]): Libro {
  const casa = libros.find((libro) => libro.tipo === "casa");
  if (casa === undefined) throw new Error("no está el libro de la casa");
  return casa;
}

/**
 * La persona del dispositivo: la dueña del libro propio.
 *
 * Sus claves están en el script que congeló los libros (y se quedan ahí: los
 * libros ya congelados las necesitan para volver a firmar sus sucesos).
 */
function personaDelDispositivo(libros: Libro[]): Persona {
  const propio = libros.find((libro) => libro.tipo === "me");
  if (propio === undefined) throw new Error("no está el libro propio");
  const personId = propio.nombre.slice("me:".length);
  const persona = PERSONAS[personId];
  if (persona === undefined) throw new Error(`no hay claves de ${personId}`);
  return persona;
}

/** Plega un libro congelado (con el cliente de verdad). */
async function pliega(
  libro: Libro,
  casa: Libro,
  persona: Persona,
): Promise<Plegado> {
  return await pliegaElLibro(
    libro.tipo,
    libro.nombre,
    libro.eventos,
    persona,
    libro.tipo === "pair" ? { libro: casa.nombre, eventos: casa.eventos } : undefined,
  );
}

/**
 * El libro con un suceso de un `kind` inventado y con un campo inventado en cada
 * suceso.
 *
 * Los sucesos se vuelven a firmar (con la **última** clave que el libro conoce de
 * cada autor): si no, la firma no valdría y el suceso no entraría en el libro, y
 * el libro plegado no sería el mismo.
 */
function conLoDeUnaVersionMasNueva(eventos: Event[], persona: Persona): Event[] {
  const claves = clavesDeFirma(eventos);
  const salida: Event[] = eventos.map((evento) => {
    const autor = claves[evento.author];
    if (autor === undefined) throw new Error(`no hay claves de ${evento.author}`);
    return signEvent({
      v: evento.v,
      id: evento.id,
      book: evento.book,
      author: evento.author,
      device: evento.device,
      seq: evento.seq,
      lamport: evento.lamport,
      at: evento.at,
      kind: evento.kind,
      data: { ...evento.data, _futuro: 1 },
    }, autor.signingKey);
  });
  // Y un suceso más: de un `kind` que esta versión no conoce. Lleva el `seq` y el
  // `lamport` siguientes, para que entre en el libro (como entraría de verdad).
  const mia = claves[persona.personId] ?? persona;
  salida.push(signEvent({
    v: 1,
    id: ID_INVENTADO,
    book: eventos[0].book,
    author: persona.personId,
    device: persona.deviceId,
    seq: seqDe(eventos, persona.personId) + 1,
    lamport: lamportMayor(eventos) + 1,
    at: eventos[0].at,
    kind: KIND_INVENTADO,
    data: {},
  }, mia.signingKey));
  return salida;
}

/** El último `seq` de un autor en un libro (0 si no escribió en él). */
function seqDe(eventos: Event[], author: string): number {
  let mayor = 0;
  for (const evento of eventos) {
    if (evento.author !== author) continue;
    if (evento.seq > mayor) mayor = evento.seq;
  }
  return mayor;
}

/** El reloj lógico más alto de un libro. */
function lamportMayor(eventos: Event[]): number {
  let mayor = 0;
  for (const evento of eventos) {
    if (evento.lamport > mayor) mayor = evento.lamport;
  }
  return mayor;
}

/** Los ids de los sucesos de un libro, en orden (para poder compararlos). */
function idsDe(eventos: Event[]): string[] {
  return eventos.map((evento) => evento.id).sort();
}

Deno.test("los libros congelados se pliegan igual", async () => {
  for (const version of versiones()) {
    const libros = librosDe(version);
    const persona = personaDelDispositivo(libros);
    const casa = libroDeLaCasa(libros);
    for (const libro of libros) {
      const plegado = await pliega(libro, casa, persona);
      // El estado, campo por campo: si una versión nueva da otro estado, el
      // test falla (y dice en qué campo).
      assertEquals(
        plegado.estado,
        libro.esperado,
        `el estado de ${libro.nombre} (${version})`,
      );
    }
  }
});

Deno.test("un evento de una version mas nueva no cambia el estado", async () => {
  for (const version of versiones()) {
    const libros = librosDe(version);
    const persona = personaDelDispositivo(libros);
    const casa = libroDeLaCasa(libros);
    for (const libro of libros) {
      const modificado: Libro = {
        ...libro,
        eventos: conLoDeUnaVersionMasNueva(libro.eventos, persona),
      };
      const plegado = await pliega(modificado, casa, persona);
      // El libro modificado tiene que tener **los mismos sucesos** que el
      // original (más el inventado): si alguno se cae (porque su firma no
      // valía), el test falla aquí y no en el estado (que a veces no cambia).
      assertEquals(
        idsDe(plegado.libro.known()).filter((id) => id !== ID_INVENTADO),
        idsDe(libro.eventos),
        `los sucesos que entraron en el libro de ${libro.nombre} (${version})`,
      );
      // El estado es exactamente el mismo: el suceso nuevo no cuenta y el campo
      // de más se ignora.
      assertEquals(
        plegado.estado,
        libro.esperado,
        `el estado de ${libro.nombre} (${version}) con un suceso nuevo`,
      );
      // Y solo cuenta un suceso de una versión más nueva (el inventado): los
      // campos de más no cuentan.
      assertEquals(
        plegado.newerEvents,
        1,
        `los sucesos de una versión más nueva de ${libro.nombre} (${version})`,
      );
      // El suceso inventado no sale en «tus cambios que no han contado».
      assert(
        !plegado.sinContar.some((cambio) => cambio.eventId === ID_INVENTADO),
        `el suceso inventado sale en los cambios que no han contado de ${libro.nombre}`,
      );
      // Y en el historial de la casa tampoco.
      if (libro.tipo === "casa") {
        const pagina = history(libro.nombre.slice("house:".length), {
          book: plegado.libro,
        });
        assert(
          !pagina.events.some((suceso) => suceso.id === ID_INVENTADO),
          "el suceso inventado sale en el historial de la casa",
        );
      }
    }
  }
});

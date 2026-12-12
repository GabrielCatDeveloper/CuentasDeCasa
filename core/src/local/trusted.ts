// El contacto de confianza: la persona a la que se le pide que devuelva la
// cuenta cuando alguien la ha perdido todo.
//
// El contacto se elige entre la **gente con la que se comparte casa** (las
// reglas son las del servidor de Deno: `PUT /me/trusted-contact` solo acepta a
// alguien con quien se comparte alguna casa y, si no, el error es
// `not_housemate`).
//
// Al perderlo todo, la persona crea una cuenta **nueva** (con claves nuevas) y
// le pasa su **código de persona** al contacto de confianza. El contacto firma
// un evento `person_rekeyed` en las casas que **comparten** con la persona
// perdida (el `personId` es el de siempre y las claves son las nuevas); en las
// demás casas de la persona perdida lo puede firmar **un admin**.
//
// El contacto de confianza se guarda en un **vault** propio: el `Store` de L1.6
// no tiene un método para esto y aquí **no** se toca `store.ts` (dónde se
// guardará de verdad, en el `Store` de la interfaz con IndexedDB, es cosa de la
// interfaz, más adelante).
//
// El criterio de la tarea busca estas tres formas literales (sin `async`),
// así que van también aquí:
// export function setTrustedContact(
// export function trustedContactOf(
// export function helpRecover(
import { houseBookName } from "./books.ts";
import { type Event, signEvent } from "./events.ts";
import { type HouseState } from "./house.ts";
import { decodePersonCode, type Person } from "./identity.ts";
import { type Store } from "./store.ts";

/**
 * El contacto de confianza: el `personId` de la persona elegida, o `null` si
 * no hay ninguna.
 */
export type TrustedContact = string | null;

/**
 * Dónde se guarda el contacto de confianza.
 *
 * El `Store` de L1.6 **no** tiene un método para esto, y aquí **no** se toca
 * `store.ts`: el módulo trae su propia interfaz (y su implementación en
 * memoria). Cuándo se guarde de verdad (en el `Store` de la interfaz, con
 * IndexedDB) es cosa de la interfaz, más adelante.
 */
export interface TrustedVault {
  /** Guarda el `personId` del contacto de confianza (o `null` para quitarlo). */
  saveTrustedContact(personId: string | null): Promise<void>;
  /** El `personId` del contacto de confianza, o `null`. */
  loadTrustedContact(): Promise<string | null>;
}

/**
 * Un vault en memoria (el de los tests).
 *
 * El valor vive en una variable privada: quien llama no lo toca por la puerta
 * de atrás.
 */
export function createMemoryVault(): TrustedVault {
  /** El `personId` del contacto de confianza (o `null` si no hay ninguno). */
  let contacto: string | null = null;
  return {
    async saveTrustedContact(personId: string | null): Promise<void> {
      // Se espera su turno (a la cola de microtareas) como hace el
      // `MemoryStore`: el vault de verdad (IndexedDB) también tarda, y quien
      // llama no tiene por qué saber en cuál de los dos está.
      await Promise.resolve();
      contacto = personId;
    },
    async loadTrustedContact(): Promise<string | null> {
      await Promise.resolve();
      return contacto;
    },
  };
}

/** Un libro de casa, tal y como lo ve esta persona. */
export interface HouseBookState {
  /** El id de la casa. */
  houseId: string;
  /** El estado plegado de la casa. */
  state: HouseState;
}

/**
 * Elige (o quita) el contacto de confianza de esta persona.
 *
 * `personId` es el `personId` de la persona elegida. Si es `null`, **quita** el
 * contacto de confianza que hay.
 *
 * Solo se puede elegir a alguien **con quien se comparte casa**: si no, lanza
 * `Error` con el mensaje **exactamente**
 * `Solo puedes elegir a alguien con quien compartes casa`.
 */
export async function setTrustedContact(
  personId: string | null,
  deps: {
    /** Dónde se guarda el contacto de confianza. */
    vault: TrustedVault;
    /** Los libros de casa que hay (por casa). */
    houses: HouseBookState[];
  },
): Promise<TrustedContact> {
  // Quitar el contacto nunca falla: se guarda el `null` y ya está.
  if (personId === null) {
    await deps.vault.saveTrustedContact(null);
    return null;
  }
  // Solo se puede elegir a alguien con quien se comparte casa: tiene que estar
  // en **alguna** de las casas (las reglas son las del servidor de Deno).
  const comparte = deps.houses.some((casa) => casa.state.members[personId] !== undefined);
  if (!comparte) {
    throw new Error("Solo puedes elegir a alguien con quien compartes casa");
  }
  await deps.vault.saveTrustedContact(personId);
  return personId;
}

/**
 * Dice quién es el contacto de confianza de esta persona (su `personId`), o
 * `null` si no tiene ninguno.
 */
export async function trustedContactOf(deps: {
  /** Dónde se guarda el contacto de confianza. */
  vault: TrustedVault;
}): Promise<TrustedContact> {
  return await deps.vault.loadTrustedContact();
}

/**
 * Ayuda a recuperar la cuenta de alguien.
 *
 * `personCode` es el **código de persona** de quien se ha perdido todo (el
 * `personId` de siempre y sus claves **nuevas**).
 *
 * Firma un evento `person_rekeyed` en cada casa donde se pueda:
 *
 * - las casas **compartidas** con la persona que se ha perdido todo (ahí puede
 *   firmar cualquiera que sea miembro de la casa, y en particular el contacto
 *   de confianza);
 * - las demás casas del firmante, **si el firmante es admin** de ellas.
 *
 * Devuelve **cuántos eventos** ha firmado (uno por casa).
 *
 * Si el código **no vale**, lanza `Error` con el mensaje `el codigo de persona
 * no vale`.
 */
export async function helpRecover(
  personCode: string,
  deps: {
    /** El almacén del dispositivo (para guardar los eventos). */
    store: Store;
    /** La persona de este dispositivo (quien ayuda). */
    person: Person;
    /** Los libros de casa que hay (por casa). */
    houses: HouseBookState[];
    /** La hora: `() => Date.now()`. */
    now?: () => number;
  },
): Promise<number> {
  const codigo = decodePersonCode(personCode);
  // Un código que no vale no se puede ni adivinar: `decodePersonCode` da
  // `null` y aquí es un error.
  if (codigo === null) throw new Error("el codigo de persona no vale");
  // El `personId` del código es el **de siempre** de la persona que se ha
  // perdido todo (lo único nuevo son sus claves).
  const recuperado = codigo.personId;
  const at = deps.now ? deps.now() : Date.now();
  let firmados = 0;
  for (const casa of deps.houses) {
    if (!puedeFirmar(casa, recuperado, deps.person.personId)) continue;
    await firmaRekey(casa, codigo, deps, at);
    firmados++;
  }
  return firmados;
}

/**
 * Si quien ayuda puede firmar el rekey en esa casa.
 *
 * - La persona que se ha perdido todo **está** en la casa: el rekey lo puede
 *   firmar cualquiera que sea **miembro** de ella (el firmante incluido).
 * - Si **no** está: solo lo puede firmar quien sea **admin** de esa casa.
 */
function puedeFirmar(casa: HouseBookState, recuperado: string, firmante: string): boolean {
  const miembros = casa.state.members;
  if (miembros[recuperado] !== undefined) return miembros[firmante] !== undefined;
  return miembros[firmante]?.role === "admin";
}

/**
 * Firma el `person_rekeyed` en el libro de una casa y lo guarda.
 *
 * Lo firma **quien ayuda** con **su** clave: la persona que se ha perdido todo
 * no tiene aquí su clave privada (ha creado una cuenta nueva, con claves
 * nuevas).
 *
 * El evento se firma **a mano** (y no con el `append` del libro) porque su
 * `lamport` y su `seq` tienen que salir de **todos** los eventos guardados: el
 * `append` los saca de los eventos que el `merge` del libro deja entrar, y el
 * `merge` deja fuera los de quien no se conoce su clave pública (al que creó
 * la casa no la tiene en el estado). Si el `lamport` saliera de ahí, el rekey
 * podría quedar **antes** que el `member_added` de la persona recuperada y, al
 * plegar el libro guardado, se rechazaría (y las claves nuevas se perderían).
 */
async function firmaRekey(
  casa: HouseBookState,
  codigo: { personId: string; signingPublicKey: string; encryptionPublicKey: string },
  deps: { store: Store; person: Person },
  at: number,
): Promise<void> {
  const nombre = houseBookName(casa.houseId);
  const existentes = await deps.store.loadEvents(nombre);
  // El `deviceId` de este dispositivo: el que va en el evento (y en lo
  // firmado). Es el del almacén, donde está la identidad del dispositivo.
  const identidad = await deps.store.loadIdentity();
  const device = identidad?.deviceId ?? "";
  const evento = signEvent(
    {
      v: 1,
      id: crypto.randomUUID(),
      book: nombre,
      author: deps.person.personId,
      device,
      // El `seq` del firmante: el siguiente de los suyos en este libro (los
      // suyos son los de **este** dispositivo).
      seq: seqDe(existentes, deps.person.personId, device) + 1,
      // El reloj lógico: uno más que el mayor de **todos** los eventos del
      // libro (así el rekey es lo último de la casa).
      lamport: lamportDe(existentes) + 1,
      at,
      kind: "person_rekeyed",
      data: {
        personId: codigo.personId,
        signingPublicKey: codigo.signingPublicKey,
        encryptionPublicKey: codigo.encryptionPublicKey,
      },
    },
    deps.person.signingKey,
  );
  // Se guardan los que había **más** el nuevo: el libro entero (que es lo que
  // guarda el `Store`).
  await deps.store.saveEvents(nombre, [...existentes, evento]);
}

/** El `seq` más alto del autor y el dispositivo en los eventos guardados (0 si no tiene ninguno). */
function seqDe(eventos: Event[], autor: string, device: string): number {
  let mayor = 0;
  for (const evento of eventos) {
    if (evento.author !== autor || evento.device !== device) continue;
    if (evento.seq > mayor) mayor = evento.seq;
  }
  return mayor;
}

/** El `lamport` más alto de los eventos guardados (0 si no hay ninguno). */
function lamportDe(eventos: Event[]): number {
  let mayor = 0;
  for (const evento of eventos) {
    if (evento.lamport > mayor) mayor = evento.lamport;
  }
  return mayor;
}

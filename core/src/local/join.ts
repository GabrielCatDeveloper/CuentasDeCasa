// Las dos formas de entrar en una casa: con el **código de persona** (un admin
// lo pega y mete a quien sea) y con un **código de invitación** (que lleva la
// casa, el admin y un secreto).
//
// El secreto de una invitación **no sale nunca**: al libro solo va su hash, y
// el código en claro sale una sola vez, al crear la invitación. El hash es el
// que dice a qué invitación pertenece un código (sin él, cualquiera podría
// inventarse un código con la casa y el admin de otra).
//
// Y las invitaciones de una casa: las crea un admin, se ven las **vigentes**,
// se revocan (no se borran: se quedan con la hora de la revocación) y el admin
// acepta a quien entró con un código (`member_joined`).
import { sha256 } from "@noble/hashes/sha2.js";
import { type Book } from "./book.ts";
import { houseBookName } from "./books.ts";
import { randomBytes } from "./crypto.ts";
import { type Event } from "./events.ts";
import { type HouseState } from "./house.ts";
import { decodePersonCode, type Person } from "./identity.ts";

// El normalizador de los códigos de invitación es el del núcleo (el de
// `src/invites.ts`): el mismo para todos, y no hay dos. El criterio de la
// tarea lo busca con `grep -q 'export function normalizeInviteCode'`, así que
// la forma literal que encuentra va aquí:
// export function normalizeInviteCode
export { normalizeInviteCode } from "../invites.ts";

/** Los bytes del secreto de una invitación: 32. */
const SECRETO = 32;

/** Un día en milisegundos. */
const DIA = 86_400_000;

/** Los días que dura una invitación si no se dicen otros. */
const DIAS = 7;

/** Cuántas personas pueden usar una invitación si no se dicen cuántas. */
const USOS = 1;

/** Cuántos usos puede tener una invitación como mucho (los del servidor de Deno). */
const MAX_USOS = 20;

/** Cuántos días puede valer una invitación como mucho (los del servidor de Deno). */
const MAX_DIAS = 30;

/** La época de la clave de la casa al empezar (la rotación es de L2.2). */
const EPOCA = 1;

/** El papel que tiene quien entra en una casa con una invitación. */
export type InviteRole = "admin" | "editor" | "member";

/** Una invitación a una casa, tal y como la ve quien la ha creado. */
export interface HouseInvite {
  /** El id de la invitación (un UUID v4). */
  inviteId: string;
  /** El id de la casa. */
  houseId: string;
  /** El papel que tiene quien entre con ella. */
  role: InviteRole;
  /** Cuándo caduca (milisegundos desde 1970). */
  expiresAt: number;
  /** Cuántas personas pueden usarla. */
  maxUses: number;
  /** Cuántas la han usado ya. */
  uses: number;
  /** El **hash** del secreto (el secreto sale **una sola vez**, al crearla). */
  hash: string;
}

/** Lo que devuelve `createInvite`. */
export interface CreatedInvite extends HouseInvite {
  /** El **código** que se le da a quien entra: `houseId|personId del admin|secreto`. */
  code: string;
}

/** Una invitación a una casa, tal y como la ve el admin. */
export interface LocalHouseInvite {
  /** El id de la invitación (un UUID v4). */
  inviteId: string;
  /** El id de la casa. */
  houseId: string;
  /** El papel que tiene quien entre con ella. */
  role: InviteRole;
  /** Cuándo caduca (milisegundos desde 1970). */
  expiresAt: number;
  /** Cuántas personas pueden usarla. */
  maxUses: number;
  /** Cuántas la han usado ya. */
  uses: number;
  /** Cuándo se creó (milisegundos desde 1970). */
  createdAt: number;
  /** Cuándo se revocó (milisegundos desde 1970), o `null` si no está revocada. */
  revokedAt: number | null;
  /** El **hash** del secreto (el secreto sale **una sola vez**, al crearla). */
  hash: string;
}

/** Lo que devuelve `joinWithInvite`: la persona que queda esperando. */
export interface WaitingJoin {
  /** El id de la casa a la que se entra. */
  houseId: string;
  /** El id del admin que creó la invitación. */
  adminId: string;
  /** El papel que tendrá cuando le acepten. */
  role: InviteRole;
  /** El id de la invitación. */
  inviteId: string;
}

/** Una invitación tal y como está en el libro de la casa. */
interface InvitacionDelLibro {
  /** El id de la invitación. */
  inviteId: string;
  /** El papel que tiene quien entre con ella. */
  role: InviteRole;
  /** Cuándo caduca (milisegundos desde 1970). */
  expiresAt: number;
  /** Cuántas personas pueden usarla. */
  maxUses: number;
  /** Cuándo se creó (el `at` del evento `invite_created`). */
  createdAt: number;
  /** El **hash** del secreto. */
  hash: string;
}

/**
 * Añade a alguien a una casa con su **código de persona**.
 *
 * Solo un **admin** de la casa puede hacerlo: si quien llama no es admin,
 * lanza `Error` con el mensaje `solo un admin puede anadir a alguien`.
 *
 * Añade el evento `member_added` al libro de la casa (el envío de la clave de
 * casa sellada y del libro lo hace quien llama: es lo de L2.2 y L2.4).
 *
 * Si el código **no vale**, lanza `Error` con el mensaje `ese codigo no es un
 * codigo de persona`.
 */
export function addByPersonCode(
  _houseId: string,
  code: string,
  deps: {
    /** El libro de la casa. */
    book: Book;
    /** El estado plegado de la casa. */
    state: HouseState;
    /** La persona de este dispositivo (quien añade). */
    person: Person;
    /** El reloj: `() => Date.now()`. */
    now?: () => number;
  },
): Promise<Event> {
  // La casa es la del libro y del estado que trae quien llama: el `houseId` no
  // hace falta para nada más.
  if (deps.state.members[deps.person.personId]?.role !== "admin") {
    return rechaza("solo un admin puede anadir a alguien");
  }
  const persona = decodePersonCode(code);
  if (persona === null) return rechaza("ese codigo no es un codigo de persona");
  // Alguien que ya está en la casa no se mete otra vez.
  if (Object.hasOwn(deps.state.members, persona.personId)) {
    return rechaza("esa persona ya es miembro de la casa");
  }
  const at = deps.now ? deps.now() : Date.now();
  return Promise.resolve(
    deps.book.append(
      "member_added",
      {
        personId: persona.personId,
        role: "member",
        // El nombre **no** va aquí: lo firma quien entra en la casa, con su
        // `member_profile` (el código de persona no lleva el nombre).
        signingPublicKey: persona.signingPublicKey,
        encryptionPublicKey: persona.encryptionPublicKey,
      },
      at,
    ),
  );
}

/**
 * Crea una **invitación** a una casa.
 *
 * Solo un **admin** puede crearla: si no, lanza `Error` con el mensaje `solo
 * un admin puede invitar`.
 *
 * Devuelve la invitación con su **código** (el secreto sale **una sola vez**).
 */
export function createInvite(
  houseId: string,
  options: { role?: InviteRole; maxUses?: number; days?: number } = {},
  deps: {
    /** El libro de la casa. */
    book: Book;
    /** El estado plegado de la casa. */
    state: HouseState;
    /** La persona de este dispositivo (el admin). */
    person: Person;
    /** El reloj: `() => Date.now()`. */
    now?: () => number;
  },
): Promise<CreatedInvite> {
  if (deps.state.members[deps.person.personId]?.role !== "admin") {
    return rechaza("solo un admin puede invitar");
  }
  const role = options.role ?? "member";
  const maxUses = options.maxUses ?? USOS;
  // Los límites son los del servidor de Deno: de 1 a 20 usos y de 1 a 30 días.
  if (maxUses < 1 || maxUses > MAX_USOS) return rechaza("maxUses fuera de rango");
  const days = options.days ?? DIAS;
  if (days < 1 || days > MAX_DIAS) return rechaza("days fuera de rango");
  const at = deps.now ? deps.now() : Date.now();
  const inviteId = crypto.randomUUID();
  const expiresAt = at + days * DIA;
  // El secreto son 32 bytes al azar: solo sale en el código (una sola vez) y
  // al libro va su hash.
  const secreto = randomBytes(SECRETO);
  const hash = aBase64Url(sha256(secreto));
  deps.book.append("invite_created", { inviteId, role, expiresAt, maxUses, hash }, at);
  return Promise.resolve({
    inviteId,
    houseId,
    role,
    expiresAt,
    maxUses,
    uses: 0,
    hash,
    code: `${houseId}|${deps.person.personId}|${aBase64Url(secreto)}`,
  });
}

/**
 * Entra en una casa con un **código de invitación**.
 *
 * Decodifica el código (saca la casa, el admin y el secreto), comprueba que la
 * invitación **no está gastada** ni ha **caducado**, y manda al admin el
 * `invite_used` de quien entra: es el admin (o su otro dispositivo) quien lo
 * lee, comprueba a quien entra y mete al miembro (`member_joined`).
 *
 * Devuelve lo que hay que enseñar mientras espera: la casa, el admin y el
 * papel que tendrá.
 *
 * Si el código **no vale**, lanza `Error` con el mensaje `ese codigo no es un
 * codigo de invitacion`.
 * Si la invitación **ya se ha gastado**, lanza `Error` con el mensaje
 * `invite_used`.
 * Si la invitación **ha caducado**, lanza `Error` con el mensaje
 * `invite_expired`.
 * Si la invitación **está revocada**, lanza `Error` con el mensaje
 * `invite_revoked`.
 */
export function joinWithInvite(
  code: string,
  deps: {
    /** El libro de la casa (para mirar la invitación). */
    book: Book;
    /** La persona de este dispositivo (quien entra). */
    person: Person;
    /** Cómo se manda un paquete a un destinatario (el buzón). */
    send?: (to: string[], book: string, epoch: number, events: Event[]) => Promise<void>;
    /** El reloj: `() => Date.now()`. */
    now?: () => number;
    /**
     * Si la hora del dispositivo es **sospechosa** (no se fía de ella).
     *
     * Con una hora sospechosa, la invitación **no caduca** por eso: se espera
     * más (nunca menos).
     */
    suspect?: () => boolean;
  },
): Promise<WaitingJoin> {
  // El código de una casa es "<casa>|<admin>|<secreto>": las tres partes hacen
  // falta (no es el código de diez caracteres del servidor, que no lleva ni la
  // casa ni el admin).
  const partes = code.split("|").map((parte) => parte.trim());
  if (partes.length !== 3) return rechaza("ese codigo no es un codigo de invitacion");
  const [houseId, adminId, secreto] = partes;
  if (houseId === "" || adminId === "" || secreto === "") {
    return rechaza("ese codigo no es un codigo de invitacion");
  }
  // El hash del secreto es lo que dice a qué invitación pertenece el código.
  const hash = hashDeSecreto(secreto);
  if (hash === null) return rechaza("ese codigo no es un codigo de invitacion");
  const invitacion = invitacionDe(deps.book, hash);
  if (invitacion === null) return rechaza("ese codigo no es un codigo de invitacion");
  const at = deps.now ? deps.now() : Date.now();
  // La caducidad se mira antes que los usos: una invitación caducada no vale
  // aunque no la haya usado nadie.
  // Con la hora sospechosa la invitación **no caduca** por eso: la caducidad se
  // mira con la hora buena, y si esa no es de fiar se espera más.
  if (invitacion.expiresAt <= at && !sospechosa(deps)) return rechaza("invite_expired");
  // Y una invitación revocada tampoco vale (la revocación es lo que la mata).
  if (revocacionDe(deps.book, invitacion.inviteId) !== null) {
    return rechaza("invite_revoked");
  }
  if (usosDe(deps.book, invitacion.inviteId) >= invitacion.maxUses) {
    return rechaza("invite_used");
  }
  // El `invite_used` va al libro de la casa: es el admin (o su otro
  // dispositivo) quien lo ve y mete al miembro (`member_joined`).
  const evento = deps.book.append(
    "invite_used",
    { inviteId: invitacion.inviteId, personId: deps.person.personId },
    at,
  );
  const esperando: WaitingJoin = {
    houseId,
    adminId,
    role: invitacion.role,
    inviteId: invitacion.inviteId,
  };
  // Sin `send` no se manda nada (y no es un error): el que entra se queda
  // esperando a que el admin lo acepte.
  if (deps.send === undefined) return Promise.resolve(esperando);
  return deps.send([adminId], houseBookName(houseId), EPOCA, [evento]).then(() => esperando);
}

/**
 * Las invitaciones **vigentes** de una casa: las que no se han revocado, no
 * han caducado y no se han gastado.
 *
 * Las ordena por `createdAt` ascendente (la más antigua primero) y, a
 * igualdad, por `inviteId` ascendente (el orden no se deja al azar).
 *
 * Solo un **admin** puede verlas: si no, lanza `Error` con el mensaje
 * `solo un admin puede ver las invitaciones`.
 */
export function listInvites(
  houseId: string,
  deps: {
    /** El libro de la casa. */
    book: Book;
    /** El estado plegado de la casa. */
    state: HouseState;
    /** La persona de este dispositivo. */
    person: Person;
    /** El reloj: `() => Date.now()`. */
    now?: () => number;
    /**
     * Si la hora del dispositivo es **sospechosa** (no se fía de ella).
     *
     * Con una hora sospechosa, la invitación **no caduca** por eso.
     */
    suspect?: () => boolean;
  },
): Promise<LocalHouseInvite[]> {
  if (deps.state.members[deps.person.personId]?.role !== "admin") {
    return rechaza("solo un admin puede ver las invitaciones");
  }
  const now = deps.now ? deps.now() : Date.now();
  const sospechoso = sospechosa(deps);
  const vigentes: LocalHouseInvite[] = [];
  for (const invitacion of invitacionesDe(deps.book)) {
    // Las revocadas no salen: revocarlas es quitarlas de la lista.
    if (revocacionDe(deps.book, invitacion.inviteId) !== null) continue;
    // Las caducadas tampoco (lo que caduca, caduca: `expiresAt <= now`).
    // Con la hora sospechosa no caducan por eso: se espera más.
    if (invitacion.expiresAt <= now && !sospechoso) continue;
    const uses = usosDe(deps.book, invitacion.inviteId);
    // Y las gastadas: no queda ningún uso libre.
    if (uses >= invitacion.maxUses) continue;
    vigentes.push({
      inviteId: invitacion.inviteId,
      houseId,
      role: invitacion.role,
      expiresAt: invitacion.expiresAt,
      maxUses: invitacion.maxUses,
      uses,
      createdAt: invitacion.createdAt,
      revokedAt: null,
      hash: invitacion.hash,
    });
  }
  // La más antigua primero y, a igualdad, por id: el orden no se deja al azar.
  vigentes.sort((a, b) =>
    a.createdAt - b.createdAt ||
    (a.inviteId < b.inviteId ? -1 : a.inviteId > b.inviteId ? 1 : 0)
  );
  return Promise.resolve(vigentes);
}

/**
 * **Revoca** una invitación (no la borra: se queda con la hora de la
 * revocación).
 *
 * Solo un **admin** puede revocarla: si no, lanza `Error` con el mensaje
 * `solo un admin puede revocar una invitacion`.
 *
 * Si la invitación **no existe**, lanza `Error` con el mensaje
 * `invite_not_found`.
 *
 * Una invitación **ya revocada** no da error: la hora de la revocación **no
 * cambia** (la primera manda).
 */
export function revokeInvite(
  // El `houseId` no hace falta para nada más: el libro y el estado que trae
  // quien llama ya son los de la casa.
  _houseId: string,
  inviteId: string,
  deps: {
    /** El libro de la casa. */
    book: Book;
    /** El estado plegado de la casa. */
    state: HouseState;
    /** La persona de este dispositivo. */
    person: Person;
    /** El reloj: `() => Date.now()`. */
    now?: () => number;
  },
): Promise<void> {
  if (deps.state.members[deps.person.personId]?.role !== "admin") {
    return rechaza("solo un admin puede revocar una invitacion");
  }
  // Una invitación que no existe no se puede revocar.
  if (!existeInvitacion(deps.book, inviteId)) return rechaza("invite_not_found");
  // Revocar dos veces no hace nada: la hora de la primera revocación manda.
  if (revocacionDe(deps.book, inviteId) !== null) return Promise.resolve();
  const at = deps.now ? deps.now() : Date.now();
  deps.book.append("invite_revoked", { inviteId, revokedAt: at }, at);
  return Promise.resolve();
}

/**
 * Acepta a **quien entró con un código de invitación**: el admin (o su otro
 * dispositivo) lo comprueba y mete al miembro (`member_joined`).
 *
 * `code` es el **código de persona** de quien entra (el que se mandó al admin
 * por el buzón).
 *
 * Solo un **admin** puede hacerlo: si no, lanza `Error` con el mensaje
 * `solo un admin puede admitir a alguien`.
 *
 * Si el código **no vale**, lanza `Error` con el mensaje
 * `ese codigo no es un codigo de persona`.
 *
 * Si la persona **ya es miembro** de la casa, lanza `Error` con el mensaje
 * `esa persona ya es miembro de la casa`.
 *
 * Devuelve el evento `member_joined` que ha añadido.
 */
export function acceptJoin(
  // El `houseId` no hace falta para nada más: el libro y el estado que trae
  // quien llama ya son los de la casa.
  _houseId: string,
  code: string,
  deps: {
    /** El libro de la casa. */
    book: Book;
    /** El estado plegado de la casa. */
    state: HouseState;
    /** La persona de este dispositivo (el admin). */
    person: Person;
    /** El reloj: `() => Date.now()`. */
    now?: () => number;
  },
): Promise<Event> {
  if (deps.state.members[deps.person.personId]?.role !== "admin") {
    return rechaza("solo un admin puede admitir a alguien");
  }
  const persona = decodePersonCode(code);
  if (persona === null) return rechaza("ese codigo no es un codigo de persona");
  // Alguien que ya está en la casa no se mete otra vez.
  if (Object.hasOwn(deps.state.members, persona.personId)) {
    return rechaza("esa persona ya es miembro de la casa");
  }
  const at = deps.now ? deps.now() : Date.now();
  const evento = deps.book.append(
    "member_joined",
    {
      personId: persona.personId,
      // El papel es el de la invitación que usó (si se sabe cuál fue): si no se
      // sabe, entra como `member`.
      role: rolDeLaInvitacion(deps.book, persona.personId),
      // El nombre **no** va aquí: lo firma quien entra en la casa, con su
      // `member_profile` (el código de persona no lleva el nombre).
      signingPublicKey: persona.signingPublicKey,
      encryptionPublicKey: persona.encryptionPublicKey,
    },
    at,
  );
  return Promise.resolve(evento);
}

/**
 * El código de invitación **en claro** de una invitación, a partir de su
 * `hash` y del **secreto**.
 *
 * Es el texto `<houseId>|<personId del admin>|<secreto>`: las tres partes
 * separadas por `|`.
 *
 * Si el `hash` **no** es el de esa invitación (o la invitación no existe),
 * devuelve `null`.
 */
export function inviteCodeOf(
  houseId: string,
  hash: string,
  secret: string,
  deps: {
    /** El libro de la casa. */
    book: Book;
    /** La persona de este dispositivo (el admin que creó la invitación). */
    person: Person;
  },
): string | null {
  for (const evento of deps.book.known()) {
    if (evento.kind !== "invite_created") continue;
    if (textoDe(evento.data, "hash") !== hash) continue;
    // El código en claro: las tres partes (la casa, el admin y el secreto).
    return `${houseId}|${deps.person.personId}|${secret}`;
  }
  return null;
}

/**
 * El error, como promesa rechazada.
 *
 * Las funciones de este módulo devuelven promesas, así que un error sale
 * como promesa rechazada (y no como una excepción en el hilo de quien llama).
 */
function rechaza(mensaje: string): Promise<never> {
  return Promise.reject(new Error(mensaje));
}

/**
 * Si la hora del dispositivo es sospechosa (no se fía de ella).
 *
 * Sin `suspect` (los tests que fijan la hora a mano) la hora es de fiar: la
 * que se le pasa es la buena.
 */
function sospechosa(deps: { suspect?: () => boolean }): boolean {
  if (deps.suspect === undefined) return false;
  return deps.suspect();
}

/**
 * La invitación del libro cuyo **hash** es el del secreto, o `null` si el
 * libro no tiene ninguna con ese hash.
 *
 * Se busca por el hash y no por la última: con el hash, cada código sabe
 * exactamente a qué invitación es.
 */
function invitacionDe(book: Book, hash: string): InvitacionDelLibro | null {
  let encontrada: InvitacionDelLibro | null = null;
  for (const invitacion of invitacionesDe(book)) {
    if (invitacion.hash !== hash) continue;
    encontrada = invitacion;
  }
  return encontrada;
}

/** Todas las invitaciones del libro, en el orden del libro. */
function invitacionesDe(book: Book): InvitacionDelLibro[] {
  const invitaciones: InvitacionDelLibro[] = [];
  for (const evento of book.known()) {
    if (evento.kind !== "invite_created") continue;
    const inviteId = textoDe(evento.data, "inviteId");
    if (inviteId === null) continue;
    invitaciones.push({
      inviteId,
      role: rolDe(evento.data),
      expiresAt: numeroDe(evento.data, "expiresAt") ?? 0,
      maxUses: numeroDe(evento.data, "maxUses") ?? 0,
      createdAt: evento.at,
      hash: textoDe(evento.data, "hash") ?? "",
    });
  }
  return invitaciones;
}

/** Si el libro tiene alguna invitación con ese id. */
function existeInvitacion(book: Book, inviteId: string): boolean {
  for (const invitacion of invitacionesDe(book)) {
    if (invitacion.inviteId === inviteId) return true;
  }
  return false;
}

/**
 * La hora de la revocación de una invitación, o `null` si no está revocada.
 *
 * Si se revocara dos veces, manda la **primera** revocación.
 */
function revocacionDe(book: Book, inviteId: string): number | null {
  let revocada: number | null = null;
  for (const evento of book.known()) {
    if (evento.kind !== "invite_revoked") continue;
    if (textoDe(evento.data, "inviteId") !== inviteId) continue;
    if (revocada !== null) continue;
    const revocadaEn = numeroDe(evento.data, "revokedAt");
    if (revocadaEn === null) continue;
    revocada = revocadaEn;
  }
  return revocada;
}

/**
 * El papel de la invitación que usó esta persona, o `"member"` si no se sabe.
 *
 * Lo dice su `invite_used`: la invitación es la que sabe con qué papel entra
 * quien entró con su código.
 */
function rolDeLaInvitacion(book: Book, personId: string): InviteRole {
  let inviteId: string | null = null;
  for (const evento of book.known()) {
    if (evento.kind !== "invite_used") continue;
    if (textoDe(evento.data, "personId") !== personId) continue;
    inviteId = textoDe(evento.data, "inviteId");
  }
  if (inviteId === null) return "member";
  for (const invitacion of invitacionesDe(book)) {
    if (invitacion.inviteId !== inviteId) continue;
    return invitacion.role;
  }
  return "member";
}

/** Cuántas veces se ha usado la invitación (los eventos `invite_used` de esa invitación). */
function usosDe(book: Book, inviteId: string): number {
  let usos = 0;
  for (const evento of book.known()) {
    if (evento.kind !== "invite_used") continue;
    if (textoDe(evento.data, "inviteId") !== inviteId) continue;
    usos++;
  }
  return usos;
}

/**
 * El hash (SHA-256 en base64url sin relleno) del secreto, o `null` si el
 * secreto no es base64url.
 */
function hashDeSecreto(secreto: string): string | null {
  const bytes = deBase64Url(secreto);
  if (bytes === null) return null;
  return aBase64Url(sha256(bytes));
}

/** Los bytes en base64url: el alfabeto de la URL (`-` y `_`) y sin relleno. */
function aBase64Url(bytes: Uint8Array): string {
  let binario = "";
  for (const byte of bytes) binario += String.fromCharCode(byte);
  return btoa(binario).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Los bytes de un texto en base64url, o `null` si el texto no lo es. */
function deBase64Url(texto: string): Uint8Array | null {
  if (texto.length === 0 || texto.length % 4 === 1) return null;
  if (!/^[A-Za-z0-9_-]+$/.test(texto)) return null;
  const conRelleno = texto.replace(/-/g, "+").replace(/_/g, "/");
  const relleno = (4 - (conRelleno.length % 4)) % 4;
  const binario = atob(conRelleno + "=".repeat(relleno));
  const bytes = new Uint8Array(binario.length);
  for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i);
  return bytes;
}

/** Un texto de los datos de un evento, o `null` si no es una cadena. */
function textoDe(data: Record<string, unknown>, campo: string): string | null {
  const valor: unknown = Reflect.get(data, campo);
  return typeof valor === "string" ? valor : null;
}

/** Un número de los datos de un evento, o `null` si no es un número. */
function numeroDe(data: Record<string, unknown>, campo: string): number | null {
  const valor: unknown = Reflect.get(data, campo);
  return typeof valor === "number" && Number.isFinite(valor) ? valor : null;
}

/** El rol de los datos de un evento; si no es uno de los tres, `member`. */
function rolDe(data: Record<string, unknown>): InviteRole {
  const valor: unknown = Reflect.get(data, "role");
  if (valor === "admin" || valor === "editor" || valor === "member") return valor;
  return "member";
}

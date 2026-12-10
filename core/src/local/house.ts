// La casa: su estado (quién está en ella y en qué época está su clave) y las
// reglas de quién puede emitir cada evento.
// Las reglas son las del servidor de Deno (ver `../Server/src/modules/houses/members.ts`):
// solo un admin añade, quita, rota la clave y crea invitaciones; el único admin
// no se puede quitar; salir lo puede hacer cualquiera que sea miembro.
// Un evento que no vale **no cuenta**: se queda en el libro y `Book.fold` lo
// apunta en `book.rejected` con su `code` (para depurar).
import { type Book, Rejected } from "./book.ts";
import { type Event } from "./events.ts";
import { type SealedBox, sealForPerson } from "./sealedbox.ts";

/** El rol de alguien en una casa: los mismos tres que el servidor. */
export type HouseRole = "admin" | "editor" | "member";

/** Un miembro de la casa, tal y como lo ve el estado plegado. */
export interface HouseMember {
  /** El `personId` de la persona. */
  personId: string;
  /** Su rol en la casa. */
  role: HouseRole;
  /** Su nombre (si lo trajo el evento). */
  name: string | null;
  /** Su clave pública de firma (Ed25519), en base64url sin relleno (si la trajo). */
  signingPublicKey: string | null;
  /** Su clave pública de cifrado (X25519), en base64url sin relleno (si la trajo). */
  encryptionPublicKey: string | null;
  /** Cuándo entró (el `at` del evento que lo añadió), en milisegundos desde 1970. */
  joinedAt: number;
}

/** El estado de una casa, tal y como sale de plegar su libro. */
export interface HouseState {
  /** El nombre de la casa (si algún evento lo trajo). */
  name: string | null;
  /** Quién creó la casa (su `personId`), o `null` si no hay evento `house_created`. */
  createdBy: string | null;
  /** Los miembros, por `personId`. */
  members: Record<string, HouseMember>;
  /** La **época** de la clave de la casa: la más reciente que se ha visto. */
  epoch: number;
  /** La **invitación** pendiente más reciente: su id, o `null`. */
  pendingInviteId: string | null;
}

/** Los treinta días de la rotación de la clave, en milisegundos. */
const TREINTA_DIAS = 30 * 24 * 60 * 60 * 1000;

/** El contexto de HKDF con el que se sella la clave de la casa. */
const INFO_CLAVE_CASA = "cdc-house-key-v1";

/** La longitud de las claves de cifrado: 32 bytes. */
const CLAVE = 32;

/**
 * El estado inicial de una casa (antes de plegar nada).
 *
 * Cada llamada da un estado **nuevo**: el de antes no se toca nunca.
 */
export function emptyHouseState(): HouseState {
  return { name: null, createdBy: null, members: {}, epoch: 0, pendingInviteId: null };
}

/**
 * Pliega el libro de una casa y devuelve su estado.
 *
 * Un evento que no vale **no cuenta**: se queda en el libro y se apunta en
 * `book.rejected` con su `code` (lo hace `Book.fold`).
 */
export function foldHouse(book: Book): HouseState {
  // Si ha habido alguna rotación, la época es **como mínimo 1**: la época 0 es
  // la de «todavía no hay clave» (la casa es nueva) y una rotación siempre
  // significa que ya hay clave.
  let huboRotacion = false;
  const reductor = (estado: HouseState, evento: Event): HouseState => {
    switch (evento.kind) {
      case "house_created": {
        // Solo la **primera** cuenta: quien crea la casa es su admin (como en
        // el servidor) y una casa no se crea dos veces.
        if (estado.createdBy !== null) throw new Rejected("not_creator");
        const creador: HouseMember = {
          personId: evento.author,
          role: "admin",
          name: null,
          signingPublicKey: null,
          encryptionPublicKey: null,
          joinedAt: evento.at,
        };
        return {
          ...estado,
          name: textoDe(evento.data, "name") ?? estado.name,
          createdBy: evento.author,
          members: { ...estado.members, [evento.author]: creador },
        };
      }
      case "member_added":
      case "member_joined":
      case "invite_used": {
        // Solo un admin mete a alguien en la casa (y solo un admin da por
        // buena una invitación).
        const permiso = canEmit(estado, evento.kind, evento.author, evento.data);
        if (permiso !== true) throw new Rejected(permiso);
        return conMiembro(estado, evento);
      }
      case "member_removed":
      case "member_left": {
        const permiso = canEmit(estado, evento.kind, evento.author, evento.data);
        if (permiso !== true) throw new Rejected(permiso);
        const persona = personaDe(evento.data);
        if (persona === null) throw new Rejected("not_member");
        if (!Object.hasOwn(estado.members, persona)) return estado;
        const miembros = { ...estado.members };
        delete miembros[persona];
        return { ...estado, members: miembros };
      }
      case "key_rotated": {
        // Solo un admin rota la clave de la casa.
        const permiso = canEmit(estado, evento.kind, evento.author, evento.data);
        if (permiso !== true) throw new Rejected(permiso);
        const epoca = evento.data.epoch;
        // La época no retrocede: un evento con una época vieja no cuenta (la
        // clave nueva es la de la época mayor).
        if (typeof epoca !== "number" || !Number.isFinite(epoca) || epoca < estado.epoch) {
          throw new Rejected("not_admin");
        }
        huboRotacion = true;
        return { ...estado, epoch: epoca };
      }
      case "invite_created": {
        const permiso = canEmit(estado, evento.kind, evento.author, evento.data);
        if (permiso !== true) throw new Rejected(permiso);
        const inviteId = textoDe(evento.data, "inviteId");
        if (inviteId === null) return estado;
        return { ...estado, pendingInviteId: inviteId };
      }
      case "person_rekeyed": {
        // Lo firma un admin o el contacto de confianza de quien perdió sus
        // claves: cambia las claves públicas del miembro.
        const permiso = canEmit(estado, evento.kind, evento.author, evento.data);
        if (permiso !== true) throw new Rejected(permiso);
        const persona = personaDe(evento.data);
        if (persona === null) throw new Rejected("not_member");
        const miembro: HouseMember | undefined = estado.members[persona];
        if (miembro === undefined) throw new Rejected("not_member");
        const cambiado: HouseMember = {
          ...miembro,
          signingPublicKey: textoDe(evento.data, "signingPublicKey"),
          encryptionPublicKey: textoDe(evento.data, "encryptionPublicKey"),
        };
        return { ...estado, members: { ...estado.members, [persona]: cambiado } };
      }
      default:
        // Un evento de un tipo que esta casa no conoce: no cuenta (qué tipos
        // de evento hay lo decide otra cosa, aquí no se decide).
        throw new Rejected("unknown_kind");
    }
  };
  const estado = book.fold(reductor, emptyHouseState());
  return huboRotacion ? { ...estado, epoch: Math.max(estado.epoch, 1) } : estado;
}

/**
 * Dice si quien firma el evento puede emitirlo en ese estado.
 *
 * Devuelve `true` o el **`code`** del error (el mismo que pondría el servidor
 * de Deno): `"last_admin"`, `"not_admin"`, `"not_member"`, `"not_creator"` o
 * `"not_trusted_contact"`.
 *
 * `trustedContact` es el `personId` del contacto de confianza de la persona que
 * firma, o `null` si no tiene.
 */
export function canEmit(
  state: HouseState,
  kind: string,
  author: string,
  data: Record<string, unknown>,
  trustedContact?: string | null,
): true | string {
  switch (kind) {
    case "house_created":
      // La casa no tiene miembros todavía: la crea quien la crea (que no sea el
      // primero lo comprueba el plegado).
      return true;
    case "member_added":
    case "member_joined":
    case "key_rotated":
    case "invite_created":
    case "invite_used":
      return esAdmin(state, author) ? true : "not_admin";
    case "member_removed": {
      const persona = personaDe(data);
      // Sin saber a quién se quita no se puede comprobar la regla: no vale.
      if (persona === null) return "not_member";
      if (!esAdmin(state, author)) return "not_admin";
      // La casa necesita al menos un admin: el único no se puede quitar.
      return esLaUnicaAdmin(state, persona) ? "last_admin" : true;
    }
    case "member_left": {
      const persona = personaDe(data);
      if (persona === null) return "not_member";
      // Salir lo puede hacer cualquiera que sea miembro de la casa.
      return Object.hasOwn(state.members, author) ? true : "not_member";
    }
    case "person_rekeyed":
      if (esAdmin(state, author)) return true;
      // El contacto de confianza firma por quien perdió sus claves.
      if (trustedContact !== undefined && trustedContact !== null && trustedContact === author) {
        return true;
      }
      return "not_trusted_contact";
    default:
      // Un tipo de evento que esta casa no conoce: que lo valide otra cosa.
      return true;
  }
}

/**
 * Dice si la clave de la casa **hay que rotarla**: si la época actual es
 * **más vieja de 30 días** (más de `30 * 24 * 60 * 60 * 1000` milisegundos).
 *
 * `lastRotationAt` es el `at` (en milisegundos desde 1970) del evento
 * `key_rotated` de la época actual; si no hay ninguno, `0` (la casa es nueva:
 * no hay que rotar).
 */
export function needsRotation(lastRotationAt: number, now: number): boolean {
  // Justo a los treinta días todavía no hay que rotar: hace falta que passeen.
  return now - lastRotationAt > TREINTA_DIAS;
}

/**
 * La **caja** con la clave nueva de la casa, sellada para una persona.
 *
 * `member` es el miembro que se queda (con su clave pública de cifrado) y
 * `key` es la clave nueva de la casa (32 bytes).
 */
export function sealHouseKeyFor(key: Uint8Array, member: HouseMember): SealedBox {
  // La clave pública del destinatario viene en base64url sin relleno: hay que
  // convertirla a bytes antes de sellar (y tiene que medir 32 bytes).
  const publica = member.encryptionPublicKey === null
    ? null
    : deBase64Url(member.encryptionPublicKey);
  if (publica === null || publica.length !== CLAVE) throw new Error("la clave no vale");
  return sealForPerson(key, publica, INFO_CLAVE_CASA);
}

/**
 * Mete a alguien en la casa (lo que hacen `member_added`, `member_joined` e
 * `invite_used`).
 */
function conMiembro(estado: HouseState, evento: Event): HouseState {
  const persona = personaDe(evento.data);
  // Sin `personId` no se puede añadir a nadie, y alguien que ya está en la
  // casa no se añade otra vez.
  if (persona === null) throw new Rejected("not_member");
  if (Object.hasOwn(estado.members, persona)) throw new Rejected("not_member");
  const miembro: HouseMember = {
    personId: persona,
    role: rolDe(evento.data),
    name: textoDe(evento.data, "name"),
    signingPublicKey: textoDe(evento.data, "signingPublicKey"),
    encryptionPublicKey: textoDe(evento.data, "encryptionPublicKey"),
    joinedAt: evento.at,
  };
  return { ...estado, members: { ...estado.members, [persona]: miembro } };
}

/** Si la persona es admin de la casa. */
function esAdmin(estado: HouseState, personId: string): boolean {
  const miembro: HouseMember | undefined = estado.members[personId];
  return miembro !== undefined && miembro.role === "admin";
}

/** Si la persona es la **única** admin de la casa. */
function esLaUnicaAdmin(estado: HouseState, personId: string): boolean {
  const miembro: HouseMember | undefined = estado.members[personId];
  if (miembro === undefined || miembro.role !== "admin") return false;
  let admins = 0;
  for (const persona of Object.keys(estado.members)) {
    if (estado.members[persona].role === "admin") admins++;
  }
  return admins === 1;
}

/** El `personId` de los datos de un evento, o `null` si no es una cadena. */
function personaDe(data: Record<string, unknown>): string | null {
  const valor: unknown = Reflect.get(data, "personId");
  return typeof valor === "string" ? valor : null;
}

/** El rol de los datos de un evento; si no es uno de los tres, `member`. */
function rolDe(data: Record<string, unknown>): HouseRole {
  const valor: unknown = Reflect.get(data, "role");
  if (valor === "admin" || valor === "editor" || valor === "member") return valor;
  return "member";
}

/** Un texto de los datos de un evento, o `null` si no es una cadena. */
function textoDe(data: Record<string, unknown>, campo: string): string | null {
  const valor: unknown = Reflect.get(data, campo);
  return typeof valor === "string" ? valor : null;
}

/**
 * Los bytes de un texto en base64url, o `null` si el texto no lo es.
 *
 * El relleno (`=`) no vale: las claves públicas van sin él.
 */
function deBase64Url(texto: string): Uint8Array | null {
  if (texto.length === 0 || texto.length % 4 === 1) return null;
  if (!/^[A-Za-z0-9_-]+$/.test(texto)) return null;
  const conRelleno = texto.replace(/-/g, "+").replace(/_/g, "/");
  const relleno = (4 - (conRelleno.length % 4)) % 4;
  try {
    const binario = atob(conRelleno + "=".repeat(relleno));
    const bytes = new Uint8Array(binario.length);
    for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i);
    return bytes;
  } catch {
    return null;
  }
}

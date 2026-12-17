// La casa: su estado (quién está en ella y en qué época está su clave) y las
// reglas de quién puede emitir cada evento.
// Las reglas son las del servidor de Deno (ver `../Server/src/modules/houses/members.ts`):
// solo un admin añade, quita, rota la clave y crea invitaciones; el único admin
// no se puede quitar; salir lo puede hacer cualquiera que sea miembro.
// Los roles, el tesorero y la participación también los cambia un admin, y las
// bajas de admin **no son inmediatas**: se **programan** para dentro de 24 h
// (`demotion_scheduled`) y se aplican al plegar (`applyDueDemotions`), con el
// `at` del evento y el `now` de la consulta.
// Un evento que no vale **no cuenta**: se queda en el libro y `Book.fold` lo
// apunta en `book.rejected` con su `code` (para depurar).
import { type HouseShare, type SplitMode, type SurplusMode } from "../types.ts";
import { type Book, NOOP, Rejected } from "./book.ts";
import { sharesOfMembers, validateShares } from "./domain/shares.ts";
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
  /**
   * Su nombre: el del **último `member_profile`** que firmó esa persona.
   *
   * `null` si todavía no ha llegado ninguno (el nombre de una persona lo
   * firma ella misma, en cada casa).
   */
  name: string | null;
  /** Su clave pública de firma (Ed25519), en base64url sin relleno (si la trajo). */
  signingPublicKey: string | null;
  /** Su clave pública de cifrado (X25519), en base64url sin relleno (si la trajo). */
  encryptionPublicKey: string | null;
  /** Cuándo entró (el `at` del evento que lo añadió), en milisegundos desde 1970. */
  joinedAt: number;
  /** Si es la **tesorera** de la casa. */
  isTreasurer: boolean;
  /** Si participa en el reparto de la casa. */
  participates: boolean;
  /**
   * Su modo de excedente: qué quiere hacer con lo que le sobra.
   *
   * `"carry"`: que se lo compensen el mes siguiente. `"refund"`: que se lo
   * devuelvan del bote. Es de **cada persona** (lo elige ella).
   */
  surplus: SurplusMode;
  /**
   * Los ingresos de la persona, **cifrados** con la clave de la casa.
   *
   * Van cifrados porque la app de cualquier dispositivo tiene que poder
   * calcular el reparto por ingresos: pero **nadie** los ve (ni los admins).
   * El valor es el sobre, en base64url; `null` si la persona no ha dicho los
   * suyos.
   */
  incomeSealed: string | null;
  /**
   * La baja de admin **programada**, si la hay: a qué rol baja y desde cuándo.
   *
   * Los dos tiempos en **milisegundos desde 1970**: `effectiveAt` es el `at` del
   * evento que la programó (más 24 h) y `requestedAt` es el `at` de ese mismo
   * evento (cuándo se pidió).
   */
  pendingDemotion: {
    /** A qué rol baja: `"editor"`, `"member"` o `"removed"`. */
    to: "editor" | "member" | "removed";
    /** Cuándo se aplica (milisegundos desde 1970). */
    effectiveAt: number;
    /** Cuándo se pidió (milisegundos desde 1970). */
    requestedAt: number;
    /** Quién pidió la baja: su `personId`. */
    requestedBy: string;
  } | null;
}

/** El estado de una casa, tal y como sale de plegar su libro. */
export interface HouseState {
  /**
   * El id de la casa.
   *
   * Sale del nombre de su libro (`house:<houseId>`): lo necesitan las deudas
   * que nacen en la casa (su `origin` lleva el id de la casa).
   */
  houseId: string;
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
  /**
   * El modo de reparto de los gastos **fijos** de la casa: `"shares"` o
   * `"income"`.
   */
  fixedSplit: SplitMode;
  /**
   * El modo de reparto de los gastos **variables** de la casa: `"shares"` o
   * `"income"`.
   */
  variableSplit: SplitMode;
  /**
   * Si la casa está en modo «cada uno ve solo lo suyo».
   *
   * Con él, el `LocalClient` de cada persona devuelve **solo lo suyo** (sus
   * cargos, sus pagos y su saldo) y la caja del bote, **también a los admins**.
   */
  ownOnly: boolean;
  /**
   * Los porcentajes de la casa: `null` mientras sean iguales para todos.
   *
   * Si alguien entra o sale de la casa, vuelven a ser `null` (el reparto
   * exacto a partes iguales) hasta que un admin los vuelva a poner.
   */
  shares: HouseShare[] | null;
}

/** Los treinta días de la rotación de la clave, en milisegundos. */
const TREINTA_DIAS = 30 * 24 * 60 * 60 * 1000;

/** Las horas que tarda en aplicarse una baja de admin (las del servidor). */
const DEMOTION_HORAS = 24;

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
  return {
    houseId: "",
    name: null,
    createdBy: null,
    members: {},
    epoch: 0,
    pendingInviteId: null,
    fixedSplit: "shares",
    variableSplit: "shares",
    // Una casa nueva no esconde nada: la opción sale apagada.
    ownOnly: false,
    // Y sus porcentajes son los de siempre: a partes iguales.
    shares: null,
  };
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
  /**
   * Las personas que han estado en la casa (aunque ya no estén).
   *
   * Sirve para distinguir «se va de una casa en la que nunca estuvo» (que es
   * un rechazo) de «se va otra vez de una casa de la que ya se fue» (que no
   * tiene efecto: lo mismo hecho dos veces).
   */
  const hanEstado = new Set<string>();
  const reductor = (estado: HouseState, evento: Event): HouseState => {
    switch (evento.kind) {
      case "house_created": {
        // Solo la **primera** cuenta: quien crea la casa es su admin (como en
        // el servidor) y una casa no se crea dos veces.
        if (estado.createdBy !== null) throw new Rejected("not_creator");
        hanEstado.add(evento.author);
        const creador: HouseMember = {
          personId: evento.author,
          role: "admin",
          // El nombre de la persona lo firma ella misma (con su
          // `member_profile`): aquí todavía no hay ninguno.
          name: null,
          signingPublicKey: null,
          encryptionPublicKey: null,
          joinedAt: evento.at,
          // En el servidor, quien crea la casa es su tesorero.
          isTreasurer: true,
          participates: true,
          // El modo de excedente de por defecto: que se lo compensen.
          surplus: "carry",
          pendingDemotion: null,
          // Nadie ha dicho sus ingresos todavía.
          incomeSealed: null,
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
        const persona = personaDe(evento.data);
        if (persona !== null) hanEstado.add(persona);
        const estadoNuevo = conMiembro(estado, evento);
        // Si entra alguien, los porcentajes vuelven a ser iguales: el reparto
        // exacto a partes iguales, hasta que un admin los vuelva a poner.
        return {
          ...estadoNuevo,
          shares: sharesOfMembers(estadoNuevo.shares, participantesDe(estadoNuevo)),
        };
      }
      case "member_removed":
      case "member_left": {
        const persona = personaDe(evento.data);
        if (persona === null) throw new Rejected("not_member");
        // Quien ya no está en la casa pero **estuvo** en ella: el cambio no
        // tiene efecto (lo mismo hecho dos veces: salir dos veces, o salir
        // después de que le quiten). Sin esto, `canEmit` lo rechazaría con
        // `not_member`, que no es lo que pasó: la persona sí estuvo.
        if (
          evento.kind === "member_left" &&
          !Object.hasOwn(estado.members, evento.author) &&
          hanEstado.has(evento.author)
        ) {
          throw new Rejected(NOOP);
        }
        const permiso = canEmit(estado, evento.kind, evento.author, evento.data);
        if (permiso !== true) throw new Rejected(permiso);
        // La persona ya no está en la casa: el cambio no tiene efecto (lo
        // mismo hecho dos veces).
        if (!Object.hasOwn(estado.members, persona)) throw new Rejected(NOOP);
        const miembros = { ...estado.members };
        delete miembros[persona];
        const estadoNuevo: HouseState = { ...estado, members: miembros };
        // Si alguien sale, los porcentajes vuelven a ser iguales (lo mismo que
        // cuando entra alguien).
        return {
          ...estadoNuevo,
          shares: sharesOfMembers(estadoNuevo.shares, participantesDe(estadoNuevo)),
        };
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
        // Esa invitación ya es la pendiente: el cambio no tiene efecto.
        if (estado.pendingInviteId === inviteId) throw new Rejected(NOOP);
        return { ...estado, pendingInviteId: inviteId };
      }
      case "invite_revoked": {
        // Solo un admin revoca una invitación. Revocarla **no** cambia el
        // estado de la casa: la invitación revocada no sale en la lista, pero
        // la casa es la misma.
        const permiso = canEmit(estado, evento.kind, evento.author, evento.data);
        if (permiso !== true) throw new Rejected(permiso);
        return estado;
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
        const signing = textoDe(evento.data, "signingPublicKey");
        const encryption = textoDe(evento.data, "encryptionPublicKey");
        // Las claves ya eran esas: el cambio no tiene efecto.
        if (miembro.signingPublicKey === signing && miembro.encryptionPublicKey === encryption) {
          throw new Rejected(NOOP);
        }
        const cambiado: HouseMember = {
          ...miembro,
          signingPublicKey: signing,
          encryptionPublicKey: encryption,
        };
        return { ...estado, members: { ...estado.members, [persona]: cambiado } };
      }
      case "member_role_changed": {
        // Solo un admin cambia el rol de alguien.
        const permiso = canEmit(estado, evento.kind, evento.author, evento.data);
        if (permiso !== true) throw new Rejected(permiso);
        const persona = personaDe(evento.data);
        if (persona === null) throw new Rejected("not_member");
        const miembro: HouseMember | undefined = estado.members[persona];
        if (miembro === undefined) throw new Rejected("not_member");
        const rol = rolDe(evento.data);
        // Un rol que no es de los tres no cambia nada: no hay a quién
        // degradar por error.
        if (rol === null) return estado;
        // El rol ya era ese: el cambio no tiene efecto (lo mismo hecho dos
        // veces).
        if (miembro.role === rol) throw new Rejected(NOOP);
        return {
          ...estado,
          members: { ...estado.members, [persona]: { ...miembro, role: rol } },
        };
      }
      case "member_treasurer_changed": {
        // Solo un admin cambia quién es la tesorera.
        const permiso = canEmit(estado, evento.kind, evento.author, evento.data);
        if (permiso !== true) throw new Rejected(permiso);
        const persona = personaDe(evento.data);
        if (persona === null) throw new Rejected("not_member");
        const miembro: HouseMember | undefined = estado.members[persona];
        if (miembro === undefined) throw new Rejected("not_member");
        const tesorera = booleanoDe(evento.data, "isTreasurer");
        if (tesorera === null) return estado;
        // Ya era tesorera (o no lo era): el cambio no tiene efecto.
        if (miembro.isTreasurer === tesorera) throw new Rejected(NOOP);
        return {
          ...estado,
          members: { ...estado.members, [persona]: { ...miembro, isTreasurer: tesorera } },
        };
      }
      case "member_participation_changed": {
        // Solo un admin cambia si alguien participa en el reparto.
        const permiso = canEmit(estado, evento.kind, evento.author, evento.data);
        if (permiso !== true) throw new Rejected(permiso);
        const persona = personaDe(evento.data);
        if (persona === null) throw new Rejected("not_member");
        const miembro: HouseMember | undefined = estado.members[persona];
        if (miembro === undefined) throw new Rejected("not_member");
        const participa = booleanoDe(evento.data, "participates");
        if (participa === null) return estado;
        // Ya participaba (o no): el cambio no tiene efecto.
        if (miembro.participates === participa) throw new Rejected(NOOP);
        return {
          ...estado,
          members: { ...estado.members, [persona]: { ...miembro, participates: participa } },
        };
      }
      case "member_surplus_changed": {
        const persona = personaDe(evento.data);
        if (persona === null) throw new Rejected("not_member");
        // El modo de excedente es de cada persona: solo ella cambia el suyo
        // (en el servidor, la ruta es la de "quien llama": `PUT
        // /houses/:houseId/me/surplus`).
        if (persona !== evento.author) throw new Rejected("not_member");
        const miembro: HouseMember | undefined = estado.members[persona];
        if (miembro === undefined) throw new Rejected("not_member");
        const mode = surplusDe(evento.data, "mode");
        if (mode === null) throw new Rejected("validation");
        // El modo ya era ese: el cambio no tiene efecto (lo mismo hecho dos
        // veces).
        if (miembro.surplus === mode) throw new Rejected(NOOP);
        return {
          ...estado,
          members: { ...estado.members, [persona]: { ...miembro, surplus: mode } },
        };
      }
      case "member_profile": {
        // Cada persona firma **su** nombre en la casa: si el autor no es
        // miembro, el suceso no cuenta (nadie pone el nombre de otro).
        const permiso = canEmit(estado, evento.kind, evento.author, evento.data);
        if (permiso !== true) throw new Rejected(permiso);
        const yo: HouseMember | undefined = estado.members[evento.author];
        if (yo === undefined) throw new Rejected("not_member");
        // El nombre tiene que valer: de 1 a 60 caracteres y sin espacios de
        // sobra al principio ni al final.
        const nombre = textoDe(evento.data, "name");
        if (nombre === null || !nombreValido(nombre)) throw new Rejected("invalid_name");
        // El nombre ya es ese: el cambio no tiene efecto (lo mismo hecho dos
        // veces: dos dispositivos de la misma persona firmándolo a la vez).
        if (yo.name === nombre) throw new Rejected(NOOP);
        return {
          ...estado,
          members: { ...estado.members, [evento.author]: { ...yo, name: nombre } },
        };
      }
      case "house_renamed": {
        // Solo un admin cambia el nombre de la casa.
        const permiso = canEmit(estado, evento.kind, evento.author, evento.data);
        if (permiso !== true) throw new Rejected(permiso);
        const nombre = textoDe(evento.data, "name");
        if (nombre === null) return estado;
        // El nombre ya era ese: el cambio no tiene efecto.
        if (estado.name === nombre) throw new Rejected(NOOP);
        return { ...estado, name: nombre };
      }
      case "house_split_changed": {
        // Solo un admin cambia el modo de reparto de la casa.
        const permiso = canEmit(estado, evento.kind, evento.author, evento.data);
        if (permiso !== true) throw new Rejected(permiso);
        // Solo se cambian los modos que vienen: un modo que no vale no se aplica.
        const fijo = modoDe(evento.data, "fixedSplit");
        const variable = modoDe(evento.data, "variableSplit");
        // Los modos ya eran esos: el cambio no tiene efecto.
        if (
          (fijo === null || fijo === estado.fixedSplit) &&
          (variable === null || variable === estado.variableSplit)
        ) {
          throw new Rejected(NOOP);
        }
        return {
          ...estado,
          fixedSplit: fijo ?? estado.fixedSplit,
          variableSplit: variable ?? estado.variableSplit,
        };
      }
      case "house_own_only_changed": {
        // Solo un admin cambia la opción de la casa.
        const permiso = canEmit(estado, evento.kind, evento.author, evento.data);
        if (permiso !== true) throw new Rejected(permiso);
        const ownOnly = booleanoDe(evento.data, "ownOnly");
        // La opción tiene que ser un booleano: si no, no cambia nada.
        if (ownOnly === null) throw new Rejected("validation");
        // La opción ya era esa: el cambio no tiene efecto.
        if (estado.ownOnly === ownOnly) throw new Rejected(NOOP);
        return { ...estado, ownOnly };
      }
      case "house_shares_changed": {
        // Solo un admin cambia los porcentajes de la casa.
        const permiso = canEmit(estado, evento.kind, evento.author, evento.data);
        if (permiso !== true) throw new Rejected(permiso);
        const porcentajes = porcentajesDe(evento.data);
        // Los porcentajes tienen que ser una lista.
        if (porcentajes === null) throw new Rejected("validation");
        // Cada porcentaje tiene que ser un entero entre 0 y 100 y tienen que
        // sumar 100 entre los que participan en el reparto de la casa (los que
        // no participan no cuentan).
        const motivo = validateShares(porcentajes, participantesDe(estado));
        if (motivo !== true) throw new Rejected("validation");
        // Los porcentajes ya son esos: el cambio no tiene efecto (lo mismo
        // hecho dos veces).
        if (mismosShares(estado.shares, porcentajes)) throw new Rejected(NOOP);
        return { ...estado, shares: porcentajes };
      }
      case "income_updated": {
        // Los ingresos son de cada persona: solo ella pone los suyos.
        const persona = personaDe(evento.data);
        if (persona === null) throw new Rejected("not_member");
        if (persona !== evento.author) throw new Rejected("not_member");
        const miembro: HouseMember | undefined = estado.members[persona];
        if (miembro === undefined) throw new Rejected("not_member");
        // El sobre no se puede comprobar aquí (va cifrado): solo se guarda.
        const sealed = textoDe(evento.data, "sealed");
        if (sealed === null) throw new Rejected("validation");
        // Los ingresos ya son esos: el cambio no tiene efecto.
        if (miembro.incomeSealed === sealed) throw new Rejected(NOOP);
        return {
          ...estado,
          members: { ...estado.members, [persona]: { ...miembro, incomeSealed: sealed } },
        };
      }
      case "demotion_scheduled": {
        // Solo un admin programa una baja (o la propia persona, si se va ella).
        const permiso = canEmit(estado, evento.kind, evento.author, evento.data);
        if (permiso !== true) throw new Rejected(permiso);
        const persona = personaDe(evento.data);
        if (persona === null) throw new Rejected("not_member");
        const miembro: HouseMember | undefined = estado.members[persona];
        if (miembro === undefined) throw new Rejected("not_member");
        // Solo a un admin se le puede programar una baja.
        if (miembro.role !== "admin") throw new Rejected("not_admin");
        // La casa no puede quedarse sin admins: al único admin no se le
        // programa una baja (la suya se cancelaría al aplicarse).
        if (esLaUnicaAdmin(estado, persona)) throw new Rejected("last_admin");
        const to = bajaDe(evento.data);
        if (to === null) return estado;
        // Ya había una baja programada a ese rol: el cambio no tiene efecto.
        if (miembro.pendingDemotion !== null && miembro.pendingDemotion.to === to) {
          throw new Rejected(NOOP);
        }
        const effectiveAt = numeroDe(evento.data, "effectiveAt");
        if (effectiveAt === null) return estado;
        // La persona **sigue** con su rol: la baja se aplica al vencer.
        return {
          ...estado,
          members: {
            ...estado.members,
            [persona]: {
              ...miembro,
              pendingDemotion: {
                to,
                effectiveAt,
                requestedAt: evento.at,
                requestedBy: evento.author,
              },
            },
          },
        };
      }
      case "demotion_cancelled": {
        // Cancelar la baja lo puede hacer un admin o la propia persona.
        const permiso = canEmit(estado, evento.kind, evento.author, evento.data);
        if (permiso !== true) throw new Rejected(permiso);
        const persona = personaDe(evento.data);
        if (persona === null) throw new Rejected("not_member");
        const miembro: HouseMember | undefined = estado.members[persona];
        if (miembro === undefined) throw new Rejected("not_member");
        // No hay ninguna baja pendiente: el cambio no tiene efecto.
        if (miembro.pendingDemotion === null) throw new Rejected(NOOP);
        // Si la baja la decidió la propia persona, solo ella puede cancelarla:
        // nadie deshace una decisión que no es suya.
        if (miembro.pendingDemotion.requestedBy === persona && evento.author !== persona) {
          throw new Rejected("own_decision");
        }
        return {
          ...estado,
          members: {
            ...estado.members,
            [persona]: { ...miembro, pendingDemotion: null },
          },
        };
      }
      default:
        // Un evento de un tipo que esta casa no conoce: no cuenta (qué tipos
        // de evento hay lo decide otra cosa, aquí no se decide).
        throw new Rejected("unknown_kind");
    }
  };
  const estado = book.fold(reductor, { ...emptyHouseState(), houseId: houseIdDe(book.name) });
  return huboRotacion ? { ...estado, epoch: Math.max(estado.epoch, 1) } : estado;
}

/**
 * El id de la casa del nombre de su libro (`house:<houseId>`).
 *
 * El libro de una casa siempre se llama así (`houseBookName`): si el nombre no
 * es de una casa, no hay id.
 */
function houseIdDe(nombre: string): string {
  return nombre.startsWith("house:") ? nombre.slice("house:".length) : "";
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
    case "invite_revoked":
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
      if (!Object.hasOwn(state.members, author)) return "not_member";
      // La casa necesita al menos un admin: el único no se puede ir.
      return esLaUnicaAdmin(state, persona) ? "last_admin" : true;
    }
    case "member_surplus_changed": {
      const persona = personaDe(data);
      if (persona === null) return "not_member";
      // El modo de excedente es de cada persona: solo ella cambia el suyo.
      return author === persona ? true : "not_member";
    }
    case "member_role_changed":
    case "member_treasurer_changed":
    case "member_participation_changed":
    case "house_split_changed":
    case "house_renamed":
    case "house_own_only_changed":
    case "house_shares_changed":
    case "demotion_scheduled":
      // Los cambios de la casa (el rol, el tesorero, la participación, el
      // reparto, el nombre, la opción de «cada uno ve solo lo suyo» y los
      // porcentajes) y las bajas los decide un admin.
      return esAdmin(state, author) ? true : "not_admin";
    case "income_updated": {
      const persona = personaDe(data);
      if (persona === null) return "not_member";
      // Los ingresos son de cada persona: solo ella pone los suyos.
      return author === persona ? true : "not_member";
    }
    case "member_profile": {
      // Cada persona firma **su** nombre: solo si es miembro de la casa (el
      // nombre es del autor: nunca de otro).
      return Object.hasOwn(state.members, author) ? true : "not_member";
    }
    case "demotion_cancelled": {
      const persona = personaDe(data);
      if (persona === null) return "not_member";
      // Cancelar la baja lo puede hacer un admin o la propia persona.
      if (esAdmin(state, author)) return true;
      return author === persona ? true : "not_member";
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
 * El instante en que se aplica una baja de admin: dentro de 24 h.
 *
 * `at` es el `at` del evento que la programa (milisegundos desde 1970).
 */
export function demotionDate(at: number): number {
  return at + DEMOTION_HORAS * 60 * 60 * 1000;
}

/**
 * Si un **nombre de persona** vale: de 1 a 60 caracteres y sin espacios de
 * sobra al principio ni al final.
 *
 * Es la regla del suceso `member_profile` (el nombre que cada persona firma
 * en cada casa): un nombre que no vale no cuenta.
 */
export function nombreValido(nombre: string): boolean {
  return nombre.length >= 1 && nombre.length <= 60 && nombre.trim() === nombre;
}

/**
 * Lo que **confirma** que un plazo se ha cumplido.
 *
 * Un plazo que se cumple (las 24 h de una baja de admin) no basta con que la
 * hora del dispositivo lo diga: si esa hora está mal, la baja se aplicaría
 * antes de tiempo. Así que, cuando la hora no es de fiar, hace falta que **otro**
 * lo diga: un suceso de **otra persona** (con una hora de fiar) o una
 * **lectura del servidor** posterior al plazo.
 */
export interface ConfirmacionDePlazo {
  /**
   * La hora del servidor (la última lectura que se sabe), o `null` si no se
   * sabe ninguna.
   *
   * Si es posterior al plazo, lo confirma.
   */
  serverAt?: number | null;
  /**
   * Los sucesos del libro: los de **otra persona** confirman el plazo si su
   * hora es de fiar (posterior al plazo y no posterior a la hora buena).
   */
  eventos?: Event[];
  /**
   * Si la hora del dispositivo es **sospechosa** (no se fía de ella).
   *
   * Si no lo es, el plazo se da por cumplido con la hora de la consulta (como
   * siempre).
   */
  suspect?: boolean;
}

/**
 * Aplica las bajas de admin **vencidas** de una casa y devuelve el estado
 * nuevo.
 *
 * `now` es el `now` de la consulta (milisegundos desde 1970): una baja se
 * aplica cuando `effectiveAt <= now`.
 *
 * - Las bajas se aplican **de una en una**, por `effectiveAt` ascendente (a
 *   igualdad, por `personId` ascendente).
 * - Una baja que **dejaría la casa sin admins** se **cancela**: la persona
 *   sigue de admin y su `pendingDemotion` pasa a `null`.
 * - Una baja a `"removed"` **quita** a la persona de la casa.
 * - Una baja a `"editor"` o `"member"` **cambia** el rol de la persona.
 * - Quien pidió su propia baja (`requestedBy === personId`) **no** puede ser
 *   cancelado por otro admin: la baja se aplica igual.
 *
 * `confirmacion` es lo que confirma que el plazo **se ha cumplido**: si no se
 * pasa, la baja se aplica con la hora de la consulta (como siempre). Si se
 * pasa y la hora del dispositivo es sospechosa, hace falta que otro confirme
 * el plazo (un suceso de otra persona o una lectura del servidor posterior).
 *
 * Devuelve el estado **nuevo** (no muta el de antes).
 */
export function applyDueDemotions(
  state: HouseState,
  now: number,
  confirmacion?: ConfirmacionDePlazo,
): HouseState {
  // Las bajas vencidas, por `effectiveAt` ascendente (a igualdad, por
  // `personId`): el orden importa, porque una baja puede dejar a la casa sin
  // admins y cancelar a la otra.
  const vencidas: { personId: string; effectiveAt: number }[] = [];
  for (const [personId, miembro] of Object.entries(state.members)) {
    const baja = miembro.pendingDemotion;
    if (baja === null) continue;
    if (baja.effectiveAt > now) continue;
    // Con la hora sospechosa, el plazo solo se da por cumplido si otro lo
    // confirma: ante la duda, se espera más (nunca menos).
    if (
      confirmacion !== undefined && !plazoConfirmado(baja, personId, confirmacion, now)
    ) {
      continue;
    }
    vencidas.push({ personId, effectiveAt: baja.effectiveAt });
  }
  vencidas.sort((a, b) =>
    a.effectiveAt - b.effectiveAt ||
    (a.personId < b.personId ? -1 : a.personId > b.personId ? 1 : 0)
  );

  const miembros = { ...state.members };
  for (const { personId } of vencidas) {
    const miembro: HouseMember | undefined = miembros[personId];
    if (miembro === undefined) continue;
    const baja = miembro.pendingDemotion;
    if (baja === null) continue;
    // Si la baja dejaría la casa sin admins, se cancela: la persona sigue de
    // admin (la casa nunca puede quedarse sin admin).
    if (!hayOtroAdmin(miembros, personId)) {
      miembros[personId] = { ...miembro, pendingDemotion: null };
      continue;
    }
    if (baja.to === "removed") {
      // La persona se va de la casa.
      delete miembros[personId];
      continue;
    }
    // La baja a un rol: la persona lo cambia y ya no tiene nada pendiente.
    miembros[personId] = { ...miembro, role: baja.to, pendingDemotion: null };
  }
  return { ...state, members: miembros };
}

/**
 * Si un plazo (una baja de admin) **se da por cumplido**.
 *
 * - Si la hora del dispositivo **no** es sospechosa: sí (la hora de la consulta
 *   lo dice).
 * - Si es sospechosa: solo si **otro** lo dice con una hora de fiar:
 *   - una lectura del servidor posterior al plazo, o
 *   - un suceso de **otra persona** (ni la degradada ni quien pidió la baja) con
 *     una hora posterior al plazo y **no** posterior a la hora buena (un reloj
 *     adelantado no puede confirmar que el tiempo haya pasado).
 *
 * `ahora` es la hora de la consulta y `personId` la persona a la que se degrada.
 */
function plazoConfirmado(
  baja: NonNullable<HouseMember["pendingDemotion"]>,
  personId: string,
  confirmacion: ConfirmacionDePlazo,
  ahora: number,
): boolean {
  // Con la hora buena, el plazo se da por cumplido.
  if (confirmacion.suspect !== true) return true;
  // Una lectura del servidor posterior al plazo lo confirma.
  const serverAt = confirmacion.serverAt ?? null;
  if (serverAt !== null && serverAt >= baja.effectiveAt) return true;
  // Y un suceso de **otra persona** lo confirma, pero solo si su hora es de
  // fiar: posterior al plazo y no posterior a la hora buena (la del servidor si
  // se sabe; si no, la de la consulta).
  for (const evento of confirmacion.eventos ?? []) {
    // Ni la persona degradada ni quien pidió la baja: lo confirma **otro**.
    if (evento.author === personId) continue;
    if (evento.author === baja.requestedBy) continue;
    // El tiempo tiene que haber pasado de verdad.
    if (evento.at < baja.effectiveAt) continue;
    // Y su reloj no puede ir adelantado (un suceso del futuro no confirma que
    // el plazo se haya cumplido: su reloj va mal).
    if (evento.at > ahora) continue;
    if (serverAt !== null && evento.at > serverAt) continue;
    return true;
  }
  return false;
}

/**
 * Dice si la clave de la casa **hay que rotarla**: si la época actual es
 * **más vieja de 30 días** (más de `30 * 24 * 60 * 60 * 1000` milisegundos).
 *
 * `lastRotationAt` es el `at` (en milisegundos desde 1970) del evento
 * `key_rotated` de la época actual; si no hay ninguno, `0` (la casa es nueva:
 * no hay que rotar).
 *
 * `suspect` dice si la hora del dispositivo es sospechosa: con una hora
 * sospechosa **no** se rota (se rotará cuando la hora sea de fiar): ante la
 * duda, se espera más.
 */
export function needsRotation(lastRotationAt: number, now: number, suspect?: boolean): boolean {
  // Con la hora sospechosa no se rota: se rotará cuando la hora sea de fiar.
  if (suspect === true) return false;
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
  // Sin `personId` no se puede añadir a nadie.
  if (persona === null) throw new Rejected("not_member");
  const existente = estado.members[persona];
  if (existente !== undefined) {
    // Alguien que **ya está** en la casa: si el cambio es **el mismo** (las
    // mismas claves), no tiene efecto (lo mismo hecho dos veces: dos
    // dispositivos que añaden a la misma persona sin verse). Lo que **choca**
    // (unas claves distintas) sigue siendo un rechazo: un cambio de claves es
    // `person_rekeyed`.
    if (mismasClaves(existente, evento)) throw new Rejected(NOOP);
    throw new Rejected("not_member");
  }
  const miembro: HouseMember = {
    personId: persona,
    // En el servidor, el rol que se da al añadir es el que viene y, si no
    // viene ninguno, `member`.
    role: rolDe(evento.data) ?? "member",
    // El nombre **no** viene con el miembro: lo firma la persona en la casa
    // (con su `member_profile`).
    name: null,
    signingPublicKey: textoDe(evento.data, "signingPublicKey"),
    encryptionPublicKey: textoDe(evento.data, "encryptionPublicKey"),
    joinedAt: evento.at,
    // Quien entra no es la tesorera, pero sí participa en el reparto.
    isTreasurer: false,
    participates: true,
    // El modo de excedente de por defecto: que se lo compensen.
    surplus: "carry",
    pendingDemotion: null,
    // Nadie ha dicho sus ingresos todavía.
    incomeSealed: null,
  };
  return { ...estado, members: { ...estado.members, [persona]: miembro } };
}

/**
 * Si el evento trae **las mismas claves** que ya tiene el miembro.
 *
 * Es lo que decide si repetir «añadir a alguien» es lo mismo hecho dos veces
 * (y entonces no tiene efecto) o si choca (y entonces es un rechazo).
 */
function mismasClaves(miembro: HouseMember, evento: Event): boolean {
  return miembro.signingPublicKey === textoDe(evento.data, "signingPublicKey") &&
    miembro.encryptionPublicKey === textoDe(evento.data, "encryptionPublicKey");
}

/** Si la persona es admin de la casa. */
function esAdmin(estado: HouseState, personId: string): boolean {
  const miembro: HouseMember | undefined = estado.members[personId];
  return miembro !== undefined && miembro.role === "admin";
}

/**
 * Los `personId` de los miembros que participan en el reparto de la casa.
 *
 * Los que no participan no reparten: sus porcentajes (si los tienen) no
 * cuentan para la suma de los 100.
 */
function participantesDe(estado: HouseState): string[] {
  const participantes: string[] = [];
  for (const persona of Object.keys(estado.members)) {
    if (estado.members[persona].participates) participantes.push(persona);
  }
  return participantes;
}

/**
 * Los porcentajes de los datos de un evento, o `null` si no valen.
 *
 * `null` si no son una lista, o si alguna fila no trae un `userId` (cadena) y
 * un `percent` (número): un suceso con otra cosa no cuenta.
 */
function porcentajesDe(data: Record<string, unknown>): HouseShare[] | null {
  const bruto: unknown = Reflect.get(data, "shares");
  if (!Array.isArray(bruto)) return null;
  const porcentajes: HouseShare[] = [];
  for (const fila of bruto) {
    if (typeof fila !== "object" || fila === null) return null;
    const userId: unknown = Reflect.get(fila, "userId");
    const percent: unknown = Reflect.get(fila, "percent");
    if (typeof userId !== "string" || typeof percent !== "number") return null;
    porcentajes.push({ userId, percent });
  }
  return porcentajes;
}

/**
 * Si las dos listas de porcentajes son las mismas (el orden no importa).
 *
 * Solo miran **quiénes** son: los porcentajes son los mismos si tienen las
 * mismas filas, aunque vengan en otro orden.
 */
function mismosShares(unos: HouseShare[] | null, otros: HouseShare[]): boolean {
  // Sin porcentajes todavía, no son los mismos.
  if (unos === null) return false;
  if (unos.length !== otros.length) return false;
  const ordenar = (filas: HouseShare[]): HouseShare[] =>
    [...filas].sort((a, b) => (a.userId < b.userId ? -1 : a.userId > b.userId ? 1 : 0));
  const a = ordenar(unos);
  const b = ordenar(otros);
  return a.every((fila, i) => fila.userId === b[i].userId && fila.percent === b[i].percent);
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

/** Si en la casa hay algún admin **distinto** del que se dice. */
function hayOtroAdmin(members: Record<string, HouseMember>, personId: string): boolean {
  for (const persona of Object.keys(members)) {
    if (persona === personId) continue;
    if (members[persona].role === "admin") return true;
  }
  return false;
}

/** El `personId` de los datos de un evento, o `null` si no es una cadena. */
function personaDe(data: Record<string, unknown>): string | null {
  const valor: unknown = Reflect.get(data, "personId");
  return typeof valor === "string" ? valor : null;
}

/** El rol de los datos de un evento, o `null` si no es uno de los tres. */
function rolDe(data: Record<string, unknown>): HouseRole | null {
  const valor: unknown = Reflect.get(data, "role");
  if (valor === "admin" || valor === "editor" || valor === "member") return valor;
  return null;
}

/** Un texto de los datos de un evento, o `null` si no es una cadena. */
function textoDe(data: Record<string, unknown>, campo: string): string | null {
  const valor: unknown = Reflect.get(data, campo);
  return typeof valor === "string" ? valor : null;
}

/** Un booleano de los datos de un evento, o `null` si no lo es. */
function booleanoDe(data: Record<string, unknown>, campo: string): boolean | null {
  const valor: unknown = Reflect.get(data, campo);
  return typeof valor === "boolean" ? valor : null;
}

/** Un número de los datos de un evento, o `null` si no lo es. */
function numeroDe(data: Record<string, unknown>, campo: string): number | null {
  const valor: unknown = Reflect.get(data, campo);
  if (typeof valor !== "number" || !Number.isFinite(valor)) return null;
  return valor;
}

/** El modo de reparto de los datos de un evento, o `null` si no vale. */
function modoDe(data: Record<string, unknown>, campo: string): SplitMode | null {
  const valor: unknown = Reflect.get(data, campo);
  if (valor === "shares" || valor === "income") return valor;
  return null;
}

/**
 * El modo de excedente de los datos de un evento, o `null` si no vale.
 *
 * Va aparte de `modoDe`: el modo de excedente (`"carry"` o `"refund"`) no es un
 * modo de reparto.
 */
function surplusDe(data: Record<string, unknown>, campo: string): SurplusMode | null {
  const valor: unknown = Reflect.get(data, campo);
  if (valor === "carry" || valor === "refund") return valor;
  return null;
}

/** A qué rol baja la persona en los datos de un evento, o `null` si no vale. */
function bajaDe(data: Record<string, unknown>): "editor" | "member" | "removed" | null {
  const valor: unknown = Reflect.get(data, "to");
  if (valor === "editor" || valor === "member" || valor === "removed") return valor;
  return null;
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

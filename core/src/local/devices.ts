// Los dispositivos: lo que cada uno sabe de los demás y **hasta dónde ha
// llegado cada cambio**.
//
// Lo que lo cuenta todo son los **resúmenes**: cada dispositivo manda el suyo
// (con su `deviceId`, su nombre, cuándo lo mandó y las versiones que tiene de
// cada autor y dispositivo) y quien lo recibe guarda lo último que supo de
// él. Con eso se responde a tres preguntas:
//
// - **¿tus dispositivos?** (los dispositivos activos de quien pregunta que ya
//   tienen el cambio),
// - **¿la casa?** (las otras personas de la casa que ya lo tienen),
// - **¿es definitivo?** (cuando ningún dispositivo conocido puede traer un
//   evento anterior).
//
// Un dispositivo **cuenta** (es activo) si es de alguien que es miembro del
// libro ahora y ha dado señales en los últimos **60 días** (el mismo plazo que
// usa popdata para los dispositivos). Uno que lleva 60 días sin dar señales no
// bloquea nada.
//
// Y un dispositivo del que **nunca** ha llegado un resumen **no se conoce**: se
// sabe que existe (ha escrito algo), pero no se sabe qué tiene, así que no
// cuenta. Es el límite del «definitivo»: de un dispositivo desconocido todavía
// puede llegar un suceso anterior.
import { versionKey } from "./eventkey.ts";
import { type Event } from "./events.ts";
import { type StoredDevice } from "./store.ts";

/** Los sesenta días que un dispositivo sigue contando (los de popdata). */
export const DIAS_ACTIVO = 60;

/** Los sesenta días, en milisegundos. */
const ACTIVO = DIAS_ACTIVO * 24 * 60 * 60 * 1000;

/** La marca del formato nuevo de los resúmenes. */
const VERSION_RESUMEN = "v2";

/**
 * Un resumen que manda un dispositivo: qué tiene y quién lo manda.
 *
 * Es lo que va en el buzón (y lo que se guarda de cada dispositivo).
 */
export interface DeviceSummary {
  /** El `deviceId` de quien lo manda. */
  device: string;
  /**
   * La persona a la que pertenece el dispositivo (su `personId`).
   *
   * Sin ella no se sabe **de quién** es el dispositivo: y sin eso no se puede
   * saber si lo tiene una persona de la casa o no.
   */
  person: string;
  /** El nombre del dispositivo (el que se eligió al instalarlo). */
  name: string;
  /** Cuándo se mandó (el reloj de quien lo manda). */
  at: number;
  /** Las versiones del libro: `{ "<autor>/<dispositivo>": seq }`. */
  versions: Record<string, number>;
  /**
   * La versión de la **app** de quien manda el resumen (la de `app/package.json`).
   *
   * **Opcional**: un resumen sin él es de una versión anterior a esta.
   */
  app?: string;
  /**
   * El nivel del formato de datos (`CORE_PROTOCOL`) de quien manda el resumen.
   *
   * **Opcional**: un resumen sin él es de una versión anterior a esta: su `proto` es **0**.
   */
  proto?: number;
}

/**
 * Un dispositivo que se conoce de un libro.
 *
 * De los que solo han escrito eventos se sabe que existen, pero **no** qué
 * tienen: sus versiones no se conocen (y por eso no cuentan).
 */
export interface KnownDevice {
  /** La persona del dispositivo (su `personId`). */
  personId: string;
  /** El `deviceId` del dispositivo. */
  deviceId: string;
  /** El nombre del dispositivo (si lo trajo un resumen). */
  name: string;
  /** Las versiones de su último resumen (vacías si no se sabe de él). */
  versions: Record<string, number>;
  /** Cuándo se supo de él por última vez (su último resumen o su último evento). */
  at: number;
  /** Si hay un resumen suyo (sin él, no se sabe qué tiene). */
  tieneResumen: boolean;
}

/** Un dispositivo que falta: el que no tiene el cambio todavía. */
export interface MissingDevice {
  /** El `deviceId` del dispositivo. */
  deviceId: string;
  /** El nombre del dispositivo. */
  name: string;
  /** Cuándo se supo de él por última vez (en ISO). */
  lastSeen: string;
}

/** Hasta dónde ha llegado un cambio: tus dispositivos y la casa, por separado. */
export interface EventDelivery {
  /** Los dispositivos **tuyos** que ya lo tienen (y los que no). */
  mine: {
    /** Cuántos de tus dispositivos lo tienen. */
    have: number;
    /** Cuántos dispositivos tuyos hay (los activos). */
    of: number;
    /** Los que no lo tienen. */
    missing: MissingDevice[];
  };
  /** **La casa**: las otras personas que ya lo tienen (y las que no). */
  house: {
    /** Cuántas personas de la casa lo tienen. */
    have: number;
    /** Cuántas personas hay en la casa (sin quien pregunta). */
    of: number;
    /** Las que no lo tienen. */
    missing: string[];
  };
  /** Si el cambio ya es **definitivo** (no puede cambiar ni contar ni estar rechazado). */
  final: boolean;
}

/** Un dispositivo tuyo, tal y como lo ve el dispositivo donde estás. */
export interface DeviceInfo {
  /** El `deviceId` del dispositivo. */
  deviceId: string;
  /** El nombre del dispositivo. */
  name: string;
  /** Cuándo se supo de él por última vez (en ISO). */
  lastSeen: string;
  /** Los eventos que le faltan (los que tienes tú y él no). */
  behind: number;
  /** Los eventos que tiene y a ti te faltan. */
  ahead: number;
  /** Si es este mismo dispositivo. */
  self: boolean;
}

/** Los dispositivos de otra persona de la casa: lo más reciente de cualquiera. */
export interface HouseDevice {
  /** La persona (su `personId`). */
  personId: string;
  /** Cuándo se supo de sus dispositivos por última vez (en ISO), o `null`. */
  lastSeen: string | null;
}

/**
 * El texto de un resumen: `"v2|<libro>|<json>"`.
 *
 * El JSON lleva el `device`, el `name`, el `at` y las versiones. La marca
 * ("v2") está delante para que el texto viejo (que solo llevaba las versiones)
 * se siga entendiendo.
 */
export function formatSummary(book: string, resumen: DeviceSummary): string {
  // Las dos claves nuevas (la versión de la app y el nivel del protocolo) solo
  // van si las hay: un resumen sin ellas es de una versión anterior a esta (y
  // se sigue entendiendo igual).
  const datos: Record<string, unknown> = {
    device: resumen.device,
    person: resumen.person,
    name: resumen.name,
    at: resumen.at,
    versions: resumen.versions,
  };
  if (resumen.app !== undefined) datos["app"] = resumen.app;
  if (resumen.proto !== undefined) datos["proto"] = resumen.proto;
  return `${VERSION_RESUMEN}|${book}|${JSON.stringify(datos)}`;
}

/**
 * El resumen de un texto del buzón, o `null` si no se entiende.
 *
 * Se entienden los dos formatos: el nuevo (`"v2|<libro>|<json>"`) y el viejo
 * (`"<libro>|<versiones>"`), que no dice de qué dispositivo es.
 *
 * La versión de la app y el nivel del protocolo son **opcionales**: un resumen
 * que no los trae (el viejo, o uno de una versión anterior a esta) se entiende
 * igual, y su nivel de protocolo es **0**.
 *
 * El texto se parte **solo por las dos primeras barras** (y el JSON es lo que
 * queda detrás de la segunda): el nombre del dispositivo es texto libre (lo
 * elige quien instala) y puede llevar barras, y el JSON del resumen también
 * puede llevarlas dentro. Así, lo que escribe `formatSummary` siempre se
 * puede volver a leer.
 */
export function parseSummary(texto: string): { book: string; resumen: DeviceSummary } | null {
  const primera = texto.indexOf("|");
  if (primera < 0) return null;
  const segunda = texto.indexOf("|", primera + 1);
  if (texto.slice(0, primera) === VERSION_RESUMEN) {
    // El formato nuevo: "v2|<libro>|<json>". El JSON es lo que queda detrás
    // de la segunda barra (con las barras que lleve dentro).
    if (segunda < 0) return null;
    const resumen = resumenDeJson(texto.slice(segunda + 1));
    if (resumen === null) return null;
    return { book: texto.slice(primera + 1, segunda), resumen };
  }
  // El formato viejo: "<libro>|<versiones>" (no se sabe de qué dispositivo
  // es). Lo que va detrás de la primera barra son las versiones.
  const versiones = versionesDeJson(texto.slice(primera + 1));
  if (versiones === null) return null;
  return {
    book: texto.slice(0, primera),
    resumen: { device: "", person: "", name: "", at: 0, versions: versiones },
  };
}

/** Las versiones de un JSON en texto, o `null` si no se entienden. */
function versionesDeJson(texto: string): Record<string, number> | null {
  let datos: unknown;
  try {
    datos = JSON.parse(texto);
  } catch {
    return null;
  }
  return versionesDe(datos);
}

/** El resumen de un JSON, o `null` si no se entiende. */
function resumenDeJson(texto: string): DeviceSummary | null {
  let datos: unknown;
  try {
    datos = JSON.parse(texto);
  } catch {
    return null;
  }
  if (typeof datos !== "object" || datos === null || Array.isArray(datos)) return null;
  const device = textoDe(datos, "device");
  const person = textoDe(datos, "person");
  const name = textoDe(datos, "name");
  const at = numeroDe(datos, "at");
  const versiones = versionesDe(Reflect.get(datos, "versions"));
  if (device === null || person === null || name === null || at === null || versiones === null) {
    return null;
  }
  // La versión de la app y el nivel del protocolo: **opcionales** (un resumen
  // viejo no los trae), pero si vienen tienen que valer: si no, el resumen no
  // se entiende (como con los otros campos).
  let app: string | undefined;
  const appCrudo: unknown = Reflect.get(datos, "app");
  if (appCrudo !== undefined) {
    if (typeof appCrudo !== "string") return null;
    app = appCrudo;
  }
  let proto: number | undefined;
  const protoCrudo: unknown = Reflect.get(datos, "proto");
  if (protoCrudo !== undefined) {
    if (typeof protoCrudo !== "number" || !Number.isFinite(protoCrudo)) return null;
    proto = protoCrudo;
  }
  // Las claves que **no** se conocen se ignoran: un resumen con campos de más
  // se entiende (es lo que permite que una versión más nueva hable con esta).
  const resumen: DeviceSummary = { device, person, name, at, versions: versiones };
  if (app !== undefined) resumen.app = app;
  if (proto !== undefined) resumen.proto = proto;
  return resumen;
}

/** Las versiones de un JSON, o `null` si no se entienden. */
function versionesDe(valor: unknown): Record<string, number> | null {
  if (typeof valor !== "object" || valor === null || Array.isArray(valor)) return null;
  const versiones: Record<string, number> = {};
  for (const [clave, seq] of Object.entries(valor)) {
    if (typeof seq !== "number" || !Number.isFinite(seq)) return null;
    versiones[clave] = seq;
  }
  return versiones;
}

/**
 * Los dispositivos que se conocen de un libro: los que han mandado un resumen
 * y los que han escrito algún evento.
 *
 * De los que solo han escrito eventos se sabe que existen, pero **no** qué
 * tienen: sus versiones no se conocen, así que no cuentan (no están en los
 * dispositivos activos).
 */
export function knownDevices(estados: StoredDevice[], eventos: Event[]): KnownDevice[] {
  /** Los conocidos, por `deviceId`. */
  const conocidos = new Map<string, KnownDevice>();
  for (const estado of estados) {
    conocidos.set(estado.deviceId, {
      personId: estado.personId,
      deviceId: estado.deviceId,
      name: estado.name,
      versions: { ...estado.versions },
      at: estado.at,
      tieneResumen: true,
    });
  }
  for (const evento of eventos) {
    const conocido = conocidos.get(evento.device);
    if (conocido === undefined) {
      // Un dispositivo que ha escrito algo pero del que no ha llegado ningún
      // resumen: se sabe que existe, pero **no** qué tiene.
      conocidos.set(evento.device, {
        personId: evento.author,
        deviceId: evento.device,
        name: "",
        versions: {},
        at: evento.at,
        tieneResumen: false,
      });
      continue;
    }
    // La última señal del dispositivo: su último resumen o su último evento.
    if (evento.at > conocido.at) conocido.at = evento.at;
  }
  return [...conocidos.values()];
}

/**
 * Los dispositivos **activos**: los de alguien que es miembro del libro ahora
 * y que ha dado señales en los últimos 60 días.
 *
 * Un dispositivo del que **nunca** ha llegado un resumen **no se conoce**: se
 * sabe que existe (ha escrito algo), pero no se sabe qué tiene, así que no
 * cuenta (ni sale en las columnas ni bloquea el «definitivo»). Es el límite
 * del «definitivo»: de un dispositivo desconocido puede llegar todavía un
 * suceso anterior.
 *
 * `suspect` dice si la hora del dispositivo es sospechosa: con una hora
 * sospechosa **no** se descarta ningún dispositivo (se espera más, nunca menos:
 * un dispositivo que quizá sigue vivo no puede dejar de contar).
 */
export function activeDevices(
  conocidos: KnownDevice[],
  miembros: string[],
  now: number,
  suspect?: boolean,
): KnownDevice[] {
  const enLaCasa = new Set(miembros);
  return conocidos.filter((conocido) => {
    // Sin resumen no se sabe qué tiene: el dispositivo no se conoce.
    if (!conocido.tieneResumen) return false;
    if (!enLaCasa.has(conocido.personId)) return false;
    // Con la hora sospechosa no se descarta ninguno: se espera más.
    if (suspect === true) return true;
    // Un reloj desajustado no deja de cuenta al dispositivo: si su resumen
    // dice que está en el futuro, sigue activo.
    return now - conocido.at <= ACTIVO;
  });
}

/** Si las versiones cubren el evento (si el dispositivo ya lo tiene). */
export function covers(versions: Record<string, number>, evento: Event): boolean {
  return (versions[versionKey(evento)] ?? 0) >= evento.seq;
}

/**
 * Cuántos eventos le faltan a un dispositivo y cuántos tiene que este no tiene.
 *
 * `behind` son los eventos que este tiene y el otro no (según el resumen del
 * otro) y `ahead` los que el otro tiene y este no.
 */
export function behindAhead(
  mias: Record<string, number>,
  suyas: Record<string, number>,
): { behind: number; ahead: number } {
  let behind = 0;
  for (const [clave, seq] of Object.entries(mias)) {
    const suyo = suyas[clave] ?? 0;
    if (seq > suyo) behind += seq - suyo;
  }
  let ahead = 0;
  for (const [clave, seq] of Object.entries(suyas)) {
    const mio = mias[clave] ?? 0;
    if (seq > mio) ahead += seq - mio;
  }
  return { behind, ahead };
}

/**
 * Hasta dónde ha llegado un cambio: los dispositivos de quien pregunta y las
 * otras personas de la casa, por separado, y si ya es definitivo.
 *
 * `conocidos` son los dispositivos que se conocen del libro, `miembros` los
 * miembros de la casa ahora y `misVersiones` las versiones de este dispositivo.
 */
export function delivery(params: {
  /** El evento del que se pregunta. */
  evento: Event;
  /** Los dispositivos que se conocen del libro. */
  conocidos: KnownDevice[];
  /** Los miembros de la casa ahora (sus `personId`). */
  miembros: string[];
  /** La persona que pregunta (su `personId`). */
  yo: string;
  /** Las versiones de este dispositivo. */
  misVersiones: Record<string, number>;
  /** El reloj de la consulta. */
  now: number;
  /**
   * Si la hora del dispositivo es sospechosa (no se fía de ella).
   *
   * Con una hora sospechosa no se descarta ningún dispositivo: se espera más.
   */
  suspect?: boolean;
}): EventDelivery {
  const { evento, conocidos, miembros, yo, misVersiones, now } = params;
  const activos = activeDevices(conocidos, miembros, now, params.suspect);

  // **Tus dispositivos**: los activos de quien pregunta (este incluido).
  const mios = activos.filter((conocido) => conocido.personId === yo);
  const conEl = mios.filter((conocido) => covers(conocido.versions, evento));
  const sinEl = mios.filter((conocido) => !covers(conocido.versions, evento));

  // **La casa**: las otras personas (una lo tiene si lo tiene uno de sus
  // dispositivos activos).
  const otros = miembros.filter((persona) => persona !== yo);
  const loTienen = otros.filter((persona) =>
    activos.some((conocido) => conocido.personId === persona && covers(conocido.versions, evento))
  );
  const noLoTienen = otros.filter((persona) => !loTienen.includes(persona));

  return {
    mine: {
      have: conEl.length,
      of: mios.length,
      missing: sinEl.map((conocido) => ({
        deviceId: conocido.deviceId,
        name: conocido.name,
        lastSeen: new Date(conocido.at).toISOString(),
      })),
    },
    house: {
      have: loTienen.length,
      of: otros.length,
      missing: noLoTienen,
    },
    // **Definitivo**: todos los dispositivos activos lo tienen y este tiene
    // todo lo que ellos dicen que existe. Un dispositivo del que nunca ha
    // llegado un resumen no se conoce, así que no bloquea (es el límite del
    // «definitivo»).
    final: activos.every((conocido) =>
      covers(conocido.versions, evento) && loTengoTodo(misVersiones, conocido.versions)
    ),
  };
}

/**
 * Si este dispositivo tiene todo lo que el resumen del otro dice que existe.
 *
 * Sus versiones tienen que ser mayores o iguales en cada autor y dispositivo.
 */
function loTengoTodo(mias: Record<string, number>, suyas: Record<string, number>): boolean {
  for (const [clave, seq] of Object.entries(suyas)) {
    if ((mias[clave] ?? 0) < seq) return false;
  }
  return true;
}

/** Un texto de un JSON, o `null` si no es una cadena. */
function textoDe(datos: unknown, campo: string): string | null {
  if (typeof datos !== "object" || datos === null) return null;
  const valor: unknown = Reflect.get(datos, campo);
  return typeof valor === "string" ? valor : null;
}

/** Un número de un JSON, o `null` si no es un número. */
function numeroDe(datos: unknown, campo: string): number | null {
  if (typeof datos !== "object" || datos === null) return null;
  const valor: unknown = Reflect.get(datos, campo);
  return typeof valor === "number" && Number.isFinite(valor) ? valor : null;
}

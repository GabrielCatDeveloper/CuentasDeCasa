// La sesión de la app: el almacén del dispositivo, la cuenta y el cliente local.
//
// Los estados son los del dispositivo, no los de un servidor:
// - «sin cuenta»: el dispositivo no tiene identidad (hay que crear la cuenta o
//   entrar con el archivo de recuperación);
// - «bloqueada»: hay identidad, pero la clave de persona no está en memoria (hay
//   que poner la contraseña);
// - «abierta»: desbloqueada, con el cliente local listo.
import {
  type Account,
  CORE_PROTOCOL,
  createAccount,
  type CreateAccountInput,
  createLocalClient,
  type LocalClient,
  lock,
  type PopdataClient,
  recoveryFile,
  unlock,
} from "@core";
import { createContext, type ReactNode, useContext, useEffect, useMemo, useState } from "react";
import { IndexedDbStore } from "./almacen/indexeddb.ts";

export type EstadoSesion =
  | { tipo: "cargando" }
  | { tipo: "sinCuenta" }
  | { tipo: "bloqueada"; nombre: string | null }
  /** Recién creada: falta ofrecer el archivo de recuperación. */
  | { tipo: "archivo"; cuenta: Account; cliente: LocalClient; archivo: string }
  | { tipo: "abierta"; cuenta: Account; cliente: LocalClient };

/**
 * Popdata, de momento sin red.
 *
 * `createAccount` registra el dispositivo en popdata, pero el cliente de popdata
 * necesita las claves de la persona, que se crean dentro de `createAccount`.
 * Cómo se juntan las dos cosas es de L7 (punta a punta con tres dispositivos):
 * hasta entonces la app trabaja en un dispositivo solo, sin sincronizar.
 */
const popdataSinRed = { connect: async () => {} } as unknown as PopdataClient;

interface Sesion {
  estado: EstadoSesion;
  almacen: IndexedDbStore | null;
  /**
   * La versión publicada que obliga a actualizar (si la hay): sale la pantalla
   * entera de «Actualización necesaria» y no se ve la app.
   */
  actualizacionRequerida: { version: string } | null;
  crearCuenta(datos: Omit<CreateAccountInput, "invite">): Promise<void>;
  desbloquear(contrasena: string): Promise<void>;
  bloquear(): Promise<void>;
  /** Después de ofrecer el archivo de recuperación: a la app. */
  entrar(): void;
  /** Borra todo lo de la app en este dispositivo y vuelve al principio. */
  borrarTodo(): Promise<void>;
}

const ContextoSesion = createContext<Sesion | null>(null);

/**
 * La versión de esta app (la de `app/package.json`).
 *
 * Con ella se compara la versión publicada (la del `version.json`): si la
 * publicada es mayor y obliga a actualizar, la app no se puede usar.
 */
const VERSION_APP = "0.1.0";

/**
 * Si una versión publicada es **mayor** que la de esta app.
 *
 * Se comparan **por partes** (números separados por puntos, de tres partes como
 * máximo; una parte que no es un número vale `0`): así «0.10.0» es mayor que
 * «0.9.0» (si se compararan como texto, no).
 */
function versionMayor(publicada: string, propia: string): boolean {
  const partes = (version: string) => {
    const numeros = version.split(".").slice(0, 3).map((parte) => {
      const numero = Number.parseInt(parte, 10);
      return Number.isFinite(numero) ? numero : 0;
    });
    // Siempre tres partes: las que falten valen `0`.
    return [0, 1, 2].map((i) => numeros[i] ?? 0);
  };
  const a = partes(publicada);
  const b = partes(propia);
  for (let i = 0; i < 3; i++) {
    if (a[i] !== b[i]) return a[i] > b[i];
  }
  return false;
}

/**
 * Si una versión publicada es **menor** que la de esta app.
 *
 * Lo publicado más viejo que la app es una caché o una publicación a medias: **no** se confirma nada
 * (ni se quita lo que había).
 */
function versionMenor(publicada: string, propia: string): boolean {
  // La comparación es la misma que la de `versionMayor`, pero al revés: si la de esta app es mayor que
  // la publicada, la publicada es menor (y si son iguales, no es menor).
  return versionMayor(propia, publicada);
}

/**
 * Si un texto es una versión con forma `N.N.N` (tres números separados por puntos).
 *
 * `0.1.0` sí; `0.1` no; `0.1.0-beta` no; `` (vacío) no.
 */
function versionConForma(texto: string): boolean {
  return /^\d+\.\d+\.\d+$/.test(texto);
}

/**
 * La hora del servidor de una respuesta (la cabecera `Date`), en milisegundos.
 *
 * Es la **única** hora que usa esta épica: la del dispositivo puede estar muy mal (hay ordenadores
 * con la pila de la BIOS gastada que arrancan en el año 2000).
 *
 * `null` si la cabecera **no está** o **no se entiende** (la lectura **no vale**).
 */
function horaDelServidor(respuesta: Response): number | null {
  const cabeza = respuesta.headers.get("Date");
  // Sin cabecera `Date` no se sabe qué hora es: la lectura no vale.
  if (cabeza === null) return null;
  const milisegundos = Date.parse(cabeza);
  // Una fecha que no se entiende tampoco vale (`Date.parse` entiende el formato de HTTP).
  if (Number.isNaN(milisegundos)) return null;
  return milisegundos;
}

/** El cliente local de la cuenta, con las casas que conoce el dispositivo ya cargadas. */
async function abrirCliente(almacen: IndexedDbStore, cuenta: Account): Promise<LocalClient> {
  const cliente = createLocalClient({ store: almacen, person: cuenta.person });
  // El cliente lleva en memoria qué casas conoce: se le dicen las que hay
  // apuntadas (al pedir una, la apunta).
  for (const houseId of await almacen.casasConocidas()) {
    await cliente.houses.get(houseId).catch(() => undefined);
  }
  // Al abrir la sesión se comprueba si la app está al día (así el núcleo sabe
  // qué se puede descartar).
  await confirmarElAlDia(cliente);
  return conCasasApuntadas(cliente, almacen);
}

/**
 * Lee el `version.json` y le dice al cliente si la app está al día (o que lo
 * olvide).
 *
 * **No da nada por supuesto**: la lectura solo vale si trae la **hora del servidor** (la cabecera
 * `Date`), una `version` con forma `N.N.N` y un `proto` que sea un entero ≥ 1. Si falta cualquiera de
 * las tres (o no se entiende), **no se hace nada**.
 *
 * - Si lo publicado es **más nuevo** (la `version` o el `proto`): `clearUpToDate` (ya no está al día).
 * - Si lo publicado es **más viejo** (la `version` o el `proto`): **no se hace nada** (lo publicado es
 *   más viejo que la propia app: una caché o una publicación a medias).
 * - Si las dos **coinciden**: `confirmUpToDate` (con la hora del servidor, nunca la del dispositivo).
 * - **Sin conexión**, con un error o con un `version.json` que **no** se entiende: **no** se
 *   hace **nada** (y **no** se borra lo que ya estaba confirmado).
 */
async function confirmarElAlDia(cliente: LocalClient): Promise<void> {
  try {
    const respuesta = await fetch(`/version.json?t=${Math.random().toString(36).slice(2)}`, {
      // Sin caché: ni la del navegador, ni la de un proxy, ni la del service
      // worker (UI5): el `version.json` **tiene** que ir siempre a la red, o la
      // app se cree al día con una copia vieja.
      cache: "no-store",
    });
    if (!respuesta.ok) return;
    const datos: unknown = await respuesta.json();
    if (!esObjeto(datos)) return;
    // La **hora del servidor** (la cabecera `Date` de la respuesta): la única hora que se usa (la del
    // dispositivo puede estar muy mal). Sin ella la lectura **no vale**.
    const serverAt = horaDelServidor(respuesta);
    if (serverAt === null) return;
    // La hora del servidor es la **buena**: el reloj del dispositivo la corrige
    // (y avisa si no se puede fiar de ella). Se le dice al cliente antes de
    // mirar la versión: la hora vale lo mismo se esté o no al día.
    await cliente.reloj.setServerAt(serverAt);
    // La **forma**: la `version` tiene que ser un texto con forma `N.N.N` y el `proto` un entero ≥ 1.
    // Si no lo es (o si falta), la lectura **no vale**: no se confirma nada (ni se quita lo confirmado).
    if (typeof datos.version !== "string" || !versionConForma(datos.version)) return;
    if (typeof datos.proto !== "number" || !Number.isInteger(datos.proto) || datos.proto < 1) return;
    const version = datos.version;
    const proto = datos.proto;
    // Lo publicado es **más nuevo** que esta app: esta app ya no está al día.
    if (versionMayor(version, VERSION_APP) || proto > CORE_PROTOCOL) {
      await cliente.compat.clearUpToDate();
      return;
    }
    // Lo publicado es **más viejo** que esta app: no se confirma nada (ni se quita lo que había).
    if (versionMenor(version, VERSION_APP) || proto < CORE_PROTOCOL) return;
    // Las dos **coinciden**: la app está al día (con la hora del servidor, no con la del dispositivo).
    await cliente.compat.confirmUpToDate({ version, proto, serverAt });
  } catch {
    // Sin conexión (o un `version.json` que no se entiende): no se confirma nada
    // y no se borra lo que ya estaba confirmado.
  }
}

/** Si un valor es un objeto (con lo que se puede leer de él). */
function esObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === "object" && valor !== null && !Array.isArray(valor);
}

/** El cliente, pero apuntando en el almacén cada casa que se crea o en la que se entra. */
function conCasasApuntadas(cliente: LocalClient, almacen: IndexedDbStore): LocalClient {
  const houses = {
    ...cliente.houses,
    create: async (nombre: string) => {
      const casa = await cliente.houses.create(nombre);
      await almacen.conoceCasa(casa.id);
      return casa;
    },
  };
  return { ...cliente, houses };
}

export function ProveedorSesion({ children }: { children: ReactNode }) {
  const [almacen, setAlmacen] = useState<IndexedDbStore | null>(null);
  const [estado, setEstado] = useState<EstadoSesion>({ tipo: "cargando" });
  /** El cliente local de la sesión abierta (si lo hay): el que tiene el reloj. */
  const cliente = estado.tipo === "abierta" || estado.tipo === "archivo" ? estado.cliente : null;
  const [actualizacionRequerida, setActualizacionRequerida] = useState<{ version: string } | null>(
    null,
  );

  /**
   * El `version.json` de donde se publica la app: se consulta al arrancar y
   * cada hora.
   *
   * Si dice `required` y su versión es mayor que la de esta app, hay que
   * actualizar (sale la pantalla de «Actualización necesaria»). Sin conexión
   * **no se sabe** (para eso está el `book_requires`, que llega de los demás
   * al sincronizar): así que si la petición falla, no pasa nada.
   *
   * Y la cabecera `Date` de la respuesta es la **hora del servidor**: se le dice
   * al cliente (que corrige su reloj con ella). Así el reloj del dispositivo se
   * va corrigiendo solo aunque derive.
   */
  useEffect(() => {
    let vivo = true;
    const consulta = async () => {
      try {
        const respuesta = await fetch(`/version.json?t=${Math.random().toString(36).slice(2)}`, {
          // Sin caché: ni la del navegador, ni la de un proxy, ni la del service
          // worker (UI5): el `version.json` **tiene** que ir siempre a la red, o la
          // app se cree al día con una copia vieja.
          cache: "no-store",
        });
        if (!respuesta.ok) return;
        // La hora del servidor (la cabecera `Date`): la buena.
        const serverAt = horaDelServidor(respuesta);
        if (serverAt !== null && vivo && cliente !== null) {
          await cliente.reloj.setServerAt(serverAt);
        }
        const datos = await respuesta.json() as { version?: string; required?: boolean };
        if (datos.required !== true) return;
        const version = String(datos.version ?? "");
        if (!versionMayor(version, VERSION_APP)) return;
        if (vivo) setActualizacionRequerida({ version });
      } catch {
        // Sin conexión no se avisa de nada: la app sigue como estaba.
      }
    };
    void consulta();
    const reloj = setInterval(() => void consulta(), 3_600_000);
    return () => {
      vivo = false;
      clearInterval(reloj);
    };
  }, [cliente]);

  useEffect(() => {
    let vivo = true;
    (async () => {
      const a = await IndexedDbStore.abrir();
      const identidad = await a.loadIdentity();
      if (!vivo) return;
      setAlmacen(a);
      setEstado(
        identidad === null ? { tipo: "sinCuenta" } : { tipo: "bloqueada", nombre: await a.nombre() },
      );
    })();
    return () => {
      vivo = false;
    };
  }, []);

  const sesion = useMemo<Sesion>(() => ({
    estado,
    almacen,
    actualizacionRequerida,
    async crearCuenta(datos) {
      if (almacen === null) return;
      // La invitación de popdata llega en el enlace de la beta; sin red no se usa.
      const cuenta = await createAccount({ ...datos, invite: "" }, {
        store: almacen,
        popdata: popdataSinRed,
      });
      await almacen.guardaNombre(cuenta.name);
      // El archivo se hace ahora, que se tiene la contraseña: luego no está.
      const archivo = recoveryFile(datos.password, [], { store: almacen });
      setEstado({
        tipo: "archivo",
        cuenta,
        cliente: await abrirCliente(almacen, cuenta),
        archivo,
      });
    },
    entrar() {
      if (estado.tipo === "archivo") {
        setEstado({ tipo: "abierta", cuenta: estado.cuenta, cliente: estado.cliente });
      }
    },
    async desbloquear(contrasena) {
      if (almacen === null) return;
      const cuenta = await unlock(contrasena, { store: almacen });
      setEstado({ tipo: "abierta", cuenta, cliente: await abrirCliente(almacen, cuenta) });
    },
    async borrarTodo() {
      if (almacen === null) return;
      // Fuera las pantallas primero: si no, alguna aún leería del almacén mientras se cierra.
      setEstado({ tipo: "cargando" });
      await new Promise((r) => setTimeout(r, 0));
      await almacen.borrarTodo();
      // Lo que la app guarda fuera de IndexedDB (el idioma y la casa abierta).
      for (const clave of Object.keys(localStorage)) {
        if (clave.startsWith("cuentasdecasa.")) localStorage.removeItem(clave);
      }
      window.location.hash = "";
      window.location.reload();
    },
    async bloquear() {
      if (almacen === null) return;
      await lock({ store: almacen });
      setEstado({ tipo: "bloqueada", nombre: await almacen.nombre() });
    },
  }), [estado, almacen, actualizacionRequerida]);

  return <ContextoSesion.Provider value={sesion}>{children}</ContextoSesion.Provider>;
}

export function useSesion(): Sesion {
  const sesion = useContext(ContextoSesion);
  if (sesion === null) throw new Error("useSesion fuera de ProveedorSesion");
  return sesion;
}

/** La cuenta y el cliente; solo en las pantallas de dentro (con la sesión abierta). */
export function useAbierta(): { cuenta: Account; cliente: LocalClient } {
  const { estado } = useSesion();
  if (estado.tipo !== "abierta") throw new Error("la sesión no está abierta");
  return estado;
}

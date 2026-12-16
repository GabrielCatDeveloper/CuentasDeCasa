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
 * - Si la versión publicada **no** es mayor que la de esta app: `confirmUpToDate`.
 * - Si la versión publicada **es** mayor: `clearUpToDate` (ya no está al día).
 * - **Sin conexión**, con un error o con un `version.json` que **no** se entiende: **no** se
 *   hace **nada** (y **no** se borra lo que ya estaba confirmado).
 */
async function confirmarElAlDia(cliente: LocalClient): Promise<void> {
  try {
    const respuesta = await fetch("/version.json");
    if (!respuesta.ok) return;
    const datos: unknown = await respuesta.json();
    if (!esObjeto(datos)) return;
    // Un `version.json` con los campos de otro tipo no se entiende: no se
    // confirma nada (ni se borra lo que ya estaba confirmado).
    if (datos.version !== undefined && typeof datos.version !== "string") return;
    if (datos.proto !== undefined && typeof datos.proto !== "number") return;
    const version = String(datos.version ?? "");
    const proto = typeof datos.proto === "number" ? datos.proto : 0;
    if (versionMayor(version, VERSION_APP)) {
      // La publicada es mayor: esta app ya no está al día.
      await cliente.compat.clearUpToDate();
      return;
    }
    await cliente.compat.confirmUpToDate({ version, proto });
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
   */
  useEffect(() => {
    let vivo = true;
    const consulta = async () => {
      try {
        const respuesta = await fetch("/version.json");
        if (!respuesta.ok) return;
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
  }, []);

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

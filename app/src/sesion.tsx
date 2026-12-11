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
  crearCuenta(datos: Omit<CreateAccountInput, "invite">): Promise<void>;
  desbloquear(contrasena: string): Promise<void>;
  bloquear(): Promise<void>;
  /** Después de ofrecer el archivo de recuperación: a la app. */
  entrar(): void;
  /** Borra todo lo de la app en este dispositivo y vuelve al principio. */
  borrarTodo(): Promise<void>;
}

const ContextoSesion = createContext<Sesion | null>(null);

/** El cliente local de la cuenta, con las casas que conoce el dispositivo ya cargadas. */
async function abrirCliente(almacen: IndexedDbStore, cuenta: Account): Promise<LocalClient> {
  const cliente = createLocalClient({ store: almacen, person: cuenta.person });
  // El cliente lleva en memoria qué casas conoce: se le dicen las que hay
  // apuntadas (al pedir una, la apunta).
  for (const houseId of await almacen.casasConocidas()) {
    await cliente.houses.get(houseId).catch(() => undefined);
  }
  return conCasasApuntadas(cliente, almacen);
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
  }), [estado, almacen]);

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

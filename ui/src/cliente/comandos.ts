// Los 22 comandos de F1: la frontera de la interfaz con el backend.
//
// Cada comando es una función que **llama** al backend y **devuelve** lo que
// vuelve. **Ninguno calcula nada**: ni una cifra, ni un reparto, ni un
// formato. Los importes llegan ya calculados (`Importe`: el número y su
// texto) y se pintan tal cual.

import { llamar } from "./llamar";
import type {
  AccionDisponible,
  Cargo,
  Casa,
  Gasto,
  Miembro,
  NuevoGasto,
  PorcentajeDeEntrada,
  RepartoDeEntrada,
  RepartoDelMes,
} from "./tipos";

/// Los 22 comandos de F1, con sus entradas y sus salidas exactas.
///
/// Cada uno es una función que **llama** al backend y **devuelve** lo que
/// vuelve. **Ninguno calcula nada**.
export const comandos = {
  crear_casa: (name: string) => llamar<Casa>("crear_casa", { name }),
  listar_casas: () => llamar<Casa[]>("listar_casas"),
  obtener_casa: (house_id: string) => llamar<Casa>("obtener_casa", { house_id }),
  renombrar_casa: (house_id: string, name: string) =>
    llamar<Casa>("renombrar_casa", { house_id, name }),
  cambiar_reparto_casa: (
    house_id: string,
    fixed_split?: string,
    variable_split?: string,
  ) => llamar<Casa>("cambiar_reparto_casa", { house_id, fixed_split, variable_split }),
  cambiar_porcentajes_casa: (house_id: string, shares: PorcentajeDeEntrada[] | null) =>
    llamar<Casa>("cambiar_porcentajes_casa", { house_id, shares }),
  listar_miembros: (house_id: string) => llamar<Miembro[]>("listar_miembros", { house_id }),
  añadir_miembro: (house_id: string, name: string) =>
    llamar<Miembro>("añadir_miembro", { house_id, name }),
  actualizar_miembro: (house_id: string, person_id: string, name: string) =>
    llamar<Miembro>("actualizar_miembro", { house_id, person_id, name }),
  cambiar_participacion: (
    house_id: string,
    person_id: string,
    participates: boolean,
  ) => llamar<Miembro>("cambiar_participacion", { house_id, person_id, participates }),
  quitar_miembro: (house_id: string, person_id: string) =>
    llamar<void>("quitar_miembro", { house_id, person_id }),

  listar_gastos: (house_id: string, categoria?: string, activo?: boolean) =>
    llamar<Gasto[]>("listar_gastos", { house_id, categoria, activo }),
  obtener_gasto: (house_id: string, expense_id: string) =>
    llamar<Gasto>("obtener_gasto", { house_id, expense_id }),
  crear_gasto: (house_id: string, gasto: NuevoGasto) =>
    llamar<Gasto>("crear_gasto", { house_id, gasto }),
  actualizar_gasto: (house_id: string, expense_id: string, gasto: NuevoGasto) =>
    llamar<Gasto>("actualizar_gasto", { house_id, expense_id, gasto }),
  cambiar_reparto_gasto: (
    house_id: string,
    expense_id: string,
    allocations: RepartoDeEntrada[],
  ) => llamar<Gasto>("cambiar_reparto_gasto", { house_id, expense_id, allocations }),
  dejar_gasto: (house_id: string, expense_id: string) =>
    llamar<Gasto>("dejar_gasto", { house_id, expense_id }),
  quitar_gasto: (house_id: string, expense_id: string) =>
    llamar<void>("quitar_gasto", { house_id, expense_id }),

  listar_cargos: (house_id: string, period: string) =>
    llamar<Cargo[]>("listar_cargos", { house_id, period }),
  obtener_cargo: (house_id: string, charge_id: string) =>
    llamar<Cargo>("obtener_cargo", { house_id, charge_id }),
  reparto_del_mes: (house_id: string, period: string) =>
    llamar<RepartoDelMes>("reparto_del_mes", { house_id, period }),
  acciones_disponibles: (house_id: string, objeto: string, accion: string) =>
    llamar<AccionDisponible[]>("acciones_disponibles", { house_id, objeto, accion }),
};

// Los tipos que cruzan la interfaz: los que la interfaz pinta y los que
// devuelve cada comando.
//
// Los nombres y los campos son los del contrato (`docs/uml/F0/backend.md` §6,
// y las entradas en `docs/uml/F1/backend.md` §3.3) y no cambian: son la
// frontera entre la interfaz y el backend.
//
// Reglas del contrato que se ven aquí: todo importe cruza como `Importe` (el
// número **y** su texto), todo periodo cruza como `String` "YYYY-MM" y todo
// id cruza como `String`.

/** El importe que cruza la interfaz: el número y su texto. */
export interface Importe {
  cents: number;
  text: string;
}

/** Un porcentaje de la casa. */
export interface Porcentaje {
  person_id: string;
  percent: number;
}

/** La casa. */
export interface Casa {
  house_id: string;
  name: string;
  fixed_split: string;
  variable_split: string;
  /** `null` = a partes iguales exactas. */
  shares: Porcentaje[] | null;
  own_only: boolean;
}

/** Una persona de la casa. */
export interface Miembro {
  person_id: string;
  name: string;
  role: string;
  participates: boolean;
  is_treasurer: boolean;
  joined_at: string;
}

/** Un reparto por pesos. */
export interface RepartoItem {
  person_id: string;
  weight: number;
}

/** Un responsable del gasto. */
export interface Responsable {
  person_id: string;
  name?: string;
  status: string;
}

/** El gasto. */
export interface Gasto {
  expense_id: string;
  name: string;
  category: string;
  amount: Importe;
  frequency: string;
  start_period: string;
  active: boolean;
  split: string;
  allocations: RepartoItem[];
  responsible_mode: string;
  responsibles: Responsable[];
  estimate_min?: Importe | null;
  estimate_max?: Importe | null;
}

/** Una parte de un cargo. */
export interface ParteCargo {
  person_id: string;
  weight: number;
  amount: Importe;
}

/** El cargo de un mes. */
export interface Cargo {
  charge_id: string;
  expense_id?: string;
  period: string;
  name: string;
  category: string;
  amount: Importe;
  status: string;
  shares: ParteCargo[];
}

/** Lo que le toca a cada persona en un mes, con el desglose por concepto. */
export interface RepartoDelMes {
  period: string;
  /**
   * El total del mes: lo previsto, ya calculado por el backend.
   *
   * Viene `null` cuando el mes **no tiene cargos** (la lista `personas` llega
   * vacía y la pantalla pinta su estado vacío, sin cifra).
   */
  total?: Importe | null;
  personas: LineaPersona[];
}

/** Una línea por persona que participa. */
export interface LineaPersona {
  person_id: string;
  name: string;
  total: Importe;
  conceptos: LineaConcepto[];
}

/** El desglose: de qué gasto viene el importe. */
export interface LineaConcepto {
  expense_id: string;
  name: string;
  amount: Importe;
}

/** Qué se puede hacer con una cosa de la casa, y qué no, con el motivo. */
export interface AccionDisponible {
  accion: string;
  habilitada: boolean;
  motivo?: string;
}

/** Un campo señalado por un error. */
export interface DetalleDeCampo {
  campo: string;
  mensaje: string;
}

/** El error que cruza la interfaz. Es el **único** que ve. */
export interface ErrorDeDominio {
  code: string;
  message: string;
  campos?: DetalleDeCampo[];
}

// ------------------------------------------------------------------
// Las entradas: lo que la interfaz **manda**.
//
// Las **salidas** de arriba van en snake_case, que es como las serializa el
// backend. Las **entradas** de abajo van en camelCase: el backend las
// deserializa con `#[serde(rename_all = "camelCase")]` (`PorcentajeDeEntrada`,
// `RepartoDeEntrada`, `ResponsableDeEntrada` y `GastoDeEntrada` en
// `crates/cdc-app/src/comandos.rs`), así que en el cable piden `personId`,
// `startPeriod`, `estimateMin` y `expenseId`.
//
// Los argumentos de **primer nivel** de cada comando sí van en snake_case:
// esos los declara el comando con `#[tauri::command(rename_all =
// "snake_case")]`.
// ------------------------------------------------------------------

/** Una fila de porcentajes que **entra**: `{personId, percent}`. */
export interface PorcentajeDeEntrada {
  personId: string;
  percent: number;
}

/** Un reparto por pesos que **entra**: `{personId, weight}`. */
export interface RepartoDeEntrada {
  personId: string;
  weight: number;
}

/** Un responsable que **entra**: `{personId, name?}`. */
export interface ResponsableDeEntrada {
  personId: string;
  name?: string;
}

/**
 * El gasto que entra: los campos del gasto **que se escriben**.
 *
 * Es la entrada de `crear_gasto` y de `actualizar_gasto`. No lleva
 * `responsible_mode`: lo deriva el plegado (duda F1-D29).
 */
export interface NuevoGasto {
  expenseId?: string;
  category: string;
  name: string;
  /** El importe **como texto tecleado**: lo parsea el backend. */
  importe: string;
  frequency: string;
  startPeriod: string;
  allocations?: RepartoDeEntrada[];
  responsibles?: ResponsableDeEntrada[];
  estimateMin?: string;
  estimateMax?: string;
  split?: string;
}

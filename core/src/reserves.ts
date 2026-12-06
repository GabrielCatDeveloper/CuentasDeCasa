import type { Http } from "./http.ts";
import type { Reserve } from "./types.ts";

/** Los datos con los que se crea una reserva. */
export interface ReserveInput {
  /** El gasto del que sale la reserva; si no viene, la reserva es libre. */
  expenseId?: string;
  /** El nombre: si viene un gasto, sale de él; si no, hay que darlo. */
  name?: string;
  /** El objetivo: si viene un gasto, sale de él; si no, hay que darlo. */
  targetCents?: number;
}

/** Los datos con los que se aparta dinero en una reserva. */
export interface ReserveDepositInput {
  amountCents: number;
  /** Una nota sobre el apartado. */
  note?: string;
}

/** Los datos con los que se saca dinero de una reserva para una emergencia. */
export interface ReserveEmergencyInput {
  amountCents: number;
  /** Para qué se sacó: es obligatoria. */
  note: string;
}

export interface ReservesApi {
  /** GET /houses/:houseId/reserves — las reservas del bote. */
  list(houseId: string): Promise<Reserve[]>;
  /** POST /houses/:houseId/reserves — crea una reserva (201). */
  create(houseId: string, input: ReserveInput): Promise<Reserve>;
  /** PATCH /houses/:houseId/reserves/:reserveId — cambia el nombre o el objetivo (200). */
  update(
    houseId: string,
    reserveId: string,
    patch: { name?: string; targetCents?: number },
  ): Promise<Reserve>;
  /** DELETE /houses/:houseId/reserves/:reserveId — borra la reserva (204). */
  remove(houseId: string, reserveId: string): Promise<void>;
  /** POST /houses/:houseId/reserves/:reserveId/deposits — aparta dinero (201). */
  deposit(houseId: string, reserveId: string, input: ReserveDepositInput): Promise<Reserve>;
  /** POST /houses/:houseId/reserves/:reserveId/emergencies — saca dinero (201). */
  emergency(houseId: string, reserveId: string, input: ReserveEmergencyInput): Promise<Reserve>;
}

/**
 * Las reservas del bote: lo que se aparta para los gastos anuales (el IBI, …).
 *
 * Las hace **a mano el tesorero**; verlas puede cualquiera de la casa.
 */
export function reservesApi(http: Http): ReservesApi {
  const base = (houseId: string) => `/houses/${encodeURIComponent(houseId)}/reserves`;
  const reserva = (houseId: string, reserveId: string) =>
    `${base(houseId)}/${encodeURIComponent(reserveId)}`;
  return {
    list: (houseId) => http.request<Reserve[]>("GET", base(houseId)),
    // El cuerpo va entero: el servidor lo valida.
    create: (houseId, input) => http.request<Reserve>("POST", base(houseId), { body: input }),
    update: (houseId, reserveId, patch) =>
      http.request<Reserve>("PATCH", reserva(houseId, reserveId), { body: patch }),
    remove: async (houseId, reserveId) => {
      // El 204 no tiene cuerpo: `Http` devuelve undefined.
      await http.request<void>("DELETE", reserva(houseId, reserveId));
    },
    deposit: (houseId, reserveId, input) =>
      http.request<Reserve>("POST", `${reserva(houseId, reserveId)}/deposits`, { body: input }),
    emergency: (houseId, reserveId, input) =>
      http.request<Reserve>("POST", `${reserva(houseId, reserveId)}/emergencies`, { body: input }),
  };
}

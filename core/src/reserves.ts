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

/** Los datos con los que se registra una devolución. */
export interface RefundInput {
  /** Quién recibe la devolución. */
  userId: string;
  amountCents: number;
  /** Una nota sobre por qué se devuelve. */
  note?: string;
}

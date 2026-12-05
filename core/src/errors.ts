/** Cualquier respuesta no 2xx del servidor, o un fallo de red. */
export class ApiError extends Error {
  readonly status: number; // 0 si no hubo respuesta (red)
  readonly code: string; // el `error` del servidor; "network" o "unexpected" si no lo hay
  readonly details: { field: string; message: string }[]; // [] si no vienen
  readonly retryAfter: number | null; // segundos de Retry-After en un 429; null si no

  constructor(
    status: number,
    code: string,
    message: string,
    details?: ApiError["details"],
    retryAfter?: number | null,
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details ?? [];
    this.retryAfter = retryAfter ?? null;
  }
}

/** ¿Es un ApiError? Si se da un código, además tiene que ser ese. */
export function isApiError(e: unknown, code?: string): e is ApiError {
  return e instanceof ApiError && (code === undefined || e.code === code);
}

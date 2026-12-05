import type { ClientOptions } from "./http.ts";
import { Http } from "./http.ts";

export interface Client {
  readonly http: Http;
  /** GET /health */
  health(): Promise<{ status: "ok"; registration: "invite" | "open" }>;
  /** ¿Hay token guardado? (no comprueba si sigue valiendo) */
  isLoggedIn(): boolean;
  /** Cierra la sesión en este dispositivo: borra el token (no llama al servidor). */
  logout(): void;
}

/** El cliente del núcleo: la API, sin saber de pantallas. */
export function createClient(opts: ClientOptions): Client {
  const http = new Http(opts);
  return {
    http,
    // El estado del servidor es público: no hace falta mandar el token.
    health: () =>
      http.request<{ status: "ok"; registration: "invite" | "open" }>(
        "GET",
        "/health",
        { auth: false },
      ),
    isLoggedIn: () => http.tokens.get() !== null,
    logout: () => http.tokens.set(null),
  };
}

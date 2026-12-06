import type { Http } from "./http.ts";
import type { Me } from "./types.ts";

/** Los datos con los que se crea una cuenta. */
export interface RegisterInput {
  username: string;
  password: string;
  name: string;
  age: number;
  works: boolean;
  /** Los ingresos mensuales en céntimos; hacen falta si trabaja. */
  monthlyIncomeCents?: number;
  /** El token de invitación, si el registro está en beta cerrada. */
  inviteToken?: string;
}

/** Si una invitación vale y, si no vale, por qué no. */
export type InviteCheck =
  | { valid: true; expiresAt: string }
  | { valid: false; reason: "unknown" | "used" | "revoked" | "expired" };

export interface AuthApi {
  /** GET /auth/registration — cómo se registra la cuenta. */
  registration(): Promise<{ mode: "invite" | "open" }>;
  /** GET /auth/invites/:token — si la invitación vale. */
  checkInvite(token: string): Promise<InviteCheck>;
  /** POST /auth/register — crea la cuenta y deja la sesión hecha. */
  register(input: RegisterInput): Promise<Me>;
  /** POST /auth/login — entra y deja la sesión hecha. */
  login(username: string, password: string): Promise<Me>;
}

/** Lo que responde el servidor al comprobar una invitación. */
interface InviteStatus {
  valid: boolean;
  reason?: string;
  expiresAt?: string;
}

/** Las únicas razones por las que una invitación no vale. */
const RAZONES = ["unknown", "used", "revoked", "expired"] as const;

/** La respuesta del servidor, traducida al tipo del núcleo. */
function inviteCheck(estado: InviteStatus): InviteCheck {
  if (estado.valid && estado.expiresAt !== undefined) {
    return { valid: true, expiresAt: estado.expiresAt };
  }
  // Una razón que no se conoce es, para quien pregunta, una invitación desconocida.
  const razon = RAZONES.find((r) => r === estado.reason) ?? "unknown";
  return { valid: false, reason: razon };
}

/** El registro y la entrada: lo que deja la sesión hecha. */
export function authApi(http: Http): AuthApi {
  return {
    registration: () =>
      http.request<{ mode: "invite" | "open" }>("GET", "/auth/registration", { auth: false }),
    checkInvite: async (token) => {
      const estado = await http.request<InviteStatus>(
        "GET",
        `/auth/invites/${encodeURIComponent(token)}`,
        { auth: false },
      );
      return inviteCheck(estado);
    },
    register: async (input) => {
      const sesion = await http.request<{ token: string; user: Me }>("POST", "/auth/register", {
        body: input,
        auth: false,
      });
      // La sesión queda hecha: el token se guarda para las siguientes peticiones.
      http.tokens.set(sesion.token);
      return sesion.user;
    },
    login: async (username, password) => {
      const sesion = await http.request<{ token: string; user: Me }>("POST", "/auth/login", {
        body: { username, password },
        auth: false,
      });
      http.tokens.set(sesion.token);
      return sesion.user;
    },
  };
}

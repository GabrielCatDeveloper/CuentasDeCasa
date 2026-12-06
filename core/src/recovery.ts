import type { Http } from "./http.ts";
import type { Housemate, Me, ResetCheck, ResetLink } from "./types.ts";

export interface RecoveryApi {
  /** GET /me/housemates — la gente con la que se comparte casa. */
  housemates(): Promise<Housemate[]>;
  /** PUT /me/trusted-contact — elige el contacto de confianza. */
  setTrustedContact(userId: string): Promise<Me>;
  /** DELETE /me/trusted-contact — quita el contacto de confianza. */
  clearTrustedContact(): Promise<Me>;
  /** GET /me/trusted-by — quién te ha elegido como contacto de confianza. */
  trustedBy(): Promise<Housemate[]>;
  /** POST /users/:userId/password-reset — el enlace de un solo uso para esa cuenta. */
  createResetLink(userId: string): Promise<ResetLink>;
  /** GET /auth/password-reset/:token — si el enlace vale. */
  checkResetToken(token: string): Promise<ResetCheck>;
  /** POST /auth/password-reset — contraseña nueva con el enlace, y sesión hecha. */
  resetPassword(token: string, password: string): Promise<Me>;
  /** POST /me/recovery-kit — descarga el archivo de recuperación. */
  downloadKit(password: string): Promise<{ filename: string; text: string }>;
  /** POST /auth/recover — contraseña nueva con el código del archivo, y sesión hecha. */
  recover(username: string, recoveryCode: string, newPassword: string): Promise<Me>;
}

/** Lo que responde el servidor al comprobar un enlace de restablecimiento. */
interface ResetStatus {
  valid: boolean;
  username?: string;
  expiresAt?: string;
}

/** Si el servidor no dice el nombre del archivo, este es el de siempre. */
const NOMBRE_POR_DEFECTO = "cuentasdecasa-recuperacion.txt";

/** La respuesta del servidor, traducida al tipo del núcleo. */
function resetCheck(estado: ResetStatus): ResetCheck {
  if (estado.valid && estado.username !== undefined && estado.expiresAt !== undefined) {
    return { valid: true, username: estado.username, expiresAt: estado.expiresAt };
  }
  return { valid: false };
}

/** El nombre del archivo, si el servidor lo manda en `Content-Disposition`. */
function nombreDelArchivo(disposition: string | null): string {
  if (disposition === null) return NOMBRE_POR_DEFECTO;
  const conComillas = /filename="([^"]+)"/.exec(disposition);
  if (conComillas) return conComillas[1];
  const sinComillas = /filename=([^;]+)/.exec(disposition);
  if (sinComillas) return sinComillas[1].trim();
  return NOMBRE_POR_DEFECTO;
}

/** Recuperar la cuenta: con un contacto de confianza o con el archivo de recuperación. */
export function recoveryApi(http: Http): RecoveryApi {
  return {
    housemates: () => http.request<Housemate[]>("GET", "/me/housemates"),
    setTrustedContact: (userId) =>
      http.request<Me>("PUT", "/me/trusted-contact", { body: { userId } }),
    clearTrustedContact: () => http.request<Me>("DELETE", "/me/trusted-contact"),
    trustedBy: () => http.request<Housemate[]>("GET", "/me/trusted-by"),
    createResetLink: (userId) =>
      http.request<ResetLink>("POST", `/users/${encodeURIComponent(userId)}/password-reset`),
    checkResetToken: async (token) => {
      const estado = await http.request<ResetStatus>(
        "GET",
        `/auth/password-reset/${encodeURIComponent(token)}`,
        { auth: false },
      );
      return resetCheck(estado);
    },
    resetPassword: async (token, password) => {
      const sesion = await http.request<{ token: string; user: Me }>(
        "POST",
        "/auth/password-reset",
        { body: { token, password }, auth: false },
      );
      // El enlace deja la sesión hecha: el token se guarda.
      http.tokens.set(sesion.token);
      return sesion.user;
    },
    downloadKit: async (password) => {
      // El archivo es texto plano: se pide la respuesta entera para leer sus cabeceras.
      const res = await http.request("POST", "/me/recovery-kit", {
        body: { password },
        as: "response",
      });
      return {
        filename: nombreDelArchivo(res.headers.get("Content-Disposition")),
        text: await res.text(),
      };
    },
    recover: async (username, recoveryCode, newPassword) => {
      const sesion = await http.request<{ token: string; user: Me }>("POST", "/auth/recover", {
        body: { username, recoveryCode, newPassword },
        auth: false,
      });
      // El código deja la sesión hecha: el token se guarda.
      http.tokens.set(sesion.token);
      return sesion.user;
    },
  };
}

import type { Http } from "./http.ts";
import type {
  Account,
  Me,
  Responsibility,
  ResponsibilityStatus,
  TelegramLinkCode,
} from "./types.ts";

export interface MeApi {
  /** GET /me — la cuenta propia. */
  get(): Promise<Me>;
  /** PATCH /me — cambia el perfil y devuelve la cuenta con los cambios. */
  update(
    patch: {
      name?: string;
      age?: number;
      works?: boolean;
      monthlyIncomeCents?: number | null;
    },
  ): Promise<Me>;
  /** PATCH /me/password — cambia la contraseña y deja la sesión hecha con el token nuevo. */
  changePassword(currentPassword: string, newPassword: string): Promise<Me>;
  /** POST /me/logout-all — cierra las sesiones de todos los dispositivos. */
  logoutAll(): Promise<void>;
  /** GET /me/account — el resumen de la cuenta personal. */
  account(): Promise<Account>;
  /** GET /me/responsibilities — lo que esta persona tiene por aceptar. */
  responsibilities(status?: ResponsibilityStatus): Promise<Responsibility[]>;
  /** POST /me/telegram/link-code — el código de 6 cifras para enlazar Telegram (201). */
  telegramLinkCode(): Promise<TelegramLinkCode>;
  /** DELETE /me/telegram — quita el Telegram enlazado (204). */
  unlinkTelegram(): Promise<void>;
}

/** La cuenta propia: el perfil, la contraseña y las sesiones. */
export function meApi(http: Http): MeApi {
  return {
    get: () => http.request<Me>("GET", "/me"),
    update: (patch) => http.request<Me>("PATCH", "/me", { body: patch }),
    changePassword: async (currentPassword, newPassword) => {
      const sesion = await http.request<{ token: string; user: Me }>("PATCH", "/me/password", {
        body: { currentPassword, newPassword },
      });
      // El servidor manda un token nuevo (los anteriores dejan de valer): se guarda.
      http.tokens.set(sesion.token);
      return sesion.user;
    },
    logoutAll: async () => {
      await http.request<void>("POST", "/me/logout-all");
      // El servidor ya no deja pasar este token: se borra de este dispositivo.
      http.tokens.set(null);
    },
    // El resumen de la cuenta: lo que te deben y lo que debes, por persona.
    account: () => http.request<Account>("GET", "/me/account"),
    // El estado que no viene no se manda: el servidor lo toma como "todos".
    responsibilities: (status) =>
      http.request<Responsibility[]>("GET", "/me/responsibilities", { query: { status } }),
    // El código de enlace: son 6 cifras y caducan a los 10 minutos.
    telegramLinkCode: () => http.request<TelegramLinkCode>("POST", "/me/telegram/link-code"),
    // Desenlazar: el 204 no tiene cuerpo. El token sigue valiendo.
    unlinkTelegram: async () => {
      await http.request<void>("DELETE", "/me/telegram");
    },
  };
}

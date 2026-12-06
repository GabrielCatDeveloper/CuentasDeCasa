import type { Http } from "./http.ts";
import type { HouseInvite, HouseInviteCreated, Role } from "./types.ts";

// Los caracteres del código de invitación: sin 0, O, 1, I ni L (se confunden
// con otros). Los mismos que en el servidor (`INVITE_CODE_ALPHABET` en
// `../Server/src/modules/house-invites/codes.ts`).
const ALFABETO = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

/** Cuántos caracteres tiene el código. */
const LONGITUD = 10;

/**
 * El código de invitación tal y como lo escribe la persona: se quitan los
 * espacios y los guiones y se pasa a mayúsculas.
 *
 * Igual que el del servidor (`normalizeInviteCode` en
 * `../Server/src/modules/house-invites/codes.ts`): un código que no tiene 10
 * caracteres del alfabeto sale como cadena vacía.
 */
export function normalizeInviteCode(code: string): string {
  const limpio = code.replace(/[\s-]/g, "").toUpperCase();
  if (limpio.length !== LONGITUD) return "";
  if (![...limpio].every((caracter) => ALFABETO.includes(caracter))) return "";
  return limpio;
}

export interface InvitesApi {
  /**
   * POST /houses/:houseId/invites — crea una invitación (201).
   *
   * Aquí es el **único** sitio donde sale el código en claro.
   */
  create(
    houseId: string,
    input?: { role?: Role; maxUses?: number; days?: number },
  ): Promise<HouseInviteCreated>;
  /** GET /houses/:houseId/invites — las invitaciones vigentes de la casa. */
  list(houseId: string): Promise<HouseInvite[]>;
  /** DELETE /houses/:houseId/invites/:inviteId — revoca la invitación (204). */
  revoke(houseId: string, inviteId: string): Promise<void>;
}

/** Las invitaciones de una casa: los códigos con los que se entra. */
export function invitesApi(http: Http): InvitesApi {
  const base = (houseId: string) => `/houses/${encodeURIComponent(houseId)}/invites`;
  const invitacion = (houseId: string, inviteId: string) =>
    `${base(houseId)}/${encodeURIComponent(inviteId)}`;
  return {
    // El cuerpo va entero: el servidor lo valida y pone los valores por defecto.
    create: (houseId, input = {}) =>
      http.request<HouseInviteCreated>("POST", base(houseId), { body: input }),
    list: (houseId) => http.request<HouseInvite[]>("GET", base(houseId)),
    revoke: async (houseId, inviteId) => {
      // El 204 no tiene cuerpo: `Http` devuelve undefined.
      await http.request<void>("DELETE", invitacion(houseId, inviteId));
    },
  };
}

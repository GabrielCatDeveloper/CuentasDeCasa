import type { Http } from "./http.ts";
import type { Member, Role, SurplusMode } from "./types.ts";

export interface MembersApi {
  /** GET /houses/:houseId/members — los miembros de la casa. */
  list(houseId: string): Promise<Member[]>;
  /** POST /houses/:houseId/members — añade a alguien ya registrado. */
  add(houseId: string, userId: string, role?: Role): Promise<Member>;
  /** 200 o 202: si la baja de admin queda programada, `pendingDemotion` no es null. */
  update(
    houseId: string,
    userId: string,
    patch: { role?: Role; isTreasurer?: boolean; participates?: boolean },
  ): Promise<Member>;
  /** null si sale al momento (204); el miembro con su baja programada si era admin (202). */
  remove(houseId: string, userId: string): Promise<Member | null>;
  /** null si sale al momento (204); el miembro con su baja programada si era admin (202). */
  leave(houseId: string): Promise<Member | null>;
  /** Cancela la baja de admin pendiente: vuelve el miembro a su rol de antes. */
  cancelDemotion(houseId: string, userId: string): Promise<Member>;
  /** PUT /houses/:houseId/me/surplus — cambia el modo de excedente de quien llama. */
  setSurplus(houseId: string, mode: SurplusMode): Promise<Member>;
}

/**
 * Los miembros de una casa: quién está, con qué rol y quién es tesorero.
 *
 * Quitar a alguien y salir de la casa son dos caminos distintos al mismo
 * sitio: si la persona es admin, su baja se programa para dentro de 24 h y
 * el servidor responde 202 con el miembro; si no, se va al momento y responde
 * 204 (sin cuerpo), así que aquí no hay miembro que devolver.
 */
export function membersApi(http: Http): MembersApi {
  const casa = (houseId: string) => `/houses/${encodeURIComponent(houseId)}`;
  const base = (houseId: string) => `${casa(houseId)}/members`;
  const miembro = (houseId: string, userId: string) =>
    `${base(houseId)}/${encodeURIComponent(userId)}`;
  return {
    list: (houseId) => http.request<Member[]>("GET", base(houseId)),
    // Sin rol, el servidor pone "member".
    add: (houseId, userId, role) =>
      http.request<Member>("POST", base(houseId), { body: { userId, role } }),
    update: (houseId, userId, patch) =>
      http.request<Member>("PATCH", miembro(houseId, userId), { body: patch }),
    remove: async (houseId, userId) => {
      // El 204 no tiene cuerpo: `Http` devuelve undefined y aquí es null.
      const baja = await http.request<Member | undefined>("DELETE", miembro(houseId, userId));
      return baja ?? null;
    },
    leave: async (houseId) => {
      const baja = await http.request<Member | undefined>("POST", `${casa(houseId)}/leave`);
      return baja ?? null;
    },
    cancelDemotion: (houseId, userId) =>
      http.request<Member>("DELETE", `${miembro(houseId, userId)}/pending-demotion`),
    // El modo va en el cuerpo; es el de quien llama, no el que diga el cuerpo.
    setSurplus: (houseId, mode) =>
      http.request<Member>("PUT", `${casa(houseId)}/me/surplus`, { body: { mode } }),
  };
}

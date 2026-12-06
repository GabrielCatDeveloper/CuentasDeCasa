import type { Http } from "./http.ts";
import type { HistoryPage, House, Member, Quota, SplitMode } from "./types.ts";

export interface HousesApi {
  /** GET /houses — las casas de las que soy miembro. */
  list(): Promise<House[]>;
  /** POST /houses — crea la casa; quien la crea queda admin. */
  create(name: string): Promise<House>;
  /** GET /houses/:houseId — la casa. */
  get(houseId: string): Promise<House>;
  /** PATCH /houses/:houseId — cambia el nombre o el modo de reparto. */
  update(
    houseId: string,
    patch: { name?: string; fixedSplit?: SplitMode; variableSplit?: SplitMode },
  ): Promise<House>;
  /** DELETE /houses/:houseId — borra la casa (204). */
  remove(houseId: string): Promise<void>;
  /** GET /houses/:houseId/quota — lo que le toca poner a cada persona este mes. */
  quota(houseId: string, period?: string): Promise<Quota>;
  /**
   * GET /houses/:houseId/history — una página de sucesos de la casa (del más
   * nuevo al más antiguo), con el `before` de la página siguiente.
   */
  history(houseId: string, filter?: { before?: string; limit?: number }): Promise<HistoryPage>;
  /**
   * POST /houses/join — entra en una casa con el código de una invitación
   * (201). La ruta **no** lleva la casa en la URL: la casa es la de la
   * invitación.
   */
  join(code: string): Promise<Member>;
}

/** Las casas: crearlas, verlas y cambiarlas. */
export function housesApi(http: Http): HousesApi {
  const casa = (houseId: string) => `/houses/${encodeURIComponent(houseId)}`;
  return {
    list: () => http.request<House[]>("GET", "/houses"),
    create: (name) => http.request<House>("POST", "/houses", { body: { name } }),
    get: (houseId) => http.request<House>("GET", casa(houseId)),
    update: (houseId, patch) => http.request<House>("PATCH", casa(houseId), { body: patch }),
    remove: async (houseId) => {
      await http.request<void>("DELETE", casa(houseId));
    },
    // El mes que no viene no se manda: el servidor toma el mes en curso.
    quota: (houseId, period) =>
      http.request<Quota>("GET", `${casa(houseId)}/quota`, { query: { period } }),
    // El filtro que no viene no se manda: el servidor lo toma como "todo".
    history: (houseId, filter = {}) =>
      http.request<HistoryPage>("GET", `${casa(houseId)}/history`, {
        query: { before: filter.before, limit: filter.limit },
      }),
    // El código va en el cuerpo, tal cual lo escribe la persona.
    join: (code) => http.request<Member>("POST", "/houses/join", { body: { code } }),
  };
}

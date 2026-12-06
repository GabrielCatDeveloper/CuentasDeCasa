import type { Http } from "./http.ts";
import type { NameCorrection } from "./types.ts";

export interface NameCorrectionsApi {
  /** GET /houses/:houseId/name-corrections — las correcciones de la casa (con filtro). */
  list(houseId: string, filter?: { status?: "pending" | "approved" | "rejected" }): Promise<
    NameCorrection[]
  >;
  /** POST /houses/:houseId/name-corrections/:correctionId/approve — la aprueba (200). */
  approve(houseId: string, correctionId: string): Promise<NameCorrection>;
  /** POST /houses/:houseId/name-corrections/:correctionId/reject — la rechaza (200). */
  reject(houseId: string, correctionId: string): Promise<NameCorrection>;
}

/**
 * Las correcciones del nombre de lo pagado: lo que alguien pidió cambiar y
 * que otra persona de la casa tiene que aprobar.
 *
 * Verlas puede cualquiera de la casa; aprobarlas y rechazarlas, también (quien
 * pidió la corrección no puede **aprobar** la, pero sí puede **rechazarla**).
 */
export function nameCorrectionsApi(http: Http): NameCorrectionsApi {
  const base = (houseId: string) => `/houses/${encodeURIComponent(houseId)}/name-corrections`;
  const correccion = (houseId: string, correctionId: string) =>
    `${base(houseId)}/${encodeURIComponent(correctionId)}`;
  return {
    // El filtro que no viene no se manda: el servidor lo toma como "todas".
    list: (houseId, filter = {}) =>
      http.request<NameCorrection[]>("GET", base(houseId), { query: { status: filter.status } }),
    // Sin cuerpo: la corrección que se decide ya está en la URL.
    approve: (houseId, correctionId) =>
      http.request<NameCorrection>("POST", `${correccion(houseId, correctionId)}/approve`),
    reject: (houseId, correctionId) =>
      http.request<NameCorrection>("POST", `${correccion(houseId, correctionId)}/reject`),
  };
}

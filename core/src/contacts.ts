import type { Http } from "./http.ts";
import type { Contact } from "./types.ts";

export interface ContactsApi {
  /** GET /me/contacts — los contactos de la cuenta personal (por nombre). */
  list(): Promise<Contact[]>;
  /** POST /me/contacts — crea un contacto (201). */
  create(name: string): Promise<Contact>;
  /** PATCH /me/contacts/:contactId — le cambia el nombre (200). */
  rename(contactId: string, name: string): Promise<Contact>;
  /** DELETE /me/contacts/:contactId — borra el contacto (204). */
  remove(contactId: string): Promise<void>;
}

/**
 * Los contactos de la cuenta personal: la gente sin cuenta que solo existe
 * para quien la crea («Mamá»).
 *
 * Son privados: cada persona ve los suyos y nadie más los ve ni los toca. Un
 * contacto con deudas no se puede borrar.
 */
export function contactsApi(http: Http): ContactsApi {
  const base = "/me/contacts";
  // El id va en la URL, así que va escapado: un id con caracteres raros no
  // puede romper la ruta.
  const contacto = (contactId: string) => `${base}/${encodeURIComponent(contactId)}`;
  return {
    list: () => http.request<Contact[]>("GET", base),
    create: (name) => http.request<Contact>("POST", base, { body: { name } }),
    rename: (contactId, name) =>
      http.request<Contact>("PATCH", contacto(contactId), { body: { name } }),
    remove: async (contactId) => {
      // El 204 no tiene cuerpo: `Http` devuelve undefined.
      await http.request<void>("DELETE", contacto(contactId));
    },
  };
}

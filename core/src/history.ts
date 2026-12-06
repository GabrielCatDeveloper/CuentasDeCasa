import type { Client } from "./client.ts";
import type { HouseEvent } from "./types.ts";

/**
 * Todos los sucesos del historial de una casa, uno a uno, del más nuevo al más
 * antiguo: va pidiendo páginas con el `next` de la anterior hasta que no hay
 * más.
 *
 * Es un generador asíncrono: se usa con `for await`.
 */
export async function* historyPages(
  client: Client,
  houseId: string,
): AsyncGenerator<HouseEvent> {
  // La primera página va sin `before`: el servidor pone su límite por defecto.
  let pagina = await client.houses.history(houseId);
  while (true) {
    // Los sucesos salen en el orden en que llegan: del más nuevo al más antiguo.
    for (const suceso of pagina.events) {
      yield suceso;
    }
    // Sin `next` no hay más páginas: la casa ya no tiene más sucesos.
    if (pagina.next === null) return;
    pagina = await client.houses.history(houseId, { before: pagina.next });
  }
}

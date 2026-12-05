import { createClient } from "../mod.ts";
import type { Client } from "../mod.ts";

export const API_URL: string = Deno.env.get("API_URL") ?? "http://localhost:8180";

/** Una IP dentro de 10.0.0.0/8: cada cliente de tests tiene la suya. */
function ipAleatoria(): string {
  const byte = () => Math.floor(Math.random() * 256);
  return `10.${byte()}.${byte()}.${byte()}`;
}

/** Un cliente contra el servidor de tests, con una IP propia (X-Forwarded-For aleatoria). */
export function testClient(): Client {
  const ip = ipAleatoria();
  return createClient({
    baseUrl: API_URL,
    // La misma IP para todas las peticiones de este cliente: el servidor
    // limita por IP y así los tests no se estorban entre sí.
    fetch: (input, init) => {
      const cabeceras = new Headers(init?.headers);
      cabeceras.set("X-Forwarded-For", ip);
      return fetch(input, { ...init, headers: cabeceras });
    },
  });
}

/** Un nombre de usuario que no se repite entre tests: prefijo + 6 caracteres aleatorios, en minúsculas. */
export function uniqueUsername(prefix: string): string {
  const alfabeto = "abcdefghijklmnopqrstuvwxyz0123456789";
  let sufijo = "";
  for (let i = 0; i < 6; i++) {
    sufijo += alfabeto[Math.floor(Math.random() * alfabeto.length)];
  }
  return `${prefix}${sufijo}`.toLowerCase();
}

// Los ayudantes de los tests de popdata: dónde está el servidor de verdad y
// cómo se firma una invitación con la clave de desarrollo.
import { ed25519 } from "@noble/curves/ed25519.js";
import { POPDATA_ADMIN_SK } from "./popdata_admin.ts";

/** El contexto que se firma: el mismo que usa el servidor (`invite.rs`). */
const CONTEXTO = "popdata-invite-v1";

/** La URL del servidor de popdata de los tests. */
export function popdataUrl(): string {
  return Deno.env.get("POPDATA_URL") ?? "ws://127.0.0.1:8190/ws";
}

/**
 * Firma una invitación de popdata con la clave de desarrollo.
 *
 * El token es `<payload>.<firma>`, los dos en base64url sin relleno, y la firma
 * es Ed25519 de `"popdata-invite-v1" || <el payload tal cual va en el token>`.
 *
 * `app` es la app a la que pertenece el id (por defecto `"cuentasdecasa"`).
 * `uses` es cuántos ids puede registrar esa invitación (por defecto 1).
 * `exp` es hasta cuándo vale, en segundos Unix (por defecto, dentro de un día).
 */
export function signInvite(options?: {
  app?: string;
  jti?: string;
  exp?: number;
  uses?: number;
}): string {
  const app = options?.app ?? "cuentasdecasa";
  const jti = options?.jti ?? crypto.randomUUID();
  const exp = options?.exp ?? Math.floor(Date.now() / 1000) + 86400;
  const uses = options?.uses ?? 1;
  // Las cuatro claves, en este orden: el servidor lee el JSON tal cual.
  const payload = aBase64Url(
    new TextEncoder().encode(JSON.stringify({ app, jti, exp, uses })),
  );
  const firma = ed25519.sign(
    new TextEncoder().encode(`${CONTEXTO}${payload}`),
    deBase64Url(POPDATA_ADMIN_SK),
  );
  return `${payload}.${aBase64Url(firma)}`;
}

/** Los bytes en base64url: el alfabeto de la URL (`-` y `_`) y sin relleno. */
function aBase64Url(bytes: Uint8Array): string {
  let binario = "";
  for (const byte of bytes) binario += String.fromCharCode(byte);
  return btoa(binario).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Los bytes de un texto en base64url. Lanza si el texto no es base64url válido. */
function deBase64Url(texto: string): Uint8Array {
  if (texto.length === 0 || texto.length % 4 === 1) throw new Error("no es base64url");
  if (!/^[A-Za-z0-9_-]+$/.test(texto)) throw new Error("no es base64url");
  const conRelleno = texto.replace(/-/g, "+").replace(/_/g, "/");
  const relleno = (4 - (conRelleno.length % 4)) % 4;
  const binario = atob(conRelleno + "=".repeat(relleno));
  const bytes = new Uint8Array(binario.length);
  for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i);
  return bytes;
}

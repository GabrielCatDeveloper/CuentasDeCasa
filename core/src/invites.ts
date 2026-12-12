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

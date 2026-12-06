import { assertEquals } from "@std/assert";
import { normalizeInviteCode } from "../src/invites.ts";

Deno.test("el codigo de invitacion se normaliza", () => {
  // Diez caracteres del alfabeto en minúsculas: solo se pasan a mayúsculas.
  assertEquals(normalizeInviteCode("abcdefghjk"), "ABCDEFGHJK");
  // Con un guion en medio: el guion se quita.
  assertEquals(normalizeInviteCode("abc-defg-hjk"), "ABCDEFGHJK");
  // Con espacios alrededor y dentro: los espacios se quitan.
  assertEquals(normalizeInviteCode(" ab cde fghjk "), "ABCDEFGHJK");
  // Ya normalizado: no cambia.
  assertEquals(normalizeInviteCode("ABCDEFGHJK"), "ABCDEFGHJK");
  // Nueve caracteres: no es un código.
  assertEquals(normalizeInviteCode("ABCDEFGHJ"), "");
  // El 1 no está en el alfabeto (se confunde con la I).
  assertEquals(normalizeInviteCode("ABCDEFGHJK1"), "");
  // La O tampoco está en el alfabeto (se confunde con el 0).
  assertEquals(normalizeInviteCode("ABCDEFGHJO"), "");
  // Sin código, no hay código.
  assertEquals(normalizeInviteCode(""), "");
});

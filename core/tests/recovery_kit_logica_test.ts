import { assertEquals } from "@std/assert";
import { passwordsMatch } from "../mod.ts";

Deno.test("la contraseña repetida tiene que coincidir", () => {
  // La misma contraseña dos veces: vale.
  assertEquals(passwordsMatch("gatos2026", "gatos2026"), true);
  // Dos contraseñas distintas: no vale.
  assertEquals(passwordsMatch("gatos2026", "gatos2025"), false);
  // Sin contraseña: no vale.
  assertEquals(passwordsMatch("", ""), false);
  // Con un espacio de más tampoco: la contraseña es la que es.
  assertEquals(passwordsMatch("gatos 2026", "gatos2026"), false);
});

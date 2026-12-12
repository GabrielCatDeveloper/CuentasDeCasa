// La contraseña repetida: tiene que ser la misma (y no estar vacía).
//
// El lector del archivo de recuperación del servidor de Deno (`parseRecoveryKit`) ya no
// existe: en local el archivo de recuperación es el de `core/src/local/account.ts`.
import { assertEquals } from "@std/assert";
import { passwordsMatch } from "../mod.ts";

Deno.test("la contraseña repetida es la misma", () => {
  // La misma contraseña dos veces: vale.
  assertEquals(passwordsMatch("gatos2026", "gatos2026"), true);
});

Deno.test("la contraseña repetida no es la misma", () => {
  // Dos contraseñas distintas: no vale.
  assertEquals(passwordsMatch("gatos2026", "gatos2025"), false);
  // Sin contraseña: no vale.
  assertEquals(passwordsMatch("", ""), false);
  // Con un espacio de más tampoco: la contraseña es la que es.
  assertEquals(passwordsMatch("gatos 2026", "gatos2026"), false);
});

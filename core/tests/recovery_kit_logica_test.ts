import { assertEquals } from "@std/assert";
import { parseRecoveryKit, passwordsMatch } from "../mod.ts";

/** El archivo de recuperación tal como lo genera el servidor. */
const LINEAS = [
  "CuentasDeCasa — código de recuperación",
  "Usuario: bea",
  "Id: 3f2b8c1e-9a4d-4e6f-8b7a-1c2d3e4f5a6b",
  "Código: Xk3v9QpL2mT8rW4nB7cY1sD6fH0jG5aZ_eU-iO2tR8w",
  "Generado: 2026-12-06T10:15:00Z",
  "",
  "Con este código puedes poner una contraseña nueva aunque hayas olvidado la tuya.",
  "Sirve una sola vez. Guárdalo en un sitio seguro y no se lo pases a nadie.",
  "",
];

/** El código que sale del archivo de arriba. */
const CODIGO = "Xk3v9QpL2mT8rW4nB7cY1sD6fH0jG5aZ_eU-iO2tR8w";

/** El archivo entero, con los finales de línea de Unix. */
const ARCHIVO = LINEAS.join("\n");

Deno.test("el archivo de recuperacion se lee", () => {
  // El archivo tal cual: sale el usuario y el código.
  assertEquals(parseRecoveryKit(ARCHIVO), { username: "bea", recoveryCode: CODIGO });
  // El mismo archivo con los finales de línea de Windows: se lee igual.
  assertEquals(parseRecoveryKit(ARCHIVO.replaceAll("\n", "\r\n")), {
    username: "bea",
    recoveryCode: CODIGO,
  });
  // Y con el BOM de delante, que es lo que pone un editor de Windows.
  assertEquals(parseRecoveryKit(`\uFEFF${ARCHIVO}`), {
    username: "bea",
    recoveryCode: CODIGO,
  });
});

Deno.test("un archivo que no es de recuperacion no se lee", () => {
  // Un archivo vacío.
  assertEquals(parseRecoveryKit(""), null);
  // Un texto cualquiera.
  assertEquals(parseRecoveryKit("Lista de la compra"), null);
  // El archivo sin la línea del código.
  assertEquals(
    parseRecoveryKit(LINEAS.filter((linea) => !linea.startsWith("Código:")).join("\n")),
    null,
  );
  // El archivo sin la línea del usuario.
  assertEquals(
    parseRecoveryKit(LINEAS.filter((linea) => !linea.startsWith("Usuario:")).join("\n")),
    null,
  );
  // El archivo con la primera línea cambiada.
  assertEquals(
    parseRecoveryKit(
      ["CuentasDeCasa — código de recuperación antigua", ...LINEAS.slice(1)].join("\n"),
    ),
    null,
  );
});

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

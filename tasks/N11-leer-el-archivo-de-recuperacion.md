---
id: N11
titulo: Núcleo: leer el archivo de recuperación (usuario y código) y comprobar que la contraseña repetida coincide
estado: pendiente
quien: flash
depende: N9
intentos: 0
reintentos: 3
criterio: make check && make test && test -f core/src/recovery-kit.ts && test -f core/tests/recovery_kit_logica_test.ts && grep -qF 'export function parseRecoveryKit' core/src/recovery-kit.ts && grep -qF 'export function passwordsMatch' core/src/recovery-kit.ts && grep -qF 'export * from "./src/recovery-kit.ts";' core/mod.ts && grep -q 'el archivo de recuperacion se lee' core/tests/recovery_kit_logica_test.ts && grep -q 'un archivo que no es de recuperacion no se lee' core/tests/recovery_kit_logica_test.ts && grep -q 'la contraseña repetida tiene que coincidir' core/tests/recovery_kit_logica_test.ts
---

# Leer el archivo de recuperación

## Objetivo

En el prototipo (D11), quien recupera la cuenta **elige el archivo de recuperación** en lugar de
escribir su usuario y copiar el código: la app los saca del archivo. Esta tarea da al núcleo la
lógica pura para eso, y la de comprobar que la contraseña repetida coincide (D11 pide repetirla en
todos los sitios donde se pone una nueva).

## Contexto

- El archivo lo genera el servidor (`../Server/src/modules/recovery/routes.ts`, `recoveryKit`) y
  se descarga como `cuentasdecasa-recuperacion-<usuario>.txt`. Es texto plano, así:

  ```
  CuentasDeCasa — código de recuperación
  Usuario: bea
  Id: 3f2b8c1e-9a4d-4e6f-8b7a-1c2d3e4f5a6b
  Código: Xk3v9QpL2mT8rW4nB7cY1sD6fH0jG5aZ_eU-iO2tR8w
  Generado: 2026-12-06T10:15:00Z

  Con este código puedes poner una contraseña nueva aunque hayas olvidado la tuya.
  Sirve una sola vez. Guárdalo en un sitio seguro y no se lo pases a nadie.
  ```

  El código sale de `generateToken()` (mira en el servidor qué alfabeto usa: puede llevar `-` y
  `_`); el ejemplo de arriba es orientativo y lo que manda es el servidor.
- `core/src/recovery.ts` ya tiene `recover(username, recoveryCode, newPassword)`: con lo que
  devuelve `parseRecoveryKit` se llama a esa función. No se toca.
- Lee `.opencode/skills/cdc-ejecutar/SKILL.md` y `cdc-nucleo-tests`.

## Ficheros

- `core/src/recovery-kit.ts` (nuevo): las dos funciones.
- `core/mod.ts`: `export * from "./src/recovery-kit.ts";` (en orden alfabético con los demás).
- `core/tests/recovery_kit_logica_test.ts` (nuevo).
- `core/README.md`: una línea con las dos funciones en la sección de la cuenta.
- `ESTADO.md`: la nota de la tarea.

## Contrato

```ts
/** Lo que la app necesita del archivo de recuperación para `recover`. */
export interface RecoveryKit {
  username: string;
  recoveryCode: string;
}

/**
 * Lee el texto del archivo de recuperación. Devuelve `null` si no es un
 * archivo de recuperación de CuentasDeCasa.
 */
export function parseRecoveryKit(text: string): RecoveryKit | null;

/** Si la contraseña repetida es exactamente la misma (y no está vacía). */
export function passwordsMatch(password: string, repeated: string): boolean;
```

- `parseRecoveryKit`:
  - La primera línea con texto tiene que ser **`CuentasDeCasa — código de recuperación`** (la del
    servidor, letra por letra). Si no, `null`.
  - `username` es lo que va después de `Usuario: ` y `recoveryCode` lo que va después de
    `Código: `, sin espacios a los lados. Si falta cualquiera de los dos (o está vacío), `null`.
  - Acepta saltos de línea `\n` y `\r\n` (el archivo puede haber pasado por Windows) y un BOM al
    principio.
  - No valida el formato del código: eso lo hace el servidor.
- `passwordsMatch`: `true` si las dos son iguales **y** no están vacías; sin recortar espacios (una
  contraseña puede tenerlos).
- Lógica pura: sin red, sin `Date`, sin DOM, sin `console`. Sin dependencias nuevas.

## Verificación

`core/tests/recovery_kit_logica_test.ts`, sin servidor, con los textos escritos a mano:

- `el archivo de recuperacion se lee`: el texto del contexto (con el formato real del servidor)
  da `{ username: "bea", recoveryCode: <el código del texto> }`; el mismo texto con `\r\n` y con
  un BOM delante, también.
- `un archivo que no es de recuperacion no se lee`: `null` para `""`, para un texto cualquiera
  («Lista de la compra»), para el archivo sin la línea `Código: `, para el archivo sin la línea
  `Usuario: ` y para el archivo con la primera línea cambiada.
- `la contraseña repetida tiene que coincidir`: `passwordsMatch("gatos2026", "gatos2026")` →
  `true`; `("gatos2026", "gatos2025")` → `false`; `("", "")` → `false`; `("gatos 2026",
  "gatos2026")` → `false`.

## Informe

Ficheros tocados y la salida de `make check` y de `make test`.

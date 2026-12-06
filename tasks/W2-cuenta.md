---
id: W2
titulo: Núcleo de la cuenta: registro, login, perfil, contraseña, sesiones y recuperar la cuenta
estado: hecha
quien: flash
depende: W1
intentos: 1
reintentos: 3
criterio: make check && make test && grep -q 'export interface Me ' core/src/types.ts && grep -q 'downloadKit' core/src/recovery.ts && grep -q 'registrarse guarda la sesión' core/tests/auth_test.ts && grep -q 'recuperar con el archivo' core/tests/recovery_test.ts && grep -q 'el contacto de confianza genera el enlace' core/tests/recovery_test.ts
---

# Núcleo de la cuenta

## Objetivo

Todas las peticiones de la cuenta en el núcleo, probadas contra el servidor real: registrarse,
entrar, el perfil, cambiar la contraseña, cerrar las sesiones y las dos formas de recuperar la
cuenta (contacto de confianza y archivo de recuperación).

## Contexto

- Rutas del servidor: `../Server/src/modules/auth/routes.ts`, `password-routes.ts` y
  `../Server/src/modules/recovery/routes.ts`; la tabla en `../Server/README.md`.
- Las formas de JSON salen de las funciones del servidor (`meOut` y las de `recovery/routes.ts`):
  **cópialas campo por campo** en `core/src/types.ts`. `Me` lleva todos los campos de `meOut`.
- `Http` (W1). Las rutas que devuelven `{ token, user }` dejan la sesión hecha: el token se guarda.

## Ficheros

`core/src/types.ts` (nuevo), `core/src/auth.ts`, `core/src/me.ts`, `core/src/recovery.ts`
(nuevos), `core/src/http.ts` (el `as: "response"` del requisito 4), `core/src/client.ts`,
`core/mod.ts`, `core/tests/auth_test.ts`, `core/tests/recovery_test.ts` (nuevos),
`core/tests/helpers.ts` (el helper `registered`).

## Contrato

```ts
// core/src/client.ts — Client gana:
readonly auth: AuthApi;
readonly me: MeApi;
readonly recovery: RecoveryApi;

// core/src/auth.ts
export interface RegisterInput {
  username: string; password: string; name: string; age: number; works: boolean;
  monthlyIncomeCents?: number; inviteToken?: string;
}
export type InviteCheck =
  | { valid: true; expiresAt: string }
  | { valid: false; reason: "unknown" | "used" | "revoked" | "expired" };
export interface AuthApi {
  registration(): Promise<{ mode: "invite" | "open" }>;      // GET /auth/registration
  checkInvite(token: string): Promise<InviteCheck>;           // GET /auth/invites/:token
  register(input: RegisterInput): Promise<Me>;                // POST /auth/register (guarda el token)
  login(username: string, password: string): Promise<Me>;     // POST /auth/login (guarda el token)
}

// core/src/me.ts
export interface MeApi {
  get(): Promise<Me>;                                                      // GET /me
  update(patch: { name?: string; age?: number; works?: boolean; monthlyIncomeCents?: number | null }): Promise<Me>; // PATCH /me
  changePassword(currentPassword: string, newPassword: string): Promise<Me>; // PATCH /me/password (guarda el token nuevo)
  logoutAll(): Promise<void>;                                              // POST /me/logout-all (y borra el token local)
}

// core/src/recovery.ts
export interface RecoveryApi {
  housemates(): Promise<Housemate[]>;                          // GET /me/housemates
  setTrustedContact(userId: string): Promise<Me>;              // PUT /me/trusted-contact
  clearTrustedContact(): Promise<Me>;                          // DELETE /me/trusted-contact
  trustedBy(): Promise<Housemate[]>;                           // GET /me/trusted-by
  createResetLink(userId: string): Promise<ResetLink>;         // POST /users/:userId/password-reset
  checkResetToken(token: string): Promise<ResetCheck>;         // GET /auth/password-reset/:token
  resetPassword(token: string, password: string): Promise<Me>; // POST /auth/password-reset (guarda el token)
  downloadKit(password: string): Promise<{ filename: string; text: string }>; // POST /me/recovery-kit
  recover(username: string, recoveryCode: string, newPassword: string): Promise<Me>; // POST /auth/recover (guarda el token)
}
```

`Me`, `Housemate`, `ResetLink` y `ResetCheck` en `core/src/types.ts`, con los campos exactos del
servidor (si un campo puede ser `null`, el tipo lo dice). Si `trusted-by` devuelve otra forma que
`housemates`, usa su propio tipo y dilo en el informe.

## Requisitos

1. Las funciones que reciben `{ token, user }` guardan el token con `http.tokens.set(token)` y
   devuelven `user`.
2. `logoutAll` borra también el token local después de que el servidor responda.
3. Los ids y tokens que van en la URL se pasan por `encodeURIComponent`.
4. `downloadKit`: `Http.request` gana `as: "response"` (devuelve el `Response` 2xx tal cual; los
   errores siguen siendo `ApiError`). El `filename` sale del `Content-Disposition`
   (`filename="..."`); si no viene, `cuentasdecasa-recuperacion.txt`.
5. Ninguna función escribe en `console`.

## Verificación

`core/tests/helpers.ts` gana:

```ts
/** Un cliente con una cuenta nueva ya registrada (y su contraseña). */
export async function registered(prefix: string, extra?: Partial<RegisterInput>): Promise<{ client: Client; me: Me; password: string }>;
```

Tests (`auth_test.ts`):

- `registrarse guarda la sesión`: `register` → `me.get()` devuelve la misma cuenta; `isLoggedIn()`.
- `el registro mal hecho da los detalles`: `works: true` sin ingresos → `ApiError` 422 `validation`
  con un `details` cuyo `field` es `monthlyIncomeCents`.
- `entrar y salir`: `login` con la contraseña buena → `Me`; con una mala → 401; `logout()` →
  `isLoggedIn()` es `false`.
- `cambiar la contraseña cierra las otras sesiones`: dos clientes con la misma cuenta;
  `changePassword` en uno → ese sigue funcionando; el otro → 401 y queda sin token.
- `cerrar todas las sesiones`: `logoutAll` → sin token; el token viejo (guardado antes) → 401.
- `actualizar el perfil`: `update({ name })` → `Me` con el nombre nuevo.

Tests (`recovery_test.ts`), creando la casa con `client.http.request("POST", "/houses", ...)` y
añadiendo al otro con `POST /houses/:id/members` (W3 aún no existe):

- `el contacto de confianza genera el enlace`: Ana y Bea en una casa; Ana elige a Bea
  (`setTrustedContact`); `bea.recovery.trustedBy()` incluye a Ana; Bea `createResetLink(ana)`;
  con un cliente sin sesión, `checkResetToken` → `valid: true` y el usuario de Ana;
  `resetPassword` → sesión nueva; login de Ana con la contraseña nueva → bien.
- `recuperar con el archivo`: `downloadKit` → `filename` con el usuario y un `text` con
  `Código: ...`; `recover` con ese código → sesión nueva; el mismo código otra vez → 409
  `recovery_invalid`.

## Fuera de alcance

- Casas, miembros y gastos (W3, W4), salvo lo justo para preparar los tests.

## Informe

Ficheros tocados, los tipos de `types.ts` con la función del servidor de la que sale cada uno, y la
salida final de `make test`.

## Cambio del principal (06/12/2026): `deno.json`

`deno fmt --check` ya fallaba antes de esta tarea en los Markdown de `.opencode/` (las skills de los
agentes) y en `ROADMAP.md`, que no son código. **Se quedan fuera** de `fmt`, `lint` y `exclude` en
`deno.json` (las dos entradas, `.opencode/` y `ROADMAP.md`, en las tres listas). Ese cambio es
parte de esta tarea y lo ha decidido el principal: **no** se pide quitarlo en la revisión.

## Revisión (MiniMax‑M3)

- [ ] Cada función usa el método, la ruta y los nombres de campo del servidor.
- [ ] Los tipos de `types.ts` coinciden campo por campo con lo que devuelve el servidor.
- [ ] El token se guarda en las cinco funciones que reciben `{ token, user }` y se borra en `logoutAll`.
- [ ] `downloadKit` saca el nombre del `Content-Disposition`.
- [ ] Los tests van contra el servidor real y se pondrían en rojo si la función se rompiera.

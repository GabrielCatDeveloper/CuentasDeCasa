---
id: W1
titulo: Base del núcleo: cliente HTTP, ApiError, almacén del token, dinero, periodos y helpers de tests
estado: pendiente
quien: flash
depende:
intentos: 0
reintentos: 3
criterio: make check && make test && test -f core/mod.ts && grep -q 'export class ApiError' core/src/errors.ts && grep -q 'export function createClient' core/src/client.ts && grep -q 'export function formatCents' core/src/money.ts && grep -q 'un error del servidor llega como ApiError con su código' core/tests/http_test.ts && grep -q 'sin conexión es un ApiError de red' core/tests/http_test.ts
---

# Base del núcleo

## Objetivo

El núcleo de la WebApp (`core/`) es TypeScript puro: todas las funciones de la aplicación, sin
estética, para que el prototipo y el frontend definitivo solo tengan que llamarlas. Esta tarea pone
la base sobre la que irán las demás (W2–W4): el cliente HTTP, los errores, dónde se guarda el token
de sesión, y los formatos de dinero y de periodos.

## Contexto

- El servidor está en `../Server` (solo lectura). La forma de sus errores:
  `{ "error": "codigo", "message": "texto", "details"?: [{ field, message }] }`. El 429 lleva la
  cabecera `Retry-After` (segundos). `GET /health` → `{ status: "ok", registration: "invite" | "open" }`.
- `make test` levanta un servidor limpio y corre `deno test` con `API_URL=http://api:8080`. El
  servidor confía en `X-Forwarded-For` (para separar los límites por IP entre tests).
- Ya existe `core/tests/servidor_test.ts` (comprueba que el servidor está arriba). Déjalo.

## Ficheros

`core/mod.ts`, `core/src/errors.ts`, `core/src/http.ts`, `core/src/client.ts`, `core/src/money.ts`,
`core/src/period.ts` (todos nuevos), `core/tests/helpers.ts`, `core/tests/http_test.ts`,
`core/tests/money_test.ts`, `core/tests/period_test.ts` (nuevos).

## Contrato

```ts
// core/src/errors.ts
/** Cualquier respuesta no 2xx del servidor, o un fallo de red. */
export class ApiError extends Error {
  readonly status: number; // 0 si no hubo respuesta (red)
  readonly code: string; // el `error` del servidor; "network" o "unexpected" si no lo hay
  readonly details: { field: string; message: string }[]; // [] si no vienen
  readonly retryAfter: number | null; // segundos de Retry-After en un 429; null si no
  constructor(status: number, code: string, message: string, details?: ApiError["details"], retryAfter?: number | null);
}
export function isApiError(e: unknown, code?: string): e is ApiError;
```

```ts
// core/src/http.ts
/** Dónde se guarda el token de sesión. La interfaz pone el suyo (localStorage, memoria…). */
export interface TokenStore {
  get(): string | null;
  set(token: string | null): void;
}
export function memoryTokenStore(initial?: string | null): TokenStore;

export interface ClientOptions {
  baseUrl: string; // p. ej. "http://localhost:8180" (sin barra final, o con: se quita)
  tokenStore?: TokenStore; // por defecto, memoryTokenStore()
  fetch?: typeof fetch; // por defecto, el global
}

export interface RequestOptions {
  body?: unknown; // se manda como JSON
  query?: Record<string, string | number | boolean | undefined>; // los undefined no se mandan
  auth?: boolean; // por defecto true: manda el token si lo hay
  as?: "json" | "text"; // cómo leer una respuesta 2xx; por defecto "json"
}

export class Http {
  constructor(opts: ClientOptions);
  readonly tokens: TokenStore;
  request<T>(method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE", path: string, opts?: RequestOptions): Promise<T>;
}
```

```ts
// core/src/client.ts
export interface Client {
  readonly http: Http;
  /** GET /health */
  health(): Promise<{ status: "ok"; registration: "invite" | "open" }>;
  /** ¿Hay token guardado? (no comprueba si sigue valiendo) */
  isLoggedIn(): boolean;
  /** Cierra la sesión en este dispositivo: borra el token (no llama al servidor). */
  logout(): void;
}
export function createClient(opts: ClientOptions): Client;
```

```ts
// core/src/money.ts
/** 123456 → "1.234,56 €" (es-ES). Negativos con signo: -500 → "-5,00 €". */
export function formatCents(cents: number): string;
/**
 * Lo que escribe una persona → céntimos. Acepta "12", "12,5", "12,50", "12.50", "1.234,56",
 * "1234.56" y espacios o "€" alrededor. null si no es un importe válido, es negativo o tiene más
 * de dos decimales.
 */
export function parseEuros(text: string): number | null;
```

```ts
// core/src/period.ts
/** El periodo (YYYY-MM) de una fecha, en Europe/Madrid. */
export function periodOf(date: Date): string;
/** "2026-03" → "marzo de 2026". null si no es un periodo válido. */
export function formatPeriodLong(period: string): string | null;
/** "2026-12", 1 → "2027-01". Admite negativos. null si no es un periodo válido. */
export function addMonths(period: string, months: number): string | null;
```

`core/mod.ts` reexporta todo lo público de `core/src/*.ts`.

## Requisitos

1. **Http.request**:
   - URL = `baseUrl` + `path` + query (con `URLSearchParams`, sin los `undefined`).
   - Con `auth` (por defecto) y token guardado → `Authorization: Bearer <token>`.
   - Con `body` → `Content-Type: application/json` y `JSON.stringify(body)`.
   - 204 → `undefined`. Otro 2xx → `res.json()` o `res.text()` según `as`.
   - No 2xx → `ApiError(status, error, message, details ?? [], retryAfter)` con lo que mande el
     servidor. Si el cuerpo no es JSON con `error` y `message`: `code: "unexpected"`, mensaje
     `Error inesperado del servidor (<status>)`.
   - Si `fetch` lanza → `ApiError(0, "network", "No se puede conectar con el servidor")`.
   - Un **401 en una petición que llevaba token** borra el token (`tokens.set(null)`): la sesión
     ya no vale.
2. Ni el token ni los cuerpos se escriben en `console`.
3. `formatCents` con `Intl.NumberFormat("es-ES", { style: "currency", currency: "EUR" })`, con
   espacio normal entre el número y «€» (Intl pone uno duro: sustitúyelo), y agrupando también los
   miles de 4 cifras (`1.234,56 €`; Intl en es-ES no los agrupa por defecto: usa
   `useGrouping: "always"`).
4. `parseEuros` trabaja con enteros (nada de `parseFloat` para el importe final): separa la parte
   entera y los decimales y calcula `entera * 100 + decimales`.
5. Sin dependencias nuevas (solo `@std/assert` en los tests, que ya está).

## Verificación

`core/tests/helpers.ts`:

```ts
export const API_URL: string; // Deno.env.get("API_URL") ?? "http://localhost:8180"
/** Un cliente contra el servidor de tests, con una IP propia (X-Forwarded-For aleatoria). */
export function testClient(): Client;
/** Un nombre de usuario que no se repite entre tests: prefijo + 6 caracteres aleatorios, en minúsculas. */
export function uniqueUsername(prefix: string): string;
```

`testClient()` pasa a `createClient` un `fetch` que añade `X-Forwarded-For: 10.x.y.z` (aleatoria,
la misma para todas las peticiones de ese cliente).

Tests:

- `http_test.ts`:
  - `health responde`: `testClient().health()` → `status: "ok"`, `registration: "open"`.
  - `un error del servidor llega como ApiError con su código`: `request("GET", "/me")` sin token →
    `ApiError` con `status` 401 y el `code` y el `message` que manda el servidor.
  - `una ruta que no existe es un 404`: `request("GET", "/no-existe")` → 404, `code: "not_found"`.
  - `sin conexión es un ApiError de red`: `createClient({ baseUrl: "http://127.0.0.1:9" })` →
    `ApiError` con `status` 0 y `code: "network"`.
  - `un 401 con token borra el token`: un cliente con `memoryTokenStore("token-falso")` hace
    `request("GET", "/me")` → 401 y después `isLoggedIn()` es `false`.
  - `la query no manda los undefined`: con un `fetch` que guarda la URL (y responde 200 `{}`),
    `request("GET", "/x", { query: { a: 1, b: undefined, c: true } })` pide `/x?a=1&c=true`.
- `money_test.ts`: `formatCents` de 0, 5, 123456, -500 y 100000000; `parseEuros` de cada formato
  aceptado y de `"abc"`, `"-3"`, `"1,234"` (tres decimales) y `""` → `null`.
- `period_test.ts`: `periodOf` el 31/12 a las 23:30 UTC → el periodo de enero siguiente (en Madrid
  ya es 1 de enero); `formatPeriodLong("2026-03")`; `addMonths` cruzando de año en los dos sentidos;
  periodos no válidos → `null`.

## Fuera de alcance

- Las funciones de cuenta, casas y gastos (W2–W4).

## Informe

Ficheros tocados y la salida final de `make test` (tests y resumen).

## Revisión (MiniMax‑M3)

- [ ] `ApiError` lleva `status`, `code`, `message`, `details` y `retryAfter` del servidor.
- [ ] El error de red y el cuerpo no JSON dan los códigos y mensajes literales del brief.
- [ ] El token solo se borra con un 401 de una petición que lo llevaba.
- [ ] `parseEuros` no usa coma flotante para el resultado; los casos del brief dan lo que dicen.
- [ ] Nada de DOM, `localStorage` ni dependencias nuevas.
- [ ] Los tests van contra el servidor real (salvo el de red y el de la query).

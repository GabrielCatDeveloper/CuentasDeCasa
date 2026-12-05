---
name: cdc-nucleo
description: Cómo se añade una parte de la API al núcleo de la WebApp de CuentasDeCasa (core/, TypeScript puro sin DOM) - copiar el contrato del servidor, tipos campo por campo, un módulo XxxApi por recurso, Http.request, errores ApiError, lógica pura aparte y exportar en mod.ts. Léela en cualquier tarea del núcleo (W*, N*).
---

# El núcleo (`core/`)

El núcleo es **todo** lo que la interfaz necesita, sin saber de pantallas: cada función es una
petición al servidor o lógica pura. La interfaz (prototipo, frontend) solo llamará a esto.

## De dónde sale el contrato

Del servidor, que está en `../Server` (léelo, no lo edites), por este orden:
`../Server/openapi.json` si existe → las funciones `*Out` y los esquemas Zod de
`../Server/src/modules/**/routes.ts` → `../Server/README.md`. Nada inventado: si el servidor no
lo hace, dilo en el informe.

## Un recurso nuevo, paso a paso

1. **Tipos** en `core/src/types.ts`, campo por campo como la `*Out` del servidor: mismos nombres,
   `string | null` donde el servidor puede dar `null`, opcional (`?`) solo donde el servidor a
   veces no lo manda. Uniones de literales para enums (`"pending" | "confirmed" | "rejected"`).
   Fechas como `string` (ISO), dinero `number` (céntimos).
2. **Módulo** `core/src/<recurso>.ts` con la interfaz `XxxApi` del brief y una función que la
   crea a partir de `Http`:

```ts
export function chargesApi(http: Http): ChargesApi {
  const base = (houseId: string) => `/houses/${encodeURIComponent(houseId)}/charges`;
  return {
    list: (houseId, filter = {}) =>
      http.request<Charge[]>("GET", base(houseId), {
        query: { period: filter.period, expenseId: filter.expenseId }, // undefined no se manda
      }),
    get: (houseId, chargeId) =>
      http.request<Charge>("GET", `${base(houseId)}/${encodeURIComponent(chargeId)}`),
    remove: (houseId, chargeId) =>
      http.request<void>("DELETE", `${base(houseId)}/${encodeURIComponent(chargeId)}`),
  };
}
```

3. **Cliente**: `Client` gana `readonly charges: ChargesApi` y `createClient` lo crea
   (`charges: chargesApi(http)`), en `core/src/client.ts`.
4. **Exportar** en `core/mod.ts` (`export * from "./src/charges.ts";`).
5. **Tests** (`cdc-nucleo-tests`).

## Reglas

- Cada id o token en la URL con `encodeURIComponent`. Booleans en la query como `"true"/"false"`
  (`String(valor)` ya lo hace `Http`).
- Cuerpos: solo los campos que vienen (no mandes `undefined` ni `null` que no pidió la persona,
  salvo que el servidor use `null` para «quitar»).
- Errores: no los captures ni los traduzcas; `Http` ya lanza `ApiError` con el `code` y el
  `message` del servidor y los `details` por campo.
- Si la respuesta trae `{ token, user }`, guarda el token con `http.tokens.set(token)` y devuelve
  `user` (como `auth.login`).
- **Lógica pura** (sumas, agrupar, textos de un evento, normalizar un código) en su fichero, sin
  red, con tests propios sin servidor. Nada de lógica del servidor duplicada que la interfaz no
  necesite.
- Sin DOM, sin `localStorage` (eso es del `TokenStore` de la interfaz), sin `console`, sin
  dependencias nuevas.
- Lo que el servidor añada a un tipo (regla 19) se **añade** al tipo del núcleo; nada se quita.

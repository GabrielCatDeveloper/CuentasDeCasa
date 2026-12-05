---
id: W3
titulo: Núcleo de casas y miembros: roles, tesorero, bajas de admin a 24 h y salir de una casa
estado: pendiente
quien: flash
depende: W2
intentos: 0
reintentos: 3
criterio: make check && make test && grep -q 'export interface House ' core/src/types.ts && grep -q 'export interface Member ' core/src/types.ts && grep -q 'cancelDemotion' core/src/members.ts && grep -q 'quitar a un admin se programa a 24 h' core/tests/members_test.ts && grep -q 'quien no es miembro no ve la casa' core/tests/houses_test.ts
---

# Núcleo de casas y miembros

## Objetivo

Las peticiones de casas y miembros en el núcleo, probadas contra el servidor real.

## Contexto

- Servidor: `../Server/src/modules/houses/routes.ts` y `members.ts` (formas en sus funciones de
  salida, p. ej. `memberOut`), tabla y reglas en `../Server/README.md` («Casas y miembros»).
- Dejar de ser admin (degradar o quitar a un admin, o que un admin salga) **no es inmediato**: el
  servidor responde **202** con el miembro y su `pendingDemotion`. Quitar a quien no es admin, o
  salir sin serlo, es **204**.
- Los ingresos de un miembro (`works`, `monthlyIncomeCents`) solo vienen si quien pregunta es admin
  o es esa persona: en el tipo son opcionales.

## Ficheros

`core/src/types.ts`, `core/src/houses.ts`, `core/src/members.ts` (nuevos), `core/src/client.ts`,
`core/mod.ts`, `core/tests/houses_test.ts`, `core/tests/members_test.ts` (nuevos),
`core/tests/recovery_test.ts` (pasa a usar `houses.create` y `members.add` en vez de
`http.request`).

## Contrato

```ts
// Client gana:
readonly houses: HousesApi;
readonly members: MembersApi;

export interface HousesApi {
  list(): Promise<House[]>;                                   // GET /houses
  create(name: string): Promise<House>;                       // POST /houses
  get(houseId: string): Promise<House>;                       // GET /houses/:houseId
  update(houseId: string, patch: { name?: string; fixedSplit?: SplitMode; variableSplit?: SplitMode }): Promise<House>; // PATCH
  remove(houseId: string): Promise<void>;                     // DELETE
}

export interface MembersApi {
  list(houseId: string): Promise<Member[]>;                                    // GET .../members
  add(houseId: string, userId: string, role?: Role): Promise<Member>;          // POST .../members
  /** 200 o 202: si la baja de admin queda programada, `pendingDemotion` no es null. */
  update(houseId: string, userId: string, patch: { role?: Role; isTreasurer?: boolean; participates?: boolean }): Promise<Member>;
  /** null si sale al momento (204); el miembro con su baja programada si era admin (202). */
  remove(houseId: string, userId: string): Promise<Member | null>;
  leave(houseId: string): Promise<Member | null>;                              // POST .../leave
  cancelDemotion(houseId: string, userId: string): Promise<Member>;            // DELETE .../pending-demotion
}
```

`House`, `Member`, `PendingDemotion`, `Role` (`"admin" | "editor" | "member"`) y `SplitMode` en
`core/src/types.ts`, campo por campo como los devuelve el servidor.

## Requisitos

1. `remove` y `leave` distinguen 204 de 202 con lo que devuelve `Http.request` (`undefined` en un
   204): `null` o el miembro.
2. Ids en la URL con `encodeURIComponent`.

## Verificación

Tests (`houses_test.ts`):

- `crear y listar casas`: `create` → la casa sale en `list()`; quien la crea es admin
  (`members.list`).
- `cambiar la casa`: `update` con nombre y `fixedSplit` → la casa los tiene.
- `quien no es miembro no ve la casa`: otra cuenta → `get` da `ApiError` 404 `not_found`.
- `borrar la casa`: `remove` → `get` da 404.

Tests (`members_test.ts`), con Ana (admin), Bea y Carlos:

- `añadir y cambiar miembros`: `add` de Bea como `editor`; `update` a tesorera → `isTreasurer`.
- `los ingresos solo los ve quien debe`: Carlos (member) en `list` no ve los ingresos de Bea; Ana
  (admin) sí.
- `quitar a un member es al momento`: `remove` de Carlos → `null`; ya no está en la lista.
- `quitar a un admin se programa a 24 h`: Bea admin; `remove` → miembro con
  `pendingDemotion.to === "removed"`; `cancelDemotion` → `pendingDemotion` null.
- `el último admin no puede salir`: Ana sola → `leave` da 409 `last_admin`.

## Fuera de alcance

- Gastos (W4).

## Informe

Ficheros tocados, los tipos nuevos con la función del servidor de la que sale cada uno, y la salida
final de `make test`.

## Revisión (MiniMax‑M3)

- [ ] Cada función usa el método, la ruta y los nombres de campo del servidor.
- [ ] `House` y `Member` coinciden campo por campo con el servidor; los ingresos son opcionales.
- [ ] `remove` y `leave` devuelven `null` en el 204 y el miembro en el 202.
- [ ] Los tests van contra el servidor real.

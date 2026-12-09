---
id: L3
titulo: Épica · Casas, miembros y gastos en local (roles, tesorero, bajas, salir, catálogo y reparto, invitaciones a una casa, historial)
estado: pendiente
quien: m3
depende: L2
intentos: 0
reintentos: 2
criterio: bash ~/.local/share/catdev-bucle/tools/cola.sh hijas L3
---

# Épica L3 · Casas, miembros y gastos, sin servidor

**Lee `tasks/L-diseno.md`**, sobre todo «Reglas comunes de las épicas L».

## Qué se hace

Lo que hoy hacen `client.houses`, `client.members`, `client.expenses` y `client.invites` (las
invitaciones a una casa) contra el servidor de Deno, ahora **sobre el libro de la casa** (L2):

- Cada acción es un evento (`kind` en inglés y en pasado, como los del historial del servidor:
  `house_renamed`, `member_role_changed`, `expense_created`, …).
- Cada regla del servidor es una validación del reductor, que devuelve el **mismo código de error**
  (`ApiError` con `code`).
- Las consultas pliegan el libro.

## Qué hay que copiar

Las reglas, de `../Server/README.md`, secciones «Casas y miembros», «Invitar a una casa con un
código», «Gastos», «Responsables de un gasto» (solo lo de los gastos; lo de dinero es de L5) e
«Historial», más sus módulos `houses`, `house-invites`, `expenses` y `history`.

- **Roles y tesorero.**
- **Bajas de admin a 24 h**, con el `at` del evento y el `now` de la consulta.
- **Salir de una casa.** Lo de «no puede salir con dinero pendiente» se comprueba cuando L4 tenga
  los saldos: deja el gancho y un test pendiente apuntado en las notas.
- **El catálogo de gastos y el reparto asignado**, con `split.ts` y `charge-weights.ts` portados a
  `core/src/local/domain/`.

**Las invitaciones a una casa** son las del diseño («Entrar en una casa»), con las reglas de
caducidad y usos del servidor.

**El historial** es el libro: `history(houseId)` devuelve sus eventos válidos con el mismo `HouseEvent`
de ahora, y **`describeEvent` sigue dando los mismos textos**. Los `kind` nuevos de la maquinaria (L2)
tienen estos textos literales:

| `kind` | Texto |
|---|---|
| `member_added` | `{actor} añadió a {persona}` |
| `member_joined` | `{persona} entró con un código` |
| `key_rotated` | *(no sale en el historial)* |
| `person_rekeyed` | `{actor} recuperó la cuenta de {persona}` |

Si un `kind` del servidor ya tenía texto para «añadir» o «entrar con un código», se usa ese y esta
tabla no cuenta para él: apúntalo en las notas.

## La API

Mismos nombres y tipos que ahora en `houses.ts`, `members.ts`, `expenses.ts` e `invites.ts`, pero
sobre un **`LocalClient`** creado con `createLocalClient({ store, popdata, now, random })` en lugar de
`createClient({ baseUrl })`.

- `members.add(houseId, userId)` pasa a `members.addByPersonCode(houseId, code)`, la de L2.
- Las que ya no tienen sentido (las que solo eran del servidor) se quitan, y se dice en el README.
- El cliente HTTP sigue existiendo hasta L7, pero estas funciones ya no lo usan.

## Cómo probarlo

- Los escenarios de los tests del servidor de esos módulos (`../Server/tests/`), pasados a tests del
  núcleo con dos o tres dispositivos en memoria: mismas reglas, mismos errores.
- Además: **dos admins hacen a la vez algo incompatible** (los dos cambian el tesorero) y todos acaban
  con el mismo, el del evento que va primero en el orden.

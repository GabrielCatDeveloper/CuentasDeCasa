---
id: L8
titulo: Épica · Núcleo de los tickets - los productos de una compra y los nombres que cada persona pone a lo que dice el ticket (en su libro personal)
estado: pendiente
quien: m3
depende: ninguna
intentos: 0
reintentos: 2
criterio: bash ~/.local/share/catdev-bucle/tools/cola.sh hijas L8
---

# Épica L8 · Núcleo de los tickets

**Lee `tasks/L-diseno.md`.** Como L4–L6: eventos, plegado, cliente local y tests (`make check &&
make test`). Decisión de la persona responsable (13/12/2026): leer tickets (foto o PDF) y repartir
cada producto en una casa; lo que la app recuerda de cada producto, solo lo ve quien lo puso.

> **Cambio del 19/12/2026 (persona responsable):** esta épica ya **no depende de UI6**. Es trabajo
> de núcleo, sin interfaz, así que puede ir **en paralelo** mientras la interfaz espera al diseño
> de OpenDesign. Lo único que dependía de la interfaz era el orden, no la técnica: si al integrar
> aparece un hueco (un evento que la app no sabe pintar todavía), se anota en las notas y se sigue.

## 1. Los productos de una compra

- Una compra (`client.purchases.create`, «Las compras de la casa» de `core/README.md`) puede llevar
  `items?: { name: string; amountCents: number }[]`: los productos del ticket que van **a esa casa**.
- Reglas (en `canEmitPurchase` o junto a él, con su `code`):
  - `items` vacío o sin poner: como hoy.
  - Cada `name`, de 1 a 80 caracteres (sin espacios al principio ni al final); cada `amountCents`,
    entero distinto de 0 (un descuento es negativo).
  - La suma de los `amountCents` es **exactamente** el importe de la compra. Si no: `code`
    `purchase_items_mismatch`, mensaje `La suma de los productos no coincide con el importe de la compra`.
  - Como mucho 200 productos: `code` `purchase_too_many_items`, mensaje `Un ticket no puede tener más de 200 productos`.
- Van dentro del evento de la compra (el `charge_created` del cargo suelto, cifrado con la clave de
  la casa) y salen en `Purchase` (y en el cargo, `items`). **Solo** van los productos de esa casa:
  los de otras casas nunca entran en este libro.

## 2. Los nombres de los productos (libro personal)

- Lo que la persona dice que es cada línea del ticket («LECHE ENT 1L» → «Leche entera 1 L») y la
  última casa que eligió, en su **libro propio** (`me:<personId>`, «La cuenta personal en local»):
  cifrado y en todos sus dispositivos; **nunca** en el libro de una casa.
- Evento `ticket_item_named`, `data`: `{ shop: string, raw: string, name: string, houseId: string | null }`.
  `shop` y `raw` se guardan **normalizados** (función pura `normalizeTicketText`: mayúsculas, sin
  tildes, espacios repetidos a uno y sin espacios en los extremos). El último evento para el mismo
  `(shop, raw)` manda. `name` de 1 a 80 caracteres; `houseId` una casa de la persona o `null`.
- Cliente: `client.tickets.setItemName({ shop, raw, name, houseId })` y
  `client.tickets.lookup(shop, raws: string[])`, que devuelve para cada `raw` lo guardado para esa
  tienda o, si no hay, lo último guardado para ese `raw` en **cualquier** tienda, o `null`:
  `{ raw: string; name: string; houseId: string | null; sameShop: boolean } | null`.
- Una `houseId` de una casa de la que la persona ya no es miembro sale como `null`.

## Tests que tienen que estar (con estos casos)

- `normalizeTicketText`: `"  Leche  ent. 1L "` → `"LECHE ENT. 1L"`; `"Plátano canario"` →
  `"PLATANO CANARIO"`.
- Una compra de 1.000 céntimos con productos de 600 y 400: vale; con 600 y 300:
  `purchase_items_mismatch`; con 1.050 y −50 (descuento): vale.
- `lookup` en la misma tienda, en otra tienda (`sameShop: false`) y sin nada (`null`); el segundo
  `setItemName` del mismo `(shop, raw)` manda.
- Otra persona de la casa no ve los nombres de nadie (no están en el libro de la casa).
- Los productos de la compra de la casa A no aparecen en el libro de la casa B.

## Cómo partir

1. Tipos y lógica pura (`normalizeTicketText`, la validación de `items`). 2. Los productos en la
compra (evento, plegado, `Purchase`). 3. Los nombres en el libro personal y `client.tickets`.
4. `core/README.md` («Los tickets»).

---
id: N9
titulo: Épica · Núcleo del historial, los avisos por Telegram, el precio sugerido y las invitaciones con código
estado: pendiente
quien: m3
depende: E11 N10
intentos: 0
reintentos: 2
criterio: bash ~/.local/share/catdev-bucle/tools/cola.sh hijas N9
---

# Épica N9 · Núcleo de historial, avisos e invitaciones

Lo de las épicas E10 y E11 del servidor en el núcleo.

## Reglas comunes de las épicas del núcleo

- **Contrato**: el del servidor (`../Server`), que ya está hecho cuando esta épica empieza (depende
  de su épica). Manda, por este orden: `../Server/openapi.json` si existe, las funciones `*Out` y
  los esquemas Zod de `../Server/src/modules/**/routes.ts`, y `../Server/README.md`. Tipos campo
  por campo como el servidor; nada inventado.
- Como W2–W4: cada función del núcleo es una petición; ids en la URL con `encodeURIComponent`; lo
  opcional que no viene no se manda; los errores llegan como `ApiError` con el `error` del
  servidor. Sin dependencias nuevas.
- **Tests contra el servidor real** (`make test`, con la imagen de `make api-imagen`, que se hace
  desde el último commit de `../Server`), con usuarios nuevos por test (`core/tests/helpers.ts`).
  Cada subtarea lleva sus tests; cada caso de error de la tabla del servidor tiene al menos uno.
- Al final, `core/README.md` (sección de la API que toca) y `ESTADO.md` (`make estado-escribir`).

## Qué tiene que quedar

- `houses.history(houseId, { before?, limit? }): Promise<{ events: HouseEvent[]; next: string | null }>`
  y un ayudante `historyPages(client, houseId)`: un `AsyncGenerator<HouseEvent>` que va pidiendo
  páginas con `next` hasta que no hay más.
- `HouseEvent.kind` como unión de literales con la lista del servidor, y `describeEvent(e): string`
  (lógica pura) con un texto corto en castellano por cada `kind` (p. ej. `charges_generated` →
  «Se generaron los cargos de diciembre de 2026»). Los textos de cada `kind` están en la tabla de
  abajo; ninguno más.
- `me.telegramLinkCode(): Promise<{ code; expiresAt }>`, `me.unlinkTelegram(): Promise<void>`;
  `Me` gana `telegramLinked`.
- `Expense` gana `suggestedAmountCents`.
- `invites.create(houseId, { role?, maxUses?, days? })`, `invites.list(houseId)`,
  `invites.revoke(houseId, inviteId)`, `houses.join(code)`; y `normalizeInviteCode(texto)`
  (lógica pura: quita espacios y guiones y pasa a mayúsculas, como el servidor).

| `kind` | Texto (`{x}` sale de `data` o del actor) |
|---|---|
| `house_created` | `{actor} creó la casa` |
| `house_updated` | `{actor} cambió los datos de la casa` |
| `member_added` | `{actor} añadió a {persona}` (con `via: "invite"`: `{persona} entró con una invitación`) |
| `member_updated` | `{actor} cambió el rol o los datos de {persona}` |
| `member_removed` | `{persona} salió de la casa` |
| `demotion_scheduled` / `demotion_cancelled` | `{persona} dejará de ser admin en 24 h` / `{persona} sigue siendo admin` |
| `expense_created` / `expense_updated` / `expense_deleted` | `{actor} añadió el gasto «{gasto}»` / `{actor} cambió el gasto «{gasto}»` / `{actor} borró el gasto «{gasto}»` |
| `allocations_updated` | `{actor} cambió el reparto de «{gasto}»` |
| `charges_generated` | `Se generaron los cargos de {mes}` |
| `charge_created` / `charge_updated` / `charge_deleted` | `{actor} añadió el cargo «{cargo}»` / `{actor} cambió el cargo «{cargo}»` / `{actor} borró el cargo «{cargo}»` |
| `contribution_created` / `_confirmed` / `_rejected` / `_deleted` | `{persona} puso {importe} en el bote` / `{actor} confirmó {importe} de {persona}` / `{actor} rechazó {importe} de {persona}` / `{persona} quitó su aportación de {importe}` |
| `payment_created` / `_confirmed` / `_rejected` / `_deleted` | `{actor} registró el pago de «{gasto}» ({importe})` / `{actor} confirmó el pago de «{gasto}»` / `{actor} rechazó el pago de «{gasto}»` / `{actor} borró el pago de «{gasto}»` |
| `purchase_created` | `{actor} compró «{cargo}» ({importe})` |

Importes con `formatCents`; `{mes}` como «diciembre de 2026»; `{actor}` sin actor (el servidor) no
sale en ningún texto de la tabla salvo `charges_generated`, que no lo usa.

## Pruebas que tienen que estar (como mínimo)

- Tras crear un gasto y confirmar una aportación, `history` los trae con su `kind`; con 3 eventos
  y `limit: 2`, `historyPages` los da todos en orden.
- `describeEvent` de cada `kind` con datos a mano.
- El código de Telegram tiene 6 cifras; `unlinkTelegram` deja `telegramLinked: false`.
- Invitación de 1 uso: Carlos entra con el código en minúsculas y con guiones; Bea con el mismo →
  409 `invite_code_invalid`; entrar otra vez → 409 `already_member`.

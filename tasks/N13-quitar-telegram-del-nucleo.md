---
id: N13
titulo: Núcleo: quitar los avisos por Telegram (el servidor ya no los tiene)
estado: descartada
quien: flash
depende: E16 N12
intentos: 0
reintentos: 3
criterio: make check && make test && ! grep -rqiE 'telegram' core/src core/mod.ts core/tests && test ! -f core/tests/telegram_test.ts
---

> **Descartada (09/12/2026)**: la app pasa a vivir en los dispositivos (`tasks/L-diseno.md`). Lo que quede de los avisos por Telegram lo quita **L7** con el resto del cliente HTTP.

# Quitar los avisos por Telegram del núcleo

## Objetivo

Decisión de la persona responsable (09/12/2026): Telegram solo sirve para que ella dé invitaciones
de la beta. El servidor ya ha quitado los avisos (su épica E16): `POST /me/telegram/link-code`,
`DELETE /me/telegram` y el campo `telegramLinked` de `GET /me` ya no existen. El núcleo los quita
también, sin dejar nada.

## Lo que se va

- `core/src/me.ts`: `telegramLinkCode()` y `unlinkTelegram()` (de la interfaz y de la
  implementación) y el import de `TelegramLinkCode`.
- `core/src/types.ts`: la interfaz `TelegramLinkCode` y el campo `telegramLinked` de `Me`.
- `core/tests/telegram_test.ts` entero, y en los demás tests lo que use esas funciones o ese campo.
- `core/README.md`: lo de los avisos por Telegram (en la sección «Historial, avisos e
  invitaciones», que pasa a llamarse **«Historial e invitaciones»**).
- `ESTADO.md`: la nota de la tarea.

Nada más cambia: el historial, las invitaciones con código, el precio sugerido y el plan de pagos
se quedan como están. Lee `.opencode/skills/cdc-ejecutar/SKILL.md` y `cdc-nucleo-tests`.

## Informe

Ficheros tocados y la salida de `make check` y de `make test`.

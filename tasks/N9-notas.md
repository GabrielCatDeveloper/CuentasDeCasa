# Notas de N9 · Núcleo del historial, avisos e invitaciones

Decisiones que la épica **no** da y que son del principal. Lo que sí da, se copia letra por letra.

## 1 · Los `kind` que no tienen texto: `describeEvent` devuelve la cadena vacía

La épica dice: «`HouseEvent.kind` como unión de literales con la lista del servidor» y «Los textos de
cada `kind` están en la tabla de abajo; **ninguno más**».

La lista del servidor (`HouseEventKind` en `../Server/src/modules/history/events.ts`) tiene **38**
`kind` y la tabla de la épica tiene **24**: los 14 que sobran (`charge_skipped`, `charge_unskipped`,
`refund_created`, `responsibility_accepted`, `responsibility_rejected`, `reserve_created`,
`reserve_deposit`, `reserve_emergency`, `charge_postponed`, `charge_unpostponed`,
`name_correction_requested`, `name_correction_approved` y `name_correction_rejected`) **sí** se
apuntan en el servidor y **sí** salen en el historial, pero la épica **no** les da texto.

**Lo que se ha hecho**: `describeEvent` devuelve la **cadena vacía** `""` para esos `kind`. Es lo
único que se puede hacer sin inventar un texto visible (regla de la épica: «no inventes ninguno»).

**Lo que hay que decidir**: si esos sucesos deben tener texto en el historial, hace falta la tabla de
textos que falta. Como varios de ellos ya tienen su propia pantalla (lo saltado, lo aplazado, las
correcciones de nombre, las reservas), puede que el texto se componga en la interfaz y no en el
núcleo.

## 2 · Un suceso sin actor: la llave `{actor}` se queda en el texto

La épica dice: «`{actor}` sin actor (el servidor) no sale en ningún texto de la tabla salvo
`charges_generated`, que no lo usa».

Eso es así **casi** todo: de los 24 `kind` de la tabla, solo `charges_generated` lo hace el servidor
(`actorId: null`). Pero el servidor también apunta `member_updated` **sin actor** cuando **aplica** una
baja de admin que estaba programada (`../Server/src/modules/houses/demotions.ts`, línea 113): ese
suceso llega a la casa con `actor: null` y su texto es «`{actor}` cambió el rol o los datos de
`{persona}`».

**Lo que se ha hecho**: cuando el actor es `null`, la llave `{actor}` **se queda tal cual** en el
texto (no se borra ni se sustituye por otra cosa). Es lo único que no inventa un texto visible.

**Lo que hay que decidir**: si ese suceso (y el `member_removed` que también apunta el servidor sin
actor) necesita un texto propio —por ejemplo, que el texto de `member_updated` sin actor sea
«{persona} ya no es admin»— o si la interfaz decide cómo mostrarlo.

## 3 · El `data` del suceso: el núcleo lo tipa con los campos que el servidor escribe

El servidor manda el `data` del suceso **sin forma fija** (`data: z.unknown()` en
`historyEventSchema`), así que el núcleo no puede copiar un esquema: lo tipa con **la unión de los
campos que el servidor escribe de verdad**, todos opcionales (`name`, `username`, `userId`,
`amountCents`, `category`, `period`, `role`, `via`, `count`, `isTreasurer`, `participates`, `demoteTo`,
`allocations` y `expenseId`). Cada `kind` usa solo los suyos.

Los campos y de dónde salen están en N9.1. **Lo que hay que confirmar**: que esa lista esté completa
(o que sobre o falte alguno), y si en algún momento el servidor escribe un `data` con un campo que no
está, el núcleo lo ignora (no rompe nada, pero el texto puede salir sin ese dato).

## 4 · El texto de un suceso sin `data`: sale con la llave puesta

Cuando un `kind` necesita un dato que su suceso no trae (por ejemplo, un `expense_created` sin
`name`), el texto sale con la llave **sin rellenar** («`Ana añadió el gasto «{gasto}»`»).

**Lo que hay que decidir**: si prefieres que salga otra cosa (un texto genérico, o el `kind` en claro).
De momento es lo único que no inventa texto.

## 5 · `normalizeInviteCode`: copia la del servidor, con su validación

La épica dice: «`normalizeInviteCode(texto)` (lógica pura: quita espacios y guiones y pasa a
mayúsculas, **como el servidor**)».

La del servidor (`../Server/src/modules/house-invites/codes.ts`, líneas 44–49) hace **más**: además de
quitar espacios y guiones y pasar a mayúsculas, devuelve la **cadena vacía** si el resultado no son
**10** caracteres del alfabeto `ABCDEFGHJKMNPQRSTUVWXYZ23456789`.

**Lo que se ha hecho**: la del núcleo es **exactamente** la del servidor, con la validación incluida.
Lo que se manda al servidor en `houses.join(code)` es el código **tal cual** (sin normalizar): el
servidor ya lo normaliza.

**Lo que hay que confirmar**: que el núcleo devuelva `""` para un código inválido (y no el código
«limpio»).

## 6 · El precio sugerido: solo el campo

La épica dice: «`Expense` gana `suggestedAmountCents`». El servidor ya lo manda en el
`expenseOutSchema` (`../Server/src/modules/expenses/routes.ts`, línea 270), con la regla de que es el
**real por cargo** del último pago confirmado, y sale solo cuando se diferencia en **más de un 5 %** de
lo previsto (`../Server/src/modules/expenses/expense-suggestion.ts`).

**Lo que se ha hecho**: el tipo `Expense` del núcleo **gana** el campo `suggestedAmountCents:
number | null` y nada más: no hay ninguna función nueva en el núcleo (el precio lo calcula el
servidor, y `expenses.list` y `expenses.get` ya lo devuelven).

**Lo que hay que confirmar**: si la interfaz quiere la función pura del servidor
(`sugerirPrecioReal`) en el núcleo, o si le vale con el campo.

## 7 · `historyPages` pide la primera página sin `limit`

La épica dice: «un ayudante `historyPages(client, houseId)`: un `AsyncGenerator<HouseEvent>` que va
pidiendo páginas con `next` hasta que no hay más».

**Lo que se ha hecho**: la primera página se pide **sin `before`** y **sin `limit`** (el servidor pone
su límite por defecto, **50**), y las siguientes con el `next` de la anterior como `before`. La función
**no** lleva `limit` como parámetro.

**Lo que hay que confirmar**: si quieres que `historyPages` acepte un `limit` (para no pedir páginas de
50), o si el límite del servidor está bien.

## 8 · `history` va en `HousesApi` y `join` también

La épica nombra `houses.history(...)` y `houses.join(code)`, así que las dos van en `HousesApi`
(`core/src/houses.ts`), no en un módulo aparte. `historyPages` sí va aparte, en `core/src/history.ts`,
porque es un ayudante suelto (no un método del cliente) y necesita el tipo `Client`.

**Lo que hay que confirmar**: que `houses.join` devuelva el `Member` (el servidor devuelve el
`memberOutSchema`, que es exactamente el `Member` del núcleo).

## 9 · La sección del README

El nombre de la sección lo decidió ya el principal en `tasks/N5-notas.md` (punto 2): la sección de esta
épica se llama **`## Historial, avisos e invitaciones`**. N9.5 la crea con ese título exacto.

## Respuestas del principal (06/12/2026)

- **1**: cambia. Los 13 `kind` sin texto **tienen** texto en el historial (son 37 `kind`, no 38).
  Los textos están en N9.1, letra por letra.
- **2**: cambia. Sin actor (el servidor, o una persona que ya no existe), `{actor}` es **`Alguien`**.
  `member_updated` sin actor y con `role` `member`/`editor` (la baja de admin que aplica el
  servidor) dice **`{persona} ya no es admin`**.
- **3**: casi completa. Faltaban `expenseName` (las responsabilidades) y `oldName`, `newName` y
  `target` (las correcciones de nombre); ya están en N9.1.
- **4**: cambia. Si falta un dato que el texto necesita, `describeEvent` devuelve `""` y la
  interfaz no enseña la fila. Nunca sale una llave sin rellenar.
- **5–9**: aceptadas tal como están.

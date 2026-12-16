---
id: C7
titulo: Épica · El contacto que ya usa la app - vincular un contacto con una persona de tus casas, su nombre se queda como apodo privado y sus deudas abiertas pasan como propuestas que la otra persona acepta o rechaza
estado: pendiente
quien: m3
depende: UI3
intentos: 0
reintentos: 2
criterio: bash ~/.local/share/catdev-bucle/tools/cola.sh hijas C7
---

# Épica C7 · El contacto que ya usa la app

Lo decide el principal (16/12/2026). Un **contacto** es un nombre que solo existe en tu libro
privado (`me`): «Mamá», «Marta». Si esa persona **se pone a usar la app**, quieres que deje de ser
un nombre y pase a ser **ella**, sin perder lo que teníais apuntado.

**Lee antes `core/src/local/personal.ts` (los dos plegados, `me` y `pair`, y quién decide en
cada uno), `core/src/local/client.ts` (`contacts`, `debts`, `libroDePareja`, `otraParteDe`) y el
apartado «Crecer sin rehacer» de `tasks/E-diseno.md` (las reglas 1, 2 y 6: tipos de evento nuevos
y campos opcionales nuevos, sí; cambiar lo que significa uno que existe, no).**

## Las reglas (no se negocian)

1. **El nombre que tú le pusiste es un apodo y es privado.** Se queda en tu libro `me` y **nunca**
   viaja al libro de pareja, ni a ningún otro libro, ni a popdata. La otra persona **no lo ve
   nunca**. Ningún evento del libro `pair` lleva el apodo.
2. **Tú ves el apodo** en todos los sitios de **tu cuenta personal** donde sale esa persona (la
   lista de deudas, el detalle de una deuda, el resumen, «Por aceptar»). Debajo, como detalle, su
   nombre de la app («Carmen López»), para que sepas quién es.
3. **Las deudas no cambian de libro por las buenas.** Las deudas **abiertas** con el contacto se
   **proponen** en el libro de pareja (nacen `pending_acceptance`, como cualquier deuda con una
   persona): la otra persona **acepta o rechaza** cada una. Si no, podrías cargarle deudas a
   cualquiera sin su permiso.
4. **No se pierde nada.**
   - La deuda del contacto **no se borra** del libro `me`: se queda, enlazada a la propuesta.
   - Mientras la propuesta está **pendiente**, cuenta **la del contacto** (una sola vez: nunca las
     dos a la vez en el resumen).
   - Si la otra persona la **acepta**, cuenta la del libro de pareja y la del contacto deja de
     salir entre las abiertas (queda en el historial del contacto como «Pasada a Carmen»).
   - Si la **rechaza**, la del contacto **sigue abierta como estaba**, y sale el aviso de que la
     rechazó.
   - Lo que se propone es **lo que queda** (`remainingCents`), con la misma nota. Las devoluciones
     ya hechas se quedan en el libro `me`.
5. **Las deudas saldadas no se mandan.** El historial con el contacto se queda en tu libro privado.
6. **Solo con gente de tus casas.** Hoy el libro de pareja solo se abre con quien compartes casa
   (`otraParteDe`). Con nadie más (ni por código de persona): eso será otra épica cuando exista
   «conocidos».
7. **Una persona, un contacto.** No se pueden vincular dos contactos a la misma persona (error
   `person_already_linked`); un contacto vinculado no se puede volver a vincular con otra
   (`contact_already_linked`). Se puede **desvincular** mientras no haya ninguna deuda aceptada
   en el libro de pareja que venga de él (las pendientes se retiran: `remove` de la propuesta).
8. **Un contacto vinculado no se borra** mientras tenga deudas que cuentan (las del libro `me`
   abiertas). Si todas han pasado o están saldadas, se puede borrar: el apodo se va con él.
9. **Apuntar una deuda nueva con un contacto vinculado** la apunta **con la persona** (libro de
   pareja), no con el contacto. En «¿Quién?» sale una sola vez, con el apodo.

## Lo que hay que hacer

### Núcleo (`core/`)

- Libro `me`, eventos **nuevos** (tipos nuevos, nada existente cambia de significado):
  - `contact_linked { contactId, personId }`: valida que el contacto existe, no está borrado ni
    vinculado, y que ningún otro contacto vivo está vinculado a `personId`.
  - `contact_unlinked { contactId }`.
  - `contact_debt_proposed { debtId, pairDebtId }`: la deuda del contacto `debtId` se ha propuesto
    como `pairDebtId` en el libro de pareja.
- `PersonalContact` gana `linkedPersonId?: string` (opcional). `Contact` (`types.ts`) gana
  `linkedPerson?: { userId: string; name: string; username: string }` (opcional).
- `Party` gana `nickname?: string` (opcional): el apodo, solo cuando la otra parte es una persona
  vinculada a un contacto tuyo. `name` sigue siendo su nombre de la app.
- `contacts.link(contactId, userId)`:
  1. comprueba las reglas 6 y 7;
  2. escribe `contact_linked` en `me`;
  3. por cada deuda **abierta** del contacto con lo que queda > 0, crea en el libro de pareja una
     deuda (`debt_created`, misma dirección, `amountCents = remainingCents`, la misma nota, **sin el
     apodo**) y escribe `contact_debt_proposed` en `me`.
  Si algo falla a medias, lo ya escrito vale (son eventos firmados) y `link` se puede **repetir**:
  solo propone las que aún no tienen propuesta.
- `contacts.unlink(contactId)`: regla 7 (retira las propuestas pendientes y escribe
  `contact_unlinked`).
- **La cuenta** (`summary`, `debts.list`): aplica la regla 4 sin contar nada dos veces. La deuda del
  contacto cuenta mientras su propuesta esté pendiente o rechazada (o no exista); deja de contar
  cuando la propuesta está abierta o saldada.
- `debts.list` y `debts.get` rellenan `counterparty.nickname` desde el libro `me`.
- `debts.create` con `contactId` de un contacto vinculado → la crea con la persona (regla 9).
- Tests nuevos en `core/tests/local_contacto_vinculado_test.ts`, como mínimo:
  - `el apodo nunca sale del libro propio` (ningún evento del libro `pair` ni ningún paquete lleva
    el apodo: se busca el texto en los bytes);
  - `las deudas abiertas pasan como propuestas y la otra persona decide`;
  - `una deuda nunca cuenta dos veces` (pendiente, aceptada, rechazada, saldada);
  - `si la rechaza, la del contacto sigue abierta`;
  - `link se puede repetir sin duplicar propuestas`;
  - `una persona, un contacto`;
  - `apuntar con un contacto vinculado lo apunta con la persona`.

### App (`app/`)

- En el detalle del contacto (de UI3.8–UI3.10), el botón **«Ya usa la app»** → la pantalla
  «Vincular a {apodo}»: la lista de la gente de tus casas (sin las ya vinculadas), elegir una y
  confirmar.
- El diálogo de confirmar dice cuántas deudas se le propondrán y que **tu apodo no lo verá**.
- En las filas de deuda y en el detalle: el apodo como texto principal y el nombre de la app como
  detalle.
- Las claves de texto, **letra por letra** como en la tabla de abajo (es). Las de ca y en las pone el
  principal: **no** se tocan `ca.ts` ni `en.ts`.
- Un recorrido e2e: crear un contacto con una deuda, vincularlo, ver la propuesta en el otro lado,
  aceptarla y ver que el resumen no cuenta dos veces.

### Textos (es, los decide el principal)

| Clave | Texto |
| --- | --- |
| `contactos.vincular.boton` | `Ya usa la app` |
| `contactos.vincular.titulo` | `Vincular a {apodo}` |
| `contactos.vincular.texto` | `Elige quién es en tus casas. {apodo} seguirá siendo tu apodo: solo lo ves tú.` |
| `contactos.vincular.vacio` | `No hay nadie de tus casas que puedas elegir.` |
| `contactos.vincular.confirmar.titulo` | `¿{apodo} es {nombre}?` |
| `contactos.vincular.confirmar.deudas.one` | `Le propondremos 1 deuda abierta. Tendrá que aceptarla.` |
| `contactos.vincular.confirmar.deudas.other` | `Le propondremos {n} deudas abiertas. Tendrá que aceptarlas.` |
| `contactos.vincular.confirmar.sinDeudas` | `No hay deudas abiertas que proponer.` |
| `contactos.vincular.confirmar.apodo` | `{nombre} no verá tu apodo.` |
| `contactos.vincular.confirmar.boton` | `Vincular` |
| `contactos.vinculado` | `Es {nombre} en la app` |
| `contactos.desvincular.boton` | `Desvincular` |
| `deudas.pasada` | `Pasada a {nombre}` |
| `deudas.propuesta` | `Propuesta a {nombre}: falta que la acepte` |
| `deudas.propuestaRechazada` | `{nombre} la ha rechazado: sigue apuntada a {apodo}` |
| `error.person_already_linked` | `Esa persona ya está vinculada a otro contacto` |
| `error.contact_already_linked` | `Ese contacto ya está vinculado` |

## Lo que no entra

- Vincular con alguien que no está en tus casas (código de persona, «conocidos»).
- Poner apodo a cualquier persona sin haber sido contacto (se puede hacer después con el mismo
  `nickname`; aquí solo nace de un contacto).
- Que la otra persona sepa que antes era un contacto tuyo.

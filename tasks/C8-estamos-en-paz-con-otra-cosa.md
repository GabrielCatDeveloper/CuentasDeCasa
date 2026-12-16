---
id: C8
titulo: Épica · Estamos en paz con otra cosa y los tratos - una deuda se puede saldar (entera o en parte) con algo que no es dinero («si friegas los platos estamos en paz»), y las dos partes pueden negociar un trato (qué se paga, cómo y en cuántas partes) con propuestas y contrapropuestas
estado: pendiente
quien: m3
depende: UI3
intentos: 0
reintentos: 2
criterio: bash ~/.local/share/catdev-bucle/tools/cola.sh hijas C8
---

# Épica C8 · Estamos en paz con otra cosa y los tratos

Lo decide el principal (16/12/2026). Entre gente que se conoce, muchas deudas no se pagan con
dinero: «si friegas los platos esta semana, estamos en paz», «te lo cambio por la cena del
viernes». La app tiene que poder apuntarlo **sin inventarse que hubo dinero**.

**Lee antes `core/src/local/personal.ts` (las devoluciones: `repayment_created`,
`repayment_confirmed`, `repayment_rejected` y quién decide), `core/src/local/client.ts`
(`debts.repay`) y el apartado «Crecer sin rehacer» de `tasks/E-diseno.md` (reglas 1, 2 y 6).**

## La idea: es una devolución, pero «en especie»

No hace falta un mecanismo nuevo. Saldar con otra cosa es **una devolución** que, en vez de dinero,
lleva **qué se ha hecho a cambio**. Así hereda todas las reglas que ya funcionan:

1. **Decide la otra parte.** Quien la apunta no la confirma: la confirma o rechaza la otra persona,
   igual que una devolución de dinero. Nadie se da por pagado solo.
2. **Entera o en parte.** Por defecto, por **todo lo que queda** («estamos en paz»). Se puede bajar
   a una parte («los platos valen 10 €»). Nunca más de lo que queda (`repayment_too_big`).
3. **Con un contacto** (libro `me`), como cualquier devolución con un contacto.
4. **Sale en el historial** de la deuda como lo que es: «Fregar los platos · 25,00 €», no como un
   pago de dinero.

## Lo que hay que hacer

### Núcleo (`core/`)

- `repayment_created` gana un campo **opcional** `inKind: string` (1 a 120 caracteres, sin
  espacios al principio ni al final): qué se hizo a cambio. Si viene, es una devolución en
  especie; si no, de dinero (lo de siempre, nada cambia de significado).
- El reductor lo valida (`validation` si está vacío o es demasiado largo). Todo lo demás (deuda
  abierta, no más de lo que queda, quién decide) es la regla de siempre.
- `PersonalRepayment` y `Repayment` (`types.ts`) ganan `inKind: string | null`.
- `debts.repay(debtId, { amountCents, paidAt, note?, inKind? })`: el campo nuevo, opcional.
- `debts.settleInKind(debtId, { inKind, amountCents?, paidAt })`: atajo que apunta una devolución
  en especie por **todo lo que queda** si no viene `amountCents`.
- Tests nuevos en `core/tests/local_en_especie_test.ts`, como mínimo:
  - `estamos en paz salda lo que queda cuando la otra parte lo confirma`;
  - `quien lo apunta no se lo confirma solo`;
  - `si la rechaza, la deuda sigue como estaba`;
  - `en parte: queda el resto`;
  - `nunca más de lo que queda`;
  - `una devolución sin inKind sigue siendo de dinero`;
  - `con un contacto también`.

### App (`app/`)

- En el detalle de una deuda abierta (de UI3.10–UI3.11), junto a «Apuntar una devolución», el
  botón **«Estamos en paz con otra cosa»**: la pantalla con el campo **«¿A cambio de qué?»**
  (obligatorio), el importe (relleno con lo que queda, se puede bajar) y la fecha.
- En la lista de devoluciones de la deuda, las en especie llevan su texto como título y el importe
  como detalle; las pendientes, con los botones de confirmar y rechazar de siempre.
- Las claves de texto, **letra por letra** como en la tabla de abajo (es). Las de ca y en las pone el
  principal: **no** se tocan `ca.ts` ni `en.ts`.
- Un recorrido e2e: Ana le debe 25 € a Bea; Ana apunta «Fregar los platos esta semana» por todo;
  Bea lo confirma; la deuda queda saldada y el resumen de las dos cuadra.

### Textos (es, los decide el principal)

| Clave | Texto |
| --- | --- |
| `especie.boton` | `Estamos en paz con otra cosa` |
| `especie.titulo` | `Estamos en paz con otra cosa` |
| `especie.texto` | `Si la deuda se paga con un favor o con otra cosa en vez de dinero, apúntalo aquí. {nombre} tendrá que confirmarlo.` |
| `especie.texto.contacto` | `Si la deuda se paga con un favor o con otra cosa en vez de dinero, apúntalo aquí.` |
| `especie.que` | `¿A cambio de qué?` |
| `especie.que.ejemplo` | `Por ejemplo: fregar los platos esta semana` |
| `especie.importe` | `¿Por cuánto?` |
| `especie.importe.ayuda` | `Por todo lo que queda, o baja el importe si solo cubre una parte.` |
| `especie.guardar` | `Apuntar` |
| `especie.fila` | `{que} · {importe}` |
| `especie.porConfirmar` | `{nombre} dice que estáis en paz con: {que}` |
| `especie.error.vacio` | `Escribe a cambio de qué` |
| `especie.error.largo` | `Como mucho, 120 caracteres` |

## Los tratos: negociar cómo se paga (lo pide el principal, 16/12/2026)

Antes de pagar, las dos partes pueden **negociar los términos**: pagarlo todo de una vez o en
partes, con dinero, con otra cosa o mezclado. «Te pago 20 € a final de mes y el resto te lo cambio
por fregar los platos esta semana.»

### Las reglas

1. **Un trato es una lista de partes.** Cada parte es **dinero** (un importe) o **otra cosa** (qué
   se hace, con el importe que cubre). Puede llevar una **fecha orientativa** («antes del 31»). La
   suma de las partes es **todo lo que queda** o **menos** (lo que no cubra el trato sigue debiéndose
   como siempre). Nunca más de lo que queda.
2. **Lo propone cualquiera de las dos partes** y **decide la otra**: aceptar, rechazar o
   **contraproponer**. Contraproponer es proponer otro trato que **sustituye** al pendiente (el
   pendiente queda como «cambiado por otra propuesta»): el turno pasa a la otra persona. Se puede ir
   y volver las veces que haga falta. Quien propone puede **retirar** su propuesta mientras esté
   pendiente.
3. **Un solo trato en marcha por deuda.** Si ya hay uno aceptado, una propuesta nueva es
   **renegociar**: el aceptado sigue valiendo hasta que la otra parte acepte el nuevo.
3b. **Lo que no está hecho se puede cambiar, si las dos partes aceptan** (lo pide el principal,
   16/12/2026: «que quede todo orgánico»). Renegociar un trato en marcha:
   - **lo hecho no se toca**: las partes ya cumplidas (con su devolución **confirmada**) se quedan
     como están y **no** entran en la propuesta nueva;
   - **lo que está por confirmar** (una devolución enlazada pendiente) tampoco: hay que esperar a
     que se confirme o se rechace (si se rechaza, esa parte vuelve a estar por hacer y sí se puede
     cambiar);
   - **lo que está por hacer** se puede cambiar como se quiera: otro importe, pasar de dinero a otra
     cosa o al revés, partirlo en más partes, juntarlas, cambiar la fecha o quitarla;
   - la pantalla de renegociar **empieza con las partes por hacer** del trato en marcha, y enseña
     aparte lo ya hecho;
   - la suma de lo nuevo cabe en **lo que queda** en ese momento (lo hecho ya está descontado);
   - se puede renegociar las veces que haga falta, y cada cambio lo acepta la otra parte (si no,
     sigue el trato de antes).
   En el núcleo: `replaces` de un trato **aceptado** solo vale si la propuesta nueva **no trae** las
   partes hechas ni las por confirmar (`deal_part_locked` si las trae o si queda alguna por
   confirmar entre las que cambia), y el historial de la deuda guarda **todos** los tratos, el de
   antes y el de ahora, para ver cómo se fue acordando.
4. **Un trato aceptado no paga nada por sí solo.** Cada parte se va cumpliendo con una
   **devolución** (de dinero o en especie, la de arriba) enlazada a esa parte; y la devolución, como
   siempre, la confirma la otra persona. Así nadie se da por pagado solo, ni siquiera con trato.
5. **Ver cómo va**: en la deuda, el trato en marcha con cada parte y su estado (por hacer, por
   confirmar, hecha).
6. **Con un contacto** (libro `me`, sin otra parte): el trato es una nota tuya, aceptado al
   momento, para acordarte de lo que hablasteis.
7. **Si la deuda cambia** (se salda por otro lado, se borra), el trato deja de estar en marcha. Al
   aceptar, la suma tiene que seguir cabiendo en lo que queda (si no, `deal_too_big` y hay que
   proponer otro).

### Núcleo

- Eventos nuevos (libro `pair` y libro `me`):
  - `deal_proposed { dealId, debtId, parts: [{ partId, kind: "money" | "in_kind", amountCents,
    inKind?, dueDate? }], replaces?: dealId }`;
  - `deal_accepted { dealId }`, `deal_rejected { dealId }`, `deal_withdrawn { dealId }`.
- El reductor: quién decide (nunca quien propone), `replaces` solo sustituye un trato **pendiente**
  de la otra parte o uno **aceptado** (renegociar), las sumas (`deal_too_big`), `dueDate`
  "YYYY-MM-DD" opcional y sin mirar ningún reloj, `inKind` como arriba.
- `repayment_created` gana otro campo **opcional**, `dealPartId`: la parte del trato que cumple
  (tiene que ser de un trato aceptado y en marcha de esa deuda, y el importe, el de la parte).
- `Debt` gana `deal: Deal | null` (el que está en marcha) y `dealProposal: Deal | null` (el
  pendiente), con sus partes y el estado de cada una.
- `debts.proposeDeal`, `debts.acceptDeal`, `debts.rejectDeal`, `debts.withdrawDeal`, y
  `debts.repay(..., { dealPartId })`.
- Tests en `core/tests/local_tratos_test.ts`, como mínimo: `propone uno y decide el otro`,
  `contraproponer sustituye y pasa el turno`, `renegociar no quita el trato hasta que se acepta`,
  `renegociar cambia solo lo que está por hacer`, `lo hecho no se toca`, `lo que está por confirmar
  no se puede cambiar hasta que se decida`,
  `un trato no paga nada solo`, `cada parte se cumple con una devolución que confirma la otra
  persona`, `nunca más de lo que queda`, `con un contacto se acepta al momento`.

### App

- En la deuda, el botón **«Proponer un trato»**: la pantalla para montar las partes (añadir parte
  de dinero, añadir parte de otra cosa, importe, fecha opcional), con lo que queda y lo que cubre
  el trato siempre a la vista.
- La propuesta recibida, con **Aceptar**, **Rechazar** y **Proponer otra cosa** (abre la misma
  pantalla con las partes de la propuesta para cambiarlas).
- El trato en marcha en el detalle de la deuda, con cada parte y el botón «Ya está hecho» (apunta la
  devolución enlazada).

| Clave | Texto |
| --- | --- |
| `trato.boton` | `Proponer un trato` |
| `trato.titulo` | `Un trato para pagar` |
| `trato.texto` | `Decidid cómo se paga: de una vez o en partes, con dinero o con otra cosa. {nombre} tendrá que aceptarlo.` |
| `trato.texto.contacto` | `Apunta cómo quedasteis en pagarlo: de una vez o en partes, con dinero o con otra cosa.` |
| `trato.parte.dinero` | `Añadir un pago` |
| `trato.parte.especie` | `Añadir otra cosa` |
| `trato.parte.fecha` | `Para cuándo (opcional)` |
| `trato.parte.quitar` | `Quitar esta parte` |
| `trato.cubre` | `El trato cubre {cubre} de {queda}` |
| `trato.cubre.todo` | `El trato cubre todo lo que queda` |
| `trato.enviar` | `Proponer` |
| `trato.recibido` | `{nombre} te propone un trato` |
| `trato.aceptar` | `Aceptar` |
| `trato.rechazar` | `Rechazar` |
| `trato.contraproponer` | `Proponer otra cosa` |
| `trato.retirar` | `Retirar la propuesta` |
| `trato.esperando` | `Esperando a que {nombre} responda` |
| `trato.enMarcha` | `El trato` |
| `trato.parte.porHacer` | `Por hacer` |
| `trato.parte.porConfirmar` | `Por confirmar` |
| `trato.parte.hecha` | `Hecha` |
| `trato.parte.hecho` | `Ya está hecho` |
| `trato.renegociar` | `Proponer otro trato` |
| `trato.error.vacio` | `Añade al menos una parte` |
| `trato.renegociar.texto` | `Lo hecho se queda como está. Cambia lo que falta: {nombre} tendrá que aceptarlo.` |
| `trato.renegociar.hecho` | `Ya hecho` |
| `trato.renegociar.bloqueada` | `Esta parte está por confirmar: no se puede cambiar hasta que {nombre} la confirme o la rechace.` |
| `trato.error.grande` | `El trato no puede cubrir más de lo que queda` |

## Lo que no entra

- Plazos que la app haga cumplir: la fecha de cada parte es **orientativa** (la hora del
  dispositivo puede estar mal, ver C6) y nunca cambia nada sola.
- Saldar con otra cosa el saldo de **una casa** (la cuota, los gastos): solo la cuenta personal.

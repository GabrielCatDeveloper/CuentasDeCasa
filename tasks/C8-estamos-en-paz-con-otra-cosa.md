---
id: C8
titulo: Épica · Estamos en paz con otra cosa - una deuda se puede saldar (entera o en parte) con algo que no es dinero («si friegas los platos estamos en paz»), y lo confirma la otra parte como cualquier devolución
estado: pendiente
quien: m3
depende: UI3
intentos: 0
reintentos: 2
criterio: bash ~/.local/share/catdev-bucle/tools/cola.sh hijas C8
---

# Épica C8 · Estamos en paz con otra cosa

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

## Lo que no entra

- Un «trato» por adelantado que se marque como hecho después (oferta → hecho). Si hace falta,
  será otra épica: aquí se apunta cuando ya está hecho o acordado, y la otra parte lo confirma.
- Saldar con otra cosa el saldo de **una casa** (la cuota, los gastos): solo la cuenta personal.

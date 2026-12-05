---
id: N8
titulo: Épica · Núcleo de saldos, estado de los gastos y resumen del mes; el escenario completo
estado: pendiente
quien: m3
depende: E8 N7
intentos: 0
reintentos: 2
criterio: bash ~/.local/share/catdev-bucle/tools/cola.sh hijas N8
---

# Épica N8 · Núcleo de saldos y el escenario completo

Lo de la épica E8 del servidor en el núcleo, y la prueba de que el núcleo hace **todo** lo que la
app necesita para el día a día.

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

```ts
// Client gana:
readonly balances: BalancesApi;

export interface BalancesApi {
  house(houseId: string): Promise<Balance>;                       // GET .../balance
  person(houseId: string, userId: string): Promise<PersonBalance>; // GET .../balance/:userId
  expensesStatus(houseId: string, period?: string): Promise<ExpenseStatus[]>;
  month(houseId: string, period: string): Promise<Month>;          // GET .../months/:period
}
```

Tipos como `BalanceOut`, `PersonBalanceOut`, `ExpenseStatusOut` y `MonthOut`.

## El escenario completo

`core/tests/escenario_test.ts` hace, **solo con funciones del núcleo**, el escenario de aceptación
del servidor (`../Server/tests/escenario_test.ts` y el `ROADMAP.md` del servidor): Ana, Bea y
Carlos, la casa, los gastos, los cargos del mes, aportaciones al bote confirmadas, el pago del saco
de los gatos, una compra, una deuda en la cuenta personal, y comprueba los saldos y el resumen del
mes con **las mismas cifras** que el test del servidor. Si alguna cifra no cuadra, el fallo está en
el núcleo (el servidor ya está probado).

## Pruebas que tienen que estar (como mínimo)

- El escenario completo.
- `person` de alguien que nunca estuvo en la casa → 404 `member_not_found`.
- `month` con un periodo mal formado → 404 `not_found`.
- Salir de la casa con saldo → 409 `member_has_balance`.

## Al final

`core/README.md` con la lista de **todas** las funciones del cliente agrupadas como en la app
(cuenta, casas, gastos, cargos, bote y pagos, cuenta personal, saldos), cada una con su ruta del
servidor: es lo que usará el frontend.

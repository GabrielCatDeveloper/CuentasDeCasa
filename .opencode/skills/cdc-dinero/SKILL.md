---
name: cdc-dinero
description: Las reglas del dinero en CuentasDeCasa: céntimos enteros, el reparto por el resto mayor (split), pesos por ingresos o a partes iguales, periodos YYYY-MM y cómo recalcular a mano un caso para escribir o revisar un test. Léela en cualquier tarea que toque importes, repartos, cargos, pagos o saldos.
---

# Dinero, repartos y periodos

## Céntimos enteros, siempre

- Todo importe es un **entero en céntimos**: `amountCents: number` (TS) / `Int` (Prisma).
- Nunca `Float`, `Decimal`, `toFixed`, `parseFloat`, ni dividir sin repartir el resto.
- Entrada de la persona en la WebApp: `parseEuros("1.234,56") → 123456`; salida:
  `formatCents(123456) → "1.234,56 €"` (núcleo, `core/src/money.ts`).

## El reparto: `split` (resto mayor)

`split(amountCents, weights)` en `../Server/src/domain/split.ts` (en el servidor, `src/...`):

1. A cada uno le toca `floor(importe × peso / sumaPesos)`.
2. Los céntimos que sobran se dan, de uno en uno, a quien tenga **mayor resto**
   (`importe × peso mod sumaPesos`); a igual resto, el que va **antes en la lista**.
3. Las partes **suman exactamente** el importe. Siempre. Si un test no lo comprueba, falta.

Ejemplos para comprobar a mano:

| Importe | Pesos | Partes |
|---|---|---|
| 9000 | 1, 1, 1 | 3000, 3000, 3000 |
| 1000 | 1, 1, 1 | 334, 333, 333 |
| 3000 | 1, 2 | 1000, 2000 |
| 1800 | 1, 2 (gatos) | 600, 1200 |
| 10000 | 200000, 100000, 100000 (ingresos) | 5000, 2500, 2500 |
| 100 | 1, 1, 1 | 34, 33, 33 |

Porcentajes que se muestran: `peso / suma × 100` con dos decimales (1 de 3 → `33,33 %`,
2 de 3 → `66,67 %`).

## Quién paga y con qué peso (`chargeWeights`, `src/domain/charge-weights.ts`)

- `fixed` y `variable`: entre quienes **participan** (`participates`), a partes iguales o por
  ingresos según el modo de la casa (`fixedSplit` / `variableSplit`).
- `assigned`: los pesos del reparto del gasto (o del cargo suelto).
- El reparto de un cargo se **congela** al crearlo: si luego cambian ingresos o personas, el cargo
  viejo no se mueve. Cambiar su importe reparte otra vez con **los mismos pesos**.

## Periodos

- `YYYY-MM` (`"2026-12"`); `periodOf(new Date())` da el de hoy; `parsePeriod` devuelve `null`
  si no vale.
- Frecuencias: `monthly`, `bimonthly`, `quarterly`, `semiannual`, `yearly`, `once`; un gasto toca
  en los meses `startPeriod + k × paso` (`isDue`).
- En los tests, **no fijes un mes a mano** si la ruta mira «hoy»: usa `periodOf(new Date())` y
  calcula el siguiente con aritmética de meses (diciembre + 1 = enero del año siguiente).

## Al escribir o revisar un test con dinero

1. Calcula las cifras **a mano** con las reglas de arriba y escríbelas como literales en el test
   (`assertEquals(partes, [334, 333, 333])`), nunca calculadas con la misma función que se prueba.
2. Comprueba también la suma (`== importe`).
3. Revisor: recalcula al menos un caso tú mismo. Si no te sale, es `CORRECCIONES`.

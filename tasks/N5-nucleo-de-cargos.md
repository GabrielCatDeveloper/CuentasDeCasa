---
id: N5
titulo: Épica · Núcleo de cargos por periodo
estado: pendiente
quien: m3
depende: K3 W4
intentos: 0
reintentos: 2
criterio: bash ~/.local/share/catdev-bucle/tools/cola.sh hijas N5
---

# Épica N5 · Núcleo de cargos

Lo de la Etapa 5 del servidor (K1–K3: cargos por periodo) en el núcleo.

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
readonly charges: ChargesApi;

export interface ChargesApi {
  list(houseId: string, filter?: { period?: string; expenseId?: string }): Promise<Charge[]>;
  get(houseId: string, chargeId: string): Promise<Charge>;
  generate(houseId: string, period: string): Promise<GenerateResult>;   // POST .../charges/generate
  create(houseId: string, input: ChargeInput): Promise<Charge>;          // cargo suelto
  update(houseId: string, chargeId: string, patch: { name?: string; amountCents?: number }): Promise<Charge>;
  remove(houseId: string, chargeId: string): Promise<void>;
}
```

`Charge`, `ChargeShare`, `ChargeInput` y `GenerateResult` en `core/src/types.ts`, como
`ChargeOut` y el resultado de generar del servidor.

Además, en `core/src/charges.ts`, **lógica pura** (sin red) para la interfaz:

- `myShare(charge, userId): number` — los céntimos que le tocan a esa persona (0 si no está).
- `totalsByPeriod(charges): { period: string; amountCents: number }[]` — por periodo, del más
  nuevo al más viejo.

## Pruebas que tienen que estar (como mínimo)

- Con un gasto fijo mensual de 90,00 € y tres personas, `list(casa, { period: <hoy> })` trae el
  cargo del mes (se genera al vuelo) con tres partes de 3000.
- `generate` de un mes futuro crea los cargos y repetirlo no los duplica.
- Un cargo suelto `assigned` con pesos 1 y 2 de 30,00 € → partes 1000 y 2000; sin reparto → 422.
- Cambiar el importe reparte otra vez con los mismos pesos.
- Un member no puede generar ni crear (403); un `chargeId` que no existe → 404
  `charge_not_found`.
- `myShare` y `totalsByPeriod` con datos a mano (sin servidor).

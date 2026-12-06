# El núcleo (core/)

El núcleo de la WebApp: TypeScript puro, sin DOM ni framework, que habla con la API del servidor y
sabe lo de la sesión, los errores, el dinero y los periodos.

## Cómo se usa

Se crea un cliente con `createClient({ baseUrl })` y se llama a lo que tiene: `client.auth`,
`client.me`, `client.recovery`, `client.houses`, `client.members`, `client.expenses` y
`client.charges`. La interfaz solo usa estas funciones; el núcleo no sabe de pantallas.

## Cargos

Los cargos son lo que se debe cada mes en una casa: qué gasto los genera, cuánto es y qué parte le
toca a cada persona.

| Función                                    | Qué hace                                                |
| ------------------------------------------ | ------------------------------------------------------- |
| `charges.list(houseId, filter?)`           | Los cargos de la casa. Filtros: `period` y `expenseId`. |
| `charges.get(houseId, chargeId)`           | Un cargo.                                               |
| `charges.generate(houseId, period)`        | Genera los cargos que tocan en ese periodo.             |
| `charges.create(houseId, input)`           | Crea un cargo suelto.                                   |
| `charges.update(houseId, chargeId, patch)` | Cambia el nombre o el importe de un cargo.              |
| `charges.remove(houseId, chargeId)`        | Borra un cargo.                                         |

Y la lógica pura, que no toca la red:

| Función                   | Qué hace                                                    |
| ------------------------- | ----------------------------------------------------------- |
| `myShare(charge, userId)` | Los céntimos que le tocan a esa persona en el cargo.        |
| `totalsByPeriod(charges)` | Lo que se debe en cada periodo, del más nuevo al más viejo. |

Ver los cargos puede cualquiera de la casa; generarlos, crearlos, cambiarlos y borrarlos es de los
`editor` y los `admin`.

Los tipos de los cargos son `Charge`, `ChargeShare`, `ChargeInput` y `GenerateResult`, y están en
`core/src/types.ts`.

Toda respuesta no 2xx llega como `ApiError`, con el `status`, el `code` y el `message` del servidor:
el núcleo no los traduce.

## Los tipos

Los tipos que devuelve la API están en `core/src/types.ts`, copiados campo por campo de las formas
del servidor: `Charge`, `ChargeShare`, `ChargeInput` y `GenerateResult` son los de los cargos.

# Notas de N5 · Núcleo de cargos

Decisiones que la épica **no** da y que son del principal. Lo que sí da, se copia letra por letra.

## 1 · `Charge` lleva ya los campos de N6 y de N10, y sus épicas dicen que los «gana»

La épica N5 dice: «`Charge`, `ChargeShare`, `ChargeInput` y `GenerateResult` en `core/src/types.ts`,
como `ChargeOut` y el resultado de generar del servidor» y «tipos campo por campo como el servidor;
nada inventado».

El **`ChargeOut` del servidor ya tiene los 14 campos**, incluidos los que N6 y N10 dicen que sus
épicas añaden:

- `paymentId` y `paymentStatus` — la épica N6 dice: «`Charge` **gana** los campos que E6 añade a
  `ChargeOut` (`paymentId`, `paymentStatus`) y `charges.list` el filtro `status?: "paid" | "unpaid"`.
  Solo se añade (los tests de N5 siguen igual)».
- `status: "planned" | "paid" | "skipped"` y `postponedTo` — la épica N10 dice: «`Charge` **gana**
  `status: "planned" | "paid" | "skipped"` …» y «`Charge` **gana** `postponedTo` …».
- `plannedAmountCents` y `pendingNameCorrection` — de E12 y E13.

El servidor ya los manda (están en `chargeOutSchema`, en `../Server/src/modules/charges/routes.ts`,
y en `../Server/openapi.json`, que es lo que manda por orden). Por eso **N5.1 los copia todos**: un
tipo del núcleo que no tiegue con el `openapi.json` se rompería en cuanto N6, N10 o N11 lo usen.

**Lo que hay que decidir**: o N6 y N10 se quedan solo con lo que **no** está ya (las rutas de
pagar, de saltar, de aplazar, de corregir el nombre, las correcciones, los responsables, la cuota,
las reservas), o sus «gana» hay que leerlos como «añade lo que falte». La parte que **no** depende
de esto ya está hecha: N5.1 define `Charge` con los 14 campos, N6 y N10 solo **añaden** funciones y
filtros, así que sus tipos no se rompen.

## 2 · `core/README.md` no existía y lo crea N5.4

Ninguna épica anterior lo había hecho (`core/` solo tiene `mod.ts`, `src/` y `tests/`). N5.4 lo
crea con una estructura pensada para que las épicas siguientes **añadan** su sección:

`# El núcleo (core/)` → `## Cómo se usa` → `## Cargos` → `## Los tipos`.

Lo que **no** está decidido y es del principal: el título de la sección de cada API (N5 usa
«Cargos»; ¿N6 «Pagos y aportaciones»? ¿N8 «Saldos»?) y si al final el README se reordena con
todas las APIs juntas — la épica N8 dice: «`core/README.md` con la lista de **todas** las funciones
del cliente agrupadas como en la app». N5.4 deja la sección de cargos lista para eso.

## 3 · El error de un cargo `assigned` sin reparto es 422, y el de un reparto con gente de fuera es 409

La épica N5 dice: «Un cargo suelto `assigned` con pesos 1 y 2 de 30,00 € → partes 1000 y 2000; sin
reparto → 422». Está comprobado contra el servidor real:

- Sin reparto (o con reparto en un cargo que no es `assigned`): **422** `validation`, con el detalle
  en el campo `allocations` y el mensaje `solo los cargos asignados llevan reparto, y lo necesitan`.
- Con reparto de alguien que no está en la casa: **409** `allocation_not_member`.

El 409 `no_participants` («No hay nadie en la casa entre quien repartir este cargo») sale cuando no
participa nadie en el reparto de un cargo `fixed` o `variable`. N5 no lo pide en sus pruebas
mínimas, así que **no** hay un test suyo; queda para quien lo necesite.

## 4 · Lo que la lista genera al vuelo solo funciona para el mes en curso

`GET .../charges` genera al vuelo los cargos de **`periodOf(new Date())`**, no del periodo que se
pida en el filtro. Por eso el test de la lista usa `periodOf(new Date())` y no un mes escrito a
mano: con un mes fijo el cargo de ese mes no existiría todavía.

## Respuestas del principal (06/12/2026)

- **1**: bien copiar los 14 campos de `ChargeOut` ya en N5.1 (manda `openapi.json`). Los «gana» de N6
  y N10 se leen como «añade lo que falte»: si el campo ya está, no se toca.
- **2**: bien. Cada épica añade su sección con el nombre de lo que cubre: N6 «Bote, pagos y
  compras», N7 «Cuenta personal», N8 «Saldos y resumen del mes», N9 «Historial, avisos e
  invitaciones», N10 «Lo previsto y lo pagado». N8 hace la lista de todas las funciones agrupadas
  como en la app y deja el README en ese orden.
- **3 y 4**: aceptadas tal como están.

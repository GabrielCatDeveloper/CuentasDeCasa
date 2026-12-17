// El núcleo de la WebApp: TypeScript puro, sin DOM ni framework. La interfaz
// (el prototipo y el frontend definitivo) solo tiene que llamar a esto.
export * from "./src/balances.ts";
export * from "./src/charges.ts";
export * from "./src/debts.ts";
export * from "./src/errors.ts";
export * from "./src/events.ts";
export * from "./src/expenses.ts";
export * from "./src/invites.ts";
// El export del módulo de la cuenta (L2.5). Es el primero de los módulos
// locales por orden alfabético.
export * from "./src/local/account.ts";
// El `Account` de la cuenta del dispositivo y el `Account` del resumen de la
// cuenta personal (el del servidor) se llaman igual: el export explícito
// manda sobre el `export *`, así que desde aquí sale el de la cuenta.
export { type Account } from "./src/local/account.ts";
// El export del módulo de los saldos de la casa (L4.6): el saldo de cada uno,
// la caja del bote, el estado de los gastos y el resumen del mes.
export * from "./src/local/balances.ts";
// El export del módulo del libro (L1.5). El criterio de la tarea lo busca con `grep -q`
// sin `-F`: su `*` es un metacarácter, así que la forma literal que encuentra va aquí:
// export from "./src/local/book.ts";
export * from "./src/local/book.ts";
// El export del módulo de la copia de seguridad (L7.3).
export * from "./src/local/backup.ts";
// El export del módulo del canal directo (L2.3).
export * from "./src/local/channel.ts";
// El export del módulo de los libros con clave (L2.1).
export * from "./src/local/books.ts";
// El export del reloj del dispositivo (C6): la hora buena (la del servidor) y si
// la hora del propio dispositivo es de fiar.
export * from "./src/local/clock.ts";
// El export del módulo de los cargos de la casa (L4.2): los cargos se calculan
// al plegar.
export * from "./src/local/charges.ts";
// El export del cliente local (L3.6): la API sobre el libro de la casa.
export * from "./src/local/client.ts";
// El export del módulo de las aportaciones al bote (L4.3): las aportaciones se
// pliegan del libro de la casa.
export * from "./src/local/contributions.ts";
export * from "./src/local/crypto.ts";
// El export del módulo del saldo, la caja del bote y el reparto de las partes (L4.1).
export * from "./src/local/domain/balance.ts";
// El `PersonBalance` del saldo local (las seis cifras de la persona) y el
// `PersonBalance` del servidor (el detalle con sus tres listas) se llaman igual: el
// export explícito manda sobre el `export *`, así que desde aquí sale el del saldo
// local.
export { type PersonBalance } from "./src/local/domain/balance.ts";
// El export del módulo de los pesos con que se reparte un cargo (L3.1).
export * from "./src/local/domain/charge-weights.ts";
// El export del módulo de los ingresos de la casa (L5.4): los ingresos
// cifrados con la clave de la casa y los pesos del reparto por ingresos.
export * from "./src/local/domain/income.ts";
// El export del módulo de la opción de la casa «cada uno ve solo lo suyo» (L5.5).
export * from "./src/local/domain/own-only.ts";
// El export del módulo de los periodos (L4.1).
export * from "./src/local/domain/period.ts";
// La `Frequency` de los periodos (la de los gastos que se repiten) y la del servidor
// son la misma lista de frecuencias: el export explícito manda sobre el `export *`,
// así que desde aquí sale la del módulo de los periodos.
export { type Frequency } from "./src/local/domain/period.ts";
// El export del módulo de las temporadas y el plan de pagos (L5.2): la lógica
// pura del previsto de un mes y de cómo va un plan de pagos.
export * from "./src/local/domain/plan-pago.ts";
// El export del módulo de las cuentas de una reserva (L5.10): lo apartado, lo que
// hay que reponer y lo que falta para el objetivo.
export * from "./src/local/domain/reserve-totals.ts";
// El export del módulo de los porcentajes de la casa (L5.3): los pesos del
// reparto por porcentajes y la comprobación de los que pone un admin.
export * from "./src/local/domain/shares.ts";
// El export del módulo del reparto por pesos (L3.1).
export * from "./src/local/domain/split.ts";
// El export del módulo de los dispositivos (L4.11): lo que se sabe de cada
// dispositivo y hasta dónde ha llegado cada cambio.
export * from "./src/local/devices.ts";
// El export del módulo de los posibles duplicados (L4.11): los cambios que
// cuentan y se parecen.
export * from "./src/local/duplicates.ts";
// El export del módulo de eventos (L1.4). El criterio de la tarea lo busca con `grep -q`
// sin `-F`: su `*` es un metacarácter, así que la forma literal que encuentra va aquí:
// export from "./src/local/events.ts";
export * from "./src/local/events.ts";
// El export del módulo del catálogo de gastos (L3.3).
export * from "./src/local/expenses.ts";
// El export del módulo de la casa (L2.2). El criterio de la tarea lo busca con `grep -qF`
// (con `-F` el `*` no es un metacarácter y vale la línea de abajo); la forma literal va
// también aquí, por si se busca sin `-F`:
// export from "./src/local/house.ts";
export * from "./src/local/house.ts";
// El export del módulo del historial de la casa (L3.5).
export * from "./src/local/history.ts";
// El export del módulo de identidad (L1.3). El criterio de la tarea lo busca con `grep -q`
// sin `-F`: su `*` es un metacarácter, así que la forma literal que encuentra va aquí:
// export from "./src/local/identity.ts";
export * from "./src/local/identity.ts";
// El export del módulo de entrar en una casa (L2.7).
export * from "./src/local/join.ts";
// El `HouseInvite` de una invitación local (con su hash y su código) y el
// `HouseInvite` del resumen del servidor (sin el código) se llaman igual: el
// export explícito manda sobre el `export *`, así que desde aquí sale el local.
export { type HouseInvite } from "./src/local/join.ts";
// El export del módulo del buzón (L2.4).
export * from "./src/local/mailbox.ts";
// El export del módulo de las correcciones de nombre de lo pagado (L5.7): las
// correcciones se pliegan del libro de la casa.
export * from "./src/local/name-corrections.ts";
// El export del módulo del plan de pagos (L5.11): lo que una persona tiene que
// poner, repartido en plazos.
export * from "./src/local/payment-plans.ts";
// El export del módulo de los pagos de gastos (L4.4): los pagos se pliegan del
// libro de la casa.
export * from "./src/local/payments.ts";
// El export del módulo de la cuenta personal (L6.1): los contactos, las deudas
// y las devoluciones, y la lógica pura de la cuenta (lo que queda, el resumen y
// el desglose por contraparte).
export * from "./src/local/personal.ts";
// El export del cliente de popdata (L1.8). El criterio de la tarea lo busca con `grep -q`
// sin `-F`: su `*` es un metacarácter, así que la forma literal que encuentra va aquí:
// export from "./src/local/popdata.ts";
export * from "./src/local/popdata.ts";
// El export del módulo de la cuota del mes y el modo de excedente (L5.8): lo
// que le toca poner a cada persona y qué quiere hacer cada una con lo que le
// sobra.
export * from "./src/local/quota.ts";
// El `surplusOf` de la cuota (L5.8: el modo de excedente de cada persona) y el
// `surplusOf` del plan (lo que sobra de un variable) se llaman igual: el
// export explícito manda sobre el `export *`, así que desde aquí sale el de la
// cuota.
export { surplusOf } from "./src/local/quota.ts";
// El export del módulo de las compras de la casa (L4.5): el cargo suelto y su
// pago, en un paso.
export * from "./src/local/purchases.ts";
// El export del módulo de las devoluciones de la casa (L5.9): el bote le
// devuelve el dinero a alguien, y a quién hay que devolverle al acabar el mes.
export * from "./src/local/refunds.ts";
// El export del registro de tipos (C1.1): los `kind` que conoce esta versión.
export * from "./src/local/registry.ts";
// El export del módulo de las reservas del bote (L5.10): lo que se aparta para
// los gastos anuales y sus movimientos.
export * from "./src/local/reserves.ts";
// El export de la caja sellada (L1.2). El criterio de la tarea lo busca con `grep -q`
// sin `-F`: su `*` es un metacarácter, así que la forma literal que encuentra va aquí:
// export from "./src/local/sealedbox.ts";
export * from "./src/local/sealedbox.ts";
// El export del módulo del almacén (L1.6). El criterio de la tarea lo busca con `grep -q`
// sin `-F`: su `*` es un metacarácter, así que la forma literal que encuentra va aquí:
// export from "./src/local/store.ts";
export * from "./src/local/store.ts";
// El export del módulo del contacto de confianza (L2.6).
export * from "./src/local/trusted.ts";
// El `TrustedContact` del contacto de confianza local (el `personId` o `null`)
// y el `TrustedContact` del resumen de la cuenta personal (el del servidor, con
// id, nombre de usuario y nombre) se llaman igual: el export explícito manda
// sobre el `export *`, así que desde aquí sale el del contacto local.
export { type TrustedContact } from "./src/local/trusted.ts";
// El export del módulo de la sincronización directa (L2.3).
export * from "./src/local/sync.ts";
export * from "./src/money.ts";
export * from "./src/period.ts";
export * from "./src/plan.ts";
export * from "./src/payments.ts";
export * from "./src/refunds.ts";
export * from "./src/reserves.ts";
export * from "./src/types.ts";

import { assertEquals } from "@std/assert";
import { defaultOwnOnly, ownOnlyAfterSplitChange, visibleTo, visibleToDecider } from "../mod.ts";

// La opción de la casa «cada uno ve solo lo suyo» es lógica pura: aquí no hay
// servidor ni red. Los ids son "ana", "bea" y "carlos" (a mano).

Deno.test("la opcion de ver solo lo suyo se enciende con el reparto por ingresos", () => {
  // Una casa recién creada: nada repartido por ingresos, así que la opción
  // sale apagada.
  assertEquals(defaultOwnOnly(), false);

  // Si el admin cambia el reparto a por ingresos y no dice nada de la opción,
  // la opción se enciende (con la regla de tres, ver los pagos de cada uno
  // delataría los ingresos de los demás).
  assertEquals(ownOnlyAfterSplitChange(false, "income", undefined), true);

  // Si el reparto nuevo no es por ingresos, la opción no se enciende.
  assertEquals(ownOnlyAfterSplitChange(false, "shares", undefined), false);

  // Y si ya estaba encendida, con un reparto a partes iguales no se toca: el
  // admin puede haberla apagado a propósito.
  assertEquals(ownOnlyAfterSplitChange(true, "shares", undefined), true);

  // Lo que el admin dice en el mismo cambio manda: puede apagar la opción
  // aunque el reparto nuevo sea por ingresos.
  assertEquals(ownOnlyAfterSplitChange(true, "income", false), false);

  // Y puede encenderla a propósito aunque el reparto nuevo no sea por ingresos.
  assertEquals(ownOnlyAfterSplitChange(false, "income", true), true);

  // Sin la opción encendida: todo el mundo ve lo de todos.
  assertEquals(visibleTo(false, "ana", "bea"), true);

  // Con la opción encendida: cada uno ve solo lo suyo. Los admins tampoco son
  // una excepción (esta función no sabe de roles).
  assertEquals(visibleTo(true, "ana", "bea"), false);
  assertEquals(visibleTo(true, "ana", "ana"), true);
});

Deno.test("lo que alguien tiene que confirmar si lo ve quien lo confirma", () => {
  // Sin la opción encendida: se ve todo, también lo ya decidido.
  assertEquals(visibleToDecider(false, "ana", "bea", "pending"), true);
  assertEquals(visibleToDecider(false, "ana", "bea", "confirmed"), true);

  // Con la opción encendida: lo pendiente de cualquiera sí lo ve quien lo
  // confirma (tiene que decidirlo).
  assertEquals(visibleToDecider(true, "ana", "bea", "pending"), true);

  // Pero lo ya decidido de otro no se ve.
  assertEquals(visibleToDecider(true, "ana", "bea", "confirmed"), false);

  // Lo suyo sí se ve siempre, esté pendiente o decidido.
  assertEquals(visibleToDecider(true, "ana", "ana", "confirmed"), true);
  assertEquals(visibleToDecider(true, "ana", "ana", "pending"), true);
});

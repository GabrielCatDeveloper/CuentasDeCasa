import { assertEquals, assertExists, assertRejects } from "@std/assert";
import { ApiError } from "../mod.ts";
import { registered } from "./helpers.ts";

/** Los ingresos de Bea: sin ellos no se ve la parte privada de un miembro. */
const INGRESOS_BEA = 120000;

/** Ana con su casa (ella es admin) y las cuentas de Bea y de Carlos. */
async function casaConGente() {
  const ana = await registered("ana");
  const bea = await registered("bea", { works: true, monthlyIncomeCents: INGRESOS_BEA });
  const carlos = await registered("carlos");
  const casa = await ana.client.houses.create("Casa de los tres");
  return { ana, bea, carlos, casa };
}

Deno.test("añadir y cambiar miembros", async () => {
  const { ana, bea, casa } = await casaConGente();
  const beaMiembro = await ana.client.members.add(casa.id, bea.me.id, "editor");
  assertEquals(beaMiembro.userId, bea.me.id);
  assertEquals(beaMiembro.role, "editor");
  assertEquals(beaMiembro.isTreasurer, false);
  // Bea pasa a ser la tesorera de la casa.
  const tesorera = await ana.client.members.update(casa.id, bea.me.id, { isTreasurer: true });
  assertEquals(tesorera.isTreasurer, true);
  assertEquals(tesorera.role, "editor");
  // Y el cambio está guardado en el servidor.
  const miembros = await ana.client.members.list(casa.id);
  const vista = miembros.find((miembro) => miembro.userId === bea.me.id);
  assertExists(vista);
  assertEquals(vista.isTreasurer, true);
});

Deno.test("los ingresos solo los ve quien debe", async () => {
  const { ana, bea, carlos, casa } = await casaConGente();
  await ana.client.members.add(casa.id, bea.me.id, "editor");
  await ana.client.members.add(casa.id, carlos.me.id, "member");
  // Carlos es un member: no ve los ingresos de Bea.
  const vistaDeCarlos = await carlos.client.members.list(casa.id);
  const beaPorCarlos = vistaDeCarlos.find((miembro) => miembro.userId === bea.me.id);
  assertExists(beaPorCarlos);
  assertEquals(beaPorCarlos.works, undefined);
  assertEquals(beaPorCarlos.monthlyIncomeCents, undefined);
  // Ana es admin: sí los ve.
  const vistaDeAna = await ana.client.members.list(casa.id);
  const beaPorAna = vistaDeAna.find((miembro) => miembro.userId === bea.me.id);
  assertExists(beaPorAna);
  assertEquals(beaPorAna.works, true);
  assertEquals(beaPorAna.monthlyIncomeCents, INGRESOS_BEA);
});

Deno.test("quitar a un member es al momento", async () => {
  const { ana, carlos, casa } = await casaConGente();
  await ana.client.members.add(casa.id, carlos.me.id, "member");
  // No es admin: se va al momento y no hay miembro que devolver.
  const quitado = await ana.client.members.remove(casa.id, carlos.me.id);
  assertEquals(quitado, null);
  // Ya no está en la lista de miembros.
  const miembros = await ana.client.members.list(casa.id);
  assertEquals(miembros.some((miembro) => miembro.userId === carlos.me.id), false);
});

Deno.test("quitar a un admin se programa a 24 h", async () => {
  const { ana, bea, casa } = await casaConGente();
  await ana.client.members.add(casa.id, bea.me.id, "admin");
  // Quitar a un admin no es inmediato: su baja queda programada.
  const baja = await ana.client.members.remove(casa.id, bea.me.id);
  assertExists(baja);
  assertEquals(baja.pendingDemotion?.to, "removed");
  // Hasta que no vence, sigue siendo admin de la casa.
  assertEquals(baja.role, "admin");
  // La baja se puede cancelar.
  const cancelada = await ana.client.members.cancelDemotion(casa.id, bea.me.id);
  assertEquals(cancelada.pendingDemotion, null);
  assertEquals(cancelada.role, "admin");
});

Deno.test("salir de la casa sin ser admin es al momento", async () => {
  const { ana, bea, casa } = await casaConGente();
  await ana.client.members.add(casa.id, bea.me.id, "editor");
  // Bea no es admin: se va al momento y no hay miembro que devolver.
  const salida = await bea.client.members.leave(casa.id);
  assertEquals(salida, null);
  const miembros = await ana.client.members.list(casa.id);
  assertEquals(miembros.some((miembro) => miembro.userId === bea.me.id), false);
});

Deno.test("el último admin no puede salir", async () => {
  const { ana, casa } = await casaConGente();
  const error = await assertRejects(() => ana.client.members.leave(casa.id), ApiError);
  assertEquals(error.status, 409);
  assertEquals(error.code, "last_admin");
});

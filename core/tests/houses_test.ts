import { assertEquals, assertRejects } from "@std/assert";
import { ApiError } from "../mod.ts";
import { registered } from "./helpers.ts";

Deno.test("crear y listar casas", async () => {
  const ana = await registered("ana");
  const casa = await ana.client.houses.create("Casa de Ana");
  assertEquals(casa.name, "Casa de Ana");
  assertEquals(casa.memberCount, 1);
  // Quien la crea es admin de ella.
  assertEquals(casa.myRole, "admin");
  // La casa sale en la lista de casas de Ana.
  const casas = await ana.client.houses.list();
  assertEquals(casas.some((otra) => otra.id === casa.id), true);
  // Y Ana sale en sus miembros como admin.
  const miembros = await ana.client.members.list(casa.id);
  assertEquals(miembros.length, 1);
  assertEquals(miembros[0].userId, ana.me.id);
  assertEquals(miembros[0].role, "admin");
});

Deno.test("cambiar la casa", async () => {
  const ana = await registered("ana");
  const casa = await ana.client.houses.create("Casa vieja");
  const cambiada = await ana.client.houses.update(casa.id, {
    name: "Casa nueva",
    fixedSplit: "income",
  });
  assertEquals(cambiada.name, "Casa nueva");
  assertEquals(cambiada.fixedSplit, "income");
  // El cambio está guardado en el servidor.
  const vista = await ana.client.houses.get(casa.id);
  assertEquals(vista.name, "Casa nueva");
  assertEquals(vista.fixedSplit, "income");
});

Deno.test("quien no es miembro no ve la casa", async () => {
  const ana = await registered("ana");
  const otra = await registered("oto");
  const casa = await ana.client.houses.create("Casa de Ana");
  // A quien no es de la casa no se le dice si existe: sale un 404.
  const error = await assertRejects(() => otra.client.houses.get(casa.id), ApiError);
  assertEquals(error.status, 404);
  assertEquals(error.code, "not_found");
});

Deno.test("borrar la casa", async () => {
  const ana = await registered("ana");
  const casa = await ana.client.houses.create("Casa de Ana");
  await ana.client.houses.remove(casa.id);
  // La casa ya no está.
  const error = await assertRejects(() => ana.client.houses.get(casa.id), ApiError);
  assertEquals(error.status, 404);
  assertEquals(error.code, "not_found");
});

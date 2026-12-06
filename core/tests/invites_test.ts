import { assertEquals, assertExists, assertNotEquals, assertRejects } from "@std/assert";
import { ApiError } from "../mod.ts";
import { registered } from "./helpers.ts";

/** Ana (admin), Bea (editor) y Carlos (member) en la misma casa. */
async function casaConGente() {
  const ana = await registered("ana");
  const bea = await registered("bea");
  const carlos = await registered("carlos");
  const casa = await ana.client.houses.create("Casa de los tres");
  await ana.client.members.add(casa.id, bea.me.id, "editor");
  await ana.client.members.add(casa.id, carlos.me.id, "member");
  return { ana, bea, carlos, casa };
}

/** El código tal y como lo escribe la persona: en minúsculas y con guiones. */
function codigoParaEscribir(codigo: string): string {
  const trozos: string[] = [];
  for (let i = 0; i < codigo.length; i += 5) trozos.push(codigo.slice(i, i + 5));
  return trozos.join("-").toLowerCase();
}

Deno.test("el codigo de invitacion se puede usar una vez", async () => {
  const ana = await registered("ana");
  const bea = await registered("bea");
  const carlos = await registered("carlos");
  const casa = await ana.client.houses.create("Casa de las invitaciones");

  // Ana (admin) crea una invitación de un solo uso: aquí sale el código.
  const invitacion = await ana.client.invites.create(casa.id, { maxUses: 1 });
  assertEquals(invitacion.code.length, 10);
  assertEquals(invitacion.role, "member");
  assertEquals(invitacion.maxUses, 1);
  assertNotEquals(invitacion.expiresAt, null);

  // La lista sale con la invitación recién creada y sin gastarla.
  const lista = await ana.client.invites.list(casa.id);
  assertEquals(lista.length, 1);
  assertEquals(lista[0].id, invitacion.id);
  assertEquals(lista[0].uses, 0);
  assertEquals(lista[0].maxUses, 1);
  assertEquals(lista[0].revokedAt, null);
  // El código no sale en la lista: solo en la respuesta que lo crea.
  assertEquals("code" in lista[0], false);

  // Carlos (que no está en la casa) entra con el código escrito en
  // minúsculas y con guiones: el servidor lo normaliza.
  const miembro = await carlos.client.houses.join(codigoParaEscribir(invitacion.code));
  assertEquals(miembro.userId, carlos.me.id);
  assertEquals(miembro.role, "member");
  assertEquals(miembro.isTreasurer, false);
  assertEquals(miembro.participates, true);

  // Bea (que tampoco está en la casa) no puede usar el mismo código: era de
  // un solo uso y ya se gastó.
  const error = await assertRejects(() => bea.client.houses.join(invitacion.code), ApiError);
  assertEquals(error.status, 409);
  assertEquals(error.code, "invite_code_invalid");
  assertEquals(error.message, "Ese código no vale. Pide otro a quien te invitó.");

  // La invitación ya no está vigente: está gastada.
  const despues = await ana.client.invites.list(casa.id);
  assertEquals(despues.length, 0);
});

Deno.test("entrar otra vez con el codigo da error", async () => {
  const ana = await registered("ana");
  const carlos = await registered("carlos");
  const casa = await ana.client.houses.create("Casa de una entrada");
  // La invitación vale para dos entradas: si valiera para una sola, el
  // servidor miraría primero que el código está gastado (`invite_code_invalid`)
  // y no llegaría a mirar que Carlos ya está en la casa.
  const invitacion = await ana.client.invites.create(casa.id, { maxUses: 2 });

  // Carlos entra con el código.
  const miembro = await carlos.client.houses.join(invitacion.code);
  assertEquals(miembro.userId, carlos.me.id);

  // Y entrar otra vez con el mismo código no vale: ya está en la casa.
  const error = await assertRejects(() => carlos.client.houses.join(invitacion.code), ApiError);
  assertEquals(error.status, 409);
  assertEquals(error.code, "already_member");
  assertEquals(error.message, "Ya eres miembro de esta casa");
});

Deno.test("un codigo que no vale no deja entrar", async () => {
  const carlos = await registered("carlos");

  // Un código que no existe.
  const error = await assertRejects(() => carlos.client.houses.join("ABCDEFGHJK"), ApiError);
  assertEquals(error.status, 409);
  assertEquals(error.code, "invite_code_invalid");
  assertEquals(error.message, "Ese código no vale. Pide otro a quien te invitó.");

  // Y sin código no se entra: el código es obligatorio.
  const vacio = await assertRejects(() => carlos.client.houses.join(""), ApiError);
  assertEquals(vacio.status, 422);
  assertEquals(vacio.code, "validation");
  const detalle = vacio.details.find((d) => d.field === "code");
  assertExists(detalle);
  assertEquals(detalle.message, "el código es obligatorio");
});

Deno.test("solo los admins invitan a la casa", async () => {
  const { ana, bea, carlos, casa } = await casaConGente();

  // Un editor no puede crear invitaciones.
  const error = await assertRejects(() => bea.client.invites.create(casa.id), ApiError);
  assertEquals(error.status, 403);
  assertEquals(error.code, "forbidden");
  assertEquals(error.message, "No tienes permiso para esto");

  // Un member tampoco puede verlas.
  const error2 = await assertRejects(() => carlos.client.invites.list(casa.id), ApiError);
  assertEquals(error2.status, 403);
  assertEquals(error2.code, "forbidden");
  assertEquals(error2.message, "No tienes permiso para esto");

  // Quien no es de la casa ni sabe que la casa existe.
  const fuera = await registered("oto");
  const error3 = await assertRejects(() => fuera.client.invites.list(casa.id), ApiError);
  assertEquals(error3.status, 404);
  assertEquals(error3.code, "not_found");
  assertEquals(error3.message, "Casa no encontrada");

  // Una invitación que no existe no se puede revocar.
  const error4 = await assertRejects(
    () => ana.client.invites.revoke(casa.id, "00000000-0000-4000-8000-000000000000"),
    ApiError,
  );
  assertEquals(error4.status, 404);
  assertEquals(error4.code, "invite_not_found");
  assertEquals(error4.message, "Invitación no encontrada");

  // Revocar una invitación sí: y la lista se queda vacía.
  const invitacion = await ana.client.invites.create(casa.id);
  await ana.client.invites.revoke(casa.id, invitacion.id);
  const lista = await ana.client.invites.list(casa.id);
  assertEquals(lista.length, 0);

  // Y revocarla otra vez tampoco da error.
  await ana.client.invites.revoke(casa.id, invitacion.id);
});

import { assertEquals, assertMatch, assertRejects } from "@std/assert";
import { ApiError } from "../mod.ts";
import { registered, testClient } from "./helpers.ts";

Deno.test("el codigo para enlazar telegram son seis cifras", async () => {
  const { client } = await registered("ana");
  const codigo = await client.me.telegramLinkCode();
  // Son 6 cifras, con los ceros a la izquierda si hace falta.
  assertMatch(codigo.code, /^[0-9]{6}$/);
  // El código caduca: dice cuándo (una fecha ISO).
  assertEquals(Number.isNaN(new Date(codigo.expiresAt).getTime()), false);
  // Pedirlo otra vez da otro código: el servidor no garantiza que sean
  // distintos, así que solo se comprueba que el nuevo también vale.
  const otro = await client.me.telegramLinkCode();
  assertMatch(otro.code, /^[0-9]{6}$/);
});

Deno.test("desenlazar telegram deja la cuenta sin telegram", async () => {
  const { client } = await registered("ana");
  await client.me.telegramLinkCode();
  // Quitar el enlace no lanza: el 204 no tiene cuerpo.
  await client.me.unlinkTelegram();
  const cuenta = await client.me.get();
  assertEquals(cuenta.telegramLinked, false);
  // Desenlazar no cierra la sesión: el token sigue en su sitio.
  assertEquals(client.isLoggedIn(), true);
});

Deno.test("desenlazar telegram sin telegram enlazado no es un error", async () => {
  const { client } = await registered("ana");
  // Esta cuenta nunca pidió el código: quitar lo que no está enlazado no falla.
  await client.me.unlinkTelegram();
  const cuenta = await client.me.get();
  assertEquals(cuenta.telegramLinked, false);
});

Deno.test("sin sesion no se pide el codigo ni se desenlaza", async () => {
  // Un cliente sin sesión: no hay token que mandar.
  const error = await assertRejects(() => testClient().me.telegramLinkCode(), ApiError);
  assertEquals(error.status, 401);
  assertEquals(error.code, "unauthorized");
  assertEquals(error.message, "No autenticado");
  const otro = await assertRejects(() => testClient().me.unlinkTelegram(), ApiError);
  assertEquals(otro.status, 401);
  assertEquals(otro.code, "unauthorized");
});

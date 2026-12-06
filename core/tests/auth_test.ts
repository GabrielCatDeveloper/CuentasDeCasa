import { assertEquals, assertExists, assertRejects } from "@std/assert";
import { ApiError } from "../mod.ts";
import { registered, testClient, uniqueUsername } from "./helpers.ts";

Deno.test("registrarse guarda la sesión", async () => {
  const { client, me } = await registered("ana");
  assertEquals(client.isLoggedIn(), true);
  // Con la sesión guardada, la cuenta propia se puede pedir al servidor.
  const cuenta = await client.me.get();
  assertEquals(cuenta.id, me.id);
  assertEquals(cuenta.username, me.username);
  assertEquals(cuenta.name, me.name);
});

Deno.test("el registro mal hecho da los detalles", async () => {
  const cliente = testClient();
  // Trabaja sin decir cuánto cobra: el servidor dice qué campo falta.
  const error = await assertRejects(
    () =>
      cliente.auth.register({
        username: uniqueUsername("ana"),
        password: "contraseña-segura",
        name: "Ana",
        age: 30,
        works: true,
      }),
    ApiError,
  );
  assertEquals(error.status, 422);
  assertEquals(error.code, "validation");
  assertEquals(
    error.details.some((detalle) => detalle.field === "monthlyIncomeCents"),
    true,
  );
});

Deno.test("entrar y salir", async () => {
  const { me, password } = await registered("bea");
  const cliente = testClient();
  const sesion = await cliente.auth.login(me.username, password);
  assertEquals(sesion.id, me.id);
  assertEquals(sesion.username, me.username);
  assertEquals(cliente.isLoggedIn(), true);
  // Con la contraseña equivocada no se entra.
  const error = await assertRejects(
    () => cliente.auth.login(me.username, "contraseña-equivocada"),
    ApiError,
  );
  assertEquals(error.status, 401);
  // Salir cierra la sesión de este dispositivo.
  cliente.logout();
  assertEquals(cliente.isLoggedIn(), false);
});

Deno.test("cambiar la contraseña cierra las otras sesiones", async () => {
  const { client, me, password } = await registered("carlos");
  // Otro dispositivo con la misma cuenta.
  const otro = testClient();
  await otro.auth.login(me.username, password);
  const cambiado = await client.me.changePassword(password, "contraseña-nueva");
  assertEquals(cambiado.id, me.id);
  // El dispositivo que la cambió sigue dentro, con el token nuevo.
  assertEquals((await client.me.get()).id, me.id);
  // El otro se queda fuera: su token ya no vale.
  const error = await assertRejects(() => otro.me.get(), ApiError);
  assertEquals(error.status, 401);
  assertEquals(otro.isLoggedIn(), false);
});

Deno.test("cerrar todas las sesiones", async () => {
  const { client, me, password } = await registered("dora");
  const otro = testClient();
  await otro.auth.login(me.username, password);
  // El token viejo, guardado antes de cerrarlas.
  assertExists(otro.http.tokens.get());
  await client.me.logoutAll();
  // Ni este dispositivo ni el otro se quedan con sesión.
  assertEquals(client.isLoggedIn(), false);
  const error = await assertRejects(() => otro.me.get(), ApiError);
  assertEquals(error.status, 401);
});

Deno.test("actualizar el perfil", async () => {
  const { client, me } = await registered("eve");
  const actualizado = await client.me.update({ name: "Nombre Nuevo" });
  assertEquals(actualizado.name, "Nombre Nuevo");
  assertEquals(actualizado.id, me.id);
  // El cambio está guardado en el servidor.
  assertEquals((await client.me.get()).name, "Nombre Nuevo");
});

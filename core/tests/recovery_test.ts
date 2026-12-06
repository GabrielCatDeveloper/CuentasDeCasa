import { assertEquals, assertExists, assertRejects } from "@std/assert";
import { ApiError } from "../mod.ts";
import { registered, testClient } from "./helpers.ts";

Deno.test("el contacto de confianza genera el enlace", async () => {
  const ana = await registered("ana");
  const bea = await registered("bea");
  // Ana y Bea en la misma casa: el contacto de confianza sale de la casa.
  const casa = await ana.client.http.request<{ id: string }>("POST", "/houses", {
    body: { name: "Casa de Ana y Bea" },
  });
  await ana.client.http.request("POST", `/houses/${encodeURIComponent(casa.id)}/members`, {
    body: { userId: bea.me.id, role: "member" },
  });
  // Ana elige a Bea de entre la gente de su casa.
  const companeros = await ana.client.recovery.housemates();
  assertEquals(companeros.some((persona) => persona.id === bea.me.id), true);
  const conContacto = await ana.client.recovery.setTrustedContact(bea.me.id);
  assertEquals(conContacto.trustedContact?.id, bea.me.id);
  // Bea ve que Ana la ha elegido.
  const deAna = await bea.client.recovery.trustedBy();
  assertEquals(deAna.some((persona) => persona.id === ana.me.id), true);
  // Bea genera el enlace de restablecimiento de Ana.
  const enlace = await bea.client.recovery.createResetLink(ana.me.id);
  assertEquals(enlace.token.length > 0, true);
  // Con un cliente sin sesión se comprueba el enlace y se pone la contraseña nueva.
  const sinSesion = testClient();
  const estado = await sinSesion.recovery.checkResetToken(enlace.token);
  assertEquals(estado.valid, true);
  if (estado.valid) assertEquals(estado.username, ana.me.username);
  const recuperada = await sinSesion.recovery.resetPassword(enlace.token, "contraseña-nueva");
  assertEquals(recuperada.id, ana.me.id);
  assertEquals(sinSesion.isLoggedIn(), true);
  // Ana ya puede entrar con la contraseña nueva.
  const sesion = await testClient().auth.login(ana.me.username, "contraseña-nueva");
  assertEquals(sesion.id, ana.me.id);
});

Deno.test("recuperar con el archivo", async () => {
  const { client, me, password } = await registered("flor");
  const archivo = await client.recovery.downloadKit(password);
  // El archivo lleva el nombre de la cuenta y el código, en claro.
  assertEquals(archivo.filename.includes(me.username), true);
  const coincide = /Código: (\S+)/.exec(archivo.text);
  assertExists(coincide);
  const codigo = coincide[1];
  // Con el código se pone una contraseña nueva y queda la sesión hecha: se
  // prueba con un cliente sin sesión, para que se vea que el token es el nuevo.
  const sinSesion = testClient();
  assertEquals(sinSesion.isLoggedIn(), false);
  const recuperada = await sinSesion.recovery.recover(me.username, codigo, "contraseña-nueva");
  assertEquals(recuperada.id, me.id);
  assertEquals(sinSesion.isLoggedIn(), true);
  assertExists(sinSesion.http.tokens.get());
  // La cuenta nueva se puede usar con la sesión que acaba de guardarse.
  assertEquals((await sinSesion.me.get()).id, me.id);
  // El código sirve una sola vez.
  const error = await assertRejects(
    () => sinSesion.recovery.recover(me.username, codigo, "otra-contraseña"),
    ApiError,
  );
  assertEquals(error.status, 409);
  assertEquals(error.code, "recovery_invalid");
});

import { assertEquals, assertRejects } from "@std/assert";
import { ApiError, createClient, memoryTokenStore } from "../mod.ts";
import { API_URL, testClient } from "./helpers.ts";

Deno.test("health responde", async () => {
  const salud = await testClient().health();
  assertEquals(salud.status, "ok");
  assertEquals(salud.registration, "open");
});

Deno.test("un error del servidor llega como ApiError con su código", async () => {
  const cliente = testClient();
  // El código y el mensaje los dice el servidor: se comparan con su respuesta cruda.
  const cruda = await fetch(`${API_URL}/me`);
  const esperado = await cruda.json();
  const error = await assertRejects(() => cliente.http.request("GET", "/me"), ApiError);
  assertEquals(error.status, 401);
  assertEquals(error.code, esperado.error);
  assertEquals(error.message, esperado.message);
});

Deno.test("una ruta que no existe es un 404", async () => {
  const error = await assertRejects(
    () => testClient().http.request("GET", "/no-existe"),
    ApiError,
  );
  assertEquals(error.status, 404);
  assertEquals(error.code, "not_found");
});

Deno.test("sin conexión es un ApiError de red", async () => {
  const cliente = createClient({ baseUrl: "http://127.0.0.1:9" });
  const error = await assertRejects(() => cliente.http.request("GET", "/health"), ApiError);
  assertEquals(error.status, 0);
  assertEquals(error.code, "network");
});

Deno.test("un 401 con token borra el token", async () => {
  const cliente = testClient();
  cliente.http.tokens.set("token-falso");
  assertEquals(cliente.isLoggedIn(), true);
  const error = await assertRejects(() => cliente.http.request("GET", "/me"), ApiError);
  assertEquals(error.status, 401);
  // La sesión ya no vale: el token se borra de este dispositivo.
  assertEquals(cliente.isLoggedIn(), false);
});

Deno.test("la query no manda los undefined", async () => {
  let urlVista = "";
  const cliente = createClient({
    baseUrl: "http://ejemplo.test",
    fetch: (input) => {
      urlVista = input.toString();
      return Promise.resolve(new Response("{}", { status: 200 }));
    },
  });
  await cliente.http.request("GET", "/x", { query: { a: 1, b: undefined, c: true } });
  assertEquals(urlVista, "http://ejemplo.test/x?a=1&c=true");
});

Deno.test("con token guardado se manda la cabecera Authorization", async () => {
  let cabeceras = new Headers();
  const cliente = createClient({
    baseUrl: "http://ejemplo.test",
    tokenStore: memoryTokenStore("token-falso"),
    fetch: (_input, init) => {
      cabeceras = new Headers(init?.headers);
      return Promise.resolve(new Response("{}", { status: 200 }));
    },
  });
  await cliente.http.request("GET", "/x");
  assertEquals(cabeceras.get("Authorization"), "Bearer token-falso");
});

Deno.test("con auth false no se manda la cabecera Authorization", async () => {
  let cabeceras = new Headers();
  const cliente = createClient({
    baseUrl: "http://ejemplo.test",
    tokenStore: memoryTokenStore("token-falso"),
    fetch: (_input, init) => {
      cabeceras = new Headers(init?.headers);
      return Promise.resolve(new Response("{}", { status: 200 }));
    },
  });
  await cliente.http.request("GET", "/x", { auth: false });
  assertEquals(cabeceras.get("Authorization"), null);
});

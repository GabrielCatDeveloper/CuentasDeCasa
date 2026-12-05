// El entorno de tests funciona: el servidor real responde. Si este test falla,
// el problema es del entorno (make up), no del núcleo.
import { assertEquals } from "@std/assert";

const API_URL = Deno.env.get("API_URL") ?? "http://localhost:8180";

Deno.test("el servidor de tests está arriba", async () => {
  const res = await fetch(`${API_URL}/health`);
  assertEquals(res.status, 200);
  await res.body?.cancel();
});

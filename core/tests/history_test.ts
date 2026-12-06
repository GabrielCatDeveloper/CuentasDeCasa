import { assertEquals, assertExists, assertRejects } from "@std/assert";
import { ApiError, historyPages, periodOf } from "../mod.ts";
import type { HouseEvent } from "../mod.ts";
import { registered, testClient } from "./helpers.ts";

/** Ana (admin), Bea (editor) y Carlos (member) en la misma casa. */
async function casaConGente() {
  const ana = await registered("ana", { name: "Ana" });
  const bea = await registered("bea");
  const carlos = await registered("carlos");
  const casa = await ana.client.houses.create("Casa de los tres");
  await ana.client.members.add(casa.id, bea.me.id, "editor");
  await ana.client.members.add(casa.id, carlos.me.id, "member");
  return { ana, bea, carlos, casa };
}

/**
 * Los sucesos que no son de dar de alta gente: al meter a Bea y a Carlos en la
 * casa el servidor apunta además un `member_added` por cada uno, y esos no son
 * parte del montaje que se comprueba aquí.
 */
function sinAltas(eventos: HouseEvent[]): HouseEvent[] {
  return eventos.filter((suceso) => suceso.kind !== "member_added");
}

Deno.test("el historial trae los sucesos de la casa", async () => {
  const { ana, casa } = await casaConGente();
  const periodo = periodOf(new Date());

  // El gasto de la casa: 9000 céntimos, fijo y de cada mes.
  await ana.client.expenses.create(casa.id, {
    category: "fixed",
    name: "Alquiler",
    amountCents: 9000,
    frequency: "monthly",
    startPeriod: periodo,
  });
  // La aportación de Ana: 5000 céntimos, creada y confirmada.
  const aportacion = await ana.client.contributions.create(casa.id, { amountCents: 5000 });
  await ana.client.contributions.confirm(casa.id, aportacion.id);

  const pagina = await ana.client.houses.history(casa.id);
  assertExists(pagina.events);
  // Todo cabe en una página: detrás no hay nada más.
  assertEquals(pagina.next, null);

  // Los sucesos del más nuevo al más antiguo.
  const sucesos = sinAltas(pagina.events);
  assertEquals(sucesos.map((suceso) => suceso.kind), [
    "contribution_confirmed",
    "contribution_created",
    "expense_created",
    "house_created",
  ]);
  // Cada uno con su id.
  for (const suceso of sucesos) {
    assertEquals(typeof suceso.id, "string");
    assertEquals(suceso.id.length > 0, true);
  }

  // El gasto lo creó Ana: el suceso lo dice.
  const gasto = sucesos.find((suceso) => suceso.kind === "expense_created");
  assertExists(gasto);
  assertEquals(gasto.actor?.userId, ana.me.id);
  assertEquals(gasto.actor?.name, "Ana");
  assertEquals(gasto.data.name, "Alquiler");
  assertEquals(gasto.data.amountCents, 9000);

  // La confirmación: el importe y de quién es la aportación.
  const confirmada = sucesos.find((suceso) => suceso.kind === "contribution_confirmed");
  assertExists(confirmada);
  assertEquals(confirmada.data.amountCents, 5000);
  assertEquals(confirmada.data.name, "Ana");

  // Con dos sucesos por página salen los dos más nuevos, y detrás hay más.
  const dos = await ana.client.houses.history(casa.id, { limit: 2 });
  assertEquals(dos.events.length, 2);
  assertEquals(dos.events.map((suceso) => suceso.kind), [
    "contribution_confirmed",
    "contribution_created",
  ]);
  assertExists(dos.next);

  // La página siguiente: lo que quedaba detrás, y nada más.
  const masViejo = dos.events[dos.events.length - 1];
  const siguiente = await ana.client.houses.history(casa.id, { before: masViejo.createdAt });
  assertEquals(sinAltas(siguiente.events).map((suceso) => suceso.kind), [
    "expense_created",
    "house_created",
  ]);
  assertEquals(siguiente.next, null);
});

Deno.test("historyPages da todos los sucesos en orden", async () => {
  const { ana, casa } = await casaConGente();
  const periodo = periodOf(new Date());
  await ana.client.expenses.create(casa.id, {
    category: "fixed",
    name: "Alquiler",
    amountCents: 9000,
    frequency: "monthly",
    startPeriod: periodo,
  });
  const aportacion = await ana.client.contributions.create(casa.id, { amountCents: 5000 });
  await ana.client.contributions.confirm(casa.id, aportacion.id);

  // La página que da el servidor, para comparar con el generador.
  const pagina = await ana.client.houses.history(casa.id);

  const sucesos: HouseEvent[] = [];
  for await (const suceso of historyPages(ana.client, casa.id)) {
    sucesos.push(suceso);
  }

  // Los mismos sucesos, en el mismo orden que la página del servidor, y sin
  // cambiar nada de ellos.
  assertEquals(sucesos, pagina.events);
  assertEquals(sucesos.map((suceso) => suceso.id), pagina.events.map((suceso) => suceso.id));
  // Y del más nuevo al más antiguo.
  assertEquals(sinAltas(sucesos).map((suceso) => suceso.kind), [
    "contribution_confirmed",
    "contribution_created",
    "expense_created",
    "house_created",
  ]);

  // Una casa de una sola persona: tres sucesos (la casa, el gasto y la
  // aportación), sin los de las altas.
  const sola = await registered("dora", { name: "Dora" });
  const casaSola = await sola.client.houses.create("Casa de una");
  await sola.client.expenses.create(casaSola.id, {
    category: "fixed",
    name: "Alquiler",
    amountCents: 9000,
    frequency: "monthly",
    startPeriod: periodo,
  });
  await sola.client.contributions.create(casaSola.id, { amountCents: 5000 });

  const tres: HouseEvent[] = [];
  for await (const suceso of historyPages(sola.client, casaSola.id)) {
    tres.push(suceso);
  }
  assertEquals(tres.map((suceso) => suceso.kind), [
    "contribution_created",
    "expense_created",
    "house_created",
  ]);

  // Para que se vea que de verdad pide páginas hace falta una casa con más
  // sucesos de los que caben en una página (el servidor pone 50).
  const casaLlena = await ana.client.houses.create("Casa con muchos sucesos");
  for (let i = 0; i < 51; i++) {
    await ana.client.contributions.create(casaLlena.id, { amountCents: 5000 });
  }

  // Lo que hay, página a página, como las pide el servidor.
  const esperados: HouseEvent[] = [];
  const primera = await ana.client.houses.history(casaLlena.id, { limit: 50 });
  esperados.push(...primera.events);
  // La casa no cabe en una página: hay otra detrás.
  assertEquals(primera.events.length, 50);
  assertExists(primera.next);
  const segunda = await ana.client.houses.history(casaLlena.id, {
    before: primera.next,
    limit: 50,
  });
  esperados.push(...segunda.events);
  // Y con esa segunda página ya no queda ninguna.
  assertEquals(segunda.next, null);

  const leidos: HouseEvent[] = [];
  for await (const suceso of historyPages(ana.client, casaLlena.id)) {
    leidos.push(suceso);
    // Si el generador no parara, el test no se queda esperando: con 52
    // sucesos, más de 60 es que está dando vueltas.
    if (leidos.length > 60) break;
  }

  // El generador da lo mismo, en el mismo orden, y el último suceso es la
  // creación de la casa.
  assertEquals(leidos.map((suceso) => suceso.id), esperados.map((suceso) => suceso.id));
  assertEquals(leidos[leidos.length - 1].kind, "house_created");
});

Deno.test("quien no es de la casa no ve el historial", async () => {
  const { casa } = await casaConGente();
  // Otra cuenta, que no está en la casa.
  const fuera = await registered("oto");
  const error = await assertRejects(() => fuera.client.houses.history(casa.id), ApiError);
  assertEquals(error.status, 404);
  assertEquals(error.code, "not_found");
  assertEquals(error.message, "Casa no encontrada");
});

Deno.test("sin sesión no se ve el historial", async () => {
  const { casa } = await casaConGente();
  // Un cliente sin sesión: no hay token que mandar.
  const error = await assertRejects(() => testClient().houses.history(casa.id), ApiError);
  assertEquals(error.status, 401);
  assertEquals(error.code, "unauthorized");
  assertEquals(error.message, "No autenticado");
});

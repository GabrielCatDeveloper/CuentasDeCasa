import { assertEquals, assertExists, assertRejects } from "@std/assert";
import { addMonths, ApiError, periodOf } from "../mod.ts";
import { registered } from "./helpers.ts";

/** Ana (admin y tesorera), Bea (editor) y Carlos (member) en la misma casa. */
async function casaConGente() {
  const ana = await registered("ana", { name: "Ana" });
  const bea = await registered("bea", { name: "Bea" });
  const carlos = await registered("carlos", { name: "Carlos" });
  const casa = await ana.client.houses.create("Casa de los tres");
  await ana.client.members.add(casa.id, bea.me.id, "editor");
  await ana.client.members.add(casa.id, carlos.me.id, "member");
  return { ana, bea, carlos, casa };
}

/** El mes en curso y el siguiente: el test no depende del día que se corra. */
const periodo = periodOf(new Date());
const siguiente = addMonths(periodo, 1)!;

Deno.test("la cuota del mes dice lo que le toca a cada uno", async () => {
  const { ana, bea, carlos, casa } = await casaConGente();

  // Bea crea la luz: 9000 al mes desde este mes.
  await bea.client.expenses.create(casa.id, {
    category: "fixed",
    name: "Luz",
    amountCents: 9000,
    frequency: "monthly",
    startPeriod: periodo,
  });
  // La lista deja creado el cargo de este mes.
  const cargos = await bea.client.charges.list(casa.id);
  assertEquals(cargos.length, 1);

  // La cuota, sin decir el mes: el servidor toma el mes en curso.
  const cuota = await ana.client.houses.quota(casa.id);
  assertEquals(cuota.period, periodo);

  // Una línea por persona de la casa, ordenadas por nombre de usuario.
  assertEquals(cuota.people.length, 3);
  assertEquals(cuota.people.map((persona) => persona.userId), [
    ana.me.id,
    bea.me.id,
    carlos.me.id,
  ]);
  assertEquals(cuota.people.map((persona) => persona.username), [
    ana.me.username,
    bea.me.username,
    carlos.me.username,
  ]);
  assertEquals(cuota.people.map((persona) => persona.name), ["Ana", "Bea", "Carlos"]);

  // Lo previsto son 3000 para cada uno (9000 entre tres) y no hay nada más:
  // no se ha pagado nada y no hay crédito de meses anteriores.
  for (const persona of cuota.people) {
    assertEquals(persona.plannedCents, 3000);
    assertEquals(persona.paidCents, 0);
    assertEquals(persona.creditCents, 0);
    assertEquals(persona.dueCents, 3000);
  }

  // El mes que viene todavía no tiene cargos: la cuota sale a cero.
  const cuotaDelSiguiente = await ana.client.houses.quota(casa.id, siguiente);
  assertEquals(cuotaDelSiguiente.period, siguiente);
  assertEquals(cuotaDelSiguiente.people.length, 3);
  for (const persona of cuotaDelSiguiente.people) {
    assertEquals(persona.plannedCents, 0);
    assertEquals(persona.paidCents, 0);
    assertEquals(persona.creditCents, 0);
    assertEquals(persona.dueCents, 0);
  }

  // Un mes que no vale no es un mes: lo dice el servidor.
  const error = await assertRejects(
    () => ana.client.houses.quota(casa.id, "no-es-un-periodo"),
    ApiError,
  );
  assertEquals(error.status, 422);
  assertEquals(error.code, "validation");
  assertEquals(error.message, "Datos no válidos");
});

Deno.test("la cuota del mes dice lo que le toca a cada uno (segunda parte)", async () => {
  const { ana, bea, casa } = await casaConGente();

  // La luz de 9000 y el Netflix de 3000: los dos previstos del mes.
  await bea.client.expenses.create(casa.id, {
    category: "fixed",
    name: "Luz",
    amountCents: 9000,
    frequency: "monthly",
    startPeriod: periodo,
  });
  await bea.client.expenses.create(casa.id, {
    category: "fixed",
    name: "Netflix",
    amountCents: 3000,
    frequency: "monthly",
    startPeriod: periodo,
  });
  const cargos = await bea.client.charges.list(casa.id);
  assertEquals(cargos.length, 2);
  const netflix = cargos.find((cargo) => cargo.name === "Netflix");
  assertExists(netflix);

  // El Netflix se salta: un cargo saltado no cuenta en la cuota.
  const saltado = await bea.client.charges.skip(casa.id, netflix.id, "this_month");
  assertEquals(saltado.status, "skipped");

  // La cuota solo cuenta la luz: 9000 entre tres son 3000 para cada uno.
  const cuota = await ana.client.houses.quota(casa.id);
  assertEquals(cuota.period, periodo);
  assertEquals(cuota.people.length, 3);
  for (const persona of cuota.people) {
    assertEquals(persona.plannedCents, 3000);
    assertEquals(persona.paidCents, 0);
    assertEquals(persona.creditCents, 0);
    assertEquals(persona.dueCents, 3000);
  }

  // Quien no es de la casa no ve la cuota.
  const fuera = await registered("oto");
  const error = await assertRejects(() => fuera.client.houses.quota(casa.id), ApiError);
  assertEquals(error.status, 404);
  assertEquals(error.code, "not_found");
  assertEquals(error.message, "Casa no encontrada");
});

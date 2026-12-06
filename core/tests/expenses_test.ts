import { assertEquals, assertExists, assertRejects } from "@std/assert";
import { ApiError, periodOf } from "../mod.ts";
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

Deno.test("crear, cambiar y borrar un gasto", async () => {
  const { bea, casa } = await casaConGente();
  const gasto = await bea.client.expenses.create(casa.id, {
    category: "fixed",
    name: "IBI",
    amountCents: 60000,
    frequency: "yearly",
    startPeriod: periodOf(new Date()),
  });
  assertEquals(gasto.name, "IBI");
  assertEquals(gasto.category, "fixed");
  assertEquals(gasto.amountCents, 60000);
  assertEquals(gasto.frequency, "yearly");
  assertEquals(gasto.active, true);
  // Un gasto que no es asignado no lleva reparto.
  assertEquals(gasto.allocations, []);
  // El importe se cambia.
  const cambiado = await bea.client.expenses.update(casa.id, gasto.id, { amountCents: 65000 });
  assertEquals(cambiado.amountCents, 65000);
  // Y el cambio queda guardado en el servidor.
  const guardado = await bea.client.expenses.get(casa.id, gasto.id);
  assertEquals(guardado.amountCents, 65000);
  // El gasto se borra: ya no existe.
  await bea.client.expenses.remove(casa.id, gasto.id);
  const error = await assertRejects(() => bea.client.expenses.get(casa.id, gasto.id), ApiError);
  assertEquals(error.status, 404);
  assertEquals(error.code, "expense_not_found");
});

Deno.test("filtrar la lista", async () => {
  const { bea, casa } = await casaConGente();
  const fijo = await bea.client.expenses.create(casa.id, {
    category: "fixed",
    name: "Basura",
    amountCents: 1200,
    frequency: "monthly",
    startPeriod: periodOf(new Date()),
  });
  const variable = await bea.client.expenses.create(casa.id, {
    category: "variable",
    name: "Luz",
    amountCents: 4500,
    frequency: "monthly",
    startPeriod: periodOf(new Date()),
  });
  // El variable se desactiva.
  await bea.client.expenses.update(casa.id, variable.id, { active: false });

  // Sin filtros salen los dos.
  const todos = await bea.client.expenses.list(casa.id);
  assertEquals(todos.length, 2);
  // Por categoría solo sale el fijo.
  const soloFijos = await bea.client.expenses.list(casa.id, { category: "fixed" });
  assertEquals(soloFijos.length, 1);
  assertEquals(soloFijos[0].id, fijo.id);
  // Por estado solo sale el desactivado.
  const inactivos = await bea.client.expenses.list(casa.id, { active: false });
  assertEquals(inactivos.length, 1);
  assertEquals(inactivos[0].id, variable.id);
});

Deno.test("el reparto asignado da los porcentajes", async () => {
  const { ana, bea, carlos, casa } = await casaConGente();
  const gasto = await bea.client.expenses.create(casa.id, {
    category: "assigned",
    name: "Arena de gato",
    amountCents: 3000,
    frequency: "monthly",
    startPeriod: periodOf(new Date()),
    allocations: [
      { userId: ana.me.id, weight: 1 },
      { userId: bea.me.id, weight: 2 },
    ],
  });
  const deAna = gasto.allocations.find((a) => a.userId === ana.me.id);
  const deBea = gasto.allocations.find((a) => a.userId === bea.me.id);
  assertExists(deAna);
  assertExists(deBea);
  // Una parte de tres y dos partes de tres.
  assertEquals(deAna.percent, 33.33);
  assertEquals(deBea.percent, 66.67);
  // El reparto se sustituye entero: solo Carlos, al 100 %.
  const nuevo = await bea.client.expenses.setAllocations(casa.id, gasto.id, [
    { userId: carlos.me.id, weight: 1 },
  ]);
  assertEquals(nuevo.allocations.length, 1);
  assertEquals(nuevo.allocations[0].userId, carlos.me.id);
  assertEquals(nuevo.allocations[0].percent, 100);
});

Deno.test("un member no puede crear gastos", async () => {
  const { carlos, casa } = await casaConGente();
  const error = await assertRejects(
    () =>
      carlos.client.expenses.create(casa.id, {
        category: "fixed",
        name: "Peaje",
        amountCents: 500,
        frequency: "once",
        startPeriod: periodOf(new Date()),
      }),
    ApiError,
  );
  assertEquals(error.status, 403);
  assertEquals(error.code, "forbidden");
});

Deno.test("en el reparto solo gente de la casa", async () => {
  const { bea, casa } = await casaConGente();
  // Alguien que no está en la casa.
  const fuera = await registered("oto");
  const gasto = await bea.client.expenses.create(casa.id, {
    category: "assigned",
    name: "Cena",
    amountCents: 4000,
    frequency: "monthly",
    startPeriod: periodOf(new Date()),
    allocations: [{ userId: bea.me.id, weight: 1 }],
  });
  const error = await assertRejects(
    () =>
      bea.client.expenses.setAllocations(casa.id, gasto.id, [{ userId: fuera.me.id, weight: 1 }]),
    ApiError,
  );
  assertEquals(error.status, 409);
  assertEquals(error.code, "allocation_not_member");
});

import { registered } from "../core/tests/helpers.ts";
const ana = await registered("ana");
const bea = await registered("bea");
const carlos = await registered("carlos");
const casa = await ana.client.houses.create("Casa probe");
await ana.client.members.add(casa.id, bea.me.id, "editor");
await ana.client.members.add(casa.id, carlos.me.id, "member");
const gasto = await ana.client.expenses.create(casa.id, {
  category: "variable", name: "Luz", amountCents: 9000, frequency: "monthly",
  startPeriod: "2026-12",
});
const g = await ana.client.charges.generate(casa.id, "2026-12");
const cargos = await ana.client.charges.list(casa.id);
console.log("cargos:", JSON.stringify(cargos.map(c => ({name:c.name, amount:c.amountCents, shares:c.shares.map(s=>({u:s.username,a:s.amountCents}))})), null, 1));

import { registered } from "../core/tests/helpers.ts";
const ENERO = "2026-01", FEBRERO = "2026-02", MARZO = "2026-03";

const ana = await registered("ana", { name: "Ana", works: true, monthlyIncomeCents: 200000 });
const bea = await registered("bea", { name: "Bea", works: true, monthlyIncomeCents: 100000 });
const carlos = await registered("carlos", { name: "Carlos", works: true, monthlyIncomeCents: 100000 });

const casa = await ana.client.houses.create("Piso Gràcia");
console.log("casa:", casa.id, "myRole", casa.myRole, "isTreasurer", casa.isTreasurer);
await ana.client.members.add(casa.id, bea.me.id, "editor");
await ana.client.members.add(casa.id, carlos.me.id, "member");
await ana.client.members.update(casa.id, bea.me.id, { isTreasurer: true });

// reparto
await ana.client.houses.update(casa.id, { fixedSplit: "equal", variableSplit: "income" });

// gastos
const ibi = await bea.client.expenses.create(casa.id, { category: "fixed", name: "IBI", amountCents: 60000, frequency: "yearly", startPeriod: ENERO });
const internet = await bea.client.expenses.create(casa.id, { category: "variable", name: "Internet", amountCents: 4000, frequency: "monthly", startPeriod: ENERO });
const gatos = await bea.client.expenses.create(casa.id, { category: "assigned", name: "Comida de gatos", amountCents: 1500, frequency: "monthly", startPeriod: ENERO, allocations: [{userId: ana.me.id, weight: 1},{userId: carlos.me.id, weight: 2}] });
console.log("gatos allocations:", gatos.allocations.length);

const gen = await bea.client.charges.generate(casa.id, MARZO);
console.log("generate:", JSON.stringify(gen));

// desactivar
for (const g of [ibi.id, internet.id, gatos.id]) {
  await bea.client.expenses.update(casa.id, g, { active: false });
}
const cargos = await ana.client.charges.list(casa.id);
console.log("cargos:", cargos.length, cargos.map(c=>`${c.name}@${c.period}:${c.amountCents}`).join(" | "));
const enero = await ana.client.charges.list(casa.id, { period: ENERO });
for (const c of enero) console.log("ENERO", c.name, c.amountCents, c.shares.map(s=>`${s.username.slice(0,5)}=${s.amountCents}`).join(","));

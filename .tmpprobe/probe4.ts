import { registered } from "../core/tests/helpers.ts";
const ana = await registered("ana");
const bea = await registered("bea");
const carlos = await registered("carlos");
const casa = await ana.client.houses.create("Casa probe");
await ana.client.members.add(casa.id, bea.me.id, "editor");
await ana.client.members.add(casa.id, carlos.me.id, "member");
await ana.client.expenses.create(casa.id, { category: "variable", name: "Luz", amountCents: 9000, frequency: "monthly", startPeriod: "2026-12" });
await ana.client.charges.generate(casa.id, "2026-12");
const ap = await ana.client.contributions.create(casa.id, { amountCents: 1000 });
await ana.client.contributions.confirm(casa.id, ap.id);  // Ana confirma la de Ana
const cargos = await ana.client.charges.list(casa.id);
const cargo = cargos[0];
await ana.client.payments.create(casa.id, { chargeIds: [cargo.id], payers: [{ userId: null, amountCents: 9000 }], paidAt: "2026-12-06" });
const det = await ana.client.http.request<any>("GET", `/houses/${casa.id}/balance/${bea.me.id}`);
console.log("BEA shares:", JSON.stringify(det.shares));
console.log("BEA linea:", JSON.stringify({ch:det.chargedCents,co:det.contributedCents,po:det.paidOutOfPocketCents,pe:det.pendingCents,b:det.balanceCents}));
console.log("BEA contribs:", JSON.stringify(det.contributions.map((c:any)=>({a:c.amountCents,s:c.status}))));
// Bea paga 1500 de su bolsillo
const pago2 = await ana.client.payments.create(casa.id, { chargeIds: [cargo.id], payers: [{ userId: bea.me.id, amountCents: 1500 }], paidAt: "2026-12-07" });
console.log("pago2:", pago2.status, pago2.amountCents, pago2.plannedCents, pago2.differenceCents);

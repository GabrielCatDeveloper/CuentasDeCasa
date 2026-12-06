import { registered } from "../core/tests/helpers.ts";
const ana = await registered("ana");
const bea = await registered("bea");
const carlos = await registered("carlos");
const casa = await ana.client.houses.create("Casa probe");
await ana.client.members.add(casa.id, bea.me.id, "editor");
await ana.client.members.add(casa.id, carlos.me.id, "member");
await ana.client.expenses.create(casa.id, { category: "variable", name: "Luz", amountCents: 9000, frequency: "monthly", startPeriod: "2026-12" });
await ana.client.charges.generate(casa.id, "2026-12");
const cargos = await ana.client.charges.list(casa.id);
const luz = cargos[0];
// Bea paga 3000 de su bolsillo (nace pending)
const pago = await ana.client.payments.create(casa.id, { chargeIds: [luz.id], payers: [{ userId: bea.me.id, amountCents: 3000 }], paidAt: "2026-12-07" });
// Ana (tesorera, no pagadora) lo confirma
await ana.client.payments.confirm(casa.id, pago.id);
const det = await ana.client.http.request<any>("GET", `/houses/${casa.id}/balance/${bea.me.id}`);
console.log("BEA linea:", JSON.stringify({ch:det.chargedCents,co:det.contributedCents,po:det.paidOutOfPocketCents,pe:det.pendingCents,b:det.balanceCents}));
console.log("BEA shares:", JSON.stringify(det.shares));
console.log("BEA payments:", JSON.stringify(det.payments));
const saldo = await ana.client.http.request<any>("GET", `/houses/${casa.id}/balance`);
console.log("people:", JSON.stringify(saldo.people.map((p:any)=>({u:p.username.slice(0,3),ch:p.chargedCents,co:p.contributedCents,po:p.paidOutOfPocketCents,pe:p.pendingCents,b:p.balanceCents}))));
console.log("pot:", saldo.potCents);

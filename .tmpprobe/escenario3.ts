import { registered } from "../core/tests/helpers.ts";
const ENERO = "2026-01", MARZO = "2026-03";
const ana = await registered("ana", { name: "Ana", works: true, monthlyIncomeCents: 200000 });
const bea = await registered("bea", { name: "Bea", works: true, monthlyIncomeCents: 100000 });
const carlos = await registered("carlos", { name: "Carlos", works: true, monthlyIncomeCents: 100000 });
const casa = await ana.client.houses.create("Piso Gràcia");
await ana.client.members.add(casa.id, bea.me.id, "editor");
await ana.client.members.add(casa.id, carlos.me.id, "member");
await ana.client.members.update(casa.id, bea.me.id, { isTreasurer: true });
await ana.client.houses.update(casa.id, { fixedSplit: "equal", variableSplit: "income" });
const ibi = await bea.client.expenses.create(casa.id, { category: "fixed", name: "IBI", amountCents: 60000, frequency: "yearly", startPeriod: ENERO });
await bea.client.charges.generate(casa.id, MARZO);
for (const g of [ibi.id]) await bea.client.expenses.update(casa.id, g, { active: false });
const cargos = await ana.client.charges.list(casa.id);
const cargoIbi = cargos.find(c=>c.name==="IBI")!;
await ana.client.payments.create(casa.id, { chargeIds: [cargoIbi.id], payers: [{ userId: null, amountCents: 60000 }], paidAt: "2026-01-20" });
// Carlos tiene saldo: 20000
try { await carlos.client.members.leave(casa.id); } catch(e:any) { console.log("Carlos sale con saldo:", e.status, e.code, e.message); }
// Deuda en la cuenta personal: Ana debe a Marta... usemos a Carlos (usuario)
const deuda = await ana.client.debts.create({ direction: "i_owe", userId: carlos.me.id, amountCents: 4500, note: "Saco de los gatos" });
console.log("deuda:", deuda.id, deuda.status, deuda.amountCents, deuda.remainingCents, "counterparty", JSON.stringify(deuda.counterparty));
const cuenta = await ana.client.me.account();
console.log("cuenta:", JSON.stringify(cuenta));
// el detalle de Ana
const det = await ana.client.http.request<any>("GET", `/houses/${casa.id}/balance/${ana.me.id}`);
console.log("Ana detalle:", JSON.stringify({ch:det.chargedCents,co:det.contributedCents,po:det.paidOutOfPocketCents,re:det.refundedCents,pe:det.pendingCents,b:det.balanceCents}));
console.log("Ana shares:", JSON.stringify(det.shares.map((s:any)=>({n:s.name,p:s.period,a:s.amountCents,c:s.coveredCents,s:s.status}))));
console.log("Ana contribs:", JSON.stringify(det.contributions.map((c:any)=>({a:c.amountCents,s:c.status}))));
console.log("Ana pagos:", JSON.stringify(det.payments));

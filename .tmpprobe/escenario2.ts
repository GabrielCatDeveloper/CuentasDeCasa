import { registered } from "../core/tests/helpers.ts";
const ENERO = "2026-01", FEBRERO = "2026-02", MARZO = "2026-03";

const ana = await registered("ana", { name: "Ana", works: true, monthlyIncomeCents: 200000 });
const bea = await registered("bea", { name: "Bea", works: true, monthlyIncomeCents: 100000 });
const carlos = await registered("carlos", { name: "Carlos", works: true, monthlyIncomeCents: 100000 });

const casa = await ana.client.houses.create("Piso Gràcia");
await ana.client.members.add(casa.id, bea.me.id, "editor");
await ana.client.members.add(casa.id, carlos.me.id, "member");
await ana.client.members.update(casa.id, bea.me.id, { isTreasurer: true });
await ana.client.houses.update(casa.id, { fixedSplit: "equal", variableSplit: "income" });

const ibi = await bea.client.expenses.create(casa.id, { category: "fixed", name: "IBI", amountCents: 60000, frequency: "yearly", startPeriod: ENERO });
const internet = await bea.client.expenses.create(casa.id, { category: "variable", name: "Internet", amountCents: 4000, frequency: "monthly", startPeriod: ENERO });
const gatos = await bea.client.expenses.create(casa.id, { category: "assigned", name: "Comida de gatos", amountCents: 1500, frequency: "monthly", startPeriod: ENERO, allocations: [{userId: ana.me.id, weight: 1},{userId: carlos.me.id, weight: 2}] });
await bea.client.charges.generate(casa.id, MARZO);
for (const g of [ibi.id, internet.id, gatos.id]) await bea.client.expenses.update(casa.id, g, { active: false });

const cargos = await ana.client.charges.list(casa.id);
const cargoIbi = cargos.find(c=>c.name==="IBI")!;
const cargosGatos = cargos.filter(c=>c.name==="Comida de gatos");

// Paso 5: aportaciones
const apCarlos = await carlos.client.contributions.create(casa.id, { amountCents: 10000 });
console.log("apCarlos:", apCarlos.status);
await ana.client.contributions.confirm(casa.id, apCarlos.id);
const apAna = await ana.client.contributions.create(casa.id, { amountCents: 10000 });
console.log("apAna:", apAna.status);
try { await ana.client.contributions.confirm(casa.id, apAna.id); } catch(e:any) { console.log("Ana confirma lo suyo:", e.status, e.code, e.message); }
await bea.client.contributions.confirm(casa.id, apAna.id);
console.log("confirmada por Bea");

// Paso 6: Ana paga el IBI desde el bote
const pagoIbi = await ana.client.payments.create(casa.id, { chargeIds: [cargoIbi.id], payers: [{ userId: null, amountCents: 60000 }], paidAt: "2026-01-20" });
console.log("pagoIbi:", pagoIbi.status, pagoIbi.amountCents, "planned", pagoIbi.plannedCents, "diff", pagoIbi.differenceCents);

// Paso 7: saco de los gatos
const pagoSaco = await ana.client.payments.create(casa.id, { chargeIds: cargosGatos.map(c=>c.id), payers: [{userId: ana.me.id, amountCents: 2000},{userId: carlos.me.id, amountCents: 2800}], paidAt: "2026-03-10" });
console.log("pagoSaco:", pagoSaco.status, "planned", pagoSaco.plannedCents, "amount", pagoSaco.amountCents, "diff", pagoSaco.differenceCents);
try { await ana.client.payments.confirm(casa.id, pagoSaco.id); } catch(e:any) { console.log("Ana confirma lo suyo:", e.status, e.code); }
await bea.client.payments.confirm(casa.id, pagoSaco.id);
console.log("saco confirmado por Bea");

// Paso 8: compra de limpieza
const compra = await bea.client.purchases.create(casa.id, { name: "Productos de limpieza", category: "assigned", amountCents: 3000, period: MARZO, allocations: [{userId: ana.me.id, weight: 1},{userId: bea.me.id, weight: 1},{userId: carlos.me.id, weight: 1}], paidAt: "2026-03-15" });
console.log("compra: period", compra.charge.period, "shares", compra.charge.shares.map(s=>`${s.username.slice(0,5)}=${s.amountCents}`).join(","), "pago", compra.payment.status);
try { await bea.client.payments.confirm(casa.id, compra.payment.id); } catch(e:any) { console.log("Bea confirma lo suyo:", e.status, e.code); }
await ana.client.payments.confirm(casa.id, compra.payment.id);
console.log("limpieza confirmada por Ana");

// Saldos finales
const saldo = await ana.client.http.request<any>("GET", `/houses/${casa.id}/balance`);
console.log("pot:", saldo.potCents, "reserved", saldo.potReservedCents, "free", saldo.potFreeCents);
console.log("people:", JSON.stringify(saldo.people.map((p:any)=>({u:p.username.slice(0,3),ch:p.chargedCents,co:p.contributedCents,po:p.paidOutOfPocketCents,re:p.refundedCents,pe:p.pendingCents,b:p.balanceCents}))));
for (const p of [ana, bea, carlos]) {
  const d = await ana.client.http.request<any>("GET", `/houses/${casa.id}/balance/${p.me.id}`);
  console.log("detalle", p.me.name, JSON.stringify({ch:d.chargedCents,co:d.contributedCents,po:d.paidOutOfPocketCents,re:d.refundedCents,pe:d.pendingCents,b:d.balanceCents}), "shares", d.shares.length, "contribs", d.contributions.length, "pagos", d.payments.length);
}
const st = await ana.client.http.request<any>("GET", `/houses/${casa.id}/expenses-status`);
console.log("grupos:", JSON.stringify(st.map((g:any)=>({e:g.expenseId?g.expenseId.slice(0,6):null,n:g.name,c:g.category,ch:g.charges.length,p:g.plannedCents,pa:g.paidCents,pe:g.pendingChargesCents,ps:g.charges.map((x:any)=>x.paymentStatus)}))));
const mes = await ana.client.http.request<any>("GET", `/houses/${casa.id}/months/${MARZO}`);
console.log("MES MARZO:", JSON.stringify(mes));
const mesE = await ana.client.http.request<any>("GET", `/houses/${casa.id}/months/${ENERO}`);
console.log("MES ENERO:", JSON.stringify(mesE));

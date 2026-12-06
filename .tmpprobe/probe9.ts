import { registered } from "../core/tests/helpers.ts";
const ana = await registered("ana");
const casa = await ana.client.houses.create("Casa probe");
await ana.client.expenses.create(casa.id, { category: "fixed", name: "Luz", amountCents: 9000, frequency: "monthly", startPeriod: "2026-12" });
await ana.client.charges.generate(casa.id, "2026-12");
await ana.client.charges.create(casa.id, { name: "Saco", category: "assigned", amountCents: 4800, period: "2026-12", allocations: [{userId: ana.me.id, weight: 1}] });
const mes = await ana.client.http.request<any>("GET", `/houses/${casa.id}/months/2026-12`);
console.log("MES:", JSON.stringify(mes));
// periodo distinto: el gasto mensual genera otro cargo en 2026-11
const st = await ana.client.http.request<any>("GET", `/houses/${casa.id}/expenses-status?period=2026-11`);
console.log("STATUS 2026-11:", JSON.stringify(st.map((g:any)=>({n:g.name,ch:g.charges.map((c:any)=>c.period),p:g.plannedCents,pe:g.pendingChargesCents}))));
const stT = await ana.client.http.request<any>("GET", `/houses/${casa.id}/expenses-status`);
console.log("STATUS SIN FILTRO:", JSON.stringify(stT.map((g:any)=>({n:g.name,ch:g.charges.map((c:any)=>c.period),p:g.plannedCents,pe:g.pendingChargesCents}))));

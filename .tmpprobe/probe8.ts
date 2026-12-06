import { registered } from "../core/tests/helpers.ts";
const ana = await registered("ana");
const casa = await ana.client.houses.create("Casa probe");
await ana.client.expenses.create(casa.id, { category: "fixed", name: "Luz", amountCents: 9000, frequency: "monthly", startPeriod: "2026-12" });
await ana.client.charges.generate(casa.id, "2026-12");
// cargo suelto
const suelto = await ana.client.charges.create(casa.id, { name: "Saco de los gatos", category: "assigned", amountCents: 4800, period: "2026-12", allocations: [{userId: ana.me.id, weight: 1}] });
console.log("suelto:", suelto.id, suelto.amountCents, suelto.expenseId);
const st = await ana.client.http.request<any>("GET", `/houses/${casa.id}/expenses-status`);
console.log("STATUS:", JSON.stringify(st.map((g:any)=>({e:g.expenseId,n:g.name,c:g.category,ch:g.charges.length,p:g.plannedCents,pa:g.paidCents,pe:g.pendingChargesCents})), null, 1));
// errores
try { await ana.client.http.request("GET", `/houses/${casa.id}/months/no-es-un-periodo`); } catch(e:any) { console.log("MONTH MALO:", e.status, e.code, e.message); }
try { await ana.client.http.request("GET", `/houses/${casa.id}/months/2026-13`); } catch(e:any) { console.log("MONTH 13:", e.status, e.code, e.message); }
try { await ana.client.http.request("GET", `/houses/${casa.id}/expenses-status?period=no-es-un-periodo`); } catch(e:any) { console.log("STATUS MALO:", e.status, e.code, e.message, JSON.stringify(e.details)); }
const mes = await ana.client.http.request<any>("GET", `/houses/${casa.id}/months/2026-11`);
console.log("MES VACIO:", JSON.stringify(mes));

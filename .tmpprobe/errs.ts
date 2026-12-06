import { registered } from "../core/tests/helpers.ts";
const ana = await registered("ana");
const bea = await registered("bea");
const carlos = await registered("carlos");
const casa = await ana.client.houses.create("Piso");
await ana.client.members.add(casa.id, bea.me.id, "editor");
await ana.client.members.add(casa.id, carlos.me.id, "member");
await bea.client.expenses.create(casa.id, { category: "fixed", name: "IBI", amountCents: 60000, frequency: "yearly", startPeriod: "2026-01" });
await bea.client.charges.generate(casa.id, "2026-03");
await bea.client.expenses.update(casa.id, (await ana.client.charges.list(casa.id))[0].expenseId!, { active: false });
const cargo = (await ana.client.charges.list(casa.id))[0];
await ana.client.payments.create(casa.id, { chargeIds: [cargo.id], payers: [{ userId: null, amountCents: 60000 }], paidAt: "2026-01-20" });
try { await bea.client.charges.update(casa.id, cargo.id, { amountCents: 1 }); } catch(e:any){ console.log("update cargo pagado:", e.status, e.code, e.message); }
try { await bea.client.charges.remove(casa.id, cargo.id); } catch(e:any){ console.log("remove cargo pagado:", e.status, e.code, e.message); }
const ap = await carlos.client.contributions.create(casa.id, { amountCents: 10000 });
await ana.client.contributions.confirm(casa.id, ap.id);
try { await carlos.client.contributions.remove(casa.id, ap.id); } catch(e:any){ console.log("remove ap confirmada:", e.status, e.code, e.message); }
try { await carlos.client.expenses.create(casa.id, { category: "fixed", name: "Luz", amountCents: 1000, frequency: "monthly", startPeriod: "2026-01" }); } catch(e:any){ console.log("member crea gasto:", e.status, e.code, e.message); }

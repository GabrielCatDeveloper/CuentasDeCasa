import { registered } from "../core/tests/helpers.ts";
const ana = await registered("ana", { name: "Ana" });
const carlos = await registered("carlos", { name: "Carlos" });
const d = await ana.client.debts.create({ direction: "i_owe", userId: carlos.me.id, amountCents: 4500, note: "Saco" });
await carlos.client.debts.accept(d.id);
try { const c = await ana.client.me.account(); console.log("cuenta Ana:", JSON.stringify(c)); } catch(e:any){ console.log("ERROR account:", e.status, e.code, e.message); }

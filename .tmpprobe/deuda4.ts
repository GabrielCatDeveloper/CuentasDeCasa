import { registered } from "../core/tests/helpers.ts";
const ana = await registered("ana", { name: "Ana" });
const carlos = await registered("carlos", { name: "Carlos" });
const d = await ana.client.debts.create({ direction: "owes_me", userId: carlos.me.id, amountCents: 2000 });
console.log("d:", d.status, d.direction);
try { await ana.client.debts.accept(d.id); console.log("Ana (acreedora) acepta: ok"); } catch(e:any){ console.log("ERROR Ana acepta:", e.status, e.code, e.message); }
const c = await ana.client.me.account();
console.log("cuenta Ana:", JSON.stringify(c));

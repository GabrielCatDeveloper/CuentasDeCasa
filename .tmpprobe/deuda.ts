import { registered } from "../core/tests/helpers.ts";
const ana = await registered("ana", { name: "Ana" });
const carlos = await registered("carlos", { name: "Carlos" });
const d = await ana.client.debts.create({ direction: "i_owe", userId: carlos.me.id, amountCents: 4500, note: "Saco" });
console.log("deuda:", d.status, d.direction);
try {
  const aceptada = await carlos.client.debts.accept(d.id);
  console.log("aceptada:", aceptada.status, aceptada.remainingCents);
} catch(e:any) { console.log("ERROR accept:", e.status, e.code, e.message); }

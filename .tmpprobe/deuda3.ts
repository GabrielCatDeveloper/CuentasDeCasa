import { registered } from "../core/tests/helpers.ts";
const ana = await registered("ana", { name: "Ana" });
const carlos = await registered("carlos", { name: "Carlos" });
const d = await ana.client.debts.create({ direction: "i_owe", userId: carlos.me.id, amountCents: 4500, note: "Saco" });
await carlos.client.debts.accept(d.id);
try {
  const d2 = await ana.client.debts.create({ direction: "owes_me", userId: carlos.me.id, amountCents: 2000 });
  console.log("d2 ok:", d2.id, d2.status);
  await carlos.client.debts.accept(d2.id);
  console.log("d2 aceptada");
} catch(e:any){ console.log("ERROR d2:", e.status, e.code, e.message); }

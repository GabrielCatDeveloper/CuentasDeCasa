import { assertEquals, assertRejects } from "@std/assert";
import { ApiError } from "../mod.ts";
import { registered } from "./helpers.ts";

Deno.test("una deuda con otra persona nace pendiente de aceptacion", async () => {
  const ana = await registered("ana");
  const bea = await registered("bea", { name: "Bea" });

  const deuda = await ana.client.debts.create({
    direction: "i_owe",
    userId: bea.me.id,
    amountCents: 4500,
  });

  // Ana es la deudora: la deuda nace pendiente de que Bea la acepte.
  assertEquals(deuda.direction, "i_owe");
  assertEquals(deuda.status, "pending_acceptance");
  assertEquals(deuda.amountCents, 4500);
  assertEquals(deuda.repaidCents, 0);
  assertEquals(deuda.remainingCents, 4500);
  assertEquals(deuda.note, null);
  assertEquals(deuda.decidedAt, null);
  assertEquals(deuda.createdById, ana.me.id);
  // La otra parte es Bea, no Ana.
  assertEquals(deuda.counterparty.kind, "user");
  assertEquals(deuda.counterparty.id, bea.me.id);
  assertEquals(deuda.counterparty.name, "Bea");
  assertEquals(deuda.counterparty.username, bea.me.username);
  assertEquals(deuda.repayments, []);
  // No viene de ninguna casa.
  assertEquals(deuda.origin, null);
});

Deno.test("una deuda con un contacto nace abierta", async () => {
  const ana = await registered("ana");

  const mama = await ana.client.contacts.create("Mamá");

  const deuda = await ana.client.debts.create({
    direction: "owes_me",
    contactId: mama.id,
    amountCents: 4500,
  });

  // Un contacto no puede aceptar: la deuda nace ya abierta.
  assertEquals(deuda.status, "open");
  assertEquals(deuda.direction, "owes_me");
  assertEquals(deuda.counterparty.kind, "contact");
  assertEquals(deuda.counterparty.name, "Mamá");
  assertEquals(deuda.counterparty.username, null);
  assertEquals(deuda.remainingCents, 4500);

  // Ver la deuda es lo mismo que crearla.
  const vista = await ana.client.debts.get(deuda.id);
  assertEquals(vista, deuda);
});

Deno.test("nadie ve una deuda que no es suya", async () => {
  const ana = await registered("ana");
  const bea = await registered("bea", { name: "Bea" });
  const carlos = await registered("carlos");

  const deuda = await ana.client.debts.create({
    direction: "i_owe",
    userId: bea.me.id,
    amountCents: 4500,
  });

  // Carlos no es parte: para él la deuda no existe.
  const error = await assertRejects(() => carlos.client.debts.get(deuda.id), ApiError);
  assertEquals(error.status, 404);
  assertEquals(error.code, "debt_not_found");

  // Y tampoco sale en su lista.
  assertEquals((await carlos.client.debts.list()).length, 0);

  // No puede aceptarla tampoco (404: no la ve, no es un 409).
  const errorAlAceptar = await assertRejects(
    () => carlos.client.debts.accept(deuda.id),
    ApiError,
  );
  assertEquals(errorAlAceptar.status, 404);
  assertEquals(errorAlAceptar.code, "debt_not_found");

  // Un id mal formado da el mismo 404 que uno que no existe.
  const errorDelId = await assertRejects(
    () => carlos.client.debts.get("no-es-un-uuid"),
    ApiError,
  );
  assertEquals(errorDelId.status, 404);
  assertEquals(errorDelId.code, "debt_not_found");
});

Deno.test("no se puede tener una deuda contigo mismo", async () => {
  const ana = await registered("ana");

  // Una deuda contigo mismo no tiene sentido.
  const contigo = await assertRejects(
    () =>
      ana.client.debts.create({
        direction: "i_owe",
        userId: ana.me.id,
        amountCents: 100,
      }),
    ApiError,
  );
  assertEquals(contigo.status, 409);
  assertEquals(contigo.code, "invalid_counterparty");

  // Y con alguien que no existe, tampoco.
  const inexistente = await assertRejects(
    () =>
      ana.client.debts.create({
        direction: "i_owe",
        userId: "00000000-0000-4000-8000-000000000000",
        amountCents: 100,
      }),
    ApiError,
  );
  assertEquals(inexistente.status, 409);
  assertEquals(inexistente.code, "invalid_counterparty");
});

Deno.test("no se puede aceptar lo que no te toca", async () => {
  const ana = await registered("ana");
  const bea = await registered("bea", { name: "Bea" });
  const carlos = await registered("carlos");

  const deuda = await ana.client.debts.create({
    direction: "i_owe",
    userId: bea.me.id,
    amountCents: 4500,
  });

  // Quien la creó no puede decidirla: la decide la otra parte.
  const error = await assertRejects(() => ana.client.debts.accept(deuda.id), ApiError);
  assertEquals(error.status, 409);
  assertEquals(error.code, "cannot_decide");

  // Un tercero no la ve: 404, no 409.
  const errorDeCarlos = await assertRejects(() => carlos.client.debts.accept(deuda.id), ApiError);
  assertEquals(errorDeCarlos.status, 404);
  assertEquals(errorDeCarlos.code, "debt_not_found");

  // La otra parte sí la acepta: la deuda queda abierta.
  const aceptada = await bea.client.debts.accept(deuda.id);
  assertEquals(aceptada.status, "open");
  assertEquals(typeof aceptada.decidedAt, "string");

  // Y ya no se puede volver a decidir.
  const errorAlRepetir = await assertRejects(() => bea.client.debts.accept(deuda.id), ApiError);
  assertEquals(errorAlRepetir.status, 409);
  assertEquals(errorAlRepetir.code, "cannot_decide");

  // Una deuda con un contacto tampoco se acepta: un contacto no acepta.
  const mama = await ana.client.contacts.create("Mamá");
  const conContacto = await ana.client.debts.create({
    direction: "owes_me",
    contactId: mama.id,
    amountCents: 4500,
  });
  const errorDelContacto = await assertRejects(
    () => ana.client.debts.accept(conContacto.id),
    ApiError,
  );
  assertEquals(errorDelContacto.status, 409);
  assertEquals(errorDelContacto.code, "cannot_decide");
});

Deno.test("una deuda se puede rechazar", async () => {
  const ana = await registered("ana");
  const bea = await registered("bea", { name: "Bea" });

  const deuda = await ana.client.debts.create({
    direction: "i_owe",
    userId: bea.me.id,
    amountCents: 4500,
  });

  // La otra parte la rechaza: la deuda queda rechazada y decideda.
  const rechazada = await bea.client.debts.reject(deuda.id);
  assertEquals(rechazada.status, "rejected");
  assertEquals(typeof rechazada.decidedAt, "string");
});

Deno.test("los filtros de la lista", async () => {
  const ana = await registered("ana");
  const bea = await registered("bea", { name: "Bea" });

  // Dos deudas: una con Bea (pendiente) y otra con un contacto (abierta).
  const conBea = await ana.client.debts.create({
    direction: "i_owe",
    userId: bea.me.id,
    amountCents: 4500,
  });
  const mama = await ana.client.contacts.create("Mamá");
  const conContacto = await ana.client.debts.create({
    direction: "owes_me",
    contactId: mama.id,
    amountCents: 2000,
  });

  // Sin filtro salen las dos.
  const todas = await ana.client.debts.list();
  assertEquals(todas.length, 2);
  assertEquals(todas.map((d) => d.id).sort(), [conBea.id, conContacto.id].sort());

  // Por estado: solo la del contacto está abierta.
  const abiertas = await ana.client.debts.list({ status: "open" });
  assertEquals(abiertas.length, 1);
  assertEquals(abiertas[0].id, conContacto.id);

  // Por contacto: solo la del contacto.
  const delContacto = await ana.client.debts.list({ contactId: mama.id });
  assertEquals(delContacto.length, 1);
  assertEquals(delContacto[0].id, conContacto.id);

  // Por persona: solo la de Bea.
  const deBea = await ana.client.debts.list({ userId: bea.me.id });
  assertEquals(deBea.length, 1);
  assertEquals(deBea[0].id, conBea.id);
});

Deno.test("borrar una deuda", async () => {
  const ana = await registered("ana");
  const bea = await registered("bea", { name: "Bea" });

  const pendiente = await ana.client.debts.create({
    direction: "i_owe",
    userId: bea.me.id,
    amountCents: 4500,
  });

  // Una deuda sin decidir se borra (204, sin cuerpo).
  const borrado = await ana.client.debts.remove(pendiente.id);
  assertEquals(borrado, undefined);

  // Ya no sale en la lista de Ana.
  assertEquals((await ana.client.debts.list()).length, 0);

  // Y la otra parte tampoco la ve.
  const error = await assertRejects(() => bea.client.debts.get(pendiente.id), ApiError);
  assertEquals(error.status, 404);
  assertEquals(error.code, "debt_not_found");

  // Una deuda ya aceptada, en cambio, no se puede borrar.
  const aceptada = await ana.client.debts.create({
    direction: "i_owe",
    userId: bea.me.id,
    amountCents: 4500,
  });
  await bea.client.debts.accept(aceptada.id);
  const errorAlBorrar = await assertRejects(() => ana.client.debts.remove(aceptada.id), ApiError);
  assertEquals(errorAlBorrar.status, 409);
  assertEquals(errorAlBorrar.code, "cannot_delete_debt");

  // Pero una deuda con un contacto y sin devoluciones sí se puede borrar.
  const mama = await ana.client.contacts.create("Mamá");
  const conContacto = await ana.client.debts.create({
    direction: "owes_me",
    contactId: mama.id,
    amountCents: 2000,
  });
  const borrada = await ana.client.debts.remove(conContacto.id);
  assertEquals(borrada, undefined);
});

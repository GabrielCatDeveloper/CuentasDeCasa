import { assertEquals, assertExists, assertRejects } from "@std/assert";
import { ApiError } from "../mod.ts";
import { registered } from "./helpers.ts";

/** Ana (admin y tesorera), Bea (editor) y Carlos (member) en la misma casa. */
async function casaConGente() {
  const ana = await registered("ana");
  const bea = await registered("bea");
  const carlos = await registered("carlos");
  const casa = await ana.client.houses.create("Casa de los tres");
  await ana.client.members.add(casa.id, bea.me.id, "editor");
  await ana.client.members.add(casa.id, carlos.me.id, "member");
  return { ana, bea, carlos, casa };
}

Deno.test("la aportacion de Carlos la confirma el tesorero", async () => {
  const { ana, bea, carlos, casa } = await casaConGente();

  // Carlos apunta su aportación: nace pendiente y sin decidir.
  const aportacion = await carlos.client.contributions.create(casa.id, {
    amountCents: 5000,
    note: "para la luz",
  });
  assertEquals(aportacion.amountCents, 5000);
  assertEquals(aportacion.note, "para la luz");
  assertEquals(aportacion.status, "pending");
  assertEquals(aportacion.userId, carlos.me.id);
  assertEquals(aportacion.createdById, carlos.me.id);
  assertEquals(aportacion.decidedById, null);
  assertEquals(aportacion.decidedAt, null);

  // Bea apunta la suya: queda pendiente y es de otra persona, para que los
  // filtros de la lista se puedan distinguir (una sola aportación no filtra).
  const otra = await bea.client.contributions.create(casa.id, { amountCents: 2500 });
  assertEquals(otra.status, "pending");
  assertEquals(otra.userId, bea.me.id);

  // Vista de una en una, es la misma.
  const vista = await carlos.client.contributions.get(casa.id, aportacion.id);
  assertEquals(vista.id, aportacion.id);
  assertEquals(vista.amountCents, 5000);
  assertEquals(vista.note, "para la luz");
  assertEquals(vista.status, "pending");

  // Ana, que es tesorera, la confirma.
  const confirmada = await ana.client.contributions.confirm(casa.id, aportacion.id);
  assertEquals(confirmada.status, "confirmed");
  assertEquals(confirmada.decidedById, ana.me.id);
  assertExists(confirmada.decidedAt);

  // La casa tiene las dos aportaciones.
  const todas = await ana.client.contributions.list(casa.id);
  assertEquals(todas.length, 2);
  assertEquals(
    todas.map((a) => a.id).sort(),
    [aportacion.id, otra.id].sort(),
  );

  // Filtrando por estado sale solo la de Carlos: la otra sigue pendiente.
  const porEstado = await ana.client.contributions.list(casa.id, { status: "confirmed" });
  assertEquals(porEstado.length, 1);
  assertEquals(porEstado[0].id, aportacion.id);
  const porPendiente = await ana.client.contributions.list(casa.id, { status: "pending" });
  assertEquals(porPendiente.length, 1);
  assertEquals(porPendiente[0].id, otra.id);

  // Y filtrando por persona, también solo la de Carlos.
  const porPersona = await ana.client.contributions.list(casa.id, { userId: carlos.me.id });
  assertEquals(porPersona.length, 1);
  assertEquals(porPersona[0].id, aportacion.id);

  // Confirmarla otra vez no vale: ya está decidida.
  const error = await assertRejects(
    () => ana.client.contributions.confirm(casa.id, aportacion.id),
    ApiError,
  );
  assertEquals(error.status, 409);
  assertEquals(error.code, "not_pending");
});

Deno.test("un member no puede confirmar", async () => {
  const { carlos, casa } = await casaConGente();
  const aportacion = await carlos.client.contributions.create(casa.id, { amountCents: 5000 });

  const error = await assertRejects(
    () => carlos.client.contributions.confirm(casa.id, aportacion.id),
    ApiError,
  );
  assertEquals(error.status, 403);
  assertEquals(error.code, "forbidden");
});

Deno.test("el tesorero decide lo suyo", async () => {
  const { ana, bea, carlos, casa } = await casaConGente();

  // Ana es la única tesorera: puede decidir la suya.
  const propia = await ana.client.contributions.create(casa.id, { amountCents: 3000 });
  assertEquals(propia.status, "pending");
  const confirmada = await ana.client.contributions.confirm(casa.id, propia.id);
  assertEquals(confirmada.status, "confirmed");
  assertEquals(confirmada.decidedById, ana.me.id);

  // Con otra tesorera en la casa, lo suyo lo tiene que decidir otro.
  await ana.client.members.update(casa.id, bea.me.id, { isTreasurer: true });
  const propiaConDos = await ana.client.contributions.create(casa.id, { amountCents: 3000 });
  assertEquals(propiaConDos.status, "pending");
  const error = await assertRejects(
    () => ana.client.contributions.confirm(casa.id, propiaConDos.id),
    ApiError,
  );
  assertEquals(error.status, 403);
  assertEquals(error.code, "own_needs_other_treasurer");
  // Pero la otra tesorera sí puede.
  const porBea = await bea.client.contributions.confirm(casa.id, propiaConDos.id);
  assertEquals(porBea.status, "confirmed");
  assertEquals(porBea.decidedById, bea.me.id);

  // El tesorero que registra la aportación de otra persona la da por buena:
  // nace ya confirmada y con su nombre como quien la decidió.
  const deCarlos = await ana.client.contributions.create(casa.id, {
    amountCents: 3000,
    userId: carlos.me.id,
  });
  assertEquals(deCarlos.status, "confirmed");
  assertEquals(deCarlos.userId, carlos.me.id);
  assertEquals(deCarlos.createdById, ana.me.id);
  assertEquals(deCarlos.decidedById, ana.me.id);
  assertExists(deCarlos.decidedAt);

  // Un member no puede registrar la aportación de otra persona.
  const errorDeMember = await assertRejects(
    () =>
      carlos.client.contributions.create(casa.id, {
        amountCents: 3000,
        userId: ana.me.id,
      }),
    ApiError,
  );
  assertEquals(errorDeMember.status, 403);
  assertEquals(errorDeMember.code, "forbidden");
});

Deno.test("el tesorero rechaza una aportacion", async () => {
  const { ana, carlos, casa } = await casaConGente();
  const aportacion = await carlos.client.contributions.create(casa.id, { amountCents: 5000 });

  const rechazada = await ana.client.contributions.reject(casa.id, aportacion.id);
  assertEquals(rechazada.status, "rejected");
  assertEquals(rechazada.decidedById, ana.me.id);
  assertExists(rechazada.decidedAt);
});

Deno.test("cambiar y borrar la aportacion", async () => {
  const { ana, bea, carlos, casa } = await casaConGente();
  const aportacion = await carlos.client.contributions.create(casa.id, {
    amountCents: 5000,
    note: "para la luz",
  });

  // Quien la registró la cambia.
  const cambiada = await carlos.client.contributions.update(casa.id, aportacion.id, {
    amountCents: 7000,
    note: "para el agua",
  });
  assertEquals(cambiada.amountCents, 7000);
  assertEquals(cambiada.note, "para el agua");

  // Quien no la registró no puede cambiarla.
  const error = await assertRejects(
    () => bea.client.contributions.update(casa.id, aportacion.id, { amountCents: 8000 }),
    ApiError,
  );
  assertEquals(error.status, 403);
  assertEquals(error.code, "not_creator");

  // Con `note: null` se quita la nota.
  const sinNota = await carlos.client.contributions.update(casa.id, aportacion.id, {
    note: null,
  });
  assertEquals(sinNota.note, null);
  assertEquals(sinNota.amountCents, 7000);

  // Quien la registró la borra (204, sin cuerpo).
  await carlos.client.contributions.remove(casa.id, aportacion.id);

  // Y ahora esa aportación ya no existe.
  const errorBorrada = await assertRejects(
    () => carlos.client.contributions.get(casa.id, aportacion.id),
    ApiError,
  );
  assertEquals(errorBorrada.status, 404);
  assertEquals(errorBorrada.code, "contribution_not_found");

  // Una aportación ya decidida no se toca.
  const decidida = await carlos.client.contributions.create(casa.id, { amountCents: 5000 });
  await ana.client.contributions.confirm(casa.id, decidida.id);
  const errorDecidida = await assertRejects(
    () => carlos.client.contributions.update(casa.id, decidida.id, { amountCents: 9000 }),
    ApiError,
  );
  assertEquals(errorDecidida.status, 409);
  assertEquals(errorDecidida.code, "not_pending");
});

Deno.test("una aportacion que no existe", async () => {
  const { ana, casa } = await casaConGente();
  const error = await assertRejects(
    () => ana.client.contributions.get(casa.id, "00000000-0000-4000-8000-000000000000"),
    ApiError,
  );
  assertEquals(error.status, 404);
  assertEquals(error.code, "contribution_not_found");
});

Deno.test("quien no es de la casa no ve las aportaciones", async () => {
  const { casa } = await casaConGente();
  // Otra cuenta, que no está en la casa.
  const fuera = await registered("oto");
  const error = await assertRejects(() => fuera.client.contributions.list(casa.id), ApiError);
  assertEquals(error.status, 404);
  assertEquals(error.code, "not_found");
});

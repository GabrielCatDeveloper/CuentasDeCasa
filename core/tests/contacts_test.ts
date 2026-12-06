import { assertEquals, assertNotEquals, assertRejects } from "@std/assert";
import { ApiError } from "../mod.ts";
import type { Client } from "../mod.ts";
import { API_URL, registered } from "./helpers.ts";

/** Lo que se mira de la deuda creada: si está abierta, el contacto está atado. */
interface Deuda {
  status: string;
}

/**
 * Apunta una deuda con una llamada directa al servidor: la API de deudas del
 * núcleo todavía no existe (es de otra subtarea), pero hace falta una deuda
 * para probar que un contacto con deudas no se puede borrar.
 */
async function creaDeuda(
  cliente: Client,
  cuerpo: { direction: "owes_me"; contactId: string; amountCents: number },
): Promise<void> {
  const token = cliente.http.tokens.get();
  if (token === null) throw new Error("el cliente no tiene token guardado");
  const res = await fetch(`${API_URL}/me/debts`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${token}`,
    },
    body: JSON.stringify(cuerpo),
  });
  // La deuda tiene que existir: si no, el contacto se podría borrar y el test
  // no probaría nada.
  assertEquals(res.status, 201);
  const deuda: Deuda = await res.json();
  assertEquals(deuda.status, "open");
}

Deno.test("los contactos son privados de su dueño", async () => {
  const ana = await registered("ana");
  const bea = await registered("bea");
  const carlos = await registered("carlos");

  // Ana crea su contacto.
  const mama = await ana.client.contacts.create("Mamá");
  assertEquals(mama.name, "Mamá");
  assertEquals(typeof mama.id, "string");
  assertEquals(typeof mama.createdAt, "string");

  // Ana ve el suyo y solo el suyo.
  const deAna = await ana.client.contacts.list();
  assertEquals(deAna.length, 1);
  assertEquals(deAna[0].id, mama.id);
  assertEquals(deAna[0].name, "Mamá");

  // Los demás no ven nada: los contactos son de quien los crea.
  assertEquals((await bea.client.contacts.list()).length, 0);
  assertEquals((await carlos.client.contacts.list()).length, 0);

  // Y tampoco los pueden tocar: el contacto de otra cuenta no existe.
  const error = await assertRejects(
    () => bea.client.contacts.rename(mama.id, "Mamà"),
    ApiError,
  );
  assertEquals(error.status, 404);
  assertEquals(error.code, "contact_not_found");
});

Deno.test("un contacto con el mismo nombre no se puede crear", async () => {
  const ana = await registered("ana");
  const bea = await registered("bea");

  const primero = await ana.client.contacts.create("Mamá");

  // Repetir el nombre en la misma cuenta no vale.
  const repetido = await assertRejects(() => ana.client.contacts.create("Mamá"), ApiError);
  assertEquals(repetido.status, 409);
  assertEquals(repetido.code, "contact_exists");

  // El nombre es único por dueño: Bea sí puede tener su propia «Mamá».
  const deBea = await bea.client.contacts.create("Mamá");
  assertEquals(deBea.name, "Mamá");
  assertNotEquals(deBea.id, primero.id);

  // Y renombrar a un nombre que otro contacto suyo ya usa, tampoco.
  const papa = await ana.client.contacts.create("Papá");
  const error = await assertRejects(() => ana.client.contacts.rename(papa.id, "Mamá"), ApiError);
  assertEquals(error.status, 409);
  assertEquals(error.code, "contact_exists");
});

Deno.test("un contacto con deudas no se puede borrar", async () => {
  const ana = await registered("ana");

  const mama = await ana.client.contacts.create("Mamá");
  const papa = await ana.client.contacts.create("Papá");

  // Ana le debe 45,00 € a Mamá: el contacto ya no se puede borrar.
  await creaDeuda(ana.client, {
    direction: "owes_me",
    contactId: mama.id,
    amountCents: 4500,
  });

  const error = await assertRejects(() => ana.client.contacts.remove(mama.id), ApiError);
  assertEquals(error.status, 409);
  assertEquals(error.code, "contact_has_debts");

  // El contacto sigue existiendo: la deuda se queda con su parte.
  const trasElError = await ana.client.contacts.list();
  assertEquals(trasElError.length, 2);
  assertEquals(trasElError.map((c) => c.id).sort(), [mama.id, papa.id].sort());

  // Papá no debe nada: ese sí se puede borrar (204, sin cuerpo).
  const borrado = await ana.client.contacts.remove(papa.id);
  assertEquals(borrado, undefined);

  const trasElBorrado = await ana.client.contacts.list();
  assertEquals(trasElBorrado.length, 1);
  assertEquals(trasElBorrado[0].id, mama.id);
});

Deno.test("un contacto que no existe no se puede renombrar ni borrar", async () => {
  const ana = await registered("ana");
  const inexistente = "00000000-0000-4000-8000-000000000000";

  const error = await assertRejects(
    () => ana.client.contacts.rename(inexistente, "Otto"),
    ApiError,
  );
  assertEquals(error.status, 404);
  assertEquals(error.code, "contact_not_found");

  const errorAlBorrar = await assertRejects(
    () => ana.client.contacts.remove(inexistente),
    ApiError,
  );
  assertEquals(errorAlBorrar.status, 404);
  assertEquals(errorAlBorrar.code, "contact_not_found");
});

Deno.test("los contactos salen por nombre", async () => {
  const ana = await registered("ana");

  // Se crean en el orden contrario al que deben salir.
  await ana.client.contacts.create("Zeta");
  await ana.client.contacts.create("Ana");

  const lista = await ana.client.contacts.list();
  assertEquals(lista.map((c) => c.name), ["Ana", "Zeta"]);

  // Y al renombrar uno, el nombre nuevo sale y la lista se vuelve a ordenar.
  const renombrado = await ana.client.contacts.rename(lista[1].id, "Beta");
  assertEquals(renombrado.name, "Beta");
  assertEquals(renombrado.id, lista[1].id);

  const trasRenombrar = await ana.client.contacts.list();
  assertEquals(trasRenombrar.map((c) => c.name), ["Ana", "Beta"]);
});

Deno.test("un nombre de contacto vacío o demasiado largo no vale", async () => {
  const ana = await registered("ana");

  const vacio = await assertRejects(() => ana.client.contacts.create("   "), ApiError);
  assertEquals(vacio.status, 422);
  assertEquals(vacio.code, "validation");

  const largo = await assertRejects(
    () => ana.client.contacts.create("a".repeat(81)),
    ApiError,
  );
  assertEquals(largo.status, 422);
  assertEquals(largo.code, "validation");
});

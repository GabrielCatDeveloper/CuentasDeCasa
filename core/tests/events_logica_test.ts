import { assertEquals } from "@std/assert";
import type { HouseEvent, HouseEventActor, HouseEventKind } from "../mod.ts";
import { describeEvent } from "../src/events.ts";

/** La persona que hizo el suceso, escrita a mano. */
function quien(nombre: string): HouseEventActor {
  const clave = nombre.toLowerCase();
  return { userId: `u-${clave}`, username: `@${clave}`, name: nombre };
}

/**
 * Un suceso del historial escrito a mano (los tests no hablan con el
 * servidor): `describeEvent` solo mira el `kind`, el `actor` y el `data`.
 */
function suceso(
  kind: HouseEventKind,
  actor: HouseEventActor | null,
  data: HouseEvent["data"],
): HouseEvent {
  return {
    id: `e-${kind}`,
    kind,
    actor,
    data,
    createdAt: "2026-12-06T10:00:00.000Z",
  };
}

Deno.test("el texto de cada suceso del historial", () => {
  const ana = quien("Ana");
  const bea = quien("Bea");
  const carlos = quien("Carlos");

  // La casa y sus miembros.
  assertEquals(describeEvent(suceso("house_created", ana, {})), "Ana creó la casa");
  assertEquals(
    describeEvent(suceso("house_updated", ana, { name: "Casa de los tres" })),
    "Ana cambió los datos de la casa",
  );
  assertEquals(
    describeEvent(suceso("member_added", ana, { name: "Bea", role: "editor" })),
    "Ana añadió a Bea",
  );
  // Con invitación, el texto es otro: no dice quién la añadió.
  assertEquals(
    describeEvent(
      suceso("member_added", bea, { name: "Bea", role: "member", via: "invite" }),
    ),
    "Bea entró con una invitación",
  );
  assertEquals(
    describeEvent(suceso("member_updated", ana, { name: "Bea", role: "admin" })),
    "Ana cambió el rol o los datos de Bea",
  );
  assertEquals(
    describeEvent(suceso("member_removed", ana, { name: "Carlos" })),
    "Carlos salió de la casa",
  );
  assertEquals(
    describeEvent(suceso("demotion_scheduled", ana, { name: "Carlos", demoteTo: "member" })),
    "Carlos dejará de ser admin en 24 h",
  );
  assertEquals(
    describeEvent(suceso("demotion_cancelled", ana, { name: "Carlos", demoteTo: "member" })),
    "Carlos sigue siendo admin",
  );

  // Los gastos y los cargos.
  assertEquals(
    describeEvent(
      suceso("expense_created", ana, { name: "Alquiler", amountCents: 9000, category: "fixed" }),
    ),
    "Ana añadió el gasto «Alquiler»",
  );
  assertEquals(
    describeEvent(
      suceso("expense_updated", ana, { name: "Alquiler", amountCents: 9500, category: "fixed" }),
    ),
    "Ana cambió el gasto «Alquiler»",
  );
  assertEquals(
    describeEvent(
      suceso("expense_deleted", ana, { name: "Alquiler", amountCents: 9000, category: "fixed" }),
    ),
    "Ana borró el gasto «Alquiler»",
  );
  assertEquals(
    describeEvent(suceso("allocations_updated", ana, { name: "Alquiler" })),
    "Ana cambió el reparto de «Alquiler»",
  );
  // Los cargos que se generan solos los hace el servidor: no hay actor.
  assertEquals(
    describeEvent(suceso("charges_generated", null, { period: "2026-12", count: 3 })),
    "Se generaron los cargos de diciembre de 2026",
  );
  assertEquals(
    describeEvent(
      suceso("charge_created", ana, { name: "Alquiler", amountCents: 9000, period: "2026-12" }),
    ),
    "Ana añadió el cargo «Alquiler»",
  );
  assertEquals(
    describeEvent(
      suceso("charge_updated", ana, { name: "Alquiler", amountCents: 9500, period: "2026-12" }),
    ),
    "Ana cambió el cargo «Alquiler»",
  );
  assertEquals(
    describeEvent(
      suceso("charge_deleted", ana, { name: "Alquiler", amountCents: 9000, period: "2026-12" }),
    ),
    "Ana borró el cargo «Alquiler»",
  );

  // Las aportaciones al bote.
  assertEquals(
    describeEvent(suceso("contribution_created", carlos, { name: "Carlos", amountCents: 5000 })),
    "Carlos puso 50,00 € en el bote",
  );
  assertEquals(
    describeEvent(suceso("contribution_confirmed", ana, { name: "Carlos", amountCents: 5000 })),
    "Ana confirmó 50,00 € de Carlos",
  );
  assertEquals(
    describeEvent(suceso("contribution_rejected", ana, { name: "Carlos", amountCents: 5000 })),
    "Ana rechazó 50,00 € de Carlos",
  );
  assertEquals(
    describeEvent(suceso("contribution_deleted", carlos, { name: "Carlos", amountCents: 5000 })),
    "Carlos quitó su aportación de 50,00 €",
  );

  // Los pagos de gastos.
  assertEquals(
    describeEvent(suceso("payment_created", carlos, { name: "Alquiler", amountCents: 9000 })),
    "Carlos registró el pago de «Alquiler» (90,00 €)",
  );
  assertEquals(
    describeEvent(suceso("payment_confirmed", ana, { name: "Alquiler", amountCents: 9000 })),
    "Ana confirmó el pago de «Alquiler»",
  );
  assertEquals(
    describeEvent(suceso("payment_rejected", ana, { name: "Alquiler", amountCents: 9000 })),
    "Ana rechazó el pago de «Alquiler»",
  );
  assertEquals(
    describeEvent(suceso("payment_deleted", carlos, { name: "Alquiler", amountCents: 9000 })),
    "Carlos borró el pago de «Alquiler»",
  );
  assertEquals(
    describeEvent(
      suceso("purchase_created", carlos, { name: "Saco de los gatos", amountCents: 1600 }),
    ),
    "Carlos compró «Saco de los gatos» (16,00 €)",
  );

  // Lo saltado, lo aplazado y lo devuelto.
  assertEquals(
    describeEvent(
      suceso("charge_skipped", ana, { name: "Luz", amountCents: 4500, period: "2026-12" }),
    ),
    "Ana saltó «Luz» en diciembre de 2026",
  );
  assertEquals(
    describeEvent(
      suceso("charge_unskipped", ana, { name: "Luz", amountCents: 4500, period: "2026-12" }),
    ),
    "Ana volvió a poner «Luz» en diciembre de 2026",
  );
  assertEquals(
    describeEvent(
      suceso("charge_postponed", ana, { name: "Luz", amountCents: 4500, period: "2026-11" }),
    ),
    "Ana aplazó «Luz» de noviembre de 2026",
  );
  assertEquals(
    describeEvent(
      suceso("charge_unpostponed", ana, { name: "Luz", amountCents: 4500, period: "2026-11" }),
    ),
    "Ana quitó el aplazamiento de «Luz» de noviembre de 2026",
  );
  assertEquals(
    describeEvent(suceso("refund_created", ana, { name: "Carlos", amountCents: 1250 })),
    "Ana devolvió 12,50 € a Carlos",
  );

  // Los responsables de un gasto.
  assertEquals(
    describeEvent(suceso("responsibility_accepted", bea, { name: "Bea", expenseName: "Internet" })),
    "Bea aceptó ser responsable de «Internet»",
  );
  assertEquals(
    describeEvent(suceso("responsibility_rejected", bea, { name: "Bea", expenseName: "Internet" })),
    "Bea no aceptó ser responsable de «Internet»",
  );

  // Las reservas del bote.
  assertEquals(
    describeEvent(suceso("reserve_created", ana, { name: "Veterinario" })),
    "Ana creó la reserva «Veterinario»",
  );
  assertEquals(
    describeEvent(suceso("reserve_deposit", carlos, { name: "Veterinario", amountCents: 2000 })),
    "Carlos puso 20,00 € en la reserva «Veterinario»",
  );
  assertEquals(
    describeEvent(suceso("reserve_emergency", ana, { name: "Veterinario", amountCents: 6000 })),
    "Ana sacó 60,00 € de la reserva «Veterinario» por una urgencia",
  );

  // Las correcciones de nombre.
  assertEquals(
    describeEvent(
      suceso("name_correction_requested", ana, {
        oldName: "Jabon",
        newName: "Jabón de manos",
        target: "expense",
      }),
    ),
    "Ana pidió cambiar «Jabon» por «Jabón de manos»",
  );
  assertEquals(
    describeEvent(
      suceso("name_correction_approved", bea, {
        oldName: "Jabon",
        newName: "Jabón de manos",
        target: "expense",
      }),
    ),
    "Bea aprobó cambiar «Jabon» por «Jabón de manos»",
  );
  assertEquals(
    describeEvent(
      suceso("name_correction_rejected", bea, {
        oldName: "Jabon",
        newName: "Jabón de manos",
        target: "expense",
      }),
    ),
    "Bea rechazó cambiar «Jabon» por «Jabón de manos»",
  );

  // Un suceso sin actor (lo hizo el servidor): sale «Alguien».
  assertEquals(
    describeEvent(suceso("expense_created", null, { name: "Alquiler" })),
    "Alguien añadió el gasto «Alquiler»",
  );

  // La baja de admin que aplica el servidor (sin actor) tiene su propio texto.
  assertEquals(
    describeEvent(suceso("member_updated", null, { name: "Carlos", role: "member" })),
    "Carlos ya no es admin",
  );
  assertEquals(
    describeEvent(suceso("member_updated", ana, { name: "Carlos", role: "member" })),
    "Ana cambió el rol o los datos de Carlos",
  );

  // Si falta un dato que el texto necesita, el texto sale vacío: la interfaz
  // no enseña esa fila.
  assertEquals(describeEvent(suceso("payment_created", carlos, { name: "Alquiler" })), "");
  assertEquals(describeEvent(suceso("charge_skipped", ana, { name: "Luz" })), "");

  // Otro mes: el texto dice el mes en letra.
  assertEquals(
    describeEvent(suceso("charges_generated", null, { period: "2026-01" })),
    "Se generaron los cargos de enero de 2026",
  );
});

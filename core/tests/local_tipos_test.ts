import { assertEquals, assertStringIncludes } from "@std/assert";
import type {
  ExpenseSeason,
  ExpenseSplit,
  HouseEvent,
  HouseEventActor,
  HouseEventKind,
  HouseShare,
  MemberIncome,
  PaymentPlan,
  PaymentPlanInstallment,
  SplitMode,
} from "../mod.ts";
import { describeEvent } from "../src/events.ts";
// El **texto** de `types.ts`: los tipos no se pueden leer en runtime, así que
// para comprobar cómo está escrito se lee el fichero (importado como texto).
import textoTipos from "../src/types.ts" with { type: "text" };

/**
 * Si "equal" volviera a estar en el tipo del reparto, este fichero **no
 * compilaría**: la constante valdría `true` y no cabría en `false`.
 */
type EqualEsUnModo = "equal" extends SplitMode ? true : false;
const equalNoEsUnModo: EqualEsUnModo = false;

/** Lo mismo, pero con el reparto de un gasto. */
type EqualEsUnReparto = "equal" extends ExpenseSplit ? true : false;
const equalNoEsUnReparto: EqualEsUnReparto = false;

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

Deno.test("el plan de pagos y las temporadas tienen sus tipos", () => {
  // El reparto de la casa: por ingresos o por porcentajes. El "equal" del
  // servidor ya no existe en el tipo.
  assertEquals(equalNoEsUnModo, false);
  assertEquals(equalNoEsUnReparto, false);
  assertStringIncludes(textoTipos, 'export type SplitMode = "income" | "shares";');
  assertStringIncludes(textoTipos, 'export type ExpenseSplit = "income" | "shares";');

  const reparto: SplitMode = "shares";
  const repartoDeGasto: ExpenseSplit = "income";
  assertEquals(reparto, "shares");
  assertEquals(repartoDeGasto, "income");

  // Los porcentajes de la casa: una fila por persona.
  const porcentaje: HouseShare = { userId: "u-ana", percent: 50 };
  assertEquals(Object.keys(porcentaje).sort(), ["percent", "userId"]);
  assertEquals(porcentaje.userId, "u-ana");
  assertEquals(porcentaje.percent, 50);

  // Los ingresos de una persona: si trabaja y cuánto gana al mes.
  const ingresos: MemberIncome = { works: true, monthlyIncomeCents: 120000 };
  assertEquals(Object.keys(ingresos).sort(), ["monthlyIncomeCents", "works"]);
  assertEquals(ingresos.works, true);
  assertEquals(ingresos.monthlyIncomeCents, 120000);
  // Quien no trabaja no tiene ingresos.
  const sinIngresos: MemberIncome = { works: false, monthlyIncomeCents: null };
  assertEquals(sinIngresos.works, false);
  assertEquals(sinIngresos.monthlyIncomeCents, null);

  // Una temporada de precios de un gasto variable.
  const temporada: ExpenseSeason = {
    fromMonth: 5,
    toMonth: 9,
    amountCents: 4500,
    estimateMinCents: 3500,
    estimateMaxCents: 5500,
  };
  assertEquals(Object.keys(temporada).sort(), [
    "amountCents",
    "estimateMaxCents",
    "estimateMinCents",
    "fromMonth",
    "toMonth",
  ]);
  assertEquals(temporada.fromMonth, 5);
  assertEquals(temporada.toMonth, 9);
  assertEquals(temporada.amountCents, 4500);
  assertEquals(temporada.estimateMinCents, 3500);
  assertEquals(temporada.estimateMaxCents, 5500);

  // Un plazo de un plan de pagos.
  const plazo: PaymentPlanInstallment = {
    position: 1,
    amountCents: 3000,
    dueOn: "2026-12-31",
    paidCents: 2000,
    status: "pending",
  };
  assertEquals(Object.keys(plazo).sort(), [
    "amountCents",
    "dueOn",
    "paidCents",
    "position",
    "status",
  ]);
  assertEquals(plazo.position, 1);
  assertEquals(plazo.amountCents, 3000);
  assertEquals(plazo.dueOn, "2026-12-31");
  assertEquals(plazo.paidCents, 2000);
  assertEquals(plazo.status, "pending");

  // Un plan de pagos: lo que alguien tiene que poner, repartido en plazos.
  const plan: PaymentPlan = {
    id: "plan-1",
    userId: "u-bea",
    username: "@bea",
    name: "Bea",
    totalCents: 6000,
    paidCents: 2000,
    status: "active",
    createdAt: "2026-12-06T10:00:00.000Z",
    createdBy: { userId: "u-ana", username: "@ana", name: "Ana" },
    installments: [plazo],
  };
  assertEquals(Object.keys(plan).sort(), [
    "createdAt",
    "createdBy",
    "id",
    "installments",
    "name",
    "paidCents",
    "status",
    "totalCents",
    "userId",
    "username",
  ]);
  assertEquals(plan.id, "plan-1");
  assertEquals(plan.userId, "u-bea");
  assertEquals(plan.username, "@bea");
  assertEquals(plan.name, "Bea");
  assertEquals(plan.totalCents, 6000);
  assertEquals(plan.paidCents, 2000);
  assertEquals(plan.status, "active");
  assertEquals(plan.createdAt, "2026-12-06T10:00:00.000Z");
  assertEquals(plan.createdBy, { userId: "u-ana", username: "@ana", name: "Ana" });
  assertEquals(plan.installments.length, 1);
  assertEquals(plan.installments[0], plazo);
});

Deno.test("los textos del historial del plan de pagos y de los ingresos", () => {
  const ana = quien("Ana");

  // El plan de pagos: quién lo pone y a quién.
  assertEquals(
    describeEvent(suceso("payment_plan_created", ana, { name: "Bea" })),
    "Ana puso un plan de pagos a Bea",
  );
  assertEquals(
    describeEvent(suceso("payment_plan_cancelled", ana, { name: "Bea" })),
    "Ana quitó el plan de pagos de Bea",
  );

  // Los ingresos: quien los actualiza es esa misma persona (no hay actor).
  assertEquals(
    describeEvent(suceso("income_updated", null, { name: "Bea" })),
    "Bea actualizó sus ingresos",
  );

  // Los porcentajes de la casa no tienen texto: sale vacío.
  assertEquals(describeEvent(suceso("house_shares_changed", ana, { name: "Bea" })), "");

  // Si falta un dato que el texto necesita, el texto sale entero vacío.
  assertEquals(describeEvent(suceso("payment_plan_created", ana, {})), "");
});

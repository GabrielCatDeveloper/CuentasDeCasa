import { assertEquals } from "@std/assert";
import { addMonths, formatPeriodLong, periodOf } from "../mod.ts";

Deno.test("periodOf usa la fecha de Madrid", () => {
  // A las 23:30 UTC del 31 de diciembre en Madrid ya es 1 de enero.
  assertEquals(periodOf(new Date("2026-12-31T23:30:00Z")), "2027-01");
  assertEquals(periodOf(new Date("2026-03-15T12:00:00Z")), "2026-03");
});

Deno.test("formatPeriodLong escribe el mes y el año", () => {
  assertEquals(formatPeriodLong("2026-03"), "marzo de 2026");
});

Deno.test("addMonths cruza el año en los dos sentidos", () => {
  assertEquals(addMonths("2026-12", 1), "2027-01");
  assertEquals(addMonths("2026-01", -1), "2025-12");
});

Deno.test("los periodos que no existen no valen", () => {
  assertEquals(formatPeriodLong("2026-13"), null);
  assertEquals(formatPeriodLong("2026-00"), null);
  assertEquals(formatPeriodLong("abc"), null);
  assertEquals(addMonths("2026-13", 1), null);
  assertEquals(addMonths("2026-3", 1), null);
});

import { assertEquals } from "@std/assert";
import { formatCents, parseEuros } from "../mod.ts";

Deno.test("formatCents pone los euros en español", () => {
  assertEquals(formatCents(0), "0,00 €");
  assertEquals(formatCents(5), "0,05 €");
  assertEquals(formatCents(123456), "1.234,56 €");
  assertEquals(formatCents(-500), "-5,00 €");
  assertEquals(formatCents(100000000), "1.000.000,00 €");
});

Deno.test("parseEuros acepta lo que se puede escribir", () => {
  assertEquals(parseEuros("12"), 1200);
  assertEquals(parseEuros("12,5"), 1250);
  assertEquals(parseEuros("12,50"), 1250);
  assertEquals(parseEuros("12.50"), 1250);
  assertEquals(parseEuros("1.234,56"), 123456);
  assertEquals(parseEuros("1234.56"), 123456);
  assertEquals(parseEuros(" 12,50 € "), 1250);
});

Deno.test("parseEuros rechaza lo que no es un importe", () => {
  assertEquals(parseEuros("abc"), null);
  assertEquals(parseEuros("-3"), null);
  assertEquals(parseEuros("1,234"), null);
  assertEquals(parseEuros(""), null);
});

Deno.test("parseEuros rechaza los formatos ambiguos", () => {
  // Varias comas o varios puntos: no se sabe si son de millares o de decimales.
  assertEquals(parseEuros("12,5,5"), null);
  assertEquals(parseEuros("1,23,45"), null);
  assertEquals(parseEuros("12.5.5"), null);
  assertEquals(parseEuros("1.2.3"), null);
  // En España el punto separa los millares: «1.234» son 1.234 €, no 1,234 €.
  assertEquals(parseEuros("1.234"), 123400);
  assertEquals(parseEuros("1.234.567"), 123456700);
  assertEquals(parseEuros("0.125"), null);
});

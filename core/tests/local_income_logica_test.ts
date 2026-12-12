import { assert, assertEquals, assertNotEquals } from "@std/assert";
import {
  canonicalJson,
  INCOME_AAD_PREFIX,
  incomeAad,
  incomesToWeights,
  open,
  openIncome,
  seal,
  sealIncome,
} from "../mod.ts";
import type { MemberIncome } from "../mod.ts";

// Los ingresos son la caja fuerte de la casa: se cifran con la clave de la
// casa y solo la app los usa. Aquí no hay servidor ni red: la clave de la casa
// es una clave fija de 32 bytes.

/** La clave de la casa: 32 bytes fijos. */
const CLAVE = new Uint8Array(32).fill(7);
/** Otra clave: con esta no se abre lo que se sella con `CLAVE`. */
const OTRA = new Uint8Array(32).fill(9);

/** Una persona de la casa, para el reparto por ingresos. */
interface Miembro {
  userId: string;
  participates: boolean;
  income: MemberIncome | null;
}

Deno.test("los ingresos de un miembro se cifran con la clave de la casa", () => {
  const ana = sealIncome(CLAVE, "casa-1", "ana", { works: true, monthlyIncomeCents: 120000 });

  // Lo que sale es un texto (no bytes) y el sueldo no se ve en claro.
  assertEquals(typeof ana, "string");
  assert(!ana.includes("120000"));
  // El sobre va en base64url sin relleno (el alfabeto de la URL).
  assert(/^[A-Za-z0-9_-]+$/.test(ana));

  // Dos sellados del mismo ingreso son distintos: el nonce es al azar.
  const anaOtra = sealIncome(CLAVE, "casa-1", "ana", { works: true, monthlyIncomeCents: 120000 });
  assertNotEquals(ana, anaOtra);

  // Con otra clave el sobre es distinto, y con la de la casa no se abre.
  const conOtra = sealIncome(OTRA, "casa-1", "ana", { works: true, monthlyIncomeCents: 120000 });
  assertNotEquals(ana, conOtra);
  assertEquals(openIncome(CLAVE, "casa-1", "ana", conOtra), null);

  // El AAD lleva la casa y la persona.
  assertEquals(INCOME_AAD_PREFIX, "cdc-income-v1");
  assertEquals(incomeAad("casa-1", "ana"), "cdc-income-v1|casa-1|ana");

  // Lo que viaja cifrado es el JSON canónico de los dos campos (y solo de
  // ellos): el mismo ingreso siempre da el mismo texto.
  const bytes = deBase64Url(ana);
  assert(bytes !== null);
  const texto = new TextDecoder().decode(
    open(CLAVE, bytes, aadDe(incomeAad("casa-1", "ana"))),
  );
  assertEquals(texto, canonicalJson({ works: true, monthlyIncomeCents: 120000 }));
});

Deno.test("los ingresos se abren con la clave de la casa", () => {
  // Lo que se sella, se abre con la misma clave, la misma casa y la misma
  // persona.
  const ana = sealIncome(CLAVE, "casa-1", "ana", { works: true, monthlyIncomeCents: 120000 });
  assertEquals(openIncome(CLAVE, "casa-1", "ana", ana), {
    works: true,
    monthlyIncomeCents: 120000,
  });

  // Sin ingresos: se abren igual.
  const sinIngresos = sealIncome(CLAVE, "casa-1", "ana", {
    works: false,
    monthlyIncomeCents: null,
  });
  assertEquals(openIncome(CLAVE, "casa-1", "ana", sinIngresos), {
    works: false,
    monthlyIncomeCents: null,
  });

  // Con otra clave no se abre.
  assertEquals(openIncome(OTRA, "casa-1", "ana", ana), null);
  // Con otra persona (el AAD no es el mismo) tampoco.
  assertEquals(openIncome(CLAVE, "casa-1", "bea", ana), null);
  // Ni en otra casa.
  assertEquals(openIncome(CLAVE, "casa-2", "ana", ana), null);

  // Un texto que no es base64url: null, y no lanza.
  assertEquals(openIncome(CLAVE, "casa-1", "ana", "no es un sobre!!"), null);

  // Un sobre tocado (un carácter cambiado por el medio): null, y no lanza.
  const tocado = cambiaUnCaracter(ana);
  assertNotEquals(tocado, ana);
  assertEquals(openIncome(CLAVE, "casa-1", "ana", tocado), null);

  // Un sobre que sí abre, pero cuyo contenido no son ingresos: null, y no
  // lanza.
  const noIngresos = aBase64Url(
    seal(CLAVE, new TextEncoder().encode("{}"), aadDe("cdc-income-v1|casa-1|ana")),
  );
  assertEquals(openIncome(CLAVE, "casa-1", "ana", noIngresos), null);
});

Deno.test("el reparto por ingresos usa los ingresos de la casa", () => {
  const ana: Miembro = {
    userId: "ana",
    participates: true,
    income: { works: true, monthlyIncomeCents: 120000 },
  };
  const bea: Miembro = {
    userId: "bea",
    participates: true,
    income: { works: true, monthlyIncomeCents: 80000 },
  };
  const carlos: Miembro = {
    userId: "carlos",
    participates: true,
    income: { works: false, monthlyIncomeCents: null },
  };
  const dani: Miembro = {
    userId: "dani",
    participates: false,
    income: { works: true, monthlyIncomeCents: 999999 },
  };

  // Ana pesa su sueldo, Bea el suyo y Carlos (que no trabaja) pesa 0.
  assertEquals(incomesToWeights([ana, bea, carlos, dani]), [
    { userId: "ana", weight: 120000 },
    { userId: "bea", weight: 80000 },
    { userId: "carlos", weight: 0 },
  ]);
  // Dani no participa: no sale en la lista.
  assert(!incomesToWeights([ana, bea, carlos, dani]).some((p) => p.userId === "dani"));

  // Si nadie tiene ingresos, a partes iguales (los dos pesan 1).
  assertEquals(
    incomesToWeights([
      { ...ana, income: { works: false, monthlyIncomeCents: null } },
      { ...bea, income: { works: false, monthlyIncomeCents: null } },
    ]),
    [
      { userId: "ana", weight: 1 },
      { userId: "bea", weight: 1 },
    ],
  );

  // Ana sin ingresos (no los tiene: `null`) y Bea con los suyos: Ana pesa 0.
  assertEquals(incomesToWeights([{ ...ana, income: null }, bea]), [
    { userId: "ana", weight: 0 },
    { userId: "bea", weight: 80000 },
  ]);

  // Quien no trabaja pesa 0, aunque tenga un ingreso guardado: no cuenta.
  assertEquals(
    incomesToWeights([
      { ...ana, income: { works: false, monthlyIncomeCents: 50000 } },
      bea,
    ]),
    [
      { userId: "ana", weight: 0 },
      { userId: "bea", weight: 80000 },
    ],
  );

  // La lista sale ordenada por `userId`, aunque entren desordenados.
  assertEquals(incomesToWeights([carlos, bea, ana]), [
    { userId: "ana", weight: 120000 },
    { userId: "bea", weight: 80000 },
    { userId: "carlos", weight: 0 },
  ]);

  // Y el reparto no toca el array que recibe.
  const miembros = [carlos, bea, ana];
  const copia = structuredClone(miembros);
  incomesToWeights(miembros);
  assertEquals(miembros, copia);
});

/** Un sobre con un carácter cambiado por el medio (sigue siendo base64url). */
function cambiaUnCaracter(sobre: string): string {
  const medio = Math.floor(sobre.length / 2);
  const original = sobre.charAt(medio);
  const otro = original === "A" ? "B" : "A";
  return sobre.slice(0, medio) + otro + sobre.slice(medio + 1);
}

/** El AAD en bytes: el que se ata al sobre. */
function aadDe(aad: string): Uint8Array {
  return new TextEncoder().encode(aad);
}

/** Los bytes en base64url: el alfabeto de la URL (`-` y `_`) y sin relleno. */
function aBase64Url(bytes: Uint8Array): string {
  let binario = "";
  for (const byte of bytes) binario += String.fromCharCode(byte);
  return btoa(binario).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Los bytes de un texto en base64url, o `null` si el texto no lo es. */
function deBase64Url(texto: string): Uint8Array | null {
  if (texto.length === 0 || texto.length % 4 === 1) return null;
  if (!/^[A-Za-z0-9_-]+$/.test(texto)) return null;
  const conRelleno = texto.replace(/-/g, "+").replace(/_/g, "/");
  const relleno = (4 - (conRelleno.length % 4)) % 4;
  const binario = atob(conRelleno + "=".repeat(relleno));
  const bytes = new Uint8Array(binario.length);
  for (let i = 0; i < binario.length; i++) bytes[i] = binario.charCodeAt(i);
  return bytes;
}

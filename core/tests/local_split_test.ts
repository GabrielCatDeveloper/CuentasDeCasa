import { assertEquals, assertThrows } from "@std/assert";
import { chargeWeights, split, SplitError } from "../mod.ts";
import type { MemberForSplit } from "../mod.ts";

// Los ids son "ana" y "bea" (a mano, sin servidor): así el orden por `userId`
// de la lista de pesos es fijo y se puede comprobar.

Deno.test("el reparto por el resto mayor reparte exacto", () => {
  // A partes iguales entre dos: mitad y mitad.
  const dos = split(100, [{ key: "a", weight: 1 }, { key: "b", weight: 1 }]);
  assertEquals(dos, [
    { key: "a", amountCents: 50 },
    { key: "b", amountCents: 50 },
  ]);
  // Y las partes suman exactamente el importe (ni un céntimo de más o de menos).
  assertEquals(dos.reduce((suma, parte) => suma + parte.amountCents, 0), 100);

  // Tres partes iguales y un céntimo sobrante: el céntimo va a la **primera**
  // (a igual resto, la que va antes en la lista).
  const tres = split(10, [
    { key: "a", weight: 1 },
    { key: "b", weight: 1 },
    { key: "c", weight: 1 },
  ]);
  assertEquals(tres, [
    { key: "a", amountCents: 4 },
    { key: "b", amountCents: 3 },
    { key: "c", amountCents: 3 },
  ]);
  assertEquals(tres.reduce((suma, parte) => suma + parte.amountCents, 0), 10);

  // Con pesos de verdad: 3 partes de 1000 céntimos son 750 y 250.
  const conPesos = split(1000, [{ key: "a", weight: 3 }, { key: "b", weight: 1 }]);
  assertEquals(conPesos, [
    { key: "a", amountCents: 750 },
    { key: "b", amountCents: 250 },
  ]);
  assertEquals(conPesos.reduce((suma, parte) => suma + parte.amountCents, 0), 1000);

  // Un importe de cero reparte cero: no es un error.
  assertEquals(split(0, [{ key: "a", weight: 1 }]), [{ key: "a", amountCents: 0 }]);

  // Los errores, cada uno con su `reason` (y su `message` es el `reason`).
  const sinParticipantes = assertThrows(() => split(0, []), SplitError);
  assertEquals(sinParticipantes.reason, "no_participants");
  assertEquals(sinParticipantes.name, "SplitError");
  assertEquals(sinParticipantes.message, "no_participants");

  const sinPesos = assertThrows(() => split(100, [{ key: "a", weight: 0 }]), SplitError);
  assertEquals(sinPesos.reason, "zero_weights");

  const importeMalo = assertThrows(() => split(-1, [{ key: "a", weight: 1 }]), SplitError);
  assertEquals(importeMalo.reason, "invalid_amount");

  const pesoMalo = assertThrows(() => split(100, [{ key: "a", weight: 1.5 }]), SplitError);
  assertEquals(pesoMalo.reason, "invalid_weight");
});

Deno.test("un reparto con pesos de verdad reparte por ingresos", () => {
  // Ana trabaja y gana 120000 céntimos al mes; Bea no trabaja.
  const ana: MemberForSplit = {
    userId: "ana",
    participates: true,
    works: true,
    monthlyIncomeCents: 120000,
  };
  const bea: MemberForSplit = {
    userId: "bea",
    participates: true,
    works: false,
    monthlyIncomeCents: null,
  };

  // Por ingresos: Ana pesa su sueldo y Bea pesa 0 (quien no trabaja no paga).
  const porIngresos = chargeWeights("fixed", "income", [ana, bea], []);
  assertEquals(porIngresos, [
    { key: "ana", weight: 120000 },
    { key: "bea", weight: 0 },
  ]);
  // Bea sigue en la lista, pero con peso 0: no le toca nada del reparto.
  assertEquals(porIngresos.find((p) => p.key === "bea")?.weight, 0);

  // A partes iguales: los dos pesan lo mismo.
  assertEquals(chargeWeights("fixed", "shares", [ana, bea], []), [
    { key: "ana", weight: 1 },
    { key: "bea", weight: 1 },
  ]);
  // Los variables reparten igual que los fijos.
  assertEquals(chargeWeights("variable", "shares", [ana, bea], []), [
    { key: "ana", weight: 1 },
    { key: "bea", weight: 1 },
  ]);

  // Si nadie tiene ingresos, se reparte a partes iguales (peso 1 para todos).
  const sinIngresos = chargeWeights("fixed", "income", [
    { ...ana, works: false, monthlyIncomeCents: null },
    { ...bea, works: false, monthlyIncomeCents: null },
  ], []);
  assertEquals(sinIngresos, [
    { key: "ana", weight: 1 },
    { key: "bea", weight: 1 },
  ]);

  // Los dos trabajando: cada uno pesa su sueldo, y la lista sale **ordenada por
  // userId** (se pasa la de Bea antes que la de Ana, así que el orden no es el
  // de entrada).
  const dosConSueldo = chargeWeights("fixed", "income", [
    { ...bea, works: true, monthlyIncomeCents: 80000 },
    ana,
  ], []);
  assertEquals(dosConSueldo, [
    { key: "ana", weight: 120000 },
    { key: "bea", weight: 80000 },
  ]);

  // Un gasto asignado lleva sus propios pesos: cuenta cualquiera que siga en
  // la casa, aunque no participe en el reparto de fijos y variables.
  const asignados = chargeWeights(
    "assigned",
    "shares",
    [ana, { ...bea, participates: false }],
    [{ userId: "bea", weight: 2 }],
  );
  assertEquals(asignados, [{ key: "bea", weight: 2 }]);

  // Y en los asignados no cuentan ni quien se fue de la casa ni los pesos de
  // cero.
  const asignadosConFiltros = chargeWeights(
    "assigned",
    "shares",
    [ana, { ...bea, participates: false }],
    [
      { userId: "carlos", weight: 5 },
      { userId: "ana", weight: 0 },
      { userId: "bea", weight: 2 },
    ],
  );
  assertEquals(asignadosConFiltros, [{ key: "bea", weight: 2 }]);
});

Deno.test("el reparto por porcentajes usa los porcentajes de la casa", () => {
  const ana: MemberForSplit = {
    userId: "ana",
    participates: true,
    works: true,
    monthlyIncomeCents: 120000,
  };
  const bea: MemberForSplit = {
    userId: "bea",
    participates: true,
    works: false,
    monthlyIncomeCents: null,
  };
  // Entran desordenados a propósito: la lista de pesos sale ordenada por
  // `userId` y los arrays que se pasan no se tocan.
  const miembros = [bea, ana];
  const porcentajes = [
    { userId: "ana", percent: 60 },
    { userId: "bea", percent: 40 },
  ];
  const copiaMiembros = structuredClone(miembros);
  const copiaPorcentajes = structuredClone(porcentajes);

  // Con los porcentajes de la casa (el modo "shares"): cada uno pesa el suyo.
  assertEquals(chargeWeights("fixed", "shares", miembros, [], undefined, porcentajes), [
    { key: "ana", weight: 60 },
    { key: "bea", weight: 40 },
  ]);
  // Los variables reparten igual que los fijos.
  assertEquals(chargeWeights("variable", "shares", miembros, [], undefined, porcentajes), [
    { key: "ana", weight: 60 },
    { key: "bea", weight: 40 },
  ]);
  // El reparto por ingresos no mira los porcentajes: sigue mandando el sueldo.
  assertEquals(chargeWeights("fixed", "income", miembros, [], undefined, porcentajes), [
    { key: "ana", weight: 120000 },
    { key: "bea", weight: 0 },
  ]);
  // Un participante sin porcentaje (que no estaba cuando se pusieron) pesa 0.
  assertEquals(
    chargeWeights("fixed", "shares", miembros, [], undefined, [{ userId: "ana", percent: 100 }]),
    [
      { key: "ana", weight: 100 },
      { key: "bea", weight: 0 },
    ],
  );
  // Los asignados llevan sus propios pesos: los porcentajes no se usan.
  assertEquals(
    chargeWeights(
      "assigned",
      "shares",
      miembros,
      [{ userId: "bea", weight: 3 }],
      undefined,
      porcentajes,
    ),
    [{ key: "bea", weight: 3 }],
  );
  // Y el reparto no toca los arrays que recibe.
  assertEquals(miembros, copiaMiembros);
  assertEquals(porcentajes, copiaPorcentajes);
});

Deno.test("quien rechaza sale del reparto con peso cero", () => {
  // Ana y Bea participan las dos.
  const ana: MemberForSplit = {
    userId: "ana",
    participates: true,
    works: true,
    monthlyIncomeCents: 120000,
  };
  const bea: MemberForSplit = {
    userId: "bea",
    participates: true,
    works: false,
    monthlyIncomeCents: null,
  };
  const miembros = [ana, bea];

  // Elegidos: solo reparte quien está elegido (Bea), aunque Ana participe.
  const soloElegida = chargeWeights("fixed", "shares", miembros, [], {
    mode: "chosen",
    responsibles: [{ userId: "bea", status: "accepted" }],
  });
  assertEquals(soloElegida, [{ key: "bea", weight: 1 }]);

  // Quien rechaza sigue en la lista, pero con peso 0: su parte sale a 0.
  const conRechazo = chargeWeights("fixed", "shares", miembros, [], {
    mode: "all",
    responsibles: [{ userId: "bea", status: "rejected" }],
  });
  assertEquals(conRechazo, [
    { key: "ana", weight: 1 },
    { key: "bea", weight: 0 },
  ]);

  // Mientras no aceptan ya cuentan: solo quien rechaza sale del reparto.
  const conPendiente = chargeWeights("fixed", "shares", miembros, [], {
    mode: "all",
    responsibles: [{ userId: "bea", status: "pending" }],
  });
  assertEquals(conPendiente, [
    { key: "ana", weight: 1 },
    { key: "bea", weight: 1 },
  ]);

  // En modo "all" manda la casa: si no hay nadie elegido, reparten todos los
  // que participan.
  const sinElegidos = chargeWeights("fixed", "shares", miembros, [], {
    mode: "all",
    responsibles: [],
  });
  assertEquals(sinElegidos, [
    { key: "ana", weight: 1 },
    { key: "bea", weight: 1 },
  ]);

  // En modo "chosen" es al revés: sin nadie elegido no hay nadie entre quien
  // repartir, así que no hay pesos (el que llama decide qué hacer).
  const elegidosNinguno = chargeWeights("fixed", "shares", miembros, [], {
    mode: "chosen",
    responsibles: [],
  });
  assertEquals(elegidosNinguno, []);
});

import { assertEquals } from "@std/assert";
import { sharesOfMembers, sharesWeights, validateShares } from "../mod.ts";

// La lógica de los porcentajes es pura: aquí no hay servidor ni red. Los ids
// son "ana", "bea" y "carlos" (a mano), para que el orden por `userId` de las
// listas de pesos sea fijo y se pueda comprobar.

Deno.test("los porcentajes de la casa se reparten a partes iguales mientras nadie los cambie", () => {
  // Nadie los ha cambiado: a partes iguales, un peso 1 para cada uno, y la
  // lista sale ordenada por `userId` (aunque entren desordenados).
  assertEquals(sharesWeights(null, ["carlos", "ana", "bea"]), [
    { userId: "ana", weight: 1 },
    { userId: "bea", weight: 1 },
    { userId: "carlos", weight: 1 },
  ]);

  // Con los porcentajes ya puestos: cada uno pesa su porcentaje (el mismo
  // orden por `userId`).
  const los = [
    { userId: "ana", percent: 50 },
    { userId: "bea", percent: 30 },
    { userId: "carlos", percent: 20 },
  ];
  assertEquals(sharesWeights(los, ["carlos", "ana", "bea"]), [
    { userId: "ana", weight: 50 },
    { userId: "bea", weight: 30 },
    { userId: "carlos", weight: 20 },
  ]);

  // Con dos participantes y porcentajes de tres: el que no participa no sale.
  assertEquals(sharesWeights(los, ["ana", "bea"]), [
    { userId: "ana", weight: 50 },
    { userId: "bea", weight: 30 },
  ]);

  // Un participante sin porcentaje (que no estaba cuando se pusieron) sale
  // con peso 0: hasta que un admin los cambie, no se lleva nada de ese reparto.
  assertEquals(sharesWeights(los, ["ana", "bea", "carlos", "dora"]), [
    { userId: "ana", weight: 50 },
    { userId: "bea", weight: 30 },
    { userId: "carlos", weight: 20 },
    { userId: "dora", weight: 0 },
  ]);

  // El que venga repetido cuenta una vez.
  assertEquals(sharesWeights(null, ["ana", "ana", "bea"]), [
    { userId: "ana", weight: 1 },
    { userId: "bea", weight: 1 },
  ]);
});

Deno.test("los porcentajes que pone un admin se comprueban", () => {
  // 50 y 50 entre las dos que participan: valen.
  assertEquals(
    validateShares(
      [{ userId: "ana", percent: 50 }, { userId: "bea", percent: 50 }],
      ["ana", "bea"],
    ),
    true,
  );

  // El orden en que vienen los porcentajes no importa para la suma.
  assertEquals(
    validateShares(
      [{ userId: "bea", percent: 50 }, { userId: "ana", percent: 50 }],
      ["ana", "bea"],
    ),
    true,
  );

  // 50 y 40: no suman 100 entre los que participan.
  assertEquals(
    validateShares(
      [{ userId: "ana", percent: 50 }, { userId: "bea", percent: 40 }],
      ["ana", "bea"],
    ),
    "not_hundred",
  );

  // Con decimales no son enteros.
  assertEquals(
    validateShares(
      [{ userId: "ana", percent: 50.5 }, { userId: "bea", percent: 49.5 }],
      ["ana", "bea"],
    ),
    "not_integers",
  );

  // Fuera de 0-100 tampoco valen.
  assertEquals(
    validateShares(
      [{ userId: "ana", percent: 101 }, { userId: "bea", percent: -1 }],
      ["ana", "bea"],
    ),
    "not_integers",
  );

  // Quien no participa no cuenta para la suma (el admin puede mandar la lista
  // entera): 50 y 50 entre Ana y Bea siguen valiendo.
  assertEquals(
    validateShares(
      [
        { userId: "ana", percent: 50 },
        { userId: "bea", percent: 50 },
        { userId: "carlos", percent: 10 },
      ],
      ["ana", "bea"],
    ),
    true,
  );

  // Sin nadie que participe no puede haber porcentajes que sumen 100 entre
  // nadie.
  assertEquals(
    validateShares(
      [{ userId: "ana", percent: 50 }, { userId: "bea", percent: 50 }],
      [],
    ),
    "not_hundred",
  );
});

Deno.test("los porcentajes vuelven a ser iguales cuando alguien entra o sale", () => {
  // Ya era «por igual»: sigue igual.
  assertEquals(sharesOfMembers(null, ["ana"]), null);

  const los = [
    { userId: "ana", percent: 50 },
    { userId: "bea", percent: 50 },
  ];

  // El mismo grupo de personas: los mismos porcentajes.
  assertEquals(sharesOfMembers(los, ["ana", "bea"]), los);

  // El orden de los participantes no importa: solo quiénes son.
  assertEquals(sharesOfMembers(los, ["bea", "ana"]), los);

  // Entra Carlos: vuelven a ser a partes iguales, hasta que un admin los
  // cambie otra vez.
  assertEquals(sharesOfMembers(los, ["ana", "bea", "carlos"]), null);

  // Sale Bea: lo mismo.
  assertEquals(sharesOfMembers(los, ["ana"]), null);
});

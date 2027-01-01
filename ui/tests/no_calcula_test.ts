// Las pruebas del cliente de la interfaz.
//
// 1. La prueba de que la interfaz **no calcula** (requisito de seguridad
//    F1-R5): recorre los ficheros de `ui/src/` y falla si encuentra una forma
//    de calcular una cifra. Los importes los trae el backend ya calculados
//    (`Importe`: el número **y** su texto) y la interfaz los pinta tal cual.
//
// 2. La prueba de los **tipos**: comprueba que las interfaces de
//    `ui/src/cliente/tipos.ts` declaran los campos del contrato, con los
//    nombres exactos. Las **salidas** van en snake_case (`house_id`,
//    `person_id`, `start_period`): es como las serializa el backend. Las
//    **entradas anidadas** van en camelCase (`personId`, `startPeriod`,
//    `estimateMin`, `expenseId`): el backend las deserializa con
//    `rename_all = "camelCase"` (`crates/cdc-app/src/comandos.rs`).
//
// 3. La prueba del **cable**: los comandos llaman al backend con su nombre
//    literal y mandan las entradas con los nombres que espera: los
//    argumentos de **primer nivel** en snake_case (`house_id`, `expense_id`,
//    `charge_id`, `person_id`, `period`), que es lo que espera el `invoke` de
//    Tauri, y lo que va dentro sin tocarlo.
//
// La prueba vive **fuera** de `ui/src/`: si estuviera dentro, el recorrido se
// leería a sí mismo y se encontraría a sí misma.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { register } from "node:module";

// --- La parte 1: el recorrido de `ui/src/`. ---

const UI = join(fileURLToPath(new URL(".", import.meta.url)), "..");
const SRC = join(UI, "src");
const TIPOS = join(SRC, "cliente", "tipos.ts");

/** Los ficheros `.ts` y `.tsx` de `ui/src/`, recursivamente. */
function ficherosDeSrc(dir: string): string[] {
  const salida: string[] = [];
  for (const entrada of readdirSync(dir, { withFileTypes: true })) {
    const ruta = join(dir, entrada.name);
    if (entrada.isDirectory()) {
      salida.push(...ficherosDeSrc(ruta));
    } else if (entrada.name.endsWith(".ts") || entrada.name.endsWith(".tsx")) {
      salida.push(ruta);
    }
  }
  return salida;
}

/** Las formas de calcular una cifra que la interfaz no puede usar. */
const PROHIBIDAS = [
  "toFixed",
  "Intl.NumberFormat",
  "Math.round",
  "Math.floor",
  "Math.ceil",
  "parseFloat",
  "parseInt",
];

/**
 * El texto de la llamada a `.reduce(` que empieza en `desde`, hasta su cierre.
 *
 * Cuenta los paréntesis (saltando los que están dentro de una cadena) para
 * saber dónde acaba la llamada: lo que se busca es si **dentro** de la llamada
 * se suman importes.
 */
function llamadaReduce(texto: string, desde: number): string {
  let nivel = 0;
  let cadena: string | null = null;
  for (let i = desde; i < texto.length; i++) {
    const caracter = texto[i];
    if (cadena !== null) {
      if (caracter === "\\") {
        i += 1;
      } else if (caracter === cadena) {
        cadena = null;
      }
      continue;
    }
    if (caracter === '"' || caracter === "'" || caracter === "`") {
      cadena = caracter;
      continue;
    }
    if (caracter === "(") {
      nivel += 1;
    } else if (caracter === ")") {
      nivel -= 1;
      if (nivel === 0) return texto.slice(desde, i + 1);
    }
  }
  return texto.slice(desde);
}

/** La línea de un texto (la cuenta desde el principio). */
function lineaDe(texto: string, desde: number): number {
  return texto.slice(0, desde).split("\n").length;
}

test("el recorrido llega a los ficheros de la interfaz", () => {
  const lista = ficherosDeSrc(SRC);

  // Si el recorrido no encontrara nada, el resto de la prueba pasaría siempre:
  // esta comprueba que de verdad mira `ui/src/`.
  assert.ok(lista.length > 0, "el recorrido tiene que encontrar ficheros en `ui/src/`");
  const relativos = lista.map((ruta) => relative(UI, ruta).split(sep).join("/"));
  assert.ok(
    relativos.includes("src/cliente/comandos.ts"),
    "el recorrido tiene que llegar a `src/cliente/comandos.ts`",
  );
});

test("la interfaz no calcula: ni formatea cifras ni suma importes", () => {
  const fallos: string[] = [];

  for (const ruta of ficherosDeSrc(SRC)) {
    const texto = readFileSync(ruta, "utf8");
    const donde = relative(UI, ruta).split(sep).join("/");

    for (const prohibida of PROHIBIDAS) {
      let desde = texto.indexOf(prohibida);
      while (desde !== -1) {
        fallos.push(`${donde}:${lineaDe(texto, desde)}: aparece \`${prohibida}\``);
        desde = texto.indexOf(prohibida, desde + prohibida.length);
      }
    }

    // Una suma de importes: un `.reduce(` que habla de `cents` o de `amount`.
    let desde = texto.indexOf(".reduce(");
    while (desde !== -1) {
      if (/cents|amount/.test(llamadaReduce(texto, desde))) {
        fallos.push(
          `${donde}:${lineaDe(texto, desde)}: suma importes con \`.reduce(\``,
        );
      }
      desde = texto.indexOf(".reduce(", desde + 1);
    }
  }

  assert.deepEqual(
    fallos,
    [],
    `la interfaz no puede calcular nada:\n${fallos.join("\n")}`,
  );
});

// --- La parte 2: los tipos del contrato. ---

/**
 * Los campos que declara una interfaz de `tipos.ts`.
 *
 * Los nombres van sin el `?` de los opcionales: lo que importa es el nombre
 * del campo, no si es obligatorio.
 */
function camposDeclarados(interfaz: string): string[] {
  const texto = readFileSync(TIPOS, "utf8");
  const marca = `export interface ${interfaz} {`;
  const desde = texto.indexOf(marca);
  assert.ok(desde !== -1, `tiene que existir la interfaz \`${interfaz}\``);
  const cuerpo = texto.slice(desde + marca.length, texto.indexOf("\n}", desde));

  const campos: string[] = [];
  for (const linea of cuerpo.split("\n")) {
    const limpia = linea.trim();
    if (!limpia.endsWith(";")) continue;
    campos.push(limpia.slice(0, limpia.indexOf(":")).trim().replace(/\?$/, ""));
  }
  return campos.sort();
}

/** Los campos de salida del contrato: snake_case. */
const SALIDAS: Record<string, string[]> = {
  Importe: ["cents", "text"],
  Porcentaje: ["person_id", "percent"],
  Casa: ["house_id", "name", "fixed_split", "variable_split", "shares", "own_only"],
  Miembro: ["person_id", "name", "role", "participates", "is_treasurer", "joined_at"],
  RepartoItem: ["person_id", "weight"],
  Responsable: ["person_id", "name", "status"],
  Gasto: [
    "expense_id",
    "name",
    "category",
    "amount",
    "frequency",
    "start_period",
    "active",
    "split",
    "allocations",
    "responsible_mode",
    "responsibles",
    "estimate_min",
    "estimate_max",
  ],
  ParteCargo: ["person_id", "weight", "amount"],
  Cargo: [
    "charge_id",
    "expense_id",
    "period",
    "name",
    "category",
    "amount",
    "status",
    "shares",
  ],
  RepartoDelMes: ["period", "total", "personas"],
  LineaPersona: ["person_id", "name", "total", "conceptos"],
  LineaConcepto: ["expense_id", "name", "amount"],
  AccionDisponible: ["accion", "habilitada", "motivo"],
  DetalleDeCampo: ["campo", "mensaje"],
  ErrorDeDominio: ["code", "message", "campos"],
};

/** Los campos de entrada del contrato: camelCase en lo anidado. */
const ENTRADAS: Record<string, string[]> = {
  PorcentajeDeEntrada: ["personId", "percent"],
  RepartoDeEntrada: ["personId", "weight"],
  ResponsableDeEntrada: ["personId", "name"],
  NuevoGasto: [
    "expenseId",
    "category",
    "name",
    "importe",
    "frequency",
    "startPeriod",
    "allocations",
    "responsibles",
    "estimateMin",
    "estimateMax",
    "split",
  ],
};

test("los tipos de salida declaran los campos del contrato", () => {
  for (const [interfaz, campos] of Object.entries(SALIDAS)) {
    assert.deepEqual(
      camposDeclarados(interfaz),
      [...campos].sort(),
      `los campos de \`${interfaz}\``,
    );
  }
});

test("los tipos de entrada declaran los campos del contrato, en camelCase", () => {
  for (const [interfaz, campos] of Object.entries(ENTRADAS)) {
    assert.deepEqual(
      camposDeclarados(interfaz),
      [...campos].sort(),
      `los campos de \`${interfaz}\``,
    );
  }
});

// --- La parte 3: el contrato del cable. ---

/**
 * El gancho de resolución de módulos.
 *
 * El cliente importa `./llamar` **sin extensión** (como lo pide Vite) y Node
 * necesita la extensión para encontrar el fichero. El gancho la pone.
 */
register(
  "data:text/javascript," +
    encodeURIComponent(`
export async function resolve(especificador, contexto, siguiente) {
  if (especificador.startsWith(".") && !/\\.[cm]?[jt]sx?$/.test(especificador)) {
    try {
      return await siguiente(especificador + ".ts", contexto);
    } catch {}
  }
  return siguiente(especificador, contexto);
}
`),
);

/** Una llamada que el cliente hizo al backend. */
interface Llamada {
  comando: string;
  args?: Record<string, unknown>;
}

/** El cliente: los 22 comandos. */
async function comandosDelCliente(): Promise<
  typeof import("../src/cliente/comandos.ts").comandos
> {
  const modulo = await import("../src/cliente/comandos.ts");
  return modulo.comandos;
}

/**
 * Pone un `invoke` de mentira en `window.__TAURI__` y devuelve lo que se le
 * pidió.
 */
function invokeDeMentira(respuesta: unknown = null): { llamadas: Llamada[] } {
  const llamadas: Llamada[] = [];
  (globalThis as { window?: unknown }).window = {
    __TAURI__: {
      core: {
        invoke: async (comando: string, args?: Record<string, unknown>) => {
          llamadas.push({ comando, args });
          return respuesta;
        },
      },
    },
  };
  return { llamadas };
}

test("los comandos llaman al backend con su nombre literal", async () => {
  const { llamadas } = invokeDeMentira({});
  const comandos = await comandosDelCliente();

  await comandos.crear_casa("Casa");
  await comandos.listar_casas();
  await comandos.obtener_casa("casa-1");
  await comandos.listar_cargos("casa-1", "2026-01");
  await comandos.reparto_del_mes("casa-1", "2026-01");

  assert.deepEqual(
    llamadas.map((llamada) => llamada.comando),
    [
      "crear_casa",
      "listar_casas",
      "obtener_casa",
      "listar_cargos",
      "reparto_del_mes",
    ],
  );
});

test("las entradas anidadas van en camelCase y las de primer nivel en snake_case", async () => {
  const { llamadas } = invokeDeMentira({});
  const comandos = await comandosDelCliente();

  await comandos.crear_gasto("casa-1", {
    expenseId: "gasto-1",
    category: "casa",
    name: "Luz",
    importe: "12,34",
    frequency: "monthly",
    startPeriod: "2026-01",
    allocations: [{ personId: "p1", weight: 2 }],
    responsibles: [{ personId: "p1" }],
    estimateMin: "10,00",
    estimateMax: "20,00",
    split: "equal",
  });

  assert.deepEqual(llamadas[0].args, {
    house_id: "casa-1",
    gasto: {
      expenseId: "gasto-1",
      category: "casa",
      name: "Luz",
      importe: "12,34",
      frequency: "monthly",
      startPeriod: "2026-01",
      allocations: [{ personId: "p1", weight: 2 }],
      responsibles: [{ personId: "p1" }],
      estimateMin: "10,00",
      estimateMax: "20,00",
      split: "equal",
    },
  });
});

test("los porcentajes y los pesos van en camelCase, con los argumentos en snake_case", async () => {
  const { llamadas } = invokeDeMentira({});
  const comandos = await comandosDelCliente();

  await comandos.cambiar_porcentajes_casa("casa-1", [{ personId: "p1", percent: 50 }]);
  await comandos.cambiar_reparto_gasto("casa-1", "gasto-1", [{ personId: "p1", weight: 1 }]);
  await comandos.actualizar_miembro("casa-1", "p1", "Ana");

  assert.deepEqual(llamadas[0].args, {
    house_id: "casa-1",
    shares: [{ personId: "p1", percent: 50 }],
  });
  assert.deepEqual(llamadas[1].args, {
    house_id: "casa-1",
    expense_id: "gasto-1",
    allocations: [{ personId: "p1", weight: 1 }],
  });
  assert.deepEqual(llamadas[2].args, {
    house_id: "casa-1",
    person_id: "p1",
    name: "Ana",
  });
});

test("el error del backend llega tal cual: con su code, su message y sus campos", async () => {
  const error = {
    code: "validation",
    message: "Datos no válidos",
    campos: [{ campo: "importe", mensaje: "Ese importe no vale" }],
  };
  (globalThis as { window?: unknown }).window = {
    __TAURI__: {
      core: {
        invoke: async () => {
          throw error;
        },
      },
    },
  };
  const comandos = await comandosDelCliente();

  await assert.rejects(
    () => comandos.obtener_casa("casa-1"),
    (recibido: unknown) => {
      assert.deepStrictEqual(recibido, error);
      return true;
    },
  );
});

test("sin Tauri la llamada falla con un error claro y no devuelve datos inventados", async () => {
  // El navegador sin la app de Tauri: hay `window`, pero no hay `__TAURI__`.
  (globalThis as { window?: unknown }).window = {};
  const comandos = await comandosDelCliente();

  await assert.rejects(
    () => comandos.listar_casas(),
    (recibido: unknown) => {
      assert.ok(recibido instanceof Error, "tiene que ser un `Error`");
      assert.match((recibido as Error).message, /Tauri/);
      return true;
    },
  );
});

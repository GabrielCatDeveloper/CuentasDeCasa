// Los posibles duplicados: los cambios que **suman** (un gasto, una aportación,
// un pago o una compra) que se parecen entre sí.
//
// Dos cambios se parecen cuando:
// - son del **mismo tipo**;
// - tienen la **misma cantidad**;
// - tienen el **mismo concepto o nota** (normalizado: minúsculas, sin tildes y
//   sin espacios de sobra);
// - afectan a las **mismas personas**;
// - se hicieron con **menos de 24 h** de diferencia (según su `at`).
//
// Con esa regla se avisan **antes** de guardar (`similar`) y se marcan los que
// ya están contando a la vez (`possibleDuplicates`).
//
// **Nunca se borra nada solo**: dos cafés iguales el mismo día pueden ser
// reales. Para quitar uno se usa la operación de borrar que ya existe.
import { type Event } from "./events.ts";

/** El tipo de cambio que puede estar repetido. */
export type SimilarKind = "expense" | "contribution" | "payment" | "purchase";

/** Las 24 h de margen para que dos cambios se consideren parecidos. */
export const HORAS_PAREJAS = 24;

/** Las 24 h, en milisegundos. */
const MARGEN = HORAS_PAREJAS * 60 * 60 * 1000;

/**
 * Un cambio a punto de guardarse (el borrador): lo que la interfaz pregunta
 * antes de añadirlo.
 */
export interface SimilarDraft {
  /** El tipo de cambio. */
  kind: SimilarKind;
  /** La cantidad, en céntimos. */
  amountCents: number;
  /** El concepto o la nota. */
  text: string;
  /** Las personas afectadas (sus `personId`). */
  personIds: string[];
  /** Cuándo se haría (su `at`); si no, el de ahora. */
  at?: number;
}

/**
 * La forma de un cambio: lo que se compara para saber si dos se parecen.
 *
 * El texto va **normalizado** (así "Café" y "café " son el mismo) y las
 * personas van **ordenadas** (así el orden en que se listaron no importa).
 */
export interface Forma {
  /** El tipo de cambio. */
  tipo: SimilarKind;
  /** La cantidad, en céntimos. */
  cantidad: number;
  /** El concepto o la nota, normalizado. */
  texto: string;
  /** Las personas afectadas, ordenadas. */
  personas: string[];
  /** Cuándo se hizo (su `at`). */
  at: number;
}

/** Un cambio con su forma: lo que se agrupa. */
export interface Cambio {
  /** El id del evento del cambio. */
  id: string;
  /** La forma del cambio (con el texto normalizado). */
  forma: Forma;
  /** El concepto o la nota **como se escribió** (para enseñarlo). */
  texto: string;
}

/** Un grupo de cambios parecidos: un posible duplicado. */
export interface PossibleDuplicate {
  /** Los ids de los eventos del grupo (en el orden del libro). */
  eventIds: string[];
  /** El tipo de cambio. */
  kind: SimilarKind;
  /** La cantidad, en céntimos. */
  amountCents: number;
  /** El concepto o la nota (como se escribió). */
  text: string;
  /** Cuándo se hizo el primero (en ISO). */
  at: string;
}

/**
 * Normaliza un texto para compararlo: minúsculas, sin tildes y sin espacios de
 * sobra.
 */
export function normaliza(texto: string): string {
  return texto
    .normalize("NFD")
    // Las tildes se quedan en marcas combinantes: se quitan.
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** La forma de un borrador (con el `at` de ahora si no trae). */
export function formaDeBorrador(borrador: SimilarDraft, now: number): Forma {
  return {
    tipo: borrador.kind,
    cantidad: borrador.amountCents,
    texto: normaliza(borrador.text),
    personas: [...borrador.personIds].sort(),
    at: borrador.at ?? now,
  };
}

/**
 * La forma de un evento que suma, o `null` si no es de los que suman.
 *
 * La compra la representa su `charge_created` (el cargo suelto), no su pago:
 * así una compra no se compara consigo misma.
 */
export function formaDeEvento(evento: Event): Forma | null {
  switch (evento.kind) {
    case "expense_created": {
      const cantidad = numeroDe(evento.data, "amountCents");
      const texto = textoDe(evento.data, "name");
      if (cantidad === null || texto === null) return null;
      return {
        tipo: "expense",
        cantidad,
        texto: normaliza(texto),
        personas: personasDe(evento.data),
        at: evento.at,
      };
    }
    case "contribution_created": {
      const cantidad = numeroDe(evento.data, "amountCents");
      if (cantidad === null) return null;
      return {
        tipo: "contribution",
        cantidad,
        texto: normaliza(textoDe(evento.data, "note") ?? ""),
        personas: [textoDe(evento.data, "userId") ?? evento.author].sort(),
        at: evento.at,
      };
    }
    case "payment_created": {
      // El pago de una compra no cuenta: la compra la representa su cargo.
      if (evento.data.isPurchase === true) return null;
      const pagadores = listaDe(evento.data, "payers");
      if (pagadores === null) return null;
      let cantidad = 0;
      const personas: string[] = [];
      for (const pagador of pagadores) {
        const importe = numeroDe(pagador, "amountCents");
        if (importe === null) return null;
        cantidad += importe;
        const persona = textoDe(pagador, "userId");
        personas.push(persona ?? "");
      }
      return {
        tipo: "payment",
        cantidad,
        texto: normaliza(textoDe(evento.data, "note") ?? ""),
        personas: personas.sort(),
        at: evento.at,
      };
    }
    default:
      return null;
  }
}

/** Si dos cambios se parecen (mismo tipo, cantidad, texto y personas, y cerca en el tiempo). */
export function sonParecidos(a: Forma, b: Forma): boolean {
  if (a.tipo !== b.tipo) return false;
  if (a.cantidad !== b.cantidad) return false;
  if (a.texto !== b.texto) return false;
  if (a.personas.length !== b.personas.length) return false;
  for (let i = 0; i < a.personas.length; i++) {
    if (a.personas[i] !== b.personas[i]) return false;
  }
  return Math.abs(a.at - b.at) < MARGEN;
}

/**
 * Los grupos de cambios parecidos: los que tienen **dos o más** miembros.
 *
 * Los grupos se forman por lo que se parecen (los que se parecen están en el
 * mismo grupo, aunque no se parezcan entre sí: dos cambios con una hora de
 * diferencia y el tercero con dos).
 */
export function gruposParecidos(cambios: Cambio[]): Cambio[][] {
  /** El grupo al que pertenece cada cambio (por su posición). */
  const padre = cambios.map((_, indice) => indice);
  /** El grupo (la raíz) de un cambio. */
  const busca = (indice: number): number => {
    let raiz = indice;
    while (padre[raiz] !== raiz) raiz = padre[raiz];
    // Se aplana: la búsqueda de los siguientes sale más corta.
    let actual = indice;
    while (padre[actual] !== raiz) {
      const siguiente = padre[actual];
      padre[actual] = raiz;
      actual = siguiente;
    }
    return raiz;
  };
  for (let i = 0; i < cambios.length; i++) {
    for (let j = i + 1; j < cambios.length; j++) {
      if (!sonParecidos(cambios[i].forma, cambios[j].forma)) continue;
      const raiz = busca(i);
      const otra = busca(j);
      if (raiz === otra) continue;
      padre[otra] = raiz;
    }
  }
  const porGrupo = new Map<number, Cambio[]>();
  for (let i = 0; i < cambios.length; i++) {
    const raiz = busca(i);
    const lista = porGrupo.get(raiz) ?? [];
    lista.push(cambios[i]);
    porGrupo.set(raiz, lista);
  }
  return [...porGrupo.values()].filter((grupo) => grupo.length > 1);
}

/**
 * Las personas afectadas de los datos de un evento (su reparto).
 *
 * De un gasto es su **reparto** (el que va con los pesos): los responsables
 * son los que la han aceptado, no los que la pagan.
 */
function personasDe(datos: Record<string, unknown>): string[] {
  const lista = listaDe(datos, "allocations");
  if (lista === null) return [];
  const personas: string[] = [];
  for (const entrada of lista) {
    const persona = textoDe(entrada, "personId");
    if (persona === null) continue;
    personas.push(persona);
  }
  return personas.sort();
}

/** Un texto de los datos de un evento, o `null` si no es una cadena. */
function textoDe(datos: unknown, campo: string): string | null {
  if (typeof datos !== "object" || datos === null) return null;
  const valor: unknown = Reflect.get(datos, campo);
  return typeof valor === "string" ? valor : null;
}

/** Un número de los datos de un evento, o `null` si no es un número. */
function numeroDe(datos: unknown, campo: string): number | null {
  if (typeof datos !== "object" || datos === null) return null;
  const valor: unknown = Reflect.get(datos, campo);
  return typeof valor === "number" && Number.isFinite(valor) ? valor : null;
}

/** La lista de los datos de un evento, o `null` si no es una lista. */
function listaDe(datos: unknown, campo: string): unknown[] | null {
  if (typeof datos !== "object" || datos === null) return null;
  const valor: unknown = Reflect.get(datos, campo);
  return Array.isArray(valor) ? valor : null;
}

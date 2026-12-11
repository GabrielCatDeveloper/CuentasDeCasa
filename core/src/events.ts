import { formatCents } from "./money.ts";
import { formatPeriodLong } from "./period.ts";
import type { HouseEvent, HouseEventKind } from "./types.ts";

/**
 * El texto de cada suceso del historial: una plantilla por `kind`. Las llaves
 * se rellenan con los datos del suceso; si falta alguno de los que el texto
 * necesita, el texto entero sale vacío (la interfaz no enseña esa fila).
 */
const TEXTOS: Record<HouseEventKind, string> = {
  house_created: "{actor} creó la casa",
  house_updated: "{actor} cambió los datos de la casa",
  member_added: "{actor} añadió a {persona}",
  member_updated: "{actor} cambió el rol o los datos de {persona}",
  member_removed: "{persona} salió de la casa",
  demotion_scheduled: "{persona} dejará de ser admin en 24 h",
  demotion_cancelled: "{persona} sigue siendo admin",
  expense_created: "{actor} añadió el gasto «{gasto}»",
  expense_updated: "{actor} cambió el gasto «{gasto}»",
  expense_deleted: "{actor} borró el gasto «{gasto}»",
  allocations_updated: "{actor} cambió el reparto de «{gasto}»",
  charges_generated: "Se generaron los cargos de {mes}",
  charge_created: "{actor} añadió el cargo «{cargo}»",
  charge_updated: "{actor} cambió el cargo «{cargo}»",
  charge_deleted: "{actor} borró el cargo «{cargo}»",
  contribution_created: "{persona} puso {importe} en el bote",
  contribution_confirmed: "{actor} confirmó {importe} de {persona}",
  contribution_rejected: "{actor} rechazó {importe} de {persona}",
  contribution_deleted: "{persona} quitó su aportación de {importe}",
  payment_created: "{actor} registró el pago de «{gasto}» ({importe})",
  payment_confirmed: "{actor} confirmó el pago de «{gasto}»",
  payment_rejected: "{actor} rechazó el pago de «{gasto}»",
  payment_deleted: "{actor} borró el pago de «{gasto}»",
  purchase_created: "{actor} compró «{cargo}» ({importe})",
  charge_skipped: "{actor} saltó «{cargo}» en {mes}",
  charge_unskipped: "{actor} volvió a poner «{cargo}» en {mes}",
  charge_postponed: "{actor} aplazó «{cargo}» de {mes}",
  charge_unpostponed: "{actor} quitó el aplazamiento de «{cargo}» de {mes}",
  refund_created: "{actor} devolvió {importe} a {persona}",
  responsibility_accepted: "{persona} aceptó ser responsable de «{gasto}»",
  responsibility_rejected: "{persona} no aceptó ser responsable de «{gasto}»",
  reserve_created: "{actor} creó la reserva «{reserva}»",
  reserve_deposit: "{actor} puso {importe} en la reserva «{reserva}»",
  reserve_emergency: "{actor} sacó {importe} de la reserva «{reserva}» por una urgencia",
  name_correction_requested: "{actor} pidió cambiar «{viejo}» por «{nuevo}»",
  name_correction_approved: "{actor} aprobó cambiar «{viejo}» por «{nuevo}»",
  name_correction_rejected: "{actor} rechazó cambiar «{viejo}» por «{nuevo}»",
  // Los `kind` **locales** (los de la maquinaria, que no están en el
  // servidor): los que no tienen texto salen vacíos (la épica no los da).
  member_joined: "{persona} entró con un código",
  person_rekeyed: "{actor} recuperó la cuenta de {persona}",
  key_rotated: "",
  member_role_changed: "",
  member_treasurer_changed: "",
  member_participation_changed: "",
  house_split_changed: "",
  house_renamed: "",
  invite_revoked: "",
  responsibility_changed: "",
  // Los `kind` de L5 (el plan de pagos, los ingresos y los porcentajes de la
  // casa). Los porcentajes no tienen texto: la épica no les da ninguno.
  payment_plan_created: "{actor} puso un plan de pagos a {persona}",
  payment_plan_cancelled: "{actor} quitó el plan de pagos de {persona}",
  income_updated: "{persona} actualizó sus ingresos",
  house_shares_changed: "",
  // El nombre que cada persona firma en cada casa: el suceso **no** sale en el
  // historial (todavía no hay texto para él; lo decide el principal).
  member_profile: "",
};

/** Sin actor (lo hizo el servidor, o la persona ya no existe). */
const SIN_ACTOR = "Alguien";

/**
 * El texto corto en castellano de un suceso del historial: lo que se ve en la
 * fila del historial.
 *
 * Un texto por `kind` (la tabla de la épica más los del principal en
 * `tasks/N9-notas.md`). Si falta un dato que el texto necesita, sale la
 * cadena vacía.
 */
export function describeEvent(event: HouseEvent): string {
  const data = event.data;

  // Quien entra con una invitación no tiene a nadie que le añadiera: lo dice
  // el propio suceso, no el admin que creó el código.
  if (event.kind === "member_added" && data.via === "invite") {
    const persona = data.name;
    return persona === undefined ? "" : `${persona} entró con una invitación`;
  }

  // La baja de admin programada la aplica el servidor (sin actor): el texto
  // dice lo que pasó, no quién lo hizo.
  if (
    event.kind === "member_updated" && event.actor === null &&
    (data.role === "member" || data.role === "editor")
  ) {
    const persona = data.name;
    return persona === undefined ? "" : `${persona} ya no es admin`;
  }

  const plantilla = plantillaDe(event.kind);
  if (plantilla === null) return "";

  let texto = "";
  // La plantilla se parte por las llaves: cada una se rellena con su dato.
  for (const trozo of plantilla.split(/(\{[a-z]+\})/g)) {
    if (!trozo.startsWith("{")) {
      texto += trozo;
      continue;
    }
    const valor = valorDe(trozo.slice(1, -1), event);
    // Un dato que falta deja el texto entero vacío: nunca sale una llave sin
    // rellenar.
    if (valor === null) return "";
    texto += valor;
  }
  return texto;
}

/**
 * La plantilla de un `kind`: null si el servidor mandó un `kind` que el núcleo
 * no conoce (un servidor más nuevo), que no tiene texto.
 */
function plantillaDe(kind: HouseEventKind): string | null {
  const plantilla: string | undefined = TEXTOS[kind];
  return plantilla === undefined ? null : plantilla;
}

/**
 * El valor de una llave del texto: null si el dato que necesita no está en el
 * suceso (entonces el texto entero sale vacío).
 */
function valorDe(llave: string, event: HouseEvent): string | null {
  const data = event.data;
  switch (llave) {
    case "actor":
      return event.actor?.name ?? SIN_ACTOR;
    case "persona":
      return data.name ?? null;
    case "gasto":
      // En las responsabilidades, el gasto del que se habla es el `expenseName`.
      if (
        event.kind === "responsibility_accepted" ||
        event.kind === "responsibility_rejected"
      ) {
        return data.expenseName ?? null;
      }
      return data.name ?? null;
    case "cargo":
    case "reserva":
      return data.name ?? null;
    case "importe":
      // Sin importe no se llama a `formatCents`: no hay nada que formatear.
      if (data.amountCents === undefined) return null;
      return formatCents(data.amountCents);
    case "mes":
      // Sin periodo no se llama a `formatPeriodLong`.
      if (data.period === undefined) return null;
      return formatPeriodLong(data.period);
    case "viejo":
      return data.oldName ?? null;
    case "nuevo":
      return data.newName ?? null;
    default:
      return null;
  }
}

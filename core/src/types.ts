// Las formas de las respuestas de la API, copiadas campo por campo de las
// funciones del servidor (`meOut` y las de `recovery/routes.ts`): el núcleo no
// inventa formas, las traduce tal cual.

// La cuenta propia tal y como sale del servidor (`meOut` en `auth/routes.ts`).
export interface Me {
  id: string;
  username: string;
  name: string;
  age: number;
  works: boolean;
  /** Los ingresos mensuales en céntimos; null si no trabaja. */
  monthlyIncomeCents: number | null;
  createdAt: string;
  trustedContact: TrustedContact | null;
  /** Si hay un archivo de recuperación vigente (nunca el código ni su hash). */
  hasRecoveryKit: boolean;
  /** Cuándo se descargó ese archivo, o null si no hay ninguno. */
  recoveryKitCreatedAt: string | null;
}

// El contacto de confianza tal y como se ve (`trustedContactOut`): sin ingresos.
export interface TrustedContact {
  id: string;
  username: string;
  name: string;
}

// Una persona de la casa (`personSummarySchema` en `recovery/routes.ts`).
export interface Housemate {
  id: string;
  username: string;
  name: string;
}

// El enlace de restablecimiento que se le da al contacto de confianza
// (`passwordResetLinkSchema`): la URL puede no estar configurada en el servidor.
export interface ResetLink {
  url: string | null;
  token: string;
  expiresAt: string;
}

// Si el enlace de restablecimiento vale (`passwordResetStatusSchema`): cuando
// vale, el servidor dice de qué cuenta es y hasta cuándo.
export type ResetCheck =
  | { valid: true; username: string; expiresAt: string }
  | { valid: false };

// El rol de alguien en una casa (`roleSchema` del servidor).
export type Role = "admin" | "editor" | "member";

// Cómo se reparte una casa: a partes iguales o por ingresos (`updateSchema`
// de las casas y `houseOutSchema`).
export type SplitMode = "equal" | "income";

// Una casa tal y como sale del servidor (`houseOut` en `houses/routes.ts`):
// lo de la casa y lo que de ella ve quien pregunta.
export interface House {
  id: string;
  name: string;
  fixedSplit: SplitMode;
  variableSplit: SplitMode;
  createdAt: string;
  /** Cuántas personas hay en la casa. */
  memberCount: number;
  /** El rol de quien pregunta en esta casa. */
  myRole: Role;
  /** Si quien pregunta es el tesorero de la casa. */
  isTreasurer: boolean;
}

// La baja de admin que está programada, si la hay (`pendingDemotion` del
// servidor): a qué rol baja y desde cuándo.
export interface PendingDemotion {
  to: "editor" | "member" | "removed";
  effectiveAt: string;
}

// Un miembro de una casa tal y como lo ve quien pregunta (`memberOut` en
// `houses/members.ts`).
export interface Member {
  userId: string;
  name: string;
  username: string;
  role: Role;
  isTreasurer: boolean;
  /** Si participa en el reparto de la casa. */
  participates: boolean;
  joinedAt: string;
  /** La baja de admin programada, si la hay. */
  pendingDemotion: PendingDemotion | null;
  /** Quién pidió esa baja: si la pidió la propia persona, solo ella la cancela. */
  demotionRequestedBy: { userId: string; username: string; name: string } | null;
  /** Qué quiere hacer con lo que le sobra: compensarlo o que se lo devuelvan. */
  surplus: "carry" | "refund";
  /** Si trabaja: solo lo ven los admins de la casa y la propia persona. */
  works?: boolean;
  /** Sus ingresos mensuales en céntimos; solo los ven los admins y ella misma. */
  monthlyIncomeCents?: number | null;
}

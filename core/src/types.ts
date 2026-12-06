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

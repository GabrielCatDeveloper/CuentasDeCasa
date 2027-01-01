// Los iconos del prototipo, en SVG de 24 × 24 con el color del texto
// (`currentColor`). Son decorativos: el nombre accesible lo da su botón o su
// texto, así que van con `aria-hidden`.
import type { ReactNode } from "react";

function Svg({ tam = 24, children }: { tam?: number; children: ReactNode }) {
  return (
    <svg
      width={tam}
      height={tam}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  );
}

/** El chevron del botón «Volver». */
export const IconoVolver = () => <Svg><path d="M14 6l-6 6 6 6" /></Svg>;
/** El chevron de las filas: dice que la fila lleva a otro sitio. */
export const IconoChevron = () => <Svg><path d="M10 6l6 6-6 6" /></Svg>;
/** La pestaña «Inicio». */
export const IconoInicio = () => (
  <Svg>
    <rect x="3" y="4" width="18" height="13" rx="2" />
    <rect x="9" y="17" width="6" height="4" rx="1" fill="currentColor" stroke="none" />
  </Svg>
);
/** La pestaña «Gastos». */
export const IconoGastos = () => <Svg><path d="M6 19v-6M12 19V7M18 19v-9" /></Svg>;
/** La pestaña «Pagos». */
export const IconoPagos = () => (
  <Svg>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5" />
  </Svg>
);
/** La pestaña «Cuenta». */
export const IconoCuenta = () => (
  <Svg>
    <circle cx="12" cy="12" r="9" />
    <circle cx="12" cy="16.5" r="3" fill="currentColor" stroke="none" />
  </Svg>
);
/** El icono del aviso de error. */
export const IconoError = () => (
  <Svg>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v6M12 16.5v.5" />
  </Svg>
);

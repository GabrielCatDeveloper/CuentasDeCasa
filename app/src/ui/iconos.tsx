// Los iconos del prototipo, en SVG de 24 × 24 con el color del texto
// (`currentColor`). Son decorativos: el nombre accesible lo da su botón o su
// texto, así que van con `aria-hidden`.
import type { ReactNode } from "react";

function Svg({ tam = 24, className, children }: { tam?: number; className?: string; children: ReactNode }) {
  return (
    <svg
      width={tam}
      height={tam}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      {children}
    </svg>
  );
}

export const IconoVolver = () => <Svg><path d="M14 6l-6 6 6 6" /></Svg>;
export const IconoChevron = () => <Svg><path d="M10 6l6 6-6 6" /></Svg>;
export const IconoAbajo = () => <Svg><path d="M6 10l6 6 6-6" /></Svg>;
export const IconoMas = () => <Svg><path d="M12 5v14M5 12h14" /></Svg>;
export const IconoLapiz = () => (
  <Svg>
    <path d="M16.5 4.5l3 3L9 18l-4 1 1-4z" />
  </Svg>
);
export const IconoCasa = () => <Svg><path d="M4 11l8-7 8 7v9H4z" /></Svg>;
export const IconoGastos = () => <Svg><path d="M6 19v-6M12 19V7M18 19v-9" /></Svg>;
export const IconoReloj = () => (
  <Svg>
    <circle cx="12" cy="12" r="8" />
    <path d="M12 8v4l3 2" />
  </Svg>
);
export const IconoCuenta = () => (
  <Svg>
    <circle cx="12" cy="12" r="8" />
    <circle cx="12" cy="12" r="2.5" />
  </Svg>
);
export const IconoCheck = ({ tam = 16 }: { tam?: number }) => (
  <Svg tam={tam}><path d="M5 12l5 5 9-10" /></Svg>
);
/**
 * El arco que gira: el icono del botón mientras se guarda (el del prototipo).
 *
 * Es un círculo con un trozo de trazo: al girar parece una rueda.
 */
export const IconoCargando = ({ tam = 24 }: { tam?: number }) => (
  <Svg tam={tam} className="icono--cargando">
    <circle cx="12" cy="12" r="9" strokeDasharray="14 43" />
  </Svg>
);
/** El reloj: el icono del estado «Pendiente». */
export const IconoPendiente = ({ tam = 16 }: { tam?: number }) => (
  <Svg tam={tam}>
    <circle cx="12" cy="12" r="8" />
    <path d="M12 8v4l3 2" />
  </Svg>
);
/** La cruz: el icono del estado «No se paga». */
export const IconoCerrar = ({ tam = 16 }: { tam?: number }) => (
  <Svg tam={tam}><path d="M6 6l12 12M18 6L6 18" /></Svg>
);
/** El medio disco: el icono del estado «Parcial» (la forma, no solo el color). */
export const IconoParcial = ({ tam = 16 }: { tam?: number }) => (
  <Svg tam={tam}>
    <path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor" stroke="none" />
  </Svg>
);
export const IconoError = ({ tam = 16 }: { tam?: number }) => (
  <Svg tam={tam}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v6M12 16.5v.5" />
  </Svg>
);
/** La balanza: el icono del estado vacío de las deudas. */
export const IconoBalanza = ({ tam = 24 }: { tam?: number }) => (
  <Svg tam={tam}>
    <path d="M12 4v16M6 20h12M4 7h16" />
  </Svg>
);
/**
 * Las barras: el icono del estado vacío de los gastos.
 *
 * Es el mismo dibujo que el de la pestaña de los gastos (en el prototipo,
 * los dos son el icono `report`).
 */
export const IconoBarras = ({ tam = 24 }: { tam?: number }) => (
  <Svg tam={tam}><path d="M6 19v-6M12 19V7M18 19v-9" /></Svg>
);
/** El aviso: el icono del estado vacío de un error (la cruz). */
export const IconoAviso = ({ tam = 24 }: { tam?: number }) => (
  <Svg tam={tam}><path d="M6 6l12 12M18 6L6 18" /></Svg>
);

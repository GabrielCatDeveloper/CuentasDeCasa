// Los componentes compartidos del prototipo (design/build/20-componentes.js) y
// las ventanas base (30-ventanas.js). Las pantallas solo usan esto.
import {
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  useEffect,
  useId,
  useRef,
} from "react";
import { type Clave, useT } from "../i18n/index.tsx";
import { Enlace, useRuta, volver } from "../rutas.tsx";
import {
  IconoCasa,
  IconoChevron,
  IconoCuenta,
  IconoError,
  IconoGastos,
  IconoReloj,
  IconoVolver,
} from "./iconos.tsx";

/* ---------- Botón ---------- */

type TipoBoton = "primario" | "secundario" | "peligro" | "fantasma";

export function Boton(
  { tipo = "primario", ancho = false, className = "", ...resto }:
    & { tipo?: TipoBoton; ancho?: boolean }
    & ButtonHTMLAttributes<HTMLButtonElement>,
) {
  const clases = ["boton", `boton--${tipo}`, ancho ? "boton--ancho" : "", className].join(" ");
  return <button type="button" className={clases.trim()} {...resto} />;
}

export function BotonEnlace(
  { a, tipo = "primario", ancho = false, children }:
    { a: string; tipo?: TipoBoton; ancho?: boolean; children: ReactNode },
) {
  return (
    <Enlace a={a} className={`boton boton--${tipo}${ancho ? " boton--ancho" : ""}`}>
      {children}
    </Enlace>
  );
}

/** El botón flotante: el «+» de la esquina. `etiqueta` es su nombre accesible. */
export function BotonFlotante({ a, etiqueta, children }: { a: string; etiqueta: string; children: ReactNode }) {
  return (
    <Enlace a={a} className="boton-flotante" aria-label={etiqueta}>
      {children}
    </Enlace>
  );
}

/* ---------- Campo ---------- */

export function Campo(
  { etiqueta, ayuda, error, ...resto }:
    & { etiqueta: string; ayuda?: string; error?: string | null }
    & InputHTMLAttributes<HTMLInputElement>,
) {
  const id = useId();
  const { t } = useT();
  const idAyuda = `${id}-ayuda`;
  return (
    <div className={`campo${error ? " campo--error" : ""}`}>
      <label htmlFor={id} className="t-etiqueta">{etiqueta}</label>
      <input
        id={id}
        className="campo__entrada t-cuerpo"
        aria-invalid={error ? true : undefined}
        aria-describedby={ayuda || error ? idAyuda : undefined}
        {...resto}
      />
      {error
        ? (
          <span id={idAyuda} className="campo__error t-pequeno" role="alert">
            <IconoError /> <span className="solo-lector">{t("comun.error.prefijo")}</span> {error}
          </span>
        )
        : ayuda && <span id={idAyuda} className="campo__ayuda t-pequeno">{ayuda}</span>}
    </div>
  );
}

/* ---------- Fila de lista ---------- */

export function Fila(
  { titulo, detalle, a, onClick, izquierda, derecha, chevron }: {
    titulo: ReactNode;
    detalle?: ReactNode;
    /** Si la fila lleva a otra pantalla. */
    a?: string;
    onClick?: () => void;
    izquierda?: ReactNode;
    derecha?: ReactNode;
    /** El chevron de «se puede pulsar»; por defecto, si la fila lleva a algún sitio. */
    chevron?: boolean;
  },
) {
  const conChevron = chevron ?? (a !== undefined || onClick !== undefined);
  const dentro = (
    <>
      {izquierda}
      <span className="fila__texto">
        <span className="fila__titulo">{titulo}</span>
        {detalle && <span className="fila__detalle">{detalle}</span>}
      </span>
      {derecha}
      {conChevron && <span className="fila__chevron"><IconoChevron /></span>}
    </>
  );
  if (a !== undefined) return <Enlace a={a} className="fila">{dentro}</Enlace>;
  if (onClick !== undefined) {
    return <button type="button" className="fila" onClick={onClick}>{dentro}</button>;
  }
  return <div className="fila">{dentro}</div>;
}

export function Avatar({ letra }: { letra: string }) {
  return <span className="avatar" aria-hidden="true">{letra}</span>;
}

/* ---------- Distintivos y avisos ---------- */

const CLASE_ROL = { admin: "admin", editor: "editor", member: "miembro", tesorero: "tesorero" } as const;

/** El distintivo de rol: el texto dice el rol, el color lo refuerza. */
export function DistintivoRol({ rol }: { rol: keyof typeof CLASE_ROL }) {
  const { t } = useT();
  return <span className={`distintivo distintivo--${CLASE_ROL[rol]}`}>{t(`rol.${rol}`)}</span>;
}

export function Aviso({ tipo = "error", children }: { tipo?: "error" | "info"; children: ReactNode }) {
  return (
    <div className={`aviso aviso--${tipo}`} role={tipo === "error" ? "alert" : "status"}>
      <IconoError />
      <span>{children}</span>
    </div>
  );
}

/* ---------- Barras ---------- */

/**
 * El título de la pantalla. Al llegar a una pantalla nueva el foco va a él: así
 * quien usa lector de pantalla sabe dónde está, y el tabulador sigue desde
 * arriba (en una app de una sola página, el navegador no lo hace solo).
 */
function Titulo({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
  }, []);
  return <h1 ref={ref} tabIndex={-1} className="t-cuerpo-fuerte">{children}</h1>;
}

/** La barra superior con «volver»: el título de la pantalla y, a la derecha, una acción. */
export function BarraConVolver(
  { titulo, atras, accion }: { titulo: string; atras: string; accion?: ReactNode },
) {
  const { t } = useT();
  return (
    <header className="barra-superior">
      <button
        type="button"
        className="barra-superior__accion"
        aria-label={t("comun.volver")}
        onClick={() => volver(atras)}
      >
        <IconoVolver />
      </button>
      <Titulo>{titulo}</Titulo>
      {accion}
    </header>
  );
}

/** La barra superior de la app: el nombre de la casa (o «Mis casas»). */
export function BarraPrincipal({ titulo, accion }: { titulo: string; accion?: ReactNode }) {
  return (
    <header className="barra-superior">
      <Titulo>{titulo}</Titulo>
      {accion}
    </header>
  );
}

const PESTANAS: { clave: Clave; a: string; Icono: () => ReactNode }[] = [
  { clave: "pestanas.inicio", a: "/", Icono: IconoCasa },
  { clave: "pestanas.gastos", a: "/gastos", Icono: IconoGastos },
  { clave: "pestanas.pagos", a: "/pagos", Icono: IconoReloj },
  { clave: "pestanas.cuenta", a: "/cuenta", Icono: IconoCuenta },
];

function pestanaDe(ruta: string): Clave {
  if (ruta.startsWith("/gastos")) return "pestanas.gastos";
  if (ruta.startsWith("/pagos")) return "pestanas.pagos";
  if (ruta.startsWith("/cuenta")) return "pestanas.cuenta";
  return "pestanas.inicio";
}

export function Pestanas() {
  const { t } = useT();
  const activa = pestanaDe(useRuta());
  return (
    <nav className="pestanas" aria-label={t("pestanas.etiqueta")}>
      {PESTANAS.map(({ clave, a, Icono }) => (
        <Enlace key={clave} a={a} className="pestana" aria-current={clave === activa ? "page" : undefined}>
          <Icono />
          {t(clave)}
        </Enlace>
      ))}
    </nav>
  );
}

/* ---------- Ventanas ---------- */

/** El primer enlace de la página: salta las barras y va directo al contenido. */
function Saltar() {
  const { t } = useT();
  return <a className="saltar" href="#contenido" onClick={(e) => {
    e.preventDefault();
    document.getElementById("contenido")?.focus();
  }}>{t("comun.saltar")}</a>;
}

/** La ventana de la app (y la de detalle): barra arriba, contenido y pestañas. */
export function Ventana(
  { barra, children, flotante, centrado = false }: {
    barra: ReactNode;
    children: ReactNode;
    flotante?: ReactNode;
    centrado?: boolean;
  },
) {
  return (
    <div className={`ventana${flotante ? " ventana--con-flotante" : ""}`}>
      <Saltar />
      {barra}
      <main
        id="contenido"
        tabIndex={-1}
        className={`ventana__contenido${centrado ? " ventana__contenido--centrado" : ""}`}
      >
        {children}
      </main>
      {flotante}
      <Pestanas />
    </div>
  );
}

/** La ventana de formulario: la de detalle, con «Cancelar» y «Guardar» fijos abajo. */
export function VentanaFormulario(
  { titulo, atras, children, onGuardar, guardar, ocupado = false }: {
    titulo: string;
    atras: string;
    children: ReactNode;
    onGuardar: () => void;
    guardar?: string;
    ocupado?: boolean;
  },
) {
  const id = useId();
  const { t } = useT();
  return (
    <div className="ventana ventana--formulario">
      <Saltar />
      <BarraConVolver titulo={titulo} atras={atras} />
      <form
        id={id}
        className="ventana__contenido"
        aria-label={titulo}
        onSubmit={(e) => {
          e.preventDefault();
          if (!ocupado) onGuardar();
        }}
      >
        {children}
      </form>
      <div className="acciones">
        <Boton tipo="secundario" onClick={() => volver(atras)}>{t("comun.cancelar")}</Boton>
        <Boton type="submit" form={id} disabled={ocupado} aria-busy={ocupado}>
          {guardar ?? t("comun.guardar")}
        </Boton>
      </div>
      <Pestanas />
    </div>
  );
}

/** La ventana de acceso: una tarjeta centrada, sin pestañas. */
export function VentanaAcceso({ children }: { children: ReactNode }) {
  return (
    <div className="ventana ventana--acceso">
      <main className="tarjeta-acceso">{children}</main>
    </div>
  );
}

/* ---------- Selector, interruptor y diálogo ---------- */

export function Segmentos<T extends string>(
  { etiqueta, valor, opciones, onCambio }: {
    etiqueta: string;
    valor: T;
    opciones: { valor: T; texto: string }[];
    onCambio: (valor: T) => void;
  },
) {
  const nombre = useId();
  return (
    <fieldset className="segmentos">
      <legend className="t-etiqueta">{etiqueta}</legend>
      <div className="segmentos__opciones">
        {opciones.map((o) => (
          <label key={o.valor} className="segmentos__opcion">
            <input
              type="radio"
              name={nombre}
              value={o.valor}
              checked={o.valor === valor}
              onChange={() => onCambio(o.valor)}
            />
            <span>{o.texto}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Interruptor(
  { etiqueta, valor, onCambio, disabled }: {
    etiqueta: string;
    valor: boolean;
    onCambio: (valor: boolean) => void;
    disabled?: boolean;
  },
) {
  const id = useId();
  return (
    <div className="interruptor-fila">
      <label htmlFor={id} className="t-cuerpo">{etiqueta}</label>
      <span className="interruptor">
        <input
          id={id}
          type="checkbox"
          role="switch"
          checked={valor}
          disabled={disabled}
          onChange={(e) => onCambio(e.target.checked)}
        />
        <span aria-hidden="true" />
      </span>
    </div>
  );
}

/** Un diálogo de confirmar: `abierto` lo enseña como modal. */
export function Dialogo(
  { abierto, titulo, children, confirmar, peligro = false, onConfirmar, onCancelar }: {
    abierto: boolean;
    titulo: string;
    children: ReactNode;
    confirmar: string;
    peligro?: boolean;
    onConfirmar: () => void;
    onCancelar: () => void;
  },
) {
  const id = useId();
  const { t } = useT();
  return (
    <dialog
      className="dialogo"
      aria-labelledby={id}
      ref={(d) => {
        if (!d) return;
        if (abierto && !d.open) d.showModal();
        if (!abierto && d.open) d.close();
      }}
      onCancel={(e) => {
        e.preventDefault();
        onCancelar();
      }}
    >
      <h2 id={id} className="t-titulo-seccion">{titulo}</h2>
      {children}
      <div className="dialogo__botones">
        <Boton tipo="secundario" onClick={onCancelar}>{t("comun.cancelar")}</Boton>
        <Boton tipo={peligro ? "peligro" : "primario"} onClick={onConfirmar}>{confirmar}</Boton>
      </div>
    </dialog>
  );
}

/** La ventana de leer (los textos legales): barra con volver y el texto, sin pestañas. */
export function VentanaLectura({ barra, children }: { barra: ReactNode; children: ReactNode }) {
  return (
    <div className="ventana ventana--lectura">
      <Saltar />
      {barra}
      <main id="contenido" tabIndex={-1} className="ventana__contenido">{children}</main>
    </div>
  );
}

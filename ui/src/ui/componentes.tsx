// Los componentes compartidos de las pantallas de F1. Todos sacan sus textos
// del catálogo (`t("clave")`): aquí no se escribe ningún texto a mano. La
// única excepción es el mensaje de error, que es el `message` del backend,
// literal.
import { useEffect, useId, useRef, type ReactNode } from "react";
import { useTextos } from "../i18n";
import { IconoChevron } from "./iconos";

export { AvisoError } from "./aviso";

/* ---------- Botón ---------- */

/// Un botón. El área pulsable es de 44 × 44 px, **también** en los de texto.
export function Boton(props: {
  texto: string;
  variante?: "primario" | "texto" | "peligro";
  ocupado?: boolean;
  deshabilitado?: boolean;
  motivo?: string;
  autoFoco?: boolean;
  onClick?: () => void;
  type?: "button" | "submit";
}): JSX.Element {
  const {
    texto,
    variante = "primario",
    ocupado = false,
    deshabilitado = false,
    motivo,
    autoFoco = false,
    onClick,
    type = "button",
  } = props;
  const { t } = useTextos();
  const idMotivo = useId();
  return (
    <>
      <button
        type={type}
        className={`boton boton--${variante}`}
        disabled={ocupado || deshabilitado}
        aria-busy={ocupado || undefined}
        aria-describedby={deshabilitado && motivo ? idMotivo : undefined}
        autoFocus={autoFoco}
        onClick={onClick}
      >
        {ocupado ? t("comun.cargando") : texto}
      </button>
      {deshabilitado && motivo ? (
        <span className="boton__motivo" id={idMotivo}>
          {motivo}
        </span>
      ) : null}
    </>
  );
}

/* ---------- Campo ---------- */

/// Un campo de texto con su etiqueta. El error va **en el campo**, con el
/// `message` del backend literal.
export function Campo(props: {
  etiqueta: string;
  valor: string;
  onChange: (valor: string) => void;
  error?: string;
  tipo?: "text" | "month";
  autoFoco?: boolean;
}): JSX.Element {
  const { etiqueta, valor, onChange, error, tipo = "text", autoFoco = false } = props;
  const id = useId();
  const idError = `${id}-error`;
  return (
    <div className={`campo${error ? " campo--error" : ""}`}>
      <label className="t-etiqueta" htmlFor={id}>
        {etiqueta}
      </label>
      <input
        id={id}
        className="campo__entrada"
        type={tipo}
        value={valor}
        autoFocus={autoFoco}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? idError : undefined}
        onChange={(e) => onChange(e.target.value)}
      />
      {error ? (
        <span className="campo__error" id={idError}>
          {error}
        </span>
      ) : null}
    </div>
  );
}

/* ---------- Esqueleto ---------- */

/// Un esqueleto de carga (la forma real de lo que va a aparecer).
export function Esqueleto(props: { filas?: number }): JSX.Element {
  const filas = props.filas ?? 3;
  return (
    <div className="esqueleto" aria-hidden="true">
      {Array.from({ length: filas }, (_, i) => (
        <div className="esq-fila" key={i}>
          <span className="esq esq--avatar" />
          <span className="esq-fila__texto">
            <span className="esq esq--linea" />
            <span className="esq esq--linea esq--linea-corta" />
          </span>
          <span className="esq esq--importe-fila" />
        </div>
      ))}
    </div>
  );
}

/* ---------- Fila de la casa ---------- */

/// Una fila de la lista de la casa (avatar, dos líneas e importe).
///
/// `avatar` es para las filas que **no** llevan avatar: las casas (en el
/// prototipo su fila es solo el nombre y el chevron).
export function FilaCasa(props: {
  titulo: string;
  detalle?: string;
  importe?: string;
  avatar?: boolean;
  autoFoco?: boolean;
  onClick?: () => void;
}): JSX.Element {
  const { titulo, detalle, importe, avatar = true, autoFoco = false, onClick } = props;
  // Las iniciales del avatar: las dos primeras letras de las dos primeras
  // palabras del título.
  const iniciales = titulo
    .split(" ")
    .filter((p) => p.length > 0)
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase();
  const dentro = (
    <>
      {avatar ? (
        <span className="avatar" aria-hidden="true">
          {iniciales}
        </span>
      ) : null}
      <span className="fila__texto">
        <span className="fila__titulo">{titulo}</span>
        {detalle ? <span className="fila__detalle">{detalle}</span> : null}
      </span>
      {importe ? <span className="fila__importe">{importe}</span> : null}
      {onClick ? (
        <span className="fila__chevron">
          <IconoChevron />
        </span>
      ) : null}
    </>
  );
  if (onClick) {
    return (
      <button type="button" className="fila" autoFocus={autoFoco} onClick={onClick}>
        {dentro}
      </button>
    );
  }
  return <div className="fila">{dentro}</div>;
}

/* ---------- Diálogo ---------- */

/// Un diálogo. Los botones al pie, y una sola acción destructiva.
export function Dialogo(props: {
  titulo: string;
  children: ReactNode;
  alCerrar: () => void;
  botones: ReactNode;
}): JSX.Element {
  const { titulo, children, alCerrar, botones } = props;
  const id = useId();
  const ref = useRef<HTMLDialogElement>(null);

  // El diálogo es modal: se abre en cuanto está en la página.
  useEffect(() => {
    const dialogo = ref.current;
    if (dialogo !== null && !dialogo.open) dialogo.showModal();
  }, []);

  return (
    <dialog
      className="dialogo"
      ref={ref}
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault();
        alCerrar();
      }}
    >
      <h2 className="t-titulo-seccion" id={id}>
        {titulo}
      </h2>
      {/* El contenido va en su propia caja: es lo único que se desplaza
          cuando el texto es mucho, para que los botones sigan a la vista. */}
      <div className="dialogo__contenido">{children}</div>
      <div className="dialogo__botones">{botones}</div>
    </dialog>
  );
}

/* ---------- Control segmentado ---------- */

/// Un control segmentado (para elegir entre pocas opciones).
export function Segmentado(props: {
  opciones: { valor: string; texto: string }[];
  valor: string;
  onChange: (valor: string) => void;
}): JSX.Element {
  const { opciones, valor, onChange } = props;
  const nombre = useId();
  return (
    <div className="control-segmentado" role="radiogroup">
      {opciones.map((o) => (
        <label className="control-segmentado__opcion" key={o.valor}>
          <input
            type="radio"
            name={nombre}
            value={o.valor}
            checked={o.valor === valor}
            onChange={() => onChange(o.valor)}
          />
          <span className="control-segmentado__texto">{o.texto}</span>
        </label>
      ))}
    </div>
  );
}

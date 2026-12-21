// Los componentes compartidos del prototipo (design/opendesign/components.html) y
// las ventanas base (30-ventanas.js). Las pantallas solo usan esto.
import {
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { type Clave, useT } from "../i18n/index.tsx";
import { Enlace, useRuta, volver } from "../rutas.tsx";
import {
  IconoAbajo,
  IconoAviso,
  IconoBalanza,
  IconoBarras,
  IconoCasa,
  IconoCerrar,
  IconoCheck,
  IconoChevron,
  IconoCuenta,
  IconoError,
  IconoGastos,
  IconoParcial,
  IconoPendiente,
  IconoReloj,
  IconoVolver,
} from "./iconos.tsx";

/* ---------- Botón ---------- */

type TipoBoton = "primario" | "secundario" | "peligro" | "peligro-secundario" | "fantasma";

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

/**
 * El botón «Actualizar la app»: recarga la página (hasta UI5).
 *
 * No es un enlace: recarga la página, así que es un botón (y su texto visible
 * es su nombre accesible).
 */
export function BotonActualizar({ tipo = "primario" }: { tipo?: "primario" | "secundario" }) {
  const { t } = useT();
  return (
    <Boton tipo={tipo} onClick={() => window.location.reload()}>
      {t("actualizar.boton")}
    </Boton>
  );
}

/**
 * El botón pequeño: el de «Aceptar» y «Rechazar», que van uno al lado del
 * otro.
 *
 * Es un conjunto aparte y no un tamaño del «Botón» (como en el prototipo):
 * es más estrecho (texto de etiqueta) y no se estira, porque lo que manda
 * es su texto.
 */
export function BotonPequeno(
  { tipo = "primario", className = "", ...resto }:
    & { tipo?: "primario" | "peligro" | "peligro-secundario" }
    & ButtonHTMLAttributes<HTMLButtonElement>,
) {
  const clases = ["boton", "boton--pequeno", `boton--${tipo}`, className].join(" ");
  return <button type="button" className={clases.trim()} {...resto} />;
}

/* ---------- Campo ---------- */

export function Campo(
  { etiqueta, ayuda, error, importe = false, ...resto }:
    & {
      etiqueta: string;
      ayuda?: string;
      error?: string | null;
      /** Si el campo es de un importe: el valor va en el color del texto. */
      importe?: boolean;
    }
    & InputHTMLAttributes<HTMLInputElement>,
) {
  const id = useId();
  const { t } = useT();
  const idAyuda = `${id}-ayuda`;
  return (
    <div className={`campo${error ? " campo--error" : ""}${importe ? " campo--importe" : ""}`}>
      <label htmlFor={id} className="t-etiqueta">{etiqueta}</label>
      {/* El input de un campo de importe lleva las dos clases del importe
        * (`campo__importe` y `campo__entrada--importe`): su valor escrito va
        * en el color del texto. */}
      <input
        id={id}
        className={`campo__entrada t-cuerpo${importe ? " campo__entrada--importe campo__importe" : ""}`}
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
  { titulo, detalle, a, onClick, izquierda, derecha, chevron, deshabilitada = false }: {
    titulo: ReactNode;
    detalle?: ReactNode;
    /** Si la fila lleva a otra pantalla. */
    a?: string;
    onClick?: () => void;
    izquierda?: ReactNode;
    derecha?: ReactNode;
    /** El chevron de «se puede pulsar»; por defecto, si la fila lleva a algún sitio. */
    chevron?: boolean;
    /**
     * Si la fila está desactivada (una casa que hay que actualizar): no deja
     * ir a otro sitio, pero avisa de por qué (así se sabe que hay que
     * actualizar la app, no que la fila esté rota).
     *
     * Solo tiene sentido en una fila con `onClick` (sin `a`): una fila con
     * `a` sigue siendo un enlace.
     */
    deshabilitada?: boolean;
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
    return (
      <button
        type="button"
        className="fila"
        aria-disabled={deshabilitada ? true : undefined}
        onClick={onClick}
      >
        {dentro}
      </button>
    );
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

/**
 * Publica el alto real de una barra fija en una variable de CSS.
 *
 * Las barras de abajo (las pestañas y las acciones del formulario) se
 * mantienen a la vista, así que el contenido tiene que dejarles su sitio.
 * Con la letra del sistema al 200 % (o con las escalas) las barras crecen, y
 * un sitio reservado a medias deja el final del contenido debajo de ellas.
 *
 * El alto se publica aparte del mínimo de la barra (que está en los tokens):
 * si se publicara en la misma variable, la barra no podría volver a bajar
 * (gira el móvil y se queda alta).
 */
function useAltoPublicado(ref: RefObject<HTMLElement | null>, variable: string): void {
  useEffect(() => {
    const el = ref.current;
    if (el === null) return;
    const publicar = () => {
      // Una barra escondida no mide nada: no se publica (ni se pisa el alto
      // de la otra).
      if (el.offsetHeight === 0) return;
      document.documentElement.style.setProperty(variable, `${el.offsetHeight}px`);
    };
    publicar();
    // La barra cambia de alto con la letra del sistema: el observador lo
    // nota y lo vuelve a publicar.
    const observador = new ResizeObserver(publicar);
    observador.observe(el);
    return () => {
      observador.disconnect();
    };
  }, [ref, variable]);
}

export function Pestanas() {
  const { t } = useT();
  const activa = pestanaDe(useRuta());
  const barra = useRef<HTMLElement>(null);
  useAltoPublicado(barra, "--alto-pestanas-medido");
  return (
    <nav className="pestanas" aria-label={t("pestanas.etiqueta")} ref={barra}>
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
  { barra, children, flotante, centrado = false, pantalla }: {
    barra: ReactNode;
    children: ReactNode;
    flotante?: ReactNode;
    centrado?: boolean;
    /** El identificador de la pantalla (para las pruebas de alcance). */
    pantalla?: string;
  },
) {
  return (
    <div
      className={`ventana${flotante ? " ventana--con-flotante" : ""}`}
      data-pantalla={pantalla}
    >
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
  { titulo, atras, children, onGuardar, guardar, ocupado = false, deshabilitado = false, pantalla }: {
    titulo: string;
    atras: string;
    children: ReactNode;
    onGuardar: () => void;
    /** Lo que dice el botón de guardar (el texto, con su icono si hace falta). */
    guardar?: ReactNode;
    /** El botón está ocupado: se está guardando. */
    ocupado?: boolean;
    /** El botón no se puede pulsar todavía (falta algo por rellenar). */
    deshabilitado?: boolean;
    /** El identificador de la pantalla (para las pruebas de alcance). */
    pantalla?: string;
  },
) {
  const id = useId();
  const { t } = useT();
  const acciones = useRef<HTMLDivElement>(null);
  useAltoPublicado(acciones, "--alto-acciones-medido");
  return (
    <div className="ventana ventana--formulario" data-pantalla={pantalla}>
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
      {/* Un formulario es una tarea: se acaba o se cancela. La barra de
        * pestañas es de las pantallas de la casa, así que en un formulario
        * no hay barra de pestañas: con las pestañas encima, los botones
        * quedaban encimados. */}
      <div className="acciones" ref={acciones}>
        <Boton tipo="secundario" onClick={() => volver(atras)}>{t("comun.cancelar")}</Boton>
        <Boton type="submit" form={id} disabled={ocupado || deshabilitado} aria-busy={ocupado}>
          {guardar ?? t("comun.guardar")}
        </Boton>
      </div>
    </div>
  );
}

/** La ventana de acceso: una tarjeta centrada, sin pestañas. */
export function VentanaAcceso({ children, pantalla }: { children: ReactNode; pantalla?: string }) {
  return (
    <div className="ventana ventana--acceso" data-pantalla={pantalla}>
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

/**
 * El control segmentado: una fila de 2 a 4 opciones de igual ancho, con una
 * elegida. Es un grupo de radios: se maneja con las flechas.
 */
export function ControlSegmentado<T extends string>(
  { etiqueta, valor, opciones, onCambio }: {
    /** El nombre accesible del control (la etiqueta que lo describe). */
    etiqueta: string;
    /** El valor de la opción elegida. */
    valor: T;
    /** Las opciones, en orden: 2, 3 o 4. */
    opciones: { valor: T; texto: string }[];
    /** Qué hacer al elegir otra opción. */
    onCambio: (valor: T) => void;
  },
) {
  const nombre = useId();
  const refGrupo = useRef<HTMLDivElement>(null);
  const [focoPendiente, setFocoPendiente] = useState(false);

  /* Al mover con una flecha, el foco va al radio nuevo: si no, el teclado se
   * queda en la opción de antes y las flechas no seguirían donde está. */
  useEffect(() => {
    if (!focoPendiente) return;
    refGrupo.current?.querySelector<HTMLInputElement>("input:checked")?.focus();
    setFocoPendiente(false);
  }, [focoPendiente, valor]);

  function elegir(indice: number) {
    const o = opciones[indice];
    if (!o) return;
    setFocoPendiente(true);
    onCambio(o.valor);
  }

  /* La opción que tiene el foco; si el foco no está en un radio del grupo, la
   * elegida (o la primera, si el valor no está entre las opciones). */
  function indiceConFoco(): number {
    const activo = document.activeElement;
    if (activo instanceof HTMLInputElement && refGrupo.current?.contains(activo)) {
      const i = opciones.findIndex((o) => o.valor === activo.value);
      if (i >= 0) return i;
    }
    const elegido = opciones.findIndex((o) => o.valor === valor);
    return elegido >= 0 ? elegido : 0;
  }

  function alPulsarTecla(e: KeyboardEvent<HTMLDivElement>) {
    if (opciones.length === 0) return;
    /* Las flechas avanzan desde el radio que tiene el foco, no desde el
     * elegido: así, aunque quien lo usa reinicie el valor desde fuera, la
     * flecha sigue avanzando y no se queda atascada. */
    const actual = indiceConFoco();
    if (e.key === "ArrowRight" || e.key === "ArrowDown") {
      e.preventDefault();
      elegir((actual + 1 + opciones.length) % opciones.length);
    } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
      e.preventDefault();
      elegir((actual - 1 + opciones.length) % opciones.length);
    } else if (e.key === "Home") {
      e.preventDefault();
      elegir(0);
    } else if (e.key === "End") {
      e.preventDefault();
      elegir(opciones.length - 1);
    } else if (e.key === "Enter") {
      /* El Enter elige la opción que tiene el foco: con un radio nativo, el
       * navegador no lo hace (el Enter no marca un radio), así que se hace
       * aquí. No se anula el comportamiento por defecto del grupo (el brief lo
       * pide así): dentro de un formulario, el Enter también lo envía. */
      elegir(indiceConFoco());
    }
    /* El espacio no se toca: con un radio nativo, el navegador ya elige el
     * que tiene el foco. */
  }

  return (
    <div
      ref={refGrupo}
      className="control-segmentado"
      role="radiogroup"
      aria-label={etiqueta}
      tabIndex={-1}
      onKeyDown={alPulsarTecla}
    >
      {opciones.map((o) => (
        <label
          key={o.valor}
          className={
            `control-segmentado__opcion${o.valor === valor ? " control-segmentado__opcion--elegida" : ""}`
          }
        >
          <input
            type="radio"
            name={nombre}
            value={o.valor}
            checked={o.valor === valor}
            tabIndex={o.valor === valor ? 0 : -1}
            onChange={() => onCambio(o.valor)}
          />
          <span className="control-segmentado__texto">{o.texto}</span>
        </label>
      ))}
    </div>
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
      {/* El contenido va en su propia caja: es lo único que se desplaza
          cuando el texto es mucho, para que los botones sigan a la vista. */}
      <div className="dialogo__contenido">{children}</div>
      <div className="dialogo__botones">
        <Boton tipo="secundario" onClick={onCancelar}>{t("comun.cancelar")}</Boton>
        <Boton tipo={peligro ? "peligro" : "primario"} onClick={onConfirmar}>{confirmar}</Boton>
      </div>
    </dialog>
  );
}

/** La ventana de leer (los textos legales): barra con volver y el texto, sin pestañas. */
export function VentanaLectura(
  { barra, children, pantalla }: { barra: ReactNode; children: ReactNode; pantalla?: string },
) {
  return (
    <div className="ventana ventana--lectura" data-pantalla={pantalla}>
      <Saltar />
      {barra}
      <main id="contenido" tabIndex={-1} className="ventana__contenido">{children}</main>
    </div>
  );
}

/* ---------- Distintivo de estado ---------- */

type EstadoDistintivo = "pagado" | "parcial" | "pendiente" | "aplazado" | "noSePaga";

/* Cada estado con su color, su icono y su texto: el icono va con el texto
 * para que el estado no se diga solo con el color (cdc-accesibilidad). */
const DISTINTIVOS: Record<
  EstadoDistintivo,
  { clase: string; texto: Clave; Icono: (props: { tam?: number }) => ReactNode }
> = {
  pagado: { clase: "pagado", texto: "estado.pagado", Icono: IconoCheck },
  parcial: { clase: "parcial", texto: "estado.parcial", Icono: IconoParcial },
  pendiente: { clase: "pendiente", texto: "estado.pendiente", Icono: IconoPendiente },
  aplazado: { clase: "aplazado", texto: "estado.aplazado", Icono: IconoChevron },
  noSePaga: { clase: "no-se-paga", texto: "estado.noSePaga", Icono: IconoCerrar },
};

/** El estado de un cargo, un mes o un pago: con su icono y su texto. */
export function DistintivoEstado({ estado }: { estado: EstadoDistintivo }) {
  const { t } = useT();
  const d = DISTINTIVOS[estado];
  return (
    <span className={`distintivo distintivo--${d.clase}`}>
      <d.Icono />
      {t(d.texto)}
    </span>
  );
}

/* ---------- Filas de gasto, de mes y de persona ---------- */

/** La fila de un gasto: su nombre, cada cuánto se paga y su importe. */
export function FilaGasto(
  { titulo, detalle, importe, estado }: {
    titulo: string;
    detalle?: string;
    importe: string;
    /** El estado (con su distintivo debajo del importe); si no, la fila no lo lleva. */
    estado?: ReactNode;
  },
) {
  return (
    <div className="fila-gasto">
      <span className="fila-gasto__texto">
        <span className="fila-gasto__titulo">{titulo}</span>
        {detalle && <span className="fila-gasto__detalle">{detalle}</span>}
      </span>
      <span className="fila-gasto__derecha">
        <span className="fila-gasto__importe">{importe}</span>
        {estado && <span className="fila-gasto__estado">{estado}</span>}
      </span>
    </div>
  );
}

/** La fila de un mes de un gasto: el mes, lo que se prevé y su estado. */
export function FilaMes(
  { mes, importe, estado }: {
    mes: string;
    importe: string;
    /** El estado (con su distintivo). */
    estado: ReactNode;
  },
) {
  return (
    <div className="fila-mes">
      <span className="fila-mes__texto">
        <span className="fila-mes__titulo">{mes}</span>
        <span className="fila-mes__importe">{importe}</span>
      </span>
      <span className="fila-mes__estado">{estado}</span>
    </div>
  );
}

/** La fila de una persona: su avatar, su nombre y lo que lleva a la derecha. */
export function FilaPersona(
  { nombre, estado, casilla, marcada, onCambio }: {
    nombre: string;
    /** El texto de la derecha (como «Tú»); si no, no se ve. */
    estado?: string;
    /** Si lleva casilla (para marcar responsables). */
    casilla?: boolean;
    /** Si la casilla está marcada. */
    marcada?: boolean;
    /** Qué hacer al cambiar la casilla (solo si lleva casilla). */
    onCambio?: (marcada: boolean) => void;
  },
) {
  const letra = nombre.trim()[0]?.toLocaleUpperCase() ?? "?";
  return (
    <div className="fila-persona">
      <Avatar letra={letra} />
      <span className="fila-persona__texto">
        <span className="fila-persona__nombre">{nombre}</span>
      </span>
      <span className="fila-persona__derecha">
        {estado && <span className="fila-persona__estado">{estado}</span>}
        {casilla && (
          /* Sin `onCambio` la casilla no hace nada: quien la use así solo la
           * pinta (el prototipo también la tiene sin acción). */
          <Casilla
            marcada={marcada ?? false}
            onCambio={onCambio ?? (() => {})}
            etiqueta={nombre}
          />
        )}
      </span>
    </div>
  );
}

/** La casilla de la fila de persona. */
export function Casilla(
  { marcada, onCambio, etiqueta }: {
    marcada: boolean;
    onCambio: (marcada: boolean) => void;
    /** El nombre accesible (la etiqueta). */
    etiqueta: string;
  },
) {
  const id = useId();
  return (
    <span className={`casilla${marcada ? " casilla--marcada" : ""}`}>
      <input
        id={id}
        type="checkbox"
        className="casilla__entrada"
        checked={marcada}
        onChange={(e) => onCambio(e.target.checked)}
      />
      <span className="casilla__marca" aria-hidden="true"><IconoCheck /></span>
      <label htmlFor={id} className="solo-lector">{etiqueta}</label>
    </span>
  );
}

/* ---------- Fila de saldo ---------- */

/**
 * La fila de un saldo: la persona y su saldo, con signo.
 *
 * Es la «Fila de persona» con el importe en el sitio del estado (a la
 * derecha) y el detalle debajo del nombre (como «Tú» o «Quiere que se lo
 * devuelvan»).
 */
export function FilaSaldo(
  { nombre, saldo, detalle, a }: {
    /** El nombre de la persona. */
    nombre: string;
    /** El saldo, con el signo delante (lo pone quien lo usa). */
    saldo: string;
    /** El texto de debajo del nombre (como «Tú»); si no, no se ve. */
    detalle?: string;
    /** Si la fila lleva a otra pantalla. */
    a?: string;
  },
) {
  const letra = nombre.trim()[0]?.toLocaleUpperCase() ?? "?";
  const dentro = (
    <>
      <Avatar letra={letra} />
      <span className="fila-saldo__texto">
        <span className="fila-saldo__nombre">{nombre}</span>
        {detalle && <span className="fila-saldo__detalle">{detalle}</span>}
      </span>
      <span className="fila-saldo__saldo">{saldo}</span>
      {a !== undefined && <span className="fila__chevron"><IconoChevron /></span>}
    </>
  );
  if (a !== undefined) return <Enlace a={a} className="fila-saldo">{dentro}</Enlace>;
  return <div className="fila-saldo">{dentro}</div>;
}

/* ---------- Opción (el radio) ---------- */

/**
 * La opción única (el radio): el círculo y, al lado, su texto.
 *
 * El círculo es el del prototipo, dibujado (no el del navegador): el punto
 * de dentro es lo que dice que la opción está marcada, así el estado no se
 * dice solo con el color (cdc-accesibilidad).
 */
export function Opcion(
  { marcada, onCambio, etiqueta, children }: {
    /** Si la opción está marcada. */
    marcada: boolean;
    /** Qué hacer al marcarla (solo si es la elegida). */
    onCambio?: (marcada: boolean) => void;
    /** El nombre accesible de la opción (el texto que se ve, si no se pasa por children). */
    etiqueta: string;
    /** El texto de la opción. */
    children: ReactNode;
  },
) {
  const id = useId();
  const refEntrada = useRef<HTMLInputElement>(null);

  /* Las opciones de un mismo grupo son un grupo de radios de verdad: se les
   * pone el mismo nombre, y así el navegador las maneja con las flechas (y
   * solo la marcada es tabulable). El grupo se busca en el DOM (el ancestro
   * más cercano con más de una opción) porque el componente no sabe de sus
   * hermanas: quien lo usa pone las opciones juntas. El efecto se repite en
   * cada render, porque el grupo puede cambiar (si se añade o se quita una
   * opción). */
  useEffect(() => {
    const entrada = refEntrada.current;
    if (entrada === null) return;
    const grupo = grupoDeOpciones(entrada);
    if (grupo === null) return;
    const primera = grupo.querySelector<HTMLInputElement>("input.opcion__entrada");
    if (primera === null) return;
    const nombre = `opcion-${primera.id}`;
    for (const otra of grupo.querySelectorAll<HTMLInputElement>("input.opcion__entrada")) {
      otra.name = nombre;
    }
  });

  return (
    <label className="opcion">
      <input
        id={id}
        ref={refEntrada}
        className="opcion__entrada"
        type="radio"
        checked={marcada}
        aria-label={etiqueta}
        onChange={(e) => onCambio?.(e.target.checked)}
      />
      <span className="opcion__marco" aria-hidden="true">
        {marcada && <span className="opcion__punto" />}
      </span>
      <span className="opcion__texto">{children}</span>
    </label>
  );
}

/** El grupo de opciones: el ancestro más cercano que tiene más de una. */
function grupoDeOpciones(entrada: HTMLInputElement): HTMLElement | null {
  let nodo = entrada.parentElement;
  while (nodo !== null) {
    if (nodo.querySelectorAll("input.opcion__entrada").length > 1) return nodo;
    nodo = nodo.parentElement;
  }
  return null;
}

/* ---------- Selector de opciones ---------- */

/** El desplegable: el valor elegido y, si está abierto, las opciones. */
export function SelectorOpciones(
  { valor, opciones, abierto, onCambio, etiqueta }: {
    /** El valor elegido (el texto que se ve). */
    valor: string;
    /** Las opciones: cada una, su texto y su valor. */
    opciones: { valor: string; texto: string }[];
    /** Si el desplegable está abierto (se ven las opciones). */
    abierto?: boolean;
    /** Qué hacer al elegir una opción. */
    onCambio?: (valor: string) => void;
    /** El nombre accesible del control. */
    etiqueta: string;
  },
) {
  const [abierta, setAbierta] = useState(false);
  const [resaltada, setResaltada] = useState(0);
  const idLista = useId();
  const idEtiqueta = `${idLista}-etiqueta`;
  const idValor = `${idLista}-valor`;
  const refBoton = useRef<HTMLButtonElement>(null);
  const refLista = useRef<HTMLDivElement>(null);

  /* La opción elegida es la que dice el texto que se ve; si no, la que tiene
   * ese valor. */
  const elegida = opciones.findIndex((o) => o.texto === valor);
  const indice = elegida >= 0 ? elegida : opciones.findIndex((o) => o.valor === valor);

  /* Si quien lo usa controla el desplegable, su `abierto` manda. */
  useEffect(() => {
    if (abierto !== undefined) setAbierta(abierto);
  }, [abierto]);

  /* Al abrirse, el foco va a la lista: así las flechas y la Intro funcionan. */
  useEffect(() => {
    if (abierta) refLista.current?.focus();
  }, [abierta]);

  function abrir() {
    setResaltada(indice >= 0 ? indice : 0);
    setAbierta(true);
  }

  function elegir(v: string) {
    onCambio?.(v);
    setAbierta(false);
    refBoton.current?.focus();
  }

  function tecladoBoton(e: KeyboardEvent<HTMLButtonElement>) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      abrir();
      if (e.key === "ArrowUp") setResaltada(Math.max(0, opciones.length - 1));
    }
  }

  function tecladoLista(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setResaltada((i) => Math.min(opciones.length - 1, i + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setResaltada((i) => Math.max(0, i - 1));
    } else if (e.key === "Home") {
      e.preventDefault();
      setResaltada(0);
    } else if (e.key === "End") {
      e.preventDefault();
      setResaltada(Math.max(0, opciones.length - 1));
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      const o = opciones[resaltada];
      if (o) elegir(o.valor);
    } else if (e.key === "Escape") {
      e.preventDefault();
      setAbierta(false);
      refBoton.current?.focus();
    } else if (e.key === "Tab") {
      setAbierta(false);
    }
  }

  return (
    <div className="selector-opciones">
      {/* El nombre del control: su etiqueta y el valor que se ve (el texto
       * visible tiene que estar en el nombre accesible: WCAG 2.5.3). */}
      <span id={idEtiqueta} className="solo-lector">{etiqueta}</span>
      <button
        ref={refBoton}
        type="button"
        className="selector-opciones__campo"
        aria-haspopup="listbox"
        aria-expanded={abierta}
        aria-controls={abierta ? idLista : undefined}
        aria-labelledby={`${idEtiqueta} ${idValor}`}
        onClick={() => (abierta ? setAbierta(false) : abrir())}
        onKeyDown={tecladoBoton}
      >
        <span id={idValor} className="selector-opciones__valor">{valor}</span>
        <span className="selector-opciones__flecha" aria-hidden="true"><IconoAbajo /></span>
      </button>
      {abierta && (
        <div
          ref={refLista}
          id={idLista}
          role="listbox"
          tabIndex={-1}
          className="selector-opciones__opciones"
          aria-label={etiqueta}
          aria-activedescendant={opciones.length > 0 ? `${idLista}-${resaltada}` : undefined}
          onKeyDown={tecladoLista}
        >
          {opciones.map((o, i) => (
            <div
              key={o.valor}
              id={`${idLista}-${i}`}
              role="option"
              aria-selected={i === indice}
              className={
                `selector-opciones__opcion${i === indice ? " selector-opciones__opcion--elegida" : ""}` +
                `${i === resaltada ? " selector-opciones__opcion--resaltada" : ""}`
              }
              onClick={() => elegir(o.valor)}
            >
              {o.texto}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ---------- Contador ---------- */

/** El contador: el «−», el número y el «+». */
export function Contador(
  { valor, onCambio, etiqueta, min = 0, max = 100 }: {
    valor: number;
    /** Qué hacer al cambiar el número. */
    onCambio: (valor: number) => void;
    /** El nombre accesible del control (el nombre de la persona). */
    etiqueta: string;
    min?: number;
    max?: number;
  },
) {
  const id = useId();
  const { t } = useT();
  const [texto, setTexto] = useState(String(valor));

  /* El número se puede escribir: mientras se escribe manda el campo; cuando
   * el valor cambia (de los botones o de quien lo usa), el campo se pone al día. */
  useEffect(() => {
    setTexto(String(valor));
  }, [valor]);

  function limita(n: number) {
    return Math.min(max, Math.max(min, n));
  }

  return (
    <div className="contador">
      <Boton
        tipo="secundario"
        className="contador__boton"
        aria-label={t("contador.quitar", { nombre: etiqueta })}
        onClick={() => onCambio(limita(valor - 1))}
        disabled={valor <= min}
      >
        −
      </Boton>
      <label htmlFor={id} className="solo-lector">{etiqueta}</label>
      <input
        id={id}
        className="contador__valor"
        type="number"
        inputMode="numeric"
        value={texto}
        min={min}
        max={max}
        aria-valuemin={min}
        aria-valuemax={max}
        onChange={(e) => {
          setTexto(e.target.value);
          const n = Number(e.target.value);
          if (e.target.value !== "" && !Number.isNaN(n)) onCambio(limita(n));
        }}
        onBlur={() => setTexto(String(valor))}
      />
      <Boton
        tipo="secundario"
        className="contador__boton"
        aria-label={t("contador.añadir", { nombre: etiqueta })}
        onClick={() => onCambio(limita(valor + 1))}
        disabled={valor >= max}
      >
        +
      </Boton>
    </div>
  );
}

/* ---------- Tarjeta de importe ---------- */

/** La tarjeta con un importe: la etiqueta, el importe y el apoyo. */
export function TarjetaImporte(
  { etiqueta, importe, apoyo, tono = "neutro", tamano = "normal" }: {
    etiqueta: string;
    importe: string;
    /** El texto de apoyo (pequeño, gris); si no, no se ve. */
    apoyo?: string;
    /** El tono: `neutro`, `aFavor` o `debe`. */
    tono?: "neutro" | "aFavor" | "debe";
    /** El tamaño: `normal` (importe grande) o `pequeno` (importe pequeño). */
    tamano?: "normal" | "pequeno";
  },
) {
  const clases = [
    "tarjeta-importe",
    tamano === "pequeno" ? "tarjeta-importe--pequeno" : "",
    tono === "debe" ? "tarjeta-importe--debe" : "",
    tono === "aFavor" ? "tarjeta-importe--a-favor" : "",
  ].join(" ");
  return (
    <div className={clases.trim()}>
      <span className="tarjeta-importe__etiqueta">{etiqueta}</span>
      <span className="tarjeta-importe__importe">{importe}</span>
      {apoyo && <span className="tarjeta-importe__apoyo">{apoyo}</span>}
    </div>
  );
}

/* ---------- Estado vacío ---------- */

/* Cada estado vacío con su icono: el de los gastos (las barras), el de las
 * deudas (la balanza), la casa, el aviso y el hecho (los del prototipo). */
type IconoVacio = "gastos" | "deudas" | "casa" | "aviso" | "hecho";

const ICONOS_VACIO: Record<IconoVacio, () => ReactNode> = {
  gastos: () => <IconoBarras />,
  deudas: () => <IconoBalanza />,
  casa: () => <IconoCasa />,
  aviso: () => <IconoAviso />,
  hecho: () => <IconoCheck />,
};

/** El estado vacío: su icono, su título, su texto y un botón. */
export function EstadoVacio(
  { icono = "hecho", titulo, texto, accion }: {
    /** El icono: `gastos`, `deudas`, `casa`, `aviso` o `hecho`. */
    icono?: IconoVacio;
    /** El título. */
    titulo: string;
    /** El texto de debajo. */
    texto?: string;
    /** El botón de abajo: su texto y qué hace al pulsarlo. */
    accion?: { texto: string; onClick: () => void };
  },
) {
  const Icono = ICONOS_VACIO[icono];
  return (
    <div className="estado-vacio">
      {/* El icono es decorativo: lo que dice qué pasa es el título. */}
      <span className="estado-vacio__icono" aria-hidden="true"><Icono /></span>
      <h2 className="estado-vacio__titulo t-titulo-seccion">{titulo}</h2>
      {texto && <p className="estado-vacio__texto t-cuerpo t-secundario">{texto}</p>}
      {accion && <Boton onClick={accion.onClick}>{accion.texto}</Boton>}
    </div>
  );
}

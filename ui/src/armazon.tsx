// El armazón de la app: la barra superior, la barra de pestañas (o la lateral
// en el escritorio) y el hueco del contenido. Los tres anchos son el mismo
// artefacto: lo que cambia es dónde está cada cosa, no qué se ve.
import { useEffect, useRef, type ReactNode, type RefObject } from "react";
import { useTextos } from "./i18n";
import { ir, useRuta, type Ruta } from "./rutas";
import { IconoCuenta, IconoGastos, IconoInicio, IconoPagos, IconoVolver } from "./ui/iconos";

/**
 * Publica el alto real de la barra de pestañas en una variable de CSS.
 *
 * La barra va fija abajo, así que el contenido tiene que dejarle su sitio.
 * Con la letra del sistema al 200 % (o con las escalas) la barra crece, y un
 * sitio reservado a medias deja el final del contenido debajo de ella.
 */
function useAltoPublicado(ref: RefObject<HTMLElement | null>, variable: string): void {
  useEffect(() => {
    const el = ref.current;
    if (el === null) return;
    const publicar = () => {
      // Una barra escondida no mide nada: no se publica.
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

/**
 * La pestaña activa: la de la pantalla en la que se está. Las pantallas de la
 * casa (la casa, sus miembros, un gasto) son de «Inicio».
 */
function pestanaActiva(ruta: Ruta | null, casaId: string | undefined): string {
  if (ruta === null) return "pestana.inicio";
  switch (ruta.pantalla) {
    case "pagos":
      return "pestana.pagos";
    case "cuenta":
      return "pestana.cuenta";
    case "gastos":
    case "catalogo":
      return "pestana.gastos";
    default: {
      // Las pantallas de la casa. Si la de la ruta no es la casa de la
      // navegación, no hay ninguna pestaña activa.
      const deLaRuta = "casaId" in ruta ? ruta.casaId : undefined;
      return deLaRuta === undefined || deLaRuta === casaId ? "pestana.inicio" : "";
    }
  }
}

/// El armazón de la app: la barra superior, la barra de pestañas o la lateral,
/// y el hueco del contenido.
///
/// `conPestanas` es para las pantallas de formulario: en el móvil y en la
/// tableta no llevan barra de pestañas (abajo está la barra de acciones), y
/// en el escritorio la barra lateral sale igual (es además).
///
/// `accion` es el botón de la barra superior (el lápiz de «Miembros»): va a
/// la derecha del título.
export function Armazon(props: {
  titulo?: string;
  onVolver?: () => void;
  accion?: ReactNode;
  conPestanas?: boolean;
  children: ReactNode;
}): JSX.Element {
  const { titulo, onVolver, accion, conPestanas = true, children } = props;
  const { t } = useTextos();
  const ruta = useRuta();
  const casaId = ruta !== null && "casaId" in ruta ? ruta.casaId : undefined;
  return (
    <div className={`armazon${conPestanas ? "" : " armazon--sin-pestanas"}`}>
      <header className="barra-superior">
        {onVolver ? (
          <button type="button" className="barra-superior__volver" onClick={onVolver}>
            <IconoVolver />
            <span>{t("comun.volver")}</span>
          </button>
        ) : null}
        {titulo ? <h1 className="barra-superior__titulo">{titulo}</h1> : null}
        {accion}
      </header>
      <div className="armazon__cuerpo">
        <Navegacion
          casaId={casaId}
          onIrCasa={() => ir(casaId !== undefined ? { pantalla: "casa", casaId } : { pantalla: "casas" })}
          onIrGastos={() =>
            ir(casaId !== undefined ? { pantalla: "gastos", casaId } : { pantalla: "catalogo" })
          }
          onIrPagos={() => ir({ pantalla: "pagos" })}
          onIrCuenta={() => ir({ pantalla: "cuenta" })}
        />
        <main className="columna" id="contenido">
          <div className="contenido">{children}</div>
        </main>
      </div>
    </div>
  );
}

/// La barra de pestañas (móvil y tableta) o la lateral (escritorio).
export function Navegacion(props: {
  casaId?: string;
  onIrCasa: () => void;
  onIrGastos: () => void;
  onIrPagos: () => void;
  onIrCuenta: () => void;
}): JSX.Element {
  const { casaId, onIrCasa, onIrGastos, onIrPagos, onIrCuenta } = props;
  const { t } = useTextos();
  const ruta = useRuta();
  const activa = pestanaActiva(ruta, casaId);
  const barra = useRef<HTMLElement>(null);
  useAltoPublicado(barra, "--alto-pestanas-medido");
  return (
    <nav className="pestanas" ref={barra}>
      <button
        type="button"
        className="pestana"
        aria-current={activa === "pestana.inicio" ? "page" : undefined}
        onClick={onIrCasa}
      >
        <IconoInicio />
        <span className="pestana__texto">{t("pestana.inicio")}</span>
      </button>
      <button
        type="button"
        className="pestana"
        aria-current={activa === "pestana.gastos" ? "page" : undefined}
        onClick={onIrGastos}
      >
        <IconoGastos />
        <span className="pestana__texto">{t("pestana.gastos")}</span>
      </button>
      <button
        type="button"
        className="pestana"
        aria-current={activa === "pestana.pagos" ? "page" : undefined}
        onClick={onIrPagos}
      >
        <IconoPagos />
        <span className="pestana__texto">{t("pestana.pagos")}</span>
      </button>
      <button
        type="button"
        className="pestana"
        aria-current={activa === "pestana.cuenta" ? "page" : undefined}
        onClick={onIrCuenta}
      >
        <IconoCuenta />
        <span className="pestana__texto">{t("pestana.cuenta")}</span>
      </button>
    </nav>
  );
}

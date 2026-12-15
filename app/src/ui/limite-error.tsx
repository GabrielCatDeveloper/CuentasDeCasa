// La red de seguridad: si algo falla al pintar, no se queda en blanco.
//
// Un error boundary de React: atrapa el fallo de los hijos, lo apunta en la
// consola y pinta un aviso con salida (volver al inicio, o recargar).
import { Component, type ErrorInfo, type ReactNode } from "react";
import { useT } from "../i18n/index.tsx";
import { Aviso, Boton } from "./componentes.tsx";

interface Props {
  /** Lo que envuelve. */
  children: ReactNode;
  /**
   * Si es `true`, el aviso es el de toda la app (el botón recarga en vez de
   * volver al inicio).
   */
  todaLaApp?: boolean;
}

interface Estado {
  /** El error que ha fallado (si lo hay). */
  error: Error | null;
}

/**
 * El límite de error. Es una **clase** porque es la única forma de tener
 * `componentDidCatch` (con los hooks no hay forma de atrapar el fallo de un
 * hijo): al fallar un hijo, se pinta el aviso en vez de dejar la pantalla en
 * blanco.
 */
export class LimiteDeError extends Component<Props, Estado> {
  // El error de un boundary es siempre el mismo: se guarda en el estado.
  override state: Estado = { error: null };

  static getDerivedStateFromError(error: Error): Estado {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    // El error se apunta en la consola: si no, no hay forma de saber qué pasó.
    console.error(error, info.componentStack);
  }

  override render(): ReactNode {
    const { error } = this.state;
    if (error === null) return this.props.children;
    return <LimiteDeErrorAviso todaLaApp={this.props.todaLaApp === true} />;
  }
}

/** El aviso del error: qué pasó y cómo salir. */
export function LimiteDeErrorAviso({ todaLaApp }: { todaLaApp: boolean }): ReactNode {
  const { t } = useT();
  // Cada caso tiene su texto (ahora son el mismo, pero así cada uno puede
  // cambiar el suyo sin tocar el otro).
  const texto = todaLaApp ? t("error.app") : t("error.pantalla");
  return (
    <main className="ventana ventana--acceso">
      <div className="tarjeta-acceso">
        <h1 className="t-titulo-pantalla">{texto}</h1>
        <Aviso>{texto}</Aviso>
        {todaLaApp
          ? (
            <Boton ancho onClick={() => window.location.reload()}>{t("error.app.boton")}</Boton>
          )
          : (
            <Boton
              ancho
              onClick={() => {
                // Al inicio y con una recarga: la pantalla que ha fallado se
                // queda montada (el aviso la sustituye), así que solo cambiar
                // el hash no volvería a pintar el inicio.
                window.location.hash = "/";
                window.location.reload();
              }}
            >
              {t("error.pantalla.boton")}
            </Boton>
          )}
      </div>
    </main>
  );
}

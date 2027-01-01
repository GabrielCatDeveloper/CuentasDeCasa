// El límite de error: si una pantalla falla al pintarse, no se queda en blanco.
//
// Salen un aviso y una **salida**: el aviso dice que los datos están bien y el
// botón lleva a otro sitio (al inicio, o a recargar la app). Los textos son
// los del catálogo, copiados del legado (`app/src/i18n/es.ts`), que es el
// diseño aprobado de esta misma app.
import { Component, type ErrorInfo, type ReactNode } from "react";
import { useTextos } from "../i18n";

/// El aviso que sale cuando algo falla al pintarse.
///
/// `recargar` distingue los dos límites: el de la **pantalla** (que vuelve al
/// inicio) y el de la **app** (que recarga).
function AvisoDeFallo(props: { alSalir: () => void; recargar: boolean }): JSX.Element {
  const { alSalir, recargar } = props;
  const { t } = useTextos();
  return (
    <div className="estado-error">
      <div className="aviso aviso--error" role="alert">
        <span>{t(recargar ? "error.app" : "error.pantalla")}</span>
      </div>
      <button type="button" className="boton boton--secundario" onClick={alSalir}>
        {t(recargar ? "error.app.boton" : "error.pantalla.boton")}
      </button>
    </div>
  );
}

/// El límite de error de React.
///
/// Envuelve una pantalla (o la app entera): si algo falla al pintarse, sale el
/// aviso en lugar de una pantalla en blanco.
export class LimiteDeError extends Component<
  { alSalir: () => void; recargar?: boolean; children: ReactNode },
  { fallo: boolean }
> {
  constructor(props: { alSalir: () => void; recargar?: boolean; children: ReactNode }) {
    super(props);
    this.state = { fallo: false };
  }

  /// React llama a esto cuando un hijo falla al pintarse.
  static getDerivedStateFromError(): { fallo: boolean } {
    return { fallo: true };
  }

  /// El fallo se apunta en la consola: es un fallo de verdad.
  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error("Algo ha fallado al mostrar esta pantalla", error, info.componentStack);
  }

  render(): ReactNode {
    if (!this.state.fallo) return this.props.children;
    return (
      <AvisoDeFallo
        alSalir={this.props.alSalir}
        recargar={this.props.recargar ?? false}
      />
    );
  }
}

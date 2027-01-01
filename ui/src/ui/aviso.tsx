// El aviso de error: el `message` del backend, literal, y debajo el botón
// «Reintentar». Es el aviso de las listas y de los diálogos; en un
// formulario, el error va en el campo que lo provocó (el componente `Campo`).
import { useTextos } from "../i18n";
import { IconoError } from "./iconos";

/// Un aviso de error con su botón «Reintentar».
export function AvisoError(props: { mensaje: string; onReintentar?: () => void }): JSX.Element {
  const { mensaje, onReintentar } = props;
  const { t } = useTextos();
  return (
    <div className="estado-error">
      <div className="aviso aviso--error" role="alert">
        <IconoError />
        <span>{mensaje}</span>
      </div>
      {onReintentar ? (
        <button type="button" className="boton boton--secundario" onClick={onReintentar}>
          {t("comun.reintentar")}
        </button>
      ) : null}
    </div>
  );
}

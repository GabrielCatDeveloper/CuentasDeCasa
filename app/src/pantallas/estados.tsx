// Los estados de carga y de error de una pantalla.
import { useT } from "../i18n/index.tsx";
import { Aviso, Boton } from "../ui/componentes.tsx";

export function Cargando() {
  const { t } = useT();
  return <p className="t-cuerpo t-secundario" role="status" aria-live="polite">{t("comun.cargando")}</p>;
}

export function ErrorDeCarga({ error, onReintentar }: { error: unknown; onReintentar: () => void }) {
  const { t, error: textoDeError } = useT();
  return (
    <>
      <Aviso>{textoDeError(error)}</Aviso>
      <Boton tipo="secundario" onClick={onReintentar}>{t("comun.reintentar")}</Boton>
    </>
  );
}

/** Una sección que aún no está hecha (Gastos, Pagos…). */
export function Pronto() {
  const { t } = useT();
  return <p className="t-cuerpo t-secundario">{t("comun.pronto")}</p>;
}

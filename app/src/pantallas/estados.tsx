// Los estados de carga y de error de una pantalla.
import { useEffect, useState } from "react";
import { useT } from "../i18n/index.tsx";
import { Aviso, Boton } from "../ui/componentes.tsx";

export function Cargando({ onReintentar }: { onReintentar?: () => void }) {
  const { t } = useT();
  const [esperando, setEsperando] = useState(false);

  useEffect(() => {
    // A los 15 s, si sigue cargando, sale un aviso con salida: una carga
    // eterna es un callejón sin salida.
    const reloj = setTimeout(() => setEsperando(true), 15_000);
    // El reloj se limpia al desmontar: si la carga acabó antes, la pantalla
    // ya no está y no hay nada que avisar.
    return () => clearTimeout(reloj);
  }, []);

  if (esperando) {
    return (
      <>
        <Aviso>{t("comun.error")}</Aviso>
        <Boton
          tipo="secundario"
          onClick={() => (onReintentar ?? (() => window.location.reload()))}
        >
          {t("comun.reintentar")}
        </Boton>
      </>
    );
  }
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

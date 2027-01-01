// El diálogo de «Quitar de la casa»: la confirmación antes de quitar a alguien
// (la duda F1-D17).
import { useState } from "react";
import { comandos, type ErrorDeDominio } from "../cliente";
import { useTextos } from "../i18n";
import { ir } from "../rutas";
import { AvisoError, Boton, Dialogo } from "../ui/componentes";

/// El diálogo de «Quitar de la casa».
///
/// Llama a `quitar_miembro` y **pinta** lo que vuelve.
export function PantallaQuitarDeLaCasa(props: {
  casaId: string;
  personId: string;
  nombre: string;
  alCerrar: () => void;
}): JSX.Element {
  const { casaId, personId, nombre, alCerrar } = props;
  const { t } = useTextos();
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function quitar(): Promise<void> {
    setOcupado(true);
    setError(null);
    try {
      await comandos.quitar_miembro(casaId, personId);
      // La persona ya no está en la casa: la lista es la que toca.
      ir({ pantalla: "miembros", casaId });
    } catch (e) {
      // En un diálogo, el error va en un aviso con «Reintentar».
      setError((e as ErrorDeDominio).message);
      setOcupado(false);
    }
  }

  return (
    <Dialogo
      titulo={t("miembro.quitar.titulo")}
      alCerrar={alCerrar}
      botones={
        <>
          <button type="button" className="boton boton--secundario" onClick={alCerrar}>
            {t("comun.cancelar")}
          </button>
          <Boton
            texto={t("miembro.quitar")}
            variante="peligro"
            ocupado={ocupado}
            onClick={() => void quitar()}
          />
        </>
      }
    >
      <p>{t("miembro.quitar.texto", { nombre })}</p>
      {error !== null ? (
        <AvisoError mensaje={error} onReintentar={() => void quitar()} />
      ) : null}
    </Dialogo>
  );
}

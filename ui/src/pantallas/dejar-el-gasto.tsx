// «Dejar el gasto»: el diálogo que confirma que el gasto deja de prever.
//
// Es hermano de «Eliminar un gasto», pero **no** es lo mismo: este deja de
// prever y aquel borra del catálogo. Los dos son irreversibles y los dos
// llevan `--danger` (la duda F1-D14).
import { useState } from "react";
import {
  comandos,
  type AccionDisponible,
  type ErrorDeDominio,
} from "../cliente";
import { useTextos } from "../i18n";
import { AvisoError, Boton, Dialogo } from "../ui/componentes";

/// El diálogo de «Dejar el gasto».
///
/// Llama a `dejar_gasto` y **pinta** lo que vuelve.
export function PantallaDejarElGasto(props: {
  casaId: string;
  expenseId: string;
  nombre: string;
  accion: AccionDisponible | null;
  /** El diálogo se cierra sin escribir (el «Cancelar» o la tecla Escape). */
  alCerrar: () => void;
  /** El gasto ya se ha dejado: la pantalla de debajo se repinta. */
  alConfirmar: () => void;
}): JSX.Element {
  const { casaId, expenseId, nombre, accion, alCerrar, alConfirmar } = props;
  const { t } = useTextos();
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Si el backend dice que la acción no se puede hacer, el botón de confirmar
  // sale deshabilitado, con su motivo (el `message` del comando si se llamara).
  const noSePuedeDejar = accion !== null && !accion.habilitada;

  async function dejar(): Promise<void> {
    setOcupado(true);
    setError(null);
    try {
      await comandos.dejar_gasto(casaId, expenseId);
      // El gasto ya no se prevé: lo dice la pantalla de debajo, que se repinta
      // con él (y vuelve a preguntar al backend qué se puede hacer con él).
      alConfirmar();
    } catch (e) {
      // En un diálogo, el error va en un aviso con «Reintentar».
      setError((e as ErrorDeDominio).message);
      setOcupado(false);
    }
  }

  return (
    <Dialogo
      titulo={t("gasto.dejar.titulo", { nombre })}
      alCerrar={alCerrar}
      botones={
        <>
          <button type="button" className="boton boton--secundario" onClick={alCerrar}>
            {t("comun.cancelar")}
          </button>
          <Boton
            texto={t("gasto.dejar.confirmar")}
            variante="peligro"
            ocupado={ocupado}
            deshabilitado={noSePuedeDejar}
            motivo={noSePuedeDejar ? accion?.motivo : undefined}
            autoFoco
            onClick={() => void dejar()}
          />
        </>
      }
    >
      <p>{t("gasto.dejar.mensaje")}</p>
      {error !== null ? (
        <AvisoError mensaje={error} onReintentar={() => void dejar()} />
      ) : null}
    </Dialogo>
  );
}

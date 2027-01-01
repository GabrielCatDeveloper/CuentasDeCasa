// «Eliminar un gasto»: el diálogo que confirma que el gasto sale del
// catálogo.
//
// Es hermano de «Dejar el gasto», pero **no** es lo mismo: este borra del
// catálogo y aquel deja de prever. Los dos son irreversibles y los dos llevan
// `--danger` (la duda F1-D14: este diálogo tiene textos propios).
import { useState } from "react";
import {
  comandos,
  type AccionDisponible,
  type ErrorDeDominio,
} from "../cliente";
import { useTextos } from "../i18n";
import { ir } from "../rutas";
import { AvisoError, Boton, Dialogo } from "../ui/componentes";

/// El diálogo de «Eliminar un gasto».
///
/// Llama a `quitar_gasto` y **pinta** lo que vuelve.
export function PantallaEliminarUnGasto(props: {
  casaId: string;
  expenseId: string;
  nombre: string;
  accion: AccionDisponible | null;
  alCerrar: () => void;
}): JSX.Element {
  const { casaId, expenseId, nombre, accion, alCerrar } = props;
  const { t } = useTextos();
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Si el backend dice que la acción no se puede hacer, el botón de confirmar
  // sale deshabilitado, con su motivo (el `message` del comando si se llamara).
  const noSePuedeQuitar = accion !== null && !accion.habilitada;

  async function quitar(): Promise<void> {
    setOcupado(true);
    setError(null);
    try {
      await comandos.quitar_gasto(casaId, expenseId);
      // El gasto ya no está en el catálogo: la lista es la que toca.
      ir({ pantalla: "gastos", casaId });
    } catch (e) {
      // En un diálogo, el error va en un aviso con «Reintentar».
      setError((e as ErrorDeDominio).message);
      setOcupado(false);
    }
  }

  return (
    <Dialogo
      titulo={t("gasto.quitar.titulo", { nombre })}
      alCerrar={alCerrar}
      botones={
        <>
          <button type="button" className="boton boton--secundario" onClick={alCerrar}>
            {t("comun.cancelar")}
          </button>
          <Boton
            texto={t("gasto.quitar.confirmar")}
            variante="peligro"
            ocupado={ocupado}
            deshabilitado={noSePuedeQuitar}
            motivo={noSePuedeQuitar ? accion?.motivo : undefined}
            autoFoco
            onClick={() => void quitar()}
          />
        </>
      }
    >
      <p>{t("gasto.quitar.mensaje")}</p>
      {error !== null ? (
        <AvisoError mensaje={error} onReintentar={() => void quitar()} />
      ) : null}
    </Dialogo>
  );
}

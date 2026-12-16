// La pantalla de «Actualización necesaria»: la versión publicada obliga a
// actualizar (su `version.json` lo dice), así que la app no se puede usar
// hasta que se actualice.
//
// No es una pantalla dentro de la app: el `App` la pinta por encima de todo,
// sin mirar el estado de la sesión (si hace falta actualizar, no se ve la app).
import { useT } from "../i18n/index.tsx";
import { BotonActualizar, VentanaAcceso } from "../ui/componentes.tsx";

export function ActualizacionNecesaria() {
  const { t } = useT();
  return (
    <VentanaAcceso pantalla="actualizacion-necesaria">
      <h1 className="t-titulo-seccion">{t("actualizar.necesaria.titulo")}</h1>
      <p className="t-cuerpo">{t("actualizar.necesaria.texto")}</p>
      {/* El único botón: el que recarga la página con la versión nueva. */}
      <BotonActualizar />
    </VentanaAcceso>
  );
}

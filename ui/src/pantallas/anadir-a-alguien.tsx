// «Añadir a alguien»: el nombre de la persona.
//
// En F1 solo se pinta el nombre (el código de persona es de F4).
import { useState } from "react";
import { Armazon } from "../armazon";
import { comandos, type ErrorDeDominio } from "../cliente";
import { useTextos } from "../i18n";
import { ir } from "../rutas";
import { AvisoError, Boton, Campo } from "../ui/componentes";

/// Los errores de un formulario, campo por campo: el `message` del backend,
/// **literal**, en el campo que lo provocó.
function erroresDeCampos(e: ErrorDeDominio): Record<string, string> {
  const porCampo: Record<string, string> = {};
  for (const campo of e.campos ?? []) porCampo[campo.campo] = campo.mensaje;
  return porCampo;
}

/// La pantalla de «Añadir a alguien».
///
/// Llama a `añadir_miembro` y **pinta** lo que vuelve.
export function PantallaAnadirAlguien(props: { casaId: string }): JSX.Element {
  const { casaId } = props;
  const { t } = useTextos();
  const [nombre, setNombre] = useState("");
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  // Sin nombre no se puede añadir: el botón sale deshabilitado, con su motivo
  // (§8.3). El motivo va **junto al botón** y solo se pinta ahí.
  const falta = nombre.trim() === "";

  async function anadir(): Promise<void> {
    if (falta) return;
    setOcupado(true);
    setError(null);
    setErrores({});
    try {
      await comandos.añadir_miembro(casaId, nombre.trim());
      ir({ pantalla: "miembros", casaId });
    } catch (e) {
      const deDominio = e as ErrorDeDominio;
      const porCampo = erroresDeCampos(deDominio);
      setErrores(porCampo);
      // El error va en el campo que lo provocó (`name`). Si el backend no
      // señala el campo, va en un aviso con su `message`, literal.
      if (porCampo.name === undefined) setError(deDominio.message);
      setOcupado(false);
    }
  }

  return (
    <Armazon
      titulo={t("anadir.titulo")}
      onVolver={() => ir({ pantalla: "miembros", casaId })}
      conPestanas={false}
    >
      <Campo
        etiqueta={t("anadir.nombre")}
        valor={nombre}
        onChange={setNombre}
        error={errores.name}
        autoFoco
      />
      {error !== null ? <AvisoError mensaje={error} /> : null}
      <div className="acciones">
        <button
          type="button"
          className="boton boton--secundario"
          onClick={() => ir({ pantalla: "miembros", casaId })}
        >
          {t("comun.cancelar")}
        </button>
        <Boton
          texto={t("anadir.aLaCasa")}
          ocupado={ocupado}
          deshabilitado={falta}
          motivo={falta ? t("anadir.nombre.falta") : undefined}
          onClick={() => void anadir()}
        />
      </div>
    </Armazon>
  );
}

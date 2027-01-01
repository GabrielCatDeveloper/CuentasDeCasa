// «Crear una casa»: el nombre de la casa.
//
// La pantalla **solo escribe**: no pide datos, así que no tiene esqueleto; el
// botón de acción se pinta ocupado mientras guarda.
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

/// La pantalla de «Crear una casa».
///
/// Llama a `crear_casa` y **pinta** lo que vuelve.
export function PantallaCrearCasa(): JSX.Element {
  const { t } = useTextos();
  const [nombre, setNombre] = useState("");
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  // Sin nombre no se puede crear: el botón sale deshabilitado, con su motivo
  // (§8.3). El motivo va **junto al botón** y solo se pinta ahí.
  const falta = nombre.trim() === "";

  async function crear(): Promise<void> {
    if (falta) return;
    setOcupado(true);
    setError(null);
    setErrores({});
    try {
      const casa = await comandos.crear_casa(nombre.trim());
      ir({ pantalla: "casa", casaId: casa.house_id });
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
      titulo={t("crearCasa.titulo")}
      onVolver={() => ir({ pantalla: "casas" })}
      conPestanas={false}
    >
      <Campo
        etiqueta={t("crearCasa.nombre")}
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
          onClick={() => ir({ pantalla: "casas" })}
        >
          {t("comun.cancelar")}
        </button>
        <Boton
          texto={t("crearCasa.crear")}
          ocupado={ocupado}
          deshabilitado={falta}
          motivo={falta ? t("crearCasa.nombre.falta") : undefined}
          onClick={() => void crear()}
        />
      </div>
    </Armazon>
  );
}

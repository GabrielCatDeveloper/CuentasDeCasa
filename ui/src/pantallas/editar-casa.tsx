// «Editar la casa»: el nombre de la casa y el reparto.
//
// En F1 no se cambia el modo de reparto (solo hay uno: la duda F1-D4): lo que
// se pinta es la fila de los porcentajes, que lleva a su pantalla.
import { useEffect, useState } from "react";
import { Armazon } from "../armazon";
import { comandos, type Casa, type ErrorDeDominio, type Miembro } from "../cliente";
import { useTextos } from "../i18n";
import { caminoDeRuta, ir } from "../rutas";
import { AvisoError, Boton, Campo, FilaCasa } from "../ui/componentes";

/// Los errores de un formulario, campo por campo: el `message` del backend,
/// **literal**, en el campo que lo provocó.
function erroresDeCampos(e: ErrorDeDominio): Record<string, string> {
  const porCampo: Record<string, string> = {};
  for (const campo of e.campos ?? []) porCampo[campo.campo] = campo.mensaje;
  return porCampo;
}

/**
 * El detalle del reparto de la casa: los porcentajes que tiene, o «A partes
 * iguales» si no los tiene (la duda F1-D21).
 *
 * Los porcentajes son los que devuelve `obtener_casa`; el nombre de cada
 * persona, el de `listar_miembros`. **No se calcula nada**: se pintan.
 */
function detalleDelReparto(
  casa: Casa | null,
  miembros: Miembro[],
  t: (clave: string, variables?: Record<string, string | number>) => string,
): string {
  if (casa === null) return "";
  if (casa.shares === null) return t("reparto.aPartesIguales");
  const nombreDe = (personId: string): string =>
    miembros.find((m) => m.person_id === personId)?.name ?? "";
  const personas = casa.shares
    .map((s) => t("porcentajes.detallePersona", { nombre: nombreDe(s.person_id), percent: s.percent }))
    .join(" · ");
  return t("porcentajes.detalle", { personas });
}

/// La pantalla de «Editar la casa».
///
/// Llama a `obtener_casa`, `listar_miembros` y `renombrar_casa`, y **pinta**
/// lo que vuelven.
export function PantallaEditarCasa(props: { casaId: string }): JSX.Element {
  const { casaId } = props;
  const { t } = useTextos();
  const [cargando, setCargando] = useState(true);
  const [errorLectura, setErrorLectura] = useState<string | null>(null);
  const [errorEscritura, setErrorEscritura] = useState<string | null>(null);
  const [casa, setCasa] = useState<Casa | null>(null);
  const [miembros, setMiembros] = useState<Miembro[] | null>(null);
  const [nombre, setNombre] = useState("");
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [ocupado, setOcupado] = useState(false);

  function cargar(): void {
    setCargando(true);
    setErrorLectura(null);
    Promise.all([comandos.obtener_casa(casaId), comandos.listar_miembros(casaId)])
      .then(([laCasa, losMiembros]) => {
        setCasa(laCasa);
        setMiembros(losMiembros);
        setNombre(laCasa.name);
        setCargando(false);
      })
      .catch((e: ErrorDeDominio) => {
        setErrorLectura(e.message);
        setCargando(false);
      });
  }

  useEffect(() => {
    cargar();
  }, [casaId]);

  async function guardar(): Promise<void> {
    if (nombre.trim() === "") return;
    setOcupado(true);
    setErrorEscritura(null);
    setErrores({});
    try {
      await comandos.renombrar_casa(casaId, nombre.trim());
      ir({ pantalla: "miembros", casaId });
    } catch (e) {
      const deDominio = e as ErrorDeDominio;
      const porCampo = erroresDeCampos(deDominio);
      setErrores(porCampo);
      // El error va en el campo que lo provocó (`name`). Si el backend no
      // señala el campo, va en un aviso con su `message`, literal.
      if (porCampo.name === undefined) setErrorEscritura(deDominio.message);
      setOcupado(false);
    }
  }

  // El reparto de la casa: los porcentajes que tiene, o «A partes iguales».
  const detalle = detalleDelReparto(casa, miembros ?? [], t);
  // Sin nombre no se puede guardar: el botón sale deshabilitado, con su
  // motivo (§8.3).
  const falta = nombre.trim() === "";

  return (
    <Armazon
      titulo={t("editar.titulo")}
      onVolver={() => ir({ pantalla: "miembros", casaId })}
      conPestanas={false}
    >
      {cargando ? (
        <>
          <p className="solo-lector" role="status" aria-live="polite">
            {t("comun.cargando")}
          </p>
          {/* El esqueleto con la forma real del formulario: un bloque gris por
              cada bloque del contenido. */}
          <div className="esqueleto" aria-hidden="true">
            <span className="esq esq--linea" />
            <span className="esq esq--boton" />
            <span className="esq esq--fila" />
            <span className="esq esq--boton" />
            <span className="esq esq--linea" />
          </div>
        </>
      ) : errorLectura !== null ? (
        <AvisoError mensaje={errorLectura} onReintentar={cargar} />
      ) : (
        <>
          <Campo
            etiqueta={t("crearCasa.nombre")}
            valor={nombre}
            onChange={setNombre}
            error={errores.name}
            autoFoco
          />
          <FilaCasa
            titulo={t("porcentajes.titulo")}
            detalle={detalle}
            avatar={false}
            onClick={() => ir({ pantalla: "porcentajes", casaId })}
          />
          <a
            className="aviso aviso--info"
            href={`#${caminoDeRuta({ pantalla: "anadirMiembro", casaId })}`}
          >
            {t("editar.anadir")}
          </a>
          <p className="t-pequeno t-secundario">{t("editar.nota")}</p>
          {errorEscritura !== null ? <AvisoError mensaje={errorEscritura} /> : null}
          <div className="acciones">
            <button
              type="button"
              className="boton boton--secundario"
              onClick={() => ir({ pantalla: "miembros", casaId })}
            >
              {t("comun.cancelar")}
            </button>
            <Boton
              texto={t("comun.guardar")}
              ocupado={ocupado}
              deshabilitado={falta}
              motivo={falta ? t("crearCasa.nombre.falta") : undefined}
              onClick={() => void guardar()}
            />
          </div>
        </>
      )}
    </Armazon>
  );
}
